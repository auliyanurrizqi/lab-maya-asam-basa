// =========================================================================
// SISTEM AUDIO (MUSIK LATAR WEB AUDIO API & NARATOR TEXT-TO-SPEECH)
// =========================================================================
let audioCtx = null;
let bgmTimer = null;
let bgmStep = 0;
let bgmMasterGain = null;
let bgmDuckGain = null;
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

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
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