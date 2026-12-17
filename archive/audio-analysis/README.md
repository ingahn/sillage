# Archived: audio analysis (not used by the site)

Retired on Dec 16, 2026 (Phase E). Sillage's Music match used to download Apple/iTunes 30 second preview clips in the browser and measure them (tempo, key, energy, brightness, texture). Those previews are promotional content that Sillage has no authorization to download, analyze or cache, so that path was removed from production. See `docs/MUSIC.md`.

What is kept here, for a possible future with an explicitly authorized audio source (a licensed catalog, or audio a visitor uploads and owns):

- `audio-features.js`: plain-math feature extraction on raw samples (`extractFeatures`). `measureAuthorizedAudio` decodes bytes you pass in and refuses to run without `{ authorized: true }`. Nothing here fetches audio.
- `analyze-song.js`: turns those measurements and a title into the old scent-scales profile.
- `tests/`: the analyzer's tests on synthetic audio. Not part of `npm test`; run them with `node --test archive/audio-analysis/tests/`.

Rules for anyone reviving it:

- Never point it at Apple Music, iTunes, Spotify, YouTube or any other service's previews or streams, through the browser, a proxy, a temporary download or an alternate URL.
- Confirm in writing that the source permits automated analysis and storage of derived features before connecting it.
- Nothing in `js/` may import from this folder. A test (`tests/music.test.mjs`) checks that.
