# Sillage roadmap

Approved by Nadia on Dec 16, 2026, after the post-recovery audit. The recovery report (`docs/RECOVERY-REPORT.md`) is the architectural baseline. Every task extends what exists: no new engine, vocabulary, profile database, catalog loader or analyzer without Nadia's approval (`CLAUDE.md`).

Statuses: **to do**, **in progress**, **done**. Update a task's status in the same commit that finishes it. Paid tasks need Nadia's go-ahead before any billed call.

## Order of work

1. Free code safety: P0.1, then P0.2 (code), then P0.5.
2. Paid verification, about 13 calls: P0.3, then P0.4.
3. Nadia's approvals: P0.7 deployment, then P0.6 watching MusicBrainz once live.
4. Ingestion (P1.3), then the evaluation set (P1.1), then quality fixes (P1.2 and P1.4) measured against that set.
5. P2, then P3.

On Dec 20, 2026 Nadia moved the Botanical Diary redesign (the UX section below) ahead of the remaining P0 to P3 work. Its phases run one at a time, each waiting for her approval.

## UX: Botanical Diary redesign and music amendments

The one implementation plan for the redesign. It combines Nadia's approved brief (Dec 20, 2026) with her amendments of the same day, which win wherever the two disagree. The brief's design studies are reference material kept outside the repository. Visual rules: `docs/DESIGN-SYSTEM.md`. Branch: `ux/botanical-diary` (based on `preview/review-build`). Nothing is pushed, merged or deployed without Nadia's approval, no billed call runs without it, and each phase stops for her review.

These hold for every phase:
- One engine, one vocabulary, one catalog loader. The quiz keeps `js/matcher.js`; songs and memories keep `js/engine/` and vocabulary v1. No new reader or engine.
- Photos only from Nadia or with a recorded license, after her pick. No AI-generated photos, no crops of the design studies.
- **Voice.** Visitor-facing writing reads like a curated fragrance magazine or a personal botanical diary: intimate, thoughtful, sensory, understated, concise. No filler, no marketing gloss, no artificial enthusiasm, no technical jargon, no em dashes.
- **No provider names in the experience.** Pages, loading and error states, empty states and accessibility labels never mention Claude, Anthropic, AI, language models or APIs. Uncertainty is said plainly ("We don't know this song well enough yet"). Accurate disclosures stay: the About page and privacy notes say that memories and song notes are sent to an outside AI service to be read and are not stored. Nothing claims a person reviewed something no person reviewed.

### UX.A Design system and home page
- **Status:** done, waiting for Nadia's review (Dec 20, 2026). Commits `ca386b7` and `5239f22`.
- Colors, Playfair Display headings, ivory header without the announcement strip, one-row mobile nav, the hero with Nadia's two photos, the three discovery cards, and the restyled home sections.

### UX.B Quiz, plus the site-wide voice and copy audit
- **Status:** done, waiting for Nadia's review (Dec 20, 2026). Copy and quiz look in `6f1ad45`; quiz content in its own commit after it. Every copy change is listed in `docs/COPY-AUDIT.md`, and the quiz mapping is in `docs/QUIZ.md`. Q14 finding: the catalog's `strength` field already records projection, and there is no longevity field, so the new question scores what it asks; its two widest answers share the matcher's "strong" level. Visitors now see Sillage wording for errors, chosen by error code, while the server's technical messages stay for diagnostics.
- **Copy audit (all pages, text only).** List every visitor-facing string (home, quiz, music, memory, results, library, loader, errors, empty states, tooltips, aria labels, mobile-only text) with its file and line, then rewrite it in the Sillage voice. Known strings to change:
  - `js/app.js`: "An interpretation written by Claude for Sillage. It hasn't been reviewed by a person." and the "new interpretation" variant
  - `js/app.js` and `js/interpretation.js`: "never uses lyrics" and "Sillage uses no lyrics" (wrong under the new lyrics policy, see UX.C)
  - `js/app.js`: repeated MusicBrainz mentions in the search flow ("Looking up ... on MusicBrainz", "From MusicBrainz"); keep one short credit on the music page and in the About credits
  - `js/app.js`: "Loading the reading model. It's about 25 MB..." (keep the size and privacy facts, drop the jargon)
  - the music page's long explanation of the matching method
  The rest of each page's visual work stays in its own phase.
