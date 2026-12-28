# Kurikulum Chesster: 400 → 1000

Dokumen ini menjelaskan **apa** yang diajarkan, **dalam urutan apa**, dan **kenapa caranya begitu**. Setiap keputusan desain di bawah punya dasar riset. Kalau sebuah fitur nggak bisa dijelaskan pakai salah satu prinsip ini, fitur itu cuma hiasan.

## 1. Prinsip mengajar yang dipakai

| # | Prinsip | Temuan riset | Jadi di Chesster |
|---|---------|--------------|------------------|
| 1 | **Mastery learning** | Murid yang belajar per unit, dites, dapat koreksi, lalu dites ulang sampai ≥80% rata-rata lebih baik dari ~84% murid kelas biasa (Bloom, 1984). | Tiap unit ditutup **Ujian** (10 soal, lulus ≥8). Gagal → lihat soal yang salah, latihan lagi, ujian versi baru. Unit berikutnya baru terbuka setelah lulus. |
| 2 | **Contoh dulu, lalu bantuan dikurangi bertahap** (worked example + fading) | Pemula belajar lebih cepat dari contoh yang sudah dikerjakan daripada langsung disuruh memecahkan soal. Bantuannya perlu dikurangi pelan-pelan; berhenti mendadak hasilnya lebih buruk (Sweller & Cooper, 1985; Renkl dkk., 2002). Untuk yang sudah mahir, contoh malah jadi beban (*expertise reversal*, Kalyuga dkk., 2001). | Urutan tiap unit: **Pelajari** (contoh dengan diagram) → **Latihan terbimbing** (2 soal pertama bidaknya ditunjukkan, 3 soal berikutnya bantuan bisa diminta) → **Ujian** (tanpa bantuan). Pemain yang sudah bisa boleh langsung ambil Ujian (*test out*). |
| 3 | **Latihan mengingat (retrieval practice)** | Menguji diri sendiri adalah salah satu dari dua teknik belajar paling efektif, jauh di atas membaca ulang (Dunlosky dkk., 2013). | Semua latihan berbentuk "cari langkahnya", bukan "baca penjelasan". Pelatih opening menyuruhmu **menebak** langkah, bukan menonton. |
| 4 | **Pengulangan berjarak (spacing)** | Belajar yang diulang dengan jeda jauh lebih awet daripada belajar sekaligus. Jeda terbaik makin panjang kalau targetnya mengingat lebih lama (Cepeda dkk., 2008). | Unit yang lulus masuk jadwal **Ulangan**: diulang setelah 1, 3, 7, 14, lalu 30 hari. Gagal ulangan → jadwal mundur ke 1 hari. Puzzle yang salah masuk **Bank Salah** dan muncul lagi besok. |
| 5 | **Interleaving (soal dicampur)** | Soal yang dicampur antartipe bikin hasil tes seminggu kemudian jauh lebih baik daripada soal satu tipe berturut-turut. Penyebabnya: murid belajar *mengenali* jenis soalnya (Rohrer & Taylor, 2007). | Mulai unit 3, Ujian berisi 7 soal tema unit + 3 soal campuran dari unit sebelumnya. Sesi Ulangan selalu campuran. Di game beneran nggak ada yang bilang "ini soal garpu". |
| 6 | **Kesulitan yang diinginkan** | Latihan yang terasa lebih susah sekarang (jeda, campuran, menebak) menghasilkan ingatan yang lebih tahan lama, asal kesulitannya masih bisa diatasi (Bjork, 1994). | Rating soal latihan diatur sedikit di bawah rating puzzle-mu, dan soal ujian di sekitar rating-mu. Jadi susah, tapi masih bisa dijangkau. |
| 7 | **Pola (chunking)** | Pemain kuat melihat papan sebagai kelompok pola, bukan bidak satu per satu; jumlah pola yang dihafal itu yang membedakan level (Chase & Simon, 1973). | Kurikulum disusun per **pola**: bidak menggantung, mat 1, garpu, pin, serangan tersingkap, mat baris belakang. Tiap pola dilatih puluhan kali. |
| 8 | **Strategi berpikir yang eksplisit** | Steps Method (kurikulum resmi federasi catur Belanda, 0→1800) mengajarkan pemula tiga pertanyaan sebelum melangkah: bisa menang bidak? bisa mat? ada bidakku yang terancam? (Brunia & van Wijgerden). | Checklist **Skak · Makan · Ancaman** muncul di setiap latihan terbimbing, dan Pino menanyakannya sebelum kamu melangkah. |
| 9 | **Latihan yang disengaja (deliberate practice)** | Di antara semua aktivitas catur, *belajar serius sendirian* (puzzle, analisis) adalah prediktor rating terkuat (Charness dkk., 2005). | Mode Kurikulum = belajar serius. Game lawan bot = tempat memakai ilmunya, lalu review game mengarahkan ke unit yang lemah. |
| 10 | **Umpan balik tentang tugas, bukan orangnya** | Lebih dari sepertiga intervensi umpan balik malah *menurunkan* performa, terutama kalau perhatian pindah dari tugas ke diri sendiri (Kluger & DeNisi, 1996). | Pino menjelaskan **apa yang terjadi di papan** ("kudamu di f3 nggak dijaga"), bukan menilai orangnya. Pujian dibuat pendek. |

## 2. Peta kurikulum

