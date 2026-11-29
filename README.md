# QR Morph Studio

Editor QR lokal berbasis React, TypeScript, dan Three.js. Matriks QR asli berubah menjadi model voxel 3D dengan transisi morph dua arah. Model 3D adalah artwork dekoratif; **mode Scan** menampilkan QR 2D yang berisi data pengguna dan dapat diuji dengan decoder lokal.

## Menjalankan

Persyaratan: Node.js 20.19+ atau 22.12+ dan npm.

```bash
npm ci
npm run dev
```

Buka alamat yang ditampilkan Vite. Untuk paket produksi:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

Folder `dist/` dapat diunggah ke static hosting. Aplikasi ini tidak memerlukan backend atau akun.

## Fitur saat ini

- Konten URL, teks bebas, generator cepat **Wi-Fi**, dan **WhatsApp**, ECC L/M/Q/H, palet warna cepat, indikator rasio kontras, dan quiet zone QR.
- Pilihan pola modul QR: **Kotak**, **Membulat**, dan **Titik** dengan finder pattern presisi.
- Dua puluh empat model voxel prosedural 3D dengan filter kategori (Alam, Bangunan, Karakter, Benda) dan thumbnail isometrik 3D: pohon, rumah, bunga, hati, robot, gunung, mobil, kucing, hadiah, planet, kota, roket, kastil, penguin, kopi, UFO, dino, kamera, pulau, piala, jamur, mercusuar, astronot, dan arkade. Setiap model dapat diubah warna utama/aksen, resolusi, ukuran/jarak kubus, material (Matte Clay, Glossy Ceramic, Satin Metal), variasi seed, sudut kamera (Iso/Depan/Atas) dengan transisi halus, orbit kamera, putar otomatis 360°, cahaya, tema atmosfer, dan latar.
- Mode Objek dibingkai dengan kubus bertepi bevel halus, pencahayaan 3 titik + hemisphere, diorama bertema per model, dan partikel bergerak halus.
- Lima gaya morph dua arah (**Gelombang**, **Pusaran**, **Ledakan**, **Susun**, dan **Orbit**), morph langsung 3D antar-model saat mengganti objek, animasi idle hidup per bagian model (api roket, uap kopi, asap cerobong, suar mercusuar, kibaran bendera, daun, ekor, lampu UFO, dll.), serta jeda scan pada loop.
- Logo PNG/JPG/WebP diproses lokal, dikecilkan hingga 2048 px dan disimpan di IndexedDB.
- Validasi decode lokal dengan `jsQR` pada beberapa ukuran gambar, termasuk QR padat. Finder pattern dirender utuh agar gaya titik dan membulat lebih mudah dipindai. Ekspor QR PNG diblokir saat validasi benar-benar gagal.
- Ekspor **QR PNG**, **QR SVG vektor**, **Artwork PNG**, **Video morph WebM**, **Model 3D (.glb)**, dan proyek **JSON** portabel termasuk logo.
- Autosave konfigurasi ke localStorage, undo/redo (50 snapshot), editor responsif.

## Pengujian kamera fisik

[@haciatech melaporkan satu uji awal](https://github.com/ayataal-dev/qr-morph-studio/issues/1#issuecomment-7252821513) pada tampilan QR 2D di mode Scan. Ini adalah laporan penguji, bukan hasil benchmark atau jaminan kompatibilitas perangkat.

| Kasus | Perangkat dan pemindai | Hasil yang dilaporkan | Detail yang belum dicatat |
| --- | --- | --- | --- |
| Tautan web pada tampilan Scan | Android 15, pemindai bawaan | QR terbaca; hasil pindai dilaporkan sama dengan input | Model ponsel, ECC, gaya modul, dan payload input lengkap |

Ekspor QR PNG/SVG, teks panjang, QR berlogo, dan kondisi cetak masih perlu diuji dengan kamera fisik. [Issue #1](https://github.com/ayataal-dev/qr-morph-studio/issues/1) tetap menjadi tempat pencatatan hasil uji tambahan.



## Batasan

Status “Valid lokal” berarti hasil render berhasil didekode oleh `jsQR`, bukan jaminan semua kamera dan kondisi cetak. Satu laporan uji kamera fisik pada tampilan Scan tersedia di atas; validasi lintas perangkat dan benchmark belum dilakukan. Ekspor artwork dan preview 3D memerlukan WebGL. Impor proyek mendukung `schemaVersion: 1` saja. Ekspor video memerlukan dukungan `MediaRecorder` + `captureStream` (umumnya Chromium/Firefox; Safari/iOS dapat berbeda), menghasilkan rekaman 960 × 960 berisi jeda Scan, morph, putaran objek, dan kembali ke Scan. Video adalah rekaman preview dekoratif, bukan jaminan bahwa frame objek dapat dipindai.

Semua payload dan gambar diproses dalam browser; aplikasi tidak mengunjungi URL yang dimasukkan. Tidak ada analytics atau API eksternal saat aplikasi dijalankan.
