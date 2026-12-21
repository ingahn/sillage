# Pre-launch audit, Dec 20, 2026

Release-readiness check of the Botanical Diary build before the private preview. Branch `release/pre-launch-audit`, cut from `memory/gentle-reader` at `31ac14a` (tag `checkpoint/pre-launch-audit-2026-12-20`). No billed calls were made: every memory and song reading in the browser checks was a mocked response, and `npm test` blocks the paid API.

## 1. Where things stand

- Redesign phases UX.A, B, D, E, F and G are done and waiting for Nadia's review. UX.C (music) is in progress with two open quality questions (see Known limitations). P1.3 and P1.4 are done.
- `main` is 23 commits behind this branch and nothing has been pushed or merged. The working tree was clean before the audit.
- Preview and production stay apart: the preview site (`sillage-preview`, `noindex`) builds into `dist-preview/` and calls only the `sillage-memory-preview` Worker, which has its own key, its own origin list and small daily caps (25 memories, 20 songs). The production build in `dist/` contains no preview address and no secrets.

## 2. Issues found

| Severity | Issue | Status |
|---|---|---|
| High | Result cards used a note drawing as the product image, so ingredient drawings stood in for perfumes, against the brief. | Fixed |
| Medium | "How we got there" under a memory reading showed internal confidence as numbers ("our reading, 70% sure"). | Fixed |
| Medium | Product photos are off for every perfume, pending Nadia's decision on brand images (Roadmap, Decisions item 0). | Open, needs Nadia |
| Medium | Global spending guard (P0.2) not built: caps count per Worker instance, and no Anthropic Console limit is confirmed. Acceptable for the private preview's small caps, not for a public launch. | Open |
| Low | For the 14 perfumes without a product page, the card's link reads "Search for it", but its hidden screen-reader text said "at Guerlain" (or the brand). | Fixed |
| Low | Three scrolls to results ignored the reduced-motion setting. | Fixed |
| Low | The memory feature has three names: "Memory match" (navigation), "Scent a memory" (home card) and "Describe a memory" (page). | Open, copy choice for Nadia |
| Low | In music and memory results, an "Also recommended" pick can show a higher percentage than the one before it, because picks are chosen by role (overall, feeling, setting), not by score. | Open, by design |
| Info | MusicBrainz answered 503 to this machine during the audit, even to a plain request. Search fell back to the song library with a clear notice. | External |

## 3. Fixes made

- `js/app.js`: result cards show the Sillage loader bottle (`bottle("still")`) whenever there is no product photo, including while photos are off. A photo that fails to load still falls back to the same bottle. Note drawings stay in the notes row.
- `js/app.js`: memory details give their basis in words only ("you said", "our reading").
- `js/app.js`: links that go to a web search say so to screen readers.
- `js/app.js`: every scroll to results uses one `motion()` helper that honors reduced motion.
- `css/style.css`: sizing for the bottle in the card's image slot.

## 4. Pages and features tested

Home, quiz, results, Music match, Describe a memory, About, Fragrance notes, Library placeholder and an unknown route, on the dev server.
- **Quiz:** all 17 questions, three contrasting answer sets (fresh and light under $60; dark, smoky and strong with no limit; citrus lover avoiding smoke and oud). Each gave different picks. Avoided notes never appeared, budget held ("within your budget"), Next stays disabled until an answer is chosen, Back keeps the earlier answer, the "none" choices clear the others, and Retake starts over.
- **Music:** library song to results (No Surprises), the official players load only on request with exact track links, feelings-only matching ("Heartbreak" and "Quiet longing") made no paid call, and the unknown-song path offers "What does this song make you feel?". The same-artist check from the engine: the three Marías songs and the three Radiohead songs share no perfume within each artist.
- **Memory:** a full reading, an empty box, "too vague", "not a memory", a refused memory, a busy server and a server error. The busy and error cases fell back to the on-device reader as designed.

## 5. Automated results

- `npm test`: 198 of 198 pass, before and after the fixes.
- `npm run catalog:check`: OK, 216 perfumes, generated files up to date, 0 errors, 1734 warnings (all unknown or unverified facts, missing links or photos, and low confidence).
- `npm run build`: succeeds. The development scoring table compiles out of the build.

## 6. Desktop and mobile

Checked at 375, 1024, 1280 and 1440 wide: no horizontal scroll on any page, one h1 per page, no skipped heading levels, no broken images, no images without alt text, no unnamed buttons or links, no unlabeled form fields, `lang="en"`, a skip link, and visible focus styles.

## 7. Broken or missing assets

