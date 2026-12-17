// Validates the experiential fragrance profiles (experimental/v2/data/fragrance-profiles.json)
// against the experiential vocabulary (experimental/v2/data/scent-vocabulary.json), the catalog
// (data/perfumes.json) and the fact database (data/fragrances.json).
//
//   node experimental/v2/scripts/validate-profiles.mjs                 check, print errors and a summary
//   node experimental/v2/scripts/validate-profiles.mjs --verbose       also print every warning and the closest pairs
//   node experimental/v2/scripts/validate-profiles.mjs --strict        warnings fail too
//   node experimental/v2/scripts/validate-profiles.mjs --sync-facts copy the catalogFacts block of every profile from
//                                                      data/fragrances.json, then check
//
// Exit code 1 when there are errors (or warnings with --strict).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, PATHS, readJSON, cosine } from "../../../scripts/lib/fragrance-lib.mjs";

export const PROFILE_PATHS = {
  profiles: join(ROOT, "experimental", "v2", "data", "fragrance-profiles.json"),
  vocabulary: join(ROOT, "experimental", "v2", "data", "scent-vocabulary.json"),
};
export const SCHEMA_VERSION = "1.0.0";
export const STATUSES = ["pending", "draft", "reviewed", "approved"];
export const SEMANTIC_FIELDS = ["summary", "emotionalIdentity", "sensoryTexture", "atmosphere", "artisticAssociations"];
const CATALOG_FACTS = ["brand", "name", "concentration", "notes", "productUrl"];
const COMPLETENESS_MIN = 0.9;     // a non-pending profile below this share of rated attributes is an error
const NEAR_DUPLICATE = 0.985;     // cosine at or above this is a warning
const LOW_CONFIDENCE = 0.4;
const EM_DASH = /\u2014/;

const isNum = x => typeof x === "number" && Number.isFinite(x);
const isDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const twoDecimals = x => Math.abs(Math.round(x * 100) - x * 100) < 1e-9;

export const groupKeys = (vocab, g) => Object.keys(vocab.groups[g].attributes);
export function vectorOf(vocab, interp) {
  return vocab.requiredGroups.flatMap(g => groupKeys(vocab, g).map(k => interp?.[g]?.[k] ?? null));
}

// JSON.parse silently keeps the last of two equal keys. This scanner reports them.
export function duplicateKeys(text) {
  const found = [];
  let i = 0;
  const ws = () => { while (/\s/.test(text[i])) i++; };
  const str = () => { const s = i; i++; while (text[i] !== '"') { if (text[i] === "\\") i++; i++; } i++; return JSON.parse(text.slice(s, i)); };
  const value = path => {
    ws();
    if (text[i] === "{") {
      i++; const seen = new Set(); ws();
      if (text[i] === "}") { i++; return; }
      for (;;) {
        ws(); const key = str(); ws(); i++; // colon
        if (seen.has(key)) found.push(`${path}${path ? "." : ""}${key}`);
        seen.add(key);
        value(`${path}${path ? "." : ""}${key}`); ws();
        if (text[i++] === "}") return;
      }
    }
    if (text[i] === "[") {
      i++; ws();
      if (text[i] === "]") { i++; return; }
      for (let n = 0; ; n++) { value(`${path}[${n}]`); ws(); if (text[i++] === "]") return; }
    }
    if (text[i] === '"') { str(); return; }
    while (i < text.length && !/[,\]}\s]/.test(text[i])) i++;
  };
  value("");
  return found;
}

// Every string in a value, with its path, for the em dash check.
function* strings(v, path = "") {
  if (typeof v === "string") yield [path, v];
  else if (Array.isArray(v)) for (let n = 0; n < v.length; n++) yield* strings(v[n], `${path}[${n}]`);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) yield* strings(x, path ? `${path}.${k}` : k);
}

