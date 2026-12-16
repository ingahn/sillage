import { defineConfig, loadEnv } from "vite";

// Serves POST /api/analyze-memory from the dev server, so Describe a memory works
// locally. Credentials stay on the server: ANTHROPIC_API_KEY (from the shell or an
// untracked .env.local) or an `ant auth login` sign-in. Only VITE_ variables ever
// reach the browser bundle.
function memoryApi(env) {
  return {
    name: "sillage-memory-api",
    async configureServer(server) {
      const { createHandler } = await import("./server/memory-analysis/handler.js");
      const handle = createHandler({ env });
      server.middlewares.use("/api/analyze-memory", async (req, res) => {
        const chunks = [];
        let size = 0;
        for await (const c of req) { size += c.length; if (size > 8192) break; chunks.push(c); }
        const request = new Request(`http://localhost${req.originalUrl}`, {
          method: req.method,
          headers: Object.entries(req.headers).filter(([, v]) => typeof v === "string"),
          body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
        });
        const response = await handle(request, { clientKey: req.socket.remoteAddress || "local" });
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await response.arrayBuffer()));
      });
    },
  };
}

// "./" keeps every link relative, so the built site works at
// https://ingahn.github.io/sillage/ as well as on Netlify or locally.
export default defineConfig(({ mode }) => ({
  base: "./",
  // The reading model library loads only when someone uses Music match
  build: { assetsDir: "bundle", chunkSizeWarningLimit: 600 },
  server: { port: 5173, strictPort: true },
  plugins: [memoryApi(loadEnv(mode, process.cwd(), ""))],
}));
