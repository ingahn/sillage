// External listening links, and the official players of two services. Sillage never
// streams, downloads, hosts or analyzes audio: a link sends the visitor to a service they
// choose, and an official Spotify or YouTube player (embedFor below) loads from that
// service only when the visitor presses its button, for the exact recording MusicBrainz links.
// Shared by the server (server/music/) and the browser (js/app.js), which both validate.
//
// Two kinds of link, always kept apart:
//   direct  a recording-specific URL that MusicBrainz lists for this exact recording
//           (its public URL relationships). It names a real track page.
//   search  a search on the service for the title and artist. It does not mean the
//           service carries the song; the visitor sees what the service finds.
// Platform track ids are never made up: a direct link exists only when MusicBrainz has one.

export const PLATFORMS = {
  spotify: { name: "Spotify", hosts: ["open.spotify.com"], direct: u => /^\/(intl-[a-z]{2}\/)?track\/[A-Za-z0-9]{22}\/?$/.test(u.pathname) },
  apple: { name: "Apple Music", hosts: ["music.apple.com"], direct: u => /^\/[a-z]{2}\/(song|album)\/[^/]*\/?\d*/.test(u.pathname) },
  youtubeMusic: { name: "YouTube Music", hosts: ["music.youtube.com"], direct: u => u.pathname === "/watch" && /^[\w-]{11}$/.test(u.searchParams.get("v") || "") },
  youtube: { name: "YouTube", hosts: ["www.youtube.com", "youtube.com", "m.youtube.com"], direct: u => u.pathname === "/watch" && /^[\w-]{11}$/.test(u.searchParams.get("v") || "") },
  bandcamp: { name: "Bandcamp", hostSuffix: ".bandcamp.com", direct: u => /^\/track\/[\w-]+\/?$/.test(u.pathname) },
  soundcloud: { name: "SoundCloud", hosts: ["soundcloud.com"], direct: u => /^\/[\w-]+\/[\w-]+\/?$/.test(u.pathname) && !/^\/(search|discover|charts|stream)\//.test(u.pathname) },
  deezer: { name: "Deezer", hosts: ["www.deezer.com", "deezer.com"], direct: u => /^(\/[a-z]{2})?\/track\/\d+\/?$/.test(u.pathname) },
  tidal: { name: "TIDAL", hosts: ["tidal.com", "listen.tidal.com"], direct: u => /^(\/browse)?\/track\/\d+\/?$/.test(u.pathname) },
};

// The three services every song gets a search link for (URL formats checked Dec 16 2026)
export const SEARCH_TEMPLATES = {
  spotify: q => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  apple: q => `https://music.apple.com/us/search?term=${encodeURIComponent(q)}`,
  youtubeMusic: q => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
};

// Which approved platform a URL belongs to, or null. HTTPS only, no credentials or ports.
export function platformOf(raw) {
  let u;
  try { u = new URL(String(raw)); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  for (const [id, p] of Object.entries(PLATFORMS)) {
    if (p.hosts?.includes(host) || (p.hostSuffix && host.endsWith(p.hostSuffix) && host.length > p.hostSuffix.length)) return { id, url: u };
  }
  return null;
}

// A URL that is safe to put in an href: approved HTTPS host, or null
export function safeListeningUrl(raw) {
  const hit = platformOf(raw);
  return hit ? hit.url.toString() : null;
}

// MusicBrainz URL relationships of a recording -> verified recording-specific links,
// one per platform. Only streaming relationships count (not purchase or download pages).
const LISTEN_TYPES = new Set(["free streaming", "streaming"]);
export function directLinks(relations = []) {
  const out = new Map();
  for (const rel of relations || []) {
    if (!LISTEN_TYPES.has(rel?.type) || rel?.ended) continue;
    const hit = platformOf(rel?.url?.resource);
    if (!hit || out.has(hit.id) || !PLATFORMS[hit.id].direct(hit.url)) continue;
    out.set(hit.id, { platform: hit.id, name: PLATFORMS[hit.id].name, url: hit.url.toString(), kind: "direct" });
  }
  return [...out.values()];
}

// The text a search link looks up: the title (without featured-artist or version
// brackets, which confuse service search) and the main artist
export function searchQuery(title, artist) {
  const t = String(title || "").normalize("NFC").replace(/\s*[([](feat\.?|ft\.?|with)\b[^)\]]*[)\]]/gi, "").replace(/\s+/g, " ").trim();
  const a = String(artist || "").normalize("NFC").replace(/\s+/g, " ").trim();
  return [t, a].filter(Boolean).join(" ").slice(0, 200);
}

export function searchLinks(title, artist) {
  const q = searchQuery(title, artist);
  if (!q) return [];
  return Object.entries(SEARCH_TEMPLATES).map(([id, make]) => ({ platform: id, name: PLATFORMS[id].name, url: make(q), kind: "search" }));
}

// Everything the listening section shows: direct links first, then a search link for each
// of the three main services that has no direct link. Every URL is validated again.
export function listeningLinks({ title, artist, relations = [], direct = null }) {
  const verified = (direct || directLinks(relations)).filter(l => l && l.kind === "direct" && safeListeningUrl(l.url));
  // YouTube Music plays YouTube videos, so a direct YouTube link stands in for both
  const has = new Set(verified.map(l => l.platform === "youtube" ? "youtubeMusic" : l.platform));
  const search = searchLinks(title, artist).filter(l => !has.has(l.platform) && safeListeningUrl(l.url));
  return [...verified, ...search];
}

// The official player for a direct link, or null. Only Spotify and YouTube (Nadia, Dec 20,
// 2026; their embed terms are recorded in docs/MUSIC.md), only for a recording-specific link
// MusicBrainz gave us, never for a search. The ids come from the link itself, never guessed.
// No autoplay: the visitor starts playback in the service's own controls.
export const EMBEDS = {
  spotify: { service: "Spotify", host: "https://open.spotify.com", kind: "spotify" },
  youtube: { service: "YouTube", host: "https://www.youtube-nocookie.com", kind: "youtube" },
};
export function embedFor(link) {
  if (!link || link.kind !== "direct") return null;
  const hit = platformOf(link.url);
  if (!hit || !PLATFORMS[hit.id].direct(hit.url)) return null;
  if (hit.id === "spotify") {
    const id = hit.url.pathname.match(/track\/([A-Za-z0-9]{22})/)?.[1];
    return id ? { ...EMBEDS.spotify, id, src: `${EMBEDS.spotify.host}/embed/track/${id}` } : null;
  }
  if (hit.id === "youtube" || hit.id === "youtubeMusic") {
    const id = hit.url.searchParams.get("v");
    return /^[\w-]{11}$/.test(id || "") ? { ...EMBEDS.youtube, id, src: `${EMBEDS.youtube.host}/embed/${id}` } : null;
  }
  return null;
}

// At most one player per service for a recording, Spotify first
export function embedsFor(links = []) {
  const out = new Map();
  for (const l of links) { const e = embedFor(l); if (e && !out.has(e.kind)) out.set(e.kind, e); }
  return ["spotify", "youtube"].map(k => out.get(k)).filter(Boolean);
}
