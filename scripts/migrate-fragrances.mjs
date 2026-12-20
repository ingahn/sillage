// Builds data/fragrances.json (schema v1) from the per-perfume records in data/catalog/.
//
//   node scripts/migrate-fragrances.mjs           write data/fragrances.json
//   node scripts/migrate-fragrances.mjs --check   fail if it is out of date
//
// Each record already holds its facts, sources, website entries and profile. This step
// checks the profile against the vocabulary, expands it to every attribute, and adds the
// verification summary. Usually run through `npm run catalog:build`, which also rebuilds
// the website tables and the embeddings. Never edit data/fragrances.json by hand.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { relative } from "node:path";
import {
  PATHS, ROOT, SCHEMA_VERSION, FACT_KEYS, loadVocabulary, loadRecords, groupKeys, stringify,
} from "./lib/fragrance-lib.mjs";

const unknownFact = () => ({ value: null, status: "unknown", sources: [] });
const pendingGroup = (vocab, g) => Object.fromEntries(groupKeys(vocab, g).map(k => [k, null]));

export function pendingProfile(vocab) {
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

export function expandProfile(vocab, src, where, errors) {
  if (!src) return pendingProfile(vocab);
  const out = { status: src.status ?? "draft", confidence: src.confidence ?? null };
  for (const g of vocab.requiredGroups) out[g] = expandGroup(vocab, g, src[g], `${where} ${g}`, errors);
  out.semanticDescription = src.semanticDescription ?? null;
  out.palette = src.palette ?? null;
  const pv = src.provenance || {};
  out.provenance = {
    method: pv.method ?? null,
    author: pv.author ?? null,
    batch: pv.batch ?? null,
    createdAt: pv.createdAt ?? null,
    basis: pv.basis ?? [],
    reviewedBy: pv.reviewedBy ?? null,
    reviewedAt: pv.reviewedAt ?? null,
    vocabularyVersion: pv.vocabularyVersion ?? null,
  };
  if (out.provenance.vocabularyVersion !== vocab.vocabularyVersion) {
    errors.push(`${where}: profile written for vocabulary ${out.provenance.vocabularyVersion}, current is ${vocab.vocabularyVersion}`);
  }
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

// records: data/catalog records in list order. Returns { doc, text, errors }.
export function migrate(records = loadRecords(), vocab = loadVocabulary()) {
  const errors = [];
  const fragrances = records.map(rec => {
    const where = `data/catalog/${rec.id}.json`;
    for (const k of Object.keys(rec.facts || {})) if (!FACT_KEYS.includes(k)) errors.push(`${where}: unknown fact "${k}"`);
    const facts = Object.fromEntries(FACT_KEYS.map(k => {
      const f = rec.facts?.[k];
      if (!f) return [k, unknownFact()];
      return [k, { value: f.value ?? null, status: f.status ?? (f.value == null ? "unknown" : "unverified"), sources: f.sources ?? [], ...(f.note ? { note: f.note } : {}) }];
    }));
    return {
      schemaVersion: SCHEMA_VERSION,
      id: rec.id,
      facts,
      sources: (rec.sources || []).map(s => ({ id: s.id, kind: s.kind, url: s.url ?? null, title: s.title ?? null, accessed: s.accessed ?? null })),
      verification: verificationSummary(facts),
      catalog: { perfume: { id: rec.id, ...rec.listing }, shop: rec.shop ?? null, card: rec.card ?? null },
      profile: expandProfile(vocab, rec.profile, where, errors),
    };
  });

  const doc = {
    schemaVersion: SCHEMA_VERSION,
    vocabularyVersion: vocab.vocabularyVersion,
    generatedBy: "scripts/migrate-fragrances.mjs",
    inputs: ["data/catalog/*.json", relative(ROOT, PATHS.vocabulary)],
    count: fragrances.length,
    fragrances,
  };
  return { doc, text: stringify(doc) + "\n", errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { doc, text, errors } = migrate();
  if (errors.length) {
    console.error(`Migration failed with ${errors.length} error(s):\n  ${errors.join("\n  ")}`);
    process.exit(1);
  }
  const out = relative(ROOT, PATHS.output);
  if (process.argv.includes("--check")) {
    const current = existsSync(PATHS.output) ? readFileSync(PATHS.output, "utf8") : "";
    if (current !== text) { console.error(`${out} is out of date. Run: npm run catalog:build`); process.exit(1); }
    console.log(`${out} is up to date (${doc.count} fragrances).`);
  } else {
    writeFileSync(PATHS.output, text);
    const profiled = doc.fragrances.filter(f => f.profile.status !== "pending").length;
    console.log(`Wrote ${out}: ${doc.count} fragrances, ${profiled} profiled, ${doc.count - profiled} pending.`);
  }
}
