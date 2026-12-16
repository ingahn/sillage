// Music match: search songs with Apple's public iTunes Search API (no account or key).
// Each result carries what Apple shares for that one track: title, album, genre,
// release year and a 30 second preview, which js/analyze-song.js measures.
async function searchSongs(term) {
  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=8&term=${encodeURIComponent(term)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return data.results.map(r => ({
    id: r.trackId,
    title: r.trackName,
    artist: r.artistName,
    album: r.collectionName,
    genre: r.primaryGenreName || "",
    year: (r.releaseDate || "").slice(0, 4),
    art: (r.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
    thumb: r.artworkUrl100 || "",
    preview: r.previewUrl || "",
    link: r.trackViewUrl || "",
  }));
}

export { searchSongs };
