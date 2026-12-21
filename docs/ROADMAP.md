# Sillage roadmap

Approved by Nadia on Dec 16, 2026, after the post-recovery audit. The recovery report (`docs/RECOVERY-REPORT.md`) is the architectural baseline. Every task extends what exists: no new engine, vocabulary, profile database, catalog loader or analyzer without Nadia's approval (`CLAUDE.md`).

Statuses: **to do**, **in progress**, **done**. Update a task's status in the same commit that finishes it. Paid tasks need Nadia's go-ahead before any billed call.

## Order of work

1. Free code safety: P0.1, then P0.2 (code), then P0.5.
2. Paid verification, about 13 calls: P0.3, then P0.4.
3. Nadia's approvals: P0.7 deployment, then P0.6 watching MusicBrainz once live.
4. Ingestion (P1.3), then the evaluation set (P1.1), then quality fixes (P1.2 and P1.4) measured against that set.
5. P2, then P3.

## P0: Production safety and broken functionality

### P0.1 Refuse requests from other origins
- **Status:** done (Dec 16, 2026). `originAllowed` and `forbiddenOrigin` in `server/memory-analysis/handler.js` gate every POST to `/api/analyze-memory`, `/api/music/interpret` and `/api/rerank`. Song search and lookups stay open, since they cost nothing. The dev server now passes the real host, so local pages count as same-origin. A script can still forge the header, which is why P0.2 matters.
- **Now:** CORS only controls which websites can read replies in a browser. The server answers any caller, so a script can spend the Claude budget directly.
- **Files:** `server/memory-analysis/handler.js`, `server/music/handler.js`, `server/rerank/handler.js`
- **Change:** answer 403 to a POST whose `Origin` is not in `ALLOWED_ORIGINS`, and add tests.
- **Depends on:** nothing. **Complexity:** S. **Paid:** no.
- **Done when:** a request with no allowed origin gets 403, and the site and dev server still work.

