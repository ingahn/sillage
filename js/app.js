// Sillage app: tab routing, quiz flow, results and the bottle loader.
import "../css/style.css";
import perfumeData from "../data/perfumes.json";
import { noteSketch, sketch } from "./sketches.js";
import { lily, bottle } from "./brand.js";
import { findMatches, cap } from "./matcher.js";
import { PHOTO, QUESTIONS, buildAnswers, VIBE_WORDS } from "./quiz.js";
import { PROFILES } from "./profiles.js";
import { SHOP } from "./shop.js";
import * as MUSIC from "./music.js";
import { LENSES, DEFAULT_LENS } from "./interpretation.js";
import { requestAnalysis } from "./memory-client.js";
import { canFallBack, localReaderSupported, judgeLocalReading } from "./memory-fallback.js";

const main = document.getElementById("main");
const loader = document.getElementById("loader");
const loaderText = loader.querySelector(".loader-text");
let perfumes = null;

const state = { index: 0, picks: {} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Shared pieces ---------- */

// Unsplash photo ids, or a path to one of the site's own photos in assets/photos
const src = (id, w) => id.startsWith("assets/") ? id : `${PHOTO(id)}?w=${w}&q=72&auto=format&fit=crop`;

function img(id, alt, w = 800) {
  return `<img class="photo" src="${src(id, w)}" alt="${esc(alt)}" loading="lazy">`;
}

// A photo framed like a postage stamp, with optional washi tape
function stamp(id, alt, { shape = "", tape = "", w = 800 } = {}) {
  return `<div class="stamp-wrap">${tape ? `<span class="tape ${tape}" aria-hidden="true"></span>` : ""}<div class="stamp ${shape}">${img(id, alt, w)}</div></div>`;
}

// A photo framed like a polaroid, with a handwritten caption
function polaroid(id, alt, caption, { tape = "", w = 700 } = {}) {
  return `<figure class="polaroid">${tape ? `<span class="tape ${tape}" aria-hidden="true"></span>` : ""}${img(id, alt, w)}<figcaption>${esc(caption)}</figcaption></figure>`;
}

// Brand marks in the header, footer and loader
document.querySelectorAll(".logo-mark").forEach(el => { el.innerHTML = lily(); });
loader.querySelector(".loader-bottle").innerHTML = bottle();

document.querySelector(".ticker-track").innerHTML = `${sketch("flacon", "", "tick")}<a href="#/quiz">Find your sillage</a>${sketch("flacon", "", "tick flip")}`;

// The loader bottle changes color every time it appears
const LOADER_COLORS = ["cyclamen", "viridian", "magenta"];
function nextLoaderColor() {
  const n = (Number(localStorage.getItem("sillage-loader")) + 1) || 0;
  localStorage.setItem("sillage-loader", n);
  loader.dataset.color = LOADER_COLORS[n % LOADER_COLORS.length];
}

async function showLoader(text, ms) {
  nextLoaderColor();
  loaderText.textContent = text;
  loader.classList.add("show");
  document.body.classList.add("is-loading");
  await wait(ms);
  loader.classList.remove("show");
  document.body.classList.remove("is-loading");
}

async function loadPerfumes() {
  if (perfumes) return perfumes;
  perfumes = perfumeData;
  return perfumes;
}

/* ---------- Home ---------- */

const FAMILIES = [
  { key: "fresh", name: "Fresh", photo: "1590482742964-2c1c0f809b8b", alt: "A close-up of juicy pink grapefruit" },
  { key: "floral", name: "Floral", photo: "1594004997706-f0ad4fc10f1e", alt: "A row of pink roses against a pale pink wall" },
  { key: "sweet", name: "Sweet", photo: "1612198790700-0ff08cb726e5", alt: "A stack of pastel pink macarons" },
  { key: "woody", name: "Woody", photo: "1708022772151-26030f4a4ba4", alt: "Soft green moss covering a forest floor" },
  { key: "warm-spicy", name: "Warm & spicy", photo: "1775807554589-72b699e566b1", alt: "Pink peppercorns hanging from a green branch" },
];

function home() {
  const showcase = ["bergamot", "jasmine", "rose", "vanilla", "black cherry", "sandalwood", "lavender", "tonka bean", "sea salt", "pear", "incense", "iris", "caramel"];
  return `
    <section class="hero">
      <div class="wrap">
        <div>
          <h1>Every scent starts as a memory.</h1>
          <p class="lede">Sillage finds your perfume the way you remember things: through moments. Sheets drying in the sun, the last night of summer, the bookstore you hid in when it rained. Answer ${QUESTIONS.length} oddly specific questions and we'll match you with fragrances that smell like your life.</p>
          <div class="hero-actions">
            <a class="btn" href="#/quiz">Take the quiz</a>
            <a href="#name">What does sillage mean?</a>
          </div>
          <p class="hero-note">No sign up. About four minutes. Three matches.</p>
        </div>
        <div class="collage">
          ${stamp("assets/photos/flower-market.jpg", "Shelves of pink, white and red peonies wrapped in paper at a flower market", { tape: "tl" })}
          ${polaroid("assets/photos/miho-cherry-blossoms.jpg", "Weeping cherry trees in full bloom, seen through a round tunnel at the Miho Museum", "cherry blossoms, miho museum", { tape: "pink tr", w: 500 })}
          ${lily("collage-lily")}
        </div>
      </div>
    </section>

    <div class="stripes" aria-hidden="true"></div>

    <section class="memories dots" id="describe" aria-labelledby="mem-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="mem-title">Describe a memory</h2>
          <p>Tell us about a moment that stayed with you: what happened, where you were, who was there, how it felt. Sillage reads it as a whole story and finds three perfumes it smells like. Your words are read once to find your match and never saved.</p>
        </div>
        ${memoryForm()}
      </div>
    </section>

    <section class="name-block" id="name" aria-labelledby="name-title">
      <div class="wrap">
        ${stamp("1771990770592-2fea44c43617", "A pink perfume bottle resting on green and white marble tiles", { tape: "pink tr" })}
        <div>
          <h2 id="name-title">Why Sillage?</h2>
          <p class="say">Say it like this: see-yahzh.</p>
          <p>In French, sillage is the wake a boat draws across the water, the ripples that keep moving long after the boat has passed. Perfumers borrowed the word for something just as fleeting: the trail of fragrance that lingers in the air after you walk by or leave a room.</p>
          <p>It's the part of your perfume other people remember. Sillage helps you choose that trail on purpose, by turning the moments you already love into notes, moods and seasons that point to your bottle.</p>
        </div>
      </div>
    </section>

    <section class="how" aria-labelledby="how-title">
      <div class="wrap">
        <div class="section-head">
          <h2 id="how-title">How it works</h2>
          <p>A personality quiz, except the prize is a perfume you'll actually wear.</p>
        </div>
        <div class="how-row">
          <div class="how-step">${img("1579542770124-a68cb26f2262", "A blank card between two pink rose stems", 600)}<h3>Spill a little</h3><p>${QUESTIONS.length} nosy questions about candle shops, old diaries, summer jobs and how long you want your scent to linger.</p></div>
          <div class="how-step">${img("1780498802979-3d75e2b87ff2", "Pink peonies gathered in a bunch", 600)}<h3>We read the room</h3><p>Every answer leans you toward a note family, a mood, a season and the moments you'll wear it.</p></div>
          <div class="how-step">${img("1541618335035-db88c53d3b3f", "Pink flowers and green leaves laid out on white paper", 600)}<h3>Meet your matches</h3><p>Get three perfumes, the notes inside each one and exactly why they fit you.</p></div>
        </div>
      </div>
    </section>

    <section class="notes-block" aria-labelledby="notes-title">
      <div class="wrap">
        <h2 id="notes-title">Every note gets a sketch</h2>
        <p class="intro">Perfumes are built from notes: the citrus you smell first, the flowers in the middle, the woods and vanilla that stay on your skin for hours. Your results show the notes in each match so you can learn what you love.</p>
        <ul class="note-grid">
          ${showcase.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}
        </ul>
      </div>
    </section>

    <section aria-label="Note families">
      <div class="families">
        ${FAMILIES.map(f => `<a class="family" href="#/library">${img(f.photo, f.alt, 600)}<span>${esc(f.name)}</span></a>`).join("")}
      </div>
    </section>

    <section class="cta-block">
      <div class="wrap">
        <div class="cta-card">
          ${lily("cta-lily")}
          <h2>Ready to find yours?</h2>
          <p>About four minutes, no sign up and no email. Just you and a few very specific memories.</p>
          <a class="btn light" href="#/quiz">Start the quiz</a>
        </div>
      </div>
    </section>`;
}

/* ---------- Under construction + About ---------- */

function underConstruction({ photo, alt, caption, title, body, list }) {
  return `
    <section class="page">
      <div class="wrap">
        ${polaroid(photo, alt, caption, { tape: "tl" })}
        <div>
          <p class="construction">${lily()}<span><strong>Under construction.</strong> This tab is still being built.</span></p>
          <h1>${title}</h1>
          ${body}
          <ul class="plan-list">${list.map(i => `<li>${i}</li>`).join("")}</ul>
          <a class="btn" href="#/quiz">Take the quiz while you wait</a>
        </div>
      </div>
    </section>
    <div class="stripes pink" aria-hidden="true"></div>`;
}

const library = () => underConstruction({
  photo: "1621484450554-972a6b9db513", alt: "Rows of pale pink roses at a flower market", caption: "coming soon",
  title: "The scent library is still blooming.",
  body: "<p class=\"lede\">Soon you'll be able to browse every perfume on Sillage and filter by note family, season and the memory it smells like.</p>",
  list: ["Filter by fresh, floral, sweet, woody and warm and spicy", "A sketch for every note in every bottle", "Price, strength and season at a glance"],
});

function music() {
  return `
    <section class="music-page" aria-labelledby="music-title">
      <div class="wrap">
        <div class="deck-wrap">
          <div class="deck" id="deck" aria-hidden="true">
            <div class="platter"><div class="record"><div class="record-label">${lily()}</div></div></div>
            <div class="tonearm"><span class="arm"></span><span class="head"></span></div>
            <div class="knobs"><span></span><span></span><span></span></div>
            <div class="fader"><span></span></div>
          </div>
          <p class="now-playing" id="now-playing">Search a song to drop the needle.</p>
        </div>
        <div>
          <h1 id="music-title" tabindex="-1">What does your song smell like?</h1>
          <p class="lede">Search any song. Sillage listens to its preview, measuring tempo, key, energy and texture, reads what its title means, then picks three perfumes that song would wear.</p>
          <form class="music-form" data-form="music" role="search">
            <label for="song">Song or artist</label>
            <div class="search-row">
              <input id="song" type="search" placeholder="Espresso by Sabrina Carpenter" autocomplete="off" required>
              <button class="btn" type="submit">Spin it</button>
            </div>
            ${lensPicker("song")}
          </form>
          <p class="fine">Songs come from Apple Music's public catalog. No account or sign in needed. Lyrics aren't available to us, so we never guess them.</p>
        </div>
      </div>
    </section>
    <section class="music-results">
      <div class="wrap">
        <div id="song-list" aria-live="polite"></div>
        <div id="song-match" aria-live="polite"></div>
      </div>
    </section>`;
}

function about() {
  return `
    <section class="about-banner">
      <img src="${src("1669824428398-0aba1ba03321", 1800)}" alt="Sunlight sparkling across deep blue sea water">
    </section>
    <section class="page about-page">
      <div class="wrap">
        <div>
          <h1>About Sillage</h1>
          <p class="lede">Sillage (see-yahzh) started as a French sailing word for the wake behind a boat. In perfume, it means the trail of scent you leave in a room after you're gone.</p>
          <p>Like the best fragrance houses, Sillage treats every scent as a memory: a place, a season, a feeling. The quiz asks about the moments you love instead of who a perfume is "for", because anyone can wear any of them.</p>
          <p>Sillage is a portfolio project by Nadia Ingah, a Business Analytics and International Business student at the University of San Francisco who loves fragrance and the stories brands tell with it.</p>
          <h2>Credits</h2>
          <p>The quiz owes a lot to the internet's nosiest fragrance quizzes, the ones that taught us a question about your group chat can say more about your perfume than any note list, and to the personality quizzes we all took a little too seriously.</p>
          <p>Photos come from <a href="https://unsplash.com">Unsplash</a>, except the flower market and the Miho Museum cherry blossoms on the home page, which belong to their photographers. Song search uses Apple Music's public catalog. Perfume details are summarized for discovery, and Sillage isn't affiliated with any brand listed here.</p>
          <a class="btn" href="#/quiz">Take the quiz</a>
        </div>
      </div>
    </section>`;
}

/* ---------- Quiz ---------- */

function quizScreen() {
  const q = QUESTIONS[state.index];
  const total = QUESTIONS.length;
  const pick = state.picks[q.id];
  const selected = i => q.multi ? (pick || []).includes(i) : pick === i;
  const short = q.options.every(o => o.label.length < 14);
  const tape = ["tl", "pink tr", "br"][state.index % 3];
  const frame = state.index % 2
    ? polaroid(q.photo, q.alt, q.caption, { tape })
    : stamp(q.photo, q.alt, { tape, w: 700 });

  return `
    <section class="quiz">
      <div class="wrap">
        <div class="progress" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${state.index}">
          <span style="width:${(state.index / total) * 100}%"></span>
        </div>
        <div class="progress-row">
          <span>Question ${state.index + 1} of ${total}</span>
          ${state.index > 0 ? `<button class="text-link" data-act="back">Back</button>` : ""}
        </div>
        <div class="q-layout fade-in">
          ${frame}
          <div class="q-text">
            <h2 id="q-title" tabindex="-1">${esc(q.question)}</h2>
            ${q.aside ? `<p class="q-aside">${esc(q.aside)}</p>` : ""}
            <ul class="options ${short ? "compact" : ""}" role="list" aria-labelledby="q-title">
              ${q.options.map((o, i) => `
                <li><button class="option" data-opt="${i}" aria-pressed="${selected(i)}">${esc(o.label)}</button></li>`).join("")}
            </ul>
            ${q.multi ? `<button class="btn q-next" data-act="next" ${pick && pick.length ? "" : "disabled"}>${state.index === total - 1 ? "See my matches" : "Next"}</button>` : ""}
          </div>
        </div>
      </div>
    </section>`;
}

// Warm the browser cache with the next question's photo
function preloadNext() {
  const n = QUESTIONS[state.index + 1];
  if (n) new Image().src = src(n.photo, 700);
}

function renderQuiz(focusQuestion) {
  main.innerHTML = quizScreen();
  preloadNext();
  if (focusQuestion) document.getElementById("q-title").focus({ preventScroll: true });
}

function choose(i) {
  const q = QUESTIONS[state.index];
  if (q.multi) {
    let pick = state.picks[q.id] || [];
    if (q.options[i].exclusive) pick = pick.includes(i) ? [] : [i];
    else {
      pick = pick.filter(p => !q.options[p].exclusive);
      pick = pick.includes(i) ? pick.filter(p => p !== i) : [...pick, i];
    }
    state.picks[q.id] = pick;
    renderQuiz(false);
    main.querySelector(`[data-opt="${i}"]`)?.focus();
    return;
  }
  state.picks[q.id] = i;
  main.querySelectorAll(".option").forEach(b => b.setAttribute("aria-pressed", b.dataset.opt == i));
  setTimeout(next, 260);
}

async function next() {
  if (state.index < QUESTIONS.length - 1) {
    state.index++;
    renderQuiz(true);
    window.scrollTo({ top: 0 });
  } else {
    sessionStorage.setItem("sillage-picks", JSON.stringify(state.picks));
    await showLoader("Bottling your memories...", 1600);
    location.hash = "#/results";
  }
}

main.addEventListener("click", e => {
  const opt = e.target.closest("[data-opt]");
  if (opt) return choose(Number(opt.dataset.opt));
  const act = e.target.closest("[data-act]");
  if (!act) return;
  if (act.dataset.act === "next") next();
  if (act.dataset.act === "reload") location.reload();
  if (act.dataset.act === "back") { state.index--; renderQuiz(true); }
  if (act.dataset.act === "retake") { state.index = 0; state.picks = {}; sessionStorage.removeItem("sillage-picks"); location.hash = "#/quiz"; }
});

/* ---------- Describe a memory + Music match ---------- */

function memoryForm() {
  return `
        <form class="memory-form" data-form="memory">
          <label for="memory-text">Your memory</label>
          <textarea id="memory-text" rows="4" maxlength="600" required
            placeholder="Rainy afternoons in my grandma's kitchen, cinnamon cookies in the oven and a stack of old books on the table"></textarea>
          ${lensPicker("memory")}
          <button class="btn" type="submit">Find its scent</button>
        </form>
        <div class="memory-result" id="memory-result" aria-live="polite"></div>`;
}

// One perfume, with why it was picked and a way to say whether it fits
function pickCard(p, kicker, why, accent = "magenta", feedback = "") {
  const prof = PROFILES[p.id] || { nick: "", smells: p.blurb };
  return `
    <article class="rx-card pick-card" data-accent="${accent}" aria-labelledby="pick-${p.id}">
      <header class="rx-head"><span>${esc(kicker)}</span></header>
      <div class="rx-top">
        ${bottleShot(p)}
        <div>
          <p class="rx-brand">${esc(p.brand)}</p>
          <h3 class="rx-name" id="pick-${p.id}" tabindex="-1"><a href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">${esc(p.name)}<span class="visually-hidden"> at ${esc(sellerFor(p))} (opens in a new tab)</span></a></h3>
          ${prof.nick ? `<p class="rx-nick">${esc(prof.nick)}</p>` : ""}
        </div>
      </div>
      <dl class="rx-rows">
        ${typeof why === "string" ? `<div><dt>why this one</dt><dd>${esc(why)}</dd></div>` : `
        <div><dt>our reading</dt><dd>${esc(why.interpretation)}</dd></div>
        <div><dt>the facts</dt><dd>${esc(why.facts)}</dd></div>
        <div><dt>why we chose it</dt><dd>${esc(why.why)}</dd></div>`}
        <div><dt>notes of</dt><dd>
          <ul class="note-row">${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}</ul>
        </dd></div>
        <div><dt>smells like</dt><dd>${esc(prof.smells)}</dd></div>
        <div><dt>the details</dt><dd>A ${STRENGTH_WORDS[p.strength]} trail. Full bottles run ${PRICE_WORDS[p.price]}.</dd></div>
      </dl>
      ${feedback}
      <footer class="rx-shop">
        <a class="btn" href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">Shop at ${esc(sellerFor(p))}<span class="visually-hidden"> (opens in a new tab)</span></a>
      </footer>
    </article>`;
}

/* ---------- Music match: the song reader and the shared engine, loaded on first use ---------- */
// Every experiential match runs on the shared engine (js/engine/) and the one catalog in
// js/catalog.js. The traditional quiz keeps its own matcher (js/matcher.js).

let localEngine = null;
// The on-device side of the experiential matches: the catalog with description
// embeddings, the result layer and the shared engine. Music match always uses it; Describe
// a memory loads it only when the Claude reader can't answer, so it never slows that path.
function loadLocalEngine() {
  if (!localEngine) {
    localEngine = Promise.all([
      Promise.all([loadPerfumes(), import("./catalog.js")]).then(([p, c]) => c.loadCatalog(p, { embeddings: true })), import("../data/semantic-anchors.json"),
      import("./explain.js"), import("./match-log.js"), import("./compose-result.js"),
      import("./engine/app-adapter.js"), import("./engine/rerank.js"), import("./engine/debug.js"),
    ]).then(([{ catalog, fragrancesDoc }, anch, explain, log, compose, adapter, rr, debug]) => ({
      anchors: anch.default.anchors, explain, log, compose, debug,
      // The contextual reranker is used only when VITE_RERANK_URL points at server/rerank;
      // otherwise ranking is numeric only.
      shared: adapter.createAppEngine({
        catalog, fragrancesDoc,
        reranker: import.meta.env.VITE_RERANK_URL ? rr.httpReranker(import.meta.env.VITE_RERANK_URL) : null,
      }),
    })).catch(err => { localEngine = null; throw err; });
  }
  return localEngine;
}
let songEngine = null;
function loadSongEngine() {
  songEngine ||= Promise.all([loadLocalEngine(), import("./analyze-song.js"), import("./audio-features.js")])
    .then(([E, song, audio]) => ({ ...E, song, audio }))
    .catch(err => { songEngine = null; throw err; });
  return songEngine;
}
const modelWarm = { done: false };
async function warmModel(box) {
  if (modelWarm.done) return;
  box.innerHTML = `<p class="pick-empty">Loading the reading model. It's about 25 MB and runs on your device, so your words never leave it. This only happens the first time.</p>`;
  try { const { loadEmbedder } = await import("./embedder.js"); await loadEmbedder(); modelWarm.done = true; }
  catch (err) { /* the analyzers fall back to the narrative reader alone */ }
}

const FEEL_WORD = { melancholy: "melancholy", longing: "longing", solitude: "solitude", nostalgia: "nostalgia", comfort: "comfort", calm: "calm", joy: "joy", playfulness: "playfulness", romance: "romance", sensuality: "sensuality", confidence: "confidence", mystery: "mystery" };

function feedbackBox(runId, id) {
  return `<div class="fit-check" data-run="${esc(runId)}" data-id="${esc(id)}">
        <p>Would you wear this for it?</p>
        <div class="fit-buttons">
          <button class="chip" data-act="fit" data-verdict="yes">Yes</button>
          <button class="chip" data-act="fit" data-verdict="no">Not for this</button>
        </div>
      </div>`;
}

// Optional: which part of the input should count the most. Overall is the default.
function lensPicker(kind, current = DEFAULT_LENS) {
  return `
            <fieldset class="lens-picker" data-lens-kind="${kind}">
              <legend>Read it for <span class="fine">(optional)</span></legend>
              <div class="lens-options">${LENSES[kind].map(l => `
                <label class="lens-option"><input type="radio" name="lens-${kind}" value="${l.id}"${l.id === current ? " checked" : ""}>
                  <span><strong>${esc(l.label)}</strong><small>${esc(l.hint)}</small></span></label>`).join("")}
              </div>
            </fieldset>`;
}
const chosenLens = kind => document.querySelector(`input[name="lens-${kind}"]:checked`)?.value || DEFAULT_LENS;

// "Did we read it right?" for the interpretation as a whole
function readingCheck(runId, kind) {
  const aspects = [["feeling", "The feeling"], ["atmosphere", "The atmosphere"], ["narrative", kind === "song" ? "The meaning" : "The story"]];
  return `
    <div class="reading-check" data-run="${esc(runId)}">
      <p id="check-${esc(runId)}">Did this interpretation capture what you meant?</p>
      <ul role="list">${aspects.map(([k, label]) => `
        <li><span>${label}</span>
          <span class="fit-buttons" role="group" aria-label="${label}">
            <button class="chip" data-act="read-fit" data-aspect="${k}" data-verdict="yes" aria-pressed="false">Captured it</button>
            <button class="chip" data-act="read-fit" data-aspect="${k}" data-verdict="no" aria-pressed="false">Not quite</button>
          </span></li>`).join("")}
      </ul>
      <p class="fine" role="status"></p>
    </div>`;
}

// The personalized interpretation: title, reading, tags, palette, and a way to reread it
function interpretationPanel(kind, c, runId) {
  return `
    <section class="interpretation" aria-labelledby="${kind}-title">
      <p class="interp-kicker">Our interpretation</p>
      <h3 id="${kind}-title" tabindex="-1">${esc(c.title)}</h3>
      <p class="interp-lede">${esc(c.interpretation)}</p>
      <div class="interp-tags">
        ${c.tags.emotional.length ? `<div><span class="tag-label">Emotional</span><ul class="tags" role="list">${c.tags.emotional.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        ${c.tags.sensory.length ? `<div><span class="tag-label">Sensory</span><ul class="tags tags-sensory" role="list">${c.tags.sensory.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      </div>
      ${c.palette.length ? `
      <details class="palette">
        <summary>See it as a color palette</summary>
        <ul class="swatches" role="list">${c.palette.map(sw => `<li><span class="swatch" style="background:${esc(sw.hex)}" aria-hidden="true"></span>${esc(sw.name)}<small>${esc(sw.from)}</small></li>`).join("")}</ul>
        <p class="fine">An artistic palette drawn from our reading, not a measurement.</p>
      </details>` : ""}
      <div class="relens" role="group" aria-label="Read it a different way">
        <span>Read it for:</span>
        ${LENSES[kind].map(l => `<button class="chip" data-act="relens" data-kind="${kind}" data-lens="${l.id}" aria-pressed="${l.id === c.lens.id}">${esc(l.label)}</button>`).join("")}
      </div>
      <p class="fine">Connections between feelings, places and notes are Sillage's artistic interpretation. The notes, accords and strength of each perfume come from our fragrance database.</p>
      ${readingCheck(runId, kind)}
    </section>`;
}

// Development-only scoring table (js/engine/debug.js), the same for every feature
const engineBreakdown = (debug, result, catalog) =>
  debug.debugEnabled() ? debug.renderBreakdown(result, Object.fromEntries(catalog.items.map(it => [it.id, it.name]))) : "";

// Shown above a memory reading made on the device because the Claude reader didn't answer
const LOCAL_NOTE = `<p class="reader-note" role="note">Read on your device, because our online reader wasn't available just now. This reading is simpler. Send the memory again later for the full one.</p>`;

// Last analysis per kind, so a different reading reranks without reading the input again
const lastMatch = {};

// Music match results. Describe a memory renders in findMemoryScent; both run on the
// shared engine and get the same result object back from it.
async function renderMatch(box, kind, analysis, E, lensId = DEFAULT_LENS) {
  lastMatch[kind] = { box, analysis, E };
  const opts = { lens: lensId, tuning: E.log.feedbackTuning(kind) };
  const result = await E.shared.recommendAsync(kind, analysis, opts);
  const c = E.compose.composeResult(kind, analysis, result);
  const ex = E.explain.explainAll(result, analysis, kind);
  const runId = E.log.logRun(kind, analysis, result);
  const accents = ["magenta", "cyclamen", "viridian"];
  box.innerHTML = `
    ${analysis.reader === "local" ? LOCAL_NOTE : ""}
    ${interpretationPanel(kind, c, runId)}
    <div class="pick-trio">
      ${result.picks.map((pk, i) => pickCard(pk.perfume, c.picks[i].kicker, c.picks[i], accents[i], feedbackBox(runId, pk.id))).join("")}
    </div>
    ${readingPanel(kind, analysis, ex.context, result)}
    ${engineBreakdown(E.debug, result, E.shared.catalog)}`;
  return result;
}

async function relens(kind, lensId) {
  const m = lastMatch[kind];
  if (!m) return;
  const actions = m.box.querySelector(".pick-actions")?.outerHTML || "";
  await renderMatch(m.box, kind, m.analysis, m.E, lensId);
  if (actions) m.box.insertAdjacentHTML("beforeend", actions);
  const radio = document.querySelector(`input[name="lens-${kind}"][value="${lensId}"]`);
  if (radio) radio.checked = true;
  m.box.querySelector(`[data-act="relens"][data-lens="${lensId}"]`)?.focus({ preventScroll: true });
}

async function recordReading(btn) {
  const boxEl = btn.closest(".reading-check");
  const { logInterpretation } = await import("./match-log.js");
  logInterpretation(boxEl.dataset.run, btn.dataset.aspect, btn.dataset.verdict);
  btn.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
  boxEl.querySelector("[role=status]").textContent = "Thanks. Your answers stay on this device and help Sillage weigh future readings.";
}

// What Sillage read in the memory or song, stated plainly
function readingPanel(kind, a, context, result = {}) {
  const feel = xs => xs.map(x => FEEL_WORD[x.emotion]).join(", ") || "nothing clear";
  const rows = [];
  rows.push(`<div><dt>feels like</dt><dd><strong>${esc(feel(a.primaryEmotions))}</strong>${a.secondaryEmotions.length ? `, with ${esc(feel(a.secondaryEmotions))}` : ""}</dd></div>`);
  if (kind === "memory") {
    rows.push(`<div><dt>at its center</dt><dd>${a.centralEvent ? esc(a.centralEvent.label) : "No single event, so the mood comes from your words"}</dd></div>`);
    const setting = [...a.environment.weather, ...a.environment.places].map(x => x.label);
    if (setting.length || a.environment.headingHome) rows.push(`<div><dt>setting</dt><dd>${esc(list(setting))}${a.environment.headingHome ? `${setting.length ? ". " : ""}On the way home, not at home` : ""}</dd></div>`);
    if (a.social.company.length) rows.push(`<div><dt>company</dt><dd>${esc(list(a.social.company.map(c => c.label)))}</dd></div>`);
  } else {
    rows.push(`<div><dt>we measured</dt><dd>${a.measured.length ? esc(a.measured.map(m => `${m.what}: ${m.value}${m.sure === false ? " (unsure)" : ""}`).join("; ")) : "Nothing. There's no preview for this track"}</dd></div>`);
    if (a.song.genre) rows.push(`<div><dt>genre</dt><dd>${esc(a.song.genre)}${result.useGenre ? ", which counts for 3% at most" : ", noted but not used for ranking"}</dd></div>`);
  }
  if (a.progression) rows.push(`<div><dt>it moves</dt><dd>from ${esc(FEEL_WORD[a.progression.from] || a.progression.from)} to ${esc(FEEL_WORD[a.progression.to] || a.progression.to)}</dd></div>`);
  if (a.contradictions.length) rows.push(`<div><dt>holds both</dt><dd>${esc(list(a.contradictions.map(c => c.label)))}</dd></div>`);
  const said = kind === "memory" ? a.explicit.filter(x => x.said).map(x => `"${x.said}"`) : [];
  const inferred = kind === "memory" ? a.inferred.map(x => `${x.detail}${x.because ? `, because ${x.because}` : ""}`) : [];
  return `
    <section class="reading" aria-labelledby="${kind}-reading">
      <h3 id="${kind}-reading">What we ${kind === "song" ? "heard" : "read"}, plainly</h3>
      <p class="reading-lede">${esc(context)}</p>
      <dl class="rx-rows reading-rows">${rows.join("")}</dl>
      <details>
        <summary>How we got there</summary>
        ${said.length ? `<p><strong>You said:</strong> ${esc(said.join(", "))}</p>` : ""}
        ${inferred.length ? `<p><strong>We inferred:</strong> ${esc(inferred.join("; "))}</p>` : ""}
        ${a.missing.length ? `<p><strong>Missing, so its weight went elsewhere:</strong> ${esc(a.missing.join("; "))}</p>` : ""}
      </details>
    </section>`;
}

/* ---------- Describe a memory: the Claude reading engine ---------- */
// The server (server/memory-analysis) asks Claude for a structured reading of the
// memory, and the shared engine (js/memory-match.js, js/engine/) matches it to the
// fragrance database, weighted by the chosen lens. The memory text is held only while a reading is in progress or offered for
// retry. It is never stored or logged.

const memoryState = { text: "", busy: false };
const MEMORY_KICKER = { overall: "Closest match", emotional: "The feeling", atmospheric: "The setting" };
const MEMORY_ACCENT = { overall: "magenta", emotional: "cyclamen", atmospheric: "viridian" };
const BASIS_WORD = { explicit: "you said", inferred: "our reading" };

// Why a perfume answers the memory, in plain words: its notes, the feeling,
// the texture and the air, grouped so each reads once
function reasonPhrases(reasons) {
  const of = g => reasons.filter(r => r.group === g);
  const out = [];
  const notes = [...new Set(of("accords").flatMap(r => r.notes.length ? r.notes.slice(0, 2) : [`${r.word} notes`]))];
  if (notes.length) out.push(list(notes.slice(0, 3)));
  if (of("emotions").length) out.push(`a sense of ${list(of("emotions").map(r => r.word))}`);
  if (of("textures").length) out.push(`a ${of("textures").map(r => r.word).join(", ")} texture`);
  if (of("atmospheres").length) out.push(`the air of ${list(of("atmospheres").map(r => r.word))}`);
  return out;
}

function memoryWhy(pick) {
  const name = pick.perfume.name;
  const phrases = reasonPhrases(pick.reasons);
  if (!phrases.length) return `${name} sits closest to the overall mood of your memory.`;
  const lead = { overall: "fits the memory as a whole with", emotional: "carries its feeling with", atmospheric: "brings back the setting with" }[pick.role];
  return `${name} ${lead} ${list(phrases)}.`;
}

// What Claude read in the memory, stated plainly
function memoryReading(a, lens) {
  const feel = [a.primary_emotion, ...a.secondary_emotions.filter(e => e.confidence >= 0.4)].map(e => FEEL_WORD[e.emotion] || e.emotion);
  const rows = [];
  rows.push(`<div><dt>feels like</dt><dd><strong>${esc(feel[0])}</strong>${feel.length > 1 ? `, with ${esc(list([...new Set(feel.slice(1))]))}` : ""}. ${esc(a.primary_emotion.description)}</dd></div>`);
  if (a.central_event.summary) rows.push(`<div><dt>at its center</dt><dd>${esc(a.central_event.summary)}</dd></div>`);
  if (a.environment.setting) rows.push(`<div><dt>setting</dt><dd>${esc(a.environment.setting)}</dd></div>`);
  if (a.social_context.description) rows.push(`<div><dt>company</dt><dd>${esc(a.social_context.description)}</dd></div>`);
  if (a.progression) rows.push(`<div><dt>it moves</dt><dd>${esc(a.progression)}</dd></div>`);
  const mixed = a.secondary_emotions.filter(e => e.relation !== "complements" && e.confidence >= 0.4);
  if (mixed.length) rows.push(`<div><dt>holds both</dt><dd>${esc(list(mixed.map(e => `${FEEL_WORD[a.primary_emotion.emotion]} and ${FEEL_WORD[e.emotion]}`)))}</dd></div>`);
  const details = a.details.map(d => `"${d.phrase}": ${d.interpretation} (${BASIS_WORD[d.basis]}${d.basis === "inferred" ? `, ${Math.round(d.confidence * 100)}% sure` : ""})`);
  const open = a.open_interpretations.map(o => o.interpretation);
  return `
    <section class="reading" aria-labelledby="memory-reading">
      <h3 id="memory-reading">What we read</h3>
      <p class="reading-lede">${esc(a.reading)}${lens?.reading ? ` ${esc(lens.reading)}` : ""}</p>
      <dl class="rx-rows reading-rows">${rows.join("")}</dl>
      <details>
        <summary>How we got there</summary>
        ${details.length ? `<p><strong>The details:</strong> ${esc(details.join("; "))}</p>` : ""}
        ${open.length ? `<p><strong>Possible, but we didn't assume it:</strong> ${esc(list(open))}</p>` : ""}
        <p>Uncertain readings count for less in the match, and no single word decides it.</p>
      </details>
    </section>`;
}

function memoryMessage(text, { retry = false } = {}) {
  const box = document.getElementById("memory-result");
  if (!box) return;
  box.innerHTML = `<p class="pick-empty">${esc(text)}</p>${retry ? `
    <div class="pick-actions">
      <button class="btn" data-act="memory-retry">Try again</button>
      <button class="text-link" data-act="memory-new">Describe a different memory</button>
    </div>` : ""}`;
}

function setMemoryBusy(busy) {
  memoryState.busy = busy;
  const btn = document.querySelector('[data-form="memory"] button[type="submit"]');
  if (btn) { btn.disabled = busy; btn.textContent = busy ? "Reading your memory..." : "Find its scent"; }
  document.getElementById("memory-result")?.setAttribute("aria-busy", String(busy));
}

let memoryMatcher = null;
function loadMemoryMatcher() {
  // Same catalog as Music match, without the description embeddings a Claude reading can't use
  memoryMatcher ||= Promise.all([Promise.all([loadPerfumes(), import("./catalog.js")]).then(([p, c]) => c.loadCatalog(p)), import("./memory-match.js"), import("./engine/debug.js")])
    .then(([{ catalog }, mm, debug]) => ({ catalog, debug, match: (analysis, lens) => mm.matchMemory(catalog, analysis, { lens }) }))
    .catch(err => { memoryMatcher = null; throw err; });
  return memoryMatcher;
}

async function findMemoryScent(text) {
  if (memoryState.busy) return;
  const box = document.getElementById("memory-result");
  const memory = text.trim();
  if (memory.split(/\s+/).length < 3) {
    memoryMessage("Tell us a little more: what happened, where you were, how it felt. A sentence or two is plenty.");
    return;
  }
  memoryState.text = memory;
  setMemoryBusy(true);
  memoryMessage("Reading your memory as a whole story, not word by word. This takes a few seconds.");
  try {
    // The matcher loads while Claude reads; nothing for the on-device reader loads yet
    const matcherReady = loadMemoryMatcher();
    matcherReady.catch(() => {});
    let analysis;
    try { analysis = await requestAnalysis(memory); }
    catch (err) {
      if (!canFallBack(err)) {
        const retry = err?.retryable !== false;
        if (!retry) memoryState.text = "";
        memoryMessage(`${err?.message || "Something went wrong reading that memory."}${retry ? " Your memory is still in the box, so you can try again." : ""}`, { retry });
        return;
      }
      await readMemoryLocally(memory, box);
      return;
    }
    const matcher = await matcherReady;
    if (analysis.status !== "analyzed") {
      memoryState.text = "";
      memoryMessage(analysis.status === "too_vague"
        ? "We need a little more to go on. Add where you were, who was there, the weather or how it felt."
        : "That doesn't read like a memory yet. Describe a moment: where you were, what happened and how it felt.");
      return;
    }
    const lens = LENSES.memory.find(l => l.id === chosenLens("memory")) || LENSES.memory[0];
    const result = matcher.match(analysis, lens.weights);
    const picks = result.picks;
    if (!picks.length) { memoryMessage("We read your memory but couldn't match it to a scent. Try adding a little more detail.", { retry: true }); return; }
    memoryState.text = "";
    box.innerHTML = `
      ${memoryReading(analysis, lens)}
      <div class="pick-trio">
        ${picks.map(pk => pickCard(pk.perfume, MEMORY_KICKER[pk.role], memoryWhy(pk), MEMORY_ACCENT[pk.role])).join("")}
      </div>
      <div class="pick-actions">
        <button class="text-link" data-act="memory-new">Describe a different memory</button>
      </div>
      ${engineBreakdown(matcher.debug, result, matcher.catalog)}`;
    box.querySelector(".reading h3")?.setAttribute("tabindex", "-1");
    box.querySelector(".reading h3")?.focus({ preventScroll: true });
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    memoryMessage("The perfume list didn't load. Check your connection and try again. Your memory is still in the box.", { retry: true });
  } finally {
    setMemoryBusy(false);
  }
}

// The Claude reader didn't answer. Read the memory on this device with the same shared
// engine, and only show a match when the reading is good enough (js/memory-fallback.js).
async function readMemoryLocally(memory, box) {
  const bothFailed = "We couldn't read your memory right now: our online reader isn't answering and this device couldn't read it either. Your memory is still in the box, so you can try again in a moment.";
  if (!localReaderSupported()) { memoryMessage(bothFailed, { retry: true }); return; }
  memoryMessage("Our online reader isn't answering, so we're reading this one on your device instead.");
  let E, reader;
  try { [E, reader] = await Promise.all([loadLocalEngine(), import("./analyze-memory.js")]); }
  catch (err) { memoryMessage(bothFailed, { retry: true }); return; }
  await warmModel(box);
  if (!modelWarm.done) { memoryMessage(bothFailed, { retry: true }); return; }
  let analysis;
  try { analysis = await reader.analyzeMemory(memory, E.anchors); }
  catch (err) { memoryMessage(bothFailed, { retry: true }); return; }
  const verdict = judgeLocalReading(analysis);
  if (!verdict.ok) {
    if (verdict.reason === "too_vague") {
      memoryState.text = "";
      memoryMessage("We need a little more to go on. Add where you were, who was there, the weather or how it felt.");
    } else memoryMessage(bothFailed, { retry: true });
    return;
  }
  analysis.reader = "local";
  memoryState.text = "";
  await renderMatch(box, "memory", analysis, E, chosenLens("memory"));
  box.insertAdjacentHTML("beforeend", `
    <div class="pick-actions">
      <button class="text-link" data-act="memory-new">Describe a different memory</button>
    </div>`);
  box.querySelector(".interpretation h3")?.focus({ preventScroll: true });
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setDeck({ spinning, art, line }) {
  const deck = document.getElementById("deck");
  if (!deck) return;
  if (spinning !== undefined) deck.classList.toggle("spinning", spinning);
  if (art !== undefined) {
    deck.querySelector(".record-label").innerHTML = art ? `<img src="${esc(art)}" alt="">` : lily();
  }
  if (line !== undefined) document.getElementById("now-playing").innerHTML = line;
}

const musicState = { songs: [] };

async function searchMusic(term) {
  const listBox = document.getElementById("song-list");
  document.getElementById("song-match").innerHTML = "";
  setDeck({ spinning: true, art: "", line: `Digging through the crates for "${esc(term)}"...` });
  listBox.innerHTML = `<p class="pick-empty">Searching...</p>`;
  try {
    const [songs] = await Promise.all([MUSIC.searchSongs(term), wait(900)]);
    musicState.songs = songs;
    if (!songs.length) {
      setDeck({ spinning: false, line: "No songs found. Try the title and the artist." });
      listBox.innerHTML = `<p class="pick-empty">We couldn't find that song. Try the title and the artist together, like "Espresso Sabrina Carpenter".</p>`;
      return;
    }
    setDeck({ line: "Pick your song to drop the needle." });
    listBox.innerHTML = `
      <h2 class="song-head">Which one?</h2>
      <ul class="song-list">${songs.map((s, i) => `
        <li><button class="song" data-act="pick-song" data-i="${i}">
          <img src="${esc(s.thumb)}" alt="" width="56" height="56" loading="lazy">
          <span><strong>${esc(s.title)}</strong>${esc(s.artist)}${s.genre ? `, ${esc(s.genre)}` : ""}${s.year ? `, ${esc(s.year)}` : ""}</span>
        </button></li>`).join("")}
      </ul>`;
  } catch (err) {
    setDeck({ spinning: false, line: "The record skipped. Try again in a moment." });
    listBox.innerHTML = `<p class="pick-empty">Song search didn't respond. Check your connection and try again.</p>`;
  }
}

async function pickSong(i) {
  const song = musicState.songs[i];
  if (!song) return;
  const box = document.getElementById("song-match");
  document.getElementById("song-list").innerHTML = "";
  setDeck({ spinning: true, art: song.art, line: `Now spinning: <strong>${esc(song.title)}</strong> by ${esc(song.artist)}` });
  let E;
  try { E = await loadSongEngine(); }
  catch (err) { box.innerHTML = `<p class="pick-empty">The perfume list didn't load. Check your connection and try again.</p>`; return; }
  await warmModel(box);
  box.innerHTML = `<p class="pick-empty">Listening to the preview of "${esc(song.title)}"...</p>`;
  let features = null;
  if (song.preview) { try { features = await E.audio.measurePreview(song.preview); } catch (err) { features = null; } }
  const analysis = await E.song.analyzeSong(song, features, E.anchors);
  await renderMatch(box, "song", analysis, E, chosenLens("song"));
  box.insertAdjacentHTML("beforeend", `
    <div class="pick-actions">
      ${song.preview ? `<audio controls preload="none" src="${esc(song.preview)}" aria-label="30 second preview of ${esc(song.title)}"></audio>` : ""}
      <button class="text-link" data-act="song-new">Search another song</button>
    </div>`);
  box.querySelector(".interpretation h3")?.focus({ preventScroll: true });
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function recordFit(btn) {
  const boxEl = btn.closest(".fit-check");
  const { run, id } = boxEl.dataset;
  const { logFeedback } = await import("./match-log.js");
  logFeedback(run, id, btn.dataset.verdict);
  boxEl.innerHTML = `<p role="status">Thanks. That's saved on this device to help us judge future matches.</p>`;
}

main.addEventListener("submit", e => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === "memory") findMemoryScent(form.querySelector("textarea").value);
  if (form.dataset.form === "music") searchMusic(form.querySelector("input").value.trim());
});

