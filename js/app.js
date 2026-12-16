// Sillage app: tab routing, quiz flow, results and the bottle loader.
(function () {
  const { noteSketch, sketch } = window.SKETCH;
  const { lily, bottle } = window.BRAND;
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
    perfumes = await fetch("data/perfumes.json").then(r => r.json());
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
            <p>Tell us about a moment you love: where you were, what you ate, who was there, what the weather was doing. We'll find the perfume it smells like. Try as many memories as you want.</p>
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
            <p class="lede">Search any song. Sillage listens for its genre, its era and the words in its title, then picks the perfume that song would wear.</p>
            <form class="music-form" data-form="music" role="search">
              <label for="song">Song or artist</label>
              <div class="search-row">
                <input id="song" type="search" placeholder="Espresso by Sabrina Carpenter" autocomplete="off" required>
                <button class="btn" type="submit">Spin it</button>
              </div>
            </form>
            <p class="fine">Songs come from Apple Music's public catalog. No account or sign in needed.</p>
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
            <button class="btn" type="submit">Find its scent</button>
          </form>
          <div class="memory-result" id="memory-result" aria-live="polite"></div>`;
  }

  // One perfume, with a line on why it was picked
  function pickCard(m, kicker, why) {
    const p = m.perfume;
    const prof = PROFILES[p.id] || { nick: "", smells: p.blurb };
    return `
      <article class="rx-card pick-card" data-accent="magenta" aria-labelledby="pick-${p.id}">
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
          <div><dt>why this one</dt><dd>${why}</dd></div>
          <div><dt>notes of</dt><dd>
            <ul class="note-row">${p.notes.map(n => `<li>${noteSketch(n)}${esc(n)}</li>`).join("")}</ul>
          </dd></div>
          <div><dt>smells like</dt><dd>${esc(prof.smells)}</dd></div>
          <div><dt>the details</dt><dd>A ${STRENGTH_WORDS[p.strength]} trail. Full bottles run ${PRICE_WORDS[p.price]}.</dd></div>
          ${p.stores && p.stores.length ? `<div><dt>smell it at</dt><dd>${p.stores.map(st => esc(STORES[st] || st)).join("<br>")}</dd></div>` : ""}
        </dl>
        <footer class="rx-shop">
          <a class="btn" href="${esc(shopFor(p).url)}" target="_blank" rel="noopener">Shop at ${esc(sellerFor(p))}<span class="visually-hidden"> (opens in a new tab)</span></a>
        </footer>
      </article>`;
  }

  // "You mentioned rain and books. Thé Noir 29 has fig and black tea, ..."
  function whyLine(m, hits, opener, link = "for") {
    const p = m.perfume;
    const labels = [...new Set(hits.map(h => h.label))].slice(0, 3);
    const pairs = [];
    (m.pairs || []).forEach(x => { if (!pairs.some(y => y.label === x.label)) pairs.push(x); });
    const tail = pairs.length
      ? `${esc(p.name)} brings ${esc(list(pairs.slice(0, 3).map(x => `${x.notes[0]} ${/^(the|a|an|your|something|being|feeling) /.test(x.label) ? link.replace(/ the$/, "") : link} ${x.label}`)))}.`
      : `Its ${esc(STYLE_WORDS[p.styles[0]])} notes and ${esc(VIBE_WORDS[p.vibes[0]] || p.vibes[0])} mood fit ${esc(list(labels))}.`;
    return `${opener} ${tail}`;
  }

  const PICKS_SHOWN = 8; // "Show me another" cycles through the best few
  const memoryState = { ranked: [], hits: [], index: 0 };
  const musicState = { songs: [], song: null, ranked: [], hits: [], index: 0 };

  function drawMemory() {
    const box = document.getElementById("memory-result");
    if (!box) return;
    const { ranked, hits, index } = memoryState;
    const m = ranked[index];
    const words = [...new Set(hits.map(h => h.word))].slice(0, 4).map(w => `"${esc(w)}"`);
    box.innerHTML = `${pickCard(m, `Pick ${index + 1} of ${Math.min(PICKS_SHOWN, ranked.length)}`, whyLine(m, hits, `You mentioned ${list(words)}.`))}
      <div class="pick-actions">
        <button class="btn" data-act="memory-next">Show me another</button>
        <button class="text-link" data-act="memory-new">Describe a different memory</button>
      </div>`;
  }

  async function findMemoryScent(text) {
    const box = document.getElementById("memory-result");
    const hits = MEMORY.readText(text);
    if (!hits.length) {
      box.innerHTML = `<p class="pick-empty">We couldn't smell anything in that one yet. Add a place, a food, the weather or who you were with, like "the beach at sunset", "coffee with my mom" or "my grandma's kitchen".</p>`;
      return;
    }
    let all;
    try { all = await loadPerfumes(); }
    catch (err) { box.innerHTML = `<p class="pick-empty">The perfume list didn't load. Check your connection and try again.</p>`; return; }
    Object.assign(memoryState, { ranked: MEMORY.rankScents(all, hits).slice(0, PICKS_SHOWN), hits, index: 0 });
    drawMemory();
    box.querySelector(".rx-name")?.focus({ preventScroll: true });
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

  function drawSong() {
    const { song, ranked, hits, index } = musicState;
    const m = ranked[index];
    const genre = hits[0];
    const titleHits = hits.slice(1).filter(h => h.word !== song.year);
    const extra = titleHits.length ? `, and the title brings ${esc(list([...new Set(titleHits.map(h => h.label))]))} to mind` : "";
    const opener = `"${esc(song.title)}" sounds like ${esc(genre.label)}${extra}.`;
    document.getElementById("song-match").innerHTML = `
      ${pickCard(m, `${song.title}, pick ${index + 1} of ${Math.min(PICKS_SHOWN, ranked.length)}`, whyLine(m, hits.filter(h => h.word !== song.year), opener, "to match the"))}
      <div class="pick-actions">
        ${song.preview ? `<audio controls preload="none" src="${esc(song.preview)}" aria-label="30 second preview of ${esc(song.title)}"></audio>` : ""}
        <button class="btn" data-act="song-next">Another perfume for this song</button>
        <button class="text-link" data-act="song-new">Search another song</button>
      </div>`;
  }

  async function pickSong(i) {
    const song = musicState.songs[i];
    if (!song) return;
    const all = await loadPerfumes();
    const hits = MUSIC.songClues(song);
    Object.assign(musicState, { song, hits, ranked: MEMORY.rankScents(all, hits).slice(0, PICKS_SHOWN), index: 0 });
    setDeck({ spinning: true, art: song.art, line: `Now spinning: <strong>${esc(song.title)}</strong> by ${esc(song.artist)}` });
    document.getElementById("song-list").innerHTML = "";
    drawSong();
    const card = document.getElementById("song-match");
    card.querySelector(".rx-name")?.focus({ preventScroll: true });
    card.scrollIntoView({ behavior: "smooth", block: "start" });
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
    if (a === "memory-next") {
      memoryState.index = (memoryState.index + 1) % memoryState.ranked.length;
      drawMemory();
      document.querySelector("#memory-result .rx-name")?.focus();
    }
    if (a === "memory-new") {
      document.getElementById("memory-result").innerHTML = "";
      const t = document.getElementById("memory-text");
      t.value = "";
      t.focus();
    }
    if (a === "pick-song") pickSong(Number(act.dataset.i));
    if (a === "song-next") {
      musicState.index = (musicState.index + 1) % musicState.ranked.length;
      drawSong();
      document.querySelector("#song-match .rx-name")?.focus();
    }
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
})();
