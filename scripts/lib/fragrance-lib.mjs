// Shared helpers for the fragrance data scripts (migration, validation, review report).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PATHS = {
  legacy: join(ROOT, "data", "perfumes.json"),
  vocabulary: join(ROOT, "data", "vocabulary.v1.json"),
  enrichmentDir: join(ROOT, "data", "enrichment"),
  output: join(ROOT, "data", "fragrances.json"),
  shop: join(ROOT, "js", "shop.js"),
  cards: join(ROOT, "js", "profiles.js"),
};

export const SCHEMA_VERSION = "1.0.0";
export const FACT_KEYS = ["brand", "name", "concentration", "releaseYear", "perfumers", "notes", "accords", "officialDescription", "productImage", "productUrl"];
export const FACT_STATUSES = ["verified", "derived", "unverified", "unknown"];
export const PROFILE_STATUSES = ["pending", "draft", "reviewed", "approved"];

export const readJSON = path => JSON.parse(readFileSync(path, "utf8"));
export const loadVocabulary = () => readJSON(PATHS.vocabulary);

// The frontend modules that hold product links and results-card copy, keyed by perfume id.
export async function loadFrontendTables() {
  const { SHOP } = await import(pathToFileURL(PATHS.shop).href);
  const { PROFILES } = await import(pathToFileURL(PATHS.cards).href);
  return { shop: SHOP, cards: PROFILES };
}

// Every enrichment file in data/enrichment, in name order so the output is stable.
export function loadEnrichment() {
  if (!existsSync(PATHS.enrichmentDir)) return [];
  return readdirSync(PATHS.enrichmentDir).filter(f => f.endsWith(".json")).sort()
    .map(file => ({ file, data: readJSON(join(PATHS.enrichmentDir, file)) }));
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
