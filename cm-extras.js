/* Campus Market — shared UI extras (see cm-extras.css) */
(function () {
  "use strict";
  var RM = false;
  try { RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  // Browsers with cross-document View Transitions (Chrome, Safari 18.2+) cross-fade natively, no delay needed
  var VT = !!window.CSSViewTransitionRule;
  if (VT) document.documentElement.classList.add("cm-vt");

  /* ---------- page fade-out navigation ---------- */
  var leaving = false;
  function go(url) {
    if (leaving) return;
    if (RM || VT || !document.documentElement) { window.location.href = url; return; }
    leaving = true;
    document.documentElement.classList.add("cm-out");
    setTimeout(function () { window.location.href = url; }, 120);
    // if navigation is blocked/cancelled, bring the page back
    setTimeout(function () { leaving = false; document.documentElement.classList.remove("cm-out"); }, 3000);
  }
  window.cmGo = go;

  window.addEventListener("pageshow", function (e) {
    if (e.persisted) { leaving = false; document.documentElement.classList.remove("cm-out"); }
  });

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-fx")) return;
    var href = a.getAttribute("href");
    if (!href || href.charAt(0) === "#" || /^(javascript:|mailto:|tel:|sms:|whatsapp:|intent:)/i.test(href)) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin !== location.origin && location.protocol !== "file:") return;
    if (location.protocol === "file:" && u.protocol !== "file:") return;
    if (u.pathname === location.pathname && u.search === location.search) return; // same page / hash jump
    if (VT || RM) return; // native navigation + view transition: fastest path
    e.preventDefault();
    go(u.href);
  }, false);

  /* ---------- scroll progress bar ---------- */
  function progress() {
    var bar = document.createElement("div");
    bar.className = "cm-progress";
    document.body.appendChild(bar);
    var ticking = false;
    function upd() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + "%";
      ticking = false;
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* ---------- bottom nav detection + support button ---------- */
  var NAV_SEL = ".bnav, .bottom-nav";
  function navVisible() {
    var n = document.querySelector(NAV_SEL);
    return !!(n && getComputedStyle(n).display !== "none");
  }
  function syncNavClass() { document.body.classList.toggle("cm-nav", navVisible()); }

  var popEl = null;
  function closePop() { if (popEl) popEl.classList.remove("open"); }
  function openPop() {
    if (!popEl) {
      popEl = document.createElement("div");
      popEl.className = "cm-pop";
      popEl.setAttribute("role", "dialog");
      popEl.setAttribute("aria-modal", "true");
      popEl.innerHTML =
        '<div class="cm-pop-card">' +
        '<div class="cm-pop-ic"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg></div>' +
        '<span class="cm-pop-tag">Coming soon</span>' +
        '<h3>Support chat is on the way</h3>' +
        '<p>Soon you will be able to type your question right here and send it straight to the Campus Market team. We are putting the finishing touches on it.</p>' +
        '<button type="button" class="cm-pop-btn">Got it</button></div>';
      popEl.addEventListener("click", function (e) { if (e.target === popEl || e.target.className === "cm-pop-btn") closePop(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });
      document.body.appendChild(popEl);
    }
    // force reflow so the transition plays
    void popEl.offsetWidth;
    popEl.classList.add("open");
  }

  function supportFab() {
    if (!document.querySelector(NAV_SEL)) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "cm-fab";
    b.setAttribute("aria-label", "Support");
    b.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg>';
    b.addEventListener("click", openPop);
    document.body.appendChild(b);
  }

  /* ---------- scroll reveal ---------- */
  var SKIP_TAG = { SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, NOSCRIPT: 1, TEMPLATE: 1, NAV: 1, HEADER: 1, BR: 1, HR: 1, IFRAME: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, OPTION: 1, CANVAS: 1, VIDEO: 1, DIALOG: 1 };
  var SKIP_CLASS = /(^|[\s_-])(modal|overlay|sheet|toast|popup|pop|drawer|dropdown|menu|ov|rmodal|vo|cart)([\s_-]|$)/i;
  var WRAP_CLASS = /(^|\s)(con|container|page|wrap|wrapper|app|main|content|inner|shell|layout|tab|tab-section|page-content)(\s|$)/;
  var WRAP_ID = /^(page|main|app|content|grid-wrap)$/;
  var ANIM_BLOCK = ["cmUp", "cmLeft", "cmRight", "cmDown", "cmZoom", "cmSkew", "cmBlur"];
  var ANIM_ITEM = ["cmPop", "cmUp", "cmFlip", "cmZoom", "cmSpin", "cmBlur", "cmBounce"];
  var ANIM_NAME = { up: "cmUp", down: "cmDown", left: "cmLeft", right: "cmRight", zoom: "cmZoom", pop: "cmPop", flip: "cmFlip", spin: "cmSpin", blur: "cmBlur", skew: "cmSkew", bounce: "cmBounce" };
  var io = null, scheduled = false, seq = 0;

  function cls(el) { return typeof el.className === "string" ? el.className : ""; }
  function sig(el) { return el.tagName + "." + (cls(el).split(/\s+/)[0] || ""); }
  function skip(el) {
    if (SKIP_TAG[el.tagName] || el.tagName === "svg" || el.hasAttribute("hidden") || el.hasAttribute("data-no-reveal")) return true;
    if (el.getAttribute("role") === "dialog" || el.getAttribute("aria-hidden") === "true") return true;
    var c = cls(el);
    if (c && (SKIP_CLASS.test(c) || /(^|\s)cm-/.test(c))) return true;
    var pos = getComputedStyle(el).position;
    return pos === "fixed" || pos === "sticky";
  }
  function isWrapper(el) {
    if (el.tagName === "SECTION" || el.tagName === "MAIN") return true;
    if (el.tagName !== "DIV") return false;
    return WRAP_CLASS.test(cls(el)) || WRAP_ID.test(el.id || "");
  }
  function kids(el) {
    var out = [];
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (!skip(c)) out.push(c);
    return out;
  }
  function isCollection(list) {
    if (list.length < 2) return false;
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var s = sig(list[i]);
      // repeated *classed* siblings (cards, tiles, stats) or list items; bare <div>/<p> repeats don't count
      if (!/\.$/.test(s) || list[i].tagName === "LI") {
        if (seen[s]) return true;
        seen[s] = 1;
      }
    }
    return false;
  }
  var MIRROR = { cmUp: "cmDown", cmDown: "cmUp", cmLeft: "cmRight", cmRight: "cmLeft", cmFlip: "cmSpin", cmBounce: "cmPop" };
  var lastY = window.scrollY || 0, goingUp = false;
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0;
    if (y !== lastY) { goingUp = y < lastY; lastY = y; }
  }, { passive: true });

  function mark(el, kind, idx) {
    if (el.hasAttribute("data-cm")) return;
    el.setAttribute("data-cm", "1");
    var name = ANIM_NAME[el.getAttribute("data-fx")];
    if (!name) {
      var list = kind === "item" ? ANIM_ITEM : ANIM_BLOCK;
      var t = el.tagName;
      if (kind === "block" && /^H[1-3]$/.test(t)) name = "cmDown";
      else name = list[(seq++) % list.length];
    }
    el._cmA = name;
    el.classList.add("cm-r");
    io.observe(el);
  }
  function visit(el, depth) {
    if (depth > 9) return;
    var list = kids(el);
    if (!list.length) return;
    if (isCollection(list)) {
      list.forEach(function (c, i) {
        if (c.hasAttribute("data-cm")) return;
        if (isWrapper(c)) visit(c, depth + 1);
        else mark(c, "item", i);
      });
      return;
    }
    list.forEach(function (c) {
      if (c.hasAttribute("data-cm")) return;
      if (isWrapper(c)) { visit(c, depth + 1); return; }
      var inner = kids(c);
      // a box that is itself a grid/list of repeated cards animates its cards, not the box
      if (isCollection(inner)) { visit(c, depth + 1); return; }
      // a plain box that only wraps one wrapper / collection is a pass-through
      if (inner.length === 1 && (isWrapper(inner[0]) || isCollection(kids(inner[0])))) { visit(c, depth + 1); return; }
      mark(c, "block", 0);
    });
  }
  function scan() {
    scheduled = false;
    if (!io || !document.body) return;
    visit(document.body, 0);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(scan);
  }
  var token = 0;
  function reveal(entries) {
    var enter = [];
    entries.forEach(function (en) {
      var el = en.target;
      var hidden = el.classList.contains("cm-r") && !el.classList.contains("cm-in");
      if (en.isIntersecting && en.intersectionRatio >= 0.08) { if (hidden) enter.push(en); }
      else if (!en.isIntersecting && !hidden) {
        // fully out of view -> reset, so it animates again when it comes back (scrolling up OR down)
        el._cmT = 0;
        el.classList.remove("cm-in");
        el.classList.add("cm-r");
      }
    });
    enter.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left; });
    enter.forEach(function (en, i) {
      var el = en.target;
      var name = el._cmA || "cmUp";
      if (goingUp && MIRROR[name]) name = MIRROR[name];
      el.style.setProperty("--cm-a", name);
      el.style.setProperty("--cm-d", Math.min(i, 8) * 45 + "ms");
      var my = (el._cmT = ++token);
      el.classList.add("cm-in");
      var done = function () {
        el.removeEventListener("animationend", done);
        if (el._cmT !== my) return;
        el.classList.remove("cm-r", "cm-in");
      };
      el.addEventListener("animationend", done);
      setTimeout(done, 1200 + Math.min(i, 8) * 45); // safety net: never leave something hidden
    });
  }
  function startReveal() {
    if (RM || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(reveal, { threshold: [0, 0.08], rootMargin: "0px 0px -3% 0px" });
    scan();
    try {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    // safety: anything visible but still hidden after 4s is shown
    setTimeout(function () {
      document.querySelectorAll(".cm-r").forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0 && !el.classList.contains("cm-in") && getComputedStyle(el).opacity === "0") el.classList.remove("cm-r");
      });
    }, 4000);
  }

  /* ---------- helpers other pages can use ---------- */
  window.cmBump = function (el) {
    if (!el) return;
    el.classList.remove("cm-bump"); void el.offsetWidth; el.classList.add("cm-bump");
  };

  window.cmBack = function () {
    if (history.length > 1 && document.referrer && new URL(document.referrer, location.href).origin === location.origin) history.back();
    else go("marketplace.html");
  };

  function registerSW() {
    if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;
    var reg = function () { navigator.serviceWorker.register("sw.js").catch(function () {}); };
    if ("requestIdleCallback" in window) requestIdleCallback(reg, { timeout: 3000 }); else setTimeout(reg, 1500);
  }
  function speculate() {
    // Chrome: pre-render the next page on hover/touch so the jump is instant
    try {
      if (!(HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules"))) return;
      var s = document.createElement("script");
      s.type = "speculationrules";
      s.textContent = JSON.stringify({ prerender: [{ where: { and: [
        { href_matches: "/*" },
        { not: { href_matches: ["/login*", "/signup*", "/payment*", "/verify*", "/reset*", "/admin*", "/vendor-dashboard*", "/buyer-dashboard*"] } }
      ] }, eagerness: "moderate" }] });
      document.head.appendChild(s);
    } catch (e) {}
  }

  function init() {
    registerSW();
    speculate();
    progress();
    syncNavClass();
    supportFab();
    window.addEventListener("resize", syncNavClass);
    startReveal();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* ================= Email-link limiter (reset + verification) =================
   Max 2 links per kind, per email, per hour.
   1) Browser pre-check  -> stops normal users instantly, no backend call at all.
   2) Server check       -> Supabase edge function "auth-email-gate" (the real lock; attackers skip the browser).
   If that function is not deployed yet, we fall back to the normal Supabase call so the site keeps working. */
(function () {
  var MAX = 2, WINDOW = 60 * 60 * 1000, LS = "cm_mail_log";
  var REDIRECT = { reset: "https://campusmarket.ng/reset-password.html", verify: "https://campusmarket.ng/verify-callback.html" };

  function read() { try { return JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { return {}; } }
  function write(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }
  function key(kind, email) { return kind + ":" + String(email || "").trim().toLowerCase(); }
  function recent(kind, email) {
    var o = read(), k = key(kind, email), now = Date.now();
    var a = (o[k] || []).filter(function (t) { return now - t < WINDOW; });
    return a;
  }
  function note(kind, email, count) {
    var o = read(), k = key(kind, email), a = recent(kind, email);
    for (var i = 0; i < (count || 1); i++) a.push(Date.now());
    o[k] = a.slice(-MAX - 1);
    // tidy old keys
    Object.keys(o).forEach(function (kk) { o[kk] = (o[kk] || []).filter(function (t) { return Date.now() - t < WINDOW; }); if (!o[kk].length) delete o[kk]; });
    write(o);
  }
  function wait(a) { return Math.max(1, Math.ceil((WINDOW - (Date.now() - a[0])) / 60000)); }
  function limitMsg(kind, mins) {
    var what = kind === "reset" ? "password reset links" : "verification emails";
    return "You've already requested the maximum of " + MAX + " " + what + " for this email. Please check your inbox (and spam folder) or try again in about " + mins + " minute" + (mins === 1 ? "" : "s") + ".";
  }

  // Call right after a successful sign-up so the first verification email counts as 1 of 2.
  window.cmAuthEmailNote = function (kind, email) { note(kind, email, 1); };

  // Returns { ok:true } | { limited:true, message } | { error:true, message }
  window.cmAuthEmail = async function (db, kind, email, captchaToken) {
    email = String(email || "").trim();
    var a = recent(kind, email);
    if (a.length >= MAX) return { limited: true, message: limitMsg(kind, wait(a)) };

    var tok = captchaToken !== undefined ? captchaToken : (window.cmCaptcha ? await window.cmCaptcha.get("cm-captcha") : undefined);
    var body = { action: kind, email: email, redirect_to: REDIRECT[kind], captcha_token: tok };
    try {
      var r = await db.functions.invoke("auth-email-gate", { body: body });
      if (!r.error && r.data && r.data.ok) { note(kind, email, 1); return { ok: true }; }
      if (r.error) {
        var ctx = r.error.context, status = ctx && ctx.status, j = null;
        if (ctx && ctx.json) { try { j = await ctx.clone().json(); } catch (e) {} }
        if (status === 429) {
          var mins = Math.max(1, Math.ceil(((j && j.retry_after_seconds) || 3600) / 60));
          note(kind, email, MAX);
          return { limited: true, message: limitMsg(kind, mins) };
        }
        if (status === 400 && j && j.error) return { error: true, message: j.message || "Please check the email address and try again." };
        // 404 (not deployed yet) / network / 5xx -> fall through to the direct call below
      }
    } catch (e) { /* fall through */ }

    try {
      var res = kind === "reset"
        ? await db.auth.resetPasswordForEmail(email, { redirectTo: REDIRECT.reset, captchaToken: tok })
        : await db.auth.resend({ type: "signup", email: email, options: { emailRedirectTo: REDIRECT.verify, captchaToken: tok } });
      if (res.error) {
        var m = res.error.message || "";
        if (/rate limit|too many|security purposes|after \d+ seconds/i.test(m)) return { limited: true, message: "Too many requests. Please wait a few minutes before trying again." };
        return { error: true, message: "We couldn't send the email right now. Please try again shortly." };
      }
      note(kind, email, 1);
      return { ok: true, fallback: true };
    } catch (e) {
      return { error: true, message: "Network problem. Please check your connection and try again." };
    }
  };
})();

/* ---- v5: friendly errors, cached lists, free-slot tracker ---- */
(function () {
  "use strict";
  var FRIENDLY = "Something went wrong on our side. We're working on it. Please try again in a moment.";
  var lastShown = 0, sent = 0;
  function toast(msg) {
    try {
      if (Date.now() - lastShown < 4000) return;
      lastShown = Date.now();
      var d = document.getElementById("cm-err");
      if (!d) { d = document.createElement("div"); d.id = "cm-err"; d.setAttribute("role", "status"); document.body.appendChild(d); }
      d.textContent = msg; d.style.display = "block";
      setTimeout(function () { d.style.display = "none"; }, 5000);
    } catch (e) {}
  }
  function report(msg) {
    try {
      if (sent++ >= 3 || !window.CM_ERR_URL) return;
      var page = location.pathname.slice(0, 200);
      fetch(window.CM_ERR_URL, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: window.CM_ERR_KEY || "" }, body: JSON.stringify({ page: page, message: String(msg || "").slice(0, 300) }) }).catch(function () {});
    } catch (e) {}
  }
  function handle(msg) {
    if (navigator.onLine === false) { toast("You seem to be offline. Check your connection and try again."); return; }
    toast(FRIENDLY); report(msg);
  }
  window.addEventListener("error", function (e) { if (e && e.message && !/ResizeObserver|Script error/i.test(e.message)) handle(e.message); });
  window.addEventListener("unhandledrejection", function (e) { var r = e && e.reason; handle((r && r.message) || r); });
  window.addEventListener("offline", function () { toast("You seem to be offline."); });
  window.cmFriendly = handle;

  // sessionStorage cache for small, rarely-changing lists (schools, categories)
  window.cmCached = async function (key, loader, ttlMs) {
    try { var c = JSON.parse(sessionStorage.getItem("cmc_" + key) || "null"); if (c && Date.now() - c.t < (ttlMs || 600000)) return c.v; } catch (e) {}
    var v = await loader();
    try { if (v && (!Array.isArray(v) || v.length)) sessionStorage.setItem("cmc_" + key, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
    return v;
  };

  // Free-slot tracker: cmSlots(db, element) fills element with a live "N of 50 free slots left" bar
  window.cmSlots = async function (db, el) {
    if (!el) return null;
    el.innerHTML = '<div class="cm-slots"><div class="sk" style="height:16px;width:60%;margin-bottom:10px"></div><div class="sk" style="height:12px"></div></div>';
    var r = null;
    try { var x = await db.rpc("get_free_slots"); if (x && !x.error && x.data) r = (typeof x.data === "string") ? JSON.parse(x.data) : x.data; } catch (e) {}
    if (Array.isArray(r)) r = r[0];
    if (!r || typeof r.left !== "number") { el.innerHTML = ""; el.style.display = "none"; return null; }
    var total = r.total || 50, left = Math.max(0, r.left), taken = total - left;
    el.style.display = "";
    el.innerHTML = '<div class="cm-slots"><div class="st"><span>' + (left > 0 ? left + " of " + total + " free slots left" : "All " + total + " free slots are taken") + '</span><span style="color:#64748b;font-weight:700">' + taken + " claimed</span></div>" +
      '<div class="bar"><i style="width:0"></i></div><p class="sm">' + (left > 0 ? "Sign up now to claim yours — free for life." : "New vendors now pay a one-time ₦5,000 for lifetime access.") + "</p></div>";
    setTimeout(function () { var i = el.querySelector(".bar i"); if (i) i.style.width = Math.min(100, Math.round(taken / total * 100)) + "%"; }, 60);
    return r;
  };
})();

/* ---- v6: Cloudflare Turnstile — visible checkbox, mandatory on login / signup / reset ---- */
(function () {
  "use strict";
  var KEY = "0x4AAAAAAFun_-9ZDEtDlSfl", boxes = {}, loaded = false, broken = false;
  var NEED = "Please verify you are human: tick the Cloudflare box above, then try again.";
  var BROKEN = "The verification box could not load. Check your connection and refresh the page.";
  function note(id, text) {
    var b = boxes[id]; if (!b) return;
    var p = b.msg;
    if (!p) { p = b.msg = document.createElement("p"); p.setAttribute("role", "alert"); p.style.cssText = "color:#b91c1c;font-size:.8rem;font-weight:600;margin:6px 0 10px"; b.el.parentNode.insertBefore(p, b.el.nextSibling); }
    p.textContent = text || "";
    p.style.display = text ? "block" : "none";
    if (text && b.el.scrollIntoView) b.el.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function render(b) {
    try {
      b.wid = window.turnstile.render(b.el, { sitekey: KEY, theme: "light", size: "normal",
        callback: function (t) { b.token = t; note(b.id, ""); },
        "expired-callback": function () { b.token = null; },
        "error-callback": function () { b.token = null; } });
    } catch (e) { broken = true; }
  }
  function init() {
    var els = document.querySelectorAll(".cm-captcha, #cm-captcha");
    if (!els.length) return;
    Array.prototype.forEach.call(els, function (el) { if (!el.id) el.id = "cm-captcha-" + Math.random().toString(36).slice(2, 6); if (!boxes[el.id]) boxes[el.id] = { el: el, id: el.id, token: null, wid: null }; });
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true;
    s.onload = function () { loaded = true; Object.keys(boxes).forEach(function (k) { render(boxes[k]); }); };
    s.onerror = function () { broken = true; Object.keys(boxes).forEach(function (k) { note(k, BROKEN); }); };
    document.head.appendChild(s);
  }
  function consume(b) { var t = b.token; b.token = null; try { if (b.wid !== null) window.turnstile.reset(b.wid); } catch (e) {} return t; }
  window.cmCaptcha = {
    // Returns a token, or null after showing the red message. Call before sign in / sign up / reset.
    require: function (id) {
      var b = boxes[id || "cm-captcha"];
      if (!b) return undefined;                 // page without a widget
      if (broken) { note(b.id, BROKEN); return null; }
      if (!b.token) { note(b.id, NEED); return null; }
      return consume(b);
    },
    // Waits briefly for a fresh token (used for "resend email", where the user cannot tick the box again)
    get: function (id) {
      var b = boxes[id || "cm-captcha"];
      if (!b) return Promise.resolve(undefined);
      return new Promise(function (res) {
        var n = 0, t = setInterval(function () {
          if (b.token || ++n > 50 || broken) { clearInterval(t); res(b.token ? consume(b) : undefined); }
        }, 200);
      });
    },
    isErr: function (m) { return /captcha/i.test(String(m || "")); },
    message: NEED
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* ---- v6: mark pages whose footer is the last thing on the page ---- */
(function () {
  function mark() { if (document.querySelector("body > footer")) document.body.classList.add("cm-has-footer"); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark); else mark();
})();
