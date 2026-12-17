// Composes the personalized result for Describe a memory and Music match:
// a title, an interpretation of the whole experience, three distinct perfumes with the
// reasons for each, emotional and sensory tags, and an interpretive color palette.
//
// Two kinds of statement, kept apart on purpose:
//   facts           name, brand, listed notes, accords and strength, straight from the database
//   interpretation  Sillage's artistic reading of how those notes feel, always framed as such
// Details about the visitor come only from their own words (or what was measured in a
// song's preview). Nothing is invented, and no score is presented as accuracy.
import { FEEL, FEEL_SHORT, TEX, PLACE, list, cap, pickVariant, claims, notesFor, shared, textureSentence } from "./explain.js";
import { getLens } from "./interpretation.js";
import { top } from "./scent-scales.js";

const verb = (xs, one, many) => xs.length > 1 ? many : one;
const titleCase = s => s.replace(/\b([a-z])([a-z']*)/g, (m, a, b, i) => (i > 0 && /^(a|an|and|the|of|in|on|at|to|for|with|by)$/.test(m)) ? m : a.toUpperCase() + b);

/* ---------- Vocabulary ---------- */

// Endings for a title, by the leading feeling. Each carries its own joining punctuation.
const MOOD_ENDING = {
  melancholy: [" in a Minor Key", " and the Weight of It"], longing: [", Still Reaching", " and What It Left Behind"],
  nostalgia: [", Kept in Amber", " as It Used to Be"], comfort: [", Held Close", " and Somewhere Safe"],
  calm: [" at an Even Breath", ", Unhurried"], joy: [", Wide Open", " in Full Bloom"],
  playfulness: [", Half Laughing", " with a Grin"], romance: [" and a Quickened Pulse", ", Falling Gently"],
  sensuality: [", Close to the Skin", " in Warm Focus"], confidence: [", Without Apology", ", Standing Tall"],
  mystery: [", Left Unsaid", " Behind a Veil"], solitude: [", On Its Own", " in a Quiet Hour"],
};
const TEXTURE_NOUN = { watery: "Water", mineral: "Stone", powdery: "Powder", creamy: "Cream", smoky: "Smoke", crisp: "Clean Lines", velvety: "Velvet", resinous: "Amber", airy: "Air", gourmand: "Sugar", green: "Green", earthy: "Earth" };

// Tags: words for the strongest sensory readings (input scale, 0 to 1)
const SENSE_WORDS = {
  temperature: ["cool", "warm"], sweetness: ["dry", "sweet"], freshness: ["still", "fresh"], brightness: ["shadowed", "luminous"],
  density: ["sheer", "dense"], wetness: ["dry", "damp"], intensity: ["hushed", "vivid"],
};
const TEXTURE_TAG = { watery: "watery", mineral: "mineral", powdery: "powdery", creamy: "creamy", smoky: "smoky", crisp: "crisp", velvety: "velvety", resinous: "resinous", airy: "airy", gourmand: "edible", green: "green", earthy: "earthy" };
const ATMOSPHERE_TAG = { urban: "city air", nature: "open air", seaside: "salt air", domestic: "indoors", garden: "garden", sunlit: "sunlit", rainy: "rain", night: "after dark", nightlife: "a night out", wintry: "winter air" };

// An interpretive palette: colors we associate with each reading
export const COLORS = {
  joy: ["Marigold", "#F2C14E"], melancholy: ["Slate blue", "#5B6C8F"], nostalgia: ["Faded sepia", "#C9A27E"], romance: ["Rose", "#E07A8B"],
  sensuality: ["Garnet", "#8E2F45"], calm: ["Sage mist", "#9BB8B0"], confidence: ["Oxblood", "#6B1E33"], mystery: ["Plum dusk", "#3B2E4A"],
  playfulness: ["Bubblegum", "#F4A6C1"], longing: ["Dusk violet", "#8C7AA8"], comfort: ["Oat", "#D9BC9C"], solitude: ["Pewter", "#7D8A96"],
  watery: ["Pool blue", "#8FB9C9"], mineral: ["Wet stone", "#A3A8A4"], powdery: ["Face powder", "#EAD6DD"], creamy: ["Cream", "#F1E4C8"],
  smoky: ["Ash", "#5E5A58"], crisp: ["Frost green", "#D8E8CC"], velvety: ["Velvet", "#6E2639"], resinous: ["Resin", "#B5651D"],
  airy: ["Cloud", "#E9EFF3"], gourmand: ["Caramel", "#A9714B"], green: ["Leaf", "#6F9A5B"], earthy: ["Loam", "#7B5B3A"],
  urban: ["Concrete", "#6B6F75"], nature: ["Fern", "#56794E"], seaside: ["Sea glass", "#6FAFB8"], domestic: ["Lamplight", "#E3BE8C"],
  garden: ["Peony", "#D97A98"], sunlit: ["Late sun", "#F5D27A"], rainy: ["Rain cloud", "#7C8C99"], night: ["Midnight", "#22253A"],
  nightlife: ["Neon plum", "#5A2A6E"], wintry: ["Snowlight", "#D6E2EA"],
};

const GROUP_WORDS = {
  memory: { emotions: "the feeling", sensory: "its temperature and weight", textures: "texture", atmospheres: "the sense of place", semantic: "the memory read as a whole", notes: "the smells you named", narrative: "the story at its center", genre: "genre" },
  song: { emotions: "the mood", sensory: "the warmth, brightness and weight of the sound", textures: "texture", atmospheres: "the sense of space in the sound", semantic: "what the title means", notes: "smells named in the title", narrative: "the story", genre: "genre" },
};
const ROLE_NAMES = {
  memory: { overall: "Best overall", emotional: "The feeling", atmospheric: "The setting", semantic: "The artistic reading" },
  song: { overall: "Best overall", emotional: "The feeling", atmospheric: "The atmosphere", sonic: "The sound", semantic: "The title's meaning" },
};
const FACET_PURPOSE = {
  emotional: "how closely its character follows the feeling",
  atmospheric: "how well its textures and sense of place rebuild the surroundings",
  sonic: "how closely its warmth, brightness and weight sit in the same register as the sound",
  semantic: { memory: "how near it sits to the memory read as one whole story", song: "how near it sits to what the title means" },
};

/* ---------- What the input gives us, in its own words ---------- */

const article = s => s.replace(/^(a|an|the) /i, "");
function memoryAnchors(a) {
  const weather = a.environment.weather.map(w => article(w.label.split(" and ")[0]));
  const place = a.environment.headingHome ? "the way home"
    : a.environment.places.map(p => p.label === "home" ? "home" : /(ing|ed)$/.test(p.said) || /\s/.test(p.said) ? p.label : `the ${p.said}`)[0] || "";
  const said = a.centralEvent?.said || "";
  const event = a.centralEvent ? (/^[a-z]+$/i.test(said) && !/'s$/.test(said) ? `the ${said}` : article(a.centralEvent.label)) : "";
  return { weather: weather[0] || "", place, event };
}

function songTitle(a) { return (a.song.title || "").replace(/\s*[([].*?[)\]]\s*/g, " ").replace(/\s+feat\..*$/i, "").trim() || a.song.title; }

/* ---------- Title ---------- */

export function composeTitle(kind, analysis, lensId) {
  const key = `${analysis.input}|${lensId}`;
  const e0 = analysis.primaryEmotions[0]?.emotion;
  const tex0 = top(analysis.profile.textures, 1, .2)[0]?.[0];
  const ending = e0 ? MOOD_ENDING[e0][pickVariant(key, 2)] : "";
  let anchor;
  if (kind === "song") {
    anchor = `"${songTitle(analysis)}"`;
    if (lensId === "sonic" && tex0) return `${anchor} in ${TEXTURE_NOUN[tex0]}`;
    if (lensId === "lyrical") return `Between the Lines of ${anchor}`;
    return `${anchor}${ending}`;
  }
  const { weather, place, event } = memoryAnchors(analysis);
  if (lensId === "surroundings") anchor = weather && place ? `${weather} and ${place}` : weather || place || event;
  else if (lensId === "emotional") anchor = event || weather || place;
  else anchor = event && (weather || place) ? `${event}, ${weather ? `in the ${weather}` : `at ${place}`}` : event || (weather && place ? `${weather} and ${place}` : weather || place);
  if (!anchor) anchor = "A Moment";
  anchor = titleCase(cap(anchor));
  if (lensId === "artistic" && tex0) return `${anchor}: A Study in ${TEXTURE_NOUN[tex0]}`;
  // A compound anchor ("The Funeral, in the Snow") is already a title
  return /,| and /.test(anchor) ? anchor : `${anchor}${ending}`;
}

/* ---------- Tags and palette ---------- */

export function composeTags(analysis) {
  const emotional = [...analysis.primaryEmotions, ...analysis.secondaryEmotions].slice(0, 4).map(x => FEEL_SHORT[x.emotion]);
  const s = analysis.profile.sensory, known = analysis.profile.sensoryKnown || Object.keys(s);
  const senses = known.filter(k => SENSE_WORDS[k] && s[k] !== undefined && Math.abs(s[k] - .5) >= .2)
    .sort((x, y) => Math.abs(s[y] - .5) - Math.abs(s[x] - .5) || x.localeCompare(y))
    .map(k => SENSE_WORDS[k][s[k] > .5 ? 1 : 0]);
  const textures = top(analysis.profile.textures, 2, .35).map(([k]) => TEXTURE_TAG[k]);
  const places = top(analysis.profile.atmospheres, 2, .4).map(([k]) => ATMOSPHERE_TAG[k]);
  const sensory = [...new Set([...senses.slice(0, 3), ...textures, ...places])].slice(0, 6);
  return { emotional, sensory };
}

export function composePalette(analysis) {
  const keys = [
    ...analysis.primaryEmotions.map(x => x.emotion),
    ...top(analysis.profile.atmospheres, 1, .35).map(([k]) => k),
    ...top(analysis.profile.textures, 2, .3).map(([k]) => k),
    ...analysis.secondaryEmotions.slice(0, 1).map(x => x.emotion),
  ];
  const seen = new Set();
  return keys.filter(k => COLORS[k] && !seen.has(COLORS[k][1]) && seen.add(COLORS[k][1])).slice(0, 5).map(k => ({ name: COLORS[k][0], hex: COLORS[k][1], from: FEEL_SHORT[k] || TEXTURE_TAG[k] || ATMOSPHERE_TAG[k] }));
}

/* ---------- Interpretation ---------- */

// Plain words for the strongest sensory readings, for prose ("warm, sweet and a little damp")
function airPhrase(analysis) {
  const { sensory } = composeTags({ ...analysis, profile: { ...analysis.profile, textures: {}, atmospheres: {} } });
  return sensory.length ? list(sensory.slice(0, 3)) : "";
}

function memoryInterpretation(a, lens) {
  const [p0, p1] = a.primaryEmotions.map(x => x.emotion);
  const company = a.social.company[0]?.label;
  const withWhom = company === "alone" ? (p0 === "solitude" || p1 === "solitude" ? "" : ", lived on your own") : company ? `, shared ${company}` : "";
  const feel = p0 ? `${FEEL[p0]}${p1 ? ` and ${FEEL[p1]}` : ""}` : "a mood that doesn't settle on one name";
  const s = [];
  s.push(a.centralEvent ? `We read this as a memory of ${a.centralEvent.label}${withWhom}, carried by ${feel}.` : `We read this as a moment${withWhom} carried by ${feel}.`);
  const around = [...a.environment.weather.map(w => w.label), ...a.environment.places.filter(p => !(a.environment.headingHome && p.label === "home")).map(p => p.label)].slice(0, 3);
  const air = airPhrase(a);
  if (a.environment.headingHome) s.push(`It happens on the way home, so it belongs to the journey rather than the arrival${air ? `, and the air we imagine around it is ${air}` : ""}.`);
  else if (around.length) s.push(`${cap(list(around))} ${verb(around, "gives", "give")} it its setting${air ? `, and the air we imagine there is ${air}` : ""}.`);
  else if (air) s.push(`You don't say where it happened, so we let the feeling set the air: ${air}.`);
  if (a.progression) s.push(`It doesn't stay still: it moves from ${FEEL_SHORT[a.progression.from] || a.progression.from} toward ${FEEL_SHORT[a.progression.to] || a.progression.to}.`);
  else if (a.contradictions.length) s.push(`It holds two things at once, ${a.contradictions[0].label}, and the perfumes are chosen to hold both.`);
  if (lens.reading) s.push(lens.reading);
  return s.join(" ");
}

function songInterpretation(a, lens, limited) {
  const [p0, p1] = a.primaryEmotions.map(x => x.emotion);
  const title = songTitle(a);
  const s = [`We hear "${title}" as ${p0 ? FEEL[p0] : "a mood that doesn't settle on one name"}${p1 ? `, edged with ${FEEL_SHORT[p1]}` : ""}.`];
  const m = Object.fromEntries(a.measured.map(x => [x.what, x]));
  if (a.measured.length) {
    const tempo = m.tempo?.sure ? `${m.tempo.value}` : "an unhurried pulse";
    const key = m.key?.sure ? ` in ${m.key.value}` : "";
    const moves = m.movement.value === "holds steady" ? "" : `, and it ${m.movement.value}`;
    s.push(`In the preview it moves at ${tempo}${key}, ${m.energy.value} with ${m["low end"].value}, and the sound is ${m.texture.value}${moves}.`);
  } else s.push(p0 ? "There's no preview to listen to, so this reading rests on the title alone." : "There's no preview to listen to and the title doesn't say much on its own, so treat these as gentle suggestions rather than a close reading.");
  if (a.contradictions.length) s.push(`There's a tension in it, ${a.contradictions[0].label}, and the picks are chosen to keep both sides.`);
  if (lens.reading) s.push(limited ? lens.limited : lens.reading);
  return s.join(" ");
}

/* ---------- Each perfume ---------- */

function factsLine(pick) {
  const p = pick.perfume, acc = pick.profile.facts.accords || [];
  return `${p.brand} lists ${list(p.notes)}.${acc.length ? ` Its accords are ${list(acc)}.` : ""} A ${p.strength} trail.`;
}

function pickInterpretation(pick, analysis, kind, ref) {
  const p = pick.perfume, ed = pick.profile.editorial, prof = analysis.profile;
  const key = `${analysis.input}|${p.id}|${pick.role}`;
  const emo = shared(prof.emotions, ed.emotions);
  const [e0, e1] = emo.length ? emo : top(ed.emotions, 2).map(([k]) => k);
  const tex = shared(prof.textures, ed.textures, 3);
  const texClaims = (cl => cl.length ? cl : claims(p, "textures", top(ed.textures, 3).map(([k]) => k)).slice(0, 1))(claims(p, "textures", tex).slice(0, 2));
  const texLine = textureSentence(texClaims);
  const named = p.notes.filter(n => (prof.notes?.[n] || prof.notes?.[n.toLowerCase()] || 0) >= .8);
  const carriersFor = (group, dim) => { const ns = notesFor(p, group, dim); return ns.length ? ns : p.notes.slice(0, 2); };
  let line;

  if (pick.role === "overall") {
    line = [
      `${p.name} is the fullest answer to ${ref}. ${texLine ? `In our reading, ${texLine}, and underneath` : "Underneath"} sits ${FEEL[e0]}${e1 ? `, with ${FEEL_SHORT[e1]} at the edges` : ""}, so the mood and the setting arrive together.`,
      `If ${ref} had a single scent, we'd reach for ${p.name}. ${texLine ? `${cap(texLine)}, and it` : "It"} settles into ${FEEL[e0]}${e1 ? `, with ${FEEL_SHORT[e1]} close behind` : ""}, which is how the whole of it reads to us.`,
    ][pickVariant(key, 2)];
  } else if (pick.role === "emotional") {
    const c = carriersFor("emotions", e0);
    line = [
      `${p.name} follows the feeling more than the facts around it. We hear ${FEEL[e0]} in its ${list(c)}${e1 ? `, and ${FEEL[e1]} beneath ${verb(c, "it", "them")}` : ""}.`,
      `For the feeling itself: to us, ${p.name}'s ${list(c)} ${verb(c, "holds", "hold")} ${FEEL[e0]}${e1 ? `, softened by ${FEEL_SHORT[e1]}` : ""}.`,
    ][pickVariant(key, 2)];
  } else if (pick.role === "atmospheric") {
    const where = shared(prof.atmospheres, ed.atmospheres, 1)[0] || top(ed.atmospheres, 1)[0]?.[0];
    const c = carriersFor("atmospheres", where);
    const others = { ...p, notes: p.notes.filter(n => !c.includes(n)) };
    const tl = textureSentence(claims(others, "textures", tex).slice(0, 2));
    line = kind === "song"
      ? `${p.name} rebuilds the space the sound makes. To us, its ${list(c)} ${verb(c, "brings", "bring")} ${PLACE[where]} to mind${tl ? `, and ${tl}` : ""}, which is the room we imagine this track playing in.`
      : `${p.name} rebuilds the surroundings. To us, its ${list(c)} ${verb(c, "brings", "bring")} ${PLACE[where]} to mind${tl ? `, and ${tl}` : ""}, so the place comes back before the feeling does.`;
  } else if (pick.role === "sonic") {
    const s = prof.sensory, ps = ed.sensory;
    const pairs = ["temperature", "brightness", "density"].filter(k => s[k] !== undefined).map(k => SENSE_WORDS[k === "density" ? "density" : k][s[k] > .5 ? 1 : 0]);
    const agree = ["temperature", "brightness", "density"].filter(k => s[k] !== undefined && Math.abs(s[k] - ps[k]) < .25).length;
    line = `${p.name} answers the sound rather than the story. The track reads ${list(pairs)} to us${texLine ? `, and ${texLine}` : ""}${agree >= 2 ? ", so the perfume sits in the same register" : ", a near register rather than an exact one"}.`;
  } else {
    const c = p.notes.slice(0, 2);
    line = kind === "song"
      ? `${p.name} follows the title's meaning, since the lyrics themselves aren't available to us. Read that way, "${songTitle(analysis)}" sits close to the character of its ${list(c)}${texLine ? `, where ${texLine}` : ""}.`
      : `${p.name} is the freer translation. Taken as one whole story rather than a set of details, ${ref} sits close to the character of its ${list(c)}${texLine ? `, where ${texLine}` : ""}${ed.nickname ? `; we think of it as ${ed.nickname}` : ""}.`;
  }
  if (named.length) line += ` The ${list(named)} you mentioned ${verb(named, "is one of its listed notes", "are among its listed notes")}.`;
  return line;
}

// Plain, honest reasons, in words rather than scores
function whySelected(pick, result, kind, lens) {
  const words = GROUP_WORDS[kind];
  const contrib = Object.entries(result.weights).filter(([, w]) => w > 0).map(([k, w]) => [k, w * (pick.sims[k] ?? 0)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const lead = contrib.slice(0, 2).map(([k]) => words[k]);
  const parts = [];
  if (pick.role === "overall") parts.push(`Ranked first of all ${result.total || "the"} perfumes once ${lens.id === "overall" ? "every part of the reading counted in balance" : `${lens.label.toLowerCase()} counted for more`}.`);
  else {
    const purpose = FACET_PURPOSE[pick.role];
    parts.push(`Chosen from the closest twenty for ${typeof purpose === "string" ? purpose : purpose[kind]}, and kept distinct from the other two.`);
  }
  if (lead.length) parts.push(`It agrees most with ${list(lead)}.`);
  const it = kind === "song" ? "the song" : "the memory";
  const good = pick.notes.filter(n => !/clash|too |much |doesn't have|you named/.test(n))
    .map(n => n.replace(/^also carries (.+)$/, (m, xs) => `carries ${list(xs.split(", "))}`)
      .replace(/^shares its (\w+) atmosphere$/, (m, k) => `shares ${it}'s sense of ${PLACE[k] || k}`));
  const MISFIT = {
    "temperature clash": `it sits at a different temperature than ${it}`, "too cheerful for a sad input": `it's brighter in mood than ${it}`,
    "too dark for a happy input": `it's darker in mood than ${it}`, "too loud for a quiet input": `it projects more than ${it}'s quiet suggests`,
    "cozy-at-home comfort the input doesn't have": `it's cozier than ${it} feels`, "much heavier than the input": `it's heavier than ${it}`,
    "much sheerer than the input": `it's sheerer than ${it}`, "much sweeter than the input": `it's sweeter than ${it}`,
  };
  const bad = pick.notes.filter(n => /clash|too |much |doesn't have/.test(n)).map(n => MISFIT[n.replace(/ \([\d.]+\)/, "")] || n);
  if (good.length) parts.push(`It also ${list(good.map(n => n.replace(/^also /, "")))}.`);
  if (bad.length) parts.push(`${bad.length > 1 ? "Two things" : "One thing"} counted against it: ${list(bad)}.`);
  return parts.join(" ");
}

// The lead pick is ranked under the chosen reading, so its label names that reading
const LEAD_NAMES = {
  emotional: "Best for the feeling", surroundings: "Best for the setting", artistic: "Best artistic match",
  lyrical: "Best for the meaning", sonic: "Best for the sound",
};

export function composeResult(kind, analysis, result) {
  const lens = getLens(kind, result.lens);
  const ref = kind === "song" ? `"${songTitle(analysis)}"` : "this memory";
  const roles = ROLE_NAMES[kind];
  return {
    title: composeTitle(kind, analysis, lens.id),
    lens: { id: lens.id, label: lens.label, limited: result.lensLimited },
    interpretation: kind === "song" ? songInterpretation(analysis, lens, result.lensLimited) : memoryInterpretation(analysis, lens),
    tags: composeTags(analysis),
    palette: composePalette(analysis),
    picks: result.picks.map(pick => ({
      id: pick.id, role: pick.role, kicker: (pick.role === "overall" && !result.lensLimited && LEAD_NAMES[lens.id]) || roles[pick.role] || "A match",
      facts: factsLine(pick),
      interpretation: pickInterpretation(pick, analysis, kind, ref),
      why: whySelected(pick, result, kind, lens),
    })),
  };
}
