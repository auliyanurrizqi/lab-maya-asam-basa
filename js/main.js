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

function openChapter(chapterId) {
  playPip();
  state.activeTheorySection = chapterId;
  renderApp();
  const target = THEORY_CHAPTERS.find(c => c.id === chapterId);
  const anchor = document.getElementById('chapter-content-anchor');
  if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (target) speakNarration(target.narration);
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

function selectPhSample(key) {
  playPip();
  state.phExplorer.selectedSample = key;
  renderApp();
  const sample = PH_SAMPLES[key];
  const ph = computeCurrentPh();
  speakNarration(`${sample.name} memiliki perkiraan pH ${ph.toFixed(2)}.`);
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