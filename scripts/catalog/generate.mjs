// Turns the per-perfume records in data/catalog/ into every file the website and the
// engine read. Pure text in, text out: the caller decides where to write (the repository,
// or a staging folder for a dry run).
import { createHash } from "node:crypto";
import { GENERATED, tablesFrom, stringify, loadVocabulary } from "../lib/fragrance-lib.mjs";
import { migrate } from "../migrate-fragrances.mjs";

const HEADER = "// GENERATED from data/catalog/<id>.json by `npm run catalog:build`. Do not edit by hand.\n";

// One perfume per line, as the file has always been written.
export function perfumesText(perfumes) {
  return `[\n${perfumes.map(p => `  ${JSON.stringify(p)}`).join(",\n")}\n]\n`;
}

export function shopText(shop) {
  return HEADER +
    "// Official product pages and product photos for each perfume, from each brand's own site.\n" +
    "// A perfume with no \"img\" shows the drawn Sillage bottle instead.\n" +
    "// \"crop\" zooms the photo onto the bottle: [image width, left, top] as % of the square frame.\n" +
    `const SHOP = ${JSON.stringify(shop, null, 2)};\n\nexport { SHOP };\n`;
}

export function cardsText(cards) {
  const lines = Object.entries(cards).map(([id, c]) => `  ${JSON.stringify(id)}: { nick: ${JSON.stringify(c.nick)}, smells: ${JSON.stringify(c.smells)} },`);
  return HEADER +
    "// Extra personality for each perfume on the results card:\n" +
    "// a nickname and what it smells like, written as a moment.\n" +
    `const PROFILES = {\n${lines.join("\n")}\n};\n\nexport { PROFILES };\n`;
}

// The files that come straight from the records (no model needed).
// Returns { files: { relPath: text }, doc, tables, errors }.
export function generateCore(records, vocab = loadVocabulary()) {
  const tables = tablesFrom(records);
  const { doc, text, errors } = migrate(records, vocab);
  return {
    files: {
      [GENERATED.perfumes]: perfumesText(tables.perfumes),
      [GENERATED.shop]: shopText(tables.shop),
      [GENERATED.cards]: cardsText(tables.cards),
      [GENERATED.fragrances]: text,
    },
    doc, tables, errors,
  };
}

export const sha = text => createHash("sha256").update(text).digest("hex").slice(0, 16);
