// =========================================================================
// STATE GLOBAL & BANK DATA KIMIA SMA
// =========================================================================
const state = {
  activeTab: 'materi',
  activeTheorySection: 'teori',
  audio: {
    bgmPlaying: false,
    narratorEnabled: true,
    isSpeaking: false
  },
  sim: {
    vinegarVolumeMl: 50,
    vinegarMolarity: 0.8,
    sodaMassGram: 4.2,
    hasIndicator: true,
    reacted: false,
    reactionProgress: 0,
    logHistory: []
  },
  phExplorer: {
    selectedSample: 'vinegar',
    customConc: 0.1,
    customKa: 1.8e-5,
    acidType: 'weak_acid'
  },
  quiz: {
    answers: {},
    submitted: false,
    questionCount: 5
  }
};

const THEORY_CHAPTERS = [
  {
    id: 'teori',
    title: 'Bab 1: Tiga Teori Asam–Basa',
    subtitle: 'Arrhenius, Bronsted-Lowry & Lewis',
    narration: 'Selamat datang di Bab 1, Tiga Teori Asam Basa. Di sini kita belajar cara ilmuwan mengenali asam dan basa: mulai dari ion H plus dan OH minus, perpindahan proton H plus, sampai serah terima pasangan elektron.'
  },
  {
    id: 'kekuatan',
    title: 'Bab 2: Kuat–Lemah & pH',
    subtitle: 'Derajat Ionisasi, Ka, Kb & Skala pH',
    narration: 'Kita masuk ke Bab 2, Kekuatan Asam Basa dan pH. Asam dan basa kuat terurai penuh di air, sedangkan yang lemah hanya terurai sebagian. Nilai pH membantu kita membaca seberapa asam atau basa suatu larutan.'
  },
  {
    id: 'buffer',
    title: 'Bab 3: Garam, Hidrolisis & Penyangga',
    subtitle: 'Sifat Garam & Larutan Buffer',
    narration: 'Di Bab 3, kita belajar sifat larutan garam dan larutan penyangga atau buffer. Larutan penyangga ibarat pelindung pH agar tidak mudah berubah drastis saat ditambah sedikit asam atau basa.'
  },
  {
    id: 'gunung',
    title: 'Bab 4: Analisis Gunung Berapi Mini',
    subtitle: 'Stoikiometri CH3COOH + NaHCO3',
    narration: 'Di Bab 4, kita melihat langsung penerapan asam dan basa pada gunung berapi mini. Saat cuka dan soda kue bertemu, muncul gas CO2 yang membuat gelembung dan busa meluap.'
  }
];

const PH_SAMPLES = {
  vinegar: {
    name: 'Cuka Dapur (CH3COOH 0,8 M)',
    type: 'weak_acid',
    conc: 0.8,
    ka: 1.8e-5,
    desc: 'Asam lemah organik pada larutan cuka; terionisasi sebagian sehingga tidak seluruh molekul melepas H+.'
  },
  hcl: {
    name: 'Asam Klorida (HCl 0,01 M)',
    type: 'strong_acid',
    conc: 0.01,
    ka: 1,
    desc: 'Asam kuat monoprotik; terionisasi sempurna (α ≈ 1) menjadi H+ dan Cl-.'
  },
  nh3: {
    name: 'Amonia Rumah Tangga (NH3 0,1 M)',
    type: 'weak_base',
    conc: 0.1,
    kb: 1.8e-5,
    desc: 'Basa lemah; bereaksi reversibel dengan air menghasilkan NH4+ dan ion OH-.'
  },
  naoh: {
    name: 'Natrium Hidroksida (NaOH 0,01 M)',
    type: 'strong_base',
    conc: 0.01,
    kb: 1,
    desc: 'Basa kuat; terurai sempurna menjadi ion Na+ dan OH-.'
  }
};

