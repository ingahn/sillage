# Music match

A visitor searches for a song, picks the exact recording, and Sillage suggests three perfumes that song would wear. The feature is three independent parts:

| Part | What it does | Where |
| --- | --- | --- |
| A. Discovery | Finds and identifies recordings through MusicBrainz | `server/music/musicbrainz.js`, `server/music/recordings.js` |
| B. Interpretation | Sillage's own reading of the song: curated profiles first, then Claude | `data/song-profiles.json`, `js/song-library.js`, `server/music/interpret.js`, `js/song-interpretation-schema.js` |
| C. Listening | Links out to Spotify, Apple Music, YouTube Music and others | `js/music-links.js` |
| D. Official players | Spotify's or YouTube's own player, on request, for the exact recording | `embedFor` in `js/music-links.js`, `loadPlayer` in `js/app.js` |

Recommendations never depend on part C. A visitor can find a scent without opening any link.

## Rules that must not change

- **No audio handling.** Sillage never hosts, streams, downloads, caches, proxies, fingerprints or analyzes third-party audio. This includes Apple and iTunes previews. Do not bring back `itunes.apple.com`, `previewUrl`, `AudioContext`, `decodeAudioData`, `<audio>` or `new Audio(`. The old audio code is kept in `archive/audio-analysis/` for a future source that explicitly allows analysis, and production code must never import it.
- **No lyric text.** Never scrape Genius, AZLyrics, Musixmatch or any lyrics site, never store, quote, reproduce or invent lyrics, and never send full lyrics to an AI. Licensed lyrics are a possible future option whose terms must allow retrieval, automated analysis, sending to the reader and storage, and which needs Nadia's approval and a purchase decision.
- **Lyrical themes, not lyric text** (Nadia, Dec 20, 2026): readings may describe what a song's words are widely understood to be about, in Sillage's own words (basis `editorial`). They never quote, store or invent lyrics, and never claim to have read lyrics or listened.
- **Official players** (Nadia chose Spotify and YouTube on Dec 20, 2026): a service's own player loads only when the visitor presses "Listen here", only for the recording MusicBrainz links to that service. See "D. Official players" below.
- **No cover art.** Cover Art Archive images stay copyrighted by their owners, so the site draws its own artwork from the brand palette.
- `tests/music.test.mjs` fails the build if any of these patterns appear in `js/`, `server/` or `index.html`.

## A. Discovery (MusicBrainz)

Requests go through the Worker (or the Vite dev server), never straight from the browser, so one place handles identification, rate limits and caching.

- **Identification.** Every request carries `User-Agent: Sillage/1.0 ( https://ingahn.github.io/sillage/ )`. Override it with the `MUSICBRAINZ_USER_AGENT` variable.
- **Rate limit.** A single queue spaces requests 1.1 s apart (MusicBrainz allows 1 per second per IP). A 503 or 429 is retried twice, honoring `Retry-After` up to 3 s. Timeouts are 8 s.
- **Caching.** Search results are cached for 1 hour and recording lookups for 24 hours, in memory and in the Worker's Cache API. Only CC0 core data is requested: recordings, releases, ISRCs and URL relationships. Tags, genres and ratings (CC BY-NC-SA) are not requested.
- **Search.** `GET /api/music/search?q=` (2 to 120 characters, 40 per 10 minutes per visitor). The query is cleaned (Unicode, quotes, dashes) and split on "by" or " - " into title and artist. The first query asks for official releases only, and widens if fewer than 5 recordings come back.
- **Ranking.** MusicBrainz's score, how many releases carry the recording, official status, the original (not a live or remix version) and the earliest year. Exact duplicates (same title, artist and version, lengths within 4 s) are folded into one row.
- **Versions.** Live, remix, DJ mix, acoustic, demo, instrumental, edit, remaster, cover and video recordings are labeled, so visitors can tell them apart. Same-title songs by different artists stay separate. The recording MBID is the stable song id everywhere.
- **Recording.** `GET /api/music/recording/<mbid>` returns the details, ISRCs and listening links.
- **Failures.** If MusicBrainz is down or slow, search falls back to Sillage's song library with a notice, and an empty result says so plainly. The browser cancels a search when a new one starts and caches results for the session.
- `node scripts/find-recording.mjs "No Surprises by Radiohead"` or `--mbid <id>` looks a recording up from the command line.

## B. Interpretation

`POST /api/music/interpret {mbid, context?}` (8 per 10 minutes per visitor). The song's reading comes from the first source that has one:

1. a **reviewed** profile in `data/song-profiles.json`
2. an **unreviewed** library profile, shown with "not yet reviewed by a person"
3. a **cached** Claude reading (30 days; 1 day for "not enough known")
4. a **new Claude reading** (`claude-opus-5-5`, structured output, the same client and error handling as Describe a memory), within the daily budget `SONG_DAILY_MAX` (default 300)
5. the visitor's own words only, if they gave any
6. an honest **"we can't read this song"** state

