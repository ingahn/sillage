# Sillage

A signature-scent finder website. Visitors find perfumes that fit them three ways: a quiz about the moods, notes and occasions they love, describing a memory, or picking a song. Sillage recommends perfumes and explains why they match.

## Context
- Portfolio project by Nadia Ingah (USF, Business Analytics and International Business).
- Built to support her application for Sephora's Intern, Design, Fragrance Marketing role (summer 2027).
- It is a general perfume discovery tool, not a Sephora-branded concept.
- Target: finished by the end of the week of Dec 15, 2026.

## Brand
- Name: Sillage
- Nadia has her own logo options and color palette. Put logo files in `public/assets/logos/` and use her palette rather than inventing one. Ask for the hex codes if they are not in this file yet.

## Features
1. Landing page that introduces Sillage.
2. Scent quiz: 17 questions (`js/quiz.js`), matched by `js/matcher.js`.
3. Results with three matched perfumes and why they match (notes, mood, occasion).
4. Describe a memory: Claude reads the memory, the shared engine picks the perfumes.
5. Music match: MusicBrainz search, a song reading from the song library or Claude, the shared engine picks the perfumes.
6. A browsable perfume list with filters by note family. Not built yet: the Library tab is a placeholder.

## Architecture: one of each
These are the single sources of truth. Extend them; do not build alongside them.
- **Engine:** `js/engine/` is the only recommendation engine for memory and music. `js/matcher.js` is the quiz's matcher and stays separate. `js/scent-engine.js` was retired in Dec 2026; do not bring it back.
- **Vocabulary:** `data/vocabulary.v1.json` is canonical.
- **Fragrance data:** `data/fragrances.json` (schema v1), generated from `data/perfumes.json` and `data/enrichment/` by `scripts/migrate-fragrances.mjs`. Never edit it by hand. See `docs/FRAGRANCE-DATA.md`.
- **Catalog loading:** `js/catalog.js`, one cached catalog for every reader.
- **Memory readers:** Claude on the server (`server/memory-analysis/`) is primary. The on-device reader (`js/analyze-memory.js`) is a lazy fallback, used only when the server can't answer, and it never matches on keywords alone (`js/memory-fallback.js`).
- **Song readers:** the song library (`data/song-profiles.json`), then Claude, then the visitor's own words. No audio, no genre fallback. See `docs/MUSIC.md`.
- **Contextual reranking:** optional and off by default. It needs `RERANK_ENABLED = "true"` on the Worker and the `RERANK_API_URL` repository variable. See `docs/RECOMMENDATION-ENGINE.md`.
- **Experimental:** the v2 vocabulary and the 20 draft experiential profiles live in `experimental/v2/`. Nothing the site runs may read them until the migration plan in `experimental/v2/README.md` is approved and carried out. Their catalog facts are unverified and must never be shown as official brand information.

## Rules for every session
- **Roadmap:** `docs/ROADMAP.md` is the approved backlog. Work in its order, and update a task's status in the commit that finishes it. Ask Nadia before starting work that isn't on it.
- **Do not create another engine, vocabulary, profile database, catalog loader or analyzer for an input that already has one without Nadia's approval.** If something seems missing, extend the existing piece or ask. Parallel copies are what caused the Dec 16, 2026 reconciliation.
- Work in one Claude Code session at a time in this folder. Before a large change, commit on a branch so nothing is lost.
- Do not push, merge into `main`, deploy the Cloudflare Worker, enable paid services or change GitHub Pages settings without Nadia's explicit approval.
- Tests never make paid calls. `npm test` blocks the Anthropic API (`tests/setup/no-paid-calls.mjs`) and uses fake clients. `npm run test:live` calls Claude and is billed: run it only when asked.
- Never commit credentials or `.env` files. The API key lives only on the server (`wrangler secret put ANTHROPIC_API_KEY` or `ant auth login` locally).
- Never store or log a visitor's memory text. Logs keep status, timing and length buckets only.
- Never reintroduce audio processing (no previews, `AudioContext` or `<audio>`), lyrics scraping or Cover Art Archive images. The old audio code lives in `archive/audio-analysis/` and must not be imported.
- Song and fragrance profiles are never marked reviewed except by a person.

## Tech
- Plain HTML, CSS and JavaScript (ES modules), built with Vite. `npm run dev` for the dev server, `npm run build` for `dist/`.
- Hosted free on GitHub Pages: `.github/workflows/deploy.yml` builds and publishes on every push to `main`.
- Describe a memory and Music match call one Cloudflare Worker (`server/worker.js`, `wrangler.toml`), and the dev server serves the same routes locally.
- Static files referenced by path (logos, photos) live in `public/assets/`.
- After changing `data/perfumes.json`, `js/profiles.js` or `js/scent-scales.js`, run `npm run profiles` to rebuild the description embeddings and semantic anchors. After changing `data/enrichment/`, run `node scripts/migrate-fragrances.mjs` and `node scripts/validate-fragrances.mjs`. Then run `npm test`.
- Tests that use the on-device semantic model need it cached locally (it downloads from Hugging Face on first use).
- Mobile-friendly and accessible.

## Writing style
- Never use em dashes in site copy or docs.
