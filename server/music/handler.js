// HTTP handler for the music feature, on standard fetch Request and Response so it runs
// in the Cloudflare Worker (server/worker.js) and the Vite dev server (vite.config.js).
//
//   GET  /api/music/search?q=...          ranked MusicBrainz recordings
//   GET  /api/music/recording/<mbid>      one recording with its listening links
//   POST /api/music/interpret             { mbid, context? } -> the song's reading
//
// Interpretation order for a recording (the first that applies wins):
//   1. a reviewed profile in data/song-profiles.json
//   2. a saved interpretation: an unreviewed library profile, or one this server made earlier
//   3. a new Claude interpretation, when Claude is set up and within budget
//   4. the visitor's own association (read with the memory reader), alongside or alone
//   5. an honest "not enough to go on" state
// Playback never enters into it: no audio is fetched, played or analyzed anywhere.
//
// Privacy: the visitor's association is used for that one request. It is never cached,
// stored or logged; log lines carry only status, timing, sources and counts.
import songLibraryDoc from "../../data/song-profiles.json" with { type: "json" };
import { createLibrary } from "../../js/song-library.js";
import { listeningLinks } from "../../js/music-links.js";
import { INTERPRETATION_VERSION } from "../../js/song-interpretation-schema.js";
import { createRateLimiter, cleanMemory, LIMITS as MEMORY_LIMITS } from "../memory-analysis/handler.js";
import { analyzeMemory, makeClient, AnalysisError } from "../memory-analysis/analyze.js";
import { createMusicBrainz, createTtlCache, MusicBrainzError, DEFAULT_USER_AGENT } from "./musicbrainz.js";
import { searchRecordings, normalizeRecording, cleanQuery, QUERY_LIMITS, MBID } from "./recordings.js";
import { interpretSong } from "./interpret.js";

export const LIMITS = {
  maxBodyBytes: 2048,
  maxContextChars: 400,
  search: { windowMs: 10 * 60_000, max: 40 },       // searches per visitor per 10 minutes
  interpret: { windowMs: 10 * 60_000, max: 8 },     // readings per visitor per 10 minutes
  claudeDailyMax: 300,                                // Claude calls per server instance per day (cost guard)
  cacheTtlMs: 30 * 24 * 60 * 60_000,                 // saved interpretations
};

function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "origin" };
}
function json(body, status, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra } });
}
const fail = (code, message, status, { retryable = false, headers = {} } = {}) => json({ error: { code, message, retryable } }, status, headers);

