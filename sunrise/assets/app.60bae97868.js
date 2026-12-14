// Matoshree Enterprises — progressive enhancement only. Every page works without this file.
// No innerHTML / eval anywhere, so the site can run under a strict CSP with Trusted Types.
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();
  const matches = (hay, q) => norm(q).split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
  const site = JSON.parse(($("#site-data") || {}).textContent || "{}");
  // The Marathi pages (/mr/…) have <html lang="mr-IN">; every message below comes in both languages.
  const MR = document.documentElement.lang.startsWith("mr");
  const T = (en, mr) => (MR ? mr : en);

  /* ---------- language switch: keep the query (?s=, ?q=) and #hash when moving to the other language ---------- */
  $$("a[data-lang]").forEach((a) => {
    const base = a.getAttribute("href").split(/[?#]/)[0];
    const sync = () => {
      const q = new URLSearchParams(location.search);
      if (a.dataset.s) q.set("s", a.dataset.s); // the home wheel: open the same service in the other language
      const qs = q.toString();
      a.href = base + (qs ? "?" + qs : "") + location.hash;
    };
    sync();
    window.addEventListener("hashchange", sync);
    ["click", "pointerdown", "focus", "mouseenter"].forEach((ev) => a.addEventListener(ev, sync));
  });

  /* ---------- larger text ---------- */
  const big = $("#textsize");
  const applyBig = (on) => {
    document.documentElement.classList.toggle("lg", on);
    if (big) big.setAttribute("aria-pressed", String(on));
  };
  applyBig(store.get("tje-lg") === "1");
  big && big.addEventListener("click", () => {
    const on = !document.documentElement.classList.contains("lg");
    applyBig(on);
    store.set("tje-lg", on ? "1" : "0");
  });

  /* ---------- open / closed (India time) ---------- */
  const week = site.hours || [];
  if (week.length) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const today = parts.weekday;
    const onDay = { Monday: "सोमवारी", Tuesday: "मंगळवारी", Wednesday: "बुधवारी", Thursday: "गुरुवारी", Friday: "शुक्रवारी", Saturday: "शनिवारी", Sunday: "रविवारी" };
    const mins = (+parts.hour) * 60 + (+parts.minute);
    const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const nice = (t) => {
      const [h, m] = t.split(":").map(Number);
      const hh = ((h + 11) % 12) + 1;
      const n = hh + (m ? ":" + String(m).padStart(2, "0") : "");
      return T(n + (h < 12 ? " am" : " pm"), (h < 12 ? "सकाळी " : h < 16 ? "दुपारी " : h < 20 ? "सायंकाळी " : "रात्री ") + n);
    };
    const idx = week.findIndex((d) => d.day === today);
    const d = week[idx];
    let open = false, text;
    if (d && d.open && mins >= toMin(d.open) && mins < toMin(d.close)) {
      open = true;
      text = T("Open now · closes " + nice(d.close), "आता उघडे · " + nice(d.close) + " वाजता बंद होईल");
    } else if (d && d.open && mins < toMin(d.open)) {
      text = T("Closed now · opens today at " + nice(d.open), "आता बंद · आज " + nice(d.open) + " वाजता उघडेल");
    } else {
      for (let i = 1; i <= 7; i++) {
        const n = week[(idx + i) % 7];
        if (n.open) { text = T("Closed now · opens " + (i === 1 ? "tomorrow" : n.day) + " at " + nice(n.open), "आता बंद · " + (i === 1 ? "उद्या" : onDay[n.day]) + " " + nice(n.open) + " वाजता उघडेल"); break; }
      }
    }
    $$("[data-status]").forEach((el) => {
      el.dataset.open = String(open);
      const span = $("span", el);
      if (span && text) span.textContent = text;
    });
    $$(".hours tr[data-day]").forEach((tr) => tr.classList.toggle("today", tr.dataset.day === today));
  }

  /* ---------- hero finder ---------- */
  const fq = $("#finder-q");
  if (fq) {
    const items = $$("#finder-results li");
    const none = $("#finder-none");
    const run = () => {
      const q = fq.value;
      let shown = 0;
      items.forEach((li) => {
        const ok = q.trim() ? matches(li.dataset.k, q) && shown < 8 : li.dataset.pop === "1" && shown < 6;
        li.hidden = !ok;
        if (ok) shown++;
      });
      if (none) none.hidden = shown > 0;
    };
    fq.addEventListener("input", run);
    fq.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const first = items.find((li) => !li.hidden);
        if (first) { e.preventDefault(); location.href = $("a", first).href; }
      }
    });
    $$("[data-fill]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); fq.value = a.dataset.fill; run(); fq.focus();
    }));
    run();
  }

  /* ---------- service desk: category tabs (+ search on /services) ---------- */
  $$("[data-desk]").forEach((desk) => {
    const tablist = $('[role="tablist"]', desk);
    const tabs = $$('[role="tab"]', desk);
    const panels = $$("[data-panel]", desk);
    if (!tablist || !tabs.length) return;
    tablist.hidden = false;
    desk.classList.add("tabbed");
    panels.forEach((p) => {
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", "tab-" + p.dataset.panel);
      p.tabIndex = 0;
    });
    let current = 0;
    const show = (i, user) => {
      current = i;
      tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== i; });
      if (user) {
        panels[i].classList.remove("enter");
        requestAnimationFrame(() => panels[i].classList.add("enter"));
      }
    };
    tabs.forEach((t, i) => t.addEventListener("click", () => show(i, true)));
    tablist.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      let n = null;
      if (step) n = (current + step + tabs.length) % tabs.length;
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); show(n, true); tabs[n].focus(); }
    });
    show(0, false);

    const q = $("[data-q]", desk);
    if (!q) return;
    const count = $("[data-count]", desk);
    const empty = $("[data-empty]", desk);
    const total = $$("[data-svc]", desk).filter((r) => r.closest("[data-panel]").dataset.panel !== "popular").length;
    const run = () => {
      const term = q.value.trim();
      desk.classList.toggle("searching", !!term);
      if (!term) {
        $$("[data-svc]", desk).forEach((r) => { r.hidden = false; });
        show(current, false);
        if (count) count.textContent = T(`All ${total} services`, `सर्व ${total} सेवा`);
        if (empty) empty.classList.remove("show");
        return;
      }
      let n = 0;
      panels.forEach((p) => {
        if (p.dataset.panel === "popular") { p.hidden = true; return; } // avoid duplicates in results
        let m = 0;
        $$("[data-svc]", p).forEach((r) => { const ok = matches(r.dataset.k, term); r.hidden = !ok; if (ok) m++; });
        p.hidden = m === 0;
        n += m;
      });
      if (count) count.textContent = n ? T(`${n} matching service${n > 1 ? "s" : ""}`, `${n} सेवा जुळल्या`) : "";
      if (empty) empty.classList.toggle("show", n === 0);
    };
    q.addEventListener("input", run);
    const pre = new URLSearchParams(location.search).get("q");
    if (pre) q.value = pre;
    run();
  });

  /* ---------- enquiry form → WhatsApp ---------- */
  $$("[data-enquiry]").forEach((form) => {
    const msg = $("[data-form-msg]", form);
    const setErr = (el, text) => {
      el.setAttribute("aria-invalid", text ? "true" : "false");
      const e = $("#" + el.getAttribute("aria-describedby").split(" ")[0]);
      if (e) e.textContent = text || "";
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.elements.namedItem("name");
      const phone = form.elements.namedItem("phone");
      const service = form.elements.namedItem("service");
      const note = form.elements.namedItem("text");
      const digits = phone.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
      let bad = null;
      setErr(name, name.value.trim() ? "" : T("Please enter your name.", "कृपया तुमचे नाव लिहा."));
      if (!name.value.trim()) bad = bad || name;
      const okPhone = /^[6-9]\d{9}$/.test(digits);
      setErr(phone, okPhone ? "" : T("Enter a 10-digit mobile number.", "10 अंकी मोबाइल क्रमांक लिहा."));
      if (!okPhone) bad = bad || phone;
      if (bad) { bad.focus(); return; }
      const text = [
        T(`Hello ${site.name}, I need help with: ${service && service.value ? service.value : "a service"}.`, `नमस्कार ${site.name}, मला यासाठी मदत हवी आहे: ${service && service.value ? service.value : "एक सेवा"}.`),
        T("Name: ", "नाव: ") + name.value.trim(),
        T("Mobile: ", "मोबाइल: ") + digits,
        note && note.value.trim() ? T("Message: ", "संदेश: ") + note.value.trim() : "",
      ].filter(Boolean).join("\n");
      const url = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
      const w = window.open(url, "_blank", "noopener");
      if (!w) location.href = url;
      if (msg) msg.textContent = T("Opening WhatsApp… If nothing happens, call us on " + site.phone + ".", "WhatsApp उघडत आहे… काही झाले नाही तर " + site.phone + " वर फोन करा.");
    });
  });

  /* ---------- banner carousel (swipe works without JS; this adds arrows, dots, autoplay) ----------
     Slides may differ in width (posters on wide screens sit in one row). When every slide already fits,
     the controls stay hidden and nothing auto-advances. */
  $$("[data-carousel]").forEach((car) => {
    const track = $(".car-track", car);
    const slides = $$(".car-slide", track);
    if (slides.length < 2) return;
    const controls = $$("[data-js]", car);
    const dots = $$(".car-dot", car);
    const pauseBtn = $(".car-pause", car);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = 0, timer = null, hovering = false, visible = true, userPaused = reduce, scrolls = false;
    const maxLeft = () => track.scrollWidth - track.clientWidth;
    const leftOf = (i) => Math.min(slides[i].offsetLeft - slides[0].offsetLeft, maxLeft());
    const mark = (n) => {
      index = n;
      dots.forEach((d, k) => (k === n ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
    };
    const go = (n) => {
      const i = (n + slides.length) % slides.length;
      track.scrollTo({ left: leftOf(i), behavior: reduce ? "auto" : "smooth" });
      mark(i);
    };
    const nearest = () => {
      const x = track.scrollLeft;
      if (x >= maxLeft() - 2) return slides.length - 1; // the last slides may be unable to reach the start edge
      return slides.reduce((best, s, k) => (Math.abs(leftOf(k) - x) < Math.abs(leftOf(best) - x) ? k : best), 0);
    };
    let raf = 0;
    track.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => mark(nearest()));
    }, { passive: true });
    const stop = () => { clearInterval(timer); timer = null; };
    const start = () => { stop(); if (scrolls && !userPaused && !hovering && visible) timer = setInterval(() => go(index + 1), 6000); };
    const fit = () => {
      scrolls = track.scrollWidth > track.clientWidth + 2;
      controls.forEach((el) => { el.hidden = !scrolls; });
      track.tabIndex = scrolls ? 0 : -1; // the posters are links, so a row that cannot scroll needs no extra tab stop
      if (scrolls) track.scrollTo({ left: leftOf(index) }); else mark(0);
      start();
    };
    $(".car-prev", car).addEventListener("click", () => { go(index - 1); start(); });
    $(".car-next", car).addEventListener("click", () => { go(index + 1); start(); });
    dots.forEach((d, k) => d.addEventListener("click", () => { go(k); start(); }));
    const setPaused = (p) => { userPaused = p; pauseBtn.textContent = p ? T("Play", "सुरू करा") : T("Pause", "थांबवा"); start(); };
    pauseBtn.textContent = userPaused ? T("Play", "सुरू करा") : T("Pause", "थांबवा");
    pauseBtn.addEventListener("click", () => setPaused(!userPaused));
    car.addEventListener("pointerenter", () => { hovering = true; stop(); });
    car.addEventListener("pointerleave", () => { hovering = false; start(); });
    car.addEventListener("focusin", () => { hovering = true; stop(); });
    car.addEventListener("focusout", () => { hovering = false; start(); });
    track.addEventListener("keydown", (e) => {
      if (!scrolls || e.target !== track) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; start(); }, { threshold: 0.3 }).observe(car);
    }
    document.addEventListener("visibilitychange", () => { visible = document.visibilityState === "visible"; start(); });
    if ("ResizeObserver" in window) new ResizeObserver(() => fit()).observe(track);
    else window.addEventListener("resize", fit, { passive: true });
    fit();
  });

  /* ---------- banner zoom: show the full poster in a dialog (without JS the link opens the image itself) ---------- */
  const zooms = $$("[data-zoom]");
  if (zooms.length && typeof HTMLDialogElement === "function") {
    const dlg = document.createElement("dialog");
    dlg.className = "zoom";
    dlg.setAttribute("aria-label", T("Banner, full size", "बॅनर, पूर्ण आकारात"));
    const shut = document.createElement("button");
    shut.type = "button";
    shut.className = "zoom-close";
    shut.textContent = T("Close", "बंद करा");
    const big = document.createElement("img");
    big.decoding = "async";
    dlg.append(shut, big);
    document.body.append(dlg);
    let opener = null;
    shut.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target === big) dlg.close(); });
    dlg.addEventListener("close", () => { big.removeAttribute("src"); opener && opener.focus(); });
    zooms.forEach((a) => a.addEventListener("click", (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // let "open in new tab" work
      e.preventDefault();
      const small = $("img", a);
      opener = a;
      big.width = Number(small.getAttribute("width"));
      big.height = Number(small.getAttribute("height"));
      big.alt = small.alt;
      big.src = a.href;
      dlg.showModal();
      shut.focus();
    }));
  }

  /* ---------- trust numbers: count up once when they scroll into view ---------- */
  // The real figure is already in the HTML (for search engines, no-JS and reduced motion); this only animates it.
  const stats = $$("[data-stat]");
  if (stats.length && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const fmt = new Intl.NumberFormat("en-IN");
    const count = (el) => {
      const end = Number(el.dataset.stat), suffix = el.dataset.suffix || "", dur = end > 100 ? 1600 : 1000;
      let t0 = null, done = false;
      // Always land on the real figure, even if animation frames are paused or throttled
      // (background tab, battery saver, search-engine renderers that only advance timers).
      const finish = () => { done = true; el.textContent = fmt.format(end) + suffix; };
      const step = (t) => {
        if (done) return;
        if (t0 === null) t0 = t;
        const p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
        if (p >= 1) return finish();
        el.textContent = fmt.format(Math.round(end * eased)) + suffix;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(finish, dur + 250);
    };
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      count(en.target);
    }), { threshold: 0.5 });
    stats.forEach((el) => io.observe(el));
  }

  /* ---------- hidden visit counter (worker/index.js) ----------
     Every device is counted once per India day. Tapping the footer's © line twice quickly shows the numbers under it,
     and they then stay on that device (which stops counting itself); twice again hides them. #visits also shows them. */
  const vLine = $("[data-visits]");
  if (vLine) {
    const istDay = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
    const owner = () => store.get("tje-visits") === "1";
    if (!owner() && store.get("tje-v") !== istDay() && !navigator.webdriver) {
      let id = store.get("tje-vid");
      if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""); store.set("tje-vid", id); }
      const day = istDay();
      setTimeout(() => fetch("/api/hit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), keepalive: true })
        .then((r) => r.ok && store.set("tje-v", day)).catch(() => {}), 1500);
    }
    let box = null;
    const n = (x) => new Intl.NumberFormat("en-IN").format(x);
    const show = () => {
      if (!box) { box = document.createElement("p"); box.className = "visits"; box.setAttribute("role", "status"); vLine.after(box); }
      box.textContent = T("Visitors: loading…", "भेट देणारे: येत आहे…");
      fetch("/api/visits", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((v) => {
        const since = v.since ? new Intl.DateTimeFormat(MR ? "mr-IN-u-nu-latn" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(v.since)).replace(/ /g, "\u00a0") : ""; // the date never breaks over two lines
        box.textContent = T(
          `Visitors: ${n(v.total)} in all · ${n(v.today)} today · ${n(v.yesterday)} yesterday${since ? ` · counting since ${since}` : ""}`,
          `भेट देणारे: एकूण ${n(v.total)} · आज ${n(v.today)} · काल ${n(v.yesterday)}${since ? ` · ${since} पासून` : ""}`);
      }).catch(() => { box.textContent = T("Visit counter not available right now.", "भेट-काउंटर सध्या उपलब्ध नाही."); });
    };
    const hide = () => { if (box) { box.remove(); box = null; } };
    const fromHash = () => {
      if (location.hash !== "#visits") return false;
      store.set("tje-visits", "1");
      history.replaceState(null, "", location.pathname + location.search);
      return true;
    };
    fromHash();
    if (owner()) show();
    window.addEventListener("hashchange", () => fromHash() && show());
    let last = 0;
    vLine.addEventListener("click", () => {
      const now = Date.now();
      if (now - last > 500) { last = now; return; }
      last = 0;
      const sel = window.getSelection && window.getSelection();
      if (sel) sel.removeAllRanges(); // a double click selects a word on computers
      if (owner()) { store.set("tje-visits", "0"); hide(); } else { store.set("tje-visits", "1"); show(); }
    });
  }

  /* ---------- map facade (no Google requests until asked) ---------- */
  $$("[data-map]").forEach((btn) => btn.addEventListener("click", () => {
    const box = btn.closest(".map");
    const f = document.createElement("iframe");
    f.src = btn.dataset.map;
    f.title = T("Map showing " + site.name + " in " + site.area, "नकाशा: " + site.name + ", " + site.area);
    f.loading = "lazy";
    f.referrerPolicy = "no-referrer-when-downgrade";
    f.allowFullscreen = true;
    box.replaceChildren(f);
  }));
})();
