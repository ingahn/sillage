# Adding fragrances to Sillage

This is how to add perfumes to the site. You don't need to know how the recommendations work. Every new perfume goes through the same five steps, and nothing reaches the live site until you approve it.

```
prepare  ->  research  ->  preview (dry run)  ->  you approve  ->  apply
```

The easiest way is to ask Claude Code, for example: *"Add Byredo Gypsy Water and Le Labo Another 13 to Sillage"*, or *"Expand the catalog with three Diptyque perfumes"*. It follows this guide and stops at step 4 for your approval. The rest of this page is what happens, so you can check it or do it yourself.

## What's what

- **`data/catalog/`** has one file per perfume. It is the only fragrance data anyone edits. The quiz list, results cards, shop links, recommendation profiles and search embeddings are all generated from it.
- **`intake/`** holds batches: perfumes being added. Each batch is one file you can read, plus a report after its dry run. Applied batches stay there as a record of what was added and why.
- Never edit `data/perfumes.json`, `js/shop.js`, `js/profiles.js`, `data/fragrances.json` or the `data/scent-*.json` files. They are rebuilt from `data/catalog/`, and CI rejects them if they drift.

## 1. Prepare a batch

Give the batch a short name in lower case with hyphens, then list what you want. You can mix the forms.

```bash
npm run catalog:prepare -- 2027-01-new-arrivals "Byredo | Gypsy Water" "Le Labo | Another 13"
```

```bash
npm run catalog:prepare -- 2027-01-new-arrivals https://www.diptyqueparis.com/en_us/p/orpheon-eau-de-parfum.html
```

```bash
npm run catalog:prepare -- 2027-01-new-arrivals my-list.csv
```

```bash
npm run catalog:prepare -- 2027-02-diptyque --house=Diptyque
```

- A CSV needs a header row with `brand`, `name` and optionally `url`. A JSON file can be a list of `{ "brand", "name", "url" }`.
- `--house=Brand` starts a batch for expanding one fragrance house and lists what Sillage already carries from it.
- Add `--by="Your name"` to say who prepared the batch.

This creates `intake/<batch>.json` with one blank entry per perfume. It warns right away if a perfume is already in the catalog. Running it again adds to the same batch and never overwrites what you filled in. `intake/template.json` shows a blank entry.

## 2. Research each entry

Fill in each entry. The rules matter more than the format.

**Facts** (`facts`, `sources`): brand, official name, concentration, release year, perfumers, official notes, a short official description, product page, product photo, and retail price with bottle size.

- Use the brand's own website first, then authorized retailers. List every page you used under `sources`, with its address and the date you checked it (`accessed`).
- Every fact names the source it came from. A fact you could not confirm stays `null` with status `unknown`. Never guess a year, a perfumer, a note or a link.
- `verified` means you saw it on a listed source. `derived` means you worked it out from one, for example a summary of the brand's description.
- Keep the official description to a short summary or a brief quote. Don't copy the brand's full text: it is their copyrighted writing.
- Notes the community reports (on fan sites, for example) are not official. If they are useful, put them under `community` with their source, never under `facts`.
- Product photos: record the address of the brand's own image only. Sillage never copies images. Without a confirmed photo, the card shows the drawn Sillage bottle.

**Quiz and library** (`listing`): name, brand, styles, vibes, occasions, seasons, strength, price band, display notes, dislike tags and a short blurb. Only the quiz's existing options are accepted:

| Field | Options |
|---|---|
| styles | fresh, floral, sweet, woody, warm-spicy |
| vibes | clean, cozy, playful, elegant, bold, sexy |
| occasions | everyday, work, date, event |
| seasons | spring, summer, fall, winter |
| strength | light, moderate, strong |
| price | budget (under $60), mid ($60 to $130), luxury ($130+) |
| dislikeTags | vanilla, rose, coconut, musk, citrus, lavender, patchouli, oud, smoky, leather |

**Results card** (`card`): a nickname and a "smells like" line written as a moment, in Sillage's voice.

**Shop link** (`shop`): the product page, and optionally the photo. Both must be addresses you listed as sources. Leave `shop` as `null` if there is no page to link to; the card then links to a web search and nothing breaks.

**Profile** (`profile`): Sillage's interpretation of the perfume on the 0 to 1 scales in `data/vocabulary.v1.json`, explained in [FRAGRANCE-DATA.md](FRAGRANCE-DATA.md) under "Rating methodology".

