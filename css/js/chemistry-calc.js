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