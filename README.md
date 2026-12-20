# Sillage

A memory-based signature-scent finder. Answer 17 oddly specific questions (the candle you smell first, what's pressed in your old diary, your summer job at sixteen), describe a memory, or pick a song, and get three perfume matches with the reasons behind them.

Live site: https://ingahn.github.io/sillage/

## Files
- `index.html`: page shell, header tabs and footer (Vite's entry page)
- `vite.config.js`: Vite settings (relative paths so the site works on GitHub Pages)
- `css/style.css`: styles (Color Palette #48)
- `js/quiz.js`: quiz questions, photos, result memories and how each answer is scored
- `js/matcher.js`: the quiz's matching logic
- `js/sketches.js`: black ink line sketches for perfume notes
- `js/brand.js`: the lily logo and the vintage perfume bottle loader
- `js/profiles.js`: a nickname and "smells like" line for each perfume on the results cards (generated)
- `js/shop.js`: each perfume's official product page and product photo, perfumes without a photo show the drawn bottle (generated)
- `PHOTOS.md`: the list of site photos to replace, with file names and what to look for
- `js/app.js`: tabs, quiz flow and results
- `data/catalog/`: one record per perfume, the only fragrance data anyone edits. Add perfumes with the intake pipeline in [docs/ADDING-FRAGRANCES.md](docs/ADDING-FRAGRANCES.md)
- `intake/`: perfume batches being added, with their dry-run reports
- `data/perfumes.json`: the quiz and library list (generated from `data/catalog/`)
- `data/fragrances.json`, `data/vocabulary.v1.json`: the fragrance database in schema v1 and its vocabulary, used by Describe a memory and Music match (see `docs/FRAGRANCE-DATA.md`)
- `js/engine/`: the one recommendation engine for memories and songs (see `docs/RECOMMENDATION-ENGINE.md`); `js/catalog.js` loads its catalog
- `server/`: the Cloudflare Worker routes for memory reading, Music match and optional reranking
- `experimental/v2/`: a draft finer-grained vocabulary and 20 experiential profiles, not used by the site (see its README)
- `archive/audio-analysis/`: retired preview-audio code, kept for reference and never imported
- `js/music-client.js`, `js/song-match.js`, `js/music-links.js`, `server/music/`: Music match (see `docs/MUSIC.md`)
- `data/song-profiles.json`: Sillage's curated song interpretations, keyed by MusicBrainz recording id
- `public/assets/logos/`: the lily logo at 512, 192 and 64 px (also the favicon)
- `public/assets/photos/`: the site's own photos
- `.github/workflows/deploy.yml`: builds the site and publishes it to GitHub Pages on every push to `main`

### Describe a memory
Claude reads the memory as a whole story, and Sillage's own engine picks the perfumes.

1. **Interpret** (`server/memory-analysis/`). A small server endpoint, `POST /api/analyze-memory`, sends the memory to Claude (`claude-opus-5-5`) with a dedicated system prompt (`prompt.js`) and a strict output schema (`js/memory-analysis-schema.js`). The reading covers the central event and why it matters, the main, secondary and conflicting feelings, before, during and after, the setting, weather, light and other senses, company, intensity, themes, what each detail means in context (central, atmosphere, destination, negated, figurative), what was said versus inferred with a confidence for each inference, and what would clash with the memory. It ends in a target profile in the same vocabulary as the fragrance database. Claude never sees perfume names or ids and never recommends one.
2. **Validate.** The server and the browser both check the reading against the schema. Unknown fields, out-of-vocabulary terms and bad numbers are dropped, and a reading with no usable target is refused.
3. **Match** (`js/memory-match.js`, the shared engine in `js/engine/`). The reading becomes an engine target (`fromClaudeMemoryAnalysis`): inferred items count less than stated ones, items under 20% confidence count for nothing, no single item can dominate, and anything not mentioned stays unknown. The engine scores the whole fragrance database and picks the closest match, the feeling and the setting. The optional "Read it for" lens shifts the weights.
4. **When Claude can't answer** (no server, offline, busy, over the daily budget, a timeout or a bad reading), the memory is read on the device instead (`js/analyze-memory.js`, loaded only then) with a small note saying so. That reading is matched only if the on-device model loaded and the memory gives enough to go on; otherwise the visitor gets "Try again" or a request for more detail. Input errors and refusals never fall back.
5. **Safety and privacy.** The memory is treated as data, never as instructions. The endpoint answers only Sillage's own pages (the sites in `ALLOWED_ORIGINS`; other sites and scripts that send no Origin get 403), checks length and content type, limits requests per visitor and per day, and returns clear errors with a "Try again" button instead of a stand-in perfume. Memories are not stored on the server or in the browser's log, and the server logs only status, timing and length buckets.

**Run it locally.** The dev server serves the endpoint. Sign in to the Claude API first:

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

**Put it online.** GitHub Pages only serves static files, so the endpoint runs as a Cloudflare Worker (`server/worker.js`, `wrangler.toml`):

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

```bash
npx wrangler deploy
```

Then set the repository variables `MEMORY_API_URL` (the Worker's `/api/analyze-memory` address) and `MUSIC_API_URL` (its `/api/music` address) so the deploy workflow builds the site against them.

**Tests.** `npm test` covers the schema and validation, the endpoint (limits, errors, injection attempts, logging), the on-device fallback and matching (context, negation, ambiguous feelings, the same word with different meanings). It never calls Claude: `tests/setup/no-paid-calls.mjs` blocks the API and the tests use fake clients. `npm run test:live` sends about 12 test memories to Claude, including the three bus memories, and is billed to your account. `docs/VERIFICATION.md` has the full checklist, and `docs/ROADMAP.md` has the approved backlog.

### Music match
A visitor searches for a song, picks the exact recording, and gets three perfumes. Full details in `docs/MUSIC.md`.

1. **Find the song** with MusicBrainz, the open music encyclopedia, through the same Worker as Describe a memory. Results show title, artist, album, year and version (live, remix, acoustic and so on), ranked so the original comes first.
2. **Listen elsewhere** (optional). Links to the track on Spotify, Apple Music, YouTube Music and others when MusicBrainz knows the exact track page, or clearly labeled searches when it doesn't. Sillage plays, downloads and analyzes no audio and uses no lyrics.
3. **Interpret the song** from Sillage's song library (`data/song-profiles.json`) or, for other songs, with Claude. The reading separates documented facts, editorial knowledge and inference, and leaves unknowns unknown. A song Claude doesn't know well gets an honest "we can't read this" instead of a genre guess. Visitors can add what the song means to them.
4. **Match** with the shared engine (`js/song-match.js`, `js/engine/`). Explanations name the song and each perfume's real notes.

**Interpretation lenses** (`js/interpretation.js`). Visitors can optionally choose what counts most. Memories: overall experience (the default), emotional experience, physical surroundings or artistic interpretation. Songs: overall feeling, meaning and narrative, sound and atmosphere, or personal association. A lens is a set of weight multipliers plus the two secondary readings to pick, never a list of perfumes. A lens that has nothing to lead with says so and falls back.

**The result** (`js/compose-result.js`): a title made from the visitor's own words, an interpretation of the whole experience, the best overall perfume and two distinct secondary picks, emotional and sensory tags, and an optional color palette. Each perfume shows three things kept apart: our reading (framed as interpretation), the facts (listed notes, accords and strength from the database) and why we chose it (in words, never as an accuracy score).

**Feedback.** "Did this interpretation capture what you meant?" asks about the feeling, the atmosphere and the story or meaning. Answers stay in this browser. Once an aspect has at least 3 answers, misses raise the matching weights for later runs, by 25% at most. Type `SILLAGE_EVAL()` in the console for capture counts by kind, lens and aspect.

Every run is logged in the browser (`js/match-log.js`; type `SILLAGE_LOG()` in the console), including the 20 candidate scores, missing information, pick frequency and the "Does this capture it?" feedback. A memory's own words are never kept in the log.

**Contextual reranking** (optional, off by default). Claude can reorder the engine's shortlist in context, at one paid call per match. It stays off unless both the Worker (`RERANK_ENABLED`) and the build (`RERANK_API_URL`) turn it on; see `docs/RECOMMENDATION-ENGINE.md`.

### The fragrance profiles
- `js/scent-scales.js`: the shared 0 to 1 scales and what each note family brings
- `scripts/build-scent-profiles.mjs`: builds `data/scent-profiles.json` (facts kept apart from Sillage's editorial reading; the site doesn't load it, it is the input for the embeddings), `data/scent-embeddings.json` and `data/semantic-anchors.json`. `npm run catalog:build` runs it, re-embedding only when the catalog or the scales changed. Hand corrections go in `data/profile-overrides.json` (optional; create it when you need one).
- `tests/analyzers.test.mjs`, `tests/shared-engine.test.mjs`, `tests/engine.test.mjs`: memories with the same words and different meanings, ambiguous and emotionally complex inputs, and the shared engine. `tests/music.test.mjs` covers Music match. Run `npm test`.

## Run locally
Sillage is built with [Vite](https://vite.dev). Install the tools once:

```bash
npm install
```

Start the dev server (it reloads as you edit):

```bash
npm run dev
```

Then open http://localhost:5173. To make the production build in `dist/`, run `npm run build`.

## Credits
Inspired by the internet's nosiest fragrance quizzes and classic personality quizzes. Photos from Unsplash. Song details from [MusicBrainz](https://musicbrainz.org) (CC0).