const QUIZ_QUESTIONS = [
  {
    id: 1,
    question: 'Pada eksperimen gunung berapi mini, zat manakah yang berperan sebagai asam lemah donor proton (H+)?',
    options: [
      'CH3COOH (asam asetat dalam cuka)',
      'NaHCO3 (natrium bikarbonat / soda kue)',
      'Gas CO2 (karbon dioksida)',
      'H2O (air murni)'
    ],
    correct: 0,
    explanation: 'CH3COOH adalah asam lemah karboksilat yang mendonorkan proton H+ kepada ion HCO3- dari NaHCO3.'
  },
  {
    id: 2,
    question: 'Gelembung dan busa melimpah pada simulasi gunung berapi mini terutama berasal dari pelepasan gas apa?',
    options: [
      'Gas oksigen (O2)',
      'Gas hidrogen (H2)',
      'Gas karbon dioksida (CO2)',
      'Gas nitrogen (N2)'
    ],
    correct: 2,
    explanation: 'Reaksi asam-basa menghasilkan H2CO3 yang tidak stabil dan terurai menjadi H2O serta gas CO2.'
  },
  {
    id: 3,
    question: 'Jika mol CH3COOH lebih besar daripada mol NaHCO3 (cuka berlebih), sistem larutan akhir cenderung membentuk apa?',
    options: [
      'Larutan basa kuat murni (pH > 12)',
      'Larutan penyangga (buffer) asam lemah–garamnya',
      'Endapan garam NaCl padat',
      'Larutan netral mutlak (pH = 7,00)'
    ],
    correct: 1,
    explanation: 'Sisa asam lemah CH3COOH bersama garam CH3COONa yang terbentuk menghasilkan sistem penyangga asam.'
  },
  {
    id: 4,
    question: 'Menurut teori asam-basa Bronsted-Lowry, zat yang menerima proton (H+) disebut apa?',
    options: [
      'Asam Bronsted-Lowry',
      'Basa Bronsted-Lowry',
      'Garam netral',
      'Pelarut nonpolar'
    ],
    correct: 1,
    explanation: 'Menurut Bronsted-Lowry, basa adalah akseptor (penerima) proton H+, sedangkan asam adalah donor proton H+.'
  },
  {
    id: 5,
    question: 'Larutan dengan nilai pH sama dengan 3 bersifat bagaimana jika dibandingkan dengan larutan ber-pH 5?',
    options: [
      'Lebih asam (kadar ion H+ lebih besar)',
      'Lebih basa (kadar ion OH- lebih besar)',
      'Sama-sama bersifat netral',
      'Tidak memiliki ion H+'
    ],
    correct: 0,
    explanation: 'Semakin kecil nilai pH di bawah 7, semakin besar konsentrasi ion H+ sehingga larutan makin bersifat asam.'
  },
  {
    id: 6,
    question: 'Apa perbedaan utama asam kuat dan asam lemah di dalam air?',
    options: [
      'Asam kuat terurai sempurna (α ≈ 1), asam lemah terurai sebagian (0 < α < 1)',
      'Asam kuat selalu berwarna merah, asam lemah selalu biru',
      'Asam kuat tidak menghasilkan ion H+',
      'Asam lemah selalu memiliki pH di atas 7'
    ],
    correct: 0,
    explanation: 'Asam kuat hampir seluruhnya terionisasi menjadi ion-ionnya di air, sedangkan asam lemah hanya terionisasi sebagian.'
  },
  {
    id: 7,
    question: 'Bagaimana perubahan warna kertas lakmus merah dan biru saat dicelupkan ke dalam larutan basa?',
    options: [
      'Lakmus merah jadi biru, lakmus biru tetap biru',
      'Lakmus biru jadi merah, lakmus merah tetap merah',
      'Keduanya menjadi tidak berwarna',
      'Lakmus merah jadi kuning, lakmus biru jadi merah'
    ],
    correct: 0,
    explanation: 'Larutan basa mengubah kertas lakmus merah menjadi biru, sedangkan lakmus biru tetap berwarna biru.'
  },
  {
    id: 8,
    question: 'Fungsi utama larutan penyangga (buffer) dalam suatu sistem kimia adalah apa?',
    options: [
      'Menahan perubahan pH agar tetap stabil saat ditambah sedikit asam atau basa',
      'Mengubah semua larutan menjadi pH 14',
      'Menghentikan semua reaksi kimia secara permanen',
      'Menghilangkan seluruh air dalam larutan'
    ],
    correct: 0,
    explanation: 'Larutan penyangga mampu mempertahankan pH relatif stabil ketika ditambah sedikit asam, sedikit basa, atau diencerkan.'
  },
  {
    id: 9,
    question: 'Jika mol pereaksi pembatas pada reaksi CH3COOH + NaHCO3 lebih kecil, apa dampaknya terhadap gas CO2 yang dihasilkan?',
    options: [
      'Jumlah mol CO2 yang terbentuk mengikuti mol pereaksi pembatas',
      'Gas CO2 tidak pernah terbentuk walaupun ada reaksi',
      'Volume CO2 selalu bernilai 100 liter',
      'Pereaksi pembatas tidak memengaruhi hasil reaksi'
    ],
    correct: 0,
    explanation: 'Reaksi berhenti ketika pereaksi pembatas habis, sehingga jumlah produk yang terbentuk bergantung pada mol pereaksi pembatas.'
  },
  {
    id: 10,
    question: 'Berdasarkan persamaan reaksi CH3COOH(aq) + NaHCO3(s) -> CH3COONa(aq) + H2O(l) + CO2(g), perbandingan koefisien reaksi antara CH3COOH dan CO2 adalah berapa?',
    options: [
      '1 : 1',
      '1 : 2',
      '2 : 1',
      '3 : 1'
    ],
    correct: 0,
    explanation: 'Koefisien CH3COOH adalah 1 dan koefisien CO2 adalah 1, sehingga perbandingannya 1 : 1.'
  }
];