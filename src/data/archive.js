// Famous games, old and new. Moves are public record; stories and notes are our own words.
// notes: [moveLabel, expectedSan, idText, enText]  ('17w' = white's 17th move, '17b' = black's)
export const ARCHIVE = [
  {
    id: 'immortal', name: { id: 'The Immortal Game', en: 'The Immortal Game' }, year: 1851, white: 'Adolf Anderssen', black: 'Lionel Kieseritzky',
    event: { id: 'London, game santai', en: 'London, casual game' }, result: '1-0',
    story: { id: 'Anderssen ngorbanin gajah, dua benteng, sampai ratunya, dan tetap menang. Mat terakhirnya cuma pakai bidak-bidak kecil.', en: 'Anderssen gave up a bishop, both rooks and then his queen, and still won. The final mate was delivered by minor pieces alone.' },
    pgn: '1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#',
    notes: [
      ['2w', 'f4', "King's Gambit: korbanin pion demi serangan cepat. Gaya favorit abad ke-19.", "The King's Gambit: a pawn for a fast attack. The style of the 1800s."],
      ['11w', 'Rg1', 'Anderssen ngebiarin gajahnya dimakan. Dia lebih mentingin perkembangan bidak.', 'Anderssen lets his bishop go. Development matters more to him.'],
      ['18w', 'Bd6', 'Langkah gila: dua benteng putih boleh dimakan! Putih udah ngitung serangan ke raja.', 'An outrageous move: both white rooks are left hanging! White has calculated the attack on the king.'],
      ['19b', 'Qxa1+', 'Hitam unggul jauh secara materi... tapi rajanya sendirian.', 'Black is way up in material... but the king is all alone.'],
      ['22w', 'Qf6+', 'Korban ratu! Kalau Nxf6, gajah langsung kasih mat.', 'Queen sacrifice! After Nxf6, the bishop delivers mate.'],
      ['23w', 'Be7#', 'Mat pakai gajah dan dua kuda. Hitam punya banyak bidak, tapi semuanya jauh dari raja.', 'Mate with a bishop and two knights. Black has plenty of pieces, all far from the king.'],
    ],
  },
  {
    id: 'evergreen', name: { id: 'The Evergreen Game', en: 'The Evergreen Game' }, year: 1852, white: 'Adolf Anderssen', black: 'Jean Dufresne',
    event: { id: 'Berlin, game santai', en: 'Berlin, casual game' }, result: '1-0',
    story: { id: 'Anderssen lagi. Kombinasi panjang dengan korban ratu dan skak ganda, ditutup mat yang cantik. Dijuluki "evergreen" karena nggak pernah basi.', en: 'Anderssen again. A long combination with a queen sacrifice and a double check, finished by a beautiful mate. Called "evergreen" because it never gets old.' },
    pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#',
    notes: [
      ['4w', 'b4', 'Evans Gambit: korbanin pion b buat bangun tengah dengan cepat.', 'The Evans Gambit: give up the b-pawn to build the center with tempo.'],
      ['17w', 'Nf6+', 'Korban kuda buat buka lajur g dan e ke arah raja hitam.', "A knight sacrifice that opens the g- and e-files toward Black's king."],
      ['19w', 'Rad1', 'Putih ngebiarin ratu hitam makan kudanya. Serangannya lebih penting.', "White lets Black's queen take the knight. The attack matters more."],
      ['21w', 'Qxd7+', 'Korban ratu! Raja hitam dipaksa ke d7.', 'Queen sacrifice! The black king is dragged to d7.'],
      ['22w', 'Bf5+', 'Skak ganda: gajah dan benteng d1 sama-sama ngasih skak. Raja wajib jalan.', 'Double check: the bishop and the d1 rook both give check. The king must move.'],
      ['24w', 'Bxe7#', 'Skakmat. Pola klasik: gajah plus benteng di lajur terbuka.', 'Checkmate. A classic pattern: bishop plus rook on an open file.'],
    ],
  },
  {
    id: 'opera', name: { id: 'The Opera Game', en: 'The Opera Game' }, year: 1858, white: 'Paul Morphy', black: 'Duke of Brunswick & Count Isouard',
    event: { id: 'Paris, di gedung opera', en: 'Paris, at the opera house' }, result: '1-0',
    story: { id: 'Dimainkan di balkon gedung opera Paris waktu pertunjukan lagi jalan. Morphy nunjukin pelajaran nomor satu: keluarkan bidak, buka jalur, serang raja.', en: 'Played in a box at the Paris opera during a performance. Morphy shows lesson number one: develop, open lines, attack the king.' },
    pgn: '1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#',
    notes: [
      ['7w', 'Qb3', 'Serangan ganda ke f7 dan b7. Hitam terpaksa jaga pakai ratu.', 'A double attack on f7 and b7. Black has to defend with the queen.'],
      ['10w', 'Nxb5', 'Korban kuda buat buka jalur ke raja yang belum rokade.', 'A knight sacrifice to open lines against the uncastled king.'],
      ['12w', 'O-O-O', 'Rokade sambil bawa benteng ke lajur d yang terbuka.', 'Castling brings the rook straight onto the open d-file.'],
      ['16w', 'Qb8+', 'Korban ratu! Kuda hitam wajib makan, dan lajur d kebuka buat benteng.', 'Queen sacrifice! The knight must take, and the d-file opens for the rook.'],
      ['17w', 'Rd8#', 'Skakmat. Hitam masih punya ratu dan gajah, tapi semuanya telat.', 'Checkmate. Black still has a queen and a bishop, but they arrive too late.'],
    ],
  },
  {
    id: 'gold-coins', name: { id: 'Hujan Koin Emas', en: 'The Gold Coins Game' }, year: 1912, white: 'Stepan Levitsky', black: 'Frank Marshall',
    event: { id: 'Breslau', en: 'Breslau' }, result: '0-1',
    story: { id: 'Marshall nutup game dengan langkah ratu yang nggak bisa dimakan tanpa celaka. Konon penonton sampai ngelempar koin emas ke papan saking terpukaunya.', en: 'Marshall ends the game with a queen move that cannot be taken safely. Legend says the spectators showered the board with gold coins.' },
    pgn: '1.d4 e6 2.e4 d5 3.Nc3 c5 4.Nf3 Nc6 5.exd5 exd5 6.Be2 Nf6 7.O-O Be7 8.Bg5 O-O 9.dxc5 Be6 10.Nd4 Bxc5 11.Nxe6 fxe6 12.Bg4 Qd6 13.Bh3 Rae8 14.Qd2 Bb4 15.Bxf6 Rxf6 16.Rad1 Qc5 17.Qe2 Bxc3 18.bxc3 Qxc3 19.Rxd5 Nd4 20.Qh5 Ref8 21.Re5 Rh6 22.Qg5 Rxh3 23.Rc5 Qg3',
    notes: [
      ['19b', 'Nd4', 'Kuda masuk ke petak kuat di tengah, ngincer f3 dan e2.', 'The knight lands on a strong central square, eyeing f3 and e2.'],
      ['22b', 'Rxh3', 'Benteng makan gajah. Pertahanan raja putih mulai bolong.', "The rook grabs the bishop. White's king cover is breaking down."],
      ['23b', 'Qg3', 'Ratu ditaruh di petak yang diserang tiga bidak putih! Mau dimakan pakai apa pun, putih kena mat atau rugi banyak. Putih menyerah.', 'The queen goes to a square attacked by three white pieces! Any capture leads to mate or heavy losses. White resigns.'],
    ],
  },
  {
    id: 'century', name: { id: 'Game of the Century', en: 'Game of the Century' }, year: 1956, white: 'Donald Byrne', black: { id: 'Bobby Fischer (13 tahun)', en: 'Bobby Fischer (age 13)' },
    event: { id: 'New York', en: 'New York' }, result: '0-1',
    story: { id: 'Fischer yang baru 13 tahun ngorbanin ratunya, lalu pakai kuda dan gajah buat skak beruntun ala "kincir angin". Ditutup mat pakai benteng.', en: 'Thirteen-year-old Fischer sacrificed his queen, then used knight and bishop for a "windmill" of checks. It ends in mate with the rook.' },
    pgn: '1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#',
    notes: [
      ['11b', 'Na4', 'Kuda lompat ke pinggir? Ternyata buka serangan ke raja putih yang belum rokade.', "A knight to the rim? It's actually opening an attack on White's uncastled king."],
      ['17b', 'Be6', 'Langkah legendaris: Fischer ngebiarin ratunya dimakan!', 'The legendary move: Fischer leaves his queen to be taken!'],
      ['18b', 'Bxc4+', 'Mulai "kincir angin": skak beruntun dari gajah dan kuda sambil makan bidak.', 'The "windmill" begins: checks from bishop and knight, grabbing material each time.'],
      ['25b', 'Nxd1', 'Hasilnya: hitam dapat benteng, dua gajah, kuda, dan pion sebagai ganti ratu. Jauh lebih banyak.', 'The haul: rook, two bishops, knight and pawn for the queen. Far more than enough.'],
      ['41b', 'Rc2#', 'Skakmat. Semua bidak kecil hitam kerja sama ngurung raja.', "Checkmate. Black's pieces work together to trap the king."],
    ],
  },
  {
    id: 'fischer-spassky', name: { id: 'Fischer vs Spassky, Game 6', en: 'Fischer vs Spassky, Game 6' }, year: 1972, white: 'Bobby Fischer', black: 'Boris Spassky',
    event: { id: 'Kejuaraan Dunia, Reykjavík', en: 'World Championship, Reykjavík' }, result: '1-0',
    story: { id: 'Kejuaraan dunia di tengah Perang Dingin. Fischer yang hampir selalu buka pakai 1.e4 tiba-tiba main 1.c4, dan menang dengan permainan posisi yang rapi banget. Spassky sampai ikut tepuk tangan di akhir.', en: 'A world title match at the height of the Cold War. Fischer, who almost always opened 1.e4, surprised everyone with 1.c4 and won with flawless positional play. Spassky joined the applause at the end.' },
    pgn: '1.c4 e6 2.Nf3 d5 3.d4 Nf6 4.Nc3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 b6 8.cxd5 Nxd5 9.Bxe7 Qxe7 10.Nxd5 exd5 11.Rc1 Be6 12.Qa4 c5 13.Qa3 Rc8 14.Bb5 a6 15.dxc5 bxc5 16.O-O Ra7 17.Be2 Nd7 18.Nd4 Qf8 19.Nxe6 fxe6 20.e4 d4 21.f4 Qe7 22.e5 Rb8 23.Bc4 Kh8 24.Qh3 Nf8 25.b3 a5 26.f5 exf5 27.Rxf5 Nh7 28.Rcf1 Qd8 29.Qg3 Re7 30.h4 Rbb7 31.e6 Rbc7 32.Qe5 Qe8 33.a4 Qd8 34.R1f2 Qe8 35.R2f3 Qd8 36.Bd3 Qe8 37.Qe4 Nf6 38.Rxf6 gxf6 39.Rxf6 Kg8 40.Bc4 Kh8 41.Qf4',
    notes: [
      ['1w', 'c4', 'Kejutan! Fischer jarang banget main 1.c4.', 'A surprise! Fischer almost never played 1.c4.'],
      ['19w', 'Nxe6', 'Tukar kuda dengan gajah, bikin pion hitam di e6 lemah.', 'Knight for bishop, leaving Black with a weak pawn on e6.'],
      ['26w', 'f5', 'Pion maju buka lajur f buat dua benteng.', 'The pawn advance opens the f-file for both rooks.'],
      ['38w', 'Rxf6', 'Korban benteng ngancurin pertahanan raja.', "A rook sacrifice tears open the king's defenses."],
      ['41w', 'Qf4', 'Ancaman mat nggak bisa dicegah. Spassky menyerah.', "The mate threat can't be stopped. Spassky resigns."],
    ],
  },
  {
    id: 'king-walk', name: { id: 'Jalan-jalan Raja Short', en: "Short's King Walk" }, year: 1991, white: 'Nigel Short', black: 'Jan Timman',
    event: { id: 'Tilburg', en: 'Tilburg' }, result: '1-0',
    story: { id: 'Biasanya raja harus ngumpet. Short malah ngajak rajanya jalan dari g1 ke g5 di tengah game buat bantu ngasih mat!', en: 'Kings are supposed to hide. Short marched his from g1 to g5 in the middle of the game to help deliver mate!' },
    pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 g6 5.Bc4 Nb6 6.Bb3 Bg7 7.Qe2 Nc6 8.O-O O-O 9.h3 a5 10.a4 dxe5 11.dxe5 Nd4 12.Nxd4 Qxd4 13.Re1 e6 14.Nd2 Nd5 15.Nf3 Qc5 16.Qe4 Qb4 17.Bc4 Nb6 18.b3 Nxc4 19.bxc4 Re8 20.Rd1 Qc5 21.Qh4 b6 22.Be3 Qc6 23.Bh6 Bh8 24.Rd8 Bb7 25.Rad1 Bg7 26.R8d7 Rf8 27.Bxg7 Kxg7 28.R1d4 Rae8 29.Qf6+ Kg8 30.h4 h5 31.Kh2 Rc8 32.Kg3 Rce8 33.Kf4 Bc8 34.Kg5',
    notes: [
      ['29w', 'Qf6+', 'Ratu masuk ke f6. Raja hitam kekurung, tapi belum ada mat.', "The queen lands on f6. Black's king is trapped, but there's no mate yet."],
      ['31w', 'Kh2', 'Raja putih mulai jalan...', 'The white king starts walking...'],
      ['33w', 'Kf4', 'Hitam nggak punya bidak yang bisa gangguin raja putih.', "Black has nothing that can bother White's king."],
      ['34w', 'Kg5', 'Rencananya Kh6 lalu Qg7#. Nggak bisa dicegah, Timman menyerah.', "The plan is Kh6 and Qg7#. It can't be stopped, so Timman resigns."],
    ],
  },
  {
    id: 'deep-blue', name: { id: 'Deep Blue vs Kasparov, Game 6', en: 'Deep Blue vs Kasparov, Game 6' }, year: 1997, white: 'Deep Blue (IBM)', black: 'Garry Kasparov',
    event: { id: 'New York, pertandingan ulang', en: 'New York, rematch' }, result: '1-0',
    story: { id: 'Pertama kalinya komputer ngalahin juara dunia dalam pertandingan dengan waktu standar. Kasparov salah langkah di pembukaan dan menyerah setelah 19 langkah.', en: 'The first time a computer beat a reigning world champion in a match at classical time controls. Kasparov went wrong in the opening and resigned after 19 moves.' },
    pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nd7 5.Ng5 Ngf6 6.Bd3 e6 7.N1f3 h6 8.Nxe6 Qe7 9.O-O fxe6 10.Bg6+ Kd8 11.Bf4 b5 12.a4 Bb7 13.Re1 Nd5 14.Bg3 Kc8 15.axb5 cxb5 16.Qd3 Bc6 17.Bf5 exf5 18.Rxe7 Bxe7 19.c4',
    notes: [
      ['7b', 'h6', 'Salah langkah di pembukaan: ini ngizinin korban kuda yang udah dikenal.', 'An opening slip that allows a known knight sacrifice.'],
      ['8w', 'Nxe6', 'Korban kuda! Raja hitam nggak bisa rokade lagi.', "Knight sacrifice! Black's king can no longer castle."],
      ['10w', 'Bg6+', 'Raja hitam terpaksa jalan dan kejebak di tengah.', 'The black king is forced to move and gets stuck in the center.'],
      ['19w', 'c4', 'Posisi hitam hancur. Kasparov menyerah, Deep Blue menang 3,5–2,5.', "Black's position collapses. Kasparov resigns, and Deep Blue wins 3.5–2.5."],
    ],
  },
  {
    id: 'kasparov-topalov', name: { id: 'Mahakarya Kasparov', en: "Kasparov's Immortal" }, year: 1999, white: 'Garry Kasparov', black: 'Veselin Topalov',
    event: { id: 'Wijk aan Zee', en: 'Wijk aan Zee' }, result: '1-0',
    story: { id: 'Kasparov ngorbanin benteng, lalu ngeburu raja hitam dari b8 sampai d1, jauh di wilayah putih sendiri.', en: "Kasparov sacrificed a rook and then hunted Black's king from b8 all the way to d1, deep in White's own camp." },
    pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 c6 6.f3 b5 7.Nge2 Nbd7 8.Bh6 Bxh6 9.Qxh6 Bb7 10.a3 e5 11.O-O-O Qe7 12.Kb1 a6 13.Nc1 O-O-O 14.Nb3 exd4 15.Rxd4 c5 16.Rd1 Nb6 17.g3 Kb8 18.Na5 Ba8 19.Bh3 d5 20.Qf4+ Ka7 21.Rhe1 d4 22.Nd5 Nbxd5 23.exd5 Qd6 24.Rxd4 cxd4 25.Re7+ Kb6 26.Qxd4+ Kxa5 27.b4+ Ka4 28.Qc3 Qxd5 29.Ra7 Bb7 30.Rxb7 Qc4 31.Qxf6 Kxa3 32.Qxa6+ Kxb4 33.c3+ Kxc3 34.Qa1+ Kd2 35.Qb2+ Kd1 36.Bf1 Rd2 37.Rd7 Rxd7 38.Bxc4 bxc4 39.Qxh8 Rd3 40.Qa8 c3 41.Qa4+ Ke1 42.f4 f5 43.Kc1 Rd2 44.Qa7',
    notes: [
      ['24w', 'Rxd4', 'Korban benteng! Awal perburuan raja paling terkenal.', 'Rook sacrifice! The start of the most famous king hunt ever.'],
      ['26b', 'Kxa5', 'Raja hitam terpaksa maju ke tengah bidak-bidak putih.', "Black's king is dragged in among White's pieces."],
      ['33w', 'c3+', 'Raja hitam terus didorong ke baris pertama putih.', "The black king keeps getting pushed toward White's back rank."],
      ['37w', 'Rd7', 'Langkah tenang yang menentukan. Pertahanan hitam habis.', 'A quiet, decisive move. Black runs out of defenses.'],
      ['44w', 'Qa7', 'Topalov menyerah. Rajanya berakhir di e1!', 'Topalov resigns. His king ended up on e1!'],
    ],
  },
  {
    id: 'carlsen-ernst', name: { id: 'Carlsen Umur 13', en: 'Carlsen at 13' }, year: 2004, white: { id: 'Magnus Carlsen (13 tahun)', en: 'Magnus Carlsen (age 13)' }, black: 'Sipke Ernst',
    event: { id: 'Wijk aan Zee, grup C', en: 'Wijk aan Zee, Group C' }, result: '1-0',
    story: { id: 'Magnus Carlsen, masih 13 tahun, ngorbanin kuda, gajah, dan benteng buat ngebongkar raja lawan. Tahun itu juga dia jadi grandmaster.', en: 'Magnus Carlsen, aged 13, sacrificed a knight, a bishop and a rook to rip open the enemy king. He became a grandmaster that same year.' },
    pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 10.Qxd3 e6 11.Bf4 Ngf6 12.O-O-O Be7 13.Ne4 Qa5 14.Kb1 O-O 15.Nxf6+ Nxf6 16.Ne5 Rad8 17.Qe2 c5 18.Ng6 fxg6 19.Qxe6+ Kh8 20.hxg6 Ng8 21.Bxh6 gxh6 22.Rxh6+ Nxh6 23.Qxe7 Nf7 24.gxf7 Kg7 25.Rd3 Rd6 26.Rg3+ Rg6 27.Qe5+ Kxf7 28.Qf5+ Rf6 29.Qd7#',
    notes: [
      ['18w', 'Ng6', 'Korban kuda! Lajur h putih bakal kebuka.', "Knight sacrifice! White's h-file is about to open."],
      ['21w', 'Bxh6', 'Korban gajah, pertahanan raja hitam dibongkar.', "A bishop sacrifice dismantles the king's cover."],
      ['22w', 'Rxh6+', 'Korban benteng juga. Semua demi serangan.', 'The rook goes too. Everything for the attack.'],
      ['29w', 'Qd7#', 'Skakmat. Pelajarannya: buka lajur ke arah raja lawan.', 'Checkmate. The lesson: open files toward the enemy king.'],
    ],
  },
  {
    id: 'ding-gukesh', name: { id: 'Ding vs Gukesh, Game 14', en: 'Ding vs Gukesh, Game 14' }, year: 2024, white: 'Ding Liren', black: { id: 'Gukesh D. (18 tahun)', en: 'Gukesh D. (age 18)' },
    event: { id: 'Kejuaraan Dunia, Singapura', en: 'World Championship, Singapore' }, result: '0-1',
    story: { id: 'Game terakhir Kejuaraan Dunia 2024, skor imbang 6,5–6,5. Posisinya kelihatan remis, sampai ada satu kesalahan di endgame. Gukesh jadi juara dunia termuda di umur 18.', en: 'The final game of the 2024 World Championship, tied 6.5–6.5. It looked like a draw until one endgame mistake. Gukesh became the youngest world champion ever at 18.' },
    pgn: '1.Nf3 d5 2.g3 c5 3.Bg2 Nc6 4.d4 e6 5.O-O cxd4 6.Nxd4 Nge7 7.c4 Nxd4 8.Qxd4 Nc6 9.Qd1 d4 10.e3 Bc5 11.exd4 Bxd4 12.Nc3 O-O 13.Nb5 Bb6 14.b3 a6 15.Nc3 Bd4 16.Bb2 e5 17.Qd2 Be6 18.Nd5 b5 19.cxb5 axb5 20.Nf4 exf4 21.Bxc6 Bxb2 22.Qxb2 Rb8 23.Rfd1 Qb6 24.Bf3 fxg3 25.hxg3 b4 26.a4 bxa3 27.Rxa3 g6 28.Qd4 Qb5 29.b4 Qxb4 30.Qxb4 Rxb4 31.Ra8 Rxa8 32.Bxa8 g5 33.Bd5 Bf5 34.Rc1 Kg7 35.Rc7 Bg6 36.Rc4 Rb1+ 37.Kg2 Re1 38.Rb4 h5 39.Ra4 Re5 40.Bf3 Kh6 41.Kg1 Re6 42.Rc4 g4 43.Bd5 Rd6 44.Bb7 Kg5 45.f3 f5 46.fxg4 hxg4 47.Rb4 Bf7 48.Kf2 Rd2+ 49.Kg1 Kf6 50.Rb6+ Kg5 51.Rb4 Be6 52.Ra4 Rb2 53.Ba8 Kf6 54.Rf4 Ke5 55.Rf2 Rxf2 56.Kxf2 Bd5 57.Bxd5 Kxd5 58.Ke3 Ke5',
    notes: [
      ['30b', 'Rxb4', 'Ratu udah tukar. Hitam sedikit lebih aktif, tapi ini masih remis.', 'Queens are off. Black is a bit more active, but this is still a draw.'],
      ['45b', 'f5', 'Gukesh terus nyoba neken walau posisinya seimbang.', 'Gukesh keeps pressing even though the position is level.'],
      ['55w', 'Rf2', 'Blunder! Benteng tukar, dan endgame pion jadi kalah buat putih.', 'Blunder! The rooks come off and the pawn endgame is lost for White.'],
      ['57w', 'Bxd5', 'Sekarang tinggal raja dan pion. Raja hitam lebih aktif, pion f-nya bakal lolos.', "Now it's kings and pawns. Black's king is more active and the f-pawn will get through."],
      ['58b', 'Ke5', 'Ding menyerah. Gukesh juara dunia ke-18.', 'Ding resigns. Gukesh is the 18th world champion.'],
    ],
  },
];

/** '17w' -> ply index 32 */
export const plyOf = (label) => (parseInt(label, 10) - 1) * 2 + (label.endsWith('b') ? 1 : 0);
