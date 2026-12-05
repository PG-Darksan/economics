/* ==========================================================================
   経済学アトラス (Economics Atlas) — Resilient 3-Tier Visitor Counter
   Primary: Abacus API | Fallback: CountAPI | Offline: localStorage
   ========================================================================== */

(function () {
  "use strict";

  const CONFIG = {
    namespace: "pg-darksan.github.io",
    totalKey: "economics-atlas-total-v1",
    dailyKeyPrefix: "economics-atlas-day-",
    fallbackTotalKey: "pg_darksan_economics_atlas_total_v1",
    fallbackDailyPrefix: "pg_darksan_economics_atlas_day_",
    sessionStorageKey: "econ_atlas_visit_counted_date_v1",
    localTotalKey: "econ_atlas_local_total_v1",
    localPersonalKey: "econ_atlas_personal_visits_v1",
    timeoutMs: 5500
  };

  function getJstDateString() {
    try {
      const now = new Date();
      const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      const y = jst.getUTCFullYear();
      const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
      const d = String(jst.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function fetchJsonWithTimeout(url) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), CONFIG.timeoutMs) : null;
    const opts = { mode: "cors", cache: "no-store", credentials: "omit" };
    if (controller) opts.signal = controller.signal;

    return window
      .fetch(url, opts)
      .then((res) => {
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }
        return res.json();
      })
      .finally(() => {
        if (timer) window.clearTimeout(timer);
      });
  }

  async function queryAbacus(key, shouldIncrement) {
    const op = shouldIncrement ? "hit" : "get";
    const base = "https://abacus.jasoncameron.dev";
    const url = `${base}/${op}/${encodeURIComponent(CONFIG.namespace)}/${encodeURIComponent(key)}`;
    try {
      const data = await fetchJsonWithTimeout(url);
      const val = Number(data && data.value);
      if (Number.isFinite(val) && val >= 0) return val;
      throw new Error("Invalid Abacus payload");
    } catch (err) {
      if (!shouldIncrement && err && err.status === 404) {
        const hitUrl = `${base}/hit/${encodeURIComponent(CONFIG.namespace)}/${encodeURIComponent(key)}`;
        const data = await fetchJsonWithTimeout(hitUrl);
        const val = Number(data && data.value);
        if (Number.isFinite(val) && val >= 0) return val;
      }
      throw err;
    }
  }

  async function queryCountApi(key, shouldIncrement) {
    const op = shouldIncrement ? "hit" : "get";
    const base = "https://countapi.mileshilliard.com/api/v1";
    const url = `${base}/${op}/${encodeURIComponent(key)}`;
    try {
      const data = await fetchJsonWithTimeout(url);
      const val = Number(data && data.value);
      if (Number.isFinite(val) && val >= 0) return val;
      throw new Error("Invalid CountAPI payload");
    } catch (err) {
      if (!shouldIncrement && err && err.status === 404) {
        const hitUrl = `${base}/hit/${encodeURIComponent(key)}`;
        const data = await fetchJsonWithTimeout(hitUrl);
        const val = Number(data && data.value);
        if (Number.isFinite(val) && val >= 0) return val;
      }
      throw err;
    }
  }

  function animateValue(el, target, padDigits) {
    if (!el || !Number.isFinite(target)) return;
    const duration = 640;
    const start = performance.now();

    function fmt(n) {
      const v = Math.max(0, Math.round(n));
      if (padDigits && v < Math.pow(10, padDigits - 1)) {
        return String(v).padStart(padDigits, "0");
      }
      return v.toLocaleString("ja-JP");
    }

    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmt(target);
    }
    requestAnimationFrame(tick);
  }

  function bumpLocal(storageKey, shouldIncrement) {
    try {
      let n = parseInt(window.localStorage.getItem(storageKey) || "0", 10);
      if (!Number.isFinite(n) || n < 0) n = 0;
      if (shouldIncrement || n === 0) {
        n += 1;
        window.localStorage.setItem(storageKey, String(n));
      }
      return n;
    } catch (_) {
      return 1;
    }
  }

  async function initVisitorCounter() {
    const headerCountEl = document.getElementById("header-visitor-count");
    const headerDotEl = document.getElementById("header-visitor-dot");
    const footerTotalEl = document.getElementById("footer-visitor-total");
    const footerTodayEl = document.getElementById("footer-visitor-today");
    const footerPersonalEl = document.getElementById("footer-visitor-personal");
    const statusDotEl = document.getElementById("visitor-status-dot");
    const statusTextEl = document.getElementById("visitor-status-text");

    const todayJst = getJstDateString();
    const todayCompact = todayJst.replace(/-/g, "");
    const isLocalHost =
      !/^https?:$/.test(window.location.protocol) ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    let alreadyCountedSession = false;
    try {
      alreadyCountedSession = window.sessionStorage.getItem(CONFIG.sessionStorageKey) === todayJst;
    } catch (_) {}

    const shouldIncrementRemote = !alreadyCountedSession && !isLocalHost;
    const personalVisits = bumpLocal(CONFIG.localPersonalKey, !alreadyCountedSession);
    if (footerPersonalEl) {
      footerPersonalEl.textContent = `${personalVisits.toLocaleString("ja-JP")} 回目`;
    }

    let totalCount = null;
    let todayCount = null;
    let isLive = false;
    let statusMsg = "集計中...";

    const abacusDayKey = `${CONFIG.dailyKeyPrefix}${todayJst}`;
    const fallbackDayKey = `${CONFIG.fallbackDailyPrefix}${todayCompact}`;

    if (typeof window.fetch === "function" && /^https?:$/.test(window.location.protocol)) {
      try {
        const [tVal, dVal] = await Promise.all([
          queryAbacus(CONFIG.totalKey, shouldIncrementRemote),
          queryAbacus(abacusDayKey, shouldIncrementRemote)
        ]);
        totalCount = Math.max(1, tVal);
        todayCount = Math.max(1, dVal);
        isLive = true;
        statusMsg = isLocalHost ? "全体集計（ローカル非加算）" : "リアルタイム共有カウント";
      } catch (_) {
        try {
          const [tVal, dVal] = await Promise.all([
            queryCountApi(CONFIG.fallbackTotalKey, shouldIncrementRemote),
            queryCountApi(fallbackDayKey, shouldIncrementRemote)
          ]);
          totalCount = Math.max(1, tVal);
          todayCount = Math.max(1, dVal);
          isLive = true;
          statusMsg = isLocalHost ? "全体集計（ローカル非加算）" : "リアルタイム共有カウント";
        } catch (_) {
          totalCount = bumpLocal(CONFIG.localTotalKey, !alreadyCountedSession);
          todayCount = 1;
          isLive = false;
          statusMsg = "ローカル計測モード";
        }
      }
    } else {
      totalCount = bumpLocal(CONFIG.localTotalKey, !alreadyCountedSession);
      todayCount = 1;
      isLive = false;
      statusMsg = "ローカル計測モード";
    }

    if (!alreadyCountedSession) {
      try {
        window.sessionStorage.setItem(CONFIG.sessionStorageKey, todayJst);
      } catch (_) {}
    }

    if (headerCountEl && totalCount !== null) animateValue(headerCountEl, totalCount, 5);
    if (footerTotalEl && totalCount !== null) animateValue(footerTotalEl, totalCount, 6);
    if (footerTodayEl && todayCount !== null) animateValue(footerTodayEl, todayCount, 0);

    if (headerDotEl) headerDotEl.classList.toggle("is-live", isLive);
    if (statusDotEl) statusDotEl.classList.toggle("is-live", isLive);
    if (statusTextEl) statusTextEl.textContent = statusMsg;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initVisitorCounter);
  } else {
    initVisitorCounter();
  }
})();
