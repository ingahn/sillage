# Sillage

A signature-scent finder website. Visitors take a short quiz about the moods, notes and occasions they love, and Sillage recommends perfumes that fit them.

## Context
- Portfolio project by Nadia Ingah (USF, Business Analytics and International Business).
- Built to support her application for Sephora's Intern, Design, Fragrance Marketing role (summer 2027).
- It is a general perfume discovery tool, not a Sephora-branded concept.
- Target: finished by the end of the week of Dec 15, 2026.

## Brand
- Name: Sillage
- Nadia has her own logo options and color palette. Put logo files in `public/assets/logos/` and use her palette rather than inventing one. Ask for the hex codes if they are not in this file yet.

## Core features (first version)
1. Landing page that introduces Sillage
2. Scent quiz (about 5 to 8 questions)
3. Results page with matched perfumes and why they match (notes, mood, occasion)
4. A browsable perfume list with filters by note family

## Tech
- Plain HTML, CSS and JavaScript (ES modules), built with Vite. `npm run dev` for the dev server, `npm run build` for `dist/`.
- Hosted free on GitHub Pages: `.github/workflows/deploy.yml` builds and publishes on every push to `main`.
- Static files referenced by path (logos, photos) live in `public/assets/`.
- Perfume data lives in `data/perfumes.json`. After changing it, `js/profiles.js` or `js/scent-scales.js`, run `npm run profiles` to rebuild the scent profiles and embeddings, then `npm test`.
- Describe a memory and Music match read their input with Claude through one Cloudflare Worker (`server/worker.js`); the key stays server-side. Describe a memory falls back to the on-device reader. Music match uses MusicBrainz for search, `data/song-profiles.json` and Claude for interpretation, and outbound links for listening. See `docs/MUSIC.md` and README.
- Never reintroduce audio processing (no previews, `AudioContext` or `<audio>`), lyrics scraping or Cover Art Archive images. The old audio code lives in `archive/audio-analysis/` and must not be imported. Song profiles are never marked reviewed except by a person.
- Mobile-friendly and accessible.

## Writing style
- Never use em dashes in site copy or docs.
