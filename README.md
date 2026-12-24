# Chesster ♟

Game belajar catur buat naik dari ~400 ke 1000+ ELO, plus main online lawan manusia. Desktop & mobile, ID + EN. Bisa di-install (PWA); main lawan bot, puzzle, dan pelajaran tetap jalan offline.

- **Belajar**: 11 pelajaran interaktif (termasuk baca notasi), latihan petak, opening trainer, middlegame, latihan mat, Kelas Master.
- **Puzzle**: ±3.000 puzzle asli dari [database Lichess](https://database.lichess.org/#puzzles) (CC0), 18 tema, rating 400–2200, tiap salah dijelasin. Puzzle harian (sama buat semua orang) plus streak.
- **Kurikulum**: unit per pola, latihan terbimbing, ujian, ulangan berjarak.
- **Main vs Bot**: 15 bot + 49 legenda, coach Pino, timer bullet/blitz/rapid. Game tanpa bantuan dapet rating bot (Glicko), game dibantu nggak dihitung.
- **Pesta**: 10 varian (3 Skak, Raja Bukit, Perang Pion, Acak 960, Titip Bidak, Atom, Catur Terbalik, Balap Raja, Gerombolan Pion, Kabut Perang), Hand & Brain 2v2, Bughouse 2v2 di dua papan, Catur Berempat (4 pasukan di 1 papan gaya Chaturaji, raja bisa dimakan, bebas atau tim 2v2), dan Tur Varian. Main berdua di satu HP, lawan bot, atau undang teman lewat link (unrated, server tetap jadi wasit). Kabut Perang online: server cuma ngirim apa yang kelihatan buat tiap pemain. Bughouse, Hand & Brain, dan Catur Berempat online: room 4 kursi lewat link, kursi kosong dimainin bot di server. Aturannya dari [chessops](https://github.com/niklasf/chessops).
- **Online**: cari lawan otomatis (matchmaking per waktu), undang teman lewat link, rating Glicko-1 kayak chess.com (rating + RD, tanda ? kalo masih sementara), klasemen online dan lawan bot di `#/leaderboard`. Server yang jadi wasit (cek langkah + jam), jadi nggak bisa dicurangi dari browser. Reaksi cepat (GG, Mantap!, Waduh, ...) di game online dan room, tanpa chat bebas.
- **Analisis**: review Stockfish buat game lawan bot, game online (dari layar akhir atau profil), atau PGN tempelan. Papan analisis bebas dari posisi/FEN mana aja, 3 jalur terbaik. Di desktop langkah bisa diketik (`e4`, `Nf3`).
- **Salahmu sendiri** (`#/mistakes`): ambil 20 game publik terakhir dari Lichess atau Chess.com pakai username, Stockfish cari blunder dan kesalahannya di browser, dikelompokin per jenis, terus bisa diulang kayak puzzle.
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

# 2. tiap update: otomatis lewat GitHub Actions (lihat bawah), atau manual:
sudo /usr/local/bin/chesster-deploy     # = deploy/update.sh: pull, build, rsync ke /var/www/chesster, restart
```

### Deploy otomatis (GitHub Actions)

Tiap push ke `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) jalanin `npm run check` + build dulu. Kalau lolos, dia SSH ke VPS dan jalanin `chesster-deploy`. Push ke `main` = langsung live.

Setup sekali:

```bash
# di VPS
sudo apt install -y rsync
sudo adduser --disabled-password --gecos "" deploy
sudo install -m 755 -o root -g root /opt/chesster/deploy/update.sh /usr/local/bin/chesster-deploy
echo 'deploy ALL=(root) NOPASSWD: /usr/local/bin/chesster-deploy' | sudo tee /etc/sudoers.d/chesster-deploy
sudo chmod 440 /etc/sudoers.d/chesster-deploy && sudo visudo -cf /etc/sudoers.d/chesster-deploy

# di laptop: kunci khusus deploy (tanpa passphrase, cuma dipakai GitHub)
ssh-keygen -t ed25519 -N "" -C chesster-deploy -f chesster-deploy

# di VPS: kunci itu cuma boleh jalanin deploy, nggak bisa shell
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo 'command="sudo /usr/local/bin/chesster-deploy",restrict <isi chesster-deploy.pub>' | sudo tee /home/deploy/.ssh/authorized_keys
sudo chown deploy: /home/deploy/.ssh/authorized_keys && sudo chmod 600 /home/deploy/.ssh/authorized_keys

# di laptop: secrets repo (butuh gh CLI), lalu hapus file kuncinya
gh secret set VPS_HOST --body "<ip VPS>"
gh secret set VPS_USER --body deploy
gh secret set VPS_SSH_KEY < chesster-deploy
ssh-keyscan -H <ip VPS> | gh secret set VPS_KNOWN_HOSTS    # pakai IP, bukan domain (Cloudflare proxy); cek fingerprint-nya sama dengan VPS
# VPS_PORT opsional (default 22)
```

Selama secrets belum diisi, workflow cuma build dan lewatin deploy. `chesster-deploy` sengaja salinan milik root: kalau `deploy/update.sh` berubah, ulangi baris `sudo install …` di atas.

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
- Backup: tiap server start (sebelum migrasi) dan tiap hari, DB disalin ke `data/backups/`, disimpan 7 hari terakhir. Masih satu disk sama DB-nya, jadi kalau mau aman beneran salin folder itu ke tempat lain.
- Nama tiruan: nama dinormalisasi NFKC dan campuran huruf Latin/Cyrillic/Yunani ditolak. Tamu nggak bisa pake nama pemain terdaftar.

Batasan yang diketahui: game yang lagi jalan hilang kalau server di-restart (state live ada di memori), dan rate limit cuma untuk satu proses.

Engine: Stockfish 19 lite (WASM). Board: Lichess chessground. Lisensi GPL-3.0 (mengikuti keduanya).