Target rating tiap tahap disesuaikan dengan Step 1–2 Steps Method (sampai ±800, lalu ±1400). Tujuan Chesster adalah 1000, jadi tahap 3 mengambil inti Step 2 yang paling berdampak.

### Tahap 1: Fondasi (±400 → 600)
"Berhenti kehilangan bidak gratis."

| Unit | Setelah unit ini kamu bisa… | Latihan | Ujian |
|------|-----------------------------|---------|-------|
| 1. Bidak menggantung | menemukan bidak yang nggak dijaga, punya lawan maupun punyamu | puzzle *hangingPiece* | 8/10 |
| 2. Skak · Makan · Ancaman | memeriksa tiga hal ini sebelum melangkah | puzzle campuran rating rendah | 8/10 |
| 3. Mat 1 langkah | melihat skakmat langsung | *mateIn1* | 8/10 (+campuran) |
| 4. Mat dasar | mematikan raja dengan ratu dan dua benteng | latihan mat Ratu, Tangga | ★★ di kedua latihan |
| 5. Prinsip pembukaan | keluarkan bidak, kuasai tengah, rokade; nangkal Scholar's Mate | trainer opening | hafal sempurna 2 jalur |

### Tahap 2: Taktik (±600 → 850)
"Menang bidak pakai pola."

| Unit | Setelah unit ini kamu bisa… | Latihan | Ujian |
|------|-----------------------------|---------|-------|
| 6. Apa maunya lawan? | melihat taktik lawan sebelum kejadian dan main langkah aman | posisi game asli satu langkah sebelum blunder, dinilai Stockfish | 8/10 langkah aman |
| 7. Garpu | menyerang dua sasaran sekaligus | *fork* | 8/10 (+campuran) |
| 8. Pin & tusuk sate | mengunci bidak dan menyerang lewat garis | *pin*, *skewer* | 8/10 |
| 9. Serangan tersingkap | membuka garis serang dengan menggeser bidak | *discoveredAttack* | 8/10 |
| 10. Mat baris belakang | memanfaatkan raja yang terkurung pionnya sendiri | *backRankMate* | 8/10 |
| 11. Mat 2 langkah | menghitung dua langkah paksa ke depan | *mateIn2* | 8/10 |

### Tahap 3: Rencana (±850 → 1000+)
"Tahu harus ngapain kalau nggak ada taktik."

| Unit | Setelah unit ini kamu bisa… | Latihan | Ujian |
|------|-----------------------------|---------|-------|
| 12. Repertoar pembukaan | memainkan 1 pembukaan putih dan 1 pertahanan hitam beserta variasi dan jebakannya | jalur opening + variasi | hafal sempurna 3 jalur |
| 13. Rencana di middlegame | mengenali struktur dan memilih rencana (serangan raja, pion lemah, lajur terbuka) | tantangan middlegame (dicek Stockfish) | lulus 4 tantangan |
| 14. Akhir permainan | raja aktif, pion lolos, mat benteng | *endgame* + latihan Benteng | 8/10 + ★★ |

## 3. Ritme mingguan yang disarankan (±20 menit/hari)

1. **5 menit Ulangan** (kalau ada yang jatuh tempo): retrieval + spacing.
2. **10 menit unit aktif**: satu langkah (Pelajari / Latihan / Ujian).
3. **1 game lawan bot** di level yang mahkotanya belum kamu punya. Ilmunya dipakai, lalu baca review-nya.

## Sumber

- Bloom, B. S. (1984). The 2 Sigma Problem. *Educational Researcher*, 13(6). https://gwern.net/doc/psychology/1984-bloom.pdf
- Sweller & Cooper (1985); Renkl, Atkinson, Maier & Staley (2002); Kalyuga dkk. (2001). Ringkasan: https://en.wikipedia.org/wiki/Worked-example_effect dan Sweller, van Merriënboer & Paas (2019) https://link.springer.com/article/10.1007/s10648-019-09465-5
- Dunlosky dkk. (2013). Improving Students' Learning With Effective Learning Techniques. *Psychological Science in the Public Interest*, 14(1). https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html
- Cepeda, Vul, Rohrer, Wixted & Pashler (2008). Spacing effects in learning. *Psychological Science*, 19. https://www.evullab.org/pdf/CepedaVulRohrerWixtedPashler-PS-2008.pdf
- Rohrer & Taylor (2007). The shuffling of mathematics problems improves learning. *Instructional Science*, 35. https://eric.ed.gov/?id=EJ786797
- Bjork, E. & Bjork, R. (2014). Making things hard on yourself, but in a good way. https://bjorklab.psych.ucla.edu/research/
- Chase & Simon (1973). Perception in chess. *Cognitive Psychology*, 4. https://www.sciencedirect.com/science/article/abs/pii/0010028573900042
- Brunia & van Wijgerden. Learning Chess Step 1, Manual for chess trainers. https://www.stappenmethode.nl/en/lp/en_lp_h1.pdf
- Charness, Tuffiash, Krampe, Reingold & Vasyukova (2005). The role of deliberate practice in chess expertise. *Applied Cognitive Psychology*, 19. https://onlinelibrary.wiley.com/doi/10.1002/acp.1106
- Kluger & DeNisi (1996). The effects of feedback interventions on performance. *Psychological Bulletin*, 119(2). https://www.researchgate.net/publication/232458848
