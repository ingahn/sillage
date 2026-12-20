// Shared helpers for the fragrance data scripts (migration, validation, review report).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// data/catalog/<id>.json is the only hand-edited fragrance data: one record per perfume.
// Everything in GENERATED is rebuilt from those records (npm run catalog:build).
export const PATHS = {
  catalogDir: join(ROOT, "data", "catalog"),
  vocabulary: join(ROOT, "data", "vocabulary.v1.json"),
  intakeDir: join(ROOT, "intake"),
  stagingDir: join(ROOT, ".catalog-staging"),
  // Generated files, kept here so older callers still find them
  legacy: join(ROOT, "data", "perfumes.json"),
  output: join(ROOT, "data", "fragrances.json"),
  shop: join(ROOT, "js", "shop.js"),
  cards: join(ROOT, "js", "profiles.js"),
};

// Every file generated from data/catalog, relative to an output root (the repository,
// or a staging folder during a dry run).
export const GENERATED = {
  perfumes: "data/perfumes.json",
  shop: "js/shop.js",
  cards: "js/profiles.js",
  fragrances: "data/fragrances.json",
  scentProfiles: "data/scent-profiles.json",
  embeddings: "data/scent-embeddings.json",
  anchors: "data/semantic-anchors.json",
  review: "docs/fragrance-profiles-review.md",
};

// 1.1.0 added the retail fact (price, currency, bottle size, date checked).
export const SCHEMA_VERSION = "1.1.0";
export const FACT_KEYS = ["brand", "name", "concentration", "releaseYear", "perfumers", "notes", "accords", "officialDescription", "productImage", "productUrl", "retail"];
export const FACT_STATUSES = ["verified", "derived", "unverified", "unknown"];
export const PROFILE_STATUSES = ["pending", "draft", "reviewed", "approved"];

export const readJSON = path => JSON.parse(readFileSync(path, "utf8"));
export const loadVocabulary = () => readJSON(PATHS.vocabulary);

// Every record in data/catalog (or another folder), in list order.
export function loadRecords(dir = PATHS.catalogDir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => f.endsWith(".json")).map(f => ({ ...readJSON(join(dir, f)), _file: f }))
    .sort((a, b) => a.listOrder - b.listOrder || (a.id < b.id ? -1 : 1));
}

// The website tables a set of records produces, keyed by perfume id.
export function tablesFrom(records) {
  const perfumes = records.map(r => ({ id: r.id, ...r.listing }));
  const shop = Object.fromEntries(records.filter(r => r.shop).map(r => [r.id, r.shop]));
  const cards = Object.fromEntries(records.filter(r => r.card).map(r => [r.id, r.card]));
  return { perfumes, shop, cards };
}

// The frontend modules that hold product links and results-card copy, keyed by perfume id.
export async function loadFrontendTables(root = ROOT) {
  const { SHOP } = await import(pathToFileURL(join(root, GENERATED.shop)).href);
  const { PROFILES } = await import(pathToFileURL(join(root, GENERATED.cards)).href);
  return { shop: SHOP, cards: PROFILES };
}

// Attribute keys of a vocabulary group, in vocabulary order.
export const groupKeys = (vocab, group) => Object.keys(vocab.groups[group].attributes);

// Flatten a profile into one numeric vector (nulls stay null) for similarity checks.
export function profileVector(vocab, profile) {
  return vocab.requiredGroups.flatMap(g => groupKeys(vocab, g).map(k => profile?.[g]?.[k] ?? null));
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] == null || b[i] == null) continue;
    dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export const normalizeTitle = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\b(eau de parfum|eau de toilette|extrait de parfum|parfum|perfume mist|edp|edt)\b/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

// JSON with short objects and arrays of plain values kept on one line, so the
// data file stays readable and diffs stay small.
export function stringify(value, indent = 0) {
  const pad = "  ".repeat(indent);
  const inner = "  ".repeat(indent + 1);
  const flat = JSON.stringify(value);
  const simple = v => v === null || typeof v !== "object" || (Array.isArray(v) && v.every(x => x === null || typeof x !== "object"));
  if (value === null || typeof value !== "object") return flat;
  const children = Array.isArray(value) ? value : Object.values(value);
  if (children.every(simple) && flat.length + indent * 2 <= 160) return flat;
  if (Array.isArray(value)) {
    return `[\n${value.map(v => inner + stringify(v, indent + 1)).join(",\n")}\n${pad}]`;
  }
  return `{\n${Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${stringify(v, indent + 1)}`).join(",\n")}\n${pad}}`;
}
