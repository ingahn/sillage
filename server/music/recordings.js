// Turns what a visitor types into a MusicBrainz recording search, and MusicBrainz's raw
// results into a short, ranked list of distinct recordings.
//
// A song is identified by its MusicBrainz recording MBID, never by its title alone.
// MusicBrainz keeps recordings (one performance or mix), releases (an album, single or
// compilation that contains it) and release groups (all editions of one album) apart.
// One studio recording usually appears on many releases, and MusicBrainz also holds
// many live recordings, remixes and duplicates, so the raw order is not the right order:
// for "No Surprises" the first page is all live bootlegs. Ranking here prefers
// recordings with official releases, more releases and an earlier first release, keeps
// versions (live, remix, acoustic...) apart and labeled, and folds duplicate entries of
// the same recording into one result.

const QUOTES = /[‘’‚‛′`´]/g;
const DQUOTES = /[“”„‟″]/g;
const DASHES = /[‐-―−]/g;
const CONTROL = new RegExp("[\\u0000-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u2064\\ufeff]", "g");

export const QUERY_LIMITS = { min: 2, max: 120 };

export function cleanQuery(raw) {
  return String(raw ?? "").normalize("NFKC").replace(CONTROL, " ").replace(QUOTES, "'").replace(DQUOTES, '"').replace(DASHES, "-").replace(/\s+/g, " ").trim();
}

// "Title by Artist", "Title - Artist" or "Artist - Title" are read as a pair; anything
// else is free text matched against title, artist and album together
export function parseQuery(raw) {
  const q = cleanQuery(raw);
  const by = q.match(/^(.+?)\s+by\s+(.+)$/i);
  if (by) return { title: by[1].trim(), artist: by[2].trim(), free: q };
  const dash = q.match(/^(.+?)\s+-\s+(.+)$/);
  if (dash) return { either: [dash[1].trim(), dash[2].trim()], free: q };
  return { free: q };
}

const LUCENE_SPECIAL = /([+\-!(){}[\]^"~*?:\\/]|&&|\|\|)/g;
export const escapeLucene = s => String(s).replace(LUCENE_SPECIAL, "\\$1");
// Words for a loose match: punctuation dropped, so "Cariño", "carino" and "Cariño!" all work
const words = s => cleanQuery(s).toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/'/g, "").split(" ").filter(Boolean).slice(0, 12);
// Little words match almost everything ("the" would pull in every "The ..." band), so a
// loose match leaves them out unless they are all there is
const STOP = new Set(["a", "an", "the", "and", "of", "for", "to", "in", "on", "at", "by", "with", "my", "is", "it", "y", "el", "la", "los", "las", "de"]);
const loose = s => { const w = words(s); const kept = w.filter(x => !STOP.has(x)); return (kept.length ? kept : w).map(escapeLucene).join(" "); };
const phrase = s => `"${escapeLucene(cleanQuery(s).replace(/"/g, ""))}"`;

function pairQuery(title, artist) {
  return `((recording:${phrase(title)}^3 OR recording:(${loose(title)})) AND (artist:${phrase(artist)}^2 OR artist:(${loose(artist)})))`;
}

export function buildQuery(parsed) {
  if (parsed.title && parsed.artist) return pairQuery(parsed.title, parsed.artist);
  if (parsed.either) {
    const [a, b] = parsed.either;
    return `(${pairQuery(a, b)} OR ${pairQuery(b, a)})`;
  }
  const f = parsed.free;
  const w = loose(f);
  if (!w) return null;
  // Title alone, artist alone, album alone, or title words with artist words
  return `(recording:${phrase(f)}^4 OR (recording:(${w}) AND artist:(${w}))^3 OR artist:${phrase(f)}^2 OR release:${phrase(f)})`;
}

/* ---------- versions ---------- */

const VERSION_RULES = [
  ["live", /\blive\b|\bconcert\b|\bsession\b|\bunplugged\b|\bbbc\b|\bmaida vale\b|\bradio 1\b/i, "Live"],
  ["mix", /\bdj[- ]?mix\b|\bmixed\b|\bcontinuous mix\b/i, "DJ mix"],
  ["remix", /\bremix\b|\bmix\)|\brework\b|\bdub\b/i, "Remix"],
  ["acoustic", /\bacoustic\b/i, "Acoustic"],
  ["demo", /\bdemo\b|\bsoundcheck\b|\bfirst idea\b|\bearly version\b|\brough\b/i, "Demo"],
  ["instrumental", /\binstrumental\b|\bkaraoke\b/i, "Instrumental"],
  ["edit", /\bedit\b|\bradio version\b|\bsingle version\b/i, "Edit"],
  ["remaster", /\bremaster/i, "Remaster"],
  ["cover", /\bcover\b/i, "Cover"],
  ["video", /\bvideo\b|\bmusic video\b/i, "Video"],
];

// "live, 1997-11-08: Paris" reads better as "Live, 1997-11-08: Paris" than "Live: live, ..."
function versionLabel(label, disambiguation) {
  const d = (disambiguation || "").trim();
  if (!d) return label;
  const text = d.toLowerCase().startsWith(label.toLowerCase()) ? d[0].toUpperCase() + d.slice(1) : `${label}: ${d}`;
  return text.slice(0, 120);
}

