ساخت اپ اندروید با GitHub (بدون Android Studio)

۱) کل پروژه را (با پوشه‌های mobile و .github) در مخزن GitHub بگذارید.
۲) در GitHub برو به تب Actions ← «Android APK» ← Run workflow.
۳) بعد از حدود ۵ تا ۸ دقیقه، پایین همان اجرا در بخش Artifacts فایل coco-apk را دانلود کنید.
۴) داخلش app-debug.apk است؛ روی گوشی نصب کنید.

اپ آدرس سایت را باز می‌کند؛ پس هر تغییر سایت بدون ساخت دوباره APK اعمال می‌شود.
اگر آدرس سایت عوض شد، آن را در mobile/capacitor.config.json (خط url) عوض کنید.
اعلان وقتی برنامه کاملاً بسته است به Firebase نیاز دارد که در این نسخه نیست.
