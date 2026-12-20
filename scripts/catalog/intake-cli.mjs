// The intake commands behind npm run catalog:<command>. See docs/ADDING-FRAGRANCES.md.
import { writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, relative } from "node:path";
import { ROOT, PATHS, GENERATED, loadRecords, loadVocabulary, readJSON, cosine, stringify } from "../lib/fragrance-lib.mjs";
import { migrate } from "../migrate-fragrances.mjs";
import { buildAll, validateBuilt, writeFiles, staleFiles, applyTransaction, stringifyRecord } from "./build.mjs";
import { loadBatch, requestsFrom, blankEntry, autofill, checkBatch, entryToRecord, profileSpread, INTAKE_VERSION } from "./intake.mjs";
import { runSuite, readMemories, compareRuns, eligibility, concentration } from "./regress.mjs";

const today = () => new Date().toISOString().slice(0, 10);
const say = (...l) => console.log(l.join("\n"));
const stop = (msg, lines = []) => { console.error([msg, ...lines.map(l => `  ${l}`)].join("\n")); process.exit(1); };
const rel = p => relative(ROOT, p);
const batchPath = name => (name.endsWith(".json") ? join(process.cwd(), name) : join(PATHS.intakeDir, `${name}.json`));
const reportPath = batch => join(PATHS.intakeDir, `${batch.batch}.report.md`);
const option = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const sh = cmd => execSync(cmd, { cwd: ROOT, encoding: "utf8" }).trim();
const writeBatch = (path, batch) => writeFileSync(path, stringify(batch) + "\n");

// Everything the matchers need, from the repository or from a staged build.
const repoCtx = () => ({ perfumes: readJSON(PATHS.legacy), fragrancesDoc: readJSON(PATHS.output), vocab: loadVocabulary(), embeddings: readJSON(join(ROOT, GENERATED.embeddings)) });
const builtCtx = built => ({ perfumes: built.tables.perfumes, fragrancesDoc: built.doc, vocab: loadVocabulary(), embeddings: built.scent.embeddings });

function checkContext(records) {
  const vocab = loadVocabulary();
  const { doc } = migrate(records, vocab);
  return { records, vocab, spread: profileSpread(doc, vocab) };
}

function printResults(batch, results) {
  const label = { ready: "ready", blocked: "BLOCKED", skipped: "skipped", rejected: "rejected" };
  batch.fragrances.forEach((e, i) => {
    const r = results[i];
    const name = `${e.listing?.brand ?? e.request?.brand ?? "?"} ${e.listing?.name ?? e.request?.name ?? e.request?.url ?? "?"}`;
    say(`\n[${label[r.status]}] ${r.id ?? "(no id)"}: ${name}  (decision: ${e.decision})`);
    for (const d of r.duplicates) say(`  already in the catalog as ${d.with} (${d.reason})`);
    for (const m of r.errors) say(`  error: ${m}`);
    for (const m of r.warnings) say(`  note: ${m}`);
  });
}