export function createMusicHandler({
  env = {}, mb, client, library = createLibrary(songLibraryDoc), interpretCache = createTtlCache({ max: 2000 }), sharedCache = null,
  log = line => console.log(JSON.stringify(line)), now = () => Date.now(), interpret = interpretSong, readMemory = analyzeMemory,
} = {}) {
  mb ||= createMusicBrainz({ userAgent: env.MUSICBRAINZ_USER_AGENT || DEFAULT_USER_AGENT, sharedCache });
  const searchLimiter = createRateLimiter({ windowMs: LIMITS.search.windowMs, max: LIMITS.search.max, dailyMax: Number(env.MUSIC_SEARCH_DAILY_MAX) || 5000, now });
  const interpretLimiter = createRateLimiter({ windowMs: LIMITS.interpret.windowMs, max: LIMITS.interpret.max, dailyMax: Number.MAX_SAFE_INTEGER, now });
  const claudeBudget = { day: "", used: 0, max: Number(env.SONG_DAILY_MAX) || LIMITS.claudeDailyMax };
  let lazyClient = client;
  const claude = () => (lazyClient ||= makeClient(env));
  const spendClaude = () => {
    const today = new Date(now()).toISOString().slice(0, 10);
    if (today !== claudeBudget.day) { claudeBudget.day = today; claudeBudget.used = 0; }
    if (claudeBudget.used >= claudeBudget.max) return false;
    claudeBudget.used++;
    return true;
  };

  // A recording with its listening links. Library entries answer when MusicBrainz can't.
  async function getRecording(mbid) {
    try {
      const raw = await mb.lookupRecording(mbid);
      const rec = normalizeRecording(raw);
      return { ...rec, isrcs: (raw.isrcs || []).slice(0, 5), links: listeningLinks({ title: rec.title, artist: rec.artist, relations: raw.relations }), source: "musicbrainz" };
    } catch (err) {
      const lib = library.recording(mbid);
      if (lib && err instanceof MusicBrainzError && err.code !== "not_found") return { ...lib, isrcs: [], links: listeningLinks({ title: lib.title, artist: lib.artist }), source: "library" };
      throw err;
    }
  }

  // Steps 1 to 3 of the interpretation order, for the song itself
  async function canonicalReading(rec) {
    const entry = library.get(rec.mbid);
    if (entry?.review_status === "reviewed") return { source: "reviewed", review_status: "reviewed", reading: entry.reading, reviewed: entry.last_reviewed };
    if (entry) return { source: "library", review_status: "unreviewed", reading: entry.reading };
    const key = `${rec.mbid}:${INTERPRETATION_VERSION}`;
    let saved = interpretCache.get(key);
    if (saved === undefined && sharedCache) { try { saved = (await sharedCache.get(`https://cache.sillage/song/${key}`)) ?? undefined; } catch { /* ignore */ } }
    if (saved) return { ...saved, source: "cached" };
    if (!spendClaude()) return { source: "none", status: "unavailable", code: "budget" };
    try {
      const { reading } = await interpret(rec, { client: claude() });
      const result = { source: "generated", review_status: "unreviewed", reading, created: new Date(now()).toISOString() };
      // Saved so the same recording never costs a second call. An insufficient reading is kept for a day only.
      const ttl = reading.status === "interpreted" ? LIMITS.cacheTtlMs : 24 * 60 * 60_000;
      interpretCache.set(key, result, ttl);
      if (sharedCache) { try { await sharedCache.put(`https://cache.sillage/song/${key}`, result, Math.round(ttl / 1000)); } catch { /* ignore */ } }
      return result;
    } catch (err) {
      if (err instanceof AnalysisError) return { source: "none", status: "unavailable", code: err.code };
      throw err;
    }
  }

  // Step 4: the visitor's own association, read like a memory, never stored
  async function personalReading(context) {
    if (!context) return null;
    const text = cleanMemory(context);
    if (text.length < MEMORY_LIMITS.minChars || (text.match(/\p{L}/gu) || []).length < 8) return { status: "too_short" };
    if (!spendClaude()) return { status: "unavailable", code: "budget" };
    try {
      const { analysis } = await readMemory(text, { client: claude() });
      return analysis.status === "analyzed" ? { status: "analyzed", analysis } : { status: analysis.status };
    } catch (err) {
      if (err instanceof AnalysisError) return { status: err.code === "declined" ? "declined" : "unavailable", code: err.code };
      throw err;
    }
  }

  return async function handle(request, { clientKey = "anonymous" } = {}) {
    const started = now();
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    const withCors = res => { Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v)); return res; };
    const record = (event, status, extra = {}) => log({ event, status, ms: now() - started, ...extra });
    if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
    const path = url.pathname.replace(/^.*\/api\/music/, "");

    /* ---------- search ---------- */
    if (path === "/search") {
      if (request.method !== "GET") return withCors(fail("method_not_allowed", "Use GET.", 405));
      const q = cleanQuery(url.searchParams.get("q"));
      if (q.length < QUERY_LIMITS.min) return withCors(fail("invalid_input", "Type a song title, an artist or both.", 400));
      if (q.length > QUERY_LIMITS.max) return withCors(fail("invalid_input", "That search is too long.", 400));
      const gate = searchLimiter.check(clientKey);
      if (!gate.ok) { record("music_search", "rate_limited"); return withCors(fail("rate_limited", "That's a lot of searches in a short time. Try again in a few minutes.", 429, { retryable: true, headers: { "retry-after": String(gate.retryAfter) } })); }
      try {
        const results = await searchRecordings(mb, q);
        record("music_search", "ok", { results: results.length, source: "musicbrainz" });
        return withCors(json({ results, source: "musicbrainz" }, 200));
      } catch (err) {
        if (!(err instanceof MusicBrainzError)) { record("music_search", "error", { code: "internal", type: err?.constructor?.name }); return withCors(fail("internal", "Song search had a problem.", 500, { retryable: true })); }
        const results = library.search(q);
        record("music_search", "fallback", { code: err.code, results: results.length, source: "library" });
        if (results.length) return withCors(json({ results, source: "library", notice: "MusicBrainz isn't answering right now, so these come from Sillage's own song library." }, 200));
        return withCors(fail(err.code === "bad_request" ? "invalid_input" : "search_unavailable", err.code === "bad_request" ? "Try typing that a different way." : "Song search isn't answering right now. Try again in a minute.", err.code === "bad_request" ? 400 : 503, { retryable: err.retryable }));
      }
    }

    /* ---------- one recording ---------- */
    const m = path.match(/^\/recording\/([^/]+)$/);
    if (m) {
      if (request.method !== "GET") return withCors(fail("method_not_allowed", "Use GET.", 405));
      const mbid = m[1].toLowerCase();
      if (!MBID.test(mbid)) return withCors(fail("invalid_input", "That isn't a MusicBrainz recording ID.", 400));
      try {
        const recording = await getRecording(mbid);
        record("music_recording", "ok", { source: recording.source, direct: recording.links.filter(l => l.kind === "direct").length });
        return withCors(json({ recording }, 200));
      } catch (err) {
        if (err instanceof MusicBrainzError) { record("music_recording", "error", { code: err.code }); return withCors(fail(err.code === "not_found" ? "not_found" : "lookup_unavailable", err.code === "not_found" ? "MusicBrainz has no recording with that ID." : "MusicBrainz isn't answering right now. Try again in a minute.", err.code === "not_found" ? 404 : 503, { retryable: err.retryable })); }
        record("music_recording", "error", { code: "internal", type: err?.constructor?.name });
        return withCors(fail("internal", "Something went wrong.", 500, { retryable: true }));
      }
    }

    /* ---------- interpretation ---------- */
    if (path === "/interpret") {
      if (request.method !== "POST") return withCors(fail("method_not_allowed", "Use POST.", 405, { headers: { allow: "POST, OPTIONS" } }));
      if (!(request.headers.get("content-type") || "").includes("application/json")) return withCors(fail("invalid_input", "Send JSON.", 415));
      if (Number(request.headers.get("content-length") || 0) > LIMITS.maxBodyBytes) return withCors(fail("too_long", "That's too long. Keep your words under 400 characters.", 413));
      let body;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).length > LIMITS.maxBodyBytes) return withCors(fail("too_long", "That's too long. Keep your words under 400 characters.", 413));
        body = JSON.parse(raw);
      } catch { return withCors(fail("invalid_input", "The request could not be read.", 400)); }
      const mbid = String(body?.mbid || "").toLowerCase();
      if (!MBID.test(mbid)) return withCors(fail("invalid_input", "Pick a song first.", 400));
      if (body.context != null && typeof body.context !== "string") return withCors(fail("invalid_input", "The association should be text.", 400));
      const context = (body.context || "").trim();
      if (context.length > LIMITS.maxContextChars) return withCors(fail("too_long", "That's too long. Keep your words under 400 characters.", 413));
      const gate = interpretLimiter.check(clientKey);
      if (!gate.ok) { record("song_interpretation", "rate_limited"); return withCors(fail("rate_limited", "That's a lot of songs in a short time. Try again in a few minutes.", 429, { retryable: true, headers: { "retry-after": String(gate.retryAfter) } })); }

      let recording;
      try { recording = await getRecording(mbid); }
      catch (err) {
        if (err instanceof MusicBrainzError) { record("song_interpretation", "error", { code: err.code }); return withCors(fail(err.code === "not_found" ? "not_found" : "lookup_unavailable", err.code === "not_found" ? "MusicBrainz has no recording with that ID." : "MusicBrainz isn't answering right now, so we can't confirm the song. Try again in a minute.", err.code === "not_found" ? 404 : 503, { retryable: err.retryable })); }
        throw err;
      }
      try {
        const [canonical, personal] = await Promise.all([canonicalReading(recording), personalReading(context)]);
        record("song_interpretation", "ok", {
          canonical: canonical.source, canonical_status: canonical.reading?.status || canonical.status,
          has_context: !!context, personal: personal?.status || "none",
        });
        return withCors(json({ recording, canonical, personal }, 200));
      } catch (err) {
        record("song_interpretation", "error", { code: "internal", type: err?.constructor?.name || typeof err });
        return withCors(fail("internal", "Something went wrong reading that song.", 500, { retryable: true }));
      }
    }

    return withCors(fail("not_found", "Not found.", 404));
  };
}