- **Quiz look.** Design study 02: question count and a progress bar from real quiz state, large Playfair questions, ivory answer cards with a visible selected state, Back and Next, optional photo beside the question only where it doesn't favor an answer.
- **Quiz content** (its own commit, with tests and the mapping written down):
  - Q6 "Pick your high school job." becomes "It's 6 p.m. and the entire evening is yours. Where do you disappear to?" with the six approved answers, mapped to existing quiz dimensions.
  - Q12 occasions cover everyday, romantic dates, nightlife, quiet evenings, special occasions and wearing it for yourself.
  - Q14 becomes the projection question ("How much space do you want your fragrance to take up?"). If `js/matcher.js` can't tell projection from longevity, stop and report the gap before changing scoring.
  - Q2 keeps the current playlist songs.

### UX.C Music match: interpretation, fallback, playback and match percentages
- **Status:** in progress (Dec 20, 2026). Done, waiting for Nadia's review: reading version 2 with the poles, lyrical themes and contrast (`32febbe`), match percentages (`8db3159`), "What does this song make you feel?" with percentages and distinct explanations on the page (`4e96531`), and the study 03 look (`81bb59c`). Official Spotify and YouTube players, loaded only on request, with their embed terms recorded in `docs/MUSIC.md` (Nadia chose them Dec 20, 2026). The live check of the new reader ran on Dec 20, 2026 with Nadia's approval: 8 songs on Claude Opus 5.5, about $0.80, all read without quoting lyrics. It found five things to fix. Fixed: contrast explanations that read awkwardly, sensitive themes shown in explanations, and two engine causes of lower percentages for new readings (see `docs/MUSIC.md`). Still open: the same few perfumes for quiet sad songs, and perfumes for contrast songs that match only the cheerful surface. Waiting on Nadia: which of those to fix, and a look at the percentage examples in `docs/MUSIC.md` (a feelings-only reading can reach 100%). Each part below is its own commit.
- **Look.** Design study 03: Nadia's record player on a polka-dot paper backdrop, search first, a compact panel for the chosen recording, "What does this song mean to you?" (optional), the main action near the song, listening links secondary.
- **Lyrics policy (replaces "no lyrics").** The reading draws on what is established about the song: its lyrical themes and story, emotional progression and contrasts, romantic dynamics, energy and atmosphere, instrumentation only where reliably known, sensory imagery, and the visitor's own interpretation. Song meaning outweighs genre, artist, popularity and tempo. Still never: scraping lyric sites, storing lyrics, quoting or reproducing lyrics, inventing lyrics, or claiming to have listened or to have read lyrics Sillage never had. A licensed lyrics source is a separate proposal: its terms must allow retrieval, automated analysis, sending to the reader and storage, and it needs Nadia's approval and budget first.
- **Emotion to scent.** No single word decides a perfume (a song about roses doesn't mean a rose perfume, heartbreak doesn't mean dark woods, same artist doesn't mean same picks). The reading first places the song on these poles, then the engine scores it. Each pole maps to vocabulary v1:

  | Pole | Vocabulary v1 |
  |---|---|
  | warmth to coolness | `dimensions.temperature` |
  | softness to intensity | `dimensions.intensity` |
  | airiness to density | `dimensions.airiness`, `dimensions.density` |
  | sweetness to bitterness | `dimensions.sweetness` |
  | familiarity to mystery | `emotional.comfort` against `emotional.mystery` |
  | innocence to sensuality | `emotional.sensuality`, `emotional.playfulness`, `narrative.first-love`, `narrative.seduction` |
  | comfort to tension | `emotional.comfort`, `narrative.sanctuary` against `emotional.mystery`, `narrative.secret` |
  | brightness to melancholy | `dimensions.brightness`, `emotional.joy` against `emotional.melancholy` |
  | intimacy to expansiveness | `emotional.solitude`, `atmospheric.domestic` on the intimate side only (the outdoors reading of expansive was dropped Dec 20, 2026) |
  | nostalgia to immediacy | `emotional.nostalgia` (no direct attribute for immediacy) |

  Innocence, tension, intimacy and immediacy have no attribute of their own in v1. They are expressed through the rows above. Adding attributes would change the vocabulary and needs a separate approved plan.
- **Reader changes.** `server/music/prompt.js` and `js/song-interpretation-schema.js` gain the dimensions above, a field for emotional contrast (for example bright production around a sad story), and a basis for lyrical themes ("editorial" when widely documented). The schema version goes up, so older cached readings are read again on next use. Library profiles keep working. Checking the new reader against real songs means billed calls (about 6 to 10, extending P0.3) and waits for Nadia's go-ahead.
- **When a song isn't known well.** Instead of ending, ask (optional) "What does this song make you feel?". The visitor can pick several of: Falling in love, Quiet longing, Bittersweet nostalgia, Unrequited love, Comfort and familiarity, Romantic tension, Heartbreak, Moving on, Dreaminess, Freedom, Sensuality, Melancholy, and/or write a few words. Each choice is a fixed mapping to v1 emotions and narratives (written down and tested), used as the visitor's layer of the target. Results say which kind they are: "Based on what's known about this song" or "Inspired by how this song feels to you". No genre fallback.
- **Listening and playback.** An official player from the streaming service (Spotify, Apple Music or YouTube embed), shown only when MusicBrainz links that exact recording to the service, and only after the visitor presses Play, so nothing from the service loads before. Sillage never touches the audio: no previews, no `<audio>`, no `AudioContext`, no analysis, and the banned-pattern test stays. Each service's embed terms are checked and recorded in `docs/MUSIC.md` before its player ships. The record player stays an illustration and never pretends to play. Listening links stay as they are.
- **Match percentages.** Each of the three perfumes shows a percentage computed from the engine's absolute score for that perfume (profile similarity times coverage, minus contradiction penalties). Never the leader-relative score, which would always give the top pick 100%, and never rescaled to look higher. Labeled as how closely the perfume's profile matches the song's, with a short note that it isn't a scientific probability. Expect modest numbers; Nadia sees fixture examples before it ships.
- **Explanations.** Each pick gets one concise explanation linking the song's emotional identity to that perfume's real notes and character, different for each of the three picks.

### UX.D Describe a memory
- **Status:** done (Dec 20, 2026), waiting for Nadia's review. The form sits on an ivory journal sheet taped onto the polka dots (now ribbon stripes), with a plain ivory writing field (the notebook lines were removed at Nadia's request on Dec 20), the four lenses as a two-by-two grid of cards (one column on small phones) under "What should we focus on? (optional)", and a "Need a starting point?" panel of plain-text examples with the original lily. No photo: the bus-window photo in the study isn't one of Nadia's approved assets. The reader, fallback, refusals, 600-character limit and privacy behavior are unchanged.
- Design study 04: the journal sheet on polka dots, the wide labeled text box, the four lenses as cards, the optional inspiration panel, and the privacy line. Same reader, fallback and refusal behavior. No percentages here unless Nadia extends them (see Decisions).

