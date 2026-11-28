# Watermark Foto

Aplikasi web (PWA) untuk memberi watermark username pada foto sebelum diunggah ke X/Twitter.
Dibuat dengan Svelte 5 + Vite. Semua proses berjalan di perangkat Anda, tanpa server.

## Fitur
- Watermark teks (satu atau berulang diagonal), ukuran, transparansi, rotasi, warna putih/hitam
- Geser dengan satu jari, cubit dengan dua jari
- Panduan crop 16:9 untuk timeline X
- Sampai 4 foto sekaligus, pengaturan sama untuk semuanya
- Foto diperkecil maksimal 4096 px, JPEG di bawah 5 MB, EXIF/GPS dibuang
- Bagikan langsung ke aplikasi X lewat menu share HP
- PWA: bisa dipasang ke home screen, jalan offline, dan (Android) muncul di menu Bagikan galeri

## Jalankan lokal
```bash
npm install
npm run dev
```

## Deploy ke GitHub Pages
1. Buat repository di GitHub, lalu push proyek ini ke branch `main`.
2. Di repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Setiap push ke `main` akan membangun dan men-deploy otomatis lewat `.github/workflows/deploy.yml`.
4. Alamatnya: `https://USERNAME.github.io/NAMA-REPO/`

Build memakai path relatif (`base: './'`), jadi tidak perlu mengubah konfigurasi untuk nama repo apa pun.

## Memasang di HP
- **Android (Chrome)**: menu ⋮ → *Install app*. Setelah terpasang, buka galeri → pilih foto → Bagikan → *Watermark Foto*.
- **iPhone (Safari)**: tombol Bagikan → *Add to Home Screen*. Fitur muncul di menu Bagikan galeri tidak tersedia di iOS.

## Struktur
```
src/
  App.svelte                 alur utama (pilih foto, bagikan, simpan, share target)
  components/Preview.svelte  kanvas pratinjau + gestur geser/cubit
  components/Controls.svelte panel pengaturan
  lib/watermark.js           menggambar watermark
  lib/image.js               decode, resize, ekspor JPEG
  lib/settings.svelte.js     pengaturan reaktif + localStorage
public/
  sw.js                      service worker (offline + penerima Share Target)
  manifest.webmanifest
```

## Catatan
- Setelah mengubah `public/sw.js`, naikkan nama cache (`wm-shell-v1` → `v2`) agar pengguna mendapat versi baru.
- Batas X (5 MB, 4096 px, 4 foto) bisa berubah; sesuaikan konstanta di `src/lib/image.js` dan `src/App.svelte`.
