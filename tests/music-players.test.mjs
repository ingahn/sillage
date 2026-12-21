// Official Spotify and YouTube players (UX.C): only for the exact recording MusicBrainz
// links to that service, never for a search, never autoplaying, and loaded only when the
// visitor asks. Sillage itself still never handles audio. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { embedFor, embedsFor } from "../js/music-links.js";

const direct = url => ({ kind: "direct", url });
const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("a Spotify track link gives Spotify's own track player, with the same id", () => {
  const e = embedFor(direct("https://open.spotify.com/track/10nyNJ6zNy2YVYLrcwLccB"));
  assert.equal(e.src, "https://open.spotify.com/embed/track/10nyNJ6zNy2YVYLrcwLccB");
  assert.equal(embedFor(direct("https://open.spotify.com/intl-de/track/10nyNJ6zNy2YVYLrcwLccB")).id, "10nyNJ6zNy2YVYLrcwLccB");
});

test("a YouTube or YouTube Music video link gives the privacy-enhanced YouTube player", () => {
  for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://music.youtube.com/watch?v=dQw4w9WgXcQ"]) {
    assert.equal(embedFor(direct(u)).src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  }
});

test("no player for searches, other services, or anything that isn't an exact track", () => {
  for (const l of [
    { kind: "search", url: "https://open.spotify.com/search/No%20Surprises" },
    { kind: "search", url: "https://music.youtube.com/search?q=x" },
    direct("https://music.apple.com/us/song/no-surprises/1097862062"),
    direct("https://open.spotify.com/album/10nyNJ6zNy2YVYLrcwLccB"),
    direct("http://open.spotify.com/track/10nyNJ6zNy2YVYLrcwLccB"),
    direct("https://open.spotify.com.evil.example/track/10nyNJ6zNy2YVYLrcwLccB"),
    direct("https://www.youtube.com/watch?v=short"),
    direct("https://www.youtube.com/playlist?list=PL123"),
    null,
  ]) assert.equal(embedFor(l), null, JSON.stringify(l));
});

test("one player per service, Spotify first", () => {
  const e = embedsFor([
    direct("https://music.youtube.com/watch?v=dQw4w9WgXcQ"),
    direct("https://www.youtube.com/watch?v=aaaaaaaaaaa"),
    direct("https://open.spotify.com/track/10nyNJ6zNy2YVYLrcwLccB"),
  ]);
  assert.deepEqual(e.map(x => x.kind), ["spotify", "youtube"]);
  assert.equal(e[1].id, "dQw4w9WgXcQ");
  assert.deepEqual(embedsFor([]), []);
});

test("players never autoplay, and nothing from a service is in the page until asked for", () => {
  assert.ok(!/autoplay/i.test(app), "app.js mentions autoplay");
  for (const e of embedsFor([direct("https://open.spotify.com/track/10nyNJ6zNy2YVYLrcwLccB"), direct("https://www.youtube.com/watch?v=dQw4w9WgXcQ")])) {
    assert.ok(!/autoplay/i.test(e.src));
  }
  // The only iframe is built inside loadPlayer, which runs on the visitor's click
  const iframes = [...app.matchAll(/<iframe/g)].map(m => m.index);
  assert.equal(iframes.length, 1);
  const load = app.indexOf("function loadPlayer(");
  assert.ok(iframes[0] > load && iframes[0] < app.indexOf("\n}\n", load));
  assert.ok(!/<iframe/.test(fs.readFileSync(new URL("../index.html", import.meta.url), "utf8")));
  // The page keeps sending the Referer YouTube needs to identify the embed
  assert.match(app, /referrerpolicy="strict-origin-when-cross-origin"/);
});
