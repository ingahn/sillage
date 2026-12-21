// Sillage quiz: 17 oddly specific questions about moments, memories and smells.
// Every answer nudges the scores matcher.js understands:
//   styles: fresh, floral, sweet, woody, warm-spicy
//   vibe: clean, cozy, playful, elegant, bold, sexy (shown to visitors as "magnetic")
//   occasion: everyday, work, date, event
//   season: spring, summer, fall, winter
// The last four questions set strength, budget, loved notes and dislikes directly.

import { PLAYLIST_SONGS, PLAYLIST_NONE } from "./quiz-songs.js";

// Unsplash photo ids (free license), picked for their natural pinks and greens.
// A photo that shows one of the answers is kept here but not shown (photoFavors says
// which answer it favors), so the picture never nudges the choice. See docs/QUIZ.md.
const PHOTO = id => `https://images.unsplash.com/photo-${id}`;

const QUESTIONS = [
  {
    id: "afternoon", photo: "1627773185401-e6294a7f3aea", caption: "4:07pm, somewhere green",
    alt: "A pink wildflower in a grassy meadow at golden hour",
    photoFavors: "the meadow points at lying in the backyard grass",
    question: "Think back to being fourteen. School just let out. Where are you headed?",
    options: [
      { label: "Lying in the backyard grass, still in my school socks", adds: { fresh: 2, clean: 1, summer: 1 } },
      { label: "In the kitchen making boxed brownies and eating half the batter", adds: { sweet: 3, cozy: 1 } },
      { label: "At the mall, spraying every tester at the perfume counter", adds: { floral: 1, playful: 2, sweet: 1 } },
      { label: "In the back corner of the library with a book that smells ancient", adds: { woody: 2, cozy: 1, fall: 1 } },
      { label: "At the community pool until my fingers prune", adds: { fresh: 2, playful: 1, summer: 2 } },
    ],
  },
  {
    id: "playlist", photo: "1630441100130-90451b6ae4f8", caption: "side A, track one",
    alt: "A record spinning on a turntable in pink and teal light",
    question: "You're making a playlist for your crush. Which song goes first?",
    aside: "The first track sets the tone. Choose wisely.",
    // Songs and their scoring live in js/quiz-songs.js, so the list can be refreshed there
    options: [...PLAYLIST_SONGS.map(s => ({ label: `"${s.title}" by ${s.artist}`, adds: s.adds })), PLAYLIST_NONE],
  },
  {
    id: "candle", photo: "1603005674328-5123ec30fc53", caption: "smelled every one",
    alt: "Pink pillar candles beside green leaves",
    question: "You walk into a candle shop. Which jar do you pick up first?",
    aside: "Be honest, you smell every single one anyway.",
    options: [
      { label: "\"Clean Laundry\"", adds: { fresh: 3, clean: 2 } },
      { label: "\"Grapefruit & Sea Salt\"", adds: { fresh: 2, playful: 2, summer: 1 } },
      { label: "\"Fig Tree in July\"", adds: { fresh: 1, woody: 2, summer: 1 } },
      { label: "\"Peony Market\"", adds: { floral: 3, elegant: 1 } },
      { label: "\"Burnt Sugar Crème Brûlée\"", adds: { sweet: 3, cozy: 1 } },
      { label: "\"Ski Lodge Fireplace\"", adds: { woody: 3, cozy: 1, winter: 1 } },
      { label: "\"Chai on a Rainy Day\"", adds: { "warm-spicy": 3, cozy: 1 } },
      { label: "\"Black Cherry & Smoke\"", adds: { sweet: 2, sexy: 2 } },
    ],
  },
  {
    id: "takeback", photo: "1715615728013-67dac0141fe9", caption: "instant time travel",
    alt: "White lilies and greenery in a glass vase on a set table",
    question: "Which smell sends you straight back in time?",
    options: [
      { label: "Your grandmother's hand cream and the flowers on her table", adds: { floral: 3, elegant: 1 } },
      { label: "Chlorine and sunscreen on the first day of summer break", adds: { fresh: 2, playful: 1, summer: 2 } },
      { label: "Warm cookies at a sleepover that went way past bedtime", adds: { sweet: 3, cozy: 1 } },
      { label: "Bonfire smoke that stayed in your hair for two days", adds: { woody: 2, "warm-spicy": 1, fall: 1 } },
      { label: "A new box of crayons and freshly sharpened pencils", adds: { woody: 1, clean: 2, fresh: 1 } },
      { label: "Cut grass after a long Saturday game", adds: { fresh: 3, bold: 1 } },
      { label: "Incense from the little shop that sold crystals and tapestries", adds: { "warm-spicy": 2, sexy: 1 } },
    ],
  },
  {
    id: "flea", photo: "1773394343096-48fb46b7ea06", caption: "saturday market haul",
    alt: "Buckets of pink flowers at a market stall",
    photoFavors: "the flower buckets point at the armful of flowers",
    question: "Someone hands you $25 at a flea market. What do you come home with?",
    options: [
      { label: "A used book with a mysterious inscription on the first page", adds: { woody: 2, cozy: 1 } },
      { label: "A tiny glass perfume bottle that still smells faintly of roses", adds: { floral: 2, elegant: 2 } },
      { label: "A cedar box that smells like someone's attic, in the best way", adds: { woody: 2, bold: 1 } },
      { label: "A jar of local honey and an armful of flowers", adds: { sweet: 1, floral: 1, fresh: 1, spring: 1 } },
      { label: "A bag of vintage candy you haven't seen since you were seven", adds: { playful: 2, sweet: 2 } },
      { label: "A brass incense holder for my nightstand", adds: { "warm-spicy": 2, sexy: 1 } },
    ],
  },
  {
    // Q6. Replaced the high school job question (Dec 20, 2026). No photo: a single
    // scene would favor one answer. Each answer spreads over a style, a vibe and a
    // season or occasion, so no one word decides the match (mapping: docs/QUIZ.md).
    id: "evening", photo: null,
    question: "It's 6 p.m. and the entire evening is yours. Where do you disappear to?",
    options: [
      { label: "A quiet bookstore, browsing until closing.", adds: { woody: 2, cozy: 1, fall: 1 } },
      { label: "An intimate wine bar with someone I love.", adds: { "warm-spicy": 2, sexy: 1, date: 1 } },
      { label: "A botanical garden just before sunset.", adds: { floral: 2, fresh: 1, spring: 1 } },
      { label: "A little bakery or café with something sweet.", adds: { sweet: 2, cozy: 1, playful: 1 } },
      { label: "The beach, watching the light disappear.", adds: { fresh: 2, clean: 1, summer: 1 } },
      { label: "A crowded dance floor where I can forget everything.", adds: { bold: 2, "warm-spicy": 1, event: 1 } },
    ],
  },
  {
    id: "diary", photo: "1560790671-b76ca4de55ef", caption: "kept it, obviously",
    alt: "A single pressed pink flower on a pale background",
    photoFavors: "the pressed flower points at the bouquet flower",
    question: "You open an old diary. What's pressed between the pages?",
    options: [
      { label: "A flower from a bouquet I wasn't supposed to keep", adds: { floral: 3 } },
      { label: "A movie ticket that still smells a little like popcorn", adds: { sweet: 1, playful: 1, cozy: 1 } },
      { label: "A postcard from the beach with sand still in the fold", adds: { fresh: 2, summer: 1 } },
      { label: "A note that was sprayed with someone's perfume", adds: { sexy: 2, "warm-spicy": 1 } },
      { label: "A maple leaf from the best walk of my life", adds: { woody: 2, fall: 1 } },
      { label: "A cinnamon gum wrapper with a phone number on it", adds: { "warm-spicy": 2, bold: 1 } },
    ],
  },
  {
    id: "dessert", photo: "1530648672449-81f6c723e2f1", caption: "worth it",
    alt: "Pink frosted cakes topped with strawberries and blueberries",
    photoFavors: "the strawberry cakes point at strawberry shortcake",
    question: "Pick the dessert you'd fight a stranger for.",
    options: [
      { label: "Crème brûlée, cracked with the back of a spoon", adds: { sweet: 2, elegant: 1 } },
      { label: "A lemon tart, very tart", adds: { fresh: 3 } },
      { label: "Tiramisu, extra espresso", adds: { "warm-spicy": 2, sweet: 1 } },
      { label: "Strawberry shortcake from a bakery case", adds: { sweet: 2, playful: 1 } },
      { label: "Dark chocolate with flaky sea salt", adds: { woody: 1, "warm-spicy": 1, sexy: 1 } },
      { label: "Pistachio gelato from a tiny place on vacation", adds: { sweet: 2, cozy: 1 } },
      { label: "Strawberry bingsu, a mountain of shaved milk ice", adds: { sweet: 2, fresh: 1, playful: 1, summer: 1 } },
      { label: "Dessert isn't really my thing. I'll steal a bite of yours.", adds: { fresh: 1, woody: 1, sweet: -2 } },
    ],
  },
  {
    id: "trip", photo: "1741293281305-9610afd143d5", caption: "wish you were here",
    alt: "Lemon trees full of ripe lemons",
    photoFavors: "the lemon trees point at the Amalfi Coast",
    question: "Someone else is paying for your dream trip. Where are you going?",
    options: [
      { label: "The Amalfi Coast, lemons on every surface", adds: { fresh: 3, summer: 2 } },
      { label: "Paris in the rain, with a croissant", adds: { floral: 2, elegant: 2, spring: 1 } },
      { label: "A ski cabin, but mostly by the fire", adds: { woody: 2, cozy: 2, winter: 2 } },
      { label: "Tulum, salty hair and coconut everything", adds: { woody: 1, sexy: 2, summer: 1 } },
      { label: "Kyoto during cherry blossom season", adds: { floral: 2, clean: 1, spring: 2 } },
      { label: "The spice markets of Marrakech", adds: { "warm-spicy": 3, bold: 1, fall: 1 } },
      { label: "New York in December, roasted nuts on every corner", adds: { "warm-spicy": 1, sweet: 1, elegant: 1, winter: 2 } },
      { label: "A cottage in the English countryside, roses climbing the door", adds: { floral: 2, cozy: 1, woody: 1, spring: 1 } },
    ],
  },
  {
    id: "room", photo: "1664347761197-b04b93f3feba", caption: "my little world",
    alt: "A soft pink bedroom with a tufted headboard and white bedding",
    question: "You're redecorating your room. What do you add first?",
    options: [
      { label: "Linen spray on the pillows and the windows wide open", adds: { clean: 2, fresh: 1 } },
      { label: "A wool throw and a stack of library books by the bed", adds: { cozy: 2, woody: 1 } },
      { label: "A vase of peonies on the nightstand, swapped every week", adds: { floral: 2, elegant: 1 } },
      { label: "A dimmer switch and a candle that's always burning", adds: { sexy: 2, "warm-spicy": 1 } },
      { label: "A candy jar on the desk and stickers on everything", adds: { playful: 2, sweet: 1 } },
      { label: "So many plants it's basically a greenhouse", adds: { fresh: 1, woody: 1, clean: 1, spring: 1 } },
      { label: "A cedar bookshelf and one perfect vintage armchair", adds: { woody: 2, elegant: 1 } },
    ],
  },
  {
    id: "smelllike", photo: "1640901646021-74984db23c54", caption: "you smell like...",
    alt: "Soft pink peonies in full bloom",
    question: "Someone leans in and says \"you smell like...\" How do you want them to finish?",
    options: [
      { label: "\"...a hotel robe after a really long shower\"", adds: { clean: 2, fresh: 1 } },
      { label: "\"...my favorite sweater\"", adds: { cozy: 2, woody: 1 } },
      { label: "\"...the first day of summer vacation\"", adds: { playful: 2, fresh: 1 } },
      { label: "\"...somewhere very expensive\"", adds: { elegant: 2, floral: 1 } },
      { label: "\"...trouble, but the fun kind\"", adds: { sexy: 2, sweet: 1 } },
      { label: "\"...wait, what is that? I need to know.\"", adds: { bold: 2, "warm-spicy": 1 } },
    ],
  },
  {
    id: "occasion", photo: "1642267877584-1fcb61638cc4", caption: "the moment",
    alt: "A table set with pink glasses, napkins and flowers",
    photoFavors: "the set table points at the date and the wedding",
    question: "Picture the moment someone notices your perfume. Where are you?",
    options: [
      { label: "Leaning over to borrow a pen before class starts", adds: { everyday: 4 } },
      { label: "Sharing an elevator on the way to a big meeting", adds: { work: 4, clean: 1 } },
      { label: "Across a candlelit table on a first date", adds: { date: 4, sexy: 1 } },
      { label: "Hugging everyone hello at a wedding", adds: { event: 4, elegant: 1 } },
      // Q12 additions (Dec 20, 2026): nightlife, a quiet evening, and wearing it for yourself
      { label: "Shouting over the music on a crowded night out", adds: { event: 4, bold: 1 } },
      { label: "Curled up at home on a quiet evening, when they lean in close", adds: { everyday: 2, date: 2, cozy: 1 } },
      { label: "Nowhere. I wear it for me, and I'm the one who notices.", adds: { everyday: 4, clean: 1 } },
    ],
  },
  {
    id: "season", photo: "1774803681031-f4c13577df65", caption: "forever, please",
    alt: "Pink cherry blossoms in soft light",
    photoFavors: "the cherry blossoms point at spring",
    question: "Pick a season to live in forever.",
    options: [
      { label: "Spring: windows open, everything starting over", adds: { spring: 4 } },
      { label: "Summer: tan lines and melting popsicles", adds: { summer: 4 } },
      { label: "Fall: chunky knits and iced pumpkin anything", adds: { fall: 4 } },
      { label: "Winter: early sunsets and twinkle lights", adds: { winter: 4 } },
    ],
  },
  {
    // Q14 asks about projection, how far the scent reaches, which is what the catalog's
    // strength field records (docs/FRAGRANCE-DATA.md). Not longevity. The matcher has three
    // levels, so the two widest answers both ask for "strong".
    id: "strength", photo: "1648389917269-b190e73d5404", caption: "lingering", sets: "strength",
    alt: "Soft folds of sage green fabric",
    question: "How much space do you want your fragrance to take up?",
    options: [
      { label: "Something intimate that stays close to my skin.", value: "light" },
      { label: "Something noticeable when someone comes closer.", value: "moderate" },
      { label: "Something that leaves a beautiful trail.", value: "strong" },
      { label: "Something people remember even after I've left.", value: "strong" },
    ],
  },
  {
    id: "budget", photo: "1736611966591-406d96f8985a", caption: "treat yourself", sets: "budget",
    alt: "A small glass perfume bottle next to dried flowers",
    question: "Real talk: what can you spend on a full bottle?",
    options: [
      { label: "Under $60. I have rent.", value: "budget" },
      { label: "$60 to $130, for the right one", value: "mid" },
      { label: "$130 and up. Treat yourself.", value: "luxury" },
      { label: "No limit. If it's the one, it's the one.", value: "any" },
    ],
  },
  {
    id: "likes", photo: "1541618335035-db88c53d3b3f", caption: "the good stuff", sets: "likes", multi: true,
    alt: "Pink flowers and green leaves laid out on white paper",
    question: "Which notes make you lean in for a second sniff?",
    aside: "Pick as many as you want. We'll look for them first.",
    options: [
      { label: "Vanilla", value: "vanilla" },
      { label: "Rose", value: "rose" },
      { label: "Citrus", value: "citrus" },
      { label: "Juicy fruit", value: "fruity" },
      { label: "Sugary sweets", value: "sugary" },
      { label: "Coffee", value: "coffee" },
      { label: "Chocolate", value: "chocolate" },
      { label: "Coconut", value: "coconut" },
      { label: "White flowers", value: "whiteflower" },
      { label: "Lavender", value: "lavender" },
      { label: "Soft musk", value: "musk" },
      { label: "Woods", value: "woody" },
      { label: "Spice", value: "spicy" },
      { label: "Tea", value: "tea" },
      { label: "Sea air", value: "sea" },
      { label: "Smoke and incense", value: "smoky" },
      { label: "Leather", value: "leather" },
      { label: "Surprise me", value: "none", exclusive: true },
    ],
  },
  {
    id: "dislikes", photo: "1576536175883-e8e04e3943d4", caption: "hard pass", sets: "dislikes", multi: true,
    alt: "Dried roses and leaves on a pale pink background",
    photoFavors: "the dried roses point at rose",
    question: "Which notes make you want to leave the room?",
    aside: "Pick as many as you want. We'll keep them away from you.",
    options: [
      { label: "Vanilla", value: "vanilla" },
      { label: "Rose", value: "rose" },
      { label: "Coconut", value: "coconut" },
      { label: "Musk", value: "musk" },
      { label: "Citrus", value: "citrus" },
      { label: "Lavender", value: "lavender" },
      { label: "Patchouli", value: "patchouli" },
      { label: "Oud", value: "oud" },
      { label: "Smoke and incense", value: "smoky" },
      { label: "Leather", value: "leather" },
      { label: "Sugary sweets", value: "sugary" },
      { label: "Coffee", value: "coffee" },
      { label: "Chocolate", value: "chocolate" },
      { label: "Fruity", value: "fruity" },
      { label: "Heady white flowers", value: "whiteflower" },
      { label: "Powdery", value: "powdery" },
      { label: "Spice", value: "spicy" },
      { label: "Tobacco", value: "tobacco" },
      { label: "Boozy", value: "boozy" },
      { label: "Milky", value: "milky" },
      { label: "Green and herbal", value: "green" },
      { label: "Heavy woods", value: "woody" },
      { label: "None, I love them all", value: "none", exclusive: true },
    ],
  },
];

