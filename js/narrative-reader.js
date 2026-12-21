// Narrative reader and semantic scoring, used by the on-device memory reader
// (js/analyze-memory.js). Moved out of js/analyze-memory.js in Phase C; the retired song
// analyzer that also used it is archived in archive/audio-analysis/.
//   readNarrative: clauses, contrast ("but", "even though"), negation, the central event,
//     the scene, the weather, who was there and what it smelled like.
//   semanticScores: similarity of an embedding to each prototype anchor, as 0 to 1 scores.
import { EMOTIONS, TEXTURES, ATMOSPHERES, WORDS, zeros, clamp, top } from "./scent-scales.js";
import { dot } from "./embedder.js";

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
  { label: "a loss", re: /\b(funeral|passed away|died|death|lost my|losing my|grave|last time i saw|hospice|last voicemail|last (text|message|call|letter) from)\b/,
    e: { melancholy: .9, longing: .75, nostalgia: .55, solitude: .35 }, intensity: .85, temp: -.15, significance: 1 },
  { label: "falling for someone", re: /\b(first kiss|kissed|fell in love|first date|our first|proposed|proposal|said i love you)\b/,
    e: { romance: .95, joy: .6, sensuality: .35, playfulness: .25 }, intensity: .7, temp: .2, significance: .95 },
  // Telling someone you love them: tender and exposed, not sad, even on a gray day
  { label: "telling someone you love them", re: /\b(tell(ing)?|told|say(ing)?|said|admit(ting|ted)?|confess(ing|ed)?)\s+(to\s+)?(him|her|them|someone|somebody|my \w+|\w+)?\s*(that\s+)?i\s+(love|loved|was in love with|had feelings for)\b|\bconfess(ed|ing)? (my )?(feelings|love)\b/,
    e: { romance: .9, joy: .6, longing: .35, confidence: .45 }, intensity: .75, temp: .2, significance: .95 },
  { label: "a wedding", re: /\b(wedding|got married|our vows)\b/, e: { romance: .8, joy: .8, confidence: .3, nostalgia: .2 }, intensity: .75, temp: .15, significance: .9 },
  { label: "a big win", re: /\b(graduat\w*|got into|got accepted|accepted into|got the job|got the offer|won|promotion|finished my|passed my)\b/,
    e: { joy: .85, confidence: .85, playfulness: .2 }, intensity: .7, temp: .15, significance: .85 },
  // Leaving a job or a situation that was wearing you down: relief and freedom lead
  { label: "leaving a job", re: /\b(quit|quitting|left|leaving|resigned|resigning|walked out of|walking out of|handed in my notice|put in my (two weeks|notice))\b[^.;!?]{0,25}\b(job|work|workplace|office|boss|company|position|role)\b/,
    e: { calm: .65, confidence: .75, joy: .5, melancholy: .1 }, intensity: .65, temp: .05, significance: .9 },
  { label: "leaving", re: /\b(moved away|moving away|moving out|moved out|left home|leaving for|last day|said goodbye|saying goodbye|farewell)\b/,
    e: { longing: .7, nostalgia: .65, melancholy: .5, confidence: .2 }, intensity: .6, temp: -.05, significance: .85 },
  // A keepsake: an object that holds a person ("my dad's old leather jacket", "still smells like him")
  { label: "a keepsake", re: /\b(still smells? (like|of)|still has (his|her|their) (smell|scent)|\w+'s old (\w+ )?(jacket|sweater|coat|shirt|hoodie|scarf|cardigan|watch|blanket|room|car))\b/,
    e: { nostalgia: .8, longing: .6, comfort: .55, melancholy: .25 }, intensity: .55, temp: .1, significance: .8 },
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

// "a job that made me miserable": the feeling belongs to what the clause describes (often
// what was left behind), so it counts for much less than a feeling about the moment.
const DESCRIBES_THING = /\b(that|which|who|where)\s+(made|left|kept|had)\s+(me|us)(\s+(feel|so|really|completely))*\s*$|\b(that|which|who)\s+i\s+(hated|dreaded|couldn'?t stand)\s*$/;
const DESCRIBED_WEIGHT = .2;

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

export function addTo(target, src, w) { for (const [k, v] of Object.entries(src || {})) target[k] = (target[k] || 0) + v * w; }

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
      if (DESCRIBES_THING.test(c.lower.slice(Math.max(0, m.index - 40), m.index))) {
        addTo(c.emotions, emo, DESCRIBED_WEIGHT);
        inferred.push({ kind: "described", detail: m[0], because: `"${m[0]}" describes what the memory is about, not how the moment felt` });
        return;
      }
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
