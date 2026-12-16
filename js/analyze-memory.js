// Memory analyzer: reads a described memory as one story, not a bag of keywords.
// It runs entirely in the browser in two layers:
//   1. A narrative reader: clauses, contrast ("but", "even though"), negation,
//      the central event, the scene, the weather, who was there and what it smelled like.
//   2. A semantic layer: the sentence-embedding model compares the memory (and each
//      clause) with prototype descriptions of every emotion, atmosphere and texture.
// The central event outweighs incidental objects and places, and a destination
// ("the bus ride home") is never read as the scene ("at home").
import { EMOTIONS, TEXTURES, ATMOSPHERES, WORDS, zeros, clamp, round, top } from "./scent-scales.js";
import { embed, dot } from "./embedder.js";

/* ---------- Lexicons ---------- */

// Named feelings. Each word adds to emotions; i is how loud the feeling is.
const FEELINGS = [
  [/\b(happy|happiest|joy|joyful|laugh(ed|ing)?|smil(ed|ing)|excited|thrilled|elated|grateful|delighted|glowing|perfect|amazing|best day)\b/, { joy: 1 }, .6],
  // Someone missing from the moment
  [/\b(wasn'?t there|weren'?t there|wasn'?t here|weren'?t here|empty (chair|seat|side)|without (him|her|them|my \w+)|should have been there)\b/, { longing: 1, melancholy: .6 }, .7],
  [/\b(sad|sadness|cried|cry|crying|tears|heartbroken|heartbreak|empty|numb|grief|grieving|devastated|miserable|hurt|ached)\b/, { melancholy: 1 }, .8],
  [/\b(bittersweet)\b/, { melancholy: .6, joy: .4, nostalgia: .6 }, .5],
  [/\b(miss|missed|missing|wish(ed)?|longing|yearn(ed|ing)?|waiting|far away|never came)\b/, { longing: 1 }, .6],
  [/\b(remember|remembered|used to|years ago|back then|childhood|as a kid|growing up|old photos?|throwback|again someday)\b/, { nostalgia: 1 }, .3],
  [/\b(in love|fell for|crush|adore|butterflies|romantic)\b/, { romance: 1 }, .6],
  [/\b(desire|wanted (him|her|them)|skin|close together|pressed|tangled|heat between)\b/, { sensuality: 1 }, .6],
  [/\b(safe|cozy|cosy|snug|warm|hug(ged)?|held me|blanket|comfort(ed|ing)?|soothing)\b/, { comfort: 1 }, .3],
  [/\b(peace|peaceful|quiet|stillness|calm|relaxed|slow|unhurried|serene|breathe)\b/, { calm: 1 }, .2],
  [/\b(alone|lonely|loneliness|by myself|nobody|no one|isolated|distant|distance|apart|stranger|strangers)\b/, { solitude: 1 }, .5],
  [/\b(proud|confident|powerful|unstoppable|fearless|free|freedom|finally|did it|owned)\b/, { confidence: 1 }, .6],
  [/\b(strange|secret|weird|unknown|eerie|mysterious|haunting|dreamlike|surreal)\b/, { mystery: 1 }, .4],
  [/\b(silly|goofy|giggl(ed|ing)|played|playing|fun|dancing|danced|mischief|giddy|flirt(ed|ing|y)?)\b/, { playfulness: 1 }, .5],
  [/\b(nervous|anxious|scared|afraid|panic|dread)\b/, { longing: .4, mystery: .4, solitude: .3 }, .7],
  [/\b(angry|furious|rage|mad at)\b/, { confidence: .4, melancholy: .3 }, .9],
  [/\b(relief|relieved|accept(ed|ance)?|let (it|him|her|them) go|moving on|moved on|okay now|at peace)\b/, { calm: .7, confidence: .4 }, .3],
];

