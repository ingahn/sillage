# The scent quiz

The quiz has 17 questions (`js/quiz.js`) scored by its own matcher (`js/matcher.js`), which stays separate from the memory and music engine. Each scene question adds points to tallies; `buildAnswers()` turns the tallies into the matcher's answers:

- **styles:** the top two of fresh, floral, sweet, woody, warm-spicy
- **vibe:** the top one of clean, cozy, playful, elegant, bold, sexy (shown as "magnetic")
- **occasion:** the top one of everyday, work, date, event
- **season:** the top one of spring, summer, fall, winter

Questions 14 to 17 set strength, budget, loved notes and disliked notes directly. Q2's songs and their scoring live in `js/quiz-songs.js`.

## Changes on Dec 20, 2026 (UX.B)

Nadia approved three content changes. The matcher, its weights and the catalog are unchanged: every new answer maps onto dimensions the matcher already scores.

### Q6: the evening question

"Pick your high school job." became "It's 6 p.m. and the entire evening is yours. Where do you disappear to?" Each answer spreads over a style, a vibe and a season or occasion, so no single word decides the match. The question has no photo, because one scene would favor one answer.

| Answer | Adds |
|---|---|
| A quiet bookstore, browsing until closing. | woody 2, cozy 1, fall 1 |
| An intimate wine bar with someone I love. | warm-spicy 2, sexy 1, date 1 |
| A botanical garden just before sunset. | floral 2, fresh 1, spring 1 |
| A little bakery or café with something sweet. | sweet 2, cozy 1, playful 1 |
| The beach, watching the light disappear. | fresh 2, clean 1, summer 1 |
| A crowded dance floor where I can forget everything. | bold 2, warm-spicy 1, event 1 |

The old answers added 3 to 4 points each; these add 4, in line with the other scene questions. Across 300 simulated quiz takers, the six answers produce 2.73 different top-three sets per person on average, against 2.57 for the old question, so the new question moves results a little more.

### Q12: occasions

The question stays "Picture the moment someone notices your perfume. Where are you?" Three answers were added so it covers everyday wear, romantic dates, nightlife, quiet evenings, special occasions and wearing it for yourself. Each answer still puts 4 points on occasion, like the original four.

| Answer | Adds | Covers |
|---|---|---|
| Leaning over to borrow a pen before class starts | everyday 4 | everyday wear |
| Sharing an elevator on the way to a big meeting | work 4, clean 1 | work |
| Across a candlelit table on a first date | date 4, sexy 1 | romantic dates |
| Hugging everyone hello at a wedding | event 4, elegant 1 | special occasions |
| Shouting over the music on a crowded night out (new) | event 4, bold 1 | nightlife |
| Curled up at home on a quiet evening, when they lean in close (new) | everyday 2, date 2, cozy 1 | quiet evenings |
| Nowhere. I wear it for me, and I'm the one who notices. (new) | everyday 4, clean 1 | wearing it for yourself |

The matcher has four occasions. Nightlife shares "event" with special occasions, the bold vibe telling them apart. A quiet evening at home splits between everyday and date.

### Q14: projection, not longevity

"Someone hugs you hello. How long should your scent stay on their sweater?" asked about longevity. It became "How much space do you want your fragrance to take up?", which asks about projection. The catalog's `strength` field records projection, how far a scent reaches (`docs/FRAGRANCE-DATA.md`), so the question now matches what it scores. The matcher has three levels, so the two widest answers share one.

| Answer | Sets strength |
|---|---|
| Something intimate that stays close to my skin. | light |
| Something noticeable when someone comes closer. | moderate |
| Something that leaves a beautiful trail. | strong |
| Something people remember even after I've left. | strong |

The catalog has no separate longevity field, so the quiz no longer asks about it. Telling "a beautiful trail" apart from "remembered after I've left" would need a longevity field in the catalog, researched per perfume through `docs/ADDING-FRAGRANCES.md`. That is not planned.

## Photos

A photo appears beside a question only when it doesn't picture one of the answers. Eight photos did, so they are kept in `js/quiz.js` with a `photoFavors` note but not shown: Q1 (meadow, backyard grass), Q5 (flower buckets, armful of flowers), Q7 (pressed flower, bouquet flower), Q8 (strawberry cakes, strawberry shortcake), Q9 (lemon trees, Amalfi Coast), Q12 (set table, date and wedding), Q13 (cherry blossoms, spring) and Q17 (dried roses, rose). Questions without a photo are centered. On phones no quiz photo is shown, so the answers come first. Replacing a hidden photo with a neutral one is a photo change and needs Nadia's approval.

## Tests

`tests/quiz-content.test.mjs` checks the approved wording, that every answer uses existing tallies at a modest weight, that Q12 reaches all four occasions, that Q14 is ordered from closest to farthest, and, across simulated quiz takers, that every result has three distinct matches, that results stay varied, that the projection answer moves matches toward that strength, and that the evening question moves results at least as much as the one it replaced. `tests/quiz-songs.test.mjs` guards Q2. Neither makes network or paid calls.
