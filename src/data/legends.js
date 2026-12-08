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
    id: 'levy', name: 'Levy Rozman', elo: 2421, tag: { id: 'IM · Puncak 2421', en: 'IM · Peak 2421' },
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

/** Next book move for a game history (SAN list), or null. */
export function bookMove(book, history) {
  if (!book) return null;
  const n = history.length;
  const opts = book.map((l) => l.split(' ')).filter((l) => l.length > n && history.every((m, i) => m === l[i])).map((l) => l[n]);
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
}
