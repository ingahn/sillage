// Music match: turns a song's reading (and, optionally, the visitor's own association)
// into three perfumes with the shared recommendation engine (js/engine/), on the same
// catalog as Describe a memory. Nothing here depends on playback: a reading comes from
// the song library or Claude (server/music/), never from audio.
import { recommend, fromClaudeSongReading, validateTarget, matchPercent } from "./engine/index.js";
import { reasonsFor, lensMultipliers } from "./memory-match.js";
import { getLens } from "./interpretation.js";
import { sonicKnown } from "./song-interpretation-schema.js";

// Pick 2 and 3 per lens. Roles name the engine's score groups (js/engine/index.js).
// Overall: pick 3 may come from the song's meaning (narrative) as well as its world, since
// meaning outweighs setting (docs/MUSIC.md); a club setting alone shouldn't choose it.
const ROLES = {
  overall: [{ role: "emotional", lenses: ["emotional"] }, { role: "atmospheric", lenses: ["narrative", "atmospheric", "sensory", "textural"] }],
  narrative: [{ role: "emotional", lenses: ["emotional"] }, { role: "narrative", lenses: ["narrative"] }],
  sonic: [{ role: "atmospheric", lenses: ["atmospheric", "sensory", "textural"] }, { role: "emotional", lenses: ["emotional"] }],
  personal: [{ role: "emotional", lenses: ["emotional"] }, { role: "atmospheric", lenses: ["atmospheric", "sensory", "textural"] }],
};

// Can the chosen lens lead with what this reading has? If not, say why and use overall.
export function lensFor(lensId, { song, personal }) {
  const lens = getLens("song", lensId);
  let limited = null;
  if (lens.id === "personal" && !personal) limited = lens.limited;
  if (lens.id === "sonic" && !sonicKnown(song)) limited = lens.limited;
  if (lens.id === "narrative" && song && !song.target.narratives.length && !song.themes.length) limited = lens.limited;
  return { lens: limited ? getLens("song", "overall") : lens, chosen: lens, limited };
}

// Narrative archetypes this fragrance carries that the reading asks for
function narrativeReasons(target, item) {
  return Object.entries(target.groups.narrative || {})
    .filter(([k, v]) => v != null && v >= .3 && (item.profile.narrative?.[k] ?? 0) >= .35)
    .sort((a, b) => b[1] - a[1]).slice(0, 1)
    .map(([k]) => ({ group: "narratives", key: k, word: k.replace(/-/g, " "), notes: [] }));
}

// One pseudo-reading of both layers, for the explanation: which parts of the reading a
// perfume answers best (its own notes and profile, never the visitor's words)
function combinedTarget(song, personal, lens) {
  const scale = (items, w) => (items || []).map(x => ({ ...x, confidence: x.confidence * w }));
  const lw = lens === "personal" ? { s: .5, p: 1 } : { s: 1, p: .6 };
  const s = song?.target, p = personal?.target;
  const ws = p ? lw.s : 1, wp = s ? lw.p : 1;
  return { target: Object.fromEntries(["emotions", "textures", "atmospheres", "accords"].map(k => [k, [...scale(s?.[k], ws), ...scale(p?.[k], wp)]])) };
}

// song: a validated song reading (status interpreted) or null.
// personal: a validated memory reading of the association (status analyzed) or null.
export function matchSong(catalog, { song = null, personal = null }, { lens: lensId = "overall" } = {}) {
  if (song && song.status !== "interpreted") song = null;
  if (personal && personal.status !== "analyzed") personal = null;
  if (!song && !personal) return null;
  const { lens, chosen, limited } = lensFor(lensId, { song, personal });
  const target = fromClaudeSongReading(catalog.vocab, song, { personal, lens: lens.id });
  const errors = validateTarget(catalog.vocab, target);
  if (errors.length) throw new Error(`song target is invalid: ${errors.join("; ")}`);
  const multipliers = { ...lensMultipliers(lens.weights), ...(lens.weights.narrative ? { narrative: lens.weights.narrative } : {}) };
  const result = recommend(target, catalog, { multipliers, roles: ROLES[lens.id] || ROLES.overall });
  const pseudo = combinedTarget(song, personal, lens.id);
  return {
    ...result,
    reader: "claude-song",
    lens: chosen.id, appliedLens: lens.id, lensLimited: limited,
    layers: { song: !!song, personal: !!personal },
    target,
    picks: result.picks.map(p => {
      const item = catalog.byId.get(p.id);
      const reasons = [...reasonsFor(pseudo, item, 3), ...narrativeReasons(target, item)].slice(0, 4);
      // A world pick chosen for the song's meaning is labeled and explained as the story
      const role = p.role === "atmospheric" && p.lens === "narrative" ? "narrative" : p.role;
      return { ...p, role, score: p.final, percent: matchPercent(p.absolute), reasons };
    }),
  };
}