// The catalogFacts block a profile must carry: a mirror of data/fragrances.json.
export function catalogFactsFor(record) {
  const out = { source: "data/fragrances.json", verification: record.verification.status };
  for (const k of CATALOG_FACTS) {
    const f = record.facts[k];
    out[k] = { value: f.value, status: f.status, sources: f.sources };
    if (f.note) out[k].note = f.note;
  }
  out.verifiedFacts = record.verification.verifiedFacts;
  out.unknownFacts = record.verification.unknownFacts;
  return out;
}

export function loadInputs() {
  const text = readFileSync(PROFILE_PATHS.profiles, "utf8");
  return {
    text,
    doc: JSON.parse(text),
    vocab: readJSON(PROFILE_PATHS.vocabulary),
    perfumes: readJSON(PATHS.legacy),
    facts: readJSON(PATHS.output),
  };
}

function checkVocabulary(vocab, err) {
  if (!Array.isArray(vocab.requiredGroups) || !vocab.requiredGroups.length) err("vocabulary: requiredGroups is missing");
  for (const g of vocab.requiredGroups || []) {
    const group = vocab.groups?.[g];
    if (!group) { err(`vocabulary: group "${g}" is required but not defined`); continue; }
    if (!group.label || !group.description) err(`vocabulary: group "${g}" needs a label and a description`);
    const keys = Object.keys(group.attributes || {});
    if (!keys.length) err(`vocabulary: group "${g}" has no attributes`);
    for (const k of keys) {
      if (!/^[a-z]+(-[a-z]+)*$/.test(k)) err(`vocabulary: ${g}.${k} is not a lowercase, hyphenated key`);
      const a = group.attributes[k];
      if (!a?.label || !a?.definition) err(`vocabulary: ${g}.${k} needs a label and a definition`);
    }
  }
  for (const [path, s] of strings(vocab)) if (EM_DASH.test(s)) err(`vocabulary: em dash in ${path}`);
}

