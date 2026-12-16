// Music match: search songs with Apple's public iTunes Search API (no account or key),
// then turn a song's genre, era and title into scent clues for MEMORY.rankScents.
(function () {
  const G = (label, smell) => ({ label, ...smell });

  // Genre names as Apple returns them (primaryGenreName). Checked in order, first match wins.
  const GENRES = [
    [/k-pop|j-pop|c-pop/i, G("bright, glossy pop", { notes: ["strawberry", "peach", "bubblegum", "pear", "white musk"], styles: ["sweet", "fresh"], vibes: ["playful"], seasons: ["spring", "summer"] })],
    [/dance|electronic|house|techno|edm|trance/i, G("a club after midnight", { notes: ["pink pepper", "amber", "rum", "iso e super", "white chocolate"], styles: ["warm-spicy", "fresh"], vibes: ["bold", "sexy"], occasions: ["event"] })],
    [/hip-hop|hip hop|rap|trap|drill/i, G("hip-hop swagger", { notes: ["leather", "oud", "tobacco", "vanilla", "pink pepper"], styles: ["warm-spicy", "woody"], vibes: ["bold"], occasions: ["event"] })],
    [/r&b|soul|funk|neo-soul/i, G("slow, smooth R&B", { notes: ["vanilla", "sandalwood", "musk", "tonka bean", "jasmine"], styles: ["sweet", "woody"], vibes: ["sexy"], occasions: ["date"] })],
    [/metal|punk|hard rock|grunge/i, G("loud guitars", { notes: ["leather", "smoky", "incense", "patchouli", "black pepper"], styles: ["woody", "warm-spicy"], vibes: ["bold"], seasons: ["fall", "winter"] })],
    [/alternative|indie/i, G("indie and alt", { notes: ["fig", "tea", "iris", "cedarwood", "musk", "moss"], styles: ["woody", "fresh"], vibes: ["cozy", "clean"], seasons: ["fall"] })],
    [/rock/i, G("classic rock", { notes: ["leather", "tobacco", "cedarwood", "vetiver", "amber"], styles: ["woody"], vibes: ["bold", "cozy"] })],
    [/singer|songwriter|folk|acoustic|americana/i, G("acoustic and folk", { notes: ["moss", "fir", "cedarwood", "tea", "fig leaf"], styles: ["woody", "fresh"], vibes: ["cozy", "clean"], seasons: ["fall", "spring"] })],
    [/country/i, G("a country road", { notes: ["leather", "honey", "tobacco", "hay", "apple"], styles: ["woody", "sweet"], vibes: ["cozy", "playful"], seasons: ["summer", "fall"] })],
    [/jazz|blues|swing/i, G("a smoky jazz bar", { notes: ["rum", "tobacco", "juniper", "vanilla", "incense", "cognac"], styles: ["warm-spicy", "woody"], vibes: ["elegant", "sexy"], occasions: ["date", "event"] })],
    [/classical|opera|orchestral|piano/i, G("a concert hall", { notes: ["iris", "rose", "aldehydes", "violet", "sandalwood"], styles: ["floral", "woody"], vibes: ["elegant"], occasions: ["event"] })],
    [/latin|reggaeton|salsa|bachata|urbano|cumbia|regional mexican|tango/i, G("a hot dance floor", { notes: ["coconut", "mango", "orange blossom", "vanilla", "pink pepper"], styles: ["sweet", "fresh"], vibes: ["playful", "sexy"], seasons: ["summer"] })],
    [/reggae|afrobeat|afro|dancehall|world/i, G("sunshine rhythms", { notes: ["coconut", "marigold", "bergamot", "sea salt", "vetiver"], styles: ["fresh", "woody"], vibes: ["playful"], seasons: ["summer"] })],
    [/soundtrack|anime|video game|musical|show tunes/i, G("a movie moment", { notes: ["rose", "incense", "vanilla", "amber", "iris"], styles: ["floral", "warm-spicy"], vibes: ["elegant", "bold"] })],
    [/christian|gospel|inspirational/i, G("an uplifting chorus", { notes: ["incense", "frankincense", "lily", "white musk"], styles: ["floral", "woody"], vibes: ["clean", "elegant"] })],
    [/lullab|children|kids/i, G("a lullaby", { notes: ["milk", "vanilla", "marshmallow", "white musk", "iris"], styles: ["sweet"], vibes: ["cozy"] })],
    [/new age|ambient|chill|lo-fi|lofi|easy listening/i, G("something calm", { notes: ["tea", "musk", "sandalwood", "lavender", "matcha"], styles: ["fresh", "woody"], vibes: ["clean", "cozy"] })],
    [/pop|singer/i, G("catchy pop", { notes: ["pear", "peach", "vanilla", "jasmine", "caramel", "strawberry"], styles: ["sweet", "floral"], vibes: ["playful"] })],
  ];
  const FALLBACK = G("this sound", { notes: ["bergamot", "jasmine", "sandalwood", "musk"], styles: ["fresh", "floral"], vibes: ["clean"] });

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

  // Clues for one song: its genre, the decade it came out, and any scent words in the title.
  function songClues(song) {
    const genre = (GENRES.find(([re]) => re.test(song.genre)) || [null, FALLBACK])[1];
    const clues = [{ ...genre, word: song.genre || "its sound" }];
    const year = Number(song.year);
    if (year && year < 1990) clues.push({ label: "an older classic", word: song.year, notes: ["iris", "aldehydes", "rose", "vanilla", "oakmoss"], vibes: ["elegant"] });
    // Title words count twice as much as album words, so "Espresso" smells like coffee.
    const fromTitle = window.MEMORY.readText(song.title);
    const fromAlbum = window.MEMORY.readText(song.album || "").filter(h => !fromTitle.some(t => t.label === h.label));
    return clues.concat(fromTitle, fromTitle, fromAlbum);
  }

  window.MUSIC = { searchSongs, songClues };
})();
