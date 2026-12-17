// Look up a song on MusicBrainz from the command line, ranked the way the site ranks it.
//   node scripts/find-recording.mjs "No Surprises by Radiohead"
//   node scripts/find-recording.mjs --mbid 980a426e-623e-4ea5-98c7-008d037a0508
// Uses the same throttled client as the server (1 request per second, retries on 503).
import { createMusicBrainz } from "../server/music/musicbrainz.js";
import { searchRecordings, normalizeRecording } from "../server/music/recordings.js";
import { listeningLinks } from "../js/music-links.js";

const mb = createMusicBrainz({ userAgent: process.env.MUSICBRAINZ_USER_AGENT || undefined, retries: 6 });
const args = process.argv.slice(2);
if (!args.length) { console.error('Usage: node scripts/find-recording.mjs "title by artist" | --mbid <id>'); process.exit(1); }

if (args[0] === "--mbid") {
  const raw = await mb.lookupRecording(args[1]);
  const rec = normalizeRecording(raw);
  console.log(JSON.stringify({ ...rec, isrcs: raw.isrcs || [], links: listeningLinks({ title: rec.title, artist: rec.artist, relations: raw.relations }) }, null, 2));
} else {
  for (const r of await searchRecordings(mb, args.join(" "))) {
    console.log([r.mbid, r.title, r.artist, r.release?.title || "", r.year || "", r.version?.label || "", `releases ${r.releaseCount}`, `dups ${r.duplicates}`].join(" | "));
  }
}
