// Phase G: contextual reranking is optional, off by default, and tests never pay for it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { rerankerFromEnv } from "../js/engine/rerank.js";
import { createRerankHandler } from "../server/rerank/handler.js";
import { RERANK } from "../js/engine/config.js";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the site reranks only when the build names an endpoint", () => {
  for (const env of [{}, { VITE_RERANK_URL: "" }, { VITE_RERANK_URL: "  " }, { VITE_RERANK_URL: "http://example.com/api/rerank" }, { VITE_RERANK_URL: "//evil.example/api" }, { VITE_RERANK_URL: "javascript:alert(1)" }])
    assert.equal(rerankerFromEnv(env), null, JSON.stringify(env));
  assert.ok(rerankerFromEnv({ VITE_RERANK_URL: "https://sillage.example.workers.dev/api/rerank" }));
  assert.ok(rerankerFromEnv({ VITE_RERANK_URL: "/api/rerank" }));
  assert.match(read("js/app.js"), /rerankerFromEnv\(import\.meta\.env\)/);
  // Nothing in the repository turns it on
  assert.doesNotMatch(read(".github/workflows/deploy.yml"), /VITE_RERANK_URL:\s*["']?https?:/);
  assert.match(read("wrangler.toml"), /RERANK_ENABLED = "false"/);
});

test("the rerank endpoint is disabled unless the server turns it on, and never calls Claude then", async () => {
  let calls = 0;
  const client = { beta: { messages: { create: async () => { calls++; throw new Error("should not be called"); } } } };
  const body = JSON.stringify({ kind: "song", shortlist: [{ id: "lelabo-santal-33", numericScore: .5 }], target: {} });
  const req = () => new Request("http://localhost/api/rerank", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body });
  for (const env of [{}, { RERANK_ENABLED: "false" }, { RERANK_ENABLED: "1" }, { RERANK_ENABLED: "TRUE" }]) {
    const res = await createRerankHandler({ env, client, log: () => {} })(req());
    assert.equal(res.status, 404, JSON.stringify(env));
    assert.equal((await res.json()).error.code, "disabled");
  }
  assert.equal(calls, 0);
  const on = await createRerankHandler({ env: { RERANK_ENABLED: "true" }, client, log: () => {} })(req());
  assert.notEqual(on.status, 404);
  assert.equal(calls, 1, "turned on, it reaches the (fake) client");
});

test("the browser waits longer than the server's single rerank attempt", () => {
  const src = read("server/rerank/rerank.js");
  const t = Number(src.match(/timeout: ([\d_]+)/)[1].replace(/_/g, "")), r = Number(src.match(/maxRetries: (\d+)/)[1]);
  assert.ok(t * (r + 1) < RERANK.timeoutMs, `server ${t * (r + 1)} ms vs browser ${RERANK.timeoutMs} ms`);
});

test("tests cannot make a paid API call", async () => {
  assert.equal(typeof globalThis.__SILLAGE_PAID_CALLS_BLOCKED__, "number", "run tests with npm test (tests/setup/no-paid-calls.mjs)");
  const before = globalThis.__SILLAGE_PAID_CALLS_BLOCKED__;
  const client = new Anthropic({ apiKey: "sk-test-not-a-real-key", maxRetries: 0 });
  await assert.rejects(client.messages.create({ model: "claude-opus-5-5", max_tokens: 16, messages: [{ role: "user", content: "hi" }] }));
  assert.equal(globalThis.__SILLAGE_PAID_CALLS_BLOCKED__, before + 1, "the request was stopped before leaving the machine");
  // Live checks stay outside npm test
  assert.match(JSON.parse(read("package.json")).scripts.test, /--import \.\/tests\/setup\/no-paid-calls\.mjs/);
  assert.ok(!/\.test\.(m?js)$/.test("understanding.live.mjs"));
});

test("an enabled reranker still refuses other sites", async () => {
  let calls = 0;
  const client = { beta: { messages: { create: async () => { calls++; throw new Error("x"); } } } };
  const handle = createRerankHandler({ env: { RERANK_ENABLED: "true", ALLOWED_ORIGINS: "https://ingahn.github.io" }, client, log: () => {} });
  const req = origin => new Request("https://api.example/api/rerank", { method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: "{}" });
  assert.equal((await handle(req("https://evil.example"))).status, 403);
  assert.equal((await handle(req(null))).status, 403);
  assert.equal(calls, 0);
});
