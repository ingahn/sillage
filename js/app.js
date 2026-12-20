// Sillage app: tab routing, quiz flow, results and the bottle loader.
import "../css/style.css";
import perfumeData from "../data/perfumes.json";
import { noteSketch } from "./sketches.js";
import { lily, bottle } from "./brand.js";
import { findMatches, cap } from "./matcher.js";
import { PHOTO, QUESTIONS, buildAnswers, VIBE_WORDS } from "./quiz.js";
import { PROFILES } from "./profiles.js";
import { SHOP } from "./shop.js";
import * as MUSIC from "./music-client.js";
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

// Note family photos, used by the quiz results (Phase E will revisit them through the photo review)
const FAMILIES = [
  { key: "fresh", name: "Fresh", photo: "1590482742964-2c1c0f809b8b", alt: "A close-up of juicy pink grapefruit" },
  { key: "floral", name: "Floral", photo: "1594004997706-f0ad4fc10f1e", alt: "A row of pink roses against a pale pink wall" },
  { key: "sweet", name: "Sweet", photo: "1612198790700-0ff08cb726e5", alt: "A stack of pastel pink macarons" },
  { key: "woody", name: "Woody", photo: "1708022772151-26030f4a4ba4", alt: "Soft green moss covering a forest floor" },
  { key: "warm-spicy", name: "Warm & spicy", photo: "1775807554589-72b699e566b1", alt: "Pink peppercorns hanging from a green branch" },
];

// The three ways to discover a scent, each with its own route
const WAYS = [
  { href: "#/quiz", tone: "magenta", title: "Find your scent", body: "A little quiz about your personality, tastes and everyday rituals.", action: "Take the quiz" },
  { href: "#/memory", tone: "pink", title: "Scent a memory", body: "Describe a moment, and find a fragrance that captures how it felt.", action: "Describe a memory" },
  { href: "#/music", tone: "green", title: "Music match", body: "Discover what a song you love might smell like.", action: "Find a song" },
];

