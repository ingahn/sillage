// Sillage scent scales: the shared vocabulary for perfumes, memories and songs.
// Every value runs from 0 to 1. For emotions, textures and atmospheres 0 means
// "not there at all" and 1 means "this defines it". Sensory scales are spectrums:
//   temperature 0 icy, 0.5 neutral, 1 hot
//   sweetness   0 dry or bitter, 1 sugary
//   freshness   0 heavy and still, 1 crisp and clean
//   brightness  0 dark, 1 sparkling
//   density     0 sheer, 1 thick and plush
//   wetness     0 dry, 1 watery or dewy
//   intensity   0 quiet, 1 emotionally loud
//   projection  0 skin close, 1 fills the room (perfumes only: from their strength)

export const EMOTIONS = ["joy", "melancholy", "nostalgia", "romance", "sensuality", "calm", "confidence", "mystery", "playfulness", "longing", "comfort", "solitude"];
export const SENSORY = ["temperature", "sweetness", "freshness", "brightness", "density", "wetness", "intensity", "projection"];
export const TEXTURES = ["watery", "mineral", "powdery", "creamy", "smoky", "crisp", "velvety", "resinous", "airy", "gourmand", "green", "earthy"];
export const ATMOSPHERES = ["urban", "nature", "seaside", "domestic", "garden", "sunlit", "rainy", "night", "nightlife", "wintry"];

// Words used when Sillage writes about a dimension
export const WORDS = {
  joy: "joy", melancholy: "melancholy", nostalgia: "nostalgia", romance: "romance", sensuality: "sensuality",
  calm: "calm", confidence: "confidence", mystery: "mystery", playfulness: "playfulness", longing: "longing",
  comfort: "comfort", solitude: "solitude",
  watery: "watery", mineral: "mineral", powdery: "powdery", creamy: "creamy", smoky: "smoky", crisp: "crisp",
  velvety: "velvety", resinous: "resinous", airy: "airy", gourmand: "edible", green: "green", earthy: "earthy",
  urban: "city streets", nature: "the outdoors", seaside: "the sea", domestic: "home", garden: "a garden",
  sunlit: "sunlight", rainy: "rain", night: "night", nightlife: "a night out", wintry: "cold weather",
};

