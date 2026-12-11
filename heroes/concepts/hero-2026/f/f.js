/* Concept F · 3D service helix. Facts come from ../../data.js (window.MATOSHREE). DOM via createElement/textContent only.
   Perf: one transform write per frame (.rot); cards get a 3-state depth attribute only when it changes; no filters. */
(function () {
  "use strict";
  var M = window.MATOSHREE; if (!M) return;
  var B = M.brand, P = B.phones, doc = document.documentElement;
  doc.classList.add("js");

  function h(tag, a, kids) {
    var e = document.createElement(tag);
    if (a) for (var k in a) { var v = a[k]; if (v == null || v === false) continue; if (k === "class") e.className = v + (a.lang ? " keep" : ""); else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v); }
    (kids || []).forEach(function (c) { if (c == null || c === false) return; e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function bi(en, mr) { var f = document.createDocumentFragment(); f.appendChild(h("span", { lang: "en", text: en })); f.appendChild(h("span", { lang: "mr", text: mr })); return f; }
  var NS = "http://www.w3.org/2000/svg";
  var ICON = {
    call: "M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25c1.1.37 2.3.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1l-2.2 2.2z",
    chat: "M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z"
  };
  function icon(n) { var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false"); s.setAttribute("class", "ic"); var p = document.createElementNS(NS, "path"); p.setAttribute("d", ICON[n]); s.appendChild(p); return s; }
  var $ = function (id) { return document.getElementById(id); };
  var DIG = "०१२३४५६७८९";
  function mrn(n) { return String(n).replace(/\d/g, function (d) { return DIG[d]; }); }

  /* ---------- data ---------- */
  var CATS = ["cert", "citizen", "biz", "loan", "legal", "id", "other"].filter(function (k) { return M.categories[k]; });
  function initial(mr) { var c = Array.from(mr), r = c[0] || "", n = c[1]; if (n === "्" && c[2]) r += n + c[2]; else if (n && n >= "ा" && n <= "ौ") r += n; return r; }
  function fold(t) { return t.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/sh/g, "s").replace(/ph/g, "f").replace(/z/g, "j").replace(/([bcdgjkpt])h/g, "$1").replace(/([a-z])\1+/g, "$1"); }
  function norm(t) { t = String(t || "").normalize("NFC").toLowerCase().replace(/[‌‍़]/g, "").replace(/ँ/g, "ं"); return fold(t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")).replace(/\s+/g, " ").trim(); }
  var SV = {}, svc = M.services;
  svc.forEach(function (s, i) {
    s._i = i; SV[s.slug] = s;
    var aad = s.slug === "aadhaar-update-correction";
    s._en = aad ? "Aadhaar update help" : s.name; s._mr = aad ? "आधार अपडेट मदत" : (s.nameMr || s.name);
    s._a = norm(s.name + (aad ? " " + s._en : "")); s._b = norm(s.nameMr); s._k = norm(s.keywords); s._m = norm(s.summary);
    s._loan = s.category === "loan" || /loan/i.test(s.slug); s._j = -1;
  });
  var CAT_N = {}; CATS.forEach(function (k) { CAT_N[k] = svc.filter(function (s) { return s.category === k; }).length; });

  /* ---------- state ---------- */
  var S = { lang: "en", q: "", cat: "all", s: "" };
  var rmMQ = window.matchMedia("(prefers-reduced-motion: reduce)"), wideMQ = window.matchMedia("(min-width:800px)");
  var rm = rmMQ.matches, flat = rm;
  var active = [], N = 0, per = 12, step = 30, R = 400, dy = 0, closed = false, cw = 232, ch = 120;
  var p = 0, v = 0, dir = 1, mode = "idle", tw = null, raf = 0, last = 0, idleAt = 0, ctr = -1;
  var hover = false, focusIn = false, off = false, userPause = false, pushed = false, pendingFocus = false, dragged = false;
  var AUTO = 0.5;

  var stage = $("stage"), rot = $("rot"), ring = $("ring"), hr = $("hr"), panel = $("panel"), live = $("live"), input = $("q"), cap = $("cap"), resEl = $("res"), chipsEl = $("chips");
  var cards = [], liveT;
  function say(t) { clearTimeout(liveT); liveT = setTimeout(function () { live.textContent = t; }, 300); }
  function t2(en, mr) { return S.lang === "mr" ? mr : en; }

  /* ---------- url ---------- */
  function readURL() {
    var u = new URLSearchParams(location.search);
    S.q = (u.get("q") || "").slice(0, 80);
    var c = u.get("cat") || "all"; S.cat = CATS.indexOf(c) > -1 ? c : "all";
    var s = u.get("s") || ""; S.s = SV[s] ? s : "";
    S.lang = u.get("lang") === "mr" ? "mr" : "en";
  }
  function urlNow() {
    var u = new URLSearchParams();
    if (S.q) u.set("q", S.q); if (S.cat !== "all") u.set("cat", S.cat); if (S.s) u.set("s", S.s); if (S.lang === "mr") u.set("lang", "mr");
    var q = u.toString(); return location.pathname + (q ? "?" + q : "");
  }
  function sync(push) { var u = urlNow(); if (push) history.pushState({ f: 1 }, "", u); else history.replaceState(null, "", u); }

  /* ---------- whatsapp ---------- */
  function wa(ph, text) { return "https://wa.me/" + ph.whatsapp + "?text=" + encodeURIComponent(text); }
  var LOANNOTE = ["We help with loan paperwork only. We are not a bank or lender and do not approve loans.", "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही."];
  function msg(kind, s, q) {
    var mr = S.lang === "mr", en = s ? s._en : "", m = s ? s._mr : "";
    if (kind === "primary") { var x = mr ? "नमस्कार मातोश्री एंटरप्रायझेस, मला " + m + " साठी मदत हवी आहे. कृपया माझी कागदपत्रे मोफत तपासा. फोटो इथेच पाठवत आहे." : "Hello Matoshree Enterprises, I need help with " + en + ". Please check my documents for free. I'll send photos here."; if (s._loan) x += mr ? " तुम्ही फक्त कागदपत्रांसाठी मदत करता, कर्ज मंजूर करत नाही हे मला माहीत आहे." : " I understand you help with documents only, not loan approval."; return x; }
    if (kind === "list") return mr ? "नमस्कार, कृपया " + m + " साठी लागणाऱ्या कागदपत्रांची यादी पाठवा." : "Hello Matoshree Enterprises, please send me the document list for " + en + ".";
    if (kind === "fee") return mr ? "नमस्कार, " + m + " साठी एकूण शुल्क (सरकारी शुल्क + सेवा शुल्क) किती?" : "Hello Matoshree Enterprises, what is the total fee (government fee + your service charge) for " + en + "?";
    if (kind === "empty") return mr ? "नमस्कार, तुम्ही \"" + q + "\" साठी मदत करता का?" : "Hello Matoshree Enterprises, do you help with \"" + q + "\"?";
    return mr ? "नमस्कार, मला कागदपत्रांची मोफत तपासणी हवी आहे." : "Hello Matoshree Enterprises, I'd like a free document check.";
  }
  function link(cls, href, kids, ext) { return h("a", { class: cls, href: href, target: ext ? "_blank" : null, rel: ext ? "noopener" : null }, kids); }

  /* ---------- hours (no open-now claim unless confirmed) ---------- */
  function hours() {
    var H = B.hours;
    var base = { open: null, en: "Hours are being confirmed. Please call before visiting.", mr: "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.", sen: "Hours being confirmed · call first", smr: "वेळा निश्चित होत आहेत · आधी फोन करा" };
    if (!H || !H.confirmed) return base;
    try {
      var f = new Intl.DateTimeFormat("en-GB", { timeZone: H.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()), g = {};
      f.forEach(function (x) { g[x.type] = x.value; });
      var now = (+g.hour % 24) * 60 + +g.minute, i = H.week.findIndex(function (d) { return d.day === g.weekday; });
      var tm = function (x) { var a = x.split(":"), hh = +a[0]; return (hh % 12 || 12) + (+a[1] ? ":" + a[1] : "") + (hh < 12 ? " am" : " pm"); };
      var mins = function (x) { var a = x.split(":"); return +a[0] * 60 + +a[1]; };
      var d = H.week[i];
      if (d && d.open && now >= mins(d.open) && now < mins(d.close)) { var o = "Open now · closes " + tm(d.close), om = "सध्या उघडे · " + tm(d.close) + " ला बंद"; return { open: true, en: o, mr: om, sen: o, smr: om }; }
      for (var k = 0; k < 8; k++) { var n = H.week[(i + k + (k === 0 && d && d.open && now < mins(d.open) ? 0 : 1)) % 7]; if (n && n.open) { var lab = n.day.slice(0, 3), c = "Closed · opens " + lab + " " + tm(n.open), cm = "बंद · " + lab + " " + tm(n.open) + " ला उघडेल"; return { open: false, en: c, mr: cm, sen: c, smr: cm }; } }
    } catch (e) { /* fall through */ }
    return base;
  }
  function paintHours() {
    var x = hours(); if (x.open === null) return;
    document.querySelectorAll("[data-hrs]").forEach(function (e) { var s = e.hasAttribute("data-short"); e.textContent = ""; e.appendChild(bi(s ? x.sen : x.en, s ? x.smr : x.mr)); });
    document.querySelectorAll("[data-hdot]").forEach(function (e) { e.classList.remove("tbc"); });
  }

  /* ---------- search ---------- */
  function rank(q) {
    var qn = norm(q), toks = qn.split(" ").filter(Boolean), out = [];
    svc.forEach(function (s) {
      var sc = 0, a = s._a, b = s._b, k = s._k, m = s._m;
      if (a.indexOf(qn) === 0 || b.indexOf(qn) === 0) sc = 100;
      else if ((" " + a).indexOf(" " + qn) > -1 || (" " + b).indexOf(" " + qn) > -1) sc = 80;
      else if ((" " + k).indexOf(" " + qn) > -1) sc = 60;
      else if (qn.length > 1 && (a.indexOf(qn) > -1 || b.indexOf(qn) > -1)) sc = 40;
      else if (qn.length > 1 && k.indexOf(qn) > -1) sc = 30;
      else if (qn.length > 1 && m.indexOf(qn) > -1) sc = 10;
      else if (toks.length > 1 && toks.every(function (w) { return (" " + a + " " + b + " " + k + " " + m).indexOf(" " + w) > -1; })) sc = 20;
      if (sc) out.push({ s: s, sc: sc });
    });
    out.sort(function (x, y) { return y.sc - x.sc || (y.s.popular ? 1 : 0) - (x.s.popular ? 1 : 0) || x.s._i - y.s._i; });
    return out.map(function (o) { return o.s; });
  }

  /* ---------- build cards ---------- */
  function buildCards() {
    svc.forEach(function (s) {
      var c = M.categories[s.category];
      var li = h("li", { class: "card", "data-cat": s.category });
      var b = h("button", { type: "button", class: "c", tabindex: "-1", "data-slug": s.slug, "aria-expanded": "false", "aria-controls": "panel" }, [
        h("span", { class: "band", "aria-hidden": "true" }),
        h("span", { class: "top" }, [h("span", { class: "ini", lang: "mr", "aria-hidden": "true", text: initial(c.nameMr) }), h("span", { class: "en", lang: "en", text: s._en })]),
        h("span", { class: "mr", lang: "mr", text: s._mr }),
        h("span", { class: "cnt" }, s.docCount > 0 ? [bi(s.docCount + " papers to bring", mrn(s.docCount) + " कागदपत्रे") ] : [bi("List on WhatsApp", "यादी WhatsApp वर")])
      ]);
      li.appendChild(b); ring.appendChild(li); s._el = li; s._btn = b; cards.push(li);
    });
  }

  /* ---------- geometry + layout ---------- */
  function readSize() { var cs = getComputedStyle(stage); cw = parseFloat(cs.getPropertyValue("--cw")) || 232; ch = parseFloat(cs.getPropertyValue("--ch")) || 120; }
  function geom() {
    N = active.length; per = N > 12 ? 12 : Math.max(N, 6); closed = N >= 6 && N <= 12;
    step = 360 / per; R = (cw * 1.06) / (2 * Math.sin(Math.PI / per)); dy = N > per ? (ch + 12) / per : 0;
    stage.style.setProperty("--R", R.toFixed(1) + "px"); stage.style.setProperty("--stp", step.toFixed(3) + "deg"); stage.style.setProperty("--dy", dy.toFixed(3) + "px");
  }
  function setCat(cat, keepIdx) {
    S.cat = cat;
    active = svc.filter(function (s) { return cat === "all" || s.category === cat; });
    svc.forEach(function (s) { s._j = -1; s._d = -1; });
    active.forEach(function (s, i) { s._j = i; s._el.style.setProperty("--j", i); });
    svc.forEach(function (s) { var on = s._j > -1; s._el.classList.toggle("off", !on); s._btn.tabIndex = -1; if (!on) s._el.setAttribute("aria-hidden", "true"); else s._el.removeAttribute("aria-hidden"); });
    geom();
    var cur = keepIdx && SV[S.s] && SV[S.s]._j > -1 ? SV[S.s]._j : 0;
    p = cur; mode = "idle"; ctr = -1; v = 0; dir = 1;
    chipsEl.querySelectorAll(".chip").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-cat") === cat || (cat === "all" && b.getAttribute("data-cat") === "all"))); });
    orderFlat(); render(true); kick();
  }
  function orderFlat() {
    var r = S.q ? rank(S.q) : [], ri = {}; r.forEach(function (s, i) { ri[s.slug] = i; });
    svc.forEach(function (s) { s._el.style.order = s._j < 0 ? 999 : (S.q ? (ri[s.slug] != null ? ri[s.slug] : 100 + s._j) : s._j); });
  }

  /* ---------- render + loop ---------- */
  function wrap(x) { return closed ? ((x % N) + N) % N : x; }
  function cur() { var i = Math.round(p); return closed ? ((i % N) + N) % N : Math.max(0, Math.min(N - 1, i)); }
  function render(force) {
    if (flat || !N) return;
    rot.style.transform = "translate3d(0," + (-p * dy).toFixed(2) + "px," + (-R).toFixed(1) + "px) rotateY(" + (-p * step).toFixed(3) + "deg)";
    for (var i = 0; i < N; i++) {
      var s = active[i], d = (i - p) * step; d = ((d % 360) + 540) % 360 - 180; var a = d < 0 ? -d : d, b = a <= 50 ? 0 : a <= 105 ? 1 : 2;
      if (s._d !== b) { s._d = b; s._el.setAttribute("data-d", b); if (b === 2) s._btn.tabIndex = -1; }
    }
    var c = cur();
    if (c !== ctr || force) {
      if (ctr > -1 && active[ctr]) { active[ctr]._el.classList.remove("ctr"); active[ctr]._btn.tabIndex = -1; }
      ctr = c; var s2 = active[c]; s2._el.classList.add("ctr"); s2._btn.tabIndex = 0;
      cap.textContent = "";
      cap.appendChild(bi("Front: ", "समोर: ")); cap.appendChild(h("b", { text: S.lang === "mr" ? s2._mr : s2._en })); cap.appendChild(document.createTextNode(" · " + (c + 1) + " / " + N));
    }
  }
  function ease(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function tweenTo(idx, focus) {
    if (closed) { var dl = ((idx - p) % N + N * 1.5) % N - N / 2; idx = p + dl; } else idx = Math.max(0, Math.min(N - 1, idx));
    pendingFocus = !!focus;
    if (rm || flat || Math.abs(idx - p) < 0.001) { p = idx; mode = "idle"; p = wrap(p); render(); afterSettle(); return; }
    tw = { from: p, to: idx, t0: performance.now(), dur: (0.45 + 0.1 * Math.sqrt(Math.abs(idx - p))) * 1000 };
    mode = "tween"; kick();
  }
  function afterSettle() {
    if (pendingFocus && active[ctr]) { active[ctr]._btn.focus({ preventScroll: true }); }
    pendingFocus = false;
  }
  function canAuto() { return !flat && !rm && !userPause && !hover && !focusIn && !S.s && !S.q && !off && !document.hidden && performance.now() > idleAt && N > 1; }
  function tick(ts) {
    raf = 0; var dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
    if (mode === "tween") {
      var k = (ts - tw.t0) / tw.dur;
      if (k >= 1) { p = wrap(tw.to); mode = "idle"; render(); afterSettle(); } else p = tw.from + (tw.to - tw.from) * ease(k);
    } else if (mode === "inertia") {
      p += v * dt; v *= Math.exp(-3 * dt);
      if (!closed) { if (p < 0 || p > N - 1) { p = Math.max(0, Math.min(N - 1, p)); v = 0; } }
      if (Math.abs(v) < 0.8) tweenTo(Math.round(p));
    } else if (mode === "idle" && canAuto()) {
      if (closed) { p = wrap(p + AUTO * dt); }
      else { if (p >= N - 1) dir = -1; else if (p <= 0) dir = 1; var f = Math.min(1, 0.2 + Math.min(p, N - 1 - p) / 2); p = Math.max(0, Math.min(N - 1, p + dir * AUTO * dt * f)); }
    }
    render();
    if (mode !== "idle" || canAuto()) raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf && !flat) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  window.__fMeasure = function (ms, done) { var ts = [], t0 = 0; function f(t) { if (t0) ts.push(t - t0); t0 = t; if (ts.length < ms / 16) requestAnimationFrame(f); else done(ts); } requestAnimationFrame(f); };

  /* ---------- interaction ---------- */
  var drag = null, PX = 200;
  function pause(ms) { idleAt = performance.now() + ms; }
  stage.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hover = true; });
  stage.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { hover = false; kick(); } });
  stage.addEventListener("focusin", function () { focusIn = true; });
  stage.addEventListener("focusout", function () { focusIn = false; kick(); });
  stage.addEventListener("pointerdown", function (e) {
    if (flat || e.button > 0) return;
    PX = Math.max(80, 2 * R * Math.sin(Math.PI / per) * 0.8);
    drag = { x: e.clientX, p0: p, id: e.pointerId, on: false, lx: e.clientX, lt: performance.now(), v: 0 };
    mode = mode === "tween" || mode === "inertia" ? "idle" : mode; pause(5000);
  });
  stage.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x;
    if (!drag.on && Math.abs(dx) > 6) { drag.on = true; dragged = true; stage.classList.add("drag"); try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } mode = "drag"; }
    if (!drag.on) return;
    var now = performance.now(), dt = Math.max(1, now - drag.lt) / 1000, np = drag.p0 - dx / PX;
    var inst = -(e.clientX - drag.lx) / PX / dt; drag.v = drag.v * 0.6 + inst * 0.4; drag.lx = e.clientX; drag.lt = now;
    p = closed ? np : Math.max(-0.3, Math.min(N - 0.7, np)); render(); kick();
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var was = drag.on, vv = drag.v; drag = null; stage.classList.remove("drag");
    if (was) { v = Math.max(-14, Math.min(14, vv)); if (rm) tweenTo(Math.round(p)); else if (Math.abs(v) > 1) { mode = "inertia"; kick(); } else tweenTo(Math.round(p)); setTimeout(function () { dragged = false; }, 0); pause(4000); }
  }
  stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
  var wt;
  stage.addEventListener("wheel", function (e) {
    if (flat) return; var dx = e.deltaX || (e.shiftKey ? e.deltaY : 0); if (!dx) return;
    e.preventDefault(); mode = "idle"; PX = Math.max(80, 2 * R * Math.sin(Math.PI / per) * 0.8);
    p = closed ? p + dx / PX : Math.max(0, Math.min(N - 1, p + dx / PX)); render(); pause(4000);
    clearTimeout(wt); wt = setTimeout(function () { tweenTo(Math.round(p)); }, 140);
  }, { passive: false });
  stage.addEventListener("keydown", function (e) {
    if (flat) return; var d = 0;
    if (e.key === "ArrowRight") d = 1; else if (e.key === "ArrowLeft") d = -1; else if (e.key === "ArrowDown" || e.key === "PageDown") d = per; else if (e.key === "ArrowUp" || e.key === "PageUp") d = -per;
    else if (e.key === "Home") { e.preventDefault(); tweenTo(0, true); return; } else if (e.key === "End") { e.preventDefault(); tweenTo(N - 1, true); return; }
    if (!d) return; e.preventDefault(); pause(6000);
    var base = mode === "tween" ? tw.to : p; tweenTo(Math.round(base) + d, true);
  });
  new IntersectionObserver(function (en) { off = !en[0].isIntersecting; kick(); }).observe(stage);
  document.addEventListener("visibilitychange", kick);

  stage.addEventListener("click", function (e) {
    if (dragged) return;
    var b = e.target.closest ? e.target.closest(".c") : null; if (!b) return;
    openS(b.getAttribute("data-slug"), true, true);
  });
  chipsEl.addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    var c = b.getAttribute("data-cat"); if (S.s && SV[S.s] && c !== "all" && SV[S.s].category !== c) closeS(false);
    setCat(c, true); S.q = S.q; sync(false); applySearch(true);
    say(t2(active.length + " services", mrn(active.length) + " सेवा"));
  });
  input.addEventListener("input", function () { S.q = input.value.slice(0, 80); sync(false); applySearch(true); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); var r = hits(); if (r[0]) openS(r[0].slug, true, true); }
    else if (e.key === "ArrowDown") { var b = resEl.querySelector(".rb"); if (b) { e.preventDefault(); b.focus(); } }
    else if (e.key === "Escape" && S.q) { S.q = ""; input.value = ""; sync(false); applySearch(false); }
  });
  resEl.addEventListener("click", function (e) { var b = e.target.closest(".rb"); if (b) openS(b.getAttribute("data-slug"), true, true); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) { e.preventDefault(); input.focus(); }
    else if (e.key === "Escape" && S.s && !(document.activeElement === input && S.q)) closeS(true);
  });

  function hits() { var r = S.q.trim() ? rank(S.q) : []; return r.filter(function (s) { return s._j > -1; }); }
  function applySearch(spin) {
    var q = S.q.trim(), r = hits(), set = {}; r.forEach(function (s) { set[s.slug] = 1; });
    svc.forEach(function (s) { s._el.classList.toggle("miss", !!q && r.length > 0 && !set[s.slug]); s._el.classList.toggle("top-hit", !!q && r[0] === s); });
    orderFlat();
    resEl.textContent = "";
    if (q) {
      if (!r.length) {
        var qq = q.replace(/\d{6,}/g, "").trim();
        resEl.appendChild(h("div", { class: "empty" }, [h("b", null, [bi("No match in our list.", "यादीत जुळणारे नाही.")]), h("span", null, [bi("Not in our list? Ask us on WhatsApp. We'll tell you if we can help.", "यादीत नाही? WhatsApp वर विचारा. मदत करता येईल का ते सांगू.")]), link("btn wa", wa(P[0], qq ? msg("empty", null, qq) : msg("generic")), [icon("chat"), bi("Ask us on WhatsApp", "WhatsApp वर विचारा")], true)]));
        say(t2("No services found", "सेवा सापडली नाही"));
      } else {
        resEl.appendChild(h("p", { class: "res-h" }, [bi(r.length + (r.length === 1 ? " service" : " services") + ". Best match is in front:", mrn(r.length) + " सेवा. सर्वोत्तम जुळणारी समोर आहे:")]));
        var l = h("div", { class: "res-l" });
        r.slice(0, 6).forEach(function (s) { l.appendChild(h("button", { type: "button", class: "rb", "data-slug": s.slug, "data-cat": s.category }, [h("span", { lang: "en", text: s._en }), h("small", { lang: "mr", text: s._mr })])); });
        resEl.appendChild(l);
        say(t2(r.length + " services", mrn(r.length) + " सेवा"));
        if (spin && !flat) { pause(8000); tweenTo(r[0]._j); }
      }
    }
    kick();
  }

  /* ---------- detail ---------- */
  function fillPanel(s) {
    panel.textContent = ""; panel.style.setProperty("--k", "var(--c-" + s.category + ")"); panel.id = "panel"; panel.setAttribute("aria-labelledby", "p-h");
    panel.appendChild(h("div", { class: "p-top" }, [
      h("h3", { class: "p-h", id: "p-h", tabindex: "-1" }, [h("span", { lang: "en", text: s._en }), h("span", { class: "mr", lang: "mr", text: s._mr })]),
      h("button", { type: "button", class: "p-x", "data-act": "close", "aria-label": t2("Close details", "तपशील बंद करा"), text: "×" })
    ]));
    if (s.slug === "aadhaar-update-correction") panel.appendChild(h("p", { class: "p-note" }, [bi("Aadhaar update help only. We are a private centre.", "फक्त आधार अपडेट मदत. आम्ही खासगी केंद्र आहोत.")]));
    panel.appendChild(h("p", { class: "p-sum", lang: "en", text: s.summary }));
    var act = h("div", { class: "p-act" });
    act.appendChild(link("btn wa", wa(P[0], msg("primary", s)), [icon("chat"), bi("Check my documents free on WhatsApp", "WhatsApp वर कागदपत्रे मोफत तपासा")], true));
    act.appendChild(link("btn", "tel:" + P[0].e164, [icon("call"), h("span", { text: t2("Call ", "फोन ") + P[0].display })]));
    if (P[1]) act.appendChild(h("p", { class: "p-busy" }, [bi("Line busy? ", "लाईन व्यस्त? "), h("b", { text: P[1].display }), link("pill", "tel:" + P[1].e164, [bi("Call", "फोन")]), link("pill", wa(P[1], msg("primary", s)), [bi("WhatsApp", "WhatsApp")], true)]));
    panel.appendChild(act);
    var docs = h("div", { class: "p-docs" }, [h("h4", null, [bi("Bring these", "हे सोबत आणा")])]);
    if (s.docCount > 0) docs.appendChild(h("ol", null, s.documents.map(function (x) { return h("li", { text: x, lang: "en" }); })));
    else { docs.appendChild(h("p", null, [bi("We'll send you the exact document list on WhatsApp.", "आम्ही तुम्हाला कागदपत्रांची अचूक यादी WhatsApp वर पाठवू.")])); docs.appendChild(link("btn sm", wa(P[0], msg("list", s)), [icon("chat"), bi("Send me the list", "यादी पाठवा")], true)); }
    panel.appendChild(docs);
    panel.appendChild(h("p", { class: "p-fee" }, [h("b", null, [s.fee ? bi("Fee: " + s.fee + ". ", "शुल्क: " + s.fee + ". ") : bi("Fee: ask us. ", "शुल्क: विचारा. ")]), bi("Official government fee + our service charge, told before we start. ", "अधिकृत सरकारी शुल्क + आमचे सेवा शुल्क, काम सुरू करण्याआधी सांगतो. "), link("ulink", wa(P[0], msg("fee", s)), [bi("Ask the fee", "शुल्क विचारा")], true)]));
    if (s._loan) panel.appendChild(h("p", { class: "loan" }, [bi(LOANNOTE[0], LOANNOTE[1])]));

    panel.appendChild(link("ulink p-all", s.url, [bi("All details →", "सर्व तपशील →")]));
  }
  function openS(slug, push, user) {
    var s = SV[slug]; if (!s) return;
    if (s._j < 0) setCat("all", false);
    if (S.s && SV[S.s] && SV[S.s]._btn) { SV[S.s]._btn.setAttribute("aria-expanded", "false"); SV[S.s]._el.classList.remove("sel"); }
    S.s = slug; fillPanel(s); panel.hidden = false; hr.classList.add("has-panel");
    s._btn.setAttribute("aria-expanded", "true"); s._el.classList.add("sel");
    if (!flat) tweenTo(s._j);
    if (push) { sync(!pushed); pushed = true; } else sync(false);
    if (user) {
      var hd = $("p-h"); if (hd) hd.focus({ preventScroll: true });
      if (!wideMQ.matches || flat) panel.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "start" });
    }
    say(t2("Details open: " + s._en, "तपशील उघडले: " + s._mr));
  }
  function closeS(refocus) {
    var s = SV[S.s]; if (!s) return;
    s._btn.setAttribute("aria-expanded", "false"); s._el.classList.remove("sel"); S.s = ""; panel.hidden = true; hr.classList.remove("has-panel");
    if (pushed) { pushed = false; history.back(); } else sync(false);
    if (refocus) { s._btn.tabIndex = 0; s._btn.focus({ preventScroll: true }); }
    kick();
  }
  panel.addEventListener("click", function (e) { if (e.target.closest("[data-act=close]")) closeS(true); });
  window.addEventListener("popstate", function () {
    var prev = S.s; readURL(); pushed = false;
    if (!S.s && prev) { var s = SV[prev]; s._btn.setAttribute("aria-expanded", "false"); s._el.classList.remove("sel"); panel.hidden = true; hr.classList.remove("has-panel"); kick(); }
    else if (S.s) openS(S.s, false, false);
  });

  /* ---------- chrome ---------- */
  function buildChips() {
    function chip(key, en, mr, n) { chipsEl.appendChild(h("button", { type: "button", class: "chip", "data-cat": key, "aria-pressed": "false" }, [key === "all" ? null : h("i", { "aria-hidden": "true" }), bi(en, mr), h("span", { class: "cn" }, [bi("(" + n + ")", "(" + mrn(n) + ")")])])); }
    chip("all", "All", "सर्व", svc.length);
    CATS.forEach(function (k) { chip(k, M.categories[k].name, M.categories[k].nameMr, CAT_N[k]); });
  }
  function setLang(l) {
    S.lang = l; doc.lang = l; doc.setAttribute("data-lang", l);
    document.querySelectorAll(".lang button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-set") === l)); });
    input.placeholder = t2("Type a service: pan, gumasta, जात…", "सेवा लिहा: पॅन, गुमास्ता, जात…");
    document.querySelectorAll("[data-wag]").forEach(function (a) { a.href = wa(P[+a.getAttribute("data-wag")], msg("generic")); });
    if (S.s) fillPanel(SV[S.s]);
    ctr = -1; render(true);
  }
  document.querySelectorAll(".lang button").forEach(function (b) { b.addEventListener("click", function () { setLang(b.getAttribute("data-set")); sync(false); }); });
  var bPause = $("bPause"), bFlat = $("bFlat");
  function labelBtn(b, en, mr) { b.textContent = ""; b.appendChild(bi(en, mr)); }
  bPause.addEventListener("click", function () { userPause = !userPause; bPause.setAttribute("aria-pressed", String(userPause)); labelBtn(bPause, userPause ? "Play" : "Pause", userPause ? "सुरू" : "थांबवा"); kick(); });
  $("bPrev").addEventListener("click", function () { pause(6000); tweenTo(Math.round(mode === "tween" ? tw.to : p) - 1); });
  $("bNext").addEventListener("click", function () { pause(6000); tweenTo(Math.round(mode === "tween" ? tw.to : p) + 1); });
  function setFlat(on) {
    flat = on; stage.classList.toggle("flat", on); hr.classList.toggle("is-flat", on); bFlat.setAttribute("aria-pressed", String(on));
    labelBtn(bFlat, on ? "Show 3D wheel" : "Show as grid", on ? "३D चाक दाखवा" : "ग्रिड म्हणून दाखवा");
    rot.style.transform = ""; if (on) { if (raf) cancelAnimationFrame(raf); raf = 0; mode = "idle"; svc.forEach(function (s) { s._el.removeAttribute("data-d"); s._d = -1; }); cap.textContent = ""; cap.appendChild(bi("All " + N + " services, tap one.", "सर्व " + mrn(N) + " सेवा, एकावर टॅप करा.")); }
    else { readSize(); geom(); ctr = -1; render(true); kick(); }
  }
  bFlat.addEventListener("click", function () { setFlat(!flat); });
  rmMQ.addEventListener && rmMQ.addEventListener("change", function () { rm = rmMQ.matches; if (rm) setFlat(true); });
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { if (flat) return; readSize(); geom(); render(true); }, 150); });
  $("fb") && $("fb").setAttribute("hidden", "");

  /* ---------- init ---------- */
  readURL(); buildCards(); buildChips();
  stage.classList.add("nt"); readSize();
  input.value = S.q; setLang(S.lang);
  setCat(S.cat, false);
  if (flat) setFlat(true);
  if (S.s) { var s0 = SV[S.s]; if (s0._j < 0) setCat("all", false); openS(S.s, false, false); p = SV[S.s]._j; mode = "idle"; render(true); }
  if (S.q) { applySearch(false); var h0 = hits(); if (h0[0] && !S.s) { p = h0[0]._j; render(true); } }
  else applySearch(false);
  paintHours();
  var sl = $("slots");
  if (B.centreId) sl.appendChild(h("li", null, [bi("Centre ID " + B.centreId, "केंद्र क्रमांक " + B.centreId)]));
  if (B.since) sl.appendChild(h("li", null, [bi("Serving Parel since " + B.since, "परळमध्ये " + B.since + " पासून सेवेत")]));
  if (B.googleReviewUrl) sl.appendChild(h("li", null, [link("ulink", B.googleReviewUrl, [bi("Read our Google reviews", "आमचे Google रिव्ह्यू वाचा")], true)]));
  document.querySelector(".search").addEventListener("submit", function (e) { e.preventDefault(); });
  requestAnimationFrame(function () { requestAnimationFrame(function () { stage.classList.remove("nt"); }); });
  kick();
})();