// Central events: what the memory is about. They carry the emotional weight.
const EVENTS = [
  { label: "the end of a relationship", re: /\b(broke up|break ?up|breakup|ended things|end(ed|ing)? (a |the |my |our )?(situationship|relationship|things)|situationship|dumped|ghosted|divorce|my ex\b)/,
    e: { melancholy: .85, longing: .65, solitude: .6, calm: .15 }, intensity: .75, temp: -.15, significance: 1 },
  { label: "a loss", re: /\b(funeral|passed away|died|death|lost my|losing my|grave|last time i saw|hospice)\b/,
    e: { melancholy: .9, longing: .75, nostalgia: .55, solitude: .35 }, intensity: .85, temp: -.15, significance: 1 },
  { label: "falling for someone", re: /\b(first kiss|kissed|fell in love|first date|our first|proposed|proposal|said i love you)\b/,
    e: { romance: .95, joy: .6, sensuality: .35, playfulness: .25 }, intensity: .7, temp: .2, significance: .95 },
  { label: "a wedding", re: /\b(wedding|got married|our vows)\b/, e: { romance: .8, joy: .8, confidence: .3, nostalgia: .2 }, intensity: .75, temp: .15, significance: .9 },
  { label: "a big win", re: /\b(graduat\w*|got into|got accepted|accepted into|got the job|got the offer|won|promotion|finished my|passed my)\b/,
    e: { joy: .85, confidence: .85, playfulness: .2 }, intensity: .7, temp: .15, significance: .85 },
  { label: "leaving", re: /\b(moved away|moving away|moving out|moved out|left home|leaving for|last day|said goodbye|saying goodbye|farewell)\b/,
    e: { longing: .7, nostalgia: .65, melancholy: .5, confidence: .2 }, intensity: .6, temp: -.05, significance: .85 },
  { label: "a homecoming", re: /\b(came back home|coming home after|reunited|reunion|saw (her|him|them) again|flew home|back home for)\b/,
    e: { joy: .7, comfort: .75, nostalgia: .55, romance: .1 }, intensity: .6, temp: .15, significance: .8 },
  { label: "a celebration", re: /\b(party|birthday|concert|festival|prom|celebrat\w*|new year)\b/, e: { joy: .85, playfulness: .75, confidence: .3 }, intensity: .65, temp: .1, significance: .7 },
  { label: "childhood", re: /\b(as a kid|when i was (little|young|a kid|small|\d+)|childhood|growing up|grandma'?s?|grandmother|grandpa'?s?|grandfather|nana|abuela|lola)\b/,
    e: { nostalgia: .85, comfort: .6, calm: .3, joy: .3 }, intensity: .45, temp: .1, significance: .7 },
  { label: "a trip", re: /\b(trip|vacation|spring break|holiday|road trip|travel(l?ed|l?ing)?|abroad|study abroad|backpacking)\b/, e: { joy: .6, playfulness: .45, confidence: .3, nostalgia: .2 }, intensity: .5, temp: .05, significance: .6 },
  { label: "being unwell", re: /\b(sick|ill|hospital|surgery|recover(ed|ing)?|chemo)\b/, e: { melancholy: .5, calm: .3, longing: .3, solitude: .3 }, intensity: .6, temp: -.05, significance: .75 },
];

