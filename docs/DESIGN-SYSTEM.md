# Sillage design system: Botanical Diary

Sillage is a lifestyle fragrance magazine that feels like a personal diary. The magazine gives the structure (clear type hierarchy, aligned grids, generous space). The diary gives the details (washi tape, polka dots, the halftone lily, Nadia's note doodles, her own photographs).

This file records the visual rules so later changes stay coherent. It covers looks only; architecture lives in `CLAUDE.md` and `docs/RECOMMENDATION-ENGINE.md`. Every value below is a custom property at the top of `css/style.css`, the one stylesheet.

Status: Phase A (shared system and home page) is built on `ux/botanical-diary` and waits for Nadia's review. The quiz, music, memory, results, notes and About pages get their own phases after that.

## Color

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `--magenta` | #832D51 | Headings, primary buttons, links, selected states | 8.4:1 on ivory, 7.8:1 on blush |
| `--cyclamen` | #EA6993 | Accents only: tape, polka dots, underlines, top rules. Never text. | 3.0:1 (decorative) |
| `--fairy` | #F8CAE4 | Soft pink surfaces: dot panels, note tiles | magenta text on it 5.9:1 |
| `--tea` | #CFDD9D | Tape and small botanical accents | decorative |
| `--viridian` | #447A5F | Supporting labels, focus ring, step numbers | 4.9:1 on ivory, 4.55:1 on blush |
| `--ivory` | #FFFCF8 | Main surface, forms, text-heavy areas | |
| `--plum` | #30252B | Body text | 14.4:1 on ivory |
| `--blush` | #FDF1F5 | Hero and soft section bands | |
| `--pink-tint` | #FCEDF4 | Pink card | |
| `--green-tint` | #F1F5E6 | Green card | |
| `--line` | #EBD3DE | Hairline dividers and card borders | decorative |
| `--magenta-dark` | #6A2241 | Primary button hover | white text 11:1 |
| `--muted` | #5E4D56 | Helper text | 7.7:1 on ivory |

What changed from the earlier site: the paper color moved from #FFF8F6 to ivory #FFFCF8, and body text from #23161B to plum #30252B. The older names `--paper` and `--ink` now point at these, so pages not yet redesigned share the same palette. The five brand hues are unchanged.

Rules:
- Big areas are ivory or blush. Saturated pink and green stay in small roles. No full-width saturated bands, and no announcement strip.
- Text and inputs always sit on solid ivory, blush or a pale tint, never on dots or a photo.
- Selection and active states never rely on color alone (underline, border, check or weight as well).

## Type

| Use | Family | Size (desktop to mobile) |
|---|---|---|
| Hero headline | Playfair Display 400 | `--fs-hero`, about 76px to 42px |
| Page heading (h1) | Playfair Display 400 | `--fs-h1`, about 68px to 38px |
| Section heading (h2) | Playfair Display 400 | `--fs-h2`, about 46px to 32px |
| Card and step titles (h3) | Playfair Display 400 | `--fs-h3`, about 30px to 23px |
| Body, labels, buttons, inputs | Jost 400 and 500 | 17px (16px under 560px) |
| Helper text | Jost | 15px, never paler than `--muted` |
| Navigation | Cormorant Garamond 600 (kept from the earlier site) | 21px to 15px |
| Wordmark | Great Vibes, beside the lily. Unchanged. | |

All four families load from Google Fonts under the SIL Open Font License, in the one request in `index.html`. Playfair Display was chosen over Cormorant, Bodoni Moda and Fraunces (design study 08). Do not add more families. Script type is only for the wordmark: no handwritten captions on labels or controls.

## Layout and spacing

- Content width `--wrap`: 1240px, with at least 1.25rem margins.
- Section padding `--section`: 56px to 96px. Spacing steps `--space-1` to `--space-6`.
- Rectangular editorial cards with hairline borders or a 3px top rule. No pill-shaped controls on new work, no rounded dashboard widgets, no offset color shadows.
- The header is sticky on desktop (`--header-h`, 88px) and static under 860px. `html { scroll-padding-top }` keeps anchors and `scrollIntoView` below it.
- Mobile header: lily and wordmark on one row, all four links on the next row (checked at 375px).

## Motifs

| Motif | Where | Rule |
|---|---|---|
| Washi tape (`.tape`, tea or pink stripes) | Corners of photos and journal sheets | One or two per composition |
| Polka dots (fairy with cyclamen dots) | Backdrop panels, page surrounds | Never behind text |
| Halftone lily (`lily-320.png`, from `lily-512.png`) | Signature beside a photo grouping or closing a section | Once per screen, `alt=""` |
| Note doodles (`js/sketches.js`) | Note tiles, results | Nadia's originals only, no redraws or stock icons |
| Record player (`.deck`) | Music match | Original illustration, never implies playback |
| Hairlines (`--line`) | Section and step dividers | |

Small rotations are for photos only, never for text. Decorations are `aria-hidden` or have empty alt text, and must not cover text or controls.

## Pattern system

Seven seamless patterns, all CSS built from the brand tokens (no images of fabric, no texture, noise, gloss or shadows). Each one has four variables in `css/style.css` (`--pat-<name>-bg`, `-img`, `-size`, `-pos`), so a pattern is retuned in one place. Use `class="pat pat-<name>"` on a decorative surface, `pat-band` for a thin ribbon between sections, and `tape <name>` for a washi strip.

| Pattern | Class | Tape | Built from |
|---|---|---|---|
| Rose polka dots (the original) | `pat-rose-dots` | `tape pink` | fairy pink, ivory dots |
| Vintage ribbon stripes | `pat-ribbon` | `tape ribbon` | soft tea green and ivory, fine sage pin lines |
| Sage gingham | `pat-gingham` | `tape gingham` | translucent sage over ivory |
| Raspberry tartan | `pat-tartan` | `tape tartan` | cyclamen deepened with magenta, magenta checks, ivory threads |
| Spring picnic plaid | `pat-plaid` | `tape plaid` | diagonal fairy pink and tea green on ivory |
| Sage dots | `pat-sage-dots` | `tape sage-dots` | soft sage, ivory dots |
| Botanical repeat | `pat-botanical` | | the sprig and lily of the valley doodles, in sage, drawn by `botanicalTile()` in `js/app.js` |

Where they go (one dominant pattern per composition):

| Page | Pattern |
|---|---|
| Home | Unchanged rose dots and pink tape; the main photo's tape is now the green ribbon |
| Quiz | A band under the header and the panel behind the photo follow fixed chapters: questions 1 to 5 and 15 to 17 rose dots, 6 to 10 sage gingham, 11 to 14 spring plaid. Never random, never per answer |
| Music match | Raspberry tartan as the paper behind the record player |
| Describe a memory | Ribbon stripes around the ivory journal sheet, a gingham tape |
| Results | Ivory hero; a small sage-dot panel behind the photo only. Nothing behind explanations |
| Fragrance notes | A botanical band under the heading; gingham shows only in the gutters between ivory tiles |
| About | One plaid band under the banner photo |

Patterns never sit behind body text, inputs, quiz options or recommendation explanations, and are always `aria-hidden`.

## Photography

- Authentic photographs with recorded permission only. No AI-generated photos, no images cropped from the design studies, no scraped images, no blanket color filters.
- Originals are never overwritten. Derived sizes get new file names.
- Every photo has width and height set so the layout does not shift, and truthful alt text.

### Home page inventory

| Asset | Path | Size | Use | Provenance | Status |
|---|---|---|---|---|---|
| Flower market | `public/assets/photos/flower-market.jpg` | 735 x 874, 173 KB | Hero, portrait print | Supplied by Nadia; the About page says it belongs to its photographer | Keep. Confirm permission to publish. |
| Miho Museum cherry blossoms | `public/assets/photos/miho-cherry-blossoms.jpg` | 669 x 444, 60 KB | Hero, postcard | Same as above | Keep. Confirm permission to publish. |
| Halftone lily | `public/assets/logos/lily-512.png`, derived `lily-320.png` | 512 and 320 px | Logo, hero signature, closing section | Nadia's brand mark | Keep |
| Note doodles | `js/sketches.js` (inline SVG) | vector | "Every note gets a sketch" | Original Sillage drawings | Keep |
| Pink perfume bottle on marble (Unsplash) | was in "Why Sillage?" | | | Unsplash | Removed from the home page: a generic bottle that reads as a product shot |
| Three "How it works" photos (Unsplash) | was in "How it works" | | | Unsplash | Removed: unrelated stock; the steps read clearly as text |
| Five note family tiles (Unsplash) | was below the note sketches | | | Unsplash | Removed from the home page: they all linked to the unfinished library. Still used for the quiz results hero until Phase E. |

The higher-resolution photos would sharpen the hero on large screens: both originals are under 900px, so they show slightly soft on retina displays. If Nadia has larger originals, add them under new names.

### Photo positions still open

No new photos are installed. Each position needs Nadia's pick and a recorded license before anything goes in.

| Page and position | What it should feel like | Search ideas |
|---|---|---|
| Home, "Why Sillage?" (optional) | The wake a boat leaves, ripples that keep moving | "boat wake from above", "ripples on a lake at dusk", or one of Nadia's own |
| Quiz, beside the question (Phase B) | Late afternoon in a quiet street, soft window reflections; must not favor one answer | "quiet street golden hour", "shop window reflection evening" |
| Memory, inspiration panel (Phase D) | A real, quiet, cinematic moment, clearly not the visitor's own memory | "rain on bus window", "window light empty room" |
| Results, mood photo (Phase E) | Atmosphere only, never a product picture | chosen per result mood, or none |
| About (Phase G) | A meaningful photo from Nadia's story; the current ocean photo is stock | Nadia's own |

`PHOTOS.md` is the older shopping list from before this redesign; this table replaces it for the redesign.
