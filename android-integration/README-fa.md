# قطعات ادغام Android برای Coco AI

این پوشه نمونه‌های ادغام است، نه پروژه Android کامل. ZIP اصلی فاقد `MainActivity`، Manifest و Gradle بود؛ بنابراین نمی‌توانستم کلاس اصلی را با اطمینان اصلاح یا APK بسازم.

## انتخاب فایل در WebView
- `CocoWebChromeClient.java` متد `onShowFileChooser` را پیاده‌سازی می‌کند.
- در `MainActivity-integration.java.txt` نمونه اتصال و `onActivityResult` آمده است.
- از Document Picker سیستم استفاده می‌شود؛ مجوز گسترده حافظه لازم نیست.
- برای چند فایل، input وب باید `multiple` داشته باشد و WebChromeClient نتیجه `ClipData` را تحویل می‌دهد.

## اعلان بومی
- `CocoFirebaseMessagingService.java` پیام FCM را به اعلان Android تبدیل می‌کند.
- `CocoAndroidBridge.java` با `WebViewCompat.addWebMessageListener` فقط برای مبدأ HTTPS مورد اعتماد و فقط پیام‌های main frame را می‌پذیرد؛ سپس توکن FCM را پس از ورود ثبت می‌کند.
- نمونه Manifest و وابستگی‌های Gradle در فایل‌های جداگانه هستند.
- `ic_notification.xml` نمونه آیکون تک‌رنگ اعلان است.

## نکات ضروری ادغام
1. شناسه بسته باید `com.app.cocoai` باشد.
2. آدرس `YOUR_COCO_DOMAIN` را با دامنه واقعی سرور جایگزین کنید.
3. رابط `CocoAndroidBridge.install(webView, "https://YOUR_COCO_DOMAIN")` را با مبدأ دقیق برنامه نصب کنید. از `addJavascriptInterface` عمومی برای این bridge استفاده نکنید.
4. مجوز `POST_NOTIFICATIONS` را فقط در Android 13+ و هنگام نیاز از کاربر بگیرید.
5. برای انتخاب فایل از SAF استفاده شده و مجوزهای عمومی `READ_EXTERNAL_STORAGE` یا `MANAGE_EXTERNAL_STORAGE` اضافه نکنید.
6. کد `MainActivity` باید با معماری واقعی پروژه ادغام شود. نمونه متنی را عیناً جایگزین کل Activity نکنید.
7. Firebase Service Account فقط در تنظیمات محرمانه Belmo قرار می‌گیرد. کلید خصوصی داخل APK یا مخزن Git قرار نگیرد.
8. پس از ادغام باید روی دستگاه واقعی، انتخاب چند فایل، برگشت از Picker، مجوز اعلان، دریافت FCM در foreground/background و کلیک اعلان آزمایش شود.

## فایل‌هایی که برای تکمیل قطعی لازم است
پوشه کامل Android یا فایل‌های زیر را بفرستید:
- `MainActivity.java` یا `MainActivity.kt`
- `AndroidManifest.xml`
- `app/build.gradle` یا `.kts`
- `settings.gradle` و Gradle سطح پروژه
- کلاس فعلی WebViewClient/WebChromeClient
- `google-services.json` (اگر Firebase قبلاً تنظیم شده است)
- منطق فعلی مدیریت مجوزها و اعلان‌ها

بدون این فایل‌ها، قطعات بالا نمونه ادغام هستند و قابل ادعای build/test نیستند.
\nبرای Android 13+، پس از توضیح کاربرد اعلان به کاربر، `POST_NOTIFICATIONS` را با API مجوزهای زمان اجرا درخواست کنید. مجوزهای عمومی حافظه لازم نیستند.\n