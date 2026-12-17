# Fragrance data, schema v1

Sillage's fragrance database in one standard shape. Describe a memory and Music match score against it through `js/engine/`; the quiz still reads `data/perfumes.json`. This document covers the schema, the vocabulary, how profiles are rated, how the migration works, and how to add a fragrance.

## Files

| File | What it is | Edit by hand? |
|---|---|---|
| `data/perfumes.json` | The original catalog and the migration's starting point. The quiz reads it. | Yes, as before |
| `js/shop.js`, `js/profiles.js` | Product links and photos, results-card nicknames | Yes, as before |
| `data/vocabulary.v1.json` | Every supported attribute and what it means | Only to change the vocabulary (see Versioning) |
| `data/enrichment/*.json` | Hand-written profiles and fact checks, one file per batch | Yes, this is where profiling happens |
| `data/fragrances.json` | The combined database in schema v1 | **No.** It is generated |
| `data/schema/fragrance.v1.schema.json` | JSON Schema for one record | Only with a schema version bump |
| `scripts/migrate-fragrances.mjs` | Builds `data/fragrances.json` from everything above | |
| `scripts/validate-fragrances.mjs` | Checks the database | |
| `scripts/report-profiles.mjs` | Writes `docs/fragrance-profiles-review.md` for review | |
| `tests/fragrance-data.test.mjs` | Tests run by `npm test` | |

`js/catalog.js` loads `data/fragrances.json` and `data/vocabulary.v1.json` for the shared engine. Vocabulary v1 is the canonical vocabulary; do not start another one (a draft v2 is parked in `experimental/v2/`).

## Commands

```bash
node scripts/migrate-fragrances.mjs
```

```bash
node scripts/validate-fragrances.mjs
```

```bash
node scripts/report-profiles.mjs
```

```bash
npm test
```

`migrate-fragrances.mjs --check` fails if `data/fragrances.json` is out of date. `validate-fragrances.mjs --verbose` lists every warning, and `--strict` turns warnings into failures (useful once every fact is verified).

## The schema

Each record in `data/fragrances.json` has seven parts.

