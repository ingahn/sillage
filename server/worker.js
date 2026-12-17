// Cloudflare Worker entry for Sillage's API (see wrangler.toml). The static site stays on
// GitHub Pages.
//   npx wrangler secret put ANTHROPIC_API_KEY
//   npx wrangler deploy
// Routes:
//   POST /api/analyze-memory         Describe a memory (server/memory-analysis/)
//   GET  /api/music/search           MusicBrainz song search (server/music/)
//   GET  /api/music/recording/<id>   one recording and its listening links
//   POST /api/music/interpret        the song's reading (library, saved, or Claude)
//   POST /api/rerank                 optional contextual reranking (server/rerank/), off
//                                    unless RERANK_ENABLED is "true" (see wrangler.toml)
// Set the repository variables MEMORY_API_URL (this worker + /api/analyze-memory) and
// MUSIC_API_URL (this worker + /api/music) so the build points the site at it.
import { createHandler } from "./memory-analysis/handler.js";
import { createMusicHandler } from "./music/handler.js";
import { createRerankHandler } from "./rerank/handler.js";

let handleMemory, handleMusic, handleRerank;

// The Worker's Cache API as the music client's shared cache, so MusicBrainz answers and
// saved song readings are reused across requests (per Cloudflare location).
function cacheApi() {
  if (typeof caches === "undefined" || !caches.default) return null;
  return {
    async get(key) {
      const hit = await caches.default.match(new Request(key));
      return hit ? hit.json() : undefined;
    },
    async put(key, value, ttlSeconds) {
      await caches.default.put(new Request(key), new Response(JSON.stringify(value), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${ttlSeconds}` } }));
    },
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const clientKey = request.headers.get("cf-connecting-ip") || "anonymous";
    if (url.pathname === "/api/analyze-memory") {
      handleMemory ||= createHandler({ env });
      return handleMemory(request, { clientKey });
    }
    if (url.pathname.startsWith("/api/music/")) {
      handleMusic ||= createMusicHandler({ env, sharedCache: cacheApi() });
      return handleMusic(request, { clientKey });
    }
    if (url.pathname === "/api/rerank") {
      handleRerank ||= createRerankHandler({ env });
      return handleRerank(request, { clientKey });
    }
    return new Response("Not found", { status: 404 });
  },
};