- Product photos: 189 of 202 shop entries have a brand-hosted photo address, and 96 of those addresses are checked against the brand's page, but none has the brand's permission on record. All are hidden until Nadia decides.
- No photo address: `mj-daisy`, `gucci-bloom`, `bdk-gris-charnel`, `clue-dandelion-butter`, `sorce-in-dreams-vanilla`, `em-molecule-01`, `ep-bois-imperial`, `aesop-virere`, `disco-lola`, `jpg-scandal-absolu`, `lush-american-cream`, `phlur-father-figure`, `sabrina-sweet-tooth`.
- Quiz photos are Unsplash images loaded from Unsplash; the home page photos are local.
- The on-device reader's engine file (26 MB) is left out of the preview build because of Cloudflare's file limit, so on the preview a failed reading shows "try again" instead of the device fallback.

## 8. Fragrance facts that need a person

- No record is fully verified; 96 have at least one verified fact. Facts stay `unverified` or `unknown`, and nothing was marked verified in this audit.
- No product page (the card links to a web search): `af-fierce`, `ck-one`, `ch-good-girl-blush`, `es-girl-of-now`, `guerlain-shalimar`, `jpg-divine`, `jm-blackberry-bay`, `kilian-angels-share`, `loewe-001-woman`, `replica-jazz-club`, `miumiu-miutine`, `penhaligons-elisabethan-rose`, `lutens-fille-berlin`, `ysl-la-nuit`.
- Product links that block automated checks (HTTP 403), to open by hand: all 19 Jo Malone links, plus `ysl-libre`, `ysl-black-opium`, `chanel-coco-mademoiselle`, `chanel-chance-tendre`, `chanel-bleu`, `mj-daisy`, `dior-miss-dior`, `dior-sauvage`, `dior-jadore`, `lancome-lveb`, `phlur-missing-person`, `phlur-father-figure`, `replica-lazy-sunday`, `replica-fireplace`, `replica-beach-walk`, `replica-under-the-lemon-trees`, `mfk-br540`, `valentino-bir-donna`, `prada-paradoxe`, `versace-eros`, `armani-adg`, `kilian-ldbs`, `aesop-virere`, `lush-american-cream`. `gucci-bloom` timed out. The other 158 answered normally; none returned "not found".
- Profiles with low confidence (0.35): `clue-dandelion-butter`, `sorce-in-dreams-vanilla`, `disco-lola`, `noyz-unmute`, `commodity-milk-orchid`.
- No duplicate records, no brand spelled two ways, no shared product links and no non-https addresses.

## 9. AI terminology

Every page, loading state, error message, empty state, button, accessibility label, title and meta description was checked in the browser and in the source. Visitors never see Claude, Anthropic, AI, language models or APIs, except in About's "How your words are handled", which accurately names Claude by Anthropic and the Hugging Face model. That disclosure stays on purpose. Song readings say "Not yet reviewed by a person", so nothing claims a human review that didn't happen. The only internal number that reached visitors (memory confidence) is gone.

## 10. Security, privacy and accessibility

- No secrets in either build; the key lives only on the Worker; `.env*` and `.dev.vars*` are ignored.
- Paid routes refuse other origins (P0.1), cap body size and length, rate-limit per visitor, and have daily caps. Paid-call timeouts are 40 seconds on the server, with one retry.
- Server logs keep status, timing and length buckets only. Memory text and a visitor's song words are never stored or logged; song readings themselves are cached, which is intended.
- API answers are `no-store` with `nosniff`. Listening links are checked against a list of allowed services, and players load only on request.
- Missing: the global spending guard (P0.2) and a confirmed Console spending limit.

## 11. Known limitations

- MusicBrainz availability from Cloudflare is untested (P0.6).
- Music: the same few perfumes for quiet sad songs, contrast songs matched on their cheerful surface, and a feelings-only reading that can reach 100% (UX.C, waiting on Nadia).
- The Library tab is a placeholder.
- The quiz shows no percentages (Decisions item 1).
- Live checks: two memories from the P1.4 brief have not run live; P0.3 and P0.4 are still open.

## Preview deployment

Deployed Dec 20, 2026 with Nadia's approval (version `bcea3a2f`). The quiz and live song search work there. The preview is not behind Cloudflare Access: anyone with the link can open it, and Nadia chose to leave it open. Paid readings are limited by the preview Worker's origin check and its small per-instance daily caps.

## 12. Recommendation

Ready for the private preview, with minor limitations. Not yet ready for a public launch: that needs the spending guard (P0.2), a Console limit, Nadia's decision on product photos, and the P0.7 deployment steps.