// Builds the batch on top of the catalog in memory. Entries whose records break the
// build or the validation are dropped and reported; the rest are built again.
async function stageBatch(batch, { approvedOnly = false, memory = true } = {}) {
  const records = loadRecords();
  const ctx = checkContext(records);
  const results = checkBatch(batch, ctx);
  let take = results.map((r, i) => ({ r, entry: batch.fragrances[i] })).filter(({ r, entry }) => r.status === "ready" && (!approvedOnly || entry.decision === "approve"));
  const maxOrder = Math.max(0, ...records.map(r => r.listOrder));

  let built, validation, newRecords;
  for (let round = 0; round < 5; round++) {
    newRecords = take.map(({ entry }, i) => entryToRecord(entry, batch, maxOrder + 1 + i));
    built = await buildAll([...records, ...newRecords]);
    const problems = built.errors.length ? built.errors : (validation = await validateBuilt(built)).errors;
    if (!problems.length) break;
    const ids = new Set(newRecords.map(r => r.id));
    const bad = new Set();
    for (const p of problems) for (const id of ids) if (p.startsWith(`${id}:`) || p.includes(`/${id}.json`)) { bad.add(id); const t = take.find(x => x.r.id === id); t.r.status = "blocked"; t.r.errors.push(`catalog validation: ${p}`); }
    if (!bad.size) return { results, fatal: problems };
    take = take.filter(t => !bad.has(t.r.id));
  }
  const newIds = newRecords.map(r => r.id);

  // Regression and eligibility
  const before = repoCtx(), after = builtCtx(built);
  const readings = memory ? await readMemories(readJSON(join(ROOT, GENERATED.anchors)).anchors) : null;
  const compare = compareRuns(runSuite(before, readings), runSuite(after, readings), newIds);
  const eligible = eligibility(newIds, after);

  // What the new perfumes did to existing generated data (emotions are scaled across the
  // collection, so a new extreme can shift existing perfumes a little)
  let drifted = 0, maxDrift = 0;
  for (const [id, v] of Object.entries(before.embeddings.vectors)) {
    const u = after.embeddings.vectors[id];
    const d = u ? 1 - cosine(v, u) : 1;
    if (d > 1e-4) { drifted++; maxDrift = Math.max(maxDrift, d); }
  }

  // Stage the files for review
  const dir = join(PATHS.stagingDir, batch.batch);
  rmSync(dir, { recursive: true, force: true });
  writeFiles(dir, built.files);
  for (const r of newRecords) writeFiles(dir, { [`data/catalog/${r.id}.json`]: stringifyRecord(r) });
  const changed = Object.entries(built.files).filter(([f, t]) => !existsSync(join(ROOT, f)) || readFileSync(join(ROOT, f), "utf8") !== t).map(([f]) => f);

  return { results, records, newRecords, built, validation, compare, eligible, drifted, maxDrift, dir, changed, readings: !!readings };
}

