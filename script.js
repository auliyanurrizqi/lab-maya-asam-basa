// =========================================================================
// 1. STATE GLOBAL APLIKASI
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

// =========================================================================
// 2. SISTEM AUDIO (MUSIK LATAR WEB AUDIO API & NARATOR TTS INDONESIA)
// =========================================================================
let audioCtx = null;
let bgmTimer = null;
let bgmStep = 0;
let bgmMasterGain = null;
let bgmDuckGain = null;
let toastTimer = null;
let selectedIndonesianFemaleVoice = null;

function initAudioContext() {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
        bgmMasterGain = audioCtx.createGain();
        bgmMasterGain.gain.setValueAtTime(0.32, audioCtx.currentTime);

        bgmDuckGain = audioCtx.createGain();
        bgmDuckGain.gain.setValueAtTime(1.0, audioCtx.currentTime);

        bgmMasterGain.connect(bgmDuckGain);
        bgmDuckGain.connect(audioCtx.destination);
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  } catch (e) {}
}

function updateBgmDucking(isDucking) {
  try {
    if (!audioCtx || !bgmDuckGain) return;
    const now = audioCtx.currentTime;
    const targetGain = isDucking ? 0.03 : 1.0;
    bgmDuckGain.gain.cancelScheduledValues(now);
    bgmDuckGain.gain.setValueAtTime(bgmDuckGain.gain.value, now);
    bgmDuckGain.gain.linearRampToValueAtTime(targetGain, now + 0.12);
  } catch (e) {}
}

function startBgmLoop() {
  initAudioContext();
  if (!audioCtx || bgmTimer) return;

  const leadNotes = [
    659.25, 783.99, 1046.50, 783.99,
    880.00, 1046.50, 1174.66, 880.00,
    783.99, 987.77, 1174.66, 987.77,
    659.25, 783.99, 880.00, 523.25
  ];
  const bassNotes = [
    130.81, 0, 196.00, 0,
    146.83, 0, 220.00, 0,
    164.81, 0, 246.94, 0,
    196.00, 0, 130.81, 0
  ];

  bgmTimer = setInterval(() => {
    try {
      if (!state.audio.bgmPlaying || !audioCtx || !bgmMasterGain || !bgmDuckGain) return;
      if (state.audio.isSpeaking || ('speechSynthesis' in window && window.speechSynthesis.speaking)) {
        return;
      }

      const now = audioCtx.currentTime;
      const idx = bgmStep % leadNotes.length;

      const oscLead = audioCtx.createOscillator();
      const filterLead = audioCtx.createBiquadFilter();
      const gainLead = audioCtx.createGain();
      oscLead.type = 'sine';
      oscLead.frequency.setValueAtTime(leadNotes[idx], now);
      filterLead.type = 'lowpass';
      filterLead.frequency.setValueAtTime(1800, now);
      gainLead.gain.setValueAtTime(0.001, now);
      gainLead.gain.linearRampToValueAtTime(0.22, now + 0.025);
      gainLead.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      oscLead.connect(filterLead);
      filterLead.connect(gainLead);
      gainLead.connect(bgmMasterGain);
      oscLead.start(now);
      oscLead.stop(now + 0.25);

      const bassFreq = bassNotes[idx];
      if (bassFreq > 0) {
        const oscBass = audioCtx.createOscillator();
        const gainBass = audioCtx.createGain();
        oscBass.type = 'triangle';
        oscBass.frequency.setValueAtTime(bassFreq, now);
        gainBass.gain.setValueAtTime(0.001, now);
        gainBass.gain.linearRampToValueAtTime(0.24, now + 0.03);
        gainBass.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        oscBass.connect(gainBass);
        gainBass.connect(bgmMasterGain);
        oscBass.start(now);
        oscBass.stop(now + 0.37);
      }

      bgmStep++;
    } catch (e) {}
  }, 270);
}

function stopBgmLoop() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

function toggleBgm() {
  try {
    initAudioContext();
    state.audio.bgmPlaying = !state.audio.bgmPlaying;
    const btn = document.getElementById('btn-bgm');
    const icon = document.getElementById('bgm-icon');
    const label = document.getElementById('bgm-label');

    if (state.audio.bgmPlaying) {
      startBgmLoop();
      if (btn) btn.className = 'px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-400 flex items-center gap-1.5 shadow-xs';
      if (icon) icon.textContent = '🎶';
      if (label) label.textContent = 'Musik Aktif';
      showToast('Musik latar dinyalakan.', '🎶');
    } else {
      stopBgmLoop();
      if (btn) btn.className = 'px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 flex items-center gap-1.5';
      if (icon) icon.textContent = '🎵';
      if (label) label.textContent = 'Putar Musik';
      showToast('Musik latar dijeda.', '🎵');
    }
  } catch (e) {}
}

function selectIndonesianFemaleVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const femaleKeywords = [
    'female', 'perempuan', 'wanita', 'girl', 'cewe',
    'damayanti', 'gadis', 'siti', 'ayu', 'google indonesia',
    'zira', 'samantha', 'victoria', 'aria', 'jenny', 'clara', 'nadia'
  ];
  const maleKeywords = [
    'male', 'pria', 'laki', 'andi', 'budi', 'reza', 'ardiansyah', 'daniel', 'david', 'arthur'
  ];

  const idVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('id'));
  if (idVoices.length > 0) {
    const idFemale = idVoices.find(v =>
      femaleKeywords.some(k => (v.name || '').toLowerCase().includes(k))
    );
    if (idFemale) return idFemale;

    const nonMaleId = idVoices.find(v =>
      !maleKeywords.some(m => (v.name || '').toLowerCase().includes(m))
    );
    return nonMaleId || idVoices[0];
  }

  const anyFemale = voices.find(v =>
    femaleKeywords.some(k => (v.name || '').toLowerCase().includes(k))
  );
  return anyFemale || voices.find(v => !maleKeywords.some(m => (v.name || '').toLowerCase().includes(m))) || voices[0];
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    selectedIndonesianFemaleVoice = selectIndonesianFemaleVoice();
  };
}

function speakNarration(text, force = false) {
  try {
    if (!state.audio.narratorEnabled && !force) return;
    if (!('speechSynthesis' in window) || !text) return;

    // Ubah titik desimal di antara angka menjadi koma agar TTS bahasa Indonesia tidak membacanya sebagai "pukul"
    const cleanText = String(text).replace(/(\d)\.(\d)/g, '$1,$2');

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'id-ID';
    const voice = selectedIndonesianFemaleVoice || selectIndonesianFemaleVoice();
    if (voice) {
      selectedIndonesianFemaleVoice = voice;
      utter.voice = voice;
    }
    utter.rate = 0.95;
    utter.pitch = 1.24;
    utter.volume = 1.0;

    utter.onstart = () => {
      state.audio.isSpeaking = true;
      updateBgmDucking(true);
    };
    utter.onend = () => {
      state.audio.isSpeaking = false;
      updateBgmDucking(false);
    };
    utter.onerror = () => {
      state.audio.isSpeaking = false;
      updateBgmDucking(false);
    };

    window.speechSynthesis.speak(utter);
  } catch (e) {
    state.audio.isSpeaking = false;
    updateBgmDucking(false);
  }
}

function toggleNarrator() {
  try {
    playPip();
    state.audio.narratorEnabled = !state.audio.narratorEnabled;
    const btn = document.getElementById('btn-narrator');
    const icon = document.getElementById('narrator-icon');
    const label = document.getElementById('narrator-label');

    if (state.audio.narratorEnabled) {
      if (btn) btn.className = 'px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs flex items-center gap-1.5';
      if (icon) icon.textContent = '🗣️';
      if (label) label.textContent = 'Narator Aktif';
      speakNarration('Halo Sobat Kimia SMA! Selamat datang di Lab Maya, yuk kita belajar asam basa dan bereksperimen gunung berapi mini bersama-sama.', true);
      showToast('Selamat belajar di Lab Maya!', '👋');
    } else {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      state.audio.isSpeaking = false;
      updateBgmDucking(false);
      if (btn) btn.className = 'px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1.5';
      if (icon) icon.textContent = '🔇';
      if (label) label.textContent = 'Narator Mati';
      showToast('Suara narator dimatikan.', '🔇');
    }
  } catch (e) {
    state.audio.isSpeaking = false;
    updateBgmDucking(false);
  }
}

function playPip() {
  try {
    initAudioContext();
    if (!audioCtx || !bgmDuckGain) return;
    if (state.audio.isSpeaking || ('speechSynthesis' in window && window.speechSynthesis.speaking)) {
      return;
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1060, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(bgmDuckGain);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch (e) {}
}

function showToast(msg, icon = '🧪') {
  const toast = document.getElementById('toast');
  const toastIcon = document.getElementById('toast-icon');
  const toastMsg = document.getElementById('toast-msg');
  if (!toast || !toastIcon || !toastMsg) return;

  toastIcon.textContent = icon;
  toastMsg.textContent = msg;
  toast.classList.remove('hidden');
  toast.classList.add('flex');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
    toast.classList.remove('flex');
  }, 2800);
}

