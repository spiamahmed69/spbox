/* SPBox — প্রজেক্ট জেনারেটর (pure functions, ব্রাউজার ও Node দুই জায়গাতেই চলে)
   ইনপুট: বিল্ডারের সেটিংস। আউটপুট: { 'path': string | Uint8Array } ফাইলের ম্যাপ।
   এটি থেকে ZIP বানানো হয়, আর সেই ZIP-ই GitHub Actions দিয়ে APK হয়। */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) { module.exports = factory(); }
  else { root.SPBoxProject = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BN_MAP = {
    'অ': 'a', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri',
    'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
    'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
    'চ': 'c', 'ছ': 'ch', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
    'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
    'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
    'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
    'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y',
    'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri',
    'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
    'ং': 'ng', 'ঃ': 'h', 'ঁ': 'n', '্': '',
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };

  // বাংলা/ইংরেজি নাম থেকে ছোট ASCII slug বানায় (প্যাকেজ নামের জন্য)
  function slugFromName(name) {
    var s = (name || '').trim();
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (BN_MAP[ch] !== undefined) { out += BN_MAP[ch]; }
      else if (/[a-zA-Z0-9]/.test(ch)) { out += ch.toLowerCase(); }
      else if (ch === ' ' || ch === '-' || ch === '_') { out += '-'; }
      // অন্য চিহ্ন বাদ
    }
    out = out.replace(/-+/g, '-').replace(/^-|-$/g, '');
    return out || 'myapp';
  }

  function sanitizePackage(pkg, name) {
    var p = (pkg || '').trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    // Android applicationId-এ অন্তত একটি ডট থাকতে হবে, আর কোনো অংশ সংখ্যা দিয়ে শুরু হবে না
    if (!p || p.indexOf('.') === -1 || p.split('.').some(function (seg) { return !seg || /^[0-9]/.test(seg); })) {
      p = 'com.' + slugFromName(name).replace(/-/g, '') + '.app';
    }
    return p;
  }

  function javaPath(pkg) { return pkg.split('.').join('/'); }

  function escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function escJsStr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n'); }

  function orientationAttr(orientation) {
    if (orientation === 'portrait') { return 'android:screenOrientation="portrait"'; }
    if (orientation === 'landscape') { return 'android:screenOrientation="landscape"'; }
    return ''; // auto
  }

  function manifestXml(cfg) {
    var perms = ['    <uses-permission android:name="android.permission.INTERNET" />'];
    if (cfg.permissions.camera) {
      perms.push('    <uses-permission android:name="android.permission.CAMERA" />');
      perms.push('    <uses-feature android:name="android.hardware.camera" android:required="false" />');
    }
    if (cfg.permissions.notification) {
      perms.push('    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />');
    }
    if (cfg.permissions.storage) {
      perms.push('    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />');
      perms.push('    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />');
      perms.push('    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />');
    }
    return '<?xml version="1.0" encoding="utf-8"?>\n' +
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n' +
      perms.join('\n') + '\n' +
      '    <application\n' +
      '        android:allowBackup="true"\n' +
      '        android:icon="@mipmap/ic_launcher"\n' +
      '        android:label="' + escXml(cfg.appName) + '"\n' +
      '        android:roundIcon="@mipmap/ic_launcher_round"\n' +
      '        android:supportsRtl="true"\n' +
      '        android:theme="@style/Theme.SPBoxApp">\n' +
      '        <activity\n' +
      '            android:name=".MainActivity"\n' +
      '            android:exported="true"\n' +
      '            android:configChanges="orientation|screenSize|keyboardHidden"\n' +
      (orientationAttr(cfg.orientation) ? '            ' + orientationAttr(cfg.orientation) + '\n' : '') +
      '            android:windowSoftInputMode="adjustResize">\n' +
      '            <intent-filter>\n' +
      '                <action android:name="android.intent.action.MAIN" />\n' +
      '                <category android:name="android.intent.category.LAUNCHER" />\n' +
      '            </intent-filter>\n' +
      '        </activity>\n' +
      '    </application>\n' +
      '</manifest>\n';
  }

  function mainActivityJava(cfg) {
    var loadCode;
    if (cfg.mode === 'url') {
      loadCode = '        webView.loadUrl("' + escJsStr(cfg.url) + '");';
    } else {
      loadCode = '        webView.loadUrl("file:///android_asset/www/index.html");';
    }
    var fullscreenCode = cfg.fullscreen
      ? '        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);\n'
      : '';
    return 'package ' + cfg.packageName + ';\n\n' +
      'import android.app.Activity;\n' +
      'import android.content.Intent;\n' +
      'import android.net.Uri;\n' +
      'import android.os.Build;\n' +
      'import android.os.Bundle;\n' +
      'import android.view.WindowManager;\n' +
      'import android.webkit.ValueCallback;\n' +
      'import android.webkit.WebChromeClient;\n' +
      'import android.webkit.WebSettings;\n' +
      'import android.webkit.WebView;\n' +
      'import android.webkit.WebViewClient;\n\n' +
      'public class MainActivity extends Activity {\n' +
      '    private WebView webView;\n' +
      '    private ValueCallback<Uri[]> filePathCallback;\n\n' +
      '    @Override\n' +
      '    protected void onCreate(Bundle savedInstanceState) {\n' +
      '        super.onCreate(savedInstanceState);\n' +
      fullscreenCode +
      '        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {\n' +
      '            getWindow().setStatusBarColor(0xFF' + cfg.statusBarColor.replace('#', '').toUpperCase() + ');\n' +
      '        }\n' +
      '        webView = new WebView(this);\n' +
      '        setContentView(webView);\n' +
      '        WebSettings settings = webView.getSettings();\n' +
      '        settings.setJavaScriptEnabled(true);\n' +
      '        settings.setDomStorageEnabled(true);\n' +
      '        settings.setAllowFileAccess(true);\n' +
      '        settings.setAllowContentAccess(true);\n' +
      '        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);\n' +
      '        settings.setMediaPlaybackRequiresUserGesture(false);\n' +
      '        webView.setWebViewClient(new WebViewClient());\n' +
      '        webView.setWebChromeClient(new WebChromeClient() {\n' +
      '            @Override\n' +
      '            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {\n' +
      '                filePathCallback = callback;\n' +
      '                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);\n' +
      '                intent.addCategory(Intent.CATEGORY_OPENABLE);\n' +
      '                intent.setType("*/*");\n' +
      '                startActivityForResult(Intent.createChooser(intent, "ফাইল বেছে নিন"), 1001);\n' +
      '                return true;\n' +
      '            }\n' +
      '        });\n' +
      loadCode + '\n' +
      '    }\n\n' +
      '    @Override\n' +
      '    protected void onActivityResult(int requestCode, int resultCode, Intent data) {\n' +
      '        super.onActivityResult(requestCode, resultCode, data);\n' +
      '        if (requestCode == 1001 && filePathCallback != null) {\n' +
      '            Uri[] results = null;\n' +
      '            if (resultCode == RESULT_OK && data != null && data.getData() != null) {\n' +
      '                results = new Uri[]{data.getData()};\n' +
      '            }\n' +
      '            filePathCallback.onReceiveValue(results);\n' +
      '            filePathCallback = null;\n' +
      '        }\n' +
      '    }\n\n' +
      '    @Override\n' +
      '    public void onBackPressed() {\n' +
      '        if (webView != null && webView.canGoBack()) { webView.goBack(); return; }\n' +
      '        super.onBackPressed();\n' +
      '    }\n' +
      '}\n';
  }

  function urlWrapperHtml(cfg) {
    return '<!doctype html>\n<html lang="bn">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<meta name="theme-color" content="' + escXml(cfg.statusBarColor) + '">\n' +
      '<title>' + escXml(cfg.appName) + '</title>\n' +
      '<style>body{font-family:sans-serif;text-align:center;padding:40px 20px;color:#334155}' +
      'a{color:#16a34a}</style>\n</head>\n<body>\n' +
      '<h1>' + escXml(cfg.appName) + '</h1>\n' +
      '<p>ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না, অথবা সাইটটি খুলছে না।</p>\n' +
      '<p><a href="' + escXml(cfg.url) + '">আবার চেষ্টা করুন</a></p>\n' +
      '<script>window.location.href = ' + JSON.stringify(cfg.url) + ';<\/script>\n' +
      '</body>\n</html>\n';
  }

  function workflowYml() {
    return 'name: Build APK\n\n' +
      'on:\n  push:\n    branches: [main]\n  workflow_dispatch:\n\n' +
      'jobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n' +
      '      - uses: actions/checkout@v4\n' +
      '      - name: Set up JDK 17\n        uses: actions/setup-java@v4\n        with:\n          java-version: "17"\n          distribution: temurin\n' +
      '      - name: Set up Android SDK\n        uses: android-actions/setup-android@v3\n' +
      '      - name: Set up Gradle\n        uses: gradle/actions/setup-gradle@v3\n' +
      '      - name: Build debug APK\n        run: gradle -p android assembleDebug\n' +
      '      - name: Upload APK\n        uses: actions/upload-artifact@v4\n        with:\n          name: app-debug\n          path: android/app/build/outputs/apk/debug/app-debug.apk\n';
  }

  function readmeMd(cfg) {
    var lines = [];
    lines.push('# ' + cfg.appName);
    lines.push('');
    lines.push('SPBox দিয়ে তৈরি Android প্রজেক্ট। প্যাকেজ: `' + cfg.packageName + '`।');
    lines.push('');
    lines.push('## APK বানানোর উপায় (GitHub Actions — কম্পিউটারে Android Studio লাগবে না)');
    lines.push('');
    lines.push('1. GitHub-এ নতুন repository বানিয়ে এই প্রজেক্টের সব ফাইল আপলোড করুন।');
    lines.push('2. Repository-র **Actions** ট্যাবে গিয়ে **Build APK** workflow চালু করুন (Run workflow)।');
    lines.push('3. কাজ শেষ হলে **Artifacts** থেকে `app-debug` ডাউনলোড করুন — ভেতরে `app-debug.apk` থাকবে।');
    lines.push('4. ফোনে APK ইনস্টল করুন। একই প্যাকেজ নামে আবার বিল্ড করলে পুরোনো অ্যাপের ওপর আপডেট হবে, ডেটা থাকবে।');
    lines.push('');
    lines.push('## নিজের সাইনিং কী (Play Store-এ ছাড়ার আগে দরকার)');
    lines.push('');
    lines.push('```');
    lines.push('keytool -genkeypair -v -keystore my-release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias mykey');
    lines.push('```');
    lines.push('');
    lines.push('কী ফাইল (`my-release-key.jks`) ও পাসওয়ার্ড নিরাপদে ব্যাকআপ রাখুন। হারিয়ে গেলে একই প্যাকেজ নামে আর আপডেট ছাড়া যাবে না।');
    lines.push('');
    lines.push('## সেটিংস');
    lines.push('');
    lines.push('- মোড: ' + (cfg.mode === 'url' ? 'ওয়েবসাইটের লিংক (' + cfg.url + ')' : cfg.mode === 'zip' ? 'ZIP আপলোড' : 'কোড পেস্ট'));
    lines.push('- ফুলস্ক্রিন: ' + (cfg.fullscreen ? 'চালু' : 'বন্ধ'));
    lines.push('- স্ক্রিন ঘোরানো: ' + (cfg.orientation === 'auto' ? 'স্বয়ংক্রিয়' : cfg.orientation === 'portrait' ? 'শুধু খাড়া (Portrait)' : 'শুধু আড়াআড়ি (Landscape)'));
    lines.push('- স্ট্যাটাস বার রং: ' + cfg.statusBarColor);
    lines.push('- অনুমতি: ' + [
      cfg.permissions.camera ? 'ক্যামেরা' : null,
      cfg.permissions.notification ? 'নোটিফিকেশন' : null,
      cfg.permissions.storage ? 'ফাইল/স্টোরেজ' : null
    ].filter(Boolean).join(', ') || 'কোনোটিই নয়');
    lines.push('');
    lines.push('তৈরি: SPBox v1');
    return lines.join('\n');
  }

  var APP_BUILD_GRADLE = function (cfg) {
    return 'plugins {\n    id \'com.android.application\'\n}\n\n' +
      'android {\n    namespace \'' + cfg.packageName + '\'\n    compileSdk 34\n\n' +
      '    defaultConfig {\n        applicationId "' + cfg.packageName + '"\n' +
      '        minSdk 24\n        targetSdk 34\n        versionCode 1\n        versionName "1.0.0"\n    }\n\n' +
      '    buildTypes {\n        release {\n            minifyEnabled false\n        }\n    }\n' +
      '    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n}\n';
  };

  var VECTOR_ICON = '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n' +
    '    android:width="108dp" android:height="108dp"\n' +
    '    android:viewportWidth="108" android:viewportHeight="108">\n' +
    '    <path android:fillColor="#16A34A" android:pathData="M18,18h72v72h-72z"/>\n' +
    '    <path android:fillColor="#FFFFFF" android:pathData="M36,30h36v12H48v12h24v12H36z"/>\n' +
    '</vector>\n';

  // cfg: { appName, packageName, mode, code, url, zipFiles: [{name,data}], fullscreen,
  //        orientation, statusBarColor, permissions:{camera,notification,storage}, iconBytes }
  function buildProjectFiles(cfg) {
    var packageName = sanitizePackage(cfg.packageName, cfg.appName);
    var full = {
      appName: cfg.appName || 'আমার অ্যাপ',
      packageName: packageName,
      mode: cfg.mode || 'code',
      code: cfg.code || '',
      url: cfg.url || '',
      fullscreen: !!cfg.fullscreen,
      orientation: cfg.orientation || 'auto',
      statusBarColor: cfg.statusBarColor || '#052e1b',
      permissions: {
        camera: !!(cfg.permissions && cfg.permissions.camera),
        notification: !!(cfg.permissions && cfg.permissions.notification),
        storage: !!(cfg.permissions && cfg.permissions.storage)
      }
    };
    var files = {};
    var jp = javaPath(packageName);

    files['settings.gradle'] = "pluginManagement {\n    repositories {\n        google()\n        mavenCentral()\n        gradlePluginPortal()\n    }\n}\ndependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n    repositories {\n        google()\n        mavenCentral()\n    }\n}\nrootProject.name = '" + slugFromName(full.appName) + "'\ninclude ':app'\n";
    files['build.gradle'] = "plugins {\n    id 'com.android.application' version '8.2.2' apply false\n}\n";
    files['gradle.properties'] = 'org.gradle.jvmargs=-Xmx2048m\nandroid.useAndroidX=true\n';
    files['app/build.gradle'] = APP_BUILD_GRADLE(full);
    files['app/src/main/AndroidManifest.xml'] = manifestXml(full);
    files['app/src/main/java/' + jp + '/MainActivity.java'] = mainActivityJava(full);
    files['app/src/main/res/values/colors.xml'] = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="status_bar">' + escXml(full.statusBarColor) + '</color>\n    <color name="primary">#16A34A</color>\n</resources>\n';
    files['app/src/main/res/values/styles.xml'] = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <style name="Theme.SPBoxApp" parent="android:Theme.Material.Light.NoActionBar">\n        <item name="android:statusBarColor">@color/status_bar</item>\n        <item name="android:windowLightStatusBar">false</item>\n    </style>\n</resources>\n';
    files['app/src/main/res/drawable/ic_launcher_foreground.xml'] = VECTOR_ICON;
    files['app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml'] = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/primary" />\n    <foreground android:drawable="@drawable/ic_launcher_foreground" />\n</adaptive-icon>\n';
    files['app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml'] = files['app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml'];
    files['.github/workflows/build.yml'] = workflowYml();
    files['capacitor.config.json'] = JSON.stringify({
      appId: packageName, appName: full.appName, webDir: 'app/src/main/assets/www',
      backgroundColor: full.statusBarColor,
      server: full.mode === 'url' ? { url: full.url, cleartext: true } : undefined
    }, null, 2) + '\n';
    files['README.md'] = readmeMd(full);

    if (full.mode === 'url') {
      files['app/src/main/assets/www/index.html'] = urlWrapperHtml(full);
    } else if (full.mode === 'zip' && cfg.zipFiles && cfg.zipFiles.length) {
      cfg.zipFiles.forEach(function (f) {
        var name = String(f.name).replace(/\\/g, '/').replace(/^\//, '');
        if (name && name.indexOf('__MACOSX') !== 0 && name.slice(-1) !== '/') {
          files['app/src/main/assets/www/' + name] = f.data;
        }
      });
      if (!files['app/src/main/assets/www/index.html']) {
        files['app/src/main/assets/www/index.html'] = '<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>' + escXml(full.appName) + '</title></head><body><p>ZIP-এ index.html পাওয়া যায়নি।</p></body></html>';
      }
    } else {
      files['app/src/main/assets/www/index.html'] = full.code ||
        '<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escXml(full.appName) + '</title></head><body><h1>' + escXml(full.appName) + '</h1><p>SPBox দিয়ে তৈরি অ্যাপ।</p></body></html>';
    }

    if (cfg.iconBytes) {
      files['app/src/main/res/mipmap-xxxhdpi/ic_launcher.png'] = cfg.iconBytes;
    }
    return { packageName: packageName, files: files };
  }

  return {
    slugFromName: slugFromName,
    sanitizePackage: sanitizePackage,
    buildProjectFiles: buildProjectFiles
  };
});
