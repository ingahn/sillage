// Sillage catalog commands. Run through npm (see docs/ADDING-FRAGRANCES.md):
//   npm run catalog:build                 rebuild every generated file from data/catalog/
//   npm run catalog:check                 fail if generated files are stale or invalid (CI)
//   npm run catalog:prepare -- ...        start an intake batch in intake/
//   npm run catalog:validate -- <batch>   check a batch's entries (fast, no model)
//   npm run catalog:preview -- <batch>    dry run: stage, build, validate, regression, report
//   npm run catalog:apply -- <batch>      import the approved entries of a batch
//   npm run catalog:regress               recommendation regression on the live catalog
//   npm run catalog:health                write docs/catalog-health.md
import { loadRecords, ROOT } from "../lib/fragrance-lib.mjs";
import { buildAll, writeFiles, staleFiles, validateBuilt } from "./build.mjs";

const [, , command, ...args] = process.argv;
const flags = new Set(args.filter(a => a.startsWith("--")));
const positional = args.filter(a => !a.startsWith("--"));
const fail = (msg, lines = []) => { console.error([msg, ...lines.map(l => `  ${l}`)].join("\n")); process.exit(1); };

const commands = {
  async build() {
    const built = await buildAll(loadRecords(), { reuse: flags.has("--force") ? null : ROOT });
    if (built.errors.length) fail(`The catalog has ${built.errors.length} problem(s); nothing was written:`, built.errors);
    const { errors, warnings } = await validateBuilt(built);
    if (errors.length) fail(`The rebuilt catalog fails validation (${errors.length}); nothing was written:`, errors);
    const changed = writeFiles(ROOT, built.files);
    console.log(`${built.tables.perfumes.length} perfumes. ${built.reembedded ? "Re-embedded the catalog." : "Embeddings already matched the catalog, kept as they were."}`);
    console.log(changed.length ? `Updated: ${changed.join(", ")}` : "Every generated file was already up to date.");
    console.log(`${warnings.length} warning(s); run node scripts/validate-fragrances.mjs --verbose to list them.`);
  },

  async check() {
    const records = loadRecords();
    const { errors, stale, built } = await staleFiles(records);
    if (errors.length) fail(`Catalog check failed (${errors.length}):`, errors);
    if (stale.length) fail("Generated files do not match data/catalog/. Run: npm run catalog:build", stale);
    const v = await validateBuilt(built);
    if (v.errors.length) fail(`Catalog validation failed (${v.errors.length}):`, v.errors);
    console.log(`Catalog OK: ${records.length} perfumes, every generated file up to date, no validation errors (${v.warnings.length} warnings).`);
  },
};

const intakeCommands = ["prepare", "validate", "preview", "apply", "regress", "health"];
if (commands[command]) await commands[command]();
else if (intakeCommands.includes(command)) await (await import("./intake-cli.mjs")).run(command, positional, flags);
else fail(`Unknown command "${command ?? ""}". Use one of: ${[...Object.keys(commands), ...intakeCommands].join(", ")}`);