function reportText(batch, s, { mode }) {
  const L = [];
  const counts = s.results.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  L.push(`# Catalog batch \`${batch.batch}\``, "", `Generated by \`npm run catalog:${mode}\` on ${today()}. ${mode === "preview" ? "Dry run: production data was not changed." : ""}`, "");
  L.push(`Request: ${batch.request ?? "(not stated)"}`, "", `Prepared by ${batch.preparedBy ?? "?"} for ${batch.requestedBy ?? "?"}. Vocabulary ${batch.vocabularyVersion}.`, "");
  L.push("## Summary", "", "| Entries | Ready | Blocked | Skipped (already in catalog) | Rejected |", "|---|---|---|---|---|",
    `| ${s.results.length} | ${counts.ready || 0} | ${counts.blocked || 0} | ${counts.skipped || 0} | ${counts.rejected || 0} |`, "");
  if (s.fatal) { L.push("## The batch could not be built", "", ...s.fatal.map(p => `- ${p}`), ""); return L.join("\n"); }

  L.push("## Entries", "");
  batch.fragrances.forEach((e, i) => {
    const r = s.results[i];
    const f = e.facts || {};
    const v = x => (x?.value == null ? "unknown" : Array.isArray(x.value) ? x.value.join(", ") : typeof x.value === "object" ? (x.value.top ? `top ${x.value.top.join(", ")}; heart ${(x.value.heart || []).join(", ")}; base ${(x.value.base || []).join(", ")}` : JSON.stringify(x.value)) : x.value);
    const st = x => (x?.value == null ? "" : ` (${x.status}${x.sources?.length ? `: ${x.sources.join(", ")}` : ""})`);
    L.push(`### ${e.listing?.brand ?? e.request?.brand} ${e.listing?.name ?? e.request?.name}`, "",
      `\`${r.id}\` · **${r.status}** · decision: ${e.decision}${e.decisionNote ? ` (${e.decisionNote})` : ""}`, "");
    if (r.duplicates.length) { L.push(...r.duplicates.map(d => `- Already in the catalog as \`${d.with}\` (${d.reason}). Skipped.`), ""); return; }
    if (r.status === "rejected") return;
    L.push("**Facts**", "");
    for (const k of ["brand", "name", "concentration", "releaseYear", "perfumers", "notes", "officialDescription", "retail", "productUrl", "productImage"]) {
      const x = f[k];
      const val = k === "retail" && x?.value ? `${x.value.amount} ${x.value.currency}, ${x.value.sizeMl} ml, checked ${x.value.checked}` : v(x);
      L.push(`- ${k}: ${val}${st(x)}`);
    }
    if (e.community) L.push(`- community accords (not official): ${(e.community.accords || []).join(", ")}`);
    L.push("", "**Sources**", "", ...(e.sources || []).map(x => `- \`${x.id}\` ${x.kind}: ${x.url ?? "(no address)"}${x.accessed ? `, checked ${x.accessed}` : ""}${x.title ? `. ${x.title}` : ""}`), "");
    const li = e.listing || {};
    L.push("**Quiz and library**", "", `- styles ${li.styles?.join(", ")}; vibes ${li.vibes?.join(", ")}; occasions ${li.occasions?.join(", ")}; seasons ${li.seasons?.join(", ")}`,
      `- strength ${li.strength}; price ${li.price}; notes ${li.notes?.join(", ")}; dislike tags ${li.dislikeTags?.join(", ") || "none"}`,
      `- blurb: ${li.blurb}`, `- card: "${e.card?.nick}", smells like ${e.card?.smells}`,
      `- shop: ${e.shop?.url ?? "none (the card links to a web search)"}${e.shop?.img ? "; photo from the brand" : "; drawn bottle (no verified photo)"}`, "");
    const p = e.profile || {};
    if (r.expanded) {
      const ex = r.expanded;
      const topOf = (g, n = 4) => Object.entries(ex[g] || {}).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, x]) => `${k} ${x}`).join(", ") || "none";
      L.push(`**Experiential profile** (editorial interpretation, not a measurement; ${p.status}, confidence ${p.confidence})`, "",
        `> ${p.semanticDescription}`, "",
        `- dimensions: ${Object.entries(ex.dimensions).map(([k, x]) => `${k} ${x}`).join(", ")}`,
        ...["emotional", "olfactory", "atmospheric", "textural", "narrative", "aesthetic"].map(g => `- ${g}: ${topOf(g)}`),
        `- basis: ${(p.provenance?.basis || []).join("; ")}`);
      if (r.nearest) L.push(`- closest existing profile: \`${r.nearest.id}\` (${(r.nearest.sim * 100).toFixed(1)}% similar); closeness to the catalog average ${r.generic?.toFixed(3)}`);
      L.push("");
    }
    if (r.errors.length) L.push("**Must fix**", "", ...r.errors.map(m => `- ${m}`), "");
    if (r.warnings.length) L.push("**Notes**", "", ...r.warnings.map(m => `- ${m}`), "");
  });

  L.push("## Can the new perfumes be recommended?", "", "A memory or song that describes the perfume exactly should find it first; quiz answers that describe it should rank it near the top.", "",
    "| Perfume | Engine | Embedding | Memory rank | Song rank | Quiz rank | OK |", "|---|---|---|---|---|---|---|",
    ...s.eligible.map(x => `| \`${x.id}\` | ${x.engineEligible ? "yes" : "no"} | ${x.embedding ? "yes" : "no"} | ${x.memoryRank ?? "-"} | ${x.songRank ?? "-"} | ${x.quizRank ?? "-"} | ${x.ok ? "yes" : "**no**"} |`), "");

  L.push("## Recommendation regression", "", `Fixed inputs: 8 quiz answer sets, ${s.readings ? "8 memories (on-device reader), " : "memories skipped, "}9 library songs. Free, no Claude calls.`, "");
  L.push("| Input | Distinct picks before | after | Most picked after |", "|---|---|---|---|");
  for (const k of Object.keys(s.compare.after)) {
    const a = s.compare.after[k], b = s.compare.before[k];
    if (!a.inputs) continue;
    L.push(`| ${k} (${a.inputs}) | ${b.distinct} | ${a.distinct} | ${a.top.map(([id, c]) => `${id} ${c}`).join(", ")} |`);
  }
  L.push("", `${s.compare.changes.length} input(s) changed their picks.`, "");
  for (const c of s.compare.changes) L.push(`- ${c.kind} "${c.name}": ${c.before.join(", ")} -> ${c.after.join(", ")}${c.entered.length ? ` (new: ${c.entered.join(", ")})` : ""}`);
  L.push("", "**Flags for review**", "", ...(s.compare.flags.length ? s.compare.flags.map(f => `- ${f}`) : ["- none"]), "");
  L.push(`Existing perfumes whose embedding moved: ${s.drifted} (largest change ${(s.maxDrift).toFixed(5)}). Emotions are scaled across the whole collection, so a new perfume at an extreme nudges others slightly.`, "");

  L.push("## Files", "", `Staged in \`${rel(s.dir)}/\` for inspection. Applying writes:`, "",
    ...s.newRecords.map(r => `- new \`data/catalog/${r.id}.json\``),
    ...s.changed.map(f => `- regenerated \`${f}\``), "",
    "Existing records are never modified by an import.", "");
  return L.join("\n");
}