### UX.E Results
- **Status:** done (Dec 20, 2026), waiting for Nadia's review. Every source (quiz, memory, music) now opens with the three picks at a glance (Top match, then Also recommended, each with a "View fragrance" button that moves to its card), then the top match as a wide featured card and the other two side by side; one column on phones. Each card leads with the reason and notes; the longer details sit behind "More about this fragrance", and the shop link is a quiet text link. The quiz no longer shows its own percentage, which was on a different scale and unexplained (Decisions, item 1); music keeps its engine percentages. Product photos are off (`SHOW_PRODUCT_PHOTOS` in `js/app.js`). Ranking is unchanged. Changed in the pre-launch audit (Dec 20, 2026, `docs/RELEASE-AUDIT.md`), following Nadia's brief: a card without a product photo shows the Sillage loader bottle, and note drawings appear only in the notes row.
- Design studies 05 and 06, as one responsive layout for every source: the three picks at a glance, then a featured top match and expandable details. No product photos unless verified and permitted; no fake bottles. Music results carry the UX.C percentages.

### UX.F Fragrance notes
- **Status:** done (Dec 20, 2026), waiting for Nadia's review. New page `#/notes`, "Every note gets a sketch.": a grid of all 45 original drawings from `js/sketches.js` (labels in `js/note-gallery.js`, derived from `NOTE_MAP`), and a panel that shows the chosen drawing, the catalog notes it stands for, and, for amber, musk, leather and sea salt, that it is usually an accord rather than one ingredient. Linked from the homepage notes section and the footer, not the main navigation. Deliberately left out until Nadia approves a data source: search, family filters, smell descriptions and "Explore perfumes with this note". The library page stays honestly unfinished.
- Design study 07 with Nadia's existing doodles. A note browser over the canonical catalog only after Nadia approves its data source and filters; otherwise the illustrated gallery only. The library stays honestly unfinished.