// What each kind of note brings. A note can match more than one row (pink pepper is
// both "pepper" and "pink"). acc is the accord the note belongs to (factual), every
// other field is Sillage's editorial reading of how that note feels.
// s: sensory, t: textures, a: atmospheres, e: emotions.
export const NOTE_LEXICON = [
  { re: /bergamot|lemon|grapefruit|mandarin|orange(?! blossom| flower)|yuzu|citrus/, acc: "citrus",
    s: { temperature: .4, sweetness: .35, freshness: .95, brightness: .95, density: .15, wetness: .45 },
    t: { crisp: .9, airy: .5, watery: .2 }, a: { sunlit: .8, garden: .3 }, e: { joy: .8, playfulness: .5, calm: .2 } },
  { re: /neroli|orange blossom|orange flower/, acc: "white floral",
    s: { temperature: .55, sweetness: .5, freshness: .7, brightness: .85, density: .35, wetness: .3 },
    t: { airy: .5, crisp: .3, powdery: .2 }, a: { sunlit: .8, garden: .6, seaside: .3 }, e: { joy: .7, romance: .4, nostalgia: .3, calm: .3 } },
  { re: /jasmine|tuberose|gardenia|ylang|tiare|white flowers|magnolia/, acc: "white floral",
    s: { temperature: .65, sweetness: .55, freshness: .35, brightness: .6, density: .65, wetness: .25 },
    t: { velvety: .7, creamy: .4 }, a: { garden: .8, night: .4, sunlit: .3 }, e: { sensuality: .8, romance: .7, confidence: .4, mystery: .2 } },
  { re: /\brose\b|peony|geranium|sugared petals/, acc: "rose",
    s: { temperature: .5, sweetness: .5, freshness: .45, brightness: .55, density: .5, wetness: .35 },
    t: { velvety: .7, powdery: .3, green: .1 }, a: { garden: .9, domestic: .2 }, e: { romance: .9, nostalgia: .5, longing: .3, calm: .2 } },
  { re: /lily|lilac|freesia|floral notes|apple blossom|raspberry blossom|rangoon|mimosa|marigold|chamomile|dandelion|pollen|orchid/, acc: "soft floral",
    s: { temperature: .45, sweetness: .5, freshness: .6, brightness: .7, density: .35, wetness: .4 },
    t: { airy: .6, powdery: .3, green: .3 }, a: { garden: .9, sunlit: .5, nature: .3 }, e: { joy: .6, romance: .4, calm: .4, nostalgia: .3, playfulness: .3 } },
  { re: /waterlily/, acc: "aquatic floral",
    s: { temperature: .3, sweetness: .3, freshness: .85, brightness: .6, density: .2, wetness: .9 },
    t: { watery: .9, airy: .5 }, a: { nature: .6, garden: .5, rainy: .3 }, e: { calm: .8, solitude: .3, melancholy: .2 } },
  { re: /iris|orris|violet|aldehyde/, acc: "powdery",
    s: { temperature: .35, sweetness: .3, freshness: .5, brightness: .45, density: .4, wetness: .3 },
    t: { powdery: .9, mineral: .4, airy: .3 }, a: { rainy: .5, urban: .4, domestic: .2 }, e: { nostalgia: .6, melancholy: .35, calm: .5, mystery: .4, solitude: .3 } },
  { re: /lavender/, acc: "aromatic",
    s: { temperature: .35, sweetness: .3, freshness: .75, brightness: .5, density: .3, wetness: .3 },
    t: { airy: .5, powdery: .4, green: .5 }, a: { nature: .6, domestic: .4, garden: .4 }, e: { calm: .9, comfort: .5, nostalgia: .3 } },
  { re: /sage|rosemary|basil|mint|bay leaf|galbanum|green stem|fig leaf|hazelnut leaf|tea leaf|pandan|rhubarb|bamboo/, acc: "green",
    s: { temperature: .3, sweetness: .15, freshness: .9, brightness: .6, density: .25, wetness: .45 },
    t: { green: .9, crisp: .6, earthy: .2 }, a: { nature: .8, garden: .7, rainy: .3 }, e: { calm: .6, solitude: .3, joy: .3 } },
  { re: /\btea\b|matcha|maté|earl grey/, acc: "tea",
    s: { temperature: .45, sweetness: .2, freshness: .65, brightness: .45, density: .3, wetness: .4 },
    t: { green: .5, airy: .4, earthy: .3 }, a: { domestic: .6, rainy: .5, urban: .3 }, e: { calm: .8, solitude: .5, comfort: .5, nostalgia: .4, melancholy: .2 } },
  { re: /fig/, acc: "green fig",
    s: { temperature: .5, sweetness: .45, freshness: .55, brightness: .4, density: .5, wetness: .4 },
    t: { green: .6, creamy: .5, earthy: .3 }, a: { nature: .7, sunlit: .5, garden: .5 }, e: { nostalgia: .6, calm: .5, sensuality: .3, longing: .3 } },
  { re: /\bfir\b|cypress|juniper|\bpine\b/, acc: "conifer",
    s: { temperature: .2, sweetness: .1, freshness: .85, brightness: .4, density: .35, wetness: .35 },
    t: { resinous: .6, green: .6, crisp: .5, earthy: .4 }, a: { nature: .95, wintry: .7 }, e: { solitude: .7, calm: .6, nostalgia: .3 } },
  { re: /moss|oakmoss|vetiver|patchouli|papyrus/, acc: "earthy",
    s: { temperature: .45, sweetness: .1, freshness: .4, brightness: .2, density: .6, wetness: .5 },
    t: { earthy: .9, green: .4, mineral: .3 }, a: { nature: .8, rainy: .7, night: .2 }, e: { mystery: .6, solitude: .5, melancholy: .4, calm: .3 } },
  { re: /cedar|sandal|guaiac|cashmere wood|cashmeran|blonde woods|\boak\b|wood/, acc: "woody",
    s: { temperature: .6, sweetness: .2, freshness: .3, brightness: .35, density: .6, wetness: .1 },
    t: { velvety: .4, earthy: .4, creamy: .3 }, a: { nature: .5, domestic: .5, urban: .2 }, e: { calm: .6, comfort: .6, confidence: .4, solitude: .3 } },
  { re: /\boud\b/, acc: "oud",
    s: { temperature: .75, sweetness: .1, freshness: .1, brightness: .1, density: .95, wetness: .1 },
    t: { smoky: .6, resinous: .6, earthy: .6 }, a: { night: .8, nightlife: .3 }, e: { mystery: .9, confidence: .8, sensuality: .5 } },
  { re: /incense|frankincense|myrrh|palo santo|smoky|labdanum|benzoin|resin/, acc: "resinous",
    s: { temperature: .65, sweetness: .2, freshness: .2, brightness: .2, density: .75, wetness: .05 },
    t: { smoky: .8, resinous: .9, powdery: .2 }, a: { night: .7, wintry: .4, domestic: .2 }, e: { mystery: .9, solitude: .6, calm: .4, nostalgia: .3 } },
  { re: /leather|suede/, acc: "leather",
    s: { temperature: .65, sweetness: .1, freshness: .15, brightness: .2, density: .8, wetness: .05 },
    t: { smoky: .4, velvety: .5, earthy: .3 }, a: { urban: .7, nightlife: .5, night: .5 }, e: { confidence: .9, sensuality: .6, mystery: .5 } },
  { re: /tobacco/, acc: "tobacco",
    s: { temperature: .75, sweetness: .4, freshness: .1, brightness: .2, density: .8, wetness: .05 },
    t: { smoky: .5, earthy: .5, velvety: .3 }, a: { night: .6, nightlife: .5, domestic: .3, wintry: .4 }, e: { nostalgia: .6, mystery: .5, confidence: .5, comfort: .4 } },
  { re: /amber|ambergris|ambrox|ambrette|iso e super/, acc: "amber",
    s: { temperature: .7, sweetness: .4, freshness: .3, brightness: .4, density: .55, wetness: .15 },
    t: { velvety: .5, mineral: .3, airy: .3 }, a: { sunlit: .4, night: .3, urban: .3 }, e: { sensuality: .6, confidence: .5, comfort: .4, mystery: .3 } },
  { re: /musk|milky skin/, acc: "musk",
    s: { temperature: .55, sweetness: .3, freshness: .55, brightness: .5, density: .35, wetness: .2 },
    t: { airy: .6, powdery: .4, creamy: .3 }, a: { domestic: .5, urban: .4 }, e: { comfort: .7, calm: .6, sensuality: .5, romance: .3 } },
  { re: /vanilla|tonka/, acc: "vanilla",
    s: { temperature: .8, sweetness: .8, freshness: .1, brightness: .35, density: .7, wetness: .1 },
    t: { creamy: .7, gourmand: .7, velvety: .4 }, a: { domestic: .7, wintry: .5, night: .2 }, e: { comfort: .9, sensuality: .5, nostalgia: .5, romance: .4 } },
  { re: /caramel|toffee|praline|sugar|marshmallow|meringue|cotton candy|bubblegum|honey|whipped cream|chantilly|waffle|graham|pastry|marzipan/, acc: "gourmand",
    s: { temperature: .7, sweetness: .95, freshness: .1, brightness: .45, density: .65, wetness: .1 },
    t: { gourmand: .95, creamy: .5 }, a: { domestic: .7, sunlit: .2 }, e: { playfulness: .8, comfort: .7, joy: .6, nostalgia: .5 } },
  { re: /coffee|espresso|mocha/, acc: "coffee",
    s: { temperature: .7, sweetness: .35, freshness: .15, brightness: .25, density: .7, wetness: .2 },
    t: { gourmand: .6, earthy: .4, smoky: .3 }, a: { urban: .7, domestic: .4, rainy: .3 }, e: { comfort: .6, confidence: .5, nostalgia: .3 } },
  { re: /chocolate|cocoa/, acc: "chocolate",
    s: { temperature: .75, sweetness: .7, freshness: .05, brightness: .2, density: .8, wetness: .1 },
    t: { gourmand: .9, velvety: .6, creamy: .5 }, a: { domestic: .5, wintry: .5, night: .3 }, e: { sensuality: .6, comfort: .7, playfulness: .3 } },
  { re: /milk|cream|butter|rice/, acc: "milky",
    s: { temperature: .6, sweetness: .5, freshness: .3, brightness: .5, density: .55, wetness: .3 },
    t: { creamy: .9, airy: .2, gourmand: .4 }, a: { domestic: .8 }, e: { comfort: .9, calm: .6, nostalgia: .5 } },
  { re: /coconut/, acc: "coconut",
    s: { temperature: .7, sweetness: .65, freshness: .4, brightness: .6, density: .5, wetness: .4 },
    t: { creamy: .8, gourmand: .4 }, a: { seaside: .9, sunlit: .9 }, e: { joy: .7, playfulness: .6, calm: .3 } },
  { re: /almond|pistachio|chestnut|sesame/, acc: "nutty",
    s: { temperature: .65, sweetness: .55, freshness: .2, brightness: .35, density: .6, wetness: .1 },
    t: { gourmand: .7, creamy: .6, powdery: .2 }, a: { domestic: .7, wintry: .3 }, e: { comfort: .8, nostalgia: .5, playfulness: .3 } },
  { re: /cherry|strawberr|raspberr|blackberr|currant|plum|peach|pear|apple|quince|lychee|passionfruit|papaya|pineapple|melon/, acc: "fruity",
    s: { temperature: .5, sweetness: .75, freshness: .6, brightness: .75, density: .35, wetness: .55 },
    t: { gourmand: .4, crisp: .4, watery: .3 }, a: { sunlit: .7, garden: .4 }, e: { playfulness: .9, joy: .8, romance: .3 } },
  { re: /black cherry|cherry liqueur|black plum|blackberr|black currant|blackcurrant/, acc: "dark fruit",
    s: { temperature: .6, sweetness: .6, brightness: .35, density: .6 },
    t: { velvety: .5 }, a: { night: .5 }, e: { sensuality: .5, mystery: .4 } },
  { re: /rum|cognac|liqueur/, acc: "boozy",
    s: { temperature: .8, sweetness: .55, freshness: .1, brightness: .25, density: .75, wetness: .3 },
    t: { velvety: .6, resinous: .3, gourmand: .3 }, a: { nightlife: .8, night: .7, wintry: .4 }, e: { sensuality: .7, confidence: .6, playfulness: .4, mystery: .3 } },
  { re: /pepper|cardamom|clove|cinnamon|saffron|ginger|nutmeg|cumin|coriander/, acc: "spicy",
    s: { temperature: .75, sweetness: .2, freshness: .35, brightness: .45, density: .55, wetness: .05 },
    t: { crisp: .4, smoky: .2, earthy: .2 }, a: { wintry: .5, nightlife: .3, night: .3 }, e: { confidence: .7, sensuality: .5, playfulness: .3, mystery: .3 } },
  { re: /pink pepper|timut/, acc: "spicy",
    s: { temperature: .55, freshness: .6, brightness: .7 }, t: { crisp: .6, airy: .3 }, a: { urban: .4 }, e: { playfulness: .5, confidence: .5 } },
  { re: /\bsea\b|sea salt|marine|aquatic/, acc: "aquatic",
    s: { temperature: .3, sweetness: .15, freshness: .9, brightness: .6, density: .2, wetness: .9 },
    t: { watery: .9, mineral: .7, airy: .5 }, a: { seaside: .95, nature: .5 }, e: { calm: .7, solitude: .5, nostalgia: .4, joy: .3, longing: .3 } },
  { re: /truffle/, acc: "earthy",
    s: { temperature: .55, sweetness: .2, freshness: .2, brightness: .15, density: .75, wetness: .3 },
    t: { earthy: .9 }, a: { nature: .5, night: .4 }, e: { mystery: .8, sensuality: .4 } },
];

// Every accord name the lexicon knows, once each (the accord vocabulary)
export const ACCORDS = [...new Set(NOTE_LEXICON.map(r => r.acc))];

// Accords a perfume's notes belong to, in note order (factual: from the notes alone)
export function accordsFor(notes) {
  const out = [];
  notes.forEach(n => NOTE_LEXICON.forEach(row => { if (row.re.test(n.toLowerCase()) && !out.includes(row.acc)) out.push(row.acc); }));
  return out;
}

export const zeros = keys => Object.fromEntries(keys.map(k => [k, 0]));
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

// The strongest few dimensions of a group, as [key, value] pairs
export function top(obj, n = 3, min = 0.25) {
  return Object.entries(obj || {}).filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}
