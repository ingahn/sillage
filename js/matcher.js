// Fragrance Finder: quiz questions + matching logic

const QUIZ = [
  { id: "styles", question: "Which scents draw you in?", type: "multi", max: 2,
    options: [
      { value: "fresh", label: "Fresh", hint: "citrus, ocean, clean laundry" },
      { value: "floral", label: "Floral", hint: "rose, jasmine, bouquets" },
      { value: "sweet", label: "Sweet", hint: "vanilla, caramel, fruit, dessert" },
      { value: "woody", label: "Woody", hint: "sandalwood, cedar, soft skin" },
      { value: "warm-spicy", label: "Warm & spicy", hint: "amber, cinnamon, coffee" }
    ] },
  { id: "vibe", question: "What vibe do you want?", type: "single",
    options: ["clean", "cozy", "playful", "elegant", "bold", "sexy"].map(v => ({ value: v, label: cap(v) })) },
  { id: "occasion", question: "When will you wear it most?", type: "single",
    options: [
      { value: "everyday", label: "Everyday" }, { value: "work", label: "Work or class" },
      { value: "date", label: "Date night" }, { value: "event", label: "Special event" }
    ] },
  { id: "season", question: "What season is it for?", type: "single",
    options: ["spring", "summer", "fall", "winter"].map(v => ({ value: v, label: cap(v) })) },
  { id: "strength", question: "How strong should it be?", type: "single",
    options: [
      { value: "light", label: "Light", hint: "only you notice it" },
      { value: "moderate", label: "Moderate", hint: "noticeable up close" },
      { value: "strong", label: "Strong", hint: "fills the room" }
    ] },
  { id: "budget", question: "What's your budget for a full bottle?", type: "single",
    options: [
      { value: "budget", label: "Under $60" },
      { value: "mid", label: "$60 to $130" },
      { value: "luxury", label: "$130+" }
    ] },
  { id: "dislikes", question: "Anything you can't stand?", type: "multi",
    options: ["vanilla", "rose", "coconut", "musk", "citrus", "lavender", "patchouli", "oud", "smoky", "leather"]
      .map(v => ({ value: v, label: cap(v) })) }
];

// How much each answer counts (adds up to 100)
const WEIGHTS = { styles: 30, vibe: 15, occasion: 10, season: 10, strength: 10, budget: 10, likes: 15 };

// Scent groups for the "notes you love" and "hard pass" questions.
// A perfume belongs to a group if it has the group's tag in dislikeTags,
// or if any of its notes has a word starting with one of the group's words
// ("\\b" marks a word that must end there, so "rose" skips "rosemary").
const NOTE_GROUPS = {
  vanilla: { label: "vanilla", words: ["vanilla", "tonka"] },
  rose: { label: "rose", words: ["rose\\b", "peony"] },
  coconut: { label: "coconut", words: ["coconut", "tiare"] },
  musk: { label: "musk", words: ["musk", "ambrette", "iso e super", "milky skin"] },
  citrus: { label: "citrus", words: ["bergamot", "grapefruit", "orange(?! blossom| flower)", "mandarin", "lemon", "yuzu", "neroli"] },
  lavender: { label: "lavender", words: ["lavender"] },
  patchouli: { label: "patchouli", words: ["patchouli"] },
  oud: { label: "oud", words: ["oud"] },
  smoky: { label: "smoke and incense", words: ["smok", "incense", "frankincense", "myrrh", "palo santo", "labdanum", "benzoin", "resin"] },
  leather: { label: "leather", words: ["leather", "suede"] },
  sugary: { label: "sugary sweets", words: ["caramel", "sugar", "praline", "marshmallow", "cotton candy", "whipped cream", "toffee", "meringue", "bubblegum", "chantilly", "waffle", "graham", "pastry", "honey", "marzipan", "candied"] },
  coffee: { label: "coffee", words: ["coffee", "espresso", "mocha"] },
  chocolate: { label: "chocolate", words: ["chocolate", "cocoa"] },
  fruity: { label: "fruit", words: ["berry", "strawberr", "raspberr", "cherry", "peach", "plum", "pear", "apple", "lychee", "pineapple", "papaya", "melon", "passionfruit", "currant", "rhubarb", "quince", "fig"] },
  woody: { label: "woods", words: ["wood", "cedar", "sandal", "guaiac", "oak", "papyrus", "cashmeran", "vetiver", "fir\\b", "cypress", "pine\\b"] },
  whiteflower: { label: "heady white flowers", words: ["tuberose", "jasmine", "gardenia", "ylang", "orange blossom", "orange flower", "magnolia", "white flowers", "lily"] },
  powdery: { label: "powdery notes", words: ["iris", "orris", "violet", "aldehyde", "heliotrope", "mimosa"] },
  spicy: { label: "spice", words: ["cardamom", "clove", "cinnamon", "saffron", "ginger", "nutmeg", "cumin", "coriander", "pepper"] },
  tobacco: { label: "tobacco", words: ["tobacco"] },
  boozy: { label: "boozy notes", words: ["rum\\b", "cognac", "liqueur", "whisky", "whiskey", "champagne"] },
  milky: { label: "milky notes", words: ["milk", "cream", "butter"] },
  green: { label: "green and herbal", words: ["leaf", "galbanum", "basil", "mint", "sage", "stem", "grass", "moss", "bamboo", "rosemary", "bay"] },
  tea: { label: "tea", words: ["tea\\b", "matcha", "maté"] },
  sea: { label: "sea air", words: ["sea\\b", "sea salt", "aquatic", "waterlily"] },
};

