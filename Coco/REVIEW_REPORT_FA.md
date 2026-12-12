# گزارش بازبینی و تغییرات Coco AI
تاریخ: 2026-12-12

## مبنای کار
این اصلاحات روی ZIP اصلی GitHub ارسالی انجام شده است. در ZIP اصلی ۴۱ فایل پروژه وب/سرور وجود داشت و هیچ پروژه Android قابل ساختی وجود نداشت.

## فایل‌های اصلاح‌شده
- `.env.example`
- `db/schema.sql`
- `docs/راهنمای-نصب.md`
- `public/css/app.css`
- `public/index.html`
- `public/js/admin.js`
- `public/js/app.js`
- `public/js/extra.js`
- `public/js/tools.js`
- `public/manifest.json`
- `public/sw.js`
- `server/db.js`
- `server/index.js`
- `server/push.js`
- `server/routes/ai.js`
- `server/routes/fin.js`
- `server/routes/support.js`
- `server/routes/user.js`

## فایل‌های افزوده‌شده
- `android-integration/AndroidManifest-additions.xml`
- `android-integration/MainActivity-integration.java.txt`
- `android-integration/README-fa.md`
- `android-integration/firebase-gradle-additions.txt`
- `android-integration/java/com/app/cocoai/CocoAndroidBridge.java`
- `android-integration/java/com/app/cocoai/CocoFirebaseMessagingService.java`
- `android-integration/java/com/app/cocoai/CocoWebChromeClient.java`
- `android-integration/res/drawable/ic_notification.xml`

هیچ فایل اصلی حذف نشده است.

## پیوست‌های چت
- انتخاب چند فایل در رابط وب، پیش‌نمایش، نام و حجم فایل اضافه شد.
- ارسال با XMLHttpRequest انجام می‌شود تا درصد پیشرفت آپلود گزارش شود.
- حداکثر ۳ پیوست، ۶ مگابایت برای هر فایل و ۸ مگابایت مجموع هر پیام اعمال می‌شود.
- امضای واقعی فایل در سرور بررسی می‌شود؛ پسوند فایل به‌تنهایی ملاک نیست.
- تصویر، PDF، ویدئو و صوت در PostgreSQL نگهداری می‌شوند.
- متادیتا در `messages.attachments` ثبت می‌شود و رسانه‌ها با حذف پیام/گفتگو حذف می‌شوند.
- دریافت رسانه فقط با احراز هویت و بررسی مالکیت گفتگو مجاز است.
- مدل چت در این مسیر تصویر/PDF را فقط در صورت پشتیبانی مدل دریافت می‌کند. ویدئو و صوت ذخیره و در چت قابل پخش هستند، اما در این نسخه به مدل چت ارسال نمی‌شوند. این محدودیت در پاسخ مدل نیز اعلام می‌شود.
- ابزار مستقل صوت/ویدئوی قبلی حذف نشده است.

## اعلان‌ها
- Web Push حفظ شده و کلیک اعلان، پنجره موجود را به مسیر مقصد هدایت می‌کند.
- مسیر ثبت/حذف توکن FCM، جدول `fcm_tokens` و ارسال FCM HTTP v1 اضافه شده است.
- کلید Service Account فقط از متغیرهای محیطی خوانده می‌شود.
- کنترل فعال/غیرفعال‌سازی اعلان در تنظیمات اضافه شده است.
- FCM واقعی فقط پس از ادغام قطعات Android، تنظیم Firebase و قراردادن مقادیر محرمانه در محیط سرور کار خواهد کرد.

## ناوبری
- دکمه بازگشت به صفحات اطلاعات، ابزارها و پنل مدیریت افزوده شد.
- تاریخچه صفحات با `history.pushState` و `popstate` هماهنگ شده است.
- کد Android نمونه، بازگشت سخت‌افزاری را هم نشان می‌دهد.

## منابع قیمت
- نرخ بازار آزاد USD/تومان از منبع غیررسمی قبلی دیگر منتشر نمی‌شود و endpoint با وضعیت 503 پاسخ می‌دهد.
- قیمت طلا/سکه و نمودار آن تا اتصال منبع رسمی مورد تأیید غیرفعال شده‌اند؛ داده قدیمی به‌عنوان قیمت لحظه‌ای نمایش داده نمی‌شود.
- نرخ‌های بین‌المللی صرفاً نرخ مرجع منتشرشده ECB از provider اختصاصی Frankfurter هستند؛ cross-rate دلاری از پایه مرجع EUR مشتق می‌شود و نرخ بازار ایران نیست.
- رمزارزها جداگانه با CoinGecko و واحد USD نمایش داده می‌شوند.
- تا این بررسی، منبع رسمی قابل‌استفاده و تأییدشده برای نرخ داخلی بانک مرکزی/سنا در کد پروژه پیکربندی نشده است؛ API ساختگی اضافه نشده است.

## دیتابیس
Migration تکرارپذیر و بدون حذف داده است:
- `messages.attachments JSONB`
- جدول `media_files` با داده `BYTEA` و کلید خارجی cascade
- جدول `fcm_tokens`
- تراکنش اتمیک برای ثبت پیام و رسانه‌ها

هیچ `DROP TABLE` یا `DROP COLUMN` اضافه نشده است. جداول قدیمی و اطلاعات قبلی حذف نمی‌شوند.

## روبیکا و هویت بصری
در فایل‌های متنی پروژه، جست‌وجوی `Rubika` و `روبیکا` نتیجه‌ای نداشت. آیکون‌های PWA نیز به‌صورت بصری بررسی شدند و نشان مستقل حرف C دارند. فایل آیکون Android در ZIP وجود نداشت و قابل بررسی نبود.

## تست‌هایی که واقعاً انجام شدند
- `node --check` روی ۲۷ فایل JavaScript: بدون خطای نحوی.
- بررسی ZIP اصلی و مقایسه فایل‌ها: ۱۸ فایل تغییر، ۹ فایل افزوده (۸ فایل راهنمای/نمونه Android و همین گزارش)، صفر فایل حذف.
- جست‌وجوی متنی Rubika/روبیکا: بدون نتیجه.
- بررسی Schema برای دستورات حذف جدول/ستون: موردی اضافه نشده است.

## تست‌هایی که انجام نشدند
- اجرای Migration روی Neon واقعی، چون اتصال دیتابیس در اختیار نبود.
- تست APIها با حساب و کلیدهای واقعی.
- تست ارسال/پخش واقعی فایل روی WebView گوشی.
- تست FCM در حالت foreground/background و کلیک اعلان.
- build کردن APK، چون پروژه Android اصلی و فایل‌های Gradle/Manifest/MainActivity موجود نبودند.
- تست استقرار Belmo و بررسی واقعی کافه‌بازار.

## فایل‌های Android لازم برای تکمیل قطعی
لطفاً کل پروژه Android را بفرستید یا حداقل:
- `MainActivity.java` یا `MainActivity.kt`
- `AndroidManifest.xml`
- `app/build.gradle` یا `app/build.gradle.kts`
- `settings.gradle` و Gradle سطح پروژه
- WebViewClient/WebChromeClient فعلی
- `google-services.json` در صورت راه‌اندازی Firebase
- کلاس‌ها و منطق فعلی مجوزها و اعلان‌ها

نمونه‌های موجود در `android-integration/` قطعات ادغام‌اند و بدون پروژه Android اصلی قابل build یا تأیید نهایی نیستند.
