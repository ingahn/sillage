// Measures a song's 30 second preview: loudness, dynamics, tempo, brightness, bass,
// noisiness, how busy the rhythm is, the key's major or minor color, and how the
// energy moves from the start of the clip to the end. Plain math on the samples,
// so it runs in the browser and in Node tests alike.
const FRAME = 2048, HOP = 1024;

// In-place radix-2 FFT on real and imaginary arrays
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

// Krumhansl-Kessler key profiles
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function corr(a, b) {
  const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return num / Math.sqrt(da * db || 1);
}

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };

// samples: Float32Array of mono audio, sr: sample rate
export function extractFeatures(samples, sr) {
  const nFrames = Math.floor((samples.length - FRAME) / HOP);
  if (nFrames < 20) return null;
  const win = Float32Array.from({ length: FRAME }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (FRAME - 1)));
  const binHz = sr / FRAME, half = FRAME / 2;
  const re = new Float64Array(FRAME), im = new Float64Array(FRAME);
  let prev = new Float64Array(half);
  const rmsDb = [], centroid = [], flatness = [], low = [], high = [], flux = [], zcr = [];
  const chroma = new Array(12).fill(0);

  for (let f = 0; f < nFrames; f++) {
    const off = f * HOP;
    let sq = 0, zc = 0;
    for (let i = 0; i < FRAME; i++) {
      const x = samples[off + i];
      sq += x * x;
      if (i && (x >= 0) !== (samples[off + i - 1] >= 0)) zc++;
      re[i] = x * win[i]; im[i] = 0;
    }
    const rms = Math.sqrt(sq / FRAME);
    rmsDb.push(20 * Math.log10(rms + 1e-9));
    zcr.push(zc / FRAME);
    fft(re, im);
    const mag = new Float64Array(half);
    let total = 0, weighted = 0, lowE = 0, highE = 0, logSum = 0, fl = 0;
    for (let k = 1; k < half; k++) {
      const m = Math.hypot(re[k], im[k]);
      mag[k] = m;
      const hz = k * binHz, e = m * m;
      total += e; weighted += hz * m;
      if (hz < 250) lowE += e;
      if (hz > 4000) highE += e;
      logSum += Math.log(m + 1e-12);
      fl += Math.max(0, m - prev[k]);
      if (hz > 60 && hz < 5000 && m > 0) chroma[((Math.round(12 * Math.log2(hz / 440)) + 69) % 12 + 12) % 12] += m;
    }
    const magSum = mag.reduce((s, x) => s + x, 0) || 1e-9;
    centroid.push(weighted / magSum);
    flatness.push(Math.exp(logSum / (half - 1)) / (magSum / (half - 1)));
    low.push(lowE / (total || 1e-9));
    high.push(highE / (total || 1e-9));
    flux.push(fl / magSum);
    prev = mag;
  }

  // Ignore near-silent frames for the averages
  const floor = pct(rmsDb, .9) - 40;
  const loud = rmsDb.map((v, i) => v > floor ? i : -1).filter(i => i >= 0);
  const pick = arr => loud.map(i => arr[i]);

  // Tempo: autocorrelation of the onset curve, with a gentle preference around 110 BPM
  const fps = sr / HOP;
  const onset = flux.map((v, i) => Math.max(0, v - mean(flux.slice(Math.max(0, i - 8), i + 8))));
  let best = { bpm: 0, score: -1 }; const scores = [];
  for (let bpm = 60; bpm <= 180; bpm++) {
    const lag = 60 / bpm * fps, l0 = Math.floor(lag), frac = lag - l0;
    let s = 0;
    for (let i = 0; i + l0 + 1 < onset.length; i++) s += onset[i] * ((1 - frac) * onset[i + l0] + frac * onset[i + l0 + 1]);
    s *= Math.exp(-(Math.log2(bpm / 110) ** 2) / (2 * .6 ** 2));
    scores.push(s);
    if (s > best.score) best = { bpm, score: s };
  }
  const tempoConfidence = Math.min(1, (best.score / (mean(scores) || 1e-9) - 1) / 1.5);

  // Onsets per second: peaks well above the local average
  const thr = mean(onset) + std(onset);
  let onsets = 0;
  for (let i = 1; i < onset.length - 1; i++) if (onset[i] > thr && onset[i] >= onset[i - 1] && onset[i] > onset[i + 1]) onsets++;

  // Key and mode
  let major = { r: -2 }, minor = { r: -2 };
  for (let k = 0; k < 12; k++) {
    const rot = chroma.slice(k).concat(chroma.slice(0, k));
    const rM = corr(rot, MAJOR), rm = corr(rot, MINOR);
    if (rM > major.r) major = { r: rM, key: KEYS[k] };
    if (rm > minor.r) minor = { r: rm, key: KEYS[k] };
  }

  // Half-time feel: a fast pulse with fewer hits than beats is usually a slow song
  // (a ballad at 72 often autocorrelates at 144)
  const onsetRate = onsets / (samples.length / sr);
  // Only for softer or more dynamic recordings: dense, loud, flat dance tracks really are fast
  const loudDb = mean(rmsDb.filter(v => v > pct(rmsDb, .9) - 40));
  const dynDb = std(rmsDb.filter(v => v > pct(rmsDb, .9) - 40));
  const halfTime = best.bpm > 120 && onsetRate < best.bpm / 60 && (loudDb < -13 || dynDb > 5);
  const felt = halfTime ? Math.round(best.bpm / 2) : best.bpm;

  const third = Math.floor(nFrames / 3);
  const db = pick(rmsDb);
  return {
    seconds: Math.round(samples.length / sr),
    loudnessDb: mean(db),
    dynamicsDb: std(db),
    tempoBpm: felt,
    pulseBpm: best.bpm,
    halfTime,
    tempoConfidence: Math.max(0, tempoConfidence),
    onsetsPerSecond: onsetRate,
    brightnessHz: mean(pick(centroid)),
    bassShare: mean(pick(low)),
    airShare: mean(pick(high)),
    noisiness: mean(pick(flatness)),
    zeroCrossings: mean(pick(zcr)),
    mode: major.r >= minor.r ? "major" : "minor",
    key: major.r >= minor.r ? major.key : minor.key,
    modeConfidence: Math.abs(major.r - minor.r),
    energyStartDb: mean(rmsDb.slice(0, third)),
    energyEndDb: mean(rmsDb.slice(2 * third)),
    quietShare: 1 - loud.length / nFrames,
  };
}

// Retired Dec 16 2026 (Phase E): this used to download Apple/iTunes 30 second previews and
// measure them. Restricted third-party audio must never be fetched, cached, proxied or
// analyzed. This takes only audio bytes you are explicitly authorized to analyze (for
// example a licensed catalog or the visitor's own upload), and never fetches anything.
export async function measureAuthorizedAudio(arrayBuffer, { authorized = false } = {}) {
  if (!authorized) throw new Error("measureAuthorizedAudio needs { authorized: true } and audio you have the right to analyze.");
  const sr = 22050;
  const ctx = new OfflineAudioContext(1, sr * 31, sr);
  const audio = await ctx.decodeAudioData(arrayBuffer);
  return extractFeatures(audio.getChannelData(0), sr);
}
