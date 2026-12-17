// Browser side of Music match: talks to the music API (server/music/), never to
// MusicBrainz or any streaming service directly, and validates what comes back.
//   - One search at a time: a new search cancels the one in flight.
//   - Searches run on submit, never per keystroke, and repeated searches in a visit are
//     answered from memory.
//   - If the API can't be reached, search and readings fall back to Sillage's own song
//     library (data/song-profiles.json), loaded only then.
// Nothing here fetches audio. The visitor's association is sent once for a reading and
// never stored in the browser.
import { validateSongReading } from "./song-interpretation-schema.js";
import { validateAnalysis } from "./memory-analysis-schema.js";
import { safeListeningUrl, listeningLinks } from "./music-links.js";

// Set VITE_MUSIC_API_URL at build time when the API lives on another host
export const MUSIC_API = (import.meta.env?.VITE_MUSIC_API_URL || "/api/music").replace(/\/$/, "");
const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class MusicError extends Error {
  constructor(code, message, retryable = true) { super(message); this.code = code; this.retryable = retryable; }
}

let library = null;
const loadLibrary = () => (library ||= Promise.all([import("../data/song-profiles.json"), import("./song-library.js")]).then(([d, l]) => l.createLibrary(d.default || d)));

async function call(url, { fetchImpl = globalThis.fetch, signal, timeoutMs = 20000, ...init } = {}) {
  let res;
  const timeout = AbortSignal.timeout(timeoutMs);
  try { res = await fetchImpl(url, { credentials: "omit", ...init, signal: signal ? AbortSignal.any([signal, timeout]) : timeout }); }
  catch (err) {
    if (err?.name === "AbortError" && signal?.aborted) throw err;
    if (err?.name === "TimeoutError") throw new MusicError("timeout", "Song search took too long.", true);
    throw new MusicError("offline", "We couldn't reach song search.", true);
  }
  let body = null;
  try { body = await res.json(); } catch { /* handled below */ }
  if (!res.ok) throw new MusicError(body?.error?.code || "unavailable", body?.error?.message || "Song search had a problem.", body?.error?.retryable ?? res.status >= 500);
  return body;
}

// Only well-formed results reach the page
const cleanResult = r => (r && MBID.test(r.mbid) && typeof r.title === "string" && typeof r.artist === "string" ? r : null);
function cleanRecording(r) {
  if (!cleanResult(r)) return null;
  const links = (Array.isArray(r.links) ? r.links : []).filter(l => l && ["direct", "search"].includes(l.kind) && safeListeningUrl(l.url)).map(l => ({ ...l, url: safeListeningUrl(l.url) }));
  return { ...r, links };
}

const searches = new Map();
let inFlight = null;

// { results, source: "musicbrainz" | "library", notice? }
export async function searchSongs(term, opts = {}) {
  const q = term.trim().replace(/\s+/g, " ");
  if (searches.has(q.toLowerCase())) return searches.get(q.toLowerCase());
  inFlight?.abort();
  const ctl = new AbortController();
  inFlight = ctl;
  try {
    const body = await call(`${MUSIC_API}/search?q=${encodeURIComponent(q)}`, { ...opts, signal: ctl.signal });
    const out = { results: (body.results || []).map(cleanResult).filter(Boolean), source: body.source === "library" ? "library" : "musicbrainz", notice: body.notice || "" };
    searches.set(q.toLowerCase(), out);
    return out;
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    if (!(err instanceof MusicError) || !["offline", "timeout", "search_unavailable", "unavailable"].includes(err.code)) throw err;
    const lib = await loadLibrary();
    const results = lib.search(q);
    if (!results.length) throw err;
    return { results, source: "library", notice: "Song search isn't available right now, so these come from Sillage's own song library." };
  } finally {
    if (inFlight === ctl) inFlight = null;
  }
}

// One recording with listening links
export async function getRecording(mbid, opts = {}) {
  if (!MBID.test(mbid)) throw new MusicError("invalid_input", "That isn't a recording we know.", false);
  try {
    const body = await call(`${MUSIC_API}/recording/${mbid}`, opts);
    const rec = cleanRecording(body.recording);
    if (!rec) throw new MusicError("invalid_output", "The song details came back incomplete.");
    return rec;
  } catch (err) {
    if (!(err instanceof MusicError) || err.code === "not_found") throw err;
    const lib = await loadLibrary();
    const rec = lib.recording(mbid);
    if (!rec) throw err;
    return { ...rec, links: listeningLinks({ title: rec.title, artist: rec.artist }), source: "library" };
  }
}

// { recording, canonical: { source, review_status?, reading? , status?, code? }, personal }
export async function interpretSong(mbid, context = "", opts = {}) {
  let body;
  try {
    body = await call(`${MUSIC_API}/interpret`, {
      ...opts, timeoutMs: 95_000, method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(context ? { mbid, context } : { mbid }),
    });
  } catch (err) {
    // The service is out of reach: a library reading still works (without the association)
    if (!(err instanceof MusicError) || !["offline", "timeout", "lookup_unavailable", "unavailable", "internal"].includes(err.code)) throw err;
    const lib = await loadLibrary();
    const entry = lib.get(mbid);
    if (!entry) throw err;
    body = {
      canonical: { source: entry.review_status === "reviewed" ? "reviewed" : "library", review_status: entry.review_status, reading: entry.reading },
      personal: context ? { status: "unavailable", code: err.code } : null,
      offline: true,
    };
  }
  const c = body.canonical || {};
  let canonical = { source: "none", status: c.status || "unavailable", code: c.code };
  if (c.reading) {
    const v = validateSongReading(c.reading);
    canonical = v.ok ? { source: c.source, review_status: c.review_status === "reviewed" && c.source === "reviewed" ? "reviewed" : "unreviewed", reading: v.value } : { source: "none", status: "unavailable", code: "invalid_output" };
  }
  let personal = body.personal || null;
  if (personal?.status === "analyzed") {
    const v = validateAnalysis(personal.analysis);
    personal = v.ok && v.value.status === "analyzed" ? { status: "analyzed", analysis: v.value } : { status: "unavailable", code: "invalid_output" };
  }
  return { canonical, personal, offline: !!body.offline };
}
