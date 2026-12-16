// Checks data/fragrances.json against the schema v1 rules and the vocabulary.
//
// Errors (exit code 1): broken structure, duplicate fragrances, ids the website uses that
// are missing, values outside 0 to 1, unsupported vocabulary, contradictory fact statuses,
// draft profiles that are missing attributes, identical profiles.
// Warnings (reported, exit code 0 unless --strict): unverified or unknown facts, pending
// profiles, profiles that are almost identical, low confidence.
//
// Usage:
//   node scripts/validate-fragrances.mjs            summary
//   node scripts/validate-fragrances.mjs --verbose  list every warning
//   node scripts/validate-fragrances.mjs --strict   treat warnings as errors
import {
  PATHS, SCHEMA_VERSION, FACT_KEYS, FACT_STATUSES, PROFILE_STATUSES, readJSON, loadVocabulary,
  loadFrontendTables, groupKeys, profileVector, cosine, normalizeTitle,
} from "./lib/fragrance-lib.mjs";

const HEX = /^#[0-9a-f]{6}$/i;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const THIS_YEAR = new Date().getFullYear();
const NEAR_DUPLICATE = 0.985;

export async function validate(doc = readJSON(PATHS.output)) {
  const vocab = loadVocabulary();
  const legacy = readJSON(PATHS.legacy);
  const { shop, cards } = await loadFrontendTables();
  const errors = [], warnings = [];
  const err = (id, msg) => errors.push(`${id}: ${msg}`);
  const warn = (id, kind, msg) => warnings.push({ id, kind, msg });

  if (doc.schemaVersion !== SCHEMA_VERSION) err("file", `schemaVersion ${doc.schemaVersion}, expected ${SCHEMA_VERSION}`);
  if (doc.vocabularyVersion !== vocab.vocabularyVersion) err("file", `vocabularyVersion ${doc.vocabularyVersion}, expected ${vocab.vocabularyVersion}`);
  const list = Array.isArray(doc.fragrances) ? doc.fragrances : [];
  if (doc.count !== list.length) err("file", `count says ${doc.count} but there are ${list.length} fragrances`);

  // Ids the website already relies on must all still exist.
  const have = new Set(list.map(f => f.id));
  for (const [what, ids] of [["data/perfumes.json", legacy.map(p => p.id)], ["js/shop.js", Object.keys(shop)], ["js/profiles.js", Object.keys(cards)]]) {
    for (const id of ids) if (!have.has(id)) err(id, `used by ${what} but missing from fragrances.json`);
  }

  // Duplicates: repeated ids, or the same brand and name under two ids.
  const seenId = new Set(), seenTitle = new Map();
  for (const f of list) {
    if (seenId.has(f.id)) err(f.id, "duplicate id");
    seenId.add(f.id);
    const title = `${normalizeTitle(f.facts?.brand?.value ?? "")}|${normalizeTitle(f.facts?.name?.value ?? "")}`;
    if (seenTitle.has(title)) err(f.id, `same brand and name as ${seenTitle.get(title)}`);
    else seenTitle.set(title, f.id);
  }

  for (const f of list) checkFragrance(f, vocab, legacy, err, warn);
  checkDistinct(list, vocab, err, warn);

  return { errors, warnings, stats: stats(list) };
}

