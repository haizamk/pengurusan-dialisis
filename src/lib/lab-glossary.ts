export type LabParameterInfo = {
  id: string
  title: string
  subtitle: string
  category: string
  summary: string
  dialysisRelevance: string
  isQualitative?: boolean
  highMeaning: string
  lowMeaning: string
  discussionTip: string
}

const GLOSSARY_ENTRIES: Record<string, LabParameterInfo> = {
  hemoglobin: {
    id: "hemoglobin",
    title: "Hemoglobin (Hb)",
    subtitle: "Protein pembawa oksigen dalam sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Hemoglobin membawa oksigen dari paru-paru ke seluruh tisu dan organ badan. Ia petunjuk utama bagi status anemia (kurang darah).",
    dialysisRelevance:
      "Buah pinggang yang rosak kurang menghasilkan hormon EPO untuk merangsang penghasilan sel darah merah. Sasaran lazim bagi pesakit dialisis ialah sekitar 10.0–12.0 g/dL (mengikut sasaran doktor anda).",
    highMeaning:
      "Bacaan terlalu tinggi boleh memekatkan darah dan meningkatkan risiko tekanan darah tinggi atau darah beku pada akses dialisis.",
    lowMeaning:
      "Menunjukkan anemia yang boleh menyebabkan letih, lemah, pening, pucat atau sesak nafas. Mungkin berkaitan kekurangan zat besi atau keperluan pelarasan EPO.",
    discussionTip:
      "Tanya pasukan dialisis tentang sasaran Hb peribadi anda, simpanan zat besi (feritin/TSAT), dan dos suntikan EPO jika perlu.",
  },
  rcc: {
    id: "rcc",
    title: "Red Cell Count (RCC)",
    subtitle: "Bilangan sel darah merah dalam satu isipadu darah",
    category: "Profil Darah (FBC)",
    summary:
      "Mengukur jumlah keseluruhan sel darah merah yang bertugas menghantar oksigen ke seluruh badan.",
    dialysisRelevance:
      "Biasanya dibaca bersama Hemoglobin dan Haematocrit (PCV) untuk menilai tahap anemia dan tindak balas terhadap rawatan EPO serta zat besi.",
    highMeaning:
      "Boleh berlaku apabila badan kurang cecair (dehidrasi) atau penghasilan sel darah merah berlebihan.",
    lowMeaning:
      "Lazim pada pesakit dialisis akibat kurang EPO, kekurangan zat besi/folat/B12, kehilangan darah kecil semasa sesi, atau keradangan.",
    discussionTip:
      "Bandingkan trend RCC bersama nilai Hb dan MCV semasa semakan darah bulanan.",
  },
  pcv: {
    id: "pcv",
    title: "Haematocrit (PCV / HCT)",
    subtitle: "Peratusan isipadu darah yang terdiri daripada sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Menunjukkan berapa peratus daripada keseluruhan darah anda dipenuhi oleh sel darah merah berbanding cecair plasma.",
    dialysisRelevance:
      "Membantu mengesahkan bacaan anemia bersama Hb. Perubahan cecair badan (bengkak air atau dehidrasi) juga boleh mempengaruhi peratusan PCV.",
    highMeaning:
      "Darah lebih pekat; boleh disebabkan kurang cecair atau dos EPO yang tinggi.",
    lowMeaning:
      "Menandakan anemia atau lebihan cecair dalam darah yang mencairkan bacaan sel darah merah.",
    discussionTip:
      "Semak PCV bersama berat kering dan bacaan Hemoglobin sebelum membuat sebarang kesimpulan.",
  },
  mcv: {
    id: "mcv",
    title: "MCV (Mean Corpuscular Volume)",
    subtitle: "Saiz purata setiap sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Mengukur sama ada sel darah merah anda bersaiz kecil, normal atau lebih besar daripada biasa.",
    dialysisRelevance:
      "Membantu doktor mencari punca anemia — sama ada akibat kekurangan zat besi (sel kecil) atau kekurangan vitamin B12/asid folik (sel besar).",
    highMeaning:
      "Sel darah merah bersaiz besar (makrositik). Boleh dikaitkan dengan kekurangan vitamin B12, asid folik, atau kesan ubat tertentu.",
    lowMeaning:
      "Sel darah merah bersaiz kecil (mikrositik). Punca paling lazim ialah kekurangan zat besi.",
    discussionTip:
      "Jika MCV di luar julat normal, bincangkan sama ada perlu semakan zat besi, vitamin B12 atau asid folik.",
  },
  mch: {
    id: "mch",
    title: "MCH (Mean Corpuscular Haemoglobin)",
    subtitle: "Purata berat hemoglobin dalam setiap sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Mengukur jumlah purata protein pembawa oksigen (hemoglobin) yang terkandung di dalam satu sel darah merah.",
    dialysisRelevance:
      "Lazimnya bergerak seiring dengan MCV untuk menilai kualiti sel darah merah dalam pemantauan anemia dialisis.",
    highMeaning:
      "Biasanya berkait dengan sel darah merah bersaiz lebih besar (contohnya kurang B12/folat).",
    lowMeaning:
      "Sel darah merah membawa kurang hemoglobin dan kelihatan pucat; sering dikaitkan dengan kekurangan zat besi.",
    discussionTip:
      "Baca bersama MCV, MCHC, feritin dan TSAT untuk gambaran anemia yang lengkap.",
  },
  mchc: {
    id: "mchc",
    title: "MCHC (Mean Corpuscular Haemoglobin Concentration)",
    subtitle: "Kepekatan purata hemoglobin dalam sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Menunjukkan seberapa pekat kandungan hemoglobin di dalam satu sel darah merah berbanding saiznya.",
    dialysisRelevance:
      "Melengkapkan profil FBC untuk memastikan rawatan anemia dan zat besi berjalan seimbang.",
    highMeaning:
      "Jarang berlaku; kadang-kadang disebabkan kurang cecair atau gangguan bentuk sel darah merah / faktor sampel makmal.",
    lowMeaning:
      "Kepekatan hemoglobin rendah (hipokromik), lazimnya berkait dengan kekurangan zat besi jangka panjang.",
    discussionTip:
      "Maklumkan doktor jika nilai MCHC rendah berulang kali bersama feritin rendah.",
  },
  rdw: {
    id: "rdw",
    title: "RDW (Red Cell Distribution Width)",
    subtitle: "Variasi saiz sel darah merah",
    category: "Profil Darah (FBC)",
    summary:
      "Mengukur sama ada saiz sel darah merah anda seragam atau bercampur antara kecil dan besar.",
    dialysisRelevance:
      "Boleh meningkat pada fasa awal kekurangan zat besi atau ketika badan baru mula bertindak balas kepada suntikan EPO dan menghasilkan sel baharu.",
    highMeaning:
      "Saiz sel darah merah berbeza-beza (anisositosis). Boleh menandakan kekurangan zat besi/vitamin, pemulihan anemia, atau keradangan.",
    lowMeaning:
      "Jarang membimbangkan — bermaksud saiz sel darah merah sangat seragam.",
    discussionTip:
      "Jika RDW meningkat, doktor akan melihat bersama MCV, Hb dan trend feritin anda.",
  },
  platelet: {
    id: "platelet",
    title: "Platelet (PLT)",
    subtitle: "Sel pembekuan darah untuk menghentikan pendarahan",
    category: "Profil Darah (FBC)",
    summary:
      "Platelet ialah kepingan sel kecil yang berkumpul apabila berlaku luka untuk membentuk bekuan dan menghentikan pendarahan.",
    dialysisRelevance:
      "Penting untuk memastikan tempat cucukan fistula/akses dialisis berhenti berdarah dengan baik selepas sesi dan memantau keselamatan ubat cair darah (heparin).",
    highMeaning:
      "Boleh meningkat semasa keradangan, jangkitan, kekurangan zat besi, atau selepas kehilangan darah.",
    lowMeaning:
      "Meningkatkan risiko lebam atau pendarahan lambat berhenti selepas mencabut jarum dialisis. Boleh berkait dengan jangkitan, ubat tertentu, atau heparin.",
    discussionTip:
      "Segera maklumkan jururawat jika pendarahan pada akses lambat berhenti (>15 minit) atau kerap lebam.",
  },
  wcc: {
    id: "wcc",
    title: "White Cell Count (WCC / WBC)",
    subtitle: "Jumlah sel darah putih (pertahanan badan)",
    category: "Profil Darah (FBC)",
    summary:
      "Sel darah putih melindungi badan daripada jangkitan kuman, virus dan tindak balas keradangan.",
    dialysisRelevance:
      "Pesakit dialisis (terutama pengguna kateter) lebih terdedah kepada jangkitan. Perubahan WCC membantu mengesan jangkitan lebih awal.",
    highMeaning:
      "Sering menunjukkan badan sedang melawan jangkitan bakteria, keradangan, tekanan fizikal atau kesan ubat steroid.",
    lowMeaning:
      "Boleh disebabkan jangkitan virus, kesan ubat tertentu, atau sistem imun yang rendah.",
    discussionTip:
      "Jika WCC tinggi atau rendah disertai demam/menggigil, beritahu pasukan dialisis dengan segera.",
  },
  neutrophils: {
    id: "neutrophils",
    title: "Neutrophils",
    subtitle: "Jenis sel darah putih utama melawan bakteria",
    category: "Profil Darah (FBC)",
    summary:
      "Neutrophils ialah barisan hadapan sistem imun yang bertindak pantas melawan jangkitan bakteria dan luka.",
    dialysisRelevance:
      "Membantu pasukan perubatan menilai punca demam atau kemerahan pada tapak fistula/kateter.",
    highMeaning:
      "Kerap dikaitkan dengan jangkitan bakteria, keradangan akut atau tekanan fizikal.",
    lowMeaning:
      "Daya tahan terhadap bakteria boleh menurun; mungkin disebabkan jangkitan virus atau kesan ubat.",
    discussionTip:
      "Laporkan sebarang gejala demam, bengkak, sakit atau lelehan di kawasan akses dialisis.",
  },
  lymphocytes: {
    id: "lymphocytes",
    title: "Lymphocytes",
    subtitle: "Sel darah putih untuk imuniti jangka panjang & virus",
    category: "Profil Darah (FBC)",
    summary:
      "Terdiri daripada sel imun yang melawan virus dan menghasilkan antibodi pelindung badan.",
    dialysisRelevance:
      "Memantau kekuatan sistem imun serta membantu membezakan jangkitan virus daripada bakteria.",
    highMeaning:
      "Selalunya meningkat semasa atau selepas jangkitan virus dan tindak balas imun tertentu.",
    lowMeaning:
      "Boleh berlaku semasa tekanan penyakit akut, jangkitan teruk, kurang zat, atau penggunaan ubat steroid.",
    discussionTip:
      "Nilai ini ditafsir bersama WCC keseluruhan dan simptom klinikal anda.",
  },
  monocytes: {
    id: "monocytes",
    title: "Monocytes",
    subtitle: "Sel darah putih pembersih tisu & keradangan kronik",
    category: "Profil Darah (FBC)",
    summary:
      "Membantu membersihkan kuman, sel mati dan menyokong penyembuhan semasa jangkitan atau keradangan.",
    dialysisRelevance:
      "Memberi konteks tambahan apabila menilai keradangan atau pemulihan daripada jangkitan.",
    highMeaning:
      "Boleh meningkat dalam keradangan kronik, fasa pemulihan jangkitan, atau jangkitan tertentu.",
    lowMeaning:
      "Biasanya tidak membimbangkan jika WCC keseluruhan berada dalam julat normal.",
    discussionTip:
      "Tanya doktor hanya jika terdapat peningkatan berterusan bersama simptom seperti demam berpanjangan.",
  },
  eosinophils: {
    id: "eosinophils",
    title: "Eosinophils",
    subtitle: "Sel darah putih berkaitan alahan & sensitiviti",
    category: "Profil Darah (FBC)",
    summary:
      "Jenis sel darah putih yang terlibat dalam tindak balas alahan, asma, kegatalan kulit dan jangkitan parasit.",
    dialysisRelevance:
      "Pada pesakit dialisis, eosinophils tinggi boleh berlaku akibat alahan ubat baharu, sensitiviti kepada tiub/penapis (dialyzer), atau masalah kulit kering/gatal.",
    highMeaning:
      "Boleh menandakan alahan (ubat, makanan, bahan dialisis), gatal/ekzema, asma, atau jangkitan parasit.",
    lowMeaning:
      "Peratusan rendah jarang menjadi masalah klinikal.",
    discussionTip:
      "Jika tinggi ketara (seperti >10%) atau disertai gatal/ruam semasa dialisis, bincangkan dengan doktor tentang ubat baharu atau jenis dialyzer.",
  },
  basophils: {
    id: "basophils",
    title: "Basophils",
    subtitle: "Sel darah putih paling sedikit yang berkaitan alahan",
    category: "Profil Darah (FBC)",
    summary:
      "Mengeluarkan bahan seperti histamin semasa tindak balas alahan dan keradangan.",
    dialysisRelevance:
      "Melengkapkan pecahan sel darah putih dalam laporan FBC.",
    highMeaning:
      "Kadang-kadang meningkat sedikit akibat tindak balas alahan atau keradangan.",
    lowMeaning:
      "Bacaan rendah atau 0% adalah perkara biasa dan lazimnya normal.",
    discussionTip:
      "Tafsir bersama eosinophils dan simptom alahan jika ada.",
  },
  albumin: {
    id: "albumin",
    title: "Albumin",
    subtitle: "Protein utama dalam darah & penanda pemakanan",
    category: "Pemakanan & Hati",
    summary:
      "Albumin dihasilkan oleh hati dan membantu mengekalkan cecair di dalam saluran darah serta membawa hormon dan ubat.",
    dialysisRelevance:
      "Penanda penting status pemakanan protein dan kesihatan keseluruhan pesakit dialisis. Sasaran lazim biasanya ≥35 g/L (atau ≥40 g/L mengikut pusat rawatan).",
    highMeaning:
      "Selalunya disebabkan darah lebih pekat apabila badan kekurangan cecair (dehidrasi).",
    lowMeaning:
      "Boleh menandakan pengambilan protein tidak mencukupi, keradangan kronik, jangkitan, atau lebihan cecair. Ia boleh menyebabkan kaki mudah bengkak.",
    discussionTip:
      "Bincang pengambilan protein harian yang sesuai (tanpa menaikkan fosfat berlebihan) bersama pakar diet buah pinggang.",
  },
  alp: {
    id: "alp",
    title: "Alkaline Phosphatase (ALP)",
    subtitle: "Enzim daripada tulang dan hati",
    category: "Tulang & Hati",
    summary:
      "Enzim yang paling banyak ditemui dalam tulang dan saluran hempedu hati.",
    dialysisRelevance:
      "Sangat berguna dalam memantau penyakit tulang akibat buah pinggang (CKD-MBD) apabila dibaca bersama Kalsium, Fosfat dan PTH.",
    highMeaning:
      "Boleh menandakan aktiviti pertukaran tulang meningkat (contohnya PTH tinggi / kekurangan vitamin D) atau gangguan saluran hempedu/hati.",
    lowMeaning:
      "Jarang membimbangkan; kadang-kadang berkait dengan kekurangan zat makanan tertentu.",
    discussionTip:
      "Jika ALP meningkat, semak bersama bacaan PTH, kalsium dan fosfat serta ujian hati (ALT/AST).",
  },
  alt: {
    id: "alt",
    title: "SGPT / ALT (Alanine Aminotransferase)",
    subtitle: "Enzim utama kesihatan sel hati",
    category: "Fungsi Hati",
    summary:
      "Enzim yang paling spesifik untuk menilai sama ada sel hati mengalami keradangan atau kecederaan.",
    dialysisRelevance:
      "Membantu memantau keselamatan ubat yang diambil setiap hari serta status hati (termasuk pemantauan hepatitis jika berkaitan).",
    highMeaning:
      "Menunjukkan sel hati mungkin tertekan atau meradang (contoh: hati berlemak, jangkitan virus hati, atau kesan ubat).",
    lowMeaning:
      "Nilai rendah (seperti <50 U/L) adalah normal dan baik — menandakan tiada tanda keradangan hati.",
    discussionTip:
      "Jika ALT tinggi berterusan, bawa senarai penuh ubat dan suplemen untuk disemak doktor.",
  },
  ast: {
    id: "ast",
    title: "SGOT / AST (Aspartate Aminotransferase)",
    subtitle: "Enzim dalam hati dan otot",
    category: "Fungsi Hati",
    summary:
      "Enzim yang terdapat di hati, otot rangka dan jantung. Selalu dibandingkan bersama ALT.",
    dialysisRelevance:
      "Membantu mengesan tekanan pada hati atau otot, termasuk kesan ubat kolesterol atau ubat lain.",
    highMeaning:
      "Boleh menandakan keradangan hati atau ketegangan/kecederaan otot.",
    lowMeaning:
      "Nilai dalam atau di bawah julat normal adalah baik.",
    discussionTip:
      "Bincang bersama ALT jika ada peningkatan ketara atau jika anda mengalami sakit otot.",
  },
  ggt: {
    id: "ggt",
    title: "GGT (Gamma-Glutamyl Transferase)",
    subtitle: "Enzim saluran hempedu dan hati",
    category: "Fungsi Hati",
    summary:
      "Enzim sensitif yang membantu membezakan sama ada kenaikan ALP berpunca daripada hati atau tulang.",
    dialysisRelevance:
      "Pada pesakit dialisis, GGT normal bersama ALP tinggi sering memberi petunjuk bahawa punca lebih ke arah tulang (CKD-MBD).",
    highMeaning:
      "Boleh menandakan tekanan pada saluran hempedu, hati berlemak, kesan alkohol atau ubat tertentu.",
    lowMeaning:
      "Nilai rendah adalah normal.",
    discussionTip:
      "Semak bersama ALP dan ALT semasa konsultasi doktor.",
  },
  bilirubin: {
    id: "bilirubin",
    title: "Bilirubin",
    subtitle: "Bahan buangan semula jadi daripada sel darah merah lama",
    category: "Fungsi Hati",
    summary:
      "Pigmen kuning yang dihasilkan apabila sel darah merah lama dipecahkan dan diproses oleh hati.",
    dialysisRelevance:
      "Membantu menilai fungsi pemprosesan hati dan punca kekuningan kulit/mata (jaundis).",
    highMeaning:
      "Boleh menunjukkan hati lambat memproses bilirubin, sumbatan saluran hempedu, atau pecahan sel darah merah meningkat.",
    lowMeaning:
      "Nilai rendah biasanya normal.",
    discussionTip:
      "Maklumkan doktor segera jika mata/kulit kelihatan kekuningan atau air kencing/najis berubah warna ketara.",
  },
  total_protein: {
    id: "total_protein",
    title: "Total Protein",
    subtitle: "Jumlah gabungan albumin dan globulin dalam darah",
    category: "Pemakanan & Hati",
    summary:
      "Mengukur jumlah keseluruhan protein penting dalam darah untuk tisu, imuniti dan keseimbangan cecair.",
    dialysisRelevance:
      "Digunakan bersama albumin untuk menilai pemakanan dan status keradangan.",
    highMeaning:
      "Boleh disebabkan dehidrasi atau peningkatan globulin akibat keradangan/jangkitan.",
    lowMeaning:
      "Boleh menandakan kurang pengambilan protein, masalah penyerapan, atau lebihan cecair.",
    discussionTip:
      "Fokus pada pecahan Albumin dan Globulin untuk memahami punca sebenar.",
  },
  globulin: {
    id: "globulin",
    title: "Globulin",
    subtitle: "Protein sistem imun dan antibodi",
    category: "Pemakanan & Hati",
    summary:
      "Kumpulan protein darah yang membantu melawan jangkitan dan membawa pelbagai nutrien.",
    dialysisRelevance:
      "Melengkapkan bacaan Total Protein dan Albumin dalam profil hati.",
    highMeaning:
      "Boleh meningkat apabila terdapat jangkitan atau keradangan kronik dalam badan.",
    lowMeaning:
      "Kadang-kadang berkait dengan tahap protein rendah atau faktor imun.",
    discussionTip:
      "Tafsir bersama Albumin dan sel darah putih (WCC).",
  },
  glucose: {
    id: "glucose",
    title: "Glukosa (Glucose)",
    subtitle: "Paras gula dalam darah",
    category: "Metabolik & Gula",
    summary:
      "Sumber tenaga utama sel badan yang dipantau untuk mengesan dan mengawal kencing manis (diabetes).",
    dialysisRelevance:
      "Semasa dialisis, paras gula darah boleh berubah dengan cepat terutama bagi pesakit yang mengambil insulin atau ubat kencing manis.",
    highMeaning:
      "Paras gula tinggi (hiperglisemia). Bacaan bergantung sama ada sampel diambil semasa berpuasa atau selepas makan.",
    lowMeaning:
      "Paras gula rendah (hipoglisemia) boleh menyebabkan peluh sejuk, menggigil, pening atau pitam.",
    discussionTip:
      "Sahkan dengan pasukan dialisis sama ada sampel ini puasa atau rawak, dan maklumkan jika kerap rasa lemah semasa sesi.",
  },
  hba1c: {
    id: "hba1c",
    title: "HbA1c",
    subtitle: "Purata kawalan gula darah 2–3 bulan lepas",
    category: "Metabolik & Gula",
    summary:
      "Mengukur peratusan hemoglobin yang bercampur dengan gula untuk menggambarkan kawalan diabetes jangka sederhana.",
    dialysisRelevance:
      "Pada pesakit dialisis, anemia dan jangka hayat sel darah merah yang berubah boleh menyebabkan HbA1c kelihatan sedikit lebih rendah daripada gula sebenar.",
    highMeaning:
      "Menunjukkan purata gula darah yang tinggi sejak beberapa bulan lalu.",
    lowMeaning:
      "Boleh bermakna kawalan gula ketat, risiko hipoglisemia, atau dipengaruhi oleh anemia / suntikan EPO.",
    discussionTip:
      "Gunakan bersama bacaan gula harian di rumah untuk penilaian kawalan diabetes yang lebih tepat.",
  },
  sodium: {
    id: "sodium",
    title: "Natrium / Sodium (Na)",
    subtitle: "Elektrolit pengawal keseimbangan air dan tekanan darah",
    category: "Elektrolit & Cecair",
    summary:
      "Natrium membantu mengekalkan imbangan cecair di dalam dan luar sel serta menyokong fungsi saraf dan otot.",
    dialysisRelevance:
      "Pengambilan garam berlebihan mencetuskan rasa dahaga, menyebabkan penambahan berat cecair (IDWG) tinggi antara sesi dan tekanan darah meningkat.",
    highMeaning:
      "Boleh menandakan badan kekurangan air relatif atau pengambilan garam yang tinggi.",
    lowMeaning:
      "Sering berkaitan dengan lebihan air dalam badan (mencairkan natrium darah) atau kesan gula darah tinggi.",
    discussionTip:
      "Jika natrium rendah atau IDWG tinggi, bincang kawalan garam dan had cecair harian bersama jururawat/pakar diet.",
  },
  potassium: {
    id: "potassium",
    title: "Kalium / Potassium (K)",
    subtitle: "Elektrolit penting untuk rentak jantung dan otot",
    category: "Elektrolit & Jantung",
    summary:
      "Kalium mengawal fungsi otot dan isyarat elektrik jantung. Ia keluar melalui buah pinggang, jadi pesakit dialisis perlu memantaunya dengan teliti.",
    dialysisRelevance:
      "Antara parameter paling kritikal dalam dialisis. Paras kalium pra-dialisis terlalu tinggi (≥6.0 mmol/L) atau terlalu rendah (≤3.0 mmol/L) berisiko mengganggu rentak jantung.",
    highMeaning:
      "Hiperkalemia — boleh membahayakan jantung (degupan tidak teratur, kebas, lemah otot). Sering berkaitan makanan tinggi kalium, sembelit, atau dialisis tidak mencukupi.",
    lowMeaning:
      "Hipokalemia — boleh menyebabkan kelemahan otot, kekejangan atau gangguan rentak jantung.",
    discussionTip:
      "Jika kalium ≥6.0 mmol/L, hubungi pusat dialisis dengan segera. Semak pilihan buah/sayur dan teknik rebus buang air bersama pakar diet.",
  },
  chloride: {
    id: "chloride",
    title: "Klorida / Chloride (Cl)",
    subtitle: "Elektrolit pasangan natrium untuk imbangan asid-bes",
    category: "Elektrolit & Asid-Bes",
    summary:
      "Bekerja bersama natrium dan bikarbonat untuk mengekalkan keseimbangan cecair dan keasidan darah.",
    dialysisRelevance:
      "Selalu berubah seiring dengan natrium dan digunakan sebagai maklumat sokongan dalam profil buah pinggang.",
    highMeaning:
      "Boleh berlaku apabila badan kurang cecair atau terdapat perubahan imbangan asid-bes.",
    lowMeaning:
      "Selalunya seiring dengan natrium rendah, muntah, atau perubahan cecair badan.",
    discussionTip:
      "Tafsir bersama Natrium dan Bikarbonat dalam semakan bulanan anda.",
  },
  bicarbonate: {
    id: "bicarbonate",
    title: "Bikarbonat (HCO3)",
    subtitle: "Penanda keseimbangan asid-bes darah",
    category: "Elektrolit & Asid-Bes",
    summary:
      "Membantu meneutralkan asid dalam badan supaya pH darah kekal stabil.",
    dialysisRelevance:
      "Cecair dialisis mengandungi bikarbonat untuk membantu membetulkan keasidan darah yang biasanya terkumpul akibat kegagalan buah pinggang.",
    highMeaning:
      "Darah lebih beralkali; kadang-kadang berkaitan muntah atau pelarasan bikarbonat dalam dialisat.",
    lowMeaning:
      "Asidosis metabolik — boleh menyebabkan letih, hilang selera makan, susut otot atau tulang menjadi lemah.",
    discussionTip:
      "Bincang bersama doktor jika bikarbonat pra-dialisis kerap rendah (<22 mmol/L).",
  },
  creatinine: {
    id: "creatinine",
    title: "Kreatinin (Creatinine)",
    subtitle: "Bahan buangan semula jadi daripada metabolisme otot",
    category: "Fungsi Buah Pinggang",
    summary:
      "Dihasilkan oleh otot setiap hari dan biasanya ditapis keluar oleh buah pinggang.",
    dialysisRelevance:
      "Pada pesakit dialisis, nilai kreatinin memang jauh lebih tinggi daripada julat orang sihat (contoh 500–1200 µmol/L). Ia lebih berguna untuk melihat trend jisim otot dan konsistensi rawatan, bukan dibanding terus dengan julat biasa makmal.",
    highMeaning:
      "Normal untuk berada tinggi bagi pesakit dialisis. Nilai yang stabil dan baik selalunya mencerminkan jisim otot serta pemakanan yang baik.",
    lowMeaning:
      "Penurunan mendadak kreatinin pada pesakit dialisis kadangkala boleh menandakan susut otot atau kurang pemakanan.",
    discussionTip:
      "Fokus pada trend dari bulan ke bulan serta nilai URR / Kt/V bersama pasukan dialisis.",
  },
  egfr: {
    id: "egfr",
    title: "eGFR",
    subtitle: "Anggaran kadar penapisan buah pinggang",
    category: "Fungsi Buah Pinggang",
    summary:
      "Anggaran bagaimana buah pinggang menapis sisa berdasarkan kreatinin, umur dan jantina.",
    dialysisRelevance:
      "Bagi pesakit yang sudah menjalani dialisis berkala, eGFR tidak lagi digunakan untuk menilai kecukupan rawatan (doktor guna URR atau Kt/V).",
    highMeaning:
      "Pada orang sihat menandakan fungsi penapisan baik; tidak digunakan bagi pemantauan sesi dialisis.",
    lowMeaning:
      "Jangkaan biasa bagi pesakit dialisis tahap akhir.",
    discussionTip:
      "Gunakan URR, Urea pra/pasca dan Kt/V untuk memantau keberkesanan cucian darah.",
  },
  uric_acid: {
    id: "uric_acid",
    title: "Asid Urik (Uric Acid)",
    subtitle: "Hasil pecahan purin dalam makanan dan sel badan",
    category: "Metabolik & Sendi",
    summary:
      "Bahan buangan yang lazimnya dibuang melalui buah pinggang. Aras tinggi boleh membentuk kristal pada sendi.",
    dialysisRelevance:
      "Boleh terkumpul pada pesakit buah pinggang dan kadangkala mencetuskan serangan sakit sendi (gout).",
    highMeaning:
      "Risiko gout (sendi bengkak/sakit terutama ibu jari kaki atau lutut). Dipengaruhi makanan tinggi purin seperti organ dalaman, makanan laut tertentu dan air manis.",
    lowMeaning:
      "Biasanya tidak menimbulkan sebarang masalah.",
    discussionTip:
      "Maklumkan doktor jika anda pernah mengalami serangan sendi bengkak atau sakit secara tiba-tiba.",
  },
  corrected_calcium: {
    id: "corrected_calcium",
    title: "Kalsium Terlaras (Corrected Calcium)",
    subtitle: "Bacaan kalsium yang telah dilaraskan mengikut aras albumin",
    category: "Tulang & Mineral",
    summary:
      "Sebahagian kalsium dalam darah terikat kepada protein albumin. Kalsium terlaras memberi gambaran lebih tepat mengenai kalsium sebenar dalam badan.",
    dialysisRelevance:
      "Doktor sering menggunakan Kalsium Terlaras (bukan kalsium mentah sahaja) untuk melaras ubat pengikat fosfat dan vitamin D aktif.",
    highMeaning:
      "Hiperkalsemia — boleh menyebabkan penendapan kalsium pada saluran darah, rasa letih atau sembelit.",
    lowMeaning:
      "Hipokalsemia — boleh menyebabkan kebas di jari/mulut, kekejangan otot dan meningkatkan hormon PTH.",
    discussionTip:
      "Semak bersama Fosfat, PTH dan Albumin semasa menilai kesihatan tulang.",
  },
  calcium: {
    id: "calcium",
    title: "Kalsium (Calcium)",
    subtitle: "Mineral penting untuk tulang, otot dan saraf",
    category: "Tulang & Mineral",
    summary:
      "Membina kekuatan tulang dan membantu pengecutan otot termasuk jantung serta fungsi saraf.",
    dialysisRelevance:
      "Dipantau setiap bulan bersama Fosfat, Albumin dan PTH untuk mengelakkan komplikasi tulang dan saluran darah.",
    highMeaning:
      "Boleh menandakan pengambilan suplemen/pengikat fosfat berasaskan kalsium atau dos vitamin D terlalu tinggi.",
    lowMeaning:
      "Boleh menyebabkan kekejangan otot, kebas, serta merangsang kelenjar paratiroid (PTH naik).",
    discussionTip:
      "Jangan tambah atau hentikan pil kalsium/vitamin D tanpa nasihat doktor nefrologi.",
  },
  phosphate: {
    id: "phosphate",
    title: "Fosfat (Phosphate)",
    subtitle: "Mineral tulang yang perlu dikawal semasa dialisis",
    category: "Tulang & Mineral",
    summary:
      "Mineral yang berfungsi bersama kalsium untuk tulang. Buah pinggang yang rosak tidak dapat menyingkirkan lebihan fosfat dengan berkesan.",
    dialysisRelevance:
      "Dialisis biasa hanya membuang sebahagian fosfat. Paras fosfat tinggi dalam jangka panjang boleh menyebabkan kulit gatal, sakit tulang dan pengerasan saluran darah.",
    highMeaning:
      "Hiperfosfatemia — kerap berkait dengan makanan/minuman berproses (bahan pengawet fosfat), kurang konsisten mengambil pengikat fosfat bersama makanan, atau masa dialisis kurang.",
    lowMeaning:
      "Hipofosfatemia — kadang-kadang menandakan pengambilan makanan/protein terlalu sedikit.",
    discussionTip:
      "Semak cara pengambilan ubat pengikat fosfat (perlu dimakan bersama makanan) dan elakkan minuman berkarbonat gelap / makanan segera.",
  },
  pth: {
    id: "pth",
    title: "Hormon Paratiroid (iPTH)",
    subtitle: "Pengawal atur keseimbangan kalsium, fosfat dan tulang",
    category: "Tulang & Mineral",
    summary:
      "Dihasilkan oleh kelenjar paratiroid di leher untuk membantu mengawal paras kalsium dan fosfat dalam darah.",
    dialysisRelevance:
      "Fosfat tinggi atau kalsium rendah secara berterusan merangsang PTH naik terlalu tinggi, menyebabkan tulang menjadi rapuh (CKD-MBD).",
    highMeaning:
      "Hiperparatiroidisme sekunder — boleh melemahkan tulang dan menyumbang kepada sakit sendi atau gatal kulit.",
    lowMeaning:
      "PTH terlalu rendah boleh memperlahankan pembaharuan tulang.",
    discussionTip:
      "Bincang trend PTH bersama Kalsium, Fosfat dan ALP setiap 3–6 bulan.",
  },
  ureaPost: {
    id: "ureaPost",
    title: "Urea Selepas Dialisis (Post Urea)",
    subtitle: "Paras urea yang tinggal sebaik selesai sesi dialisis",
    category: "Kecukupan Dialisis",
    summary:
      "Mengukur baki sisa nitrogen (urea) selepas darah selesai dicuci sepanjang sesi hemodialisis.",
    dialysisRelevance:
      "Digandingkan dengan Urea sebelum dialisis untuk mengira peratusan cucian (URR). Nilai lebih rendah berbanding pra-dialisis menunjukkan sisa berjaya disingkirkan.",
    highMeaning:
      "Jika peratus penurunan kecil, ia boleh menandakan sesi dialisis tamat awal, aliran darah rendah, atau masalah pada akses fistula/kateter.",
    lowMeaning:
      "Penurunan yang baik selepas dialisis adalah sasaran utama untuk mencapai cucian darah mencukupi.",
    discussionTip:
      "Lihat bersama nilai Urea sebelum dialisis dan peratus URR.",
  },
  urea: {
    id: "urea",
    title: "Urea (Sebelum Dialisis)",
    subtitle: "Sisa buangan hasil pemecahan protein dalam badan",
    category: "Kecukupan Dialisis",
    summary:
      "Urea dihasilkan oleh hati selepas badan memproses protein daripada makanan. Ia adalah penanda utama pengumpulan sisa sebelum dialisis.",
    dialysisRelevance:
      "Digunakan bersama Post Urea untuk mengira kecukupan dialisis (URR dan Kt/V). Nilai sebelum dialisis lazimnya jauh lebih tinggi daripada julat orang sihat.",
    highMeaning:
      "Pengumpulan sisa tinggi — boleh menyebabkan loya, letih atau hilang selera. Boleh berkait dengan diet tinggi protein, kurang kecukupan dialisis, atau dehidrasi.",
    lowMeaning:
      "Urea sebelum dialisis yang terlalu rendah kadang-kadang menandakan pengambilan protein atau selera makan tidak mencukupi.",
    discussionTip:
      "Jangan dibandingkan terus dengan julat biasa orang sihat; bincang bersama nilai URR dan Albumin anda.",
  },
  urr: {
    id: "urr",
    title: "URR (Urea Reduction Rate)",
    subtitle: "Peratusan sisa urea yang berjaya dibuang dalam satu sesi",
    category: "Kecukupan Dialisis",
    summary:
      "Formula: (Urea Sebelum − Urea Selepas) ÷ Urea Sebelum × 100%. Ia mengukur seberapa berkesan sesi hemodialisis anda mencuci darah.",
    dialysisRelevance:
      "Penanda utama kecukupan rawatan dialisis. Sasaran lazim kebanyakan pusat dialisis ialah **≥65%** bagi setiap sesi.",
    highMeaning:
      "Nilai ≥65% biasanya menunjukkan cucian darah yang baik dan mencukupi.",
    lowMeaning:
      "Nilai <65% menandakan cucian mungkin kurang optimum — boleh dipengaruhi tempoh sesi dipendekkan, kadar aliran darah (BFR) rendah, resirkulasi akses, atau saiz penapis.",
    discussionTip:
      "Jika URR di bawah 65%, bincang dengan jururawat/doktor tentang aliran darah, masa dialisis penuh, dan pemeriksaan akses fistula.",
  },
  ktv: {
    id: "ktv",
    title: "Kt/V",
    subtitle: "Indeks kecukupan dos dialisis",
    category: "Kecukupan Dialisis",
    summary:
      "Mengukur keberkesanan keseluruhan rawatan dialisis dengan mengambil kira kadar cucian penapis, tempoh rawatan dan isipadu cecair badan.",
    dialysisRelevance:
      "Penanda standard emas kecukupan hemodialisis (biasanya sasaran spKt/V ≥1.2 setiap sesi).",
    highMeaning:
      "Cucian darah yang baik dan mencapai sasaran.",
    lowMeaning:
      "Dos dialisis mungkin belum mencukupi untuk menyingkirkan toksin dengan berkesan.",
    discussionTip:
      "Pastikan tempoh rawatan tidak kerap dipendekkan tanpa arahan doktor.",
  },
  serum_iron: {
    id: "serum_iron",
    title: "Serum Iron (Zat Besi Serum)",
    subtitle: "Jumlah zat besi yang sedang beredar dalam darah",
    category: "Status Zat Besi",
    summary:
      "Mengukur zat besi yang tersedia dalam darah pada masa sampel diambil untuk penghasilan sel darah merah.",
    dialysisRelevance:
      "Nilai ini turun naik sepanjang hari, jadi ia sentiasa dinilai bersama TIBC, Transferrin, TSAT dan Feritin.",
    highMeaning:
      "Boleh meningkat sejurus selepas suntikan zat besi (Venofer) atau pengambilan suplemen besi.",
    lowMeaning:
      "Menandakan zat besi yang tersedia untuk membentuk sel darah merah mungkin berkurangan.",
    discussionTip:
      "Gunakan bersama TSAT dan Feritin sebelum menilai keperluan zat besi tambahan.",
  },
  tibc: {
    id: "tibc",
    title: "TIBC (Total Iron Binding Capacity)",
    subtitle: "Kapasiti darah untuk mengikat dan mengangkut zat besi",
    category: "Status Zat Besi",
    summary:
      "Menggambarkan keupayaan protein darah (transferrin) membawa zat besi ke sumsum tulang.",
    dialysisRelevance:
      "Digunakan bersama Serum Iron untuk mengira peratusan ketepuan transferrin (TSAT).",
    highMeaning:
      "Biasanya meningkat apabila simpanan zat besi dalam badan rendah (badan cuba mencari lebih banyak besi).",
    lowMeaning:
      "Sering dilihat semasa keradangan kronik, kurang protein pemakanan, atau simpanan zat besi tinggi.",
    discussionTip:
      "Lihat bersama nilai Feritin, TSAT dan Albumin.",
  },
  ferritin: {
    id: "ferritin",
    title: "Feritin (Ferritin)",
    subtitle: "Simpanan zat besi jangka panjang dalam badan",
    category: "Status Zat Besi",
    summary:
      "Protein simpanan utama yang menunjukkan berapa banyak stok zat besi yang disimpan dalam hati dan sumsum tulang.",
    dialysisRelevance:
      "Pesakit dialisis memerlukan julat feritin lebih tinggi berbanding orang sihat (lazimnya dipantau sekitar 200–500 µg/L) untuk menyokong rawatan EPO.",
    highMeaning:
      "Boleh bermakna simpanan besi tinggi, ATAU meningkat akibat keradangan / jangkitan dalam badan (walaupun zat besi sebenar tidak berlebihan).",
    lowMeaning:
      "Simpanan zat besi rendah; boleh menyebabkan rawatan EPO kurang berkesan dan anemia sukar naik.",
    discussionTip:
      "Jangan meneka keperluan suntikan besi sendiri — doktor akan menilai Feritin bersama TSAT dan nilai Hb.",
  },
  tsat: {
    id: "tsat",
    title: "TSAT (% Transferrin Saturation)",
    subtitle: "Peratusan tapak pengangkut zat besi yang sedang diisi",
    category: "Status Zat Besi",
    summary:
      "Menunjukkan berapa peratus protein pengangkut (transferrin) sedang membawa zat besi untuk kegunaan segera sumsum tulang.",
    dialysisRelevance:
      "Salah satu penanda paling penting bersama Feritin untuk menentukan sama ada badan memerlukan suntikan zat besi (sasaran lazim ≥20%).",
    highMeaning:
      "Boleh menunjukkan zat besi tersedia yang mencukupi atau berlebihan (terutama jika >50%).",
    lowMeaning:
      "TSAT <20% menandakan badan mungkin kekurangan zat besi yang boleh digunakan untuk membentuk hemoglobin.",
    discussionTip:
      "Bincang bersama nilai Feritin dan Hemoglobin semasa semakan ubat anemia.",
  },
  transferrin: {
    id: "transferrin",
    title: "Transferrin",
    subtitle: "Protein pengangkut zat besi dalam darah",
    category: "Status Zat Besi",
    summary:
      "Protein yang dihasilkan oleh hati untuk membawa zat besi dengan selamat ke seluruh badan.",
    dialysisRelevance:
      "Selain status zat besi, transferrin rendah pada pesakit dialisis juga boleh mencerminkan keradangan atau tahap pemakanan protein rendah.",
    highMeaning:
      "Badan meningkatkan pengeluaran transferrin apabila simpanan zat besi berkurang.",
    lowMeaning:
      "Boleh disebabkan keradangan kronik, kurang protein (malnutrisi), atau lebihan zat besi.",
    discussionTip:
      "Bandingkan dengan Albumin, Feritin dan TSAT.",
  },
  hiv: {
    id: "hiv",
    title: "Saringan HIV Ag/Ab",
    subtitle: "Ujian saringan berkala jangkitan HIV",
    category: "Saringan Jangkitan",
    isQualitative: true,
    summary:
      "Ujian saringan standard yang dijalankan secara berkala (lazimnya setiap 3–6 bulan) kepada semua pesakit dialisis di Malaysia mengikut garis panduan keselamatan kawalan jangkitan.",
    dialysisRelevance:
      "Diperlukan untuk keselamatan pesakit dan penjadualan mesin/zon rawatan di pusat dialisis.",
    lowMeaning:
      "Non Reactive / Negatif bermaksud tiada tanda antigen atau antibodi HIV dikesan pada masa ujian dilakukan. Ini adalah keputusan yang normal dan baik.",
    highMeaning:
      "Reactive / Positif bermaksud ujian saringan awal mengesan tindak balas dan memerlukan ujian pengesahan lanjut oleh doktor pakar (bukan diagnosis muktamad daripada saringan tunggal).",
    discussionTip:
      "Keputusan Non Reactive adalah normal. Jika ada status Reactive, berhubung terus secara sulit dengan doktor pusat dialisis untuk pengesahan.",
  },
  hbsag: {
    id: "hbsag",
    title: "HBs Antigen (Hepatitis B)",
    subtitle: "Ujian saringan antigen virus Hepatitis B",
    category: "Saringan Jangkitan",
    isQualitative: true,
    summary:
      "Mengesan kehadiran protein permukaan virus Hepatitis B dalam darah. Saringan berkala diwajibkan untuk semua pesakit hemodialisis.",
    dialysisRelevance:
      "Menentukan keperluan pengasingan mesin Hepatitis B serta memastikan pesakit dilindungi melalui vaksin Hepatitis B jika belum kebal.",
    lowMeaning:
      "Non Reactive / Negatif bermaksud tiada jangkitan aktif Hepatitis B dikesan. Keputusan ini normal dan baik.",
    highMeaning:
      "Reactive / Positif menunjukkan kemungkinan jangkitan Hepatitis B dan memerlukan ujian pengesahan serta pengurusan khas mesin dialisis bersama doktor.",
    discussionTip:
      "Tanya pusat dialisis jika anda memerlukan semakan antibodi (Anti-HBs) atau dos penggalak vaksin Hepatitis B.",
  },
  hcv: {
    id: "hcv",
    title: "Hepatitis C Ab IgG (Anti-HCV)",
    subtitle: "Ujian saringan antibodi Hepatitis C",
    category: "Saringan Jangkitan",
    isQualitative: true,
    summary:
      "Mengesan sama ada badan pernah menghasilkan antibodi terhadap virus Hepatitis C.",
    dialysisRelevance:
      "Dijalankan secara berkala di pusat dialisis untuk keselamatan kawalan jangkitan dan pengasingan peralatan yang sewajarnya.",
    lowMeaning:
      "Non Reactive / Negatif bermaksud tiada antibodi Hepatitis C dikesan. Keputusan ini normal dan baik.",
    highMeaning:
      "Reactive / Positif menunjukkan pendedahan atau jangkitan Hepatitis C yang memerlukan ujian pengesahan lanjut (HCV RNA) dan konsultasi doktor.",
    discussionTip:
      "Keputusan Non Reactive adalah normal dan hanya perlu diulang mengikut jadual saringan pusat dialisis.",
  },
  cholesterol: {
    id: "cholesterol",
    title: "Jumlah Kolesterol (Total Cholesterol)",
    subtitle: "Jumlah keseluruhan lemak kolesterol dalam darah",
    category: "Profil Lipid",
    summary:
      "Merangkumi kolesterol LDL, HDL dan sebahagian trigliserida untuk menilai risiko kesihatan jantung.",
    dialysisRelevance:
      "Pesakit dialisis dipantau rapat bagi kesihatan kardiovaskular termasuk tekanan darah dan lemak darah.",
    highMeaning:
      "Kolesterol tinggi boleh menyumbang kepada penyempitan saluran darah dari semasa ke semasa.",
    lowMeaning:
      "Kolesterol terlalu rendah pada pesakit dialisis kadangkala dikaitkan dengan kurang pemakanan atau keradangan.",
    discussionTip:
      "Lihat bersama bacaan LDL, HDL dan Trigliserida.",
  },
  ldl: {
    id: "ldl",
    title: "Kolesterol LDL",
    subtitle: "Kolesterol 'jahat' berkaitan plak saluran darah",
    category: "Profil Lipid",
    summary:
      "LDL membawa kolesterol ke dinding saluran darah dan menyumbang kepada pembentukan plak jika berlebihan.",
    dialysisRelevance:
      "Membantu doktor menilai keperluan kawalan pemakanan atau ubat jantung.",
    highMeaning:
      "Meningkatkan risiko penyempitan saluran darah jantung jangka panjang.",
    lowMeaning:
      "Biasanya baik dalam sasaran doktor.",
    discussionTip:
      "Bincang dengan doktor tentang sasaran lipid yang sesuai dengan keadaan anda.",
  },
  hdl: {
    id: "hdl",
    title: "Kolesterol HDL",
    subtitle: "Kolesterol 'baik' pelindung saluran darah",
    category: "Profil Lipid",
    summary:
      "Membantu mengangkut lebihan kolesterol kembali ke hati untuk disingkirkan.",
    dialysisRelevance:
      "Nilai yang sihat membantu mengurangkan risiko penyakit jantung.",
    highMeaning:
      "Umumnya memberi perlindungan lebih baik kepada saluran darah.",
    lowMeaning:
      "Boleh meningkatkan risiko kesihatan jantung; dipengaruhi aktiviti fizikal dan gaya hidup.",
    discussionTip:
      "Aktiviti ringan yang dibenarkan doktor membantu mengekalkan HDL yang baik.",
  },
  triglycerides: {
    id: "triglycerides",
    title: "Trigliserida (Triglycerides)",
    subtitle: "Jenis lemak tenaga dalam darah",
    category: "Profil Lipid",
    summary:
      "Lemak dalam darah yang mudah naik jika mengambil banyak gula, karbohidrat ringkas atau makanan bergoreng.",
    dialysisRelevance:
      "Dipantau bersama kolesterol untuk kesihatan jantung dan saluran darah.",
    highMeaning:
      "Risiko kesihatan jantung meningkat; boleh dikawal melalui pemakanan dan senaman ringan.",
    lowMeaning:
      "Biasanya normal dan baik.",
    discussionTip:
      "Sahkan sama ada sampel darah diambil semasa berpuasa.",
  },
  non_hdl: {
    id: "non_hdl",
    title: "Non-HDL Cholesterol",
    subtitle: "Jumlah kolesterol bukan-HDL (risiko plak saluran darah)",
    category: "Profil Lipid",
    summary:
      "Mengira semua kolesterol selain HDL (Total Cholesterol tolak HDL) untuk gambaran lebih menyeluruh bagi risiko penyempitan saluran darah.",
    dialysisRelevance:
      "Membantu pasukan perubatan memantau kesihatan jantung dan saluran darah bagi pesakit dialisis tanpa terlalu terganggu oleh status puasa.",
    highMeaning:
      "Risiko plak saluran darah lebih tinggi dalam jangka panjang; boleh dibincangkan bersama bacaan LDL dan Trigliserida.",
    lowMeaning:
      "Biasanya baik dalam julat sasaran doktor.",
    discussionTip:
      "Semak bersama LDL, HDL, dan pelan gaya hidup/ubat kolesterol bersama doktor anda.",
  },
  chol_hdl_ratio: {
    id: "chol_hdl_ratio",
    title: "Nisbah Total / HDL Kolesterol",
    subtitle: "Perbandingan jumlah kolesterol dengan kolesterol baik (HDL)",
    category: "Profil Lipid",
    summary:
      "Nisbah yang mengukur keseimbangan antara kolesterol keseluruhan dengan kolesterol pelindung (HDL). Nisbah lebih rendah umumnya lebih baik.",
    dialysisRelevance:
      "Digunakan sebagai penanda tambahan untuk menilai risiko kardiovaskular keseluruhan.",
    highMeaning:
      "Menunjukkan bahagian kolesterol bukan pelindung agak tinggi berbanding HDL.",
    lowMeaning:
      "Nisbah rendah menandakan keseimbangan lemak darah yang lebih baik.",
    discussionTip:
      "Bincangkan trend profil lipid secara menyeluruh dan cara masakan rendah lemak tepu.",
  },
  crp: {
    id: "crp",
    title: "CRP (C-Reactive Protein)",
    subtitle: "Penanda keradangan dalam badan",
    category: "Keradangan",
    summary:
      "Protein yang meningkat apabila terdapat jangkitan, luka atau keradangan di mana-mana bahagian badan.",
    dialysisRelevance:
      "Boleh menjelaskan mengapa Feritin tiba-tiba tinggi atau Albumin rendah walaupun pemakanan stabil.",
    highMeaning:
      "Menunjukkan adanya keradangan atau jangkitan aktif yang perlu dikenal pasti puncanya.",
    lowMeaning:
      "Menunjukkan tiada keradangan ketara dalam badan.",
    discussionTip:
      "Bincang bersama WCC, Feritin dan sebarang simptom demam atau sakit.",
  },
}

