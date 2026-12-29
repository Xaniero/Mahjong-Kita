# Meja Mahjong 3D Multiplayer (Hong Kong & Riichi)

Game Mahjong tradisional 4 pemain berbasis Web (Node.js + Socket.IO + Three.js 3D) yang mendukung **2 mode permainan**, **Bot AI**, **Pilih Karakter & Reaksi**, **Mode Buta Warna**, **Urut Otomatis/Manual**, dan **Mode Penonton (Spectate)**.

## Setup Ngrok (Sekali Saja untuk Main Jarak Jauh)
1. Daftar gratis tanpa kartu kredit di `https://dashboard.ngrok.com/signup`.
2. Salin **Authtoken** dari dashboard Ngrok, lalu jalankan sekali di PowerShell:
   ```powershell
   ngrok config add-authtoken TOKEN_KAMU
   ```
3. *(Opsional — direkomendasikan)* Klaim 1 **Static Domain** gratis di dashboard Ngrok (`Domains`), lalu simpan nama domainnya (contoh `nama-tetap.ngrok-free.app`) ke dalam file `ngrok-domain.txt` di folder ini agar link tidak pernah berubah.

## Cara Menyalakan & Mematikan Game (1 Klik)
- **Menyalakan:** klik dua kali **`nyalakan-game.bat`**.
  - Membuka server lokal (`http://localhost:3000`) dan jendela **Ngrok** (`https://...ngrok-free.app`) untuk temanmu.
- **Mematikan:** klik dua kali **`matikan-game.bat`**.
  - Menghentikan server port 3000 dan memutus Ngrok dengan bersih.

## Pengujian Otomatis
```powershell
npm test
```
