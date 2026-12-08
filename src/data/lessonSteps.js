// Interactive part of each lesson: after the worked example you play the idea yourself
// (completion problems, help fading from "here's the idea" to "find it"), then answer one concept question.
// try: { fen, ask, why, moves?: SAN[] | mate?: true | safe?: true, else?: text for other legal-but-not-it moves }
//   mate: any checkmate counts. safe: any move after which none of your pieces hangs.
// Every position is checked by `npm run check` (legal, and the listed answers are legal moves).
const t = (id, en) => ({ id, en });

export const LESSON_STEPS = {
  hanging: {
    tries: [
      { fen: '4k3/8/8/3b4/8/2N5/8/4K3 w - - 0 1', moves: ['Nxd5'],
        ask: t('Gajah hitam di d5 nggak ada yang jaga. Makan!', "Black's bishop on d5 has no defender. Take it!"),
        why: t('Kuda c3 nyerang d5 dan nggak ada bidak hitam yang jaga d5. Gajah gratis, kamu untung 3 poin.', 'The knight on c3 hits d5 and nothing black guards d5. A free bishop: +3.') },
      { fen: '6k1/8/8/2p5/3Q4/8/5PPP/6K1 w - - 0 1', safe: true,
        ask: t('Sekarang kebalikannya: ratumu diserang pion c5. Pindahkan ke petak yang aman.', 'Now the reverse: your queen is attacked by the c5 pawn. Move it somewhere safe.'),
        why: t('Ratu (9) diserang pion (1) tetap bahaya walaupun ratunya dijaga, karena tukerannya rugi besar. Selalu cek: bidakku diserang bidak yang lebih murah?', "A queen (9) attacked by a pawn (1) is in trouble even if defended: that trade loses big. Always ask: is something of mine attacked by a cheaper piece?") },
    ],
    quiz: { q: t('Ratumu diserang pion lawan, tapi ratumu dijaga kuda. Aman?', 'Your queen is attacked by a pawn, but a knight defends it. Is it safe?'),
      options: [t('Aman, kan dijaga', "Safe, it's defended"), t('Nggak aman: ratu (9) ditukar pion (1) itu rugi', 'Not safe: queen (9) for pawn (1) is a terrible trade'), t('Aman kalau giliranku', "Safe if it's my move")], answer: 1,
      why: t('Dijaga cuma berguna kalau penyerangnya lebih mahal atau sama. Pion nyerang ratu = ratu harus pergi.', 'Being defended only helps if the attacker is worth as much or more. Pawn attacks queen = the queen must move.') },
  },
  cct: {
    tries: [
      { fen: '6k1/8/8/8/4p3/5N2/5PPP/6K1 w - - 0 1', safe: true,
        ask: t('Lawan barusan main …e4. Pertanyaan 1 di checklist: <b>dia ngancam apa?</b> Jawab pakai langkahmu.', 'Black just played …e4. Checklist question 1: <b>what does it threaten?</b> Answer with your move.'),
        why: t('Pion e4 nyerang kuda f3. Pemain 500-an sering langsung mikir rencananya sendiri dan kehilangan kuda di sini.', 'The e4 pawn attacks the f3 knight. At 500, players often jump to their own plan and lose the knight right here.') },
      { fen: '4k3/8/8/8/7n/8/8/3QK3 w - - 0 1', moves: ['Qa4+', 'Qh5+'],
        else: t('Itu juga menang, tapi latihannya: cek <b>skak</b> dulu. Ada skak yang sekalian nyerang kuda.', 'That wins too, but the drill is: look at <b>checks</b> first. One check also hits the knight.'),
        ask: t('Pertanyaan 2: <b>aku punya skak?</b> Ada skak yang sekalian nyerang kuda h4.', 'Question 2: <b>do I have a check?</b> One check also hits the knight on h4.'),
        why: t('Skak dulu! Raja hitam wajib menghindar, lalu kuda h4 kamu makan. Langkah paksa (skak, makan) selalu dicek paling awal.', 'Check first! The king must step away, then the h4 knight falls. Forcing moves (checks, captures) always get looked at first.') },
    ],
    quiz: { q: t('Urutan cek yang benar sebelum jalan?', 'The right order of checks before you move?'),
      options: [t('Ancaman lawan → skak/makan/ancamanku → apa yang jadi nggak terjaga', "Their threat → my checks/captures/threats → what I'm leaving undefended"), t('Langsung cari langkah paling keren', 'Go straight for the coolest move'), t('Ikuti opening yang dihafal', 'Follow the opening I memorised')], answer: 0,
      why: t('Ancaman lawan dulu, karena itu yang paling sering bikin kalah di bawah 1000. Baru cari langkah paksa milikmu.', "Their threat first: it's what loses most games under 1000. Then look for your own forcing moves.") },
  },
  opening: {
    tries: [
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['Nf3', 'Nc3', 'Bc4', 'd4'],
        ask: t('1.e4 e5. Pilih langkah yang ikut prinsip pembukaan.', '1.e4 e5. Pick a move that follows the opening principles.'),
        else: t('Bukan yang terbaik. Prinsipnya: rebut tengah, keluarkan kuda/gajah, jangan buru-buru ratu.', 'Not the best. Principles: center, develop knights/bishops, no early queen.'),
        why: t('Pas. Rebut tengah atau keluarkan kuda/gajah. Nf3 bahkan langsung nyerang pion e5.', 'Right. Take the center or develop a knight/bishop. Nf3 even attacks e5 right away.') },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', moves: ['Nc6', 'd6'],
        ask: t('Sekarang kamu hitam. Kuda f3 nyerang pion e5. Jaga pionnya.', "Now you're Black. The f3 knight attacks e5. Defend the pawn."),
        else: t('Pion e5 masih diserang kuda f3 dan nggak ada yang jaga.', "The e5 pawn is still attacked by the f3 knight and nobody guards it."),
        why: t('Nc6 jaga e5 sambil ngeluarin kuda: dua tugas dalam satu langkah. (d6 juga jaga, tapi gajah f8 jadi agak terkurung.)', 'Nc6 guards e5 and develops: two jobs in one move. (d6 also defends, but it shuts in the f8 bishop a bit.)') },
    ],
    quiz: { q: t('Kenapa ratu jangan keluar terlalu cepat?', "Why not bring the queen out early?"),
      options: [t('Ratu lemah di awal game', 'The queen is weak early on'), t('Lawan ngusir ratu sambil ngembangin bidak, kamu buang waktu', 'They chase it while developing, and you lose time'), t('Dilarang aturan', "It's against the rules")], answer: 1,
      why: t('Tiap kali ratumu diusir, lawan dapat bidak keluar gratis dan kamu jalan di tempat.', 'Every time your queen is chased, they develop for free and you stand still.') },
  },
  fork: {
    tries: [
      { fen: '2q3k1/8/8/5N2/8/8/8/6K1 w - - 0 1', moves: ['Ne7+'],
        ask: t('Cari petak tempat kudamu nyerang raja <b>dan</b> ratu sekaligus.', 'Find the square where your knight hits the king <b>and</b> the queen.'),
        why: t('Ne7+ skak raja g8 sekaligus nyerang ratu c8. Raja wajib jalan, ratunya kamu makan.', 'Ne7+ checks the g8 king and hits the c8 queen. The king must move, and the queen falls.') },
      { fen: '6k1/8/3n1n2/8/3PP3/8/8/6K1 w - - 0 1', moves: ['e5'],
        ask: t('Pion juga bisa fork. Langkah pion mana yang nyerang dua kuda?', 'Pawns fork too. Which pawn move hits both knights?'),
        why: t('e5 nyerang d6 dan f6. Pionnya dijaga d4, jadi hitam cuma bisa nyelamatin satu kuda.', 'e5 attacks d6 and f6. The pawn is guarded by d4, so Black can only save one knight.') },
    ],
    quiz: { q: t('Fork paling mematikan biasanya…', 'The deadliest fork is usually…'),
      options: [t('Nyerang dua pion', 'Hitting two pawns'), t('Skak sambil nyerang ratu atau benteng', 'Check plus an attack on a queen or rook'), t('Nyerang dua bidak yang dijaga', 'Hitting two defended pieces')], answer: 1,
      why: t('Skak wajib dijawab dulu, jadi lawan nggak sempat nyelamatin bidak satunya.', "A check must be answered first, so they never get to save the other piece.") },
  },
  pin: {
    tries: [
      { fen: '4k3/8/2n5/1B6/3P4/8/8/4K3 w - - 0 1', moves: ['d5'],
        else: t('Masih menang, tapi kuda yang ke-pin bisa langsung kamu tangkap pakai pion.', 'Still winning, but you can win the pinned knight outright with a pawn.'),
        ask: t('Kuda c6 ke-pin ke raja: dia nggak boleh gerak. Serang pakai pion!', "The c6 knight is pinned to the king and can't move. Hit it with a pawn!"),
        why: t('d5 nyerang kuda yang lumpuh. Kudanya nggak bisa kabur karena raja ada di belakangnya.', "d5 attacks the frozen knight. It can't run because the king is behind it.") },
      { fen: '8/8/8/8/3k3q/8/8/R5K1 w - - 0 1', moves: ['Ra4+'],
        ask: t('Skewer: skak rajanya, lalu makan bidak di belakangnya.', 'Skewer: check the king, then take what sits behind it.'),
        why: t('Ra4+ skak di baris 4. Raja minggir, lalu Rxh4 makan ratu.', 'Ra4+ checks along the 4th rank. The king steps aside and Rxh4 takes the queen.') },
    ],
    quiz: { q: t('Bedanya pin dan skewer?', "What's the difference between a pin and a skewer?"),
      options: [t('Pin: yang berharga di belakang. Skewer: yang berharga di depan', 'Pin: the valuable piece is behind. Skewer: it is in front'), t('Sama aja', "They're the same"), t('Pin cuma bisa pakai gajah', 'Only bishops can pin')], answer: 0,
      why: t('Pin mengunci bidak kecil di depan bidak besar. Skewer mengusir bidak besar supaya yang di belakangnya kena.', 'A pin freezes a small piece in front of a big one. A skewer chases the big piece away to win the one behind.') },
  },
  discovered: {
    tries: [
      { fen: '4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1', moves: ['Nd6+'],
        ask: t('Ini posisi contoh tadi, tapi tanpa panah. Kuda mana yang buka skak <b>sambil</b> nyerang ratu?', 'The example position, without arrows. Which knight move uncovers check <b>and</b> hits the queen?'),
        else: t('Itu memang skak terbuka, tapi kudanya nggak nyerang ratu b7.', "That's a discovered check, but the knight doesn't hit the b7 queen."),
        why: t('Nd6+ itu skak ganda: benteng e1 dan kuda sama-sama skak, jadi raja wajib jalan. Kudanya juga nyerang ratu b7. (Nc5+ kurang: hitam nutup pakai …Qe7.)', 'Nd6+ is a double check: rook and knight both give check, so the king must move. The knight also hits b7. (Nc5+ fails to …Qe7, blocking.)') },
      { fen: '3q4/6k1/8/8/3N4/8/8/3R2K1 w - - 0 1', moves: ['Nf5+', 'Ne6+'],
        ask: t('Kudamu menghalangi benteng d1 ke ratu d8. Minggirkan kuda <b>sambil skak</b>.', 'Your knight blocks the d1 rook from the d8 queen. Move it <b>with check</b>.'),
        else: t('Kudanya minggir, tapi tanpa skak hitam sempat nyelamatin ratunya.', 'The knight moved, but without check Black just saves the queen.'),
        why: t('Kuda skak raja g7, dan benteng d1 sekarang nyerang ratu d8. Hitam urus skak, Rxd8.', 'The knight checks g7 and the d1 rook now hits d8. Black answers the check, then Rxd8.') },
    ],
    quiz: { q: t('Kenapa skak terbuka kuat banget?', 'Why is a discovered check so strong?'),
      options: [t('Bidak yang jalan bebas nyerang apa aja, karena lawan wajib urus skak', 'The moving piece can attack anything, because the check comes first'), t('Karena pasti mat', 'It always mates'), t('Karena benteng jadi lebih kuat', 'It makes rooks stronger')], answer: 0,
      why: t('Dua ancaman sekaligus, dan salah satunya skak. Lawan cuma sempat jawab satu.', 'Two threats at once, one of them a check. They can only answer one.') },
  },
  mates: {
    tries: [
      { fen: '6k1/5ppp/8/8/8/8/1q3PPP/4R1K1 w - - 0 1', mate: true,
        ask: t('Raja hitam kekurung pionnya sendiri. Skakmat dalam 1.', "Black's king is boxed in by its own pawns. Mate in 1."),
        why: t('Re8#: benteng skak di baris 8, dan pion f7-g7-h7 nutup semua jalan kabur.', 'Re8#: the rook checks on the 8th rank and the f7-g7-h7 pawns block every escape.') },
      { fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', mate: true,
        ask: t('Ratu butuh teman. Mat dalam 1 dengan bantuan rajamu.', 'The queen needs a friend. Mate in 1 with your king helping.'),
        why: t('Qg7#: ratu nempel di raja lawan dan dijaga rajamu, jadi nggak bisa dimakan.', "Qg7#: the queen sits next to their king, protected by yours, so it can't be taken.") },
    ],
    quiz: { q: t('Cara paling gampang mencegah mat baris belakang?', 'Easiest way to prevent a back-rank mate?'),
      options: [t('Kasih raja "jendela", misalnya h3 atau h6', 'Give the king a window, like h3 or h6'), t('Jangan pernah rokade', 'Never castle'), t('Taruh ratu di baris belakang terus', 'Keep the queen on the back rank')], answer: 0,
      why: t('Satu pion maju bikin raja punya petak kabur, jadi skak di baris belakang bukan mat lagi.', 'One pawn step gives the king an escape square, so a back-rank check is no longer mate.') },
  },
  basicmate: {
    tries: [
      { fen: '4k3/R7/4K3/8/8/8/8/8 w - - 0 1', mate: true,
        ask: t('Benteng di baris 7 udah ngurung raja. Selesaikan.', 'The rook on the 7th has boxed the king in. Finish it.'),
        why: t('Ra8#: rajamu jaga d7-e7-f7, benteng skak di baris 8. Raja dan benteng kerja bareng.', 'Ra8#: your king covers d7-e7-f7 and the rook checks on the 8th. King and rook working together.') },
      { fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', mate: true,
        ask: t('Hati-hati <b>pat</b>! Cari skakmat, bukan pat.', 'Careful of <b>stalemate</b>! Find mate, not stalemate.'),
        why: t('Qf8#. Kalau Qf7, raja hitam nggak bisa jalan tapi nggak diskak: itu pat, hasilnya remis.', 'Qf8#. After Qf7, the king has no move but is not in check: stalemate, a draw.') },
    ],
    quiz: { q: t('Raja lawan nggak bisa jalan ke mana-mana tapi nggak lagi diskak, dan dia nggak punya langkah lain. Hasilnya?', "Their king can't move and isn't in check, and they have no other move. Result?"),
      options: [t('Aku menang', 'I win'), t('Remis (pat)', 'Draw (stalemate)'), t('Lawan kalah waktu', 'They lose on time')], answer: 1,
      why: t('Itu pat. Sebelum langkah terakhir, selalu cek: lawan masih punya langkah?', "That's stalemate. Before the final move, always check: do they still have a move?") },
  },
  position: {
    tries: [
      { fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', moves: ['Rc1', 'Rd1', 'Re1'],
        ask: t('Benteng a1 lagi nganggur. Taruh di lajur terbuka (lajur tanpa pion).', 'The a1 rook is idle. Put it on an open file (a file with no pawns).'),
        else: t('Lajur itu masih ada pionnya. Cari lajur yang kosong dari atas sampai bawah.', 'That file still has pawns on it. Find one that is empty top to bottom.'),
        why: t('Lajur c, d, dan e kosong. Dari sana benteng bisa masuk ke baris 7 dan makan pion.', 'The c, d and e files are empty. From there the rook can reach the 7th rank and eat pawns.') },
      { fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', moves: ['Rd7'],
        ask: t('Bentengmu udah di lajur terbuka. Langkah aktif berikutnya?', 'Your rook owns the open file. Most active next move?'),
        why: t('Rd7: benteng di baris 7 nyerang b7 dan f7 sekaligus. Pion h3 bikin rajamu aman dari mat baris belakang.', 'Rd7: a rook on the 7th hits b7 and f7 at once. The h3 pawn keeps your king safe from back-rank mate.') },
    ],
    quiz: { q: t('Lagi unggul materi, sebaiknya…', "When you're ahead in material, you should…"),
      options: [t('Tukar bidak', 'Trade pieces'), t('Hindari tukar', 'Avoid trades'), t('Serang pakai raja', 'Attack with the king')], answer: 0,
      why: t('Makin sedikit bidak, makin besar arti kelebihanmu, dan makin sedikit peluang lawan bikin trik.', 'Fewer pieces make your extra material count more and leave them fewer tricks.') },
  },
  endgame: {
    tries: [
      { fen: '8/8/8/k7/7P/8/8/K7 w - - 0 1', moves: ['h5'],
        ask: t('Pion h4 itu pion bebas. Raja hitam jauh. Langkah terbaik?', 'The h4 pawn is passed and their king is far away. Best move?'),
        else: t('Masih menang, tapi buang waktu. Pion bebas yang nggak bisa dikejar: dorong!', "Still winning, but slow. A passed pawn nobody can catch: push it!"),
        why: t('Hitung "kotak" pion: dari h5 ke h8 itu 3 langkah, dan raja a5 butuh lebih dari itu buat ngejar. Pionnya jadi ratu.', "Count the pawn's square: h5 to h8 is 3 moves, and the a5 king needs more to catch it. It queens.") },
    ],
    quiz: { q: t('Di endgame, raja sebaiknya…', 'In the endgame, the king should…'),
      options: [t('Sembunyi di pojok', 'Hide in the corner'), t('Ikut main ke tengah', 'Join the fight in the center'), t('Diam di petak awal', 'Stay home')], answer: 1,
      why: t('Bidak lawan sudah sedikit, jadi raja aman dan jadi bidak kuat yang bisa jaga pion dan makan pion.', "With few pieces left the king is safe, and it becomes a strong piece that escorts and eats pawns.") },
  },
};
