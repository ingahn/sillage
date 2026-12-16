// Development-only scoring breakdown. Shown when running `npm run dev` or with
// ?debug in the URL; never in the normal production page. The numbers are
// internal similarity scores for tuning, not probabilities or match percentages.

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f = x => (x == null ? "–" : Number(x).toFixed(2));

export function debugEnabled() {
  const dev = typeof import.meta !== "undefined" && import.meta.env?.DEV === true;
  const flag = typeof location !== "undefined" && new URLSearchParams(location.search).has("debug");
  return dev || flag;
}

const COLS = ["emotional", "atmospheric", "sensory", "textural", "narrative", "olfactory", "semantic"];

// Reads the engine's own group names. Results from js/engine/app-adapter.js also carry the
// older scent-scales names in sims/weights, with the engine's kept in engineSims/engineWeights.
export function renderBreakdown(result, names = {}) {
  const simsOf = c => c.engineSims || c.sims;
  const pickOf = new Map(result.picks.map(p => [p.id, `${p.role}${p.lens !== p.role ? ` (${p.lens})` : ""}`]));
  const rows = result.candidates.map(c => `<tr>
      <td>${c.rank}</td><td>${c.numericRank}</td><td>${esc(names[c.id] || c.id)}${pickOf.has(c.id) ? ` <strong>[${esc(pickOf.get(c.id))}]</strong>` : ""}</td>
      ${COLS.map(k => `<td>${f(simsOf(c)[k])}</td>`).join("")}
      <td>${f(c.coverage)}</td><td>${c.penalty ? `−${f(c.penalty)}` : "0"}</td><td>${f(c.initial)}</td><td>${f(c.contextual)}</td><td>${f(c.final)}</td>
      <td>${esc(c.notes.join("; "))}</td></tr>`).join("");
  const w = Object.entries(result.engineWeights || result.weights).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", ");
  const rr = result.rerank?.used ? `reranked by ${esc(result.rerank.by)} (${result.rerank.returned} scored, ${result.rerank.dropped.length} dropped)` : `numeric only: ${esc(result.rerank?.reason || "")}`;
  return `
    <details class="behind engine-debug" open>
      <summary>Scoring breakdown (development only)</summary>
      <p class="fine">Internal similarity scores for tuning. They are not probabilities and are never shown to visitors.</p>
      <p class="fine">Group weights after input confidence: ${esc(w)}. Semantic: ${esc(result.semantic || "off")}. ${rr}. Excluded: ${result.excluded.length}.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>#</th><th>num #</th><th>Fragrance</th>${COLS.map(k => `<th>${k.slice(0, 5)}</th>`).join("")}<th>cover</th><th>contra</th><th>numeric</th><th>context</th><th>final</th><th>notes</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </details>`;
}
