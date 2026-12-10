/* Concept E · Seva directory. All facts come from ../../data.js (window.MATOSHREE). DOM is built with createElement/textContent only. */
(function () {
  "use strict";
  var M = window.MATOSHREE; if (!M) return;
  var B = M.brand, P = B.phones, doc = document.documentElement;
  doc.classList.add("js");

  /* ---------- tiny DOM helpers ---------- */
  function h(tag, a, kids) {
    var e = document.createElement(tag);
    if (a) for (var k in a) { var v = a[k]; if (v == null || v === false) continue; if (k === "class") e.className = v + (a.lang ? " keep" : ""); else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v); }
    (kids || []).forEach(function (c) { if (c == null || c === false) return; e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function bi(en, mr, keep) { var f = document.createDocumentFragment(); f.appendChild(h("span", { lang: "en", text: en })); f.appendChild(h("span", { lang: "mr", text: mr })); return f; }
  var NS = "http://www.w3.org/2000/svg";
  var ICON = {
    call: "M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25c1.1.37 2.3.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1l-2.2 2.2z",
    pin: "M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z",
    chat: "M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z"
  };
  function icon(n) { var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false"); s.setAttribute("class", "ic"); var p = document.createElementNS(NS, "path"); p.setAttribute("d", ICON[n]); s.appendChild(p); return s; }
  var $ = function (id) { return document.getElementById(id); };
  var DIG = "०१२३४५६७८९";
  function num(n) { return h("span", null, [bi(String(n), String(n).replace(/\d/g, function (d) { return DIG[d]; }))]); }

  /* ---------- data prep ---------- */
  var CATS = ["cert", "citizen", "biz", "loan", "legal", "id", "other"].filter(function (k) { return M.categories[k]; });
  function initial(mr) {
    var c = Array.from(mr), r = c[0] || "", n = c[1];
    if (n === "्" && c[2]) r += n + c[2]; else if (n && n >= "ा" && n <= "ौ") r += n;
    return r;
  }
  function fold(t) { return t.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/sh/g, "s").replace(/ph/g, "f").replace(/z/g, "j").replace(/([bcdgjkpt])h/g, "$1").replace(/([a-z])\1+/g, "$1"); }
  function norm(t) {
    t = String(t || "").normalize("NFC").toLowerCase().replace(/[‌‍़]/g, "").replace(/ँ/g, "ं");
    return fold(t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")).replace(/\s+/g, " ").trim();
  }
  var SV = {};
  M.services.forEach(function (s, i) {
    s._i = i; SV[s.slug] = s;
    var aad = s.slug === "aadhaar-update-correction";
    s._en = aad ? "Aadhaar update help" : s.name; s._mr = aad ? "आधार अपडेट मदत" : (s.nameMr || s.name);
    s._a = norm(s.name + (aad ? " " + s._en : "")); s._b = norm(s.nameMr); s._k = norm(s.keywords); s._m = norm(s.summary);
    s._loan = s.category === "loan" || /loan/i.test(s.slug);
  });
  var CAT_INI = {}; CATS.forEach(function (k) { CAT_INI[k] = initial(M.categories[k].nameMr); });
  var CAT_N = {}; CATS.forEach(function (k) { CAT_N[k] = M.services.filter(function (s) { return s.category === k; }).length; });
  var AUD = (M.audiences || []).filter(function (a) { return a.services && a.services.length; });
  var AUD_SET = {}; AUD.forEach(function (a) { AUD_SET[a.key] = {}; a.services.forEach(function (x) { AUD_SET[a.key][x] = 1; }); });

  /* ---------- state + URL ---------- */
  var S = { lang: "en", q: "", cat: "", aud: "", s: "" };
  var pushed = false, lastTrigger = null;
  var wideMQ = window.matchMedia("(min-width:1024px)");
  var rmMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  function readURL() {
    var p = new URLSearchParams(location.search);
    S.q = (p.get("q") || "").slice(0, 80);
    var c = p.get("cat") || ""; S.cat = (c === "all" || CATS.indexOf(c) > -1) ? c : "";
    var f = p.get("for") || ""; S.aud = AUD_SET[f] ? f : "";
    var s = p.get("s") || ""; S.s = SV[s] ? s : "";
    S.lang = p.get("lang") === "mr" ? "mr" : "en";
  }
  function urlNow() {
    var p = new URLSearchParams();
    if (S.q) p.set("q", S.q); if (S.cat) p.set("cat", S.cat); if (S.aud) p.set("for", S.aud); if (S.s) p.set("s", S.s); if (S.lang === "mr") p.set("lang", "mr");
    var q = p.toString(); return location.pathname + (q ? "?" + q : "");
  }
  function sync(push) { var u = urlNow(); if (push) history.pushState({ e: 1 }, "", u); else history.replaceState(null, "", u); }
  function t(en, mr) { return S.lang === "mr" ? mr : en; }
  function setLang(l) {
    S.lang = l; doc.lang = l; doc.setAttribute("data-lang", l);
    document.querySelectorAll(".lang button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-set") === l)); });
  }

  /* ---------- WhatsApp ---------- */
  function wa(phone, text) { return "https://wa.me/" + phone.whatsapp + "?text=" + encodeURIComponent(text); }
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

  /* ---------- hours (rule: no open-now claim unless confirmed) ---------- */
  function hours() {
    var H = B.hours;
    var base = { open: null, en: "Hours are being confirmed. Please call before visiting.", mr: "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.", sen: "Hours being confirmed · call first", smr: "वेळा निश्चित होत आहेत · आधी फोन करा" };
    if (!H || !H.confirmed) return base;
    try {
      var f = new Intl.DateTimeFormat("en-GB", { timeZone: H.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()), g = {};
      f.forEach(function (p) { g[p.type] = p.value; });
      var now = (+g.hour % 24) * 60 + +g.minute, i = H.week.findIndex(function (d) { return d.day === g.weekday; });
      var tm = function (x) { var a = x.split(":"), hr = +a[0]; return (hr % 12 || 12) + (+a[1] ? ":" + a[1] : "") + (hr < 12 ? " am" : " pm"); };
      var mins = function (x) { var a = x.split(":"); return +a[0] * 60 + +a[1]; };
      var d = H.week[i];
      if (d && d.open && now >= mins(d.open) && now < mins(d.close)) return { open: true, en: "Open now · closes " + tm(d.close), mr: "सध्या उघडे · " + tm(d.close) + " ला बंद", sen: "Open now · closes " + tm(d.close), smr: "सध्या उघडे · " + tm(d.close) + " ला बंद" };
      for (var k = 0; k < 8; k++) { var n = H.week[(i + k + (k === 0 && d && d.open && now < mins(d.open) ? 0 : 1)) % 7]; if (n && n.open) { var lab = n.day.slice(0, 3); return { open: false, en: "Closed · opens " + lab + " " + tm(n.open), mr: "बंद · " + lab + " " + tm(n.open) + " ला उघडेल", sen: "Closed · opens " + lab + " " + tm(n.open), smr: "बंद · " + lab + " " + tm(n.open) + " ला उघडेल" }; } }
    } catch (e) { /* fall through */ }
    return base;
  }

  /* ---------- search ---------- */
  function rank(q) {
    var qn = norm(q), toks = qn.split(" ").filter(Boolean), out = [];
    M.services.forEach(function (s) {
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
  function resultsMode() { return !!(S.q || S.aud || S.cat === "all"); }
  function baseList() { // before category filter
    var l = S.q ? rank(S.q) : M.services.slice();
    if (S.aud) l = l.filter(function (s) { return AUD_SET[S.aud][s.slug]; });
    return l;
  }
  function visibleList() { var l = baseList(); if (S.cat && S.cat !== "all") l = l.filter(function (s) { return s.category === S.cat; }); return l; }

  /* ---------- views ---------- */
  var elView, elInput, elLive, elAudRow, liveT;
  function say(txt) { clearTimeout(liveT); liveT = setTimeout(function () { elLive.textContent = txt; }, 300); }
  function motionOK() { return !rmMQ.matches; }

  function detail(s) {
    var d = h("div", { class: "detail", id: "d-" + s.slug });
    var hd = h("h3", { tabindex: "-1", class: "d-h" }, [h("span", { class: "d-en", lang: "en", text: s._en }), h("span", { class: "d-mr", lang: "mr", text: s._mr })]);
    d.appendChild(hd);
    if (s.slug === "aadhaar-update-correction") d.appendChild(h("p", { class: "d-note" }, [bi("Aadhaar update help only. We are a private centre.", "फक्त आधार अपडेट मदत. आम्ही खासगी केंद्र आहोत.")]));
    d.appendChild(h("p", { class: "d-sum", lang: "en", text: s.summary }));
    var docs = h("div", { class: "d-docs" });
    docs.appendChild(h("h4", null, [bi("Bring these", "हे सोबत आणा")]));
    if (s.docCount > 0) docs.appendChild(h("ol", null, s.documents.map(function (x) { return h("li", { text: x, lang: "en" }); })));
    else {
      docs.appendChild(h("p", null, [bi("We'll send you the exact document list on WhatsApp.", "आम्ही तुम्हाला कागदपत्रांची अचूक यादी WhatsApp वर पाठवू.")]));
      docs.appendChild(link("btn ghost", wa(P[0], msg("list", s)), [icon("chat"), bi("Send me the list", "यादी पाठवा")], true));
    }
    d.appendChild(docs);
    d.appendChild(h("p", { class: "d-fee" }, [h("b", null, [s.fee ? bi("Fee: " + s.fee + ". ", "शुल्क: " + s.fee + ". ") : bi("Fee: ask us. ", "शुल्क: विचारा. ")]), bi("Official government fee + our service charge, told before we start. ", "अधिकृत सरकारी शुल्क + आमचे सेवा शुल्क, काम सुरू करण्याआधी सांगतो. "), link("ulink", wa(P[0], msg("fee", s)), [bi("Ask the fee", "शुल्क विचारा")], true)]));
    if (s._loan) d.appendChild(h("p", { class: "loan" }, [bi(LOANNOTE[0], LOANNOTE[1])]));
    var act = h("div", { class: "d-act" });
    act.appendChild(link("btn wa", wa(P[0], msg("primary", s)), [icon("chat"), bi("Check my documents free on WhatsApp", "WhatsApp वर कागदपत्रे मोफत तपासा")], true));
    act.appendChild(link("btn ghost", "tel:" + P[0].e164, [icon("call"), h("span", { text: t("Call ", "फोन ") + P[0].display })]));
    if (P[1]) act.appendChild(h("p", { class: "busy" }, [bi("Line busy? ", "लाईन व्यस्त? "), h("b", { text: P[1].display }), " ", link("pill", "tel:" + P[1].e164, [bi("Call", "फोन")]), link("pill", wa(P[1], msg("primary", s)), [bi("WhatsApp", "WhatsApp")], true)]));
    d.appendChild(act);
    d.appendChild(link("ulink all", s.url, [bi("All details →", "सर्व तपशील →")]));
    return d;
  }

  function row(s) {
    var open = S.s === s.slug, b;
    var li = h("li", { class: "row-li" + (open ? " is-open" : "") });
    b = h("button", { type: "button", class: "row", "data-nav": "1", "data-slug": s.slug, "aria-expanded": String(open), "aria-controls": open ? "d-" + s.slug : null, tabindex: "-1" }, [
      h("span", { class: "badge", lang: "mr", "aria-hidden": "true", text: CAT_INI[s.category] }),
      h("span", { class: "rn" }, [h("span", { class: "rn-en", lang: "en", text: s._en }), h("span", { class: "rn-mr", lang: "mr", text: s._mr })])
    ]);
    li.appendChild(b);
    if (open && !wideMQ.matches) li.appendChild(detail(s));
    return li;
  }

  function pane(list) {
    var s = S.s && SV[S.s];
    var p = h("div", { class: "pane", "aria-live": "off" });
    if (s && list.indexOf(s) > -1) p.appendChild(detail(s));
    else p.appendChild(h("p", { class: "pane-empty" }, [bi("Pick a service on the left to see the documents to bring, then check them free on WhatsApp.", "डावीकडील सेवा निवडा: कागदपत्रे दिसतील, मग WhatsApp वर मोफत तपासा.")]));
    return p;
  }

  function listView(list) {
    var lv = h("div", { class: "lv" });
    lv.appendChild(h("ul", { class: "list", role: "list" }, list.map(row)));
    if (wideMQ.matches) lv.appendChild(pane(list));
    if (list.some(function (s) { return s._loan; })) lv.insertBefore(h("p", { class: "loan" }, [bi(LOANNOTE[0], LOANNOTE[1])]), lv.firstChild);
    return lv;
  }

  function askTile() {
    return h("li", { class: "tile ask" }, [link("tile-b ask-b", wa(P[0], msg("generic")), [icon("chat"), h("span", { class: "tn" }, [h("span", { class: "tn-en", lang: "en", text: "Not listed? Ask us" }), h("span", { class: "tn-mr", lang: "mr", text: "यादीत नाही? विचारा" })])], true)]);
  }

  function tilesView() {
    var openCat = S.cat && S.cat !== "all" ? S.cat : (S.s ? SV[S.s].category : "");
    var ul = h("ul", { class: "tiles", role: "list" });
    CATS.forEach(function (k) {
      var c = M.categories[k], open = openCat === k;
      var li = h("li", { class: "tile" + (open ? " is-open" : ""), "data-cat": k });
      li.style.setProperty("--n", CAT_N[k]);
      var b = h("button", { type: "button", class: "tile-b", "data-nav": "1", "data-cat": k, "aria-expanded": String(open), "aria-controls": open ? "p-" + k : null }, [
        h("span", { class: "ini", lang: "mr", "aria-hidden": "true", text: CAT_INI[k] }),
        h("span", { class: "cnt" }, [num(CAT_N[k])]),
        h("span", { class: "tn" }, [h("span", { class: "tn-en", lang: "en", text: c.name }), h("span", { class: "tn-mr", lang: "mr", text: c.nameMr })])
      ]);
      li.appendChild(b);
      if (open) {
        var pn = h("div", { class: "panel", id: "p-" + k, role: "region", "aria-label": c.name });
        pn.appendChild(listView(M.services.filter(function (s) { return s.category === k; })));
        li.appendChild(pn);
      }
      ul.appendChild(li);
    });
    ul.appendChild(askTile());
    return ul;
  }

  function resultsView() {
    var base = baseList(), list = visibleList(), box = h("div", { class: "results" });
    var chips = h("div", { class: "chips cats", role: "group", "aria-label": t("Category", "प्रकार") });
    function chip(key, en, mr, n) {
      var on = (S.cat || "all") === key || (key === "all" && !S.cat);
      chips.appendChild(h("button", { type: "button", class: "chip", "data-catf": key, "aria-pressed": String(on) }, [bi(en, mr), " ", h("span", { class: "c" }, [num(n)])]));
    }
    chip("all", "All", "सर्व", base.length);
    CATS.forEach(function (k) { var n = base.filter(function (s) { return s.category === k; }).length; if (n || S.cat === k) chip(k, M.categories[k].name, M.categories[k].nameMr, n); });
    box.appendChild(chips);
    if (!list.length) {
      var q = S.q.replace(/\d{6,}/g, "").trim();
      box.appendChild(h("div", { class: "empty" }, [
        h("p", { class: "empty-h" }, [bi("No match in our list.", "यादीत जुळणारे नाही.")]),
        h("p", null, [bi("Not in our list? Ask us on WhatsApp. We'll tell you if we can help.", "यादीत नाही? WhatsApp वर विचारा. मदत करता येईल का ते सांगू.")]),
        link("btn wa", wa(P[0], q ? msg("empty", null, q) : msg("generic")), [icon("chat"), bi("Ask us on WhatsApp", "WhatsApp वर विचारा")], true),
        h("button", { type: "button", class: "btn ghost", "data-act": "reset" }, [bi("Show all services", "सर्व सेवा दाखवा")])
      ]));
    } else box.appendChild(listView(list));
    return box;
  }

  function audRow() {
    var r = h("div", { class: "chips aud", role: "group", "aria-label": t("Who is it for?", "कोणासाठी?") }), lab = h("span", { class: "for-l" }, [bi("For:", "कोणासाठी:")]);
    r.appendChild(lab);
    r.appendChild(h("button", { type: "button", class: "chip all", "data-act": "all", "aria-pressed": String(S.cat === "all" && !S.q && !S.aud) }, [bi("All ", "सर्व "), num(M.services.length)]));
    AUD.forEach(function (a) { r.appendChild(h("button", { type: "button", class: "chip", "data-aud": a.key, "aria-pressed": String(S.aud === a.key) }, [bi(a.en, a.mr), " ", h("span", { class: "c" }, [num(a.services.length)])])); });
    return r;
  }

  function renderView(flipFrom) {
    var mode = resultsMode();
    elView.textContent = "";
    elView.className = "view " + (mode ? "is-results" : "is-tiles");
    elView.appendChild(mode ? resultsView() : tilesView());
    var old = elAudRow; elAudRow = audRow(); old.replaceWith(elAudRow);
    var cnt = mode ? visibleList().length : M.services.length;
    var cm = cnt + (cnt === 1 ? " service" : " services"), mr = String(cnt).replace(/\d/g, function (d) { return DIG[d]; }) + " सेवा";
    say(S.lang === "mr" ? mr : cm);
    if (flipFrom && motionOK()) flip(flipFrom);
  }
  function rects() { var r = {}; elView.querySelectorAll(".tile[data-cat]").forEach(function (e) { r[e.getAttribute("data-cat")] = e.getBoundingClientRect(); }); return r; }
  function flip(from) {
    elView.querySelectorAll(".tile[data-cat]").forEach(function (e) {
      var a = from[e.getAttribute("data-cat")]; if (!a) return; var b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) < 2) return;
      e.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 200, easing: "ease-out" });
    });
  }

  /* ---------- trust rail + dock ---------- */
  function renderRail() {
    var r = $("rail"), hr = hours(); r.textContent = "";
    var c = h("div", { class: "card" });
    c.appendChild(h("div", { class: "card-top" }, [
      h("img", { class: "card-logo", src: "../" + B.logo.src, width: "240", height: "193", alt: B.logo.alt }),
      h("div", null, [h("p", { class: "card-name", text: B.name }), h("p", { class: "card-mr", lang: "mr", text: B.nameMr })])
    ]));
    c.appendChild(h("p", { class: "card-priv" }, [bi("Private facilitation centre, not a government office.", "खासगी सुविधा केंद्र, सरकारी कार्यालय नाही.")]));
    var dl = h("dl", { class: "card-dl" });
    dl.appendChild(h("dt", null, [bi("Visit", "भेट द्या")]));
    dl.appendChild(h("dd", null, [h("span", { text: [B.address.line1, B.address.line2, B.address.locality + ", " + B.address.city + " " + B.address.postalCode].join(", ") }), h("br"), h("span", { class: "lm" }, [bi(B.landmark + ".", "इंडियन कॅन्सर सोसायटीसमोर.")]), " ", link("ulink", B.directions, [bi("Get directions ↗", "दिशा पाहा ↗")], true)]));
    dl.appendChild(h("dt", null, [bi("Hours", "वेळ")]));
    dl.appendChild(h("dd", { class: "hrs" + (hr.open === null ? " tbc" : "") }, [h("span", { class: "dot", "aria-hidden": "true" }), bi(hr.en, hr.mr)]));
    dl.appendChild(h("dt", null, [bi("Languages", "भाषा")]));
    dl.appendChild(h("dd", null, [bi("We speak मराठी · हिंदी · English", "आम्ही बोलतो: मराठी · हिंदी · English")]));
    c.appendChild(dl);
    var nums = h("div", { class: "nums" });
    P.forEach(function (p, i) {
      nums.appendChild(h("div", { class: "numrow" }, [
        h("div", { class: "numt" }, [h("b", { text: p.display }), h("small", null, [i ? bi("Line busy? Try this one", "लाईन व्यस्त? हा नंबर वापरा") : bi("Main number", "मुख्य नंबर")])]),
        link("btn wa sm", wa(p, msg("generic")), [icon("chat"), h("span", { text: "WhatsApp" })], true),
        link("btn ghost sm", "tel:" + p.e164, [icon("call"), bi("Call", "फोन")])
      ]));
    });
    c.appendChild(nums);
    c.appendChild(h("p", { class: "card-promise" }, [bi("Free document check on WhatsApp.", "WhatsApp वर कागदपत्रांची मोफत तपासणी.")]));
    c.appendChild(h("h2", { class: "card-h" }, [bi("How it works", "कसे काम चालते")]));
    var st = [["Send photos on WhatsApp.", "WhatsApp वर फोटो पाठवा."], ["We check them free.", "आम्ही मोफत तपासतो."], ["Visit once with the originals.", "मूळ कागदपत्रांसह एकदा भेट द्या."], ["We follow up until it's done.", "काम होईपर्यंत पाठपुरावा करतो."]];
    c.appendChild(h("ol", { class: "steps" }, st.map(function (x) { return h("li", null, [bi(x[0], x[1])]); })));
    c.appendChild(h("p", { class: "card-fee" }, [h("b", null, [bi("Fee: ", "शुल्क: ")]), bi("Official government fee + our service charge, told before we start.", "अधिकृत सरकारी शुल्क + आमचे सेवा शुल्क, काम सुरू करण्याआधी सांगतो.")]));
    c.appendChild(h("p", { class: "card-priv2" }, [bi("This website keeps nothing about you: no forms, no tracking cookies, and search runs on your phone. Your papers go only into your WhatsApp chat with us.", "ही वेबसाईट तुमची कोणतीही माहिती साठवत नाही: फॉर्म नाही, ट्रॅकिंग कुकीज नाहीत, आणि शोध तुमच्या फोनवरच चालतो. तुमची कागदपत्रे फक्त आमच्याशी तुमच्या WhatsApp चॅटमध्ये जातात.")]));
    var slots = [];
    if (B.centreId) slots.push(h("li", null, [bi("Centre ID " + B.centreId, "केंद्र क्रमांक " + B.centreId)]));
    if (B.since) slots.push(h("li", null, [bi("Serving Parel since " + B.since, "परळमध्ये " + B.since + " पासून सेवेत")]));
    if (B.googleReviewUrl) slots.push(h("li", null, [link("ulink", B.googleReviewUrl, [bi("Read our Google reviews", "आमचे Google रिव्ह्यू वाचा")], true)]));
    if (slots.length) c.appendChild(h("ul", { class: "slots" }, slots));
    if (B.shopPhoto) c.appendChild(h("img", { class: "shop", src: "../" + B.shopPhoto, alt: t("Our shop front and board", "आमच्या दुकानाचा दर्शनी भाग"), loading: "lazy" }));
    var posters = (B.posters || []).filter(function (p) { return !/aadhaar/i.test(p.key); });
    if (posters.length) {
      var pf = h("figure", { class: "posters" });
      var row2 = h("div", { class: "pt" });
      posters.forEach(function (p) { row2.appendChild(link("pl", "../" + p.src, [h("img", { src: "../" + p.src, width: String(p.width), height: String(p.height), alt: p.key === "fssai-food-licence" ? t("Our FSSAI food licence poster", "आमचे फूड लायसन्स पोस्टर") : t("Our certificates poster", "आमचे प्रमाणपत्रे पोस्टर"), loading: "lazy" })], true)); });
      pf.appendChild(row2);
      pf.appendChild(h("figcaption", null, [bi("Our posters at the counter. Call or WhatsApp only the numbers above.", "आमची काउंटरवरील पोस्टर्स. फोन किंवा WhatsApp फक्त वर दिलेल्या नंबरवर करा.")]));
      c.appendChild(pf);
    }
    r.appendChild(c);
  }
  function renderDock() {
    var d = $("dock"), hr = hours(); d.textContent = "";
    d.appendChild(h("p", { class: "dock-s" }, [h("span", { class: "dot" + (hr.open === null ? " tbc" : ""), "aria-hidden": "true" }), bi(hr.sen, hr.smr)]));
    d.appendChild(h("div", { class: "dock-b" }, [
      link("btn ghost", B.directions, [icon("pin"), bi("Directions", "दिशा")], true),
      link("btn ghost", "tel:" + P[0].e164, [icon("call"), bi("Call", "फोन")]),
      link("btn wa", wa(P[0], msg("generic")), [icon("chat"), h("span", { text: "WhatsApp" })], true)
    ]));
    d.removeAttribute("hidden");
  }

  /* ---------- actions ---------- */
  function afterRender(focusSel) {
    var navs = elView.querySelectorAll("[data-nav]"), foc = null;
    if (!navs.length) return;
    navs.forEach(function (n) { if (n.classList.contains("row")) n.tabIndex = -1; });
    var rows = elView.querySelectorAll(".row"); if (rows.length) { var cur = elView.querySelector(".row[aria-expanded=true]") || rows[0]; cur.tabIndex = 0; }
    if (focusSel) { foc = elView.querySelector(focusSel); if (foc) foc.focus({ preventScroll: true }); }
  }
  function render(opts) {
    opts = opts || {};
    var from = opts.flip ? rects() : null;
    renderView(from);
    afterRender(opts.focus);
    if (opts.scroll) {
      var tgt = opts.scroll === "tile" ? elView.querySelector(".tile.is-open") : elView.querySelector(".row[aria-expanded=true]");
      if (tgt) tgt.scrollIntoView({ block: opts.scroll === "tile" ? "start" : "nearest", behavior: motionOK() ? "smooth" : "auto" });
    }
    if (opts.head) { var hd = elView.querySelector(".detail .d-h"); if (hd) { hd.focus({ preventScroll: true }); if (motionOK()) hd.parentNode.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 160, easing: "ease-out" }); } }
  }
  function openDetail(slug, tr) {
    var had = !!S.s; S.s = slug;
    if (!resultsMode()) S.cat = SV[slug].category;
    if (had) sync(false); else { sync(true); pushed = true; }
    lastTrigger = tr || slug;
    render({ head: true, scroll: "row" });
  }
  function closeDetail(focusRow) {
    var slug = S.s; if (!slug) return;
    if (pushed) { pushed = false; history.back(); return; } // popstate renders
    S.s = ""; sync(false); render({ focus: focusRow ? '.row[data-slug="' + slug + '"]' : null });
  }
  function toggleTile(k) {
    var open = S.cat === k || (!S.cat && S.s && SV[S.s].category === k);
    S.s = ""; pushed = false; S.cat = open ? "" : k; sync(false);
    render({ flip: true, scroll: open ? null : "tile", focus: '.tile-b[data-cat="' + k + '"]' });
  }
  function setQuery(v) {
    if (v && !S.q) S.cat = ""; // a new search starts across all categories
    S.q = v; S.s = ""; pushed = false;
    sync(false); render();
  }
  function reset() { S.q = ""; S.cat = ""; S.aud = ""; S.s = ""; pushed = false; elInput.value = ""; sync(false); render({ flip: true }); }

  /* ---------- build the shell ---------- */
  function build() {
    var dir = $("dir"); dir.textContent = "";
    var form = h("form", { class: "search", role: "search", action: "#" });
    elInput = h("input", { type: "search", id: "q", name: "q", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search", placeholder: "caste, gumasta, पॅन, rent…" });
    var lbl = h("label", { for: "q", class: "sr", id: "q-l" });
    form.appendChild(lbl); form.appendChild(elInput);
    form.appendChild(h("span", { class: "kbd", "aria-hidden": "true", text: "/" }));
    elLive = h("p", { class: "sr", "aria-live": "polite", role: "status" });
    elAudRow = h("div"); elView = h("div", { class: "view" });
    var thumb = h("nav", { class: "thumb", "aria-label": t("Jump to category", "प्रकारावर जा") }, CATS.map(function (k) {
      return h("a", { href: "?cat=" + k, "data-cat": k, "aria-label": M.categories[k].name + " / " + M.categories[k].nameMr }, [h("span", { lang: "mr", class: "ti", text: CAT_INI[k] })]);
    }));
    dir.appendChild(h("div", { class: "dir-main" }, [form, elAudRow, h("div", { class: "vw" }, [thumb, elView])]));
    dir.appendChild(elLive);
    var dock = h("nav", { class: "dock", id: "dock", "aria-label": "Contact", hidden: true }); document.body.appendChild(dock);
    updateLabel();
    elInput.value = S.q;

    elInput.addEventListener("input", function () { setQuery(elInput.value.trim()); });
    form.addEventListener("submit", function (e) { e.preventDefault(); var f = elView.querySelector(".row,.tile-b"); if (f) f.focus(); });
    elInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { var f = elView.querySelector(".row") || elView.querySelector(".tile-b"); if (f) { e.preventDefault(); f.focus(); } }
      else if (e.key === "Escape" && elInput.value) { elInput.value = ""; setQuery(""); }
    });
    dir.addEventListener("click", function (e) {
      var th = e.target.closest(".thumb a"); if (th) { e.preventDefault(); var k = th.getAttribute("data-cat"); if (resultsMode()) { S.q = ""; S.aud = ""; elInput.value = ""; } S.cat = ""; toggleTile(k); return; }
      var tb = e.target.closest(".tile-b[data-cat]"); if (tb) { toggleTile(tb.getAttribute("data-cat")); return; }
      var rw = e.target.closest(".row"); if (rw) { var sl = rw.getAttribute("data-slug"); if (S.s === sl) closeDetail(true); else openDetail(sl, sl); return; }
      var au = e.target.closest("[data-aud]"); if (au) { var key = au.getAttribute("data-aud"); S.aud = S.aud === key ? "" : key; if (S.cat === "all") S.cat = ""; S.s = ""; pushed = false; sync(false); render({ flip: true }); return; }
      var cf = e.target.closest("[data-catf]"); if (cf) { var v = cf.getAttribute("data-catf"); S.cat = v === "all" ? (S.q || S.aud ? "" : "all") : v; S.s = ""; pushed = false; sync(false); render(); return; }
      var ac = e.target.closest("[data-act]"); if (ac) { if (ac.getAttribute("data-act") === "all") { S.q = ""; S.aud = ""; S.s = ""; S.cat = S.cat === "all" ? "" : "all"; elInput.value = ""; pushed = false; sync(false); render({ flip: true }); } else reset(); }
    });
    // roving focus + arrows
    elView.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "Escape") { if (S.s) { e.preventDefault(); closeDetail(true); } return; }
      if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].indexOf(k) < 0) return;
      var cur = e.target.closest("[data-nav]"); if (!cur) return;
      var all = Array.prototype.slice.call(elView.querySelectorAll("[data-nav]")), i = all.indexOf(cur);
      if ((k === "ArrowLeft" || k === "ArrowRight") && cur.classList.contains("row")) return;
      var n = k === "ArrowDown" || k === "ArrowRight" ? i + 1 : k === "ArrowUp" || k === "ArrowLeft" ? i - 1 : k === "Home" ? 0 : all.length - 1;
      if (n < 0) { e.preventDefault(); elInput.focus(); return; }
      if (all[n]) { e.preventDefault(); all[n].focus(); }
    });
    elView.addEventListener("focusin", function (e) { var r = e.target.closest && e.target.closest(".row"); if (r) { elView.querySelectorAll(".row").forEach(function (x) { x.tabIndex = -1; }); r.tabIndex = 0; } });
  }
  function updateLabel() { $("q-l").textContent = t("Search all services, in English or मराठी", "सर्व सेवा शोधा, मराठी किंवा English मध्ये"); }

  /* ---------- boot ---------- */
  readURL(); setLang(S.lang);
  document.querySelectorAll(".n").forEach(function (e, i) { e.textContent = i % 2 ? String(M.services.length).replace(/\d/g, function (d) { return DIG[d]; }) : String(M.services.length); });
  build(); renderRail(); renderDock(); render();
  if (S.s) { var r0 = elView.querySelector(".row[aria-expanded=true]"); if (r0) setTimeout(function () { r0.scrollIntoView({ block: "center", behavior: "auto" }); }, 0); }

  document.querySelectorAll(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-set")); sync(false); updateLabel(); renderRail(); renderDock(); render({}); });
  });
  window.addEventListener("popstate", function () { pushed = false; readURL(); elInput.value = S.q; setLang(S.lang); render({ scroll: S.s ? "row" : null }); });
  wideMQ.addEventListener("change", function () { render(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var a = document.activeElement, tg = a && a.tagName;
      if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT" || (a && a.isContentEditable)) return;
      e.preventDefault(); elInput.focus(); elInput.select();
    } else if (e.key === "Escape" && S.s && !elView.contains(document.activeElement)) { closeDetail(true); }
  });
})();
