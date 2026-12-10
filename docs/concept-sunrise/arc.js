// Service wheel for the home-page hero, shared by the four concepts.
// Every service sits on a wheel: it hugs the left edge on wide screens and rises from the bottom edge on phones.
// The service at the wheel's apex is shown as a card in front of it. Spin it with drag/swipe, the mouse wheel,
// the arrow keys, a click on any name, or the buttons. It loops, so there is no first or last.
// Each concept sets the geometry in CSS (--arc-mode, --arc-r, … on [data-arc]); this script reads it on resize.
// No innerHTML (Trusted Types safe); animation frames run only while the wheel is moving.
(() => {
  "use strict";
  const D = window.MATOSHREE;
  const root = document.querySelector("[data-arc-root]");
  if (!D || !root) return;

  const qs = new URLSearchParams(location.search);
  if (qs.has("clean") || qs.has("embed")) document.documentElement.classList.add("is-clean");

  const S = D.services, N = S.length, STEP = 360 / N, RAD = Math.PI / 180;
  const arc = root.querySelector("[data-arc]");
  const slot = root.querySelector("[data-card-slot]");
  const tpl = document.querySelector("template[data-card]");
  const live = root.querySelector("[data-live]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const SVG = "http://www.w3.org/2000/svg";
  const pad = (n) => String(n).padStart(2, "0");
  const mod = (a) => ((a % N) + N) % N;
  const wrap = (d) => d - N * Math.round(d / N); // shortest signed distance on the loop
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wa = (text) => `https://wa.me/${D.brand.whatsapp}?text=${encodeURIComponent(text)}`;

  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const icon = (name) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "ico");
    for (const [tag, attrs] of D.icons[name] || []) {
      const p = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
      svg.append(p);
    }
    return svg;
  };
  // Static markup asks for icons with <i data-icon="name"></i>.
  const paintIcons = (scope) => scope.querySelectorAll("[data-icon]").forEach((n) => {
    n.replaceChildren(icon(n.dataset.icon));
    n.removeAttribute("data-icon");
  });
  paintIcons(document);
  document.querySelectorAll("[data-tel]").forEach((a) => { a.href = `tel:${D.brand.phoneE164}`; });
  document.querySelectorAll("[data-wa]").forEach((a) => { a.href = wa(`Hello ${D.brand.name}, I need help with a document.`); });
  document.querySelectorAll("[data-phone]").forEach((n) => { n.textContent = D.brand.phoneDisplay; });
  document.querySelectorAll("[data-n-services]").forEach((n) => { n.textContent = N; });

  /* ---------- the wheel ---------- */
  const list = make("div", "arc-list");
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Our services");
  slot.id ||= "svc-panel";
  const items = S.map((s, i) => {
    const b = make("button", "arc-item");
    b.type = "button";
    b.id = `svc-tab-${i}`;
    b.tabIndex = -1;
    b.dataset.i = i;
    b.dataset.cat = s.cat;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", "false");
    b.setAttribute("aria-controls", slot.id);
    b.setAttribute("aria-label", s.name);
    const mr = make("span", "arc-mr", s.mr);
    mr.lang = "mr";
    b.append(make("span", "arc-no", pad(i + 1)), make("span", "arc-name", s.label), make("span", "arc-short", s.short), mr);
    list.append(b);
    return b;
  });
  arc.append(list);

  // Category bands on the ring: services are grouped by category, so each category is one arc of the ring.
  const runs = [];
  S.forEach((s, i) => { if (!runs.length || runs.at(-1).cat !== s.cat) runs.push({ cat: s.cat, a: i, b: i }); else runs.at(-1).b = i; });
  const firstOf = Object.fromEntries(runs.map((r) => [r.cat, r.a]));

  let mode = "left", W = 0, H = 0, R = 0, cx = 0, cy = 0;
  let off = 0, tilt = 1, anchor = -1, span = 80, fade = .14, shrink = .04, minS = .6, stiff = 11, focus = 1;
  const spins = arc.querySelectorAll(".spin"); // decorations that turn with the wheel
  const num = (cs, k, d) => { const v = parseFloat(cs.getPropertyValue(k)); return Number.isFinite(v) ? v : d; };

  function measure() {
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
    focus = Math.max(1, num(cs, "--arc-focus", 1)); // the name at the tip is this much bigger than the rest
    root.dataset.mode = mode;
    list.setAttribute("aria-orientation", mode === "left" ? "vertical" : "horizontal");
    const from = mode === "left" ? 90 : 0; // where item 0 sits when the wheel is at rest (conic 0deg = 12 o'clock)
    arc.style.setProperty("--cx", `${cx.toFixed(1)}px`);
    arc.style.setProperty("--cy", `${cy.toFixed(1)}px`);
    arc.style.setProperty("--R", `${R.toFixed(1)}px`);
    arc.style.setProperty("--step", STEP.toFixed(4));
    arc.style.setProperty("--from", from);
    arc.style.setProperty("--seg", `conic-gradient(from ${(from - STEP / 2).toFixed(3)}deg, ${runs
      .map((r) => `var(--c-${r.cat}) ${(r.a * STEP).toFixed(3)}deg ${((r.b + 1) * STEP - .6).toFixed(3)}deg, transparent 0 ${((r.b + 1) * STEP).toFixed(3)}deg`)
      .join(", ")})`);
    render();
  }

  /* ---------- motion: a critically damped spring from pos to target ---------- */
  const start = clamp(S.findIndex((s) => s.slug === qs.get("s")), 0, N - 1);
  let target = start, pos = reduce.matches ? start : start - 7, vel = 0, raf = 0, last = 0, drag = null;
  let current = -1;

  function render() {
    // Turning decorations get their transform directly (no inherited custom property), so only they restyle.
    const rot = `rotate(${(-pos * STEP).toFixed(3)}deg)`;
    spins.forEach((el) => { el.style.transform = rot; });
    const r = R + off, base = 1 / focus;
    for (let i = 0; i < N; i++) {
      const b = items[i], d = wrap(i - pos), th = d * STEP, ad = Math.abs(d);
      if (Math.abs(th) > span) { b.classList.add("is-out"); continue; }
      b.classList.remove("is-out");
      const a = th * RAD;
      const x = mode === "left" ? cx + r * Math.cos(a) : cx + r * Math.sin(a);
      const y = mode === "left" ? cy + r * Math.sin(a) : cy - r * Math.cos(a);
      // Names grow smoothly as they reach the tip (no font-size change, so no relayout and no jump).
      // They are laid out at full size and only ever scaled down, so the text stays sharp.
      const near = clamp(1 - ad, 0, 1), f = near * near * (3 - 2 * near);
      const s = Math.max(minS, 1 - shrink * ad) * (base + (1 - base) * f);
      const edge = clamp((span - Math.abs(th)) / (STEP * 1.6), 0, 1);
      b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(th * tilt).toFixed(2)}deg) scale(${s.toFixed(3)}) translate(${anchor * 100}%,-50%)`;
      b.style.opacity = (Math.max(0, 1 - fade * ad) * edge).toFixed(3);
      b.style.setProperty("--ad", Math.min(ad, 8).toFixed(2));
      b.classList.toggle("is-on", ad < .5);
    }
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!drag) {
      if (reduce.matches) { pos = target; vel = 0; } else {
        // semi-implicit Euler, critically damped: smooth start, no overshoot
        vel += (-2 * stiff * vel - stiff * stiff * (pos - target)) * dt;
        pos += vel * dt;
        if (Math.abs(target - pos) < .0005 && Math.abs(vel) < .01) { pos = target; vel = 0; }
      }
    }
    render();
    raf = drag || pos !== target ? requestAnimationFrame(tick) : 0;
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- the card in front of the wheel ---------- */
  const fill = (node, f, text) => node.querySelectorAll(`[data-f="${f}"]`).forEach((n) => { n.textContent = text; });
  function buildCard(i) {
    const s = S[i], c = D.categories[s.cat];
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.cat = s.cat;
    node.classList.toggle("is-popular", s.popular);
    fill(node, "no", pad(i + 1));
    fill(node, "total", pad(N));
    fill(node, "name", s.name);
    fill(node, "mr", s.mr);
    fill(node, "summary", s.summary);
    fill(node, "cat", c.name);
    fill(node, "catMr", c.mr);
    fill(node, "docCount", `${s.docs.length} documents`);
    fill(node, "fee", s.fee || "Ask us");
    fill(node, "time", s.time || "Varies");
    fill(node, "docsInline", s.docs.slice(0, 3).join(" · "));
    node.querySelectorAll('[data-f="docs"]').forEach((ul) => {
      const n = +ul.dataset.n || 3;
      s.docs.slice(0, n).forEach((t) => {
        const li = make("li");
        if (ul.dataset.check != null) li.append(make("span", "tick"));
        li.append(make("span", "t", t));
        ul.append(li);
      });
      const more = s.docs.length - n;
      node.querySelectorAll('[data-f="more"]').forEach((m) => { m.textContent = more > 0 ? `+ ${more} more` : ""; m.hidden = more <= 0; });
    });
    node.querySelectorAll('[data-f="icon"]').forEach((n) => n.replaceChildren(icon(D.catIcon[s.cat])));
    node.querySelectorAll('[data-f="sr"]').forEach((n) => { n.textContent = ` for ${s.name}`; });
    node.querySelectorAll('[data-f="wa"]').forEach((a) => { a.href = wa(`Hello ${D.brand.name}, I need help with ${s.name}.`); });
    node.querySelectorAll('[data-f="link"]').forEach((a) => { a.href = `${D.brand.servicesBase}${s.slug}`; });
    paintIcons(node);
    return node;
  }

  // Card swaps, per concept (data-anim on the root). dir is +1 for the next service, -1 for the previous one.
  // On the left wheel the cards travel up/down with it; on the phone dial they travel sideways.
  const ANIM = {
    glass(dir, v) {
      const t = (k) => (v ? `translate(-34px, ${dir * k}px)` : `translate(${dir * k}px, 0)`);
      return {
        in: [{ opacity: 0, transform: `${t(70)} scale(.9)`, filter: "blur(12px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
        out: [{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: .04, offset: .35 }, { opacity: 0, transform: `${t(-60)} scale(1.04)`, filter: "blur(10px)" }],
        dur: [620, 380], gap: 240,
      };
    },
    paper(dir, v) {
      // Next: the top sheet is lifted off the pile, slowly at first, and only fades once it is well clear;
      // the next sheet is already underneath and settles up into place. Previous: the same, in reverse.
      const away = v ? "translate(9%, -32%) rotate(7deg)" : "translate(-72%, -6%) rotate(-6deg)";
      const under = "translateY(9px) scale(.972)";
      return dir > 0
        ? {
          in: [{ transform: under, opacity: .55 }, { transform: "none", opacity: 1 }],
          out: [{ transform: "none", opacity: 1 }, { opacity: 1, offset: .55 }, { transform: away, opacity: 0 }],
          dur: [680, 780], delay: 140, top: "out", gap: 380,
          inEase: "cubic-bezier(.22,.61,.36,1)", outEase: "cubic-bezier(.6,.04,.3,1)",
        }
        : {
          in: [{ transform: away, opacity: 0 }, { opacity: 1, offset: .4 }, { transform: "none", opacity: 1 }],
          out: [{ transform: "none", opacity: 1 }, { transform: under, opacity: 0 }],
          dur: [760, 620], delay: 0, top: "in", gap: 380,
          inEase: "cubic-bezier(.2,.7,.25,1)", outEase: "cubic-bezier(.4,0,.6,1)",
        };
    },
    ticket(dir, v) { // a token "prints" out of the wheel with a little bounce
      const from = v ? `translate(-70px, ${dir * 40}px) rotate(${-8 * dir}deg) scale(.86)` : `translate(${dir * 60}px, 70px) rotate(${6 * dir}deg) scale(.86)`;
      const to = v ? `translate(40px, ${-dir * 90}px) rotate(${10 * dir}deg) scale(.9)` : `translate(${-dir * 90}px, -30px) rotate(${-10 * dir}deg) scale(.9)`;
      return {
        in: [{ opacity: 0, transform: from }, { opacity: 1, transform: "translate(0,0) rotate(1.2deg) scale(1.015)", offset: .7 }, { opacity: 1, transform: "none" }],
        out: [{ opacity: 1, transform: "none" }, { opacity: .04, offset: .35 }, { opacity: 0, transform: to }],
        dur: [640, 360], gap: 260,
      };
    },
    rolodex(dir, v) { // cards flip over the wheel's axis, like a rotary card index
      const r = (deg) => (v ? `rotateX(${deg}deg)` : `rotateY(${-deg}deg)`);
      const sh = (k) => (v ? `translateY(${k}px)` : `translateX(${k}px)`);
      return {
        in: [{ opacity: 0, transform: `${sh(dir * 60)} ${r(-dir * 72)}` }, { opacity: 1, transform: "none" }],
        out: [{ opacity: 1, transform: "none" }, { opacity: .04, offset: .35 }, { opacity: 0, transform: `${sh(-dir * 60)} ${r(dir * 72)}` }],
        dur: [600, 420], gap: 260,
      };
    },
  };
  const animName = ANIM[root.dataset.anim] ? root.dataset.anim : "glass";

  function showCard(i, dir) {
    const next = buildCard(i), prev = slot.querySelector(".card-now");
    next.classList.add("card-now");
    slot.append(next);
    slot.setAttribute("aria-labelledby", items[i].id);
    if (!prev) return;
    prev.classList.remove("card-now");
    prev.classList.add("card-gone");
    prev.inert = true;
    prev.setAttribute("aria-hidden", "true");
    const gone = slot.querySelectorAll(".card-gone");
    for (let k = 0; k < gone.length - 1; k++) gone[k].remove(); // fast spins: keep one leaving card at most
    if (reduce.matches) {
      prev.remove();
      next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
      return;
    }
    const a = ANIM[animName](dir, mode === "left");
    prev.style.zIndex = a.top === "out" ? 3 : 1;
    next.style.zIndex = a.top === "in" ? 3 : 2;
    next.animate(a.in, { duration: a.dur[0], delay: a.delay ?? 70, easing: a.inEase || "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
    prev.animate(a.out, { duration: a.dur[1], easing: a.outEase || "cubic-bezier(.45,0,.6,.4)", fill: "forwards" }).onfinish = () => prev.remove();
    return a.gap || 260;
  }

  // Fast spins pass many services in a row. Swaps are spaced out and the in-between ones skipped,
  // so the card never stutters through a stack of half-finished animations; it lands on the latest one.
  let shown = -1, busyUntil = 0, swapT = 0;
  function requestCard() {
    clearTimeout(swapT);
    const wait = busyUntil - performance.now();
    if (wait > 0) { swapT = setTimeout(requestCard, wait); return; }
    if (current === shown) return;
    const gap = showCard(current, Math.sign(wrap(current - shown)) || 1) || 0;
    shown = current;
    busyUntil = performance.now() + (reduce.matches ? 0 : gap);
  }

  /* ---------- state ---------- */
  const counts = root.querySelectorAll("[data-count]"), cats = root.querySelectorAll("[data-cat-now]");
  const jumps = root.querySelectorAll("[data-jump]");
  function settle(announce) {
    const i = mod(Math.round(target));
    if (i === current) return;
    items[current]?.setAttribute("aria-selected", "false");
    if (items[current]) items[current].tabIndex = -1;
    items[i].setAttribute("aria-selected", "true");
    items[i].tabIndex = 0;
    const first = current < 0;
    current = i;
    if (first) {
      const c = buildCard(i);
      c.classList.add("card-now");
      slot.append(c);
      slot.setAttribute("aria-labelledby", items[i].id);
      shown = i;
      if (!reduce.matches) c.animate(ANIM[animName](1, mode === "left").in, { duration: 900, delay: 150, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
    } else requestCard();
    root.style.setProperty("--progress", ((i + 1) / N).toFixed(4));
    root.dataset.cat = S[i].cat;
    counts.forEach((n) => { n.textContent = pad(i + 1); });
    cats.forEach((n) => { n.textContent = D.categories[S[i].cat].name; });
    jumps.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.jump === S[i].cat)));
    if (announce && live) live.textContent = `${S[i].name}, ${i + 1} of ${N}`;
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
    const b = e.target.closest(".arc-item");
    if (b) goTo(+b.dataset.i);
  });
  list.addEventListener("keydown", (e) => {
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 5, PageUp: -5 }[e.key];
    if (k) step(k);
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(N - 1);
    else return;
    e.preventDefault();
    items[current].focus({ preventScroll: true });
  });
  root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => step(+b.dataset.step)));
  jumps.forEach((b) => {
    b.querySelectorAll("[data-n]").forEach((n) => { n.textContent = S.filter((s) => s.cat === b.dataset.jump).length; });
    b.addEventListener("click", () => goTo(firstOf[b.dataset.jump] ?? 0));
  });

  // Mouse wheel / trackpad. On the left wheel vertical scrolling turns it; on the phone dial only sideways does,
  // so the page still scrolls normally there.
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

  // Card tilt and light follow the mouse (mouse only; concepts opt in with CSS that reads --mx/--my).
  slot.addEventListener("pointermove", (e) => {
    if (!fine.matches || reduce.matches) return;
    const r = slot.getBoundingClientRect();
    slot.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    slot.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  });
  slot.addEventListener("pointerleave", () => { slot.style.setProperty("--mx", 0); slot.style.setProperty("--my", 0); });

  /* ---------- autoplay: on until the visitor takes the wheel; pauses on hover, focus and off screen ---------- */
  const playBtns = root.querySelectorAll("[data-play]");
  const AUTO_MS = +root.dataset.interval || 3600;
  let auto = !reduce.matches && root.dataset.autoplay !== "off", hold = 0, seen = true, autoT = 0;
  const paintPlay = () => playBtns.forEach((b) => {
    b.setAttribute("aria-pressed", String(auto));
    b.setAttribute("aria-label", auto ? "Pause the wheel" : "Play the wheel");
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
  root.addEventListener("focusin", () => { root.classList.add("has-focus"); clearTimeout(autoT); });
  root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) { root.classList.remove("has-focus"); schedule(); } });
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; schedule(); }, { threshold: .35 }).observe(root);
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
