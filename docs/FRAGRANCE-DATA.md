# Fragrance data, schema v1.1

Sillage's fragrance database in one standard shape. Describe a memory and Music match score against it through `js/engine/`; the quiz reads `data/perfumes.json`. Every file here is built from one record per perfume in `data/catalog/`. This document covers the schema, the vocabulary, how profiles are rated and how the files are built. To add perfumes, follow [ADDING-FRAGRANCES.md](ADDING-FRAGRANCES.md).

## Files

| File | What it is | Edit by hand? |
|---|---|---|
| `data/catalog/<id>.json` | **The source of truth.** One record per perfume: quiz listing, results card, shop link, facts with sources, profile | Yes, but add new perfumes through the intake pipeline |
| `intake/<batch>.json` | Proposed perfumes waiting for review, and the history of applied batches | Yes, this is where new perfumes are researched |
| `data/vocabulary.v1.json` | Every supported attribute and what it means | Only to change the vocabulary (see Versioning) |
| `data/schema/fragrance.v1.schema.json` | JSON Schema for one record in `data/fragrances.json` | Only with a schema version bump |
| `data/fragrances.json` | The combined database in schema v1.1 | **No.** Generated |
| `data/perfumes.json` | The quiz and library list | **No.** Generated |
| `js/shop.js`, `js/profiles.js` | Product links and photos; results-card nicknames | **No.** Generated |
| `data/scent-profiles.json`, `data/scent-embeddings.json`, `data/semantic-anchors.json` | Semantic assets for memory and music matching | **No.** Generated |
| `docs/fragrance-profiles-review.md` | Every profile in readable form, for review | **No.** Generated |
| `scripts/catalog/` | The catalog commands: build, check, intake, regression, health | |
| `scripts/migrate-fragrances.mjs` | Builds `data/fragrances.json` from the records | |
| `scripts/build-scent-profiles.mjs` | Builds the semantic assets | |
| `scripts/validate-fragrances.mjs` | Checks the database and the website fields | |
| `tests/fragrance-data.test.mjs`, `tests/catalog-pipeline.test.mjs` | Tests run by `npm test` | |

`js/catalog.js` loads `data/fragrances.json` and `data/vocabulary.v1.json` for the shared engine. Vocabulary v1 is the canonical vocabulary; do not start another one (a draft v2 is parked in `experimental/v2/`).

## Commands

```bash
npm run catalog:build
```

```bash
npm run catalog:check
```

`catalog:build` rebuilds every generated file from `data/catalog/`. It re-embeds only when something the embeddings depend on changed (each semantic file carries an `inputs` fingerprint), so an unchanged catalog builds in under a second. `catalog:check` fails if any generated file is out of date or invalid; CI runs it before every deploy, without needing the embedding model. `node scripts/validate-fragrances.mjs --verbose` lists every warning, and `--strict` turns warnings into failures. The intake commands are in [ADDING-FRAGRANCES.md](ADDING-FRAGRANCES.md).

## The schema

Each record in `data/fragrances.json` has seven parts.

```
id            stable id, the file name in data/catalog/ and the key everywhere else
facts         what the brand says: brand, name, concentration, release year, perfumers,
              notes, accords, official description, product image, product page, retail
sources       where facts came from, each with an id, kind, url and the date it was checked
verification  a summary: which facts are verified, unverified or unknown
catalog       the record's quiz listing, shop link and results card (as in perfumes.json,
              shop.js and profiles.js)
profile       Sillage's interpretation: scores, description, palette, confidence, provenance
schemaVersion "1.1.0"
```

### Facts are kept apart from interpretation

Every fact is an object, never a bare value:

```json
"releaseYear": { "value": 2006, "status": "unverified", "sources": ["editor-recall"] }
```

| Status | Meaning |
|---|---|
| `verified` | Checked against a listed source that has a URL and an `accessed` date. The validator refuses `verified` without one. |
| `derived` | Worked out from other data, for example "Eau de Parfum" read from the product name. |
| `unverified` | From the old catalog or from memory. Plausible, not yet checked. |
| `unknown` | Not recorded. The value must be `null`. |

Rules that keep facts honest:

- Never type a note list, perfumer, year, description or URL that you have not seen on a source. If you are unsure, leave it `null` and `unknown`.
- The old catalog's note lists are marked `unverified`: they were written for the quiz and may not match the brand's official pyramid.
- The old `blurb` is Sillage's own copy, so it is not used as the official description. `officialDescription` stays `unknown` until it is copied from the brand.
- Notes can be a plain list, or `{ "top": [], "heart": [], "base": [] }` once the official pyramid is confirmed.

