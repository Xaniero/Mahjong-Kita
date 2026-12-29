---
title: Meja Mahjong 3D
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# Meja Mahjong Multiplayer (Hong Kong & Riichi)

Game Mahjong tradisional 4 pemain berbasis Web (Node.js + Socket.IO) yang mendukung **2 mode permainan** dalam satu meja:
- **Mode Hong Kong (Klasik)** — ramah pemula, pilihan syarat `0 / 1 / 3 Fan`.
- **Mode Riichi (Jepang)** — aturan kompetitif lengkap (Riichi, Dora, Ura Dora, Furiten, Yaku dasar sampai Yakuman).
- **Bot AI Pengisi Kursi Kosong** — bisa main 1, 2, 3, atau 4 orang.

## Cara Menyalakan & Mematikan Game (1 Klik)
- **Menyalakan game + link online teman:** klik dua kali **`nyalakan-game.bat`** (atau `mulai-main.bat`).
  - Jendela **`Mahjong Server (Port 3000)`** menyalakan server lokal di `http://localhost:3000`.
  - Jendela **`Mahjong Tunnel (Link Teman)`** memunculkan link publik `https://...serveousercontent.com` untuk dibagikan ke teman.
- **Mematikan game + memutus akses internet:** klik dua kali **`matikan-game.bat`**.
  - Otomatis menghentikan server port 3000 dan menutup tunnel publik dengan bersih.

## Cara Main Bareng Teman Jarak Jauh (Beda Kota / Beda Wi-Fi)

### Cara A — Paling Cepat (Tanpa Akun, Langsung dari Laptopmu)
1. Pasang `cloudflared` sekali saja di PowerShell:
   ```powershell
   winget install --id Cloudflare.cloudflared
   ```
2. Klik dua kali **`mulai-main.bat`**.
3. Jendela kedua akan menampilkan link seperti `https://contoh-nama.trycloudflare.com`.
4. Buka link tersebut, buat room, lalu klik **Salin Link Undangan** dan kirim ke temanmu.
   *(Catatan: laptopmu harus tetap menyala selama permainan berlangsung).*

### Cara B — Online Permanen Gratis (Deploy ke Render.com)
1. Upload folder `mahjong-multiplayer` ini ke repository GitHub milikmu.
2. Buka [render.com](https://render.com) -> **New +** -> **Blueprint** (atau **Web Service**) dan pilih repo GitHub tersebut.
3. Render otomatis membaca `render.yaml`, memasang paket, dan memberi link permanen `https://...onrender.com`.
   *(Catatan paket gratis Render: server tidur jika 15 menit tidak dipakai, jadi saat baru dibuka perlu tunggu ~30–50 detik).*

## Pengujian Otomatis
Jalankan unit test dan simulasi permainan penuh:
```powershell
npm test
```
