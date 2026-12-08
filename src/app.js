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
    const mins = (+parts.hour) * 60 + (+parts.minute);
    const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    // Same as nice() in build.mjs: "7 pm" / "सायंकाळी 7"
    const nice = (t) => {
      const [h, m] = t.split(":").map(Number);
      const n = ((h + 11) % 12) + 1 + (m ? ":" + String(m).padStart(2, "0") : "");
      return T(n + (h < 12 ? " am" : " pm"), (h < 12 ? "सकाळी " : h < 16 ? "दुपारी " : h < 20 ? "सायंकाळी " : "रात्री ") + n);
    };
    const onDay = { Monday: "सोमवारी", Tuesday: "मंगळवारी", Wednesday: "बुधवारी", Thursday: "गुरुवारी", Friday: "शुक्रवारी", Saturday: "शनिवारी", Sunday: "रविवारी" };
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

  /* ---------- document checklist ---------- */
  const list = $("[data-checklist]");
  if (list) {
    const key = "tje-docs-" + list.dataset.slug;
    const boxes = $$("input[type=checkbox]", list);
    const bar = $(".progress i", list);
    const label = $(".progress-label", list);
    let saved = [];
    try { saved = JSON.parse(store.get(key) || "[]"); } catch { saved = []; }
    boxes.forEach((b, i) => { b.checked = saved.includes(i); });
    const update = () => {
      const done = boxes.filter((b) => b.checked).length;
      bar.style.transform = `scaleX(${boxes.length ? done / boxes.length : 0})`;
      label.textContent = done === boxes.length
        ? T("All " + boxes.length + " documents ready. Bring them to the counter.", "सर्व " + boxes.length + " कागदपत्रे तयार. ती घेऊन केंद्रावर या.")
        : T(done + " of " + boxes.length + " ready", boxes.length + " पैकी " + done + " तयार");
      store.set(key, JSON.stringify(boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0)));
    };
    boxes.forEach((b) => b.addEventListener("change", update));
    update();
    $$("[data-js]", list).forEach((el) => { el.hidden = false; });
    const share = $("[data-share]", list);
    share && share.addEventListener("click", () => {
      const lines = boxes.map((b) => (b.checked ? "✅ " : "⬜ ") + b.closest("label").textContent.trim());
      const msg = T(`Documents for ${list.dataset.name}`, `कागदपत्रांची यादी: ${list.dataset.name}`) + `\n\n${lines.join("\n")}\n\n${site.name}, ${site.area} · ${T("Call/WhatsApp", "कॉल/WhatsApp")} ${site.phone}\n${location.href}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
    });
    const print = $("[data-print]", list);
    print && print.addEventListener("click", () => window.print());
    const reset = $("[data-reset]", list);
    reset && reset.addEventListener("click", () => { boxes.forEach((b) => { b.checked = false; }); update(); });
  }

  /* ---------- enquiry / service request form ---------- */
  // Name, contact number and service are required. With a backend (data-endpoint: tools/request-backend) the
  // request is posted there and arrives on the owner's WhatsApp by itself; the visitor stays here and needs no
  // WhatsApp. Without one, it is written into a WhatsApp (or SMS) message to the centre and the visitor taps Send.
  // The contact number is in the request either way, so the centre can call back on the right number.
  $$("[data-enquiry]").forEach((form) => {
    const msg = $("[data-form-msg]", form);
    const field = (n) => form.elements.namedItem(n);
    const endpoint = form.hasAttribute("data-endpoint") ? form.getAttribute("action") : "";
    const note0 = msg ? Array.from(msg.childNodes, (n) => n.cloneNode(true)) : []; // the note has a Call link: keep it to restore
    const restoreNote = () => msg && msg.replaceChildren(...note0.map((n) => n.cloneNode(true)));
    const setErr = (el, text) => {
      el.setAttribute("aria-invalid", text ? "true" : "false");
      const e = $("#" + el.getAttribute("aria-describedby").split(" ")[0]);
      if (e) e.textContent = text || "";
    };
    const digitsOf = (v) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    const problems = () => [
      [field("name"), field("name").value.trim() ? "" : T("Please enter your name.", "कृपया तुमचे नाव लिहा.")],
      [field("phone"), /^[6-9]\d{9}$/.test(digitsOf(field("phone").value)) ? "" : T("Enter a 10 digit mobile number.", "10 अंकी मोबाइल क्रमांक लिहा.")],
      [field("service"), field("service").value ? "" : T("Please choose the service you need.", "कृपया हवी असलेली सेवा निवडा.")],
    ];
    // Once a field has shown an error, clear it as soon as the visitor fixes it (a <select> fires "input" too).
    form.addEventListener("input", (e) => {
      const hit = problems().find(([el]) => el === e.target);
      if (hit && e.target.getAttribute("aria-invalid") === "true" && !hit[1]) setErr(e.target, "");
    });
    const send = (via) => {
      let bad = null;
      problems().forEach(([el, text]) => { setErr(el, text); if (text && !bad) bad = el; });
      if (bad) { bad.focus(); return; }
      const note = field("text").value.trim();
      // The option's value is its English name; on Marathi pages the message shows the Marathi name with it
      const sel = field("service"), shown = sel.options[sel.selectedIndex].text;
      const service = shown === sel.value ? sel.value : `${shown} (${sel.value})`;
      const text = [
        T(`Hello ${site.name}, I want to request a service.`, `नमस्कार ${site.name}, मला एका सेवेसाठी विनंती करायची आहे.`),
        T("Service needed: ", "हवी असलेली सेवा: ") + service,
        T("Name: ", "नाव: ") + field("name").value.trim(),
        T("Contact number: ", "संपर्क क्रमांक: ") + digitsOf(field("phone").value),
        note ? T("Message: ", "संदेश: ") + note : "",
      ].filter(Boolean).join("\n");
      if (endpoint) { post(text); return; }
      if (via === "sms") {
        // "?&body=" is the form both Android and iPhone messages apps read.
        location.href = `sms:${site.tel}?&body=${encodeURIComponent(text)}`;
        if (msg) msg.textContent = T("Opening your messages app… Tap Send there. If nothing happens, call us on " + site.phone + ".", "तुमचे मेसेज ॲप उघडत आहे… तिथे Send दाबा. काही झाले नाही तर " + site.phone + " वर फोन करा.");
        return;
      }
      const url = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
      // Not the "noopener" feature: with it window.open always returns null, and the fallback would open WhatsApp twice.
      const w = window.open(url, "_blank");
      if (w) w.opener = null; else location.href = url; // popup blocked: go in this tab
      if (msg) msg.textContent = T("Opening WhatsApp… Tap Send there. If nothing happens, call us on " + site.phone + ".", "WhatsApp उघडत आहे… तिथे Send दाबा. काही झाले नाही तर " + site.phone + " वर फोन करा.");
    };
    // Backend mode: post, then show "Request sent" in place of the form. If it fails, offer WhatsApp and Call.
    const btn = $("[data-submit]", form), btnT = $("[data-submit-t]", form);
    const fallback = $("[data-fallback]", form), fallbackWa = $("[data-fallback-wa]", form);
    const sent = form.nextElementSibling && form.nextElementSibling.matches("[data-sent]") ? form.nextElementSibling : null;
    let busy = false;
    const post = async (text) => {
      if (busy) return;
      busy = true;
      btn.disabled = true; btn.setAttribute("aria-busy", "true"); btnT.textContent = T("Sending…", "पाठवत आहे…");
      if (fallback) fallback.hidden = true;
      if (msg) msg.textContent = T("Sending your request…", "तुमची विनंती पाठवत आहे…");
      const name = field("name").value.trim(), phone = digitsOf(field("phone").value), service = field("service").value;
      const body = new URLSearchParams({ name, phone, service, text: field("text").value.trim(), page: location.pathname, website: field("website") ? field("website").value : "", js: "1" });
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 25000);
      let res = null;
      try { res = await (await fetch(endpoint, { method: "POST", body, signal: ctl.signal })).json(); } catch (_) { res = null; }
      clearTimeout(timer);
      busy = false; btn.disabled = false; btn.removeAttribute("aria-busy"); btnT.textContent = T("Submit request", "विनंती पाठवा");
      if (res && res.ok && sent) {
        const shownSvc = field("service").options[field("service").selectedIndex].text, num = `${phone.slice(0, 5)} ${phone.slice(5)}`;
        $("[data-sent-t]", sent).textContent = T(
          `Thank you, ${name}. We have received your request for ${service} and will call you on ${num} soon.` + (res.ref ? ` Your reference is ${res.ref}.` : ""),
          `धन्यवाद, ${name}. तुमची विनंती (सेवा: ${shownSvc}) आम्हाला मिळाली आहे. आम्ही लवकरच ${num} वर तुम्हाला फोन करू.` + (res.ref ? ` तुमचा संदर्भ क्रमांक ${res.ref} आहे.` : ""));
        form.hidden = true; sent.hidden = false; sent.focus();
        return;
      }
      if (res && res.error === "invalid" && Array.isArray(res.fields)) {
        problems().forEach(([el, t]) => { if (res.fields.includes(el.name)) setErr(el, t || T("Please check this.", "कृपया हे तपासा.")); });
        if (msg) msg.textContent = T("Please check the fields marked in red.", "लाल खूण असलेली माहिती कृपया तपासा.");
        return;
      }
      if (msg) msg.textContent = res && res.error === "rate"
        ? T("You have already sent a few requests. We have them and will call you soon. If it is urgent, please call us.", "तुम्ही आधीच काही विनंत्या पाठवल्या आहेत. त्या आम्हाला मिळाल्या आहेत, आम्ही लवकरच फोन करू. तातडीचे असल्यास कृपया आम्हाला फोन करा.")
        : T("Sorry, your request could not be sent just now. Please try again, or send it on WhatsApp or call us.", "माफ करा, तुमची विनंती आत्ता पाठवता आली नाही. कृपया पुन्हा प्रयत्न करा, किंवा WhatsApp वर पाठवा किंवा आम्हाला फोन करा.");
      if (fallbackWa) fallbackWa.href = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
      if (fallback) fallback.hidden = false;
    };
    const again = sent && $("[data-again]", sent);
    if (again) again.addEventListener("click", () => {
      field("text").value = "";
      restoreNote();
      sent.hidden = true; form.hidden = false; field("name").focus();
    });
    form.addEventListener("submit", (e) => { e.preventDefault(); send("wa"); });
    const sms = $("[data-sms]", form);
    if (sms) { sms.hidden = false; sms.addEventListener("click", () => send("sms")); }
  });

  /* ---------- trust numbers: odometer, every time the band scrolls into view ---------- */
  // The real figure is in the HTML (search engines, no JS, reduced motion). The first time the band comes into view,
  // each number becomes a row of digit columns (drawn by CSS, see styles.css) with a screen-reader copy of the figure.
  // Adding .run rolls every column to its digit, card after card. Leaving and coming back rolls them again, and so does
  // hovering a card. The rolled state comes from a class, so the real figure always shows, even without the transition.
  const band = $(".stats");
  if (band && $("[data-stat]", band) && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const cards = $$(".stat", band);
    let built = false, inView = false;
    const build = () => {
      built = true;
      cards.forEach((card) => {
        const el = $("[data-stat]", card);
        if (!el) return;
        const sr = document.createElement("span"), odo = document.createElement("span");
        sr.className = "sr"; sr.textContent = el.textContent;
        odo.className = "odo"; odo.setAttribute("aria-hidden", "true");
        let i = 0;
        for (const ch of el.textContent) {
          const span = document.createElement("span");
          if (/\d/.test(ch)) {
            span.className = "odo-d"; // a column 0–9 0–9: land in the second round, so every digit spins
            span.style.setProperty("--k", String(10 + Number(ch)));
            span.style.setProperty("--i", String(i++));
          } else { span.className = "odo-s"; span.textContent = ch; }
          odo.append(span);
        }
        el.replaceChildren(sr, odo);
      });
    };
    const roll = (card, order) => {
      if (card.dataset.busy) return;
      card.dataset.busy = "1";
      card.style.setProperty("--c", String(order)); // the band rolls card after card; a hovered card at once
      card.classList.remove("run");
      void card.offsetWidth; // back to 0 without a transition, then roll
      card.classList.add("run");
      const digits = $$(".odo-d", card).length;
      setTimeout(() => { delete card.dataset.busy; }, order * 150 + 1250 + Math.max(0, digits - 1) * 70);
    };
    new IntersectionObserver((entries) => {
      const en = entries[entries.length - 1];
      if (en.intersectionRatio >= 0.35 && !inView) {
        inView = true;
        if (!built) build();
        cards.forEach((c, i) => roll(c, i));
      } else if (!en.isIntersecting) inView = false;
    }, { threshold: [0, 0.35] }).observe(band);
    cards.forEach((card) => card.addEventListener("pointerenter", () => { if (built) roll(card, 0); }));
  }

  /* ---------- moving services bar: every service, right to left, without end ---------- */
  // Moves with transform only. Stops on mouse hover, while dragged (and 1.5 s after), while the tab is hidden and with
  // the Pause button (remembered on the device). With reduced motion it moves at half speed and can still be paused.
  const tkr = $("[data-tkr]");
  if (tkr) {
    const view = $(".tkr-view", tkr), list = $(".tkr-list", tkr), btn = $("[data-tkr-play]", tkr);
    const items = Array.from(list.children);
    const slow = window.matchMedia("(prefers-reduced-motion: reduce)");
    let paused = store.get("tje-tkr") === "1", hover = false, drag = null, dragged = false, until = 0, timer = 0;
    let pos = 0, loop = 1, last = 0, raf = 0;
    items.forEach((li) => list.append(li.cloneNode(true))); // the whole bar is aria-hidden; its links are not tab stops
    tkr.classList.add("is-live");
    view.scrollLeft = 0;
    const measure = () => { loop = list.children[items.length].offsetLeft - items[0].offsetLeft || 1; };
    const place = () => { list.style.transform = `translate3d(${(-pos).toFixed(2)}px,0,0)`; };
    const wrapPos = () => { pos = ((pos % loop) + loop) % loop; };
    const moving = () => !paused && !hover && !drag && !document.hidden && performance.now() >= until;
    const frame = (t) => {
      raf = 0;
      if (!moving()) { last = 0; return; }
      pos += (last ? Math.min(t - last, 50) : 0) * (slow.matches ? 0.025 : 0.05); // px per ms
      last = t;
      wrapPos(); place();
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      if (moving()) { if (!raf) raf = requestAnimationFrame(frame); return; }
      if (raf) cancelAnimationFrame(raf);
      raf = 0; last = 0;
    };
    const setBtn = () => {
      btn.toggleAttribute("data-paused", paused);
      btn.setAttribute("aria-label", paused
        ? T("Play the moving services bar", "सरकणारी सेवा-पट्टी सुरू करा")
        : T("Pause the moving services bar", "सरकणारी सेवा-पट्टी थांबवा"));
    };
    btn.hidden = false;
    setBtn();
    btn.addEventListener("click", () => { paused = !paused; store.set("tje-tkr", paused ? "1" : "0"); setBtn(); sync(); });
    view.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hover = true; sync(); } });
    view.addEventListener("pointerleave", () => { hover = false; sync(); });
    view.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      drag = { x: e.clientX, p: pos, id: e.pointerId, moved: false };
      sync();
    });
    view.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        tkr.classList.add("dragging");
        try { view.setPointerCapture(drag.id); } catch { /* pointer already gone */ }
      }
      if (drag.moved) { pos = drag.p - dx; wrapPos(); place(); }
    });
    const release = () => {
      if (!drag) return;
      dragged = drag.moved;
      drag = null;
      tkr.classList.remove("dragging");
      if (dragged) setTimeout(() => { dragged = false; }, 0); // only the click that ends this drag is cancelled
      until = performance.now() + (dragged ? 1500 : 0);
      clearTimeout(timer);
      timer = setTimeout(sync, 1520);
      sync();
    };
    view.addEventListener("pointerup", release);
    view.addEventListener("pointercancel", release);
    view.addEventListener("click", (e) => { if (dragged) e.preventDefault(); }, true);
    view.addEventListener("dragstart", (e) => e.preventDefault());
    document.addEventListener("visibilitychange", sync);
    const remeasure = () => { measure(); wrapPos(); place(); };
    window.addEventListener("resize", remeasure);
    if (document.fonts) document.fonts.ready.then(remeasure); // Poppins arriving changes the widths
    remeasure();
    sync();
  }

  /* ---------- hero certificates: tap a card behind to bring it forward; on Home they take one round of turns ---------- */
  // Each card is a link to its service page. A pointer tap on a card behind brings it to the front instead (the
  // keyboard, and a tap on the front card, open the page). The front card slides out to one side and tucks in behind.
  // On Home the cards change places every few seconds for one round, then stop with the first one in front again; they
  // wait while the mouse or focus is on them. With reduced motion there are no turns and a tap just fades them over.
  const fan = $("[data-certs]");
  if (fan) {
    const cards = $$(".cert", fan);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const at = (c) => Number(c.dataset.pos);
    let busy = false;
    const bring = (target) => {
      const k = at(target);
      if (busy || !k) return;
      busy = true;
      const lead = cards.find((c) => !at(c));
      const next = (c) => String((at(c) - k + 3) % 3);
      if (still.matches) {
        cards.forEach((c) => { c.dataset.pos = next(c); });
        fan.classList.remove("swap"); void fan.offsetWidth; fan.classList.add("swap");
        busy = false;
        return;
      }
      const leadTo = next(lead), side = leadTo === "2" ? "to-l" : "to-r";
      lead.classList.add("out", side);
      cards.forEach((c) => { if (c !== lead) c.dataset.pos = next(c); });
      setTimeout(() => {
        lead.dataset.pos = leadTo;
        lead.classList.remove("out", side);
        setTimeout(() => { busy = false; }, 450);
      }, 320);
    };
    fan.addEventListener("click", (e) => {
      const c = e.target.closest(".cert");
      if (!c || !at(c) || e.detail === 0 || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      stop();
      bring(c);
    });
    // one round of turns on Home
    let turns = fan.dataset.certs === "turns" && !still.matches ? cards.length : 0, timer = 0;
    const held = () => fan.matches(":hover, :focus-within") || document.hidden;
    const stop = () => { turns = 0; clearTimeout(timer); };
    const tick = () => {
      if (!turns) return;
      if (!held()) { turns -= 1; bring(cards.find((c) => at(c) === 1)); }
      timer = setTimeout(tick, 3800);
    };
    if (turns) timer = setTimeout(tick, 3400);
  }

  /* ---------- mobile menu (a <details> in the floating bar, so it opens without JS too) ---------- */
  const menu = $(".menu");
  if (menu) {
    const close = () => { if (menu.open) menu.open = false; };
    menu.addEventListener("toggle", () => document.documentElement.classList.toggle("menu-open", menu.open));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.open) { close(); $("summary", menu).focus(); }
    });
    $$(".menu-panel a", menu).forEach((a) => a.addEventListener("click", close)); // "/#how" on the home page stays on the page
    const wide = window.matchMedia("(min-width: 1024px)");
    wide.addEventListener("change", (e) => { if (e.matches) close(); });
  }

  /* ---------- floating Call + WhatsApp: away while the hero's own WhatsApp button is on screen ---------- */
  // So the first screen has one action (the skill's rule). Without JS, or where the hero is not there, they show.
  const fabEl = $("[data-fab]");
  if (fabEl) {
    const heroCta = $("[data-hero-cta]");
    if (heroCta && "IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        fabEl.classList.toggle("fab-away", entries[entries.length - 1].isIntersecting);
      }).observe(heroCta);
    } else fabEl.classList.remove("fab-away");
  }

  /* ---------- scroll reveals: rise 32 px and fade in, once (reduced motion: fade only, see styles.css) ---------- */
  // Only things that start below the screen are hidden first, so nothing on the first screen ever flashes.
  const reveals = $$(".reveal");
  if (reveals.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      io.unobserve(en.target);
    }), { rootMargin: "0px 0px -8% 0px" });
    const vh = window.innerHeight;
    reveals.forEach((el) => {
      if (el.getBoundingClientRect().top < vh) return;
      const sibs = Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"));
      el.style.transitionDelay = Math.min(sibs.indexOf(el), 3) * 80 + "ms"; // cards in a row arrive one after another
      el.classList.add("rv");
      io.observe(el);
    });
  }

  /* ---------- tagline reveal: the words light up one at a time, in reading order, as the section scrolls by ---------- */
  // A trigger line runs through the text with the scroll position; each word it has passed turns to full colour.
  // The scroll listener only exists while the tagline is on screen, and does its work once per frame.
  // With reduced motion the text simply stays at full colour.
  const tag = $("[data-tagline]");
  if (tag && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const words = [];
    Array.from(tag.childNodes).forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return; // keep the <br> line breaks
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const w = document.createElement("span");
        w.className = "w";
        w.textContent = part;
        frag.append(w);
        words.push(w);
      });
      node.replaceWith(frag);
    });
    let queued = false, live = false;
    const update = () => {
      queued = false;
      const r = tag.getBoundingClientRect(), vh = window.innerHeight;
      const start = vh * 0.85, end = vh * 0.4;
      const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < lit));
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    new IntersectionObserver((entries) => {
      const seen = entries[entries.length - 1].isIntersecting;
      if (seen && !live) {
        live = true;
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        onScroll();
      } else if (!seen && live) {
        live = false;
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        update();
      }
    }).observe(tag);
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
