// Sillage app: tab routing, quiz flow, results and the bottle loader.
import "../css/style.css";
import perfumeData from "../data/perfumes.json";
import { sketch, noteSketch, NOTE_MAP } from "./sketches.js";
import { NOTE_GALLERY } from "./note-gallery.js";
import { lily, bottle } from "./brand.js";
import { findMatches, cap } from "./matcher.js";
import { PHOTO, QUESTIONS, buildAnswers, VIBE_WORDS } from "./quiz.js";
import { PROFILES } from "./profiles.js";
import { SHOP } from "./shop.js";
import * as MUSIC from "./music-client.js";
import { FEELINGS, withFeelings } from "./song-feelings.js";
import { embedsFor } from "./music-links.js";
import { isSensitive } from "./song-interpretation-schema.js";
import { LENSES, DEFAULT_LENS } from "./interpretation.js";
import { requestAnalysis, withFeeling, REFINE_FEELINGS, FEELING_MAX } from "./memory-client.js";
import { readingConfidence } from "./memory-analysis-schema.js";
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

// The botanical repeat (css: --pat-botanical-img) is drawn from Sillage's own doodles:
// a sprig and lily of the valley on a 132 by 60 tile, in sage, with no ink filter so it stays light.
function botanicalTile() {
  const inner = name => sketch(name).replace(/^[\s\S]*?<g[^>]*>/, "").replace(/<\/g><\/svg>\s*$/, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 60" width="132" height="60">`
    + `<g fill="none" stroke="#97A273" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">`
    + `<g transform="translate(4 4) scale(.4)">${inner("sprig")}</g>`
    + `<g transform="translate(70 8) scale(.36) rotate(14 60 60)">${inner("bells")}</g></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
document.documentElement.style.setProperty("--pat-botanical-img", botanicalTile());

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
            <span class="tape ribbon tl" aria-hidden="true"></span>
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
        <p class="library-line"><a href="#/notes">See every sketch</a>. A browsable scent library, with filters by note family, is still being built. <a href="#/library">See what's planned</a></p>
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
          <p class="construction">${lily()}<span><strong>Still being written.</strong> This page isn't finished yet.</span></p>
          <h1>${title}</h1>
          ${body}
          <ul class="plan-list">${list.map(i => `<li>${i}</li>`).join("")}</ul>
          <a class="btn" href="#/quiz">Take the quiz while you wait</a>
        </div>
      </div>
    </section>
    <div class="stripes pink" aria-hidden="true"></div>`;
}

// Every note gets a sketch: the illustrated gallery (UX.F). No search, filters or
// perfume browsing yet: those wait for Nadia's approval of a data source.
function noteDetail(n) {
  return `
          <p class="nd-kicker">This sketch</p>
          <div class="nd-art">${sketch(n.key, "", "nd-sketch")}</div>
          <h2 id="nd-title">${esc(n.label)}</h2>
          ${n.accord ? `<p class="nd-accord">Usually an accord: a scent impression a perfumer builds, not a single natural ingredient.</p>` : ""}
          <p>In Sillage's collection it stands for ${n.notes.length === 1 ? "" : `${n.notes.length} notes: `}${esc(n.notes.join(", "))}.</p>`;
}

function notesPage() {
  const first = NOTE_GALLERY.find(n => n.key === "rose") || NOTE_GALLERY[0];
  return `
    <section class="notes-hero" aria-labelledby="notes-page-title">
      <div class="wrap">
        <div>
          <h1 id="notes-page-title" tabindex="-1">Every note gets a sketch.</h1>
          <p class="lede">The drawings Sillage uses for the notes in its perfumes. Choose one to see which notes it stands for.</p>
        </div>
        <img class="notes-lily" src="assets/logos/lily-320.png" width="320" height="320" alt="">
      </div>
    </section>
    <div class="pat pat-botanical pat-band wide" aria-hidden="true"></div>
    <section class="notes-gallery">
      <div class="wrap">
        <ul class="ng-grid pat pat-gingham" role="list">${NOTE_GALLERY.map(n => `
          <li><button class="ng-tile" data-act="note" data-key="${esc(n.key)}" aria-pressed="${n === first}" aria-controls="note-detail">
            <span class="note-tile">${sketch(n.key)}</span><span class="ng-name">${esc(n.label)}</span></button></li>`).join("")}
        </ul>
        <aside class="note-detail" id="note-detail" aria-live="polite" aria-labelledby="nd-title">${noteDetail(first)}</aside>
      </div>
      <div class="wrap"><p class="fine notes-foot">Each drawing covers a family of related notes. A browsable scent library is still being built.</p></div>
    </section>`;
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
          <figure class="deck-frame pat pat-tartan" aria-hidden="true">
            <span class="tape tl"></span>
            <div class="deck-mat">
              <div class="deck" id="deck">
                <div class="platter"><div class="record"><div class="record-label">${lily()}</div></div></div>
                <div class="tonearm"><span class="arm"></span><span class="head"></span></div>
              </div>
            </div>
            <img class="deck-lily" src="assets/logos/lily-320.png" width="320" height="320" alt="">
          </figure>
          <p class="now-playing" id="now-playing">Search for a song to begin.</p>
        </div>
        <div class="music-side">
          <h1 id="music-title" tabindex="-1">What does your song smell like?</h1>
          <p class="lede">Find a recording you love and discover fragrances that capture its mood, atmosphere and meaning.</p>
          <form class="music-form" data-form="music" role="search">
            <label for="song">Song, artist or album</label>
            <div class="search-row">
              <input id="song" type="search" placeholder="No Surprises by Radiohead" autocomplete="off" required minlength="2" maxlength="120">
              <button class="btn" type="submit">Search</button>
            </div>
          </form>
          <div id="song-list" aria-live="polite"></div>
          <div id="song-match" aria-live="polite"></div>
          <p class="fine music-credit">Song details come from <a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz<span class="visually-hidden"> (opens in a new tab)</span></a>. Listening happens on the services themselves.</p>
        </div>
      </div>
    </section>
    <section class="music-results">
      <div class="wrap">
        <div class="song-scent" id="song-scent" aria-live="polite"></div>
      </div>
    </section>`;
}

function about() {
  return `
    <section class="about-banner">
      <img src="${src("1669824428398-0aba1ba03321", 1800)}" alt="Sunlight sparkling across deep blue sea water">
    </section>
    <div class="pat pat-plaid pat-band" aria-hidden="true"></div>
    <section class="page about-page">
      <div class="wrap">
        <article class="letter" aria-labelledby="about-title">
          <p class="kicker">A letter from the founder</p>
          <h1 id="about-title" tabindex="-1">About Sillage</h1>
          <p class="lede">Sillage (see-yahzh) began as a French sailing word for the wake behind a boat. In perfume, it is the trail of scent you leave in a room after you have gone.</p>
          <p>Most of us don't choose perfume from a list of notes. We choose it because something smells like a person, a city or a year of our lives. Sillage starts there. Instead of asking who a perfume is "for", it asks about the moments you love, the memories you keep and the songs that stay with you, because anyone can wear any of them.</p>
          <p>There are three ways in. The quiz asks seventeen questions about ordinary pleasures and turns your answers into a scent profile. Describe a memory reads a moment in your own words and looks for the feeling, the place and the textures in it. Music match does the same with what a song is known to be about and what it means to you. All three end with three real perfumes and the reasons they were chosen.</p>
          <p>Every perfume in Sillage has a profile: an editorial reading of how it feels, written from its listed notes and character and marked as a draft until a person reviews it. Perfume facts come from brand and retailer pages. The notes have been checked against the brand's own pages for part of the collection, and the rest are still being verified. Those readings are interpretations, not measurements, and the percentages on Music match and Describe a memory show how closely a perfume's profile matches a reading, not a scientific probability.</p>
          <p>Sillage is a portfolio project. I built it as a student of Business Analytics and International Business at the University of San Francisco, because I love fragrance and the stories brands tell with it. It isn't affiliated with any perfume brand or retailer.</p>
          <p class="signature">Nadia Ingah</p>
        </article>
        <section class="about-facts" aria-labelledby="privacy-title">
          <h2 id="privacy-title">How your words are handled</h2>
          <p>When you describe a memory or tell us what a song means to you, your words go to Sillage's server, which runs on Cloudflare, and from there to Claude, a language model made by Anthropic, which reads them for that one match. Sillage doesn't store your words, and its logs keep only the status, timing and rough length of a request. Anthropic handles requests under its own terms.</p>
          <p>If that service can't answer, Describe a memory can read your memory on your own device instead, with a small language model your browser downloads from Hugging Face. Your words stay on your device for that reading.</p>
          <p>Song search uses MusicBrainz. Readings of songs are Sillage's own interpretations; unless a reading says it was reviewed, no person has checked it. A Spotify or YouTube player appears only when you press "Listen here". It loads from that service, which may set cookies, and plays in the service's own player. Sillage never receives or analyzes the audio.</p>
          <h2>Credits</h2>
          <p>The quiz owes a lot to the internet's nosiest fragrance quizzes, the ones that taught us a question about your group chat can say more about your perfume than any note list, and to the personality quizzes we all took a little too seriously.</p>
          <p>Photos come from <a href="https://unsplash.com">Unsplash</a>, except the flower market and the Miho Museum cherry blossoms on the home page, which belong to their photographers. Song details come from <a href="https://musicbrainz.org">MusicBrainz</a> (CC0 data), and listening links go to the services themselves. The note drawings are Sillage's own. Perfume details are short summaries for discovery, so check notes and prices with the brand or retailer before you buy.</p>
          <a class="btn" href="#/quiz">Take the quiz</a>
        </section>
      </div>
    </section>`;
}

/* ---------- Quiz ---------- */

// The panel behind the question photo changes by chapter, always in this order:
// rose dots, sage gingham, spring plaid, then rose dots again for the last questions.
// The same pattern runs along the top of the page, so photo-less questions follow it too.
function quizPattern(i) {
  if (i >= 5 && i < 10) return { band: "pat-gingham", panel: "pat pat-gingham", tape: "gingham" };
  if (i >= 10 && i < 14) return { band: "pat-plaid", panel: "pat pat-plaid", tape: "plaid" };
  return { band: "pat-rose-dots", panel: "", tape: "" };
}

function quizScreen() {
  const q = QUESTIONS[state.index];
  const photo = shownPhoto(q);
  const total = QUESTIONS.length;
  const pick = state.picks[q.id];
  const selected = i => q.multi ? (pick || []).includes(i) : pick === i;
  const answered = q.multi ? Boolean(pick?.length) : pick !== undefined;
  const short = q.options.every(o => o.label.length < 14);
  const done = Math.round((state.index / total) * 100);
  const last = state.index === total - 1;
  const type = q.multi ? "checkbox" : "radio";

  return `
    <section class="quiz" aria-labelledby="q-title">
      <div class="quiz-band pat ${quizPattern(state.index).band} pat-band" aria-hidden="true"></div>
      <div class="wrap quiz-wrap${photo ? "" : " no-photo"}">
        <div class="quiz-main">
          <div class="progress-row">
            <span class="progress-count">Question ${state.index + 1} of ${total}</span>
            <span class="progress-done">${done}% complete</span>
          </div>
          <div class="progress" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${state.index}" aria-valuetext="${state.index} of ${total} answered">
            <span style="width:${done}%"></span>
          </div>
          <fieldset class="q-fieldset fade-in" aria-labelledby="q-title"${q.aside ? ` aria-describedby="q-aside"` : ""}>
            <h1 class="q-title" id="q-title" tabindex="-1">${esc(q.question)}</h1>
            ${q.aside ? `<p class="q-aside" id="q-aside">${esc(q.aside)}</p>` : ""}
            <ul class="options ${short ? "compact" : ""}" role="list">
              ${q.options.map((o, i) => `
              <li><label class="option">
                <input type="${type}" name="q-${esc(q.id)}" value="${i}" data-opt="${i}"${selected(i) ? " checked" : ""}>
                <span class="option-mark" aria-hidden="true"></span>
                <span class="option-label">${esc(o.label)}</span>
              </label></li>`).join("")}
            </ul>
          </fieldset>
          <div class="q-nav">
            ${state.index > 0 ? `<button class="btn ghost" type="button" data-act="back">Back</button>` : "<span></span>"}
            <button class="btn" type="button" data-act="next"${answered ? "" : " disabled"}>${last ? "See my matches" : "Next question"}</button>
          </div>
        </div>
        ${photo ? `
        <figure class="q-photo" aria-hidden="true">
          <span class="q-dots ${quizPattern(state.index).panel}"></span>
          <span class="tape ${quizPattern(state.index).tape} tl"></span>
          <img class="photo" src="${src(photo, 760)}" alt="" width="760" height="950">
          ${lily("q-lily")}
        </figure>` : ""}
      </div>
    </section>`;
}

// Warm the browser cache with the next question's photo
// A photo is shown only when it doesn't picture one of the answers (js/quiz.js)
const shownPhoto = q => (q && q.photo && !q.photoFavors) ? q.photo : null;

function preloadNext() {
  const next = shownPhoto(QUESTIONS[state.index + 1]);
  if (next) new Image().src = src(next, 760);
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
  } else state.picks[q.id] = i;
  // Keep the inputs in step (an exclusive choice clears the others) without redrawing,
  // so focus stays where the visitor is
  const now = state.picks[q.id];
  main.querySelectorAll(".options input").forEach(inp => { inp.checked = q.multi ? now.includes(Number(inp.value)) : now === Number(inp.value); });
  const nextBtn = main.querySelector('[data-act="next"]');
  if (nextBtn) nextBtn.disabled = q.multi ? !now.length : false;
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

main.addEventListener("change", e => {
  const opt = e.target.closest(".quiz [data-opt]");
  if (opt) choose(Number(opt.dataset.opt));
});

main.addEventListener("click", e => {
  const act = e.target.closest("[data-act]");
  if (!act) return;
  if (act.dataset.act === "next") next();
  if (act.dataset.act === "reload") location.reload();
  if (act.dataset.act === "back") { state.index--; renderQuiz(true); window.scrollTo({ top: 0 }); }
  if (act.dataset.act === "note") {
    const n = NOTE_GALLERY.find(x => x.key === act.dataset.key);
    if (!n) return;
    document.querySelectorAll('[data-act="note"]').forEach(b => b.setAttribute("aria-pressed", String(b === act)));
    const box = document.getElementById("note-detail");
    box.innerHTML = noteDetail(n);
    if (matchMedia("(max-width: 860px)").matches) box.scrollIntoView({ behavior: motion(), block: "nearest" });
    return;
  }
  if (act.dataset.act === "jump") {
    const card = document.getElementById(`card-${act.dataset.target}`);
    card?.scrollIntoView({ behavior: motion(), block: "start" });
    card?.querySelector(".rx-name")?.focus({ preventScroll: true });
    return;
  }
  if (act.dataset.act === "retake") { state.index = 0; state.picks = {}; sessionStorage.removeItem("sillage-picks"); location.hash = "#/quiz"; }
});

/* ---------- Describe a memory + Music match ---------- */

// What visitors read when something goes wrong. Keyed by the error codes from
// js/memory-client.js, js/music-client.js and server/; the technical messages behind
// them stay in the code and logs. Written in the Sillage voice: plain, calm, no jargon.
const SAY = {
  memory: {
    busy: "A lot of memories are being read right now. Try again in a minute.",
    rate_limited: "That's a lot of memories in a short time. Try again in a few minutes.",
    timeout: "That took longer than it should have.",
    offline: "We couldn't connect. Check your connection.",
    declined: "This one is hard for us to read. Try telling it a little differently.",
    too_short: "Tell us about a moment. A few words is enough.",
    too_long: "That's a little long. Keep it under 600 characters.",
    unavailable: "Describe a memory isn't available here right now.",
    forbidden_origin: "Describe a memory isn't available here right now.",
    default: "Something went wrong while we were reading your memory.",
  },
  music: {
    rate_limited: "That's a lot of songs in a short time. Try again in a few minutes.",
    timeout: "That took longer than it should have.",
    offline: "We couldn't connect. Check your connection.",
    search_unavailable: "Song search isn't responding right now.",
    lookup_unavailable: "We couldn't load this song just now.",
    not_found: "We couldn't find that recording.",
    invalid_input: "Try typing that a different way.",
    too_long: "That's a little long. Keep your words under 400 characters.",
    default: "Something went wrong with that song.",
  },
};
const say = (kind, err) => SAY[kind][err?.code] || SAY[kind].default;

// Scrolling to results honors reduced motion
const motion = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

function memoryForm() {
  return `
        <form class="memory-form" data-form="memory">
          <label for="memory-text">Your memory</label>
          <textarea id="memory-text" class="journal-lines" rows="5" maxlength="600" required aria-describedby="memory-privacy"
            placeholder="The bus ride home on a rainy day after saying goodbye to someone I cared about..."></textarea>
          ${lensPicker("memory", DEFAULT_LENS, "What should we focus on?")}
          <button class="btn" type="submit">Find its scent</button>
          <p class="fine privacy-line" id="memory-privacy">Your memory is used for this match only. Sillage never saves it.</p>
        </form>`;
}

// Examples of what a memory can be: objects, people, ordinary moments, big events.
// Plain text on purpose: they suggest, they don't fill the box.
const MEMORY_PROMPTS = ["A familiar sweater.", "A rainy evening.", "The first night in a new city.", "A kitchen that smelled of oranges.", "Someone's coat on a winter platform."];

function memoryPage() {
  return `
    <section class="memory-page pat pat-ribbon" aria-labelledby="mem-title">
      <div class="wrap">
        <div class="journal-sheet">
          <span class="tape gingham tl" aria-hidden="true"></span><span class="tape pink tr" aria-hidden="true"></span>
          <div class="journal-main">
            <h1 id="mem-title" tabindex="-1">Describe a memory</h1>
            <p class="lede">A place, a person, a particular evening. Tell us about a moment that stayed with you, and discover the fragrances that capture how it felt.</p>
            ${memoryForm()}
          </div>
          <aside class="journal-aside" aria-labelledby="mem-prompts">
            <h2 id="mem-prompts">Need a starting point?</h2>
            <p>${MEMORY_PROMPTS.map(esc).join(" ")}</p>
            <p class="fine">Anything works: an object, a person, an ordinary afternoon or a day that changed everything.</p>
            <img class="journal-lily" src="assets/logos/lily-320.png" width="320" height="320" alt="">
          </aside>
        </div>
        <div class="memory-result" id="memory-result" aria-live="polite"></div>
      </div>
    </section>`;
}

// One perfume, with why it was picked and a way to say whether it fits
// The three picks at a glance, before the details. Same for every source.
function matchOverview(items) {
  return `
    <nav class="match-overview" aria-label="Your three matches at a glance">
      <ol role="list">${items.map(({ p, label, line }, i) => `
        <li class="mo-card${i === 0 ? " is-top" : ""}">
          <span class="mo-label">${esc(label)}</span>
          <span class="mo-brand">${esc(p.brand)}</span>
          <span class="mo-name">${esc(p.name)}</span>
          ${line ? `<span class="mo-line">${esc(line)}</span>` : ""}
          <button class="text-link mo-jump" data-act="jump" data-target="${esc(p.id)}">View fragrance<span class="visually-hidden">: ${esc(p.name)}</span></button>
        </li>`).join("")}
      </ol>
    </nav>`;
}
const overviewFor = (picks, kicker) => matchOverview(picks.map((p, i) => ({ p, label: i === 0 ? "Top match" : "Also recommended", line: (PROFILES[p.id] || {}).nick || kicker(i) })));

// The longer facts sit behind a toggle so the reason comes first
const moreRows = rows => `
      <details class="rx-more">
        <summary>More about this fragrance</summary>
        <dl class="rx-rows">${rows}</dl>
      </details>`;
const shopLink = p => `
      <footer class="rx-shop">
        <a class="text-link" href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">${shopFor(p).url.includes("google.com/search") ? "Search for it" : `See it at ${esc(sellerFor(p))}`}<span class="visually-hidden"> (opens in a new tab)</span></a>
      </footer>`;

function pickCard(p, kicker, why, accent = "magenta", feedback = "", percent = null) {
  const prof = PROFILES[p.id] || { nick: "", smells: p.blurb };
  return `
    <article class="rx-card pick-card" id="card-${p.id}" data-accent="${accent}" aria-labelledby="pick-${p.id}">
      <header class="rx-head"><span>${esc(kicker)}</span>${percent == null ? "" : `<span class="match-pct">${percent}% match</span>`}</header>
      <div class="rx-top">
        ${bottleShot(p)}
        <div>
          <p class="rx-brand">${esc(p.brand)}</p>
          <h3 class="rx-name" id="pick-${p.id}" tabindex="-1"><a href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">${esc(p.name)}<span class="visually-hidden"> ${esc(linkWhere(p))}</span></a></h3>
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
      </dl>
      ${moreRows(`<div><dt>the details</dt><dd>A ${STRENGTH_WORDS[p.strength]} trail. Full bottles run ${PRICE_WORDS[p.price]}.</dd></div>`)}
      ${feedback}
      ${shopLink(p)}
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
  box.innerHTML = `<p class="pick-empty">Getting ready to read this on your device. It's a one-time download of about 25 MB, and your words stay with you.</p>`;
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
function lensPicker(kind, current = DEFAULT_LENS, legend = "Read it for") {
  return `
            <fieldset class="lens-picker" data-lens-kind="${kind}">
              <legend>${esc(legend)} <span class="fine">(optional)</span></legend>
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
      <p class="fine">The link between a moment and a perfume is our interpretation. The notes and strength are each perfume's own.</p>
      ${readingCheck(runId, kind)}
    </section>`;
}

// Development-only scoring table (js/engine/debug.js), the same for every feature
const engineBreakdown = (debug, result, catalog) =>
  debug.debugEnabled() ? debug.renderBreakdown(result, Object.fromEntries(catalog.items.map(it => [it.id, it.name]))) : "";

// Shown above a memory reading made on the device because the Claude reader didn't answer
const LOCAL_NOTE = `<p class="reader-note" role="note">We read this one on your device, so it's a simpler reading than usual. Try again later for the full one.</p>`;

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
    ${overviewFor(result.picks.map(pk => pk.perfume), i => c.picks[i].kicker)}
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

const memoryState = { text: "", base: "", busy: false };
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
  if (of("textures").length) { const tx = of("textures").map(r => r.word).join(", "); out.push(`${/^[aeiou]/i.test(tx) ? "an" : "a"} ${tx} texture`); }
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
// How the reading is framed, by how firmly it stands (js/memory-analysis-schema.js,
// readingConfidence). The level itself is never shown.
const MEMORY_FRAMING = {
  high: "",
  moderate: "Some of this is our reading between the lines, so the matches follow the feeling your words suggest.",
  low: "You gave us a glimpse, so this is a gentle first reading. The matches follow what your words most likely evoke.",
};

function memoryReading(a, lens, level = "high") {
  const feel = [a.primary_emotion, ...a.secondary_emotions.filter(e => e.confidence >= 0.4)].map(e => FEEL_WORD[e.emotion] || e.emotion);
  const rows = [];
  rows.push(`<div><dt>feels like</dt><dd><strong>${esc(feel[0])}</strong>${feel.length > 1 ? `, with ${esc(list([...new Set(feel.slice(1))]))}` : ""}. ${esc(a.primary_emotion.description)}</dd></div>`);
  if (a.central_event.summary) rows.push(`<div><dt>at its center</dt><dd>${esc(a.central_event.summary)}</dd></div>`);
  if (a.environment.setting) rows.push(`<div><dt>setting</dt><dd>${esc(a.environment.setting)}</dd></div>`);
  if (a.social_context.description) rows.push(`<div><dt>company</dt><dd>${esc(a.social_context.description)}</dd></div>`);
  if (a.progression) rows.push(`<div><dt>it moves</dt><dd>${esc(a.progression)}</dd></div>`);
  const mixed = a.secondary_emotions.filter(e => e.relation !== "complements" && e.confidence >= 0.4);
  if (mixed.length) rows.push(`<div><dt>holds both</dt><dd>${esc(list(mixed.map(e => `${FEEL_WORD[a.primary_emotion.emotion]} and ${FEEL_WORD[e.emotion]}`)))}</dd></div>`);
  // How firmly each detail was read stays internal: the basis is said in words, never as a number
  const details = a.details.map(d => `"${d.phrase}": ${d.interpretation} (${BASIS_WORD[d.basis]})`);
  const open = a.open_interpretations.map(o => o.interpretation);
  return `
    <section class="reading" aria-labelledby="memory-reading">
      <h3 id="memory-reading">Here's what your memory evokes</h3>
      <p class="reading-lede">${esc(a.reading)}${lens?.reading ? ` ${esc(lens.reading)}` : ""}</p>
      ${MEMORY_FRAMING[level] ? `<p class="reading-frame">${esc(MEMORY_FRAMING[level])}</p>` : ""}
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

// "Want to make these matches more personal?" Offered after the results, never before
// them, and only when the reading had to infer the feeling: if the memory already says how
// it felt, there is nothing to ask. Pick a feeling or say it in your own words; the memory
// is read again with that line added (js/memory-client.js, withFeeling).
function needsRefine(a, level) {
  if (level === "high") return false;
  return !(a.primary_emotion.basis === "explicit" && a.primary_emotion.confidence >= 0.7);
}

function refinePanel(level) {
  return `
    <form class="memory-refine" data-form="memory-feel" aria-labelledby="refine-title">
      <h3 id="refine-title">Want to make these matches more personal?</h3>
      <p>${level === "low" ? "A little more context could make these matches even more personal." : "If the feeling was different from what we read, tell us and we'll look again."} <span class="fine">(optional)</span></p>
      <fieldset>
        <legend class="visually-hidden">How did it feel?</legend>
        <ul class="feel-chips" role="list">${REFINE_FEELINGS.map(f => `
          <li><label class="feel-chip"><input type="radio" name="refine-feel" value="${esc(f)}"><span>${esc(f)}</span></label></li>`).join("")}
        </ul>
      </fieldset>
      <label for="refine-words">Or describe the feeling in your own words</label>
      <input id="refine-words" type="text" maxlength="${FEELING_MAX}" autocomplete="off" placeholder="Relieved, but a little lost">
      <p class="feel-error" role="alert"></p>
      <button class="btn" type="submit">Refine my matches</button>
    </form>`;
}

function refineMemory(form) {
  const chosen = form.querySelector('input[name="refine-feel"]:checked')?.value || "";
  const words = form.querySelector("#refine-words").value.trim();
  if (!chosen && !words) { form.querySelector(".feel-error").textContent = "Pick a feeling, or describe it in a few words."; return; }
  if (!memoryState.base) return;
  findMemoryScent(withFeeling(memoryState.base, [chosen, words].filter(Boolean).join(". ")), { refining: true });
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

async function findMemoryScent(text, { refining = false } = {}) {
  if (memoryState.busy) return;
  const box = document.getElementById("memory-result");
  const memory = text.trim();
  // No word minimum: "Grandma's kitchen" is a memory. Only an empty box is turned away.
  if ((memory.match(/\p{L}/gu) || []).length < 3) {
    memoryMessage("Tell us about a moment. A place, an object, a person or a feeling is enough.");
    return;
  }
  if (!refining) memoryState.base = "";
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
        memoryMessage(`${say("memory", err)}${retry ? " Your memory is still in the box, so you can try again." : ""}`, { retry });
        return;
      }
      await readMemoryLocally(memory, box);
      return;
    }
    const matcher = await matcherReady;
    if (analysis.status !== "analyzed") {
      memoryState.text = "";
      memoryMessage(analysis.status === "too_vague"
        ? "We'd love a little more to go on. A place, an object, a person or a feeling is enough, in a few words or many."
        : "We couldn't find a moment in that yet. Try a place, an object, a person or a feeling, in a few words or many.");
      return;
    }
    const lens = LENSES.memory.find(l => l.id === chosenLens("memory")) || LENSES.memory[0];
    const result = matcher.match(analysis, lens.weights);
    const picks = result.picks;
    if (!picks.length) { memoryMessage("We couldn't find a close match for this one yet. A few words about how it felt might help.", { retry: true }); return; }
    memoryState.text = "";
    const level = readingConfidence(analysis);
    // Asked once at most: a refined reading is never followed by the same question again
    const refine = !refining && needsRefine(analysis, level);
    // Held in the page only while the refinement is offered, like the text in the box. Never stored.
    memoryState.base = refine ? memory : "";
    box.innerHTML = `
      ${memoryReading(analysis, lens, level)}
      ${overviewFor(picks.map(pk => pk.perfume), i => MEMORY_KICKER[picks[i].role])}
      <div class="pick-trio">
        ${picks.map(pk => pickCard(pk.perfume, MEMORY_KICKER[pk.role], memoryWhy(pk), MEMORY_ACCENT[pk.role], "", pk.percent)).join("")}
      </div>
      <p class="fine pct-note">Each percentage shows how closely that perfume's profile matches our reading of your memory. It's a guide, not a scientific measure.</p>
      ${refine ? refinePanel(level) : ""}
      <div class="pick-actions">
        <button class="text-link" data-act="memory-new">Describe a different memory</button>
      </div>
      ${engineBreakdown(matcher.debug, result, matcher.catalog)}`;
    box.querySelector(".reading h3")?.setAttribute("tabindex", "-1");
    box.querySelector(".reading h3")?.focus({ preventScroll: true });
    box.scrollIntoView({ behavior: motion(), block: "start" });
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
  const bothFailed = "We couldn't read your memory just now. It's still in the box, so you can try again in a moment.";
  if (!localReaderSupported()) { memoryMessage(bothFailed, { retry: true }); return; }
  memoryMessage("This is taking a different route: we're reading your memory on your device instead.");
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
      memoryMessage("We'd love a little more to go on. A place, an object, a person or a feeling is enough, in a few words or many.");
    } else if (verdict.reason === "no_center") {
      memoryMessage("We couldn't quite tell what this memory turns on. A few words about how it felt would help, or try again in a moment.", { retry: true });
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
  box.scrollIntoView({ behavior: motion(), block: "start" });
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
const songState = { results: [], recording: null, canonical: null, personal: null, feelings: [], busy: false, offline: false };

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

function renderSongList(source) {
  const listBox = document.getElementById("song-list");
  const results = songState.results;
  const several = results.some(r => r.hasOtherVersions);
  listBox.innerHTML = `
      <h2 class="song-head" tabindex="-1">Which recording?</h2>
      ${source === "library" ? `<p class="reader-note" role="note">Song search isn't available right now, so these come from Sillage's own song library.</p>` : ""}
      ${several ? `<p class="fine song-hint">Some songs have more than one recording, such as live versions or remixes. Each one is listed with what sets it apart.</p>` : ""}
      <ul class="song-list">${results.map((s, i) => `
        <li><button class="song" data-act="pick-song" data-i="${i}">
          ${songArt(s.mbid)}
          <span><strong>${esc(s.title)}</strong>${esc(s.artist)}${s.release ? `, ${esc(s.release.title)}` : ""}${s.year ? ` (${esc(s.year)})` : ""}
            ${s.version ? `<em class="song-version">${esc(s.version.label)}</em>` : ""}${songLength(s.lengthMs) ? `<small> ${songLength(s.lengthMs)}</small>` : ""}</span>
        </button></li>`).join("")}
      </ul>`;
  listBox.querySelector(".song-head")?.focus({ preventScroll: true });
}

// Back to a blank search, or (keep: true) back to the list of recordings
function clearSong({ keepList = false } = {}) {
  document.getElementById("song-match").innerHTML = "";
  document.getElementById("song-scent").innerHTML = "";
  if (!keepList) document.getElementById("song-list").innerHTML = "";
  songState.recording = songState.canonical = songState.personal = null;
  songState.feelings = [];
}

async function searchMusic(term) {
  const listBox = document.getElementById("song-list");
  if (term.trim().length < 2) { listBox.innerHTML = `<p class="pick-empty">Type a song title, an artist or both.</p>`; return; }
  clearSong();
  setDeck({ busy: true, tones: null, line: `Looking for "${esc(term)}"...` });
  listBox.innerHTML = `<p class="pick-empty" role="status">Searching...</p>`;
  try {
    const { results, source } = await MUSIC.searchSongs(term);
    songState.results = results;
    songState.source = source;
    if (!results.length) {
      setDeck({ busy: false, line: "No songs found. Try the title and the artist." });
      listBox.innerHTML = `<p class="pick-empty">We couldn't find that song. Try the title and the artist together, like "No Surprises by Radiohead".</p>`;
      return;
    }
    setDeck({ busy: false, line: "Pick the recording you mean." });
    renderSongList(source);
  } catch (err) {
    if (err?.name === "AbortError") return;
    setDeck({ busy: false, line: "Search didn't respond." });
    listBox.innerHTML = `<p class="pick-empty">${esc(say("music", err))} Try again in a moment.</p>`;
  }
}

