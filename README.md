# Chesster ♟

Game belajar catur buat naik dari ~400 ke 1000+ ELO, plus main online lawan manusia. Desktop & mobile, ID + EN.

- **Belajar**: 11 pelajaran interaktif (termasuk baca notasi), latihan petak, opening trainer, middlegame, latihan mat, Kelas Master.
- **Puzzle**: ±3.000 puzzle asli dari [database Lichess](https://database.lichess.org/#puzzles) (CC0), 18 tema, rating 400–2200, tiap salah dijelasin.
- **Kurikulum**: unit per pola, latihan terbimbing, ujian, ulangan berjarak.
- **Main vs Bot**: 15 bot + 16 legenda, coach Pino, timer bullet/blitz/rapid.
- **Online**: cari lawan otomatis (matchmaking per waktu), undang teman lewat link, rating Elo, papan peringkat. Server yang jadi wasit (cek langkah + jam), jadi nggak bisa dicurangi dari browser.
- **Akun**: login Google atau link email (tanpa password). Progres sinkron antar-device. Tanpa akun tetap bisa main semua (online sebagai tamu, unrated).

```bash
npm install
npm run server       # API + game server di :8787 (Node 22+)
npm run dev          # http://localhost:5173 (proxy /api dan /ws ke :8787)
npm run build        # static site di dist/
npm run check        # validasi konten catur + logika coach
npm run test:server  # tes end-to-end server: login, keamanan, matchmaking, rating
npm run puzzles      # ambil ulang puzzle dari Lichess
```

Di dev, login email nggak kirim email: link-nya dicetak di log `npm run server`.

## Deploy (VPS)

Dua bagian: nginx nyajiin `dist/` dan nerusin `/api` + `/ws` ke server Node (systemd).

```bash
# 1. di VPS, sekali saja
sudo useradd --system --home /opt/chesster chesster
sudo git clone https://github.com/ArzakaRaffan/chesster.git /opt/chesster
cd /opt/chesster && sudo npm ci --omit=dev && sudo mkdir -p data && sudo chown -R chesster: data
sudo cp deploy/.env.example .env && sudo chmod 600 .env && sudo chown chesster: .env   # lalu isi .env
sudo cp deploy/chesster.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now chesster
sudo cp deploy/nginx.conf /etc/nginx/sites-available/chesster && sudo ln -s ../sites-available/chesster /etc/nginx/sites-enabled/
sudo certbot --nginx -d chess.trackster.dev

# 2. tiap update
cd /opt/chesster && sudo git pull && sudo npm ci --omit=dev && sudo systemctl restart chesster
npm ci && npm run build && rsync -av --delete dist/ user@vps:/var/www/chesster/   # dari laptop (atau build di VPS)
```

Isi `.env` (lihat [deploy/.env.example](deploy/.env.example)):

- `ORIGIN`: alamat persis situsnya, misalnya `https://chess.trackster.dev`. Wajib benar: cookie, cek CSRF, dan WebSocket bergantung ke sini.
- `RESEND_API_KEY` + `MAIL_FROM`: login lewat email (pakai akun Resend yang sama kayak routster, domain `trackster.dev` harus sudah terverifikasi di Resend).
- `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (opsional): Google Cloud Console → Credentials → OAuth client ID (Web). Redirect URI: `https://chess.trackster.dev/api/auth/google/callback`.
- `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET` (opsional, disarankan): Cloudflare Turnstile di form email, biar nggak dipakai spam.
- `TRUST_PROXY`: `1` kalau langsung ke VPS, `cloudflare` kalau lewat proxy Cloudflare (oranye) dan VPS cuma nerima dari Cloudflare.

Setelah HTTPS jalan, buka komentar `Strict-Transport-Security` di nginx.conf.

## Keamanan (ringkas)

- Session: token acak di cookie `HttpOnly; Secure; SameSite=Lax`, yang disimpan di DB cuma hash SHA-256-nya.
- Login email: link sekali pakai, 15 menit, disimpan sebagai hash. Halaman link cuma nampilin tombol, jadi scanner email nggak bisa "makan" link-nya.
- Google: parameter `state` dicek, email harus terverifikasi Google.
- CSRF: semua request yang ngubah data wajib `Origin` = `ORIGIN`. WebSocket juga dicek origin-nya.
- Rate limit per IP dan per email (login, API, socket, pesan game).
- Game: server validasi tiap langkah pakai chess.js dan pegang jamnya sendiri.
- Nama pemain dibatasi huruf/angka/_/- dan di-escape waktu ditampilkan. CSP ketat di nginx (`vite preview` ikut kirim CSP yang sama buat ngetes).
- systemd: jalan sebagai user `chesster`, filesystem read-only kecuali `data/`.
- Hapus akun: langsung hapus user, session, dan progres di server.

Batasan yang diketahui: game yang lagi jalan hilang kalau server di-restart (state live ada di memori), dan rate limit cuma untuk satu proses.

Engine: Stockfish 19 lite (WASM). Board: Lichess chessground. Lisensi GPL-3.0 (mengikuti keduanya).
