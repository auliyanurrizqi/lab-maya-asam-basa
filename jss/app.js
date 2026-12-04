// =========================================================================
// LOGIKA PERHITUNGAN KIMIA, SIMULASI GUNUNG BERAPI, CEK pH, & KUIS
// =========================================================================
let toastTimer = null;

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
// PERHITUNGAN STOIKIOMETRI & pH
// =========================================================================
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
  if (remAcid > 0.0005 && molSalt > 0.0005) {
    const ka = 1.8e-5;
    const hConc = ka * (remAcid / Math.max(0.001, molSalt));
    phEstimate = Math.max(1.5, Math.min(13.5, -Math.log10(Math.max(1e-14, hConc))));
    solutionType = 'Penyangga Asam (CH3COOH + CH3COONa)';
  } else if (remSoda > 0.0005) {
    phEstimate = 8.4;
    solutionType = 'Basa Lemah (Sisa HCO3-)';
  } else if (molSalt > 0.0005) {
    phEstimate = 8.9;
    solutionType = 'Basa Terhidrolisis Parsial (CH3COO-)';
  }

  const foamIntensity = Math.min(100, Math.round((molCo2 / 0.08) * 100));

  return {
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
// TAB 1: MATERI LENGKAP (BAB 1 - BAB 4)
// =========================================================================
function renderTheoryView() {
  const currentChapter = THEORY_CHAPTERS.find(c => c.id === state.activeTheorySection) || THEORY_CHAPTERS[0];
  const currentIdx = THEORY_CHAPTERS.findIndex(c => c.id === currentChapter.id);
  const nextChapter = THEORY_CHAPTERS[currentIdx + 1] || null;

  let chapterBody = '';
  if (currentChapter.id === 'teori') {
    chapterBody = `
      <div class="space-y-5">
        <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-rose-900 text-lg mb-2">1. Teori Arrhenius</h3>
          <p class="text-slate-700 mb-3">Teori ini melihat sifat zat saat dilarutkan ke dalam air (H<sub>2</sub>O). Asam melepas ion H<sup>+</sup>, sedangkan basa melepas ion OH<sup>-</sup>.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-rose-100 text-slate-900 space-y-1">
            <div>Asam: HCl(aq) → H<sup>+</sup>(aq) + Cl<sup>-</sup>(aq)</div>
            <div>Basa: NaOH(aq) → Na<sup>+</sup>(aq) + OH<sup>-</sup>(aq)</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-rose-800">Poin penting: Ada ion H<sup>+</sup> dalam air berarti asam; ada ion OH<sup>-</sup> dalam air berarti basa.</p>
        </div>

        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-amber-950 text-lg mb-2">2. Teori Bronsted-Lowry</h3>
          <p class="text-slate-700 mb-3">Teori ini melihat perpindahan proton (H<sup>+</sup>) dari satu zat ke zat lain. Zat yang memberi H<sup>+</sup> disebut asam, dan zat yang menerima H<sup>+</sup> disebut basa.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-amber-100 text-slate-900 space-y-1">
            <div>CH<sub>3</sub>COOH + H<sub>2</sub>O ⇌ CH<sub>3</sub>COO<sup>-</sup> + H<sub>3</sub>O<sup>+</sup></div>
            <div>Memberi H<sup>+</sup> = Asam • Menerima H<sup>+</sup> = Basa</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-amber-900">Poin penting: Asam memberi proton (H<sup>+</sup>), sedangkan basa menerima proton (H<sup>+</sup>).</p>
        </div>

        <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-indigo-950 text-lg mb-2">3. Teori Lewis</h3>
          <p class="text-slate-700 mb-3">Teori ini melihat pasangan elektron bebas. Zat yang menerima pasangan elektron disebut asam Lewis, dan yang memberi pasangan elektron disebut basa Lewis.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-indigo-100 text-slate-900 space-y-1">
            <div>H<sup>+</sup> + :NH<sub>3</sub> → [NH<sub>4</sub>]<sup>+</sup></div>
            <div>Menerima pasangan elektron = Asam Lewis • Memberi pasangan elektron = Basa Lewis</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-indigo-900">Poin penting: Asam menerima pasangan elektron; basa mendonorkan pasangan elektron.</p>
        </div>
      </div>
    `;
  } else if (currentChapter.id === 'kekuatan') {
    chapterBody = `
      <div class="space-y-5">
        <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-emerald-950 text-lg mb-2">Asam Kuat vs Asam Lemah (dan Basa)</h3>
          <p class="text-slate-700 mb-3">Zat kuat terurai hampir semuanya menjadi ion di dalam air. Zat lemah hanya terurai sebagian kecil, sehingga sisanya masih berbentuk molekul utuh.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-emerald-100 text-slate-900 space-y-1.5">
            <div>Derajat ionisasi (α) = (mol yang terurai) / (mol mula-mula)</div>
            <div>Kuat: α ≈ 1 (terurai sempurna)</div>
            <div>Lemah: 0 &lt; α &lt; 1 (terurai sebagian, punya nilai K<sub>a</sub> atau K<sub>b</sub>)</div>
          </div>
        </div>

        <div class="bg-sky-50 border border-sky-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-sky-950 text-lg mb-2">Membaca Nilai pH</h3>
          <p class="text-slate-700 mb-3">Skala pH (0 sampai 14) memudahkan kita mengetahui tingkat keasaman suatu larutan tanpa menulis angka pangkat yang rumit.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-sky-100 text-slate-900 space-y-1.5">
            <div>pH = -log [H<sup>+</sup>]  dan  pOH = -log [OH<sup>-</sup>]</div>
            <div>pH + pOH = 14,00 (pada suhu 25°C)</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-sky-900">Poin penting: pH di bawah 7 bersifat asam, pH sama dengan 7 netral, dan pH di atas 7 bersifat basa.</p>
        </div>
      </div>
    `;
  } else if (currentChapter.id === 'buffer') {
    chapterBody = `
      <div class="space-y-5">
        <div class="bg-purple-50 border border-purple-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-purple-950 text-lg mb-2">Sifat Larutan Garam (Hidrolisis)</h3>
          <p class="text-slate-700 mb-3">Tidak semua larutan garam bersifat netral. Jika ion garam berasal dari asam lemah atau basa lemah, ion tersebut dapat bereaksi dengan air dan memengaruhi pH.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-purple-100 text-slate-900 space-y-1">
            <div>CH<sub>3</sub>COO<sup>-</sup>(aq) + H<sub>2</sub>O(l) ⇌ CH<sub>3</sub>COOH(aq) + OH<sup>-</sup>(aq)</div>
            <div>Asam lemah + basa kuat → garam cenderung basa (pH &gt; 7)</div>
          </div>
        </div>

        <div class="bg-teal-50 border border-teal-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-teal-950 text-lg mb-2">Larutan Penyangga (Buffer)</h3>
          <p class="text-slate-700 mb-3">Larutan penyangga adalah campuran yang menjaga pH tetap stabil meskipun ditambah sedikit asam, sedikit basa, atau diencerkan dengan air.</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-teal-100 text-slate-900 space-y-1">
            <div>Contoh buffer asam: campuran CH<sub>3</sub>COOH dan garam CH<sub>3</sub>COONa</div>
            <div>[H<sup>+</sup>] = K<sub>a</sub> × (mol asam lemah) / (mol basa konjugasi)</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-teal-900">Poin penting: Buffer membantu menahan perubahan pH agar tidak melonjak drastis.</p>
        </div>
      </div>
    `;
  } else {
    chapterBody = `
      <div class="space-y-5">
        <div class="bg-orange-50 border border-orange-200 rounded-2xl p-5">
          <h3 class="font-extrabold text-orange-950 text-lg mb-2">Apa yang Terjadi di Gunung Berapi Mini?</h3>
          <p class="text-slate-700 mb-3">Saat cuka (CH<sub>3</sub>COOH) dicampur soda kue (NaHCO<sub>3</sub>), keduanya bereaksi menghasilkan garam, air, dan gas karbon dioksida (CO<sub>2</sub>).</p>
          <div class="chem-eq bg-white rounded-xl p-3.5 border border-orange-100 text-slate-900 space-y-1.5">
            <div>CH<sub>3</sub>COOH(aq) + NaHCO<sub>3</sub>(s) → CH<sub>3</sub>COONa(aq) + H<sub>2</sub>O(l) + CO<sub>2</sub>(g)↑</div>
            <div>H<sup>+</sup> + HCO<sub>3</sub><sup>-</sup> → H<sub>2</sub>CO<sub>3</sub> → H<sub>2</sub>O + CO<sub>2</sub>(g)↑</div>
          </div>
          <p class="mt-3 text-sm font-semibold text-orange-900">Poin penting: Gas CO<sub>2</sub> yang naik ke permukaan membentuk gelembung dan busa erupsi.</p>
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
              Pelajari konsep asam–basa tingkat SMA secara runtut, lalu uji langsung melalui simulasi stoikiometri reaksi cuka dan soda kue.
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
// TAB 2: SIMULASI LAB GUNUNG BERAPI MINI & TABEL M-R-S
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
  const fmt = (val) => `${val.toFixed(4)} mol`;
  const rAcid = reacted ? s.molReacted : 0;
  const rSoda = reacted ? s.molReacted : 0;
  const rSalt = reacted ? s.molSalt : 0;
  const rCo2 = reacted ? s.molCo2 : 0;

  const sAcid = reacted ? s.remAcid : s.molAcid;
  const sSoda = reacted ? s.remSoda : s.molSoda;
  const sSalt = reacted ? s.molSalt : 0;
  const sCo2 = reacted ? s.molCo2 : 0;

  const limitingLabel = s.limitingIsAcid
    ? 'Pereaksi Pembatas: CH₃COOH (habis bereaksi)'
    : 'Pereaksi Pembatas: NaHCO₃ (habis bereaksi)';

  return `
    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div>
          <span class="text-xs font-extrabold uppercase text-orange-600">Tabel Stoikiometri</span>
          <h3 class="text-sm font-extrabold text-slate-900">M–R–S (Mula-Mula – Reaksi – Sisa)</h3>
        </div>
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 border border-amber-200">
          ${reacted ? limitingLabel : 'Belum direaksikan (R = 0)'}
        </span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-xs border-collapse bg-white rounded-xl overflow-hidden border border-slate-200">
          <thead>
            <tr class="bg-slate-900 text-white text-left">
              <th class="py-2.5 px-3 font-extrabold">Tahap (mol)</th>
              <th class="py-2.5 px-3 font-mono-chem font-bold">CH<sub>3</sub>COOH</th>
              <th class="py-2.5 px-3 font-mono-chem font-bold">NaHCO<sub>3</sub></th>
              <th class="py-2.5 px-3 font-mono-chem font-bold">CH<sub>3</sub>COONa</th>
              <th class="py-2.5 px-3 font-mono-chem font-bold">CO<sub>2</sub>(g)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 font-mono-chem">
            <tr class="bg-rose-50/40">
              <td class="py-2 px-3 font-sans font-extrabold text-slate-800">Mula-Mula (M)</td>
              <td class="py-2 px-3">${fmt(s.molAcid)}</td>
              <td class="py-2 px-3">${fmt(s.molSoda)}</td>
              <td class="py-2 px-3 text-slate-500">0.0000 mol</td>
              <td class="py-2 px-3 text-slate-500">0.0000 mol</td>
            </tr>
            <tr class="bg-amber-50/50">
              <td class="py-2 px-3 font-sans font-extrabold text-amber-950">Reaksi (R)</td>
              <td class="py-2 px-3 text-rose-700 font-bold">−${fmt(rAcid)}</td>
              <td class="py-2 px-3 text-rose-700 font-bold">−${fmt(rSoda)}</td>
              <td class="py-2 px-3 text-emerald-700 font-bold">+${fmt(rSalt)}</td>
              <td class="py-2 px-3 text-orange-700 font-bold">+${fmt(rCo2)}</td>
            </tr>
            <tr class="bg-emerald-50/50">
              <td class="py-2 px-3 font-sans font-extrabold text-emerald-950">Sisa (S)</td>
              <td class="py-2 px-3 font-bold ${reacted && sAcid < 0.0001 ? 'text-rose-600' : 'text-slate-900'}">${fmt(sAcid)}</td>
              <td class="py-2 px-3 font-bold ${reacted && sSoda < 0.0001 ? 'text-rose-600' : 'text-slate-900'}">${fmt(sSoda)}</td>
              <td class="py-2 px-3 font-bold text-slate-900">${fmt(sSalt)}</td>
              <td class="py-2 px-3 font-bold text-slate-900">${fmt(sCo2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSimulationView() {
  const s = calculateStoichiometry();

  return `
    <div class="space-y-6">
      <div class="glass-card rounded-3xl border border-amber-200/80 p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span class="text-xs font-extrabold text-orange-600 uppercase">Simulasi Stoikiometri & Erupsi</span>
            <h1 class="text-2xl font-extrabold text-slate-900">Lab Gunung Berapi Mini</h1>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="applySimPreset('balanced')" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer">
              ⚖️ Takaran Pas
            </button>
            <button type="button" onclick="applySimPreset('excess_acid')" class="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs cursor-pointer">
              🍋 Cuka Berlebih / Buffer
            </button>
            <button type="button" onclick="applySimPreset('excess_soda')" class="px-3.5 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">
              🧂 Soda Kue Berlebih
            </button>
          </div>
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
          <div class="text-xs font-extrabold uppercase text-slate-500 mb-2">Rumus Kunci Stoikiometri</div>
          <div class="chem-eq space-y-1.5 text-slate-900">
            <div class="bg-white px-3.5 py-2 rounded-xl border border-slate-200">mol CH<sub>3</sub>COOH = M × V (liter)</div>
            <div class="bg-white px-3.5 py-2 rounded-xl border border-slate-200">mol NaHCO<sub>3</sub> = massa (gram) / M<sub>r</sub> (84 g/mol)</div>
            <div class="bg-white px-3.5 py-2 rounded-xl border border-slate-200">Volume CO<sub>2</sub> (STP) = mol CO<sub>2</sub> × 22,4 L/mol</div>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-5 space-y-4">
            <div class="bg-rose-50/70 border border-rose-200 rounded-2xl p-4">
              <label class="block text-sm font-extrabold text-rose-950 mb-1">
                Volume Cuka (CH<sub>3</sub>COOH): <span class="font-mono-chem">${state.sim.vinegarVolumeMl} mL</span>
              </label>
              <input type="range" min="10" max="150" step="5" value="${state.sim.vinegarVolumeMl}" oninput="updateSimParam('vinegarVolumeMl', this.value)" class="w-full accent-rose-600 cursor-pointer" />

              <label class="block text-sm font-extrabold text-rose-950 mt-3 mb-1">
                Molaritas Cuka: <span class="font-mono-chem">${Number(state.sim.vinegarMolarity).toFixed(2)} M</span>
              </label>
              <input type="range" min="0.2" max="2.0" step="0.1" value="${state.sim.vinegarMolarity}" oninput="updateSimParam('vinegarMolarity', this.value)" class="w-full accent-rose-600 cursor-pointer" />
            </div>

            <div class="bg-amber-50/70 border border-amber-200 rounded-2xl p-4">
              <label class="block text-sm font-extrabold text-amber-950 mb-1">
                Massa Soda Kue (NaHCO<sub>3</sub>): <span class="font-mono-chem">${Number(state.sim.sodaMassGram).toFixed(1)} gram</span>
              </label>
              <input type="range" min="0.8" max="12.0" step="0.4" value="${state.sim.sodaMassGram}" oninput="updateSimParam('sodaMassGram', this.value)" class="w-full accent-amber-600 cursor-pointer" />
              <p class="text-xs text-slate-600 mt-1">
                Mol awal: CH<sub>3</sub>COOH = <span class="font-mono-chem font-bold">${s.molAcid.toFixed(4)} mol</span> • NaHCO<sub>3</sub> = <span class="font-mono-chem font-bold">${s.molSoda.toFixed(4)} mol</span>
              </p>
            </div>

            <div class="flex flex-wrap gap-3">
              <button type="button" onclick="triggerEruption()" class="flex-1 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white font-extrabold text-sm shadow-md cursor-pointer">
                🌋 Reaksikan Sekarang!
              </button>
              <button type="button" onclick="resetEruption()" class="px-4 py-3.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm cursor-pointer">
                Reset
              </button>
            </div>

            ${renderMrsTable(s, state.sim.reacted)}
          </div>

          <div class="lg:col-span-7">
            ${renderVolcanoIllustration(s, state.sim.reacted)}
          </div>
        </div>

        <div class="mt-6 bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-sm text-slate-800">
          <div class="font-extrabold text-indigo-950 mb-1">Mengapa Hasil 3 Pilihan Cepat Bisa Berbeda?</div>
          <p>
            Perbedaannya berasal dari <b>perbandingan mol awal</b> CH<sub>3</sub>COOH dan NaHCO<sub>3</sub> yang menentukan <b>pereaksi pembatas</b> serta <b>zat yang bersisa</b>: takaran pas menghasilkan sisa minimal dan pH basa terhidrolisis (≈ 8,9); cuka berlebih menyisakan CH<sub>3</sub>COOH bersama garamnya membentuk <b>buffer asam</b> (pH ≈ 4,7); sedangkan soda kue berlebih membatasi volume CO<sub>2</sub> dan menyisakan ion HCO<sub>3</sub><sup>-</sup> (pH ≈ 8,4).
          </p>
        </div>

        <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
          <button type="button" onclick="switchTab('ph')" class="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-sm cursor-pointer transition">
            Selanjutnya: Cek pH & Warna →
          </button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// TAB 3: CEK pH & WARNA INDIKATOR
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
              pH ≈ ${ph.toFixed(2)}
            </span>
          </div>
          <p class="text-xs text-slate-600 mt-2">${sample.desc}</p>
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
  speakNarration(`${sample.name} memiliki perkiraan pH ${ph.toFixed(2)}.`);
}

// =========================================================================
// TAB 4: LATIHAN SOAL & EVALUASI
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
// NAVIGASI TAB & INISIALISASI APLIKASI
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