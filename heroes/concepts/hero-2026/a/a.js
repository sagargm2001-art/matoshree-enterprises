/* Concept A · Follow your line. Data comes only from ../../data.js (window.MATOSHREE). */
document.documentElement.classList.add("js");
document.addEventListener("DOMContentLoaded", function () {
  var M = window.MATOSHREE; if (!M) return;
  var pol = window.trustedTypes ? trustedTypes.createPolicy("concept-a", { createHTML: function (s) { return s; } }) : null;
  function H(s) { return pol ? pol.createHTML(s) : s; }
  var B = M.brand, P = B.phones, doc = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var SV = {}; M.services.forEach(function (s) { SV[s.slug] = s; });
  var CODE = { student: "S", senior: "60+", business: "B", property: "P", loan: "L", id: "ID", other: "?" };
  var AUD = M.audiences.concat([{ key: "other", en: "Something else", mr: "इतर", services: [] }]);
  var COPY = {
    student: ["For students and parents: the certificates colleges and scholarships ask for", "विद्यार्थी व पालकांसाठी: कॉलेज आणि शिष्यवृत्तीसाठी लागणारी प्रमाणपत्रे"],
    senior: ["For senior citizens and families: pension, health and family papers", "ज्येष्ठ नागरिक व कुटुंबासाठी: पेन्शन, आरोग्य आणि कौटुंबिक कागदपत्रे"],
    business: ["For shops and businesses: licences and registrations", "दुकान व व्यवसायासाठी: परवाने आणि नोंदणी"],
    property: ["For property and legal papers: agreements, deeds and registrations", "मालमत्ता व कायदेशीर कागदपत्रे: करार, दस्त आणि नोंदणी"],
    loan: ["For loan paperwork: get your documents ready", "कर्जाची कागदपत्रे: कागदपत्रे तयार ठेवा"],
    id: ["For Aadhaar update help, PAN, ID and bills", "आधार अपडेट मदत, पॅन, ओळखपत्र व बिले"],
    other: ["Something else? Search all our services", "इतर काही? सर्व सेवा शोधा"]
  };
  var WHO = {
    student: ["I'm a student / parent.", "मी विद्यार्थी / पालक आहे."],
    senior: ["I'm calling for a senior citizen.", "मी ज्येष्ठ नागरिकासाठी संपर्क करत आहे."],
    business: ["I run a shop / business.", "माझे दुकान / व्यवसाय आहे."],
    property: ["I need help with property / legal papers.", "मला मालमत्ता / कायदेशीर कागदपत्रांसाठी मदत हवी आहे."],
    id: ["I need help with Aadhaar, PAN, ID or a bill.", "मला आधार, पॅन, ओळखपत्र किंवा बिलासाठी मदत हवी आहे."]
  };
  var LOAN = ["We help with loan paperwork only. We are not a bank or lender and do not approve loans.", "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही."];
  var st = { lang: "en", key: null, name: "", all: false };
  var q = new URLSearchParams(location.search);
  try { st.lang = (q.get("lang") || sessionStorage.getItem("a-lang") || (doc.lang === "mr" ? "mr" : "en")); st.key = q.get("for") || sessionStorage.getItem("a-for") || null; } catch (e) { st.key = q.get("for"); }
  if (st.lang !== "mr") st.lang = "en";
  if (!AUD.some(function (a) { return a.key === st.key; })) st.key = null;

  function t(en, mr) { return st.lang === "mr" ? mr : en; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function aud(k) { return AUD.filter(function (a) { return a.key === k; })[0]; }
  function lab(a) { return t(a.en, a.mr); }
  function sname(s) { return st.lang === "mr" ? (s.nameMr || s.name) : s.name; }
  function svcs(a) { return a.services.map(function (x) { return SV[x]; }).filter(Boolean); }
  function wa(i, text) { return "https://wa.me/" + P[i].whatsapp + "?text=" + encodeURIComponent(text); }
  function nameLine() { var n = st.name.trim(); return n ? "\n" + t("Name: ", "नाव: ") + n : ""; }
  function hello() { return t("Hello Matoshree Enterprises, ", "नमस्कार मातोश्री एंटरप्रायझेस, "); }
  function msgFor(a, s) {
    if (!a) return hello() + t("I need help with my documents. Please check them for free.", "मला माझ्या कागदपत्रांसाठी मदत हवी आहे. कृपया ती मोफत तपासा.") + nameLine();
    if (a.key === "loan") { var sv = s || SV[a.services[0]];
      return hello() + t("I need help with the paperwork for " + sv.name + ". I understand you help with documents only, not loan approval.", "मला " + (sv.nameMr || sv.name) + " च्या कागदपत्रांसाठी मदत हवी आहे. तुम्ही फक्त कागदपत्रांसाठी मदत करता, कर्ज मंजूर करत नाही, हे मला माहीत आहे.") + nameLine(); }
    if (a.key === "other") return msgFor(null);
    var w = WHO[a.key];
    if (s) return hello() + t(w[0] + " I need help with " + s.name + ". Please check my documents for free.", w[1] + " मला " + (s.nameMr || s.name) + " बाबत मदत हवी आहे. कृपया माझी कागदपत्रे मोफत तपासा.") + nameLine();
    var l = SV[a.services[0]];
    return hello() + t(w[0] + " Which documents do I need for " + l.name + " or other papers? Please check them for free.", w[1] + " " + (l.nameMr || l.name) + " किंवा इतर कामांसाठी कोणती कागदपत्रे लागतील? कृपया ती मोफत तपासा.") + nameLine();
  }
  function docInfo(s) { return s.docCount ? t(s.docCount + " documents to bring", s.docCount + " कागदपत्रे आणायची") : t("We’ll send the list on WhatsApp", "यादी आम्ही WhatsApp वर पाठवू"); }
  var WAI = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14c-.2.6-1.300 1.200-1.800 1.200-.5.100-1 .200-3.300-.700-2.800-1.200-4.600-4-4.700-4.200-.1-.2-1.100-1.500-1.100-2.800s.7-2 1-2.300c.2-.3.500-.3.700-.3h.5c.2 0 .4 0 .6.500l.8 2c.1.200.1.300 0 .5l-.3.500-.4.400c-.1.100-.3.300-.1.600.2.300.8 1.300 1.700 2.100 1.100 1 2 1.300 2.300 1.400.3.100.4.100.6-.1l.8-1c.2-.3.400-.2.600-.1l1.900.9c.3.100.5.200.5.300.1.200.1.800-.1 1.400Z"/></svg>';

  /* ---- hours / open now (only when confirmed) ---- */
  function hoursText() {
    var H = B.hours;
    if (!H.confirmed) return t("Hours are being confirmed. Please call before visiting.", "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.");
    var p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: H.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var mins = +p.hour * 60 + +p.minute, days = H.week.map(function (d) { return d.day; }), i = days.indexOf(p.weekday);
    function mm(s) { var a = s.split(":"); return +a[0] * 60 + +a[1]; }
    function f(s) { var a = s.split(":"), h = +a[0]; return (h % 12 || 12) + (a[1] !== "00" ? ":" + a[1] : "") + (h < 12 ? " am" : " pm"); }
    var d = H.week[i];
    if (d.open && mins >= mm(d.open) && mins < mm(d.close)) return t("Open now · closes " + f(d.close), "आता उघडे · " + f(d.close) + " ला बंद");
    for (var k = 0; k < 7; k++) { var n = H.week[(i + k) % 7]; if (n.open && (k > 0 || mins < mm(n.open))) return t("Closed · opens " + (k === 0 ? "today" : n.day.slice(0, 3)) + " " + f(n.open), "बंद · " + (k === 0 ? "आज" : n.day.slice(0, 3)) + " " + f(n.open) + " ला उघडेल"); }
    return "";
  }
  function tels(cls) { return '<a href="tel:' + P[0].e164 + '">' + t("Call", "फोन") + " " + P[0].display + "</a>" + '<span class="busy">' + t("Line busy?", "लाईन व्यस्त?") + ' <a href="tel:' + P[1].e164 + '">' + P[1].display + "</a></span>"; }

  /* ---- chips (radio-like tabs) ---- */
  var chipsEl = $("chips");
  function renderChips() {
    var vert = matchMedia("(min-width:64rem)").matches;
    chipsEl.setAttribute("role", "tablist"); chipsEl.setAttribute("aria-orientation", vert ? "vertical" : "horizontal");
    chipsEl.setAttribute("aria-label", t("Who is this for?", "हे कोणासाठी?"));
    var first = st.key || AUD[0].key;
    chipsEl.innerHTML = H(AUD.map(function (a) {
      var n = a.services.length, sel = a.key === st.key, o = st.lang === "mr" ? a.en : a.mr;
      return '<li role="presentation"><button type="button" role="tab" class="chip" data-line="' + a.key + '" id="tab-' + a.key + '" aria-selected="' + sel + '" aria-controls="panel" tabindex="' + (a.key === first ? 0 : -1) + '">' +
        '<span class="t"><span class="l1">' + esc(lab(a)) + '</span><span class="l2 keep" lang="' + (st.lang === "mr" ? "en" : "mr") + '">' + esc(o) + "</span></span>" +
        '<span class="meta"><span class="code" aria-hidden="true">' + CODE[a.key] + "</span>" + (n ? esc(t(n + " services", n + " सेवा")) : esc(t("Search all", "सर्व शोधा"))) + "</span></button></li>";
    }).join(""));
  }
  chipsEl.addEventListener("click", function (e) { var b = e.target.closest(".chip"); if (b) pick(b.getAttribute("data-line"), false); });
  chipsEl.addEventListener("keydown", function (e) {
    var tabs = [].slice.call(chipsEl.querySelectorAll(".chip")), i = tabs.indexOf(document.activeElement); if (i < 0) return;
    var j = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (j === undefined) return; e.preventDefault(); j = (j + tabs.length) % tabs.length;
    tabs.forEach(function (x) { x.tabIndex = -1; }); tabs[j].tabIndex = 0; tabs[j].focus();
  });

  /* ---- panel ---- */
  var panel = $("panel");
  function nameField() { return '<div class="nm-f"><label for="nm">' + t("Your name (optional)", "तुमचे नाव (ऐच्छिक)") + '</label><input id="nm" type="text" autocomplete="name" value="' + esc(st.name) + '"></div>'; }
  function renderPanel() {
    var a = aud(st.key), h = "";
    panel.setAttribute("role", "tabpanel"); panel.tabIndex = -1;
    if (st.key) panel.setAttribute("aria-labelledby", "tab-" + st.key); else panel.setAttribute("aria-labelledby", "h1");
    panel.setAttribute("data-line", st.key || "none");
    if (!a) {
      h = '<h2>' + t("Pick your line to begin", "सुरू करण्यासाठी तुमची रेषा निवडा") + '</h2><p class="lead">' + t("Or message us now. The free check works for any paper.", "किंवा आताच संदेश पाठवा. कोणत्याही कागदासाठी मोफत तपासणी.") + "</p>" +
        '<div class="board" role="status"><i aria-hidden="true">●</i><span>' + esc(hoursText()) + "</span></div>" +
        nameField() + '<a class="btn" data-wa="main" href="' + wa(0, msgFor(null)) + '">' + WAI + t("Get a free document check on WhatsApp", "WhatsApp वर मोफत कागदपत्र तपासणी") + "</a>" +
        '<div class="alt">' + tels() + "</div>";
    } else if (a.key === "other") {
      h = "<h2>" + esc(t(COPY.other[0], COPY.other[1])) + '</h2><div class="find"><label class="lead" for="fq">' + t("Type a service, e.g. PAN, rent agreement, caste", "सेवा लिहा, उदा. पॅन, भाडेकरार, जात") + '</label><input id="fq" type="search" autocomplete="off"><ul id="fres"></ul></div>' +
        nameField() + '<a class="btn" data-wa="main" href="' + wa(0, msgFor(a)) + '">' + WAI + t("Ask us on WhatsApp", "WhatsApp वर विचारा") + '</a><div class="alt">' + tels() + '</div><div class="alt"><a href="' + esc(B.base) + '/services">' + t("Browse all services", "सर्व सेवा पहा") + " →</a></div>";
    } else {
      var all = svcs(a), list = st.all ? all : all.slice(0, 4);
      h = "<h2>" + esc(t(COPY[a.key][0], COPY[a.key][1])) + "</h2>" +
        (a.key === "loan" ? '<p class="note">' + esc(t(LOAN[0], LOAN[1])) + "</p>" : "") +
        '<ol class="svc">' + list.map(function (s) {
          return '<li><div><a class="nm" href="' + esc(s.url) + '">' + esc(sname(s)) + '</a><span class="sm keep" lang="' + (st.lang === "mr" ? "en" : "mr") + '">' + esc(st.lang === "mr" ? s.name : (s.nameMr || "")) + '</span><span class="sm">' + esc(docInfo(s)) + '</span></div>' +
            '<div class="row"><a class="ask" data-wa="' + s.slug + '" href="' + wa(0, msgFor(a, s)) + '">' + t("Ask about this on WhatsApp", "याबद्दल WhatsApp वर विचारा") + " →</a></div></li>";
        }).join("") + "</ol>" +
        (all.length > 4 ? '<button type="button" class="more" id="more" aria-expanded="' + st.all + '">' + (st.all ? t("Show fewer", "कमी दाखवा") : t("See all " + all.length + " →", "सर्व " + all.length + " पहा →")) + "</button>" : "") +
        nameField() + '<a class="btn" data-wa="main" href="' + wa(0, msgFor(a)) + '">' + WAI + t("Get a free document check on WhatsApp", "WhatsApp वर मोफत कागदपत्र तपासणी") + "</a>" +
        '<div class="alt">' + tels() + "</div>" +
        '<div class="alt"><a data-wa2="1" href="' + wa(1, msgFor(a)) + '" class="busy">' + t("Same message to " + P[1].display, "हाच संदेश " + P[1].display + " वर") + "</a></div>";
    }
    panel.innerHTML = H(h);
    var more = $("more"); if (more) more.onclick = function () { st.all = !st.all; renderPanel(); $("more").focus(); };
    var nm = $("nm"); if (nm) nm.oninput = function () { st.name = nm.value; relink(); };
    var fq = $("fq"); if (fq) fq.oninput = function () { find(fq.value); };
  }
  function relink() {
    var a = aud(st.key);
    [].forEach.call(panel.querySelectorAll("[data-wa]"), function (el) { var k = el.getAttribute("data-wa"); el.href = wa(0, k === "main" ? msgFor(a) : msgFor(a, SV[k])); });
    var w2 = panel.querySelector("[data-wa2]"); if (w2) w2.href = wa(1, msgFor(a));
    setFab();
  }
  function find(v) {
    v = v.trim().toLowerCase(); var out = $("fres"); if (!v) { out.innerHTML = H(""); return; }
    var r = M.services.filter(function (s) { return (s.name + " " + (s.nameMr || "") + " " + (s.keywords || []).join(" ")).toLowerCase().indexOf(v) > -1; }).slice(0, 6);
    out.innerHTML = H(r.length ? r.map(function (s) { return '<li><a href="' + esc(s.url) + '">' + esc(sname(s)) + "</a></li>"; }).join("") : "<li>" + t("Not found. Message us and we will help.", "सापडले नाही. आम्हाला संदेश पाठवा.") + "</li>");
  }

  if (window.IntersectionObserver) new IntersectionObserver(function (en) { $("fab").classList.toggle("away", en[0].isIntersecting); }).observe(chipsEl);
  addEventListener("load", function () { trail(false); });
  /* ---- fab ---- */
  function setFab() {
    var f = $("fab"), a = aud(st.key); f.hidden = false; f.setAttribute("data-line", st.key || "none");
    f.href = wa(0, msgFor(a)); f.textContent = t("Free check on WhatsApp", "WhatsApp वर मोफत तपासणी");
  }

  /* ---- trust, lines, visit ---- */
  function renderTrust() {
    var ad = B.address, map = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([ad.line1, ad.line2, ad.locality, ad.city, ad.postalCode].join(", "));
    $("trust").innerHTML = H('<dl><div class="r"><dt>' + t("Hours", "वेळ") + "</dt><dd>" + esc(hoursText()) + '</dd></div>' +
      '<div class="r"><dt>' + t("Both numbers", "दोन्ही क्रमांक") + "</dt><dd>" + P.map(function (p) { return '<a href="' + wa(P.indexOf(p), msgFor(null)) + '">WhatsApp ' + p.display + '</a><a href="tel:' + p.e164 + '">' + t("Call", "फोन") + " " + p.display + "</a>"; }).join("") + "</dd></div>" +
      '<div class="r"><dt>' + t("Free check", "मोफत तपासणी") + "</dt><dd>" + t("Free document check on WhatsApp. You pay the official fee plus our service charge.", "WhatsApp वर कागदपत्रांची मोफत तपासणी. अधिकृत शुल्क अधिक आमचे सेवा शुल्क लागेल.") + "</dd></div>" +
      '<div class="r"><dt>' + t("Languages", "भाषा") + "</dt><dd>" + t("We speak मराठी · हिंदी · English", "आम्ही मराठी · हिंदी · English बोलतो") + "</dd></div>" +
      '<div class="r"><dt>' + t("Find us", "पत्ता") + '</dt><dd>' + esc(t(B.landmark, "इंडियन कॅन्सर सोसायटीसमोर")) + ", " + esc(ad.line2) + ', <a href="' + map + '">' + t("Open in Maps", "नकाशात उघडा") + " →</a></dd></div></dl>");
  }
  function renderLines() {
    var order = AUD.filter(function (a) { return a.key !== "other"; }), first = st.key && st.key !== "other" ? st.key : null;
    if (first) order = [aud(first)].concat(order.filter(function (a) { return a.key !== first; }));
    $("lines-body").innerHTML = H(order.map(function (a, i) {
      var l = svcs(a), shown = l.slice(0, 6);
      return '<div class="lb' + (first && i === 0 ? " first" : "") + '" data-line="' + a.key + '"><h3>' + esc(lab(a)) + (first && i === 0 ? ' <span class="tag">' + t("Your line", "तुमची रेषा") + "</span>" : "") + "</h3>" +
        (a.key === "loan" ? '<p class="note">' + esc(t(LOAN[0], LOAN[1])) + "</p>" : "") +
        "<ul>" + shown.map(function (s) { return '<li><a href="' + esc(s.url) + '">' + esc(sname(s)) + "</a></li>"; }).join("") + "</ul>" +
        (l.length > 6 ? '<a class="alln" href="' + esc(B.base) + '/services">' + esc(t("All " + l.length + " in this line", "या रेषेतील सर्व " + l.length)) + " →</a>" : "") + "</div>";
    }).join(""));
  }

  /* ---- trail (wide screens): draws from chip to panel ---- */
  var svg = $("trail"), path = $("trail-p");
  function trail(animate) {
    path.removeAttribute("class"); path.setAttribute("d", ""); path.removeAttribute("stroke-dasharray");
    var chip = st.key && $("tab-" + st.key);
    if (!chip || !matchMedia("(min-width:64rem)").matches) return;
    svg.setAttribute("data-line", st.key);
    var cta = panel.querySelector(".btn"), root = svg.parentNode.getBoundingClientRect(), c = chip.getBoundingClientRect(), p = panel.getBoundingClientRect();
    var y = c.top + c.height / 2 - root.top, x1 = c.right - root.left, x2 = p.left - root.left + 4, pt = p.top - root.top;
    var cb = (cta ? cta.getBoundingClientRect().bottom : p.bottom) - root.top + 8;
    var top = Math.min(pt, y), bot = Math.max(cb, y);
    path.setAttribute("d", "M" + x1 + "," + y + " H" + x2 + " M" + x2 + "," + top + " V" + bot + " H" + ((cta ? cta.getBoundingClientRect().left - root.left : x2 + 40)) );
    var len = path.getTotalLength(); path.setAttribute("stroke-dasharray", len); path.style.setProperty("--len", len);
    if (animate) path.setAttribute("class", "draw");
  }

  /* ---- state ---- */
  function pick(k, init) {
    if (k === st.key && !init) k = st.key;
    st.key = k; st.all = false;
    try { sessionStorage.setItem("a-for", k); } catch (e) {}
    var u = new URL(location.href); u.searchParams.set("for", k); history.replaceState(null, "", u);
    paint(!init, true);
    if (!init) {
      panel.classList.add("swap");
      if (!matchMedia("(min-width:64rem)").matches) {
        var h2 = panel.querySelector("h2"), rm = matchMedia("(prefers-reduced-motion:reduce)").matches;
        if (h2) { h2.tabIndex = -1; h2.focus({ preventScroll: true }); }
        panel.scrollIntoView({ block: "start", behavior: rm ? "auto" : "smooth" });
      }
    }
  }
  function paint(animate, keepFocus) {
    var had = document.activeElement && document.activeElement.id;
    panel.classList.remove("swap");
    renderChips(); renderPanel(); renderLines(); renderTrust(); setFab(); trail(animate && !matchMedia("(prefers-reduced-motion:reduce)").matches);
    if (had && $(had) && keepFocus) $(had).focus();
    [].forEach.call(document.querySelectorAll(".lang button"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set") === st.lang); });
    doc.lang = st.lang; doc.setAttribute("data-lang", st.lang);
  }
  document.querySelector(".lang").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; st.lang = b.getAttribute("data-set");
    try { sessionStorage.setItem("a-lang", st.lang); } catch (x) {}
    paint(false, false); b.focus();
  });
  matchMedia("(min-width:64rem)").addEventListener("change", function () { paint(false, true); });
  addEventListener("resize", function () { trail(false); });
  paint(false, false);
  if (q.get("for") && st.key) { requestAnimationFrame(function () { trail(false); }); }
});
