// Builds data/fragrances.json (schema v1) from the existing catalog without changing it.
//
// Inputs (read only):
//   data/perfumes.json      the legacy catalog the website imports today
//   js/shop.js              official product page, product photo and photo crop per id
//   js/profiles.js          results-card nickname and "smells like" line per id
//   data/vocabulary.v1.json the attribute vocabulary
//   data/enrichment/*.json  hand-written profiles and fact checks, merged in file name order
//
// Usage:
//   node scripts/migrate-fragrances.mjs          write data/fragrances.json
//   node scripts/migrate-fragrances.mjs --check  exit 1 if the file is out of date
//
// The output is fully generated. Edit the inputs, never data/fragrances.json itself.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { relative } from "node:path";
import {
  PATHS, ROOT, SCHEMA_VERSION, FACT_KEYS, readJSON, loadVocabulary, loadFrontendTables,
  loadEnrichment, groupKeys, stringify,
} from "./lib/fragrance-lib.mjs";

const CONCENTRATIONS = [
  [/\bextrait de parfum\b/i, "Extrait de Parfum"],
  [/\beau de parfum\b/i, "Eau de Parfum"],
  [/\beau de toilette\b/i, "Eau de Toilette"],
  [/\beau de cologne\b/i, "Eau de Cologne"],
  [/\b(perfume|parfum|body) mist\b/i, "Perfume Mist"],
];

const LEGACY_SOURCE = { id: "legacy-catalog", kind: "legacy-catalog", url: null, title: "Sillage catalog before schema v1 (data/perfumes.json, js/shop.js)", accessed: null };

const fact = (value, status, sources = [], note) => {
  const f = { value: value ?? null, status: value == null ? "unknown" : status, sources: value == null ? [] : sources };
  if (note && value != null) f.note = note;
  return f;
};

function baseFacts(p, shop) {
  const conc = CONCENTRATIONS.find(([re]) => re.test(p.name));
  return {
    brand: fact(p.brand, "unverified", ["legacy-catalog"]),
    name: fact(p.name, "unverified", ["legacy-catalog"]),
    concentration: fact(conc?.[1], "derived", ["legacy-catalog"], "Read from the product title."),
    releaseYear: fact(null),
    perfumers: fact(null),
    notes: fact(p.notes, "unverified", ["legacy-catalog"], "Catalog note list. Not yet matched to the brand's official note pyramid."),
    accords: fact(null),
    officialDescription: fact(null),
    productImage: fact(shop?.img, "unverified", ["legacy-catalog"]),
    productUrl: fact(shop?.url, "unverified", ["legacy-catalog"]),
  };
}

function baseSources(shop) {
  const out = [LEGACY_SOURCE];
  if (shop?.url) out.push({ id: "official-page", kind: "official-product-page", url: shop.url, title: null, accessed: null });
  return out;
}

const pendingGroup = (vocab, g) => Object.fromEntries(groupKeys(vocab, g).map(k => [k, null]));

function pendingProfile(vocab) {
  const out = { status: "pending", confidence: null };
  for (const g of vocab.requiredGroups) out[g] = pendingGroup(vocab, g);
  return { ...out, semanticDescription: null, palette: null, provenance: null };
}

// An evaluated group lists the attributes that are present. Anything it leaves out was
// considered and found absent, so it becomes 0. A group set to null stays unevaluated.
// Required spectrums must be written out explicitly.
function expandGroup(vocab, g, src, where, errors) {
  if (src === null || src === undefined) return pendingGroup(vocab, g);
  const keys = groupKeys(vocab, g);
  for (const k of Object.keys(src)) if (!keys.includes(k)) errors.push(`${where}: "${k}" is not in the ${g} vocabulary`);
  const attrs = vocab.groups[g].attributes;
  return Object.fromEntries(keys.map(k => {
    if (k in src) return [k, src[k]];
    if (attrs[k].required) { errors.push(`${where}: required ${g}.${k} must be given explicitly`); return [k, null]; }
    return [k, vocab.groups[g].kind === "spectrum" ? null : 0];
  }));
}

function buildProfile(vocab, src, batch, where, errors) {
  const out = { status: src.status ?? "draft", confidence: src.confidence ?? null };
  for (const g of vocab.requiredGroups) out[g] = expandGroup(vocab, g, src[g], `${where} ${g}`, errors);
  out.semanticDescription = src.semanticDescription ?? null;
  out.palette = src.palette ?? null;
  out.provenance = {
    method: src.method ?? batch.method,
    author: src.author ?? batch.author,
    batch: batch.batch,
    createdAt: src.createdAt ?? batch.createdAt,
    basis: src.basis ?? batch.basis ?? [],
    reviewedBy: src.reviewedBy ?? null,
    reviewedAt: src.reviewedAt ?? null,
    vocabularyVersion: batch.vocabularyVersion,
  };
  return out;
}

