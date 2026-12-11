/* Concept D · Service board. Reads window.MATOSHREE (data.js). DOM built with createElement/textContent only. */
(function () {
  "use strict";
  var D = window.MATOSHREE; if (!D) return;
  var doc = document, root = doc.documentElement;
  root.classList.add("js");
  var svcs = D.services, brand = D.brand, cats = D.categories, catKeys = Object.keys(cats);
  var auds = (D.audiences || []).filter(function (a) { return a.services && a.services.length; });
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wide = matchMedia("(min-width: 1024px)");
  var $ = function (id) { return doc.getElementById(id); };

  var T = {
    en: {
      services: "Services", all: "All", forL: "For", ph: "Type a service: caste, gumasta, pan…", search: "Search services",
      papers: function (n) { return n + " papers"; }, wlist: "list on WhatsApp", clear: "Show all", showing: function (n) { return n + (n === 1 ? " service" : " services"); },
      close: "Close", docs: "Documents to bring", nolist: "We'll send you the exact document list on WhatsApp.", asklist: "Ask for the list on WhatsApp",
      fee: "Fee", ask: "Ask us", feeNote: "Official government fee + our service charge, told before we start.", askfee: "Ask the fee on WhatsApp",
      more: "All details", loan: "We help with loan paperwork only. We are not a bank or lender and do not approve loans.",
      aadhaar: "Aadhaar update help", sendPapers: "Send papers on WhatsApp", noRes: "Not in our list?", noRes2: "Ask us on WhatsApp", askUs: "Ask on WhatsApp",
      busy: "Line busy?", call: "Call", openNow: "Open now · closes ", closed: "Closed · opens ", conf: "Hours are being confirmed. Please call before visiting.",
      posterNo: "Call or WhatsApp only the numbers above.", since: "Serving Parel since ", centre: "Centre ID ", reviews: "Read our Google reviews", shop: "Our shop front"
    },
    mr: {
      services: "सेवा", all: "सर्व", forL: "कोणासाठी", ph: "सेवा शोधा: जात, गुमास्ता, पॅन…", search: "सेवा शोधा",
      papers: function (n) { return dn(n) + " कागदपत्रे"; }, wlist: "यादी WhatsApp वर", clear: "सर्व दाखवा", showing: function (n) { return dn(n) + " सेवा"; },
      close: "बंद करा", docs: "सोबत आणायची कागदपत्रे", nolist: "लागणाऱ्या कागदपत्रांची अचूक यादी आम्ही WhatsApp वर पाठवू.", asklist: "यादी WhatsApp वर मागवा",
      fee: "शुल्क", ask: "विचारा", feeNote: "अधिकृत सरकारी शुल्क + आमचे सेवा शुल्क, काम सुरू करण्याआधी सांगतो.", askfee: "शुल्क WhatsApp वर विचारा",
      more: "संपूर्ण माहिती", loan: "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही.",
      aadhaar: "आधार अपडेट मदत", sendPapers: "WhatsApp वर कागदपत्रे पाठवा", noRes: "आमच्या यादीत नाही?", noRes2: "WhatsApp वर विचारा", askUs: "WhatsApp वर विचारा",
      busy: "लाईन व्यस्त?", call: "फोन", openNow: "आत्ता उघडे · बंद होते ", closed: "बंद · उघडते ", conf: "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.",
      posterNo: "फक्त वर दिलेल्या क्रमांकांवरच फोन किंवा WhatsApp करा.", since: "परळमध्ये सेवेत, सुरुवात ", centre: "केंद्र आयडी ", reviews: "आमचे Google रिव्ह्यू वाचा", shop: "आमचे दुकान"
    }
  };
  function dn(n) { return String(n).replace(/\d/g, function (d) { return "०१२३४५६७८९".charAt(+d); }); }
  var state = { q: "", cat: "", aud: "", s: "", lang: "en" };
  function t() { return T[state.lang]; }

  /* ---------- helpers ---------- */
  function el(tag, cls, text, attrs) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  var NS = "http://www.w3.org/2000/svg";
  function icon(kind) {
    var s = doc.createElementNS(NS, "svg"); s.setAttribute("class", "ic"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    var p = doc.createElementNS(NS, "path");
    if (kind === "wa") {
      p.setAttribute("d", "M12 2.5a9.5 9.5 0 0 0-8.1 14.4L2.500 21.500l4.700-1.200A9.500 9.500 0 1 0 12 2.500z"); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2"); p.setAttribute("stroke-linejoin", "round");
      var q = doc.createElementNS(NS, "path"); q.setAttribute("d", "M8.600 7.600c-.4 0-.9.2-1.100.8-.5 1.300.5 3.100 2 4.600 1.500 1.500 3.300 2.500 4.600 2 .6-.2.8-.7.8-1.100l-1.700-.9-.9.900c-1-.3-2.400-1.700-2.700-2.700l.9-.9z"); q.setAttribute("fill", "currentColor");
      s.appendChild(p); s.appendChild(q); return s;
    }
    p.setAttribute("d", "M6.600 3h3l1.300 4.200-2 1.300a11 11 0 0 0 5.600 5.600l1.300-2 4.200 1.300v3a2.600 2.600 0 0 1-2.800 2.600A16.600 16.600 0 0 1 3.900 5.800 2.600 2.600 0 0 1 6.600 3z"); p.setAttribute("fill", "currentColor");
    s.appendChild(p); return s;
  }
  function waUrl(i, text) { return "https://wa.me/" + brand.phones[i].whatsapp + "?text=" + encodeURIComponent(text); }
  function isLoan(s) { return s.category === "loan" || /loan/.test(s.slug); }
  function isAadhaar(s) { return /aadhaar/.test(s.slug); }
  function title(s) { return isAadhaar(s) ? T[state.lang].aadhaar : s.name; }
  function titleEn(s) { return isAadhaar(s) ? T.en.aadhaar : s.name; }
  function bySlug(sl) { for (var i = 0; i < svcs.length; i++) if (svcs[i].slug === sl) return svcs[i]; return null; }

  /* WhatsApp message templates (spec R2.0) */
  var MSG = {
    en: {
      main: function (s) { return "Hello Matoshree Enterprises, I need help with " + s + ". Please check my documents for free. I'll send photos here."; },
      list: function (s) { return "Hello Matoshree Enterprises, please send me the document list for " + s + "."; },
      fee: function (s) { return "Hello Matoshree Enterprises, what is the total fee (government fee + your service charge) for " + s + "?"; },
      loan: " I understand you help with documents only, not loan approval.",
      none: function (q) { return "Hello Matoshree Enterprises, do you help with \"" + q + "\"?"; },
      generic: "Hello Matoshree Enterprises, I'd like a free document check."
    },
    mr: {
      main: function (s) { return "नमस्कार मातोश्री एंटरप्रायझेस, मला " + s + " साठी मदत हवी आहे. कृपया माझी कागदपत्रे मोफत तपासा. फोटो इथेच पाठवत आहे."; },
      list: function (s) { return "नमस्कार, कृपया " + s + " साठी लागणाऱ्या कागदपत्रांची यादी पाठवा."; },
      fee: function (s) { return "नमस्कार, " + s + " साठी एकूण शुल्क (सरकारी शुल्क + सेवा शुल्क) किती?"; },
      loan: " तुम्ही फक्त कागदपत्रांसाठी मदत करता, कर्ज मंजूर करत नाही हे मला माहीत आहे.",
      none: function (q) { return "नमस्कार, तुम्ही \"" + q + "\" साठी मदत करता का?"; },
      generic: "नमस्कार, मला कागदपत्रांची मोफत तपासणी हवी आहे."
    }
  };
  function svcName(s) { return state.lang === "mr" ? s.nameMr : titleEn(s); }

  /* ---------- search ---------- */
  function nz(x) {
    x = (x || "").normalize("NFC").toLowerCase().replace(/[‌‍़]/g, "").replace(/ँ/g, "ं");
    return x.replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim();
  }
  function fold(x) {
    return x.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/ph/g, "f").replace(/sh/g, "s")
      .replace(/([tdbgk])h/g, "$1").replace(/z/g, "j").replace(/([a-z])\1+/g, "$1");
  }
  var nf = function (x) { return fold(nz(x)); };
  svcs.forEach(function (s) {
    var n1 = nf(s.name + (isAadhaar(s) ? " aadhaar update help" : "")), n2 = nz(s.nameMr), kw = nf(s.keywords), sm = nf(s.summary);
    s._ix = { name: n1, mr: n2, kw: kw, sum: sm, nameW: (n1 + " " + n2).split(" "), kwW: kw.split(" ") };
  });
  function wordStart(arr, t) { for (var i = 0; i < arr.length; i++) if (arr[i].indexOf(t) === 0) return true; return false; }
  function tokScore(ix, t) {
    if (wordStart(ix.nameW, t)) return 80;
    if (wordStart(ix.kwW, t)) return 60;
    if (ix.name.indexOf(t) > -1 || ix.mr.indexOf(t) > -1) return 40;
    if (ix.kw.indexOf(t) > -1) return 30;
    if (ix.sum.indexOf(t) > -1) return 10;
    return 0;
  }
  function score(ix, q, toks) {
    var tot = 0;
    for (var i = 0; i < toks.length; i++) { var v = tokScore(ix, toks[i]); if (!v) return 0; tot += v; }
    if (ix.name.indexOf(q) === 0 || ix.mr.indexOf(q) === 0) return 100;
    return tot / toks.length;
  }
  function audHas(slug) {
    for (var i = 0; i < auds.length; i++) if (auds[i].key === state.aud) return auds[i].services.indexOf(slug) > -1;
    return true;
  }
  function matches(skipCat) {
    var q = nf(state.q), toks = q ? q.split(" ") : [], out = [];
    svcs.forEach(function (s, i) {
      if (!skipCat && state.cat && s.category !== state.cat) return;
      if (state.aud && !audHas(s.slug)) return;
      var sc = 0;
      if (q) { sc = score(s._ix, q, toks); if (!sc) return; }
      out.push({ s: s, sc: sc, i: i });
    });
    if (q) out.sort(function (a, b) { return b.sc - a.sc || (b.s.popular ? 1 : 0) - (a.s.popular ? 1 : 0) || a.i - b.i; });
    return out;
  }

  /* ---------- build static board chrome ---------- */
  var mount = $("board-mount");
  mount.textContent = "";
  var bh = el("div", "bh"), bt = el("div", "bh__t"), h2 = el("h2"), count = el("span", "count", String(svcs.length));
  bt.appendChild(h2); bt.appendChild(count);
  var sw = el("div", "search"), lab = el("label", "sr", null, { "for": "q" }), input = el("input", null, null, { id: "q", type: "search", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search" });
  sw.appendChild(lab); sw.appendChild(input);
  bh.appendChild(bt); bh.appendChild(sw);
  var tabs = el("div", "tabs", null, { role: "group" }), aud = el("div", "aud", null, { role: "group" });
  var loanNote = el("p", "loannote"); loanNote.hidden = true;
  var fbar = el("div", "filterbar"), fmsg = el("span"), clearBtn = el("button", "clear", null, { type: "button" });
  fbar.appendChild(fmsg); fbar.appendChild(clearBtn);
  var list = el("div", "list"), live = el("p", "sr", null, { role: "status", "aria-live": "polite" });
  var askRow = el("div", "askrow");
  [tabs, aud, loanNote, fbar, list, askRow, el("div", "board__end"), live].forEach(function (n) { mount.appendChild(n); });
  var boardEl = $("board"); boardEl.insertBefore(bh, boardEl.firstChild);
  var winEl = $("window"), wdetail = $("wdetail");

  /* ---------- URL ---------- */
  function qs(withS) {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.cat) p.set("cat", state.cat);
    if (state.aud) p.set("for", state.aud);
    if (withS && state.s) p.set("s", state.s);
    if (state.lang === "mr") p.set("lang", "mr");
    var x = p.toString(); return location.pathname + (x ? "?" + x : "");
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    state.q = p.get("q") || ""; state.cat = cats[p.get("cat")] ? p.get("cat") : "";
    var f = p.get("for"); state.aud = auds.some(function (a) { return a.key === f; }) ? f : "";
    var s = p.get("s"); state.s = s && bySlug(s) ? s : "";
    state.lang = p.get("lang") === "mr" ? "mr" : "en";
  }
  function syncUrl() { history.replaceState(history.state, "", qs(true)); }

  /* ---------- rendering ---------- */
  var opener = "", focusRow = "";
  function papersLabel(s) { return s.docCount ? t().papers(s.docCount) : t().wlist; }
  function rowEl(s, withCat) {
    var li = el("li", state.s === s.slug && !wide.matches ? "is-open" : null);
    var open = state.s === s.slug;
    var b = el("button", "row", null, { type: "button", "aria-expanded": open ? "true" : "false", "data-slug": s.slug, tabindex: "-1" });
    if (open) b.setAttribute("aria-controls", "detail");
    var tx = el("span", "row__t");
    var n1 = el("span", "n-en", title(s) === s.name || state.lang === "en" ? titleEn(s) : titleEn(s), { lang: "en" });
    var n2 = el("span", "n-mr", s.nameMr, { lang: "mr" });
    tx.appendChild(n1); tx.appendChild(n2);
    if (withCat) tx.appendChild(el("span", "n-cat", cats[s.category] ? (state.lang === "mr" ? cats[s.category].nameMr : cats[s.category].name) : ""));
    b.appendChild(tx);
    var rr = el("span", "row__r");
    if (s.docCount) { var pl = state.lang === "mr" ? " कागदपत्रे" : " papers"; rr.appendChild(el("span", "rn", state.lang === "mr" ? dn(s.docCount) : String(s.docCount))); rr.appendChild(el("span", "rw", pl)); }
    else rr.appendChild(el("span", "rl", t().wlist));
    b.appendChild(rr);
    li.appendChild(b);
    if (open && !wide.matches) li.appendChild(buildDetail(s));
    return li;
  }
  function paint() {
    var L = t();
    root.lang = state.lang; root.setAttribute("data-lang", state.lang);
    h2.textContent = L.services; lab.textContent = L.search; input.placeholder = L.ph;
    if (input.value !== state.q) input.value = state.q;
    var res = matches(false), q = nf(state.q);
    // ensure open service is still visible
    if (state.s && !res.some(function (r) { return r.s.slug === state.s; })) { state.s = ""; if (history.state && history.state.d) history.replaceState({ d: 0 }, "", qs(false)); }
    setCount(res.length);
    // tabs (counts ignore the category filter itself)
    var base = matches(true), per = {};
    base.forEach(function (r) { per[r.s.category] = (per[r.s.category] || 0) + 1; });
    tabs.textContent = ""; tabs.setAttribute("aria-label", L.services);
    function tab(label, n, key) {
      var b = el("button", "tab", label, { type: "button", "aria-pressed": state.cat === key ? "true" : "false", "data-cat": key });
      b.appendChild(el("small", null, state.lang === "mr" ? dn(n) : String(n)));
      if (!n) b.setAttribute("data-zero", ""); tabs.appendChild(b);
    }
    tab(L.all, base.length, "");
    catKeys.forEach(function (k) { tab(state.lang === "mr" ? cats[k].nameMr : cats[k].name, per[k] || 0, k); });
    aud.textContent = ""; aud.setAttribute("aria-label", L.forL);
    aud.appendChild(el("span", "aud__l", L.forL));
    auds.forEach(function (a) { var ab = el("button", "tab", state.lang === "mr" ? a.mr : a.en, { type: "button", "aria-pressed": state.aud === a.key ? "true" : "false", "data-aud": a.key }); ab.appendChild(el("small", null, state.lang === "mr" ? dn(a.services.length) : String(a.services.length))); aud.appendChild(ab); });
    clearBtn.textContent = L.clear + " " + (state.lang === "mr" ? dn(svcs.length) : svcs.length);
    var filtered = !!(state.q || state.cat || state.aud);
    clearBtn.hidden = !filtered; fbar.hidden = !filtered; fmsg.textContent = filtered ? L.showing(res.length) : "";
    // loan note
    var anyLoan = res.some(function (r) { return isLoan(r.s); }), flat = !!q;
    loanNote.hidden = !(anyLoan && flat); loanNote.textContent = anyLoan && flat ? L.loan : "";
    // list
    list.textContent = "";
    if (!res.length) {
      var em = el("div", "empty"), qq = state.q.replace(/\d{6,}/g, "").trim();
      em.appendChild(el("p", null, L.noRes + " " + L.noRes2 + "."));
      var a = el("a", "btn btn--wa", null, { href: waUrl(0, MSG[state.lang].none(qq)), rel: "noopener" });
      a.appendChild(icon("wa")); a.appendChild(el("span", null, L.askUs)); em.appendChild(a); list.appendChild(em);
    } else if (q) {
      var ul = el("ul", "rows");
      res.forEach(function (r) { ul.appendChild(rowEl(r.s, true)); }); list.appendChild(ul);
    } else {
      catKeys.forEach(function (k) {
        var g = res.filter(function (r) { return r.s.category === k; }); if (!g.length) return;
        g.sort(function (a, b) { return (b.s.popular ? 1 : 0) - (a.s.popular ? 1 : 0) || a.i - b.i; });
        var sec = el("section", "grp"), hd = el("div", "grp__h");
        var hh = el("h3", null, state.lang === "mr" ? cats[k].nameMr : cats[k].name); hd.appendChild(hh);
        hd.appendChild(el("span", null, state.lang === "mr" ? dn(g.length) : String(g.length))); sec.appendChild(hd);
        if (k === "loan") sec.appendChild(el("p", "loannote loannote--grp", L.loan));
        var u = el("ul", "rows"); g.forEach(function (r) { u.appendChild(rowEl(r.s, false)); }); sec.appendChild(u); list.appendChild(sec);
      });
    }
    askRow.textContent = "";
    if (res.length) {
      var qa = state.q.replace(/\d{6,}/g, "").trim(), ar = el("a", "askrow__a", null, { href: waUrl(0, qa ? MSG[state.lang].none(qa) : MSG[state.lang].generic), rel: "noopener" });
      ar.appendChild(icon("wa")); ar.appendChild(el("span", null, L.noRes + " " + L.noRes2)); askRow.appendChild(ar);
    }
    // roving tabindex
    var rows = list.querySelectorAll(".row"), tgt = null;
    for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute("data-slug") === (focusRow || state.s)) tgt = rows[i];
    if (!tgt && rows.length) tgt = rows[0];
    if (tgt) tgt.setAttribute("tabindex", "0");
    // window detail (wide)
    wdetail.textContent = "";
    var s = state.s ? bySlug(state.s) : null;
    if (s && wide.matches) { wdetail.appendChild(buildDetail(s)); winEl.classList.add("has-detail"); } else winEl.classList.remove("has-detail");
    paintStatic();
    announce(res.length);
  }
  var lastCount = null;
  function setCount(n) {
    var txt = state.lang === "mr" ? dn(n) : String(n);
    if (count.textContent !== txt) {
      count.textContent = txt;
      if (lastCount !== null && !reduce) { count.classList.remove("flip"); void count.offsetWidth; count.classList.add("flip"); }
    }
    lastCount = n;
  }
  count.addEventListener("animationend", function () { count.classList.remove("flip"); });
  var annTimer;
  function announce(n) { clearTimeout(annTimer); annTimer = setTimeout(function () { live.textContent = t().showing(n); }, 300); }

  /* ---------- detail ---------- */
  function ctaBtn(cls, href, ic, label) {
    var a = el("a", "btn " + cls, null, { href: href, rel: href.indexOf("http") === 0 ? "noopener" : null });
    if (!a.getAttribute("rel")) a.removeAttribute("rel");
    if (ic) a.appendChild(icon(ic)); a.appendChild(el("span", null, label)); return a;
  }
  function chipA(href, label) { var a = el("a", "chip", label, { href: href }); if (href.indexOf("http") === 0) a.setAttribute("rel", "noopener"); return a; }
  function buildDetail(s) {
    var L = t(), M = MSG[state.lang], nm = svcName(s), loan = isLoan(s);
    var main = M.main(nm) + (loan ? M.loan : "");
    var d = el("div", "detail", null, { id: "detail", role: "region", "aria-labelledby": "dh" });
    var top = el("div", "detail__top"), hw = el("div");
    var h = el("h3", null, state.lang === "mr" ? s.nameMr : title(s), { id: "dh", tabindex: "-1", lang: state.lang });
    hw.appendChild(h);
    hw.appendChild(el("p", "alt", state.lang === "mr" ? title(s) : s.nameMr, { lang: state.lang === "mr" ? "en" : "mr" }));
    var cl = el("button", "close", L.close, { type: "button", "data-close": "1", "aria-label": L.close + ": " + nm });
    top.appendChild(hw); top.appendChild(cl); d.appendChild(top);
    d.appendChild(el("p", "sum", s.summary, { lang: "en" }));
    if (loan) d.appendChild(el("p", "note", L.loan));
    // contact
    var cta = el("div", "cta");
    var b1 = el("a", "btn btn--wa", null, { href: waUrl(0, main), rel: "noopener" }); b1.appendChild(icon("wa")); b1.appendChild(el("span", null, L.sendPapers));
    var b2 = el("a", "btn btn--call", null, { href: "tel:" + brand.phones[0].e164 }); b2.appendChild(icon("call")); b2.appendChild(el("span", null, L.call + " " + brand.phones[0].display));
    cta.appendChild(b1); cta.appendChild(b2);
    if (brand.phones[1]) {
      var busy = el("p", "busy"), sp = el("span", null, L.busy + " "); sp.appendChild(el("b", null, brand.phones[1].display)); busy.appendChild(sp);
      busy.appendChild(chipA(waUrl(1, main), "WhatsApp")); busy.appendChild(chipA("tel:" + brand.phones[1].e164, L.call)); cta.appendChild(busy);
    }
    d.appendChild(cta);
    // documents
    d.appendChild(el("h4", null, L.docs));
    if (s.docCount) {
      var ol = el("ol", "docs"); s.documents.forEach(function (x) { ol.appendChild(el("li", null, x, { lang: "en" })); }); d.appendChild(ol);
    } else {
      var co = el("div", "callout"); co.appendChild(el("p", null, L.nolist));
      co.appendChild(ctaBtn("btn--call", waUrl(0, M.list(nm)), "wa", L.asklist)); d.appendChild(co);
    }
    // fee
    d.appendChild(el("h4", null, L.fee));
    var fp = el("p", null, null); var fb = el("b", null, s.fee ? String(s.fee) : L.ask); fp.appendChild(fb); fp.appendChild(doc.createTextNode(". " + L.feeNote)); d.appendChild(fp);
    d.appendChild(chipA(waUrl(0, M.fee(nm)), L.askfee));
    var more = el("a", "more", L.more + " →", { href: "../../services/" + s.slug }); d.appendChild(el("p")).appendChild(more);
    return d;
  }
  /* static trust: hours + generic WhatsApp links + slots */
  function paintStatic() {
    var gen = MSG[state.lang].generic;
    doc.querySelectorAll("[data-wa=generic]").forEach(function (a) { a.href = waUrl(+a.getAttribute("data-ph"), gen); });
    var dk = doc.querySelector("[data-wa=dock]");
    if (dk) { var sv = state.s ? bySlug(state.s) : null; dk.href = waUrl(0, sv ? MSG[state.lang].main(svcName(sv)) + (isLoan(sv) ? MSG[state.lang].loan : "") : gen); }
    var hrs = doc.querySelectorAll("[data-hours]"), txt = openText();
    hrs.forEach(function (h) { if (txt) h.textContent = txt; });
  }
  function openText() {
    var H = brand.hours; if (!H || !H.confirmed) return "";
    var L = t(), tz = H.timezone || "Asia/Kolkata";
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()), o = {};
    f.forEach(function (p) { o[p.type] = p.value; });
    var mins = +o.hour * 60 + +o.minute, wk = H.week, idx = -1;
    wk.forEach(function (w, i) { if (w.day === o.weekday) idx = i; });
    function m(x) { var a = x.split(":"); return +a[0] * 60 + +a[1]; }
    function fmt(x) { var a = x.split(":"), h = +a[0]; return (h % 12 || 12) + (a[1] !== "00" ? ":" + a[1] : "") + (h >= 12 ? " pm" : " am"); }
    var td = wk[idx];
    if (td && td.open && mins >= m(td.open) && mins < m(td.close)) return L.openNow + fmt(td.close);
    if (td && td.open && mins < m(td.open)) return L.closed + fmt(td.open);
    for (var k = 1; k < 8; k++) { var w = wk[(idx + k) % 7]; if (w.open) return L.closed + w.day.slice(0, 3) + " " + fmt(w.open); }
    return "";
  }
  function slots() {
    var box = $("slots"), L = T.en; if (!box) return;
    if (brand.shopPhoto) { var im = el("img", null, null, { src: "../" + brand.shopPhoto, alt: L.shop, loading: "lazy", width: "480", height: "320" }); box.appendChild(im); }
    if (brand.centreId) box.appendChild(el("p", null, L.centre + brand.centreId));
    if (brand.since) box.appendChild(el("p", null, L.since + brand.since));
    if (brand.googleReviewUrl) { var a = el("a", "lnk", L.reviews + " ↗", { href: brand.googleReviewUrl, rel: "noopener" }); box.appendChild(a); }
  }

  /* ---------- open / close ---------- */
  function openDetail(slug, o) {
    o = o || {};
    state.s = slug; opener = slug; focusRow = slug;
    if (o.push !== false) {
      if (history.state && history.state.d) history.replaceState({ d: 1 }, "", qs(true)); else history.pushState({ d: 1 }, "", qs(true));
    }
    paint();
    var h = $("dh"); if (h) h.focus({ preventScroll: true });
    var li = list.querySelector('.row[data-slug="' + slug + '"]');
    if (li && !wide.matches) li.parentNode.scrollIntoView({ block: "start", behavior: reduce || o.instant ? "auto" : "smooth" });
    else if (li && o.scroll) li.scrollIntoView({ block: "center", behavior: "auto" });
  }
  function closeDetail(fromPop) {
    if (!state.s) return;
    var back = opener;
    if (!fromPop && history.state && history.state.d) { history.back(); return; }
    state.s = ""; if (!fromPop) history.replaceState(history.state, "", qs(false));
    paint(); focusRowEl(back);
  }
  function focusRowEl(slug) {
    var r = slug && list.querySelector('.row[data-slug="' + slug + '"]');
    if (r) { r.focus({ preventScroll: false }); }
  }

  /* ---------- events ---------- */
  var typing;
  input.addEventListener("input", function () {
    state.q = input.value; paint(); syncUrl();
  });
  tabs.addEventListener("click", function (e) {
    var b = e.target.closest(".tab"); if (!b) return;
    state.cat = b.getAttribute("data-cat"); paint(); syncUrl();
  });
  aud.addEventListener("click", function (e) {
    var b = e.target.closest(".tab"); if (!b) return;
    var k = b.getAttribute("data-aud"); state.aud = state.aud === k ? "" : k; paint(); syncUrl();
  });
  clearBtn.addEventListener("click", function () { state.q = ""; state.cat = ""; state.aud = ""; paint(); syncUrl(); input.focus(); });
  function onClick(e) {
    var c = e.target.closest("[data-close]"); if (c) { closeDetail(false); return; }
    var r = e.target.closest(".row"); if (!r) return;
    var slug = r.getAttribute("data-slug");
    if (state.s === slug) closeDetail(false); else openDetail(slug);
  }
  list.addEventListener("click", onClick); wdetail.addEventListener("click", onClick);
  doc.querySelectorAll("[data-set-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.lang = b.getAttribute("data-set-lang");
      doc.querySelectorAll("[data-set-lang]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      paint(); syncUrl();
    });
  });
  var zoom = $("zoom");
  zoom.addEventListener("click", function () {
    var on = zoom.getAttribute("aria-pressed") !== "true"; zoom.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) root.setAttribute("data-size", "l"); else root.removeAttribute("data-size");
  });
  function rowsAll() { return Array.prototype.slice.call(list.querySelectorAll(".row")); }
  function moveTo(r) { if (!r) return; rowsAll().forEach(function (x) { x.setAttribute("tabindex", "-1"); }); r.setAttribute("tabindex", "0"); focusRow = r.getAttribute("data-slug"); r.focus(); }
  doc.addEventListener("keydown", function (e) {
    var tg = e.target, inField = tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.isContentEditable);
    if (e.key === "/" && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); input.focus(); input.select(); return; }
    if (e.key === "Escape") { if (state.s) { e.preventDefault(); closeDetail(false); } return; }
    if (tg === input && e.key === "ArrowDown") { var f = rowsAll()[0]; if (f) { e.preventDefault(); moveTo(f); } return; }
    if (tg && tg.classList && tg.classList.contains("row")) {
      var rs = rowsAll(), i = rs.indexOf(tg);
      if (e.key === "ArrowDown") { e.preventDefault(); moveTo(rs[Math.min(i + 1, rs.length - 1)]); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (i === 0) input.focus(); else moveTo(rs[i - 1]); }
      else if (e.key === "Home") { e.preventDefault(); moveTo(rs[0]); }
      else if (e.key === "End") { e.preventDefault(); moveTo(rs[rs.length - 1]); }
    }
  });
  window.addEventListener("popstate", function () {
    var had = state.s; readUrl();
    doc.querySelectorAll("[data-set-lang]").forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-set-lang") === state.lang ? "true" : "false"); });
    paint();
    if (state.s) { var h = $("dh"); if (h) h.focus({ preventScroll: true }); opener = state.s; }
    else if (had) focusRowEl(opener);
  });
  wide.addEventListener("change", function () { paint(); });

  /* ---------- init ---------- */
  readUrl();
  doc.querySelectorAll("[data-set-lang]").forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-set-lang") === state.lang ? "true" : "false"); });
  slots();
  var initial = state.s; state.s = "";
  paint();
  if (initial) {
    var inRes = matches(false).some(function (r) { return r.s.slug === initial; });
    if (!inRes) { state.q = ""; state.cat = ""; state.aud = ""; }
    history.replaceState({ d: 0 }, "", qs(false));
    state.s = initial;
    openDetail(initial, { scroll: true, instant: true });
  } else { history.replaceState({ d: 0 }, "", qs(false)); }
})();
