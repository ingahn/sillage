// Loads the small sentence-embedding model on first use (in the visitor's browser,
// or in Node for tests) and turns text into a 384 number vector that captures meaning.
// The first load downloads about 25 MB, which the browser then caches.
export const MODEL = "Xenova/all-MiniLM-L6-v2";

let loading = null;
export function loadEmbedder() {
  if (!loading) {
    loading = import("@huggingface/transformers")
      .then(({ pipeline }) => pipeline("feature-extraction", MODEL, { dtype: "q8" }))
      .catch(err => { loading = null; throw err; });
  }
  return loading;
}

// texts: string[] -> number[][] (unit length, so a dot product is cosine similarity)
export async function embed(texts) {
  const fe = await loadEmbedder();
  return (await fe(texts, { pooling: "mean", normalize: true })).tolist();
}

export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