function checkFragrance(f, vocab, legacy, err, warn) {
  const id = f.id ?? "(no id)";
  if (!ID.test(id)) err(id, "id must be lowercase words joined by hyphens");
  if (f.schemaVersion !== SCHEMA_VERSION) err(id, `schemaVersion ${f.schemaVersion}`);

  // The legacy record must be carried over untouched.
  const original = legacy.find(p => p.id === id);
  if (original && JSON.stringify(original) !== JSON.stringify(f.catalog?.perfume)) err(id, "catalog.perfume differs from data/perfumes.json");

  // Facts
  const sourceIds = new Set((f.sources || []).map(s => s.id));
  for (const s of f.sources || []) {
    if (!s.id || !s.kind) err(id, "every source needs an id and a kind");
    if (s.url != null && !/^https:\/\//.test(s.url)) err(id, `source ${s.id} url must start with https://`);
  }
  for (const k of FACT_KEYS) {
    const fact = f.facts?.[k];
    if (!fact) { err(id, `missing fact ${k}`); continue; }
    if (!FACT_STATUSES.includes(fact.status)) { err(id, `fact ${k} has unsupported status "${fact.status}"`); continue; }
    if (fact.status === "unknown" && fact.value !== null) err(id, `fact ${k} is "unknown" but has a value`);
    if (fact.status !== "unknown" && fact.value === null) err(id, `fact ${k} has no value, so its status must be "unknown"`);
    for (const s of fact.sources || []) if (!sourceIds.has(s)) err(id, `fact ${k} cites missing source "${s}"`);
    if (fact.status === "verified") {
      const ok = (fact.sources || []).map(s => f.sources.find(x => x.id === s)).some(s => s?.url && s?.accessed);
      if (!ok) err(id, `fact ${k} is "verified" but cites no source with a url and an accessed date`);
    }
    if (fact.status === "unverified" || fact.status === "derived") warn(id, "unverified-fact", `${k} is ${fact.status}`);
    if (fact.status === "unknown") warn(id, "unknown-fact", `${k} is unknown`);
    if (fact.value != null) checkFactValue(id, k, fact.value, err);
  }

  // Profile
  const p = f.profile;
  if (!p) { err(id, "missing profile"); return; }
  if (!PROFILE_STATUSES.includes(p.status)) err(id, `profile status "${p.status}" is not supported`);
  const pending = p.status === "pending";
  let nulls = 0;
  for (const g of vocab.requiredGroups) {
    const group = p[g];
    if (!group || typeof group !== "object") { err(id, `profile is missing the ${g} group`); continue; }
    const keys = groupKeys(vocab, g);
    for (const k of Object.keys(group)) if (!keys.includes(k)) err(id, `unsupported vocabulary ${g}.${k}`);
    for (const k of keys) {
      if (!(k in group)) { err(id, `profile is missing ${g}.${k}`); continue; }
      const v = group[k];
      if (v === null) { nulls++; continue; }
      if (typeof v !== "number" || Number.isNaN(v) || v < 0 || v > 1) err(id, `${g}.${k} must be a number from 0 to 1 or null, got ${JSON.stringify(v)}`);
      else if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-9) err(id, `${g}.${k} has more than 2 decimals`);
      if (pending) err(id, `pending profile has a value for ${g}.${k}; pending profiles must be all null`);
    }
  }
  if (pending) { warn(id, "pending-profile", "not profiled yet"); return; }

  if (nulls) err(id, `incomplete profile: ${nulls} attribute(s) are null`);
  if (typeof p.confidence !== "number" || p.confidence < 0 || p.confidence > 1) err(id, "profile confidence must be a number from 0 to 1");
  else if (p.confidence < 0.4) warn(id, "low-confidence", `profile confidence is ${p.confidence}`);
  if (typeof p.semanticDescription !== "string" || p.semanticDescription.trim().length < 40) err(id, "profile needs a semanticDescription of at least 40 characters");
  if (p.palette != null && (!Array.isArray(p.palette) || !p.palette.every(c => HEX.test(c)) || p.palette.length > 6)) err(id, "palette must be null or up to 6 #rrggbb colors");
  const pv = p.provenance;
  if (!pv || !pv.method || !pv.author || !pv.createdAt || !Array.isArray(pv.basis) || !pv.vocabularyVersion) err(id, "provenance needs method, author, createdAt, basis and vocabularyVersion");
  if ((p.status === "reviewed" || p.status === "approved") && !pv?.reviewedBy) err(id, `a ${p.status} profile needs provenance.reviewedBy`);
  for (const text of [p.semanticDescription, f.facts?.officialDescription?.value]) {
    if (typeof text === "string" && new RegExp(String.fromCharCode(0x2014)).test(text)) err(id, "text contains an em dash (house style)");
  }
  // A profile where every group is flat zero was almost certainly not really evaluated.
  for (const g of vocab.requiredGroups.filter(g => vocab.groups[g].kind === "intensity")) {
    if (Object.values(p[g] || {}).every(v => v === 0)) warn(id, "empty-group", `every ${g} attribute is 0`);
  }
}

