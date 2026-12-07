# Liva LiveWatch — Multi-Stream TV Monitoring Desktop App

Aplikasi desktop (Electron) untuk memantau banyak layar **TikTok Live** dan **Shopee Live** secara bersamaan dalam 1 grid di PC / TV monitoring studio.

## Fitur Utama
- **Multi-Stream Grid (3 / 4 / 5 / 6 layar per baris)** tanpa terkena blokir `X-Frame-Options` browser biasa.
- **TikTok Live tanpa login**: cukup masukkan `@username` atau link live TikTok.
- **Shopee Live**: klik tombol **SP** di samping judul `LIVA LIVEWATCH` untuk login 1 kali menggunakan akun penonton biasa; sesi login tersimpan permanen di PC monitoring.
- **Sinkronisasi Otomatis dari Server Liva**: masukkan URL server Liva (`https://system.livaagency.com`) + akun Admin untuk menarik seluruh daftar stream dari menu **Live Operations**.
- **Kontrol Audio & Fokus**: semua layar otomatis mute di awal, bisa unmute per layar, reload, atau perbesar 1 layar penuh.

## Cara Menjalankan di PC Monitoring (Windows / Mac)
```bash
cd livewatch-desktop
npm install
npm start
```

## Cara Build Jadi Aplikasi `.exe` (Windows) atau `.dmg` (Mac)
```bash
# Untuk Windows (.exe)
npm run build:win

# Untuk macOS (.dmg)
npm run build:mac
```
Hasil installer akan muncul di folder `livewatch-desktop/dist/`.
