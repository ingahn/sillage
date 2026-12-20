// Intake batches: the files in intake/ that propose new perfumes. A batch is read, checked
// entry by entry, and turned into data/catalog records only when it is applied.
// The format is documented in docs/ADDING-FRAGRANCES.md and intake/TEMPLATE.json.
import { readFileSync, existsSync } from "node:fs";
import { FACT_KEYS, PROFILE_STATUSES, groupKeys, profileVector, cosine } from "../lib/fragrance-lib.mjs";
import { NOTE_GROUPS, hasGroup } from "../../js/matcher.js";
import { LISTING_VALUES, checkListing, checkCard, checkShop } from "../validate-fragrances.mjs";
import { expandProfile } from "../migrate-fragrances.mjs";
import { findDuplicates, proposeId, ID_RE, concentrationOf } from "./identity.mjs";

export const INTAKE_VERSION = 1;
export const DECISIONS = ["pending", "approve", "reject"];
const ENTRY_KEYS = ["decision", "decisionNote", "request", "id", "aliases", "notDuplicateOf", "listing", "card", "shop", "facts", "sources", "community", "profile"];
const SOURCE_KINDS = ["official-product-page", "brand-press", "retailer-page", "editor-recall", "other"];
const RESEARCH_KINDS = ["official-product-page", "brand-press", "retailer-page"];
const EM_DASH = new RegExp(String.fromCharCode(0x2014));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const unknown = () => ({ value: null, status: "unknown", sources: [] });

// ---------- Reading ----------

export function loadBatch(path) {
  if (!existsSync(path)) throw new Error(`No batch file at ${path}`);
  const batch = JSON.parse(readFileSync(path, "utf8"));
  if (batch.intakeVersion !== INTAKE_VERSION) throw new Error(`${path}: intakeVersion must be ${INTAKE_VERSION}`);
  if (!Array.isArray(batch.fragrances)) throw new Error(`${path}: "fragrances" must be a list`);
  return batch;
}

// A small CSV reader (quoted fields, commas, doubled quotes). Header row required.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(x => x.trim())) rows.push(row);
  const [head, ...body] = rows;
  const keys = (head || []).map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

