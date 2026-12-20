// Who a perfume is: normalized brand and name, concentration, stable ids, and duplicate
// detection against the catalog. See docs/ADDING-FRAGRANCES.md, "Ids and duplicates".

// Other spellings of brands, after normalization (lower case, no accents or punctuation).
// Add a line when a brand turns up under a new name.
export const BRAND_ALIASES = {
  "ysl": "yves saint laurent", "saint laurent": "yves saint laurent", "ysl beauty": "yves saint laurent",
  "mfk": "maison francis kurkdjian", "francis kurkdjian": "maison francis kurkdjian",
  "replica": "maison margiela", "maison margiela replica": "maison margiela", "margiela": "maison margiela",
  "d and g": "dolce and gabbana", "dg": "dolce and gabbana",
  "cdg": "comme des garcons", "comme des garcons parfums": "comme des garcons",
  "by kilian": "kilian", "kilian paris": "kilian",
  "editions de parfums frederic malle": "frederic malle", "frederic malle editions de parfums": "frederic malle",
  "eldo": "etat libre d orange", "etat libre": "etat libre d orange",
  "pdm": "parfums de marly", "lancome paris": "lancome", "armani": "giorgio armani", "armani beauty": "giorgio armani",
  "jpg": "jean paul gaultier", "ck": "calvin klein", "vs": "victoria s secret", "victorias secret": "victoria s secret",
  "penhaligon s": "penhaligons", "d s and durga": "ds and durga", "d s durga": "ds and durga",
  "bdk": "bdk parfums", "jo malone": "jo malone london", "nest": "nest new york",
};

// Words that only say what kind of company a brand is.
const BRAND_NOISE = /\b(paris|london|new york|parfums?|perfumes?|fragrances?|beauty)$/;

export const CONCENTRATIONS = [
  { key: "extrait", label: "Extrait de Parfum", re: /\b(extrait( de parfum)?|pure parfum)\b/ },
  { key: "edp", label: "Eau de Parfum", re: /\b(eau de parfum|edp)\b/ },
  { key: "edt", label: "Eau de Toilette", re: /\b(eau de toilette|edt)\b/ },
  { key: "edc", label: "Eau de Cologne", re: /\b(eau de cologne|edc|cologne)\b/ },
  { key: "mist", label: "Perfume Mist", re: /\b((perfume|parfum|body|hair) mist)\b/ },
  { key: "parfum", label: "Parfum", re: /\b(le parfum|parfum)\b/ },
];

const fold = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/n°\s*/g, "no ").replace(/\bno\.\s*/g, "no ").replace(/[’'`]/g, "").replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, " ").trim();

export function normBrand(brand) {
  let b = fold(brand).replace(/^the /, "");
  b = BRAND_ALIASES[b] ?? b;
  const stripped = b.replace(BRAND_NOISE, "").trim();
  b = stripped || b;
  return BRAND_ALIASES[b] ?? b;
}

// The concentration named in a title or a concentration fact, as { key, label }, or null.
export function concentrationOf(...texts) {
  for (const t of texts) {
    const f = fold(t);
    const c = CONCENTRATIONS.find(c => c.re.test(f));
    if (c) return c;
  }
  return null;
}

// The name with its brand and concentration words removed: "YSL Libre Eau de Parfum" -> "libre".
export function normName(name, brand = "") {
  let n = fold(name);
  for (const c of CONCENTRATIONS) n = n.replace(new RegExp(c.re.source, "g"), " ");
  const nb = fold(brand), b = normBrand(brand);
  for (const w of [nb, b]) if (w && n.startsWith(`${w} `)) n = n.slice(w.length + 1);
  return n.replace(/\s+/g, " ").trim();
}

const slug = s => fold(s).replace(/\s+/g, "-");

// Dice coefficient on letter pairs: 1 for the same string, near 0 for unrelated ones.
export function similarity(a, b) {
  if (a === b) return 1;
  const pairs = s => { const out = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); out.set(p, (out.get(p) || 0) + 1); } return out; };
  const pa = pairs(a.replace(/ /g, "")), pb = pairs(b.replace(/ /g, ""));
  let hits = 0, total = 0;
  for (const [p, n] of pa) { hits += Math.min(n, pb.get(p) || 0); total += n; }
  for (const n of pb.values()) total += n;
  return total ? (2 * hits) / total : 0;
}