// Official players (Spotify, YouTube), only for the exact recording MusicBrainz links to
// that service. Nothing from the service loads until the visitor presses its button, and
// the player doesn't start by itself. Sillage never touches the audio. Terms: docs/MUSIC.md.
function playerButtons(rec) {
  const embeds = embedsFor(rec.links);
  if (!embeds.length) return "";
  return `
    <div class="players" data-mbid="${esc(rec.mbid)}">
      <div class="player-buttons" role="group" aria-label="Listen on this page">
        ${embeds.map(e => `<button class="btn ghost player-btn" type="button" data-act="load-player" data-kind="${esc(e.kind)}" aria-pressed="false">Listen here with ${esc(e.service)}</button>`).join("")}
      </div>
      <div class="player-slot"></div>
    </div>`;
}

const PLAYER_NOTE = {
  spotify: `Playing from Spotify, in Spotify's own player. Spotify may set cookies once it loads.`,
  youtube: `Playing from YouTube, in YouTube's own player. YouTube may set cookies once it loads. <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms of Service<span class="visually-hidden"> (opens in a new tab)</span></a>`,
};

function loadPlayer(btn) {
  const wrap = btn.closest(".players");
  const rec = songState.recording;
  if (!wrap || !rec) return;
  const embed = embedsFor(rec.links).find(e => e.kind === btn.dataset.kind);
  const slot = wrap.querySelector(".player-slot");
  const open = btn.getAttribute("aria-pressed") === "true";
  wrap.querySelectorAll(".player-btn").forEach(b => b.setAttribute("aria-pressed", "false"));
  slot.innerHTML = "";
  if (open || !embed) return; // pressing the open service again closes its player
  btn.setAttribute("aria-pressed", "true");
  slot.innerHTML = `
    <div class="player player-${esc(embed.kind)}">
      <iframe src="${esc(embed.src)}" title="${esc(rec.title)} by ${esc(rec.artist)}, ${esc(embed.service)} player"
        loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
        allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>
    </div>
    <p class="fine player-note">${PLAYER_NOTE[embed.kind]} <button class="text-link" type="button" data-act="close-player">Close the player</button></p>`;
}

