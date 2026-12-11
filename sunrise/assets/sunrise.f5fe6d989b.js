// Home-page hero: the service wheel ("Sunrise Token"). Progressive enhancement over the server-rendered list of
// service links in .arc-list: this places every link on a wheel (left edge on wide screens, bottom dial on phones)
// and shows the service at the apex as a queue-token card. Spin it by drag/swipe, mouse wheel, arrow keys, a click on a
// name, or the buttons. It loops. Deep link: /?s=<service-slug>. No innerHTML (Trusted Types); frames run only while moving.
(() => {
  "use strict";
  const root = document.querySelector("[data-arc-root]");
  const arc = root && root.querySelector("[data-arc]");
  const list = arc && arc.querySelector(".arc-list");
  const slot = root && root.querySelector("[data-card-slot]");
  const tpl = document.querySelector("template[data-card]");
  if (!list || !slot || !tpl) return;

  const qs = new URLSearchParams(location.search);
  const MR = document.documentElement.lang.startsWith("mr"); // Marathi page: every message below comes in both languages
  const T = (en, mr) => (MR ? mr : en);
  const langLinks = Array.from(document.querySelectorAll("a[data-lang]")); // the EN | मराठी switch follows the selected service
  const live = root.querySelector("[data-live]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const items = Array.from(list.querySelectorAll(".arc-item"));
  const links = items.map((li) => li.querySelector("a"));
  const N = items.length;
  if (!N) return;
  const S = links.map((a) => ({ ...a.dataset, href: a.getAttribute("href") }));
  // Visual spacing between rays stays at the concept's 29-ray pitch however many services there are: only the ~5 nearest
  // each side are shown (|angle| <= span), the rest wait out of view and cycle in as the wheel turns.
  const STEP = 360 / 29, RAD = Math.PI / 180;
  const SVG = "http://www.w3.org/2000/svg";
  const pad = (n) => String(n).padStart(2, "0");
  const mod = (a) => ((a % N) + N) % N;
  const wrap = (d) => d - N * Math.round(d / N); // shortest signed distance on the loop
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  root.querySelectorAll("[data-js]").forEach((n) => { n.hidden = false; });
  links.forEach((a, i) => { a.tabIndex = -1; a.dataset.i = i; });
  const icon = (name) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "ico");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `#i-${name}`);
    svg.append(use);
    return svg;
  };

  /* ---------- geometry (read from CSS custom properties on .arc) ---------- */
  let mode = "left", W = 0, H = 0, R = 0, cx = 0, cy = 0;
  let off = 0, tilt = 1, anchor = 0, span = 66, fade = .1, shrink = .025, minS = .8, stiff = 12;
  const spins = Array.from(arc.querySelectorAll(".spin")); // decorations that turn with the wheel
  const num = (cs, k, d) => { const v = parseFloat(cs.getPropertyValue(k)); return Number.isFinite(v) ? v : d; };

  let copyBoxes = [];
  const measureCopy = () => { // text boxes of the headline copy, relative to the wheel
    const base = arc.getBoundingClientRect(), out = [];
    root.querySelectorAll(".sun-copy > *").forEach((e) => {
      const rects = e.classList.contains("sun-ctas") ? Array.from(e.children, (c) => c.getBoundingClientRect()) : (() => { const g = document.createRange(); g.selectNodeContents(e); return Array.from(g.getClientRects()); })();
      rects.forEach((q) => { if (q.width) out.push({ l: q.left - base.left, r: q.right - base.left, t: q.top - base.top, b: q.bottom - base.top }); });
    });
    copyBoxes = out;
  };
  function measure() {
    measureCopy();
    const cs = getComputedStyle(arc);
    mode = cs.getPropertyValue("--arc-mode").trim() === "bottom" ? "bottom" : "left";
    W = arc.clientWidth; H = arc.clientHeight;
    if (mode === "left") {
      R = num(cs, "--arc-r", .6) * H;
      cx = num(cs, "--arc-x", .9) * W - R;
      cy = H / 2;
    } else {
      R = num(cs, "--arc-r", 1.3) * W;
      cx = W / 2;
      cy = num(cs, "--arc-y", .4) * H + R;
    }
    off = num(cs, "--arc-off", 0);
    tilt = num(cs, "--arc-tilt", 1);
    anchor = num(cs, "--arc-anchor", mode === "left" ? -1 : -.5);
    span = num(cs, "--arc-span", mode === "left" ? 80 : 50);
    fade = num(cs, "--arc-fade", .14);
    shrink = num(cs, "--arc-shrink", .04);
    minS = num(cs, "--arc-min", .6);
    stiff = num(cs, "--arc-stiff", 11);
    root.dataset.mode = mode;
    const from = mode === "left" ? 90 : 0; // where item 0 sits at rest (conic 0deg = 12 o'clock)
    arc.style.setProperty("--cx", `${cx.toFixed(1)}px`);
    arc.style.setProperty("--cy", `${cy.toFixed(1)}px`);
    arc.style.setProperty("--R", `${R.toFixed(1)}px`);
    arc.style.setProperty("--step", STEP.toFixed(4));
    arc.style.setProperty("--from", from);
    render();
  }

  /* ---------- motion: a critically damped spring from pos to target ---------- */
  const startAt = clamp(S.findIndex((s) => s.slug === qs.get("s")), 0, N - 1);
  let target = startAt, pos = reduce.matches ? startAt : startAt - 7, vel = 0, raf = 0, last = 0, drag = null;
  let current = -1;

  function render() {
    const rot = `rotate(${(-pos * STEP).toFixed(3)}deg)`;
    spins.forEach((el) => { el.style.transform = rot; });
    const r = R + off, cand = [];
    for (let i = 0; i < N; i++) {
      const b = items[i], d = wrap(i - pos), th = d * STEP, ad = Math.abs(d);
      if (Math.abs(th) > span) { b.classList.add("is-out"); b.classList.remove("is-clash"); continue; }
      b.classList.remove("is-out");
      const a = th * RAD;
      const x = mode === "left" ? cx + r * Math.cos(a) : cx + r * Math.sin(a);
      const y = mode === "left" ? cy + r * Math.sin(a) : cy - r * Math.cos(a);
      const s = Math.max(minS, 1 - shrink * ad);
      const edge = clamp((span - Math.abs(th)) / (STEP * 1.6), 0, 1);
      b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(th * tilt).toFixed(2)}deg) scale(${s.toFixed(3)}) translate(${anchor * 100}%,-50%)`;
      b.style.opacity = (Math.max(0, 1 - fade * ad) * edge).toFixed(3);
      b.classList.toggle("is-on", ad < .5);
      if (ad >= .5 && mode === "left") cand.push(b); else b.classList.remove("is-clash");
    }
    // Labels never run through the headline, lede or buttons: after placing everything, hide the few that touch them.
    if (copyBoxes.length && cand.length) {
      const base = arc.getBoundingClientRect();
      const hit = cand.map((b) => {
        const l = b.firstElementChild.getBoundingClientRect();
        return copyBoxes.some((c) => l.left - base.left - 6 < c.r && l.right - base.left + 6 > c.l && l.top - base.top - 4 < c.b && l.bottom - base.top + 4 > c.t);
      });
      cand.forEach((b, k) => b.classList.toggle("is-clash", hit[k]));
    }
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!drag) {
      if (reduce.matches) { pos = target; vel = 0; } else {
        vel += (-2 * stiff * vel - stiff * stiff * (pos - target)) * dt; // semi-implicit Euler, no overshoot
        pos += vel * dt;
        if (Math.abs(target - pos) < .0005 && Math.abs(vel) < .01) { pos = target; vel = 0; }
      }
    }
    render();
    raf = drag || pos !== target ? requestAnimationFrame(tick) : 0;
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- the token card ---------- */
  const fill = (node, f, text) => node.querySelectorAll(`[data-f="${f}"]`).forEach((n) => { n.textContent = text; });
  function buildCard(i) {
    const s = S[i];
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.cat = s.cat;
    fill(node, "no", pad(i + 1));
    fill(node, "total", pad(N));
    fill(node, "name", s.name);
    fill(node, "mr", s.mr);
    fill(node, "summary", s.sum);
    fill(node, "cat", s.catname);
    const none = !+s.docs;
    fill(node, "docCount", none ? T("Checklist on WhatsApp", "यादी WhatsApp वर") : T(`${s.docs} documents`, `${s.docs} कागदपत्रे`));
    fill(node, "docsInline", none ? T("Tell us your case and we send the list.", "तुमचे काम सांगा, आम्ही यादी पाठवू.") : s.first);
    fill(node, "sr", T(` for ${s.name}`, `: ${s.name}`));
    node.querySelectorAll('[data-f="icon"]').forEach((n) => n.replaceChildren(icon(s.icon)));
    node.querySelectorAll('[data-f="wa"]').forEach((a) => { a.href = s.wa; });
    node.querySelectorAll('[data-f="link"]').forEach((a) => { a.href = s.href; });
    return node;
  }

  // A token "prints" out of the wheel with a little bounce. dir is +1 for the next service, -1 for the previous one.
  // On the left wheel the cards travel up/down with it; on the phone dial they travel sideways.
  function anim(dir, v) {
    const from = v ? `translate(-70px, ${dir * 40}px) rotate(${-8 * dir}deg) scale(.86)` : `translate(${dir * 60}px, 70px) rotate(${6 * dir}deg) scale(.86)`;
    const to = v ? `translate(40px, ${-dir * 90}px) rotate(${10 * dir}deg) scale(.9)` : `translate(${-dir * 90}px, -30px) rotate(${-10 * dir}deg) scale(.9)`;
    return {
      in: [{ opacity: 0, transform: from }, { opacity: 1, transform: "translate(0,0) rotate(1.2deg) scale(1.015)", offset: .7 }, { opacity: 1, transform: "none" }],
      out: [{ opacity: 1, transform: "none" }, { opacity: .04, offset: .35 }, { opacity: 0, transform: to }],
      dur: [640, 360], gap: 260,
    };
  }
  function showCard(i, dir) {
    const next = buildCard(i), prev = slot.querySelector(".card-now");
    next.classList.add("card-now");
    slot.append(next);
    if (!prev) return 0;
    prev.classList.remove("card-now");
    prev.classList.add("card-gone");
    prev.inert = true;
    prev.setAttribute("aria-hidden", "true");
    const gone = slot.querySelectorAll(".card-gone");
    for (let k = 0; k < gone.length - 1; k++) gone[k].remove(); // fast spins: one leaving card at most
    if (reduce.matches) { prev.remove(); return 0; }
    const a = anim(dir, mode === "left");
    next.style.zIndex = 2;
    next.animate(a.in, { duration: a.dur[0], delay: 70, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
    prev.animate(a.out, { duration: a.dur[1], easing: "cubic-bezier(.45,0,.6,.4)", fill: "forwards" }).onfinish = () => prev.remove();
    return a.gap;
  }
  // Fast spins pass many services. Swaps are spaced out and the in-between ones skipped; the card lands on the latest.
  let shown = -1, busyUntil = 0, swapT = 0;
  function requestCard() {
    clearTimeout(swapT);
    const wait = busyUntil - performance.now();
    if (wait > 0) { swapT = setTimeout(requestCard, wait); return; }
    if (current === shown) return;
    const gap = showCard(current, Math.sign(wrap(current - shown)) || 1);
    shown = current;
    busyUntil = performance.now() + gap;
  }

  /* ---------- state ---------- */
  function settle(announce) {
    const i = mod(Math.round(target));
    if (i === current) return;
    if (current >= 0) { links[current].removeAttribute("aria-current"); links[current].tabIndex = -1; }
    links[i].setAttribute("aria-current", "true");
    links[i].tabIndex = 0;
    const first = current < 0;
    current = i;
    langLinks.forEach((a) => { a.dataset.s = S[i].slug; });
    if (first) {
      const c = buildCard(i);
      c.classList.add("card-now");
      slot.append(c);
      shown = i;
      if (!reduce.matches) c.animate(anim(1, mode === "left").in, { duration: 900, delay: 150, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
    } else requestCard();
    if (announce && live) live.textContent = T(`${S[i].name}, ${i + 1} of ${N}`, `${S[i].name}, ${N} पैकी ${i + 1}`);
  }
  function go(t, user = true) {
    target = t;
    if (user) stopAuto();
    settle(user);
    kick();
  }
  const goTo = (i, user) => go(Math.round(target) + wrap(i - mod(Math.round(target))), user);
  const step = (n, user = true) => go(Math.round(target) + n, user);

  /* ---------- input ---------- */
  list.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // modified clicks still open the service page
    e.preventDefault();
    goTo(+a.dataset.i);
  });
  list.addEventListener("keydown", (e) => {
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 5, PageUp: -5 }[e.key];
    if (k) step(k);
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(N - 1);
    else return;
    e.preventDefault();
    links[current].focus({ preventScroll: true });
  });
  root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => step(+b.dataset.step)));

  // Mouse wheel / trackpad: vertical scrolling turns the left wheel; on the phone dial only sideways does, so the page still scrolls.
  let wheelT = 0;
  arc.addEventListener("wheel", (e) => {
    if (e.ctrlKey) return;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (mode === "bottom" && !horiz) return;
    e.preventDefault();
    const px = (horiz ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? H : 1);
    stopAuto();
    target += clamp(px, -240, 240) / 110;
    settle(true);
    kick();
    clearTimeout(wheelT);
    wheelT = setTimeout(() => { target = Math.round(target); kick(); }, 140);
  }, { passive: false });

  // Drag / swipe along the wheel. Items follow the finger; on release the wheel coasts and snaps.
  let noClick = false;
  arc.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: pos, moved: false, t: e.timeStamp, lp: pos, v: 0 };
  });
  arc.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const along = mode === "left" ? dy : dx, across = mode === "left" ? dx : dy;
    if (!drag.moved) {
      if (Math.abs(along) < 6) { if (Math.abs(across) > 10) drag = null; return; }
      drag.moved = true;
      arc.setPointerCapture(e.pointerId);
      root.classList.add("is-dragging");
      stopAuto();
      vel = 0;
    }
    const perItem = (R + off) * STEP * RAD;
    pos = drag.p0 - along / perItem;
    const dt = Math.max(1, e.timeStamp - drag.t) / 1000;
    drag.v = .7 * drag.v + .3 * ((pos - drag.lp) / dt);
    drag.lp = pos; drag.t = e.timeStamp;
    target = pos;
    settle(false);
    kick();
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    root.classList.remove("is-dragging");
    if (!d.moved) return;
    noClick = true;
    setTimeout(() => { noClick = false; }, 0);
    vel = clamp(d.v, -30, 30);
    go(Math.round(pos + clamp(vel * .16, -6, 6)));
  };
  arc.addEventListener("pointerup", endDrag);
  arc.addEventListener("pointercancel", endDrag);
  arc.addEventListener("click", (e) => { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);

  // Swipe the card sideways for the next or previous service.
  let sw = null, swNoClick = false;
  slot.addEventListener("pointerdown", (e) => { if (e.button === 0) sw = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  slot.addEventListener("pointerup", (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    sw = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      step(dx < 0 ? 1 : -1);
      swNoClick = true;
      setTimeout(() => { swNoClick = false; }, 0);
    }
  });
  slot.addEventListener("pointercancel", () => { sw = null; });
  slot.addEventListener("click", (e) => { if (swNoClick) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ---------- autoplay: on until the visitor takes the wheel; pauses on hover, focus and off screen ---------- */
  const playBtns = root.querySelectorAll("[data-play]");
  const AUTO_MS = +root.dataset.interval || 3600;
  let auto = !reduce.matches, hold = 0, seen = true, autoT = 0;
  const paintPlay = () => playBtns.forEach((b) => {
    b.setAttribute("aria-pressed", String(auto));
    b.setAttribute("aria-label", auto ? T("Pause the wheel", "चाक थांबवा") : T("Play the wheel", "चाक सुरू करा"));
    b.replaceChildren(icon(auto ? "pause" : "play"));
  });
  function schedule() {
    clearTimeout(autoT);
    if (auto && !hold && seen && !document.hidden) autoT = setTimeout(() => { step(1, false); schedule(); }, AUTO_MS);
  }
  function stopAuto() { if (auto) { auto = false; clearTimeout(autoT); paintPlay(); } }
  playBtns.forEach((b) => b.addEventListener("click", () => { auto = !auto; paintPlay(); if (auto) step(1, false); schedule(); }));
  for (const zone of [arc, slot]) {
    zone.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold++; schedule(); } });
    zone.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hold = Math.max(0, hold - 1); schedule(); } });
  }
  root.addEventListener("focusin", () => { clearTimeout(autoT); });
  root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) schedule(); });
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; document.body.classList.toggle("sun-on", seen); schedule(); }, { threshold: .35 }).observe(root);
  reduce.addEventListener?.("change", () => { if (reduce.matches) stopAuto(); });

  /* ---------- go ---------- */
  new ResizeObserver(measure).observe(arc);
  measure();
  settle(false);
  paintPlay();
  root.classList.add("is-ready");
  kick();
  schedule();
})();
