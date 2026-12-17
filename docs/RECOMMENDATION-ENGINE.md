# Shared recommendation engine

`js/engine/` turns a song or memory reading into three fragrance picks. It scores against the schema v1 profiles in `data/fragrances.json` (see `docs/FRAGRANCE-DATA.md`).

## Pipeline

1. **Target profile** (`target.js`). The analyzers' output is mapped into the fragrance vocabulary. Values run from 0 to 1. 0 means evaluated and absent; null means unknown. Unmeasured sensory scales stay null. `validateTarget` rejects unknown groups, unknown attributes and out-of-range values.
2. **Attribute similarity** (`similarity.js`). There is a separate score for emotional, atmospheric, sensory (the `dimensions` spectrum), textural, narrative and olfactory.
   - Intensity groups use weighted Ruzicka similarity (sum of min over sum of max). Identical profiles score 1; disjoint profiles score 0.
   - Spectrum groups use closeness on each scale, weighted by how far the input is from neutral.
   - A null on either side is skipped. It counts against coverage instead.
3. **Weights** (`config.js` `GROUP_WEIGHTS`). Song and memory have different base weights. Each group is multiplied by the input's confidence in it, so unsure groups hand their weight to sure ones. A reading lens or on-device feedback tuning can multiply groups further.
4. **Coverage.** Coverage is the share of the weighted target that a fragrance profile answers. Below 0.5 the fragrance is excluded; otherwise its score is scaled by `1 - 0.5 x (1 - coverage)`. Profiles with status `pending` are never eligible.
5. **Semantic similarity** (`semantic.js`). This is an optional provider interface. The default is no provider. With precomputed description vectors from the same model the browser runs (`data/scent-embeddings.json`, MiniLM), cosine scores are min-max rescaled across the eligible catalog before mixing. A flat spread is ignored.
6. **Contradictions** (`config.js` `CONTRADICTIONS`).
   - Only listed pairs are penalized, for example a heartbreak input against a celebration scent, solitude against nightlife, or opposite ends of temperature.
   - Penalty = importance x input confidence x input strength x fragrance strength. The total is capped at 0.3.
   - A rule is skipped when the input holds both sides. Contrasts that are often wanted together, such as joy with melancholy, are not listed.
7. **Retrieval.** The whole eligible catalog is scored and the top 20 kept. Ties break on coverage, then profile confidence, then a fixed hash of the ID. Popularity, brand and alphabetical order never rank.
8. **Contextual reranking** (`rerank.js`, `server/rerank/`). This runs only when `VITE_RERANK_URL` is set at build time.
   - The browser sends the input kind, the target numbers, the shortlist IDs with scores, and the person's own words.
   - The server looks the fragrances up in its own copy of the data and asks Claude (`claude-opus-5-5`, structured JSON output) for a contextual score, a lens and a short reason per candidate.
   - IDs not on the shortlist, duplicates and bad scores are dropped on the server and again in the browser.
   - final = 0.7 x numeric (relative to the leader) + 0.3 x contextual. A candidate can pass the numeric leader only if its own numeric score is at least 85% of the leader's.
   - Any failure falls back to numeric order.
9. **Picks** (`index.js` `selectPicks`).
   - Pick 1 is the top final score and is never randomized.
   - Pick 2 is the strongest emotional reading. Pick 3 is the strongest of the sensory, atmospheric and narrative readings.
   - Picks 2 and 3 must reach 70% of the top score. They carry a soft penalty for profile overlap with earlier picks, and a 0.02 nudge against repeating a brand. Different brands or families are never forced.

## Where it runs

- **Music match** uses it through `js/song-match.js`. `fromClaudeSongReading` (`target.js`) turns the song's reading (from the song library or Claude) into a target. Each item is weighted by its basis: metadata claims count fully, editorial ones 0.9 and inferred ones 0.75. Items under 0.2 confidence are ignored. A visitor's personal association is a second layer, weighted 0.6 against the song's 1 (0.5 against 1 under the Personal association lens), and never changes the song's own profile. Sound the reading marks unknown is left out, so a song is never penalized for it. There is no genre profile and no audio. See `docs/MUSIC.md`.
- **Describe a memory's on-device fallback** uses it through `js/engine/app-adapter.js`, which keeps the result text (`js/compose-result.js`), explanations and on-device log working.
- **Describe a memory** uses it through `js/memory-match.js` after Claude reads the memory. `fromClaudeMemoryAnalysis` (`target.js`) turns the Claude reading into a target. Listed items keep their weight and confidence, inferred items count 0.8 as much, and items under 0.2 confidence are ignored. The reading's `avoid` lists become penalties for that input only. Pick 2 follows the feeling and pick 3 the setting (atmospheric, sensory and textural).
- In both features, named smells (weight 0.8 and up) double the olfactory weight.

## Debugging

With `npm run dev`, or `?debug` in the URL, each result ends with a scoring breakdown. It covers:

- per-group similarity, coverage and contradiction penalty
- semantic, numeric, contextual and final scores
- numeric versus final rank

These are internal scores for tuning. They are not probabilities or match percentages, and visitors never see them.

## Turning on the reranker

The reranker needs a server, because the API key must never reach the browser.

1. Route `POST /api/rerank` to `createRerankHandler` (`server/rerank/handler.js`) in `server/worker.js`.
2. Set the `ANTHROPIC_API_KEY` secret on the worker.
3. Build the site with `VITE_RERANK_URL` set to that endpoint.

Without these steps the site stays fully static on GitHub Pages and ranks numerically.

## Tests

`tests/engine.test.mjs` covers:

- identical and opposite profiles
- unknown versus zero
- low coverage and pending profiles
- weight redistribution
- contradictions, including held-both and unlisted contrasts
- invalid targets
- invalid and duplicate reranker IDs
- leader protection and reranker failure fallback
- unique picks and the relevance floor
- no forced brand change
- deterministic tie-breaking
- optional semantic scoring
- analyzer adapters
- rerank request validation
