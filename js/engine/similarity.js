// Attribute similarity, coverage and contradiction penalties. Pure functions:
// no DOM, no fetch, deterministic for the same inputs.

import { SCORE_GROUPS, ATTRIBUTE_WEIGHTS, SCORING, CONTRADICTIONS, SPECTRUM_CLASH_MARGIN, AVOID } from "./config.js";

const isNum = x => typeof x === "number" && Number.isFinite(x);

// Importance of one target attribute: configured weight x input confidence
export function attributeWeight(target, group, attr, groupConf) {
  const base = ATTRIBUTE_WEIGHTS[group]?.[attr] ?? 1;
  const override = target.confidence?.attributes?.[`${group}.${attr}`];
  return base * (isNum(override) ? override : 1) * (groupConf > 0 ? 1 : 0);
}

// Intensity groups: weighted Ruzicka similarity, sum(w min) / sum(w max).
// Identical -> 1, disjoint -> 0. Attributes both sides rate 0 carry no
// evidence either way and are skipped. Unknown (null) on either side is skipped
// and reported, so coverage can account for it.
export function intensitySimilarity(t, f, weightOf, floor = SCORING.noiseFloor) {
  let num = 0, den = 0, asked = 0, answered = 0;
  for (const [k, tvRaw] of Object.entries(t)) {
    if (!isNum(tvRaw)) continue;
    const w = weightOf(k);
    if (w <= 0) continue;
    asked += w;
    const fv = f?.[k];
    if (!isNum(fv)) continue;
    answered += w;
    const tv = tvRaw < floor ? 0 : tvRaw;
    const hi = Math.max(tv, fv);
    if (hi === 0) continue;
    num += w * Math.min(tv, fv);
    den += w * hi;
  }
  return { sim: answered === 0 ? null : den === 0 ? 1 : num / den, asked, answered };
}

// Spectrum group: closeness on each scale, weighted by how far the target is
// from neutral (a clearly warm target cares more about temperature than a 0.5 one).
export function spectrumSimilarity(t, f, weightOf, scale = SCORING.spectrumScale) {
  let gap = 0, den = 0, asked = 0, answered = 0;
  for (const [k, tv] of Object.entries(t)) {
    if (!isNum(tv)) continue;
    const w = weightOf(k);
    if (w <= 0) continue;
    asked += w;
    const fv = f?.[k];
    if (!isNum(fv)) continue;
    answered += w;
    const e = w * (.5 + Math.abs(tv - .5));
    gap += e * Math.abs(tv - fv);
    den += e;
  }
  return { sim: den === 0 ? null : Math.max(0, 1 - gap / den / scale), asked, answered };
}

// Per-group similarities and coverage for one fragrance profile.
// groupWeights: effective weights (already confidence-adjusted) per score group.
export function compareProfiles(target, profile, groupWeights) {
  const sims = {};
  let asked = 0, answered = 0;
  for (const [sg, vg] of Object.entries(SCORE_GROUPS)) {
    const gw = groupWeights[sg] || 0;
    if (gw <= 0) continue;
    const conf = target.confidence?.[sg] ?? 0;
    const weightOf = k => attributeWeight(target, vg, k, conf);
    const fn = vg === "dimensions" ? spectrumSimilarity : intensitySimilarity;
    const r = fn(target.groups[vg] || {}, profile[vg], weightOf);
    if (r.asked > 0) {
      asked += gw;
      answered += gw * (r.answered / r.asked);
    }
    sims[sg] = r.sim;
  }
  return { sims, coverage: asked === 0 ? 0 : answered / asked };
}

const get = (obj, path) => { const [g, a] = path.split("."); return obj?.[g]?.[a]; };

// Contradiction penalties: only the configured pairs, scaled by importance,
// input confidence and the strength of both sides.
export function contradictionPenalty(target, profile, rules = CONTRADICTIONS) {
  const hits = [];
  for (const r of rules) {
    if (r.spectrum) {
      const t = get(target.groups, r.spectrum), f = get(profile, r.spectrum);
      if (!isNum(t) || !isNum(f)) continue;
      const dt = t - .5, df = f - .5;
      if (Math.abs(dt) < SPECTRUM_CLASH_MARGIN || Math.abs(df) < SPECTRUM_CLASH_MARGIN || Math.sign(dt) === Math.sign(df)) continue;
      const conf = target.confidence?.sensory ?? 0;
      const amount = r.importance * conf * (Math.abs(dt) + Math.abs(df));
      if (amount > 0) hits.push({ id: r.id, label: r.label, amount });
      continue;
    }
    const t = get(target.groups, r.when), f = get(profile, r.against);
    if (!isNum(t) || !isNum(f) || t < .3 || f < .3) continue;
    // The input holds both sides: a bittersweet memory may want the sweet part
    const tAgainst = get(target.groups, r.against);
    if (isNum(tAgainst) && tAgainst >= .35) continue;
    const scoreGroup = Object.keys(SCORE_GROUPS).find(sg => SCORE_GROUPS[sg] === r.when.split(".")[0]);
    const conf = target.confidence?.[scoreGroup] ?? 0;
    const amount = r.importance * conf * t * f;
    if (amount > 0) hits.push({ id: r.id, label: r.label, amount });
  }
  // Things this particular input says would clash
  const strongest = (target.avoid || []).map((av, i) => ({ av, i }))
    .sort((a, b) => (b.av.severity ?? 0) - (a.av.severity ?? 0) || a.i - b.i).slice(0, AVOID.maxItems ?? Infinity).map(x => x.av);
  for (const av of strongest) {
    const f = get(profile, av.path);
    if (!isNum(f) || !isNum(av.severity)) continue;
    let strength;
    if (av.direction === "high") strength = Math.max(0, (f - AVOID.sideThreshold) / (1 - AVOID.sideThreshold));
    else if (av.direction === "low") strength = Math.max(0, (1 - AVOID.sideThreshold - f) / (1 - AVOID.sideThreshold));
    else strength = f < .3 ? 0 : f;
    const amount = AVOID.importance * av.severity * strength;
    if (amount > 0) hits.push({ id: `avoid:${av.path}`, label: av.label || `avoid ${av.path}`, amount });
  }
  const total = Math.min(SCORING.maxContradictionPenalty, hits.reduce((s, h) => s + h.amount, 0));
  return { total, hits };
}

// Flattened numeric vector of a profile (nulls as 0) for diversity checks
export function profileCosine(a, b, groups = ["emotional", "atmospheric", "textural", "olfactory", "narrative"]) {
  let dot = 0, na = 0, nb = 0;
  for (const g of groups) for (const k of Object.keys(a[g] || {})) {
    const x = a[g][k] ?? 0, y = b[g]?.[k] ?? 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
