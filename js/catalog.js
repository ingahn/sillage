// The one fragrance catalog that Music match and Describe a memory both score against:
// data/fragrances.json (v1 profiles on data/vocabulary.v1.json) joined by stable id to
// the live perfume list, built with the shared engine (js/engine/). Loaded on first use
// and built once per page.
//
// Description embeddings (data/scent-embeddings.json) only help inputs that carry a
// sentence vector: songs and the on-device memory reader. A Claude memory reading has
// none, so Describe a memory asks for the catalog without them and never downloads them.
import { buildCatalog, precomputedSemantic, nullSemantic } from "./engine/index.js";

let docs = null;
const built = {};

function loadDocs() {
  docs ||= Promise.all([import("../data/fragrances.json"), import("../data/vocabulary.v1.json")])
    .then(([f, v]) => ({ fragrancesDoc: f.default, vocab: v.default }))
    .catch(err => { docs = null; throw err; });
  return docs;
}

// perfumes: the site's live list (data/perfumes.json). Resolves to
// { catalog, fragrancesDoc, vocab, embeddings }.
export function loadCatalog(perfumes, { embeddings = false } = {}) {
  const key = embeddings ? "semantic" : "plain";
  built[key] ||= Promise.all([loadDocs(), embeddings ? import("../data/scent-embeddings.json").then(m => m.default) : null])
    .then(([{ fragrancesDoc, vocab }, emb]) => ({
      fragrancesDoc, vocab, embeddings: emb,
      catalog: buildCatalog(fragrancesDoc, vocab, { perfumes, semantic: emb ? precomputedSemantic(emb) : nullSemantic }),
    }))
    .catch(err => { delete built[key]; throw err; });
  return built[key];
}
