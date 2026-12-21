// The canonical song intelligence library (data/song-profiles.json), keyed by
// MusicBrainz recording MBID. Used by the server (the first two steps of the
// interpretation order) and by the browser when the song service is out of reach.
//
// review_status:
//   reviewed    a person checked the reading (reviewed_by and last_reviewed are set).
//               The site calls these "Reviewed by Sillage".
//   unreviewed  a saved interpretation (drafted or generated) that nobody has checked
//               yet. Usable as a saved interpretation, never shown as reviewed.
// Nothing promotes an entry to reviewed automatically: that is a hand edit (see
// scripts/song-library.mjs review).
import { validateSongReading, SUPPORTED_SCHEMA_VERSIONS, SUPPORTED_INTERPRETATION_VERSIONS } from "./song-interpretation-schema.js";

// A version 1 profile is stored without the version 2 fields
const withoutV2 = r => { const { lyrical_themes, emotional_contrast, poles, ...rest } = r; return rest; };

export const REVIEW_STATUSES = ["reviewed", "unreviewed"];
const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fold = s => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Problems with the library document; an empty list means it is sound
export function checkLibrary(doc) {
  const errors = [];
  if (!doc || !Array.isArray(doc.profiles)) return ["profiles must be a list"];
  const seen = new Set();
  doc.profiles.forEach((p, i) => {
    const at = `profiles[${i}] ${p?.title || ""}`;
    if (!MBID.test(p?.mbid || "")) errors.push(`${at}: mbid must be a MusicBrainz recording MBID`);
    if (seen.has(p.mbid)) errors.push(`${at}: duplicate mbid ${p.mbid}`);
    seen.add(p.mbid);
    for (const k of ["title", "artist", "created"]) if (!p[k]) errors.push(`${at}: ${k} is required`);
    if (!REVIEW_STATUSES.includes(p.review_status)) errors.push(`${at}: review_status must be reviewed or unreviewed`);
    if (p.review_status === "reviewed" && (!p.reviewed_by || !p.last_reviewed)) errors.push(`${at}: a reviewed profile needs reviewed_by and last_reviewed`);
    // Saved readings in version 1 keep working; new ones are version 2
    if (!SUPPORTED_SCHEMA_VERSIONS.includes(p.schema_version)) errors.push(`${at}: schema_version must be one of ${SUPPORTED_SCHEMA_VERSIONS.join(", ")}`);
    if (!SUPPORTED_INTERPRETATION_VERSIONS.includes(p.interpretation_version)) errors.push(`${at}: interpretation_version must be one of ${SUPPORTED_INTERPRETATION_VERSIONS.join(", ")}`);
    if (!Array.isArray(p.sources) || !p.sources.some(s => s.type === "musicbrainz")) errors.push(`${at}: sources must include the MusicBrainz recording`);
    const v = validateSongReading(p.reading);
    if (!v.ok) errors.push(`${at}: reading is invalid (${v.errors.join("; ")})`);
    else if (JSON.stringify(p.schema_version === 1 ? withoutV2(v.value) : v.value) !== JSON.stringify(p.reading)) errors.push(`${at}: reading is not in validated form (run it through validateSongReading)`);
  });
  return errors;
}

export function createLibrary(doc) {
  const profiles = (doc?.profiles || []).filter(p => MBID.test(p.mbid));
  const byId = new Map(profiles.map(p => [p.mbid, p]));
  // The library entry as a search result, in the same shape as server/music/recordings.js
  const asRecording = p => ({
    mbid: p.mbid, title: p.title, artist: p.artist, artistMbids: p.artist_mbids || [],
    disambiguation: "", version: p.version ? { kind: "other", label: p.version } : null,
    lengthMs: p.length_ms ?? null, year: p.first_release_year ?? p.release?.year ?? null,
    release: p.release ? { title: p.release.title, mbid: p.release.mbid, year: p.release.year, type: p.release.type || null, status: null, groupMbid: null } : null,
    releaseCount: null, duplicates: 0, hasOtherVersions: false, fromLibrary: true,
  });
  return {
    size: profiles.length,
    get: mbid => byId.get(mbid) || null,
    recording: mbid => (byId.has(mbid) ? asRecording(byId.get(mbid)) : null),
    // Every word of the query must appear in the title, artist or album
    search(query, { limit = 8 } = {}) {
      const words = fold(query).split(" ").filter(w => w.length > 1 && !["by", "the"].includes(w));
      if (!words.length) return [];
      return profiles
        .filter(p => { const hay = ` ${fold(`${p.title} ${p.artist} ${p.release?.title || ""}`)} `; return words.every(w => hay.includes(w)); })
        .slice(0, limit).map(asRecording);
    },
  };
}
