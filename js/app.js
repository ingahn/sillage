// Sillage app: tab routing, quiz flow, results and the bottle loader.
(function () {
  const { noteSketch } = window.SKETCH;
  const { lily, bottle } = window.BRAND;
  const main = document.getElementById("main");
  const loader = document.getElementById("loader");
  const loaderText = loader.querySelector(".loader-text");
  let perfumes = null;

  const state = { index: 0, picks: {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- Shared pieces ---------- */

  function img(id, alt, tint = "pink", w = 800) {
    return `<img class="photo tint-${tint}" src="${PHOTO(id)}?w=${w}&q=70&auto=format&fit=crop" alt="${esc(alt)}" loading="lazy">`;
  }

  function stamp(id, alt, { tint = "pink", shape = "", tape = "", w = 800 } = {}) {
    return `<div class="stamp-wrap">${tape ? `<span class="tape ${tape}" aria-hidden="true"></span>` : ""}<div class="stamp ${shape}">${img(id, alt, tint, w)}</div></div>`;
  }

  // Brand marks in the header, footer and loader
  document.querySelectorAll(".logo-mark").forEach(el => { el.innerHTML = lily(); });
  loader.querySelector(".loader-bottle").innerHTML = bottle();

  const tickerItems = ["No \"for him.\" No \"for her.\"", "Every scent starts as a memory", `${QUESTIONS.length} questions, 3 matches`, "Music Match is coming soon", "Find your sillage"];
  const tickerRun = tickerItems.map(t => `<span>${esc(t)}${lily()}</span>`).join("");
  document.querySelector(".ticker-track").innerHTML = tickerRun + tickerRun;

  async function showLoader(text, ms) {
    loaderText.textContent = text;
    loader.classList.add("show");
    document.body.classList.add("is-loading");
    await wait(ms);
    loader.classList.remove("show");
    document.body.classList.remove("is-loading");
  }

  async function loadPerfumes() {
    if (perfumes) return perfumes;
    perfumes = await fetch("data/perfumes.json").then(r => r.json());
    return perfumes;
  }

  /* ---------- Home ---------- */

  const FAMILIES = [
    { name: "Fresh", photo: "1577234286642-fc512a5f8f11", alt: "Sliced grapefruit", tint: "pink" },
    { name: "Floral", photo: "1589832331026-62c755f29214", alt: "Peonies in bloom", tint: "green" },
    { name: "Sweet", photo: "1682482198446-4cbf92f85a4b", alt: "A bundle of vanilla pods", tint: "pink" },
    { name: "Woody", photo: "1515446134809-993c501ca304", alt: "Rings of a cut tree trunk", tint: "green" },
    { name: "Warm & spicy", photo: "1765117849007-10692cb39068", alt: "Cinnamon sticks and star anise", tint: "pink" },
  ];

  function home() {
    const showcase = ["bergamot", "jasmine", "rose", "vanilla", "black cherry", "sandalwood", "lavender", "tonka bean", "sea salt", "pear", "incense", "iris"];
    const order = ["clean", "cozy", "playful", "elegant", "bold", "sexy"];
    return `
      <section class="hero">
        <div class="wrap">
          <div>
            <h1>Every scent starts as a memory.</h1>
            <p class="lede">Sillage finds your perfume the way you remember things. Not by gender, not by what's trending, but by moments: sheets drying in the sun, the last night of summer, the bookstore you hid in when it rained. Answer ${QUESTIONS.length} oddly specific questions and we'll match you with fragrances that smell like your life.</p>
            <div class="hero-actions">
              <a class="btn" href="#/quiz">Take the quiz</a>
              <a href="#name">What does sillage mean?</a>
            </div>
            <p class="hero-note">No sign up. About four minutes. Three matches.</p>
          </div>
          <div class="collage">
            ${stamp("1608721279136-cd41b752fa41", "A glass perfume bottle glowing in soft light", { tape: "tl" })}
            ${stamp("1565695951564-007d8f297e48", "Bouquets at a flower market", { tint: "green", shape: "square", tape: "pink tr", w: 500 })}
            ${lily()}
          </div>
        </div>
      </section>

      <div class="gingham" aria-hidden="true"></div>

      <section class="memories dots" aria-labelledby="mem-title">
        <div class="wrap">
          <div class="section-head">
            <h2 id="mem-title">Which memory are you?</h2>
            <p>Every quiz result is a moment, not a gender. Here are the six you could get. Take the quiz to find out which one smells like you.</p>
          </div>
          <div class="card-row">
            ${order.map((k, i) => {
              const m = MEMORIES[k];
              return `<a class="memory-card" href="#/quiz">
                ${img(m.photo, m.alt, i % 2 ? "green" : "pink", 600)}
                <h3>${esc(m.title)}</h3>
                <p>${esc(m.line.split(". ")[0])}.</p>
                <p class="smells">Smells like ${esc(m.smells)}</p>
              </a>`;
            }).join("")}
          </div>
        </div>
      </section>

      <section class="name-block" id="name" aria-labelledby="name-title">
        <div class="wrap">
          ${stamp("1527066236128-2ff79f7b9705", "Ripples spreading across still water", { tint: "green", tape: "pink tr" })}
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
            <p>Think BuzzFeed quiz, but the prize is a perfume you'll actually wear.</p>
          </div>
          <div class="how-row">
            <div class="how-step">${img("1455390582262-044cdead277a", "A fountain pen writing on paper", "green", 600)}<h3>Spill a little</h3><p>${QUESTIONS.length} nosy questions about burned CDs, flea market finds, dream trips and how long you want your scent to linger.</p></div>
            <div class="how-step">${img("1643122966676-29e8597257f7", "A row of lit candles", "pink", 600)}<h3>We read the room</h3><p>Every answer leans you toward a note family, a mood, a season and the moments you'll wear it.</p></div>
            <div class="how-step">${img("1594125311687-3b1b3eafa9f4", "A glass perfume bottle", "green", 600)}<h3>Meet your matches</h3><p>Get three perfumes, the notes inside each one and exactly why they fit you.</p></div>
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
          ${FAMILIES.map(f => `<a class="family" href="#/library">${img(f.photo, f.alt, f.tint, 600)}<span>${esc(f.name)}</span></a>`).join("")}
        </div>
      </section>

      <section class="cta-block">
        <div class="wrap">
          <div class="cta-card">
            ${lily()}
            <h2>Ready to find yours?</h2>
            <p>About four minutes. No sign up, no email, no "for him" or "for her."</p>
            <a class="btn light" href="#/quiz">Start the quiz</a>
          </div>
        </div>
      </section>`;
  }

  /* ---------- Under construction + About ---------- */

  function underConstruction({ photo, alt, title, body, list }) {
    return `
      <section class="page">
        <div class="wrap">
          ${stamp(photo, alt, { tape: "tl" })}
          <div>
            <p class="construction">${lily()}<span><strong>Under construction.</strong> This tab is still being built.</span></p>
            <h1>${title}</h1>
            ${body}
            <ul class="plan-list">${list.map(i => `<li>${i}</li>`).join("")}</ul>
            <a class="btn" href="#/quiz">Take the quiz while you wait</a>
          </div>
        </div>
      </section>
      <div class="gingham pink" aria-hidden="true"></div>`;
  }

  const library = () => underConstruction({
    photo: "1775807175033-91fb7d61be65", alt: "Rows of perfume bottles on shelves",
    title: "The scent library is still blooming.",
    body: "<p class=\"lede\">Soon you'll be able to browse every perfume on Sillage and filter by note family, season and the memory it smells like.</p>",
    list: ["Filter by fresh, floral, sweet, woody and warm and spicy", "A sketch for every note in every bottle", "Price, strength and season at a glance"],
  });

  const music = () => underConstruction({
    photo: "1616714109948-c74fe5029a4d", alt: "A vinyl record spinning on a turntable",
    title: "Find a perfume that sounds like you.",
    body: "<p class=\"lede\">Music Match will let you connect Spotify or Apple Music. We'll look at your top artists and genres and translate them into notes, so your on-repeat playlist can pick your next bottle.</p>",
    list: ["Connect Spotify or Apple Music", "Turn your top genres into note families", "Share your scent playlist with friends"],
  });

  function about() {
    return `
      <section class="page">
        <div class="wrap">
          ${stamp("1527066236128-2ff79f7b9705", "Ripples spreading across still water", { tint: "green", tape: "pink tl" })}
          <div>
            <h1>About Sillage</h1>
            <p class="lede">Sillage (see-yahzh) started as a French sailing word for the wake behind a boat. In perfume, it means the trail of scent you leave in a room after you're gone.</p>
            <p>Most perfume shopping still sorts scents into "for him" and "for her." Sillage doesn't. Like the best fragrance houses, it treats every scent as a memory: a place, a season, a feeling. Anyone can wear any of them.</p>
            <p>Sillage is a portfolio project by Nadia Ingah, a Business Analytics and International Business student at the University of South Florida who loves fragrance and the stories brands tell with it.</p>
            <h2>Credits</h2>
            <p>The quiz format was inspired by dd's "queer fragrance quiz", which proved that the nosiest questions give the best perfume advice, and by BuzzFeed quizzes like "Which The Body character are you?" that make you think about a burned CD for a little too long.</p>
            <p>Photos come from <a href="https://unsplash.com">Unsplash</a> and are tinted in the Sillage palette. Perfume details are summarized for discovery, and Sillage isn't affiliated with any brand listed here.</p>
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
    const tint = state.index % 2 ? "green" : "pink";
    const tape = ["tl", "pink tr", "br"][state.index % 3];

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
            ${stamp(q.photo, q.alt, { tint, tape, w: 700 })}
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
    if (n) new Image().src = `${PHOTO(n.photo)}?w=700&q=70&auto=format&fit=crop`;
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
      await showLoader("Bottling your memories", 1500);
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

  /* ---------- Results ---------- */

  const STYLE_WORDS = { fresh: "fresh", floral: "floral", sweet: "sweet", woody: "woody", "warm-spicy": "warm and spicy" };
  const OCCASION_WORDS = { everyday: "everyday wear", work: "work and class", date: "date night", event: "big events" };
  const PRICE_WORDS = { budget: "under $60", mid: "$60 to $130", luxury: "$130 and up" };
  const STRENGTH_WORDS = { light: "close to the skin", moderate: "noticeable up close", strong: "room-filling" };

  // matcher.js says "sexy vibe" and "elegant vibe": show the Sillage words instead
  const tidyReason = r => r.replace(/\bsexy vibe/i, m => m[0] === "S" ? "Magnetic vibe" : "magnetic vibe")
                           .replace(/\belegant vibe/i, m => m[0] === "E" ? "Polished vibe" : "polished vibe");

  async function results() {
    const saved = sessionStorage.getItem("sillage-picks");
    if (!saved) { location.hash = "#/quiz"; return null; }
    const { answers } = buildAnswers(JSON.parse(saved));
    let list;
    try { list = await loadPerfumes(); }
    catch (err) { return loadError(); }

    let matches = findMatches(list, answers, 5);
    if (matches.length < 3) {
      const extra = findMatches(list, { ...answers, dislikes: [] }, 5)
        .filter(m => !matches.some(x => x.perfume.id === m.perfume.id));
      matches = matches.concat(extra).slice(0, 5);
    }
    const top = matches.slice(0, 3);
    const runners = matches.slice(3, 5);
    const memory = MEMORIES[answers.vibe];
    const styles = answers.styles.map(s => STYLE_WORDS[s]).join(" and ");
    const ranks = ["Your top match", "Also made for you", "Also made for you"];

    return `
      <section class="result-hero">
        <div class="wrap">
          <div>
            <p class="kicker">Your scent memory is</p>
            <h1 tabindex="-1" id="result-title">${esc(memory.title)}</h1>
            <p class="lede">${esc(memory.line)}</p>
            <p class="smells">Smells like ${esc(memory.smells)}</p>
            <p class="profile">You lean <strong>${styles}</strong> with a <strong>${VIBE_WORDS[answers.vibe]}</strong> mood. You'll wear it for <strong>${OCCASION_WORDS[answers.occasion]}</strong>, mostly in <strong>${answers.season}</strong>, with a <strong>${STRENGTH_WORDS[answers.strength]}</strong> trail and a budget of <strong>${PRICE_WORDS[answers.budget]}</strong>.</p>
          </div>
          ${stamp(memory.photo, memory.alt, { tape: "pink tl" })}
        </div>
      </section>

      <div class="gingham" aria-hidden="true"></div>

      <section class="matches" aria-labelledby="matches-title">
        <div class="wrap">
          <h2 id="matches-title">Your three matches</h2>
          <div class="match-grid">
            ${top.map((m, i) => {
              const p = m.perfume;
              return `
              <article class="match-card" aria-labelledby="m-${p.id}">
                <p class="match-rank">${ranks[i]}</p>
                <h3 id="m-${p.id}">${esc(p.name)}</h3>
                <p class="brand">by ${esc(p.brand)}</p>
                <p class="match-meta"><strong>${m.score}% match</strong><span>Full bottle: ${PRICE_WORDS[p.price]}</span></p>
                <p>${esc(p.blurb)}</p>
                <p class="why"><strong>Why it fits you:</strong> ${esc(tidyReason(m.reason))}</p>
                <p class="notes-label">What's inside</p>
                <ul class="note-row">
                  ${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}
                </ul>
                <p class="tip">${esc(m.tip)}</p>
              </article>`;
            }).join("")}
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
              <a class="text-link" href="#/music">Coming soon: match by your music</a>
            </div>
          </div>
          <ul class="more-list">
            ${runners.map(m => `<li><strong>${esc(m.perfume.name)}</strong>${esc(m.perfume.brand)}, ${m.score}% match</li>`).join("")}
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
})();