export async function run(command, positional, flags) {
  if (command === "prepare") {
    const [name, ...items] = positional;
    if (!name) stop('Usage: npm run catalog:prepare -- <batch-name> ["Brand | Name" ...] [list.csv] [https://product-url] [--house=Brand] [--by="Your name"]');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name.replace(/\.json$/, ""))) stop(`Batch names are lower case with hyphens, like 2027-01-diptyque. Got "${name}".`);
    const path = batchPath(name);
    const records = loadRecords();
    const house = option("house");
    const by = option("by") ?? (() => { try { return sh("git config user.name"); } catch { return null; } })();
    const batch = existsSync(path) ? loadBatch(path) : {
      intakeVersion: INTAKE_VERSION, batch: name.replace(/\.json$/, ""), createdAt: today(), requestedBy: null, preparedBy: by,
      request: house ? `Expand the catalog with ${house}` : null, vocabularyVersion: loadVocabulary().vocabularyVersion, fragrances: [],
    };
    const reqs = requestsFrom(items);
    let added = 0;
    for (const req of reqs) {
      const same = batch.fragrances.some(e => (req.url && e.request?.url === req.url) || (req.brand && e.request?.brand === req.brand && e.request?.name === req.name));
      if (same) continue;
      batch.fragrances.push(blankEntry(req, records, by, today()));
      added++;
    }
    mkdirSync(PATHS.intakeDir, { recursive: true });
    writeBatch(path, batch);
    say(`${rel(path)}: ${added} new entr${added === 1 ? "y" : "ies"}, ${batch.fragrances.length} in total.`);
    if (house) {
      const have = records.filter(r => r.listing.brand.toLowerCase() === house.toLowerCase());
      say(`${house} already has ${have.length} perfume(s) in the catalog: ${have.map(r => r.listing.name).join(", ") || "none"}.`, "Research candidates from the brand's own site, then add them with catalog:prepare.");
    }
    const ctx = checkContext(records);
    checkBatch(batch, ctx).forEach((r, i) => { if (r.duplicates.length) say(`  ${batch.fragrances[i].request.brand} ${batch.fragrances[i].request.name}: already in the catalog as ${r.duplicates[0].with}`); });
    say("Next: research each entry (facts with sources, listing, card, profile), then npm run catalog:validate -- " + batch.batch);
    return;
  }

  const name = positional[0];
  const needBatch = ["validate", "preview", "apply"].includes(command);
  if (needBatch && !name) stop(`Usage: npm run catalog:${command} -- <batch-name>`);
  const path = needBatch ? batchPath(name) : null;
  const batch = needBatch ? loadBatch(path) : null;

  if (command === "validate") {
    const records = loadRecords();
    if (flags.has("--fill")) {
      const filled = batch.fragrances.map(e => autofill(e, records));
      writeBatch(path, batch);
      filled.forEach((f, i) => f.length && say(`${batch.fragrances[i].id}: filled ${f.join(", ")}`));
    }
    const results = checkBatch(batch, checkContext(records));
    printResults(batch, results);
    const blocked = results.filter(r => r.status === "blocked").length;
    say(`\n${results.filter(r => r.status === "ready").length} ready, ${blocked} blocked, ${results.filter(r => r.status === "skipped").length} skipped, ${results.filter(r => r.status === "rejected").length} rejected.`);
    if (blocked) process.exit(1);
    return;
  }

  if (command === "preview") {
    const s = await stageBatch(batch, { memory: !flags.has("--no-memory") });
    const text = reportText(batch, s, { mode: "preview" });
    writeFileSync(reportPath(batch), text);
    printResults(batch, s.results);
    if (s.fatal) stop("\nThe batch could not be built:", s.fatal);
    say("", `Staged ${s.newRecords.length} new record(s) in ${rel(s.dir)}/ (production data unchanged).`,
      `Eligible for recommendations: ${s.eligible.filter(x => x.ok).length} of ${s.eligible.length}.`,
      `Regression flags: ${s.compare.flags.length ? "\n  " + s.compare.flags.join("\n  ") : "none"}`,
      `Report: ${rel(reportPath(batch))}`);
    return;
  }

  if (command === "apply") {
    const branch = sh("git rev-parse --abbrev-ref HEAD");
    const want = `catalog/${batch.batch}`;
    if (branch !== want) stop(`Apply runs on its own branch. Run: git switch -c ${want}`);
    const mine = new Set([rel(path), rel(reportPath(batch))]);
    const dirty = sh("git status --porcelain").split("\n").filter(Boolean).map(l => l.slice(3)).filter(f => !mine.has(f));
    if (dirty.length) stop("Commit or set aside other changes first, so the batch commit holds only catalog data:", dirty);

    const pre = checkBatch(batch, checkContext(loadRecords()));
    const undecided = batch.fragrances.filter((e, i) => pre[i].status === "ready" && e.decision === "pending");
    if (undecided.length) stop("Decide every ready entry first (decision: approve or reject):", undecided.map(e => e.id));
    const blockedApproved = batch.fragrances.filter((e, i) => e.decision === "approve" && pre[i].status === "blocked");
    if (blockedApproved.length) stop("Approved entries still have problems; run catalog:validate:", blockedApproved.map(e => e.id));

    const s = await stageBatch(batch, { approvedOnly: true, memory: !flags.has("--no-memory") });
    if (s.fatal) stop("The batch could not be built:", s.fatal);
    const failedLate = s.results.filter((r, i) => batch.fragrances[i].decision === "approve" && r.status === "blocked");
    if (failedLate.length) stop("Approved entries failed catalog validation:", failedLate.flatMap(r => r.errors));
    const ineligible = s.eligible.filter(x => !x.ok);
    if (ineligible.length) stop("These perfumes would not be reachable by every matcher:", ineligible.map(x => JSON.stringify(x)));
    if (!s.newRecords.length) { say("Nothing to import: every approved entry is already in the catalog."); return; }

    // Write, verify, and undo everything if anything fails
    const result = await applyTransaction({
      newRecords: s.newRecords, files: s.built.files,
      verify: async () => {
        const { errors, stale, built } = await staleFiles(loadRecords());
        if (errors.length || stale.length) throw new Error(`catalog check: ${[...errors, ...stale].join("; ")}`);
        const v = await validateBuilt(built);
        if (v.errors.length) throw new Error(`validation: ${v.errors.slice(0, 5).join("; ")}`);
        if (flags.has("--skip-tests")) return;
        try { execSync("npm test", { cwd: ROOT, stdio: "inherit" }); } catch { throw new Error("npm test failed"); }
        try { execSync("npm run build", { cwd: ROOT, stdio: "inherit" }); } catch { throw new Error("npm run build failed"); }
      },
    });
    if (!result.ok) stop(`Import undone, production data restored. Reason: ${result.reason}`);

    const ids = s.newRecords.map(r => r.id);
    batch.applied = {
      at: today(), branch: want, imported: ids,
      skipped: s.results.filter(r => r.status === "skipped").map(r => r.id),
      rejected: batch.fragrances.filter(e => e.decision === "reject").map(e => e.id),
    };
    writeBatch(path, batch);
    writeFileSync(reportPath(batch), reportText(batch, s, { mode: "apply" }) + `\n## Applied\n\nImported on ${today()} on branch \`${want}\`: ${ids.map(i => `\`${i}\``).join(", ")}.\n`);
    say("", `Imported ${ids.length} perfume(s): ${ids.join(", ")}.`, "Review and commit only the catalog data:",
      `  git add data/catalog ${Object.values(GENERATED).join(" ")} ${rel(path)} ${rel(reportPath(batch))}`,
      `  git commit -m "Catalog: add ${batch.batch} (${ids.length} perfume${ids.length === 1 ? "" : "s"})"`);
    return;
  }

  if (command === "regress") {
    const ctx = repoCtx();
    const readings = flags.has("--no-memory") ? null : await readMemories(readJSON(join(ROOT, GENERATED.anchors)).anchors);
    const runNow = runSuite(ctx, readings);
    for (const [kind, c] of Object.entries(concentration(runNow))) if (c.inputs) say(`${kind}: ${c.inputs} inputs, ${c.distinct} distinct picks; most picked ${c.top.map(([id, n]) => `${id} (${n})`).join(", ")}`);
    for (const [kind, cases] of Object.entries(runNow)) for (const [n, ids] of Object.entries(cases)) say(`  ${kind} | ${n}: ${ids.join(", ")}`);
    const flagsNow = compareRuns({ quiz: {}, memory: {}, music: {} }, runNow, []).flags.filter(f => !f.includes("picks changed"));
    say(flagsNow.length ? `Flags:\n  ${flagsNow.join("\n  ")}` : "No concentration flags.");
    return;
  }

  if (command === "health") {
    const records = loadRecords();
    const { errors, stale, built } = await staleFiles(records);
    const v = built ? await validateBuilt(built) : { errors, warnings: [], stats: null };
    const doc = built?.doc ?? migrate(records).doc;
    const ctx = repoCtx();
    const conc = concentration(runSuite(ctx, null));
    const by = (fn) => records.reduce((m, r) => { for (const k of [].concat(fn(r))) m[k] = (m[k] || 0) + 1; return m; }, {});
    const fmt = m => Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ");
    const warnKinds = v.warnings.reduce((m, w) => ((m[w.kind] = (m[w.kind] || 0) + 1), m), {});
    const L = [
      "# Catalog health", "", `Generated by \`npm run catalog:health\` on ${today()}.`, "",
      `- Perfumes: ${records.length} (${fmt(by(r => r.addedIn))})`,
      `- Generated files: ${stale?.length ? `**stale**: ${stale.join(", ")}` : "up to date"}`,
      `- Validation: ${v.errors.length} error(s), ${v.warnings.length} warning(s) (${fmt(warnKinds)})`,
      `- Profiles: ${fmt(by(r => r.profile?.status ?? "pending"))}`,
      `- Facts verified against a source: ${doc.fragrances.filter(f => f.verification.verifiedFacts.length).length} perfumes have at least one; ${doc.fragrances.filter(f => f.verification.status === "verified").length} are fully verified`,
      `- Product links: ${records.filter(r => r.shop?.url).length}; photos: ${records.filter(r => r.shop?.img).length}`,
      "", "## Quiz coverage", "",
      `- styles: ${fmt(by(r => r.listing.styles))}`, `- vibes: ${fmt(by(r => r.listing.vibes))}`, `- occasions: ${fmt(by(r => r.listing.occasions))}`,
      `- seasons: ${fmt(by(r => r.listing.seasons))}`, `- strength: ${fmt(by(r => r.listing.strength))}`, `- price: ${fmt(by(r => r.listing.price))}`,
      "", "## Recommendation spread (fixed quiz answers and library songs)", "",
      ...Object.entries(conc).filter(([, c]) => c.inputs).map(([k, c]) => `- ${k}: ${c.distinct} distinct picks across ${c.inputs} inputs; most picked ${c.top.map(([id, n]) => `${id} (${n})`).join(", ")}`),
      "", "Run `npm run catalog:regress` for the memory inputs too (needs the local embedding model).", "",
      "## Needs attention", "",
      ...v.errors.map(e => `- error: ${e}`),
      ...v.warnings.filter(w => ["low-confidence", "near-duplicate", "empty-group", "no-shop-link"].includes(w.kind)).map(w => `- ${w.kind}: \`${w.id}\` ${w.msg}`), "",
    ];
    writeFileSync(join(ROOT, "docs/catalog-health.md"), L.join("\n"));
    say(`Wrote docs/catalog-health.md (${records.length} perfumes, ${v.errors.length} errors).`);
    return;
  }
}