export function versionOf(rec) {
  const text = cleanQuery(`${rec.disambiguation || ""} ${(rec.title || "").match(/[([].*[)\]]|\s-\s.*$/)?.[0] || ""}`);
  for (const [kind, re, label] of VERSION_RULES) if (re.test(text)) return { kind, label: versionLabel(label, rec.disambiguation) };
  if (rec.video) return { kind: "video", label: "Video" };
  const groups = (rec.releases || []).map(r => r["release-group"] || {});
  // Every release is a live album: a live recording even without a note saying so
  if (groups.length && groups.every(g => (g["secondary-types"] || []).includes("Live"))) return { kind: "live", label: "Live" };
  if (rec.disambiguation) return { kind: "other", label: rec.disambiguation.slice(0, 120) };
  return null;
}

/* ---------- normalizing ---------- */

const year = d => (/^\d{4}/.test(d || "") ? d.slice(0, 4) : null);
export const artistName = credit => (credit || []).map(c => `${c.name}${c.joinphrase || ""}`).join("").trim();

// The release to show: an official studio album first (earliest), then a single or EP,
// then anything official, then whatever there is
export function primaryRelease(releases = []) {
  const score = r => {
    const g = r["release-group"] || {};
    const secondary = (g["secondary-types"] || []).length;
    const type = g["primary-type"];
    let s = 0;
    if (r.status === "Official") s += 4;
    if (type === "Album" && !secondary) s += 3;
    else if ((type === "Single" || type === "EP") && !secondary) s += 2;
    else if (!secondary) s += 1;
    return s;
  };
  const sorted = [...releases].sort((a, b) => score(b) - score(a) || (a.date || "9999").localeCompare(b.date || "9999"));
  const r = sorted[0];
  if (!r) return null;
  const g = r["release-group"] || {};
  return {
    title: r.title, mbid: r.id, year: year(r.date), status: r.status || null,
    type: [g["primary-type"], ...(g["secondary-types"] || [])].filter(Boolean).join(", ") || null,
    groupMbid: g.id || null,
  };
}

export function normalizeRecording(rec) {
  const credit = rec["artist-credit"] || [];
  return {
    mbid: rec.id,
    title: rec.title,
    artist: artistName(credit),
    artistMbids: credit.map(c => c.artist?.id).filter(Boolean),
    disambiguation: rec.disambiguation || "",
    version: versionOf(rec),
    lengthMs: Number.isFinite(rec.length) ? rec.length : null,
    year: year(rec["first-release-date"]),
    release: primaryRelease(rec.releases),
    releaseCount: (rec.releases || []).length,
  };
}

/* ---------- ranking ---------- */

const norm = s => cleanQuery(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export function rankScore(rec) {
  const releases = rec.releases || [];
  const official = releases.filter(r => r.status === "Official").length;
  const bootlegOnly = releases.length > 0 && official === 0;
  const v = versionOf(rec);
  let s = .45 * ((rec.score ?? 0) / 100);
  s += .3 * Math.min(1, Math.log1p(releases.length) / Math.log1p(60));
  if (official) s += .1;
  if (!v) s += .1;
  if (bootlegOnly) s -= .15;
  if (rec.video || v?.kind === "video") s -= .1;
  const y = Number(year(rec["first-release-date"]));
  if (y) s += .05 * Math.max(0, Math.min(1, (2030 - y) / 60)); // a gentle nod to the original over later reissues
  return s;
}

// raw: MusicBrainz recordings (search results). Returns up to `limit` distinct recordings,
// best first. Duplicate entries of one recording (same title, artist and version, lengths
// within 4 seconds) fold into the strongest one.
export function rankRecordings(raw, { limit = 8 } = {}) {
  const ranked = raw.map(r => ({ r, s: rankScore(r) })).sort((a, b) => b.s - a.s || (b.r.releases || []).length - (a.r.releases || []).length || a.r.id.localeCompare(b.r.id));
  const kept = [];
  for (const { r, s } of ranked) {
    const n = normalizeRecording(r);
    const key = `${norm(n.title)}|${norm(n.artist)}|${n.version?.kind || ""}|${n.version?.kind === "live" ? norm(n.disambiguation) : ""}`;
    const dup = kept.find(k => k.key === key && (k.rec.lengthMs == null || n.lengthMs == null || Math.abs(k.rec.lengthMs - n.lengthMs) <= 4000));
    if (dup) { dup.rec.duplicates++; continue; }
    kept.push({ key, rec: { ...n, duplicates: 0, rank: Math.round(s * 1000) / 1000 } });
    if (kept.length >= limit) break;
  }
  const out = kept.map(k => k.rec);
  // Flag a result whose title and artist match another result's: the visitor has to pick
  const sameSong = {};
  out.forEach(r => { const k = `${norm(r.title)}|${norm(r.artist)}`; sameSong[k] = (sameSong[k] || 0) + 1; });
  out.forEach(r => { r.hasOtherVersions = sameSong[`${norm(r.title)}|${norm(r.artist)}`] > 1; });
  return out;
}

// Search: official releases first; if that finds little, search again without the filter
// (obscure and self-released songs often have no official release in MusicBrainz).
export async function searchRecordings(mb, raw, { limit = 8 } = {}) {
  const parsed = parseQuery(raw);
  const q = buildQuery(parsed);
  if (!q) return [];
  const first = await mb.searchRecordings(`(${q}) AND status:official`, { limit: 100 });
  let recs = first.recordings || [];
  if (recs.length < 5) {
    const second = await mb.searchRecordings(q, { limit: 50 });
    const seen = new Set(recs.map(r => r.id));
    recs = recs.concat((second.recordings || []).filter(r => !seen.has(r.id)));
  }
  return rankRecordings(recs, { limit });
}

export const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
