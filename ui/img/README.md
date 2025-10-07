# تصاویر مورد نیاز

برای استفاده از پروژه، تصاویر زیر را در این پوشه قرار دهید:

## لوگوهای هدر (50x50 پیکسل):
- `logo1.png` - لوگوی اول (سمت راست)
- `logo2.png` - لوگوی دوم (سمت راست)
- `logo3.png` - لوگوی سوم (سمت چپ)
- `logo4.png` - لوگوی چهارم (سمت چپ)

## تصویر پس‌زمینه:
- `background.jpg` - تصویر پس‌زمینه اصلی (حداقل 1920x1080 پیکسل)

## نمونه‌های موقت:
برای تست، می‌توانید از تصاویر رنگی ساده استفاده کنید:

```bash
# ایجاد تصاویر 50x50 برای لوگوها
convert -size 50x50 xc:blue logo1.png
convert -size 50x50 xc:green logo2.png
convert -size 50x50 xc:red logo3.png
convert -size 50x50 xc:yellow logo4.png

# ایجاد پس‌زمینه
convert -size 1920x1080 gradient:blue-purple background.jpg
```