// True if a perfume belongs to a scent group (see NOTE_GROUPS)
function hasGroup(p, key) {
  const g = NOTE_GROUPS[key];
  if (!g) return false;
  if ((p.dislikeTags || []).includes(key)) return true;
  g.re = g.re || new RegExp(`\\b(${g.words.join("|")})`, "i");
  return p.notes.some(n => g.re.test(n));
}
const LEVELS = { light: 0, moderate: 1, strong: 2 };
const PRICES = { budget: 0, mid: 1, luxury: 2 };

function scorePerfume(p, a) {
  let score = 0;
  const reasons = [];

  // Styles: full credit if any picked style matches
  const styleHits = (a.styles || []).filter(s => p.styles.includes(s));
  if (styleHits.length) {
    score += WEIGHTS.styles * Math.min(1, 0.7 + 0.3 * styleHits.length / (a.styles.length || 1));
    reasons.push(styleHits.map(labelFor).join(", "));
  }
  if (p.vibes.includes(a.vibe)) { score += WEIGHTS.vibe; reasons.push(`${a.vibe} vibe`); }
  if (p.occasions.includes(a.occasion)) { score += WEIGHTS.occasion; reasons.push(occasionPhrase(a.occasion)); }
  if (p.seasons.includes(a.season)) { score += WEIGHTS.season; reasons.push(`works in ${a.season}`); }

  // Notes you love: full credit with no picks ("surprise me"), otherwise
  // most of it for one loved group and all of it for two or more
  const likes = a.likes || [];
  const loved = likes.filter(k => hasGroup(p, k));
  if (!likes.length) score += WEIGHTS.likes;
  else if (loved.length) {
    score += WEIGHTS.likes * Math.min(1, 0.7 + 0.3 * (loved.length - 1));
    reasons.push(`has the ${list(loved.map(k => NOTE_GROUPS[k].label))} you love`);
  }

  // Strength and budget: partial credit for one step away
  const sGap = Math.abs(LEVELS[p.strength] - LEVELS[a.strength]);
  score += WEIGHTS.strength * (sGap === 0 ? 1 : sGap === 1 ? 0.5 : 0);
  const pGap = PRICES[p.price] - PRICES[a.budget];
  if (pGap <= 0) { score += WEIGHTS.budget; reasons.push("within your budget"); }
  else if (pGap === 1) score += WEIGHTS.budget * 0.3;

  return { perfume: p, score: Math.round(score), reason: cap(reasons.join(", ")) + "." };
}

function findMatches(perfumes, answers, topN = 3) {
  const dislikes = answers.dislikes || [];
  return perfumes
    .filter(p => !dislikes.some(k => hasGroup(p, k))) // hard filter
    .map(p => scorePerfume(p, answers))
    .sort((x, y) => y.score - x.score)
    .slice(0, topN)
    .map(m => ({ ...m, tip: sampleTip(m.perfume) }));
}

function sampleTip(p) {
  return p.price === "luxury"
    ? "Try a sample or travel spray first. It's a big spend to buy blind."
    : "Grab a mini or sample first to see how it wears on your skin.";
}

function labelFor(style) {
  return { fresh: "fresh", floral: "floral", sweet: "sweet", woody: "woody", "warm-spicy": "warm and spicy" }[style];
}
function occasionPhrase(o) {
  return { everyday: "easy for every day", work: "office friendly", date: "made for date night", event: "special-occasion ready" }[o];
}
function list(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export { QUIZ, NOTE_GROUPS, hasGroup, findMatches, scorePerfume, cap };