// What identifies a record or an intake entry.
export function identityOf(x) {
  const brand = x.facts?.brand?.value ?? x.listing?.brand ?? x.request?.brand ?? "";
  const name = x.facts?.name?.value ?? x.listing?.name ?? x.request?.name ?? "";
  const conc = concentrationOf(x.facts?.concentration?.value, name, x.listing?.name);
  return { id: x.id ?? null, brand, name, b: normBrand(brand), n: normName(name, brand), conc: conc?.key ?? null, aliases: (x.aliases || []).map(a => normName(a, brand)) };
}

// The id prefix a brand already uses in the catalog (the most common one), or a new slug.
export function brandPrefix(brand, records) {
  const b = normBrand(brand);
  const counts = new Map();
  for (const r of records) {
    if (identityOf(r).b !== b) continue;
    const p = brandPrefixOfId(r.id, r);
    counts.set(p, (counts.get(p) || 0) + 1);
  }
  if (counts.size) return [...counts].sort((x, y) => y[1] - x[1])[0][0];
  return slug(b);
}
// An existing id minus its name part: "ysl-black-opium" with name "Black Opium" -> "ysl".
function brandPrefixOfId(id, r) {
  const tail = slug(normName(r.listing?.name ?? "", r.listing?.brand ?? ""));
  return tail && id.endsWith(`-${tail}`) ? id.slice(0, -tail.length - 1) : id.split("-")[0];
}

// Proposed id: <brand prefix>-<name>, plus -<concentration> only when the same perfume
// exists in another concentration. Ids never change once a record exists.
export function proposeId(entry, records) {
  const me = identityOf(entry);
  const prefix = brandPrefix(me.brand, records);
  let name = slug(me.n) || "unnamed";
  if (name.startsWith(`${prefix}-`)) name = name.slice(prefix.length + 1);
  const base = name === prefix ? prefix : `${prefix}-${name}`;
  const sibling = records.some(r => { const o = identityOf(r); return o.b === me.b && o.n === me.n && o.conc && o.conc !== me.conc; });
  return sibling && me.conc ? `${base}-${me.conc}` : base;
}

export const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Compares one candidate with the catalog (and with earlier entries of its batch).
// Returns findings: { level: "duplicate" | "review", with, reason }.
//   duplicate: the same perfume is already there; the entry is skipped.
//   conflict:  the id is taken by a different perfume; the entry needs another id.
//   review:    probably a different perfume, but a person must confirm it by listing the
//              id in the entry's notDuplicateOf.
export function findDuplicates(entry, others) {
  const me = identityOf(entry);
  const out = [];
  for (const r of others) {
    const o = identityOf(r);
    const sameBrand = o.b === me.b;
    const names = [o.n, ...o.aliases], mine = [me.n, ...me.aliases];
    const sameName = names.some(n => mine.includes(n));
    if (sameBrand && sameName) {
      if (me.conc && o.conc && me.conc !== o.conc) out.push({ level: "review", with: r.id, reason: `same perfume in another concentration (${o.conc} vs ${me.conc})` });
      else out.push({ level: "duplicate", with: r.id, reason: "same brand, name and concentration" });
      continue;
    }
    if (r.id && r.id === entry.id) { out.push({ level: "conflict", with: r.id, reason: "this id already belongs to a different perfume; choose another" }); continue; }
    const nameSim = Math.max(...names.flatMap(n => mine.map(m => similarity(n, m))));
    const contains = names.some(n => mine.some(m => n && m && (n.startsWith(`${m} `) || m.startsWith(`${n} `))));
    if (sameBrand && contains) out.push({ level: "review", with: r.id, reason: "possible flanker (one name extends the other)" });
    else if (sameBrand && nameSim >= .85) out.push({ level: "review", with: r.id, reason: `name spelled almost the same (${nameSim.toFixed(2)})` });
    else if (!sameBrand && sameName && similarity(o.b, me.b) >= .75) out.push({ level: "review", with: r.id, reason: `same name, brand spelled differently ("${o.brand}" vs "${me.brand}")` });
  }
  return out;
}
