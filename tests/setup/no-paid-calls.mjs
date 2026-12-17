// Loaded before every `npm test` file (package.json: node --import). Tests must never make
// a billed request: any fetch to the Anthropic API fails here, before it leaves the machine,
// and is counted so a test can prove the guard is on. Live checks that do call the API
// (tests/live/, `npm run test:live`) run without this file and only when asked for.
const PAID_HOSTS = new Set(["api.anthropic.com"]);
if (process.env.ANTHROPIC_BASE_URL) { try { PAID_HOSTS.add(new URL(process.env.ANTHROPIC_BASE_URL).host); } catch { /* not a URL */ } }

const realFetch = globalThis.fetch;
globalThis.__SILLAGE_PAID_CALLS_BLOCKED__ = 0;
globalThis.fetch = function guardedFetch(input, init) {
  let host = "";
  try { host = new URL(typeof input === "string" || input instanceof URL ? input : input.url).host; } catch { /* relative URL */ }
  if (PAID_HOSTS.has(host)) {
    globalThis.__SILLAGE_PAID_CALLS_BLOCKED__++;
    return Promise.reject(new Error(`Blocked a paid API request to ${host} during tests`));
  }
  return realFetch(input, init);
};
