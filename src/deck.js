// Service card deck (home page). Progressive enhancement: the HTML is a scroll-snap row of card links.
// This turns it into a swipeable stack (phones) or a coverflow (wide screens), deals the cards in once,
// and flips a card to show its document list. No innerHTML (Trusted Types); no animation frames while idle.
(() => {
  "use strict";
  const root = document.querySelector("[data-deck]");
  if (!root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
  const track = $(".deck-track");
  const cards = $$(".dcard", track);
  if (cards.length < 2) return;
  const mq = (q) => window.matchMedia(q);
  const reduce = mq("(prefers-reduced-motion: reduce)");
  const wide = mq("(min-width: 880px)");
  const coarse = mq("(pointer: coarse)");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const front = (li) => $(".dcard-front", li);
  const back = (li) => $(".dcard-back", li);

  let order = cards.slice(); // base order: popular first (Shuffle changes it)
  let list = order.slice();  // the cards in the current filter
  let cur = 0, drag = null, dragged = false, timers = [];

  /* ---------- set up ---------- */
  root.classList.add("on");
  $$("[data-js]").forEach((el) => { el.hidden = false; });
  cards.forEach((li) => {
    const f = front(li), b = back(li);
    b.hidden = false;
    b.tabIndex = -1;
    b.inert = true;
    f.setAttribute("role", "button");
    f.setAttribute("aria-expanded", "false");
    f.setAttribute("aria-controls", b.id);
    f.setAttribute("aria-label", li.dataset.label || `${li.dataset.name}, ${li.dataset.docs} documents. Show the document list`);
    f.tabIndex = -1;
    li.setAttribute("aria-hidden", "true");
  });

  /* ---------- geometry: where a card sits for its distance d from the top card ---------- */
  const STACK = [ // the top card and the three peeking out behind it
    { x: 0, y: 0, r: 0, s: 1, dim: 0 },
    { x: 13, y: 15, r: 3.6, s: .955, dim: .06 },
    { x: -11, y: 27, r: -3.2, s: .91, dim: .12 },
    { x: 7, y: 37, r: 5.4, s: .865, dim: .18 },
  ];
  const cardW = () => cards[0].offsetWidth || 300;
  const spread = () => Math.min(1, Math.max(.6, (track.clientWidth / 2 - 40) / 580));
  const slot = (d) => {
    if (wide.matches) { // coverflow
      const a = Math.min(Math.abs(d), 3), sg = Math.sign(d), k = spread();
      return { x: sg * [0, 262, 448, 580][a] * k, y: [0, 6, 14, 20][a], r: 0, ry: -sg * [0, 34, 42, 48][a], s: [1, .84, .7, .6][a], o: a < 3 ? 1 : 0, z: 50 - a * 5, dim: [0, .22, .4, .55][a] };
    }
    if (d < 0) return { x: -cardW() * 1.25, y: -18, r: -16, ry: 0, s: 1, o: d === -1 ? 1 : 0, z: 60 + d, dim: 0 };
    const p = STACK[Math.min(d, 3)];
    return { x: p.x, y: p.y, r: p.r, ry: 0, s: p.s, o: d <= 3 ? 1 : 0, z: 50 - d, dim: p.dim };
  };
  const unit = () => (wide.matches ? 262 * spread() : cardW() * 1.25); // px of drag that moves one card
  const dist = (i) => { const n = list.length; let d = (((i - cur) % n) + n) % n; if (d > n / 2) d -= n; return d; };
  const mix = (A, B, t) => { const o = {}; for (const k in A) o[k] = A[k] + (B[k] - A[k]) * t; return o; };
  const put = (li, v, z) => {
    li.style.transform = `translate3d(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px,0) rotateY(${v.ry.toFixed(2)}deg) rotate(${v.r.toFixed(2)}deg) scale(${v.s.toFixed(3)})`;
    li.style.opacity = v.o.toFixed(3);
    li.style.zIndex = String(z);
    li.style.setProperty("--dim", v.dim.toFixed(3));
    li.classList.toggle("hid", v.o < .02);
  };

  // Lay the cards out; p is the drag offset in cards (-1 = dragged one card to the left).
  const place = (p = 0) => {
    list.forEach((li, i) => {
      const d = dist(i), e = d + p, a = Math.floor(e);
      put(li, mix(slot(a), slot(a + 1), e - a), slot(Math.round(e)).z);
      setTop(li, d === 0);
    });
  };

  const setTop = (li, on) => {
    if (li.classList.contains("top") === on && li.dataset.init) return;
    li.dataset.init = "1";
    li.classList.toggle("top", on);
    on ? li.removeAttribute("aria-hidden") : li.setAttribute("aria-hidden", "true");
    const fl = on && li.classList.contains("flip");
    front(li).tabIndex = on && !fl ? 0 : -1;
    back(li).inert = !fl;
  };

  /* ---------- counter ---------- */
  const nEl = $("[data-n]"), tEl = $("[data-t]"), nameEl = $("[data-now]"), bar = $(".deck-progress i");
  const update = () => {
    nEl.textContent = String(cur + 1);
    tEl.textContent = String(list.length);
    nameEl.textContent = ": " + list[cur].dataset.name;
    bar.style.transform = `scaleX(${((cur + 1) / list.length).toFixed(4)})`;
  };

  /* ---------- flip ---------- */
  // focus: "key" moves focus onto the face that is now showing; otherwise focus is only rescued if it would be lost.
  const flip = (li, on, focus) => {
    if (!li) return;
    on = on === undefined ? !li.classList.contains("flip") : on;
    if (on === li.classList.contains("flip")) return;
    const f = front(li), b = back(li), had = li.contains(document.activeElement);
    li.classList.toggle("flip", on);
    f.setAttribute("aria-expanded", String(on));
    if (on) {
      b.inert = false;
      if (focus === "key") ($(".btn-wa", b) || b).focus({ preventScroll: true });
      else if (had) b.focus({ preventScroll: true });
      f.tabIndex = -1;
      f.inert = true;
    } else {
      f.inert = false;
      f.tabIndex = li.classList.contains("top") ? 0 : -1;
      if (focus === "key" || (had && b.contains(document.activeElement))) f.focus({ preventScroll: true });
      b.inert = true;
    }
  };

  /* ---------- move ---------- */
  const go = (to, focusCard) => {
    const top = list[cur];
    const had = focusCard || (top && top.contains(document.activeElement));
    if (top) flip(top, false);
    cur = ((to % list.length) + list.length) % list.length;
    place(0);
    update();
    if (had) front(list[cur]).focus({ preventScroll: true });
  };

  /* ---------- deal: cards fly in from a pile ---------- */
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const shows = (d) => (wide.matches ? Math.abs(d) <= 2 : d >= 0 && d <= 3);
  const toPile = (animate) => {
    if (!animate) root.classList.add("drag");
    const y = track.clientHeight * .3;
    list.forEach((li, i) => {
      const d = dist(i);
      // cards that will be dealt wait in the pile; the rest wait, invisible, where they will end up
      if (shows(d)) put(li, { x: (Math.random() - .5) * 24, y: y + Math.random() * 10, r: (Math.random() - .5) * 34, ry: 0, s: .56, o: 1, dim: 0 }, 40 - Math.abs(d));
      else put(li, { ...slot(d), o: 0 }, slot(d).z);
      setTop(li, d === 0);
    });
    if (!animate) { void track.offsetWidth; root.classList.remove("drag"); }
  };
  const dealOut = () => {
    root.classList.add("dealing");
    const steps = list.map((li, i) => ({ li, d: dist(i) })).filter((x) => shows(x.d))
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || b.d - a.d); // farthest first, the top card lands last
    steps.forEach((x, k) => { x.li.style.transitionDelay = `${k * 110}ms`; });
    place(0);
    later(() => { list.forEach((li) => { li.style.transitionDelay = ""; }); root.classList.remove("dealing"); }, steps.length * 110 + 900);
    return steps.length * 110 + 700; // ms until the last card has landed
  };
  const deal = (gather) => {
    clearTimers();
    if (reduce.matches) { place(0); return; }
    if (gather) { toPile(true); later(dealOut, 380); } else { toPile(false); dealOut(); }
  };

  /* ---------- filter + shuffle ---------- */
  const chips = $$("[data-f]");
  const filter = (f) => {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.f === f)));
    flip(list[cur], false);
    const next = order.filter((li) => f === "all" || (f === "popular" ? li.dataset.pop === "1" : li.dataset.c === f));
    cards.forEach((li) => {
      const inList = next.includes(li);
      li.inert = !inList;
      if (!inList && list.includes(li)) put(li, { x: 0, y: track.clientHeight * .3, r: 0, ry: 0, s: .5, o: 0, dim: 0 }, 1);
      if (!inList) setTop(li, false);
    });
    list = next;
    cur = 0;
    update();
    deal(true);
  };
  const shuffle = () => {
    flip(list[cur], false);
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    order = [...a, ...order.filter((li) => !a.includes(li))];
    list = a;
    cur = 0;
    update();
    deal(true);
  };

  /* ---------- pointer: drag / swipe ---------- */
  track.addEventListener("dragstart", (e) => e.preventDefault());
  track.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest(".dcard-back a, .dcard-back button")) return;
    stopHint();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, v: 0, pt: e.timeStamp, on: false, raf: 0 };
  });
  track.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // a vertical scroll
      if (Math.abs(dx) < 8) return;
      drag.on = true;
      try { track.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      clearTimers();
      root.classList.remove("dealing");
      list.forEach((li) => { li.style.transitionDelay = ""; });
      root.classList.add("drag");
    }
    const dt = Math.max(1, e.timeStamp - drag.pt);
    drag.v = drag.v * .4 + ((dx - drag.dx) / dt) * .6;
    drag.dx = dx;
    drag.pt = e.timeStamp;
    if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (drag) { drag.raf = 0; place(drag.dx / unit()); } });
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.on) return;
    cancelAnimationFrame(d.raf);
    root.classList.remove("drag");
    dragged = true;
    setTimeout(() => { dragged = false; }, 0);
    const u = unit(), fling = Math.abs(d.v) > .45 ? -Math.sign(d.v) : 0;
    let step = wide.matches ? -Math.round(d.dx / u) : d.dx < -u * .2 ? 1 : d.dx > u * .2 ? -1 : 0;
    if (!step) step = fling;
    step ? go(cur + step) : place(0);
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);

  /* ---------- click: flip the top card, bring a side card forward ---------- */
  track.addEventListener("click", (e) => {
    const li = e.target.closest(".dcard");
    if (!li || !list.includes(li)) return;
    if (e.target.closest("[data-flip]")) { flip(li, false, e.detail === 0 ? "key" : ""); return; }
    if (e.target.closest(".dcard-back")) return; // WhatsApp and checklist links work as normal links
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // open the service page in a new tab
    e.preventDefault();
    if (dragged) return;
    if (li !== list[cur]) { go(list.indexOf(li)); return; }
    flip(li, true, e.detail === 0 ? "key" : "");
  });

  /* ---------- keyboard ---------- */
  root.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      go(cur + (e.key === "ArrowRight" ? 1 : -1), !!e.target.closest(".dcard"));
    } else if (e.key === "Escape" && list[cur].classList.contains("flip")) {
      e.preventDefault();
      flip(list[cur], false, "key");
    } else if (e.key === " " && e.target.classList.contains("dcard-front")) {
      e.preventDefault();
      flip(list[cur], true, "key");
    }
  });

  /* ---------- buttons ---------- */
  $(".deck-prev").addEventListener("click", () => { stopHint(); go(cur - 1); });
  $(".deck-next").addEventListener("click", () => { stopHint(); go(cur + 1); });
  $("[data-flipcur]").addEventListener("click", () => flip(list[cur]));
  $("[data-shuffle]").addEventListener("click", shuffle);
  chips.forEach((c) => c.addEventListener("click", () => filter(c.dataset.f)));

  /* ---------- one-time swipe hint (touch screens) ---------- */
  let hintT = 0;
  const stopHint = () => {
    clearTimeout(hintT);
    root.classList.remove("hinting");
    cards.forEach((li) => li.classList.remove("nudge"));
  };
  const hint = (wait) => {
    if (!coarse.matches || reduce.matches || store.get("tje-deck-hint")) return;
    hintT = setTimeout(() => {
      store.set("tje-deck-hint", "1");
      root.classList.add("hinting");
      list[cur].classList.add("nudge");
      hintT = setTimeout(stopHint, 3600);
    }, wait + 300);
  };

  /* ---------- go ---------- */
  let rz = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (!drag) place(0); }); }, { passive: true });
  wide.addEventListener("change", () => place(0));
  update();
  if ("IntersectionObserver" in window) { // phones: move the floating buttons off the cards (CSS does the rest)
    new IntersectionObserver(([en]) => document.body.classList.toggle("deck-focus", en.intersectionRatio >= .55), { threshold: [0, .55] }).observe(track);
  }
  if (!reduce.matches && "IntersectionObserver" in window) {
    toPile(false); // a small pile waits until the section scrolls into view
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      hint(dealOut());
    }, { threshold: .35 });
    io.observe(track);
  } else {
    place(0);
  }
})();
