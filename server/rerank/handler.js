// HTTP handler for POST /api/rerank, written against the standard fetch Request
// and Response (Cloudflare Worker or a Node/Vite middleware). It answers 404 "disabled"
// unless the server's RERANK_ENABLED is "true", so mounting it costs nothing by itself.
//
// The browser sends only: the input kind, numbers in the fragrance vocabulary,
// shortlist IDs with numeric scores, and (for memories) the person's own words.
// Fragrance descriptions come from this server's copy of data/fragrances.json,
// so the endpoint cannot be used to send arbitrary text to Claude beyond a short
// input. Nothing is stored; logs carry only status, timing and counts.
import fragrancesDoc from "../../data/fragrances.json" with { type: "json" };
import vocab from "../../data/vocabulary.v1.json" with { type: "json" };
import { createRateLimiter } from "../memory-analysis/handler.js";
import { rerank, makeClient, RerankError } from "./rerank.js";

export const LIMITS = {
  maxBodyBytes: 8192,
  maxShortlist: 25,
  maxInputChars: 600,
  perClientWindowMs: 10 * 60_000,
  perClientMax: 12,
  dailyMax: 800,
};

const CATALOG = new Map(fragrancesDoc.fragrances.map(f => [f.id, f]));

function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "origin" };
}

function json(body, status) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
const fail = (code, message, status) => json({ error: { code, message } }, status);

// Returns { value } or { error }
export function validateRequest(body) {
  if (!body || typeof body !== "object") return { error: "body must be an object" };
  if (!["song", "memory"].includes(body.kind)) return { error: "kind must be song or memory" };
  if (body.inputText != null && (typeof body.inputText !== "string" || body.inputText.length > LIMITS.maxInputChars)) return { error: "inputText too long" };
  if (!Array.isArray(body.shortlist) || !body.shortlist.length || body.shortlist.length > LIMITS.maxShortlist) return { error: "shortlist must have 1 to 25 entries" };
  const seen = new Set();
  for (const c of body.shortlist) {
    if (typeof c?.id !== "string" || !CATALOG.has(c.id)) return { error: "unknown fragrance id" };
    if (seen.has(c.id)) return { error: "duplicate fragrance id" };
    seen.add(c.id);
    if (typeof c.numericScore !== "number" || !Number.isFinite(c.numericScore)) return { error: "numericScore must be a number" };
  }
  const target = {};
  for (const [g, attrs] of Object.entries(body.target || {})) {
    const def = vocab.groups[g];
    if (!def || typeof attrs !== "object") return { error: `unknown group ${g}` };
    target[g] = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (!(k in def.attributes) || typeof v !== "number" || v < 0 || v > 1) return { error: `bad attribute ${g}.${k}` };
      target[g][k] = v;
    }
  }
  return { value: { kind: body.kind, inputText: body.inputText?.trim() || null, target, shortlist: body.shortlist.map(c => ({ id: c.id, numericScore: c.numericScore })) } };
}

export function createRerankHandler({ env = {}, client, limiter, log = line => console.log(JSON.stringify(line)), now = () => Date.now() } = {}) {
  limiter ||= createRateLimiter({ windowMs: LIMITS.perClientWindowMs, max: LIMITS.perClientMax, dailyMax: Number(env.RERANK_DAILY_MAX) || LIMITS.dailyMax, now });
  let lazyClient = client;

  return async function handle(request, { clientKey = "anonymous" } = {}) {
    const started = now();
    const cors = corsHeaders(request, env);
    const withCors = res => { Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v)); return res; };
    const record = (status, extra = {}) => log({ event: "rerank", status, ms: now() - started, ...extra });

    // Off unless the server says otherwise: a paid Claude call per match is opt-in
    if (env.RERANK_ENABLED !== "true") return withCors(fail("disabled", "Reranking is turned off on this server.", 404));
    if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
    if (request.method !== "POST") return withCors(fail("method_not_allowed", "Use POST.", 405));
    if (!(request.headers.get("content-type") || "").includes("application/json")) return withCors(fail("invalid_input", "Send JSON.", 415));
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > LIMITS.maxBodyBytes) return withCors(fail("too_large", "Request too large.", 413));
    let body;
    try { body = JSON.parse(raw); } catch { return withCors(fail("invalid_input", "Request is not valid JSON.", 400)); }
    const v = validateRequest(body);
    if (v.error) { record(400, { code: "invalid_input" }); return withCors(fail("invalid_input", v.error, 400)); }

    const gate = limiter.check(clientKey);
    if (!gate.ok) { record(429); const res = fail("rate_limited", "Too many requests. Try again later.", 429); res.headers.set("retry-after", String(gate.retryAfter)); return withCors(res); }

    try {
      lazyClient ||= makeClient(env);
      const result = await rerank(v.value, CATALOG, { client: lazyClient });
      record(200, { candidates: v.value.shortlist.length, returned: result.rankings.length, dropped: result.dropped });
      return withCors(json(result, 200));
    } catch (err) {
      if (err instanceof RerankError) { record(err.status, { code: err.code }); return withCors(fail(err.code, err.message, err.status)); }
      record(500, { code: "internal" });
      return withCors(fail("internal", "Something went wrong.", 500));
    }
  };
}
