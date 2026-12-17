# Recovery report, Dec 16, 2026

Several Claude Code sessions worked in this folder at the same time and left the code with two engines, two vocabularies, competing memory readers and docs that no longer matched the code. This report closes the reconciliation (Phases A to J). Everything is on the local branch `recovery/2026-12-16`. Nothing has been pushed, merged into `main` or deployed.

## 1. Architectural conflicts resolved

| Conflict | Resolution | Phase |
|---|---|---|
| Uncommitted work: the committed engine depended on files that only existed in the working tree | Backups first, then one baseline commit so the branch builds and tests on its own | A, B |
| Two recommendation engines: `js/scent-engine.js` and `js/engine/` | `js/engine/` is the only engine for memory and music. `js/scent-engine.js` retired. The quiz keeps its own matcher (`js/matcher.js`) | C |
| Several catalog loaders | `js/catalog.js`, one cached catalog for every reader | C |
| Two memory readers, both acting as primary | Claude on the server is primary. The on-device reader is a lazy fallback for server or network trouble only, and never matches on keywords alone | D |
| Music analysed 30 second iTunes previews, which Apple's terms forbid | Audio analysis removed and archived. Songs are found through MusicBrainz and read from the song library, then by Claude, then from the visitor's words. Outbound listening links only | E |
| Two vocabularies (v1 and v2) and a second profile database (20 experiential drafts) | v1 is canonical. v2 and the drafts moved to `experimental/v2/` with a gated migration plan; their copied catalog facts are labelled unverified | F |
| Contextual reranking could run, and bill, during tests | Off by default behind two switches. `npm test` blocks every request to the Anthropic API | G |
| `CLAUDE.md`, README and docs described code that no longer existed | Rewritten to match the code, with an "Architecture: one of each" list and rules for every session | H |
| On-device fallback misread two of the three bus memories | New events and clause-aware feelings in the existing reader; its gate refuses readings it can't center | I |

## 2. Files retained, modified, retired or archived

Counted from the baseline commit (`c1082be`) to the end of the reconciliation: 69 files changed.

**Retired (deleted)**
- `js/scent-engine.js`: the old engine.
- `js/music.js`: the iTunes preview flow.
- `tests/fragrance-profiles.test.mjs`: replaced by `tests/experimental-v2.test.mjs`.

**Archived** (kept, never imported; guarded by tests)
- `js/analyze-song.js` and `js/audio-features.js` → `archive/audio-analysis/`, with a README and a test that fails if anything imports them.

**Moved to experimental** (`experimental/v2/`, read by nothing the site runs)
- `data/scent-vocabulary.json`, `data/fragrance-profiles.json`
- `scripts/validate-profiles.mjs`, `scripts/report-experiential.mjs`
- `docs/experiential-profiles-review.md`

**Renamed**
- `tests/scent-engine.test.mjs` → `tests/analyzers.test.mjs`.

**Added**
- Shared pieces:
  - `js/catalog.js`
  - `js/narrative-reader.js`, split out of the on-device reader, not a new one
  - `js/memory-fallback.js`
- Music:
  - `js/music-client.js`, `js/music-links.js`, `js/song-library.js`, `js/song-match.js`, `js/song-interpretation-schema.js`
  - `server/music/` (5 files)
  - `data/song-profiles.json`
  - `scripts/find-recording.mjs`
- Tests:
  - `tests/shared-engine.test.mjs`, `tests/memory-fallback.test.mjs`, `tests/music.test.mjs`, `tests/rerank-optional.test.mjs`, `tests/experimental-v2.test.mjs`
  - `tests/setup/no-paid-calls.mjs`
- Docs:
  - `docs/MUSIC.md`, `docs/VERIFICATION.md`, `experimental/v2/README.md`, this report
  - `scripts/evaluate-matches.mjs`

**Modified (31 files)**
- Engine and adapter: `js/engine/*`
- The app, memory reader and match log: `js/app.js`, `js/analyze-memory.js`, `js/match-log.js`, `js/memory-match.js`
- Servers: `server/worker.js`, `server/memory-analysis/analyze.js`, `server/rerank/*`
- Build and deploy: `vite.config.js`, `wrangler.toml`, `.github/workflows/deploy.yml`, `package.json`
- Docs: `CLAUDE.md`, `README.md`, `docs/RECOMMENDATION-ENGINE.md`, `docs/FRAGRANCE-DATA.md`
- The tests that touch those files

**Retained unchanged as canonical**
- Data: `data/vocabulary.v1.json`, `data/fragrances.json` (generated), `data/perfumes.json`
- The quiz: `js/quiz.js`, `js/matcher.js`
- `data/scent-profiles.json`: input to the embedding build only, not loaded at runtime

## 3. Final active recommendation architecture