// =========================================================================
// 3. DATA MATERI, SAMPEL LARUTAN, & BANK SOAL EVALUASI
// =========================================================================
const THEORY_CHAPTERS = [
  {
    id: 'teori',
    title: 'Bab 1: Tiga Teori Asam–Basa',
    subtitle: 'Arrhenius, Bronsted-Lowry, Konjugasi & Lewis',
    narration: 'Selamat datang di Bab 1, Tiga Teori Asam Basa. Kita akan membahas ciri-ciri umum asam dan basa, teori Arrhenius tentang ion H plus dan OH minus, teori Bronsted-Lowry beserta pasangan asam basa konjugasi, serta teori Lewis mengenai serah terima pasangan elektron.'
  },
  {
    id: 'kekuatan',
    title: 'Bab 2: Kuat–Lemah & Perhitungan pH',
    subtitle: 'Derajat Ionisasi, Ka, Kb & Rumus pH',
    narration: 'Kita masuk ke Bab 2, Kekuatan Asam Basa dan Perhitungan pH. Di sini kita membandingkan asam dan basa kuat dengan yang lemah, mengenal derajat ionisasi dan tetapan kesetimbangan Ka dan Kb, serta cara menghitung nilai pH lengkap dengan contoh soalnya.'
  },
  {
    id: 'buffer',
    title: 'Bab 3: Garam, Hidrolisis & Penyangga',
    subtitle: 'Jenis Garam, Cara Kerja Buffer & Rumus Buffer',
    narration: 'Di Bab 3, kita mempelajari empat jenis garam dan reaksi hidrolisisnya, serta memahami bagaimana larutan penyangga atau buffer bekerja mempertahankan pH agar tidak mudah berubah saat ditambah sedikit asam atau basa.'
  },
  {
    id: 'gunung',
    title: 'Bab 4: Analisis Gunung Berapi Mini',
    subtitle: 'Mekanisme Reaksi, Stoikiometri & Kasus pH Akhir',
    narration: 'Di Bab 4, kita membedah reaksi gunung berapi mini secara lengkap: mulai dari dua tahap pembentukan gas CO2, cara menentukan pereaksi pembatas menggunakan tabel M R S, hingga perbedaan hasil pH saat cuka pas, cuka berlebih, maupun soda kue berlebih.'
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

// =========================================================================
// 4. FUNGSI PEMBANTU PERHITUNGAN KIMIA & NOTASI ILMIAH
// =========================================================================
function formatScientificId(num) {
  if (!isFinite(num) || num === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(num)));
  const mantissa = num / Math.pow(10, exp);
  const mantissaStr = mantissa.toFixed(2).replace('.', ',');
  const supMap = {
    '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³',
    '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
  };
  const expSup = String(exp).split('').map(ch => supMap[ch] || ch).join('');
  const sciStr = `${mantissaStr} × 10${expSup}`;
  if (exp < 0 && exp >= -7) {
    const decimals = Math.min(8, Math.abs(exp) + 2);
    const decStr = num.toFixed(decimals).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
    return `${sciStr} mol/L (${decStr} M)`;
  }
  return `${sciStr} mol/L`;
}

function calculateStoichiometry() {
  const volL = Math.max(0.001, Number(state.sim.vinegarVolumeMl) / 1000);
  const molAcid = Number(state.sim.vinegarMolarity) * volL;
  const mrSoda = 84;
  const molSoda = Number(state.sim.sodaMassGram) / mrSoda;

  const limitingIsAcid = molAcid < molSoda;
  const molReacted = Math.min(molAcid, molSoda);
  const remAcid = Math.max(0, molAcid - molReacted);
  const remSoda = Math.max(0, molSoda - molReacted);
  const molSalt = molReacted;
  const molCo2 = molReacted;
  const volCo2StpL = molCo2 * 22.4;

  let phEstimate = 7.0;
  let solutionType = 'Netral / Setimbang';
  let phCalcSteps = [];
  const totalVolL = volL;

  if (remAcid > 0.0005 && molSalt > 0.0005) {
    const ka = 1.8e-5;
    const ratio = remAcid / Math.max(0.0001, molSalt);
    const hConc = ka * ratio;
    const hFormatted = formatScientificId(hConc);
    phEstimate = Math.max(1.5, Math.min(13.5, -Math.log10(Math.max(1e-14, hConc))));
    solutionType = 'Penyangga Asam (CH3COOH + CH3COONa)';
    phCalcSteps = [
      `Tersisa asam lemah CH₃COOH (${remAcid.toFixed(4).replace('.', ',')} mol) dan terbentuk garam CH₃COONa (${molSalt.toFixed(4).replace('.', ',')} mol), sehingga terbentuk larutan penyangga (buffer) asam.`,
      `[H⁺] = Kₐ × (mol sisa CH₃COOH / mol CH₃COONa) = (1,8 × 10⁻⁵) × (${remAcid.toFixed(4).replace('.', ',')} / ${molSalt.toFixed(4).replace('.', ',')}) = ${hFormatted}`,
      `pH = −log [H⁺] = −log (${hFormatted.split(' mol/L')[0]}) = ${phEstimate.toFixed(2).replace('.', ',')}`
    ];
  } else if (remSoda > 0.0005) {
    const kbHco3 = 2.4e-8;
    const concSisa = remSoda / totalVolL;
    const ohConc = Math.sqrt(kbHco3 * concSisa);
    const ohFormatted = formatScientificId(ohConc);
    const poh = -Math.log10(Math.max(1e-14, ohConc));
    phEstimate = Math.max(7.2, Math.min(13.5, 14 - poh));
    solutionType = 'Basa Lemah (Sisa HCO3-)';
    phCalcSteps = [
      `Cuka habis bereaksi dan tersisa NaHCO₃ sebanyak ${remSoda.toFixed(4).replace('.', ',')} mol dalam volume ${totalVolL.toFixed(3).replace('.', ',')} L → [HCO₃⁻] = ${remSoda.toFixed(4).replace('.', ',')} / ${totalVolL.toFixed(3).replace('.', ',')} = ${concSisa.toFixed(3).replace('.', ',')} M.`,
      `[OH⁻] = √(Kb × [HCO₃⁻]) = √((2,4 × 10⁻⁸) × ${concSisa.toFixed(3).replace('.', ',')}) = ${ohFormatted}`,
      `pOH = −log (${ohFormatted.split(' mol/L')[0]}) = ${poh.toFixed(2).replace('.', ',')} → pH = 14 − ${poh.toFixed(2).replace('.', ',')} = ${phEstimate.toFixed(2).replace('.', ',')}`
    ];
  } else if (molSalt > 0.0005) {
    const kw = 1e-14;
    const ka = 1.8e-5;
    const kh = kw / ka;
    const concSalt = molSalt / totalVolL;
    const ohConc = Math.sqrt(kh * concSalt);
    const ohFormatted = formatScientificId(ohConc);
    const poh = -Math.log10(Math.max(1e-14, ohConc));
    phEstimate = Math.max(7.2, Math.min(13.5, 14 - poh));
    solutionType = 'Basa Terhidrolisis Parsial (CH3COO-)';
    phCalcSteps = [
      `Kedua pereaksi tepat habis bereaksi dan terbentuk garam CH₃COONa (${molSalt.toFixed(4).replace('.', ',')} mol) dalam ${totalVolL.toFixed(3).replace('.', ',')} L → [CH₃COO⁻] = ${concSalt.toFixed(3).replace('.', ',')} M.`,
      `[OH⁻] = √((Kw / Ka) × [CH₃COO⁻]) = √((10⁻¹⁴ / 1,8 × 10⁻⁵) × ${concSalt.toFixed(3).replace('.', ',')}) = ${ohFormatted}`,
      `pOH = −log (${ohFormatted.split(' mol/L')[0]}) = ${poh.toFixed(2).replace('.', ',')} → pH = 14 − ${poh.toFixed(2).replace('.', ',')} = ${phEstimate.toFixed(2).replace('.', ',')}`
    ];
  }

  const foamIntensity = Math.min(100, Math.round((molCo2 / 0.08) * 100));

  return {
    volL,
    molAcid,
    molSoda,
    limitingIsAcid,
    molReacted,
    remAcid,
    remSoda,
    molSalt,
    molCo2,
    volCo2StpL,
    phEstimate,
    solutionType,
    phCalcSteps,
    foamIntensity
  };
}

function updateSimParam(key, val) {
  state.sim[key] = Number(val);
  state.sim.reacted = false;
  renderApp();
}

function applySimPreset(preset) {
  playPip();
  if (preset === 'balanced') {
    state.sim.vinegarVolumeMl = 62.5;
    state.sim.vinegarMolarity = 0.8;
    state.sim.sodaMassGram = 4.2;
  } else if (preset === 'excess_acid') {
    state.sim.vinegarVolumeMl = 125;
    state.sim.vinegarMolarity = 0.8;
    state.sim.sodaMassGram = 4.2;
  } else if (preset === 'excess_soda') {
    state.sim.vinegarVolumeMl = 40;
    state.sim.vinegarMolarity = 0.5;
    state.sim.sodaMassGram = 5.04;
  }
  state.sim.reacted = false;
  renderApp();
  showToast('Resep simulasi diterapkan.', '🧪');
}

function triggerEruption() {
  playPip();
  const s = calculateStoichiometry();
  state.sim.reacted = true;
  renderApp();
  speakNarration(
    `Reaksi berlangsung! Terbentuk gas CO2 sebanyak ${s.volCo2StpL.toFixed(2)} liter pada kondisi STP, dengan perkiraan pH larutan akhir ${s.phEstimate.toFixed(2)}.`
  );
  showToast('Reaksi asam–basa selesai!', '🌋');
}

function resetEruption() {
  playPip();
  state.sim.reacted = false;
  renderApp();
  showToast('Simulasi gunung berapi direset.', '🔄');
}

function computeCurrentPh() {
  const sample = PH_SAMPLES[state.phExplorer.selectedSample] || PH_SAMPLES.vinegar;
  const c = Math.max(1e-6, Number(sample.conc) || 0.1);
  if (sample.type === 'strong_acid') {
    return Math.max(0, Math.min(14, -Math.log10(c)));
  }
  if (sample.type === 'weak_acid') {
    const ka = Number(sample.ka) || 1.8e-5;
    const h = Math.sqrt(ka * c);
    return Math.max(0, Math.min(14, -Math.log10(h)));
  }
  if (sample.type === 'strong_base') {
    const poh = Math.max(0, Math.min(14, -Math.log10(c)));
    return Math.max(0, Math.min(14, 14 - poh));
  }
  const kb = Number(sample.kb) || 1.8e-5;
  const oh = Math.sqrt(kb * c);
  const poh = Math.max(0, Math.min(14, -Math.log10(oh)));
  return Math.max(0, Math.min(14, 14 - poh));
}

function getPhSampleCalculation(sample) {
  const c = Math.max(1e-6, Number(sample.conc) || 0.1);
  const cStr = String(c).replace('.', ',');
  if (sample.type === 'strong_acid') {
    const h = c;
    const ph = -Math.log10(h);
    const hFormatted = formatScientificId(h);
    return {
      category: 'Asam Kuat (Valensi a = 1)',
      formula: '[H⁺] = M × a = ' + cStr + ' × 1 = ' + hFormatted,
      step2: 'pH = −log [H⁺] = −log (' + hFormatted.split(' mol/L')[0] + ') = ' + ph.toFixed(2).replace('.', ',')
    };
  }
  if (sample.type === 'weak_acid') {
    const ka = Number(sample.ka) || 1.8e-5;
    const h = Math.sqrt(ka * c);
    const ph = -Math.log10(h);
    const hFormatted = formatScientificId(h);
    return {
      category: 'Asam Lemah (Ka = 1,8 × 10⁻⁵)',
      formula: '[H⁺] = √(Ka × M) = √((1,8 × 10⁻⁵) × ' + cStr + ') = ' + hFormatted,
      step2: 'pH = −log [H⁺] = −log (' + hFormatted.split(' mol/L')[0] + ') = ' + ph.toFixed(2).replace('.', ',')
    };
  }
  if (sample.type === 'strong_base') {
    const oh = c;
    const poh = -Math.log10(oh);
    const ph = 14 - poh;
    const ohFormatted = formatScientificId(oh);
    return {
      category: 'Basa Kuat (Valensi b = 1)',
      formula: '[OH⁻] = M × b = ' + cStr + ' × 1 = ' + ohFormatted,
      step2: 'pOH = −log [OH⁻] = ' + poh.toFixed(2).replace('.', ',') + ' → pH = 14 − ' + poh.toFixed(2).replace('.', ',') + ' = ' + ph.toFixed(2).replace('.', ',')
    };
  }
  const kb = Number(sample.kb) || 1.8e-5;
  const oh = Math.sqrt(kb * c);
  const poh = -Math.log10(oh);
  const ph = 14 - poh;
  const ohFormatted = formatScientificId(oh);
  return {
    category: 'Basa Lemah (Kb = 1,8 × 10⁻⁵)',
    formula: '[OH⁻] = √(Kb × M) = √((1,8 × 10⁻⁵) × ' + cStr + ') = ' + ohFormatted,
    step2: 'pOH = −log [OH⁻] = ' + poh.toFixed(2).replace('.', ',') + ' → pH = 14 − ' + poh.toFixed(2).replace('.', ',') + ' = ' + ph.toFixed(2).replace('.', ',')
  };
}

function getIndicatorColors(ph) {
  return {
    mo: ph < 3.1
      ? { label: 'Merah', hex: '#dc2626' }
      : ph <= 4.4
      ? { label: 'Jingga', hex: '#f97316' }
      : { label: 'Kuning', hex: '#eab308' },
    btb: ph < 6.0
      ? { label: 'Kuning', hex: '#eab308' }
      : ph <= 7.6
      ? { label: 'Hijau', hex: '#22c55e' }
      : { label: 'Biru', hex: '#2563eb' },
    pp: ph < 8.2
      ? { label: 'Tidak Berwarna', hex: '#f1f5f9' }
      : ph <= 10.0
      ? { label: 'Merah Muda', hex: '#f472b6' }
      : { label: 'Merah Keunguan', hex: '#c026d3' }
  };
}

// =========================================================================
// 5. RENDER TAB 1: MATERI LENGKAP (BAB 1 - BAB 4)
// =========================================================================
function renderTheoryView() {
  const currentChapter = THEORY_CHAPTERS.find(c => c.id === state.activeTheorySection) || THEORY_CHAPTERS[0];
  const currentIdx = THEORY_CHAPTERS.findIndex(c => c.id === currentChapter.id);
  const nextChapter = THEORY_CHAPTERS[currentIdx + 1] || null;

  let chapterBody = '';
  if (currentChapter.id === 'teori') {
    chapterBody = `
      <div class="space-y-6">
        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-slate-900 text-lg mb-2">Mengenal Ciri-Ciri Umum Asam dan Basa di Sekitar Kita</h3>
          <p class="text-slate-700 mb-3">
            Sebelum masuk ke teori kimia, senyawa asam dan basa sebenarnya sangat dekat dengan kehidupan sehari-hari. Asam umumnya memiliki rasa masam (seperti jeruk nipis, cuka dapur, dan asam lambung), sedangkan basa terasa agak pahit dan licin di kulit (seperti sabun, soda kue, dan obat maag).
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div class="bg-white rounded-xl p-3.5 border border-rose-200">
              <div class="font-extrabold text-rose-800 mb-1">Ciri Khas Larutan Asam:</div>
              <ul class="list-disc pl-5 space-y-1 text-slate-700">
                <li>Membirukan → <b>memerahkan</b> kertas lakmus biru.</li>
                <li>Memiliki nilai <b>pH &lt; 7</b> pada suhu 25°C.</li>
                <li>Bereaksi dengan karbonat (seperti NaHCO<sub>3</sub>) menghasilkan gas CO<sub>2</sub>.</li>
                <li>Dapat menghantarkan arus listrik (bersifat elektrolit).</li>
              </ul>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-indigo-200">
              <div class="font-extrabold text-indigo-900 mb-1">Ciri Khas Larutan Basa:</div>
              <ul class="list-disc pl-5 space-y-1 text-slate-700">
                <li>Memerahkan → <b>membirukan</b> kertas lakmus merah.</li>
                <li>Memiliki nilai <b>pH &gt; 7</b> pada suhu 25°C.</li>
                <li>Dapat menetralkan sifat asam membentuk garam dan air.</li>
                <li>Dapat menghantarkan arus listrik (bersifat elektrolit).</li>
              </ul>
            </div>
          </div>
        </div>

        <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-rose-900 text-lg mb-2">1. Teori Asam–Basa Arrhenius (Svante Arrhenius, 1884)</h3>
          <p class="text-slate-700 mb-3">
            Arrhenius menjelaskan sifat asam dan basa berdasarkan ion yang dilepaskan ketika suatu zat dilarutkan ke dalam <b>pelarut air (H<sub>2</sub>O)</b>:
          </p>
          <ul class="list-disc pl-5 space-y-1 text-slate-700 text-sm mb-3">
            <li><b>Asam Arrhenius:</b> zat yang jika dilarutkan dalam air melepaskan ion hidrogen (<b>H<sup>+</sup></b>) atau ion hidronium (<b>H<sub>3</sub>O<sup>+</sup></b>).</li>
            <li><b>Basa Arrhenius:</b> zat yang jika dilarutkan dalam air melepaskan ion hidroksida (<b>OH<sup>-</sup></b>).</li>
            <li><b>Valensi Asam / Basa:</b> banyaknya ion H<sup>+</sup> atau OH<sup>-</sup> yang dihasilkan setiap 1 molekul zat (misalnya H<sub>2</sub>SO<sub>4</sub> bervalensi 2, Ca(OH)<sub>2</sub> bervalensi 2).</li>
          </ul>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-rose-100 text-slate-900 space-y-1">
            <div>Asam monoprotik (valensi 1): HCl(aq) → H<sup>+</sup>(aq) + Cl<sup>-</sup>(aq)</div>
            <div>Asam diprotik (valensi 2): H<sub>2</sub>SO<sub>4</sub>(aq) → 2H<sup>+</sup>(aq) + SO<sub>4</sub><sup>2-</sup>(aq)</div>
            <div>Basa valensi 1 & 2: NaOH(aq) → Na<sup>+</sup> + OH<sup>-</sup>  |  Ca(OH)<sub>2</sub>(aq) → Ca<sup>2+</sup> + 2OH<sup>-</sup></div>
          </div>
          <p class="mt-3 text-sm font-semibold text-rose-800">
            Keterbatasan Arrhenius: Hanya berlaku untuk pelarut air dan belum bisa menjelaskan sifat basa pada zat seperti NH<sub>3</sub> yang tidak punya gugus OH<sup>-</sup> secara langsung.
          </p>
        </div>

        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-amber-950 text-lg mb-2">2. Teori Bronsted-Lowry & Pasangan Konjugasi (1923)</h3>
          <p class="text-slate-700 mb-3">
            Johannes Bronsted dan Thomas Lowry memperluas konsep asam–basa melalui <b>serah terima proton (ion H<sup>+</sup>)</b>, sehingga tidak terbatas pada pelarut air saja:
          </p>
          <ul class="list-disc pl-5 space-y-1 text-slate-700 text-sm mb-3">
            <li><b>Asam Bronsted-Lowry:</b> spesi kimia yang bertindak sebagai <b>donor (pemberi) proton H<sup>+</sup></b>.</li>
            <li><b>Basa Bronsted-Lowry:</b> spesi kimia yang bertindak sebagai <b>akseptor (penerima) proton H<sup>+</sup></b>.</li>
            <li><b>Pasangan Asam–Basa Konjugasi:</b> dua spesi yang hanya berbeda <b>1 proton (H<sup>+</sup>)</b>. Setelah asam melepas 1 H<sup>+</sup>, sisanya menjadi <i>basa konjugasi</i>. Setelah basa menerima 1 H<sup>+</sup>, hasilnya menjadi <i>asam konjugasi</i>.</li>
            <li><b>Zat Amfiprotik (Amfoter):</b> zat yang bisa berperan sebagai asam maupun basa tergantung pasangannya, contohnya air (H<sub>2</sub>O) dan ion bikarbonat (HCO<sub>3</sub><sup>-</sup>).</li>
          </ul>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-amber-100 text-slate-900 space-y-1.5">
            <div>CH<sub>3</sub>COOH + H<sub>2</sub>O ⇌ CH<sub>3</sub>COO<sup>-</sup> + H<sub>3</sub>O<sup>+</sup></div>
            <div>Pasangan 1: CH<sub>3</sub>COOH (asam) dengan CH<sub>3</sub>COO<sup>-</sup> (basa konjugasi)</div>
            <div>Pasangan 2: H<sub>2</sub>O (basa) dengan H<sub>3</sub>O<sup>+</sup> (asam konjugasi)</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-amber-900">
            Tips cepat: Cari dua rumus kimia yang mirip di kiri dan kanan panah—yang punya H lebih banyak adalah asam, yang punya H lebih sedikit adalah basa konjugasinya.
          </p>
        </div>

        <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-indigo-950 text-lg mb-2">3. Teori Asam–Basa Lewis (G.N. Lewis, 1923)</h3>
          <p class="text-slate-700 mb-3">
            Gilbert N. Lewis melihat reaksi asam–basa dari pembentukan <b>ikatan kovalen koordinasi</b> melalui penggunaan bersama pasangan elektron bebas (PEB):
          </p>
          <ul class="list-disc pl-5 space-y-1 text-slate-700 text-sm mb-3">
            <li><b>Asam Lewis:</b> spesi yang <b>menerima pasangan elektron bebas</b> (memiliki orbital kosong atau bermuatan positif).</li>
            <li><b>Basa Lewis:</b> spesi yang <b>mendonorkan pasangan elektron bebas</b> (memiliki pasangan elektron bebas pada atom pusatnya).</li>
          </ul>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-indigo-100 text-slate-900 space-y-1">
            <div>H<sup>+</sup> (asam Lewis) + :NH<sub>3</sub> (basa Lewis) → [NH<sub>4</sub>]<sup>+</sup></div>
            <div>BF<sub>3</sub> (asam Lewis) + :NH<sub>3</sub> (basa Lewis) → F<sub>3</sub>B←NH<sub>3</sub></div>
          </div>
          <p class="mt-3 text-sm font-semibold text-indigo-900">
            Keunggulan Lewis: Dapat menjelaskan reaksi asam–basa yang bahkan tidak melibatkan perpindahan proton H<sup>+</sup> sama sekali.
          </p>
        </div>
      </div>
    `;
  } else if (currentChapter.id === 'kekuatan') {
    chapterBody = `
      <div class="space-y-6">
        <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-emerald-950 text-lg mb-2">1. Perbedaan Asam–Basa Kuat dan Lemah</h3>
          <p class="text-slate-700 mb-3">
            Kekuatan asam dan basa ditentukan oleh seberapa banyak molekul zat tersebut terurai menjadi ion-ion di dalam air, yang dinyatakan dengan <b>derajat ionisasi (α)</b> dan <b>tetapan ionisasi (K<sub>a</sub> atau K<sub>b</sub>)</b>.
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-3 text-sm">
            <div class="bg-white rounded-xl p-3.5 border border-emerald-200">
              <div class="font-extrabold text-emerald-900 mb-1">Asam & Basa Kuat (α ≈ 1)</div>
              <p class="text-slate-700 mb-2">Terionisasi sempurna di air (panah reaksi satu arah →). Tidak memiliki nilai K<sub>a</sub>/K<sub>b</sub> kecil.</p>
              <div class="text-xs font-mono-chem bg-emerald-50 p-2 rounded-lg text-slate-800 space-y-1">
                <div>• Asam kuat: HCl, HBr, HI, HNO<sub>3</sub>, H<sub>2</sub>SO<sub>4</sub>, HClO<sub>4</sub></div>
                <div>• Basa kuat: LiOH, NaOH, KOH, Ca(OH)<sub>2</sub>, Ba(OH)<sub>2</sub></div>
              </div>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-amber-200">
              <div class="font-extrabold text-amber-900 mb-1">Asam & Basa Lemah (0 &lt; α &lt; 1)</div>
              <p class="text-slate-700 mb-2">Terionisasi sebagian (panah bolak-balik ⇌). Semakin besar K<sub>a</sub> atau K<sub>b</sub>, semakin kuat sifat asam/basanya.</p>
              <div class="text-xs font-mono-chem bg-amber-50 p-2 rounded-lg text-slate-800 space-y-1">
                <div>• Asam lemah: CH<sub>3</sub>COOH, HF, HCN, H<sub>2</sub>CO<sub>3</sub>, H<sub>3</sub>PO<sub>4</sub></div>
                <div>• Basa lemah: NH<sub>3</sub> (NH<sub>4</sub>OH), Al(OH)<sub>3</sub>, Fe(OH)<sub>3</sub></div>
              </div>
            </div>
          </div>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-emerald-100 text-slate-900 space-y-1">
            <div>Hubungan α dan K<sub>a</sub>: α = √(K<sub>a</sub> / M)  atau  K<sub>a</sub> = M × α<sup>2</sup></div>
          </div>
        </div>

        <div class="bg-sky-50 border border-sky-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-sky-950 text-lg mb-2">2. Kumpulan Rumus Menghitung [H<sup>+</sup>], [OH<sup>-</sup>], dan pH</h3>
          <p class="text-slate-700 mb-3">
            Pada suhu 25°C, air murni mengalami autoionisasi dengan tetapan kesetimbangan <b>K<sub>w</sub> = [H<sup>+</sup>][OH<sup>-</sup>] = 1,0 × 10<sup>-14</sup></b>, sehingga berlaku hubungan <b>pH + pOH = 14</b>.
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div class="bg-white rounded-xl p-3.5 border border-sky-200 space-y-1">
              <div class="font-extrabold text-rose-800">a) Asam Kuat (valensi = a):</div>
              <div class="font-mono-chem text-slate-900">[H<sup>+</sup>] = M<sub>a</sub> × a</div>
              <div class="font-mono-chem text-slate-900">pH = −log [H<sup>+</sup>]</div>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-sky-200 space-y-1">
              <div class="font-extrabold text-orange-800">b) Asam Lemah (tetapan K<sub>a</sub>):</div>
              <div class="font-mono-chem text-slate-900">[H<sup>+</sup>] = √(K<sub>a</sub> × M<sub>a</sub>) = M<sub>a</sub> × α</div>
              <div class="font-mono-chem text-slate-900">pH = −log [H<sup>+</sup>]</div>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-sky-200 space-y-1">
              <div class="font-extrabold text-indigo-900">c) Basa Kuat (valensi = b):</div>
              <div class="font-mono-chem text-slate-900">[OH<sup>-</sup>] = M<sub>b</sub> × b</div>
              <div class="font-mono-chem text-slate-900">pOH = −log [OH<sup>-</sup>] → pH = 14 − pOH</div>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-sky-200 space-y-1">
              <div class="font-extrabold text-teal-900">d) Basa Lemah (tetapan K<sub>b</sub>):</div>
              <div class="font-mono-chem text-slate-900">[OH<sup>-</sup>] = √(K<sub>b</sub> × M<sub>b</sub>) = M<sub>b</sub> × α</div>
              <div class="font-mono-chem text-slate-900">pOH = −log [OH<sup>-</sup>] → pH = 14 − pOH</div>
            </div>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-slate-900 text-base mb-2">3. Contoh Penerapan Singkat</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
              <div class="font-extrabold text-slate-900 mb-1">Contoh 1: Larutan H<sub>2</sub>SO<sub>4</sub> 0,005 M</div>
              <p class="text-slate-700">H<sub>2</sub>SO<sub>4</sub> adalah asam kuat valensi 2 (a = 2):</p>
              <div class="font-mono-chem mt-1 text-slate-900">[H<sup>+</sup>] = 0,005 × 2 = 0,01 = 10<sup>-2</sup> M → <b>pH = 2</b></div>
            </div>
            <div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
              <div class="font-extrabold text-slate-900 mb-1">Contoh 2: Larutan CH<sub>3</sub>COOH 0,1 M (K<sub>a</sub> = 10<sup>-5</sup>)</div>
              <p class="text-slate-700">CH<sub>3</sub>COOH adalah asam lemah:</p>
              <div class="font-mono-chem mt-1 text-slate-900">[H<sup>+</sup>] = √(10<sup>-5</sup> × 0,1) = √(10<sup>-6</sup>) = 10<sup>-3</sup> M → <b>pH = 3</b></div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (currentChapter.id === 'buffer') {
    chapterBody = `
      <div class="space-y-6">
        <div class="bg-purple-50 border border-purple-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-purple-950 text-lg mb-2">1. Empat Jenis Garam & Reaksi Hidrolisis</h3>
          <p class="text-slate-700 mb-3">
            <b>Hidrolisis garam</b> adalah reaksi penguraian ion garam (kation atau anion yang berasal dari asam/basa lemah) oleh molekul air sehingga menghasilkan ion H<sup>+</sup> atau OH<sup>-</sup>. Ion dari asam/basa kuat tidak terhidrolisis.
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm mb-3">
            <div class="bg-white rounded-xl p-3.5 border border-purple-200">
              <div class="font-extrabold text-slate-900">1) Asam Kuat + Basa Kuat (contoh: NaCl)</div>
              <p class="text-slate-700 mt-1">Tidak terhidrolisis → Larutan <b>Netral (pH = 7)</b>.</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-purple-200">
              <div class="font-extrabold text-rose-800">2) Asam Kuat + Basa Lemah (contoh: NH<sub>4</sub>Cl)</div>
              <p class="text-slate-700 mt-1">Hidrolisis parsial kation (NH<sub>4</sub><sup>+</sup>) → Larutan <b>Asam (pH &lt; 7)</b>. Rumus: <span class="font-mono-chem">[H<sup>+</sup>] = √((K<sub>w</sub>/K<sub>b</sub>) × [Garam])</span>.</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-purple-200">
              <div class="font-extrabold text-indigo-900">3) Asam Lemah + Basa Kuat (contoh: CH<sub>3</sub>COONa)</div>
              <p class="text-slate-700 mt-1">Hidrolisis parsial anion (CH<sub>3</sub>COO<sup>-</sup>) → Larutan <b>Basa (pH &gt; 7)</b>. Rumus: <span class="font-mono-chem">[OH<sup>-</sup>] = √((K<sub>w</sub>/K<sub>a</sub>) × [Garam])</span>.</p>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-purple-200">
              <div class="font-extrabold text-amber-900">4) Asam Lemah + Basa Lemah (contoh: CH<sub>3</sub>COONH<sub>4</sub>)</div>
              <p class="text-slate-700 mt-1">Hidrolisis total (kation & anion bereaksi dengan air) → pH bergantung perbandingan K<sub>a</sub> dan K<sub>b</sub> (<span class="font-mono-chem">[H<sup>+</sup>] = √(K<sub>w</sub> × K<sub>a</sub> / K<sub>b</sub>)</span>).</p>
            </div>
          </div>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-purple-100 text-slate-900">
            <div>Reaksi hidrolisis garam gunung berapi: CH<sub>3</sub>COO<sup>-</sup>(aq) + H<sub>2</sub>O(l) ⇌ CH<sub>3</sub>COOH(aq) + OH<sup>-</sup>(aq)</div>
          </div>
        </div>

        <div class="bg-teal-50 border border-teal-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-teal-950 text-lg mb-2">2. Larutan Penyangga (Buffer) & Cara Kerjanya</h3>
          <p class="text-slate-700 mb-3">
            <b>Larutan penyangga (buffer)</b> mampu mempertahankan pH tetap relatif konstan ketika ditambah sedikit asam kuat, sedikit basa kuat, atau diencerkan. Di dalam tubuh manusia, sistem penyangga karbonat (H<sub>2</sub>CO<sub>3</sub> / HCO<sub>3</sub><sup>-</sup>) menjaga pH darah tetap stabil di sekitar 7,35–7,45.
          </p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm mb-3">
            <div class="bg-white rounded-xl p-3.5 border border-teal-200 space-y-1">
              <div class="font-extrabold text-teal-900">Buffer Asam (Asam Lemah + Basa Konjugasinya)</div>
              <p class="text-slate-700">Contoh: campuran <b>CH<sub>3</sub>COOH + CH<sub>3</sub>COONa</b>.</p>
              <div class="font-mono-chem text-slate-900 pt-1">[H<sup>+</sup>] = K<sub>a</sub> × (mol asam lemah / mol basa konjugasi)</div>
            </div>
            <div class="bg-white rounded-xl p-3.5 border border-teal-200 space-y-1">
              <div class="font-extrabold text-teal-900">Buffer Basa (Basa Lemah + Asam Konjugasinya)</div>
              <p class="text-slate-700">Contoh: campuran <b>NH<sub>3</sub> + NH<sub>4</sub>Cl</b>.</p>
              <div class="font-mono-chem text-slate-900 pt-1">[OH<sup>-</sup>] = K<sub>b</sub> × (mol basa lemah / mol asam konjugasi)</div>
            </div>
          </div>
          <div class="bg-white rounded-xl p-3.5 border border-teal-200 text-xs sm:text-sm text-slate-700 space-y-1">
            <div class="font-extrabold text-teal-950">Bagaimana Buffer Menahan Perubahan pH?</div>
            <div>• Jika ditambah <b>sedikit asam (H<sup>+</sup>)</b>: ion H<sup>+</sup> akan ditangkap oleh basa konjugasi (CH<sub>3</sub>COO<sup>-</sup> + H<sup>+</sup> → CH<sub>3</sub>COOH), sehingga [H<sup>+</sup>] bebas tidak melonjak.</div>
            <div>• Jika ditambah <b>sedikit basa (OH<sup>-</sup>)</b>: ion OH<sup>-</sup> akan dinetralkan oleh asam lemah (CH<sub>3</sub>COOH + OH<sup>-</sup> → CH<sub>3</sub>COO<sup>-</sup> + H<sub>2</sub>O), sehingga pH tetap stabil.</div>
          </div>
        </div>
      </div>
    `;
  } else {
    chapterBody = `
      <div class="space-y-6">
        <div class="bg-orange-50 border border-orange-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-orange-950 text-lg mb-2">1. Mekanisme Reaksi Dua Tahap di Gunung Berapi Mini</h3>
          <p class="text-slate-700 mb-3">
            Erupsi gunung berapi mini merupakan kombinasi <b>reaksi penetralan asam–basa</b> dan <b>reaksi penguraian (dekomposisi)</b> yang berlangsung sangat cepat pada suhu ruang:
          </p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-orange-100 text-slate-900 space-y-1.5 mb-3">
            <div>Tahap 1 (Pertukaran Proton): CH<sub>3</sub>COOH(aq) + NaHCO<sub>3</sub>(s) → CH<sub>3</sub>COONa(aq) + H<sub>2</sub>CO<sub>3</sub>(aq)</div>
            <div>Tahap 2 (Penguraian Asam Karbonat): H<sub>2</sub>CO<sub>3</sub>(aq) → H<sub>2</sub>O(l) + CO<sub>2</sub>(g)↑</div>
            <div class="text-rose-700">Reaksi Total: CH<sub>3</sub>COOH(aq) + NaHCO<sub>3</sub>(s) → CH<sub>3</sub>COONa(aq) + H<sub>2</sub>O(l) + CO<sub>2</sub>(g)↑</div>
          </div>
          <p class="text-sm text-slate-700">
            Asam karbonat (H<sub>2</sub>CO<sub>3</sub>) yang terbentuk pada tahap pertama bersifat tidak stabil sehingga langsung terurai menjadi air dan gelembung gas karbon dioksida (CO<sub>2</sub>) yang mendorong busa keluar dari kawah.
          </p>
        </div>

        <div class="bg-white border border-slate-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-slate-900 text-lg mb-2">2. Tiga Kemungkinan Kondisi Akhir & Sifat pH Larutan</h3>
          <p class="text-slate-700 mb-3">
            Karena koefisien reaksi CH<sub>3</sub>COOH dan NaHCO<sub>3</sub> adalah <b>1 : 1</b>, perbandingan mol mula-mula kedua pereaksi menentukan zat mana yang habis (<b>pereaksi pembatas</b>) serta sifat pH larutan akhir:
          </p>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div class="bg-indigo-50/80 rounded-xl p-3.5 border border-indigo-200">
              <div class="font-extrabold text-indigo-950 mb-1">Kasus A: Takaran Pas (mol sama)</div>
              <p class="text-slate-700">Kedua pereaksi tepat habis bereaksi. Larutan hanya berisi garam <b>CH<sub>3</sub>COONa</b> yang mengalami hidrolisis parsial sehingga larutan bersifat <b>basa (pH ≈ 8,5–9,0)</b>.</p>
            </div>
            <div class="bg-rose-50/80 rounded-xl p-3.5 border border-rose-200">
              <div class="font-extrabold text-rose-950 mb-1">Kasus B: Cuka Berlebih</div>
              <p class="text-slate-700">Soda kue habis bereaksi dan tersisa asam lemah <b>CH<sub>3</sub>COOH</b> bersama garam <b>CH<sub>3</sub>COONa</b>. Terbentuk <b>larutan penyangga (buffer) asam</b> dengan <b>pH &lt; 7</b>.</p>
            </div>
            <div class="bg-amber-50/80 rounded-xl p-3.5 border border-amber-200">
              <div class="font-extrabold text-amber-950 mb-1">Kasus C: Soda Kue Berlebih</div>
              <p class="text-slate-700">Cuka habis lebih dulu (menjadi pereaksi pembatas), sehingga volume gas CO<sub>2</sub> dibatasi oleh mol cuka. Sisa ion <b>HCO<sub>3</sub><sup>-</sup></b> membuat larutan bersifat <b>basa (pH &gt; 8)</b>.</p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="space-y-6">
      <div class="relative overflow-hidden bg-gradient-to-r from-rose-400 via-amber-300 to-orange-300 text-slate-900 rounded-3xl p-6 sm:p-7 shadow-md border border-amber-200/90">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div>
            <span class="inline-block text-xs font-extrabold uppercase tracking-wider bg-white/75 text-rose-800 px-3 py-1 rounded-full mb-2 border border-white/80">
              ✨ Selamat Datang di Lab Maya SMA
            </span>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Eksplorasi Asam–Basa & Gunung Berapi Mini
            </h1>
            <p class="text-slate-800 text-sm sm:text-base mt-1.5 max-w-2xl font-medium">
              Pelajari konsep asam–basa tingkat SMA secara lengkap dan runtut, lalu uji langsung melalui simulasi stoikiometri reaksi cuka dan soda kue.
            </p>
          </div>
          <div class="flex items-center gap-3 shrink-0">
            <div class="hidden sm:flex w-14 h-14 rounded-2xl bg-white/75 backdrop-blur items-center justify-center text-3xl float-slow border border-white/90 shadow-xs">
              ⚗️
            </div>
            <button type="button" onclick="openChapter('teori')" class="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm shadow-md cursor-pointer transition">
              Mulai dari Bab 1 →
            </button>
          </div>
        </div>
      </div>

      <div id="chapter-content-anchor" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        ${THEORY_CHAPTERS.map((ch, idx) => {
          const active = ch.id === currentChapter.id;
          return `
            <button type="button" onclick="openChapter('${ch.id}')" class="text-left p-4 rounded-2xl border transition cursor-pointer ${
              active
                ? 'bg-slate-900 text-white border-slate-900 shadow-md -translate-y-0.5'
                : 'glass-card text-slate-800 border-amber-200/80 hover:border-rose-400 hover:shadow-sm'
            }">
              <div class="text-xs font-extrabold ${active ? 'text-amber-300' : 'text-rose-600'}">BAB ${idx + 1}</div>
              <div class="font-extrabold text-sm mt-0.5">${ch.title.replace(/^Bab \d+:\s*/, '')}</div>
              <div class="text-xs mt-1 ${active ? 'text-slate-300' : 'text-slate-600'}">${ch.subtitle}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="glass-card rounded-3xl border border-amber-200/80 p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-100">
          <div>
            <div class="text-xs font-extrabold uppercase text-rose-600">${currentChapter.subtitle}</div>
            <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900">${currentChapter.title}</h2>
          </div>
          <button type="button" onclick="speakNarration('${currentChapter.narration.replace(/'/g, "\\'")}', true)" class="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-200 cursor-pointer">
            🔊 Bacakan Bab Ini
          </button>
        </div>

        ${chapterBody}

        <div class="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          ${
            nextChapter
              ? `<button type="button" onclick="openChapter('${nextChapter.id}')" class="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm cursor-pointer">
                  Lanjut ke ${nextChapter.title} →
                </button>`
              : `<button type="button" onclick="switchTab('simulasi')" class="px-5 py-3 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
                  Lanjut ke Lab Gunung Berapi →
                </button>`
          }
        </div>
      </div>
    </div>
  `;
}

function openChapter(chapterId) {
  playPip();
  state.activeTheorySection = chapterId;
  renderApp();
  const target = THEORY_CHAPTERS.find(c => c.id === chapterId);
  const anchor = document.getElementById('chapter-content-anchor');
  if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (target) speakNarration(target.narration);
}

// =========================================================================
// 6. RENDER TAB 2: SIMULASI LAB GUNUNG BERAPI MINI & TABEL M-R-S
// =========================================================================
function renderVolcanoIllustration(s, reacted) {
  const foamScale = reacted ? Math.max(0.8, Math.min(1.38, 0.8 + s.foamIntensity / 125)) : 0.25;
  const bubbleCount = reacted ? Math.max(7, Math.min(14, Math.round(s.foamIntensity / 8) + 4)) : 0;

  const bubblesHtml = Array.from({ length: bubbleCount }).map((_, i) => {
    const cx = 152 + ((i * 11) % 37);
    const cy = 79 - (i % 3) * 2;
    const delay = (i * 0.14).toFixed(2);
    const r = 5.0 + (i % 4) * 1.6;
    return `
      <g class="co2-bubble" style="transform-box: fill-box; transform-origin: center; animation-delay:${delay}s">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" stroke="#ea580c" stroke-width="2.2" />
        <circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${Math.max(1.5, r * 0.28)}" fill="#ffedd5" />
      </g>
    `;
  }).join('');

  return `
    <div class="relative bg-gradient-to-b from-sky-100 via-amber-50/70 to-orange-100/70 text-slate-900 rounded-3xl p-4 sm:p-5 min-h-[300px] flex flex-col items-center justify-between overflow-hidden border border-amber-200/90 shadow-inner">
      <div class="w-full flex items-center justify-between text-xs font-extrabold z-10">
        <span class="px-3 py-1 rounded-full ${reacted ? 'bg-rose-600 text-white' : 'bg-white/90 text-slate-700 border border-slate-200'}">
          ${reacted ? `🌋 Erupsi Berlangsung • Busa ${s.foamIntensity}%` : '⛰️ Siap Direaksikan'}
        </span>
        <span class="px-3 py-1 rounded-full bg-white/90 text-slate-700 border border-slate-200 font-mono-chem">
          CO<sub>2</sub>: ${reacted ? s.volCo2StpL.toFixed(2) + ' L' : '0.00 L'}
        </span>
      </div>

      <svg viewBox="0 0 340 220" class="w-full max-w-[360px] h-[205px] sm:h-[225px] my-1 overflow-visible ${reacted ? 'volcano-erupt' : ''}" role="img" aria-label="Ilustrasi Gunung Berapi Mini">
        <defs>
          <linearGradient id="mountainGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#92400e" />
            <stop offset="65%" stop-color="#78350f" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
          <linearGradient id="foamGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="55%" stop-color="#fed7aa" />
            <stop offset="100%" stop-color="#fb7185" />
          </linearGradient>
        </defs>

        <ellipse cx="62" cy="42" rx="28" ry="11" fill="#ffffff" opacity="0.85" />
        <ellipse cx="278" cy="48" rx="32" ry="12" fill="#ffffff" opacity="0.85" />

        <g transform="translate(170, 96) scale(${foamScale}) translate(-170, -96)" opacity="${reacted ? '1' : '0.18'}">
          <path d="M138,76 C138,56 156,48 170,56 C184,48 202,56 202,76 C216,80 222,96 210,112 C198,126 184,112 178,128 C170,144 156,130 152,114 C138,118 124,104 138,76 Z" fill="url(#foamGrad)" stroke="#f97316" stroke-width="2.4" />
          <circle cx="152" cy="68" r="7.5" fill="#ffffff" stroke="#fb923c" stroke-width="1.6" />
          <circle cx="188" cy="66" r="8" fill="#ffffff" stroke="#fb923c" stroke-width="1.6" />
          <circle cx="170" cy="82" r="6.5" fill="#fff7ed" stroke="#fb923c" stroke-width="1.5" />
          <circle cx="144" cy="94" r="6" fill="#ffffff" stroke="#fb923c" stroke-width="1.5" />
          <circle cx="196" cy="96" r="6.5" fill="#ffffff" stroke="#fb923c" stroke-width="1.5" />
        </g>

        <path d="M35,192 L138,78 L202,78 L305,192 Z" fill="url(#mountainGrad)" stroke="#451a03" stroke-width="3" stroke-linejoin="round" />

        ${bubblesHtml}

        <ellipse cx="170" cy="78" rx="32" ry="9" fill="#292524" stroke="#f59e0b" stroke-width="2.2" />
        <ellipse cx="170" cy="78" rx="24" ry="6" fill="${reacted ? '#fed7aa' : '#1c1917'}" />
        ${
          reacted
            ? `<g transform="translate(212, 34)">
                <rect x="0" y="0" width="68" height="24" rx="12" fill="#fff7ed" stroke="#ea580c" stroke-width="1.8" />
                <text x="34" y="16" text-anchor="middle" font-size="11" font-weight="800" fill="#c2410c">Gas CO<tspan dy="3" font-size="8.5">2</tspan><tspan dy="-3"> ↑</tspan></text>
              </g>`
            : ''
        }

        <rect x="18" y="190" width="304" height="14" rx="7" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.5" />
      </svg>

      ${
        reacted
          ? `<div class="w-full bg-white/95 rounded-2xl px-4 py-2.5 border border-amber-200 text-center shadow-xs">
              <div class="text-xs sm:text-sm font-extrabold text-rose-700">
                Gas CO<sub>2</sub> (STP): ${s.volCo2StpL.toFixed(2)} L (${s.molCo2.toFixed(4)} mol)
              </div>
              <div class="text-xs text-slate-700 mt-0.5">
                Perkiraan pH Akhir: <span class="font-mono-chem font-bold text-slate-900">${s.phEstimate.toFixed(2)}</span> • ${s.solutionType}
              </div>
            </div>`
          : `<p class="text-xs text-slate-700 text-center font-medium bg-white/80 px-3.5 py-2 rounded-xl border border-amber-200/80">
              Tekan <b>"Reaksikan Sekarang!"</b> untuk melihat erupsi gunung berapi, gelembung CO<sub>2</sub>, dan perubahan larutan.
            </p>`
      }
    </div>
  `;
}

function renderMrsTable(s, reacted) {
  const isExact = Math.abs(s.molAcid - s.molSoda) < 0.0005;
  const limitingText = isExact
    ? 'Keduanya tepat habis bereaksi (ekivalen)'
    : s.limitingIsAcid
    ? 'Pereaksi Pembatas: CH₃COOH (habis)'
    : 'Pereaksi Pembatas: NaHCO₃ (habis)';

  return `
    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span class="text-xs font-extrabold uppercase text-slate-700">Tabel Stoikiometri M–R–S (dalam mol)</span>
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
          ${limitingText}
        </span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs sm:text-sm border-collapse bg-white rounded-xl overflow-hidden border border-slate-200">
          <thead>
            <tr class="bg-slate-900 text-white">
              <th class="py-2 px-3 text-left font-extrabold">Tahap</th>
              <th class="py-2 px-3 text-center font-mono-chem">CH<sub>3</sub>COOH</th>
              <th class="py-2 px-3 text-center font-mono-chem">NaHCO<sub>3</sub></th>
              <th class="py-2 px-3 text-center font-mono-chem">CH<sub>3</sub>COONa</th>
              <th class="py-2 px-3 text-center font-mono-chem">CO<sub>2</sub>(g)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 font-mono-chem">
            <tr>
              <td class="py-2 px-3 font-sans font-extrabold text-slate-700">Mula-Mula (M)</td>
              <td class="py-2 px-3 text-center text-rose-700">${s.molAcid.toFixed(4)}</td>
              <td class="py-2 px-3 text-center text-amber-700">${s.molSoda.toFixed(4)}</td>
              <td class="py-2 px-3 text-center text-slate-400">0,0000</td>
              <td class="py-2 px-3 text-center text-slate-400">0,0000</td>
            </tr>
            <tr class="bg-amber-50/50">
              <td class="py-2 px-3 font-sans font-extrabold text-amber-900">Reaksi (R)</td>
              <td class="py-2 px-3 text-center text-rose-700">${reacted ? '−' + s.molReacted.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center text-amber-700">${reacted ? '−' + s.molReacted.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center text-emerald-700">${reacted ? '+' + s.molSalt.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center text-emerald-700">${reacted ? '+' + s.molCo2.toFixed(4) : '—'}</td>
            </tr>
            <tr class="bg-emerald-50/60 font-extrabold">
              <td class="py-2 px-3 font-sans font-extrabold text-emerald-950">Sisa / Akhir (S)</td>
              <td class="py-2 px-3 text-center ${reacted && s.remAcid > 0.0001 ? 'text-rose-800 underline' : 'text-slate-700'}">${reacted ? s.remAcid.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center ${reacted && s.remSoda > 0.0001 ? 'text-amber-800 underline' : 'text-slate-700'}">${reacted ? s.remSoda.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center text-emerald-800">${reacted ? s.molSalt.toFixed(4) : '—'}</td>
              <td class="py-2 px-3 text-center text-emerald-800">${reacted ? s.molCo2.toFixed(4) : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCalculationSteps(s) {
  const volMl = Number(state.sim.vinegarVolumeMl);
  const volL = s.volL;
  const molar = Number(state.sim.vinegarMolarity).toFixed(2);
  const mass = Number(state.sim.sodaMassGram).toFixed(1);
  const limitingName = s.limitingIsAcid ? 'CH₃COOH' : 'NaHCO₃';
  const excessName = s.limitingIsAcid ? 'NaHCO₃' : 'CH₃COOH';
  const excessMol = s.limitingIsAcid ? s.remSoda : s.remAcid;
  const isExact = Math.abs(s.molAcid - s.molSoda) < 0.0005;

  return `
    <div class="mt-5 bg-emerald-50/90 border border-emerald-300 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
        <div>
          <span class="text-xs font-extrabold uppercase tracking-wide text-emerald-700">Panduan Perhitungan Lengkap</span>
          <h3 class="text-base sm:text-lg font-extrabold text-slate-900">Cara Menghitung Stoikiometri & pH Larutan Akhir</h3>
        </div>
        <span class="text-xs font-extrabold px-3.5 py-1.5 rounded-full bg-emerald-700 text-white shadow-2xs">
          Hasil Akhir: pH = ${s.phEstimate.toFixed(2)}
        </span>
      </div>

      <div class="bg-white rounded-2xl p-4 border border-emerald-200/80 space-y-2">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">1</span>
          <div class="font-extrabold text-emerald-950 text-sm">Hitung Mol Mula-Mula Kedua Pereaksi</div>
        </div>
        <div class="pl-8 space-y-2 text-xs sm:text-sm text-slate-800">
          <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
            <div class="font-bold text-rose-800">a) Mol Cuka (CH<sub>3</sub>COOH):</div>
            <div class="font-mono-chem text-xs mt-0.5">
              mol CH<sub>3</sub>COOH = M × V = ${molar} M × (${volMl} mL / 1000) = ${molar} × ${volL.toFixed(4)} L = <span class="text-rose-700 underline">${s.molAcid.toFixed(4)} mol</span>
            </div>
          </div>
          <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
            <div class="font-bold text-amber-800">b) Mol Soda Kue (NaHCO<sub>3</sub>) — diketahui M<sub>r</sub> = 84 g/mol:</div>
            <div class="font-mono-chem text-xs mt-0.5">
              mol NaHCO<sub>3</sub> = massa / M<sub>r</sub> = ${mass} gram / 84 g/mol = <span class="text-amber-700 underline">${s.molSoda.toFixed(4)} mol</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 border border-emerald-200/80 space-y-2">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">2</span>
          <div class="font-extrabold text-emerald-950 text-sm">Tentukan Pereaksi Pembatas & Zat yang Bersisa</div>
        </div>
        <div class="pl-8 space-y-1.5 text-xs sm:text-sm text-slate-800">
          <p>
            Persamaan setara: <span class="font-mono-chem">1 CH<sub>3</sub>COOH + 1 NaHCO<sub>3</sub> → 1 CH<sub>3</sub>COONa + 1 H<sub>2</sub>O + 1 CO<sub>2</sub></span> (perbandingan koefisien <b>1 : 1</b>).
          </p>
          <div class="bg-amber-50/80 rounded-xl p-2.5 border border-amber-200 text-xs space-y-1">
            ${
              isExact
                ? `<div>• Mol CH<sub>3</sub>COOH (${s.molAcid.toFixed(4)} mol) = mol NaHCO<sub>3</sub> (${s.molSoda.toFixed(4)} mol), sehingga <b>keduanya tepat habis bereaksi</b> (mol bereaksi = <b>${s.molReacted.toFixed(4)} mol</b>).</div>`
                : `<div>• Karena perbandingan koefisien 1 : 1, bandingkan mol awal: <span class="font-mono-chem">${s.molAcid.toFixed(4)} mol</span> vs <span class="font-mono-chem">${s.molSoda.toFixed(4)} mol</span>.</div>
                   <div>• Mol yang lebih kecil adalah <b>${limitingName}</b> → <b>${limitingName} sebagai pereaksi pembatas</b> (habis bereaksi sebanyak <span class="font-mono-chem font-bold">${s.molReacted.toFixed(4)} mol</span>).</div>
                   <div>• Zat bersisa: <b>${excessName}</b> = ${Math.max(s.molAcid, s.molSoda).toFixed(4)} − ${s.molReacted.toFixed(4)} = <span class="font-mono-chem font-bold">${excessMol.toFixed(4)} mol</span>.</div>`
            }
          </div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 border border-emerald-200/80 space-y-2">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">3</span>
          <div class="font-extrabold text-emerald-950 text-sm">Hitung Mol & Volume Gas CO<sub>2</sub> (Kondisi STP: 0°C, 1 atm)</div>
        </div>
        <div class="pl-8 space-y-1.5 text-xs sm:text-sm text-slate-800">
          <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 font-mono-chem text-xs space-y-1">
            <div>• mol CO<sub>2</sub> = (koefisien CO<sub>2</sub> / koefisien pembatas) × mol bereaksi = (1 / 1) × ${s.molReacted.toFixed(4)} = <b>${s.molCo2.toFixed(4)} mol</b></div>
            <div>• Volume CO<sub>2</sub> (STP) = mol CO<sub>2</sub> × 22,4 L/mol = ${s.molCo2.toFixed(4)} × 22,4 = <span class="text-emerald-700 underline">${s.volCo2StpL.toFixed(2)} Liter</span></div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 border border-emerald-200/80 space-y-2">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">4</span>
          <div class="font-extrabold text-emerald-950 text-sm">
            Hitung pH Larutan Akhir (${s.solutionType})
          </div>
        </div>
        <div class="pl-8 space-y-1.5">
          ${s.phCalcSteps.map((step, i) => `
            <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 text-xs sm:text-sm text-slate-800 leading-relaxed">
              <span class="font-extrabold text-emerald-800">Tahap 4.${i + 1}:</span> ${step}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderSimulationView() {
  const s = calculateStoichiometry();
  const reacted = state.sim.reacted;

  return `
    <div class="space-y-6">
      <div class="glass-card rounded-3xl border border-amber-200/80 p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <span class="text-xs font-extrabold text-orange-600 uppercase">Eksperimen Virtual & Stoikiometri</span>
            <h1 class="text-2xl font-extrabold text-slate-900 mt-0.5">Lab Gunung Berapi Mini</h1>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="applySimPreset('balanced')" class="px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 cursor-pointer">
              ⚖️ Takaran Pas (Ekivalen)
            </button>
            <button type="button" onclick="applySimPreset('excess_acid')" class="px-3 py-2 rounded-xl text-xs font-extrabold bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 cursor-pointer">
              🍋 Cuka Berlebih (Buffer)
            </button>
            <button type="button" onclick="applySimPreset('excess_soda')" class="px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 cursor-pointer">
              🧂 Soda Kue Berlebih
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div class="text-xs font-extrabold uppercase text-slate-500">Atur Takaran Pereaksi</div>

            <div>
              <div class="flex justify-between text-xs font-bold mb-1">
                <span>Volume Cuka (CH<sub>3</sub>COOH)</span>
                <span class="font-mono-chem text-rose-700">${state.sim.vinegarVolumeMl} mL</span>
              </div>
              <input type="range" min="10" max="150" step="2.5" value="${state.sim.vinegarVolumeMl}" oninput="updateSimParam('vinegarVolumeMl', this.value)" class="w-full accent-rose-600 cursor-pointer" />
            </div>

            <div>
              <div class="flex justify-between text-xs font-bold mb-1">
                <span>Konsentrasi Cuka (Molaritas)</span>
                <span class="font-mono-chem text-rose-700">${Number(state.sim.vinegarMolarity).toFixed(2)} M</span>
              </div>
              <input type="range" min="0.1" max="1.5" step="0.05" value="${state.sim.vinegarMolarity}" oninput="updateSimParam('vinegarMolarity', this.value)" class="w-full accent-rose-600 cursor-pointer" />
            </div>

            <div>
              <div class="flex justify-between text-xs font-bold mb-1">
                <span>Massa Soda Kue (NaHCO<sub>3</sub>)</span>
                <span class="font-mono-chem text-amber-700">${Number(state.sim.sodaMassGram).toFixed(1)} gram</span>
              </div>
              <input type="range" min="0.5" max="8.4" step="0.1" value="${state.sim.sodaMassGram}" oninput="updateSimParam('sodaMassGram', this.value)" class="w-full accent-amber-600 cursor-pointer" />
            </div>

            <div class="flex flex-wrap gap-2.5 pt-2">
              <button type="button" onclick="triggerEruption()" class="flex-1 px-4 py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-500 hover:to-orange-500 text-white font-extrabold text-sm shadow-md cursor-pointer transition">
                🌋 Reaksikan Sekarang!
              </button>
              <button type="button" onclick="resetEruption()" class="px-4 py-3.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer">
                🔄 Reset
              </button>
            </div>
          </div>

          <div class="lg:col-span-7 space-y-4">
            ${renderVolcanoIllustration(s, reacted)}
            ${renderMrsTable(s, reacted)}
          </div>
        </div>

        ${reacted ? renderCalculationSteps(s) : ''}

        <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
          <button type="button" onclick="switchTab('ph')" class="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-sm cursor-pointer transition">
            Selanjutnya: Cek pH & Warna Indikator →
          </button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 7. RENDER TAB 3: CEK pH & WARNA INDIKATOR
// =========================================================================
function getPhVisualSpec(ph) {
  const clampedPh = Math.max(0, Math.min(14, ph));

  if (clampedPh < 6.95) {
    const isStrong = clampedPh < 3.0;
    return {
      zoneTitle: isStrong ? 'Asam Kuat (pH < 3)' : 'Asam (pH < 7)',
      zoneBadge: 'bg-rose-100 text-rose-900 border-rose-300',
      ionInfo: '[H⁺] > [OH⁻] • Semakin kecil pH, semakin banyak ion H⁺',
      dailyExamples: isStrong ? 'Asam lambung / HCl encer (pH ≈ 1–2)' : 'Cuka dapur (pH ≈ 2,5–4,7), air jeruk (pH ≈ 2–3)',
      liquidHex: isStrong ? '#dc2626' : '#f97316',
      liquidLabel: isStrong ? 'Merah Asam Kuat' : 'Jingga Asam',
      litmusRedHex: '#ef4444',
      litmusBlueHex: '#ef4444',
      litmusNote: 'Lakmus biru berubah jadi merah; lakmus merah tetap merah.'
    };
  }

  if (clampedPh > 7.05) {
    const isStrong = clampedPh > 11.5;
    return {
      zoneTitle: isStrong ? 'Basa Kuat (pH > 11,5)' : 'Basa (pH > 7)',
      zoneBadge: 'bg-indigo-100 text-indigo-950 border-indigo-300',
      ionInfo: '[OH⁻] > [H⁺] • Semakin besar pH, semakin banyak ion OH⁻',
      dailyExamples: isStrong ? 'Larutan NaOH / pembersih kuat (pH ≈ 12–13)' : 'Sabun / soda kue / amonia encer (pH ≈ 8–11)',
      liquidHex: isStrong ? '#6d28d9' : '#2563eb',
      liquidLabel: isStrong ? 'Ungu Basa Kuat' : 'Biru Basa',
      litmusRedHex: '#2563eb',
      litmusBlueHex: '#2563eb',
      litmusNote: 'Lakmus merah berubah jadi biru; lakmus biru tetap biru.'
    };
  }

  return {
    zoneTitle: 'Netral (pH = 7,00)',
    zoneBadge: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    ionInfo: '[H⁺] = [OH⁻] = 1,0 × 10⁻⁷ M (seimbang)',
    dailyExamples: 'Air murni / akuades (pH ≈ 7,0)',
    liquidHex: '#22c55e',
    liquidLabel: 'Hijau Netral',
    litmusRedHex: '#ef4444',
    litmusBlueHex: '#2563eb',
    litmusNote: 'Lakmus merah tetap merah dan lakmus biru tetap biru.'
  };
}

function renderPhVisualGuide(ph) {
  const clampedPh = Math.max(0, Math.min(14, ph));
  const spec = getPhVisualSpec(clampedPh);
  const liquidHeight = Math.round(38 + (clampedPh / 14) * 44);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
      <div class="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-between shadow-2xs">
        <div class="w-full flex items-center justify-between gap-2 mb-2">
          <span class="text-xs font-extrabold uppercase text-slate-500">Ilustrasi Larutan & Lakmus</span>
          <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${spec.zoneBadge}">${spec.zoneTitle}</span>
        </div>

        <svg viewBox="0 0 260 158" class="w-full max-w-[270px] h-[150px]" role="img" aria-label="Ilustrasi tabung reaksi dan kertas lakmus">
          <rect x="44" y="20" width="54" height="112" rx="26" fill="#f8fafc" stroke="#475569" stroke-width="2.5" />
          <clipPath id="tubeClip">
            <rect x="46.5" y="22.5" width="49" height="107" rx="23.5" />
          </clipPath>
          <g clip-path="url(#tubeClip)">
            <rect x="44" y="${130 - liquidHeight}" width="54" height="${liquidHeight + 4}" fill="${spec.liquidHex}" opacity="0.86" />
            <circle cx="62" cy="${118 - Math.min(44, liquidHeight * 0.5)}" r="3.5" fill="#ffffff" opacity="0.72" />
            <circle cx="80" cy="${110 - Math.min(34, liquidHeight * 0.4)}" r="2.5" fill="#ffffff" opacity="0.72" />
          </g>
          <text x="71" y="146" text-anchor="middle" font-size="10" font-weight="800" fill="#334155">${spec.liquidLabel}</text>

          <rect x="134" y="26" width="24" height="84" rx="5" fill="#ef4444" stroke="#b91c1c" stroke-width="1.2" />
          <rect x="134" y="66" width="24" height="44" rx="5" fill="${spec.litmusRedHex}" />
          <text x="146" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="#334155">Lakmus</text>
          <text x="146" y="142" text-anchor="middle" font-size="10" font-weight="700" fill="#dc2626">Merah</text>

          <rect x="186" y="26" width="24" height="84" rx="5" fill="#2563eb" stroke="#1d4ed8" stroke-width="1.2" />
          <rect x="186" y="66" width="24" height="44" rx="5" fill="${spec.litmusBlueHex}" />
          <text x="198" y="128" text-anchor="middle" font-size="10" font-weight="700" fill="#334155">Lakmus</text>
          <text x="198" y="142" text-anchor="middle" font-size="10" font-weight="700" fill="#2563eb">Biru</text>
        </svg>

        <div class="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 text-center font-semibold space-y-0.5">
          <div>${spec.ionInfo}</div>
          <div class="text-[11px] text-slate-500">${spec.litmusNote}</div>
        </div>
      </div>

      <div class="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between shadow-2xs space-y-3">
        <div>
          <div class="text-xs font-extrabold uppercase text-slate-500 mb-2">Panduan Cepat Membaca Skala pH</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div class="p-3 rounded-xl bg-rose-50 border border-rose-200">
              <div class="flex items-center gap-1.5 font-extrabold text-rose-800">
                <span class="w-3 h-3 rounded-full bg-rose-600 inline-block"></span>
                <span>Asam (pH &lt; 7)</span>
              </div>
              <p class="text-slate-700 mt-1 leading-snug">Kadar ion H<sup>+</sup> lebih banyak. Lakmus biru berubah menjadi merah.</p>
            </div>
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div class="flex items-center gap-1.5 font-extrabold text-emerald-800">
                <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
                <span>Netral (pH = 7)</span>
              </div>
              <p class="text-slate-700 mt-1 leading-snug">Jumlah ion H<sup>+</sup> dan OH<sup>-</sup> seimbang; lakmus tidak berubah warna.</p>
            </div>
            <div class="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
              <div class="flex items-center gap-1.5 font-extrabold text-indigo-950">
                <span class="w-3 h-3 rounded-full bg-indigo-600 inline-block"></span>
                <span>Basa (pH &gt; 7)</span>
              </div>
              <p class="text-slate-700 mt-1 leading-snug">Kadar ion OH<sup>-</sup> lebih banyak. Lakmus merah berubah menjadi biru.</p>
            </div>
          </div>
        </div>

        <div class="bg-amber-50/80 border border-amber-200 rounded-xl p-3 text-xs text-slate-800">
          <span class="font-extrabold text-amber-950">Contoh di Sekitar Kita:</span> ${spec.dailyExamples}.
        </div>
      </div>
    </div>
  `;
}

function renderPhView() {
  const sample = PH_SAMPLES[state.phExplorer.selectedSample] || PH_SAMPLES.vinegar;
  const ph = computeCurrentPh();
  const calcInfo = getPhSampleCalculation(sample);
  const ind = getIndicatorColors(ph);
  const markerPercent = Math.max(0, Math.min(100, (ph / 14) * 100));

  return `
    <div class="space-y-6">
      <div class="glass-card rounded-3xl border border-amber-200/80 p-6 shadow-md">
        <span class="text-xs font-extrabold text-emerald-700 uppercase">Keasaman & Indikator Asam–Basa</span>
        <h1 class="text-2xl font-extrabold text-slate-900 mt-0.5 mb-4">Cek pH & Warna Indikator</h1>

        <div class="flex flex-wrap gap-2 mb-5">
          ${Object.entries(PH_SAMPLES).map(([key, item]) => {
            const active = key === state.phExplorer.selectedSample;
            return `
              <button type="button" onclick="selectPhSample('${key}')" class="px-4 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-400'
              }">
                ${item.name}
              </button>
            `;
          }).join('')}
        </div>

        ${renderPhVisualGuide(ph)}

        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
          <div class="flex items-center justify-between text-xs font-extrabold text-slate-700 mb-2">
            <span>Asam Kuat (0)</span>
            <span>Netral (7)</span>
            <span>Basa Kuat (14)</span>
          </div>
          <div class="relative h-7 rounded-full overflow-hidden border border-slate-300" style="background: linear-gradient(90deg, #dc2626 0%, #f97316 22%, #eab308 42%, #22c55e 50%, #3b82f6 75%, #6d28d9 100%);">
            <div class="absolute top-0 bottom-0 w-1.5 bg-slate-950 shadow" style="left: calc(${markerPercent}% - 3px);"></div>
          </div>
          <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-bold text-slate-800">Larutan: ${sample.name}</span>
            <span class="font-mono-chem font-extrabold text-slate-900 bg-white px-3 py-1 rounded-full border border-slate-200">
              pH ≈ ${ph.toFixed(2).replace('.', ',')}
            </span>
          </div>
          <p class="text-xs text-slate-600 mt-2">${sample.desc}</p>

          <div class="mt-3 bg-white border border-emerald-200 rounded-xl p-3 text-xs space-y-1">
            <div class="font-extrabold text-emerald-900">Cara Menghitung pH (${calcInfo.category}):</div>
            <div class="font-mono-chem text-slate-800">1. ${calcInfo.formula}</div>
            <div class="font-mono-chem text-slate-900">2. ${calcInfo.step2}</div>
          </div>
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <div class="text-xs font-extrabold uppercase text-slate-500 mb-3">Perkiraan Warna Indikator</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 text-xs font-bold">
              <span>Metil Jingga (MO)</span>
              <span class="flex items-center gap-2"><span class="w-4 h-4 rounded-full inline-block border border-slate-300" style="background-color:${ind.mo.hex}"></span>${ind.mo.label}</span>
            </div>
            <div class="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 text-xs font-bold">
              <span>Bromtimol Biru (BTB)</span>
              <span class="flex items-center gap-2"><span class="w-4 h-4 rounded-full inline-block border border-slate-300" style="background-color:${ind.btb.hex}"></span>${ind.btb.label}</span>
            </div>
            <div class="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 text-xs font-bold">
              <span>Fenolftalein (PP)</span>
              <span class="flex items-center gap-2"><span class="w-4 h-4 rounded-full inline-block border border-slate-300" style="background-color:${ind.pp.hex}"></span>${ind.pp.label}</span>
            </div>
          </div>
        </div>

        <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
          <button type="button" onclick="switchTab('kuis')" class="px-5 py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-sm shadow-sm cursor-pointer transition">
            Selanjutnya: Latihan Soal →
          </button>
        </div>
      </div>
    </div>
  `;
}

function selectPhSample(key) {
  playPip();
  state.phExplorer.selectedSample = key;
  renderApp();
  const sample = PH_SAMPLES[key];
  const ph = computeCurrentPh();
  const spokenName = sample.name.replace(/(\d)\.(\d)/g, '$1,$2');
  const spokenPh = ph.toFixed(2).replace('.', ',');
  speakNarration(`${spokenName} memiliki perkiraan pH sekitar ${spokenPh}.`);
}

// =========================================================================
// 8. RENDER TAB 4: LATIHAN SOAL & EVALUASI
// =========================================================================
function renderQuizView() {
  const totalSoal = Math.min(QUIZ_QUESTIONS.length, Math.max(5, Number(state.quiz.questionCount) || 5));
  const activeQuestions = QUIZ_QUESTIONS.slice(0, totalSoal);

  let correctCount = 0;
  activeQuestions.forEach(q => {
    if (Number(state.quiz.answers[q.id]) === q.correct) correctCount++;
  });
  const score = Math.round((correctCount / totalSoal) * 100);

  return `
    <div class="space-y-6">
      <div class="glass-card rounded-3xl border border-amber-200/80 p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <span class="text-xs font-extrabold text-purple-600 uppercase">Evaluasi Konsep Asam–Basa</span>
            <h1 class="text-2xl font-extrabold text-slate-900 mt-0.5">Latihan Soal SMA (${totalSoal} Soal)</h1>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="setQuizCount(5)" class="px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
              totalSoal === 5
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-800 border-slate-200 hover:border-purple-400'
            }">
              5 Soal
            </button>
            <button type="button" onclick="setQuizCount(10)" class="px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
              totalSoal === 10
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-800 border-slate-200 hover:border-purple-400'
            }">
              10 Soal
            </button>
          </div>
        </div>

        <div class="space-y-5">
          ${activeQuestions.map((q, idx) => {
            const selected = state.quiz.answers[q.id];
            const isRight = Number(selected) === q.correct;

            return `
              <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5">
                <div class="font-extrabold text-slate-900 text-sm sm:text-base mb-3">
                  ${idx + 1}. ${q.question}
                </div>
                <div class="space-y-2">
                  ${q.options.map((opt, oIdx) => {
                    const isSelected = Number(selected) === oIdx;
                    let styleClass = 'bg-white text-slate-800 border-slate-200 hover:border-purple-400';

                    if (state.quiz.submitted) {
                      if (oIdx === q.correct) {
                        styleClass = 'bg-emerald-100 text-emerald-950 border-emerald-500 font-extrabold';
                      } else if (isSelected && oIdx !== q.correct) {
                        styleClass = 'bg-rose-100 text-rose-950 border-rose-500 font-bold';
                      }
                    } else if (isSelected) {
                      styleClass = 'bg-purple-100 text-purple-950 border-purple-500 font-bold';
                    }

                    return `
                      <button type="button" onclick="selectQuizAnswer(${q.id}, ${oIdx})" class="w-full text-left px-4 py-3 rounded-xl border text-sm transition cursor-pointer ${styleClass}">
                        ${opt}
                      </button>
                    `;
                  }).join('')}
                </div>

                ${
                  state.quiz.submitted
                    ? `<div class="mt-3 p-3 rounded-xl text-xs ${isRight ? 'bg-emerald-100/70 text-emerald-950' : 'bg-rose-100/70 text-rose-950'}">
                        <b>${isRight ? 'Benar!' : 'Belum Tepat.'}</b> ${q.explanation}
                      </div>`
                    : ''
                }
              </div>
            `;
          }).join('')}
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onclick="submitQuiz()" class="px-6 py-3.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-sm cursor-pointer">
            Periksa Jawaban
          </button>
          <button type="button" onclick="resetQuiz()" class="px-5 py-3.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer">
            Ulangi Latihan Soal
          </button>
        </div>

        ${
          state.quiz.submitted
            ? `<div class="mt-6 bg-slate-900 text-white rounded-3xl p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-extrabold uppercase text-amber-300">Hasil Evaluasi</div>
                    <h2 class="text-2xl font-extrabold">Skor Kamu: ${score}/100 (${correctCount}/${totalSoal} Benar)</h2>
                  </div>
                  <div class="text-2xl">${'⭐'.repeat(Math.max(1, Math.min(5, Math.ceil((correctCount / totalSoal) * 5))))}</div>
                </div>
                <p class="text-sm text-slate-300">
                  ${
                    score >= 80
                      ? 'Mantap! Pemahamanmu tentang konsep asam–basa dan stoikiometri gunung berapi sudah sangat kuat.'
                      : score >= 60
                      ? 'Bagus! Kamu sudah memahami dasar-dasarnya, tinggal perkuat lagi bagian yang masih keliru.'
                      : 'Yuk coba ulangi lagi materi atau simulasi gunung berapi mini agar makin paham!'
                  }
                </p>
                <div class="flex flex-wrap gap-3 pt-2">
                  <button type="button" onclick="switchTab('materi')" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer">
                    📚 Pelajari Materi Lagi
                  </button>
                  <button type="button" onclick="switchTab('simulasi')" class="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-xs cursor-pointer">
                    🌋 Coba Lab Gunung Berapi
                  </button>
                  <button type="button" onclick="resetQuiz()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer">
                    🔁 Ulangi Latihan Soal
                  </button>
                </div>
              </div>`
            : ''
        }
      </div>
    </div>
  `;
}

function setQuizCount(count) {
  playPip();
  state.quiz.questionCount = count === 10 ? 10 : 5;
  state.quiz.submitted = false;
  renderApp();
  showToast(`Mode latihan soal diatur ke ${state.quiz.questionCount} soal.`, '📝');
}

function selectQuizAnswer(qId, optionIdx) {
  playPip();
  state.quiz.answers[qId] = Number(optionIdx);
  state.quiz.submitted = false;
  renderApp();
}

function submitQuiz() {
  playPip();
  state.quiz.submitted = true;
  renderApp();
  const totalSoal = Math.min(QUIZ_QUESTIONS.length, Math.max(5, Number(state.quiz.questionCount) || 5));
  const activeQuestions = QUIZ_QUESTIONS.slice(0, totalSoal);
  let correctCount = 0;
  activeQuestions.forEach(q => {
    if (Number(state.quiz.answers[q.id]) === q.correct) correctCount++;
  });
  const score = Math.round((correctCount / totalSoal) * 100);
  speakNarration(`Jawaban sudah diperiksa. Skor kamu ${score} dari 100 dengan ${correctCount} benar dari ${totalSoal} soal. Kamu bisa mempelajari lagi materi, mencoba lab gunung berapi, atau mengulangi latihan soal.`);
}

function resetQuiz() {
  playPip();
  state.quiz.answers = {};
  state.quiz.submitted = false;
  renderApp();
  showToast('Latihan soal direset.', '🔁');
}

// =========================================================================
// 9. NAVIGASI TAB & INISIALISASI APLIKASI
// =========================================================================
function switchTab(tabName) {
  playPip();
  state.activeTab = tabName;

  const tabs = ['materi', 'simulasi', 'ph', 'kuis'];
  tabs.forEach(t => {
    const el = document.getElementById(`tab-${t}`);
    if (!el) return;
    if (t === tabName) {
      el.className = 'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer bg-rose-600 text-white';
    } else {
      el.className = 'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer bg-slate-800 text-slate-300 hover:bg-slate-700';
    }
  });

  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (tabName === 'materi') {
    const ch = THEORY_CHAPTERS.find(c => c.id === state.activeTheorySection) || THEORY_CHAPTERS[0];
    speakNarration(ch.narration);
  } else if (tabName === 'simulasi') {
    speakNarration('Selamat datang di Lab Gunung Berapi Mini. Pilih resep cepat atau atur volume cuka, molaritas, dan massa soda kue untuk mengamati reaksi.');
  } else if (tabName === 'ph') {
    speakNarration('Di bagian Cek pH dan Warna Indikator, pilih salah satu larutan untuk melihat nilai pH dan perubahan warna indikator.');
  } else if (tabName === 'kuis') {
    speakNarration('Silakan kerjakan latihan soal asam basa dan gunung berapi mini, lalu klik Periksa Jawaban.');
  }
}

function renderApp() {
  const container = document.getElementById('main-content');
  if (!container) return;

  if (state.activeTab === 'materi') {
    container.innerHTML = renderTheoryView();
  } else if (state.activeTab === 'simulasi') {
    container.innerHTML = renderSimulationView();
  } else if (state.activeTab === 'ph') {
    container.innerHTML = renderPhView();
  } else if (state.activeTab === 'kuis') {
    container.innerHTML = renderQuizView();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderApp();
});