// Scenes and weather: they set the atmosphere and textures, and only nudge the mood.
const SCENES = [
  { label: "a bus or train", re: /\b(bus|train|subway|metro|tram|taxi|uber|commute)\b/, a: { urban: 1 }, t: { mineral: .5 }, s: { freshness: .1 } },
  { label: "the city", re: /\b(city|street|streets|downtown|traffic|sidewalk|apartment|rooftop|neon|crosswalk|skyline)\b/, a: { urban: 1 }, t: { mineral: .6 } },
  { label: "the sea", re: /\b(beach|ocean|sea|seaside|waves|shore|coast|boardwalk|tide|surf|sand)\b/, a: { seaside: 1, sunlit: .3 }, t: { watery: .8, mineral: .5, airy: .4 }, s: { wetness: .35, freshness: .3 } },
  { label: "the outdoors", re: /\b(forest|woods|hike|hiking|mountain|mountains|trail|camping|campsite|cabin|meadow|field|fields|wilderness)\b/, a: { nature: 1 }, t: { green: .7, earthy: .6 }, s: { freshness: .3 } },
  { label: "water", re: /\b(lake|river|pool|swimming|swam|creek|pond)\b/, a: { nature: .6, sunlit: .2 }, t: { watery: .8 }, s: { wetness: .35, freshness: .25 } },
  { label: "a garden", re: /\b(garden|flowers|flower market|blossoms?|roses|lilacs|peonies|tulips|orchard|park)\b/, a: { garden: 1, nature: .4 }, t: { green: .4, airy: .3 } },
  { label: "a kitchen", re: /\b(kitchen|oven|baking|baked|stove|cooking|cooked)\b/, a: { domestic: 1 }, t: { gourmand: .6, creamy: .3 }, s: { temperature: .1, sweetness: .15 } },
  { label: "a bedroom", re: /\b(bedroom|my bed|in bed|sheets|pillow|couch|sofa|living room)\b/, a: { domestic: 1 }, t: { airy: .4, creamy: .4 } },
  { label: "a night out", re: /\b(club|bar|dance floor|nightclub|lounge|drinks|cocktails?)\b/, a: { nightlife: 1, night: .5 }, t: { smoky: .2, velvety: .3 } },
  { label: "a library or classroom", re: /\b(library|books|classroom|school|campus|lecture)\b/, a: { domestic: .3, urban: .3 }, t: { powdery: .6 } },
  { label: "a cafe", re: /\b(cafe|café|coffee shop|bakery)\b/, a: { urban: .6, domestic: .4 }, t: { gourmand: .5, creamy: .4 } },
  { label: "a church", re: /\b(church|temple|mosque|chapel|cathedral)\b/, a: { domestic: .2 }, t: { resinous: .8, smoky: .5, powdery: .3 } },
];
const WEATHER = [
  { label: "rain", re: /\b(rain|rainy|raining|rained|drizzle|storm|stormy|thunder|puddles?|wet pavement|downpour|umbrella)\b/, a: { rainy: 1 }, t: { watery: .8, mineral: .6 }, s: { temperature: -.15, wetness: .45, brightness: -.15, freshness: .2 } },
  { label: "snow and cold", re: /\b(snow|snowy|snowing|cold|freezing|frost|icy|winter|chilly)\b/, a: { wintry: 1 }, t: { crisp: .7, mineral: .3 }, s: { temperature: -.3, freshness: .25 } },
  { label: "sunshine", re: /\b(sun|sunny|sunshine|sunlight|golden hour|sunset|sunrise|summer|hot day|heat)\b/, a: { sunlit: 1 }, t: { airy: .3 }, s: { temperature: .25, brightness: .3 } },
  { label: "night", re: /\b(night|midnight|late|dark|moonlight|moon|stars|2am|3am|1am)\b/, a: { night: 1 }, t: { velvety: .2 }, s: { brightness: -.25 } },
  { label: "morning", re: /\b(morning|dawn|sunrise|early)\b/, a: { sunlit: .4 }, t: { airy: .4, crisp: .3 }, s: { brightness: .15, freshness: .2 } },
  { label: "gray skies", re: /\b(gray|grey|overcast|cloudy|fog|foggy|mist|misty)\b/, a: { rainy: .6 }, t: { mineral: .5, watery: .3 }, s: { brightness: -.2, temperature: -.1 } },
  { label: "a breeze", re: /\b(wind|windy|breeze|breezy)\b/, a: {}, t: { airy: .7, crisp: .4 }, s: { freshness: .25 } },
  { label: "a fire", re: /\b(fire|fireplace|campfire|bonfire|candle|candles|candlelight|smoke)\b/, a: { wintry: .3, night: .3 }, t: { smoky: .8, resinous: .3 }, s: { temperature: .25 } },
];
const SOCIAL = [
  { label: "alone", re: /\b(alone|by myself|on my own|just me|no one else|nobody)\b/, intimacy: .1, e: { solitude: .5 } },
  { label: "with friends", re: /\b(friends?|besties?|roommates?|everyone|crowd|group|squad|classmates)\b/, intimacy: .4, e: { joy: .2, playfulness: .25 } },
  { label: "with family", re: /\b(mom|mum|mother|dad|father|parents|sister|brother|siblings?|family|aunt|uncle|cousins?|grandma|grandpa|nana)\b/, intimacy: .6, e: { comfort: .3 } },
  { label: "with a partner", re: /\b(boyfriend|girlfriend|partner|husband|wife|fianc[ée]e?|bf|gf|date)\b/, intimacy: .85, e: { romance: .25 } },
];