### UX.G About, secondary pages and final pass
- **Status:** done (Dec 20, 2026), waiting for Nadia's review. About is now a founder's letter signed by Nadia, followed by "How your words are handled", which names the outside services accurately (Cloudflare for Sillage's server, Claude by Anthropic for readings, Hugging Face for the on-device fallback model, MusicBrainz, and the Spotify and YouTube players), and the credits. The footer links the new notes gallery. Contrast pass: cards with the light cyclamen accent now use plum and magenta for their text (cyclamen stays a fill), and lens hints and note-panel labels use darker text. Checked on every page at 375, 390, 768, 1280 and 1440: no horizontal scroll or out-of-bounds elements, one h1 per page, no unlabeled buttons or links, no images without alt text. Smooth scrolling added in these phases honors reduced motion.
- About as a founder's letter, with the accurate data and privacy disclosures (which outside services read memories and songs, and that nothing is stored). Footer, loader, errors and empty states. The full checks at 375, 390, tablet, 1280 and 1440, plus keyboard, contrast and reduced motion.

### Decisions waiting on Nadia
0. **Product photos in results.** Off since UX.E. Turning them back on is one flag, but first Nadia decides which brand images Sillage may show (the catalog marks most photo addresses unverified, and none has the brand's permission on record).
1. **Percentages beyond music.** Memory decided Dec 20, 2026: Nadia asked for them in the Memory Finder brief, so Describe a memory shows them (P1.4). The quiz is still open. The amendment asks for them in Music match. Describe a memory uses the same engine, so showing them there too would be consistent and cheap. The quiz uses a different matcher whose scores aren't on the same scale, so a quiz percentage would need its own honest definition. Recommendation: music in UX.C, memory in UX.E if Nadia agrees, quiz not until that definition exists.
2. **Playback services.** Decided Dec 20, 2026: Spotify and YouTube. Apple Music would need its terms checked first.
3. **MusicBrainz credit.** Recommendation: keep one short credit on the music page and in About, and remove the rest from the flow.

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
- **Status:** in progress (Dec 20, 2026). At Nadia's request, after the live preview check: picks 2 and 3 now need 80% of the top score, and a song's third pick can come from its meaning (`docs/MUSIC.md`, Matching). Measured on the free check set, not a labeled one; the labeled set (P1.1) is still the real test.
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
- **Status:** done (Dec 20, 2026), waiting for Nadia's review. Live check run Dec 20 with Nadia's approval (`tests/live/short-memories.live.mjs`, 11 billed calls): all ten memories from her brief were read and matched with no question first, the three rainy bus rides led with melancholy, romance and calm, the leather jacket got no invented backstory, and "a memory" still asked for more. Not yet run live: "Her perfume on my pillow." and "The last voicemail from my grandmother.". Seen in the live run, for P1.2 and P2.2: The Ghost in the Shell appears in all three bus rides, and the confession's matches score lowest (43 to 48%), a sign of thin coverage for tender romance. Went further at Nadia's request: the Memory Finder now shows results first for any memory with something to read, and asks for more only when there is nothing to interpret.
  - Server gate: only near-empty text (under 3 letters) is turned away; the old 12-character and 8-letter minimum rejected "Old jacket". The prompt has a new "Every kind of memory counts" section (objects, smells, places, atmospheres and fragments are memories; infer feelings, never facts; too_vague only for text with nothing in it) and reads an added "How it felt:" line as the visitor's own feeling.
  - Page: no three-word minimum. Three internal levels (`readingConfidence` in `js/memory-analysis-schema.js`, from the reading's own confidences, never shown): high shows results directly, moderate adds a short framing line, low adds a gentler one. Moderate and low readings whose feeling was inferred get an optional "Want to make these matches more personal?" panel after the results (eight feelings or the visitor's own words), asked once at most; it reads the memory again through the same server reader.
  - Memory results now show match percentages from the engine's absolute score, exactly as Music match does (Decisions, item 1).
  - Fallback: people and smells count as evidence, short specific memories are read, keepsake ("still smells like", "my dad's old jacket") and loss ("last voicemail") cues were added.
  - Copy: no checklists of details; the heading is "Here's what your memory evokes".
  - Tests: `tests/memory-gentle.test.mjs`, with mocked readings for ten memories (no paid calls).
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
- **Status:** in progress (Dec 20, 2026). Nadia approved the Botanical Diary direction. Carried out through the UX section above (UX.A done, waiting for review). Rules: `docs/DESIGN-SYSTEM.md`.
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
