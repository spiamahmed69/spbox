/* SPBox — ছোট ZIP লেখক (কোনো বাইরের লাইব্রেরি ছাড়া, Stored — কমপ্রেশন ছাড়া)
   ব্রাউজার ও Node দুই জায়গাতেই চলে। */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) { module.exports = factory(); }
  else { root.SPBoxZip = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) { c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(data) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < data.length; i++) {
      crc = CRC_TABLE[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(str) {
    if (typeof TextEncoder !== 'undefined') { return new TextEncoder().encode(str); }
    // পুরোনো পরিবেশের জন্য হাতে লেখা UTF-8 এনকোডার (Buffer-এর ওপর নির্ভর করে না)
    var encoded = unescape(encodeURIComponent(str));
    var out = new Uint8Array(encoded.length);
    for (var i = 0; i < encoded.length; i++) { out[i] = encoded.charCodeAt(i); }
    return out;
  }

  function toBytes(data) {
    if (typeof data === 'string') { return utf8(data); }
    if (data instanceof Uint8Array) { return data; }
    if (data instanceof ArrayBuffer) { return new Uint8Array(data); }
    throw new Error('ZIP: অজানা ডেটা ধরন');
  }

  function dosDateTime(date) {
    var d = date || new Date();
    var time = ((d.getHours() & 0x1F) << 11) | ((d.getMinutes() & 0x3F) << 5) | ((Math.floor(d.getSeconds() / 2)) & 0x1F);
    var dateNum = (((d.getFullYear() - 1980) & 0x7F) << 9) | (((d.getMonth() + 1) & 0xF) << 5) | (d.getDate() & 0x1F);
    return { time: time, date: dateNum };
  }

  // files: [{ name: 'path/to/file', data: string | Uint8Array }]
  // ফেরত: Uint8Array (ZIP বাইট)
  function createZip(files) {
    var chunks = [];
    var central = [];
    var offset = 0;
    var dt = dosDateTime();

    function pushU16(arr, v) { arr.push(v & 0xFF, (v >> 8) & 0xFF); }
    function pushU32(arr, v) { arr.push(v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >> 24) & 0xFF); }

    files.forEach(function (file) {
      var nameBytes = utf8(file.name.replace(/\\/g, '/'));
      var data = toBytes(file.data);
      var crc = crc32(data);
      var local = [];
      pushU32(local, 0x04034b50);       // local file header signature
      pushU16(local, 20);               // version needed
      pushU16(local, 0x0800);           // flags: UTF-8 filename
      pushU16(local, 0);                // method: stored
      pushU16(local, dt.time);
      pushU16(local, dt.date);
      pushU32(local, crc);
      pushU32(local, data.length);
      pushU32(local, data.length);
      pushU16(local, nameBytes.length);
      pushU16(local, 0);                // extra length
      var localHeader = new Uint8Array(local.concat(Array.prototype.slice.call(nameBytes)));
      chunks.push(localHeader, data);

      var cen = [];
      pushU32(cen, 0x02014b50);         // central directory signature
      pushU16(cen, 20);                 // version made by
      pushU16(cen, 20);                 // version needed
      pushU16(cen, 0x0800);             // flags: UTF-8
      pushU16(cen, 0);                  // method stored
      pushU16(cen, dt.time);
      pushU16(cen, dt.date);
      pushU32(cen, crc);
      pushU32(cen, data.length);
      pushU32(cen, data.length);
      pushU16(cen, nameBytes.length);
      pushU16(cen, 0);                  // extra
      pushU16(cen, 0);                  // comment
      pushU16(cen, 0);                  // disk number
      pushU16(cen, 0);                  // internal attrs
      pushU32(cen, 0);                  // external attrs
      pushU32(cen, offset);             // local header offset
      central.push(new Uint8Array(cen.concat(Array.prototype.slice.call(nameBytes))));
      offset += localHeader.length + data.length;
    });

    var centralStart = offset;
    var centralSize = 0;
    central.forEach(function (c) { chunks.push(c); centralSize += c.length; });

    var end = [];
    pushU32(end, 0x06054b50);           // end of central directory
    pushU16(end, 0);
    pushU16(end, 0);
    pushU16(end, files.length);
    pushU16(end, files.length);
    pushU32(end, centralSize);
    pushU32(end, centralStart);
    pushU16(end, 0);                    // comment length
    chunks.push(new Uint8Array(end));

    var total = 0;
    chunks.forEach(function (c) { total += c.length; });
    var out = new Uint8Array(total);
    var pos = 0;
    chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }

  return { createZip: createZip, crc32: crc32 };
});
