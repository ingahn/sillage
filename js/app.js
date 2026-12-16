// Sillage app: tab routing, quiz flow and results.
(function () {
  const { sketch, noteSketch } = window.SKETCH;
  const main = document.getElementById("main");
  let perfumes = null;

  const state = { index: 0, picks: {} };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  async function loadPerfumes() {
    if (perfumes) return perfumes;
    const res = await fetch("data/perfumes.json");
    perfumes = await res.json();
    return perfumes;
  }

  /* ---------- Pages ---------- */

  function home() {
    const showcase = ["bergamot", "jasmine", "rose", "vanilla", "black cherry", "sandalwood", "lavender", "tonka bean", "sea salt", "pear", "incense", "iris"];
    return `
      <section class="hero">
        <div class="wrap">
          <div>
            <h1>Find the scent you leave behind.</h1>
            <p class="lede">Sillage helps you find a perfume without sniffing forty testers until your nose gives up. Answer 15 oddly specific questions about your playlists, your drink order and your camera roll, and we'll match you with perfumes that actually fit you.</p>
            <div class="hero-actions">
              <a class="btn" href="#/quiz">Take the quiz</a>
              <a href="#name">What does sillage mean?</a>
            </div>
          </div>
          <div class="arch bg-fairy">${sketch("trail", "A perfume bottle with a trail of scent drifting away from it")}</div>
        </div>
      </section>

      <section class="name-block" id="name" aria-labelledby="name-title">
        <div class="wrap">
          <div class="arch">${sketch("swan", "A swan gliding on water, leaving ripples behind it")}</div>
          <div>
            <h2 id="name-title">Why Sillage?</h2>
            <p class="say">Say it like this: see-yahzh.</p>
            <p>In French, sillage is the wake a boat draws across the water, the ripples that keep moving long after the boat has passed. Perfumers borrowed the word for something just as fleeting: the trail of fragrance that lingers in the air after you walk by or leave a room.</p>
            <p>It's the part of your perfume other people remember. We built Sillage to help you choose that trail on purpose, by turning the things you already love into notes, moods and moments that point to your perfect bottle.</p>
          </div>
        </div>
      </section>

      <section class="how" aria-labelledby="how-title">
        <div class="wrap">
          <h2 id="how-title">How it works</h2>
          <div class="how-row">
            <div>${sketch("letter", "")}<h3>Spill a little</h3><p>Fifteen nosy questions about pop girlies, desserts, dream trips and how strong you like it.</p></div>
            <div>${sketch("candle", "")}<h3>We read the room</h3><p>Every answer leans you toward a note family, a mood, a season and an occasion.</p></div>
            <div>${sketch("bottle", "")}<h3>Meet your matches</h3><p>Get your top three perfumes, the notes inside them and exactly why they suit you.</p></div>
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

      <section class="cta-block">
        <div class="wrap">
          <h2>Ready to find yours?</h2>
          <p>It takes about three minutes. No sign up, no email, just vibes.</p>
          <a class="btn light" href="#/quiz">Start the quiz</a>
        </div>
      </section>`;
  }

  function underConstruction({ art, artLabel, title, body, list }) {
    return `
      <section class="page">
        <div class="wrap">
          <div class="arch bg-fairy">${sketch(art, artLabel)}</div>
          <div>
            <p><strong>Under construction.</strong> This tab is still being built.</p>
            <h1>${title}</h1>
            ${body}
            ${list ? `<ul class="plain">${list.map(i => `<li>${i}</li>`).join("")}</ul>` : ""}
            <p><a class="btn" href="#/quiz">Take the quiz instead</a></p>
          </div>
        </div>
      </section>`;
  }

  const library = () => underConstruction({
    art: "book", artLabel: "An open book with a pressed flower",
    title: "The scent library is still blooming.",
    body: "<p>Soon you'll be able to browse every perfume on Sillage and filter by note family.</p>",
    list: ["Fresh, floral, sweet, woody and warm and spicy filters", "A sketch for every note in every bottle", "Price, strength and season at a glance"],
  });

  const music = () => underConstruction({
    art: "headphones", artLabel: "A pair of headphones with music notes",
    title: "Find a perfume that sounds like you.",
    body: "<p>Music Match will let you connect Spotify or Apple Music. We'll look at your top artists and genres and translate them into a scent, so your on-repeat playlist can pick your next bottle.</p>",
    list: ["Connect Spotify or Apple Music", "Turn your top genres into note families", "Share your scent playlist with friends"],
  });

  function about() {
    return `
      <section class="page">
        <div class="wrap">
          <div class="arch bg-tea">${sketch("swan", "A swan gliding on water, leaving ripples behind it")}</div>
          <div>
            <h1>About Sillage</h1>
            <p>Sillage (see-yahzh) started as a French sailing word for the wake behind a boat. In perfume, it means the trail of scent you leave in a room after you're gone. This site exists to help you pick that trail with intention.</p>
            <p>Sillage is a portfolio project by Nadia Ingah, a Business Analytics and International Business student at the University of South Florida who loves fragrance and the stories brands tell with it.</p>
            <h2>Credits</h2>
            <p>The quiz format was inspired by dd's "queer fragrance quiz", which proved that the nosiest questions give the best perfume advice, and by classic BuzzFeed personality quizzes like "Which aesthetic fits you best?"</p>
            <p>Perfume details are summarized for discovery. Sillage isn't affiliated with any brand listed here.</p>
            <p><a class="btn" href="#/quiz">Take the quiz</a></p>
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
    const bg = state.index % 2 ? "bg-tea" : "bg-fairy";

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
            <div class="arch ${bg}">${sketch(q.sketch, "")}</div>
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

  function renderQuiz(focusQuestion) {
    main.innerHTML = quizScreen();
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
      const btn = main.querySelector(`[data-opt="${i}"]`);
      if (btn) btn.focus();
      return;
    }
    state.picks[q.id] = i;
    // Show the selection briefly, then move on
    main.querySelectorAll(".option").forEach(b => b.setAttribute("aria-pressed", b.dataset.opt == i));
    setTimeout(next, 260);
  }

  function next() {
    if (state.index < QUESTIONS.length - 1) {
      state.index++;
      renderQuiz(true);
      window.scrollTo({ top: 0 });
    } else {
      sessionStorage.setItem("sillage-picks", JSON.stringify(state.picks));
      location.hash = "#/results";
    }
  }

  main.addEventListener("click", e => {
    const opt = e.target.closest("[data-opt]");
    if (opt) return choose(Number(opt.dataset.opt));
    const act = e.target.closest("[data-act]");
    if (!act) return;
    if (act.dataset.act === "next") next();
    if (act.dataset.act === "back") { state.index--; renderQuiz(true); }
    if (act.dataset.act === "retake") { state.index = 0; state.picks = {}; sessionStorage.removeItem("sillage-picks"); location.hash = "#/quiz"; }
  });

  /* ---------- Results ---------- */

  const STYLE_WORDS = { fresh: "fresh", floral: "floral", sweet: "sweet", woody: "woody", "warm-spicy": "warm and spicy" };
  const OCCASION_WORDS = { everyday: "everyday wear", work: "work and class", date: "date night", event: "big events" };
  const PRICE_WORDS = { budget: "under $60", mid: "$60 to $130", luxury: "$130 and up" };
  const STRENGTH_WORDS = { light: "close to the skin", moderate: "noticeable up close", strong: "room-filling" };

  async function results() {
    const saved = sessionStorage.getItem("sillage-picks");
    if (!saved) { location.hash = "#/quiz"; return null; }
    const picks = JSON.parse(saved);
    const { answers } = buildAnswers(picks);
    const list = await loadPerfumes();

    let matches = findMatches(list, answers, 5);
    // If dislikes ruled out almost everything, fill in from the full list
    if (matches.length < 3) {
      const extra = findMatches(list, { ...answers, dislikes: [] }, 5)
        .filter(m => !matches.some(x => x.perfume.id === m.perfume.id));
      matches = matches.concat(extra).slice(0, 5);
    }
    const top = matches.slice(0, 3);
    const runners = matches.slice(3, 5);
    const persona = PERSONAS[answers.vibe];
    const styles = answers.styles.map(s => STYLE_WORDS[s]).join(" and ");
    const ranks = ["Your top match", "Also made for you", "Also made for you"];
    const art = { clean: "musk", cozy: "sweater", playful: "cherry", elegant: "lily", bold: "rose", sexy: "orchid" }[answers.vibe];

    return `
      <section class="result-hero">
        <div class="wrap">
          <div>
            <p class="kicker">Your scent personality is</p>
            <h1 class="persona" tabindex="-1" id="result-title">${persona.title}</h1>
            <p>${persona.line}</p>
            <p class="profile">You lean <strong>${styles}</strong>, with a <strong>${answers.vibe}</strong> mood. You'll wear it for <strong>${OCCASION_WORDS[answers.occasion]}</strong>, mostly in <strong>${answers.season}</strong>, with a <strong>${STRENGTH_WORDS[answers.strength]}</strong> trail and a budget of <strong>${PRICE_WORDS[answers.budget]}</strong>.</p>
          </div>
          <div class="arch">${sketch(art, "")}</div>
        </div>
      </section>

      ${top.map((m, i) => {
        const p = m.perfume;
        return `
        <section class="match" aria-labelledby="m-${p.id}">
          <div class="wrap">
            <div>
              <p class="match-rank">${ranks[i]}</p>
              <h3 id="m-${p.id}">${esc(p.name)}</h3>
              <p class="brand">by ${esc(p.brand)}</p>
              <p class="score">${m.score}% match</p>
              <p class="price">Full bottle: ${PRICE_WORDS[p.price]}</p>
              <p>${esc(p.blurb)}</p>
              <p class="why"><strong>Why it fits you:</strong> ${esc(m.reason)}</p>
              <p class="tip">${esc(m.tip)}</p>
            </div>
            <div>
              <p class="notes-label">What's inside</p>
              <ul class="note-row">
                ${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}
              </ul>
            </div>
          </div>
        </section>`;
      }).join("")}

      <section class="more">
        <div class="wrap">
          ${runners.length ? `
          <h2>Two more worth a sniff</h2>
          <ul class="more-list">
            ${runners.map(m => `<li><strong>${esc(m.perfume.name)}</strong> by ${esc(m.perfume.brand)}, ${m.score}% match</li>`).join("")}
          </ul>` : ""}
          <div class="more-actions">
            <button class="btn light" data-act="retake">Retake the quiz</button>
            <a class="text-link" href="#/music">Coming soon: match by your music</a>
          </div>
        </div>
      </section>`;
  }

  /* ---------- Router ---------- */

  const routes = {
    "": { tab: "home", title: "Find your signature scent", render: home },
    "quiz": { tab: "quiz", title: "Find your scent", render: () => { state.index = 0; state.picks = {}; return quizScreen(); } },
    "results": { tab: "quiz", title: "Your matches", render: results },
    "library": { tab: "library", title: "Scent library", render: library },
    "music": { tab: "music", title: "Music match", render: music },
    "about": { tab: "about", title: "About", render: about },
  };

  async function route() {
    const hash = location.hash;
    // In-page anchors like #name scroll on the home page
    if (hash && !hash.startsWith("#/")) {
      if (!document.getElementById(hash.slice(1))) await show(routes[""]);
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    const key = hash.replace(/^#\/?/, "");
    await show(routes[key] || routes[""]);
  }

  async function show(r) {
    const html = await r.render();
    if (html == null) return;
    main.innerHTML = html;
    document.title = `Sillage | ${r.title}`;
    document.querySelectorAll(".tabs a").forEach(a => {
      if (a.dataset.tab === r.tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    window.scrollTo({ top: 0 });
    const focusTarget = document.getElementById("result-title") || main;
    focusTarget.focus({ preventScroll: true });
  }

  window.addEventListener("hashchange", route);
  route();
})();