// Requests from the command line or a file: "Brand | Name", a product URL, or rows with
// brand, name and url columns. Returns [{ brand, name, url }].
export function requestsFrom(items, readFile = p => readFileSync(p, "utf8")) {
  const out = [];
  for (const item of items) {
    if (/\.csv$/i.test(item)) out.push(...parseCsv(readFile(item)).map(r => ({ brand: r.brand || null, name: r.name || r.fragrance || null, url: r.url || null })));
    else if (/\.json$/i.test(item)) {
      const data = JSON.parse(readFile(item));
      for (const r of Array.isArray(data) ? data : data.fragrances || []) out.push({ brand: r.brand ?? null, name: r.name ?? null, url: r.url ?? null });
    } else if (/^https?:\/\//i.test(item)) out.push({ brand: null, name: null, url: item });
    else if (item.includes("|")) { const [brand, name] = item.split("|").map(s => s.trim()); out.push({ brand, name, url: null }); }
    else throw new Error(`Not understood: "${item}". Use "Brand | Name", a product URL, or a .csv or .json file.`);
  }
  return out;
}

// A blank entry for one request: every field present, nothing invented.
export function blankEntry(req, records, preparedBy, today) {
  const entry = {
    decision: "pending",
    decisionNote: null,
    request: { brand: req.brand ?? null, name: req.name ?? null, url: req.url ?? null },
    id: null,
    aliases: [],
    notDuplicateOf: [],
    listing: { name: req.name ?? null, brand: req.brand ?? null, styles: [], vibes: [], occasions: [], seasons: [], strength: null, price: null, notes: [], dislikeTags: [], blurb: null },
    card: { nick: null, smells: null },
    shop: null,
    facts: Object.fromEntries(FACT_KEYS.map(k => [k, unknown()])),
    sources: req.url ? [{ id: "official", kind: "official-product-page", url: req.url, title: null, accessed: null }] : [],
    community: null,
    profile: {
      status: "draft", confidence: null,
      dimensions: { temperature: null, sweetness: null, density: null, intensity: null, airiness: null },
      emotional: {}, olfactory: {}, atmospheric: {}, textural: {}, narrative: {}, aesthetic: {},
      semanticDescription: null, palette: null,
      provenance: { method: "editorial-inference", author: preparedBy, createdAt: today, basis: [], reviewedBy: null, reviewedAt: null },
    },
  };
  if (req.brand && req.name) entry.id = proposeId(entry, records);
  return entry;
}

// ---------- Filling in what can be worked out ----------

const flatNotes = v => (Array.isArray(v) ? v : v && typeof v === "object" ? [...(v.top || []), ...(v.heart || []), ...(v.base || [])] : []);
export const priceBand = usd => (usd < 60 ? "budget" : usd <= 130 ? "mid" : "luxury");

// Fills empty fields that follow from the researched facts. Never overwrites a value.
// Returns the list of fields it filled.
export function autofill(entry, records) {
  const filled = [];
  const set = (obj, k, v, label) => { if ((obj[k] == null || (Array.isArray(obj[k]) && !obj[k].length)) && v != null && !(Array.isArray(v) && !v.length)) { obj[k] = v; filled.push(label); } };
  const L = entry.listing ||= {};
  const f = entry.facts || {};
  set(L, "brand", f.brand?.value, "listing.brand");
  set(L, "name", f.name?.value, "listing.name");
  const official = flatNotes(f.notes?.value).map(n => n.toLowerCase());
  set(L, "notes", official.slice(0, 6), "listing.notes (first six official notes)");
  if (L.notes?.length && !(entry.listing.dislikeTags || []).length) {
    const probe = { notes: L.notes, dislikeTags: [] };
    set(L, "dislikeTags", LISTING_VALUES.dislikeTags.filter(k => NOTE_GROUPS[k] && hasGroup(probe, k)), "listing.dislikeTags (from the notes)");
  }
  const r = f.retail?.value;
  if (r && r.currency === "USD") set(L, "price", priceBand(r.amount), "listing.price (from the retail price)");
  if (!entry.id && (L.brand || f.brand?.value) && (L.name || f.name?.value)) { entry.id = proposeId(entry, records); filled.push("id"); }
  return filled;
}

// ---------- Checking ----------

// The longest run of words two texts share, to catch copied marketing copy.
export function sharedRun(a, b) {
  const words = s => String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const x = words(a), y = words(b);
  let best = 0;
  const prev = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    let diag = 0;
    for (let j = 1; j <= y.length; j++) {
      const tmp = prev[j];
      prev[j] = x[i - 1] === y[j - 1] ? diag + 1 : 0;
      if (prev[j] > best) best = prev[j];
      diag = tmp;
    }
  }
  return best;
}

// How the catalog's profiles sit around their average, to spot a generic new profile.
export function profileSpread(doc, vocab) {
  const done = doc.fragrances.filter(f => f.profile.status !== "pending");
  const vecs = done.map(f => profileVector(vocab, f.profile));
  const mean = vecs[0].map((_, i) => vecs.reduce((s, v) => s + (v[i] ?? 0), 0) / vecs.length);
  const sims = vecs.map(v => cosine(v, mean)).sort((a, b) => a - b);
  return { mean, vecs, ids: done.map(f => f.id), p95: sims[Math.floor(sims.length * .95)] };
}

