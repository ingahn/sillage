// Sillage quiz: 16 oddly specific questions about moments, memories and smells.
// Every answer nudges the scores matcher.js understands:
//   styles: fresh, floral, sweet, woody, warm-spicy
//   vibe: clean, cozy, playful, elegant, bold, sexy (shown to visitors as "magnetic")
//   occasion: everyday, work, date, event
//   season: spring, summer, fall, winter
// The last three questions set strength, budget and dislikes directly.

// Unsplash photo ids (free license), picked for their natural pinks and greens.
const PHOTO = id => `https://images.unsplash.com/photo-${id}`;

const QUESTIONS = [
  {
    id: "afternoon", photo: "1627773185401-e6294a7f3aea", caption: "4:07pm, somewhere green",
    alt: "A pink wildflower in a grassy meadow at golden hour",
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
    options: [
      { label: "\"Lovesong\" by beabadoobee", adds: { floral: 2, cozy: 2, spring: 1 } },
      { label: "\"I Wanna Be Yours\" by Arctic Monkeys", adds: { woody: 1, "warm-spicy": 1, sexy: 2 } },
      { label: "\"Sweater Weather\" by The Neighbourhood", adds: { woody: 2, cozy: 1, fall: 1 } },
      { label: "\"Kiss Me\" by Sixpence None the Richer", adds: { fresh: 1, floral: 1, playful: 2, summer: 1 } },
      { label: "\"From the Start\" by Laufey", adds: { sweet: 2, playful: 1, elegant: 1 } },
      { label: "\"Best Part\" by Daniel Caesar and H.E.R.", adds: { "warm-spicy": 2, cozy: 1, sexy: 1 } },
      { label: "\"Can't Help Falling in Love\" by Elvis Presley", adds: { floral: 2, elegant: 2 } },
    ],
  },
  {
    id: "candle", photo: "1603005674328-5123ec30fc53", caption: "smelled every one",
    alt: "Pink pillar candles beside green leaves",
    question: "You walk into a candle shop. Which jar do you pick up first?",
    aside: "Be honest, you smell every single one anyway.",
    options: [
      { label: "\"Clean Laundry\", the one everyone's parent owns", adds: { fresh: 3, clean: 2 } },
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
    id: "job", photo: "1621693129587-48dd0d0aa740", caption: "first paycheck",
    alt: "A hand holding a cup of pink ice cream against a pink wall",
    question: "Pick your high school job.",
    options: [
      { label: "Scooping ice cream at the stand by the pier", adds: { sweet: 2, playful: 1, summer: 1 } },
      { label: "Lifeguarding at the town pool", adds: { fresh: 3, bold: 1 } },
      { label: "Wrapping bouquets at the corner flower shop", adds: { floral: 3, spring: 1 } },
      { label: "Steaming milk at the coffee shop everyone studies at", adds: { "warm-spicy": 2, cozy: 1 } },
      { label: "Folding sweaters at a boutique that plays jazz all day", adds: { elegant: 2, clean: 1 } },
      { label: "Picking strawberries at the farm down the road", adds: { fresh: 1, sweet: 1, playful: 1, summer: 1 } },
    ],
  },
  {
    id: "diary", photo: "1560790671-b76ca4de55ef", caption: "kept it, obviously",
    alt: "A single pressed pink flower on a pale background",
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
    question: "Picture the moment someone notices your perfume. Where are you?",
    options: [
      { label: "Leaning over to borrow a pen before class starts", adds: { everyday: 4 } },
      { label: "Sharing an elevator on the way to a big meeting", adds: { work: 4, clean: 1 } },
      { label: "Across a candlelit table on a first date", adds: { date: 4, sexy: 1 } },
      { label: "Hugging everyone hello at a wedding", adds: { event: 4, elegant: 1 } },
    ],
  },
  {
    id: "season", photo: "1774803681031-f4c13577df65", caption: "forever, please",
    alt: "Pink cherry blossoms in soft light",
    question: "Pick a season to live in forever.",
    options: [
      { label: "Spring: windows open, everything starting over", adds: { spring: 4 } },
      { label: "Summer: tan lines and melting popsicles", adds: { summer: 4 } },
      { label: "Fall: chunky knits and iced pumpkin anything", adds: { fall: 4 } },
      { label: "Winter: early sunsets and twinkle lights", adds: { winter: 4 } },
    ],
  },
  {
    id: "strength", photo: "1648389917269-b190e73d5404", caption: "lingering", sets: "strength",
    alt: "Soft folds of sage green fabric",
    question: "Someone hugs you hello. How long should your scent stay on their sweater?",
    options: [
      { label: "It shouldn't. It's just for me.", value: "light" },
      { label: "Long enough that they lean in a little", value: "moderate" },
      { label: "They text me \"what are you wearing??\" the next day", value: "strong" },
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
      { label: "Honestly? It depends how much I love it.", value: "any" },
    ],
  },
  {
    id: "dislikes", photo: "1576536175883-e8e04e3943d4", caption: "hard pass", sets: "dislikes", multi: true,
    alt: "Dried roses and leaves on a pale pink background",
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

// Each result is a memory. One per vibe.
const MEMORIES = {
  clean: {
    title: "Laundry Day", photo: "1778355204896-05310e4d51ab", alt: "Floral sheets drying on a clothesline in a green garden",
    line: "Sheets snapping on a clothesline, a window cracked open, the first cold glass of water in the morning. Your scent is bright, clean and quietly unforgettable.",
    smells: "bergamot, white musk, fresh air",
  },
  cozy: {
    title: "Rainy Day Reading Nook", photo: "1789326602676-68c26fd4f642", alt: "An open book, a cup of coffee and a leafy plant",
    line: "A heavy blanket, a mug going cold because the chapter got good, rain tapping on the glass. Your scent should feel like being home.",
    smells: "tonka bean, cashmere woods, warm milk",
  },
  playful: {
    title: "Ferris Wheel at Dusk", photo: "1658842565438-6d17e4cf8ca4", alt: "A ferris wheel against a pink and lilac sky",
    line: "Cotton candy, string lights and the ride you begged everyone to get on. Your scent is bright, sweet and a little mischievous.",
    smells: "pear, strawberry, spun sugar",
  },
  elegant: {
    title: "Grand Hotel Lobby", photo: "1547961547-321889bff29e", alt: "A pink hotel facade framed by palm trees",
    line: "Fresh flowers in a giant vase, cool marble underfoot and the hush of somewhere expensive. Your scent is polished and timeless.",
    smells: "iris, jasmine, sandalwood",
  },
  bold: {
    title: "Front Row", photo: "1757987074039-be966fa797e5", alt: "Pink and violet stage lights over a concert crowd",
    line: "Bass in your chest, lights in your eyes and no voice left by the encore. Your scent should make an entrance and leave a long trail.",
    smells: "pink pepper, amber, leather",
  },
  sexy: {
    title: "After Midnight", photo: "1564047516960-8700bbf4babd", alt: "A neon sign glowing in a dark bar",
    line: "A low-lit bar, a velvet booth and a conversation that runs past closing time. Your scent is warm, dark and magnetic.",
    smells: "vanilla, incense, black cherry",
  },
};

const VIBE_WORDS = { clean: "clean", cozy: "cozy", playful: "playful", elegant: "polished", bold: "bold", sexy: "magnetic" };

if (typeof module !== "undefined") module.exports = { QUESTIONS, buildAnswers, MEMORIES };