```
id            stable id, the same one used in perfumes.json, shop.js and profiles.js
facts         what the brand says: brand, name, concentration, release year, perfumers,
              notes, accords, official description, product image, product page
sources       where facts came from, each with an id, kind, url and the date it was checked
verification  a summary: which facts are verified, unverified or unknown
catalog       the original perfumes.json, shop.js and profiles.js entries, copied unchanged
profile       Sillage's interpretation: scores, description, palette, confidence, provenance
schemaVersion "1.0.0"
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

All 120 profiles (batches `sample-v1` and `batch-02`) were drafted by Claude from the catalog notes and general knowledge of published descriptions, without smelling them. None is above 0.7, lesser-known niche fragrances sit at 0.35 to 0.45, and every one is a `draft` until reviewed.

### Provenance

`provenance` records who rated it, how (`editorial-inference`, `panel-evaluation`, `wear-test` or `imported`), the batch, the date, what the rating was based on, who reviewed it, and which vocabulary version it used.

## Migration

`scripts/migrate-fragrances.mjs` is deterministic: the same inputs always give the same file.

1. Read `data/perfumes.json`, `js/shop.js`, `js/profiles.js` and the vocabulary.
2. For each perfume, in the original order and with the original id:
   - copy its three legacy entries, unchanged, into `catalog`;
   - make the facts: brand, name and notes from the catalog (`unverified`); concentration from the product name when it says so (`derived`); product page and photo from `shop.js` (`unverified`); everything else `unknown`;
   - add a `pending` profile with every value `null`.
3. Apply every file in `data/enrichment/` in name order. A later file overrides an earlier one for the same fact or profile.
4. In an enrichment profile, a group lists only the attributes that are present; attributes it leaves out become 0, because the rater looked and found none. Writing `null` for a single attribute, or for a whole group, keeps it unevaluated. The five required spectrums must always be written out.
5. Summarize verification and write `data/fragrances.json`.

The migration refuses to write if an enrichment file names an id that does not exist, uses an attribute that is not in the vocabulary, leaves out a required spectrum, or was written for a different vocabulary version.

## Validation

`scripts/validate-fragrances.mjs` fails (exit code 1) on:

- a missing or repeated id, or two records with the same brand and name
- any id used by `perfumes.json`, `shop.js` or `profiles.js` that is missing
- a `catalog.perfume` that no longer matches `data/perfumes.json`
- a missing fact, an unsupported status, `unknown` with a value, a value with no status, a citation of a missing source, or `verified` without a dated source URL
- an implausible year, a non-https URL, or a badly shaped notes list
- a profile group or attribute that is missing or not in the vocabulary
- a value that is not a number from 0 to 1 with at most two decimals
- a pending profile with values, or a draft profile with any `null`
- a missing description, confidence, provenance, or reviewer (for reviewed profiles)
- an em dash in the description
- two profiles that are identical

It warns about unverified and unknown facts, pending profiles, profiles at least 98.5% similar, a group scored all zero, and confidence below 0.4.

## Adding a fragrance

1. Add it to `data/perfumes.json` with a new, permanent id (lowercase words joined by hyphens), and to `js/shop.js` and `js/profiles.js` if it has a product page and a card. The website picks it up as before.
2. Run the migration. The new fragrance appears with a pending profile.
3. Profile it in an enrichment file. Add to the current batch, or start a new one such as `data/enrichment/batch-02.json` with the same header fields as `sample-v1.json`:

```json
"brand-new-fragrance": {
  "facts": {
    "releaseYear": { "value": 2024, "status": "verified", "sources": ["official-page"] }
  },
  "sources": {
    "official-page": { "kind": "official-product-page", "url": "https://brand.example/product", "accessed": "2026-12-20" }
  },
  "profile": {
    "confidence": 0.6,
    "dimensions": { "temperature": 0.5, "sweetness": 0.3, "density": 0.4, "intensity": 0.5, "airiness": 0.5, "brightness": 0.5, "freshness": 0.5, "wetness": 0.2 },
    "emotional": { "calm": 0.6 },
    "olfactory": { "woody": 0.7 },
    "atmospheric": { "nature": 0.5 },
    "textural": { "creamy": 0.4 },
    "narrative": { "sanctuary": 0.4 },
    "aesthetic": { "minimalist": 0.6 },
    "semanticDescription": "One or two sentences on what it smells like and the world it belongs to.",
    "palette": ["#cfc3ad"]
  }
}
```

4. Run the migration, the validator, the review report and `npm test`.

### Verifying a fact

Open the brand's own product page. If it confirms the fact, set the fact's `status` to `verified`, cite a source with that URL and today's date as `accessed`, and correct the value if it differs. The product page that came from `shop.js` is already available as the source id `official-page`; to verify against it, list it under `sources` in the enrichment entry with an `accessed` date.

## Versioning

- `schemaVersion` (now 1.0.0) changes when the record shape changes. Bump the minor version for added optional fields and the major version for anything that breaks readers, and update the migration, the validator and the JSON Schema together.
- `vocabularyVersion` (now 1.0.0) changes when attributes are added, removed or redefined. Adding an attribute is a minor bump: existing profiles must give it a value (it can be `null` at first, but then the profile is incomplete). Renaming or redefining is a major bump. Enrichment files record the version they were written for, and the migration refuses a mismatch so old ratings are never silently read against new meanings.

## Experimental: vocabulary v2

A finer-grained experiential vocabulary (2.0.0) and 20 draft experiential profiles live in `experimental/v2/`. They are not used by the website or `js/engine/`; vocabulary v1 above stays canonical. Their catalog facts are unverified copies of this database, not official brand information. See `experimental/v2/README.md` for the files, the validator and the gated migration plan.
