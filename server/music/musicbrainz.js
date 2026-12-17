// MusicBrainz web service client (https://musicbrainz.org/doc/MusicBrainz_API).
//
// Rules this client keeps (checked Dec 16 2026, see docs/MUSIC.md):
//   - At most 1 request per second on average from one IP. Every request from this
//     server instance goes through one queue spaced minIntervalMs apart, so the limit
//     holds for every visitor together, not per browser.
//   - A User-Agent of the form "App/version ( contact )". Browsers cannot set one, which
//     is one reason search runs on the server and not in the page.
//   - 503 means "slow down" (per IP or MusicBrainz's global limit). The client waits for
//     Retry-After (capped) and tries again a limited number of times, then gives up with a
//     clear error instead of hammering.
//   - Only core data is requested (recordings, artist credits, releases, ISRCs, URL
//     relationships), which MusicBrainz licenses as CC0. Tags, genres and ratings are
//     CC BY-NC-SA and are never requested or stored.
// Responses are cached (TTL, size-capped) so repeat searches and lookups cost nothing.

export const DEFAULT_USER_AGENT = "Sillage/1.0 ( https://ingahn.github.io/sillage/ )";
const BASE = "https://musicbrainz.org/ws/2/";

export class MusicBrainzError extends Error {
  constructor(code, message, { status = 503, retryable = true } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

// A small TTL cache with a size cap (oldest entries go first)
export function createTtlCache({ max = 500, now = () => Date.now() } = {}) {
  const map = new Map();
  return {
    get(key) {
      const hit = map.get(key);
      if (!hit) return undefined;
      if (hit.expires <= now()) { map.delete(key); return undefined; }
      return hit.value;
    },
    set(key, value, ttlMs) {
      map.delete(key);
      map.set(key, { value, expires: now() + ttlMs });
      while (map.size > max) map.delete(map.keys().next().value);
    },
    get size() { return map.size; },
  };
}

const realSleep = ms => new Promise(r => setTimeout(r, ms));

export function createMusicBrainz({
  userAgent = DEFAULT_USER_AGENT,
  fetchImpl = globalThis.fetch,
  minIntervalMs = 1100,
  timeoutMs = 8000,
  retries = 2,
  maxRetryWaitMs = 3000,
  cache = createTtlCache(),
  sharedCache = null,          // optional { get(key), put(key, value, ttlSeconds) }, e.g. the Worker's Cache API
  now = () => Date.now(),
  sleep = realSleep,
} = {}) {
  let last = -Infinity;
  let queue = Promise.resolve();
  let sent = 0;

  // Serialize every request through one queue, spaced apart
  function slot() {
    const turn = queue.then(async () => {
      const wait = last + minIntervalMs - now();
      if (wait > 0) await sleep(wait);
      last = now();
    });
    queue = turn.catch(() => {});
    return turn;
  }

  async function once(url) {
    await slot();
    sent++;
    let res;
    try {
      res = await fetchImpl(url, { headers: { "user-agent": userAgent, accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError") throw new MusicBrainzError("timeout", "MusicBrainz took too long to answer.", { status: 504 });
      throw new MusicBrainzError("unavailable", "MusicBrainz could not be reached.");
    }
    return res;
  }

  async function get(path, params, ttlMs) {
    const qs = new URLSearchParams({ ...params, fmt: "json" });
    const url = `${BASE}${path}?${qs}`;
    const cached = cache.get(url);
    if (cached !== undefined) return cached;
    if (sharedCache) {
      try {
        const hit = await sharedCache.get(url);
        if (hit !== undefined && hit !== null) { cache.set(url, hit, ttlMs); return hit; }
      } catch { /* a cache problem never blocks a request */ }
    }

    for (let attempt = 0; ; attempt++) {
      const res = await once(url);
      if (res.ok) {
        let body;
        try { body = await res.json(); } catch { throw new MusicBrainzError("bad_response", "MusicBrainz sent something unreadable.", { status: 502 }); }
        cache.set(url, body, ttlMs);
        if (sharedCache) { try { await sharedCache.put(url, body, Math.round(ttlMs / 1000)); } catch { /* ignore */ } }
        return body;
      }
      if (res.status === 404) throw new MusicBrainzError("not_found", "MusicBrainz has no such recording.", { status: 404, retryable: false });
      if (res.status === 400) throw new MusicBrainzError("bad_request", "MusicBrainz could not read that search.", { status: 400, retryable: false });
      if ((res.status === 503 || res.status === 429) && attempt < retries) {
        const after = Number(res.headers.get("retry-after"));
        await sleep(Math.min(maxRetryWaitMs, Number.isFinite(after) && after > 0 ? after * 1000 : 1000 * (attempt + 1)));
        continue;
      }
      if (res.status === 503 || res.status === 429) throw new MusicBrainzError("rate_limited", "MusicBrainz is busy right now.", { status: 503 });
      throw new MusicBrainzError("unavailable", "MusicBrainz had a problem.", { status: 502 });
    }
  }

  return {
    // Lucene recording search. limit 1 to 100.
    searchRecordings(query, { limit = 100 } = {}) {
      return get("recording", { query, limit: String(Math.max(1, Math.min(100, limit))) }, 60 * 60_000);
    },
    // One recording with what the listening card needs
    lookupRecording(mbid) {
      return get(`recording/${mbid}`, { inc: "artist-credits+isrcs+url-rels+releases+release-groups" }, 24 * 60 * 60_000);
    },
    get requestsSent() { return sent; },
  };
}