### The profile

```json
"profile": {
  "status": "draft",
  "confidence": 0.65,
  "dimensions":  { "temperature": 0.6, "sweetness": 0.1, ... },
  "emotional":   { "joy": 0, "melancholy": 0, ..., "confidence": 0.7, ... },
  "olfactory":   { ... },
  "atmospheric": { ... },
  "textural":    { ... },
  "narrative":   { ... },
  "aesthetic":   { ... },
  "semanticDescription": "A rose stripped of its sweetness ...",
  "palette": ["#8c3b2f", "#c48a5a"],
  "provenance": { "method": "editorial-inference", "author": "...", "batch": "sample-v1",
                  "createdAt": "2026-12-16", "basis": [...], "reviewedBy": null, "reviewedAt": null,
                  "vocabularyVersion": "1.0.0" }
}
```

Every group always lists every attribute in the vocabulary, so all fragrances can be compared position by position.

Profile statuses: `pending` (not profiled, every value `null`), `draft`, `reviewed` (needs `reviewedBy`), `approved`.

## The vocabulary

`data/vocabulary.v1.json` defines 91 attributes in seven groups. Each attribute has a label and a meaning; spectrums also describe their low and high ends.

| Group | Count | What it captures |
|---|---|---|
| `dimensions` | 8 | Spectrums. Required: temperature, sweetness, density, intensity, airiness. Supporting: brightness, freshness, wetness. |
| `emotional` | 12 | Feelings it evokes (joy, melancholy, romance, mystery, ...) |
| `olfactory` | 21 | How strongly it reads as each smell family on skin (rose, woody, resinous, ...) |
| `atmospheric` | 10 | Places, weather and times (urban, seaside, rainy, night, ...) |
| `textural` | 8 | What it would feel like to touch (powdery, velvety, mineral, ...) |
| `narrative` | 16 | Story moments it could soundtrack (first love, heartbreak, ritual, ...) |
| `aesthetic` | 16 | Visual worlds (minimalist, gothic, vintage, coastal, ...) |

The emotional and atmospheric keys are identical to the ones in `js/scent-scales.js`, which the memory and song analyzers use. The vocabulary's `crosswalk` section maps every other scent-scales key to its place here (for example scent-scales `TEXTURES.airy` is `dimensions.airiness`, and `TEXTURES.smoky` is `olfactory.smoky`), so a memory, a song and a fragrance can all be scored on the same axes.

`olfactory` is interpretation, not fact. A fragrance with no rose in its official notes can still score on `rose` if it reads that way, and the official `notes` fact is never changed to match.

## Rating methodology

### 0, null and the scale

Every score is a number from 0 to 1 with at most two decimals.

- **0 means evaluated and absent.** The rater thought about it and there is none.
- **null means unknown or not yet evaluated.** Never read it as 0.

| Score | Reading |
|---|---|
| 0 | absent |
| 0.1 to 0.2 | a faint trace |
| 0.3 to 0.4 | clearly there, but secondary |
| 0.5 to 0.6 | a main part of the character |
| 0.7 to 0.8 | one of the defining traits |
| 0.9 to 1 | the whole point |

For the spectrums, 0 is the low end (no sweetness at all, icy cold), not a missing value.

`intensity` is how loud the character is, not how far it projects. A sheer scent can be intense in character. Projection stays in the catalog's `strength` field.

### How to rate one fragrance

