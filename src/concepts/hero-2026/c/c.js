/* Concept C: red-pen checklist builder. Reads window.MATOSHREE (../../data.js). No network calls. */
(function () {
  "use strict";
  var D = window.MATOSHREE;
  if (!D) return;
  var root = document.documentElement;
  root.classList.add("js");
  var B = D.brand, base = B.base || "";
  var $ = function (id) { return document.getElementById(id); };
  var MAX = 3, KEY_T = "me-c-ticks", KEY_L = "me-c-lang";

  var T = {
    en: {
      count: function (n) { return n + (n === 1 ? " service" : " services"); },
      none: "No match. Try another spelling, or ask us on WhatsApp.",
      add: "Add", added: "Added", full: "Max 3",
      max: "You can pick up to 3. Remove one to add another.",
      remove: "Remove ", all: "All",
      loan: "We help with loan paperwork only. We are not a bank or lender and do not approve loans.",
      listTitle: "My document list", exTitle: "Example: Caste Certificate", exNote: function (l) { return "Example only. Pick your service " + (l ? "on the left" : "above") + "."; }, showAll: function (n) { return "Show all " + n + " services"; }, showLess: "Show fewer", goList: function (n) { return "Go to my list (" + n + ") ↓"; },
      have: "Have", need: "Still needed", ready: function (a, b) { return a + " of " + b + " documents ready"; },
      all: "All set. Send it for a free check before you visit.",
      more: function (n) { return "+" + n + " more on the full checklist"; },
      nolist: "List coming from the centre on WhatsApp.",
      nolistMsg: "Please send me the document list.",
      sent: "WhatsApp opened. Press send.", shared: "WhatsApp opened. Choose who gets the list.",
      hello: "Hello Matoshree Enterprises, please check my documents for free.",
      svc: "Service: ", iHave: "I have: ", iNeed: "Still need: ", nm: "Name: ", moreDocs: "More documents are on the full list for: ",
      shareH: function (s) { return "Document list for " + s + " (from Matoshree Enterprises, Parel)."; },
      shareF: "Free check on WhatsApp: ",
      days: "Mon to Sat", closed: "Sun closed",
      hoursPending: "Hours are being confirmed. Please call before visiting.",
      open: "Open now · closes ", shut: "Closed now",
      dtAddr: "Address", dtHours: "Hours", dtLang: "Languages", dtCall: "Call or WhatsApp",
      langs: "We speak मराठी · हिंदी · English", wa: "WhatsApp", call: "Call", map: "Open in Maps",
      landmark: "Opposite Indian Cancer Society", who: "Show services", foot: "Printed list from Matoshree Enterprises",
      cnt: function (a) { return a; }
    },
    mr: {
      count: function (n) { return n + " सेवा"; },
      none: "काही सापडले नाही. दुसरे स्पेलिंग वापरा किंवा WhatsApp वर विचारा.",
      add: "जोडा", added: "जोडले", full: "कमाल ३",
      max: "जास्तीत जास्त ३ निवडता येतात. दुसरी जोडण्यासाठी एक काढा.",
      remove: "काढा: ", all: "सर्व",
      loan: "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही.",
      listTitle: "माझी कागदपत्र यादी", exTitle: "उदाहरण: जात प्रमाणपत्र", exNote: function (l) { return "फक्त उदाहरण. " + (l ? "डावीकडे" : "वर") + " तुमची सेवा निवडा."; }, showAll: function (n) { return "सर्व " + n + " सेवा दाखवा"; }, showLess: "कमी दाखवा", goList: function (n) { return "माझी यादी पहा (" + n + ") ↓"; },
      have: "आहे", need: "अजून हवे", ready: function (a, b) { return b + " पैकी " + a + " कागदपत्रे तयार"; },
      all: "सर्व तयार. येण्यापूर्वी मोफत तपासणीसाठी पाठवा.",
      more: function (n) { return "+" + n + " आणखी पूर्ण यादीत"; },
      nolist: "यादी केंद्राकडून WhatsApp वर येईल.",
      nolistMsg: "कृपया मला कागदपत्रांची यादी पाठवा.",
      sent: "WhatsApp उघडले. पाठवा दाबा.", shared: "WhatsApp उघडले. यादी कोणाला पाठवायची ते निवडा.",
      hello: "नमस्कार मातोश्री एंटरप्रायझेस, कृपया माझी कागदपत्रे मोफत तपासा.",
      svc: "सेवा: ", iHave: "माझ्याकडे आहे: ", iNeed: "अजून हवे: ", nm: "नाव: ", moreDocs: "पूर्ण यादीत आणखी कागदपत्रे: ",
      shareH: function (s) { return s + " साठी कागदपत्र यादी (मातोश्री एंटरप्रायझेस, परळ)."; },
      shareF: "WhatsApp वर मोफत तपासणी: ",
      days: "सोम ते शनि", closed: "रविवार बंद",
      hoursPending: "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.",
      open: "आता उघडे · बंद होईल ", shut: "आता बंद",
      dtAddr: "पत्ता", dtHours: "वेळ", dtLang: "भाषा", dtCall: "फोन किंवा WhatsApp",
      langs: "आम्ही बोलतो मराठी · हिंदी · English", wa: "WhatsApp", call: "फोन", map: "नकाशात उघडा",
      landmark: "इंडियन कॅन्सर सोसायटीसमोर", who: "सेवा दाखवा", foot: "मातोश्री एंटरप्रायझेसकडून छापील यादी"
    }
  };

  var lang = "en";
  try { lang = localStorage.getItem(KEY_L) || "en"; } catch (e) {}
  var qs = new URLSearchParams(location.search);
  if (qs.get("lang") === "mr" || qs.get("lang") === "en") lang = qs.get("lang");

  var svcs = D.services, bySlug = {};
  svcs.forEach(function (s) { bySlug[s.slug] = s; });
  var catOf = {};
  D.audiences.forEach(function (a) { a.services.forEach(function (sl) { catOf[sl] = catOf[sl] || a.key; }); });
  var ticks = {};
  try { ticks = JSON.parse(localStorage.getItem(KEY_T) || "{}") || {}; } catch (e) { ticks = {}; }
  var picked = [], aud = "", query = "";
  (qs.get("list") || "").split(",").forEach(function (sl) { if (bySlug[sl] && picked.length < MAX && picked.indexOf(sl) < 0) picked.push(sl); });

  function t() { return T[lang]; }
  function L(s) { return lang === "mr" ? s.nameMr : s.name; }
  function L2(s) { return lang === "mr" ? s.name : s.nameMr; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function norm(x) { return x.toLowerCase().replace(/\bof the applicant\b|\bof applicant\b/g, "").replace(/[^a-z0-9ऀ-ॿ]+/g, " ").trim(); }
  function save() { try { localStorage.setItem(KEY_T, JSON.stringify(ticks)); } catch (e) {} }
  function waNum() { return B.phones[0].whatsapp; }
  function enc(s) { return encodeURIComponent(s); }
  function isLoan(s) { return s.category === "loan" || catOf[s.slug] === "loan"; }

  /* header numbers + static links from data */
  function bindStatic() {
    document.querySelectorAll("[data-phone]").forEach(function (a) {
      var p = B.phones[+a.getAttribute("data-phone")]; if (!p) { a.hidden = true; return; }
      a.href = "tel:" + p.e164; a.querySelector("b").textContent = p.display;
    });
    if (B.phones[1]) $("send-centre2").querySelectorAll("span").forEach(function (x) { x.textContent = x.textContent.replace("99873 15856", B.phones[1].display); });
    document.querySelectorAll("[data-base]").forEach(function (a) { a.href = base + a.getAttribute("href"); });
    var g = document.querySelector("[data-wa-generic]");
    if (g) g.href = "https://wa.me/" + waNum() + "?text=" + enc("Hello Matoshree Enterprises, please send me the document list.");
  }

  /* merged documents */
  function build() {
    var map = {}, order = [], list = [];
    picked.forEach(function (sl) {
      var s = bySlug[sl];
      if (!s.docCount) return;
      s.docs.forEach(function (d) {
        var k = norm(d);
        if (!map[k]) { map[k] = { k: k, text: d, by: [] }; order.push(k); }
        if (map[k].by.indexOf(s) < 0) map[k].by.push(s);
      });
    });
    order.forEach(function (k) { list.push(map[k]); });
    return list;
  }

  function nameLine() { var v = $("nm") ? $("nm").value.trim() : ""; return v; }

  function messages(docs) {
    var tt = t(), have = [], need = [];
    docs.forEach(function (d) { (ticks[d.k] ? have : need).push(d.text); });
    var more = picked.map(function (sl) { return bySlug[sl]; }).filter(function (s) { return s.docCount > s.docs.length; });
    var names = picked.map(function (sl) { return L(bySlug[sl]); });
    var nm = nameLine();
    function cut(arr, n) { return arr.map(function (x) { var i = x.search(/[,(;:]/); return n && i > 12 ? x.slice(0, i) : x; }); }
    function centre(short) {
      var o = [tt.hello];
      picked.forEach(function (sl) {
        var s = bySlug[sl];
        o.push(s.docCount ? tt.svc + L(s) : tt.svc + L(s) + ". " + tt.nolistMsg);
      });
      if (have.length) o.push(tt.iHave + cut(have, short).join(", "));
      if (need.length) o.push(tt.iNeed + cut(need, short).join(", "));
      if (more.length) o.push(tt.moreDocs + more.map(function (s) { return L(s) + " (+" + (s.docCount - s.docs.length) + ")"; }).join(", "));
      if (nm) o.push(tt.nm + nm);
      return o.join("\n");
    }
    function share(short) {
      var o = [tt.shareH(names.join(", "))];
      if (have.length) o.push(tt.iHave + cut(have, short).join(", "));
      if (need.length) o.push(tt.iNeed + cut(need, short).join(", "));
      if (more.length) o.push(tt.moreDocs + more.map(function (s) { return L(s); }).join(", "));
      var a = B.address;
      o.push(tt.shareF + B.phones.map(function (p) { return p.display; }).join(" · ") + " · " + (lang === "mr" ? T.mr.landmark : B.landmark) + ", " + a.line2.split(",")[0] + ", " + a.locality);
      o.push(pageUrl());
      return o.join("\n");
    }
    var c = centre(false), s = share(false);
    if (enc(c).length > 1800) c = centre(true);
    if (enc(s).length > 1800) s = share(true);
    if (enc(c).length > 1800) c = c.slice(0, 600) + " (+more)";
    if (enc(s).length > 1800) s = s.slice(0, 600) + " (+more)";
    return { centre: c, share: s };
  }
  function pageUrl() {
    var u = new URL(location.href); u.search = ""; u.hash = "";
    var p = new URLSearchParams(); if (picked.length) p.set("list", picked.join(",")); if (lang === "mr") p.set("lang", "mr");
    return u.toString() + (p.toString() ? "?" + p.toString() : "");
  }

  /* render */
  var docsNow = [];
  function renderSheet() {
    var tt = t(), body = $("sheet-body"), ex = !picked.length;
    body.textContent = "";
    var head = el("div", "sheet__head");
    head.appendChild(el("h3", "sheet__t", ex ? tt.exTitle : tt.listTitle));
    head.appendChild(el("span", "sheet__d", new Date().toLocaleDateString(lang === "mr" ? "mr-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" })));
    body.appendChild(head);
    var list;
    if (ex) {
      var s0 = bySlug[(D.audiences[0] && D.audiences[0].services[0]) || "caste-certificate-document"] || svcs[0];
      body.appendChild(el("p", "ex", tt.exNote(matchMedia("(min-width:64em)").matches)));
      var ul = el("ul", "docs example");
      s0.docs.forEach(function (d) { ul.appendChild(row({ k: "ex-" + norm(d), text: d, by: [] }, true)); });
      body.appendChild(ul);
      docsNow = []; $("actions").hidden = true; $("gen").hidden = false; $("status").textContent = "";
      renderFoot(); return;
    }
    list = docsNow = build();
    var sum = el("p", "sum"); sum.id = "sum"; body.appendChild(sum);
    var withDocs = picked.map(function (sl) { return bySlug[sl]; });
    if (list.length) {
      var ul2 = el("ul", "docs");
      list.forEach(function (d) { ul2.appendChild(row(d, false)); });
      body.appendChild(ul2);
    }
    withDocs.forEach(function (s) {
      if (!s.docCount) {
        var n = el("p", "penote", s.nameMr && lang === "mr" ? s.nameMr + ": " + tt.nolist : L(s) + ": " + tt.nolist);
        body.appendChild(n);
      } else if (s.docCount > s.docs.length) {
        var m = el("p", "more"); var a = el("a", null, L(s) + ": " + tt.more(s.docCount - s.docs.length) + " →");
        a.href = s.url; m.appendChild(a); body.appendChild(m);
      }
    });
    if (picked.some(function (sl) { return isLoan(bySlug[sl]); })) body.appendChild(el("p", "loan-note", tt.loan));
    $("actions").hidden = false; $("gen").hidden = true;
    updateCounts(); updateLinks(); renderFoot();
  }
  function row(d, example) {
    var li = el("li", "drow"), lab = el("label", "row");
    var cb = el("input"); cb.type = "checkbox"; cb.setAttribute("data-k", d.k);
    if (example) cb.disabled = true; else cb.checked = !!ticks[d.k];
    lab.appendChild(cb);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tick"); svg.setAttribute("viewBox", "0 0 32 32"); svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", "M5 17 L12 25 L28 6");
    svg.appendChild(p); lab.appendChild(svg);
    var w = el("span", "docw"); w.appendChild(el("span", "doc", d.text));
    if (d.by.length > 1) w.appendChild(el("span", "mtags", d.by.map(function (s) { return L(s); }).join(" · ")));
    lab.appendChild(w); li.appendChild(lab); return li;
  }
  function updateCounts() {
    var tt = t(), n = docsNow.length, h = docsNow.filter(function (d) { return ticks[d.k]; }).length;
    var s = $("sum"); if (!s) return;
    s.textContent = "";
    if (n) {
      var a = el("span", null, tt.have + ": "); a.appendChild(el("b", null, h)); s.appendChild(a);
      var b = el("span", null, tt.need + ": "); b.appendChild(el("b", null, n - h)); s.appendChild(b);
    }
    var st = $("status");
    st.textContent = ""; st.className = "status";
    if (n) {
      if (h === n) { st.classList.add("done"); st.textContent = tt.all; }
      else st.textContent = tt.ready(h, n);
    }
  }
  function updateLinks() {
    var m = messages(docsNow);
    $("send-centre").href = "https://wa.me/" + B.phones[0].whatsapp + "?text=" + enc(m.centre);
    var s2 = $("send-centre2");
    if (B.phones[1]) { s2.href = "https://wa.me/" + B.phones[1].whatsapp + "?text=" + enc(m.centre); s2.hidden = false; } else s2.hidden = true;
    $("send-self").href = "https://wa.me/?text=" + enc(m.share);
  }
  function renderFoot() {
    var f = $("sheet-foot"), a = B.address, tt = t();
    f.textContent = "";
    var b = el("b", null, (lang === "mr" ? B.nameMr : B.name) + " · " + (lang === "mr" ? "महा ई-सेवा केंद्र" : "Maha e-Seva Kendra")); f.appendChild(b);
    f.appendChild(el("br"));
    f.appendChild(document.createTextNode((lang === "mr" ? tt.landmark : B.landmark) + ", " + a.line1 + ", " + a.line2 + ", " + a.locality + " " + a.postalCode + ". "));
    f.appendChild(document.createTextNode(B.phones.map(function (p) { return p.display; }).join(" · ") + ". "));
    f.appendChild(document.createTextNode(lang === "mr" ? "खासगी सुविधा केंद्र, सरकारी कार्यालय नाही." : "Private facilitation centre, not a government office."));
    f.appendChild(el("br"));
    f.appendChild(document.createTextNode(hoursText()));
  }

  /* hours */
  function hoursText() {
    var h = B.hours, tt = t();
    if (!h.confirmed) return tt.hoursPending;
    try {
      var now = new Date(), parts = new Intl.DateTimeFormat("en-GB", { timeZone: h.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now), g = {};
      parts.forEach(function (p) { g[p.type] = p.value; });
      var d = h.week.filter(function (x) { return x.day === g.weekday; })[0], cur = g.hour + ":" + g.minute;
      if (d && d.open && cur >= d.open && cur < d.close) return tt.open + d.close;
    } catch (e) {}
    return tt.shut;
  }

  /* picker */
  function score(s) {
    var words = query.toLowerCase().split(/\s+/).filter(Boolean), tot = 0;
    if (aud) { var a = D.audiences.filter(function (x) { return x.key === aud; })[0]; if (!a || a.services.indexOf(s.slug) < 0) return -1; }
    if (!words.length) return 0;
    var n = s.name.toLowerCase(), m = s.nameMr, kw = (s.keywords || "").toLowerCase().split(/\s+/);
    for (var i = 0; i < words.length; i++) {
      var w = words[i], sc = 0, re = new RegExp("(^|[^a-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      if (n.indexOf(w) === 0) sc = 100;
      else if (re.test(n)) sc = 70;
      else if (kw.indexOf(w) >= 0) sc = 50;
      else if (m.indexOf(w) >= 0) sc = 40;
      else if (kw.some(function (k) { return k.indexOf(w) === 0; })) sc = 30;
      else if (n.indexOf(w) >= 0 || (s.keywords || "").toLowerCase().indexOf(w) >= 0) sc = 10;
      if (!sc) return -1;
      tot += sc;
    }
    return tot + (s.popular ? 1 : 0);
  }
  var showAll = false, SHOW = 6;
  function renderResults() {
    var tt = t(), ul = $("results");
    var r = svcs.map(function (s, i) { return { s: s, sc: score(s), i: i }; }).filter(function (x) { return x.sc >= 0; });
    r.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    r = r.map(function (x) { return x.s; });
    var total = r.length, shown = (showAll || query || aud) && showAll ? r : r.slice(0, SHOW);
    ul.textContent = "";
    if (!r.length) ul.appendChild(el("li", "none", tt.none));
    shown.forEach(function (s) {
      var li = el("li"), b = el("button", "res"); b.type = "button"; b.setAttribute("data-slug", s.slug);
      var on = picked.indexOf(s.slug) >= 0, full = !on && picked.length >= MAX;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (full) b.setAttribute("aria-disabled", "true");
      var sp = el("span", null, L(s)); sp.appendChild(el("small", null, L2(s)));
      b.appendChild(sp); b.appendChild(el("span", "res__add", on ? tt.added : full ? tt.full : tt.add));
      li.appendChild(b); ul.appendChild(li);
    });
    var sa = $("showall"); sa.hidden = total <= SHOW; sa.textContent = showAll ? tt.showLess : tt.showAll(total);
    $("count").textContent = tt.count(total);
    var ln = $("loan-note"), showLoan = aud === "loan" || (query && r.length && r.every(isLoan));
    ln.hidden = !showLoan; ln.textContent = showLoan ? tt.loan : "";
  }
  function renderChips() {
    var c = $("chips"), tt = t(); c.textContent = "";
    D.audiences.forEach(function (a) {
      var b = el("button", "chip", lang === "mr" ? a.mr : a.en); b.type = "button"; b.setAttribute("data-aud", a.key);
      b.setAttribute("aria-pressed", aud === a.key ? "true" : "false"); c.appendChild(b);
    });
  }
  function renderPicked() {
    var ul = $("picked"), tt = t(); ul.textContent = "";
    picked.forEach(function (sl) {
      var s = bySlug[sl], li = el("li"), b = el("button", "tag"); b.type = "button"; b.setAttribute("data-rm", sl);
      b.setAttribute("aria-label", tt.remove + L(s));
      b.appendChild(document.createTextNode(L(s) + " ")); b.appendChild(el("span", null, "×")); b.firstChild.parentNode.lastChild.setAttribute("aria-hidden", "true");
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function renderWho() {
    var ul = $("who-list"); ul.textContent = "";
    D.audiences.forEach(function (a) {
      var li = el("li"), b = el("button", "who__a"); b.type = "button"; b.setAttribute("data-aud-go", a.key);
      var sp = el("span", null, lang === "mr" ? a.mr : a.en); sp.appendChild(el("small", null, T[lang].count(a.services.length)));
      b.appendChild(sp);
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function renderVisit() {
    var dl = $("visit-list"), a = B.address, tt = t(); dl.textContent = "";
    function add(dt, fn) { var d = el("div"); d.appendChild(el("dt", null, dt)); var dd = el("dd"); fn(dd); d.appendChild(dd); dl.appendChild(d); }
    add(tt.dtAddr, function (dd) {
      dd.appendChild(document.createTextNode((lang === "mr" ? tt.landmark : B.landmark) + ", " + a.line2 + ", " + a.locality + ", " + a.city + " " + a.postalCode + ". "));
      var m = el("a", null, tt.map); m.href = "https://www.google.com/maps/search/?api=1&query=" + enc(B.name + ", " + a.line1 + ", " + a.line2 + ", " + a.locality + " " + a.postalCode);
      m.rel = "noopener"; dd.appendChild(m);
    });
    add(tt.dtHours, function (dd) { dd.textContent = hoursText(); });
    add(tt.dtCall, function (dd) {
      B.phones.forEach(function (p) {
        var c = el("a", "vphone", tt.call + " " + p.display); c.href = "tel:" + p.e164; dd.appendChild(c);
        var w = el("a", "vphone", tt.wa + " " + p.display); w.href = "https://wa.me/" + p.whatsapp; w.rel = "noopener"; dd.appendChild(w);
      });
    });
    add(tt.dtLang, function (dd) { dd.textContent = tt.langs; });
  }

  function setLang(l, focus) {
    lang = l; root.setAttribute("data-lang", l); root.lang = l;
    try { localStorage.setItem(KEY_L, l); } catch (e) {}
    document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === l ? "true" : "false"); });
    $("q").placeholder = "";
    renderAll();
  }
  function renderAll() { renderChips(); renderResults(); renderPicked(); renderSheet(); renderWho(); renderVisit(); syncUrl(); }
  function syncUrl() {
    try { var p = new URLSearchParams(); if (picked.length) p.set("list", picked.join(",")); if (lang === "mr") p.set("lang", "mr"); history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "")); } catch (e) {}
  }
  function togglePick(sl) {
    var i = picked.indexOf(sl), tt = t();
    if (i >= 0) picked.splice(i, 1);
    else if (picked.length >= MAX) { $("count").textContent = tt.max; return; }
    else picked.push(sl);
    renderResults(); renderPicked(); renderSheet(); syncUrl();
  }

  /* events */
  document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.addEventListener("click", function () { setLang(b.getAttribute("data-set-lang")); }); });
  $("q").addEventListener("input", function (e) { query = e.target.value.trim(); showAll = false; renderResults(); });
  $("showall").addEventListener("click", function () { showAll = !showAll; renderResults(); $("showall").focus(); });
  $("q").addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { var f = $("results").querySelector(".res"); if (f) { e.preventDefault(); f.focus(); } }
  });
  $("results").addEventListener("keydown", function (e) {
    var bs = Array.prototype.slice.call($("results").querySelectorAll(".res")), i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); if (bs[i + 1]) bs[i + 1].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i === 0) $("q").focus(); else bs[i - 1].focus(); }
    else if (e.key === "Home") { e.preventDefault(); bs[0].focus(); }
    else if (e.key === "End") { e.preventDefault(); bs[bs.length - 1].focus(); }
  });
  $("results").addEventListener("click", function (e) {
    var b = e.target.closest(".res"); if (!b) return;
    var sl = b.getAttribute("data-slug"); togglePick(sl);
    var nb = $("results").querySelector('[data-slug="' + sl + '"]'); if (nb) nb.focus();
  });
  $("picked").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rm]"); if (!b) return; togglePick(b.getAttribute("data-rm")); $("q").focus();
  });
  $("chips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-aud]"); if (!b) return;
    aud = aud === b.getAttribute("data-aud") ? "" : b.getAttribute("data-aud"); showAll = false; renderChips(); renderResults();
    var nb = $("chips").querySelector('[data-aud="' + aud + '"]'); if (nb) nb.focus();
  });
  $("who-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-aud-go]"); if (!b) return;
    aud = b.getAttribute("data-aud-go"); showAll = false; renderChips(); renderResults();
    var p = $("picker"); p.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    $("q").focus({ preventScroll: true });
  });
  $("sheet-body").addEventListener("change", function (e) {
    var c = e.target; if (!c.matches || !c.matches("input[type=checkbox]")) return;
    var k = c.getAttribute("data-k"); if (c.checked) ticks[k] = 1; else delete ticks[k];
    save(); updateCounts(); updateLinks();
  });
  $("nm").addEventListener("input", updateLinks);
  $("send-centre").addEventListener("click", function () { $("status").className = "status"; $("status").textContent = t().sent; });
  $("send-centre2").addEventListener("click", function () { $("status").className = "status"; $("status").textContent = t().sent; });
  $("send-self").addEventListener("click", function () { $("status").className = "status"; $("status").textContent = t().shared; });
  $("print").addEventListener("click", function () { window.print(); });

  var gobar = $("gobar"), sheetEl = $("sheet"), sheetSeen = false;
  function updateBar() {
    var on = picked.length > 0 && !sheetSeen && !matchMedia("(min-width:64em)").matches;
    gobar.hidden = !on; document.body.classList.toggle("has-bar", on);
    if (on) gobar.firstElementChild.textContent = t().goList(picked.length);
  }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { sheetSeen = en[0].isIntersecting; updateBar(); }, { threshold: 0.15 }).observe(sheetEl);
  gobar.addEventListener("click", function (e) {
    e.preventDefault(); var h = $("sheet-h"); h.tabIndex = -1;
    h.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); h.focus({ preventScroll: true });
  });
  var _rs = renderSheet; renderSheet = function () { _rs(); updateBar(); };

  bindStatic();
  setLang(lang);
})();
