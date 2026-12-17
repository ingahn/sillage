# Experimental: vocabulary v2 and experiential profiles

**Status: experimental.** Nothing here is used by the website, `js/engine/` or the servers. The canonical vocabulary is `data/vocabulary.v1.json`, and the live fragrance data is `data/fragrances.json`. A test (`tests/experimental-v2.test.mjs`) fails if any runtime code starts reading these files.

## What is here

| File | What it is |
|---|---|
| `data/scent-vocabulary.json` | Vocabulary 2.0.0: 92 attributes in five groups (25 emotional, 21 sensory, 18 atmospheric, 12 texture, 16 narrative), each with a definition, plus a crosswalk from v1 and `js/scent-scales.js` |
| `data/fragrance-profiles.json` | Experiential profiles for 20 of the 120 fragrances (batch `experiential-01`, chosen as near-twin pairs). The other 100 are pending |
| `scripts/validate-profiles.mjs` | Checks ids, duplicate keys, vocabulary, ranges, completeness, provenance, review status, near-duplicates and that both files stay marked experimental |
| `scripts/report-experiential.mjs` | Writes `docs/experiential-profiles-review.md`, including the near-twin comparison against the quiz tags and v1 |
| `docs/experiential-profiles-review.md` | The generated review document |

```bash
node experimental/v2/scripts/validate-profiles.mjs --verbose
```

```bash
node experimental/v2/scripts/report-experiential.mjs
```

`npm test` runs the v2 checks too, so the files stay valid while they wait.

## What these profiles are, and are not

- **Every reading is a draft.** All 20 profiles were written by Claude from the catalog note lists, the v1 profiles and general knowledge, without smelling the fragrances (`provenance.smelled: false`). Their status is `draft` and none has been reviewed.
- **The catalog facts are not official.** Each profile's `catalogFacts` block is a copy of the facts in `data/fragrances.json` with their status. Today 100 of those facts are `unverified`, 19 `unknown` and 1 `derived`; none is `verified`. They come from the old catalog, not from the brands. The block was called `official` before Phase F and was renamed so it can't be read as brand information. Never type it by hand: correct facts in `data/enrichment/`, run the migration, then `node experimental/v2/scripts/validate-profiles.mjs --sync-facts`.
- **Interpretation is Sillage's.** Everything under `interpretation` (the five scored groups, the five-part `semantic` description and `distinctFrom`) is subjective. It may be shown on the site only as Sillage's reading, never as how the brand describes the fragrance.

## What the first batch showed

The near-twin comparison in `docs/experiential-profiles-review.md` is mixed. v2 gives more separating attributes for some pairs (Glossier You and Missing Person: 26 against 15; Wood Sage & Sea Salt and Acqua di Gio: 22 against 17) and fewer for others (L'Eau Papier and Glossier You: 5 against 12; Cloud and Mochi Milk: 4 against 8). Twenty unreviewed drafts are not enough to say v2 matches better. That needs the review and the evaluation below.

## Migration plan

v2 replaces v1 only if it earns it, one gated step at a time. Each step needs Nadia's approval before it starts, and v1 stays the canonical vocabulary until step 6.

1. **Review the first batch.** Nadia reads the 20 drafts, corrects them and marks them `reviewed`, ideally after smelling the ones she can. Verify the catalog facts the profiles rely on against brand pages, in `data/enrichment/`, so some facts reach `verified`.
2. **Build a fixed evaluation set** before any engine change: the three bus memories (situationship, telling someone I love you, leaving a miserable job), other memories, and same-artist and same-genre songs, each with the picks a person would expect. Scores from passing tests are not evidence of quality; this set is.
3. **Shadow scoring, offline only.** A script maps each target to v2 through the crosswalk, scores the 20 profiled fragrances with the same `js/engine/` code (no second engine) and compares v1 and v2 picks on the evaluation set. Nothing in the website changes.
4. **Decide.** Go on only if v2 is clearly better on the evaluation set and no case gets clearly worse. If not, keep v2 here as a reference or retire it, and record why.
5. **Profile the remaining 100** in reviewed batches, with the same validator and review rules. A partial catalog is never shipped: mixing v1 and v2 profiles in one ranking would make scores incomparable.
6. **Switch in one change.** Teach the readers (the Claude memory schema, the song interpretation and the on-device reader) the v2 attributes, move v2 into `data/`, make it the canonical vocabulary, keep v1 and its crosswalk for one release so the switch can be undone, then remove v1. Rebuild embeddings with `npm run profiles`, run `npm test`, and update CLAUDE.md, README and `docs/RECOMMENDATION-ENGINE.md`.

Until step 6, do not create another vocabulary or profile database, and do not wire v2 into the engine or the site.