### P0.2 Global spending guard
- **Status:** to do
- **Now:** the daily caps (`MEMORY_DAILY_MAX` 500, `SONG_DAILY_MAX` 300, `MUSIC_SEARCH_DAILY_MAX` 5000) and per-visitor limits count separately on each Worker instance, so the real total is the cap times the number of instances. No Anthropic spending limit is set.
- **Files:** `wrangler.toml`, the three handlers
- **Change:**
  - Nadia sets a $20 to $25 monthly limit in the Anthropic Console.
  - Lower the caps: memory 50, songs 30, music search 1000, reranking off.
  - Lower the per-visitor limits to 5 memories and 5 song readings per 10 minutes.
  - Add one global daily counter (a Durable Object, or Cloudflare's rate-limiting binding).
- **Depends on:** P0.1. **Complexity:** M. **Paid:** no.
- **Done when:** total daily Claude calls cannot pass the configured number across instances.

### P0.3 Live-verify the song reader
- **Status:** to do
- **Now:** Claude song readings could not work before the Dec 16 schema fix, and have not run live since.
- **Files:** `server/music/interpret.js`, a new song check in `tests/live/`
- **Change:** run 3 calls: a well-known song, an obscure song, and a song with a personal note.
- **Depends on:** nothing. **Complexity:** S. **Paid:** yes, about 3 calls.
- **Done when:** all three readings validate, the obscure song returns insufficient knowledge, and the results are in `docs/VERIFICATION.md`.

### P0.4 Run the full live memory suite once
- **Status:** to do
- **Now:** 3 of about 12 live checks have run (the bus memories, all passing).
- **Files:** `tests/live/understanding.live.mjs`, `server/memory-analysis/prompt.js`
- **Change:** run the rest, and tune the prompt if a check fails.
- **Depends on:** nothing. **Complexity:** S. **Paid:** yes, about 10 calls.
- **Done when:** every live check passes, with results in `docs/VERIFICATION.md`.

### P0.5 Stop deploys depending on Hugging Face
- **Status:** to do
- **Now:** `npm test` in GitHub Actions downloads the semantic model from huggingface.co on every run. An outage there blocks deploys.
- **Files:** `.github/workflows/deploy.yml`
- **Change:** cache `node_modules/@huggingface/transformers/.cache` between runs.
- **Depends on:** nothing. **Complexity:** S. **Paid:** no.
- **Done when:** a second CI run passes without downloading the model.

### P0.6 MusicBrainz on Cloudflare
- **Status:** to do (after deployment)
- **Now:** the 1 request per second queue is per Worker instance, and Cloudflare shares outgoing IPs between customers.
- **Files:** `server/music/musicbrainz.js`
- **Change:** watch for 503s after deploying; if they persist, move the queue into a Durable Object.
- **Depends on:** P0.7. **Complexity:** M. **Paid:** no.
- **Done when:** no sustained 503s, and searches fall back to the song library when MusicBrainz refuses.

### P0.7 Deployment
- **Status:** to do. Nadia's approval is needed at each step.
- **Change:**
  1. `npx wrangler secret put ANTHROPIC_API_KEY`
  2. `npx wrangler deploy`
  3. Set the repository variables `MEMORY_API_URL` and `MUSIC_API_URL`.
  4. Confirm the Console spending limit is in place.
  5. Merge into `main` through a pull request.
- **Depends on:** P0.1 to P0.5. **Complexity:** S. **Paid:** enables paid use.
- **Done when:** Describe a memory and Music match work on the live site within the limits.

## P1: Recommendation quality and fragrance ingestion

### P1.1 Labeled evaluation set
- **Status:** to do
- **Now:** `scripts/evaluate-matches.mjs` prints picks for a person to judge. Nothing scores them against expected answers.
- **Files:** `tests/fixtures/`, `scripts/evaluate-matches.mjs`
- **Change:**
  - 20 to 30 memories and songs, each with acceptable and unacceptable perfumes.
  - Record Claude's readings once as fixtures, so scoring them is free from then on.
- **Depends on:** P0.4. **Complexity:** M. **Paid:** once, about 20 to 30 calls.
- **Done when:** a free script reports the hit rate and the over-recommended perfumes.

### P1.2 Emotional fit and repeated perfumes
- **Status:** to do
- **Now:** The Ghost in the Shell is a genuine fit for the breakup memory. It also leads emotionally unrelated memories, because the setting, sensory, texture and scent channels together outweigh emotion (about 0.32 of the score). Other causes:
  - pick 3 is always chosen on the setting
  - the engine ignores fragrance profile confidence
  - few rainy, urban or melancholy perfumes exist
- **Files:** `js/engine/config.js`, `js/engine/index.js`, `js/memory-match.js`
- **Change:** test options against P1.1 (a minimum emotional fit, profile confidence, how the setting pick is chosen). Change weights only when the set improves.
- **Depends on:** P1.1. **Complexity:** M. **Paid:** no.
- **Done when:** the set scores better with no regressions, and no single perfume leads emotionally unrelated memories.

### P1.3 Fragrance ingestion pipeline
- **Status:** done (Dec 20, 2026), going further than planned at Nadia's request. Each perfume is now one record in `data/catalog/`, and every other fragrance file is generated from it. New perfumes go through `intake/` batches: prepare, validate, a dry-run preview with regression and eligibility checks, approval, and an all-or-nothing apply. CI blocks deploys on invalid or stale catalog data. How-to: `docs/ADDING-FRAGRANCES.md`. The five-perfume demonstration batch waits for Nadia's approval.
- **Now:** adding a perfume means editing 4 places by hand:
  - `data/perfumes.json`
  - `js/shop.js`
  - `js/profiles.js`
  - an enrichment batch

  Then 5 scripts run in order. `data/fragrances.json` stays generated.
- **Files:** `scripts/migrate-fragrances.mjs`, `scripts/validate-fragrances.mjs`, `scripts/build-scent-profiles.mjs`, `scripts/report-profiles.mjs`, `data/enrichment/`
- **Change:**
  - One `npm run catalog` command: migrate, then validate (strict for new ids), profiles, report and tests.
  - A template batch for a new perfume's facts and profile.
  - A report listing each new id's missing pieces.
  - A near-duplicate name check.
- **Depends on:** nothing. **Complexity:** M. **Paid:** no.
- **Done when:** one command takes a template entry to a validated, matchable perfume with a review report.

### P1.4 Short but meaningful memories
- **Status:** to do
- **Now:**
  - The on-device fallback turns away "My dad's old leather jacket that still smells like him." and "Her perfume on my pillow.".
  - It misreads "The last voicemail from my grandmother." as cozy childhood.
  - Claude's handling of these is unverified.
- **Files:** `server/memory-analysis/prompt.js`, `js/narrative-reader.js`, `js/analyze-memory.js`, `js/memory-fallback.js`
- **Change:**
  - Claude: a keepsake, a smell or a person can be the center of a memory.
  - Fallback: count smells and people as evidence, and relax the word minimum when they are present.
  - Fallback: add loss cues ("last voicemail", "last time"), keepsake cues ("still smells like") and "perfume" to the existing lists.
- **Depends on:** nothing. **Complexity:** S to M. **Paid:** yes, 4 live checks.
- **Done when:** Claude reads all four examples correctly, and the fallback reads them correctly or asks for detail.

## P2: Fragrance intelligence, evaluation and the song library

### P2.1 Verify facts and review profiles
- **Status:** to do
- **Now:** 0 of 120 fragrances have verified facts. All profiles are drafts. Accords are filled in for 0 of 120, concentration for 9, perfumers for 49.
- **Files:** `data/catalog/` (was `data/enrichment/`, folded into the records in P1.3)
- **Change:** check each perfume against the brand's own page, fill in accords, and mark profiles reviewed. Only a person marks a profile reviewed.
- **Depends on:** P1.3. **Complexity:** L. **Paid:** no.
- **Done when:** the 120 current perfumes are verified and reviewed.

### P2.2 Catalog coverage
- **Status:** to do
- **Change:** add perfumes where the evaluation set shows thin coverage (rainy and urban, melancholy, tender romance).
- **Depends on:** P1.1, P1.3. **Complexity:** M. **Paid:** no.
- **Done when:** the coverage gaps close and the hit rate rises.

### P2.3 Recommendation Lab (development page)
- **Status:** to do
- **Now:** the scoring table in `js/engine/debug.js` (`npm run dev` only) and the browser-side feedback in `js/match-log.js`. No adjustable weights, confidence view or evaluation runner.
- **Files:** built on `js/engine/debug.js` and `js/engine/config.js`
- **Change:** adjustable weights for the session only, a confidence view, a button that runs the evaluation set, and a comparison of two settings.
- **Depends on:** P1.1. **Complexity:** M. **Paid:** no.
- **Done when:** the effect of a weight change on the set is visible without editing code.

### P2.4 Song library
- **Status:** to do
- **Now:** 9 songs, all unreviewed drafts.
- **Files:** `data/song-profiles.json`, `scripts/find-recording.mjs`
- **Change:** Nadia reviews the nine, then more songs are added.
- **Depends on:** P0.3. **Complexity:** M. **Paid:** optional.
- **Done when:** reviewed songs carry Nadia as reviewer.

### P2.5 Decide on vocabulary v2
- **Status:** to do
- **Files:** `experimental/v2/README.md`
- **Change:** approve or drop the gated migration plan.
- **Depends on:** P2.1. **Complexity:** decision only. **Paid:** no.
- **Done when:** the decision is written down.

## P3: Library page, visual polish and options

### P3.1 Library tab
- **Status:** to do (placeholder today)
- **Files:** `js/app.js`, `js/catalog.js`
- **Change:** browse the catalog with filters by note family.
- **Depends on:** P2.1 is better first. **Complexity:** M. **Paid:** no.
- **Done when:** filters work, and the tab is accessible and works on mobile.

### P3.2 Logo and palette
- **Status:** in progress (Dec 20, 2026). Nadia approved the Botanical Diary direction. Phase A, the shared colors, type and header plus the home page, is on `ux/botanical-diary` and waits for her review. The other pages follow one phase at a time. Rules: `docs/DESIGN-SYSTEM.md`.
- **Files:** `public/assets/logos/`, `css/style.css`
- **Change:** apply Nadia's logo files and hex codes.
- **Depends on:** Nadia's brand files. **Complexity:** S. **Paid:** no.
- **Done when:** the brand is applied on every page.

### P3.3 Screen reader and visual pass
- **Status:** to do
- **Depends on:** P3.1, P3.2. **Complexity:** S. **Paid:** no.
- **Done when:** a VoiceOver pass has been done and its findings fixed.

### P3.4 Contextual reranking
- **Status:** off
- **Files:** `server/rerank/`, `js/engine/rerank.js`
- **Change:** measure it against the evaluation set before turning it on.
- **Depends on:** P1.1, P0.2. **Complexity:** S. **Paid:** yes.
- **Done when:** it measurably improves the set within budget.
