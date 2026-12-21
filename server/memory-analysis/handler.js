// HTTP handler for POST /api/analyze-memory, written against the standard fetch
// Request and Response so it runs in a Cloudflare Worker (server/worker.js) and in the
// Vite dev server (vite.config.js).
//
// Privacy: the memory text is used for this one request and then dropped. It is never
// stored, and log lines carry only status, timing, a length bucket and error codes.
import { analyzeMemory, makeClient, AnalysisError } from "./analyze.js";

export const LIMITS = {
  // Only an empty or near-empty box is turned away here: "Grandma's kitchen" or "Old jacket"
  // is a memory. Whether there is enough to read is the reader's judgment, not a length.
  minChars: 3,
  minLetters: 3,
  maxChars: 800,          // the textarea allows 600; a little slack for pasted text
  maxBodyBytes: 4096,
  perClientWindowMs: 10 * 60_000,
  perClientMax: 8,        // memories per visitor per 10 minutes
  dailyMax: 500,          // memories per server instance per day (cost guard)
};

// Best effort, per server instance. A multi-instance host needs a shared store
// (for example Cloudflare's rate limiting binding) for strict limits.
export function createRateLimiter({ windowMs, max, dailyMax, now = () => Date.now() }) {
  const hits = new Map();
  let day = "", dayCount = 0;
  return {
    check(key) {
      const t = now();
      const today = new Date(t).toISOString().slice(0, 10);
      if (today !== day) { day = today; dayCount = 0; }
      if (dayCount >= dailyMax) return { ok: false, retryAfter: 3600 };
      const recent = (hits.get(key) || []).filter(x => t - x < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return { ok: false, retryAfter: Math.ceil((windowMs - (t - recent[0])) / 1000) };
      }
      recent.push(t);
      hits.set(key, recent);
      dayCount++;
      if (hits.size > 5000) for (const [k, v] of hits) if (t - v[v.length - 1] >= windowMs) hits.delete(k);
      return { ok: true };
    },
  };
}

function lengthBucket(n) { return n < 100 ? "<100" : n < 300 ? "100-299" : n < 600 ? "300-599" : "600+"; }

// Origins: shared by every API handler (memory, music, rerank).
const allowedOrigins = env => (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);

// CORS lets an allowed site's pages read the reply in the browser. On its own it doesn't
// stop anyone calling the API, so originAllowed is checked before any POST does work.
export function corsHeaders(request, env, methods = "POST, OPTIONS") {
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins(env).includes(origin)) return {};
  return { "access-control-allow-origin": origin, "access-control-allow-methods": methods, "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "origin" };
}

// A POST is answered only when its Origin header is one of ALLOWED_ORIGINS, or the API's
// own origin (same-origin pages, such as the dev server). Browsers always send Origin on a
// POST, so Sillage's pages pass, other websites are refused, and a script that sends no
// Origin is refused too. A script can still forge the header: this stops casual use of the
// API, and the spending caps (docs/ROADMAP.md, P0.2) are the guard against the rest.
export function originAllowed(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  return allowedOrigins(env).includes(origin) || origin === new URL(request.url).origin;
}

export const forbiddenOrigin = () => new Response(JSON.stringify({ error: { code: "forbidden_origin", message: "This service only answers Sillage's own pages.", retryable: false } }), { status: 403, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function json(body, status, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra },
  });
}

function fail(code, message, status, { retryable = false, headers = {} } = {}) {
  return json({ error: { code, message, retryable } }, status, headers);
}

// Control, zero-width and text-direction characters
const INVISIBLE = new RegExp("[\\u0000-\\u0008\\u000b-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u2064\\ufeff]", "g");

// Normalize the memory: strip invisible characters, collapse runs of whitespace
export function cleanMemory(text) {
  return text.normalize("NFC").replace(INVISIBLE, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function createHandler({ env = {}, client, limiter, log = line => console.log(JSON.stringify(line)), now = () => Date.now() } = {}) {
  limiter ||= createRateLimiter({ windowMs: LIMITS.perClientWindowMs, max: LIMITS.perClientMax, dailyMax: Number(env.MEMORY_DAILY_MAX) || LIMITS.dailyMax, now });
  let lazyClient = client;

  return async function handle(request, { clientKey = "anonymous" } = {}) {
    const started = now();
    const cors = corsHeaders(request, env);
    const record = (status, extra = {}) => log({ event: "memory_analysis", status, ms: now() - started, ...extra });
    const withCors = res => { Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v)); return res; };

    if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
    if (request.method !== "POST") return withCors(fail("method_not_allowed", "Use POST.", 405, { headers: { allow: "POST, OPTIONS" } }));
    if (!originAllowed(request, env)) { record("forbidden_origin"); return withCors(forbiddenOrigin()); }
    if (!(request.headers.get("content-type") || "").includes("application/json")) return withCors(fail("invalid_input", "Send the memory as JSON.", 415));

    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > LIMITS.maxBodyBytes) return withCors(fail("too_long", "That memory is too long. Keep it under 600 characters.", 413));
    let body;
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).length > LIMITS.maxBodyBytes) return withCors(fail("too_long", "That memory is too long. Keep it under 600 characters.", 413));
      body = JSON.parse(raw);
    } catch { return withCors(fail("invalid_input", "The request could not be read.", 400)); }

    if (!body || typeof body.memory !== "string") return withCors(fail("invalid_input", "Describe a memory to read.", 400));
    const memory = cleanMemory(body.memory);
    if (memory.length > LIMITS.maxChars) return withCors(fail("too_long", "That memory is too long. Keep it under 600 characters.", 413));
    if (memory.length < LIMITS.minChars || (memory.match(/\p{L}/gu) || []).length < LIMITS.minLetters) {
      return withCors(fail("too_short", "Tell us about a moment. A few words is enough.", 400));
    }

    const gate = limiter.check(clientKey);
    if (!gate.ok) {
      record("rate_limited");
      return withCors(fail("rate_limited", "You've described a lot of memories in a short time. Take a breath and try again in a few minutes.", 429, { retryable: true, headers: { "retry-after": String(gate.retryAfter) } }));
    }

    try {
      lazyClient ||= makeClient(env);
      const { analysis, warnings } = await analyzeMemory(memory, { client: lazyClient });
      record("ok", { analysis_status: analysis.status, chars: lengthBucket(memory.length), warnings: warnings.length });
      return withCors(json({ analysis }, 200));
    } catch (err) {
      if (err instanceof AnalysisError) {
        record("error", { code: err.code, chars: lengthBucket(memory.length) });
        return withCors(fail(err.code, err.message, err.status, { retryable: err.retryable }));
      }
      // Unexpected: log the error type only, never the message (it could echo input)
      record("error", { code: "internal", type: err?.constructor?.name || typeof err });
      return withCors(fail("internal", "Something went wrong reading that memory.", 500, { retryable: true }));
    }
  };
}