export function validateProfiles({ text = null, doc, vocab, perfumes, facts }) {
  const errors = [], warnings = [], info = [];
  const err = m => errors.push(m), warn = m => warnings.push(m);

  if (text) for (const k of duplicateKeys(text)) err(`duplicate key ${k}`);
  checkVocabulary(vocab, err);

  if (doc.schemaVersion !== SCHEMA_VERSION) err(`schemaVersion is ${doc.schemaVersion}, expected ${SCHEMA_VERSION}`);
  if (doc.vocabularyVersion !== vocab.vocabularyVersion) err(`vocabularyVersion ${doc.vocabularyVersion} does not match experimental/v2/data/scent-vocabulary.json (${vocab.vocabularyVersion})`);
  // v2 stays experimental until the migration plan in experimental/v2/README.md is carried out
  if (doc.status !== "experimental") err(`profiles status is "${doc.status}", expected "experimental"`);
  if (vocab.status !== "experimental") err(`vocabulary status is "${vocab.status}", expected "experimental"`);
  for (const [path, s] of strings(doc)) if (EM_DASH.test(s)) err(`em dash in ${path}`);

  const catalog = new Map(perfumes.map(p => [p.id, p]));
  const records = new Map(facts.fragrances.map(f => [f.id, f]));
  const profiles = doc.profiles && typeof doc.profiles === "object" ? doc.profiles : {};
  if (!doc.profiles) err("profiles object is missing");
  const batches = doc.batches || {};
  const groups = vocab.requiredGroups || [];
  const seenTitles = new Map();
  const vectors = [];

  for (const [batch, b] of Object.entries(batches)) {
    if (!isDate(b.createdAt)) err(`batch ${batch}: createdAt must be YYYY-MM-DD`);
    for (const id of b.ids || []) if (!profiles[id]) err(`batch ${batch} lists ${id}, which has no profile`);
    if (new Set(b.ids).size !== (b.ids || []).length) err(`batch ${batch} lists an id twice`);
  }

  for (const [key, p] of Object.entries(profiles)) {
    const at = `${key}:`;
    const perfume = catalog.get(key);
    if (!perfume) { err(`${at} not an id in data/perfumes.json`); continue; }
    if (p.id !== key) err(`${at} id field is "${p.id}", expected "${key}"`);
    if (p.name !== perfume.name) err(`${at} name "${p.name}" does not match the catalog ("${perfume.name}")`);
    if (p.brand !== perfume.brand) err(`${at} brand "${p.brand}" does not match the catalog ("${perfume.brand}")`);
    const title = `${perfume.brand}|${perfume.name}`.toLowerCase();
    if (seenTitles.has(title)) err(`${at} same brand and name as ${seenTitles.get(title)}`);
    seenTitles.set(title, key);
    if (!STATUSES.includes(p.status)) { err(`${at} status "${p.status}" is not one of ${STATUSES.join(", ")}`); continue; }

    // Catalog facts: a mirror of data/fragrances.json, never edited here. Most are unverified,
    // so nothing here may be shown as official brand information.
    const record = records.get(key);
    if (!record) err(`${at} missing from data/fragrances.json`);
    else if (JSON.stringify(p.catalogFacts) !== JSON.stringify(catalogFactsFor(record))) {
      err(`${at} catalogFacts block does not match data/fragrances.json (run: node experimental/v2/scripts/validate-profiles.mjs --sync-facts)`);
    }

    // Interpretation: every group, every attribute, values in range
    const interp = p.interpretation || {};
    if (!p.interpretation) err(`${at} interpretation is missing`);
    for (const g of Object.keys(interp)) {
      if (!["semantic", "distinctFrom", ...groups].includes(g)) err(`${at} unknown interpretation field "${g}"`);
    }
    let rated = 0, total = 0;
    const nullAttrs = [];
    for (const g of groups) {
      const vals = interp[g];
      if (!vals || typeof vals !== "object") { err(`${at} ${g} group is missing`); continue; }
      const keys = groupKeys(vocab, g);
      for (const k of Object.keys(vals)) if (!keys.includes(k)) err(`${at} ${g}.${k} is not in the vocabulary`);
      let groupRated = 0, zeros = 0, high = 0;
      for (const k of keys) {
        total++;
        if (!(k in vals)) { err(`${at} ${g}.${k} is missing (use null for unknown)`); continue; }
        const v = vals[k];
        if (v === null) { nullAttrs.push(`${g}.${k}`); continue; }
        if (!isNum(v) || v < 0 || v > 1) { err(`${at} ${g}.${k} must be a number from 0 to 1 or null, got ${JSON.stringify(v)}`); continue; }
        if (!twoDecimals(v)) err(`${at} ${g}.${k} has more than two decimals (${v})`);
        rated++; groupRated++;
        if (v === 0) zeros++;
        if (v >= 0.5) high++;
      }
      if (p.status === "pending") continue;
      if (groupRated === 0) err(`${at} ${g} is entirely null in a ${p.status} profile`);
      else if (zeros === groupRated) warn(`${at} every ${g} attribute is 0`);
      else if (high / keys.length > 0.7) warn(`${at} ${Math.round(high / keys.length * 100)}% of ${g} is 0.5 or above, which will not discriminate`);
    }
    if (p.status === "pending") {
      if (rated > 0) err(`${at} pending profile has ${rated} rated attributes; pending means all null`);
      continue;
    }
    const completeness = total ? rated / total : 0;
    if (completeness < COMPLETENESS_MIN) err(`${at} only ${Math.round(completeness * 100)}% of attributes rated; ${p.status} profiles need ${COMPLETENESS_MIN * 100}%`);
    if (nullAttrs.length) {
      const list = `${nullAttrs.length} unknown attribute${nullAttrs.length > 1 ? "s" : ""}: ${nullAttrs.join(", ")}`;
      if (p.provenance?.nulls) info.push(`${at} ${list} (explained in provenance.nulls)`);
      else warn(`${at} ${list}, and provenance.nulls does not say why`);
    }

    // Semantic description
    const sem = interp.semantic || {};
    for (const f of SEMANTIC_FIELDS) {
      if (typeof sem[f] !== "string" || sem[f].trim().length < 40) err(`${at} semantic.${f} must be a sentence of at least 40 characters`);
    }
    for (const f of Object.keys(sem)) if (!SEMANTIC_FIELDS.includes(f)) err(`${at} unknown semantic field "${f}"`);

    // Neighbors it was deliberately separated from
    for (const [n, d] of (interp.distinctFrom || []).entries()) {
      if (!catalog.has(d.id)) err(`${at} distinctFrom[${n}] names unknown id "${d.id}"`);
      if (d.id === key) err(`${at} distinctFrom[${n}] names itself`);
      if (typeof d.difference !== "string" || d.difference.length < 40) err(`${at} distinctFrom[${n}] needs a difference of at least 40 characters`);
      if (catalog.has(d.id) && !profiles[d.id]) info.push(`${at} distinctFrom names ${d.id}, which is not profiled yet`);
    }

    // Confidence
    const c = p.confidence || {};
    if (!isNum(c.overall) || c.overall < 0 || c.overall > 1) err(`${at} confidence.overall must be a number from 0 to 1`);
    else if (c.overall < LOW_CONFIDENCE) warn(`${at} confidence ${c.overall} is below ${LOW_CONFIDENCE}`);
    for (const g of groups) {
      const v = c.byGroup?.[g];
      if (!isNum(v) || v < 0 || v > 1) err(`${at} confidence.byGroup.${g} must be a number from 0 to 1`);
    }

    // Provenance and review
    const pv = p.provenance || {};
    if (!Object.keys(vocab.provenanceMethods || {}).includes(pv.method)) err(`${at} provenance.method "${pv.method}" is not in the vocabulary`);
    if (!pv.author) err(`${at} provenance.author is missing`);
    if (!isDate(pv.createdAt)) err(`${at} provenance.createdAt must be YYYY-MM-DD`);
    if (typeof pv.smelled !== "boolean") err(`${at} provenance.smelled must be true or false`);
    if (!Array.isArray(pv.basis) || !pv.basis.length) err(`${at} provenance.basis must list what the rating is based on`);
    if (pv.vocabularyVersion !== vocab.vocabularyVersion) err(`${at} rated with vocabulary ${pv.vocabularyVersion}, current is ${vocab.vocabularyVersion}`);
    if (!batches[pv.batch]) err(`${at} provenance.batch "${pv.batch}" is not listed under batches`);
    else if (!batches[pv.batch].ids?.includes(key)) err(`${at} batch ${pv.batch} does not list this id`);
    if (pv.method === "editorial-inference" && pv.smelled) err(`${at} editorial-inference means not smelled, but smelled is true`);
    const r = p.review || {};
    if (["reviewed", "approved"].includes(p.status)) {
      if (!r.reviewedBy) err(`${at} ${p.status} profiles need review.reviewedBy`);
      if (!isDate(r.reviewedAt)) err(`${at} ${p.status} profiles need review.reviewedAt (YYYY-MM-DD)`);
    } else if (r.reviewedBy || r.reviewedAt) warn(`${at} has a reviewer but status is still ${p.status}`);

    vectors.push({ id: key, v: vectorOf(vocab, interp) });
  }

  // Identical and near-identical profiles
  const pairs = [];
  for (let a = 0; a < vectors.length; a++) for (let b = a + 1; b < vectors.length; b++) {
    const A = vectors[a], B = vectors[b];
    if (JSON.stringify(A.v) === JSON.stringify(B.v)) err(`${A.id} and ${B.id} have identical profiles`);
    const sim = cosine(A.v, B.v);
    pairs.push({ a: A.id, b: B.id, sim });
    if (sim >= NEAR_DUPLICATE) warn(`${A.id} and ${B.id} are ${(sim * 100).toFixed(1)}% similar`);
  }
  pairs.sort((x, y) => y.sim - x.sim);

  const profiled = Object.values(profiles).filter(p => p.status !== "pending").length;
  const pending = perfumes.filter(p => !profiles[p.id] || profiles[p.id].status === "pending").map(p => p.id);
  const unverified = Object.keys(profiles).filter(id => records.get(id)?.verification.status !== "verified").length;
  info.push(`${profiled} of ${perfumes.length} fragrances have an experiential profile; ${pending.length} pending`);
  if (unverified) info.push(`${unverified} profiled fragrance${unverified > 1 ? "s have" : " has"} no verified catalog facts yet (see catalogFacts.verification)`);

  return { errors, warnings, info, pairs, pending };
}

