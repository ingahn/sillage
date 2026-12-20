# Verification

How to check that Sillage works and that its matches make sense. Passing tests show the code does what it was written to do; they say nothing about whether a perfume fits a memory or a song. That takes a person reading the results.

Last full run: Dec 16, 2026, on branch `recovery/2026-12-16` (Phase I of the reconciliation).

## 1. Automated checks (free)

| Check | Command | Dec 16 result |
|---|---|---|
| Unit and integration tests (Anthropic API blocked) | `npm test` | 117 of 117 pass |
| Fragrance database | `node scripts/validate-fragrances.mjs` | 0 errors |
| Generated catalog files up to date and valid | `npm run catalog:check` | Catalog OK, every generated file up to date |
| Experimental v2 | `node experimental/v2/scripts/validate-profiles.mjs` | 0 errors, 0 warnings |
| Archived audio code stays unimported | `node --test archive/audio-analysis/tests/` | 4 of 4 pass |
| Production build | `npm run build` | builds; no rerank endpoint, no v2 data in the bundle |
| Fresh clone of the branch | `git clone`, `npm ci`, `npm test`, `npm run build` | identical tree, 114 of 114, builds (before the fallback fix) |

The tests that use the on-device semantic model need it cached (`node_modules/@huggingface/transformers/.cache`). It downloads from Hugging Face on first use, so a machine or CI runner without that access fails those tests.

## 2. Match quality (free)

```bash
node scripts/evaluate-matches.mjs
```

It prints the picks for the three bus memories (through the on-device fallback reader) and for every song in the song library, so a person can judge them. It never calls Claude.

### The three bus memories, on-device fallback

Fixed after the first Phase I run (details below).

| Memory | What the reader found | Picks |
|---|---|---|
| ...after you just ended it with your situationship | the end of a relationship; melancholy, longing | Cape Heartache, Tears, The Ghost in the Shell |
| ...after finally telling someone I loved them | telling someone you love them; romance, joy | Miss Dior, Valaya, The Ghost in the Shell |
| ...after leaving a job that made me miserable | leaving a job; joy, calm | The Ghost in the Shell, Acqua di Gio, Wood Sage & Sea Salt |

Judgement:

- **Situationship: good.** The reading is right and the picks are a fair, melancholy set.
- **Love: good.** The confession is the center and the picks are tender florals; the rain keeps The Ghost in the Shell as the atmospheric pick.
- **Job: fair.** The reading is now right (relief, not sadness), and Acqua di Gio's openness fits. The Ghost in the Shell still leads on the rain and the bus, so this set is the least distinct of the three.
- Each pair of sets now shares one perfume, the rainy-bus atmospheric pick, which is what the three rides have in common.

What changed (`js/narrative-reader.js`, `js/analyze-memory.js`, `js/memory-fallback.js`):

- Two new central events: telling someone you love them, and leaving a job.
- A feeling inside a clause that describes something ("a job that made me miserable") counts for a fifth of a feeling about the moment, and is no longer scaled up to full strength.
- The gate refuses a local reading when the memory turns on something that happened ("after ...", "because ...") but the reader couldn't name it, unless at least two feelings are named. The visitor sees "Try again in a moment, or add what happened". Memories of a scene or a mood ("sitting on the beach at sunset") still go through.

Before the fix, the love memory had no central event (confidence, joy) and the job memory read as melancholy 0.89; both got The Ghost in the Shell first and the gate let both through.

Still a limit: the on-device reader only knows the events in its list. "After my sister's surprise visit" or "after my presentation went well" are now turned away with Try again instead of being guessed at; Claude reads them.

### The three bus memories, Claude reader (primary path)

The situationship memory has a recorded Claude reading (`tests/fixtures/analyses.js`): the breakup is the center, rain and the bus are atmosphere, and the picks are The Ghost in the Shell, Cape Heartache and Eilish No. 2.

**Live run, Dec 16, 2026** (the two new checks, 2 billed calls, `SILLAGE_LIVE_PRINT=1` to see the readings):

The first attempt failed before Claude read anything: the API rejected every request with "The compiled grammar is too large". The memory and song schemas, sent as `output_config.format`, are over the API's unpublished grammar size limit, so **the live Claude readers could not have worked**. Fixed by sending each schema in the instructions instead and validating every reply as before (`replyFormat` and `parseJsonReply` in `server/memory-analysis/analyze.js`, used by both readers).

First run, before the prompt was tuned:

| Memory | Claude's reading | Top three | Check |
|---|---|---|---|
| ...finally telling someone I loved them | the confession is the center; romance, longing, with solitude in contrast | Tears, Rose of No Man's Land, Cape Heartache | passes |
| ...leaving a job that made me miserable | leaving the job is the center; solitude, melancholy, with calm in contrast | The Ghost in the Shell, Cape Heartache, Eilish No. 2 | fails: melancholy outweighs relief |

The job memory was read as heavy, with the misery of the job setting the mood of the ride home. Nadia decided relief should lead. Two rules were added to `server/memory-analysis/prompt.js`: a feeling attached to something that has ended belongs to the before phase, not the moment; and the weather sets the air, not the emotion, so a tender event on a rainy day stays tender.

Second run, after tuning (3 billed calls, the situationship check included to catch a regression):

| Memory | Claude's reading | Top three | Check |
|---|---|---|---|
| ...ended it with your situationship | the breakup is the center; melancholy, solitude, with calm in contrast | The Ghost in the Shell, Cape Heartache, Eilish No. 2 | passes, unchanged |
| ...finally telling someone I loved them | the confession is the center; romance, longing, joy, calm | Mantes-la-Jolie, The Ghost in the Shell, Rose of No Man's Land | passes |
| ...leaving a job that made me miserable | leaving the job is the center; calm, joy, confidence, with solitude | Mantes-la-Jolie, The Ghost in the Shell, Virēre | passes |

Judgement:

- **Situationship: good, and unchanged.** The new rules did not turn the breakup into relief.
- **Job: good.** The reading is now relief and lightness, and two green, airy picks (Mantes-la-Jolie: mint, basil, lemon, fig; Virēre: bergamot, galbanum, green tea) suit a weight lifting.
- **Love: the reading is right, the picks are mixed.** Rose of No Man's Land fits a tender confession. Mantes-la-Jolie at the top is a fresh herbal that suits calm more than romance.
- The love and job sets now share two of three perfumes. The rainy bus ride still supplies The Ghost in the Shell to all three, which is fair, but love and job differ less than their readings do. That points at the engine's weighting, not the reader.

`npm run test:live` runs every live check, about 12 billed calls.

### Songs in the library

Nine songs, three each by The Marías, Radiohead and Clairo. All nine readings are unreviewed drafts written by Claude from general knowledge.

- **Same artist, different songs get different perfumes.** The Marías and Clairo songs share no picks with each other; two Radiohead songs share one. Matching follows each track's reading, not the artist or genre.
- **Same mood, different artists share perfumes.** "No One Noticed" and "Bags" (both longing and melancholy) both get Phlur Missing Person.
- 21 distinct perfumes across 27 picks.
- The fits look plausible: "Hush" (sensual, mysterious) gets Portrait of a Lady and Shalimar; "Sofia" (joyful) gets Chance Eau Tendre and Girl of Now; "No Surprises" (quiet, numb) gets L'Eau Papier.
- Songs outside the library need a Claude reading (billed), which this run did not make.

## 3. Browser checklist

Run `npm run dev` and open the page. In the browser console, block billed calls first if you don't want to pay for them (the memory reader and Claude song readings are billed when the dev server has credentials).

| # | Check | Dec 16 result |
|---|---|---|
| 1 | Home, Quiz, Memory, Music, About and Library load with no console errors | pass |
| 2 | The quiz runs through all questions to three matches | pass (Happy, Daisy, Chance Eau Tendre for all-first answers) |
| 3 | Describe a memory with Claude's reading: reading, three picks, explanations | pass with the recorded situationship reading |
| 4 | Memory text is not saved in `localStorage` | pass |
| 5 | Memory server missing: falls back on the device, or says both readers failed with Try again | pass (the model can't download in this sandbox, so the both-failed message showed) |
| 6 | Claude declines a memory: no fallback | pass |
| 7 | Music search finds the original recording first | pass (No Surprises, OK Computer, 1997) |
| 8 | Song page: verified track links open in a new tab; no audio player | pass (5 track links, no `<audio>`) |
| 9 | Library song: saved reading marked "not yet reviewed by a person", three picks | pass (L'Eau Papier, Rose of No Man's Land, Angel Dust) |
| 10 | Song the reader can't reach: an honest error with Try again, no genre guess | pass |
| 11 | Optional "What does this song mean to you?" box, not saved | present |
| 12 | Mobile (375 px): no sideways scrolling; images have alt text; fields have labels | pass on all six pages |
| 13 | Reranking off: `/api/rerank` answers `disabled` | pass |
| 14 | Library tab | placeholder ("coming soon"), not in the header |

Not checked here: a successful on-device memory reading in the browser (the model can't download in this sandbox; the Node tests cover it), real Claude readings of the love and job memories and of songs outside the library (billed), and screen reader use.
