/* SPBox smoke test — Node-এ চলে। প্রজেক্ট জেনারেশন + ZIP রাউন্ড-ট্রিপ যাচাই করে।
   চালানো: node tests/smoke-test.js  (spbox ফোল্ডার থেকে) */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const Zip = require('../web/js/zip.js');
const P = require('../web/js/projectgen.js');

let pass = 0;
function ok(name, fn) {
  fn();
  pass++;
  console.log('PASS: ' + name);
}

// 1. বাংলা নাম থেকে slug + প্যাকেজ
ok('বাংলা নাম থেকে slug', () => {
  assert.strictEqual(P.slugFromName('আমার অ্যাপ'), 'amar-ayap');
  assert.strictEqual(P.slugFromName('SPBox টেস্ট'), 'spbox-test');
  assert.strictEqual(P.slugFromName(''), 'myapp');
});
ok('প্যাকেজ নাম sanitize', () => {
  assert.strictEqual(P.sanitizePackage('com.myapp.app', 'আমার অ্যাপ'), 'com.myapp.app');
  assert.strictEqual(P.sanitizePackage('bad name!', 'আমার অ্যাপ'), 'com.amarayap.app');
  assert.strictEqual(P.sanitizePackage('', 'আমার অ্যাপ'), 'com.amarayap.app');
});

// 2. কোড মোড প্রজেক্ট
const codeCfg = {
  appName: 'আমার অ্যাপ',
  packageName: '',
  mode: 'code',
  code: '<!doctype html><html><body><h1>হ্যালো</h1></body></html>',
  url: '',
  fullscreen: true,
  orientation: 'portrait',
  statusBarColor: '#052e1b',
  permissions: { camera: true, notification: false, storage: true },
  iconBytes: new Uint8Array([137, 80, 78, 71]) // PNG ম্যাজিক বাইট (পরীক্ষার জন্য)
};
const built = P.buildProjectFiles(codeCfg);
ok('কোড মোড: প্যাকেজ নাম', () => {
  assert.strictEqual(built.packageName, 'com.amarayap.app');
});
ok('কোড মোড: Manifest-এ প্যাকেজ/অনুমতি/orientation', () => {
  const m = built.files['app/src/main/AndroidManifest.xml'];
  assert.ok(m.includes('android:label="আমার অ্যাপ"'), 'label');
  assert.ok(m.includes('android.permission.CAMERA'), 'camera');
  assert.ok(m.includes('android.permission.INTERNET'), 'internet');
  assert.ok(m.includes('android:screenOrientation="portrait"'), 'portrait');
  assert.ok(!m.includes('POST_NOTIFICATIONS'), 'notification বন্ধ থাকবে');
  assert.ok(m.includes('READ_EXTERNAL_STORAGE'), 'storage');
});
ok('কোড মোড: MainActivity ফুলস্ক্রিন + স্ট্যাটাস বার রং', () => {
  const j = built.files['app/src/main/java/com/amarayap/app/MainActivity.java'];
  assert.ok(j.includes('FLAG_FULLSCREEN'), 'fullscreen flag');
  assert.ok(j.includes('0xFF052E1B'), 'status bar color');
  assert.ok(j.includes('file:///android_asset/www/index.html'), 'asset load');
  assert.ok(j.includes('package com.amarayap.app;'), 'package decl');
});
ok('কোড মোড: প্রয়োজনীয় ফাইল সব আছে', () => {
  const names = Object.keys(built.files);
  ['settings.gradle', 'build.gradle', 'gradle.properties', 'app/build.gradle',
   'app/src/main/AndroidManifest.xml', 'app/src/main/assets/www/index.html',
   '.github/workflows/build.yml', 'capacitor.config.json', 'README.md',
   'app/src/main/res/values/colors.xml', 'app/src/main/res/values/styles.xml',
   'app/src/main/res/mipmap-xxxhdpi/ic_launcher.png'
  ].forEach((n) => assert.ok(names.includes(n), 'missing: ' + n));
  assert.ok(built.files['app/src/main/assets/www/index.html'].includes('হ্যালো'), 'code preserved');
  assert.ok(built.files['capacitor.config.json'].includes('com.amarayap.app'), 'capacitor appId');
  assert.ok(built.files['.github/workflows/build.yml'].includes('assembleDebug'), 'workflow builds apk');
  assert.ok(built.files['README.md'].includes('keytool'), 'readme has keytool steps');
});

// 3. URL মোড
const urlBuilt = P.buildProjectFiles({
  appName: 'My Site', packageName: 'com.example.site', mode: 'url',
  code: '', url: 'https://example.com', fullscreen: false, orientation: 'auto',
  statusBarColor: '#123456', permissions: {}, iconBytes: null
});
ok('URL মোড: MainActivity URL লোড করে', () => {
  const j = urlBuilt.files['app/src/main/java/com/example/site/MainActivity.java'];
  assert.ok(j.includes('webView.loadUrl("https://example.com")'), 'loads url');
  assert.ok(!j.includes('FLAG_FULLSCREEN'), 'no fullscreen');
  assert.ok(!urlBuilt.files['app/src/main/AndroidManifest.xml'].includes('screenOrientation'), 'auto orientation');
  assert.ok(urlBuilt.files['app/src/main/assets/www/index.html'].includes('https://example.com'), 'offline wrapper');
});

// 4. ZIP মোড
const zipBuilt = P.buildProjectFiles({
  appName: 'Zip App', packageName: '', mode: 'zip', code: '', url: '',
  fullscreen: false, orientation: 'landscape', statusBarColor: '#000000',
  permissions: {}, iconBytes: null,
  zipFiles: [
    { name: 'index.html', data: '<h1>zip hello</h1>' },
    { name: 'css/a.css', data: 'h1{color:red}' },
    { name: '__MACOSX/junk', data: 'x' }
  ]
});
ok('ZIP মোড: ফাইলগুলো assets-এ যায়, junk বাদ যায়', () => {
  assert.ok(zipBuilt.files['app/src/main/assets/www/index.html'].includes('zip hello'));
  assert.ok(zipBuilt.files['app/src/main/assets/www/css/a.css'].includes('color:red'));
  assert.ok(!('app/src/main/assets/www/__MACOSX/junk' in zipBuilt.files));
  assert.ok(zipBuilt.files['app/src/main/AndroidManifest.xml'].includes('screenOrientation="landscape"'));
});

// 5. ZIP রাউন্ড-ট্রিপ (SPBoxZip)
const entries = Object.keys(built.files).map((n) => ({ name: n, data: built.files[n] }));
const zipBytes = Zip.createZip(entries);
const outPath = path.join(__dirname, '..', '..', '..', 'tmp', 'spbox-test-project.zip');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, Buffer.from(zipBytes));
ok('ZIP তৈরি হয়েছে (' + entries.length + ' ফাইল, ' + zipBytes.length + ' বাইট)', () => {
  assert.ok(zipBytes.length > 1000);
  assert.strictEqual(zipBytes[0], 0x50); // 'P'
  assert.strictEqual(zipBytes[1], 0x4B); // 'K'
});
console.log('\nসব ' + pass + 'টি পরীক্ষা পাস। ZIP: ' + outPath);