There is no genre fallback. A song Sillage doesn't know is never given a generic "indie" or "pop" profile.

**What Claude is told** (`server/music/prompt.js`). It gets only MusicBrainz facts (title, artist, release, year, version, length), wrapped as data, and no lyric text. It may draw on what is widely documented about the song: what its words are about, its story, emotional movement and contrasts, romantic dynamics, energy and atmosphere, and instrumentation where reliably known. Song meaning outweighs genre, artist, popularity and tempo. It must not claim to have listened or read lyrics, quote, paraphrase line by line or invent lyrics, or invent instrumentation. Every claim carries a basis (`metadata`, `editorial` or `inferred`) and a confidence, anything unknown stays unknown, and an unfamiliar song returns `insufficient_knowledge`.

**Reading version 2** (`song-reading/2`, Dec 20, 2026) adds three fields:
- `lyrical_themes`: what the words are widely understood to be about. Only `editorial` entries are kept.
- `emotional_contrast`: a documented surface and undercurrent, such as bright production around a sad story.
- `poles`: where the song sits on ten pairs, from 0 (the first word) to 1 (the second). The engine maps them into vocabulary v1 (`POLE_MAP` in `js/engine/target.js`), at 0.8 of the weight of the reading's own target items:

| Pole | Sets | When it clearly leans (more than 0.2 from the middle) |
|---|---|---|
| warmth to coolness | `dimensions.temperature` | |
| softness to intensity | `dimensions.intensity` | |
| airiness to density | `dimensions.airiness`, `dimensions.density` | |
| sweetness to bitterness | `dimensions.sweetness` | |
| familiarity to mystery | | `emotional.comfort` or `emotional.mystery` |
| innocence to sensuality | | `emotional.playfulness`, `narrative.first-love` or `emotional.sensuality`, `narrative.seduction` |
| comfort to tension | | `emotional.comfort`, `narrative.sanctuary` or `emotional.mystery`, `narrative.secret` |
| brightness to melancholy | `dimensions.brightness` | `emotional.joy` or `emotional.melancholy` |
| intimacy to expansiveness | | `emotional.solitude`, `atmospheric.domestic` on the intimate side; nothing on the expansive side, since a big sound or a crowd doesn't mean the outdoors (changed Dec 20, 2026) |
| nostalgia to immediacy | | `emotional.nostalgia` (immediacy has no attribute) |

Changing the version means cached version 1 readings are read again on next use. The library's version 1 profiles are still accepted and score exactly as before; they gain poles only when a person drafts them.