function checkFactValue(id, k, v, err) {
  const str = x => typeof x === "string" && x.trim().length > 0;
  switch (k) {
    case "releaseYear":
      if (!Number.isInteger(v) || v < 1800 || v > THIS_YEAR + 1) err(id, `releaseYear ${v} is not a plausible year`);
      break;
    case "perfumers": case "accords":
      if (!Array.isArray(v) || !v.length || !v.every(str)) err(id, `${k} must be a non-empty list of names`);
      break;
    case "notes": {
      const ok = Array.isArray(v) ? v.every(str) : v && typeof v === "object" && ["top", "heart", "base"].every(t => Array.isArray(v[t] ?? []) && (v[t] ?? []).every(str));
      if (!ok) err(id, "notes must be a list of strings, or an object with top, heart and base lists");
      break;
    }
    case "productUrl": case "productImage":
      if (!/^https:\/\//.test(v)) err(id, `${k} must start with https://`);
      break;
    default:
      if (!str(v)) err(id, `${k} must be a non-empty string`);
  }
}

// Profiles must tell fragrances apart, even inside one family or one brand.
function checkDistinct(list, vocab, err, warn) {
  const done = list.filter(f => f.profile && f.profile.status !== "pending");
  const vecs = done.map(f => profileVector(vocab, f.profile));
  for (let i = 0; i < done.length; i++) {
    for (let j = i + 1; j < done.length; j++) {
      if (JSON.stringify(vecs[i]) === JSON.stringify(vecs[j])) { err(done[i].id, `profile is identical to ${done[j].id}`); continue; }
      const sim = cosine(vecs[i], vecs[j]);
      if (sim >= NEAR_DUPLICATE) warn(done[i].id, "near-duplicate", `profile is ${(sim * 100).toFixed(1)}% similar to ${done[j].id}`);
    }
  }
}

function stats(list) {
  const count = (fn) => list.filter(fn).length;
  const factCounts = Object.fromEntries(FACT_KEYS.map(k => [k, Object.fromEntries(FACT_STATUSES.map(s => [s, count(f => f.facts?.[k]?.status === s)]))]));
  return {
    fragrances: list.length,
    profiles: Object.fromEntries(PROFILE_STATUSES.map(s => [s, count(f => f.profile?.status === s)])),
    facts: factCounts,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const verbose = process.argv.includes("--verbose");
  const strict = process.argv.includes("--strict");
  const { errors, warnings, stats: s } = await validate();

  console.log(`Fragrances: ${s.fragrances}`);
  console.log(`Profiles: ${Object.entries(s.profiles).map(([k, v]) => `${v} ${k}`).join(", ")}`);
  console.log("Facts (verified / derived / unverified / unknown):");
  for (const [k, c] of Object.entries(s.facts)) console.log(`  ${k.padEnd(20)} ${c.verified} / ${c.derived} / ${c.unverified} / ${c.unknown}`);

  const byKind = warnings.reduce((m, w) => ((m[w.kind] ??= []).push(w), m), {});
  console.log(`\nWarnings: ${warnings.length}`);
  for (const [kind, ws] of Object.entries(byKind)) {
    console.log(`  ${kind}: ${ws.length}`);
    if (verbose || ["near-duplicate", "low-confidence", "empty-group"].includes(kind)) ws.forEach(w => console.log(`    ${w.id}: ${w.msg}`));
  }
  console.log(`\nErrors: ${errors.length}`);
  errors.forEach(e => console.log(`  ${e}`));
  process.exit(errors.length || (strict && warnings.length) ? 1 : 0);
}
