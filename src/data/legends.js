// Real players as bots. Facts only (sources: chess.com news, Wikipedia, CNN Indonesia, Detik, Tribunnews).
// Bots are inspired by these players, not made or endorsed by them. `book`: SAN lines the bot follows while they match.
export const LEGENDS = [
  {
    id: 'dewa-kipas', name: 'Dewa Kipas', elo: 1127, tag: { id: 'Viral 2021', en: 'Viral in 2021' },
    bio: {
      id: 'Nama aslinya Dadang Subur, dari Bandung, dulu pengurus Percasi di Singkawang. Julukan "Dewa Kipas" katanya datang dari pukulan tenis mejanya yang ngibas kayak kipas. Maret 2021, akun chess.com Dewa_Kipas (yang dikelola anaknya, Ali Akbar) ngalahin IM Levy Rozman (GothamChess) waktu siaran langsung. Levy ngelaporin dugaan curang, lalu chess.com nutup akunnya. Keluarganya membantah, dan kasusnya heboh banget di Indonesia. Tanggal 22 Maret 2021 dia main langsung lawan Irene Sukandar di studio Deddy Corbuzier: Irene menang 3–0, ditonton sampai 1,25 juta orang bersamaan, rekor siaran catur. Chess.com memperkirakan performanya di laga itu sekitar 1127, jadi bot ini main di level segitu.',
      en: 'Real name Dadang Subur, from Bandung, a former official of the Indonesian chess federation in Singkawang. He says the nickname "Dewa Kipas" ("Fan God") came from his table-tennis swing. In March 2021 the chess.com account Dewa_Kipas, run by his son Ali Akbar, beat IM Levy Rozman (GothamChess) on stream. Levy reported suspected cheating and chess.com closed the account; the family denied it, and the story blew up in Indonesia. On 22 March 2021 he played Irene Sukandar over the board in Deddy Corbuzier\'s studio. Irene won 3–0 in front of a peak of 1.25 million live viewers, a record for a chess stream. Chess.com estimated his performance in that match at about 1127, so this bot plays at that level.',
    },
    book: ['e4 e5 Nf3 Nc6 Bc4', 'd4 d5 c4', 'e4 c5 Nf3', 'd4 Nf6'],
  },
  {
    id: 'agadmator', yt: true, name: 'agadmator', elo: 2010, tag: { id: 'YouTuber · Puncak 2010', en: 'YouTuber · Peak 2010' },
    bio: {
      id: 'Nama aslinya Antonio Radić, dari Kroasia (lahir 1987). Kanal YouTube-nya awalnya buat video pernikahan, dan dia kerja jadi desainer grafis. Lalu dia mulai upload analisis satu game catur tiap hari, sampai akhirnya full-time. Februari 2021 dia jadi kreator catur pertama yang tembus 1 juta subscriber. Rating tertingginya "cuma" 2010, tapi cara dia ngejelasin game para GM bikin jutaan orang jatuh cinta sama catur. Videonya selalu dibuka dengan "Hello everyone!".',
      en: 'Real name Antonio Radić, from Croatia (born 1987). His YouTube channel started out for wedding videos while he worked as a graphic designer. Then he began posting one analysed chess game a day, and eventually went full-time. In February 2021 he became the first chess creator to reach a million subscribers. His peak rating is "only" 2010, but the way he explains grandmaster games made millions fall for chess. Every video opens with "Hello everyone!"',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 d5 c4 e6 Nc3 Nf6', 'e4 e6 d4 d5 Nc3'],
  },
  {
    id: 'botez', yt: true, name: 'Alexandra Botez', elo: 2092, tag: { id: 'WFM · Streamer', en: 'WFM · Streamer' },
    bio: {
      id: 'Lahir di Dallas (1995) dari orang tua imigran Rumania, besar di Vancouver. Lima kali juara nasional putri Kanada, WFM sejak 2013, rating tertinggi 2092. Dia bikin channel BotezLive tahun 2016 waktu masih kuliah di Stanford, dan adiknya Andrea gabung full-time tahun 2020. Penonton punya istilah iseng "Botez Gambit" buat momen ratu kemakan gara-gara blunder, dan Alexandra sendiri suka ngeledek dirinya pakai istilah itu. Hati-hati: bot ini kadang beneran main Botez Gambit.',
      en: 'Born in Dallas (1995) to Romanian immigrant parents and raised in Vancouver. Five-time Canadian girls\' champion, WFM since 2013, peak rating 2092. She started BotezLive in 2016 while studying at Stanford, and her sister Andrea joined full-time in 2020. Viewers coined the "Botez Gambit" for accidentally hanging your queen, and Alexandra happily jokes about it herself. Careful: this bot sometimes plays the Botez Gambit for real.',
    },
    book: ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'd4 d5 c4 e6', 'e4 c6 d4 d5', 'e4 e5 Nf3 Nc6 Bb5'],
    quirk: 'botez',
  },
  {
    id: 'cramling', yt: true, name: 'Anna Cramling', elo: 2175, tag: { id: 'WFM · Streamer', en: 'WFM · Streamer' },
    bio: {
      id: 'Lahir tahun 2002, berdarah Spanyol-Swedia. Mamanya GM Pia Cramling dan papanya GM Juan Manuel Bellón López, jadi dia main catur sejak umur 3. Umur 14 dia jadi pemain putri termuda Swedia di Olimpiade Catur (2016). WFM, rating tertinggi 2175. Channel YouTube-nya tembus lebih dari 1,6 juta subscriber, dan dia menang Best Strategy Game Streamer di Streamer Awards 2024. Tahun 2023 dia nyiptain "The Cow": e3, d3, lalu kedua kuda ke e2-g3 dan d2-b3. Bentuknya kayak kepala sapi. Bot ini sering mainin The Cow!',
      en: 'Born in 2002, Spanish-Swedish. Her mother is GM Pia Cramling and her father GM Juan Manuel Bellón López, so she started at age 3. At 14 she became the youngest Swedish woman ever at a Chess Olympiad (2016). WFM, peak rating 2175. Her YouTube channel has over 1.6 million subscribers, and she won Best Strategy Game Streamer at the 2024 Streamer Awards. In 2023 she invented "The Cow": e3, d3, then knights to e2-g3 and d2-b3, shaped like a cow\'s head. This bot loves playing The Cow!',
    },
    system: { w: ['e3', 'd3', 'Ne2', 'Nd2', 'Nb3', 'Ng3'], b: ['e6', 'd6', 'Ne7', 'Nd7', 'Nb6', 'Ng6'] },
  },
  {
    id: 'rudolf', yt: true, name: 'Anna Rudolf', elo: 2393, tag: { id: 'IM · WGM · Puncak 2393', en: 'IM · WGM · Peak 2393' },
    bio: {
      id: 'Lahir di Miskolc, Hungaria (1987). WGM tahun 2008, IM tahun 2015, rating tertinggi 2393. Di turnamen Vandœuvre 2007, tiga pemain nuduh dia nyembunyiin alat bantu di dalam lip balm. Tuduhannya terbukti nggak benar, dan ceritanya jadi terkenal. Sekarang dia komentator top: tahun 2018 dia memandu siaran Kejuaraan Dunia bareng Judit Polgár, idolanya sejak kecil.',
      en: 'Born in Miskolc, Hungary (1987). WGM in 2008, IM in 2015, peak rating 2393. At the 2007 Vandœuvre Open three players accused her of hiding a device in her lip balm. The accusation was false, and the story became famous. Today she is a top commentator: in 2018 she co-hosted World Championship coverage with Judit Polgár, her childhood idol.',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6', 'd4 Nf6 c4 e6 Nc3 Bb4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 d5 c4 c6'],
  },
  {
    id: 'rosen', yt: true, name: 'Eric Rosen', elo: 2423, tag: { id: 'IM · Puncak 2423', en: 'IM · Peak 2423' },
    bio: {
      id: 'Lahir tahun 1993, International Master sejak 2015, rating tertinggi 2423. Ngonten di YouTube sejak 2013 dengan gaya yang kalem banget. Ciri khasnya: pura-pura panik "Oh no, my queen!" waktu ratunya "kemakan", padahal itu jebakan dan ujungnya lawan yang kena mat. Dia juga raja Stafford Gambit: Desember 2024 dia ngalahin GM Sergey Erenburg cuma dalam 14 langkah pakai Stafford di Kejuaraan Dunia Blitz. Bot ini main Stafford sebagai hitam dan London sebagai putih.',
      en: 'Born in 1993, International Master since 2015, peak rating 2423. On YouTube since 2013 with a famously calm style. His trademark: a mock-panicked "Oh no, my queen!" when his queen gets "taken", except it\'s a trap and the opponent gets mated. He is also the king of the Stafford Gambit: in December 2024 he beat GM Sergey Erenburg in just 14 moves with it at the World Blitz Championship. This bot plays the Stafford as Black and the London as White.',
    },
    book: ['e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6', 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nf3 Qe7', 'd4 d5 Bf4 Nf6 e3 e6 Nf3', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3'],
  },
  {
    id: 'finegold', yt: true, name: 'Ben Finegold', elo: 2563, tag: { id: 'GM · Puncak 2563', en: 'GM · Peak 2563' },
    bio: {
      id: 'Lahir tahun 1969, anak master catur Ron Finegold. Jadi master di umur 14 dan IM di umur 20, tapi baru dapat gelar GM di umur 40 (2009). Sebelumnya dia sampai dijuluki "IM terkuat di Amerika". Dia lama jadi GM-in-residence di Saint Louis Chess Club, lalu mendirikan Chess Club and Scholastic Center of Atlanta (2017). Kuliah caturnya di YouTube dan Twitch terkenal lucu dan sarkas, dengan aturan legendaris: "Jangan pernah main f6!"',
      en: 'Born in 1969, son of chess master Ron Finegold. A master at 14 and an IM at 20, but only a GM at 40 (2009). Before that he was called "the strongest IM in America". He was grandmaster-in-residence at the Saint Louis Chess Club and co-founded the Chess Club and Scholastic Center of Atlanta (2017). His YouTube and Twitch lectures are famously funny and sarcastic, with a legendary rule: "Never play f6!"',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6', 'd4 d5 c4 e6 Nc3 Nf6', 'e4 c6 d4 d5', 'Nf3 d5 g3'],
    quirk: 'nof6',
  },
  {
    id: 'levy', yt: true, name: 'Levy Rozman', elo: 2421, tag: { id: 'IM · Puncak 2421', en: 'IM · Peak 2421' },
    bio: {
      id: 'Lahir di New York (1995), International Master sejak 2018, rating tertinggi 2421. Dia yang punya kanal YouTube GothamChess, kanal catur pertama yang tembus 1 miliar views. Dia juga lawan Dewa Kipas di game yang bikin heboh tahun 2021. Bot ini suka London System, pembukaan yang sering dia bahas.',
      en: 'Born in New York (1995), International Master since 2018, peak rating 2421. He runs GothamChess, the first chess channel on YouTube to pass a billion views, and was on the other side of the 2021 Dewa Kipas game. This bot likes the London System, an opening he often teaches.',
    },
    book: ['d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3', 'd4 d5 Bf4 Bf5 e3', 'e4 e5 Nf3 Nc6 Bc4 Bc5', 'e4 c6 d4 d5'],
  },
  {
    id: 'irene', name: 'Irene Sukandar', elo: 2432, tag: { id: 'IM · WGM · Puncak 2432', en: 'IM · WGM · Peak 2432' },
    bio: {
      id: 'Lahir di Jakarta (1992). Perempuan Indonesia pertama yang dapat gelar WGM (2009) dan IM (2014). Juara Catur Putri Asia 2012 dan 2014, rating tertinggi 2432 (2016). Dia yang ngalahin Dewa Kipas 3–0 di tahun 2021.',
      en: "Born in Jakarta (1992). The first Indonesian woman to earn both the WGM (2009) and IM (2014) titles. Asian Women's Champion in 2012 and 2014, peak rating 2432 (2016). She's the one who beat Dewa Kipas 3–0 in 2021.",
    },
    book: ['e4 e5 Nf3 Nc6 Bc4', 'd4 d5 c4 e6 Nc3 Nf6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  },
  {
    id: 'susanto', name: 'Susanto Megaranto', elo: 2569, tag: { id: 'GM · Puncak 2569', en: 'GM · Peak 2569' },
    bio: {
      id: 'Lahir di Cirebon (1987). Jadi grandmaster di umur 17 (2004), GM termuda Indonesia, mecahin rekor Utut Adianto. Juara nasional empat kali berturut-turut, rating tertinggi 2569 (2007).',
      en: "Born in Cirebon (1987). Became a grandmaster at 17 (2004), Indonesia's youngest ever, breaking Utut Adianto's record. Four national titles in a row, peak rating 2569 (2007).",
    },
    book: ['d4 d5 c4 e6 Nc3 Nf6', 'e4 e5 Nf3 Nc6 Bb5', 'd4 Nf6 c4 g6 Nc3 Bg7', 'e4 c5 Nf3 e6'],
  },
  {
    id: 'utut', name: 'Utut Adianto', elo: 2615, tag: { id: 'GM · Puncak 2615', en: 'GM · Peak 2615' },
    bio: {
      id: 'Lahir di Jakarta (1965). Grandmaster sejak 1986, umur 21. Rating tertingginya 2615 (1997), dan sempat bertahan di atas 2600 dari 1995 sampai 1999, era emas catur Indonesia. Dia mendirikan Sekolah Catur Utut Adianto, lalu masuk politik jadi anggota DPR RI.',
      en: "Born in Jakarta (1965). Grandmaster since 1986, at 21. Peak rating 2615 (1997), and he stayed above 2600 from 1995 to 1999, Indonesia's golden era. He founded the Utut Adianto Chess School and later became a member of Indonesia's parliament.",
    },
    book: ['d4 Nf6 c4 e6 Nf3 b6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 d5 c4 c6', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  },
  {
    id: 'polgar', name: 'Judit Polgár', elo: 2735, tag: { id: 'GM · Puncak 2735', en: 'GM · Peak 2735' },
    bio: {
      id: 'Lahir di Budapest (1976). Pemain putri terkuat sepanjang sejarah. Jadi GM di umur 15 (1991), lebih muda dari rekor Bobby Fischer. Sempat masuk 8 besar dunia dengan rating tertinggi 2735 (2005), dan pernah ngalahin banyak juara dunia, termasuk Kasparov (2002). Bot ini suka Sicilian terbuka dan serangan langsung.',
      en: "Born in Budapest (1976). The strongest female player in history. Became a GM at 15 (1991), younger than Bobby Fischer's record. Reached the world top 8 with a peak of 2735 (2005) and beat many world champions, Kasparov included (2002). This bot loves the Open Sicilian and direct attacks.",
    },
    book: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3', 'e4 e5 Nf3 Nc6 Bb5', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'e4 c6 d4 d5'],
  },
  {
    id: 'fischer', name: 'Bobby Fischer', elo: 2785, tag: { id: 'Juara Dunia 1972', en: 'World Champion 1972' },
    bio: {
      id: 'Lahir di Chicago (1943), wafat 2008. Juara Amerika di umur 14, lalu juara dunia 1972 setelah ngalahin Boris Spassky di Reykjavík, di tengah Perang Dingin. Rating tertinggi 2785 (1972). Tahun 1975 dia ngelepas gelarnya karena nolak bertanding. Bot ini buka pakai 1.e4, langkah favoritnya.',
      en: 'Born in Chicago (1943), died 2008. US Champion at 14, then world champion in 1972 after beating Boris Spassky in Reykjavík at the height of the Cold War. Peak rating 2785 (1972). He gave up the title in 1975 by refusing to play. This bot opens 1.e4, his favorite.',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7'],
  },
  {
    id: 'kasparov', name: 'Garry Kasparov', elo: 2851, tag: { id: 'Juara Dunia 1985–2000', en: 'World Champion 1985–2000' },
    bio: {
      id: "Lahir di Baku (1963). Juara dunia 1985–2000; waktu ngerebut gelar umurnya baru 22, termuda saat itu. Rating tertinggi 2851 (1999). Kalah dari komputer Deep Blue buatan IBM tahun 1997. Bot ini suka Sicilian Najdorf dan King's Indian.",
      en: "Born in Baku (1963). World champion from 1985 to 2000; he won the title at 22, the youngest at the time. Peak rating 2851 (1999). Lost to IBM's Deep Blue in 1997. This bot likes the Najdorf Sicilian and the King's Indian.",
    },
    book: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O', 'e4 e5 Nf3 Nc6 Bb5 a6', 'd4 d5 c4 c6 Nf3 Nf6', 'c4 Nf6 Nc3 g6'],
  },
  {
    id: 'hikaru', name: 'Hikaru Nakamura', elo: 2816, tag: { id: 'GM · Puncak 2816', en: 'GM · Peak 2816' },
    bio: {
      id: "Lahir di Jepang (1987), besar di Amerika. Jadi GM di umur 15 (2003), rating tertinggi 2816 (2015). Salah satu pemain blitz terbaik dunia, sekaligus streamer catur paling populer. Bot ini suka Berlin dan King's Indian.",
      en: "Born in Japan (1987), raised in the US. Became a GM at 15 (2003), peak rating 2816 (2015). One of the best blitz players in the world and the most popular chess streamer. This bot likes the Berlin and the King's Indian.",
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'Nf3 d5 g3 c5 Bg2 Nc6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  },
  // ---- world champions of the past (facts: Wikipedia). Pre-Elo players get an estimated playing strength, not a "peak". ----
  {
    id: 'lasker', name: 'Emanuel Lasker', elo: 2700, era: true, tag: { id: 'Juara Dunia 1894–1921', en: 'World Champion 1894–1921' },
    bio: {
      id: 'Lahir di Jerman (1868), wafat 1941. Pegang gelar juara dunia 27 tahun, paling lama sepanjang sejarah. Di luar catur dia doktor matematika: ada teorema aljabar yang pakai namanya. Lawan-lawannya bilang dia main "psikologis", sengaja milih langkah yang bikin lawan nggak nyaman. Bot ini suka Ruy Lopez varian tukar (Bxc6) dan Pertahanan Lasker di Queen\'s Gambit.',
      en: 'Born in Germany (1868), died 1941. Held the world title for 27 years, the longest reign in history. Away from the board he was a doctor of mathematics, with an algebra theorem named after him. Opponents called his play "psychological": he picked moves that made them uncomfortable. This bot likes the Exchange Ruy Lopez (Bxc6) and the Lasker Defence of the Queen\'s Gambit.',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 Ne4', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O d6'],
  },
  {
    id: 'capablanca', name: 'José Raúl Capablanca', elo: 2725, era: true, style: 'solid', tag: { id: 'Juara Dunia 1921–1927', en: 'World Champion 1921–1927' },
    bio: {
      id: 'Lahir di Havana, Kuba (1888), wafat 1942. Umur 12 dia ngalahin juara Kuba. Juara dunia 1921–1927 setelah ngalahin Lasker, dan dari 1916 sampai 1924 nggak kalah sekali pun. Terkenal jago endgame dan mainnya kelihatan gampang banget. Bukunya, Chess Fundamentals, disebut Botvinnik sebagai buku catur terbaik yang pernah ada. Bot ini main rapi: suka tukar bidak, lalu menang di endgame.',
      en: 'Born in Havana, Cuba (1888), died 1942. Beat the Cuban champion at 12. World champion 1921–1927 after beating Lasker, and unbeaten from 1916 to 1924. Famous for endgame skill and for making chess look easy. Botvinnik called his book Chess Fundamentals the best chess book ever written. This bot plays clean: it trades pieces and wins the endgame.',
    },
    book: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2'],
  },
  {
    id: 'alekhine', name: 'Alexander Alekhine', elo: 2690, era: true, style: 'aggro', tag: { id: 'Juara Dunia 1927–1935, 1937–1946', en: 'World Champion 1927–35, 1937–46' },
    bio: {
      id: 'Lahir di Moskow (1892), lalu jadi warga Prancis. Tahun 1927 dia ngerebut gelar dari Capablanca, padahal sebelumnya belum pernah ngalahin dia sekali pun. Kalah dari Max Euwe tahun 1935, lalu merebutnya lagi dua tahun kemudian. Satu-satunya juara dunia yang wafat masih memegang gelar (1946). Gayanya ganas dan penuh imajinasi. Bot ini sering main Pertahanan Alekhine: 1.e4 Nf6!',
      en: 'Born in Moscow (1892), later a French citizen. In 1927 he took the title from Capablanca, whom he had never beaten before the match. He lost it to Max Euwe in 1935 and won it back two years later. The only world champion to die while holding the title (1946). Fierce, imaginative attacking chess. This bot often plays Alekhine\'s Defence: 1.e4 Nf6!',
    },
    book: ['e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4', 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 Bd2', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7', 'd4 Nf6 c4 e6 Nf3 b6'],
  },
  {
    id: 'botvinnik', name: 'Mikhail Botvinnik', elo: 2690, era: true, tag: { id: 'Juara Dunia 1948–1963', en: 'World Champion 1948–1963' },
    bio: {
      id: 'Lahir dekat St. Petersburg (1911), wafat 1995. Juara dunia tiga periode antara 1948 dan 1963, dan sekaligus insinyur listrik yang ikut merintis program catur komputer. Dijuluki "bapak" sekolah catur Soviet: murid-muridnya termasuk Karpov, Kasparov, dan Kramnik. Persiapannya terkenal disiplin dan ilmiah. Bot ini suka French Winawer dan Semi-Slav varian Botvinnik.',
      en: 'Born near St. Petersburg (1911), died 1995. World champion in three spells between 1948 and 1963, and an electrical engineer who helped pioneer computer chess. Called the patriarch of the Soviet chess school: his students include Karpov, Kasparov and Kramnik. Famous for disciplined, scientific preparation. This bot likes the French Winawer and the Botvinnik Semi-Slav.',
    },
    book: ['e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 dxc4', 'c4 e5 Nc3 Nc6 g3 g6 Bg2 Bg7 e4', 'd4 Nf6 c4 e6 Nc3 Bb4 a3'],
  },
  {
    id: 'tal', name: 'Mikhail Tal', elo: 2705, style: 'aggro', tag: { id: 'Juara Dunia 1960–1961', en: 'World Champion 1960–1961' },
    bio: {
      id: 'Lahir di Riga, Latvia (1936), wafat 1992. Dijuluki "Penyihir dari Riga". Tahun 1960 dia ngalahin Botvinnik dan jadi juara dunia di umur 23. Gayanya: korbanin bidak, bikin posisi jadi kacau, lalu menang di kekacauan itu. Pernah nggak kalah 95 game berturut-turut (1973–1974). Hati-hati, bot ini doyan banget korban dan serangan!',
      en: 'Born in Riga, Latvia (1936), died 1992. Known as "the Magician from Riga". In 1960 he beat Botvinnik to become world champion at 23. His style: sacrifice, make the position wild, and win in the chaos. He once went 95 games unbeaten (1973–1974). Careful, this bot loves sacrifices and attacks!',
    },
    book: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 Be3', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6', 'e4 c5 Nf3 d6'],
  },
  {
    id: 'karpov', name: 'Anatoly Karpov', elo: 2780, style: 'solid', tag: { id: 'Juara Dunia 1975–1985', en: 'World Champion 1975–1985' },
    bio: {
      id: 'Lahir di Rusia (1951). Juara dunia 1975–1985, lalu tiga kali juara dunia FIDE (1993, 1996, 1998). Menang lebih dari 160 turnamen, rating tertinggi 2780. Gayanya dijuluki "ular piton": pelan-pelan mencekik, ambil satu petak demi satu petak sampai lawan nggak bisa napas. Bot ini main Caro-Kann sebagai hitam dan suka posisi yang aman.',
      en: 'Born in Russia (1951). World champion 1975–1985, then three-time FIDE world champion (1993, 1996, 1998). Over 160 tournament wins, peak rating 2780. His style is called the "boa constrictor": squeeze slowly, take one square at a time until the opponent cannot breathe. This bot plays the Caro-Kann as Black and likes safe positions.',
    },
    book: ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6'],
  },
  {
    id: 'kramnik', name: 'Vladimir Kramnik', elo: 2817, style: 'solid', tag: { id: 'Juara Dunia 2000–2007', en: 'World Champion 2000–2007' },
    bio: {
      id: 'Lahir di Rusia (1975). Tahun 2000 dia ngalahin Kasparov di London dan jadi juara dunia klasik, lalu tahun 2006 menyatukan gelar dengan ngalahin Topalov. Rating tertinggi 2817 (2016). Senjata rahasianya waktu lawan Kasparov: Berlin Defence, yang sejak itu dijuluki "Tembok Berlin" karena susah banget ditembus. Bot ini main Berlin dan Catalan.',
      en: 'Born in Russia (1975). In 2000 he beat Kasparov in London to become Classical World Champion, then unified the title by beating Topalov in 2006. Peak rating 2817 (2016). His secret weapon against Kasparov was the Berlin Defence, nicknamed "the Berlin Wall" because it is so hard to break. This bot plays the Berlin and the Catalan.',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O', 'Nf3 d5 d4 Nf6 c4 e6 g3', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
  },
  // ---- the strongest women in history ----
  {
    id: 'menchik', name: 'Vera Menchik', elo: 2350, era: true, style: 'solid', tag: { id: 'Juara Dunia Putri 1927–1944', en: "Women's World Champion 1927–1944" },
    bio: {
      id: 'Lahir di Moskow (1906) dari ayah Ceko dan ibu Inggris, lalu pindah ke Inggris. Juara Dunia Putri pertama (1927) dan nggak pernah lepas gelar itu sampai wafat tahun 1944, akibat serangan udara waktu Perang Dunia II. Delapan kali juara dunia. Dia satu-satunya perempuan di turnamen master zamannya, dan dua kali ngalahin Max Euwe, calon juara dunia. Bot ini main rapi dan sabar.',
      en: "Born in Moscow (1906) to a Czech father and an English mother, then moved to England. The first Women's World Champion (1927), she never lost the title until her death in 1944 in an air raid during World War II. Eight world titles. She was the only woman in the master tournaments of her day, and beat future world champion Max Euwe twice. This bot plays tidy, patient chess.",
    },
    book: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'd4 Nf6 c4 e6 Nc3 d5'],
  },
  {
    id: 'gaprindashvili', name: 'Nona Gaprindashvili', elo: 2470, style: 'aggro', tag: { id: 'Juara Dunia Putri 1962–1978', en: "Women's World Champion 1962–1978" },
    bio: {
      id: 'Lahir di Georgia (1941). Juara Dunia Putri 1962–1978, dan tahun 1978 jadi perempuan pertama yang dapat gelar Grandmaster. Gayanya agresif, dan dia sering main di turnamen putra. Serial Netflix The Queen\'s Gambit sempat bilang dia "nggak pernah lawan laki-laki". Itu salah, dia menggugat, dan Netflix berdamai tahun 2022.',
      en: "Born in Georgia (1941). Women's World Champion 1962–1978, and in 1978 the first woman ever awarded the Grandmaster title. An aggressive player who often competed in men's events. Netflix's The Queen's Gambit said she had \"never faced men\". That was false; she sued, and Netflix settled in 2022.",
    },
    book: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  },
  {
    id: 'chiburdanidze', name: 'Maia Chiburdanidze', elo: 2560, tag: { id: 'Juara Dunia Putri 1978–1991', en: "Women's World Champion 1978–1991" },
    bio: {
      id: 'Lahir di Kutaisi, Georgia (1961). Umur 17 dia ngerebut gelar Juara Dunia Putri dari Nona Gaprindashvili, rekor termuda sampai dipecahkan Hou Yifan tahun 2010. Pegang gelar 13 tahun (1978–1991), dan jadi perempuan kedua yang dapat gelar Grandmaster (1984). Ikut sembilan tim Olimpiade Catur Putri yang meraih emas.',
      en: "Born in Kutaisi, Georgia (1961). At 17 she took the Women's World title from Nona Gaprindashvili, the youngest ever until Hou Yifan in 2010. She held it for 13 years (1978–1991) and became the second woman awarded the Grandmaster title (1984). Played on nine gold-medal teams at the Women's Chess Olympiad.",
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'd4 Nf6 c4 e6 Nc3 Bb4', 'e4 e6 d4 d5 Nc3 Nf6', 'd4 d5 c4 e6 Nf3 Nf6'],
  },
  {
    id: 'humpy', name: 'Koneru Humpy', elo: 2623, tag: { id: 'GM · Puncak 2623', en: 'GM · Peak 2623' },
    bio: {
      id: 'Lahir di India (1987). Tahun 2002, di umur 15, dia jadi perempuan termuda yang dapat gelar Grandmaster, rekor yang cuma dipecahkan Hou Yifan. Tahun 2007 dia jadi perempuan kedua setelah Judit Polgár yang tembus rating 2600, dengan puncak 2623. Dua kali Juara Dunia Catur Cepat Putri (2019 dan 2024).',
      en: "Born in India (1987). In 2002, at 15, she became the youngest woman to earn the Grandmaster title, a record broken only by Hou Yifan. In 2007 she became the second woman after Judit Polgár to pass 2600, peaking at 2623. Two-time Women's World Rapid Champion (2019 and 2024).",
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', 'd4 Nf6 c4 e6 Nf3 d5 Nc3 Be7', 'e4 c6 d4 d5 e5 Bf5', 'd4 d5 c4 c6 Nf3 Nf6'],
  },
  {
    id: 'hou', name: 'Hou Yifan', elo: 2686, tag: { id: 'Juara Dunia Putri 4×', en: "4× Women's World Champion" },
    bio: {
      id: 'Lahir di Tiongkok (1994). Grandmaster putri termuda sepanjang sejarah (14 tahun 6 bulan, 2008) dan Juara Dunia Putri termuda (16 tahun, 2010). Empat kali juara dunia putri; di tiga pertandingan perebutan gelar dia menang 10 kali tanpa kalah sekali pun. Rating tertinggi 2686, dan di umur 26 dia jadi profesor termuda di Universitas Shenzhen. Bot ini suka Ruy Lopez dan Queen\'s Indian.',
      en: "Born in China (1994). The youngest woman ever to earn the Grandmaster title (14 years 6 months, 2008) and the youngest Women's World Champion (16, in 2010). Four women's world titles; across her three title matches she won 10 games and lost none. Peak rating 2686, and at 26 she became the youngest professor at Shenzhen University. This bot likes the Ruy Lopez and the Queen's Indian.",
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3', 'd4 e6 c4 Nf6 Nf3 b6 g3 Ba6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  },
  {
    id: 'carlsen', name: 'Magnus Carlsen', elo: 2882, tag: { id: 'Juara Dunia 2013–2023', en: 'World Champion 2013–2023' },
    bio: {
      id: 'Lahir di Norwegia (1990). Jadi grandmaster umur 13 (2004), juara dunia 2013–2023, dan pemegang rating tertinggi sepanjang sejarah: 2882 (2014). Main hampir semua pembukaan, terkenal suka terus neken di endgame yang kelihatan seimbang.',
      en: 'Born in Norway (1990). Grandmaster at 13 (2004), world champion 2013–2023, and holder of the highest rating in history: 2882 (2014). Plays almost every opening and is famous for squeezing wins out of level-looking endgames.',
    },
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'd4 Nf6 c4 e6 Nf3 d5 Nc3', 'Nf3 d5 g3 Nf6 Bg2', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'c4 e5 Nc3 Nf6 g3', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4'],
  },
];

export const LEGEND_NOTE = {
  id: 'Bot ini terinspirasi pemain aslinya, bukan dibuat atau didukung oleh mereka. Kekuatan engine-nya dibatasi, jadi gaya mainnya nggak persis sama.',
  en: "These bots are inspired by the real players, not made or endorsed by them. Engine strength is capped, so they won't play exactly like them.",
};

/** A setup "system" (like The Cow): the bot's k-th own move from its list, if legal. */
export function systemMove(system, chess) {
  const side = chess.turn();
  const list = system?.[side];
  if (!list) return null;
  const k = chess.history({ verbose: true }).filter((m) => m.color === side).length;
  if (k >= list.length) return null;
  return chess.moves().includes(list[k]) ? list[k] : null;
}

/** Next book move for a game history (SAN list), or null. */
export function bookMove(book, history) {
  if (!book) return null;
  const n = history.length;
  const opts = book.map((l) => l.split(' ')).filter((l) => l.length > n && history.every((m, i) => m === l[i])).map((l) => l[n]);
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
}