1. Read the official description and notes, and smell it if you can (on skin, at least an hour in).
2. Set the five required spectrums first, then the three supporting ones.
3. Go through each group and score only what is present. Most fragrances score on 3 to 6 attributes per group.
4. Ask what makes this one different from its closest neighbors: the same family, the same brand, the same headline note. Push those differences into the numbers. Seven roses in the sample run from cold and transparent (Rose of No Man's Land, temperature 0.35, airiness 0.75) to dark and gothic (La Fille de Berlin, gothic 0.9) to baroque and grand (Portrait of a Lady, density 0.9).
5. Write a `semanticDescription` of one or two sentences: what it smells like and what world it belongs to. No em dashes.
6. Optionally add a palette of up to six colors.
7. Set `confidence`.

### Confidence

| Confidence | When |
|---|---|
| 0.8 to 1 | Rated after wearing it, and checked by a second person |
| 0.6 to 0.7 | Well-known fragrance, rated from its notes and a strong shared reputation |
| 0.4 to 0.5 | Rated mainly from the note list and the brand's description |
| below 0.4 | A guess. The validator warns. |

The first 120 profiles (batches `sample-v1` and `batch-02`, now folded into the records) were drafted by Claude from the catalog notes and general knowledge of published descriptions, without smelling them. None is above 0.7, lesser-known niche fragrances sit at 0.35 to 0.45, and every one is a `draft` until reviewed.

### Provenance

`provenance` records who rated it, how (`editorial-inference`, `panel-evaluation`, `wear-test` or `imported`), the batch, the date, what the rating was based on, who reviewed it, and which vocabulary version it used.

## How the files are built

Everything is deterministic: the same records always give the same files.

1. Read every record in `data/catalog/`, in `listOrder`.
2. Write `data/perfumes.json`, `js/shop.js` and `js/profiles.js` from the records' `listing`, `shop` and `card`.
3. `scripts/migrate-fragrances.mjs` writes `data/fragrances.json`: each record's facts and sources as they are, a verification summary, and the profile expanded to every attribute. In a record's profile, a group lists only the attributes that are present; attributes it leaves out become 0, because the rater looked and found none. Writing `null` for an attribute or a whole group keeps it unevaluated. The five required spectrums must always be written out.
4. `scripts/build-scent-profiles.mjs` builds the semantic assets with the model the site embeds visitors' words with (`js/embedder.js`). Emotions are scaled across the whole collection, so a new perfume at an extreme can nudge existing perfumes slightly; the intake report shows how much.
5. Write the review report.

The build refuses to write if a record uses an attribute that is not in the vocabulary, leaves out a required spectrum, was written for a different vocabulary version, or fails validation.

## Validation

`scripts/validate-fragrances.mjs` fails (exit code 1) on:

- a missing or repeated id, or two records with the same brand and name
- any id used by `perfumes.json`, `shop.js` or `profiles.js` that is missing, or any fragrance missing from them
- website fields the quiz cannot use: styles, vibes, occasions, seasons, strength, price or dislike tags outside the quiz's own options (read from `js/matcher.js`), an empty note list, a missing blurb or results card, a malformed shop link
- a missing fact, an unsupported status, `unknown` with a value, a value with no status, a citation of a missing source, or `verified` without a dated source URL
- an implausible year, a non-https URL, or a badly shaped notes list
- a profile group or attribute that is missing or not in the vocabulary
- a value that is not a number from 0 to 1 with at most two decimals
- a pending profile with values, or a draft profile with any `null`
- a missing description, confidence, provenance, or reviewer (for reviewed profiles)
- an em dash in the description or website copy
- two profiles that are identical

It warns about unverified and unknown facts, pending profiles, profiles at least 98.5% similar, a group scored all zero, confidence below 0.4, and perfumes with no product link or photo.

`catalog:check` adds the embeddings: every perfume must have a vector of the right size from the site's model, built from the current catalog.

## Adding a fragrance

Use the intake pipeline: [ADDING-FRAGRANCES.md](ADDING-FRAGRANCES.md). Never add a perfume by editing generated files.

### Verifying a fact on an existing perfume

Open the brand's own product page. If it confirms the fact, edit the perfume's record in `data/catalog/<id>.json`: set the fact's `status` to `verified`, add a source with that URL and today's date as `accessed` (or add `accessed` to the existing `official-page` source), and correct the value if it differs. Then run `npm run catalog:build`.

### The retail fact

Added in schema 1.1.0. Its value is `{ "amount": 165, "currency": "USD", "sizeMl": 75, "checked": "2026-12-20" }`: a full-bottle price seen on a source, and the day it was seen. Prices change, so `checked` matters more than the number. The quiz's price band (`budget` under $60, `mid` $60 to $130, `luxury` above) is worked out from it when the price is in US dollars.

## Versioning

- `schemaVersion` (now 1.1.0; 1.1.0 added the `retail` fact) changes when the record shape changes. Bump the minor version for added optional fields and the major version for anything that breaks readers, and update the migration, the validator and the JSON Schema together.
- `vocabularyVersion` (now 1.0.0) changes when attributes are added, removed or redefined. Adding an attribute is a minor bump: existing profiles must give it a value (it can be `null` at first, but then the profile is incomplete). Renaming or redefining is a major bump. Every profile records the version it was written for, and the build refuses a mismatch so old ratings are never silently read against new meanings.

## Experimental: vocabulary v2

A finer-grained experiential vocabulary (2.0.0) and 20 draft experiential profiles live in `experimental/v2/`. They are not used by the website or `js/engine/`; vocabulary v1 above stays canonical. Their catalog facts are unverified copies of this database, not official brand information. See `experimental/v2/README.md` for the files, the validator and the gated migration plan.