// Checks one entry. ctx: { records, batch, vocab, spread, earlier }.
// Returns { id, status, errors, warnings, duplicates, review, expanded }.
//   status: rejected | skipped (already in the catalog) | blocked (needs fixing or a
//           duplicate review) | ready (valid; imported on apply if decision is approve)
export function checkEntry(entry, ctx) {
  const { records, batch, vocab, spread, earlier = [] } = ctx;
  const errors = [], warnings = [];
  const err = (_id, m) => errors.push(m), e = m => errors.push(m), w = m => warnings.push(m);
  const id = entry.id;
  const result = { id, status: "ready", errors, warnings, duplicates: [], review: [], expanded: null };

  for (const k of Object.keys(entry)) if (!ENTRY_KEYS.includes(k)) e(`unsupported field "${k}"`);
  if (!DECISIONS.includes(entry.decision)) e(`decision must be one of ${DECISIONS.join(", ")}`);
  if (entry.decision === "reject") { result.status = "rejected"; return result; }

  // Identity and duplicates
  if (!id) e("id is missing (run catalog:validate with --fill to propose one)");
  else if (!ID_RE.test(id)) e("id must be lower-case words joined by hyphens");
  else if (id !== proposeId(entry, records)) w(`id differs from the naming convention (${proposeId(entry, records)}); fine if intended, it can never change once imported`);
  const found = findDuplicates(entry, [...records, ...earlier]);
  result.duplicates = found.filter(f => f.level === "duplicate");
  result.review = found.filter(f => f.level === "review" && !(entry.notDuplicateOf || []).includes(f.with));
  if (result.duplicates.length) { result.status = "skipped"; return result; }
  for (const c of found.filter(f => f.level === "conflict")) e(`id ${c.with}: ${c.reason}`);
  for (const r of result.review) e(`possible duplicate of ${r.with}: ${r.reason}. If it is a different perfume, add "${r.with}" to notDuplicateOf and say why in decisionNote`);
  if ((entry.notDuplicateOf || []).length && !entry.decisionNote) e("notDuplicateOf needs a reason in decisionNote");

  // Sources and facts
  const sources = Array.isArray(entry.sources) ? entry.sources : [];
  const sourceIds = new Set();
  for (const s of sources) {
    if (!s.id || sourceIds.has(s.id)) e(`every source needs a unique id (${s.id ?? "missing"})`);
    sourceIds.add(s.id);
    if (!SOURCE_KINDS.includes(s.kind)) e(`source ${s.id}: kind must be one of ${SOURCE_KINDS.join(", ")}`);
    if (RESEARCH_KINDS.includes(s.kind)) {
      if (!/^https:\/\//.test(s.url || "")) e(`source ${s.id}: a ${s.kind} needs its https:// address`);
      if (!DATE.test(s.accessed || "")) e(`source ${s.id}: needs the date it was checked (accessed, YYYY-MM-DD)`);
    }
  }
  if (!sources.some(s => RESEARCH_KINDS.includes(s.kind))) e("no official or retailer source: every new perfume needs at least one researched source");
  const facts = entry.facts || {};
  for (const k of Object.keys(facts)) if (!FACT_KEYS.includes(k)) e(`unknown fact "${k}"`);
  for (const k of FACT_KEYS) {
    const f = facts[k];
    if (!f) { e(`fact ${k} is missing (use status "unknown" with value null)`); continue; }
    for (const s of f.sources || []) if (!sourceIds.has(s)) e(`fact ${k} cites missing source "${s}"`);
    if (f.value != null && !(f.sources || []).length) e(`fact ${k} has a value but cites no source; never record a fact without one`);
  }
  for (const k of ["brand", "name"]) if (facts[k]?.value == null) e(`fact ${k} must be filled in`);
  const desc = facts.officialDescription?.value;
  if (typeof desc === "string" && desc.split(/\s+/).length > 40) e("officialDescription is long: keep a short excerpt or a summary marked derived, not the brand's full copy");
  const conc = concentrationOf(facts.concentration?.value);
  if (facts.concentration?.value != null && !conc) w(`concentration "${facts.concentration.value}" is not one of the usual ones`);

  // Community-reported accords are kept apart from the official facts
  if (entry.community != null) {
    const c = entry.community;
    if (!Array.isArray(c.accords) || !c.accords.length || !c.accords.every(x => typeof x === "string" && x.trim())) e("community.accords must be a list of accord names");
    if (!Array.isArray(c.sources) || !c.sources.length || c.sources.some(x => !sourceIds.has(x))) e("community.sources must cite listed sources");
  }

  // Links and photos must come from the research, never be made up
  const shop = entry.shop;
  checkShop(id, shop, err);
  if (shop?.url) {
    const cited = sources.some(s => s.url === shop.url && RESEARCH_KINDS.includes(s.kind) && DATE.test(s.accessed || ""));
    if (!cited) e("shop.url must be the address of a checked official or retailer source");
  }
  if (shop?.img) {
    const img = facts.productImage;
    if (img?.value !== shop.img || !["verified", "derived"].includes(img?.status)) e("shop.img must match the productImage fact, verified or derived from a checked source");
  }
  if (facts.productUrl?.value && facts.productUrl.status === "verified" && !sources.some(s => s.url === facts.productUrl.value)) e("productUrl is verified but no source has that address");

  // Website: quiz, results card
  checkListing(id, entry.listing, err);
  checkCard(id, entry.card, err);
  const official = flatNotes(facts.notes?.value).map(n => n.toLowerCase());
  if (facts.notes?.value == null) w("official notes unknown: the listing notes are unconfirmed");
  else for (const n of entry.listing?.notes || []) if (!official.includes(n.toLowerCase())) e(`listing note "${n}" is not in the official notes`);
  for (const t of entry.listing?.dislikeTags || []) if (NOTE_GROUPS[t] && !hasGroup({ notes: entry.listing.notes || [], dislikeTags: [] }, t)) w(`dislike tag "${t}" is not backed by a listed note`);
  const r = facts.retail?.value;
  if (r?.currency === "USD" && entry.listing?.price && entry.listing.price !== priceBand(r.amount)) w(`listing price "${entry.listing.price}" but the retail price $${r.amount} suggests "${priceBand(r.amount)}"`);

  // Profile
  const p = entry.profile;
  if (!p) e("profile is missing: an unprofiled perfume cannot be recommended");
  else {
    if (!PROFILE_STATUSES.includes(p.status) || p.status === "pending") e(`profile status must be "draft" (or "reviewed" by a person)`);
    if (["reviewed", "approved"].includes(p.status) && (!p.provenance?.reviewedBy || /claude|\bai\b/i.test(p.provenance.reviewedBy))) e("only a person can mark a profile reviewed (provenance.reviewedBy)");
    for (const g of vocab.requiredGroups) if (p[g] == null) e(`profile group ${g} is not evaluated; every group is needed`);
    const pv = { ...(p.provenance || {}), batch: batch.batch, vocabularyVersion: batch.vocabularyVersion };
    const expErrors = [];
    const expanded = expandProfile(vocab, { ...p, provenance: pv }, "profile", expErrors);
    expErrors.forEach(x => e(x.replace(/^profile /, "")));
    result.expanded = expanded;
    for (const g of vocab.requiredGroups) {
      const keys = groupKeys(vocab, g);
      for (const k of keys) {
        const v = expanded[g]?.[k];
        if (v === null) { if (p[g] != null) e(`${g}.${k} is null: give a number from 0 to 1`); continue; }
        if (typeof v !== "number" || v < 0 || v > 1) e(`${g}.${k} must be a number from 0 to 1, got ${JSON.stringify(v)}`);
        else if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-9) e(`${g}.${k} has more than 2 decimals`);
      }
      if (vocab.groups[g].kind === "intensity" && p[g] && Object.values(p[g]).every(v => v === 0)) w(`every ${g} attribute is 0`);
    }
    if (typeof p.confidence !== "number" || p.confidence < 0 || p.confidence > 1) e("profile confidence must be a number from 0 to 1");
    if (typeof p.semanticDescription !== "string" || p.semanticDescription.trim().length < 40) e("profile needs a semanticDescription of at least 40 characters");
    const copied = Math.max(sharedRun(p.semanticDescription, desc), sharedRun(entry.card?.smells, desc), sharedRun(entry.listing?.blurb, desc));
    if (copied >= 6) e(`Sillage's own text repeats ${copied} words in a row from the official description: write it in your own words`);
    if (!p.provenance?.author || !Array.isArray(p.provenance?.basis) || !p.provenance.basis.length) e("profile provenance needs an author and a basis (what the rating is based on)");
    if (batch.vocabularyVersion !== vocab.vocabularyVersion) e(`batch is written for vocabulary ${batch.vocabularyVersion}, current is ${vocab.vocabularyVersion}`);
    for (const t of [p.semanticDescription, desc, entry.listing?.blurb, entry.card?.nick, entry.card?.smells]) if (typeof t === "string" && EM_DASH.test(t)) { e("text contains an em dash (house style)"); break; }

    // Distinct and not generic
    if (spread && !expErrors.length && vocab.requiredGroups.every(g => p[g] != null)) {
      const v = profileVector(vocab, expanded);
      let best = { sim: 0, id: null };
      spread.vecs.forEach((u, i) => { const s = cosine(v, u); if (s > best.sim) best = { sim: s, id: spread.ids[i] }; });
      if (best.sim >= .999) e(`profile is identical to ${best.id}`);
      else if (best.sim >= .985) w(`profile is ${(best.sim * 100).toFixed(1)}% similar to ${best.id}: make sure it tells them apart`);
      result.nearest = best;
      const avg = cosine(v, spread.mean);
      result.generic = avg;
      if (avg > spread.p95) w(`profile is closer to the catalog average (${avg.toFixed(3)}) than 95% of perfumes: it may read as generic`);
    }
  }
  if (errors.length) result.status = "blocked";
  return result;
}