const MATCH_RULES: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /urea reduction rat(e|io)|\burr\b/i, key: "urr" },
  { pattern: /\bkt\s*\/\s*v\b/i, key: "ktv" },
  { pattern: /corrected\s+calcium|kalsium\s+terlaras/i, key: "corrected_calcium" },
  { pattern: /\b(post|pasca|selepas)[\s-]*urea\b|\burea[\s-]*(post|pasca|selepas)\b/i, key: "ureaPost" },
  { pattern: /\b(pre|pra|sebelum)[\s-]*urea\b|\burea[\s-]*(pre|pra|sebelum)\b/i, key: "urea" },
  { pattern: /hba1c|glycated\s+ha?emoglobin/i, key: "hba1c" },
  { pattern: /\bhemoglobin\b|\bhaemoglobin\b|\bhgb\b|\bhb\b/i, key: "hemoglobin" },
  { pattern: /red\s*cell\s*count|\brcc\b|\brbc\b/i, key: "rcc" },
  { pattern: /ha?ematocrit|\bpcv\b|\bhct\b/i, key: "pcv" },
  { pattern: /distribution\s*width|\brdw\b/i, key: "rdw" },
  { pattern: /\bmchc\b/i, key: "mchc" },
  { pattern: /\bmch\b/i, key: "mch" },
  { pattern: /\bmcv\b/i, key: "mcv" },
  { pattern: /platelet|\bplt\b/i, key: "platelet" },
  { pattern: /white\s*cell\s*count|\bwcc\b|\bwbc\b/i, key: "wcc" },
  { pattern: /neutrophil/i, key: "neutrophils" },
  { pattern: /lymphocyte/i, key: "lymphocytes" },
  { pattern: /monocyte/i, key: "monocytes" },
  { pattern: /eosinophil/i, key: "eosinophils" },
  { pattern: /basophil/i, key: "basophils" },
  { pattern: /\balbumin\b|\balb\b/i, key: "albumin" },
  { pattern: /alkaline\s*phosphatase|\balp\b/i, key: "alp" },
  { pattern: /\bsgpt\b|\balt\b/i, key: "alt" },
  { pattern: /\bsgot\b|\bast\b/i, key: "ast" },
  { pattern: /\bggt\b|gamma[\s-]*glutamyl/i, key: "ggt" },
  { pattern: /bilirubin/i, key: "bilirubin" },
  { pattern: /total\s*protein/i, key: "total_protein" },
  { pattern: /globulin/i, key: "globulin" },
  { pattern: /glucose|glukosa/i, key: "glucose" },
  { pattern: /sodium|natrium|\bna\+?\b/i, key: "sodium" },
  { pattern: /potassium|kalium|\bk\+?\b/i, key: "potassium" },
  { pattern: /chloride|klorida|\bcl-?\b/i, key: "chloride" },
  { pattern: /bicarbonate|bikarbonat|\bhco3\b/i, key: "bicarbonate" },
  { pattern: /creatinine|kreatinin|\bcreat\b/i, key: "creatinine" },
  { pattern: /\begfr\b/i, key: "egfr" },
  { pattern: /uric\s*acid|asid\s*urik/i, key: "uric_acid" },
  { pattern: /calcium|kalsium/i, key: "calcium" },
  { pattern: /phosphate|fosfat|phosphorus|fosforus|\bpo4\b/i, key: "phosphate" },
  { pattern: /\bpth\b|\bipth\b|parathyroid|paratiroid/i, key: "pth" },
  { pattern: /\burea\b|\bbun\b/i, key: "urea" },
  { pattern: /total\s*iron\s*binding|\btibc\b/i, key: "tibc" },
  { pattern: /serum\s*iron|\biron\b/i, key: "serum_iron" },
  { pattern: /ferritin|feritin/i, key: "ferritin" },
  { pattern: /%\s*saturation|transferrin\s*saturation|ketepuan\s*transferin|iron\s*saturation|\btsat\b/i, key: "tsat" },
  { pattern: /transferrin/i, key: "transferrin" },
  { pattern: /\bhiv\b/i, key: "hiv" },
  { pattern: /hbs\s*ag|hbs\s*antigen|hepatitis\s*b/i, key: "hbsag" },
  { pattern: /hepatitis\s*c|anti[\s-]*hcv|\bhcv\b/i, key: "hcv" },
  { pattern: /non[\s-]*hdl/i, key: "non_hdl" },
  { pattern: /chol(?:esterol)?\s*ratio|total\s*\/\s*hdl/i, key: "chol_hdl_ratio" },
  { pattern: /total\s*cholesterol|kolesterol/i, key: "cholesterol" },
  { pattern: /\bldl\b/i, key: "ldl" },
  { pattern: /\bhdl\b/i, key: "hdl" },
  { pattern: /triglyceride|trigliserida/i, key: "triglycerides" },
  { pattern: /\bcrp\b|c[\s-]*reactive/i, key: "crp" },
]