// What the memory says it smelled like, translated to notes in the database.
// A note named in a smell phrase ("smelled like cinnamon") counts fully; an object
// mentioned in passing counts a little.
const SMELL_WORDS = [
  [/cookies?|baking|cake|pastr(y|ies)/, ["brown sugar", "vanilla", "pastry crust"]], [/cinnamon/, ["cinnamon"]], [/coffee|espresso|latte/, ["coffee", "espresso"]],
  [/\btea\b/, ["black tea", "earl grey tea"]], [/ocean|sea|salt(y| water)/, ["sea salt", "sea notes"]], [/rain|petrichor|wet pavement/, ["moss", "vetiver", "iris"]],
  [/roses?/, ["rose"]], [/lilacs?/, ["lilac"]], [/jasmine/, ["jasmine"]], [/lavender/, ["lavender"]], [/pine|christmas tree|fir/, ["fir", "douglas fir", "pine resin"]],
  [/campfire|bonfire|smoke|fireplace/, ["smoky woods", "incense"]], [/incense|church/, ["incense", "frankincense"]], [/vanilla/, ["vanilla"]], [/chocolate|cocoa/, ["cocoa", "dark chocolate"]],
  [/oranges?|citrus|lemons?/, ["orange", "lemon", "bergamot"]], [/strawberr(y|ies)/, ["strawberry"]], [/cherr(y|ies)/, ["cherry", "black cherry"]], [/peach(es)?/, ["peach"]],
  [/coconut|sunscreen|sunblock/, ["coconut"]], [/leather/, ["leather"]], [/cigarettes?|tobacco|cigar/, ["tobacco"]], [/books?|paper/, ["papyrus", "iris"]],
  [/grass|lawn/, ["green stem", "vetiver"]], [/laundry|clean sheets|soap/, ["white musk", "musk"]], [/milk/, ["milk"]], [/honey/, ["honey"]], [/caramel/, ["caramel"]],
  [/wood|cedar|sawdust/, ["cedarwood", "sandalwood"]], [/figs?/, ["fig"]], [/apples?/, ["green apple", "red apple"]], [/rum|whiskey|wine|cognac/, ["rum", "cognac"]],
];

