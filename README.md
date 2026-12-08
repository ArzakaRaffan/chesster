# Chesster ♟

Game belajar catur buat naik dari ~400 ke 1000 ELO. Desktop & mobile, jalan penuh di browser (tanpa backend).

- **Climb**: roguelike. Pino si Pion maju dari baris 2 ke 8: ruang puzzle → duel bot (400 → 1200).
- **Main vs Bot**: 7 bot (400–1500) dengan coach Pino: peringatan blunder, hint, panah ancaman, eval bar, review + Retry.
- **Puzzle**: 1.098 puzzle asli dari [database Lichess](https://database.lichess.org/#puzzles) (CC0), per tema.
- **Belajar**: 10 pelajaran, 6 opening trainer, latihan skakmat, Kelas Master (game asli Morphy, Légal, Réti).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output static di dist/ (bisa di-host di mana saja)
npm run check    # validasi konten catur + logika coach
npm run puzzles  # ambil ulang sampel puzzle dari Lichess
```

## Deploy (VPS)

Hasil build cuma file statis, jadi nggak ada proses Node yang jalan di server.

1. `npm ci && npm run build`. Hasilnya ada di `dist/` (termasuk `dist/stockfish/`).
2. Copy `dist/` ke server, misalnya `rsync -av --delete dist/ user@vps:/var/www/chesster/`.
3. Pakai [deploy/nginx.conf](deploy/nginx.conf), ganti `server_name`, lalu reload nginx.
4. Pasang HTTPS: `sudo certbot --nginx -d domainmu`. Ini wajib buat tombol Salin/Kirim di HP, dan dianjurkan buat WebRTC.

**Lawan teman** pakai PeerJS. Default-nya server sinyal publik gratis `0.peerjs.com`, yang cuma dipakai buat nyambungin dua pemain. Langkah caturnya tetap langsung antar-browser. Kalau mau pakai server sendiri:

```bash
npx -p peer peerjs --port 9000 --path /peer   # jalankan di VPS (pakai pm2/systemd biar awet)
VITE_PEER_HOST=domainmu VITE_PEER_PATH=/peer npm run build
```

Lalu buka komentar blok `location /peer/` di nginx.conf. Port default 443 (https). Kalau beda, set `VITE_PEER_PORT`.

Engine: Stockfish 19 lite (WASM). Board: Lichess chessground. Lisensi GPL-3.0 (mengikuti keduanya).