main.addEventListener("click", e => {
  const act = e.target.closest("[data-act]");
  if (!act) return;
  const a = act.dataset.act;
  if (a === "memory-retry" && memoryState.text) findMemoryScent(memoryState.text);
  if (a === "memory-new") {
    memoryState.text = "";
    document.getElementById("memory-result").innerHTML = "";
    const t = document.getElementById("memory-text");
    t.value = "";
    t.focus();
  }
  if (a === "pick-song") pickSong(Number(act.dataset.i));
  if (a === "fit") recordFit(act);
  if (a === "relens") relens(act.dataset.kind, act.dataset.lens);
  if (a === "read-fit") recordReading(act);
  if (a === "song-new") {
    document.getElementById("song-match").innerHTML = "";
    setDeck({ spinning: false, art: "", line: "Search a song to drop the needle." });
    const input = document.getElementById("song");
    input.value = "";
    input.focus();
  }
});

// The deck spins while the preview plays, too
main.addEventListener("play", e => { if (e.target.tagName === "AUDIO") setDeck({ spinning: true }); }, true);

/* ---------- Results ---------- */

const STYLE_WORDS = { fresh: "fresh", floral: "floral", sweet: "sweet", woody: "woody", "warm-spicy": "warm and spicy" };
const OCCASION_WORDS = { everyday: "everyday wear", work: "work and class", date: "date night", event: "big events" };
const PRICE_WORDS = { budget: "under $60", mid: "$60 to $130", luxury: "$130 and up", any: "whatever it takes for the right one" };
const PRICE_STEP = { budget: 0, mid: 1, luxury: 2, any: 2 };
const inBudget = (p, budget) => PRICE_STEP[p.price] <= PRICE_STEP[budget];
let shownBudget = "any"; // the budget of the results being drawn
const STRENGTH_WORDS = { light: "close to the skin", moderate: "noticeable up close", strong: "room-filling" };
const ACCENTS = ["cyclamen", "viridian", "magenta"];
const RANKS = ["Your top match", "Your second match", "Your third match"];

