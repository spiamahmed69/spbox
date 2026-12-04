# SPBox v1 — ফোনেই বানান নিজের APK

SPBox একটি Boxly-ধরনের অ্যাপ বিল্ডার। HTML/CSS/JS কোড পেস্ট করুন, ZIP আপলোড করুন,
অথবা ওয়েবসাইটের লিংক দিন — SPBox আপনার অ্যাপের সম্পূর্ণ Android প্রজেক্ট (ZIP)
বানিয়ে দেবে। সেই প্রজেক্ট থেকে GitHub Actions দিয়ে আসল APK তৈরি হয়।

## সৎ সীমা (v1)

- SPBox v1 ফোনের ভেতরে সরাসরি APK কম্পাইল করে না। Android APK কম্পাইল করতে
  JDK + Android SDK + Gradle লাগে, যা ফোনের WebView অ্যাপের ভেতরে চলে না।
- তাই v1-এর পথ: SPBox → প্রজেক্ট ZIP → GitHub → Actions → APK ডাউনলোড।
- এই সীমাটি অ্যাপের ভেতরেও (হোমপেজে ও ফুটারে) স্পষ্ট করে লেখা আছে।

## ফোল্ডার

```
spbox/
├── web/                  # SPBox বিল্ডার ওয়েব অ্যাপ (বাংলা-প্রথম, কোনো ইমোজি নেই)
│   ├── index.html
│   ├── css/style.css
│   ├── logo.svg
│   └── js/
│       ├── app.js        # বিল্ডার UI লজিক
│       ├── projectgen.js # প্রজেক্ট জেনারেটর (ব্রাউজার + Node)
│       └── zip.js        # ছোট ZIP লেখক (কোনো নির্ভরতা নেই)
├── android/              # SPBox অ্যাপের Android প্রজেক্ট (WebView wrapper)
│   └── app/src/main/assets/www/   # web/-এর কপি
├── .github/workflows/build-apk.yml  # SPBox-এর APK বানানোর workflow
└── README.md
```

## SPBox অ্যাপের APK বানানো

1. এই ফোল্ডারের সব ফাইল GitHub-এ নতুন repository-তে আপলোড করুন
   (উদাহরণ: `spiamahmed69/spbox`)।
2. Repository-র **Actions** ট্যাবে **Build SPBox APK** workflow চালু করুন
   (Run workflow) — অথবা main-এ push করলেই চলবে।
3. কাজ শেষ হলে **Artifacts** থেকে `SPBox-v1` ডাউনলোড করুন — ভেতরে
   `app-debug.apk` থাকবে।
4. ফোনে ইনস্টল করুন। প্যাকেজ নাম: `com.spbox.app` (v1, versionCode 1)।

## ব্যবহারকারীর অ্যাপের APK বানানো (SPBox দিয়ে)

1. SPBox খুলে অ্যাপের নাম, কোড / ZIP / লিংক, আইকন ও সেটিংস দিন।
2. প্রিভিউ দেখে **প্রজেক্ট ZIP বানান** চাপুন, ZIP ডাউনলোড করুন।
3. ZIP-এর ফাইলগুলো GitHub-এ নতুন repository-তে আপলোড করুন —
   ZIP-এর ভেতরে `.github/workflows/build.yml` আগেই আছে।
4. **Actions → Build APK** চালু করুন, শেষে Artifacts থেকে APK নিন।

## নিজের সাইনিং কী

প্রতিটি তৈরি প্রজেক্টের `README.md`-তে keytool নির্দেশনা আছে:

```
keytool -genkeypair -v -keystore my-release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias mykey
```

কী ফাইল ও পাসওয়ার্ড নিরাপদে ব্যাকআপ রাখুন। হারিয়ে গেলে একই প্যাকেজ নামে
আর আপডেট ছাড়া যাবে না।

## v1-এ যা নেই

- ফোনের ভেতরে সরাসরি (অফলাইন) APK কম্পাইল।
- অ্যাপের ভেতর থেকে ক্যামেরায় সরাসরি ছবি তোলা (গ্যালারি/ফাইল বেছে নেওয়া যায়)।
- Play Store-এ ছাড়ার জন্য release সাইনিং (debug APK দেওয়া হয়; release
  সাইনিংয়ের জন্য নিজের কী দিয়ে `assembleRelease` করতে হবে)।

## লোকাল যাচাই

```
node --check web/js/app.js
node --check web/js/projectgen.js
node --check web/js/zip.js
node tests/smoke-test.js   # প্রজেক্ট ZIP তৈরি + যাচাই
python3 -m http.server 8137 --directory web
# তারপর http://localhost:8137 খুলুন
```
