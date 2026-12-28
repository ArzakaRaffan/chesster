// Lessons, opening lines and checkmate drills (ID + EN). Every FEN/move here is validated by `npm run check`.
// Text fields are { id, en }; move lists are [SAN, idText, enText].

export const LESSONS = [
  {
    id: 'notation',
    title: { id: 'Baca Notasi Catur', en: 'Reading Chess Notation' },
    tag: { id: 'Dasar', en: 'Basics' },
    body: {
      id: `<p>Tiap petak punya nama: <b>huruf kolom</b> (a sampai h, dari kiri putih) + <b>angka baris</b> (1 sampai 8, dari sisi putih). Petak di diagram yang dilingkari itu <b>e4</b>.</p>
<p>Huruf bidak: <b>K</b> raja, <b>Q</b> ratu, <b>R</b> benteng, <b>B</b> gajah, <b>N</b> kuda. Pion nggak pakai huruf, cukup petak tujuannya: <b>e4</b>.</p>
<p>Langkah = huruf bidak + petak tujuan. Panah di diagram itu <b>Nf3</b>: kuda ke f3.</p>
<ul>
<li><b>x</b> = makan: <b>Nxe5</b> kuda makan di e5. Pion yang makan pakai kolom asalnya: <b>exd5</b>.</li>
<li><b>+</b> = skak, <b>#</b> = skakmat.</li>
<li><b>O-O</b> rokade pendek (sisi raja), <b>O-O-O</b> rokade panjang.</li>
<li><b>e8=Q</b> = pion promosi jadi ratu.</li>
<li><b>1. e4 e5</b> = langkah pertama putih e4, hitam e5. <b>1… c5</b> = langkah hitam.</li>
<li>Komentar: <b>!</b> bagus, <b>!!</b> brilian, <b>?</b> salah, <b>??</b> blunder, <b>?!</b> meragukan.</li>
</ul>`,
      en: `<p>Every square has a name: <b>file letter</b> (a to h, from White's left) + <b>rank number</b> (1 to 8, from White's side). The circled square in the diagram is <b>e4</b>.</p>
<p>Piece letters: <b>K</b> king, <b>Q</b> queen, <b>R</b> rook, <b>B</b> bishop, <b>N</b> knight. Pawns get no letter, just the square: <b>e4</b>.</p>
<p>A move = piece letter + target square. The arrow in the diagram is <b>Nf3</b>: knight to f3.</p>
<ul>
<li><b>x</b> = capture: <b>Nxe5</b> knight takes on e5. A pawn capture names its starting file: <b>exd5</b>.</li>
<li><b>+</b> = check, <b>#</b> = checkmate.</li>
<li><b>O-O</b> castles short (king side), <b>O-O-O</b> castles long.</li>
<li><b>e8=Q</b> = pawn promotes to a queen.</li>
<li><b>1. e4 e5</b> = move one, White e4, Black e5. <b>1… c5</b> = a Black move.</li>
<li>Comments: <b>!</b> good, <b>!!</b> brilliant, <b>?</b> mistake, <b>??</b> blunder, <b>?!</b> dubious.</li>
</ul>`,
    },
    diagram: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', shapes: [{ orig: 'e4', brush: 'red' }, { orig: 'g1', dest: 'f3', brush: 'green' }] },
    practice: { coords: true },
  },
  {
    id: 'hanging',
    title: { id: 'Jangan Gantung Bidak', en: "Don't Hang Your Pieces" },
    tag: { id: 'Paling penting', en: 'Most important' },
    body: {
      id: `<p>Nilai bidak kira-kira: <b>pion 1, kuda 3, gajah 3, benteng 5, ratu 9</b>. Raja nggak ternilai, karena kalau raja kena mat, game selesai.</p>
<p>Bidak <b>menggantung</b> artinya bidak yang diserang tapi nggak ada yang jaga. Bisa juga diserang bidak yang lebih murah, misalnya ratumu diserang pion.</p>
<p>Di rating 400 sampai 800, yang menang biasanya bukan yang hafal opening paling banyak, tapi yang <b>paling jarang ngasih bidak gratis</b>.</p>
<p>Lihat diagram: pion hitam di e5 diserang kuda f3, dan nggak ada yang jaga. Putih tinggal makan.</p>`,
      en: `<p>Rough piece values: <b>pawn 1, knight 3, bishop 3, rook 5, queen 9</b>. The king is priceless: lose it and the game is over.</p>
<p>A <b>hanging</b> piece is attacked and not defended. It also counts when a cheaper piece attacks it, like a pawn attacking your queen.</p>
<p>Between 400 and 800, games aren't won by whoever knows the most openings. They're won by whoever <b>gives away the fewest free pieces</b>.</p>
<p>In the diagram, Black's pawn on e5 is attacked by the knight on f3 and nothing defends it. White just takes it.</p>`,
    },
    diagram: { fen: 'rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', shapes: [{ orig: 'f3', dest: 'e5', brush: 'green' }, { orig: 'e5', brush: 'red' }] },
    practice: { theme: 'hangingPiece' },
  },
  {
    id: 'cct',
    title: { id: 'Cek Dulu Sebelum Jalan', en: 'Check Before You Move' },
    tag: { id: 'Kebiasaan', en: 'Habit' },
    body: {
      id: `<p>Sebelum <b>tiap</b> langkah, tanya tiga hal ini:</p>
<ol>
<li><b>Lawan barusan ngancam apa?</b> Ada bidakku yang diserang? Ada ancaman skak atau mat?</li>
<li><b>Aku punya skak, makan, atau ancaman?</b> Cek langkah yang paling memaksa dulu.</li>
<li><b>Habis aku jalan, bidak mana yang jadi nggak terjaga?</b> Bayangin bidakmu udah pindah, terus lihat dari sisi lawan.</li>
</ol>
<p>Cuma 10 detik, tapi ini kebiasaan paling cepat buat naik dari 500 ke 1000.</p>
<p>Di mode Main, tombol <b>Ancaman</b> (ikon mata) menandai bidak yang menggantung: <span class="red">merah</span> punyamu, <span class="green">hijau</span> punya lawan yang bisa kamu makan.</p>`,
      en: `<p>Before <b>every</b> move, ask three questions:</p>
<ol>
<li><b>What does their last move threaten?</b> Is something of mine attacked? Is a check or mate coming?</li>
<li><b>Do I have a check, a capture, or a threat?</b> Look at the most forcing moves first.</li>
<li><b>After my move, what's left undefended?</b> Picture your piece on its new square and look from their side.</li>
</ol>
<p>It takes ten seconds, and it's the fastest habit for going from 500 to 1000.</p>
<p>In Play mode, the <b>Threats</b> button (the eye) marks hanging pieces: <span class="red">red</span> for yours, <span class="green">green</span> for theirs that you can take.</p>`,
    },
    practice: { theme: 'hangingPiece' },
  },
  {
    id: 'opening',
    title: { id: 'Prinsip Opening', en: 'Opening Principles' },
    tag: { id: 'Opening', en: 'Opening' },
    body: {
      id: `<ol>
<li><b>Rebut tengah</b> pakai pion: e4/d4 kalau putih, e5/d5 kalau hitam.</li>
<li><b>Keluarkan kuda dan gajah</b> ke petak yang aktif. Biasanya kuda dulu, baru gajah.</li>
<li><b>Rokade</b> sebelum sekitar langkah 10. Raja di tengah gampang diserang.</li>
<li><b>Jangan jalanin bidak yang sama dua kali</b>, kecuali terpaksa.</li>
<li><b>Jangan buru-buru keluarin ratu.</b> Lawan bakal ngusir ratumu sambil ngembangin bidak.</li>
<li><b>Sambungkan benteng.</b> Setelah bidak kecil keluar dan kamu rokade, kedua benteng saling jaga.</li>
</ol>
<p>Di diagram, dua-duanya udah ikut semua prinsip: tengah direbut, kuda dan gajah aktif, putih udah rokade.</p>`,
      en: `<ol>
<li><b>Grab the center</b> with pawns: e4/d4 as White, e5/d5 as Black.</li>
<li><b>Develop knights and bishops</b> to active squares. Knights usually before bishops.</li>
<li><b>Castle</b> by around move 10. A king in the middle is an easy target.</li>
<li><b>Don't move the same piece twice</b> unless you have to.</li>
<li><b>Don't rush your queen out.</b> They'll chase it while developing.</li>
<li><b>Connect your rooks.</b> Once your minor pieces are out and you've castled, the rooks protect each other.</li>
</ol>
<p>In the diagram, both sides followed every principle: center taken, knights and bishops active, White already castled.</p>`,
    },
    diagram: { fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5', shapes: [] },
    practice: { openings: true },
  },
  {
    id: 'threats',
    title: { id: 'Apa Maunya Lawan?', en: 'What Do They Want?' },
    tag: { id: 'Pertahanan', en: 'Defence' },
    body: {
      id: `<p>Di rating 600-700, kebanyakan game kalah bukan karena kamu nggak nemu taktik. Kalahnya karena <b>lawan</b> nemu taktik, dan kamu nggak lihat itu datang.</p>
<p>Puzzle selalu punya jawaban buat kamu. Game beneran nggak gitu: sering banget tugasmu cuma <b>nggak ngasih apa-apa</b>.</p>
<p>Tiap habis lawan jalan, tanya: <b>kalau sekarang giliran dia lagi, dia mau main apa?</b> Cari skak, makan, dan garpu dari sisi dia.</p>
<p>Terus sebelum kamu jalan: <b>habis langkahku, apa yang berubah?</b> Bidak yang pindah bisa ninggalin bidak lain atau baris belakang tanpa penjaga.</p>
<p>Di diagram, kuda hitam di d4 ngincer <b>Nc2+</b>: skak ke raja sekaligus nyerang benteng a1. Putih harus urus c2 sekarang, misalnya pakai rokade panjang atau Bd3.</p>
<p>Latihan unit ini diambil dari game asli, satu langkah sebelum pemainnya blunder. Tugasmu: main langkah yang aman.</p>`,
      en: `<p>Around 600-700, most games aren't lost because you missed a tactic. They're lost because <b>they</b> found one and you didn't see it coming.</p>
<p>A puzzle always has a win for you. Real games don't: very often your whole job is to <b>give nothing away</b>.</p>
<p>After every move they make, ask: <b>if it were their turn again, what would they play?</b> Look for their checks, captures and forks.</p>
<p>Then before you move: <b>what does my move change?</b> A piece that moves can leave another piece, or the back rank, without a guard.</p>
<p>In the diagram, the black knight on d4 wants <b>Nc2+</b>: check, and the rook on a1 hangs. White has to deal with c2 now, for example by castling long or with Bd3.</p>
<p>The practice here comes from real games, one move before the player blundered. Your job: play a safe move.</p>`,
    },
    diagram: { fen: 'r3k2r/ppp2ppp/8/8/3n4/8/PP3PPP/R3KB1R w KQkq - 0 1', shapes: [{ orig: 'd4', dest: 'c2', brush: 'red' }, { orig: 'e1', brush: 'red' }, { orig: 'a1', brush: 'red' }] },
    practice: {},
  },
  {
    id: 'fork',
    title: { id: 'Fork (Garpu)', en: 'The Fork' },
    tag: { id: 'Taktik', en: 'Tactics' },
    body: {
      id: `<p><b>Fork</b> itu satu bidak nyerang dua bidak lawan (atau lebih) sekaligus. Lawan cuma bisa nyelamatin satu.</p>
<p><b>Kuda</b> rajanya fork, karena lompatannya susah dilihat. Fork paling mematikan: <b>skak sambil nyerang ratu atau benteng</b>. Lawan wajib urus skak dulu, jadi bidak satunya pasti lepas.</p>
<p>Cara nyarinya: lihat petak yang bisa didatangi bidakmu, terus cek apakah dari sana dia nyerang dua target berharga.</p>
<p>Di diagram: Nc7+ nyerang raja di e8 dan benteng di a8. Raja harus menghindar, bentengnya dimakan.</p>`,
      en: `<p>A <b>fork</b> is one piece attacking two (or more) enemy pieces at once. They can only save one.</p>
<p>The <b>knight</b> is the king of forks because its jumps are hard to see. The deadliest fork is <b>check plus an attack on the queen or a rook</b>. They have to deal with the check, so the other piece falls.</p>
<p>How to spot one: look at the squares your pieces can reach, then check if any of them hits two valuable targets.</p>
<p>In the diagram, Nc7+ attacks the king on e8 and the rook on a8. The king has to move, and the rook falls.</p>`,
    },
    diagram: { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', shapes: [{ orig: 'b5', dest: 'c7', brush: 'green' }, { orig: 'c7', dest: 'e8', brush: 'red' }, { orig: 'c7', dest: 'a8', brush: 'red' }] },
    practice: { theme: 'fork' },
  },
  {
    id: 'pin',
    title: { id: 'Pin & Skewer', en: 'Pins & Skewers' },
    tag: { id: 'Taktik', en: 'Tactics' },
    body: {
      id: `<p><b>Pin</b>: bidak nggak bisa (atau nggak boleh) gerak karena di belakangnya ada bidak yang lebih berharga. Kalau di belakangnya raja, gerak malah ilegal.</p>
<p>Diagram pertama: gajah b5 nge-pin kuda c6 ke raja e8. Kudanya lumpuh. Tips: serang bidak yang ke-pin pakai pion!</p>
<p><b>Skewer</b> kebalikannya: bidak berharga di depan diserang, dia kabur, lalu bidak di belakangnya dimakan. Diagram kedua: Ra6+ dulu, lalu Rxh6 makan ratu.</p>`,
      en: `<p><b>Pin</b>: a piece can't (or shouldn't) move because something more valuable sits behind it. If the king is behind it, moving is illegal.</p>
<p>First diagram: the bishop on b5 pins the knight on c6 to the king on e8. That knight is frozen. Tip: attack pinned pieces with pawns!</p>
<p>A <b>skewer</b> is the reverse: the valuable piece in front is attacked, it steps aside, and the piece behind it gets taken. Second diagram: Ra6+ first, then Rxh6 wins the queen.</p>`,
    },
    diagram: { fen: 'r1bqkbnr/ppp2ppp/2np4/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', shapes: [{ orig: 'b5', dest: 'e8', brush: 'red' }, { orig: 'c6', brush: 'yellow' }] },
    diagram2: { fen: '8/8/2k4q/8/8/8/8/R5K1 w - - 0 1', shapes: [{ orig: 'a1', dest: 'a6', brush: 'green' }, { orig: 'a6', dest: 'h6', brush: 'red' }] },
    practice: { theme: 'pin' },
  },
  {
    id: 'discovered',
    title: { id: 'Serangan Terbuka', en: 'Discovered Attacks' },
    tag: { id: 'Taktik', en: 'Tactics' },
    body: {
      id: `<p>Satu bidak jalan dan <b>membuka jalur</b> bidak di belakangnya. Hasilnya dua ancaman dalam satu langkah.</p>
<p>Yang paling kuat: <b>skak terbuka</b> (discovered check). Bidak yang jalan bebas nyerang apa aja, karena lawan wajib urus skaknya dulu.</p>
<p>Di diagram: Nd6+ membuka skak dari benteng e1, kudanya sendiri juga skak (skak ganda), <b>dan</b> kudanya nyerang ratu di b7. Raja wajib jalan, ratunya hilang.</p>`,
      en: `<p>One piece moves and <b>uncovers</b> the line of a piece behind it. Two threats in one move.</p>
<p>The strongest version is a <b>discovered check</b>: the piece that moves can attack anything, because they have to answer the check first.</p>
<p>In the diagram, Nd6+ uncovers a check from the e1 rook, the knight checks too (double check), <b>and</b> it attacks the queen on b7. The king must move and the queen is lost.</p>`,
    },
    diagram: { fen: '4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1', shapes: [{ orig: 'e4', dest: 'd6', brush: 'green' }, { orig: 'e1', dest: 'e8', brush: 'red' }, { orig: 'd6', dest: 'b7', brush: 'red' }] },
    practice: { theme: 'discoveredAttack' },
  },
  {
    id: 'mates',
    title: { id: 'Pola Skakmat', en: 'Checkmate Patterns' },
    tag: { id: 'Skakmat', en: 'Checkmate' },
    body: {
      id: `<p><b>Mat baris belakang</b> (back-rank mate): raja kekurung pion sendiri di baris belakang, lalu benteng atau ratu masuk. Cegahnya gampang: kasih raja "jendela", misalnya h3 atau h6, kalau ada waktu.</p>
<p><b>Scholar's mate</b>: ratu di h5/f3 plus gajah c4 ngincer f7. Kalau lawan nyoba ini, tutup pakai ...g6 atau ...Qe7. Jangan panik.</p>
<p>Biasakan cek <b>semua skak</b> yang kamu punya tiap langkah. Siapa tahu salah satunya mat.</p>`,
      en: `<p><b>Back-rank mate</b>: the king is boxed in by its own pawns on the back rank, then a rook or queen slides in. Easy prevention: give your king an escape square like h3 or h6 when you have time.</p>
<p><b>Scholar's mate</b>: queen on h5/f3 plus bishop on c4, both hitting f7. If they try it, block with ...g6 or ...Qe7. Don't panic.</p>
<p>Make it a habit to look at <b>every check</b> you have each move. One of them might be mate.</p>`,
    },
    diagram: { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', shapes: [{ orig: 'd1', dest: 'd8', brush: 'green' }] },
    diagram2: { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', shapes: [{ orig: 'h5', dest: 'f7', brush: 'green' }, { orig: 'c4', dest: 'f7', brush: 'paleGreen' }] },
    practice: { theme: 'mateIn1' },
  },
  {
    id: 'basicmate',
    title: { id: 'Skakmat Raja Sendirian', en: 'Mating a Lone King' },
    tag: { id: 'Skakmat', en: 'Checkmate' },
    body: {
      id: `<p>Kalau lawan tinggal raja doang, kamu <b>wajib</b> bisa nyelesaiin. Kalau nggak, hasilnya remis.</p>
<ol>
<li><b>Kurung</b> raja lawan ke kotak yang makin sempit. Ratumu jaga jarak satu lompatan kuda dari raja lawan.</li>
<li><b>Bawa rajamu mendekat.</b> Ratu atau benteng sendirian nggak bisa ngasih mat.</li>
<li><b>Awas pat!</b> Kalau raja lawan nggak bisa jalan ke mana-mana tapi nggak lagi diskak, hasilnya remis.</li>
</ol>
<p>Latih terus di Latihan Skakmat sampai bisa tanpa mikir.</p>`,
      en: `<p>When they're down to a bare king, you <b>must</b> be able to finish. If you can't, it's a draw.</p>
<ol>
<li><b>Box in</b> their king, shrinking its space. Keep your queen a knight's jump away from it.</li>
<li><b>Bring your own king.</b> A queen or rook alone can't deliver mate.</li>
<li><b>Watch out for stalemate!</b> If their king has no legal move and isn't in check, it's a draw.</li>
</ol>
<p>Drill it in Checkmate Practice until it's automatic.</p>`,
    },
    practice: { mates: true },
  },
  {
    id: 'position',
    title: { id: 'Posisi: Bidak Aktif & Rencana', en: 'Active Pieces & Plans' },
    tag: { id: 'Posisi', en: 'Strategy' },
    body: {
      id: `<ol>
<li><b>Bidak aktif lebih kuat dari bidak pasif.</b> Kuda di tengah, gajah di diagonal terbuka, benteng di lajur terbuka (lajur tanpa pion).</li>
<li><b>Benteng di baris ke-7</b> (baris ke-2 kalau hitam) makan pion dan ngurung raja.</li>
<li><b>Jaga keamanan raja.</b> Jangan asal dorong pion di depan raja yang udah rokade.</li>
<li><b>Lagi unggul materi? Tukar bidak.</b> Makin sedikit bidak, makin gampang menang. Lagi kalah materi? Hindari tukar.</li>
<li><b>Bingung mau ngapain?</b> Cari bidakmu yang posisinya paling jelek, terus perbaiki.</li>
</ol>
<p>Di diagram: benteng putih nguasai lajur d yang terbuka dan siap masuk ke d7.</p>`,
      en: `<ol>
<li><b>Active pieces beat passive ones.</b> Knights in the center, bishops on open diagonals, rooks on open files (files with no pawns).</li>
<li><b>A rook on the 7th rank</b> (2nd for Black) eats pawns and traps the king.</li>
<li><b>Keep your king safe.</b> Don't push the pawns in front of your castled king without a reason.</li>
<li><b>Ahead in material? Trade pieces.</b> Fewer pieces make it easier to win. Behind? Avoid trades.</li>
<li><b>No idea what to do?</b> Find your worst piece and improve it.</li>
</ol>
<p>In the diagram, White's rook owns the open d-file and is ready to land on d7.</p>`,
    },
    diagram: { fen: '2r3k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', shapes: [{ orig: 'd1', dest: 'd7', brush: 'green' }] },
    practice: { play: true },
  },
  {
    id: 'endgame',
    title: { id: 'Dasar Endgame', en: 'Endgame Basics' },
    tag: { id: 'Endgame', en: 'Endgame' },
    body: {
      id: `<ol>
<li><b>Raja ikut main.</b> Di endgame, bawa raja ke tengah.</li>
<li><b>Dorong pion bebas.</b> Pion yang nggak dihadang pion lawan (passed pawn) itu calon ratu.</li>
<li><b>Taruh benteng di belakang pion bebas</b>, punyamu ataupun punya lawan.</li>
<li><b>Oposisi:</b> di endgame raja dan pion, kalau dua raja berhadapan dengan jarak satu petak, yang <i>nggak</i> dapat giliran jalan yang untung.</li>
</ol>`,
      en: `<ol>
<li><b>Your king becomes a fighter.</b> In the endgame, bring it to the center.</li>
<li><b>Push passed pawns.</b> A pawn with no enemy pawns in its way is a future queen.</li>
<li><b>Put rooks behind passed pawns</b>, yours or theirs.</li>
<li><b>Opposition:</b> in king-and-pawn endgames, when the kings face each other one square apart, the side <i>not</i> to move has the upper hand.</li>
</ol>`,
    },
    diagram: { fen: '8/8/8/4k3/8/4K3/4P3/8 w - - 0 1', shapes: [{ orig: 'e3', dest: 'd3', brush: 'green' }] },
    practice: { theme: 'endgame' },
  },
];

export const OPENINGS = [
  {
    id: 'italian', name: { id: 'Italian Game', en: 'Italian Game' }, side: 'white',
    desc: { id: 'Opening klasik 1.e4: bidak cepat keluar, gajah ngincer f7, rokade cepat.', en: 'A classic 1.e4 opening: quick development, bishop eyeing f7, early castling.' },
    moves: [
      ['e4', 'Rebut tengah dan buka jalan buat gajah dan ratu.', 'Grab the center and open lines for the bishop and queen.'],
      ['e5', 'Hitam juga ngerebut tengah.', 'Black claims the center too.'],
      ['Nf3', 'Kuda keluar sambil nyerang pion e5.', 'Develop the knight and hit e5.'],
      ['Nc6', 'Hitam jaga e5 sambil ngeluarin kuda.', 'Black defends e5 while developing.'],
      ['Bc4', 'Gajah ke diagonal aktif, ngincer f7, titik paling lemah hitam.', "Bishop to an active diagonal, aiming at f7, Black's weakest square."],
      ['Bc5', 'Hitam balas dengan cara yang sama, ngincer f2.', 'Black mirrors it, aiming at f2.'],
      ['c3', 'Siapin d4, sekalian kasih jalan mundur buat gajah.', 'Prepares d4 and gives the bishop a retreat.'],
      ['Nf6', 'Hitam ngeluarin kuda dan nyerang e4.', 'Black develops and attacks e4.'],
      ['d3', 'Jaga e4 dengan tenang. Solid!', 'Calmly defend e4. Solid!'],
      ['d6', 'Hitam memperkuat e5.', 'Black reinforces e5.'],
      ['O-O', 'Rokade: raja aman, benteng siap main.', 'Castle: king safe, rook ready.'],
      ['O-O', 'Hitam juga rokade.', 'Black castles too.'],
      ['Re1', 'Benteng ke lajur e, dukung pion e4.', 'Rook to the e-file, backing up e4.'],
      ['a6', 'Hitam kasih ruang mundur buat gajah c5.', 'Black makes room for the c5 bishop to retreat.'],
      ['Bb3', 'Gajah mundur duluan biar nggak diusir ...d5 atau ...Na5.', 'Retreat the bishop now so ...d5 or ...Na5 gains no time.'],
    ],
  },
  {
    id: 'london', name: { id: 'London System', en: 'London System' }, side: 'white',
    desc: { id: 'Sistem 1.d4 yang gampang: susunan bidaknya hampir sama lawan apa aja.', en: 'An easy 1.d4 system: almost the same setup against anything.' },
    moves: [
      ['d4', 'Rebut tengah pakai pion d.', 'Take the center with the d-pawn.'],
      ['d5', 'Hitam balas di tengah.', 'Black answers in the center.'],
      ['Bf4', 'Ciri khas London: gajah keluar SEBELUM e3, biar nggak kekurung.', "The London trademark: bishop out BEFORE e3 so it doesn't get locked in."],
      ['Nf6', 'Hitam ngeluarin kuda.', 'Black develops.'],
      ['e3', 'Sekarang e3 aman karena gajah udah di luar. Tengahnya jadi kokoh.', 'Now e3 is fine, the bishop is already out. Rock-solid center.'],
      ['e6', 'Hitam buka jalan buat gajah f8.', 'Black frees the f8 bishop.'],
      ['Nf3', 'Kuda keluar, siap rokade.', 'Knight out, ready to castle.'],
      ['c5', 'Hitam nantang tengah dari samping.', 'Black challenges the center from the side.'],
      ['c3', 'Perkuat d4. Pion c3-d4-e3 bentuk segitiga yang kokoh.', 'Shore up d4. The c3-d4-e3 pawns form a sturdy triangle.'],
      ['Nc6', 'Hitam nambah tekanan ke d4.', 'Black adds pressure on d4.'],
      ['Nbd2', 'Kuda ke d2, bukan c3, biar pion c nggak kehalang.', 'Knight to d2, not c3, so the c-pawn stays free.'],
      ['Bd6', 'Hitam nawarin tukar gajah.', 'Black offers a bishop trade.'],
      ['Bg3', 'Mundur ke g3: gajah bagus tetap hidup, struktur pion tetap rapi.', 'Drop back to g3: keep the good bishop and a tidy pawn structure.'],
      ['O-O', 'Hitam rokade.', 'Black castles.'],
      ['Bd3', 'Gajah terakhir keluar. Berikutnya rokade.', 'Last bishop out. Next up: castling.'],
    ],
  },
  {
    id: 'italian-black', name: { id: 'Balas 1.e4 dengan …e5', en: 'Meeting 1.e4 with …e5' }, side: 'black',
    desc: { id: 'Main hitam: balas e4 pakai e5, keluarkan bidak, rokade.', en: 'As Black: answer e4 with e5, develop, castle.' },
    moves: [
      ['e4', 'Putih ngerebut tengah.', 'White grabs the center.'],
      ['e5', 'Balas langsung di tengah.', 'Hit back in the center.'],
      ['Nf3', 'Putih nyerang e5.', 'White attacks e5.'],
      ['Nc6', 'Jaga e5 sambil ngeluarin kuda.', 'Defend e5 and develop.'],
      ['Bc4', 'Gajah putih ngincer f7.', "White's bishop eyes f7."],
      ['Bc5', 'Balas pakai gajah aktif yang ngincer f2.', 'Answer with an active bishop eyeing f2.'],
      ['c3', 'Putih siapin d4.', 'White prepares d4.'],
      ['Nf6', 'Keluarkan kuda dan serang e4.', 'Develop and attack e4.'],
      ['d3', 'Putih jaga e4.', 'White defends e4.'],
      ['d6', 'Perkuat e5 dan buka jalan gajah c8.', 'Reinforce e5 and free the c8 bishop.'],
      ['O-O', 'Putih rokade.', 'White castles.'],
      ['O-O', 'Rokade juga. Raja aman, posisi seimbang.', 'Castle too. King safe, equal game.'],
    ],
  },
  {
    id: 'scholar', name: { id: "Nangkal Scholar's Mate", en: "Stopping Scholar's Mate" }, side: 'black',
    desc: { id: 'Lawan 400-800 sering main Qh5 + Bc4. Begini cara nangkalnya, terus balik ngehukum.', en: 'Players at 400-800 love Qh5 + Bc4. Here is how to stop it and punish it.' },
    moves: [
      ['e4', 'Putih buka.', 'White opens.'],
      ['e5', 'Rebut tengah.', 'Claim the center.'],
      ['Qh5', 'Ratu keluar cepat, nyerang e5 dan f7.', 'Early queen, hitting e5 and f7.'],
      ['Nc6', 'Jaga e5 dulu.', 'Defend e5 first.'],
      ['Bc4', 'Ancaman Qxf7# (skakmat)!', 'Threatening Qxf7# (checkmate)!'],
      ['g6', 'Tutup jalur ratu ke f7 sambil ngusir ratunya. JANGAN ...Nf6?? karena Qxf7#.', "Block the queen's path to f7 and kick it. NOT ...Nf6?? because of Qxf7#."],
      ['Qf3', 'Ratu pindah, masih ngincer f7.', 'Queen moves but still eyes f7.'],
      ['Nf6', 'Sekarang ...Nf6 nutup diagonal ratu ke f7. Aman!', 'Now ...Nf6 blocks the queen from f7. Safe!'],
      ['Ne2', 'Putih ngeluarin kuda.', 'White develops.'],
      ['Bg7', 'Gajah ke diagonal panjang (fianchetto), siap rokade.', 'Bishop to the long diagonal (fianchetto), ready to castle.'],
      ['Nbc3', 'Putih ngeluarin kuda lagi.', 'White develops again.'],
      ['d6', 'Kokohkan tengah. Kamu unggul perkembangan, ratu putih cuma buang waktu.', "Solidify the center. You're ahead in development; White's queen just wasted time."],
    ],
  },
  {
    id: 'qgd', name: { id: "Queen's Gambit Declined", en: "Queen's Gambit Declined" }, side: 'black',
    desc: { id: 'Balasan paling solid buat 1.d4 kalau kamu main hitam.', en: 'The most solid answer to 1.d4 as Black.' },
    moves: [
      ['d4', 'Putih ngerebut tengah.', 'White takes the center.'],
      ['d5', 'Balas langsung di tengah.', 'Hit back in the center.'],
      ['c4', "Queen's Gambit: putih nawarin pion c buat narik pion d5 keluar dari tengah.", "The Queen's Gambit: White offers the c-pawn to lure d5 away from the center."],
      ['e6', 'Tolak baik-baik: jaga d5 pakai pion. Super solid.', 'Politely decline: defend d5 with a pawn. Super solid.'],
      ['Nc3', 'Putih nambah tekanan ke d5.', 'White adds pressure on d5.'],
      ['Nf6', 'Keluarkan kuda, jaga d5 lagi.', 'Develop and defend d5 again.'],
      ['Bg5', 'Putih nge-pin kuda f6 ke ratu.', 'White pins the f6 knight to the queen.'],
      ['Be7', 'Lepas pin pakai gajah, sekalian siap rokade.', 'Break the pin with the bishop and get ready to castle.'],
      ['e3', 'Putih buka jalan buat gajah f1.', 'White frees the f1 bishop.'],
      ['O-O', 'Rokade. Raja aman.', 'Castle. King safe.'],
      ['Nf3', 'Putih ngeluarin kuda.', 'White develops.'],
      ['Nbd7', 'Kuda terakhir keluar. Posisi kokoh, rencananya nanti ...c5 atau ...c6.', 'Last knight out. Solid position; the plan is ...c5 or ...c6 later.'],
    ],
  },
  {
    id: 'scandi', name: { id: 'Scandinavian Defense', en: 'Scandinavian Defense' }, side: 'black',
    desc: { id: 'Balas 1.e4 langsung pakai 1…d5. Gampang dihafal, gampang dimainin.', en: 'Meet 1.e4 with 1…d5 right away. Easy to learn, easy to play.' },
    moves: [
      ['e4', 'Putih buka.', 'White opens.'],
      ['d5', 'Langsung tantang pion e4!', 'Challenge e4 immediately!'],
      ['exd5', 'Putih makan.', 'White takes.'],
      ['Qxd5', 'Makan balik pakai ratu.', 'Recapture with the queen.'],
      ['Nc3', 'Putih ngusir ratu sambil ngeluarin kuda.', 'White kicks the queen while developing.'],
      ['Qa5', 'Ratu ke a5: aman, tetap aktif, dan nge-pin kuda c3 ke raja.', 'Queen to a5: safe, active, and pinning the c3 knight.'],
      ['d4', 'Putih ngerebut tengah.', 'White takes the center.'],
      ['Nf6', 'Keluarkan kuda.', 'Develop the knight.'],
      ['Nf3', 'Putih ngeluarin kuda.', 'White develops.'],
      ['c6', 'Kasih ratu jalan mundur ke c7, sekalian kokohkan posisi.', 'Give the queen a retreat to c7 and firm things up.'],
      ['Bc4', 'Putih ngeluarin gajah.', 'White develops the bishop.'],
      ['Bf5', 'Gajah keluar SEBELUM ...e6 biar nggak kekurung. Posisi nyaman.', "Bishop out BEFORE ...e6 so it isn't locked in. Comfortable."],
    ],
  },
];

// par = fastest forced mate (checked with Stockfish 19). Pattern drills get par + 2 moves.
export const MATE_DRILLS = [
  {
    id: 'backrank', par: 1, limit: 3, name: { id: 'Mat Baris Belakang', en: 'Back-Rank Mate' }, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    tip: { id: 'Raja hitam kekurung pionnya sendiri. Baris paling belakang nggak ada yang jaga.', en: "Black's king is walled in by its own pawns. Nobody guards the back rank." },
  },
  {
    id: 'epaulette', par: 1, limit: 3, name: { id: 'Mat Epolet', en: 'Epaulette Mate' }, fen: '3rkr2/8/8/8/8/7Q/8/6K1 w - - 0 1',
    tip: { id: 'Dua benteng di samping raja itu kayak hiasan bahu: malah ngehalangin rajanya kabur.', en: 'The rooks beside the king are like shoulder pads: they block its own escape.' },
  },
  {
    id: 'arabian', par: 1, limit: 3, name: { id: 'Mat Arab', en: 'Arabian Mate' }, fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1',
    tip: { id: 'Kuda jaga benteng sekaligus nutup petak kabur. Raja di pojok paling gampang dimatiin.', en: 'The knight guards the rook and covers the escape square. A cornered king is easiest to mate.' },
  },
  {
    id: 'smothered', par: 2, limit: 4, name: { id: 'Mat Tercekik', en: 'Smothered Mate' }, fen: '5r1k/6pp/7N/3Q4/8/8/6PP/6K1 w - - 0 1',
    tip: { id: 'Korbankan ratu biar benteng hitam nutup petak terakhir raja. Habis itu kuda yang ngasih mat.', en: "Sacrifice the queen so Black's rook plugs the king's last square. Then the knight mates." },
  },
  {
    id: 'anastasia', par: 2, limit: 4, name: { id: 'Mat Anastasia', en: "Anastasia's Mate" }, fen: 'r4r1k/pp2Nppp/8/7Q/8/5R2/PP3PPP/6K1 w - - 0 1',
    tip: { id: 'Kuda di e7 ngunci raja. Buka jalur h pakai pengorbanan, lalu benteng masuk.', en: 'The e7 knight cages the king. Rip open the h-file with a sacrifice, then the rook comes in.' },
  },
  {
    id: 'boden', par: 2, limit: 4, name: { id: 'Mat Boden', en: "Boden's Mate" }, fen: '2kr4/pp1n4/2p5/8/5B2/5Q2/8/4KB2 w - - 0 1',
    tip: { id: 'Dua gajah nyilang kayak gunting. Ratu dikorbanin buat buka diagonalnya.', en: 'Two bishops cross like scissors. The queen is sacrificed to open the diagonal.' },
  },
  {
    id: 'nostale', par: 1, limit: 3, name: { id: 'Jangan Pat!', en: "Don't Stalemate!" }, fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
    tip: { id: 'Ada satu langkah yang mat, ada satu yang kelihatan mirip tapi malah pat (remis). Cek dulu: raja lawan masih di-skak nggak?', en: 'One move mates, a similar-looking one stalemates (draw). Check: is their king actually in check?' },
  },
  {
    id: 'kq', name: { id: 'Ratu + Raja vs Raja', en: 'Queen + King vs King' }, fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', limit: 20,
    tip: { id: 'Taruh ratu sejarak satu lompatan kuda dari raja lawan buat ngurung dia, lalu bawa rajamu mendekat. Awas pat!', en: "Keep your queen a knight's jump from their king to box it in, then walk your king over. Watch out for stalemate!" },
  },
  {
    id: 'rr', name: { id: 'Tangga Dua Benteng', en: 'Two-Rook Ladder' }, fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1', limit: 12,
    tip: { id: 'Benteng gantian jalan: satu jaga baris, satu lagi kasih skak di baris berikutnya. Dorong raja ke pinggir kayak naik tangga.', en: 'Rooks take turns: one guards a rank, the other checks on the next. Push the king to the edge like climbing a ladder.' },
  },
  {
    id: 'kr', name: { id: 'Benteng + Raja vs Raja', en: 'Rook + King vs King' }, fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', limit: 30,
    tip: { id: 'Benteng motong jalan raja lawan, rajamu berhadapan sama raja lawan (oposisi), lalu skak dari samping. Butuh sabar!', en: 'The rook cuts off their king, your king faces theirs (opposition), then check from the side. Be patient!' },
  },
];

// Real historical games for the guess-the-move trainer. side = the winner (player guesses their moves).
export const MASTER_GAMES = [
  {
    id: 'opera', name: { id: 'The Opera Game', en: 'The Opera Game' }, side: 'white',
    players: 'Paul Morphy vs Duke Karl & Count Isouard', event: { id: 'Paris, 1858', en: 'Paris, 1858' },
    bio: { id: 'Paul Morphy (1837–1884), pemain Amerika yang dianggap paling kuat di zamannya. Gayanya: semua bidak cepat keluar, buka jalur, lalu serang.', en: 'Paul Morphy (1837–1884), the American widely seen as the strongest player of his era. His style: develop everything fast, open lines, attack.' },
    desc: { id: 'Game paling terkenal buat belajar: perkembangan cepat ngalahin materi.', en: 'The most famous teaching game: fast development beats material.' },
    moves: [
      ['e4', 'Morphy buka pakai pion raja.', 'Morphy opens with the king pawn.'], ['e5', 'Hitam balas di tengah.', 'Black answers in the center.'],
      ['Nf3', 'Kuda keluar, serang e5.', 'Develop, attack e5.'], ['d6', 'Pertahanan Philidor: jaga e5 pakai pion.', 'Philidor Defense: defend e5 with a pawn.'],
      ['d4', 'Langsung tantang tengah.', 'Challenge the center right away.'], ['Bg4', 'Hitam nge-pin kuda f3 ke ratu.', 'Black pins the f3 knight to the queen.'],
      ['dxe5', 'Makan pion e5.', 'Take on e5.'], ['Bxf3', 'Hitam tukar gajah sama kuda biar nggak rugi pion.', 'Black trades bishop for knight to avoid losing a pawn.'],
      ['Qxf3', 'Makan balik pakai ratu. Putih unggul perkembangan.', 'Recapture with the queen. White leads in development.'], ['dxe5', 'Materi seimbang lagi.', 'Material is level again.'],
      ['Bc4', 'Gajah ngincer f7. Ancaman Qxf7#!', 'Bishop eyes f7. Threatening Qxf7#!'], ['Nf6', 'Hitam nutup ancaman mat.', 'Black stops the mate threat.'],
      ['Qb3', 'Serangan ganda: ratu ngincer f7 DAN b7.', 'Double attack: the queen hits f7 AND b7.'], ['Qe7', 'Hitam jaga f7, b7 dibiarin.', 'Black guards f7 and gives up on b7.'],
      ['Nc3', 'Morphy milih ngeluarin bidak daripada makan pion b7. Perkembangan lebih penting dari materi!', 'Morphy develops instead of grabbing b7. Development over material!'], ['c6', 'Hitam perkuat b5 dan d5.', 'Black covers b5 and d5.'],
      ['Bg5', 'Pin kuda f6 ke ratu e7. Semua bidak putih aktif.', 'Pin the f6 knight to the queen. Every white piece is active.'], ['b5', 'Hitam nyoba ngusir gajah c4.', 'Black tries to kick the c4 bishop.'],
      ['Nxb5', 'Korbankan kuda buat buka jalur ke raja hitam!', 'Sacrifice the knight to open lines to the king!'], ['cxb5', 'Hitam makan.', 'Black takes.'],
      ['Bxb5+', 'Skak! Raja hitam masih di tengah.', "Check! Black's king is still in the center."], ['Nbd7', 'Satu-satunya cara nutup skak.', 'The only way to block.'],
      ['O-O-O', 'Rokade panjang: benteng langsung neken kuda d7 yang ke-pin.', 'Queenside castling: the rook instantly piles on the pinned d7 knight.'], ['Rd8', 'Hitam jaga d7.', 'Black defends d7.'],
      ['Rxd7', 'Korbankan benteng buat ngancurin pertahanan.', 'Give up the rook to smash the defense.'], ['Rxd7', 'Hitam makan.', 'Black takes.'],
      ['Rd1', 'Benteng kedua masuk, neken d7 lagi.', 'The second rook joins, hitting d7 again.'], ['Qe6', 'Hitam lepas pin dan nawarin tukar ratu.', 'Black unpins and offers a queen trade.'],
      ['Bxd7+', 'Makan sambil skak.', 'Take with check.'], ['Nxd7', 'Hitam makan balik.', 'Black recaptures.'],
      ['Qb8+', 'Korban ratu!! Hitam wajib makan.', 'Queen sacrifice!! Black must take.'], ['Nxb8', 'Terpaksa.', 'Forced.'],
      ['Rd8#', 'Skakmat pakai benteng dan gajah g5. Cuma dua bidak tersisa, tapi dua-duanya aktif!', 'Checkmate with rook and the g5 bishop. Only two pieces left, both fully active!'],
    ],
  },
  {
    id: 'legal', name: { id: "Légal's Mate", en: "Légal's Mate" }, side: 'white',
    players: 'Sire de Légal vs Saint Brie', event: { id: 'Paris, 1750', en: 'Paris, 1750' },
    bio: { id: 'Sire de Légal (1702–1792), master Prancis dari Café de la Régence di Paris, dikenal sebagai guru Philidor.', en: "Sire de Légal (1702–1792), a French master at the Café de la Régence in Paris, known as Philidor's teacher." },
    desc: { id: 'Pin ke ratu itu bukan pin beneran. Plus hukuman buat yang rakus.', en: "A pin against the queen isn't a real pin. And a lesson for the greedy." },
    moves: [
      ['e4', 'Langkah pertama paling klasik.', 'A classic start.'], ['e5', 'Hitam balas.', 'Black replies.'],
      ['Bc4', 'Gajah ngincer f7.', 'Bishop eyes f7.'], ['d6', 'Hitam perkuat e5.', 'Black reinforces e5.'],
      ['Nf3', 'Kuda keluar.', 'Knight out.'], ['Bg4', 'Hitam nge-pin kuda f3 ke ratu d1.', 'Black pins the f3 knight to the d1 queen.'],
      ['Nc3', 'Putih terus ngeluarin bidak.', 'White keeps developing.'], ['g6', 'Langkah lambat. Hitam nggak ngembangin bidak.', "A slow move. Black isn't developing."],
      ['Nxe5', 'Pin-nya palsu! Kuda kabur dan "ngebiarin" ratu dimakan.', 'The pin is fake! The knight jumps away and "hangs" the queen.'], ['Bxd1', 'Rakus! Hitam makan ratu… dan masuk jebakan.', 'Greedy! Black grabs the queen… and walks into the trap.'],
      ['Bxf7+', 'Skak! Raja hitam terpaksa maju.', "Check! Black's king has to step up."], ['Ke7', 'Satu-satunya langkah.', 'The only move.'],
      ['Nd5#', "Skakmat pakai tiga bidak kecil. Inilah Légal's Mate.", "Checkmate with three minor pieces. That's Légal's Mate."],
    ],
  },
  {
    id: 'reti', name: { id: 'Korban Ratu Réti', en: "Réti's Queen Sacrifice" }, side: 'white',
    players: 'Richard Réti vs Savielly Tartakower', event: { id: 'Wina, 1910', en: 'Vienna, 1910' },
    bio: { id: 'Richard Réti (1889–1929), master Cekoslowakia dan pelopor aliran "hipermodern". Lawannya, Savielly Tartakower, juga grandmaster ternama.', en: 'Richard Réti (1889–1929), a Czechoslovak master and pioneer of the "hypermodern" school. His opponent, Savielly Tartakower, was a famous grandmaster too.' },
    desc: { id: 'Rokade panjang + lajur d terbuka = korban ratu yang cantik.', en: 'Long castling plus an open d-file equals a beautiful queen sacrifice.' },
    moves: [
      ['e4', 'Putih buka.', 'White opens.'], ['c6', 'Pertahanan Caro-Kann.', 'The Caro-Kann Defense.'],
      ['d4', 'Rebut tengah.', 'Take the center.'], ['d5', 'Hitam nantang e4.', 'Black challenges e4.'],
      ['Nc3', 'Jaga e4.', 'Defend e4.'], ['dxe4', 'Hitam makan.', 'Black takes.'],
      ['Nxe4', 'Makan balik.', 'Recapture.'], ['Nf6', 'Hitam nyerang kuda e4.', 'Black attacks the e4 knight.'],
      ['Qd3', 'Ratu ke d3 jaga kuda, siap rokade panjang.', 'Queen to d3 guards the knight and prepares long castling.'], ['e5', 'Hitam buka tengah terlalu cepat.', 'Black opens the center too early.'],
      ['dxe5', 'Makan pion.', 'Take the pawn.'], ['Qa5+', 'Skak sambil ngincer e5.', 'Check, eyeing e5.'],
      ['Bd2', 'Tutup skak sambil ngeluarin gajah.', 'Block the check while developing.'], ['Qxe5', 'Hitam ambil pionnya lagi.', 'Black wins the pawn back.'],
      ['O-O-O', 'Rokade panjang! Benteng masuk lajur d. Kuda e4 sengaja dibiarin.', 'Long castles! The rook hits the d-file. The e4 knight is left hanging on purpose.'], ['Nxe4', 'Hitam makan kuda… tapi lupa rajanya ada di lajur d.', 'Black takes the knight… forgetting the king sits on the d-file.'],
      ['Qd8+', 'Korban ratu!!', 'Queen sacrifice!!'], ['Kxd8', 'Terpaksa.', 'Forced.'],
      ['Bg5+', 'Skak ganda: gajah g5 dan benteng d1 barengan!', 'Double check: the g5 bishop and the d1 rook at once!'], ['Kc7', 'Kalau ...Ke8, langsung Rd8#.', 'If ...Ke8, then Rd8# right away.'],
      ['Bd8#', 'Skakmat. Gajah nutup jaring mat.', 'Checkmate. The bishop closes the net.'],
    ],
  },
];