// An entry that passed its checks, as a data/catalog record.
export function entryToRecord(entry, batch, listOrder) {
  const facts = Object.fromEntries(FACT_KEYS.map(k => {
    const f = entry.facts?.[k] || unknown();
    return [k, { value: f.value ?? null, status: f.value == null ? "unknown" : f.status, sources: f.value == null ? [] : f.sources || [], ...(f.note && f.value != null ? { note: f.note } : {}) }];
  }));
  const { status, confidence, semanticDescription, palette, provenance = {}, ...groups } = entry.profile;
  const rec = {
    id: entry.id,
    listOrder,
    addedIn: batch.batch,
    listing: entry.listing,
    card: entry.card,
    shop: entry.shop ?? null,
    facts,
    sources: entry.sources.map(s => ({ id: s.id, kind: s.kind, url: s.url ?? null, title: s.title ?? null, accessed: s.accessed ?? null })),
    ...(entry.community ? { community: entry.community } : {}),
    profile: {
      status, confidence, ...groups, semanticDescription, palette: palette ?? null,
      provenance: {
        method: provenance.method ?? "editorial-inference",
        author: provenance.author ?? batch.preparedBy,
        batch: batch.batch,
        createdAt: provenance.createdAt ?? batch.createdAt,
        basis: provenance.basis ?? [],
        reviewedBy: provenance.reviewedBy ?? null,
        reviewedAt: provenance.reviewedAt ?? null,
        vocabularyVersion: batch.vocabularyVersion,
      },
    },
  };
  return rec;
}

// Checks a whole batch in order (later entries are compared with earlier ones too).
export function checkBatch(batch, ctx) {
  const results = [], earlier = [];
  if (!batch.batch || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(batch.batch)) throw new Error("batch must have a lower-case, hyphenated name");
  for (const entry of batch.fragrances) {
    const r = checkEntry(entry, { ...ctx, batch, earlier });
    results.push(r);
    if (r.status === "ready") earlier.push(entry);
  }
  return results;
}