// matcher.js says "sexy vibe" and "elegant vibe": show the Sillage words instead
const tidyReason = r => r.replace(/\bsexy vibe/i, m => m[0] === "S" ? "Magnetic vibe" : "magnetic vibe")
                         .replace(/\belegant vibe/i, m => m[0] === "E" ? "Polished vibe" : "polished vibe");

const list = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

const WEAR_WORDS = { everyday: "everyday", work: "work or class", date: "dates", event: "big nights out" };
function bestFor(p) {
  const where = cap(list(p.occasions.map(o => WEAR_WORDS[o])));
  return p.seasons.length === 4 ? `${where}, all year round` : `${where} in ${list(p.seasons)}`;
}

// Official product page and photo, from js/shop.js. No photo, or a photo that
// fails to load, falls back to the drawn bottle.
function shopFor(p) {
  const s = (typeof SHOP !== "undefined" && SHOP[p.id]) || {};
  return { url: s.url || `https://www.google.com/search?q=${encodeURIComponent(p.brand + " " + p.name)}`, img: s.img, crop: s.crop };
}

const SELLERS = { "ministryofscent.com": "Ministry of Scent", "zgoperfumery.com": "ZGO Perfumery", "luckyscent.com": "Luckyscent" };
function sellerFor(p) {
  const host = shopFor(p).url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  return SELLERS[host] || p.brand;
}