const NEGATION = /\b(not|never|no|didn'?t|don'?t|wasn'?t|weren'?t|isn'?t|couldn'?t|can'?t|hardly|without|stopped being)\b/;
const CONTRAST = /\b(but|yet|though|although|even though|except|anyway|and then|until)\b/;
const INTENSIFIER = /\b(so|really|completely|totally|never|forever|always|most|everything|entire|whole)\b/g;
const DESTINATION_HOME = /\b(ride|rode|walk(ed|ing)?|drive|drove|driving|way|bus|train|headed|heading|going|went|came|got|flew|back|trip|commute)\s+(back\s+)?home\b/;
const SCENE_HOME = /\b(at home|in my home|home alone|stayed home|staying home|our home|home was|around the house|my (child(hood)? )?house)\b/;

/* ---------- Narrative reader ---------- */

function clausesOf(text) {
  const out = [];
  text.split(/(?<=[.!?;\n])\s+|\n+/).filter(s => s.trim()).forEach(sentence => {
    // Split on contrast words, keeping the word with the clause it opens
    const parts = sentence.split(new RegExp(`(?=${CONTRAST.source})`, "i")).filter(p => p.trim());
    parts.forEach(p => out.push(p.trim()));
  });
  return out.map((c, i) => ({ text: c, lower: c.toLowerCase(), index: i, contrast: CONTRAST.test(c.toLowerCase().split(/\s+/).slice(0, 2).join(" ")) }));
}

// Is the match at position pos negated by a word just before it?
function negated(lower, pos) {
  const before = lower.slice(Math.max(0, pos - 30), pos).split(/\s+/).slice(-4).join(" ");
  return NEGATION.test(before);
}

function addTo(target, src, w) { for (const [k, v] of Object.entries(src || {})) target[k] = (target[k] || 0) + v * w; }

export function readNarrative(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  const clauses = clausesOf(clean);
  const n = clauses.length || 1;

  // Later clauses count a little more (where the story ends up), a clause that opens
  // with a contrast word counts more, and the clause just before it counts less.
  clauses.forEach((c, i) => {
    c.weight = 1 + .3 * (n > 1 ? i / (n - 1) : 0);
    if (c.contrast) c.weight *= 1.35;
    if (clauses[i + 1]?.contrast) c.weight *= .8;
  });

  const explicit = [], inferred = [], negatedFeelings = [];
  const lex = zeros(EMOTIONS);
  let lexHits = 0, loud = 0;

  clauses.forEach(c => {
    c.emotions = {};
    FEELINGS.forEach(([re, emo, i]) => {
      const m = c.lower.match(re);
      if (!m) return;
      if (negated(c.lower, m.index)) { negatedFeelings.push(m[0]); addTo(c.emotions, emo, -.4); return; }
      addTo(c.emotions, emo, 1);
      explicit.push({ kind: "feeling", detail: m[0], said: m[0] });
      lexHits++; loud = Math.max(loud, i);
    });
    addTo(lex, c.emotions, c.weight);
  });

  // The central event: the most significant one found (ties go to the later clause)
  let event = null;
  clauses.forEach(c => EVENTS.forEach(ev => {
    const m = c.lower.match(ev.re);
    if (!m || negated(c.lower, m.index)) return;
    const score = ev.significance * c.weight;
    if (!event || score >= event.score) event = { ...ev, score, said: m[0], clause: c.index };
  }));
  const eventEmo = zeros(EMOTIONS);
  if (event) {
    addTo(eventEmo, event.e, 1);
    explicit.push({ kind: "event", detail: event.label, said: event.said });
    inferred.push({ kind: "feelings", detail: top(event.e, 3, 0).map(([k]) => WORDS[k]).join(", "), because: `"${event.said}" usually carries them` });
  }

  // Scenes, weather and company
  const atm = zeros(ATMOSPHERES), tex = zeros(TEXTURES), sens = {};
  const places = [], weather = [];
  const sceneHits = (list, into) => list.forEach(sc => {
    const m = lower.match(sc.re);
    if (!m || negated(lower, m.index)) return;
    into.push({ label: sc.label, said: m[0] });
    addTo(atm, sc.a, 1); addTo(tex, sc.t, 1); addTo(sens, sc.s, 1);
    explicit.push({ kind: into === weather ? "weather" : "place", detail: sc.label, said: m[0] });
  });
  sceneHits(SCENES, places);
  sceneHits(WEATHER, weather);

  // "Home": a destination is part of the journey, a scene is a place
  const destination = lower.match(DESTINATION_HOME);
  if (destination) inferred.push({ kind: "journey", detail: "on the way home, not at home", because: `"${destination[0]}" is where you were headed` });
  if (SCENE_HOME.test(lower)) { addTo(atm, { domestic: 1 }, 1); places.push({ label: "home", said: lower.match(SCENE_HOME)[0] }); explicit.push({ kind: "place", detail: "home", said: lower.match(SCENE_HOME)[0] }); }

  const company = [];
  let intimacy = null;
  SOCIAL.forEach(s => {
    const m = lower.match(s.re);
    if (!m || negated(lower, m.index)) return;
    company.push({ label: s.label, said: m[0] });
    intimacy = Math.max(intimacy ?? 0, s.intimacy);
    addTo(lex, s.e, 1);
  });
  if (event?.label === "the end of a relationship") intimacy = Math.min(intimacy ?? .3, .3);

  // Smells: notes named in a smell phrase count fully, objects in passing a little
  const smellPhrase = lower.match(/\b(smell(ed|s|ing)?|scent(ed)?|aroma|fragrance|perfume)\b[^.!?]{0,60}/g) || [];
  const notes = {};
  SMELL_WORDS.forEach(([re, ns]) => {
    const inSmell = smellPhrase.some(ph => re.test(ph));
    if (!inSmell && !re.test(lower)) return;
    ns.forEach(nt => { notes[nt] = Math.max(notes[nt] || 0, inSmell ? 1 : .35); });
    const said = (smellPhrase.find(ph => re.test(ph)) || lower).match(re)[0];
    (inSmell ? explicit : inferred).push(inSmell
      ? { kind: "smell", detail: ns[0], said }
      : { kind: "smell", detail: ns[0], because: `"${said}" was there, though you didn't say how it smelled` });
  });

  // Narrative progression: the strongest feeling early on versus at the end
  const firstHalf = zeros(EMOTIONS), lastHalf = zeros(EMOTIONS);
  clauses.forEach((c, i) => addTo(i < n / 2 || n === 1 ? firstHalf : lastHalf, c.emotions, 1));
  if (event) addTo(event.clause < n / 2 ? firstHalf : lastHalf, event.e, .8);
  const from = top(firstHalf, 1, .3)[0]?.[0], to = top(lastHalf, 1, .3)[0]?.[0];
  const progression = n > 1 && from && to && from !== to ? { from, to } : null;

  const intensifiers = (lower.match(INTENSIFIER) || []).length + (clean.match(/!/g) || []).length;
  const intensity = clamp(.3 + (event ? event.intensity * .5 : 0) + loud * .25 + Math.min(.2, intensifiers * .05));

  return { clean, clauses, lex, lexHits, eventEmo, event, atm, tex, sens, places, weather, company, intimacy, notes, progression, intensity, explicit, inferred, negatedFeelings, destinationHome: !!destination };
}

/* ---------- Semantic layer ---------- */

// Similarity to each anchor, turned into 0 to 1 scores. The closest dimension scores
// highest; how close the text is overall decides how much the layer is trusted.
export function semanticScores(vec, anchors) {
  const sims = Object.fromEntries(Object.entries(anchors).map(([k, a]) => [k, dot(vec, a)]));
  const vals = Object.values(sims), max = Math.max(...vals);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const spread = Math.max(.015, max - mean);
  // A flat spread means the text doesn't lean anywhere: trust it less
  const strength = clamp((spread - .02) / .06, .25, 1);
  const out = {};
  for (const [k, s] of Object.entries(sims)) out[k] = clamp(((s - mean) / (spread * 1.6) + .15) * strength);
  return { scores: out, max, spread };
}

/* ---------- Analysis ---------- */

const OPPOSED = [["joy", "melancholy", "bittersweet"], ["joy", "longing", "happy, with someone missing"], ["romance", "longing", "love with an ache in it"], ["comfort", "solitude", "comfort and loneliness at once"], ["romance", "solitude", "closeness and distance at once"], ["calm", "longing", "calm on the surface, restless underneath"], ["confidence", "melancholy", "strength and sadness together"], ["playfulness", "longing", "lighthearted but aching"]];

const norm = obj => { const m = Math.max(...Object.values(obj), 1e-9); return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, clamp(v / m)])); };