export function cleanParameterDisplayName(raw: string): string {
  const cleaned = raw.split("|")[0]?.trim() || raw.trim()
  return cleaned || "Ujian Makmal"
}

export function lookupLabParameterInfo(
  originalName: string,
  standardKey?: string | null,
): LabParameterInfo {
  const cleanName = cleanParameterDisplayName(originalName)

  // Qualifier-specific checks run BEFORE generic standardKey lookups
  // so Corrected Calcium / Post Urea / URR always receive dedicated guides.
  if (/urea reduction rat(e|io)|\burr\b/i.test(cleanName)) {
    return GLOSSARY_ENTRIES.urr
  }
  if (/corrected\s+calcium|kalsium\s+terlaras/i.test(cleanName)) {
    return GLOSSARY_ENTRIES.corrected_calcium
  }
  if (/\b(post|pasca|selepas)[\s-]*urea\b|\burea[\s-]*(post|pasca|selepas)\b/i.test(cleanName)) {
    return GLOSSARY_ENTRIES.ureaPost
  }

  if (standardKey) {
    if (standardKey === "ureaPre") return GLOSSARY_ENTRIES.urea
    if (GLOSSARY_ENTRIES[standardKey]) return GLOSSARY_ENTRIES[standardKey]
  }

  for (const rule of MATCH_RULES) {
    if (rule.pattern.test(cleanName)) {
      return GLOSSARY_ENTRIES[rule.key]
    }
  }

  return {
    id: "custom",
    title: cleanName,
    subtitle: "Keputusan ujian makmal daripada laporan anda",
    category: "Ujian Makmal",
    summary: `Bacaan bagi ${cleanName} direkodkan mengikut laporan makmal asal. Setiap ujian membantu pasukan kesihatan menilai keadaan badan anda secara menyeluruh.`,
    dialysisRelevance:
      "Tafsiran bacaan ini bergantung kepada julat rujukan makmal, sejarah kesihatan, dan pelan rawatan dialisis peribadi anda.",
    highMeaning:
      "Nilai di atas julat rujukan makmal mungkin memerlukan semakan lanjut oleh doktor — tidak semestinya berbahaya dengan satu bacaan tunggal.",
    lowMeaning:
      "Nilai di bawah julat rujukan makmal perlu dibandingkan dengan bacaan terdahulu dan gejala yang anda alami.",
    discussionTip:
      `Bawa bacaan ${cleanName} ini bersama laporan asal untuk perbincangan semasa lawatan doktor atau jururawat dialisis anda.`,
  }
}

