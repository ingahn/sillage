// Sillage quiz: 16 oddly specific questions about moments and memories.
// No "for him" or "for her". Every answer nudges the scores matcher.js understands:
//   styles: fresh, floral, sweet, woody, warm-spicy
//   vibe: clean, cozy, playful, elegant, bold, sexy (shown to visitors as "magnetic")
//   occasion: everyday, work, date, event
//   season: spring, summer, fall, winter
// The last three questions set strength, budget and dislikes directly.

// Unsplash photo ids (free license). Shown tinted in the Sillage palette.
const PHOTO = id => `https://images.unsplash.com/photo-${id}`;

const QUESTIONS = [
  {
    id: "afterschool", photo: "1596039793618-eefbea88105a", alt: "Someone riding a bike through a field at sunset",
    question: "It's 2009 and you just got home from school. What's the first thing you do?",
    options: [
      { label: "Change into the softest hoodie I own and put on a show I've seen ten times", adds: { cozy: 2, woody: 1 } },
      { label: "Make a weirdly elaborate after-school snack", adds: { sweet: 2, playful: 1 } },
      { label: "Log on to see who's online, then message absolutely no one", adds: { sexy: 1, woody: 1, clean: 1 } },
      { label: "Ride my bike around the block until the streetlights come on", adds: { fresh: 2, playful: 1, summer: 1 } },
      { label: "Get back to the project I've been obsessed with all week", adds: { elegant: 1, woody: 1, clean: 1 } },
    ],
  },
  {
    id: "cd", photo: "1591287968288-394880ef65a0", alt: "A pile of shiny CDs",
    question: "You're burning a CD for your crush. Which song goes first?",
    aside: "The first track sets the tone. Choose wisely.",
    options: [
      { label: "\"Dreams\" by Fleetwood Mac", adds: { woody: 1, "warm-spicy": 1, sexy: 1 } },
      { label: "\"Espresso\" by Sabrina Carpenter", adds: { sweet: 2, playful: 2 } },
      { label: "\"Pink + White\" by Frank Ocean", adds: { fresh: 1, floral: 1, cozy: 1, summer: 1 } },
      { label: "\"Good Luck, Babe!\" by Chappell Roan", adds: { bold: 2, playful: 1, sweet: 1 } },
      { label: "\"Kill Bill\" by SZA", adds: { "warm-spicy": 1, sexy: 2, woody: 1 } },
      { label: "\"Maps\" by Yeah Yeah Yeahs", adds: { woody: 2, bold: 1 } },
      { label: "\"Clair de Lune\", no lyrics needed", adds: { floral: 1, elegant: 2, clean: 1 } },
    ],
  },
  {
    id: "candle", photo: "1714228499605-367154d9bdb2", alt: "A lit candle in an amber glass jar",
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
    id: "drink", photo: "1773188243511-2eb85126f08b", alt: "A martini with olives",
    question: "Your ex just walked into the party. What's in your cup?",
    aside: "Whatever it is, you're holding it with confidence.",
    options: [
      { label: "An espresso martini, for stamina", adds: { "warm-spicy": 2, bold: 2 } },
      { label: "A dirty martini, extra olives, no small talk", adds: { woody: 2, elegant: 2 } },
      { label: "An Aperol spritz, ideally on a patio", adds: { fresh: 2, playful: 1 } },
      { label: "Something bright pink with a tiny umbrella", adds: { sweet: 2, playful: 2 } },
      { label: "A glass of rosé, held by the stem", adds: { floral: 2, elegant: 1 } },
      { label: "A spicy margarita with a Tajín rim", adds: { "warm-spicy": 2, sexy: 1, bold: 1 } },
      { label: "An iced matcha. Sober and thriving.", adds: { fresh: 1, clean: 2 } },
    ],
  },
  {
    id: "flea", photo: "1516382461343-35e1ba016e01", alt: "Stacks of secondhand books on a market table",
    question: "Someone hands you $25 at a flea market. What do you come home with?",
    options: [
      { label: "A used book with a mysterious inscription on the first page", adds: { woody: 2, cozy: 1 } },
      { label: "A silk scarf in a print I can't stop touching", adds: { floral: 1, elegant: 2 } },
      { label: "A record I've been hunting for months", adds: { "warm-spicy": 1, woody: 1, bold: 1 } },
      { label: "A jar of local honey and an armful of flowers", adds: { sweet: 1, floral: 1, fresh: 1, spring: 1 } },
      { label: "Two ridiculous matching keychains, one for my best friend", adds: { playful: 2, sweet: 1 } },
      { label: "A tiny brass candle holder for my nightstand", adds: { "warm-spicy": 1, sexy: 1 } },
    ],
  },
  {
    id: "scene", photo: "1515694346937-94d85e41e6f0", alt: "Raindrops on a window with city lights behind",
    question: "Which coming-of-age movie scene would absolutely wreck you?",
    options: [
      { label: "Two friends in a parked car, finally admitting they've grown apart", adds: { woody: 1, cozy: 1, fall: 1 } },
      { label: "Someone running through the rain after making a decision that changes everything", adds: { fresh: 2, bold: 1 } },
      { label: "A first kiss at a summer carnival under string lights", adds: { sweet: 2, playful: 1, summer: 1 } },
      { label: "Graduation day: caps in the air, everyone crying", adds: { floral: 1, playful: 1, spring: 1 } },
      { label: "One last slow dance after everyone else has left the wedding", adds: { elegant: 1, sexy: 1, event: 1 } },
      { label: "Going back to your childhood bedroom and barely recognizing who lived there", adds: { cozy: 1, "warm-spicy": 1, winter: 1 } },
    ],
  },
  {
    id: "box", photo: "1599652521984-8bebed0580b7", alt: "Polaroid photos scattered on a wooden table",
    question: "What's tucked away in your memory box?",
    options: [
      { label: "A dried flower from a bouquet I wasn't supposed to keep", adds: { floral: 3 } },
      { label: "The ticket stub from the first concert I went to alone", adds: { bold: 2, woody: 1 } },
      { label: "A seashell from a beach whose name I forgot", adds: { fresh: 2, summer: 1 } },
      { label: "A handwritten note from someone I don't talk to anymore", adds: { woody: 1, elegant: 1, cozy: 1 } },
      { label: "A matchbook from a restaurant that closed years ago", adds: { "warm-spicy": 2, sexy: 1 } },
      { label: "A candy wrapper from the best day of my life", adds: { sweet: 2, playful: 1 } },
    ],
  },
  {
    id: "dessert", photo: "1676300184943-09b2a08319a3", alt: "A crème brûlée topped with a raspberry",
    question: "Pick the dessert you'd fight a stranger for.",
    options: [
      { label: "Crème brûlée, cracked with the back of a spoon", adds: { sweet: 2, elegant: 1 } },
      { label: "A lemon tart, very tart", adds: { fresh: 3 } },
      { label: "Tiramisu, extra espresso", adds: { "warm-spicy": 2, sweet: 1 } },
      { label: "Strawberry shortcake from a bakery case", adds: { sweet: 2, playful: 1 } },
      { label: "Dark chocolate with flaky sea salt", adds: { woody: 1, "warm-spicy": 1, sexy: 1 } },
      { label: "Pistachio gelato from a tiny place on vacation", adds: { sweet: 2, cozy: 1 } },
      { label: "Nothing sweet. Give me fries.", adds: { fresh: 1, woody: 1, sweet: -2 } },
    ],
  },
  {
    id: "trip", photo: "1741293281305-9610afd143d5", alt: "Lemon trees full of ripe lemons",
    question: "Someone else is paying for your dream trip. Where are you going?",
    options: [
      { label: "The Amalfi Coast, lemons on every surface", adds: { fresh: 3, summer: 2 } },
      { label: "Paris in the rain, with a croissant", adds: { floral: 2, elegant: 2, spring: 1 } },
      { label: "A ski cabin, but mostly by the fire", adds: { woody: 2, cozy: 2, winter: 2 } },
      { label: "Tulum, in linen and a lot of jewelry", adds: { woody: 1, sexy: 2, summer: 1 } },
      { label: "Kyoto during cherry blossom season", adds: { floral: 2, clean: 1, spring: 2 } },
      { label: "The spice markets of Marrakech", adds: { "warm-spicy": 3, bold: 1, fall: 1 } },
      { label: "New York in December, ice skating badly", adds: { "warm-spicy": 1, sweet: 1, elegant: 1, winter: 2 } },
    ],
  },
  {
    id: "room", photo: "1753932847231-7949af383b98", alt: "A glowing lamp next to a vase and a stack of books",
    question: "You're redecorating your room. Which detail matters most?",
    options: [
      { label: "Crisp white sheets and absolutely nothing on the floor", adds: { clean: 2, fresh: 1 } },
      { label: "A reading corner with a heavy blanket and a good lamp", adds: { cozy: 2, woody: 1 } },
      { label: "Fresh flowers on the nightstand, always", adds: { floral: 2, elegant: 1 } },
      { label: "Low lighting that makes the room its own little world at night", adds: { sexy: 2, "warm-spicy": 1 } },
      { label: "A wall of mismatched posters and fairy lights", adds: { playful: 2, sweet: 1 } },
      { label: "One vintage mirror and one very good chair", adds: { elegant: 2, woody: 1 } },
    ],
  },
  {
    id: "compliment", photo: "1529251333259-d36cccaf22ea", alt: "Purple flowers resting on a handwritten letter",
    question: "Which compliment would stay with you for a week?",
    options: [
      { label: "\"I always feel comfortable around you.\"", adds: { cozy: 2 } },
      { label: "\"You have the best taste of anyone I know.\"", adds: { elegant: 2 } },
      { label: "\"Everything is more fun when you're there.\"", adds: { playful: 2 } },
      { label: "\"You're kind of intimidating, in a good way.\"", adds: { bold: 2 } },
      { label: "\"There's something about you I can't put my finger on.\"", adds: { sexy: 2 } },
      { label: "\"You're like a breath of fresh air.\"", adds: { clean: 2, fresh: 1 } },
    ],
  },
  {
    id: "occasion", photo: "1536392706976-e486e2ba97af", alt: "A long dinner table set with candles and flowers",
    question: "Where is this perfume going with you most?",
    options: [
      { label: "Class, errands and everything in between", adds: { everyday: 4 } },
      { label: "Work, where I want to look like I have it together", adds: { work: 4, clean: 1 } },
      { label: "Dates, or whatever this situationship is", adds: { date: 4, sexy: 1 } },
      { label: "Weddings, galas, my cousin's quinceañera", adds: { event: 4, elegant: 1 } },
    ],
  },
  {
    id: "season", photo: "1774803681031-f4c13577df65", alt: "Pink cherry blossoms in soft light",
    question: "Pick a season to live in forever.",
    options: [
      { label: "Spring: windows open, everything starting over", adds: { spring: 4 } },
      { label: "Summer: tan lines and melting popsicles", adds: { summer: 4 } },
      { label: "Fall: chunky knits and iced pumpkin anything", adds: { fall: 4 } },
      { label: "Winter: early sunsets and twinkle lights", adds: { winter: 4 } },
    ],
  },
  {
    id: "strength", photo: "1601379327928-bedfaf9da2d0", alt: "A stack of folded knit sweaters", sets: "strength",
    question: "Someone hugs you hello. How long should your scent stay on their sweater?",
    options: [
      { label: "It shouldn't. It's just for me.", value: "light" },
      { label: "Long enough that they lean in a little", value: "moderate" },
      { label: "They text me \"what are you wearing??\" the next day", value: "strong" },
    ],
  },
  {
    id: "budget", photo: "1594125311687-3b1b3eafa9f4", alt: "A clear glass perfume bottle on a white table", sets: "budget",
    question: "Real talk: what can you spend on a full bottle?",
    options: [
      { label: "Under $60. I have rent.", value: "budget" },
      { label: "$60 to $130, for the right one", value: "mid" },
      { label: "$130 and up. Treat yourself.", value: "luxury" },
    ],
  },
  {
    id: "dislikes", photo: "1586244897859-2cd81e1cad1f", alt: "Dried flowers laid out on paper", sets: "dislikes", multi: true,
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

// Results are memories, not genders. One per vibe.
const MEMORIES = {
  clean: {
    title: "Laundry Day", photo: "1597696251594-f6862188bb01", alt: "White sheets drying on a line outside",
    line: "Sheets snapping on a clothesline, a window cracked open, the first cold glass of water in the morning. Your scent is bright, clean and quietly unforgettable.",
    smells: "bergamot, white musk, fresh air",
  },
  cozy: {
    title: "Rainy Day Reading Nook", photo: "1544463914-80667a08622d", alt: "Someone reading under a blanket with a mug of coffee",
    line: "A heavy blanket, a mug going cold because the chapter got good, rain tapping on the glass. Your scent should feel like being home.",
    smells: "tonka bean, cashmere woods, warm milk",
  },
  playful: {
    title: "Ferris Wheel at Dusk", photo: "1717777525115-cc97d886add9", alt: "A ferris wheel lit up at night",
    line: "Cotton candy, string lights and the ride you begged everyone to get on. Your scent is bright, sweet and a little mischievous.",
    smells: "pear, strawberry, spun sugar",
  },
  elegant: {
    title: "Grand Hotel Lobby", photo: "1625244724120-1fd1d34d00f6", alt: "A gold chandelier on a white ceiling",
    line: "Fresh flowers in a giant vase, cool marble underfoot and the hush of somewhere expensive. Your scent is polished and timeless.",
    smells: "iris, jasmine, sandalwood",
  },
  bold: {
    title: "Front Row", photo: "1470229722913-7c0e2dbbafd3", alt: "Stage lights shining over a concert crowd",
    line: "Bass in your chest, lights in your eyes and no voice left by the encore. Your scent should make an entrance and leave a long trail.",
    smells: "pink pepper, amber, leather",
  },
  sexy: {
    title: "After Midnight", photo: "1703696397214-38482bee3b28", alt: "A red velvet couch in a dim room",
    line: "A low-lit bar, a velvet booth and a conversation that runs past closing time. Your scent is warm, dark and magnetic.",
    smells: "vanilla, incense, black cherry",
  },
};

const VIBE_WORDS = { clean: "clean", cozy: "cozy", playful: "playful", elegant: "polished", bold: "bold", sexy: "magnetic" };

if (typeof module !== "undefined") module.exports = { QUESTIONS, buildAnswers, MEMORIES };