```
Quiz ─────────────── js/quiz.js → js/matcher.js → 3 matches

Describe a memory ── Claude reading (server/memory-analysis/, primary)
                     └ on server or network trouble only:
                       on-device reading (js/analyze-memory.js + semantic model),
                       accepted only if js/memory-fallback.js judges it sound
                     → js/engine/ → 3 picks with reasons

Music match ──────── MusicBrainz search (server/music/)
                     → reading: song library → cache → Claude → visitor's words → "can't read"
                     → js/engine/ → 3 picks with reasons, plus outbound listening links

Shared by both: js/catalog.js (data/fragrances.json + data/vocabulary.v1.json)
Optional, off: contextual reranking (server/rerank/)
```

No audio processing, no genre fallback, no lyrics, no cover art. The visitor's memory text is never stored or logged.

## 4. Backup and recovery branch information

| What | Where |
|---|---|
| Work branch (local only) | `recovery/2026-12-16`, 9 commits ahead of `main`, ending at `7f219f3` |
| `main` (local, unchanged) | `ae4a4a3` |
| `origin/main` (GitHub, unchanged) | `c88a8fb` |
| Backup refs of the state before any change | `refs/backup/2026-12-16/head` (`ae4a4a3`), `.../index` (`ce2118e`), `.../worktree` (`838e610`) |
| Git bundle of all refs | `~/Documents/sillage-backups/sillage-2026-12-16.bundle` |
| Folder copy | `~/Documents/sillage-backups/sillage-folder-2026-12-16/` |

A secret scan ran before the backups were stored, and no credentials or `.env` files are in any snapshot. The backup refs are local and were never pushed. The folder copy still has the GitHub remote configured: never push from it.

Commits on the branch:

| Commit | Phase |
|---|---|
| `c1082be` | baseline |
| `2127254` | C, one engine |
| `34fc7df` | D, memory fallback |
| `18d348f` | E, music without audio |
| `f0dde70` | F, v2 isolated |
| `eaea803` | G, reranking off |
| `33e0a85` | H, docs |
| `ad1d8b1` | I, verification |
| `7f219f3` | fallback fix |

## 5. Test and validation results

