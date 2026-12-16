// Cloudflare Worker entry for the memory analysis API (see wrangler.toml).
//   npx wrangler secret put ANTHROPIC_API_KEY
//   npx wrangler deploy
// The static site stays on GitHub Pages; set the repository variable MEMORY_API_URL to
// this worker's URL plus /api/analyze-memory so the build points the memory feature at it.
import { createHandler } from "./memory-analysis/handler.js";

let handle;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/analyze-memory") return new Response("Not found", { status: 404 });
    handle ||= createHandler({ env });
    return handle(request, { clientKey: request.headers.get("cf-connecting-ip") || "anonymous" });
  },
};