function bottleShot(p) {
  const { img, crop } = shopFor(p);
  const zoom = crop ? ` class="zoomed" style="width:${crop[0]}%;left:${crop[1]}%;top:${crop[2]}%"` : "";
  if (!img) return `<div class="rx-bottle">${bottle("still")}</div>`;
  return `<div class="rx-bottle has-img">
          <img${zoom} src="${esc(img)}" alt="A bottle of ${esc(p.brand)} ${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer"
            onerror="this.parentNode.classList.remove('has-img')">
          ${bottle("still")}
        </div>`;
}

function resultCard(m, i) {
  const p = m.perfume;
  const prof = PROFILES[p.id] || { nick: "", smells: p.blurb };
  return `
    <article class="rx-card" data-accent="${ACCENTS[i]}" aria-labelledby="m-${p.id}">
      <header class="rx-head">
        <span>${RANKS[i]}</span>
        <span>${m.score}% match</span>
      </header>
      <div class="rx-top">
        ${bottleShot(p)}
        <div>
          <p class="rx-brand">${esc(p.brand)}</p>
          <h3 class="rx-name" id="m-${p.id}"><a href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">${esc(p.name)}<span class="visually-hidden"> at ${esc(sellerFor(p))} (opens in a new tab)</span></a></h3>
          ${prof.nick ? `<p class="rx-nick">${esc(prof.nick)}</p>` : ""}
        </div>
      </div>
      <dl class="rx-rows">
        <div><dt>notes of</dt><dd>
          <ul class="note-row">${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}</ul>
        </dd></div>
        <div><dt>smells like</dt><dd>${esc(prof.smells)}</dd></div>
        <div><dt>best for</dt><dd>${esc(bestFor(p))}</dd></div>
        <div><dt>why it's yours</dt><dd>${esc(tidyReason(m.reason))}</dd></div>
        <div><dt>the details</dt><dd>A ${STRENGTH_WORDS[p.strength]} trail. Full bottles run ${PRICE_WORDS[p.price]}.${inBudget(p, shownBudget) ? "" : " A little over your budget, so start with a sample."}</dd></div>
      </dl>
      <p class="rx-tip">${esc(m.tip)}</p>
      <footer class="rx-shop">
        <a class="btn" href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">Shop at ${esc(sellerFor(p))}<span class="visually-hidden"> (opens in a new tab)</span></a>
      </footer>
    </article>`;
}

