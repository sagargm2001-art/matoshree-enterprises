// Service card deck (home page): built to assets/deck.<hash>.js and loaded on the home page only.
// Progressive enhancement: the HTML is a row of card links. This turns it into a coverflow on every screen (the front
// card in the middle, the next ones angled away on both sides; on phones they peek in at the edges), deals the cards in from a pile when the section comes into view, tilts the front card
// towards the mouse, turns a card over to show its document list, and moves on by itself every few seconds. No innerHTML (Trusted Types); styles are set
// through the CSSOM only; no animation frames while nothing moves.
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
  const wide = mq("(min-width: 1024px)");
  const coarse = mq("(pointer: coarse)");
  const fine = mq("(hover: hover) and (pointer: fine)");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const front = (li) => $(".dcard-front", li);
  const back = (li) => $(".dcard-back", li);
  const tiltOf = (li) => $(".dcard-tilt", li);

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
    f.setAttribute("aria-label", li.dataset.label);
    f.tabIndex = -1;
    li.setAttribute("aria-hidden", "true");
  });

  /* ---------- where a card sits for its distance d from the front card ---------- */
  const spread = () => Math.min(1, Math.max(.6, (track.clientWidth / 2 - 40) / 580));
  const slot = (d) => {
    // coverflow: the same on every screen; spread() packs the side cards closer on narrow ones
    const a = Math.min(Math.abs(d), 3), sg = Math.sign(d), k = spread();
    return { x: sg * [0, 262, 448, 580][a] * k, y: [0, 8, 18, 24][a], r: 0, ry: -sg * [0, 30, 40, 46][a], s: [1, .86, .72, .6][a], o: a < 3 ? 1 : 0, z: 50 - a * 5, dim: [0, .35, .6, .8][a] };
  };
  const unit = () => 262 * spread(); // px of drag that moves one card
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
    if (!on) untilt(li);
  };

  /* ---------- fit: a back shows as many documents as fit, and counts the rest ---------- */
  // The build guesses from the text length; this measures, so long Marathi lines and the A+ larger text never spill.
  const fitBacks = () => cards.forEach((li) => {
    const b = back(li), ul = $(".dc-docs", b), more = $(".dc-more", b);
    if (!ul || !more) return;
    const rows = $$("li", ul), total = Number(ul.dataset.total) || rows.length;
    const setMore = (k) => { const n = total - k; more.hidden = n <= 0; more.textContent = more.dataset.tpl.replace("{n}", String(n)); };
    let k = rows.length;
    rows.forEach((r) => { r.hidden = false; });
    setMore(k);
    while (k > 1 && b.scrollHeight > b.clientHeight + 1) { rows[--k].hidden = true; setMore(k); }
  });

  /* ---------- counter ---------- */
  const nEl = $("[data-n]"), tEl = $("[data-t]"), nameEl = $("[data-now]"), bar = $(".deck-progress i");
  const update = () => {
    nEl.textContent = String(cur + 1);
    tEl.textContent = String(list.length);
    nameEl.textContent = ": " + list[cur].dataset.name;
    bar.style.transform = `scaleX(${((cur + 1) / list.length).toFixed(4)})`;
  };

  /* ---------- hover tilt: the front card leans towards the mouse ---------- */
  const untilt = (li) => { const t = tiltOf(li); t.style.removeProperty("--tx"); t.style.removeProperty("--ty"); };
  const tiltAt = (e) => {
    if (!fine.matches || reduce.matches) return;
    const li = list[cur], r = li.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    if (Math.abs(x) > .55 || Math.abs(y) > .55) { untilt(li); return; }
    const t = tiltOf(li);
    t.style.setProperty("--ty", `${(x * 10).toFixed(2)}deg`);
    t.style.setProperty("--tx", `${(-y * 8).toFixed(2)}deg`);
  };
  track.addEventListener("pointerleave", () => untilt(list[cur]));

  /* ---------- flip ---------- */
  // focus: "key" moves focus onto the face that is now showing; otherwise focus is only rescued if it would be lost.
  const flip = (li, on, focus) => {
    if (!li) return;
    on = on === undefined ? !li.classList.contains("flip") : on;
    if (on === li.classList.contains("flip")) return;
    const f = front(li), b = back(li), had = li.contains(document.activeElement);
    li.classList.remove("lift");
    void li.offsetWidth; // restart the lift for a quick second flip
    li.classList.add("lift");
    clearTimeout(li.liftT);
    li.liftT = setTimeout(() => li.classList.remove("lift"), 750);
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
    if (reduce.matches) { root.classList.remove("swap"); void root.offsetWidth; root.classList.add("swap"); } // fade, no slide
    update();
    if (had) front(list[cur]).focus({ preventScroll: true });
  };

  /* ---------- deal: cards fly in from a pile, the farthest first ---------- */
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const shows = (d) => Math.abs(d) <= 2;
  const toPile = (animate) => {
    if (!animate) root.classList.add("drag");
    const y = track.clientHeight * .1; // low in the stage, clear of the arrows and counter below it
    list.forEach((li, i) => {
      const d = dist(i);
      // cards that will be dealt wait in the pile; the rest wait, unseen, where they will end up
      if (shows(d)) put(li, { x: (Math.random() - .5) * 28, y: y + Math.random() * 12, r: (Math.random() - .5) * 30, ry: 0, s: .58, o: 1, dim: 0 }, 40 - Math.abs(d));
      else put(li, { ...slot(d), o: 0 }, slot(d).z);
      setTop(li, d === 0);
    });
    if (!animate) { void track.offsetWidth; root.classList.remove("drag"); }
  };
  const STEP = 110;
  const dealOut = () => {
    root.classList.add("dealing");
    const steps = list.map((li, i) => ({ li, d: dist(i) })).filter((x) => shows(x.d))
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || b.d - a.d); // the front card lands last
    steps.forEach((x, k) => { x.li.style.transitionDelay = `${k * STEP}ms`; });
    place(0);
    later(() => { list.forEach((li) => { li.style.transitionDelay = ""; }); root.classList.remove("dealing"); }, steps.length * STEP + 750);
    return steps.length * STEP + 700; // ms until the last card has landed
  };
  const deal = (gather) => {
    clearTimers();
    if (reduce.matches) { place(0); return; }
    if (gather) { toPile(true); later(dealOut, 420); } else { toPile(false); dealOut(); }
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
      if (!inList && list.includes(li)) put(li, { x: 0, y: track.clientHeight * .1, r: 0, ry: 0, s: .5, o: 0, dim: 0 }, 1);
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

  /* ---------- pointer: drag / swipe (vertical swipes still scroll the page) ---------- */
  track.addEventListener("dragstart", (e) => e.preventDefault());
  track.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest(".dcard-back a, .dcard-back button")) return;
    stopHint();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, v: 0, pt: e.timeStamp, on: false, raf: 0 };
  });
  track.addEventListener("pointermove", (e) => {
    if (!drag) { if (e.pointerType === "mouse") tiltAt(e); return; }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // a vertical scroll
      if (Math.abs(dx) < 8) return;
      drag.on = true;
      try { track.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      clearTimers();
      root.classList.remove("dealing");
      list.forEach((li) => { li.style.transitionDelay = ""; });
      untilt(list[cur]);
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
    let step = -Math.round(d.dx / u);
    if (!step && !wide.matches && Math.abs(d.dx) > u * .2) step = d.dx < 0 ? 1 : -1; // a short swipe on a phone still moves one card
    if (!step) step = fling;
    step ? go(cur + step) : place(0);
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);

  /* ---------- click: turn the front card over, bring a side card forward ---------- */
  track.addEventListener("click", (e) => {
    const li = e.target.closest(".dcard");
    if (!li || !list.includes(li)) return;
    if (e.target.closest("[data-flip]")) { flip(li, false, e.detail === 0 ? "key" : ""); return; }
    if (e.target.closest(".dcard-back")) return; // the WhatsApp and checklist links work as normal links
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

  /* ---------- autoplay: the deck moves on by itself, one card every few seconds ---------- */
  // It waits while the deck is off screen or the tab is hidden, while the mouse is on the front card, keyboard focus is
  // in the deck, a finger is on it or a card is turned over; any move by hand gives a longer pause before it carries on.
  // Pause / Play stops and starts it (remembered on the device). With reduced motion it still runs, but the cards fade
  // from one to the next instead of sliding (go() → .swap, deck.css).
  // Automatic moves are not announced: the counter's live region goes quiet for them and speaks again for moves by hand.
  const AUTO = 3200, IDLE = 7000;
  const autoBtn = $("[data-auto]"), live = $(".deck-count");
  let autoT = 0, seen = false, hovered = false, paused = store.get("tje-deck-auto") === "off";
  const autoOn = () => !paused;
  const keyFocus = () => { const a = document.activeElement; return a !== autoBtn && root.contains(a) && a.matches(":focus-visible"); };
  const held = () => !seen || document.hidden || hovered || drag || keyFocus() || list[cur].classList.contains("flip")
    || root.classList.contains("dealing") || root.classList.contains("hinting");
  const schedule = (ms = AUTO) => { clearTimeout(autoT); autoT = autoOn() && seen ? setTimeout(tick, ms) : 0; };
  const tick = () => {
    if (!autoOn()) return;
    if (held()) { schedule(1000); return; }
    if (live) live.setAttribute("aria-live", "off");
    go(cur + 1);
    schedule();
  };
  const byHand = (e) => {
    if (e.target.closest && e.target.closest("[data-auto]")) return;
    if (live) live.setAttribute("aria-live", "polite");
    schedule(IDLE);
  };
  ["pointerdown", "keydown", "click"].forEach((t) => root.addEventListener(t, byHand, true));
  track.addEventListener("pointermove", (e) => { hovered = e.pointerType === "mouse" && !!e.target.closest(".dcard.top"); });
  track.addEventListener("pointerleave", () => { hovered = false; });
  const showBtn = () => {
    if (!autoBtn) return;
    autoBtn.hidden = false;
    autoBtn.toggleAttribute("data-paused", paused);
  };
  if (autoBtn) autoBtn.addEventListener("click", () => {
    paused = !paused;
    store.set("tje-deck-auto", paused ? "off" : "on");
    showBtn();
    if (live) live.setAttribute("aria-live", "polite");
    schedule(paused ? 0 : 900);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { seen = en.isIntersecting; schedule(); }, { threshold: .35 }).observe(track);
  }
  showBtn();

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
  window.addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { fitBacks(); if (!drag) place(0); }); }, { passive: true });
  fitBacks();
  if (document.fonts) document.fonts.ready.then(fitBacks); // Poppins arriving changes line breaks
  new MutationObserver(fitBacks).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); // A+ larger text
  wide.addEventListener("change", () => place(0));
  update();
  if ("IntersectionObserver" in window) { // phones: move the floating buttons off the cards (deck.css does the rest)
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