- It is an editorial reading, not a measurement. Say what it is based on in `provenance.basis`, and set `confidence` honestly.
- Write the `semanticDescription` in your own words: what makes this perfume itself, not what its family has in common. The check refuses text that repeats the brand's description.
- Profiles start as `draft`. Only a person can mark one `reviewed`, with their name in `provenance.reviewedBy`.

Then let the pipeline fill in what follows from the facts (display notes, dislike tags, price band, proposed id) and check the batch:

```bash
npm run catalog:validate -- 2027-01-new-arrivals --fill
```

It lists each entry as **ready**, **blocked** (with what to fix), **skipped** (already in the catalog) or **rejected**. It is quick and changes nothing but the batch file.

## 3. Preview (dry run)

```bash
npm run catalog:preview -- 2027-01-new-arrivals
```

This builds the whole catalog with the new perfumes in a scratch folder (`.catalog-staging/`). It validates everything, checks each new perfume can really be recommended, and runs the recommendation regression. **It never changes the live data.** It writes `intake/<batch>.report.md` with:

- each perfume's facts and sources, quiz fields, card and profile;
- duplicate checks;
- proof that each new perfume can be found by the quiz, Describe a memory and Music match;
- how recommendations for a fixed set of quiz answers, memories and songs change, with flags for anything unexpected;
- the files that applying would write.

## 4. Approve

Read the report. In the batch file, set each entry's `decision` to `"approve"` or `"reject"`, optionally with a `decisionNote`. Nothing can be applied while a ready entry is still `"pending"`.

## 5. Apply

Each batch gets its own branch, so the change is easy to review:

```bash
git switch -c catalog/2027-01-new-arrivals
```

```bash
npm run catalog:apply -- 2027-01-new-arrivals
```

Apply imports only the approved entries. It runs the whole check again, writes the new record files and regenerated files, and then runs the tests and the production build. If anything fails, it puts every file back exactly as it was. It never changes an existing perfume, and running it twice adds nothing the second time. When it succeeds, it prints the two git commands that commit only the catalog data.

Pushing the branch, opening a pull request and merging are separate steps that you approve. GitHub checks the catalog, the tests and the build on the branch, and again before deploying.

## Ids and duplicates

- A perfume's id is permanent: it becomes its file name and its key everywhere. It is never changed after import. Changing one would need a migration plan.
- New ids follow `<brand>-<name>`, reusing the prefix the brand already has in the catalog (Yves Saint Laurent is `ysl`, Maison Francis Kurkdjian is `mfk`). A new brand gets its full name, for example `maison-crivelli-hibiscus-mahajad`. A concentration is added only when another concentration of the same perfume exists, for example `-edt` or `-extrait`. You can change a proposed id before applying.
- Before anything is added, each perfume is compared with every existing one. The comparison ignores accents, punctuation, "Eau de Parfum" and similar words, and known brand spellings ("YSL", "Saint Laurent").
  - The same perfume is **skipped**.
  - A likely flanker ("Libre" and "Libre Intense"), another concentration, or a near spelling is **blocked** until a person confirms it is different. To confirm, add the existing id to `notDuplicateOf` and say why in `decisionNote`.
  - An id that belongs to a different perfume must be changed.

## Other commands

```bash
npm run catalog:check
```

Fails if any generated file is out of date or invalid (what CI runs).

```bash
npm run catalog:build
```

Rebuilds every generated file after editing an existing record by hand, for example to verify a fact.

```bash
npm run catalog:regress
```

Shows today's recommendations for the fixed inputs, and flags perfumes that turn up too often.

```bash
npm run catalog:health
```

Writes `docs/catalog-health.md`: counts, fact verification, missing links and photos, quiz coverage and recommendation spread.

## What the checks guarantee

A perfume enters the live catalog only if:

- its id is new and it is not a duplicate;
- every fact cites a dated source, and links and photos come from that research;
- its quiz fields use existing quiz options, and its display notes are official notes;
- its profile is complete, within 0 to 1, in the current vocabulary, distinct from every other profile, and written in Sillage's own words;
- it has an embedding from the same model as the rest of the catalog;
- the quiz, memory and music matchers can all reach it;
- the tests and the production build pass with it in place.

A batch that fails any of these leaves the live data untouched.
