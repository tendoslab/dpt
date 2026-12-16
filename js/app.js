/* Physio Year 1 Study Lab: app logic. Plain JS, no build step. Progress lives in localStorage. */
(function () {
  "use strict";
  const QB = window.QB;
  const SPECS = QB.SPECS;
  const SPEC = Object.fromEntries(SPECS.map(s => [s.key, s]));
  const $view = document.getElementById("view");
  const DAY = 86400000;
  const STORE_KEY = "physiolab.v1";

  /* ------------------------------------------------------------------ storage */
  function loadStore() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === "object") return Object.assign({ q: {}, stars: {}, days: {}, settings: {} }, s);
    } catch (e) { /* ignore */ }
    return { q: {}, stars: {}, days: {}, settings: {} };
  }
  let store = loadStore();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { toast("Couldn’t save progress (storage full or blocked)."); }
  }

  /* Spaced-repetition boxes: wrong goes back to box 1; right moves up a box. */
  const INTERVAL_DAYS = [0, 0, 1, 3, 7, 16];
  const BOX_STRENGTH = [0, 0.3, 0.5, 0.7, 0.85, 1];
  const SCORE = { r: 1, p: 0.5, w: 0 };

  function rec(id) { return store.q[id]; }
  function record(id, res) {
    const now = Date.now();
    const r = store.q[id] || { box: 0, n: 0, sum: 0, hist: [] };
    if (res === "r") r.box = Math.min(5, Math.max(1, r.box) + 1);
    else if (res === "p") r.box = Math.max(1, r.box - 1);
    else r.box = 1;
    r.n += 1;
    r.sum += SCORE[res];
    r.last = res;
    r.at = now;
    r.due = now + INTERVAL_DAYS[r.box] * DAY;
    r.hist.push([now, res]);
    if (r.hist.length > 12) r.hist.splice(0, r.hist.length - 12);
    store.q[id] = r;
    const d = dayKey(now);
    store.days[d] = (store.days[d] || 0) + 1;
    save();
  }
  function strength(id) {
    const r = rec(id);
    if (!r) return 0;
    const k = r.last === "w" ? 0.5 : r.last === "p" ? 0.75 : 1;
    return BOX_STRENGTH[r.box] * k;
  }
  function status(id) {
    const r = rec(id);
    if (!r) return "new";
    if (r.last === "w" || r.last === "p") return "weak";
    return r.box >= 4 ? "strong" : "right";
  }
  function isDue(id, now) { const r = rec(id); return !!r && r.due <= (now || Date.now()); }
  function dayKey(t) { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  /* ------------------------------------------------------------------ stats */
  function statsFor(items) {
    let seen = 0, attempts = 0, score = 0, str = 0, weak = 0, due = 0;
    const now = Date.now();
    for (const it of items) {
      const r = rec(it.id);
      str += strength(it.id);
      if (!r) continue;
      seen++; attempts += r.n; score += r.sum;
      if (r.last !== "r") weak++;
      if (r.due <= now) due++;
    }
    return {
      total: items.length, seen, attempts, weak, due,
      accuracy: attempts ? score / attempts : null,
      coverage: items.length ? seen / items.length : 0,
      mastery: items.length ? str / items.length : 0
    };
  }
  function itemsForSpec(key) { return QB.items.filter(it => it.specs.includes(key)); }
  function specStats() { return SPECS.map(s => Object.assign({ spec: s }, statsFor(itemsForSpec(s.key)))); }
  function streak() {
    let n = 0, t = Date.now();
    if (!store.days[dayKey(t)]) t -= DAY; // today not started yet doesn't break the streak
    while (store.days[dayKey(t)]) { n++; t -= DAY; }
    return n;
  }

  /* ------------------------------------------------------------------ helpers */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
  function pct(x) { return x == null ? "–" : Math.round(x * 100) + "%"; }
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function chip(key, extra) { const s = SPEC[key]; return `<span class="chip" style="--h:${s.hue}" data-neutral="${s.neutral ? 1 : 0}">${esc(s.short)}${extra || ""}</span>`; }
  function chips(it) { return it.specs.map(k => chip(k)).join(""); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }
  const STATUS_LABEL = { new: "Not tried", weak: "Needs work", right: "Got it", strong: "Strong" };
  function statusPill(id) { const s = status(id); return `<span class="pill st-${s}">${STATUS_LABEL[s]}</span>`; }
  function starBtn(id) {
    const on = !!store.stars[id];
    return `<button class="star" data-act="star" data-id="${id}" aria-pressed="${on}" title="${on ? "Unstar" : "Star to revisit"}">${on ? "★" : "☆"}</button>`;
  }
  function toggleStar(id) {
    if (store.stars[id]) delete store.stars[id]; else store.stars[id] = 1;
    save();
    document.querySelectorAll(`[data-act="star"][data-id="${id}"]`).forEach(b => {
      const on = !!store.stars[id];
      b.setAttribute("aria-pressed", on); b.textContent = on ? "★" : "☆"; b.title = on ? "Unstar" : "Star to revisit";
    });
  }

  /* ------------------------------------------------------------------ specialty wheel */
  function polar(cx, cy, r, deg) { const a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function sector(cx, cy, r0, r1, a0, a1) {
    const [x0, y0] = polar(cx, cy, r1, a0), [x1, y1] = polar(cx, cy, r1, a1);
    const [x2, y2] = polar(cx, cy, r0, a1), [x3, y3] = polar(cx, cy, r0, a0);
    const large = a1 - a0 > 180 ? 1 : 0;
    return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r1},${r1} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} L${x2.toFixed(2)},${y2.toFixed(2)} A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)} Z`;
  }
  function arc(cx, cy, r, a0, a1) {
    const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
    return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
  }
  function wheel(stats, overall) {
    const S = 400, c = S / 2, R = 136, r0 = 46, n = stats.length, step = 360 / n, gap = 1.6;
    let g = "";
    stats.forEach((st, i) => {
      const s = st.spec, a0 = i * step + gap / 2, a1 = (i + 1) * step - gap / 2;
      const rf = r0 + (R - r0) * st.mastery;
      const mid = (a0 + a1) / 2;
      const [lx, ly] = polar(c, c, R + 30, mid);
      const anchor = Math.abs(lx - c) < 14 ? "middle" : lx > c ? "start" : "end";
      const cov = st.coverage > 0 ? `<path class="w-cov" d="${arc(c, c, R + 8, a0, a0 + (a1 - a0) * st.coverage)}"/>` : "";
      g += `<a href="#/specialty/${s.key}" class="w-seg" style="--h:${s.hue}" data-neutral="${s.neutral ? 1 : 0}">
        <title>${esc(s.name)}: ${pct(st.mastery)} mastery, ${st.seen}/${st.total} tried, accuracy ${pct(st.accuracy)}</title>
        <path class="w-track" d="${sector(c, c, r0, R, a0, a1)}"/>
        ${st.mastery > 0.004 ? `<path class="w-fill" d="${sector(c, c, r0, rf, a0, a1)}"/>` : ""}
        <path class="w-covtrack" d="${arc(c, c, R + 8, a0, a1)}"/>${cov}
        <text class="w-lab" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s.short)}</text>
        <text class="w-num" x="${lx.toFixed(1)}" y="${(ly + 15).toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle">${st.total ? pct(st.mastery) : "—"}</text>
      </a>`;
    });
    [0.25, 0.5, 0.75].forEach(f => { g = `<circle class="w-ring" cx="${c}" cy="${c}" r="${r0 + (R - r0) * f}"/>` + g; });
    return `<svg class="wheel" viewBox="0 0 ${S} ${S}" role="img" aria-label="Mastery by specialty">
      ${g}
      <circle class="w-hub" cx="${c}" cy="${c}" r="${r0 - 4}"/>
      <text class="w-hubnum" x="${c}" y="${c - 3}" text-anchor="middle" dominant-baseline="middle">${pct(overall)}</text>
      <text class="w-hublab" x="${c}" y="${c + 17}" text-anchor="middle">overall</text>
    </svg>`;
  }

  /* ------------------------------------------------------------------ views */
  const views = {};

  views.home = function () {
    const all = statsFor(QB.items);
    const ss = specStats();
    const dueN = all.due, weakN = all.weak, newN = all.total - all.seen;
    const rated = ss.filter(s => s.seen >= 5);
    const strong = rated.filter(s => s.accuracy >= 0.7).sort((a, b) => b.mastery - a.mastery).slice(0, 3);
    const focus = rated.slice().sort((a, b) => a.mastery - b.mastery || a.accuracy - b.accuracy)
      .filter(s => !strong.includes(s)).slice(0, 3);
    const days = [];
    for (let i = 13; i >= 0; i--) { const t = Date.now() - i * DAY; days.push({ k: dayKey(t), n: store.days[dayKey(t)] || 0, d: new Date(t) }); }
    const maxDay = Math.max(5, ...days.map(d => d.n));
    const hour = new Date().getHours();
    const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

    const spRow = s => `<a class="sp-row" href="#/specialty/${s.spec.key}" style="--h:${s.spec.hue}" data-neutral="${s.spec.neutral ? 1 : 0}">
        <span class="dot"></span><span class="sp-name">${esc(s.spec.name)}</span>
        <span class="sp-meta">${pct(s.accuracy)} right · ${s.seen}/${s.total} tried</span>
        <span class="bar"><i style="width:${(s.mastery * 100).toFixed(1)}%"></i></span></a>`;

    $view.innerHTML = `
    <section class="home">
      <header class="page-head">
        <p class="eyebrow">${esc(new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" }))}</p>
        <h1>${hello}.</h1>
        <p class="lede">${all.seen ? `You’ve tried ${all.seen} of ${all.total} questions. ` : `There are ${all.total} questions from your semester 1 and 2 notes, each tagged by specialty. `}${dueN ? `<strong>${plural(dueN, "question")}</strong> ${dueN === 1 ? "is" : "are"} due for review.` : all.seen ? "Nothing is due. Try something new." : "Start anywhere: the wheel fills in as you go."}</p>
      </header>

      <div class="home-grid">
        <div class="card wheel-card">
          <div class="card-head"><h2>Specialty wheel</h2><a class="link" href="#/specialties">All specialties →</a></div>
          ${wheel(ss, all.mastery)}
          <p class="hint">Each slice is a specialty. The fill shows mastery, and the thin outer arc shows how much of it you’ve tried. Click a slice to open it.</p>
        </div>

        <div class="stack">
          <div class="card start-card">
            <h2>Start a session</h2>
            <div class="quick">
              <button class="qbtn primary" data-act="quick" data-pool="smart"><b>Smart mix</b><span>Due first, then weak spots, then new</span></button>
              <button class="qbtn" data-act="quick" data-pool="due" ${dueN ? "" : "disabled"}><b>Review due</b><span>${plural(dueN, "question")}</span></button>
              <button class="qbtn" data-act="quick" data-pool="weak" ${weakN ? "" : "disabled"}><b>Needs work</b><span>${plural(weakN, "question")} wrong or partly right</span></button>
              <button class="qbtn" data-act="quick" data-pool="new" ${newN ? "" : "disabled"}><b>Something new</b><span>${newN} not tried yet</span></button>
            </div>
            <a class="link" href="#/practice">Choose specialties, units or topics →</a>
          </div>

          <div class="card stat-card">
            <div class="stats">
              <div><b>${all.seen}</b><span>tried</span></div>
              <div><b>${pct(all.accuracy)}</b><span>accuracy</span></div>
              <div><b>${streak()}</b><span>day streak</span></div>
              <div><b>${Object.keys(store.stars).length}</b><span>starred</span></div>
            </div>
            <div class="spark" aria-label="Questions answered in the last 14 days">
              ${days.map(d => `<i title="${d.d.toLocaleDateString("en-AU", { day: "numeric", month: "short" })}: ${d.n}" style="height:${Math.max(4, d.n / maxDay * 100)}%" class="${d.n ? "on" : ""}"></i>`).join("")}
            </div>
            <p class="hint">Questions answered over the last 14 days</p>
          </div>
        </div>
      </div>

      <div class="two-col">
        <div class="card">
          <h2>What you’re good at</h2>
          ${strong.length ? strong.map(spRow).join("") : `<p class="empty">Answer at least 5 questions in a specialty, with 70%+ right, and it shows up here.</p>`}
        </div>
        <div class="card">
          <h2>Where to focus</h2>
          ${focus.length ? focus.map(spRow).join("") + `<button class="btn" data-act="focus" data-keys="${focus.map(f => f.spec.key).join(" ")}">Practise these</button>` : `<p class="empty">Your weakest specialties show up here once you’ve answered a few in each.</p>`}
        </div>
      </div>
    </section>`;
  };

  /* --- practice setup --- */
  let setup = { sem: "all", specs: [], units: [], topics: [], pool: "smart", count: 15, types: "all" };
  let session = null;

  function filterItems(f) {
    return QB.items.filter(it =>
      (f.sem === "all" || String(it.sem) === String(f.sem)) &&
      (!f.specs.length || it.specs.some(s => f.specs.includes(s))) &&
      (!f.units.length || f.units.includes(it.unit)) &&
      (!f.topics.length || f.topics.includes(it.unit + "::" + it.topic)) &&
      (f.types === "all" || it.type === f.types));
  }
  function buildPool(items, pool) {
    const now = Date.now();
    if (pool === "new") return shuffle(items.filter(it => !rec(it.id)));
    if (pool === "due") return shuffle(items.filter(it => isDue(it.id, now)));
    if (pool === "weak") return shuffle(items.filter(it => status(it.id) === "weak"));
    if (pool === "starred") return shuffle(items.filter(it => store.stars[it.id]));
    if (pool === "all") return shuffle(items);
    // smart: due (weakest first) → weak not yet due → new → the rest (least recently seen first)
    const due = shuffle(items.filter(it => isDue(it.id, now))).sort((a, b) => strength(a.id) - strength(b.id));
    const weak = shuffle(items.filter(it => !isDue(it.id, now) && status(it.id) === "weak"));
    const fresh = shuffle(items.filter(it => !rec(it.id)));
    const rest = items.filter(it => rec(it.id) && !isDue(it.id, now) && status(it.id) !== "weak").sort((a, b) => rec(a.id).at - rec(b.id).at);
    return due.concat(weak, fresh, rest);
  }
  const POOLS = [
    ["smart", "Smart mix", "Due, then weak, then new"],
    ["new", "Not tried", ""],
    ["due", "Due for review", ""],
    ["weak", "Needs work", ""],
    ["starred", "Starred", ""],
    ["all", "Everything (random)", ""]
  ];

  views.practice = function (params) {
    if (params && params.spec) setup = Object.assign({}, setup, { specs: params.spec.split(",").filter(k => SPEC[k]), units: [], topics: [] });
    const f = setup;
    const units = QB.units.filter(u => f.sem === "all" || String(u.sem) === String(f.sem));
    const base = filterItems(Object.assign({}, f, { topics: [], units: [] }));
    const topicMap = new Map();
    base.forEach(it => { if (!f.units.length || f.units.includes(it.unit)) { const k = it.unit + "::" + it.topic; topicMap.set(k, (topicMap.get(k) || 0) + 1); } });
    const matched = filterItems(f);
    const poolN = buildPool(matched, f.pool).length;
    const specCount = k => filterItems(Object.assign({}, f, { specs: [k] })).length;

    $view.innerHTML = `
    <section>
      <header class="page-head"><p class="eyebrow">Practice</p><h1>Build a session</h1>
        <p class="lede">Pick any mix. Leave a group empty to include all of it.</p></header>
      ${session && !session.done ? `<div class="card resume"><span>You have a session in progress (${session.i + 1} of ${session.list.length}).</span><a class="btn primary" href="#/session">Resume</a></div>` : ""}
      <div class="card setup">
        <fieldset><legend>Semester</legend><div class="seg">
          ${[["all", "Both"], ["1", "Semester 1"], ["2", "Semester 2"]].map(([v, l]) => `<button data-act="set" data-k="sem" data-v="${v}" aria-pressed="${f.sem === v}">${l}</button>`).join("")}
        </div></fieldset>

        <fieldset><legend>Specialties <button class="mini" data-act="clear" data-k="specs">Clear</button></legend><div class="chipset">
          ${SPECS.map(s => { const n = specCount(s.key); return `<button class="chip tog" style="--h:${s.hue}" data-neutral="${s.neutral ? 1 : 0}" data-act="tog" data-k="specs" data-v="${s.key}" aria-pressed="${f.specs.includes(s.key)}" ${n ? "" : "disabled"}>${esc(s.name)} <small>${n}</small></button>`; }).join("")}
        </div></fieldset>

        <fieldset><legend>Units <button class="mini" data-act="clear" data-k="units">Clear</button></legend><div class="chipset">
          ${units.map(u => `<button class="chip tog plain" data-act="tog" data-k="units" data-v="${esc(u.name)}" aria-pressed="${f.units.includes(u.name)}">S${u.sem} · ${esc(u.name)}</button>`).join("")}
        </div></fieldset>

        <details class="topics" ${f.topics.length ? "open" : ""}><summary>Topics ${f.topics.length ? `(${f.topics.length} picked)` : `<span class="muted">(optional: ${topicMap.size} available)</span>`}</summary>
          <div class="chipset">
          ${[...topicMap.entries()].map(([k, n]) => `<button class="chip tog plain sm" data-act="tog" data-k="topics" data-v="${esc(k)}" aria-pressed="${f.topics.includes(k)}">${esc(k.split("::")[1])} <small>${n}</small></button>`).join("")}
          </div>
          ${f.topics.length ? `<button class="mini" data-act="clear" data-k="topics">Clear topics</button>` : ""}
        </details>

        <div class="row3">
          <fieldset><legend>Pool</legend><div class="seg wrap">
            ${POOLS.map(([v, l]) => `<button data-act="set" data-k="pool" data-v="${v}" aria-pressed="${f.pool === v}">${l}</button>`).join("")}
          </div></fieldset>
          <fieldset><legend>Question type</legend><div class="seg">
            ${[["all", "Both"], ["m", "Multiple choice"], ["r", "Recall"]].map(([v, l]) => `<button data-act="set" data-k="types" data-v="${v}" aria-pressed="${f.types === v}">${l}</button>`).join("")}
          </div></fieldset>
          <fieldset><legend>Length</legend><div class="seg">
            ${[10, 15, 25, 50, 0].map(v => `<button data-act="set" data-k="count" data-v="${v}" aria-pressed="${f.count === v}">${v || "All"}</button>`).join("")}
          </div></fieldset>
        </div>

        <div class="go">
          <span>${plural(matched.length, "question")} match, ${poolN} in this pool.</span>
          <button class="btn primary big" data-act="start" ${poolN ? "" : "disabled"}>Start ${Math.min(poolN, f.count || poolN) || ""} →</button>
        </div>
      </div>
    </section>`;
  };

  function startSession(list, label) {
    if (!list.length) { toast("No questions in that pool yet."); return; }
    session = { list, i: 0, answers: [], label: label || "Practice", done: false, revealed: false, picked: null, order: null };
    if (location.hash === "#/session") route(); else location.hash = "#/session";
  }

  /* --- session --- */
  views.session = function () {
    if (!session) { location.hash = "#/practice"; return; }
    if (session.done) return renderSummary();
    const it = session.list[session.i];
    if (!session.order) { session.order = it.type === "m" ? shuffle(it.options.map((_, i) => i)) : []; session.prev = rec(it.id) ? Object.assign({}, rec(it.id)) : null; }
    const prog = (session.i / session.list.length) * 100;
    const r = session.prev;
    const lastTxt = r ? `Last time: ${({ r: "right", p: "partly right", w: "wrong" })[r.last]} · tried ${plural(r.n, "time")}` : "First time seeing this one";

    let body;
    if (it.type === "m") {
      const answered = session.picked != null;
      body = `<ol class="opts" role="list">
        ${session.order.map((oi, n) => {
          let cls = "";
          if (answered) { if (oi === it.answer) cls = "correct"; else if (oi === session.picked) cls = "wrong"; else cls = "dim"; }
          return `<li><button class="opt ${cls}" data-act="pick" data-oi="${oi}" ${answered ? "disabled" : ""}><kbd>${"ABCDEF"[n]}</kbd><span>${esc(it.options[oi])}</span></button></li>`;
        }).join("")}
      </ol>
      ${answered ? `<div class="feedback ${session.picked === it.answer ? "good" : "bad"}">
          <p class="verdict">${session.picked === it.answer ? "Correct" : "Not quite"}</p>
          ${it.explain ? `<p>${esc(it.explain)}</p>` : ""}
        </div>
        <div class="actions"><button class="btn primary" data-act="next">${session.i + 1 < session.list.length ? "Next" : "Finish"} <kbd>Enter</kbd></button></div>` : `<p class="hint">Keys: A–D or 1–4 to pick.</p>`}`;
    } else {
      body = session.revealed ? `
        ${session.draft ? `<div class="mine"><p class="label">Your answer</p><p>${esc(session.draft)}</p></div>` : ""}
        <div class="model"><p class="label">Model answer</p><p>${esc(it.model)}</p></div>
        <p class="hint">How did you go? Be honest: this decides when you see it again.</p>
        <div class="grade">
          <button class="btn g-r" data-act="grade" data-res="r">Got it <kbd>1</kbd></button>
          <button class="btn g-p" data-act="grade" data-res="p">Partly <kbd>2</kbd></button>
          <button class="btn g-w" data-act="grade" data-res="w">Missed it <kbd>3</kbd></button>
        </div>` : `
        <label class="draft"><span class="label">Answer in your head, or type it here (only you see it)</span>
          <textarea id="draft" rows="4" placeholder="Type your answer…">${esc(session.draft || "")}</textarea></label>
        <div class="actions"><button class="btn primary" data-act="reveal">Show answer <kbd>Ctrl+Enter</kbd></button></div>`;
    }

    $view.innerHTML = `
    <section class="session">
      <div class="sess-top">
        <span class="muted">${esc(session.label)} · ${session.i + 1} / ${session.list.length}</span>
        <div class="progress"><i style="width:${prog}%"></i></div>
        <button class="mini" data-act="quit">End session</button>
      </div>
      <article class="card qcard">
        <div class="qmeta">
          <span class="where">S${it.sem} · ${esc(it.unit)} · ${esc(it.topic)}</span>
          <span class="qchips">${chips(it)}</span>
          ${starBtn(it.id)}
        </div>
        <h2 class="qtext">${esc(it.q)}</h2>
        <p class="qtype">${it.type === "m" ? "Multiple choice" : "Recall: self-marked"} · <span class="muted">${lastTxt}</span></p>
        ${body}
      </article>
    </section>`;
    const ta = document.getElementById("draft");
    if (ta) { ta.addEventListener("input", () => { session.draft = ta.value; }); }
    const focusEl = $view.querySelector('[data-act="next"], [data-act="grade"]');
    if (focusEl) focusEl.focus({ preventScroll: true });
  };

  function answer(res) {
    const it = session.list[session.i];
    record(it.id, res);
    session.answers.push({ id: it.id, res });
  }
  function nextQ() {
    session.i++;
    session.picked = null; session.revealed = false; session.order = null; session.draft = "";
    if (session.i >= session.list.length) session.done = true;
    views.session();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderSummary() {
    const a = session.answers;
    if (!a.length) { session = null; location.hash = "#/practice"; return; }
    const sc = a.reduce((s, x) => s + SCORE[x.res], 0) / a.length;
    const bySpec = {};
    a.forEach(x => QB.byId[x.id].specs.forEach(k => { (bySpec[k] = bySpec[k] || { n: 0, s: 0 }); bySpec[k].n++; bySpec[k].s += SCORE[x.res]; }));
    const groups = { w: [], p: [], r: [] };
    a.forEach(x => groups[x.res].push(QB.byId[x.id]));
    const redo = groups.w.concat(groups.p);
    const C = 2 * Math.PI * 52;
    const item = it => `<details class="bank-item"><summary><span class="qchips">${chips(it)}</span><span>${esc(it.q)}</span>${starBtn(it.id)}</summary>
      <div class="ans">${it.type === "m" ? `<p><b>Answer:</b> ${esc(it.options[it.answer])}</p>${it.explain ? `<p>${esc(it.explain)}</p>` : ""}` : `<p>${esc(it.model)}</p>`}</div></details>`;
    $view.innerHTML = `
    <section class="summary">
      <header class="page-head"><p class="eyebrow">${esc(session.label)} · done</p><h1>${sc >= 0.85 ? "Excellent work." : sc >= 0.65 ? "Solid session." : sc >= 0.4 ? "Good practice: the misses are where you learn." : "Tough round. Those are now queued for review."}</h1></header>
      <div class="sum-grid">
        <div class="card ring-card">
          <svg viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="52" class="r-bg"/><circle cx="60" cy="60" r="52" class="r-fg" stroke-dasharray="${(C * sc).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>
          <text x="60" y="58" text-anchor="middle" class="r-num">${pct(sc)}</text><text x="60" y="78" text-anchor="middle" class="r-lab">${a.length} answered</text></svg>
          <p><span class="pill st-strong">${groups.r.length} right</span> <span class="pill st-weak">${groups.p.length} partly</span> <span class="pill st-wrong">${groups.w.length} wrong</span></p>
        </div>
        <div class="card">
          <h2>By specialty</h2>
          ${Object.entries(bySpec).sort((x, y) => x[1].s / x[1].n - y[1].s / y[1].n).map(([k, v]) => `<div class="sp-row" style="--h:${SPEC[k].hue}" data-neutral="${SPEC[k].neutral ? 1 : 0}"><span class="dot"></span><span class="sp-name">${esc(SPEC[k].name)}</span><span class="sp-meta">${Math.round(v.s * 10) / 10}/${v.n}</span><span class="bar"><i style="width:${(v.s / v.n * 100).toFixed(0)}%"></i></span></div>`).join("")}
        </div>
      </div>
      <div class="actions center">
        ${redo.length ? `<button class="btn primary" data-act="redo">Redo the ${redo.length} I missed</button>` : ""}
        <a class="btn" href="#/practice">New session</a>
        <a class="btn ghost" href="#/">Home</a>
      </div>
      ${groups.w.length ? `<h2 class="sec">Wrong</h2>${groups.w.map(item).join("")}` : ""}
      ${groups.p.length ? `<h2 class="sec">Partly right</h2>${groups.p.map(item).join("")}` : ""}
      ${groups.r.length ? `<details class="sec-fold"><summary><h2 class="sec">Right (${groups.r.length})</h2></summary>${groups.r.map(item).join("")}</details>` : ""}
    </section>`;
    session.redo = redo;
  }

  /* --- question bank --- */
  let bankF = { text: "", sem: "all", spec: "", unit: "", st: "all" };
  views.bank = function () {
    $view.innerHTML = `
    <section>
      <header class="page-head"><p class="eyebrow">Question bank</p><h1>Every question, with answers</h1>
        <p class="lede">Search and filter, then read through or practise exactly what you’ve filtered.</p></header>
      <div class="card filters">
        <input type="search" id="bq" placeholder="Search questions and answers…" value="${esc(bankF.text)}" aria-label="Search">
        <select id="bsem" aria-label="Semester"><option value="all">Both semesters</option><option value="1">Semester 1</option><option value="2">Semester 2</option></select>
        <select id="bspec" aria-label="Specialty"><option value="">All specialties</option>${SPECS.map(s => `<option value="${s.key}">${esc(s.name)}</option>`).join("")}</select>
        <select id="bunit" aria-label="Unit"><option value="">All units</option>${QB.units.map(u => `<option value="${esc(u.name)}">S${u.sem} · ${esc(u.name)}</option>`).join("")}</select>
        <select id="bst" aria-label="Status"><option value="all">Any status</option><option value="new">Not tried</option><option value="weak">Needs work</option><option value="right">Got it</option><option value="starred">Starred</option></select>
      </div>
      <div class="bank-bar"><span id="bcount"></span><button class="btn primary" data-act="bankpractise">Practise these</button></div>
      <div id="blist"></div>
    </section>`;
    const ids = { bq: "text", bsem: "sem", bspec: "spec", bunit: "unit", bst: "st" };
    Object.entries(ids).forEach(([id, k]) => {
      const el = document.getElementById(id);
      if (el.tagName === "SELECT") el.value = bankF[k];
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { bankF[k] = el.value; renderBankList(); });
    });
    renderBankList();
  };
  function bankItems() {
    const t = bankF.text.trim().toLowerCase();
    return QB.items.filter(it => {
      if (bankF.sem !== "all" && String(it.sem) !== bankF.sem) return false;
      if (bankF.spec && !it.specs.includes(bankF.spec)) return false;
      if (bankF.unit && it.unit !== bankF.unit) return false;
      if (bankF.st === "starred" && !store.stars[it.id]) return false;
      if (bankF.st === "right" && !["right", "strong"].includes(status(it.id))) return false;
      if (["new", "weak"].includes(bankF.st) && status(it.id) !== bankF.st) return false;
      if (t) {
        const hay = (it.q + " " + it.topic + " " + (it.model || "") + " " + (it.options || []).join(" ") + " " + (it.explain || "")).toLowerCase();
        if (!t.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
  }
  function renderBankList() {
    const list = bankItems();
    document.getElementById("bcount").textContent = plural(list.length, "question");
    const shown = list.slice(0, 300);
    document.getElementById("blist").innerHTML = shown.map(it => `
      <details class="bank-item">
        <summary><span class="qchips">${chips(it)}</span><span class="bq">${esc(it.q)}<small>S${it.sem} · ${esc(it.unit)} · ${esc(it.topic)}</small></span>${statusPill(it.id)}${starBtn(it.id)}</summary>
        <div class="ans">${it.type === "m"
          ? `<ol class="opt-list">${it.options.map((o, i) => `<li class="${i === it.answer ? "is-answer" : ""}">${esc(o)}</li>`).join("")}</ol>${it.explain ? `<p>${esc(it.explain)}</p>` : ""}`
          : `<p>${esc(it.model)}</p>`}</div>
      </details>`).join("") + (list.length > shown.length ? `<p class="hint">Showing the first 300. Narrow the filters to see more.</p>` : "") +
      (!list.length ? `<p class="empty">No questions match those filters.</p>` : "");
  }

  /* --- specialties --- */
  views.specialties = function () {
    const ss = specStats();
    $view.innerHTML = `
    <section>
      <header class="page-head"><p class="eyebrow">Specialties</p><h1>Nine fields, plus the foundations</h1>
        <p class="lede">Every question is tagged with the specialty (or specialties) it belongs to, based on the nine specialist fields recognised by the Australian College of Physiotherapists. Anything that doesn’t fit one goes under <b>General &amp; Foundations</b>. Some fields barely appear in first year, so they have only a few questions for now.</p></header>
      <div class="spec-grid">
        ${ss.map(st => `
        <a class="card spec-card" href="#/specialty/${st.spec.key}" style="--h:${st.spec.hue}" data-neutral="${st.spec.neutral ? 1 : 0}">
          <span class="band"></span>
          <h2>${esc(st.spec.name)}</h2>
          <p>${esc(st.spec.blurb)}</p>
          <div class="mini-stats"><span><b>${st.total}</b> questions</span><span><b>${st.seen}</b> tried</span><span><b>${pct(st.accuracy)}</b> right</span></div>
          <span class="bar"><i style="width:${(st.mastery * 100).toFixed(1)}%"></i></span>
          <span class="m-lab">${pct(st.mastery)} mastery${st.total < 8 ? " · few first-year questions" : ""}</span>
        </a>`).join("")}
      </div>
    </section>`;
  };

  views.specialty = function (params, key) {
    const s = SPEC[key];
    if (!s) { location.hash = "#/specialties"; return; }
    const items = itemsForSpec(key);
    const st = statsFor(items);
    const topics = new Map();
    items.forEach(it => { const k = it.unit + "::" + it.topic; if (!topics.has(k)) topics.set(k, []); topics.get(k).push(it); });
    const trows = [...topics.entries()].map(([k, arr]) => Object.assign({ k, unit: k.split("::")[0], topic: k.split("::")[1] }, statsFor(arr)))
      .sort((a, b) => (!a.seen) - (!b.seen) || a.mastery - b.mastery);
    const weak = items.filter(it => status(it.id) === "weak");
    $view.innerHTML = `
    <section class="spec-page" style="--h:${s.hue}" data-neutral="${s.neutral ? 1 : 0}">
      <header class="page-head spec-head"><p class="eyebrow"><a href="#/specialties">Specialties</a> /</p><h1><span class="dot big"></span>${esc(s.name)}</h1>
        <p class="lede">${esc(s.blurb)}</p></header>
      <div class="card stat-card">
        <div class="stats">
          <div><b>${pct(st.mastery)}</b><span>mastery</span></div>
          <div><b>${st.seen}/${st.total}</b><span>tried</span></div>
          <div><b>${pct(st.accuracy)}</b><span>accuracy</span></div>
          <div><b>${st.due}</b><span>due</span></div>
        </div>
        <div class="actions">
          <button class="btn primary" data-act="specgo" data-key="${key}" data-pool="smart">Practise ${esc(s.short)}</button>
          ${weak.length ? `<button class="btn" data-act="specgo" data-key="${key}" data-pool="weak">Redo ${weak.length} weak</button>` : ""}
          <a class="btn ghost" href="#/practice?spec=${key}">More options</a>
        </div>
      </div>
      <div class="card">
        <h2>Topics: weakest first, then not tried</h2>
        <table class="ttable"><thead><tr><th>Topic</th><th>Tried</th><th>Accuracy</th><th class="wide">Mastery</th><th></th></tr></thead><tbody>
        ${trows.map(t => `<tr><td><b>${esc(t.topic)}</b><small>S${QB.units.find(u => u.name === t.unit).sem} · ${esc(t.unit)}</small></td><td>${t.seen}/${t.total}</td><td>${pct(t.accuracy)}</td>
          <td class="wide"><span class="bar"><i style="width:${(t.mastery * 100).toFixed(1)}%"></i></span></td>
          <td><button class="mini" data-act="topicgo" data-k="${esc(t.k)}" data-key="${key}">Practise</button></td></tr>`).join("")}
        </tbody></table>
      </div>
    </section>`;
  };

  /* --- settings --- */
  views.settings = function () {
    const n = Object.keys(store.q).length;
    $view.innerHTML = `
    <section>
      <header class="page-head"><p class="eyebrow">Settings</p><h1>Your data</h1>
        <p class="lede">Progress is saved in this browser only. Export it to back it up or move it to another device.</p></header>
      <div class="card settings">
        <h2>Theme</h2>
        <div class="seg">${[["auto", "Match device"], ["light", "Light"], ["dark", "Dark"]].map(([v, l]) => `<button data-act="theme" data-v="${v}" aria-pressed="${(store.settings.theme || "auto") === v}">${l}</button>`).join("")}</div>
        <h2>Backup</h2>
        <p>${plural(n, "question")} with saved progress, ${plural(Object.keys(store.stars).length, "star")}.</p>
        <div class="actions">
          <button class="btn" data-act="export">Export progress (.json)</button>
          <button class="btn" data-act="copyexport">Copy progress</button>
          <label class="btn">Import progress<input type="file" id="imp" accept="application/json,.json" hidden></label>
        </div>
        <h2>Reset</h2>
        <p>Clears every answer and your review schedule. Stars are kept.</p>
        <button class="btn danger" data-act="reset">Reset progress</button>
        <h2>About the questions</h2>
        <p>${QB.items.length} questions (${QB.items.filter(i => i.type === "m").length} multiple choice, ${QB.items.filter(i => i.type === "r").length} recall), written from the semester 1 (Foundations of Physio 1) and semester 2 study notes. Where the notes looked off, the answer explains the correction. Check anything surprising against your lecture slides.</p>
        ${QB.problems.length ? `<p class="warn">Data warnings: ${QB.problems.map(esc).join("; ")}</p>` : ""}
      </div>
    </section>`;
    document.getElementById("imp").addEventListener("change", e => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then(txt => {
        const data = JSON.parse(txt);
        if (!data || typeof data.q !== "object") throw new Error("bad");
        store = Object.assign({ q: {}, stars: {}, days: {}, settings: {} }, data);
        save(); applyTheme(); toast("Progress imported."); views.settings();
      }).catch(() => toast("That file doesn’t look like a progress export."));
    });
  };

  /* ------------------------------------------------------------------ theme */
  function applyTheme() {
    const t = store.settings.theme || "auto";
    if (t === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "star") { e.preventDefault(); e.stopPropagation(); toggleStar(b.dataset.id); return; }
    if (act === "quick") {
      const pool = b.dataset.pool;
      startSession(buildPool(QB.items, pool).slice(0, 15), ({ smart: "Smart mix", due: "Review due", weak: "Needs work", new: "Something new" })[pool]);
    }
    if (act === "focus") {
      const keys = b.dataset.keys.split(" ");
      startSession(buildPool(QB.items.filter(it => it.specs.some(s => keys.includes(s))), "smart").slice(0, 15), "Focus: " + keys.map(k => SPEC[k].short).join(", "));
    }
    if (act === "set") { const k = b.dataset.k; setup[k] = k === "count" ? Number(b.dataset.v) : b.dataset.v; if (k === "sem") { setup.units = []; setup.topics = []; } views.practice(); }
    if (act === "tog") {
      const k = b.dataset.k, v = b.dataset.v, arr = setup[k];
      setup[k] = arr.includes(v) ? arr.filter(x => x !== v) : arr.concat(v);
      if (k !== "topics") setup.topics = setup.topics.filter(t => filterItems(Object.assign({}, setup, { topics: [t] })).length);
      views.practice();
    }
    if (act === "clear") { setup[b.dataset.k] = []; if (b.dataset.k !== "topics") setup.topics = []; views.practice(); }
    if (act === "start") {
      const list = buildPool(filterItems(setup), setup.pool);
      const label = setup.specs.length ? setup.specs.map(k => SPEC[k].short).join(", ") : setup.units.length === 1 ? setup.units[0] : "Practice";
      startSession(setup.count ? list.slice(0, setup.count) : list, label);
    }
    if (act === "pick" && session && session.picked == null) {
      const oi = Number(b.dataset.oi), it = session.list[session.i];
      session.picked = oi; answer(oi === it.answer ? "r" : "w"); views.session();
    }
    if (act === "reveal") { session.revealed = true; views.session(); }
    if (act === "grade") { answer(b.dataset.res); nextQ(); }
    if (act === "next") nextQ();
    if (act === "quit") { if (session.answers.length) { session.done = true; views.session(); } else { session = null; location.hash = "#/"; } }
    if (act === "redo" && session && session.redo) startSession(shuffle(session.redo), "Redo misses");
    if (act === "bankpractise") startSession(shuffle(bankItems()).slice(0, 50), "Bank selection");
    if (act === "specgo") startSession(buildPool(itemsForSpec(b.dataset.key), b.dataset.pool).slice(0, 15), SPEC[b.dataset.key].name);
    if (act === "topicgo") {
      const [unit, topic] = b.dataset.k.split("::");
      startSession(buildPool(QB.items.filter(it => it.unit === unit && it.topic === topic), "smart"), topic);
    }
    if (act === "theme") { store.settings.theme = b.dataset.v; save(); applyTheme(); views.settings(); }
    if (act === "export") {
      const blob = new Blob([JSON.stringify(store, null, 1)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "physio-study-progress-" + dayKey(Date.now()) + ".json";
      document.body.appendChild(a); a.click(); a.remove();
    }
    if (act === "copyexport") {
      const txt = JSON.stringify(store);
      Promise.resolve().then(() => navigator.clipboard.writeText(txt)).then(() => toast("Progress copied. Paste it into a file to keep it."), () => toast("Copy was blocked by the browser."));
    }
    if (act === "reset") {
      if (b.dataset.armed !== "1") { b.dataset.armed = "1"; b.textContent = "Tap again to confirm reset"; setTimeout(() => { if (b.isConnected) { b.dataset.armed = ""; b.textContent = "Reset progress"; } }, 4000); return; }
      store.q = {}; store.days = {}; save(); toast("Progress reset."); views.settings();
    }
  });

  document.addEventListener("keydown", e => {
    if (!session || session.done || !location.hash.startsWith("#/session")) return;
    const it = session.list[session.i];
    const typing = e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT";
    if (typing) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); session.revealed = true; views.session(); }
      return;
    }
    if (it.type === "m" && session.picked == null) {
      const idx = "abcdef".indexOf(e.key.toLowerCase()) >= 0 ? "abcdef".indexOf(e.key.toLowerCase()) : "123456".indexOf(e.key);
      if (idx >= 0 && idx < session.order.length) { e.preventDefault(); const oi = session.order[idx]; session.picked = oi; answer(oi === it.answer ? "r" : "w"); views.session(); }
    } else if (it.type === "m" && e.key === "Enter") { e.preventDefault(); nextQ(); }
    else if (it.type === "r" && !session.revealed && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); session.revealed = true; views.session(); }
    else if (it.type === "r" && session.revealed && ["1", "2", "3"].includes(e.key)) { e.preventDefault(); answer(["r", "p", "w"][Number(e.key) - 1]); nextQ(); }
  });

  /* ------------------------------------------------------------------ router */
  function route() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, qs] = raw.split("?");
    const parts = path.split("/").filter(Boolean);
    const params = Object.fromEntries(new URLSearchParams(qs || ""));
    const name = parts[0] || "home";
    const fn = views[name] || views.home;
    document.querySelectorAll(".nav a").forEach(a => {
      const target = a.getAttribute("href").replace(/^#\/?/, "") || "home";
      a.classList.toggle("active", target === name || (target === "specialties" && name === "specialty") || (target === "practice" && name === "session"));
    });
    fn(params, parts[1]);
    if (name !== "session") window.scrollTo(0, 0);
    document.title = ({ home: "Today", practice: "Practice", session: "Session", bank: "Question bank", specialties: "Specialties", specialty: "Specialty", settings: "Settings" }[name] || "Today") + " · Physio Study Lab";
  }
  window.addEventListener("hashchange", route);
  applyTheme();
  document.getElementById("qcount").textContent = QB.items.length;
  route();
})();
