# Copy audit: Sillage voice, Dec 20, 2026 (UX.B)

Every visitor-facing string was checked against the voice rules in `docs/ROADMAP.md` (UX section): intimate, understated, concise, no provider names, no technical jargon, no em dashes. Accurate disclosures stay, moved to the About page.

## Where we looked

| Area | Files | Result |
|---|---|---|
| Home, header, footer, page description | `index.html`, `js/app.js` `home()` | Home rewritten in UX.A. Page description updated to the three ways in. |
| Quiz questions and answers | `js/quiz.js`, `js/quiz-songs.js` | No provider or technical wording. Content changes for Q6, Q12 and Q14 are their own commit. |
| Quiz results | `js/app.js` `results()`, `resultCard()` | No changes needed here; redesigned in UX.E. |
| Describe a memory: page, progress, errors, fallback, reading | `js/app.js`, `js/analyze-memory.js` | Rewritten, see below. |
| Music match: page, search, recording, listening, reading, errors | `js/app.js`, `js/interpretation.js`, `js/compose-result.js` | Rewritten, see below. |
| Server messages | `server/**` | Kept as they are for diagnostics. Visitors now see Sillage wording chosen by error code (`SAY` in `js/app.js`), never the raw server text. |
| Library placeholder, loader, file-open error | `js/app.js` | "Under construction" became "Still being written". The rest already fits. |
| About | `js/app.js` `about()` | Added "How your words are handled": the outside AI service, nothing stored, readings not reviewed unless marked. |
| Accessibility labels | `js/app.js` | No provider names. "(opens in a new tab)" kept on external links. |

## What changed

| Before | After |
|---|---|
| An interpretation written by Claude for Sillage. It hasn't been reviewed by a person. (also "A new interpretation...") | Sillage's own reading of this song. Not yet reviewed by a person. |
| A saved Sillage interpretation, not yet reviewed by a person. | From Sillage's song library. Not yet reviewed by a person. |
| Search any song and pick the exact recording. Sillage reads what the song is about... then picks three perfumes that song would wear. | Find a recording you love and discover fragrances that capture its mood, atmosphere and meaning. |
| Song details come from MusicBrainz, the open music encyclopedia. Sillage doesn't play, download or analyze any audio, and never uses lyrics. | Song details come from MusicBrainz. Listening happens on the services themselves. (the one MusicBrainz credit in the flow) |
| Looking up "..." on MusicBrainz... | Looking for "..."... |
| Song details from MusicBrainz, the open music encyclopedia. (under results) / Details from MusicBrainz, saved in Sillage's library. | removed |
| Sillage doesn't play music. These open the song on another service in a new tab... | Each opens in a new tab. You don't need to listen to find its scent. |
| Track pages are linked to this exact recording in MusicBrainz. / MusicBrainz has no track pages for this recording yet. | Track pages open this exact recording. Searches look the song up by title and artist... |
| Your words are read for this match only and never saved. No lyrics needed. | Your words are used for this match only and are never saved. |
| the facts: ... From MusicBrainz. / basis "from MusicBrainz", "as documented" | the facts: ... / basis "on record", "widely documented" |
| Not known. We haven't heard this recording and its sound isn't reliably documented... | Not documented well enough to use, so the sound doesn't count in this match. |
| Facts from MusicBrainz are kept apart... nothing here comes from the audio or the lyrics: Sillage uses neither. | Facts are kept apart from interpretation... We don't listen to recordings or read their lyrics. (true today; UX.C revisits it with the new lyrics policy) |
| Our online reader isn't available right now, so this comes from Sillage's saved song library. | Our song readings aren't available right now, so this one comes from Sillage's own library. |
| Our song reader isn't available and this song isn't in Sillage's library yet... | We can't read this song right now, and it isn't in Sillage's library yet... |
| Lens: "Sillage uses no lyrics, so this is our own interpretation..." / "Sillage never listens to or analyzes the audio." / "We haven't heard this recording... we won't invent it." | Read for its meaning and story, in our own words. / Read for its sound and atmosphere, as they are documented rather than measured. / This recording's sound isn't documented well enough to lead with... |
| ...follows the title's meaning, since the lyrics themselves aren't available to us. | ...follows the song's meaning. |
| Connections between a song (or feelings, places) and a perfume are Sillage's artistic interpretation... our fragrance database. | The link between a song (or a moment) and a perfume is our interpretation. The notes are each perfume's own. |
| Memory lede: Tell us about a moment... Sillage reads it as a whole story... Your words are read once... | A place, a person, a particular evening. Tell us about a moment that stayed with you, and discover the fragrances that capture how it felt. Plus a privacy line under the button: Your memory is used for this match only and is never saved. |
| Read on your device, because our online reader wasn't available just now... | We read this one on your device, so it's a simpler reading than usual. Try again later for the full one. |
| Loading the reading model. It's about 25 MB and runs on your device... | Getting ready to read this on your device. It's a one-time download of about 25 MB, and your words stay with you. |
| Our online reader isn't answering, so we're reading this one on your device instead. | This is taking a different route: we're reading your memory on your device instead. |
| We couldn't read your memory right now: our online reader isn't answering and this device couldn't read it either... | We couldn't read your memory just now. It's still in the box, so you can try again in a moment. |
| Raw server errors, e.g. "The memory reader returned something unreadable.", "Memory reading is not set up on this server.", "MusicBrainz isn't answering right now." | Per error code, e.g. "Something went wrong while we were reading your memory.", "Describe a memory isn't available here right now.", "Song search isn't responding right now." |
| On-device reading notes: "semantic model (it didn't load...)" | "a reading of the memory as a whole (it didn't load...)" |

## Still to do in later phases

- UX.C rewrites the music explanations again for the new lyrics policy, the "What does this song make you feel?" follow-up, players and percentages.
- UX.E and UX.G review results, the footer and About as part of their redesigns.
- Code comments and docs keep naming Claude where it is technically accurate. Only visitor-facing text changed.