// Listening links, kept quiet beside the main action. Only links the recording supports.
function listeningLinks(rec) {
  const links = rec.links || [];
  if (!links.length) return "";
  const direct = links.filter(l => l.kind === "direct"), search = links.filter(l => l.kind === "search");
  const item = l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}${l.kind === "search" ? `<span class="listen-kind"> (search)</span>` : ""}<span class="visually-hidden"> (opens in a new tab)</span></a></li>`;
  return `
    <div class="listen-links">
      <p class="listen-label" id="listen-h">Listening links</p>
      <ul class="listen-list" aria-labelledby="listen-h">${[...direct, ...search].map(item).join("")}</ul>
      ${search.length ? `<p class="fine listen-note">${direct.length ? "Track pages open this exact recording. " : ""}A search may find another version.</p>` : ""}
    </div>`;
}

async function pickSong(i) {
  const pick = songState.results[i];
  if (!pick) return;
  const box = document.getElementById("song-match");
  document.getElementById("song-list").innerHTML = "";
  document.getElementById("song-scent").innerHTML = "";
  setDeck({ busy: true, tones: toneFor(pick.mbid), line: `Getting the details for <strong>${esc(pick.title)}</strong>...` });
  box.innerHTML = `<p class="pick-empty" role="status">Getting the details for "${esc(pick.title)}"...</p>`;
  let rec;
  try { rec = await MUSIC.getRecording(pick.mbid); }
  catch (err) {
    setDeck({ busy: false, line: "That didn't load." });
    box.innerHTML = `<p class="pick-empty">${esc(say("music", err))} Try again in a moment.</p>
      <div class="pick-actions"><button class="text-link" data-act="song-change">Choose another recording</button></div>`;
    return;
  }
  songState.recording = rec;
  songState.canonical = songState.personal = null;
  songState.feelings = [];
  setDeck({ busy: false, line: `Selected: <strong>${esc(rec.title)}</strong> by ${esc(rec.artist)}` });
  const meta = [rec.release?.title, rec.year, songLength(rec.lengthMs), rec.version?.label].filter(Boolean).map(esc).join(" · ");
  box.innerHTML = `
    <div class="song-chosen">
      <div>
        <h2 id="listen-title" tabindex="-1">${esc(rec.title)}</h2>
        <p class="listen-artist">${esc(rec.artist)}</p>
        ${meta ? `<p class="listen-meta">${meta}</p>` : ""}
      </div>
      <button class="text-link change-rec" type="button" data-act="song-change">Change recording</button>
    </div>
    ${playerButtons(rec)}
    <form class="song-scent-form" data-form="song-scent">
      <label for="song-context">What does this song mean to you? <span class="optional">(optional)</span></label>
      <textarea id="song-context" rows="2" maxlength="400" placeholder="A feeling, a memory, or why you chose it..."></textarea>
      <p class="fine">Your words are used for this match only and are never saved.</p>
      <div class="scent-row">
        <button class="btn" type="submit">Find its scent</button>
        ${listeningLinks(rec)}
      </div>
      <details class="lens-more">
        <summary>Read it a particular way</summary>
        ${lensPicker("song")}
      </details>
    </form>`;
  box.querySelector("#listen-title")?.focus({ preventScroll: true });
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
    songMessage(`${esc(say("music", err))}${err?.retryable === false ? "" : " Try again in a moment."}`, { retry: err?.retryable !== false });
  } finally {
    stopProgress();
    setSongBusy(false);
    setDeck({ busy: false });
  }
}

const FEEL = e => FEEL_WORD[e] || e;
// A reader's phrase, kept short for an explanation: no closing full stop, and past twelve
// words it ends at the last comma, semicolon or "alongside" that keeps it whole
function brief(text, max = 12) {
  const s = String(text || "").trim().replace(/[.;,]+$/, "");
  const words = s.split(/\s+/);
  if (words.length <= max) return s;
  const head = words.slice(0, max + 1).join(" ");
  const cut = Math.max(head.lastIndexOf(","), head.lastIndexOf(";"), head.lastIndexOf(" alongside"), head.lastIndexOf(" while"));
  return cut > 20 ? s.slice(0, cut) : s;
}
// Why a perfume answers this song. Each pick leads with a different side of the song (its
// overall feeling, its emotion, its world or its story, by the pick's role), then names that
// perfume's own notes and character, so the three explanations never repeat each other.
function songWhy(pick, rec, song, personal) {
  const name = pick.perfume.name, t = `"${rec.title}"`;
  const of = g => pick.reasons.filter(r => r.group === g);
  const phrases = reasonPhrases(pick.reasons);
  if (!of("accords").length) phrases.unshift(`its ${list(pick.perfume.notes.slice(0, 2))}`);
  if (of("narratives").length) { const w = of("narratives")[0].word; phrases.push(`the shape of ${/^[aeiou]/i.test(w) ? "an" : "a"} ${w} story`); }
  const layer = song || personal;
  const feel = [...new Set([layer.primary_emotion.emotion, ...layer.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)])].map(FEEL);
  // Suicide, self-harm, addiction, abuse and violence are never used to sell a perfume:
  // a contrast or story that names them gives way to the song's feelings or another theme
  const ec = song?.emotional_contrast;
  const contrast = ec?.known && ec.surface && ec.undercurrent && !isSensitive(`${ec.surface} ${ec.undercurrent}`) ? ec : null;
  const story = [...(song?.lyrical_themes || []), ...(song?.themes || []).filter(x => x.confidence >= .4)]
    .map(x => x.theme).find(x => x && !isSensitive(x));
  const air = layer.target.atmospheres.filter(x => x.confidence >= .3).map(x => WORDS_FOR[x.dimension] || x.dimension);
  const lower = x => x.charAt(0).toLowerCase() + x.slice(1);
  const chosen = personal?.feelings?.map(id => FEELINGS.find(f => f.id === id)?.label.toLowerCase()).filter(Boolean) || [];
  let lead;
  if (pick.role === "emotional") lead = `The feeling comes first: ${list(feel.slice(1, 3).length ? feel.slice(1, 3) : feel.slice(0, 1))}${!song && chosen.length ? `, as you said it feels` : ""}.`;
  else if (pick.role === "atmospheric") lead = air.length ? `The world ${t} builds: ${list(air.slice(0, 2))}.` : (song ? `The air around ${t}, more than its story.` : `The same feeling, read as a place rather than a mood.`);
  else if (pick.role === "narrative") lead = story ? `The story underneath: ${lower(story)}.` : `What ${t} is about, as we read it.`;
  else if (song) lead = contrast ? `${t} on the surface: ${lower(brief(contrast.surface))}. Underneath: ${lower(brief(contrast.undercurrent))}.` : `${t} reads as ${list(feel.slice(0, 2))}${story ? `, a song about ${lower(story)}` : ""}.`;
  else lead = chosen.length ? `For you, ${t} feels like ${list(chosen)}.` : `What ${t} means to you reads as ${feel[0]}.`;
  const verb = { overall: "answers it with", emotional: "carries that with", atmospheric: "holds that air with", narrative: "follows it with" }[pick.role] || "answers it with";
  return `${lead} ${name} ${verb} ${list(phrases.slice(0, 3))}.`;
}

function songPalette(COLORS, song, personal) {
  const keys = song ? [song.primary_emotion.emotion, ...song.target.atmospheres.map(a => a.dimension), ...song.target.textures.map(t => t.dimension), ...song.secondary_emotions.map(e => e.emotion)]
    : [personal.primary_emotion.emotion, ...personal.target.atmospheres.map(a => a.dimension), ...personal.target.textures.map(t => t.dimension)];
  return [...new Set(keys)].filter(k => COLORS[k]).slice(0, 5).map(k => ({ hex: COLORS[k][1], name: COLORS[k][0], from: WORDS_FOR[k] || k }));
}
const WORDS_FOR = { domestic: "indoors", nightlife: "a night out", night: "after dark", sunlit: "sunlight", wintry: "winter air", urban: "the city" };

// Where a song's reading comes from, said plainly. Only a person marks a reading reviewed.
const SOURCE_NOTE = {
  reviewed: "Reviewed by Sillage.",
  library: "From Sillage's song library. Not yet reviewed by a person.",
  cached: "Sillage's own reading of this song. Not yet reviewed by a person.",
  generated: "Sillage's own reading of this song. Not yet reviewed by a person.",
};
const BASIS_NOTE = { metadata: "on record", editorial: "widely documented", inferred: "our reading" };

function songReadingPanel(rec, song, personal, canonical, result) {
  const rows = [];
  const facts = [rec.release ? `${rec.release.title}${rec.year ? ` (${rec.year})` : ""}` : rec.year, songLength(rec.lengthMs), rec.version?.label].filter(Boolean);
  rows.push(`<div><dt>the facts</dt><dd>${esc(rec.title)} by ${esc(rec.artist)}${facts.length ? `, ${esc(facts.join(", "))}` : ""}.</dd></div>`);
  if (song) {
    const sec = song.secondary_emotions.filter(e => e.confidence >= .4).map(e => FEEL(e.emotion));
    rows.push(`<div><dt>feels like</dt><dd><strong>${esc(FEEL(song.primary_emotion.emotion))}</strong>${sec.length ? `, with ${esc(list(sec))}` : ""}. ${esc(song.primary_emotion.description)}</dd></div>`);
    if (song.themes.length) rows.push(`<div><dt>about</dt><dd>${esc(song.themes.map(t => `${t.theme} (${BASIS_NOTE[t.basis]})`).join("; "))}</dd></div>`);
    if (song.interpersonal.known) rows.push(`<div><dt>between</dt><dd>${esc(song.interpersonal.description)}</dd></div>`);
    if (song.progression.known) rows.push(`<div><dt>it moves</dt><dd>${esc(song.progression.description)}</dd></div>`);
    if (song.atmosphere.known) rows.push(`<div><dt>its world</dt><dd>${esc(song.atmosphere.description)}</dd></div>`);
    const sonic = ["texture", "instrumentation", "vocals"].filter(k => song.sonic[k].known).map(k => `${song.sonic[k].description} (${BASIS_NOTE[song.sonic[k].basis]})`);
    rows.push(`<div><dt>the sound</dt><dd>${sonic.length ? esc(sonic.join(" ")) : "Not documented well enough to use, so the sound doesn't count in this match."}</dd></div>`);
    if (song.contradictions.length) rows.push(`<div><dt>holds both</dt><dd>${esc(song.contradictions.map((c, i) => { const d = c.description.replace(/\.$/, ""); return i && !/^I\b/.test(d) ? d[0].toLowerCase() + d.slice(1) : d; }).join("; "))}</dd></div>`);
  }
  if (personal) rows.push(`<div><dt>for you</dt><dd>${esc(personal.reading)}</dd></div>`);
  if (personal?.feelings?.length && personal.layer !== "feelings") rows.push(`<div><dt>you chose</dt><dd>${esc(list(personal.feelings.map(id => FEELINGS.find(f => f.id === id)?.label.toLowerCase()).filter(Boolean)))}</dd></div>`);
  const unknowns = song ? [...song.unknowns, ...(!["texture", "instrumentation", "vocals"].some(k => song.sonic[k].known) ? ["the sound of the recording"] : [])] : [];
  return `
    <section class="reading" aria-labelledby="song-reading">
      <h3 id="song-reading">What we know, and what we think</h3>
      <dl class="rx-rows reading-rows">${rows.join("")}</dl>
      <details>
        <summary>How we got there</summary>
        ${song ? `<p><strong>How well we know it:</strong> ${esc(song.knowledge.note)}</p>` : ""}
        ${unknowns.length ? `<p><strong>Not known, so left out rather than guessed:</strong> ${esc(list([...new Set(unknowns)]))}.</p>` : ""}
        <p>Facts are kept apart from interpretation, and well-documented details count for more than our own reading. We don't listen to recordings or read their lyrics.${personal ? " Your association adds to this match only; it doesn't change the song's own reading." : ""}</p>
        ${canonical?.source && SOURCE_NOTE[canonical.source] ? `<p>${esc(SOURCE_NOTE[canonical.source])}</p>` : ""}
      </details>
    </section>`;
}

// "What does this song make you feel?" Shown when the song can't be read. Choosing
// feelings needs no network; words, if given, are read like an association.
function feelingsForm(words = "") {
  return `
    <form class="song-feel" data-form="song-feel">
      <fieldset>
        <legend>What does this song make you feel?</legend>
        <p class="fine">Pick as many as fit.</p>
        <ul class="feel-chips" role="list">${FEELINGS.map(f => `
          <li><label class="feel-chip"><input type="checkbox" name="feel" value="${esc(f.id)}"${songState.feelings.includes(f.id) ? " checked" : ""}><span>${esc(f.label)}</span></label></li>`).join("")}
        </ul>
      </fieldset>
      <label for="feel-words">Or say it in a few words <span class="fine">(optional)</span></label>
      <textarea id="feel-words" rows="2" maxlength="400" placeholder="Driving home after the last day of summer.">${esc(words)}</textarea>
      <p class="fine">Your words are used for this match only and are never saved.</p>
      <p class="feel-error" role="alert"></p>
      <button class="btn" type="submit">Find a scent for this feeling</button>
    </form>`;
}

async function findFeelingScent(form) {
  const rec = songState.recording;
  if (!rec || songState.busy) return;
  const ids = [...form.querySelectorAll('input[name="feel"]:checked')].map(i => i.value);
  const words = form.querySelector("textarea").value.trim();
  if (!ids.length && !words) { form.querySelector(".feel-error").textContent = "Pick a feeling, or add a few words."; return; }
  songState.feelings = ids;
  setSongBusy(true);
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = "Finding it...";
  try {
    const matcherReady = loadSongCatalog();
    matcherReady.catch(() => {});
    if (words) {
      try {
        const { canonical, personal } = await MUSIC.interpretSong(rec.mbid, words);
        songState.canonical = canonical; songState.personal = personal;
      } catch (err) {
        // The feelings still work without the words
        if (!ids.length) { form.querySelector(".feel-error").textContent = `${say("music", err)} Pick a feeling instead, or try again in a moment.`; return; }
        songState.personal = { status: "unavailable" };
      }
    } else songState.personal = null;
    const context = document.getElementById("song-context");
    if (context && words) context.value = words;
    await renderSongScent(await matcherReady, chosenLens("song"), { focus: true });
  } catch (err) {
    form.querySelector(".feel-error").textContent = "The perfume list didn't load. Check your connection and try again.";
  } finally {
    setSongBusy(false);
    if (btn.isConnected) { btn.disabled = false; btn.textContent = "Find a scent for this feeling"; }
  }
}

async function renderSongScent(matcher, lensId, { focus = false } = {}) {
  const box = document.getElementById("song-scent");
  const rec = songState.recording;
  if (!box || !rec) return;
  const { canonical, personal: p } = songState;
  const song = canonical?.reading?.status === "interpreted" ? canonical.reading : null;
  // The visitor's layer: a reading of their words, the feelings they chose, or both
  const personal = withFeelings(p?.status === "analyzed" ? p.analysis : null, songState.feelings);
  const notes = [];
  const alone = song ? (songState.feelings.length ? "the song and the feelings you chose" : "the song alone") : "the feelings you chose";
  if (songState.offline) notes.push("Our song readings aren't available right now, so this one comes from Sillage's own library.");
  if (p && p.status !== "analyzed") notes.push(p.status === "too_short" || p.status === "too_vague"
    ? `Your words were a little short to read on their own, so this match uses ${alone}. Add where you were or how it felt to bring them in.`
    : p.status === "not_a_memory" || p.status === "declined" ? `We couldn't read your words as a personal association, so this match uses ${alone}.`
      : `We couldn't read your words just now, so this match uses ${alone}.`);

  if (!song && !personal) {
    const unknown = canonical?.reading?.status === "insufficient_knowledge";
    box.innerHTML = `${notes.map(n => `<p class="reader-note" role="note">${esc(n)}</p>`).join("")}
      <div class="song-unknown">
        <h3 id="feel-title" tabindex="-1">${unknown ? `We don't know "${esc(rec.title)}" well enough to read it honestly.` : `We can't read "${esc(rec.title)}" right now.`}</h3>
        <p>${unknown ? "Rather than guess from its title or genre, tell us how it feels to you." : "It isn't in Sillage's library yet. Tell us how it feels to you, or try again in a moment."}</p>
        ${feelingsForm(document.getElementById("song-context")?.value.trim() || "")}
      </div>
      ${unknown ? "" : `<div class="pick-actions"><button class="text-link" data-act="song-retry">Try reading the song again</button></div>`}`;
    if (focus) document.getElementById("feel-title")?.focus({ preventScroll: true });
    return;
  }

  const result = matcher.match({ song, personal }, lensId);
  if (!result?.picks.length) { songMessage("We read the song but couldn't match it to a scent. Try another reading lens.", { retry: true }); return; }
  const palette = songPalette(matcher.colors, song, personal);
  const tones = toneFor(rec.mbid, palette);
  setDeck({ tones });
  const lens = LENSES.song.find(l => l.id === result.appliedLens);
  const feelTags = song ? [song.primary_emotion.emotion, ...song.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)] : [personal.primary_emotion.emotion, ...personal.secondary_emotions.filter(e => e.confidence >= .4).map(e => e.emotion)];
  const airTags = (song || personal).target.atmospheres.filter(a => a.confidence >= .3).map(a => WORDS_FOR[a.dimension] || a.dimension);
  box.innerHTML = `
    ${notes.map(n => `<p class="reader-note" role="note">${esc(n)}</p>`).join("")}
    <section class="interpretation" aria-labelledby="song-title">
      <p class="interp-kicker">${song ? (personal ? "Based on what's known about this song, and how it feels to you" : "Based on what's known about this song") : "Inspired by how this song feels to you"}${song && canonical?.source === "reviewed" ? " · reviewed" : ""}</p>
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
      <p class="fine">The link between a song and a perfume is our interpretation. The notes are each perfume's own.</p>
    </section>
    ${overviewFor(result.picks.map(pk => pk.perfume), i => SONG_KICKER[result.picks[i].role] || "")}
    <div class="pick-trio">
      ${result.picks.map(pk => pickCard(pk.perfume, SONG_KICKER[pk.role] || "A match", songWhy(pk, rec, song, personal), SONG_ACCENT[pk.role] || "magenta", "", pk.percent)).join("")}
    </div>
    <p class="fine pct-note">Each percentage shows how closely that perfume's profile matches our reading${song ? " of the song" : ""}${personal ? (song ? " and what it means to you" : " of how the song feels to you") : ""}. It's a guide, not a scientific measure.</p>
    ${songReadingPanel(rec, song, personal, canonical, result)}
    ${engineBreakdown(matcher.debug, result, matcher.catalog)}`;
  if (focus) { box.querySelector("#song-title")?.focus({ preventScroll: true }); box.scrollIntoView({ behavior: motion(), block: "start" }); }
}