**What the server enforces** (`js/song-interpretation-schema.js`). Confidence is capped by how well Claude knows the song (an unfamiliar song can't make editorial or inferred claims at all). Claims marked unknown are emptied. Lyrical themes that aren't `editorial` are dropped. Quotations over five words are removed. A reading with no usable target is refused.

**Personal association.** The optional "What does this song mean to you?" box (up to 400 characters) is read like a memory, by the same Claude reader. It is never cached, stored or logged, and it never changes the song's own profile. It only adds a second layer to the match.

## When a song isn't known well

If the reader doesn't know the song (`insufficient_knowledge`) or can't be reached, the page asks "What does this song make you feel?" The visitor can pick any of twelve feelings and, optionally, add a few words. Feelings alone need no network call: `js/song-feelings.js` turns them into the visitor's layer of the match with a fixed mapping onto vocabulary v1 (the strongest mention of an attribute wins, plus 0.05 for each other feeling that shares it; confidence 0.8, basis explicit). Words, if given, are read like an association and the feelings join them. The result is labeled "Inspired by how this song feels to you", never presented as a reading of the song. There is still no genre fallback.

| Feeling | Emotions | Narratives |
|---|---|---|
| Falling in love | romance .9, joy .6, playfulness .4 | first-love .8 |
| Quiet longing | longing .9, solitude .5, calm .4 | daydream .4 |
| Bittersweet nostalgia | nostalgia .9, melancholy .5, comfort .3 | homecoming .4 |
| Unrequited love | longing .8, romance .6, melancholy .5 | secret .5 |
| Comfort and familiarity | comfort .9, calm .6, nostalgia .3 | homecoming .6, sanctuary .5 |
| Romantic tension | romance .7, sensuality .6, mystery .6 | seduction .6, secret .4 |
| Heartbreak | melancholy .9, longing .6 | heartbreak .9, farewell .4 |
| Moving on | confidence .7, joy .4, melancholy .3 | reinvention .8, farewell .5 |
| Dreaminess | calm .6, mystery .4, playfulness .3 | daydream .9 |
| Freedom | joy .7, confidence .6, playfulness .4 | escape .8, adventure .6 |
| Sensuality | sensuality .9, romance .5, confidence .4 | seduction .7 |
| Melancholy | melancholy .9, solitude .5, calm .3 | |

Results always say which kind they are: "Based on what's known about this song", "Based on what's known about this song, and how it feels to you", or "Inspired by how this song feels to you".

## Match percentages

Each of the three perfumes shows a percentage: the engine's absolute score for that perfume against the reading (profile similarity times coverage, minus contradiction penalties), rounded and kept between 0 and 100 (`matchPercent` in `js/engine/index.js`). It is never the leader-relative score, which would always give the top pick 100%, and never rescaled. A note under the picks says it shows how closely each profile matches the reading and is a guide, not a scientific measure.

On the nine library songs the top pick lands between 52% and 78%. In the live check of Dec 20, 2026, eight new readings scored lower (31% to 66%) for two reasons in the engine, both fixed. Avoiding a narrow accord such as oud counted against every woody perfume; now it counts only against perfumes that family clearly dominates. And readings listed up to 16 things to avoid; now only the five most severe count. The new readings' top picks now land between 45% and 66%:

| Song | Before | After |
| --- | --- | --- |
| Here Comes the Sun | 66% | 66% |
| Hurt | 55% | 55% |
| Liability | 49% | 54% |
| Green Light | 45% | 50% |
| Hey Ya! | 57% | 64% |
| Dancing On My Own | 43% | 45% |
| Comme des enfants | 46% | 50% |
| No Surprises | 44% | 56% (library profile: 73%) |

The gap that remains is real: songs about loneliness in a crowd or a night out have few close perfumes in the catalog. No percentage was raised by rescaling.

A reading built only from chosen feelings is sparse, so a perfume can fit it completely: "Falling in love" alone gives its top pick 100%. `tests/match-percent.test.mjs` checks that every shown percentage comes from that perfume's own absolute score.

## Explanations

Each pick leads with a different side of the song, by its role: the closest match with the song's overall feeling (or its documented emotional contrast), the feeling pick with its secondary emotions, the atmosphere pick with the world it builds, the story pick with its documented lyrical theme. Then it names that perfume's own notes and character. The three never repeat each other.

- **A contrast** reads as two short labeled phrases: `"Hey Ya!" on the surface: bright, upbeat party anthem. Underneath: anxious doubt about a relationship kept up out of habit.` The reader is asked for phrases of ten words or fewer; a longer one is shortened at a comma.
- **Sensitive subjects stay out of explanations.** A theme or contrast about suicide, self-harm, addiction, abuse or violence (`isSensitive` in `js/song-interpretation-schema.js`) is never used beside a perfume. The explanation uses the song's next theme or its feelings instead. The reading itself may still name the subject, with care, under "What we know, and what we think". Found in the live check of Dec 20, 2026 (Hurt, No Surprises).
- **Themes** are asked for as phrases that read after "a song about".

## Lenses

| Lens | Leads with |
| --- | --- |
| Overall feeling | Feeling, meaning and atmosphere in balance |
| Meaning and narrative | What the song is about |
| Sound and atmosphere | Texture and the world the song builds |
| Personal association | What the song means to the visitor |

A lens that has nothing to lead with (no association, sound not documented, no known story) says so and falls back to Overall feeling.

## Matching

`js/song-match.js` turns the readings into one engine target (`fromClaudeSongReading` in `js/engine/target.js`) and runs the shared engine in `js/engine/`. The song layer counts 1 and the personal layer 0.6, or 0.5 and 1 under the Personal association lens. Unknown sound is left out rather than scored as zero, so a song isn't penalized for it. Explanations name the song and the perfume's real notes. Picks 2 and 3 follow the readings the lens puts next.

Since Dec 20, 2026, picks 2 and 3 must score at least 80% of the top match (it was 70%, which let perfumes ranked as low as 13th in on one channel). Under the overall lens the third pick can come from the song's meaning as well as its world, and is then labeled "The story", so a setting such as a club stage can't choose it alone. Checked on every library song, the twelve feelings and the memory fixtures: the picks moved closer to the top of the ranking (average rank 3.8 to 3.4), the lowest pick went from 40% to 43%, and memory picks didn't change. Pink Pony Club's third pick moved from 1 Million to YSL Libre; its second, Boss Alive, stays, because the catalog has few perfumes that read as joyful, playful and defiant at once (P2.2).

## C. Listening links

`js/music-links.js`.

- **Track pages** come from the recording's MusicBrainz streaming relationships and point at that exact recording.
- **Search links** are built from title and artist and are labeled "Search", with a note that a service may show another version or not carry the song. Track ids are never guessed.
- Only HTTPS links to approved domains are allowed: Spotify, Apple Music, YouTube, YouTube Music, Bandcamp, SoundCloud, Deezer and TIDAL. Links open in a new tab with `rel="noopener noreferrer"`.
- They sit as quiet "Listening links" beside the "Find its scent" button, never as large tiles. Search links are marked "(search)".
- Service names are plain text, not logos. The only players are the official ones in D.

## D. Official players

Spotify and YouTube only, chosen by Nadia on Dec 20, 2026.

- **When.** Only for a direct link MusicBrainz lists for this exact recording: a Spotify track, or a YouTube or YouTube Music video. Never for a search link, and ids are never guessed (`embedFor`). If a recording has neither, there is no button.
- **How.** A "Listen here with Spotify" or "with YouTube" button under the chosen recording. Nothing from the service loads before it is pressed. The player is the service's own iframe (`open.spotify.com/embed/track/<id>`, `www.youtube-nocookie.com/embed/<id>`), with no autoplay: the visitor starts playback in the service's controls. Pressing the button again, or "Close the player", removes it. One player at a time.
- **Sillage never touches the audio.** The player runs inside the service's frame. The audio ban and its test stay as they are, and `tests/music-players.test.mjs` checks there is one iframe, built only on the visitor's click, never autoplaying.
- **Disclosure.** A note under each player says it is that service's player and may set cookies, and the About page says the same.

### Terms checked on Dec 20, 2026

| | Spotify | YouTube |
|---|---|---|
| Pages | [Embeds](https://developer.spotify.com/documentation/embeds), [Widget Terms](https://developer.spotify.com/documentation/embeds/terms) (v2.0, effective May 27, 2014), [Developer Terms](https://developer.spotify.com/personal/documentation/terms) (updated Dec 8, 2026), [Design guidelines](https://developer.spotify.com/documentation/design) | [Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [Developer Policies](https://developers.google.com/youtube/terms/developer-policies), [Player parameters](https://developers.google.com/youtube/player_parameters) |
| Key or registration | The Embeds page describes pasting the embed from Spotify; using embeds means accepting the Developer Terms. Whether the plain embed needs an account is not stated. | The embedded player "does not require authorization" (Developer Policies III.D.2). |
| Don't alter or cover it | Show it as Spotify provides it, without alteration, and don't obscure it (Widget Terms IV.3). | No overlays or other elements in front of any part of the player, and no changes beyond the documented API (RMF). |
| Size | No minimum stated. We use Spotify's compact 152 px height. | At least 200 by 200 px; 480 by 270 recommended for 16:9. Ours is 16:9 at the column's width, never under 200 px. |
| Autoplay | Not addressed. We don't autoplay. | Autoplay rules apply only to players that autoplay. Ours doesn't. |
| Identification | | The player must receive the Referer header; the iframe uses `strict-origin-when-cross-origin`. |
| Privacy | Spotify sets cookies, and the site must disclose its practices (Widget Terms III.1, V.6). Done in the player note and on About. | Privacy-enhanced mode (`youtube-nocookie.com`) avoids setting a cookie when the embed loads, but we don't claim it stops all data going to Google. Notes say the service may set cookies. |
| Attribution | Spotify's own player shows its branding; we add no logos and no co-branding, and imply no endorsement. | The player note links YouTube's Terms of Service (the Developer Policies ask API clients to). |
| Non-commercial | The only commercial limit found is on the Play Button, not the embed. Sillage is non-commercial either way. | Not addressed. |

Before adding Apple Music or another service, check its embed terms the same way and record them here.

## Song library

`data/song-profiles.json` holds curated readings, keyed by recording MBID, with title, artist, version, release, year, length, review status, sources, schema and interpretation versions, created and reviewed dates, and the reading. No audio and no lyrics.

- `review_status` is `unreviewed` or `reviewed`. A reviewed profile must name `reviewed_by` and `last_reviewed`. Nothing promotes a profile to reviewed automatically: a person edits the file.
- The 9 regression songs (The Marías, Radiohead, Clairo) are drafted and unreviewed. They need Nadia's review.

## Running it

- Locally, `npm run dev` serves `/api/music/*`. Search and library songs work without a key. New Claude readings need `ANTHROPIC_API_KEY` (billed).
- Online, the routes run in the same Cloudflare Worker as the memory API (`server/worker.js`). Build the site with `VITE_MUSIC_API_URL` set to the Worker's `/api/music` address (repository variable `MUSIC_API_URL`).
- Logs record status, timing and whether context was given, never the text.

## Tests

`tests/music.test.mjs`: link safety and encoding, query parsing, ranking and versions, the MusicBrainz client's spacing and retries, the endpoint's fallbacks, interpretation order and budget, unfamiliar songs, privacy of the association, the schema's caps and quote removal, the library, relevance and contrast for the 9 regression songs, explanations, determinism, and the banned-pattern guard. `archive/audio-analysis/tests/` keeps the archived audio code's tests.
