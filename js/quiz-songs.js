// The songs for the quiz's playlist question ("You're making a playlist for your crush.
// Which song goes first?"). Edit this list to refresh the songs; js/quiz.js builds the
// question from it, so no quiz logic or engine code needs to change.
//
// How a song counts
//   `adds` is the only part that is scored. It nudges the same tallies every other quiz
//   answer nudges (js/quiz.js, GROUPS):
//     styles: fresh, floral, sweet, woody, warm-spicy
//     vibe:   clean, cozy, playful, elegant, bold, sexy
//     season: spring, summer, fall, winter
//     occasion: everyday, work, date, event
//   Keep each song's points adding up to 4 (the low end of the other questions, which give
//   3 to 6), so the song is one modest signal among 13 and never decides the result alone.
//   Give each song its own combination, so no two songs point the same way.
//
//   A song never sets "notes you love" or "notes you can't stand". Those come only from the
//   visitor's own answers, and dislikes are a hard filter applied after all of this
//   (js/matcher.js findMatches), so they always win over a song.
//
//   `identity`, `direction` and `notes` are the editorial reasoning behind `adds`, kept here
//   for whoever edits the list. They are not scored, and choosing a song does not mean the
//   visitor likes every note listed. These pairings are Sillage's interpretation, not a
//   measured link between music and fragrance.
//
// No audio, lyrics or outside services are used: a song here is only a label.

export const PLAYLIST_SONGS = [
  { title: "Lovesong", artist: "beabadoobee",
    identity: "soft, sincere, innocent devotion", direction: "soft floral",
    notes: ["peony", "pear", "violet", "white musk", "powdery florals"],
    adds: { floral: 2, cozy: 1, spring: 1 } },
  { title: "Juna", artist: "Clairo",
    identity: "intimacy, sensuality, comfortable vulnerability", direction: "skin musk",
    notes: ["sandalwood", "iris", "cashmere", "understated warmth"],
    adds: { woody: 2, sexy: 1, clean: 1 } },
  { title: "Crush", artist: "Ethel Cain",
    identity: "rebellious attraction, dangerous infatuation, youthful obsession", direction: "dark and smoky",
    notes: ["black cherry", "tobacco", "leather", "dark woods"],
    adds: { "warm-spicy": 2, woody: 1, bold: 1 } },
  { title: "Love Me Not", artist: "Ravyn Lenae",
    identity: "playful romantic tension, uncertainty, magnetic attraction", direction: "fruity and spicy",
    notes: ["raspberry", "pink pepper", "mandarin", "sweet amber"],
    adds: { sweet: 2, "warm-spicy": 1, playful: 1 } },
  { title: "Yamaha", artist: "Dijon",
    identity: "raw, passionate, deeply personal affection", direction: "warm amber",
    notes: ["cedarwood", "tonka bean", "musk", "rich warmth"],
    adds: { "warm-spicy": 2, sexy: 1, cozy: 1 } },
  { title: "Every Summertime", artist: "NIKI",
    identity: "joyful, enduring, sun-drenched romance", direction: "fresh citrus",
    notes: ["bergamot", "orange blossom", "neroli", "fig"],
    adds: { fresh: 2, floral: 1, summer: 1 } },
  { title: "Love Is Everywhere", artist: "Magdalena Bay",
    identity: "dreamlike, euphoric, all-encompassing affection", direction: "airy and ethereal",
    notes: ["aldehydes", "transparent florals", "mineral accords", "airy musk"],
    adds: { fresh: 1, floral: 1, clean: 1, elegant: 1 } },
  { title: "Love Takes Miles", artist: "Cameron Winter",
    identity: "imperfect, earnest, emotionally complex love", direction: "earthy and woody",
    notes: ["vetiver", "oakmoss", "cedar", "earthy woods"],
    adds: { woody: 2, fresh: 1, fall: 1 } },
];

// The way out for visitors who don't see themselves in any song: it adds nothing, so the
// result comes entirely from their other answers.
export const PLAYLIST_NONE = { label: "None of these feel like me.", adds: {} };