// Rewrite the file with every catalogFacts block copied from data/fragrances.json.
export function syncCatalogFacts({ doc, facts }) {
  const records = new Map(facts.fragrances.map(f => [f.id, f]));
  let changed = 0;
  for (const [id, p] of Object.entries(doc.profiles || {})) {
    const r = records.get(id);
    if (!r) continue;
    const next = catalogFactsFor(r);
    if (JSON.stringify(p.catalogFacts) !== JSON.stringify(next)) { p.catalogFacts = next; changed++; }
  }
  return changed;
}

// Readable JSON: objects of plain values stay on one line up to `width` characters.
export function format(value, indent = 0, width = 900) {
  const pad = "  ".repeat(indent), inner = "  ".repeat(indent + 1);
  const flat = JSON.stringify(value);
  if (value === null || typeof value !== "object") return flat;
  const simple = v => v === null || typeof v !== "object" || (Array.isArray(v) && v.every(x => x === null || typeof x !== "object"));
  const kids = Array.isArray(value) ? value : Object.values(value);
  if (kids.every(simple) && flat.length <= width) {
    const one = v => Array.isArray(v) ? `[${v.map(x => JSON.stringify(x)).join(", ")}]` : JSON.stringify(v);
    if (Array.isArray(value)) return one(value);
    const body = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${one(v)}`).join(", ");
    return body ? `{ ${body} }` : "{}";
  }
  if (Array.isArray(value)) return `[\n${value.map(v => inner + format(v, indent + 1, width)).join(",\n")}\n${pad}]`;
  return `{\n${Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${format(v, indent + 1, width)}`).join(",\n")}\n${pad}}`;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const inputs = loadInputs();
  if (args.has("--sync-facts")) {
    const n = syncCatalogFacts(inputs);
    const text = format(inputs.doc) + "\n";
    writeFileSync(PROFILE_PATHS.profiles, text);
    inputs.text = text;
    console.log(`Synced the catalogFacts block of ${n} profile${n === 1 ? "" : "s"} from data/fragrances.json`);
  }
  const { errors, warnings, info, pairs } = validateProfiles(inputs);
  for (const e of errors) console.log(`ERROR   ${e}`);
  if (args.has("--verbose")) {
    for (const w of warnings) console.log(`WARNING ${w}`);
    console.log("\nClosest profile pairs (cosine over all experiential attributes):");
    for (const p of pairs.slice(0, 10)) console.log(`  ${p.sim.toFixed(3)}  ${p.a}  ${p.b}`);
    console.log("");
  }
  for (const i of info) console.log(`INFO    ${i}`);
  console.log(`\n${errors.length} error${errors.length === 1 ? "" : "s"}, ${warnings.length} warning${warnings.length === 1 ? "" : "s"}${!args.has("--verbose") && warnings.length ? " (--verbose to list)" : ""}`);
  const fail = errors.length || (args.has("--strict") && warnings.length);
  process.exitCode = fail ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
