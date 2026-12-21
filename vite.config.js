import { defineConfig, loadEnv } from "vite";

// Serves the API from the dev server, so Describe a memory and Music match work locally:
//   POST /api/analyze-memory   (server/memory-analysis/)
//   /api/music/*               (server/music/: MusicBrainz search, listening links, song readings)
//   POST /api/rerank           (server/rerank/, answers "disabled" unless RERANK_ENABLED=true)
// Credentials stay on the server: ANTHROPIC_API_KEY (from the shell or an untracked
// .env.local) or an `ant auth login` sign-in. Only VITE_ variables ever reach the browser
// bundle, and none of them is a secret.
function api(env) {
  return {
    name: "sillage-api",
    async configureServer(server) {
      const { createHandler } = await import("./server/memory-analysis/handler.js");
      const { createMusicHandler } = await import("./server/music/handler.js");
      const { createRerankHandler } = await import("./server/rerank/handler.js");
      const routes = [["/api/analyze-memory", createHandler({ env }), 8192], ["/api/music", createMusicHandler({ env }), 4096], ["/api/rerank", createRerankHandler({ env }), 8192]];
      for (const [prefix, handle, maxBytes] of routes) {
        server.middlewares.use(prefix, async (req, res) => {
          const chunks = [];
          let size = 0;
          for await (const c of req) { size += c.length; if (size > maxBytes) break; chunks.push(c); }
          // The real host, so the page's own Origin matches (server/memory-analysis/handler.js originAllowed)
          const request = new Request(`http://${req.headers.host || "localhost"}${req.originalUrl}`, {
            method: req.method,
            headers: Object.entries(req.headers).filter(([, v]) => typeof v === "string"),
            body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
          });
          const response = await handle(request, { clientKey: req.socket.remoteAddress || "local" });
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        });
      }
    },
  };
}

// The site's full address for link previews (index.html, og: tags), which must be absolute.
// The GitHub Pages address by default; preview/build.sh sets SITE_URL to the preview's.
const siteUrl = () => ({
  name: "sillage-site-url",
  transformIndexHtml: html => html.replaceAll("__SITE_URL__", (process.env.SITE_URL || "https://ingahn.github.io/sillage").replace(/\/$/, "")),
});

// "./" keeps every link relative, so the built site works at
// https://ingahn.github.io/sillage/ as well as on Netlify or locally.
export default defineConfig(({ mode }) => ({
  base: "./",
  // The reading model library loads only when the on-device memory reader is needed
  build: { assetsDir: "bundle", chunkSizeWarningLimit: 600 },
  server: { port: 5173, strictPort: true },
  plugins: [api(loadEnv(mode, process.cwd(), "")), siteUrl()],
}));