async function relensSong(lensId) {
  if (!songState.canonical && !songState.personal && !songState.feelings.length) return;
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
  if (form.dataset.form === "memory-feel") refineMemory(form);
  if (form.dataset.form === "music") searchMusic(form.querySelector("input").value.trim());
  if (form.dataset.form === "song-scent") findSongScent(form);
  if (form.dataset.form === "song-feel") findFeelingScent(form);
});

main.addEventListener("click", e => {
  const act = e.target.closest("[data-act]");
  if (!act) return;
  const a = act.dataset.act;
  if (a === "memory-retry" && memoryState.text) findMemoryScent(memoryState.text);
  if (a === "memory-new") {
    memoryState.text = ""; memoryState.base = "";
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
  if (a === "load-player") loadPlayer(act);
  if (a === "close-player") {
    const wrap = act.closest(".players");
    wrap.querySelector(".player-slot").innerHTML = "";
    wrap.querySelectorAll(".player-btn").forEach(b => b.setAttribute("aria-pressed", "false"));
    wrap.querySelector(".player-btn")?.focus();
  }
  if (a === "song-change") {
    // Back to the recordings from the last search, or to the search box
    clearSong({ keepList: true });
    setDeck({ busy: false, tones: null, line: songState.results.length ? "Pick the recording you mean." : "Search for a song to begin." });
    if (songState.results.length) renderSongList(songState.source);
    else document.getElementById("song").focus();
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
// Hidden link text after a perfume's name: where the link goes
const linkWhere = p => (shopFor(p).url.includes("google.com/search") ? "(web search, opens in a new tab)" : `at ${sellerFor(p)} (opens in a new tab)`);
function sellerFor(p) {
  const host = shopFor(p).url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  return SELLERS[host] || p.brand;
}

// Product photos stay off until Nadia confirms which brand images Sillage may show
// (docs/ROADMAP.md, Decisions item 0). Until then, and whenever a perfume has no photo,
// the card shows the Sillage loader bottle (Nadia's pre-launch brief, Dec 20, 2026).
// Note drawings belong to the notes row only, never in the product's place.
const SHOW_PRODUCT_PHOTOS = false;
const bottleMark = () => `<div class="rx-mark rx-placeholder" aria-hidden="true">${bottle("still")}</div>`;
function bottleShot(p) {
  if (!SHOW_PRODUCT_PHOTOS) return bottleMark();
  const { img, crop } = shopFor(p);
  const zoom = crop ? ` class="zoomed" style="width:${crop[0]}%;left:${crop[1]}%;top:${crop[2]}%"` : "";
  if (!img) return bottleMark();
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
    <article class="rx-card" id="card-${p.id}" data-accent="${ACCENTS[i]}" aria-labelledby="m-${p.id}">
      <header class="rx-head">
        <span>${RANKS[i]}</span>
      </header>
      <div class="rx-top">
        ${bottleShot(p)}
        <div>
          <p class="rx-brand">${esc(p.brand)}</p>
          <h3 class="rx-name" id="m-${p.id}" tabindex="-1"><a href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">${esc(p.name)}<span class="visually-hidden"> ${esc(linkWhere(p))}</span></a></h3>
          ${prof.nick ? `<p class="rx-nick">${esc(prof.nick)}</p>` : ""}
        </div>
      </div>
      <dl class="rx-rows">
        <div><dt>notes of</dt><dd>
          <ul class="note-row">${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}</ul>
        </dd></div>
        <div><dt>why it's yours</dt><dd>${esc(tidyReason(m.reason))}</dd></div>
        <div><dt>smells like</dt><dd>${esc(prof.smells)}</dd></div>
      </dl>
      ${moreRows(`<div><dt>best for</dt><dd>${esc(bestFor(p))}</dd></div>
        <div><dt>the details</dt><dd>A ${STRENGTH_WORDS[p.strength]} trail. Full bottles run ${PRICE_WORDS[p.price]}.${inBudget(p, shownBudget) ? "" : " A little over your budget, so start with a sample."}</dd></div>`)}
      <p class="rx-tip">${esc(m.tip)}</p>
      ${shopLink(p)}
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
        <div class="hero-frame"><span class="frame-pat pat pat-sage-dots" aria-hidden="true"></span>${polaroid(family.photo, family.alt, family.name.toLowerCase(), { tape: "pink tl" })}</div>
      </div>
    </section>

    <div class="stripes" aria-hidden="true"></div>

    <section class="matches" aria-labelledby="matches-title">
      <div class="wrap">
        <h2 id="matches-title">Your three matches</h2>
        ${overviewFor(top.map(m => m.perfume), () => "")}
        <div class="rx-list pick-trio">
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
          ${runners.map(m => `<li><strong>${esc(m.perfume.name)}</strong>${esc(m.perfume.brand)}${inBudget(m.perfume, shownBudget) ? "" : ", a little over budget"}</li>`).join("")}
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
  "notes": { tab: "notes", title: "Fragrance notes", render: notesPage },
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