async function results() {
  const saved = sessionStorage.getItem("sillage-picks");
  if (!saved) { location.hash = "#/quiz"; return null; }
  const { answers } = buildAnswers(JSON.parse(saved));
  let all;
  try { all = await loadPerfumes(); }
  catch (err) { return loadError(); }

  // Budget is a firm rule: rank everything, then show bottles in budget first.
  // Only when fewer than five fit does anything over budget appear.
  shownBudget = answers.budget;
  const scoring = answers.budget === "any" ? { ...answers, budget: "luxury" } : answers;
  const rank = a => {
    const all3 = findMatches(all, a, all.length);
    return all3.filter(m => inBudget(m.perfume, answers.budget))
      .concat(all3.filter(m => !inBudget(m.perfume, answers.budget)));
  };
  let matches = rank(scoring).slice(0, 5);
  if (matches.length < 3) {
    const extra = rank({ ...scoring, dislikes: [] })
      .filter(m => !matches.some(x => x.perfume.id === m.perfume.id));
    matches = matches.concat(extra).slice(0, 5);
  }
  const top = matches.slice(0, 3);
  const runners = matches.slice(3, 5);
  const family = FAMILIES.find(f => f.key === answers.styles[0]) || FAMILIES[0];
  const styles = answers.styles.map(s => STYLE_WORDS[s]).join(" and ");

  return `
    <section class="result-hero">
      <div class="wrap">
        <div>
          <p class="kicker">Your scent profile</p>
          <h1 tabindex="-1" id="result-title">You lean ${styles}.</h1>
          <p class="lede">${esc(top[0].perfume.name)} by ${esc(top[0].perfume.brand)} is your closest match. Here's what your answers added up to.</p>
          <p class="profile">You lean <strong>${styles}</strong> with a <strong>${VIBE_WORDS[answers.vibe]}</strong> mood. You'll wear it for <strong>${OCCASION_WORDS[answers.occasion]}</strong>, mostly in <strong>${answers.season}</strong>, with a <strong>${STRENGTH_WORDS[answers.strength]}</strong> trail and a budget of <strong>${PRICE_WORDS[answers.budget]}</strong>.</p>
        </div>
        ${polaroid(family.photo, family.alt, family.name.toLowerCase(), { tape: "pink tl" })}
      </div>
    </section>

    <div class="stripes" aria-hidden="true"></div>

    <section class="matches" aria-labelledby="matches-title">
      <div class="wrap">
        <h2 id="matches-title">Your three matches</h2>
        <div class="rx-list">
          ${top.map(resultCard).join("")}
        </div>
      </div>
    </section>

    <section class="more">
      <div class="wrap">
        <div>
          <h2>Two more worth a sniff</h2>
          <p>Close runners-up. Spray them on a tester strip next time you're near a perfume counter.</p>
          <div class="more-actions">
            <button class="btn light" data-act="retake">Retake the quiz</button>
            <a class="text-link" href="#/music">Match a song to a scent</a>
          </div>
        </div>
        <ul class="more-list">
          ${runners.map(m => `<li><strong>${esc(m.perfume.name)}</strong>${esc(m.perfume.brand)}, ${m.score}% match${inBudget(m.perfume, shownBudget) ? "" : ", a little over budget"}</li>`).join("")}
        </ul>
      </div>
    </section>`;
}

