(function () {
  "use strict";
  var D = window.MATOSHREE, B = D.brand;
  // All strings are escaped with esc() before insertion; the policy satisfies the site's require-trusted-types-for CSP.
  var tt = window.trustedTypes ? window.trustedTypes.createPolicy("me-hero-b", { createHTML: function (v) { return v; } }) : null;
  Object.defineProperty(Element.prototype, "h", { set: function (v) { this.innerHTML = tt ? tt.createHTML(v) : v; } });
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var bi = function (en, mr) { return '<span class="en">' + esc(en) + '</span><span class="mr" lang="mr">' + esc(mr) + "</span>"; };
  var svcBy = {}; D.services.forEach(function (s) { svcBy[s.slug] = s; });
  var audBy = {}; D.audiences.forEach(function (a) { audBy[a.key] = a; });
  var P1 = B.phones[0], P2 = B.phones[1];

  // Q1 copy (Marathi wording needs native-speaker review)
  var Q1 = [
    ["student", "College admission or scholarship", "कॉलेज प्रवेश किंवा शिष्यवृत्ती", "college admission or scholarship", "कॉलेज प्रवेश/शिष्यवृत्ती"],
    ["senior", "Pension, health card or ration", "पेन्शन, आरोग्य कार्ड किंवा रेशन", "pension, health card or ration", "पेन्शन/आरोग्य कार्ड/रेशन"],
    ["business", "Opening or running a shop", "दुकान सुरू करणे किंवा चालवणे", "opening or running a shop", "दुकान/व्यवसाय"],
    ["property", "Rent, buy, sell or inherit a property", "भाडे, खरेदी, विक्री किंवा वारसा (मालमत्ता)", "a property matter", "मालमत्ता"],
    ["loan", "Paperwork for a loan", "कर्जाची कागदपत्रे", "loan paperwork", "कर्जाची कागदपत्रे"],
    ["id", "Aadhaar, PAN, passport, driving or a bill in my name", "आधार, पॅन, पासपोर्ट, वाहन परवाना किंवा बिल माझ्या नावावर", "Aadhaar, PAN, passport, driving or a bill in my name", "आधार/पॅन/ओळखपत्र/बिल"],
    ["other", "Something else", "इतर काही", "something else", "इतर"]
  ];
  var Q1by = {}; Q1.forEach(function (q) { Q1by[q[0]] = q; });
  var Q3 = [
    ["week", "This week", "याच आठवड्यात", "this week", "याच आठवड्यात"],
    ["month", "This month", "याच महिन्यात", "this month", "याच महिन्यात"],
    ["later", "Just finding out", "फक्त माहिती घेत आहे", "", ""]
  ];
  var SLOTS = [["morning", "Morning", "सकाळ"], ["afternoon", "Afternoon", "दुपार"], ["evening", "Evening", "संध्याकाळ"]];

  var form = $("#form1"), nextBtn = $("#next"), backBtn = $("#back"), nav = $("#nav"), result = $("#result"), live = $("#live");
  var steps = [].slice.call(document.querySelectorAll(".q"));
  var lang = "en";
  var st = {}; // q1,q2,q3
  var firstRender = true, pending = {}, pushed = 0;

  function wa(num, msg) { return "https://wa.me/" + num + "?text=" + encodeURIComponent(msg); }
  function L() { return lang; }
  function pick(en, mr) { return lang === "mr" ? mr : en; }
  function svcName(s) { return pick(s.name, s.nameMr || s.name); }

  // ---------- URL state ----------
  function readURL() {
    var p = new URLSearchParams(location.search), o = {};
    o.lang = p.get("lang") === "mr" ? "mr" : p.get("lang") === "en" ? "en" : (store("me-lang") || "en");
    var need = p.get("need"), forK = p.get("for");
    o.q1 = p.get("q1"); o.q2 = p.get("q2"); o.q3 = p.get("q3");
    if (need && svcBy[need]) {
      o.q2 = need;
      if (!o.q1) D.audiences.some(function (a) { if (a.services.indexOf(need) > -1) { o.q1 = a.key; return true; } });
      if (!o.q1) o.q1 = "other";
      if (!o.q3) o.q3 = "later";
    } else if (forK && audBy[forK] && !o.q1) o.q1 = forK;
    if (!Q1by[o.q1]) { o.q1 = null; o.q2 = null; o.q3 = null; }
    if (o.q2 && o.q2 !== "unsure" && !svcBy[o.q2]) o.q2 = null;
    if (o.q1 === "other") o.q2 = "unsure";
    if (!o.q1 || !o.q2) o.q3 = null;
    if (o.q3 && !Q3.some(function (x) { return x[0] === o.q3; })) o.q3 = null;
    return o;
  }
  function toQuery(o) {
    var p = new URLSearchParams();
    ["q1", "q2", "q3"].forEach(function (k) { if (o[k]) p.set(k, o[k]); });
    if (lang === "mr") p.set("lang", "mr");
    var s = p.toString(); return location.pathname + (s ? "?" + s : "");
  }
  function go(o, push) {
    st = { q1: o.q1 || null, q2: o.q2 || null, q3: o.q3 || null }; pending = {};
    if (push) pushed++;
    var url = toQuery(st);
    if (push) history.pushState(st, "", url); else history.replaceState(st, "", url);
    render(true);
  }
  function stepNow() { return !st.q1 ? 1 : !st.q2 ? 2 : !st.q3 ? 3 : 4; }

  // ---------- options ----------
  function radio(name, val, html, checked) {
    return '<label class="opt"><input type="radio" name="' + name + '" value="' + esc(val) + '"' + (checked ? " checked" : "") + '><span class="opt__t">' + html + "</span></label>";
  }
  function buildOptions() {
    $("#opts1").h = Q1.map(function (q) {
      var a = audBy[q[0]], sub = a ? '<small>' + bi(a.services.length + " services", a.services.length + " सेवा") + "</small>" : "";
      return radio("q1", q[0], bi(q[1], q[2]) + sub, pending.q1 === q[0]);
    }).join("");
    var a = audBy[st.q1], h = "";
    if (a) {
      h = a.services.map(function (sl) { var s = svcBy[sl]; return s ? radio("q2", sl, bi(s.name, s.nameMr || s.name), pending.q2 === sl) : ""; }).join("");
      h += radio("q2", "unsure", bi("Not sure, the list says something else", "खात्री नाही, यादीत काहीतरी वेगळे आहे"), pending.q2 === "unsure");
    }
    $("#opts2").h = h;
    $("#opts3").h = Q3.map(function (q) { return radio("q3", q[0], bi(q[1], q[2]), pending.q3 === q[0]); }).join("");
  }

  // ---------- result ----------
  function msgFor(name, slot, callback, ask) {
    var s = svcBy[st.q2], q1 = Q1by[st.q1], w = Q3.filter(function (x) { return x[0] === st.q3; })[0] || Q3[2], m;
    var purpose = lang === "mr" ? q1[4] : q1[3], when = lang === "mr" ? w[4] : w[3];
    if (callback) {
      m = lang === "mr" ? "नमस्कार मातोश्री एंटरप्रायझेस, कृपया " + (s ? s.nameMr || s.name : purpose) + " बद्दल मला परत फोन करा." + (slot ? " योग्य वेळ: " + slot + "." : "")
        : "Hello Matoshree Enterprises, please call me back about " + (s ? s.name : purpose) + "." + (slot ? " Best time: " + slot + "." : "");
    } else if (!s) {
      var oth = st.q1 === "other";
      m = lang === "mr" ? (oth ? "नमस्कार मातोश्री एंटरप्रायझेस, मला काही कागदपत्रांसाठी मदत हवी आहे पण कोणती सेवा लागेल ते माहीत नाही. मदत कराल का?" : "नमस्कार मातोश्री एंटरप्रायझेस, मला " + purpose + " साठी कागदपत्रे हवी आहेत पण कोणते प्रमाणपत्र ते माहीत नाही. मदत कराल का?")
        : (oth ? "Hello Matoshree Enterprises, I need help with some papers and I'm not sure which service. Can you help?" : "Hello Matoshree Enterprises, I need papers for " + purpose + " but I'm not sure which certificate. Can you help?");
      if (ask) m += (lang === "mr" ? " त्यांनी मागितले: " : " They asked for: ") + ask;
    } else if (lang === "mr") {
      m = "नमस्कार मातोश्री एंटरप्रायझेस, मला " + purpose + " साठी " + (s.nameMr || s.name) + " हवे आहे." + (when ? " " + when + " लागेल." : "") + " कृपया माझी कागदपत्रे मोफत तपासा.";
    } else {
      m = "Hello Matoshree Enterprises, I need " + s.name + " for " + purpose + "." + (when ? " I need it " + when + "." : "") + " Please check my documents for free.";
    }
    if (name) m += "\n" + (lang === "mr" ? "नाव: " : "Name: ") + name;
    return m;
  }
  var STAMP = '<svg class="result__stamp" viewBox="0 0 120 120" role="img" aria-label="Matoshree Enterprises · Parel · Free check"><defs><path id="arc" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs><circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" stroke-width="1.5"/><text font-size="10.5" font-weight="700" letter-spacing="1.4" fill="currentColor"><textPath href="#arc" startOffset="0">MATOSHREE ENTERPRISES · PAREL ·</textPath></text><text x="60" y="58" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">FREE CHECK</text><text x="60" y="71" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">मोफत तपासणी</text></svg>';

  function renderResult() {
    var s = svcBy[st.q2], q1 = Q1by[st.q1], isLoan = st.q1 === "loan";
    var h = STAMP + '<p class="result__label">' + bi("We suggest", "आमची सूचना") + "</p>";
    if (s) {
      h += "<h2>" + bi(s.name, s.nameMr || s.name) + "</h2>" + (lang === "mr" ? "" : s.nameMr ? '<p class="result__alt" lang="mr">' + esc(s.nameMr) + "</p>" : "");
      if (s.summary) h += "<p>" + esc(s.summary) + "</p>";
      h += "<h3>" + bi("What to bring", "काय आणायचे") + "</h3>";
      if (s.docCount > 0) {
        h += '<ol class="docs">' + s.docs.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ol>";
        h += '<p class="result__more"><a href="' + esc(s.url) + '">' + (s.docCount > s.docs.length ? bi("See the full list (" + s.docCount + " items)", "संपूर्ण यादी पहा (" + s.docCount + ")") : bi("Open the service page", "सेवेचे पान उघडा")) + " →</a></p>";
      } else {
        h += '<p class="note">' + bi("We'll send you the exact list on WhatsApp.", "अचूक यादी आम्ही तुम्हाला WhatsApp वर पाठवू.") + ' <a href="' + esc(s.url) + '">' + bi("Service page", "सेवेचे पान") + "</a></p>";
      }
    } else {
      h += "<h2>" + bi("Let's find the right one together", "योग्य सेवा आपण मिळून शोधू") + "</h2><p>" +
        bi("Tell us what the office or college asked for. We'll tell you which certificate it is and what to bring.", "तुम्हाला कार्यालय किंवा कॉलेजने काय मागितले ते सांगा. कोणते प्रमाणपत्र व काय आणायचे ते आम्ही सांगू.") + "</p>";
    }
    if (isLoan) h += '<p class="note">' + bi("We help with loan paperwork only. We are not a bank or lender and do not approve loans.", "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही.") + "</p>";
    if (!s) h += '<label class="field field--ask"><span>' + bi("What did they ask for? (optional)", "त्यांनी काय मागितले? (ऐच्छिक)") + '</span><input type="text" id="ask" maxlength="120"></label>';
    h += '<label class="field"><span>' + bi("Your name (optional)", "तुमचे नाव (ऐच्छिक)") + '</span><input type="text" id="nm" autocomplete="name" maxlength="60"></label>';
    h += '<div class="stack"><a class="btn btn--primary btn--block" id="wa1" href="#" target="_blank" rel="noopener">' + bi("Send for a free check on WhatsApp", "मोफत तपासणीसाठी WhatsApp वर पाठवा") + "</a>";
    if (P2) h += '<a class="btn btn--ghost btn--block" id="wa2" href="#" target="_blank" rel="noopener">' + bi("Line busy? Same message to " + P2.display, "लाईन व्यस्त? हाच संदेश " + P2.display + " वर") + "</a>";
    h += "</div>";
    h += '<div class="cb"><h3>' + bi("Prefer a call?", "फोन हवा आहे?") + '</h3><fieldset class="slots"><legend>' + bi("Best time to call (optional)", "फोनसाठी योग्य वेळ (ऐच्छिक)") + "</legend>" +
      SLOTS.map(function (x) { return '<label class="slot"><input type="radio" name="slot" value="' + x[0] + '">' + bi(x[1], x[2]) + "</label>"; }).join("") +
      '</fieldset><a class="btn btn--ghost btn--block" id="cb" href="#" target="_blank" rel="noopener">' + bi("Please call me back", "कृपया मला परत फोन करा") + '</a><p class="sent" id="sent" hidden>' + bi("WhatsApp opened. Press send to reach us.", "WhatsApp उघडले. आमच्यापर्यंत पोहोचण्यासाठी 'पाठवा' दाबा.") + "</p></div>";
    h += '<p class="calls">' + B.phones.map(function (p) { return '<a href="tel:' + esc(p.e164) + '">' + bi("Call", "फोन") + " " + esc(p.display) + "</a>"; }).join("") + "</p>";
    h += '<p class="restart"><button type="button" id="restart">' + bi("Start again", "पुन्हा सुरू करा") + "</button></p>";
    result.h = h;
    var nm = $("#nm", result);
    function upd() {
      var n = nm.value.trim(), slot = ($("input[name=slot]:checked", result) || {}).value, sl = null;
      SLOTS.forEach(function (x) { if (x[0] === slot) sl = lang === "mr" ? x[2] : x[1]; });
      var ak = $("#ask") ? $("#ask").value.trim() : "";
      $("#wa1").href = wa(P1.whatsapp, msgFor(n, null, false, ak));
      if ($("#wa2")) $("#wa2").href = wa(P2.whatsapp, msgFor(n, null, false, ak));
      $("#cb").href = wa(P1.whatsapp, msgFor(n, sl, true));
    }
    result.addEventListener("input", upd); result.addEventListener("change", upd); upd();
    ["wa1", "wa2", "cb"].forEach(function (id) {
      var e = $("#" + id, result); if (e) e.addEventListener("click", function () { $("#sent").hidden = false; });
    });
    $("#restart").addEventListener("click", function () { go({}, true); focusLegend(); });
  }

  // ---------- render ----------
  function focusLegend() {
    var n = stepNow(), t = n === 4 ? $("#result h2") : $('.q[data-step="' + n + '"] legend');
    if (t) { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: false }); }
  }
  function render(moved) {
    document.documentElement.setAttribute("data-lang", lang);
    document.documentElement.lang = lang;
    $("#langField").value = lang;
    [].forEach.call(document.querySelectorAll(".lang__btn"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.setLang === lang)); });
    var n = stepNow();
    buildOptions();
    steps.forEach(function (f) {
      var on = +f.dataset.step === n; f.hidden = !on; f.classList.remove("is-in");
      if (on && moved && !firstRender) { void f.offsetWidth; f.classList.add("is-in"); }
    });
    nav.hidden = n === 4;
    backBtn.hidden = n === 1;
    nextBtn.disabled = !pending[["", "q1", "q2", "q3"][n]];
    result.hidden = n !== 4;
    if (n === 4) { renderResult(); if (moved && !firstRender) { result.classList.remove("is-in"); void result.offsetWidth; result.classList.add("is-in"); } }
    [].forEach.call(document.querySelectorAll(".progress__n"), function (e) { var k = +e.dataset.n; e.className = "progress__n" + (k < n ? " is-done" : k === n ? " is-now" : ""); });
    // stub
    var rows = "";
    if (st.q1) rows += "<dt>" + bi("1. For", "१. कशासाठी") + "</dt><dd>" + bi(Q1by[st.q1][1], Q1by[st.q1][2]) + "</dd>";
    if (st.q2) { var s = svcBy[st.q2]; rows += "<dt>" + bi("2. Asked for", "२. मागितले") + "</dt><dd>" + (s ? bi(s.name, s.nameMr || s.name) : bi("Not sure yet", "अजून खात्री नाही")) + "</dd>";
      if (s) rows += "<dt>" + bi("Documents", "कागदपत्रे") + "</dt><dd>" + (s.docCount ? s.docCount : bi("list on WhatsApp", "यादी WhatsApp वर")) + "</dd>"; }
    if (st.q3) { var w = Q3.filter(function (x) { return x[0] === st.q3; })[0]; rows += "<dt>" + bi("3. When", "३. कधी") + "</dt><dd>" + bi(w[1], w[2]) + "</dd>"; }
    $("#stub").h = rows; $("#stub").classList.toggle("has", !!rows);
    live.textContent = n < 4 ? pick("Question " + n + " of 3", "प्रश्न " + n + " पैकी ३") : pick("Your suggestion is ready", "तुमची सूचना तयार आहे");
    renderStatic();
    if (moved && !firstRender) focusLegend();
    firstRender = false;
    document.title = "Matoshree Enterprises · " + pick("Form 1 · Tell us what you need", "अर्ज १ · तुम्हाला काय हवे?");
  }

  // ---------- header / trust / follow-on ----------
  function openLine() {
    var H = B.hours;
    if (!H || !H.confirmed) return bi("Hours are being confirmed. Please call before visiting.", "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.");
    var parts = new Intl.DateTimeFormat("en-US", { timeZone: H.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()), g = {};
    parts.forEach(function (p) { g[p.type] = p.value; });
    var d = H.week.filter(function (x) { return x.day === g.weekday; })[0], now = (+g.hour % 24) * 60 + +g.minute;
    var m = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3); };
    if (d && d.open && now >= m(d.open) && now < m(d.close)) return bi("Open now · closes " + d.close, "आता उघडे · " + d.close + " ला बंद");
    return bi("Closed now", "आता बंद");
  }
  function hoursText() {
    var H = B.hours, w = H && H.week || [], open = w.filter(function (x) { return x.open; });
    if (!open.length) return "";
    var f = open[0], same = open.every(function (x) { return x.open === f.open && x.close === f.close; });
    return same ? f.open + "–" + f.close + (open.length < 7 ? " (" + open[0].day.slice(0, 3) + "–" + open[open.length - 1].day.slice(0, 3) + ")" : "") : "";
  }
  function addr() { var a = B.address; return [a.line1, a.line2, a.locality + ", " + a.city + " " + a.postalCode].join(", "); }
  function renderStatic() {
    $("#phones").h = B.phones.map(function (p, i) {
      return '<a href="tel:' + esc(p.e164) + '">' + bi(i ? "Alt" : "Call", i ? "दुसरा" : "फोन") + " " + esc(p.display) + "</a>";
    }).join("");
    $("#skipwa").href = wa(P1.whatsapp, pick("Hello Matoshree Enterprises, I need help with some documents. Please check them for free.", "नमस्कार मातोश्री एंटरप्रायझेस, मला काही कागदपत्रांसाठी मदत हवी आहे. कृपया ती मोफत तपासा."));
    var map = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(B.landmark + ", " + addr());
    var langs = B.languages.join(" · ");
    $("#office").h =
      "<p><strong>" + bi("For office use · Visit us", "कार्यालयीन वापर · भेट द्या") + "</strong>" + esc(B.landmark) + ", " + esc(B.address.line2) + ", " + esc(B.address.locality) + '<br><a href="' + esc(map) + '" target="_blank" rel="noopener">' + bi("Open in Maps", "नकाशात उघडा") + " →</a></p>" +
      "<p><strong>" + bi("Hours", "वेळ") + "</strong>" + openLine() + "</p>" +
      "<p><strong>" + bi("We speak", "आम्ही बोलतो") + "</strong>" + esc(langs) + "</p>" +
      "<p><strong>" + bi("WhatsApp", "WhatsApp") + "</strong>" + B.phones.map(function (p) { return '<a href="' + wa(p.whatsapp, pick("Hello Matoshree Enterprises, I need help with some documents.", "नमस्कार मातोश्री एंटरप्रायझेस, मला काही कागदपत्रांसाठी मदत हवी आहे.")) + '" target="_blank" rel="noopener">' + esc(p.display) + "</a>"; }).join(" · ") + "</p>";
    // popular by audience
    $("#aud").h = D.audiences.map(function (a) {
      var list = a.services.map(function (sl) { return svcBy[sl]; }).filter(Boolean);
      list.sort(function (x, y) { return (y.popular ? 1 : 0) - (x.popular ? 1 : 0); });
            return "<div><h3>" + bi(a.en, a.mr) + "</h3><ul>" + list.slice(0, 4).map(function (s) {
        return '<li><a href="' + esc(location.pathname + "?need=" + s.slug + (lang === "mr" ? "&lang=mr" : "")) + '"><span>' + bi(s.name, s.nameMr || s.name) + "</span><span>" + (lang === "mr" ? "" : esc(s.nameMr || "")) + "</span></a></li>";
      }).join("") + "</ul>" + (a.key === "loan" ? '<p class="note">' + bi("We help with loan paperwork only. We are not a bank or lender and do not approve loans.", "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही.") + "</p>" : "") + "</div>";
    }).join("");
    $("#visit").h =
      "<p><strong>" + bi("Where", "कुठे") + "</strong>" + esc(addr()) + "<br>" + esc(B.landmark) + '<br><a href="' + esc(map) + '" target="_blank" rel="noopener">' + bi("Open in Maps", "नकाशात उघडा") + " →</a></p>" +
      "<p><strong>" + bi("When", "केव्हा") + "</strong>" + openLine() + (B.hours && B.hours.confirmed ? "<br>" + esc(hoursText()) : "") + "</p>" +
      "<p><strong>" + bi("Call or WhatsApp", "फोन किंवा WhatsApp") + "</strong>" + B.phones.map(function (p) { return '<a href="tel:' + esc(p.e164) + '">' + esc(p.display) + "</a>"; }).join("<br>") + "</p>";
  }

  // ---------- events ----------
  form.addEventListener("change", function (e) {
    var t = e.target; if (t.type !== "radio") return;
    pending[t.name] = t.value; nextBtn.disabled = false;
  });
  // pointer clicks (detail > 0) auto-advance; keyboard never does
  form.addEventListener("click", function (e) {
    var t = e.target; if (t.type === "radio" && e.detail > 0) { setTimeout(function () { if (t.checked) advance(); }, 250); }
  });
  function advance() {
    var n = stepNow(), k = ["", "q1", "q2", "q3"][n];
    if (!pending[k]) return;
    var o = { q1: st.q1, q2: st.q2, q3: st.q3 }; o[k] = pending[k];
    if (k === "q1" && o.q1 === "other") o.q2 = "unsure";
    go(o, true);
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); advance(); });
  backBtn.addEventListener("click", function () {
    if (pushed > 0) { pushed--; history.back(); return; }
    var o = { q1: st.q1, q2: st.q2, q3: null }; if (stepNow() === 3) { o.q2 = null; if (o.q1 === "other") o.q1 = null; } else o.q1 = null;
    go(o, false);
  });
  window.addEventListener("popstate", function () { var o = readURL(); st = { q1: o.q1, q2: o.q2, q3: o.q3 }; pending = {}; render(true); });
  [].forEach.call(document.querySelectorAll("[data-set-lang]"), function (b) {
    b.addEventListener("click", function () { lang = b.dataset.setLang; store("me-lang", lang); history.replaceState(st, "", toQuery(st)); render(false); });
  });

  // init
  var init = readURL(); lang = init.lang; st = { q1: init.q1, q2: init.q2, q3: init.q3 };
  if (stepNow() === 1 && !init.q1) history.replaceState(st, "", toQuery(st));
  render(false);
})();