const GROUPS = {
  styles: ["fresh", "floral", "sweet", "woody", "warm-spicy"],
  vibe: ["clean", "cozy", "playful", "elegant", "bold", "sexy"],
  occasion: ["everyday", "work", "date", "event"],
  season: ["spring", "summer", "fall", "winter"],
};

// Turn raw quiz picks into the answers object that findMatches() expects.
// picks: { [questionId]: optionIndex | optionIndex[] }
function buildAnswers(picks) {
  const tally = {};
  const answers = { strength: "moderate", budget: "mid", likes: [], dislikes: [] };

  QUESTIONS.forEach(q => {
    const pick = picks[q.id];
    if (pick === undefined) return;
    if (q.multi) {
      answers[q.sets] = pick.map(i => q.options[i].value).filter(v => v !== "none");
    } else if (q.sets) {
      answers[q.sets] = q.options[pick].value;
    } else {
      Object.entries(q.options[pick].adds).forEach(([k, v]) => { tally[k] = (tally[k] || 0) + v; });
    }
  });

  const ranked = group => GROUPS[group]
    .map(k => [k, tally[k] || 0])
    .sort((a, b) => b[1] - a[1]);

  const styles = ranked("styles").filter(([, v]) => v > 0).slice(0, 2).map(([k]) => k);
  answers.styles = styles.length ? styles : ["fresh"];
  answers.vibe = ranked("vibe")[0][0];
  answers.occasion = ranked("occasion")[0][0];
  answers.season = ranked("season")[0][0];
  return { answers, tally };
}

const VIBE_WORDS = { clean: "clean", cozy: "cozy", playful: "playful", elegant: "polished", bold: "bold", sexy: "magnetic" };

export { PHOTO, QUESTIONS, buildAnswers, VIBE_WORDS };
