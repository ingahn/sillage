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

  const src = (id, w) => `${PHOTO(id)}?w=${w}&q=72&auto=format&fit=crop`;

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

  document.querySelector(".ticker-track").innerHTML = `${lily("tick")}<a href="#/quiz">Find your sillage</a>${lily("tick")}`;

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
    perfumes = await fetch("data/perfumes.json").then(r => r.json());
    return perfumes;
  }

  /* ---------- Home ---------- */

  const FAMILIES = [
    { name: "Fresh", photo: "1590482742964-2c1c0f809b8b", alt: "A close-up of juicy pink grapefruit" },
    { name: "Floral", photo: "1594004997706-f0ad4fc10f1e", alt: "A row of pink roses against a pale pink wall" },
    { name: "Sweet", photo: "1612198790700-0ff08cb726e5", alt: "A stack of pastel pink macarons" },
    { name: "Woody", photo: "1708022772151-26030f4a4ba4", alt: "Soft green moss covering a forest floor" },
    { name: "Warm & spicy", photo: "1775807554589-72b699e566b1", alt: "Pink peppercorns hanging from a green branch" },
  ];

  function home() {
    const showcase = ["bergamot", "jasmine", "rose", "vanilla", "black cherry", "sandalwood", "lavender", "tonka bean", "sea salt", "pear", "incense", "iris", "spun sugar"];
    const order = ["clean", "cozy", "playful", "elegant", "bold", "sexy"];
    const tapes = ["tl", "pink tr", "tr", "pink tl", "tl", "pink tr"];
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
            ${stamp("1582794543462-0d7922e50cf5", "Soft pink peonies in full bloom", { tape: "tl" })}
            ${polaroid("1688894109345-3ea207664503", "A pile of pale pink petals at a flower market", "flower market, saturday", { tape: "pink tr", w: 500 })}
            ${lily("collage-lily")}
          </div>
        </div>
      </section>

      <div class="stripes" aria-hidden="true"></div>

      <section class="memories dots" aria-labelledby="mem-title">
        <div class="wrap">
          <div class="section-head">
            <h2 id="mem-title">Which memory are you?</h2>
            <p>Every result is a moment you can almost smell. Here are the six you could get. Take the quiz to find out which one is yours.</p>
          </div>
          <div class="card-row">
            ${order.map((k, i) => {
              const m = MEMORIES[k];
              return `<a class="memory-card polaroid" href="#/quiz">
                <span class="tape ${tapes[i]}" aria-hidden="true"></span>
                ${img(m.photo, m.alt, 600)}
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
          ${stamp("1772430431395-7395009a08b0", "Ripples moving across green water", { tape: "pink tr" })}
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

  const music = () => underConstruction({
    photo: "1766183683881-2d4a706f5588", alt: "Vinyl records hung on a pink brick wall", caption: "on repeat",
    title: "Find a perfume that sounds like you.",
    body: "<p class=\"lede\">Music Match will let you connect Spotify or Apple Music. We'll look at your top artists and genres and translate them into notes, so your on-repeat playlist can pick your next bottle.</p>",
    list: ["Connect Spotify or Apple Music", "Turn your top genres into note families", "Share your scent playlist with friends"],
  });

  function about() {
    return `
      <section class="page">
        <div class="wrap">
          ${stamp("1793085669566-b059b36f99e6", "Light rippling across calm green water", { tape: "pink tl" })}
          <div>
            <h1>About Sillage</h1>
            <p class="lede">Sillage (see-yahzh) started as a French sailing word for the wake behind a boat. In perfume, it means the trail of scent you leave in a room after you're gone.</p>
            <p>Like the best fragrance houses, Sillage treats every scent as a memory: a place, a season, a feeling. The quiz asks about the moments you love instead of who a perfume is "for", because anyone can wear any of them.</p>
            <p>Sillage is a portfolio project by Nadia Ingah, a Business Analytics and International Business student at the University of San Francisco who loves fragrance and the stories brands tell with it.</p>
            <h2>Credits</h2>
            <p>The quiz owes a lot to the internet's nosiest fragrance quizzes, the ones that taught us a question about your group chat can say more about your perfume than any note list, and to the personality quizzes we all took a little too seriously.</p>
            <p>Photos come from <a href="https://unsplash.com">Unsplash</a>. Perfume details are summarized for discovery, and Sillage isn't affiliated with any brand listed here.</p>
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

  // Shops where a perfume can be smelled in person (the "stores" field in perfumes.json).
  const STORES = {
    "Ministry of Scent": "Ministry of Scent, 962 Valencia St or 2408 Fillmore St, San Francisco",
    "ZGO Perfumery": "ZGO Perfumery, 600 Castro St, San Francisco",
    "Scent Bar": "Scent Bar, 244 Elizabeth St in Nolita or 663 Driggs Ave in Brooklyn",
  };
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
          ${p.stores && p.stores.length ? `<div><dt>smell it at</dt><dd>${p.stores.map(st => esc(STORES[st] || st)).join("<br>")}</dd></div>` : ""}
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
    const memory = MEMORIES[answers.vibe];
    const styles = answers.styles.map(s => STYLE_WORDS[s]).join(" and ");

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
          ${polaroid(memory.photo, memory.alt, memory.title.toLowerCase(), { tape: "pink tl" })}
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
              <a class="text-link" href="#/music">Coming soon: match by your music</a>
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
})();
