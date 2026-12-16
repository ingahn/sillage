// Sillage quiz: 15 oddly specific questions.
// Each answer nudges the scores that matcher.js understands:
//   styles: fresh, floral, sweet, woody, warm-spicy
//   vibe: clean, cozy, playful, elegant, bold, sexy
//   occasion: everyday, work, date, event
//   season: spring, summer, fall, winter
// The last three questions set strength, budget and dislikes directly.

const QUESTIONS = [
  {
    id: "song", sketch: "record",
    question: "It's almost midnight and you're getting ready to go out. Who's playing?",
    aside: "The getting-ready playlist never lies.",
    options: [
      { label: "Sabrina Carpenter, and yes it's \"Espresso\" again", adds: { sweet: 2, playful: 2, "warm-spicy": 1 } },
      { label: "Lana Del Rey, with the lights dimmed", adds: { "warm-spicy": 1, floral: 1, elegant: 1, sexy: 2 } },
      { label: "Charli xcx, because it's always brat summer", adds: { bold: 2, playful: 1, fresh: 1 } },
      { label: "Taylor Swift, all ten minutes of it", adds: { floral: 2, cozy: 2 } },
      { label: "Billie Eilish, whispering", adds: { "warm-spicy": 2, cozy: 1, sexy: 1 } },
      { label: "Chappell Roan, glitter already on", adds: { bold: 2, playful: 2, sweet: 1 } },
      { label: "SZA, candles lit", adds: { woody: 2, sexy: 2 } },
      { label: "Beyoncé, the whole Renaissance album", adds: { bold: 2, elegant: 1, "warm-spicy": 1 } },
    ],
  },
  {
    id: "candle", sketch: "candle",
    question: "You walk into a candle shop. Which jar are you sniffing first?",
    aside: "Be honest, you smell every single one anyway.",
    options: [
      { label: "\"Fresh Linen\", the one every mom owns", adds: { fresh: 3, clean: 2 } },
      { label: "\"Peony & Blush Suede\"", adds: { floral: 3, elegant: 1 } },
      { label: "\"Salted Caramel Cookie\"", adds: { sweet: 3, cozy: 1 } },
      { label: "\"Fireside Cedar\", it smells like a cabin", adds: { woody: 3, cozy: 1 } },
      { label: "\"Spiced Chai Latte\"", adds: { "warm-spicy": 3, cozy: 1 } },
      { label: "\"Fig Leaf & Sea Salt\"", adds: { fresh: 2, woody: 1, clean: 1 } },
      { label: "\"Black Cherry Velvet\"", adds: { sweet: 2, sexy: 2 } },
    ],
  },
  {
    id: "drink", sketch: "martini",
    question: "Your ex just walked into the party. What's in your cup?",
    aside: "Whatever it is, you're holding it with confidence.",
    options: [
      { label: "An espresso martini, for stamina", adds: { "warm-spicy": 2, bold: 2 } },
      { label: "A dirty martini, extra olives, no small talk", adds: { woody: 2, elegant: 2 } },
      { label: "An Aperol spritz, ideally on a patio", adds: { fresh: 2, playful: 1 } },
      { label: "Something pink with a tiny umbrella in it", adds: { sweet: 2, playful: 2 } },
      { label: "A glass of rosé, held by the stem", adds: { floral: 2, elegant: 1 } },
      { label: "A spicy margarita with a Tajín rim", adds: { "warm-spicy": 2, sexy: 1, bold: 1 } },
      { label: "An iced matcha. Sober and thriving.", adds: { fresh: 1, clean: 2 } },
    ],
  },
  {
    id: "closet", sketch: "dress",
    question: "You can raid one fictional closet. Whose?",
    options: [
      { label: "Carrie Bradshaw: the tutu, the Manolos, the debt", adds: { floral: 1, playful: 2 } },
      { label: "Blair Waldorf: headbands and a strict agenda", adds: { elegant: 3, floral: 1 } },
      { label: "Elle Woods: pink, then more pink", adds: { sweet: 2, playful: 2 } },
      { label: "Rory Gilmore: cardigans and too much coffee", adds: { woody: 1, "warm-spicy": 1, cozy: 2 } },
      { label: "Wednesday Addams: black, only black", adds: { woody: 2, bold: 2 } },
      { label: "Daisy Jones: fringe, gold hoops, tour bus energy", adds: { "warm-spicy": 1, sexy: 2, bold: 1 } },
      { label: "Emily Cooper: a beret and a questionable print", adds: { floral: 1, sweet: 1, playful: 2 } },
    ],
  },
  {
    id: "aesthetic", sketch: "camera",
    question: "Scroll your camera roll. What aesthetic is it giving?",
    options: [
      { label: "Clean girl: slick bun, gold hoops, iced coffee", adds: { fresh: 2, clean: 3 } },
      { label: "Coquette: bows on literally everything", adds: { floral: 2, sweet: 1, playful: 1 } },
      { label: "Old money: tennis whites and a made-up family crest", adds: { elegant: 3, fresh: 1 } },
      { label: "Dark academia: candlelit library, tweed blazer", adds: { woody: 2, "warm-spicy": 1, cozy: 1 } },
      { label: "Coastal grandmother: linen and a hydrangea bush", adds: { fresh: 2, floral: 1, clean: 1 } },
      { label: "Mob wife: faux fur, red nails, gold everything", adds: { bold: 3, "warm-spicy": 2, sexy: 1 } },
      { label: "Y2K: butterfly clips and a sidekick phone", adds: { sweet: 2, playful: 2 } },
      { label: "Cottagecore: baking bread in a meadow", adds: { sweet: 1, floral: 1, cozy: 2 } },
    ],
  },
  {
    id: "saturday", sketch: "tote",
    question: "It's 2pm on a perfect Saturday. Where are we finding you?",
    options: [
      { label: "Farmers market with a tote full of peonies", adds: { floral: 1, fresh: 1, everyday: 2, spring: 1 } },
      { label: "Bottomless brunch that somehow becomes dinner", adds: { playful: 2, date: 1, sweet: 1 } },
      { label: "A bookstore café, three chapters deep", adds: { cozy: 2, woody: 1, everyday: 1, fall: 1 } },
      { label: "Beach towel, SPF 50, zero plans", adds: { fresh: 2, summer: 2, everyday: 1 } },
      { label: "Getting glam for a wedding tonight", adds: { elegant: 2, event: 2 } },
      { label: "Bed rotting in a face mask, no apologies", adds: { cozy: 2, clean: 1, everyday: 1 } },
    ],
  },
  {
    id: "dessert", sketch: "cake",
    question: "Pick the dessert you'd fight a stranger for.",
    options: [
      { label: "Crème brûlée, cracked with the back of a spoon", adds: { sweet: 2, elegant: 1 } },
      { label: "A lemon tart, very tart", adds: { fresh: 3 } },
      { label: "Tiramisu, extra espresso", adds: { "warm-spicy": 2, sweet: 1 } },
      { label: "Strawberry shortcake", adds: { sweet: 2, playful: 1 } },
      { label: "Dark chocolate with flaky sea salt", adds: { woody: 1, "warm-spicy": 1, sexy: 1 } },
      { label: "Pistachio gelato from a tiny Italian place", adds: { sweet: 2, cozy: 1 } },
      { label: "Nothing sweet. Give me fries.", adds: { fresh: 1, woody: 1, sweet: -2 } },
    ],
  },
  {
    id: "trip", sketch: "suitcase",
    question: "Someone else is paying for your dream trip. Where to?",
    options: [
      { label: "The Amalfi Coast, lemons everywhere", adds: { fresh: 3, summer: 2 } },
      { label: "Paris in the rain, with a croissant", adds: { floral: 2, elegant: 2, spring: 1 } },
      { label: "A ski cabin in Aspen, mostly by the fire", adds: { woody: 2, cozy: 2, winter: 2 } },
      { label: "Tulum, wearing linen and a lot of jewelry", adds: { woody: 1, sexy: 2, summer: 1 } },
      { label: "Kyoto during cherry blossom season", adds: { floral: 2, clean: 1, spring: 2 } },
      { label: "The spice markets of Marrakech", adds: { "warm-spicy": 3, bold: 1, fall: 1 } },
      { label: "New York at Christmas, ice skating badly", adds: { "warm-spicy": 1, sweet: 1, elegant: 1, winter: 2 } },
    ],
  },
  {
    id: "flower", sketch: "bouquet",
    question: "Someone sends you flowers. What better be in that bouquet?",
    options: [
      { label: "Big, fluffy peonies", adds: { floral: 2, playful: 1 } },
      { label: "A dozen red roses, classic", adds: { floral: 2, sexy: 1, elegant: 1 } },
      { label: "White lilies that fill the whole room", adds: { floral: 3, bold: 1 } },
      { label: "Jasmine, the kind you smell on a warm night", adds: { floral: 2, sexy: 2 } },
      { label: "Sunflowers, obviously", adds: { fresh: 1, playful: 2 } },
      { label: "A single eucalyptus branch, very minimalist", adds: { fresh: 2, woody: 1, clean: 1 } },
      { label: "No flowers please, they make me sneeze", adds: { floral: -3, woody: 1 } },
    ],
  },
  {
    id: "love", sketch: "letter",
    question: "What's your love language?",
    options: [
      { label: "Words of affirmation (tell me I'm pretty)", adds: { elegant: 1, floral: 1 } },
      { label: "Quality time, phones face down", adds: { cozy: 2 } },
      { label: "Physical touch", adds: { sexy: 2 } },
      { label: "Acts of service, like doing my dishes", adds: { clean: 2 } },
      { label: "Receiving gifts, wrapped, with a bow", adds: { bold: 1, elegant: 1, sweet: 1 } },
    ],
  },
  {
    id: "occasion", sketch: "heel",
    question: "Where is this perfume going with you most?",
    options: [
      { label: "Class, errands and everything in between", adds: { everyday: 4 } },
      { label: "The office, where I must be taken seriously", adds: { work: 4, clean: 1 } },
      { label: "First dates and situationship hangs", adds: { date: 4, sexy: 1 } },
      { label: "Weddings, galas, my cousin's quinceañera", adds: { event: 4, elegant: 1 } },
    ],
  },
  {
    id: "season", sketch: "leaves",
    question: "Pick a season to live in forever.",
    options: [
      { label: "Spring: open windows and a fresh start", adds: { spring: 4 } },
      { label: "Summer: tan lines and melting popsicles", adds: { summer: 4 } },
      { label: "Fall: chunky knits and iced pumpkin anything", adds: { fall: 4 } },
      { label: "Winter: cuffing season and twinkle lights", adds: { winter: 4 } },
    ],
  },
  {
    id: "strength", sketch: "sweater", sets: "strength",
    question: "Someone hugs you hello. How long should your scent stay on their sweater?",
    options: [
      { label: "It shouldn't. It's just for me.", value: "light" },
      { label: "Long enough that they lean in a little", value: "moderate" },
      { label: "They text me \"what are you wearing??\" the next day", value: "strong" },
    ],
  },
  {
    id: "budget", sketch: "bottle", sets: "budget",
    question: "Real talk: what can you spend on a full bottle?",
    options: [
      { label: "Under $60. I have rent.", value: "budget" },
      { label: "$60 to $130, for the right one", value: "mid" },
      { label: "$130 and up. Treat yourself.", value: "luxury" },
    ],
  },
  {
    id: "dislikes", sketch: "wilted", sets: "dislikes", multi: true,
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
      { label: "Smoke", value: "smoky" },
      { label: "Leather", value: "leather" },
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
  const answers = { strength: "moderate", budget: "mid", dislikes: [] };

  QUESTIONS.forEach(q => {
    const pick = picks[q.id];
    if (pick === undefined) return;
    if (q.sets === "dislikes") {
      answers.dislikes = pick.map(i => q.options[i].value).filter(v => v !== "none");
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

// Buzzfeed style result title, based on the strongest vibe
const PERSONAS = {
  clean: { title: "Fresh Sheets", line: "You're the friend whose apartment always smells amazing and nobody knows why. Your scent is quiet, polished and impossible to forget." },
  cozy: { title: "Cashmere Cardigan", line: "People feel calmer when you walk in. Your scent should feel like a hug you can wear: soft, warm and a little nostalgic." },
  playful: { title: "Lip Gloss Pop", line: "You're the group chat's main character and the first one on the dance floor. Your scent should be fun, bright and a little flirty." },
  elegant: { title: "Pearl Necklace", line: "You have a signature everything: a signature order, a signature wave, and now a signature scent. Timeless suits you." },
  bold: { title: "Red Lipstick", line: "You don't walk into a room, you arrive. Your scent should make an entrance and leave a long trail behind it." },
  sexy: { title: "Midnight Slip Dress", line: "Mysterious, warm and just a little bit dangerous. Your scent should make people want to lean in closer." },
};

if (typeof module !== "undefined") module.exports = { QUESTIONS, buildAnswers, PERSONAS };
