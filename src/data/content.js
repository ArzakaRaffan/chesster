// Lessons, opening lines and checkmate drills. Every FEN/move here is validated by `npm run check`.

export const LESSONS = [
  {
    id: 'hanging',
    title: 'Jangan Gantung Bidak',
    tag: 'Paling penting',
    body: `
<p>Nilai bidak: <b>Pion 1 · Kuda 3 · Gajah 3 · Benteng 5 · Ratu 9</b>. Raja tak ternilai.</p>
<p>Bidak <b>tergantung</b> (hanging) = diserang tapi <b>tidak dilindungi</b>, atau diserang oleh bidak yang <b>lebih murah</b> (misal ratu diserang pion).</p>
<p>Di rating 400–800, mayoritas game dimenangkan oleh pemain yang <b>lebih sedikit menggantung bidak</b>. Bukan yang hafal opening paling banyak.</p>
<p>Di diagram: pion e5 hitam diserang kuda f3 dan tidak ada yang melindungi. Putih bisa ambil gratis.</p>`,
    diagram: { fen: 'rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', shapes: [{ orig: 'f3', dest: 'e5', brush: 'green' }, { orig: 'e5', brush: 'red' }] },
    practice: { theme: 'hangingPiece' },
  },
  {
    id: 'cct',
    title: 'Rutinitas Sebelum Melangkah',
    tag: 'Kebiasaan',
    body: `
<p>Sebelum <b>setiap</b> langkah, tanya 3 hal (Check · Capture · Threat):</p>
<ol>
<li><b>Langkah lawan barusan mengancam apa?</b> Ada bidakku yang diserang? Ada skak/skakmat mengancam?</li>
<li><b>Ada skak, makan, atau ancaman untukku?</b> Cek dulu langkah yang paling memaksa.</li>
<li><b>Setelah langkahku, apa yang jadi tidak terlindungi?</b> Bayangkan bidakmu sudah pindah, lalu lihat dari sisi lawan.</li>
</ol>
<p>Butuh 10 detik. Ini satu kebiasaan yang paling cepat menaikkan rating dari 500 ke 1000.</p>
<p>Di mode Main, tombol <b>👁 Ancaman</b> menandai bidak yang tergantung: <span class="red">merah</span> = punyamu, <span class="green">hijau</span> = punya lawan (bisa kamu makan).</p>`,
    practice: { theme: 'hangingPiece' },
  },
  {
    id: 'opening',
    title: 'Prinsip Pembukaan',
    tag: 'Opening',
    body: `
<ol>
<li><b>Kuasai tengah</b> dengan pion: e4/d4 (putih), e5/d5 (hitam).</li>
<li><b>Kembangkan kuda & gajah</b> ke petak aktif. Kuda biasanya sebelum gajah.</li>
<li><b>Rokade</b> sebelum langkah ~10. Raja di tengah = sasaran empuk.</li>
<li><b>Jangan gerakkan bidak yang sama dua kali</b> kecuali terpaksa.</li>
<li><b>Jangan keluarkan ratu terlalu cepat.</b> Lawan akan mengusirnya sambil berkembang.</li>
<li><b>Hubungkan benteng</b>: setelah bidak kecil keluar & rokade, benteng saling melindungi.</li>
</ol>
<p>Di diagram: kedua pihak sudah ikuti semua prinsip. Tengah dikuasai, kuda & gajah aktif, putih sudah rokade.</p>`,
    diagram: { fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5', shapes: [] },
    practice: { openings: true },
  },
  {
    id: 'fork',
    title: 'Fork (Garpu)',
    tag: 'Taktik',
    body: `
<p><b>Fork</b> = satu bidak menyerang dua (atau lebih) bidak lawan sekaligus. Lawan cuma bisa menyelamatkan satu.</p>
<p><b>Kuda</b> adalah raja fork karena loncatannya sulit dilihat. Fork paling mematikan: <b>skak + serang ratu/benteng</b> ("royal fork"), karena lawan wajib urus skak dulu.</p>
<p>Cara mencari: lihat petak yang bisa didatangi bidakmu, lalu cek apakah dari sana ia menyerang 2 target bernilai.</p>
<p>Di diagram: Nc7+ menyerang raja e8 dan benteng a8. Raja harus menghindar, benteng dimakan.</p>`,
    diagram: { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', shapes: [{ orig: 'b5', dest: 'c7', brush: 'green' }, { orig: 'c7', dest: 'e8', brush: 'red' }, { orig: 'c7', dest: 'a8', brush: 'red' }] },
    practice: { theme: 'fork' },
  },
  {
    id: 'pin',
    title: 'Pin & Skewer',
    tag: 'Taktik',
    body: `
<p><b>Pin</b>: bidak tidak bisa (atau tidak boleh) bergerak karena di belakangnya ada bidak yang lebih berharga. Kalau di belakangnya raja, bergerak itu ilegal.</p>
<p>Di diagram: gajah b5 mem-pin kuda c6 ke raja e8. Kuda itu "lumpuh". Serang bidak yang ter-pin dengan pion!</p>
<p><b>Skewer</b> (tusuk sate) kebalikannya: bidak berharga di depan diserang, saat ia menghindar, bidak di belakangnya dimakan. Contoh: Ra6+ lalu Rxh6 memakan ratu.</p>`,
    diagram: { fen: 'r1bqkbnr/ppp2ppp/2np4/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', shapes: [{ orig: 'b5', dest: 'e8', brush: 'red' }, { orig: 'c6', brush: 'yellow' }] },
    diagram2: { fen: '8/8/2k4q/8/8/8/8/R5K1 w - - 0 1', shapes: [{ orig: 'a1', dest: 'a6', brush: 'green' }, { orig: 'a6', dest: 'h6', brush: 'red' }] },
    practice: { theme: 'pin' },
  },
  {
    id: 'discovered',
    title: 'Serangan Terbuka (Discovered Attack)',
    tag: 'Taktik',
    body: `
<p>Satu bidak bergerak dan <b>membuka jalur</b> bidak di belakangnya. Hasilnya dua ancaman dalam satu langkah.</p>
<p>Paling kuat: <b>discovered check</b>. Bidak yang bergerak bebas menyerang apa saja, karena lawan wajib urus skak dulu.</p>
<p>Di diagram: Nc5+ membuka skak dari benteng e1 <b>dan</b> kuda menyerang ratu b7. Ratu hilang.</p>`,
    diagram: { fen: '4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1', shapes: [{ orig: 'e4', dest: 'c5', brush: 'green' }, { orig: 'e1', dest: 'e8', brush: 'red' }, { orig: 'c5', dest: 'b7', brush: 'red' }] },
    practice: { theme: 'discoveredAttack' },
  },
  {
    id: 'mates',
    title: 'Pola Skakmat',
    tag: 'Skakmat',
    body: `
<p><b>Back-rank mate</b>: raja terkurung pion sendiri di baris belakang, lalu benteng/ratu masuk. Cegah dengan memberi raja "jendela" (misal h3/h6) saat ada waktu.</p>
<p><b>Scholar's mate</b>: Qh5/Qf3 + Bc4 menyerang f7. Kalau lawan melakukannya, tutup dengan ...g6 atau ...Qe7, jangan panik.</p>
<p>Biasakan cek <b>semua skak</b> yang kamu punya setiap langkah. Kadang salah satunya mate.</p>`,
    diagram: { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', shapes: [{ orig: 'd1', dest: 'd8', brush: 'green' }] },
    diagram2: { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', shapes: [{ orig: 'h5', dest: 'f7', brush: 'green' }, { orig: 'c4', dest: 'f7', brush: 'paleGreen' }] },
    practice: { theme: 'mateIn1' },
  },
  {
    id: 'basicmate',
    title: 'Mematikan Raja Sendirian',
    tag: 'Skakmat',
    body: `
<p>Kalau lawan tinggal raja, kamu <b>wajib</b> bisa menyelesaikan. Kalau tidak, hasilnya remis.</p>
<ol>
<li><b>Kurung</b> raja lawan ke kotak yang makin kecil (ratu jaga jarak "loncatan kuda" dari raja lawan).</li>
<li><b>Dekatkan rajamu.</b> Ratu/benteng sendirian tidak bisa mate.</li>
<li><b>Awas stalemate!</b> Kalau raja lawan tidak punya langkah legal & tidak sedang skak = remis.</li>
</ol>
<p>Latih sampai bisa tanpa mikir di bagian "Latihan Skakmat".</p>`,
    practice: { mates: true },
  },
  {
    id: 'position',
    title: 'Posisi: Bidak Aktif & Rencana',
    tag: 'Positioning',
    body: `
<ol>
<li><b>Bidak aktif > bidak pasif.</b> Kuda di tengah, gajah di diagonal terbuka, benteng di file terbuka (tanpa pion).</li>
<li><b>Benteng di baris ke-7</b> (baris ke-2 untuk hitam) menyerang pion & mengurung raja.</li>
<li><b>Keamanan raja.</b> Jangan dorong pion di depan raja yang sudah rokade tanpa alasan.</li>
<li><b>Unggul materi? Tukar bidak.</b> Makin sedikit bidak, makin mudah menang. Tertinggal? Hindari tukar.</li>
<li><b>Bingung mau ngapain?</b> Cari bidakmu yang paling jelek, lalu perbaiki posisinya.</li>
</ol>
<p>Di diagram: benteng putih menguasai file d yang terbuka dan siap masuk ke d7.</p>`,
    diagram: { fen: '2r3k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', shapes: [{ orig: 'd1', dest: 'd7', brush: 'green' }] },
    practice: { play: true },
  },
  {
    id: 'endgame',
    title: 'Endgame Dasar',
    tag: 'Endgame',
    body: `
<ol>
<li><b>Raja jadi pemain aktif.</b> Di endgame, bawa raja ke tengah.</li>
<li><b>Passed pawn harus didorong.</b> Pion tanpa penghalang pion lawan adalah calon ratu.</li>
<li><b>Benteng di belakang passed pawn</b> (punyamu atau punya lawan).</li>
<li><b>Oposisi</b>: di endgame raja+pion, raja yang berhadapan dengan jarak 1 petak dan <i>bukan</i> giliran jalan = yang menang posisi.</li>
</ol>`,
    diagram: { fen: '8/8/8/4k3/8/4K3/4P3/8 w - - 0 1', shapes: [{ orig: 'e3', dest: 'd3', brush: 'green' }] },
    practice: { theme: 'endgame' },
  },
];

// moves: [SAN, comment] for both sides, starting with white.
export const OPENINGS = [
  {
    id: 'italian', name: 'Italian Game', side: 'white',
    desc: 'Opening klasik 1.e4: cepat berkembang, gajah membidik f7, rokade cepat.',
    moves: [
      ['e4', 'Rebut tengah & buka jalan untuk gajah dan ratu.'],
      ['e5', 'Hitam juga merebut tengah.'],
      ['Nf3', 'Kembangkan kuda sambil menyerang pion e5.'],
      ['Nc6', 'Hitam melindungi e5 sambil berkembang.'],
      ['Bc4', 'Gajah ke diagonal aktif, membidik f7, titik terlemah hitam.'],
      ['Bc5', 'Hitam membalas dengan cara yang sama, membidik f2.'],
      ['c3', 'Menyiapkan d4 dan memberi jalan mundur untuk gajah.'],
      ['Nf6', 'Hitam berkembang & menyerang e4.'],
      ['d3', 'Lindungi e4 dengan tenang. Solid!'],
      ['d6', 'Hitam memperkuat e5.'],
      ['O-O', 'Rokade: raja aman, benteng siap main.'],
      ['O-O', 'Hitam juga rokade.'],
      ['Re1', 'Benteng ke file e, mendukung pion e4.'],
      ['a6', 'Hitam memberi ruang mundur untuk gajah c5.'],
      ['Bb3', 'Gajah mundur duluan agar tidak diusir dengan ...d5 atau ...Na5.'],
    ],
  },
  {
    id: 'london', name: 'London System', side: 'white',
    desc: 'Sistem 1.d4 yang mudah: setup hampir sama melawan apa saja.',
    moves: [
      ['d4', 'Rebut tengah dengan pion d.'],
      ['d5', 'Hitam membalas di tengah.'],
      ['Bf4', 'Ciri khas London: gajah keluar SEBELUM e3 supaya tidak terkurung.'],
      ['Nf6', 'Hitam berkembang.'],
      ['e3', 'Sekarang e3 aman, gajah sudah di luar. Pusat jadi kokoh.'],
      ['e6', 'Hitam membuka jalan untuk gajah f8.'],
      ['Nf3', 'Kembangkan kuda, siap rokade.'],
      ['c5', 'Hitam menantang pusat dari samping.'],
      ['c3', 'Perkuat d4. Bentuk "segitiga" pion c3-d4-e3 yang kokoh.'],
      ['Nc6', 'Hitam menambah tekanan ke d4.'],
      ['Nbd2', 'Kuda ke d2 (bukan c3) supaya tidak menghalangi pion c.'],
      ['Bd6', 'Hitam menawarkan tukar gajah.'],
      ['Bg3', 'Mundur ke g3 menjaga gajah bagus & struktur pion tetap rapi.'],
      ['O-O', 'Hitam rokade.'],
      ['Bd3', 'Gajah terakhir keluar. Berikutnya: rokade.'],
    ],
  },
  {
    id: 'italian-black', name: 'Membalas 1.e4 dengan …e5', side: 'black',
    desc: 'Sebagai hitam: balas e4 dengan e5, kembangkan bidak, rokade.',
    moves: [
      ['e4', 'Putih merebut tengah.'],
      ['e5', 'Balas langsung di tengah.'],
      ['Nf3', 'Putih menyerang e5.'],
      ['Nc6', 'Lindungi e5 sambil mengembangkan kuda.'],
      ['Bc4', 'Gajah putih membidik f7.'],
      ['Bc5', 'Balas dengan gajah aktif yang membidik f2.'],
      ['c3', 'Putih menyiapkan d4.'],
      ['Nf6', 'Kembangkan kuda & serang e4.'],
      ['d3', 'Putih melindungi e4.'],
      ['d6', 'Perkuat e5 & buka jalan gajah c8.'],
      ['O-O', 'Putih rokade.'],
      ['O-O', 'Rokade juga. Raja aman, posisi seimbang.'],
    ],
  },
  {
    id: 'scholar', name: "Menangkal Scholar's Mate", side: 'black',
    desc: 'Lawan 400–800 sering main Qh5 + Bc4. Begini cara menangkalnya lalu menghukumnya.',
    moves: [
      ['e4', 'Putih membuka.'],
      ['e5', 'Rebut tengah.'],
      ['Qh5', 'Ratu keluar cepat, menyerang e5 dan f7.'],
      ['Nc6', 'Lindungi e5 dulu.'],
      ['Bc4', 'Ancaman Qxf7# (skakmat)!'],
      ['g6', 'Tutup jalur ratu ke f7 sambil mengusirnya. JANGAN ...Nf6?? karena Qxf7#.'],
      ['Qf3', 'Ratu pindah, masih mengincar f7 lagi.'],
      ['Nf6', 'Sekarang ...Nf6 menutup diagonal ratu ke f7. Aman!'],
      ['Ne2', 'Putih berkembang.'],
      ['Bg7', 'Gajah ke diagonal panjang (fianchetto), siap rokade.'],
      ['Nbc3', 'Putih berkembang.'],
      ['d6', 'Kokohkan tengah. Kamu sudah unggul pengembangan, ratu putih cuma buang waktu.'],
    ],
  },
  {
    id: 'qgd', name: "Queen's Gambit Declined", side: 'black',
    desc: 'Balasan paling solid untuk 1.d4 sebagai hitam.',
    moves: [
      ['d4', 'Putih merebut tengah.'],
      ['d5', 'Balas langsung di tengah.'],
      ['c4', "Queen's Gambit: putih menawarkan pion c untuk menarik pion d5 dari tengah."],
      ['e6', 'Tolak dengan sopan: lindungi d5 dengan pion. Super solid.'],
      ['Nc3', 'Putih menambah tekanan ke d5.'],
      ['Nf6', 'Kembangkan kuda, lindungi d5 lagi.'],
      ['Bg5', 'Putih mem-pin kuda f6 ke ratu.'],
      ['Be7', 'Lepas pin dengan gajah, sekalian siap rokade.'],
      ['e3', 'Putih membuka jalan gajah f1.'],
      ['O-O', 'Rokade. Raja aman.'],
      ['Nf3', 'Putih berkembang.'],
      ['Nbd7', 'Kembangkan kuda terakhir. Posisi kokoh, rencana nanti ...c5 atau ...c6.'],
    ],
  },
  {
    id: 'scandi', name: 'Scandinavian Defense', side: 'black',
    desc: 'Balas 1.e4 dengan 1…d5 langsung. Gampang dihafal, mudah dimainkan.',
    moves: [
      ['e4', 'Putih membuka.'],
      ['d5', 'Langsung tantang pion e4!'],
      ['exd5', 'Putih makan.'],
      ['Qxd5', 'Makan balik dengan ratu.'],
      ['Nc3', 'Putih mengusir ratu sambil berkembang.'],
      ['Qa5', 'Ratu ke a5: aman, tetap aktif, mem-pin kuda c3 ke raja.'],
      ['d4', 'Putih merebut tengah.'],
      ['Nf6', 'Kembangkan kuda.'],
      ['Nf3', 'Putih berkembang.'],
      ['c6', 'Beri ratu jalan mundur ke c7 & kokohkan posisi.'],
      ['Bc4', 'Putih mengembangkan gajah.'],
      ['Bf5', 'Gajah keluar SEBELUM ...e6 supaya tidak terkurung. Posisi nyaman.'],
    ],
  },
];

export const MATE_DRILLS = [
  {
    id: 'kq', name: 'Ratu + Raja vs Raja', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', limit: 20,
    tip: 'Taruh ratu sejarak "loncatan kuda" dari raja lawan untuk mengurungnya, lalu bawa rajamu mendekat. Awas stalemate!',
  },
  {
    id: 'rr', name: 'Tangga Dua Benteng', fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1', limit: 12,
    tip: 'Benteng bergantian: satu menjaga baris, satu lagi memberi skak di baris berikutnya. Dorong raja ke pinggir seperti naik tangga.',
  },
  {
    id: 'kr', name: 'Benteng + Raja vs Raja', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', limit: 30,
    tip: 'Benteng memotong raja lawan, rajamu berhadapan dengan raja lawan (oposisi), lalu skak dari samping. Butuh sabar!',
  },
];

// Real historical games. Moves are historical fact; commentary is ours. side = the winner (player guesses their moves).
export const MASTER_GAMES = [
  {
    id: 'opera', name: 'The Opera Game', side: 'white',
    players: 'Paul Morphy vs Duke Karl & Count Isouard', event: 'Paris, 1858',
    bio: 'Paul Morphy (1837–1884), pemain Amerika yang dianggap terkuat di eranya. Gayanya: kembangkan semua bidak dengan cepat, buka jalur, lalu serang.',
    desc: 'Game paling terkenal untuk belajar: pengembangan cepat mengalahkan materi.',
    moves: [
      ['e4', 'Morphy membuka dengan pion raja.'], ['e5', 'Hitam membalas di tengah.'],
      ['Nf3', 'Kembangkan kuda, serang e5.'], ['d6', 'Philidor Defense: lindungi e5 dengan pion.'],
      ['d4', 'Langsung tantang tengah.'], ['Bg4', 'Hitam mem-pin kuda f3 ke ratu.'],
      ['dxe5', 'Makan pion e5.'], ['Bxf3', 'Hitam menukar gajah dengan kuda supaya tidak rugi pion.'],
      ['Qxf3', 'Makan balik dengan ratu. Putih unggul pengembangan.'], ['dxe5', 'Materi kembali seimbang.'],
      ['Bc4', 'Gajah membidik f7. Ancaman Qxf7#!'], ['Nf6', 'Hitam menutup ancaman mate.'],
      ['Qb3', 'Serangan ganda: ratu mengincar f7 DAN b7.'], ['Qe7', 'Hitam melindungi f7, b7 dibiarkan.'],
      ['Nc3', 'Morphy memilih berkembang daripada makan pion b7. Pengembangan > materi!'], ['c6', 'Hitam memperkuat b5 & d5.'],
      ['Bg5', 'Pin kuda f6 ke ratu e7. Semua bidak putih aktif.'], ['b5', 'Hitam mencoba mengusir gajah c4.'],
      ['Nxb5', 'Korbankan kuda untuk membuka jalur ke raja hitam!'], ['cxb5', 'Hitam makan.'],
      ['Bxb5+', 'Skak! Raja hitam masih di tengah.'], ['Nbd7', 'Satu-satunya cara menutup skak.'],
      ['O-O-O', 'Rokade panjang: benteng langsung menekan kuda d7 yang ter-pin.'], ['Rd8', 'Hitam melindungi d7.'],
      ['Rxd7', 'Korbankan benteng untuk menghancurkan pertahanan.'], ['Rxd7', 'Hitam makan.'],
      ['Rd1', 'Benteng kedua masuk, tekanan ke d7 lagi.'], ['Qe6', 'Hitam melepas pin dan menawarkan tukar ratu.'],
      ['Bxd7+', 'Makan dengan skak.'], ['Nxd7', 'Hitam makan balik.'],
      ['Qb8+', 'Korban ratu!! Hitam wajib makan.'], ['Nxb8', 'Terpaksa.'],
      ['Rd8#', 'Skakmat dengan benteng + gajah g5. Cuma 2 bidak tersisa, tapi dua-duanya aktif!'],
    ],
  },
  {
    id: 'legal', name: "Légal's Mate", side: 'white',
    players: 'Sire de Légal vs Saint Brie', event: 'Paris, 1750',
    bio: 'Sire de Légal (1702–1792), master Prancis di Café de la Régence, Paris. Dikenal sebagai guru Philidor.',
    desc: 'Pin ke ratu itu bukan pin "asli". Dan hukuman buat yang rakus.',
    moves: [
      ['e4', 'Pembukaan klasik.'], ['e5', 'Hitam membalas.'],
      ['Bc4', 'Gajah membidik f7.'], ['d6', 'Hitam memperkuat e5.'],
      ['Nf3', 'Kembangkan kuda.'], ['Bg4', 'Hitam mem-pin kuda f3 ke ratu d1.'],
      ['Nc3', 'Putih terus berkembang.'], ['g6', 'Langkah lambat. Hitam tidak mengembangkan bidak.'],
      ['Nxe5', 'Pin-nya palsu! Kuda kabur dan "membiarkan" ratu dimakan.'], ['Bxd1', 'Rakus! Hitam makan ratu… dan masuk jebakan.'],
      ['Bxf7+', 'Skak! Raja hitam terpaksa maju.'], ['Ke7', 'Satu-satunya langkah.'],
      ['Nd5#', 'Skakmat dengan tiga bidak kecil. Inilah Légal\'s Mate.'],
    ],
  },
  {
    id: 'reti', name: 'Korban Ratu Réti', side: 'white',
    players: 'Richard Réti vs Savielly Tartakower', event: 'Wina, 1910',
    bio: 'Richard Réti (1889–1929), master Cekoslowakia dan pelopor aliran "hypermodern". Lawannya, Savielly Tartakower, juga grandmaster terkenal.',
    desc: 'Rokade panjang + file d terbuka = korban ratu yang indah.',
    moves: [
      ['e4', 'Putih membuka.'], ['c6', 'Caro-Kann Defense.'],
      ['d4', 'Rebut tengah.'], ['d5', 'Hitam menantang e4.'],
      ['Nc3', 'Lindungi e4.'], ['dxe4', 'Hitam makan.'],
      ['Nxe4', 'Makan balik.'], ['Nf6', 'Hitam menyerang kuda e4.'],
      ['Qd3', 'Ratu ke d3 melindungi kuda, siap rokade panjang.'], ['e5', 'Hitam membuka tengah terlalu cepat.'],
      ['dxe5', 'Makan pion.'], ['Qa5+', 'Skak sambil mengincar e5.'],
      ['Bd2', 'Tutup skak sambil berkembang.'], ['Qxe5', 'Hitam ambil pion kembali.'],
      ['O-O-O', 'Rokade panjang! Benteng masuk ke file d. Kuda e4 sengaja dibiarkan.'], ['Nxe4', 'Hitam makan kuda… tapi lupa rajanya ada di file d.'],
      ['Qd8+', 'Korban ratu!!'], ['Kxd8', 'Terpaksa.'],
      ['Bg5+', 'Skak ganda: gajah g5 dan benteng d1 sekaligus!'], ['Kc7', 'Kalau ...Ke8, langsung Rd8#.'],
      ['Bd8#', 'Skakmat. Gajah menutup jaring mate.'],
    ],
  },
];
