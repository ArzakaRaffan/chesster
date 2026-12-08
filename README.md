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

Engine: Stockfish 19 lite (WASM). Board: Lichess chessground. Lisensi GPL-3.0 (mengikuti keduanya).