| Check | Result |
|---|---|
| `npm test` (Anthropic API blocked) | 117 of 117 pass |
| `node scripts/validate-fragrances.mjs` | 0 errors |
| `node scripts/migrate-fragrances.mjs --check` | up to date, 120 fragrances |
| `node experimental/v2/scripts/validate-profiles.mjs` | 0 errors, 0 warnings |
| `node --test archive/audio-analysis/tests/` | 4 of 4 pass |
| `npm run test:live` (billed) | the three bus-memory checks: all pass after two fixes made after this report (the live Claude readers could not work, schema over the API's grammar limit; and a prompt rule so relief leads for the job memory). See `docs/VERIFICATION.md` |

## 6. Clean-checkout build results

A fresh clone of the branch with `npm ci` was identical to the working tree, passed 114 of 114 tests and built. That run came before the fallback fix added 3 tests; the full suite in the working tree passes 117 of 117 and builds. The production bundle contains no rerank endpoint and no v2 data.

One condition: tests that use the on-device semantic model need it cached locally. It downloads from Hugging Face on first use, so a machine or CI runner that can't reach Hugging Face fails those tests.

## 7. Browser verification results

14 checks on the dev server, with every billed call stubbed or blocked (full list in `docs/VERIFICATION.md`):

- **All six pages:** load with no console errors.
- **Quiz:** runs through every question to three matches.
- **Describe a memory:**
  - The recorded Claude reading gives a reading and three picks with reasons.
  - Memory text is never saved in `localStorage`.
  - When the server fails, the page falls back or says both readers failed, with Try again.
  - A refusal doesn't fall back.
- **Music match:**
  - Search puts the original recording first.
  - Track links open in a new tab, and there is no `<audio>` anywhere.
  - Library songs say "not yet reviewed by a person".
  - An unreachable reader shows an honest error, never a genre guess.
- **Mobile (375 px):** no sideways scrolling; every image has alt text and every field a label.
- **Reranking:** answers `disabled`.

Not checked:
- A successful on-device reading in the browser, because the model can't download in this sandbox (the Node tests cover it).
- Real Claude readings (billed).
- A screen reader.

## 8. Actual recommendation examples

**Describe a memory**, on-device fallback, after the fix:

| Memory: "The ride back home on the bus on a rainy day after..." | Reading | Picks |
|---|---|---|
| ...you just ended it with your situationship | the end of a relationship; melancholy, longing | Imaginary Authors Cape Heartache, Régime des Fleurs Tears, Etat Libre d'Orange The Ghost in the Shell |
| ...finally telling someone I loved them | telling someone you love them; romance, joy | Dior Miss Dior, Parfums de Marly Valaya, The Ghost in the Shell |
| ...leaving a job that made me miserable | leaving a job; joy, calm | The Ghost in the Shell, Giorgio Armani Acqua di Gio, Jo Malone Wood Sage & Sea Salt |

Claude's recorded reading of the situationship memory gives The Ghost in the Shell, Cape Heartache and Billie Eilish Eilish No. 2.

My judgement:
- **Situationship and love:** good fits.
- **Job:** right in mood, but the least distinct of the three, because the rain and the bus put The Ghost in the Shell first.

**Music match**, song library, all nine readings unreviewed drafts:

| Song | Picks |
|---|---|
| The Marías, "Hush" | Portrait of a Lady, La Nuit de L'Homme, Shalimar |
| The Marías, "No One Noticed" | Tears, Cape Heartache, Missing Person |
| Radiohead, "No Surprises" | L'Eau Papier, Rose of No Man's Land, Angel Dust |
| Radiohead, "Exit Music (for a Film)" | La Fille de Berlin, Tears, Incense Avignon |
| Clairo, "Sofia" | Chance Eau Tendre, Girl of Now, Eden Juicy Apple |
| Clairo, "Bags" | Missing Person, Rose of No Man's Land, Elisabethan Rose |

- **Same artist:** different songs share almost nothing (Radiohead's two darkest share one perfume).
- **Same mood, different artists:** these songs do share perfumes: "No One Noticed" and "Bags" both get Missing Person.
- 21 distinct perfumes across 27 picks. Matching follows each track's reading, not its genre.

## 9. Remaining limitations

**Memory fallback**
- **Unknown events:** the on-device reader only knows the events in its list. Memories that turn on anything else ("after my sister's surprise visit") get Try again instead of a match.
- **Short object memories:** a memory like "my dad's old leather jacket that still smells like him" is turned away as too vague.
- **Love and job picks overlap:** Claude reads them differently now, but they share two of three perfumes, and the love set's top pick (a fresh herbal) suits calm more than romance.
- **Live checks run once:** only the 3 bus-memory live checks of about 12 have run, and Claude song readings haven't run live at all since the schema fix.

**Songs**
- **Unreviewed library:** all nine library readings are drafts. No song or fragrance profile is reviewed by a person yet.
- **Songs outside the library:** they need a billed Claude reading per new song, and none has been tested live.

**Data**
- **Unverified fragrance facts:** fragrance catalog facts are mostly unverified (100 unverified, 19 unknown, 1 derived).
- **v2 vocabulary:** v2 and the experiential profiles stay experimental until the migration plan is approved.

**Site**
- **Library tab:** it's a placeholder and is not in the header.
- **Rate limiting:** limits are per Worker instance, so on Cloudflare they are looser than the numbers say.

**Tests**
- **Model download:** tests need the semantic model cached; CI needs Hugging Face reachable.

## 10. Required manual API and deployment configuration

None of this has been done. Each step needs your approval, and most need your own accounts.

**Cloudflare Worker** (`wrangler.toml`, Worker `sillage-memory`)
1. `wrangler secret put ANTHROPIC_API_KEY` (for local runs, `ant auth login` instead). This is the only secret, and it lives only on the server.
2. Optional: `wrangler secret put MUSICBRAINZ_USER_AGENT` or a var, in the form `Sillage/1.0 ( contact )`. Without it the default names the site URL.
3. Check the vars:
   - `ALLOWED_ORIGINS` (`https://ingahn.github.io`)
   - `MEMORY_DAILY_MAX` (500)
   - `SONG_DAILY_MAX` (300)
   - `RERANK_ENABLED` (`false`)
   - `RERANK_DAILY_MAX` (800)
   - optional `MUSIC_SEARCH_DAILY_MAX` (default 5000)
4. `wrangler deploy`.

**GitHub repository variables** (Settings → Secrets and variables → Actions → Variables), read by `.github/workflows/deploy.yml`:
- `MEMORY_API_URL` and `MUSIC_API_URL`: the deployed Worker's URLs. Without them, Describe a memory has no Claude reader, and Music match can't search or read new songs.
- `RERANK_API_URL`: leave unset unless you turn reranking on.

**Billing**
- Set a spending limit on the Anthropic Console organization that pays for the API.
- The daily caps above are the second guard.

**Publishing**
- Push the branch, then merge into `main` (a pull request is the safer route).
- GitHub Pages builds and publishes on every push to `main`.

## 11. Recommended next steps

Superseded by the approved roadmap in `docs/ROADMAP.md` (Dec 16, 2026), which comes from the post-recovery audit. The list below is kept as it was written.

1. **Review the branch** and decide how to land it: open a pull request from `recovery/2026-12-16` into `main`, then merge after a look.
2. **Run `npm run test:live` once (about 12 billed calls).** It confirms Claude reads all three bus memories well before real visitors use it.
3. **Deploy the Worker** and set the repository variables, so memory and music work on the live site.
4. **Review the nine song readings** and a sample of fragrance facts yourself, and mark them reviewed. That is the step that turns drafts into content you can stand behind in a portfolio.
5. **Build the Library tab**, the last unbuilt feature, on top of `js/catalog.js`.
6. **Add the logo files and palette** from your brand kit to `public/assets/logos/` and the CSS. `CLAUDE.md` asks for the hex codes.
7. **Later:**
   - Decide on the v2 migration plan in `experimental/v2/README.md`.
   - Have CI cache the semantic model.
   - Consider a shared rate limiter (a Durable Object or KV).