function home() {
  const showcase = ["bergamot", "jasmine", "rose", "tuberose", "lavender", "iris", "pear", "black cherry", "coconut", "sea salt", "pistachio", "caramel", "vanilla", "tonka bean", "sandalwood", "amber", "musk", "incense"];
  return `
    <section class="hero" aria-labelledby="hero-title">
      <div class="wrap">
        <div class="hero-text">
          <h1 id="hero-title">Every scent starts as a memory.</h1>
          <p class="lede">Sillage finds your perfume the way you remember things: through moments, the songs you love, and the memories you carry.</p>
          <div class="hero-actions">
            <a class="btn" href="#/quiz">Take the quiz</a>
            <a class="quiet-link" href="#discover">Other ways to discover</a>
          </div>
          <p class="hero-note">No sign up. About four minutes. Three matches.</p>
        </div>
        <div class="collage">
          <span class="collage-dots" aria-hidden="true"></span>
          <figure class="collage-main">
            <span class="tape tl" aria-hidden="true"></span>
            <img class="photo" src="assets/photos/flower-market.jpg" width="735" height="874" alt="Shelves of pink, white and red peonies wrapped in paper at a flower market">
          </figure>
          <figure class="postcard">
            <span class="tape pink tr" aria-hidden="true"></span>
            <img class="photo" src="assets/photos/miho-cherry-blossoms.jpg" width="669" height="444" alt="Weeping cherry trees in full bloom, seen through a round tunnel at the Miho Museum">
          </figure>
          <img class="collage-lily" src="assets/logos/lily-320.png" width="320" height="320" alt="">
        </div>
      </div>
    </section>

    <section class="discover" id="discover" aria-labelledby="discover-title">
      <div class="wrap">
        <h2 id="discover-title">Discover your fragrance</h2>
        <ul class="ways">
          ${WAYS.map(w => `
          <li class="way" data-tone="${w.tone}">
            <h3>${esc(w.title)}</h3>
            <p>${esc(w.body)}</p>
            <a class="way-link" href="${w.href}">${esc(w.action)}<span class="visually-hidden">: ${esc(w.title)}</span></a>
          </li>`).join("")}
        </ul>
      </div>
    </section>

    <section class="how" aria-labelledby="how-title">
      <div class="wrap">
        <h2 id="how-title">How it works</h2>
        <ol class="how-row">
          <li class="how-step"><h3>Tell us a little</h3><p>Answer ${QUESTIONS.length} questions about candle shops, old diaries and how far you want your scent to travel, or start from a memory or a song.</p></li>
          <li class="how-step"><h3>We read the room</h3><p>What you share becomes a mood, a season, the notes you lean toward and the moments you'll wear it.</p></li>
          <li class="how-step"><h3>Meet your matches</h3><p>Get three perfumes, the notes inside each one and exactly why they fit.</p></li>
        </ol>
      </div>
    </section>

    <section class="name-block" id="name" aria-labelledby="name-title">
      <div class="wrap">
        <div class="name-head">
          <h2 id="name-title">Why Sillage?</h2>
          <p class="say">Say it like this: see-yahzh.</p>
        </div>
        <div class="name-body">
          <p>In French, sillage is the wake a boat draws across the water, the ripples that keep moving long after the boat has passed. Perfumers borrowed the word for something just as fleeting: the trail of fragrance that lingers in the air after you walk by or leave a room.</p>
          <p>It's the part of your perfume other people remember. Sillage helps you choose that trail on purpose, by turning the moments you already love into notes, moods and seasons that point to your bottle.</p>
        </div>
      </div>
    </section>

    <section class="notes-block" aria-labelledby="notes-title">
      <div class="wrap">
        <h2 id="notes-title">Every note gets a sketch</h2>
        <p class="intro">Perfumes are built from notes: the citrus you smell first, the flowers in the middle, the woods and vanilla that stay on your skin for hours. Your results show the notes in each match so you can learn what you love.</p>
        <ul class="note-grid">
          ${showcase.map(n => `<li><span class="note-tile">${noteSketch(n)}</span>${esc(n)}</li>`).join("")}
        </ul>
        <p class="library-line">A browsable scent library, with filters by note family, is still being built. <a href="#/library">See what's planned</a></p>
      </div>
    </section>

    <section class="cta-block" aria-labelledby="cta-title">
      <div class="wrap">
        ${lily("cta-lily")}
        <h2 id="cta-title">Ready to find yours?</h2>
        <p>About four minutes, no sign up and no email. Just you and a few very specific memories.</p>
        <a class="btn" href="#/quiz">Start the quiz</a>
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
          </div>
          <p class="now-playing" id="now-playing">Search a song to see its details.</p>
        </div>
        <div>
          <h1 id="music-title" tabindex="-1">What does your song smell like?</h1>
          <p class="lede">Search any song and pick the exact recording. Sillage reads what the song is about, how it feels and the world it builds, adds what it means to you if you like, then picks three perfumes that song would wear.</p>
          <form class="music-form" data-form="music" role="search">
            <label for="song">Song, artist or album</label>
            <div class="search-row">
              <input id="song" type="search" placeholder="No Surprises by Radiohead" autocomplete="off" required minlength="2" maxlength="120">
              <button class="btn" type="submit">Search</button>
            </div>
          </form>
          <p class="fine">Song details come from MusicBrainz, the open music encyclopedia. Sillage doesn't play, download or analyze any audio, and never uses lyrics.</p>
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
          <p>Photos come from <a href="https://unsplash.com">Unsplash</a>, except the flower market and the Miho Museum cherry blossoms on the home page, which belong to their photographers. Song details come from <a href="https://musicbrainz.org">MusicBrainz</a> (CC0 data), and listening links go to the services themselves. Perfume details are summarized for discovery, and Sillage isn't affiliated with any brand listed here.</p>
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
        </form>`;
}