// anchors: data/semantic-anchors.json's .anchors. useModel false skips the semantic layer.
export async function analyzeMemory(text, anchors, { useModel = true } = {}) {
  const nar = readNarrative(text);
  const missing = [];

  let sem = null, vector = null;
  if (useModel) {
    try {
      const texts = [nar.clean, ...nar.clauses.map(c => c.text)].slice(0, 9);
      const vecs = await embed(texts);
      vector = vecs[0];
      // Whole memory plus each clause, weighted like the narrative reader
      const pool = (group) => {
        const acc = {}; let wsum = 0;
        vecs.forEach((v, i) => {
          const w = i === 0 ? 1.5 : (nar.clauses[i - 1]?.weight || 1);
          addTo(acc, semanticScores(v, anchors[group]).scores, w); wsum += w;
        });
        return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, v / wsum]));
      };
      sem = { emotions: pool("emotions"), atmospheres: pool("atmospheres"), textures: pool("textures"), spread: semanticScores(vector, anchors.emotions).spread };
    } catch (err) {
      missing.push("semantic model (it didn't load, so only the narrative reader was used)");
    }
  } else missing.push("semantic model (turned off)");

  // Emotions: the central event first, then named feelings, then the semantic read
  const parts = [];
  if (nar.event) parts.push([norm(nar.eventEmo), .45]);
  if (nar.lexHits || Object.values(nar.lex).some(v => v > 0)) parts.push([norm(Object.fromEntries(Object.entries(nar.lex).map(([k, v]) => [k, Math.max(0, v)]))), nar.event ? .25 : .5]);
  if (sem) parts.push([sem.emotions, nar.event ? .3 : nar.lexHits ? .5 : 1]);
  const emotions = zeros(EMOTIONS);
  const wsum = parts.reduce((s, [, w]) => s + w, 0) || 1;
  parts.forEach(([v, w]) => addTo(emotions, v, w / wsum));
  // Negated feelings pull their emotion down
  Object.entries(nar.lex).forEach(([k, v]) => { if (v < 0) emotions[k] = clamp(emotions[k] + v * .5); });
  EMOTIONS.forEach(k => { emotions[k] = round(clamp(emotions[k])); });

  const blendGroup = (keys, lexical, semantic, wl) => {
    const out = zeros(keys);
    const hasLex = Object.values(lexical).some(v => v > 0);
    keys.forEach(k => { out[k] = round(clamp(hasLex ? wl * clamp(lexical[k]) + (1 - wl) * (semantic?.[k] || 0) : (semantic?.[k] || 0) * .8)); });
    return out;
  };
  const atmospheres = blendGroup(ATMOSPHERES, nar.atm, sem?.atmospheres, .7);
  const textures = blendGroup(TEXTURES, nar.tex, sem?.textures, .6);

  // Sensory scales, from the scene plus how the feelings run warm or cool
  const s = nar.sens;
  const e = emotions;
  const sensory = {
    temperature: clamp(.5 + (s.temperature || 0) + (nar.event?.temp || 0) + .2 * (e.comfort + e.romance + e.sensuality) / 3 - .25 * (e.melancholy + e.solitude) / 2),
    sweetness: clamp(.35 + (s.sweetness || 0) + .3 * (e.playfulness + e.comfort) / 2 - .2 * e.melancholy + .2 * textures.gourmand),
    freshness: clamp(.45 + (s.freshness || 0) + .2 * (atmospheres.nature + atmospheres.seaside) / 2 - .2 * atmospheres.domestic),
    brightness: clamp(.5 + (s.brightness || 0) + .2 * (e.joy + e.playfulness) / 2 - .25 * (e.melancholy + e.mystery) / 2),
    density: clamp(.4 + .25 * (e.comfort + e.sensuality) / 2 + .15 * atmospheres.night - .15 * textures.airy),
    wetness: clamp(.2 + (s.wetness || 0)),
    intensity: nar.intensity,
  };
  Object.keys(sensory).forEach(k => { sensory[k] = round(sensory[k]); });
  const sensoryKnown = ["temperature", "brightness", "intensity", "density", "sweetness", ...(s.wetness ? ["wetness"] : []), ...(s.freshness ? ["freshness"] : [])];

  // How much there is to go on
  const words = nar.clean.split(/\s+/).length;
  const evidence = (nar.event ? 2 : 0) + nar.lexHits + nar.places.length + nar.weather.length;
  const ambiguous = words < 6 || evidence === 0;
  if (ambiguous) EMOTIONS.forEach(k => { emotions[k] = round(emotions[k] * .6); });

  // Contradictions and complexity (only when there is enough to read)
  const contradictions = ambiguous ? [] : OPPOSED.filter(([a, b]) => emotions[a] >= .4 && emotions[b] >= .4).map(([a, b, label]) => ({ between: [a, b], label }));
  if (nar.negatedFeelings.length) contradictions.push({ between: [], label: `you said it wasn't ${nar.negatedFeelings.join(" or ")}` });

  const ranked = top(emotions, 6, .2);
  const primary = ranked.slice(0, 2).map(([k, v]) => ({ emotion: k, score: v }));
  const secondary = ranked.slice(2, 5).map(([k, v]) => ({ emotion: k, score: v }));

  if (!nar.event) missing.push("a central event (we read the mood from your words instead)");
  if (!nar.places.length && !nar.weather.length) missing.push("a place or the weather");
  if (!Object.keys(nar.notes).length) missing.push("a smell you remember");
  if (ambiguous) missing.push("enough detail to be sure (the match is a looser read)");

  return {
    input: nar.clean,
    primaryEmotions: primary,
    secondaryEmotions: secondary,
    contradictions,
    centralEvent: nar.event ? { label: nar.event.label, said: nar.event.said, significance: nar.event.significance } : null,
    environment: { places: nar.places, weather: nar.weather, headingHome: nar.destinationHome },
    sensoryAssociations: { textures: top(textures, 4, .25).map(([k, v]) => ({ texture: k, score: v })), smells: Object.keys(nar.notes) },
    social: { company: nar.company, intimacy: nar.intimacy },
    intensity: sensory.intensity,
    temperature: sensory.temperature,
    progression: nar.progression,
    explicit: nar.explicit,
    inferred: nar.inferred,
    desiredNotes: Object.entries(nar.notes).map(([note, weight]) => ({ note, weight })),
    ambiguous,
    missing,
    profile: {
      emotions, sensory, sensoryKnown, textures, atmospheres, notes: nar.notes, vector,
      confidence: {
        emotions: clamp(.35 + (nar.event ? .35 : 0) + Math.min(.3, nar.lexHits * .1) + (sem ? .15 : 0)) * (ambiguous ? .6 : 1),
        sensory: .7,
        textures: (nar.places.length + nar.weather.length) ? .8 : sem ? .45 : .2,
        atmospheres: (nar.places.length + nar.weather.length) ? .9 : sem ? .5 : .2,
        semantic: vector ? (ambiguous ? .5 : 1) : 0,
        notes: Object.keys(nar.notes).length ? 1 : 0,
        genre: 0,
      },
    },
  };
}
