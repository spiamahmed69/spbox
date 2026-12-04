/* SPBox v1 — বিল্ডার অ্যাপের লজিক */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    mode: 'code',
    zipFiles: null,      // [{name, data: Uint8Array}]
    zipHasIndex: false,
    iconDataUrl: null,   // ব্যবহারকারী আপলোড করা আইকন
    packageEdited: false,
    lastZipBlob: null
  };

  // ---------- প্যাকেজ নাম ----------
  function syncPackageFromName() {
    if (state.packageEdited) { return; }
    var name = $('appName').value.trim();
    var slug = SPBoxProject.slugFromName(name);
    $('packageName').value = 'com.' + slug.replace(/-/g, '') + '.app';
  }
  $('appName').addEventListener('input', syncPackageFromName);
  $('packageName').addEventListener('input', function () { state.packageEdited = true; });
  syncPackageFromName();

  // ---------- ট্যাব ----------
  var tabs = document.querySelectorAll('.tab');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      state.mode = tab.getAttribute('data-mode');
      tabs.forEach(function (t) {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      document.querySelectorAll('.tabpane').forEach(function (pane) {
        pane.classList.toggle('active', pane.id === 'pane-' + state.mode);
      });
      setMsg('');
    });
  });

  function setMsg(text, kind) {
    var el = $('formMsg');
    el.textContent = text || '';
    el.className = 'form-msg' + (kind ? ' ' + kind : '');
  }

  // ---------- প্রিভিউ ----------
  function showPreviewFrame() {
    $('previewEmpty').style.display = 'none';
    $('previewFrame').style.display = 'block';
  }

  function previewCode() {
    var code = $('codeInput').value;
    if (!code.trim()) { setMsg('প্রিভিউ দেখাতে প্রথমে কোড পেস্ট করুন।', 'error'); return false; }
    var frame = $('previewFrame');
    showPreviewFrame();
    frame.removeAttribute('src');
    frame.srcdoc = code;
    $('previewNote').textContent = 'কোড মোডের প্রিভিউ। স্ক্রিনে না মিললে কোডে viewport meta ও responsive CSS আছে কি না দেখুন।';
    frame.onload = function () {
      try {
        var doc = frame.contentDocument;
        if (doc && doc.documentElement) {
          var wide = doc.documentElement.scrollWidth > frame.clientWidth + 2;
          $('previewBadge').textContent = wide
            ? 'সতর্কতা: পেজ স্ক্রিনের চেয়ে চওড়া'
            : 'প্রিভিউ ঠিক আছে';
          if (wide) {
            $('previewNote').textContent = 'কারণ: পেজের কোনো উপাদান (বড় ছবি, টেবিল বা নির্দিষ্ট প্রস্থ) ফোনের স্ক্রিনের চেয়ে চওড়া। প্রস্থ 100% বা max-width: 100% ব্যবহার করুন।';
          }
        }
      } catch (e) { /* ক্রস-অরিজিন হলে নীরবে এড়িয়ে যান */ }
    };
    return true;
  }

  function previewUrl() {
    var url = $('urlInput').value.trim();
    if (!/^https?:\/\/.+/.test(url)) { setMsg('সঠিক লিংক দিন, যেমন https://example.com', 'error'); return false; }
    var frame = $('previewFrame');
    showPreviewFrame();
    frame.removeAttribute('srcdoc');
    frame.src = url;
    $('previewBadge').textContent = 'লিংক মোডের প্রিভিউ';
    $('previewNote').textContent = 'কিছু সাইট নিরাপত্তা নিয়মে (X-Frame-Options) প্রিভিউতে খোলে না — এতে চিন্তা নেই, অ্যাপে সাইটটি সরাসরি WebView-এ খুলবে।';
    return true;
  }

  function previewZip() {
    if (!state.zipFiles || !state.zipHasIndex) { setMsg('প্রথমে index.html আছে এমন একটি ZIP আপলোড করুন।', 'error'); return false; }
    var entry = state.zipFiles.find(function (f) { return /(^|\/)index\.html$/i.test(f.name); });
    if (!entry) { setMsg('ZIP-এ index.html পাওয়া যায়নি।', 'error'); return false; }
    var text = new TextDecoder().decode(entry.data);
    var frame = $('previewFrame');
    showPreviewFrame();
    frame.removeAttribute('src');
    frame.srcdoc = text;
    $('previewNote').textContent = 'ZIP মোডের প্রিভিউ — ZIP-এর index.html দেখানো হচ্ছে।';
    return true;
  }

  function doPreview() {
    if (state.mode === 'code') { return previewCode(); }
    if (state.mode === 'url') { return previewUrl(); }
    return previewZip();
  }
  $('previewBtn').addEventListener('click', doPreview);

  // ---------- স্ট্যাটাস বার / ফুলস্ক্রিন / ঘোরানো (প্রিভিউতে দেখানো) ----------
  $('statusColor').addEventListener('input', function () {
    $('phoneStatus').style.background = this.value;
  });
  $('fullscreen').addEventListener('change', function () {
    $('phoneStatus').style.display = this.checked ? 'none' : 'flex';
  });
  $('orientation').addEventListener('change', function () {
    var phone = $('phoneFrame');
    if (this.value === 'landscape') {
      phone.style.aspectRatio = '16 / 9';
      phone.style.maxHeight = '340px';
    } else {
      phone.style.aspectRatio = '9 / 16';
      phone.style.maxHeight = '560px';
    }
  });

  // ---------- ZIP আপলোড ----------
  $('zipInput').addEventListener('change', function () {
    var file = this.files && this.files[0];
    var status = $('zipStatus');
    if (!file) { return; }
    if (typeof JSZip === 'undefined') {
      status.textContent = 'ZIP পড়তে ইন্টারনেট লাগবে (JSZip লোড হয়নি)। সংযোগ দেখে আবার চেষ্টা করুন।';
      return;
    }
    status.textContent = 'ZIP পড়া হচ্ছে…';
    JSZip.loadAsync(file).then(function (zip) {
      var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
      var indexName = names.find(function (n) { return /(^|\/)index\.html$/i.test(n); });
      if (!indexName) {
        status.textContent = 'এই ZIP-এ index.html পাওয়া যায়নি। index.html আছে এমন ZIP দিন।';
        state.zipFiles = null; state.zipHasIndex = false;
        return;
      }
      var jobs = names.map(function (n) {
        return zip.files[n].async('uint8array').then(function (data) { return { name: n, data: data }; });
      });
      return Promise.all(jobs).then(function (allFiles) {
        state.zipFiles = allFiles;
        state.zipHasIndex = true;
        status.textContent = 'ZIP পড়া হয়েছে: ' + names.length + 'টি ফাইল, index.html পাওয়া গেছে।';
        // ZIP থেকে নাম নেওয়ার চেষ্টা: manifest.json / package.json / capacitor.config.json
        var readText = function (n) {
          var f = allFiles.find(function (x) { return x.name === n; });
          return f ? new TextDecoder().decode(f.data) : null;
        };
        try {
          var cfgText = readText('capacitor.config.json') || readText('package.json') || readText('manifest.json');
          if (cfgText) {
            var cfg = JSON.parse(cfgText);
            var foundName = cfg.appName || cfg.name;
            if (foundName && typeof foundName === 'string') {
              $('appName').value = foundName;
              state.packageEdited = false;
              syncPackageFromName();
            }
          }
        } catch (e) { /* নাম না পেলে আগের নামই থাকবে */ }
        // ZIP থেকে আইকন নেওয়ার চেষ্টা
        var iconFile = allFiles.find(function (f) { return /(^|\/)(icon|logo|app-icon)\.(png|jpg|jpeg)$/i.test(f.name); });
        if (iconFile) {
          var blob = new Blob([iconFile.data], { type: 'image/png' });
          var reader = new FileReader();
          reader.onload = function () {
            state.iconDataUrl = reader.result;
            $('iconPreview').src = reader.result;
          };
          reader.readAsDataURL(blob);
          status.textContent += ' আইকনও পাওয়া গেছে।';
        }
      });
    }).catch(function () {
      status.textContent = 'ZIP ফাইলটি পড়া যায়নি। সঠিক .zip ফাইল দিন।';
      state.zipFiles = null; state.zipHasIndex = false;
    });
  });

  // ---------- আইকন ----------
  $('iconInput').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) { return; }
    var reader = new FileReader();
    reader.onload = function () {
      state.iconDataUrl = reader.result;
      $('iconPreview').src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  function dataUrlToBytes(dataUrl) {
    return fetch(dataUrl).then(function (r) { return r.arrayBuffer(); })
      .then(function (buf) { return new Uint8Array(buf); });
  }

  function letterIconBytes(appName) {
    return new Promise(function (resolve) {
      var canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 512;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 280px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var letter = (appName.trim()[0] || 'অ');
      ctx.fillText(letter, 256, 276);
      canvas.toBlob(function (blob) {
        var reader = new FileReader();
        reader.onload = function () { resolve(new Uint8Array(reader.result)); };
        reader.readAsArrayBuffer(blob);
      }, 'image/png');
    });
  }

  // ---------- বিল্ড ----------
  function collectConfig() {
    return {
      appName: $('appName').value.trim(),
      packageName: $('packageName').value.trim(),
      mode: state.mode,
      code: $('codeInput').value,
      url: $('urlInput').value.trim(),
      fullscreen: $('fullscreen').checked,
      orientation: $('orientation').value,
      statusBarColor: $('statusColor').value,
      permissions: {
        camera: $('permCamera').checked,
        notification: $('permNotification').checked,
        storage: $('permStorage').checked
      }
    };
  }

  function validate(cfg) {
    if (!cfg.appName) { return 'অ্যাপের নাম দিন।'; }
    if (cfg.mode === 'code' && !cfg.code.trim()) { return 'কোড পেস্ট করুন, অথবা অন্য মোড বেছে নিন।'; }
    if (cfg.mode === 'url' && !/^https?:\/\/.+/.test(cfg.url)) { return 'সঠিক লিংক দিন, যেমন https://example.com'; }
    if (cfg.mode === 'zip' && (!state.zipFiles || !state.zipHasIndex)) { return 'index.html আছে এমন একটি ZIP আপলোড করুন।'; }
    return null;
  }

  function saveBuildRecord(cfg) {
    var records = [];
    try { records = JSON.parse(localStorage.getItem('spbox_builds') || '[]'); } catch (e) { records = []; }
    records.unshift({
      appName: cfg.appName,
      packageName: SPBoxProject.sanitizePackage(cfg.packageName, cfg.appName),
      mode: cfg.mode,
      date: new Date().toISOString(),
      source: cfg.mode === 'code' ? cfg.code : (cfg.mode === 'url' ? cfg.url : ''),
      settings: {
        fullscreen: cfg.fullscreen, orientation: cfg.orientation,
        statusBarColor: cfg.statusBarColor, permissions: cfg.permissions
      }
    });
    try { localStorage.setItem('spbox_builds', JSON.stringify(records.slice(0, 20))); } catch (e) { /* জায়গা না থাকলে তালিকা সংরক্ষণ হবে না */ }
    renderBuilds();
  }

  function renderBuilds() {
    var list = $('buildList');
    var empty = $('buildsEmpty');
    var clearBtn = $('clearBuilds');
    var records = [];
    try { records = JSON.parse(localStorage.getItem('spbox_builds') || '[]'); } catch (e) { records = []; }
    list.innerHTML = '';
    if (!records.length) {
      empty.style.display = 'block';
      clearBtn.hidden = true;
      return;
    }
    empty.style.display = 'none';
    clearBtn.hidden = false;
    records.forEach(function (r) {
      var li = document.createElement('li');
      var modeText = r.mode === 'url' ? 'লিংক' : (r.mode === 'zip' ? 'ZIP' : 'কোড');
      var dateText = new Date(r.date).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });
      li.innerHTML = '<div><strong></strong><div class="b-meta"></div></div>';
      li.querySelector('strong').textContent = r.appName;
      li.querySelector('.b-meta').textContent = r.packageName + ' • ' + modeText + ' • ' + dateText;
      if (r.mode !== 'zip') {
        var again = document.createElement('button');
        again.type = 'button';
        again.className = 'btn btn-ghost';
        again.textContent = 'আবার ডাউনলোড';
        again.addEventListener('click', function () { rebuildFromRecord(r); });
        li.appendChild(again);
      }
      list.appendChild(li);
    });
  }

  function rebuildFromRecord(r) {
    var cfg = {
      appName: r.appName, packageName: r.packageName, mode: r.mode,
      code: r.mode === 'code' ? r.source : '',
      url: r.mode === 'url' ? r.source : '',
      fullscreen: r.settings.fullscreen, orientation: r.settings.orientation,
      statusBarColor: r.settings.statusBarColor, permissions: r.settings.permissions
    };
    generateAndDownload(cfg, false);
  }

  function uint8ToBase64(bytes) {
    var CHUNK = 8192;
    var out = '';
    for (var i = 0; i < bytes.length; i += CHUNK) {
      var slice = bytes.subarray(i, i + CHUNK);
      out += String.fromCharCode.apply(null, slice);
    }
    return btoa(out);
  }

  function generateAndDownload(cfg, saveRecord) {
    var btn = $('buildBtn');
    btn.disabled = true;
    btn.textContent = 'বানানো হচ্ছে…';
    var iconPromise = state.iconDataUrl
      ? dataUrlToBytes(state.iconDataUrl)
      : letterIconBytes(cfg.appName);
    return iconPromise.then(function (iconBytes) {
      var built = SPBoxProject.buildProjectFiles({
        appName: cfg.appName,
        packageName: cfg.packageName,
        mode: cfg.mode,
        code: cfg.code,
        url: cfg.url,
        zipFiles: state.mode === 'zip' ? state.zipFiles : null,
        fullscreen: cfg.fullscreen,
        orientation: cfg.orientation,
        statusBarColor: cfg.statusBarColor,
        permissions: cfg.permissions,
        iconBytes: iconBytes
      });
      var entries = Object.keys(built.files).map(function (path) {
        return { name: path, data: built.files[path] };
      });
      var zipBytes = SPBoxZip.createZip(entries);
      var blob = new Blob([zipBytes], { type: 'application/zip' });
      var fileName = SPBoxProject.slugFromName(cfg.appName) + '-project.zip';
      var link = $('downloadZip');
      if (state.lastZipBlob) { URL.revokeObjectURL(link.href); }
      state.lastZipBlob = blob;
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', fileName);
      // SPBox অ্যাপের ভেতরে চললে Native bridge দিয়ে Downloads ফোল্ডারে সংরক্ষণ করুন
      // (WebView blob: ডাউনলোড সরাসরি কাজ করে না)।
      if (window.SPBoxNative && typeof window.SPBoxNative.saveZip === 'function') {
        try { window.SPBoxNative.saveZip(uint8ToBase64(zipBytes), fileName); } catch (e) { /* ব্রাউজার ডাউনলোডই থাকবে */ }
      }
      $('buildSummary').textContent = '“' + cfg.appName + '” — প্যাকেজ ' + built.packageName +
        ' — মোট ' + entries.length + 'টি ফাইল। ZIP-এর ভেতরে সম্পূর্ণ Android প্রজেক্ট আর GitHub Actions workflow আছে।';
      $('buildResult').hidden = false;
      setMsg('প্রজেক্ট তৈরি হয়েছে। নিচে ডাউনলোড করুন।', 'ok');
      if (saveRecord) { saveBuildRecord(cfg); }
      $('buildResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return built;
    }).catch(function (err) {
      setMsg('প্রজেক্ট বানাতে সমস্যা হয়েছে: ' + (err && err.message ? err.message : 'অজানা ত্রুটি'), 'error');
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = 'প্রজেক্ট ZIP বানান';
    });
  }

  $('buildForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var cfg = collectConfig();
    var problem = validate(cfg);
    if (problem) { setMsg(problem, 'error'); return; }
    generateAndDownload(cfg, true);
  });

  $('clearBuilds').addEventListener('click', function () {
    try { localStorage.removeItem('spbox_builds'); } catch (e) { /* উপেক্ষা করুন */ }
    renderBuilds();
  });

  renderBuilds();
  doPreview();
})();
