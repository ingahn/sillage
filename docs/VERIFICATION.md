# Verification

How to check that Sillage works and that its matches make sense. Passing tests show the code does what it was written to do; they say nothing about whether a perfume fits a memory or a song. That takes a person reading the results.

Last full run: Dec 16, 2026, on branch `recovery/2026-12-16` (Phase I of the reconciliation).

## 1. Automated checks (free)

| Check | Command | Dec 16 result |
|---|---|---|
| Unit and integration tests (Anthropic API blocked) | `npm test` | 114 of 114 pass |
| Fragrance database | `node scripts/validate-fragrances.mjs` | 0 errors |
| Database up to date with its sources | `node scripts/migrate-fragrances.mjs --check` | up to date, 120 fragrances |
| Experimental v2 | `node experimental/v2/scripts/validate-profiles.mjs` | 0 errors, 0 warnings |
| Archived audio code stays unimported | `node --test archive/audio-analysis/tests/` | 4 of 4 pass |
| Production build | `npm run build` | builds; no rerank endpoint, no v2 data in the bundle |
| Fresh clone of the branch | `git clone`, `npm ci`, `npm test`, `npm run build` | identical tree, 114 of 114, builds |

The tests that use the on-device semantic model need it cached (`node_modules/@huggingface/transformers/.cache`). It downloads from Hugging Face on first use, so a machine or CI runner without that access fails those tests.

## 2. Match quality (free)

```bash
node scripts/evaluate-matches.mjs
```

It prints the picks for the three bus memories (through the on-device fallback reader) and for every song in the song library, so a person can judge them. It never calls Claude.

### The three bus memories, on-device fallback

| Memory | What the reader found | Picks |
|---|---|---|
| ...after you just ended it with your situationship | the end of a relationship; melancholy, longing | Cape Heartache, Tears, The Ghost in the Shell |
| ...after finally telling someone I loved them | no central event; confidence, joy | The Ghost in the Shell, Eau Capitale, Wood Sage & Sea Salt |
| ...after leaving a job that made me miserable | no central event; melancholy 0.89, joy | The Ghost in the Shell, Cape Heartache, Wood Sage & Sea Salt |

Judgement:

- **Situationship: good.** The reading is right and the picks are a fair, melancholy set.
- **Love: weak.** The confession isn't recognized as the central event, so the rainy bus ride leads and the picks look much like the other two.
- **Job: wrong.** "Miserable" is read as the feeling of the moment, when leaving the job is the relief. This is the word-level misreading the Claude reader exists to avoid.
- The Ghost in the Shell is the top pick for two of the three, and the sets share one or two perfumes each: when the event is missed, the weather and the bus decide.
- The fallback gate (`js/memory-fallback.js`) lets all three through, because it checks only that the model loaded and the memory is long enough. It doesn't check that a central event was found.

### The three bus memories, Claude reader (primary path)

Only the situationship memory has a recorded Claude reading (`tests/fixtures/analyses.js`). It finds the breakup as the center with rain and the bus as atmosphere, and gives The Ghost in the Shell, Cape Heartache and Eilish No. 2. The love and job memories have not been read by Claude in this verification, because that is a billed call. `npm run test:live` now checks all three bus memories (the love and job checks were added in Phase I), about 12 billed calls in all.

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