function memoryPage() {
  return `
    <section class="memory-page dots" aria-labelledby="mem-title">
      <div class="wrap">
        <div class="paper-card memory-card">
          <h1 id="mem-title" tabindex="-1">Describe a memory</h1>
          <p class="lede">Tell us about a moment that stayed with you: what happened, where you were, who was there, how it felt. Sillage reads it as a whole story and finds three perfumes it smells like. Your words are read once to find your match and never saved.</p>
          ${memoryForm()}
        </div>
        <div class="memory-result" id="memory-result" aria-live="polite"></div>
      </div>
    </section>`;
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
// embeddings, the result layer and the shared engine. Describe a memory loads it only when
// the Claude reader can't answer, so it never slows that path. Music match has its own
// lighter loader (loadSongCatalog) because a song reading needs no embeddings.
function loadLocalEngine() {
  if (!localEngine) {
    localEngine = Promise.all([
      Promise.all([loadPerfumes(), import("./catalog.js")]).then(([p, c]) => c.loadCatalog(p, { embeddings: true })), import("../data/semantic-anchors.json"),
      import("./explain.js"), import("./match-log.js"), import("./compose-result.js"),
      import("./engine/app-adapter.js"), import("./engine/rerank.js"), import("./engine/debug.js"),
    ]).then(([{ catalog, fragrancesDoc }, anch, explain, log, compose, adapter, rr, debug]) => ({
      anchors: anch.default.anchors, explain, log, compose, debug,
      // Contextual reranking is off unless the build sets VITE_RERANK_URL (js/engine/rerank.js);
      // otherwise ranking is numeric only.
      shared: adapter.createAppEngine({ catalog, fragrancesDoc, reranker: rr.rerankerFromEnv(import.meta.env) }),
    })).catch(err => { localEngine = null; throw err; });
  }
  return localEngine;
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

// While Claude reads (often about half a minute), show what Sillage is looking at, one step
// at a time, so the wait doesn't feel stuck. The steps describe the reading; they are not a
// live progress bar. Returns a stop function; it also stops when the box is replaced.
const READING_STEP_MS = 5500;
function readingProgress(box, steps, note = "This usually takes about half a minute.") {
  if (!box) return () => {};
  box.innerHTML = `<div class="pick-empty reading-progress">
    <p class="reading-progress-now" role="status" aria-live="polite"></p>
    <ol class="reading-steps" aria-hidden="true">${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
    <p class="reading-progress-note">${esc(note)}</p>
  </div>`;
  const now = box.querySelector(".reading-progress-now"), items = [...box.querySelectorAll(".reading-steps li")];
  let i = 0, timer = null;
  const show = () => {
    items.forEach((li, k) => { li.classList.toggle("is-done", k < i); li.classList.toggle("is-now", k === i); });
    now.textContent = i < steps.length ? `${steps[i]}...` : "Almost there...";
  };
  const stop = () => { clearInterval(timer); timer = null; };
  show();
  timer = setInterval(() => {
    if (!now.isConnected) return stop();
    if (i < steps.length) { i++; show(); } else stop();
  }, READING_STEP_MS);
  return stop;
}
const MEMORY_STEPS = ["Reading your memory as a whole story", "Finding the feelings in it", "Picturing the place: the light, the air, the weather", "Noticing the textures and scents", "Weighing what matters most", "Choosing three perfumes from the collection"];
const songSteps = withContext => ["Reading what the song is about", "Finding its feelings", "Imagining the world it builds", ...(withContext ? ["Adding what it means to you"] : []), "Choosing three perfumes from the collection"];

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
  const stopProgress = readingProgress(box, MEMORY_STEPS);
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
    stopProgress();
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
    } else if (verdict.reason === "no_center") {
      memoryMessage("Our online reader isn't available just now, and on this device we couldn't tell what happened in this memory. Try again in a moment, or add what happened and how it felt.", { retry: true });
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

/* ---------- Music match ---------- */
// Three separate parts (docs/MUSIC.md):
//   discovery       MusicBrainz search, through server/music/ (js/music-client.js)
//   interpretation  Sillage's reading of the recording (library, saved or Claude), plus the
//                   visitor's optional association, matched by the shared engine (js/song-match.js)
//   playback        links out to listening services. Sillage plays, downloads and analyzes
//                   no audio, and a scent never depends on opening a link.

const SONG_KICKER = { overall: "Closest match", emotional: "The feeling", atmospheric: "The atmosphere", narrative: "The story" };
const SONG_ACCENT = { overall: "magenta", emotional: "cyclamen", atmospheric: "viridian", narrative: "viridian" };
const BRAND_TONES = ["#832D51", "#EA6993", "#F8CAE4", "#CFDD9D", "#447A5F"];
const songState = { results: [], recording: null, canonical: null, personal: null, busy: false, offline: false };

const hashOf = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// Original artwork: two of Sillage's own colors, picked from the recording ID (or the
// reading's palette once there is one). No album art is fetched or shown.
function toneFor(mbid, palette = []) {
  if (palette.length >= 2) return [palette[0].hex, palette[1].hex];
  const h = hashOf(mbid);
  const a = BRAND_TONES[h % 5], b = BRAND_TONES[(h >> 3) % 5 === h % 5 ? (h + 1) % 5 : (h >> 3) % 5];
  return [a, b];
}
const songArt = (mbid, palette, cls = "song-art") => {
  const [a, b] = toneFor(mbid, palette);
  return `<span class="${cls}" style="--c1:${esc(a)};--c2:${esc(b)}" aria-hidden="true"><span>${lily()}</span></span>`;
};
const songLength = ms => (ms ? `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}` : "");

function setDeck({ busy, tones, line }) {
  const deck = document.getElementById("deck");
  if (!deck) return;
  if (busy !== undefined) deck.classList.toggle("spinning", busy);
  if (tones !== undefined) {
    const label = deck.querySelector(".record-label");
    label.style.setProperty("--c1", tones ? tones[0] : "");
    label.style.setProperty("--c2", tones ? tones[1] : "");
  }
  if (line !== undefined) document.getElementById("now-playing").innerHTML = line;
}

async function searchMusic(term) {
  const listBox = document.getElementById("song-list");
  if (term.trim().length < 2) { listBox.innerHTML = `<p class="pick-empty">Type a song title, an artist or both.</p>`; return; }
  document.getElementById("song-match").innerHTML = "";
  songState.recording = null;
  setDeck({ busy: true, tones: null, line: `Looking up "${esc(term)}" on MusicBrainz...` });
  listBox.innerHTML = `<p class="pick-empty" role="status">Searching...</p>`;
  try {
    const { results, source, notice } = await MUSIC.searchSongs(term);
    songState.results = results;
    if (!results.length) {
      setDeck({ busy: false, line: "No songs found. Try the title and the artist." });
      listBox.innerHTML = `<p class="pick-empty">We couldn't find that song. Try the title and the artist together, like "No Surprises by Radiohead".</p>`;
      return;
    }
    const several = results.some(r => r.hasOtherVersions);
    setDeck({ busy: false, line: "Pick the recording you mean." });
    listBox.innerHTML = `
      <h2 class="song-head" tabindex="-1">Which recording?</h2>
      ${notice ? `<p class="reader-note" role="note">${esc(notice)}</p>` : ""}
      ${several ? `<p class="fine song-hint">Some songs have more than one recording, such as live versions or remixes. Each one is listed with what sets it apart.</p>` : ""}
      <ul class="song-list">${results.map((s, i) => `
        <li><button class="song" data-act="pick-song" data-i="${i}">
          ${songArt(s.mbid)}
          <span><strong>${esc(s.title)}</strong>${esc(s.artist)}${s.release ? `, ${esc(s.release.title)}` : ""}${s.year ? ` (${esc(s.year)})` : ""}
            ${s.version ? `<em class="song-version">${esc(s.version.label)}</em>` : ""}${songLength(s.lengthMs) ? `<small> ${songLength(s.lengthMs)}</small>` : ""}</span>
        </button></li>`).join("")}
      </ul>
      <p class="fine">Song details from <a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz<span class="visually-hidden"> (opens in a new tab)</span></a>, the open music encyclopedia.</p>`;
    listBox.querySelector(".song-head")?.focus({ preventScroll: true });
  } catch (err) {
    if (err?.name === "AbortError") return;
    setDeck({ busy: false, line: "Song search didn't answer." });
    listBox.innerHTML = `<p class="pick-empty">${esc(err?.message || "Song search didn't respond.")} Check your connection and try again in a moment.</p>`;
  }
}

function listeningSection(rec) {
  const links = rec.links || [];
  const direct = links.filter(l => l.kind === "direct"), search = links.filter(l => l.kind === "search");
  const item = l => `<li><a class="listen-link ${l.kind}" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">
      <span>${esc(l.name)}</span><small>${l.kind === "direct" ? "Track page" : "Search"}</small><span class="visually-hidden"> (opens in a new tab)</span></a></li>`;
  return `
    <section class="listen-links" aria-labelledby="listen-h">
      <h3 id="listen-h">Listen elsewhere</h3>
      <p class="fine">Sillage doesn't play music. These open the song on another service in a new tab, and you don't need them to find a scent.</p>
      ${direct.length ? `<ul class="listen-list" aria-label="Track pages">${direct.map(item).join("")}</ul>` : ""}
      ${search.length ? `<ul class="listen-list" aria-label="Searches">${search.map(item).join("")}</ul>` : ""}
      <p class="fine">${direct.length ? "Track pages are linked to this exact recording in MusicBrainz. " : "MusicBrainz has no track pages for this recording yet. "}${search.length ? "Searches look the song up by title and artist, so a service may show another version or not carry it." : ""}</p>
    </section>`;
}

async function pickSong(i) {
  const pick = songState.results[i];
  if (!pick) return;
  const box = document.getElementById("song-match");
  document.getElementById("song-list").innerHTML = "";
  setDeck({ busy: true, tones: toneFor(pick.mbid), line: `Getting the details for <strong>${esc(pick.title)}</strong>...` });
  box.innerHTML = `<p class="pick-empty" role="status">Getting the details for "${esc(pick.title)}"...</p>`;
  let rec;
  try { rec = await MUSIC.getRecording(pick.mbid); }
  catch (err) {
    setDeck({ busy: false, line: "That didn't load." });
    box.innerHTML = `<p class="pick-empty">${esc(err?.message || "The song details didn't load.")} Try again in a moment.</p>
      <div class="pick-actions"><button class="text-link" data-act="song-new">Search another song</button></div>`;
    return;
  }
  songState.recording = rec;
  songState.canonical = songState.personal = null;
  setDeck({ busy: false, line: `Selected: <strong>${esc(rec.title)}</strong> by ${esc(rec.artist)}` });
  const meta = [rec.release?.title, rec.year, songLength(rec.lengthMs)].filter(Boolean).map(esc).join(" · ");
  box.innerHTML = `
    <article class="listen-card" aria-labelledby="listen-title">
      <div class="listen-top">
        ${songArt(rec.mbid, [], "listen-art")}
        <div>
          <p class="interp-kicker">Your song</p>
          <h2 id="listen-title" tabindex="-1">${esc(rec.title)}</h2>
          <p class="listen-artist">${esc(rec.artist)}</p>
          ${meta ? `<p class="listen-meta">${meta}</p>` : ""}
          ${rec.version ? `<p class="listen-meta">Version: ${esc(rec.version.label)}</p>` : ""}
          <p class="fine">Details from <a href="https://musicbrainz.org/recording/${esc(rec.mbid)}" target="_blank" rel="noopener noreferrer">MusicBrainz<span class="visually-hidden"> (opens in a new tab)</span></a>${rec.source === "library" ? ", saved in Sillage's library" : ""}.</p>
        </div>
      </div>
      ${listeningSection(rec)}
      <form class="song-scent-form" data-form="song-scent">
        <h3>Find its scent</h3>
        ${lensPicker("song")}
        <label for="song-context">What does this song mean to you? <span class="fine">(optional)</span></label>
        <textarea id="song-context" rows="3" maxlength="400" placeholder="It reminds me of driving through the city at night after losing someone I cared about."></textarea>
        <p class="fine">Your words are read for this match only and never saved. No lyrics needed.</p>
        <button class="btn" type="submit">Find its scent</button>
      </form>
    </article>
    <div class="song-scent" id="song-scent" aria-live="polite"></div>
    <div class="pick-actions"><button class="text-link" data-act="song-new">Search another song</button></div>`;
  box.querySelector("#listen-title")?.focus({ preventScroll: true });
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

let songCatalog = null;
function loadSongCatalog() {
  // The same catalog as Describe a memory, without the description embeddings a reading can't use
  songCatalog ||= Promise.all([Promise.all([loadPerfumes(), import("./catalog.js")]).then(([p, c]) => c.loadCatalog(p)), import("./song-match.js"), import("./engine/debug.js"), import("./compose-result.js")])
    .then(([{ catalog }, sm, debug, compose]) => ({ catalog, debug, colors: compose.COLORS, match: (input, lens) => sm.matchSong(catalog, input, { lens }) }))
    .catch(err => { songCatalog = null; throw err; });
  return songCatalog;
}

function setSongBusy(busy) {
  songState.busy = busy;
  const btn = document.querySelector('[data-form="song-scent"] button[type="submit"]');
  if (btn) { btn.disabled = busy; btn.textContent = busy ? "Reading the song..." : "Find its scent"; }
  document.getElementById("song-scent")?.setAttribute("aria-busy", String(busy));
}
const songMessage = (html, { retry = false } = {}) => {
  const box = document.getElementById("song-scent");
  if (box) box.innerHTML = `<p class="pick-empty">${html}</p>${retry ? `<div class="pick-actions"><button class="btn" data-act="song-retry">Try again</button></div>` : ""}`;
};

async function findSongScent(form) {
  const rec = songState.recording;
  if (!rec || songState.busy) return;
  const context = form.querySelector("textarea").value.trim();
  setSongBusy(true);
  const stopProgress = readingProgress(document.getElementById("song-scent"), songSteps(Boolean(context)));
  setDeck({ busy: true });
  try {
    const matcherReady = loadSongCatalog();
    matcherReady.catch(() => {});
    const { canonical, personal, offline } = await MUSIC.interpretSong(rec.mbid, context);
    songState.canonical = canonical; songState.personal = personal; songState.offline = offline;
    await renderSongScent(await matcherReady, chosenLens("song"), { focus: true });
  } catch (err) {
    songMessage(`${esc(err?.message || "Something went wrong reading that song.")}${err?.retryable === false ? "" : " Try again in a moment."}`, { retry: err?.retryable !== false });
  } finally {
    stopProgress();
    setSongBusy(false);
    setDeck({ busy: false });
  }
}

const FEEL = e => FEEL_WORD[e] || e;
// Why a perfume answers this song: the song's interpreted identity, then the perfume's own notes and character
function songWhy(pick, rec, song, personal) {
  const name = pick.perfume.name;
  const of = g => pick.reasons.filter(r => r.group === g);
  const phrases = reasonPhrases(pick.reasons);
  if (of("narratives").length) { const w = of("narratives")[0].word; phrases.push(`the shape of ${/^[aeiou]/i.test(w) ? "an" : "a"} ${w} story`); }
  const feel = song ? [song.primary_emotion.emotion, ...song.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)] : [personal.primary_emotion.emotion];
  const theme = song?.themes.find(t => t.confidence >= .4)?.theme;
  const ref = song
    ? `"${rec.title}" reads as ${list([...new Set(feel)].slice(0, 2).map(FEEL))}${theme ? `, a song about ${theme.toLowerCase()}` : ""}${personal ? `, and for you it carries ${FEEL(personal.primary_emotion.emotion)}` : ""}.`
    : `What "${rec.title}" means to you reads as ${FEEL(personal.primary_emotion.emotion)}.`;
  const lead = { overall: "answers it with", emotional: "carries that feeling with", atmospheric: "holds its atmosphere with", narrative: "follows its story with" }[pick.role] || "answers it with";
  return phrases.length ? `${ref} ${name} ${lead} ${list(phrases)}.` : `${ref} ${name} sits closest to that reading as a whole.`;
}

function songPalette(COLORS, song, personal) {
  const keys = song ? [song.primary_emotion.emotion, ...song.target.atmospheres.map(a => a.dimension), ...song.target.textures.map(t => t.dimension), ...song.secondary_emotions.map(e => e.emotion)]
    : [personal.primary_emotion.emotion, ...personal.target.atmospheres.map(a => a.dimension), ...personal.target.textures.map(t => t.dimension)];
  return [...new Set(keys)].filter(k => COLORS[k]).slice(0, 5).map(k => ({ hex: COLORS[k][1], name: COLORS[k][0], from: WORDS_FOR[k] || k }));
}
const WORDS_FOR = { domestic: "indoors", nightlife: "a night out", night: "after dark", sunlit: "sunlight", wintry: "winter air", urban: "the city" };

const SOURCE_NOTE = {
  reviewed: "Reviewed by Sillage.",
  library: "A saved Sillage interpretation, not yet reviewed by a person.",
  cached: "An interpretation written by Claude for Sillage. It hasn't been reviewed by a person.",
  generated: "A new interpretation written by Claude for Sillage. It hasn't been reviewed by a person.",
};
const BASIS_NOTE = { metadata: "from MusicBrainz", editorial: "as documented", inferred: "our reading" };

function songReadingPanel(rec, song, personal, canonical, result) {
  const rows = [];
  const facts = [rec.release ? `${rec.release.title}${rec.year ? ` (${rec.year})` : ""}` : rec.year, songLength(rec.lengthMs), rec.version?.label].filter(Boolean);
  rows.push(`<div><dt>the facts</dt><dd>${esc(rec.title)} by ${esc(rec.artist)}${facts.length ? `, ${esc(facts.join(", "))}` : ""}. From MusicBrainz.</dd></div>`);
  if (song) {
    const sec = song.secondary_emotions.filter(e => e.confidence >= .4).map(e => FEEL(e.emotion));
    rows.push(`<div><dt>feels like</dt><dd><strong>${esc(FEEL(song.primary_emotion.emotion))}</strong>${sec.length ? `, with ${esc(list(sec))}` : ""}. ${esc(song.primary_emotion.description)}</dd></div>`);
    if (song.themes.length) rows.push(`<div><dt>about</dt><dd>${esc(song.themes.map(t => `${t.theme} (${BASIS_NOTE[t.basis]})`).join("; "))}</dd></div>`);
    if (song.interpersonal.known) rows.push(`<div><dt>between</dt><dd>${esc(song.interpersonal.description)}</dd></div>`);
    if (song.progression.known) rows.push(`<div><dt>it moves</dt><dd>${esc(song.progression.description)}</dd></div>`);
    if (song.atmosphere.known) rows.push(`<div><dt>its world</dt><dd>${esc(song.atmosphere.description)}</dd></div>`);
    const sonic = ["texture", "instrumentation", "vocals"].filter(k => song.sonic[k].known).map(k => `${song.sonic[k].description} (${BASIS_NOTE[song.sonic[k].basis]})`);
    rows.push(`<div><dt>the sound</dt><dd>${sonic.length ? esc(sonic.join(" ")) : "Not known. We haven't heard this recording and its sound isn't reliably documented, so the sound doesn't count in this match."}</dd></div>`);
    if (song.contradictions.length) rows.push(`<div><dt>holds both</dt><dd>${esc(song.contradictions.map((c, i) => { const d = c.description.replace(/\.$/, ""); return i && !/^I\b/.test(d) ? d[0].toLowerCase() + d.slice(1) : d; }).join("; "))}</dd></div>`);
  }
  if (personal) rows.push(`<div><dt>for you</dt><dd>${esc(personal.reading)}</dd></div>`);
  const unknowns = song ? [...song.unknowns, ...(!["texture", "instrumentation", "vocals"].some(k => song.sonic[k].known) ? ["the sound of the recording"] : [])] : [];
  return `
    <section class="reading" aria-labelledby="song-reading">
      <h3 id="song-reading">What we know, and what we think</h3>
      <dl class="rx-rows reading-rows">${rows.join("")}</dl>
      <details>
        <summary>How we got there</summary>
        ${song ? `<p><strong>How well we know it:</strong> ${esc(song.knowledge.note)}</p>` : ""}
        ${unknowns.length ? `<p><strong>Not known, so left out rather than guessed:</strong> ${esc(list([...new Set(unknowns)]))}.</p>` : ""}
        <p>Facts from MusicBrainz are kept apart from interpretation. Documented details count for more than our own reading, and nothing here comes from the audio or the lyrics: Sillage uses neither.${personal ? " Your association adds to this match only; it doesn't change the song's own reading." : ""}</p>
        ${canonical?.source && SOURCE_NOTE[canonical.source] ? `<p>${esc(SOURCE_NOTE[canonical.source])}</p>` : ""}
      </details>
    </section>`;
}

async function renderSongScent(matcher, lensId, { focus = false } = {}) {
  const box = document.getElementById("song-scent");
  const rec = songState.recording;
  if (!box || !rec) return;
  const { canonical, personal: p } = songState;
  const song = canonical?.reading?.status === "interpreted" ? canonical.reading : null;
  const personal = p?.status === "analyzed" ? p.analysis : null;
  const notes = [];
  if (songState.offline) notes.push("Our online reader isn't available right now, so this comes from Sillage's saved song library.");
  if (p && !personal) notes.push(p.status === "too_short" || p.status === "too_vague"
    ? "Your words were a little short to read on their own, so this match uses the song alone. Add where you were or how it felt to bring them in."
    : p.status === "not_a_memory" || p.status === "declined" ? "We couldn't read your words as a personal association, so this match uses the song alone."
      : "We couldn't read your association just now, so this match uses the song alone.");

  if (!song && !personal) {
    const unknown = canonical?.reading?.status === "insufficient_knowledge";
    box.innerHTML = `${notes.map(n => `<p class="reader-note" role="note">${esc(n)}</p>`).join("")}
      <div class="pick-empty song-unknown">
        <p><strong>${unknown ? `We don't know "${esc(rec.title)}" well enough to interpret it honestly.` : `We can't read "${esc(rec.title)}" right now.`}</strong></p>
        <p>${unknown ? "Rather than guess from its title or genre, we'd like to hear from you. Tell us what the song means to you above, and we'll find a scent for that." : "Our song reader isn't available and this song isn't in Sillage's library yet. You can describe what it means to you above, or try again in a moment."}</p>
      </div>
      ${unknown ? "" : `<div class="pick-actions"><button class="btn" data-act="song-retry">Try again</button></div>`}`;
    document.getElementById("song-context")?.focus();
    return;
  }

  const result = matcher.match({ song, personal }, lensId);
  if (!result?.picks.length) { songMessage("We read the song but couldn't match it to a scent. Try another reading lens.", { retry: true }); return; }
  const palette = songPalette(matcher.colors, song, personal);
  const tones = toneFor(rec.mbid, palette);
  setDeck({ tones });
  document.querySelector(".listen-art")?.setAttribute("style", `--c1:${tones[0]};--c2:${tones[1]}`);
  const lens = LENSES.song.find(l => l.id === result.appliedLens);
  const feelTags = song ? [song.primary_emotion.emotion, ...song.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)] : [personal.primary_emotion.emotion, ...personal.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)];
  const airTags = (song || personal).target.atmospheres.filter(a => a.confidence >= .3).map(a => WORDS_FOR[a.dimension] || a.dimension);
  box.innerHTML = `
    ${notes.map(n => `<p class="reader-note" role="note">${esc(n)}</p>`).join("")}
    <section class="interpretation" aria-labelledby="song-title">
      <p class="interp-kicker">Our interpretation${song && canonical?.source === "reviewed" ? " · reviewed" : ""}</p>
      <h3 id="song-title" tabindex="-1">${esc(song ? song.identity : `"${rec.title}", as you hear it`)}</h3>
      <p class="interp-lede">${esc(song ? song.interpretation : personal.reading)}${lens?.reading ? ` ${esc(lens.reading)}` : ""}</p>
      ${result.lensLimited && !(result.lens === "personal" && p) ? `<p class="reader-note" role="note">${esc(result.lensLimited)}</p>` : ""}
      ${canonical?.source && SOURCE_NOTE[canonical.source] && song ? `<p class="source-note">${esc(SOURCE_NOTE[canonical.source])}</p>` : ""}
      <div class="interp-tags">
        <div><span class="tag-label">Emotional</span><ul class="tags" role="list">${[...new Set(feelTags)].map(t => `<li>${esc(FEEL(t))}</li>`).join("")}</ul></div>
        ${airTags.length ? `<div><span class="tag-label">Atmosphere</span><ul class="tags tags-sensory" role="list">${[...new Set(airTags)].map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      </div>
      ${palette.length ? `
      <details class="palette">
        <summary>See it as a color palette</summary>
        <ul class="swatches" role="list">${palette.map(sw => `<li><span class="swatch" style="background:${esc(sw.hex)}" aria-hidden="true"></span>${esc(sw.name)}<small>${esc(sw.from)}</small></li>`).join("")}</ul>
        <p class="fine">An artistic palette drawn from our reading, not a measurement.</p>
      </details>` : ""}
      <div class="relens" role="group" aria-label="Read it a different way">
        <span>Read it for:</span>
        ${LENSES.song.map(l => `<button class="chip" data-act="song-lens" data-lens="${l.id}" aria-pressed="${l.id === result.lens}">${esc(l.label)}</button>`).join("")}
      </div>
      <p class="fine">Connections between a song, a feeling and a perfume are Sillage's artistic interpretation. Each perfume's notes come from our fragrance database.</p>
    </section>
    <div class="pick-trio">
      ${result.picks.map(pk => pickCard(pk.perfume, SONG_KICKER[pk.role] || "A match", songWhy(pk, rec, song, personal), SONG_ACCENT[pk.role] || "magenta")).join("")}
    </div>
    ${songReadingPanel(rec, song, personal, canonical, result)}
    ${engineBreakdown(matcher.debug, result, matcher.catalog)}`;
  if (focus) { box.querySelector("#song-title")?.focus({ preventScroll: true }); box.scrollIntoView({ behavior: "smooth", block: "start" }); }
}

async function relensSong(lensId) {
  if (!songState.canonical && !songState.personal) return;
  const matcher = await loadSongCatalog();
  await renderSongScent(matcher, lensId);
  const radio = document.querySelector(`input[name="lens-song"][value="${lensId}"]`);
  if (radio) radio.checked = true;
  document.querySelector(`[data-act="song-lens"][data-lens="${lensId}"]`)?.focus({ preventScroll: true });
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
  if (form.dataset.form === "song-scent") findSongScent(form);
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
  if (a === "song-lens") relensSong(act.dataset.lens);
  if (a === "song-retry") { const f = document.querySelector('[data-form="song-scent"]'); if (f) findSongScent(f); }
  if (a === "song-new") {
    document.getElementById("song-match").innerHTML = "";
    songState.recording = songState.canonical = songState.personal = null;
    setDeck({ busy: false, tones: null, line: "Search a song to see its details." });
    const input = document.getElementById("song");
    input.value = "";
    input.focus();
  }
});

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
  "memory": { tab: "memory", title: "Memory match", render: memoryPage },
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