function verificationSummary(facts) {
  const by = s => FACT_KEYS.filter(k => facts[k].status === s);
  const verified = by("verified");
  const recorded = FACT_KEYS.filter(k => facts[k].status !== "unknown");
  return {
    status: verified.length === 0 ? "unverified" : verified.length === recorded.length && by("unknown").length === 0 ? "verified" : "partial",
    verifiedFacts: verified,
    unverifiedFacts: [...by("unverified"), ...by("derived")],
    unknownFacts: by("unknown"),
  };
}

export async function migrate() {
  const vocab = loadVocabulary();
  const legacy = readJSON(PATHS.legacy);
  const { shop, cards } = await loadFrontendTables();
  const errors = [];
  const ids = new Set(legacy.map(p => p.id));

  const records = new Map(legacy.map(p => [p.id, {
    schemaVersion: SCHEMA_VERSION,
    id: p.id,
    facts: baseFacts(p, shop[p.id]),
    sources: baseSources(shop[p.id]),
    verification: null,
    catalog: { perfume: p, shop: shop[p.id] ?? null, card: cards[p.id] ?? null },
    profile: pendingProfile(vocab),
  }]));

  const enrichmentFiles = loadEnrichment();
  for (const { file, data: batch } of enrichmentFiles) {
    if (batch.vocabularyVersion !== vocab.vocabularyVersion) errors.push(`${file}: written for vocabulary ${batch.vocabularyVersion}, current is ${vocab.vocabularyVersion}`);
    for (const [id, entry] of Object.entries(batch.fragrances || {})) {
      const where = `${file} ${id}`;
      const rec = records.get(id);
      if (!rec) { errors.push(`${where}: no fragrance with this id in data/perfumes.json`); continue; }
      // Sources first, so facts can cite them. A source with the same id replaces the old one.
      for (const [sid, s] of Object.entries({ ...(batch.sources || {}), ...(entry.sources || {}) })) {
        const usedHere = Object.values(entry.facts || {}).some(f => (f.sources || []).includes(sid)) || entry.sources?.[sid];
        if (!usedHere) continue;
        const i = rec.sources.findIndex(x => x.id === sid);
        const src = { id: sid, kind: s.kind, url: s.url ?? null, title: s.title ?? null, accessed: s.accessed ?? null };
        if (i >= 0) rec.sources[i] = src; else rec.sources.push(src);
      }
      for (const [k, f] of Object.entries(entry.facts || {})) {
        if (!FACT_KEYS.includes(k)) { errors.push(`${where}: unknown fact "${k}"`); continue; }
        rec.facts[k] = { value: f.value ?? null, status: f.status ?? (f.value == null ? "unknown" : "unverified"), sources: f.sources ?? [], ...(f.note ? { note: f.note } : {}) };
      }
      if (entry.profile) rec.profile = buildProfile(vocab, entry.profile, batch, where, errors);
    }
  }

  for (const rec of records.values()) rec.verification = verificationSummary(rec.facts);

  const doc = {
    schemaVersion: SCHEMA_VERSION,
    vocabularyVersion: vocab.vocabularyVersion,
    generatedBy: "scripts/migrate-fragrances.mjs",
    inputs: [PATHS.legacy, PATHS.shop, PATHS.cards, PATHS.vocabulary, ...enrichmentFiles.map(e => `${PATHS.enrichmentDir}/${e.file}`)].map(p => relative(ROOT, p)),
    count: records.size,
    fragrances: [...records.values()],
  };
  if (doc.fragrances.length !== ids.size) errors.push("fragrance count does not match the legacy catalog");
  return { doc, text: stringify(doc) + "\n", errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { doc, text, errors } = await migrate();
  if (errors.length) {
    console.error(`Migration failed with ${errors.length} error(s):\n  ${errors.join("\n  ")}`);
    process.exit(1);
  }
  const out = relative(ROOT, PATHS.output);
  if (process.argv.includes("--check")) {
    const current = existsSync(PATHS.output) ? readFileSync(PATHS.output, "utf8") : "";
    if (current !== text) { console.error(`${out} is out of date. Run: node scripts/migrate-fragrances.mjs`); process.exit(1); }
    console.log(`${out} is up to date (${doc.count} fragrances).`);
  } else {
    writeFileSync(PATHS.output, text);
    const profiled = doc.fragrances.filter(f => f.profile.status !== "pending").length;
    console.log(`Wrote ${out}: ${doc.count} fragrances, ${profiled} profiled, ${doc.count - profiled} pending.`);
  }
}
