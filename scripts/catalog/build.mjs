// Rebuilds every generated fragrance file from a set of records, and checks that the
// files on disk match. Used by `npm run catalog:build`, `npm run catalog:check`, and the
// intake dry run (which builds into a staging folder instead of the repository).
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { GENERATED, ROOT, readJSON, loadVocabulary, stringify } from "../lib/fragrance-lib.mjs";

export const stringifyRecord = r => { const { _file, ...rest } = r; return stringify(rest) + "\n"; };
import { generateCore } from "./generate.mjs";
import { buildScentAssets, scentTexts, scentInputsHash, checkScentAssets } from "../build-scent-profiles.mjs";
import { reportProfiles } from "../report-profiles.mjs";
import { validate } from "../validate-fragrances.mjs";

const read = (root, rel) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), "utf8") : null);
const readOverrides = root => (existsSync(join(root, "data/profile-overrides.json")) ? readJSON(join(root, "data/profile-overrides.json")) : {});

// Checks on the records themselves (the files a person edits).
export function checkRecords(records) {
  const errors = [];
  const KEYS = ["id", "listOrder", "addedIn", "listing", "card", "shop", "facts", "sources", "community", "profile", "_file"];
  const orders = new Map();
  for (const r of records) {
    const where = `data/catalog/${r._file ?? `${r.id}.json`}`;
    for (const k of Object.keys(r)) if (!KEYS.includes(k)) errors.push(`${where}: unsupported field "${k}"`);
    if (r._file && r._file !== `${r.id}.json`) errors.push(`${where}: file name must be the id (${r.id}.json)`);
    if (!Number.isInteger(r.listOrder) || r.listOrder < 1) errors.push(`${where}: listOrder must be a whole number from 1`);
    else if (orders.has(r.listOrder)) errors.push(`${where}: listOrder ${r.listOrder} is also used by ${orders.get(r.listOrder)}`);
    else orders.set(r.listOrder, r.id);
    if (typeof r.addedIn !== "string" || !r.addedIn) errors.push(`${where}: addedIn must name the batch it came from`);
  }
  return errors;
}

// Builds every generated file in memory. `reuse` is the root whose semantic assets may be
// kept when their fingerprint already matches (so an unchanged catalog is not re-embedded).
// Returns { files: { relPath: text }, doc, tables, scent, reembedded, errors }.
export async function buildAll(records, { reuse = ROOT, vocab = loadVocabulary(), embed = true } = {}) {
  const errors = checkRecords(records);
  const core = generateCore(records, vocab);
  errors.push(...core.errors);
  if (errors.length) return { errors };
  const { perfumes, cards } = core.tables;
  const overrides = readOverrides(ROOT);
  const hash = scentInputsHash({ perfumes, cards, overrides });

  let scentFiles = null, reembedded = false;
  const old = reuse && read(reuse, GENERATED.embeddings);
  if (old && JSON.parse(old).inputs === hash && read(reuse, GENERATED.scentProfiles) && read(reuse, GENERATED.anchors)) {
    scentFiles = { scentProfiles: read(reuse, GENERATED.scentProfiles), embeddings: old, anchors: read(reuse, GENERATED.anchors) };
  } else if (embed) {
    scentFiles = scentTexts(await buildScentAssets({ perfumes, cards, overrides }));
    reembedded = true;
  } else {
    return { errors: ["the semantic assets need rebuilding, which needs the embedding model"] };
  }

  const files = {
    ...core.files,
    [GENERATED.scentProfiles]: scentFiles.scentProfiles,
    [GENERATED.embeddings]: scentFiles.embeddings,
    [GENERATED.anchors]: scentFiles.anchors,
    [GENERATED.review]: reportProfiles(core.doc, vocab),
  };
  const scent = { scentProfiles: JSON.parse(scentFiles.scentProfiles), embeddings: JSON.parse(scentFiles.embeddings), anchors: JSON.parse(scentFiles.anchors) };
  return { files, doc: core.doc, tables: core.tables, scent, reembedded, errors: [] };
}

// Validation of a complete built set: the database rules plus the embeddings.
export async function validateBuilt(built) {
  const { errors, warnings, stats } = await validate(built.doc, built.tables);
  const overrides = readOverrides(ROOT);
  errors.push(...checkScentAssets({ perfumes: built.tables.perfumes, cards: built.tables.cards, overrides }, built.scent).map(p => `embeddings: ${p}`));
  return { errors, warnings, stats };
}

// Writes files under root, each through a temporary file and a rename so a reader never
// sees half a file. Returns the paths whose content changed.
export function writeFiles(root, files) {
  const changed = [];
  for (const [rel, text] of Object.entries(files)) {
    const path = join(root, rel);
    if (read(root, rel) === text) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, text);
    renameSync(`${path}.tmp`, path);
    changed.push(rel);
  }
  return changed;
}

// The generated files on disk that do not match what the records produce, without the
// model: semantic assets are compared by fingerprint, everything else byte for byte.
export async function staleFiles(records, root = ROOT) {
  const built = await buildAll(records, { reuse: root, embed: false });
  if (built.errors.length) return { errors: built.errors, stale: [] };
  const stale = Object.entries(built.files).filter(([rel, text]) => read(root, rel) !== text).map(([rel]) => rel);
  return { errors: [], stale, built };
}

// Imports new records as one unit. Writes the new record files (never over an existing
// one) and the regenerated files, checks that no existing record changed, then runs
// verify (which throws to refuse). On any failure every file is put back as it was.
// Returns { ok: true, created } or { ok: false, reason }.
export async function applyTransaction({ root = ROOT, catalogDir = join(root, "data/catalog"), newRecords, files, verify = async () => {} }) {
  const { createHash } = await import("node:crypto");
  const { readdirSync, unlinkSync } = await import("node:fs");
  const hash = p => createHash("sha256").update(readFileSync(p)).digest("hex");
  const before = Object.fromEntries(readdirSync(catalogDir).filter(f => f.endsWith(".json")).map(f => [f, hash(join(catalogDir, f))]));
  const backup = Object.fromEntries(Object.keys(files).map(f => [f, read(root, f)]));
  const created = [];
  try {
    for (const r of newRecords) {
      const path = join(catalogDir, `${r.id}.json`);
      if (existsSync(path)) throw new Error(`data/catalog/${r.id}.json already exists; records are never overwritten`);
      writeFileSync(path, stringifyRecord(r));
      created.push(path);
    }
    writeFiles(root, files);
    for (const [f, h] of Object.entries(before)) if (hash(join(catalogDir, f)) !== h) throw new Error(`existing record ${f} changed`);
    await verify();
    return { ok: true, created };
  } catch (e) {
    for (const p of created) if (existsSync(p)) unlinkSync(p);
    for (const [f, t] of Object.entries(backup)) {
      if (t == null) { if (existsSync(join(root, f))) unlinkSync(join(root, f)); }
      else writeFileSync(join(root, f), t);
    }
    return { ok: false, reason: e.message };
  }
}