// Browsers block the perfume list when index.html is opened as a file
function loadError() {
  const asFile = location.protocol === "file:" || location.protocol === "data:";
  return `
    <section class="page">
      <div class="wrap">
        <div>
          <p class="construction">${lily()}<span><strong>Your answers are saved.</strong> We just couldn't open the perfume list.</span></p>
          <h1 tabindex="-1" id="result-title">Your matches didn't load.</h1>
          ${asFile
            ? `<p class="lede">This page was opened straight from a file, and browsers block it from reading the perfume list. Open Sillage from its web address instead, either the live site or a local server, and your results will show up.</p>`
            : `<p class="lede">Check your connection and try again. Your quiz answers are still saved.</p>`}
          <div class="hero-actions">
            <button class="btn" data-act="reload">Try again</button>
            <a class="text-link" href="https://ingahn.github.io/sillage/">Open the live site</a>
          </div>
        </div>
      </div>
    </section>`;
}

/* ---------- Router ---------- */

const routes = {
  "": { tab: "home", title: "Find your signature scent", render: home },
  "quiz": { tab: "quiz", title: "Find your scent", render: () => { state.index = 0; state.picks = {}; setTimeout(preloadNext); return quizScreen(); } },
  "results": { tab: "quiz", title: "Your matches", render: results },
  "library": { tab: "library", title: "Scent library", render: library },
  "music": { tab: "music", title: "Music match", render: music },
  "about": { tab: "about", title: "About", render: about },
};

async function route() {
  const hash = location.hash;
  if (hash && !hash.startsWith("#/")) {
    if (!document.getElementById(hash.slice(1))) await show(routes[""]);
    document.getElementById(hash.slice(1))?.scrollIntoView();
    return;
  }
  await show(routes[hash.replace(/^#\/?/, "")] || routes[""]);
}

async function show(r) {
  const html = await r.render();
  if (html == null) return;
  main.innerHTML = html;
  document.title = `Sillage | ${r.title}`;
  document.querySelectorAll(".site-header nav a").forEach(a => {
    if (a.dataset.tab === r.tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  window.scrollTo({ top: 0 });
  (document.getElementById("result-title") || main).focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);

// First visit: show the bottle while fonts and the first photos load
nextLoaderColor();
loader.classList.add("show");
const minShow = wait(1100);
route();
Promise.race([
  Promise.all([document.fonts.ready, new Promise(r => window.addEventListener("load", r))]),
  wait(2500),
]).then(() => Promise.all([wait(300), minShow])).then(() => {
  loader.classList.remove("show");
  document.body.classList.remove("is-loading");
});
