// Quality log for the memory and music matchers. Kept in this browser only
// (localStorage), never sent anywhere. Open the console and run SILLAGE_LOG() to read it.
// A memory's own words are never stored or logged: only what was read from it.
import { tuningFrom, FEEDBACK_ASPECTS } from "./interpretation.js";

const RUNS = "sillage-match-log", FREQ = "sillage-pick-frequency", ANSWERS = "sillage-reading-feedback", MAX_RUNS = 40, MAX_ANSWERS = 500;

const DEV = !!import.meta.env?.DEV;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

export function logRun(kind, analysis, result) {
  const id = `${kind}-${Date.now().toString(36)}`;
  const entry = {
    id, kind, at: new Date().toISOString(),
    input: kind === "memory" ? null : analysis.input,
    profile: { primary: analysis.primaryEmotions, secondary: analysis.secondaryEmotions, contradictions: analysis.contradictions, intensity: analysis.intensity ?? analysis.profile.sensory.intensity },
    missing: analysis.missing,
    lens: result.lens || "overall",
    tuning: result.multipliers || {},
    weights: result.weights,
    candidates: result.candidates,
    picks: result.picks.map(p => ({ role: p.role, id: p.id, final: p.final, matched: p.notes })),
    feedback: [],
    reading: [],
  };
  const runs = read(RUNS, []);
  runs.unshift(entry);
  write(RUNS, runs.slice(0, MAX_RUNS));
  const freq = read(FREQ, {});
  result.picks.forEach(p => { freq[p.id] = (freq[p.id] || 0) + 1; });
  write(FREQ, freq);

  // Console detail only on the dev server, and never a memory's words
  if (DEV && typeof console !== "undefined" && console.groupCollapsed) {
    console.groupCollapsed(`Sillage ${kind} match${kind === "memory" ? "" : `: ${analysis.input}`}`);
    console.log("analysis", kind === "memory" ? { ...analysis, input: undefined } : analysis);
    console.log("weights after missing info", result.weights);
    console.table(result.candidates.map(c => ({ rank: c.rank, id: c.id, initial: c.initial, bonus: c.bonus, penalty: c.penalty, final: c.final, ...c.sims, why: c.notes.join("; ") })));
    console.log("picks", entry.picks, "missing", analysis.missing);
    console.groupEnd();
  }
  return id;
}

// verdict: "yes" | "no"; aspect: "emotion" | "atmosphere" | null
export function logFeedback(runId, perfumeId, verdict, aspect = null) {
  const runs = read(RUNS, []);
  const run = runs.find(r => r.id === runId);
  if (!run) return;
  run.feedback = run.feedback.filter(f => f.perfumeId !== perfumeId).concat({ perfumeId, verdict, aspect, at: new Date().toISOString() });
  write(RUNS, runs);
}

// Earlier versions stored the memory text with each run. Remove it from this browser.
if (typeof localStorage !== "undefined") {
  const runs = read(RUNS, []);
  if (runs.some(r => r.kind === "memory" && r.input)) write(RUNS, runs.map(r => r.kind === "memory" ? { ...r, input: null } : r));
}

export function readLog() { return { runs: read(RUNS, []), frequency: read(FREQ, {}) }; }
if (typeof window !== "undefined") window.SILLAGE_LOG = readLog;

// Did the interpretation capture the feeling, the atmosphere, the story?
// aspect: "feeling" | "atmosphere" | "narrative"; verdict: "yes" | "no"
export function logInterpretation(runId, aspect, verdict) {
  if (!FEEDBACK_ASPECTS[aspect] || !["yes", "no"].includes(verdict)) return;
  const runs = read(RUNS, []);
  const run = runs.find(r => r.id === runId);
  if (!run) return;
  run.reading = (run.reading || []).filter(f => f.aspect !== aspect).concat({ aspect, verdict, at: new Date().toISOString() });
  write(RUNS, runs);
  // Kept apart from the capped run log so evaluation sees more history
  const answers = read(ANSWERS, []).filter(a => !(a.runId === runId && a.aspect === aspect));
  answers.unshift({ runId, kind: run.kind, lens: run.lens || "overall", aspect, verdict, picks: run.picks.map(p => p.id), at: new Date().toISOString() });
  write(ANSWERS, answers.slice(0, MAX_ANSWERS));
}

// Weight factors for the next run of this kind, from what earlier readings missed
export function feedbackTuning(kind) { return tuningFrom(read(ANSWERS, []).filter(a => a.kind === kind)); }

// Ranking evaluation: how often each lens captured each aspect, from visitors' own answers.
// These are counts of yes and no, not a measure of accuracy.
export function evaluateRanking() {
  const answers = read(ANSWERS, []), out = {};
  answers.forEach(a => {
    const row = ((out[a.kind] ||= {})[a.lens] ||= {});
    const cell = (row[a.aspect] ||= { yes: 0, no: 0 });
    cell[a.verdict]++;
  });
  const perfumeVotes = {};
  read(RUNS, []).forEach(r => r.feedback.forEach(f => { const v = (perfumeVotes[f.perfumeId] ||= { yes: 0, no: 0 }); v[f.verdict === "yes" ? "yes" : "no"]++; }));
  return { byKindLensAspect: out, perfumeVotes, tuning: { memory: feedbackTuning("memory"), song: feedbackTuning("song") }, answers: answers.length };
}
if (typeof window !== "undefined") window.SILLAGE_EVAL = evaluateRanking;