export type LabDietStatus =
  | "tinggi"
  | "rendah"
  | "normal"
  | "dalam_julat"
  | "tiada"
  | "tidak_dapat_dipastikan"

export function dietTipsForParameter(
  originalName: string,
  standardKey?: string | null,
  status: LabDietStatus = "tiada",
): string[] {
  const info = lookupLabParameterInfo(originalName, standardKey)
  const isHigh = status === "tinggi"
  const isLow = status === "rendah"

  switch (info.id) {
    case "potassium":
      if (isHigh) {
        return [
          "Rebus sayur berdaun/ubi dengan air banyak dan buang air rebusan (kaedah double-boiling) sebelum dimasak.",
          "Hadkan buah tinggi kalium seperti pisang, oren, betik, durian, kurma dan air kelapa; pilih saiz kecil epal, pir atau anggur.",
          "Elakkan garam gantian berasaskan kalium (salt substitute) dan bincang saiz hidangan bersama pakar diet renal.",
        ]
      }
      if (isLow) {
        return [
          "Jangan sekat buah dan sayur secara melampau; dapatkan panduan pakar diet mengenai sumber kalium sederhana yang selamat.",
          "Pastikan selera makan terjaga dan bincangkan bacaan ini dengan pasukan dialisis sebelum mengubah diet harian.",
        ]
      }
      return [
        "Kekalkan teknik rebus & buang air untuk sayur berdaun serta kawal saiz hidangan buah tinggi kalium.",
        "Elakkan garam gantian berasaskan kalium supaya paras kalium kekal stabil antara sesi dialisis.",
      ]

    case "phosphate":
      if (isHigh) {
        return [
          "Kurangkan makanan berproses dan pengawet fosfat seperti sosej, daging burger, minuman bergas gelap, dan minuman 3-dalam-1.",
          "Hadkan pengambilan berlebihan susu/keju, ikan bilis, udang kering, organ dalaman dan kacang.",
          "Ambil ubat pengikat fosfat yang dipreskripsikan tepat bersama waktu makan utama (bukan selepas lama makan).",
        ]
      }
      if (isLow) {
        return [
          "Pastikan pengambilan protein berkualiti mencukupi seperti putih telur, ikan segar dan ayam tanpa kulit.",
          "Bincang dengan doktor atau pakar diet sebelum mengubah dos pengikat fosfat anda.",
        ]
      }
      return [
        "Semak label makanan berproses untuk bahan tambahan 'phosphate' atau 'phosphoric acid'.",
        "Ambil pengikat fosfat mengikut arahan doktor bersama hidangan berprotein tinggi.",
      ]

    case "hemoglobin":
    case "rcc":
    case "pcv":
    case "mcv":
    case "mch":
    case "mchc":
    case "rdw":
    case "ferritin":
    case "tsat":
    case "serum_iron":
    case "tibc":
    case "transferrin":
      if (isHigh) {
        return [
          "Elakkan mengambil suplemen zat besi tambahan tanpa arahan doktor dan kekalkan hidangan seimbang.",
          "Bincangkan trend bacaan darah dan status keradangan/rawatan EPO bersama pasukan dialisis.",
        ]
      }
      return [
        "Sertakan protein tanpa lemak kaya zat besi yang mesra dialisis seperti ikan segar, ayam atau daging tanpa lemak mengikut kuantiti disyorkan.",
        "Elakkan minum teh atau kopi pekat sejurus selepas makan kerana ia boleh menghalang penyerapan zat besi.",
        "Bincang dengan doktor mengenai sokongan zat besi atau EPO yang sesuai dengan bacaan anda.",
      ]

    case "albumin":
    case "total_protein":
    case "globulin":
      return [
        "Utamakan protein berkualiti tinggi (HBV) seperti putih telur, ikan segar dan dada ayam tanpa kulit pada setiap hidangan.",
        "Jika selera makan kurang, makan dalam hidangan kecil tetapi kerap dan bincangkan suplemen protein renal dengan pakar diet.",
      ]

    case "sodium":
    case "chloride":
      return [
        "Kurangkan garam, kicap, sos tiram, ikan masin, mi segera dan makanan tin untuk mengawal dahaga serta berat cecair (IDWG).",
        "Gunakan herba dan rempah semula jadi Malaysia seperti halia, serai, bawang putih, daun limau purut dan kunyit untuk menyedapkan masakan.",
      ]

    case "calcium":
    case "corrected_calcium":
    case "alp":
    case "pth":
      if (isHigh) {
        return [
          "Elakkan suplemen kalsium tambahan di luar preskripsi doktor serta kurangkan susu pekat dan minuman berkrim.",
          "Bincang bersama doktor untuk menyemak keseimbangan kalsium, fosfat, dan vitamin D aktif.",
        ]
      }
      return [
        "Kawal makanan tinggi bahan pengawet fosfat kerana fosfat tinggi boleh mengganggu keseimbangan kalsium dan hormon PTH.",
        "Ambil vitamin D atau ubat kalsium hanya mengikut dos yang ditetapkan doktor nefrologi.",
      ]

    case "urea":
    case "ureaPost":
    case "creatinine":
    case "urr":
    case "ktv":
    case "egfr":
      return [
        "Kekalkan pengambilan protein yang mencukupi tanpa menyekatnya secara melampau supaya otot kekal kuat dan elak kekurangan zat.",
        "Lengkapkan tempoh rawatan dialisis penuh mengikut jadual bagi membantu menyingkirkan sisa urea dengan berkesan.",
      ]

    case "glucose":
    case "hba1c":
      return [
        "Kawal minuman manis, kuih bergula dan karbohidrat ringkas; agihkan waktu makan secara konsisten sepanjang hari.",
        "Jika menggunakan insulin atau ubat kencing manis, sediakan snek ringan yang dibenarkan semasa sesi dialisis untuk elak gula jatuh.",
      ]

    case "uric_acid":
      return [
        "Hadkan makanan tinggi purin seperti organ dalaman, sup daging pekat, sardin, ikan bilis dan makanan laut bercangkerang.",
        "Kurangkan minuman manis tinggi fruktosa dan bincangkan diet harian jika pernah mengalami sakit sendi (gout).",
      ]

    case "alt":
    case "ast":
    case "ggt":
    case "bilirubin":
      return [
        "Kurangkan makanan bergoreng, berlemak tinggi dan minuman bergula bagi meringankan beban kerja hati.",
        "Elakkan produk herba, jamu atau suplemen tradisional tanpa kebenaran doktor nefrologi anda.",
      ]

    case "cholesterol":
    case "ldl":
    case "hdl":
    case "non_hdl":
    case "chol_hdl_ratio":
    case "triglycerides":
      return [
        "Pilih cara masak stim, panggang, rebus atau sup berbanding menggoreng dalam minyak banyak.",
        "Hadkan santan pekat, kulit ayam, makanan segera dan snek bergoreng untuk menyokong kesihatan jantung.",
      ]

    case "hiv":
    case "hbsag":
    case "hcv":
    case "wcc":
    case "neutrophils":
    case "lymphocytes":
    case "monocytes":
    case "eosinophils":
    case "basophils":
    case "platelet":
    case "crp":
      return [
        "Amalkan penyediaan makanan yang bersih dan masak sepenuhnya (elakkan makanan mentah atau separuh masak).",
        "Kekalkan diet seimbang mesra dialisis dengan protein cukup serta kawalan garam, kalium dan fosfat.",
      ]

    default:
      return [
        "Kekalkan pemakanan seimbang mesra dialisis mengikut panduan kawalan garam, cecair, kalium dan fosfat.",
        "Bincangkan bacaan ini bersama pakar diet buah pinggang atau pasukan dialisis sebelum mengubah diet harian.",
      ]
  }
}
