/* ==========================================================================
   経済学アトラス (Economics Atlas) — Interactive Application Logic
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.ECON_ATLAS_DATA;
  const CHARTS = window.ECON_ATLAS_CHARTS;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORAGE_THEME = "econ_atlas_theme_v1";
  const STORAGE_PROGRESS = "econ_atlas_completed_chapters_v1";

  const redrawRegistry = [];
  function registerRedraw(fn) {
    redrawRegistry.push(fn);
  }
  function redrawAll() {
    for (const fn of redrawRegistry) {
      try {
        fn();
      } catch (_) {}
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ========================================================================
     1. Theme Toggle
     ======================================================================== */
  function initTheme() {
    const btn = $("#theme-toggle-btn");
    const icon = $("#theme-icon");

    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (icon) icon.textContent = theme === "dark" ? "☀" : "◐";
      if (btn) btn.setAttribute("title", theme === "dark" ? "ライトテーマに切替" : "ダークテーマに切替");
      redrawAll();
    }

    let saved = null;
    try {
      saved = window.localStorage.getItem(STORAGE_THEME);
    } catch (_) {}
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));

    if (btn) {
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try {
          window.localStorage.setItem(STORAGE_THEME, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  }

  /* ========================================================================
     2. Navigation, Scroll Progress & Active Section Highlight
     ======================================================================== */
  function initNavigation() {
    const progressEl = $("#reading-progress");
    const mobileBtn = $("#mobile-nav-toggle");
    const navEl = $("#site-nav");
    const navLinks = $$(".nav-link");
    const sections = navLinks
      .map((a) => {
        const id = a.getAttribute("href");
        return id && id.startsWith("#") ? $(id) : null;
      })
      .filter(Boolean);

    if (mobileBtn && navEl) {
      mobileBtn.addEventListener("click", () => {
        const open = navEl.classList.toggle("is-open");
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
      navLinks.forEach((a) =>
        a.addEventListener("click", () => {
          navEl.classList.remove("is-open");
          mobileBtn.setAttribute("aria-expanded", "false");
        })
      );
    }

    function onScroll() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressEl && docHeight > 0) {
        progressEl.style.width = `${Math.min(100, Math.max(0, (scrollTop / docHeight) * 100))}%`;
      }

      let currentId = "";
      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= 130) currentId = sec.id;
      }
      navLinks.forEach((a) => {
        a.classList.toggle("is-active", a.getAttribute("href") === `#${currentId}`);
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ========================================================================
     3. Roadmap & Study Progress Tracker
     ======================================================================== */
  function initRoadmapAndProgress() {
    const grid = $("#roadmap-grid");
    const progressFill = $("#study-progress-fill");
    const progressText = $("#study-progress-text");
    const toggles = $$(".complete-toggle");

    let completed = new Set();
    try {
      const raw = JSON.parse(window.localStorage.getItem(STORAGE_PROGRESS) || "[]");
      if (Array.isArray(raw)) completed = new Set(raw);
    } catch (_) {}

    function save() {
      try {
        window.localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(Array.from(completed)));
      } catch (_) {}
    }

    function render() {
      const total = DATA.ROADMAP.length;
      const count = DATA.ROADMAP.filter((ch) => completed.has(ch.id)).length;
      if (progressFill) progressFill.style.width = `${(count / total) * 100}%`;
      if (progressText) progressText.textContent = `${count} / ${total} 章`;

      if (grid) {
        grid.innerHTML = DATA.ROADMAP.map((ch) => {
          const done = completed.has(ch.id);
          return `
            <a class="roadmap-item ${done ? "is-done" : ""}" href="#${escapeHtml(ch.id)}">
              <div class="roadmap-num">
                <span>CH.${escapeHtml(ch.num)}</span>
                <span>${done ? "✓ 完了" : "→"}</span>
              </div>
              <div class="roadmap-name">${escapeHtml(ch.title)}</div>
              <div class="roadmap-desc">${escapeHtml(ch.desc)}</div>
            </a>
          `;
        }).join("");
      }

      toggles.forEach((btn) => {
        const id = btn.dataset.chapter;
        const done = completed.has(id);
        btn.classList.toggle("is-done", done);
        btn.textContent = done ? "✓ 学習済み" : "○ この章を学習済みにする";
      });
    }

    toggles.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.chapter;
        if (completed.has(id)) completed.delete(id);
        else completed.add(id);
        save();
        render();
      });
    });

    render();
  }

  /* ========================================================================
     4. Hero Live Market Mini Widget (Animated Transition)
     ======================================================================== */
  function initHeroMarket() {
    const canvas = $("#hero-market-canvas");
    if (!canvas) return;

    const presets = {
      base: { demandShift: 0, supplyShift: 0 },
      boom: { demandShift: 22, supplyShift: 0 },
      oil: { demandShift: 0, supplyShift: -20 },
      tech: { demandShift: 0, supplyShift: 22 }
    };

    const current = { demandShift: 0, supplyShift: 0 };
    let target = { ...presets.base };
    let rafId = null;

    function paint() {
      const res = CHARTS.drawHeroMarket(canvas, current);
      $("#hero-eq-price").textContent = `${res.price} 円`;
      $("#hero-eq-qty").textContent = `${res.qty} 万個`;
      $("#hero-eq-surplus").textContent = res.surplus.toLocaleString("ja-JP");
    }

    function animateTo(nextTarget) {
      target = { ...nextTarget };
      if (rafId) cancelAnimationFrame(rafId);

      function step() {
        const dD = target.demandShift - current.demandShift;
        const dS = target.supplyShift - current.supplyShift;
        if (Math.abs(dD) < 0.15 && Math.abs(dS) < 0.15) {
          current.demandShift = target.demandShift;
          current.supplyShift = target.supplyShift;
          paint();
          rafId = null;
          return;
        }
        current.demandShift += dD * 0.2;
        current.supplyShift += dS * 0.2;
        paint();
        rafId = requestAnimationFrame(step);
      }
      rafId = requestAnimationFrame(step);
    }

    const buttons = $$("[data-hero-preset]");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.heroPreset;
        if (!presets[key]) return;
        buttons.forEach((b) => b.classList.toggle("is-active", b === btn));
        animateTo(presets[key]);
      });
    });

    registerRedraw(paint);
    paint();
  }

  /* ========================================================================
     5. Chapter 01: Microeconomic Market Lab & Tables
     ======================================================================== */
  function initMicroSection() {
    // Render tables & failure cards
    const msBody = $("#market-structures-body");
    if (msBody) {
      msBody.innerHTML = DATA.MARKET_STRUCTURES.map(
        (m) => `
          <tr>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td>${escapeHtml(m.firms)}</td>
            <td>${escapeHtml(m.product)}</td>
            <td>${escapeHtml(m.barrier)}</td>
            <td>${escapeHtml(m.pricePower)}</td>
            <td>${escapeHtml(m.example)}</td>
          </tr>
        `
      ).join("");
    }

    const mfGrid = $("#market-failures-grid");
    if (mfGrid) {
      mfGrid.innerHTML = DATA.MARKET_FAILURES.map(
        (f) => `
          <article class="concept-card">
            <span class="concept-tag ${escapeHtml(f.tone)}">${escapeHtml(f.tag)}</span>
            <h3>${escapeHtml(f.title)}</h3>
            <p>${escapeHtml(f.body)}</p>
            <div class="formula-box">${escapeHtml(f.remedy)}</div>
          </article>
        `
      ).join("");
    }

    const canvas = $("#micro-canvas");
    if (!canvas) return;

    const dShiftEl = $("#micro-demand-shift");
    const sShiftEl = $("#micro-supply-shift");
    const dSlopeEl = $("#micro-demand-slope");
    const taxEl = $("#micro-tax");
    const ctrlPriceEl = $("#micro-control-price");
    const taxGroup = $("#micro-tax-group");
    const priceGroup = $("#micro-price-group");
    const priceLabel = $("#micro-control-price-label");
    const modeBtns = $$("[data-micro-mode]");
    const presetBtns = $$("[data-micro-preset]");

    let controlMode = "tax";

    function syncModeUI() {
      modeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.microMode === controlMode));
      if (controlMode === "tax") {
        taxGroup.hidden = false;
        priceGroup.hidden = true;
      } else {
        taxGroup.hidden = true;
        priceGroup.hidden = false;
        priceLabel.textContent = controlMode === "ceiling" ? "価格上限（これ以上値上げ禁止）" : "価格下限（これ以下値下げ禁止）";
      }
    }

    function update() {
      const params = {
        demandShift: Number(dShiftEl.value),
        supplyShift: Number(sShiftEl.value),
        demandSlope: Number(dSlopeEl.value),
        tax: Number(taxEl.value),
        controlMode,
        controlPrice: Number(ctrlPriceEl.value)
      };

      $("#micro-demand-shift-val").textContent = (params.demandShift > 0 ? "+" : "") + params.demandShift;
      $("#micro-supply-shift-val").textContent = (params.supplyShift > 0 ? "+" : "") + params.supplyShift;
      $("#micro-demand-slope-val").textContent = params.demandSlope.toFixed(2);
      $("#micro-tax-val").textContent = `${params.tax} 円`;
      $("#micro-control-price-val").textContent = `${params.controlPrice} 円`;

      const res = CHARTS.drawMicroMarket(canvas, params);

      $("#micro-pb").textContent = `${res.pBuyer} 円`;
      $("#micro-ps").textContent = `${res.pSeller} 円`;
      $("#micro-q").textContent = `${res.qTrade.toFixed(1)}`;
      $("#micro-cs").textContent = res.cs.toLocaleString("ja-JP");
      $("#micro-psur").textContent = res.ps.toLocaleString("ja-JP");
      $("#micro-taxrev").textContent = res.taxRev.toLocaleString("ja-JP");
      $("#micro-dwl").textContent = res.dwl.toLocaleString("ja-JP");
      $("#micro-elast").textContent = res.elasticity.toFixed(2);

      const insightEl = $("#micro-insight");
      if (controlMode === "tax") {
        if (params.tax === 0) {
          insightEl.innerHTML =
            `<strong>自由市場のパレート最適状態：</strong>需要曲線と供給曲線の交点で取引が成立し、死荷重（DWL）は <strong>0</strong>。社会的総余剰（消費者余剰＋生産者余剰）が <strong>${res.totalSurplus.toLocaleString("ja-JP")}</strong> で最大化されています。`;
        } else {
          const sellerShare = 100 - res.buyerTaxShare;
          insightEl.innerHTML =
            `<strong>従量税 ${params.tax}円 の帰着と死荷重：</strong>買い手は <strong>${res.buyerTaxShare}%</strong>、売り手は <strong>${sellerShare}%</strong> の税負担を実質的に分け合っています（弾力性が小さい側ほど負担が重くなります）。取引量減少により <strong>${res.dwl.toLocaleString("ja-JP")}</strong> の死荷重が発生しました。`;
        }
      } else if (controlMode === "ceiling") {
        if (res.shortage > 0) {
          insightEl.innerHTML =
            `<strong>有効な価格上限（家賃規制など）：</strong>均衡価格より低く抑えた結果、供給が減って <strong>${res.shortage.toFixed(1)} 万個分の超過需要（品不足・行列）</strong> と死荷重 <strong>${res.dwl.toLocaleString("ja-JP")}</strong> が発生しています。`;
        } else {
          insightEl.innerHTML =
            `<strong>拘束力のない価格上限：</strong>上限価格 (${params.controlPrice}円) が市場均衡価格より高いため、市場に影響を与えず自由均衡のまま成立しています。`;
        }
      } else {
        if (res.surplusQty > 0) {
          insightEl.innerHTML =
            `<strong>有効な価格下限（最低価格保証など）：</strong>均衡価格より高く固定した結果、需要が減って <strong>${res.surplusQty.toFixed(1)} 万個分の超過供給（売れ残り・失業圧力）</strong> と死荷重 <strong>${res.dwl.toLocaleString("ja-JP")}</strong> が生じています。`;
        } else {
          insightEl.innerHTML =
            `<strong>拘束力のない価格下限：</strong>下限価格 (${params.controlPrice}円) が市場均衡価格より低いため、市場はそのまま自由均衡で落ち着いています。`;
        }
      }
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        controlMode = btn.dataset.microMode;
        if (controlMode === "ceiling" && Number(ctrlPriceEl.value) > 55) ctrlPriceEl.value = 42;
        if (controlMode === "floor" && Number(ctrlPriceEl.value) < 65) ctrlPriceEl.value = 78;
        syncModeUI();
        update();
      });
    });

    const microPresets = {
      normal: { mode: "tax", d: 0, s: 0, slope: 0.85, tax: 0, price: 60 },
      tax: { mode: "tax", d: 0, s: 0, slope: 0.85, tax: 24, price: 60 },
      inelastic: { mode: "tax", d: 0, s: 0, slope: 1.75, tax: 24, price: 60 },
      ceiling: { mode: "ceiling", d: 0, s: 0, slope: 0.85, tax: 0, price: 42 },
      floor: { mode: "floor", d: 0, s: 0, slope: 0.85, tax: 0, price: 78 }
    };

    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = microPresets[btn.dataset.microPreset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        controlMode = p.mode;
        dShiftEl.value = p.d;
        sShiftEl.value = p.s;
        dSlopeEl.value = p.slope;
        taxEl.value = p.tax;
        ctrlPriceEl.value = p.price;
        syncModeUI();
        update();
      });
    });

    [dShiftEl, sShiftEl, dSlopeEl, taxEl, ctrlPriceEl].forEach((el) =>
      el.addEventListener("input", () => {
        presetBtns.forEach((b) => b.classList.remove("is-active"));
        update();
      })
    );

    syncModeUI();
    registerRedraw(update);
    update();
  }

  /* ========================================================================
     6. Chapter 02: Macro IS-LM & Multiplier Lab
     ======================================================================== */
  function initMacroSection() {
    const indBody = $("#macro-indicators-body");
    if (indBody) {
      indBody.innerHTML = DATA.MACRO_INDICATORS.map(
        (row) => `
          <tr>
            <td><strong>${escapeHtml(row.name)}</strong></td>
            <td>${escapeHtml(row.meaning)}</td>
            <td>${escapeHtml(row.watch)}</td>
          </tr>
        `
      ).join("");
    }

    const tabIslm = $("#macro-tab-islm");
    const tabMult = $("#macro-tab-mult");
    const panelIslm = $("#macro-panel-islm");
    const panelMult = $("#macro-panel-mult");

    const islmCanvas = $("#islm-canvas");
    const fiscalEl = $("#islm-fiscal");
    const moneyEl = $("#islm-money");
    const islmMpcEl = $("#islm-mpc");
    const trapEl = $("#islm-trap");

    const multCanvas = $("#mult-canvas");
    const spendEl = $("#mult-spend");
    const multMpcEl = $("#mult-mpc");

    function updateIslm() {
      if (!islmCanvas || panelIslm.hidden) return;
      const params = {
        fiscalShift: Number(fiscalEl.value),
        moneyShift: Number(moneyEl.value),
        mpc: Number(islmMpcEl.value),
        trap: Boolean(trapEl.checked)
      };

      $("#islm-fiscal-val").textContent = `${params.fiscalShift > 0 ? "+" : ""}${params.fiscalShift} 兆円`;
      $("#islm-money-val").textContent = `${params.moneyShift > 0 ? "+" : ""}${params.moneyShift}`;
      $("#islm-mpc-val").textContent = params.mpc.toFixed(2);

      const res = CHARTS.drawIsLm(islmCanvas, params);
      $("#islm-y").textContent = `${res.y1} 兆円`;
      $("#islm-r").textContent = `${res.r1}%`;
      $("#islm-dy").textContent = `${res.deltaY > 0 ? "+" : ""}${res.deltaY} 兆円`;
      $("#islm-co").textContent = `${res.crowdingOut} 兆円`;

      const ins = $("#islm-insight");
      if (params.trap) {
        if (params.fiscalShift === 0 && params.moneyShift > 0) {
          ins.innerHTML =
            `<strong>流動性のわな（金融政策の限界）：</strong>名目利子率がゼロ近傍に張り付いているため、伝統的な金融緩和で LM曲線を右に動かしても利子率が下がらず、GDP はほとんど増えません。`;
        } else if (params.fiscalShift > 0) {
          ins.innerHTML =
            `<strong>流動性のわなでの財政出動：</strong>LM曲線が水平領域にあるため、政府支出を増やしても利子率上昇（クラウディングアウト）がほぼ起きず、財政政策が極めて高い景気押上効果を発揮します。`;
        } else {
          ins.innerHTML =
            `<strong>流動性のわなモード有効：</strong>ゼロ金利下限を再現中。金融緩和スライダーと財政政策スライダーをそれぞれ動かして効き目の違いを比べてみてください。`;
        }
      } else if (params.fiscalShift > 0 && params.moneyShift > 0) {
        ins.innerHTML =
          `<strong>ポリシーミックス（財政拡張＋金融緩和）：</strong>財政出動による金利上昇圧力を金融緩和が吸収するため、クラウディングアウトを抑えながら GDP を <strong>+${res.deltaY}兆円</strong> 大きく押し上げています。`;
      } else if (params.fiscalShift > 0 && params.moneyShift === 0) {
        ins.innerHTML =
          `<strong>財政拡張とクラウディングアウト：</strong>IS曲線が右シフトして GDP は <strong>+${res.deltaY}兆円</strong> 増えましたが、同時に利子率が <strong>+${res.deltaR}%pt</strong> 上昇したため、民間投資が約 <strong>${res.crowdingOut}兆円</strong> 押し出されました。`;
      } else if (params.moneyShift > 0 && params.fiscalShift === 0) {
        ins.innerHTML =
          `<strong>金融緩和（LM右シフト）：</strong>マネー供給増により利子率が <strong>${res.deltaR}%pt</strong> 低下し、企業の設備投資が刺激されて GDP が <strong>+${res.deltaY}兆円</strong> 拡大しました。`;
      } else {
        ins.innerHTML =
          `現在の均衡は GDP = <strong>${res.y1}兆円</strong>、利子率 = <strong>${res.r1}%</strong>（単純乗数 k = ${res.multiplier}）。財政・金融スライダーを動かして政策の波及を比較してください。`;
      }
    }

    function updateMult() {
      if (!multCanvas || panelMult.hidden) return;
      const params = {
        initialSpend: Number(spendEl.value),
        mpc: Number(multMpcEl.value)
      };
      $("#mult-spend-val").textContent = `${params.initialSpend} 兆円`;
      $("#mult-mpc-val").textContent = params.mpc.toFixed(2);

      const res = CHARTS.drawMultiplier(multCanvas, params);
      $("#mult-k").textContent = `${res.multiplier} 倍`;
      $("#mult-total").textContent = `${res.totalImpact} 兆円`;
      $("#mult-wave8").textContent = `${res.wave8Cum} 兆円 (${res.coveragePct}%)`;

      $("#mult-insight").innerHTML =
        `初期投資 <strong>${params.initialSpend}兆円</strong> が家計の所得となり、その <strong>${Math.round(params.mpc * 100)}%</strong> が次の消費へ回る連鎖が繰り返されると、理論上の総GDP押上額は <strong>${res.totalImpact}兆円（${res.multiplier}倍）</strong> に達します。第8波までで全体の <strong>${res.coveragePct}%</strong> が実現します。`;
    }

    if (tabIslm && tabMult) {
      tabIslm.addEventListener("click", () => {
        tabIslm.classList.add("is-active");
        tabMult.classList.remove("is-active");
        panelIslm.hidden = false;
        panelMult.hidden = true;
        updateIslm();
      });
      tabMult.addEventListener("click", () => {
        tabMult.classList.add("is-active");
        tabIslm.classList.remove("is-active");
        panelMult.hidden = false;
        panelIslm.hidden = true;
        updateMult();
      });
    }

    [fiscalEl, moneyEl, islmMpcEl, trapEl].forEach((el) => el && el.addEventListener("input", updateIslm));
    [spendEl, multMpcEl].forEach((el) => el && el.addEventListener("input", updateMult));

    const mixBtn = $("#islm-preset-mix");
    if (mixBtn) {
      mixBtn.addEventListener("click", () => {
        fiscalEl.value = 40;
        moneyEl.value = 45;
        trapEl.checked = false;
        updateIslm();
      });
    }
    const resetBtn = $("#islm-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        fiscalEl.value = 0;
        moneyEl.value = 0;
        islmMpcEl.value = 0.65;
        trapEl.checked = false;
        updateIslm();
      });
    }

    registerRedraw(() => {
      updateIslm();
      updateMult();
    });
    updateIslm();
  }

  /* ========================================================================
     7. Chapter 03: Finance — Credit Creation & Fisher Equation
     ======================================================================== */
  function initFinanceSection() {
    const toolsGrid = $("#monetary-tools-grid");
    if (toolsGrid) {
      toolsGrid.innerHTML = DATA.MONETARY_TOOLS.map(
        (t) => `
          <article class="concept-card">
            <span class="concept-tag ${escapeHtml(t.tone)}">${escapeHtml(t.tag)}</span>
            <h3>${escapeHtml(t.title)}</h3>
            <p>${escapeHtml(t.body)}</p>
          </article>
        `
      ).join("");
    }

    const canvas = $("#credit-canvas");
    const depEl = $("#credit-deposit");
    const resEl = $("#credit-reserve");
    const nomEl = $("#fisher-nominal");
    const infEl = $("#fisher-inflation");

    function updateCredit() {
      if (!canvas) return;
      const initialDeposit = Number(depEl.value);
      const reserveRate = Number(resEl.value);
      $("#credit-deposit-val").textContent = `${initialDeposit.toLocaleString("ja-JP")} 万円`;
      $("#credit-reserve-val").textContent = `${reserveRate}%`;

      const res = CHARTS.drawCreditCreation(canvas, { initialDeposit, reserveRate });
      $("#credit-mult").textContent = `${res.multiplier} 倍`;
      $("#credit-total").textContent = `${res.totalMoney.toLocaleString("ja-JP")} 万円`;
      $("#credit-created").textContent = `+${res.createdMoney.toLocaleString("ja-JP")} 万円`;
    }

    function updateFisher() {
      const i = Number(nomEl.value);
      const pi = Number(infEl.value);
      $("#fisher-nominal-val").textContent = `${i.toFixed(2)}%`;
      $("#fisher-inflation-val").textContent = `${pi.toFixed(2)}%`;

      // Exact Fisher equation: (1+r) = (1+i)/(1+pi)
      const exactReal = ((1 + i / 100) / (1 + pi / 100) - 1) * 100;
      const realValue10y = 100 * Math.pow((1 + i / 100) / (1 + pi / 100), 10);

      const out = $("#fisher-real");
      out.textContent = `${exactReal >= 0 ? "+" : ""}${exactReal.toFixed(2)}%（実質 ${realValue10y.toFixed(1)} 万円）`;
      out.className = `metric-val ${exactReal < 0 ? "is-red" : "is-green"}`;

      const hint = $("#fisher-insight");
      if (exactReal < -0.05) {
        hint.textContent = "実質金利がマイナス：現金預金は10年で購買力が目減りする一方、企業や住宅ローンの借入負担は実質的に軽くなります。";
      } else if (exactReal > 0.05) {
        hint.textContent = "実質金利がプラス：インフレを上回る利回りを得られ、貯蓄の実質購買力が増加します。反面、借入コストは重くなります。";
      } else {
        hint.textContent = "実質金利がほぼゼロ：金利による増加分と物価上昇による目減り分がちょうど相殺されています。";
      }
    }

    [depEl, resEl].forEach((el) => el && el.addEventListener("input", updateCredit));
    [nomEl, infEl].forEach((el) => el && el.addEventListener("input", updateFisher));

    registerRedraw(updateCredit);
    updateCredit();
    updateFisher();
  }

  /* ========================================================================
     8. Chapter 04: Game Theory Nash Finder & Repeated Dilemma Arena
     ======================================================================== */
  function initGameSection() {
    const presetBtns = $$("[data-game-preset]");
    let currentKey = "prisoner";

    function getInput(player, r, c) {
      return $(`#p${player}-${r}-${c}`);
    }

    function loadPreset(key) {
      const p = DATA.GAME_PRESETS[key];
      if (!p) return;
      currentKey = key;
      presetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.gamePreset === key));

      $("#game-preset-desc").textContent = p.desc;
      $("#game-row-0").textContent = p.rLabels[0];
      $("#game-row-1").textContent = p.rLabels[1];
      $("#game-col-0").textContent = p.cLabels[0];
      $("#game-col-1").textContent = p.cLabels[1];

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          getInput(1, r, c).value = p.matrix[r][c][0];
          getInput(2, r, c).value = p.matrix[r][c][1];
        }
      }
      analyzeMatrix();
    }

    function analyzeMatrix() {
      const m = [
        [
          [Number(getInput(1, 0, 0).value) || 0, Number(getInput(2, 0, 0).value) || 0],
          [Number(getInput(1, 0, 1).value) || 0, Number(getInput(2, 0, 1).value) || 0]
        ],
        [
          [Number(getInput(1, 1, 0).value) || 0, Number(getInput(2, 1, 0).value) || 0],
          [Number(getInput(1, 1, 1).value) || 0, Number(getInput(2, 1, 1).value) || 0]
        ]
      ];

      // Best responses for P1 (given each column c)
      const br1 = [
        [false, false],
        [false, false]
      ];
      for (let c = 0; c < 2; c++) {
        const max1 = Math.max(m[0][c][0], m[1][c][0]);
        br1[0][c] = m[0][c][0] === max1;
        br1[1][c] = m[1][c][0] === max1;
      }

      // Best responses for P2 (given each row r)
      const br2 = [
        [false, false],
        [false, false]
      ];
      for (let r = 0; r < 2; r++) {
        const max2 = Math.max(m[r][0][1], m[r][1][1]);
        br2[r][0] = m[r][0][1] === max2;
        br2[r][1] = m[r][1][1] === max2;
      }

      // Pareto optimal outcomes
      const outcomes = [];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          outcomes.push({ r, c, u1: m[r][c][0], u2: m[r][c][1] });
        }
      }

      const nashList = [];
      const rLabels = [$("#game-row-0").textContent, $("#game-row-1").textContent];
      const cLabels = [$("#game-col-0").textContent, $("#game-col-1").textContent];

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const isNash = br1[r][c] && br2[r][c];
          const isPareto = !outcomes.some(
            (o) => o.u1 >= m[r][c][0] && o.u2 >= m[r][c][1] && (o.u1 > m[r][c][0] || o.u2 > m[r][c][1])
          );

          getInput(1, r, c).classList.toggle("is-br", br1[r][c]);
          getInput(2, r, c).classList.toggle("is-br", br2[r][c]);
          $(`#cell-${r}-${c}`).classList.toggle("is-nash", isNash);

          const badges = [];
          if (isNash) {
            badges.push('<span class="mini-badge nash">ナッシュ均衡</span>');
            nashList.push(`(${rLabels[r]}, ${cLabels[c]}) [${m[r][c][0]}, ${m[r][c][1]}]`);
          }
          if (isPareto) {
            badges.push('<span class="mini-badge pareto">パレート最適</span>');
          }
          $(`#badges-${r}-${c}`).innerHTML = badges.join("");
        }
      }

      const analysisEl = $("#game-analysis");
      if (nashList.length === 0) {
        analysisEl.innerHTML =
          "<strong>純粋戦略ナッシュ均衡なし：</strong>相手の手を読み合うじゃんけん型構造のため、確率的に手を混ぜる「混合戦略ナッシュ均衡」が存在します。";
      } else {
        analysisEl.innerHTML =
          `<strong>検出された純粋戦略ナッシュ均衡（${nashList.length}個）：</strong>${escapeHtml(nashList.join(" ／ "))}。<br />赤枠下線の数値は、相手の戦略を固定したときの各プレイヤーの最適反応を示しています。`;
      }
    }

    presetBtns.forEach((btn) => btn.addEventListener("click", () => loadPreset(btn.dataset.gamePreset)));
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        getInput(1, r, c).addEventListener("input", analyzeMatrix);
        getInput(2, r, c).addEventListener("input", analyzeMatrix);
      }
    }
    loadPreset(currentKey);

    // Repeated Prisoner's Dilemma Arena
    const stratEl = $("#arena-cpu-strategy");
    const coopBtn = $("#arena-coop-btn");
    const defectBtn = $("#arena-defect-btn");
    const resetBtn = $("#arena-reset-btn");

    const MAX_ROUNDS = 5;
    let round = 0;
    let youScore = 0;
    let cpuScore = 0;
    let lastUserMove = null;
    let userEverDefected = false;
    let history = [];

    function decideCpuMove() {
      const strat = stratEl.value;
      if (strat === "defect") return "D";
      if (strat === "cooperate") return "C";
      if (strat === "grim") return userEverDefected ? "D" : "C";
      // tft
      return lastUserMove === null ? "C" : lastUserMove;
    }

    function renderArena() {
      $("#arena-round").textContent = `${round} / ${MAX_ROUNDS}`;
      $("#arena-you").textContent = String(youScore);
      $("#arena-cpu").textContent = String(cpuScore);
      $("#arena-log").innerHTML = history
        .map(
          (h) =>
            `<span class="round-pill">R${h.r}: あなた${h.u} vs CPU${h.c} (+${h.us}/+${h.cs})</span>`
        )
        .join("");

      const finished = round >= MAX_ROUNDS;
      coopBtn.disabled = finished;
      defectBtn.disabled = finished;

      const summary = $("#arena-summary");
      if (round === 0) {
        summary.textContent = "「協調する」または「裏切る」を押して第1ラウンドを開始してください。";
      } else if (finished) {
        const verdict =
          youScore > cpuScore
            ? "あなたの勝利！"
            : youScore < cpuScore
              ? "CPUの勝利！"
              : "引き分け！";
        const note =
          youScore >= 15 && cpuScore >= 15
            ? "互いに協調を維持したことで、双方とも最高水準の合計15点（パレート最適）に到達しました！"
            : "目先の裏切りは1回だけ高得点になりますが、相手の報復（しっぺ返し等）を招くと長期合計点が伸び悩みます。";
        summary.innerHTML = `<strong>5ラウンド終了：${verdict}</strong>（あなた ${youScore}点 vs CPU ${cpuScore}点）<br />${note}`;
      } else {
        const last = history[history.length - 1];
        summary.innerHTML = `第${last.r}ラウンド：あなたは <strong>${last.u === "C" ? "協調" : "裏切り"}</strong>、CPUは <strong>${last.c === "C" ? "協調" : "裏切り"}</strong> を選択（あなた +${last.us}点 / CPU +${last.cs}点）。`;
      }
    }

    function playRound(userMove) {
      if (round >= MAX_ROUNDS) return;
      const cpuMove = decideCpuMove();
      let us = 0;
      let cs = 0;
      if (userMove === "C" && cpuMove === "C") {
        us = 3;
        cs = 3;
      } else if (userMove === "D" && cpuMove === "C") {
        us = 5;
        cs = 0;
      } else if (userMove === "C" && cpuMove === "D") {
        us = 0;
        cs = 5;
      } else {
        us = 1;
        cs = 1;
      }

      round += 1;
      youScore += us;
      cpuScore += cs;
      lastUserMove = userMove;
      if (userMove === "D") userEverDefected = true;
      history.push({ r: round, u: userMove, c: cpuMove, us, cs });
      renderArena();
    }

    function resetArena() {
      round = 0;
      youScore = 0;
      cpuScore = 0;
      lastUserMove = null;
      userEverDefected = false;
      history = [];
      renderArena();
    }

    coopBtn.addEventListener("click", () => playRound("C"));
    defectBtn.addEventListener("click", () => playRound("D"));
    resetBtn.addEventListener("click", resetArena);
    stratEl.addEventListener("change", resetArena);
    renderArena();
  }

  /* ========================================================================
     9. Chapter 05: Behavioral Economics — Prospect Theory & Biases
     ======================================================================== */
  function initBehavioralSection() {
    const grid = $("#biases-grid");
    if (grid) {
      grid.innerHTML = DATA.BEHAVIORAL_BIASES.map(
        (b) => `
          <article class="concept-card">
            <span class="concept-tag ${escapeHtml(b.tone)}">${escapeHtml(b.tag)}</span>
            <h3>${escapeHtml(b.title)}</h3>
            <p>${escapeHtml(b.body)}</p>
          </article>
        `
      ).join("");
    }

    const canvas = $("#prospect-canvas");
    const lambdaEl = $("#prospect-lambda");
    const alphaEl = $("#prospect-alpha");

    function updateCurve() {
      if (!canvas) return;
      const lambda = Number(lambdaEl.value);
      const alpha = Number(alphaEl.value);
      $("#prospect-lambda-val").textContent = lambda.toFixed(2);
      $("#prospect-alpha-val").textContent = alpha.toFixed(2);

      const res = CHARTS.drawProspectCurve(canvas, { lambda, alpha });
      $("#prospect-gain5").textContent = `+${res.gain5}`;
      $("#prospect-loss5").textContent = `-${res.loss5}`;
      $("#prospect-ratio").textContent = `${res.painRatio} 倍`;
    }

    [lambdaEl, alphaEl].forEach((el) => el && el.addEventListener("input", updateCurve));
    registerRedraw(updateCurve);
    updateCurve();

    // 2-Question Behavioral Experiment
    const picks = { gain: null, loss: null };
    const expBtns = $$(".exp-btn");
    expBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = btn.dataset.expQ;
        const v = btn.dataset.expVal;
        picks[q] = v;
        expBtns
          .filter((b) => b.dataset.expQ === q)
          .forEach((b) => b.classList.toggle("is-selected", b === btn));

        const resEl = $("#exp-result");
        if (!picks.gain || !picks.loss) {
          resEl.textContent = "もう一方のテストも選ぶと、あなたの判断パターンを診断します。";
          return;
        }

        if (picks.gain === "safe" && picks.loss === "risky") {
          resEl.innerHTML =
            "<strong>典型的なプロスペクト理論パターン（反射効果）！</strong><br />利得では確実な5万円（リスク回避）、損失では一発逆転の賭け（リスク追求）を選びました。カーネマンらの実験でも大半の人がこの選択をし、期待値が同じでも参照点の上下でリスク態度が反転することが実証されています。";
        } else if (picks.gain === "safe" && picks.loss === "safe") {
          resEl.innerHTML =
            "<strong>一貫したリスク回避型（伝統的期待効用理論に近い選択）！</strong><br />利得でも損失でもブレの少ない確実な選択肢を選びました。不確実性を避ける堅実な選好を持っています。";
        } else if (picks.gain === "risky" && picks.loss === "risky") {
          resEl.innerHTML =
            "<strong>一貫したリスク追求型！</strong><br />儲けの場面でも損失の場面でも勝負に出るアグレッシブな選好です。期待値はどちらも同じですが、分散の大きい結果を楽しむ傾向があります。";
        } else {
          resEl.innerHTML =
            "<strong>ユニークな逆反射パターン！</strong><br />利得では勝負に出て、損失では確実に損切りする（プロトレーダー的な）選択です。感情的な損失回避に流されにくい判断と言えます。";
        }
      });
    });
  }

  /* ========================================================================
     10. Chapter 06: Comparative Advantage & Economic Thought Timeline
     ======================================================================== */
  function initInternationalAndHistory() {
    const aCarEl = $("#trade-a-car");
    const aWineEl = $("#trade-a-wine");
    const bCarEl = $("#trade-b-car");
    const bWineEl = $("#trade-b-wine");

    function updateTrade() {
      const aC = Number(aCarEl.value);
      const aW = Number(aWineEl.value);
      const bC = Number(bCarEl.value);
      const bW = Number(bWineEl.value);

      $("#trade-a-car-val").textContent = `${aC} 時間`;
      $("#trade-a-wine-val").textContent = `${aW} 時間`;
      $("#trade-b-car-val").textContent = `${bC} 時間`;
      $("#trade-b-wine-val").textContent = `${bW} 時間`;

      const ocACar = aC / aW; // wine forgone per car
      const ocBCar = bC / bW;
      $("#trade-a-oc").textContent = `A国の機会費用：自動車1台 ＝ ワイン ${ocACar.toFixed(2)}本分 ／ ワイン1本 ＝ 自動車 ${(aW / aC).toFixed(2)}台分`;
      $("#trade-b-oc").textContent = `B国の機会費用：自動車1台 ＝ ワイン ${ocBCar.toFixed(2)}本分 ／ ワイン1本 ＝ 自動車 ${(bW / bC).toFixed(2)}台分`;

      const resEl = $("#trade-result");
      const aAbsBoth = aC < bC && aW < bW;
      const bAbsBoth = bC < aC && bW < aW;
      const absNote = aAbsBoth
        ? "（※A国は自動車・ワインの<strong>両方</strong>でB国より絶対優位を持っていますが…）"
        : bAbsBoth
          ? "（※B国は自動車・ワインの<strong>両方</strong>でA国より絶対優位を持っていますが…）"
          : "";

      if (Math.abs(ocACar - ocBCar) < 0.001) {
        resEl.innerHTML =
          "<strong>機会費用が完全一致：</strong>両国の国内交換比率が全く同じであるため、この設定では比較優位による貿易利益は発生しません。どちらかの時間を1時間だけ変えてみてください。";
        return;
      }

      // Assume each country has 120 hours of labor. Autarky: 60h car + 60h wine
      const autarkyCars = 60 / aC + 60 / bC;
      const autarkyWine = 60 / aW + 60 / bW;

      if (ocACar < ocBCar) {
        // A specializes in Cars, B specializes in Wine
        const specCars = 120 / aC;
        const specWine = 120 / bW;
        resEl.innerHTML =
          `<strong>判定：A国は「自動車」、B国は「ワイン」に比較優位！</strong> ${absNote}<br />` +
          `各国120時間の労働を半分ずつ使う自給自足では世界合計 <strong>自動車 ${autarkyCars.toFixed(1)}台 ＋ ワイン ${autarkyWine.toFixed(1)}本</strong> ですが、` +
          `比較優位財に完全特化すると <strong>自動車 ${specCars.toFixed(1)}台 ＋ ワイン ${specWine.toFixed(1)}本</strong> へと生産効率が跳ね上がります（自動車1台＝ワイン ${ocACar.toFixed(2)}〜${ocBCar.toFixed(2)}本 の間で交換すれば双方が得をします）。`;
      } else {
        const specCars = 120 / bC;
        const specWine = 120 / aW;
        resEl.innerHTML =
          `<strong>判定：B国は「自動車」、A国は「ワイン」に比較優位！</strong> ${absNote}<br />` +
          `各国120時間の労働を半分ずつ使う自給自足では世界合計 <strong>自動車 ${autarkyCars.toFixed(1)}台 ＋ ワイン ${autarkyWine.toFixed(1)}本</strong> ですが、` +
          `比較優位財に完全特化すると <strong>自動車 ${specCars.toFixed(1)}台 ＋ ワイン ${specWine.toFixed(1)}本</strong> へと世界全体の生産フロンティアが拡大します（自動車1台＝ワイン ${ocBCar.toFixed(2)}〜${ocACar.toFixed(2)}本 の間で交換すれば双方Win-Win）。`;
      }
    }

    [aCarEl, aWineEl, bCarEl, bWineEl].forEach((el) => el && el.addEventListener("input", updateTrade));
    const resetBtn = $("#trade-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        aCarEl.value = 4;
        aWineEl.value = 6;
        bCarEl.value = 12;
        bWineEl.value = 8;
        updateTrade();
      });
    }
    updateTrade();

    // History Timeline
    const filtersEl = $("#history-filters");
    const listEl = $("#history-list");
    if (!filtersEl || !listEl) return;

    const schools = ["すべて", ...Array.from(new Set(DATA.THOUGHT_HISTORY.map((h) => h.school)))];
    let activeSchool = "すべて";

    function renderHistory() {
      filtersEl.innerHTML = schools
        .map(
          (s) =>
            `<button type="button" class="chip ${s === activeSchool ? "is-active" : ""}" data-school="${escapeHtml(s)}">${escapeHtml(s)}</button>`
        )
        .join("");

      const items =
        activeSchool === "すべて"
          ? DATA.THOUGHT_HISTORY
          : DATA.THOUGHT_HISTORY.filter((h) => h.school === activeSchool);

      listEl.innerHTML = items
        .map(
          (h) => `
            <article class="timeline-card">
              <div class="timeline-top">
                <span class="timeline-era">${escapeHtml(h.era)}</span>
                <span class="timeline-school">${escapeHtml(h.school)}</span>
              </div>
              <h4 class="timeline-name">${escapeHtml(h.name)}</h4>
              <div class="timeline-work">${escapeHtml(h.work)}</div>
              <p class="timeline-desc">${escapeHtml(h.desc)}</p>
            </article>
          `
        )
        .join("");

      $$("[data-school]", filtersEl).forEach((btn) =>
        btn.addEventListener("click", () => {
          activeSchool = btn.dataset.school;
          renderHistory();
        })
      );
    }
    renderHistory();
  }

  /* ========================================================================
     11. Chapter 07: Practice Quiz (15 Questions) & Searchable Glossary (52 Terms)
     ======================================================================== */
  function initQuizAndGlossary() {
    // --- Quiz ---
    let activePool = DATA.QUIZ_QUESTIONS.map((q, idx) => ({ ...q, id: idx }));
    let curIdx = 0;
    let score = 0;
    let answered = 0;
    let wrongIds = new Set();
    let locked = false;

    const catEl = $("#quiz-cat");
    const progEl = $("#quiz-progress");
    const scoreEl = $("#quiz-score");
    const ansEl = $("#quiz-answered");
    const qEl = $("#quiz-question");
    const choicesEl = $("#quiz-choices");
    const fbEl = $("#quiz-feedback");
    const nextBtn = $("#quiz-next-btn");
    const restartBtn = $("#quiz-restart-btn");
    const reviewBtn = $("#quiz-review-wrong-btn");

    function renderQuestion() {
      locked = false;
      scoreEl.textContent = String(score);
      ansEl.textContent = String(answered);
      reviewBtn.hidden = wrongIds.size === 0;

      if (curIdx >= activePool.length) {
        const pct = Math.round((score / activePool.length) * 100);
        const rank =
          pct >= 90
            ? "Sランク（エコノミスト級）"
            : pct >= 70
              ? "Aランク（経済学検定 上級水準）"
              : pct >= 50
                ? "Bランク（基礎マスター）"
                : "Cランク（これから伸びしろ大！）";
        catEl.textContent = "結果発表";
        progEl.textContent = `完了 (${activePool.length} 問)`;
        qEl.innerHTML = `お疲れさまでした！ 正解率 <strong>${pct}%</strong>（${score} / ${activePool.length} 問）— ${rank}`;
        choicesEl.innerHTML = "";
        fbEl.hidden = false;
        fbEl.innerHTML =
          wrongIds.size > 0
            ? `間違えた問題が <strong>${wrongIds.size} 問</strong> あります。「間違えた問題だけ復習」ボタンから弱点を一気に潰しましょう！`
            : "全問正解です！お見事。ぜひ各章のシミュレーターでも応用パラメータを試してみてください。";
        nextBtn.hidden = true;
        return;
      }

      const item = activePool[curIdx];
      catEl.textContent = item.cat;
      progEl.textContent = `Q${curIdx + 1} / ${activePool.length}`;
      qEl.textContent = item.q;
      fbEl.hidden = true;
      nextBtn.hidden = true;

      const letters = ["A", "B", "C", "D"];
      choicesEl.innerHTML = item.choices
        .map(
          (ch, idx) => `
            <button type="button" class="quiz-choice" data-choice="${idx}">
              <span class="mono" style="font-weight:700;color:var(--accent-primary);">${letters[idx]}.</span>
              <span>${escapeHtml(ch)}</span>
            </button>
          `
        )
        .join("");

      $$(".quiz-choice", choicesEl).forEach((btn) => {
        btn.addEventListener("click", () => {
          if (locked) return;
          locked = true;
          const picked = Number(btn.dataset.choice);
          answered += 1;
          const isOk = picked === item.answer;
          if (isOk) {
            score += 1;
            wrongIds.delete(item.id);
          } else {
            wrongIds.add(item.id);
          }

          $$(".quiz-choice", choicesEl).forEach((b, i) => {
            b.disabled = true;
            if (i === item.answer) b.classList.add("is-correct");
            else if (i === picked) b.classList.add("is-wrong");
          });

          scoreEl.textContent = String(score);
          ansEl.textContent = String(answered);
          reviewBtn.hidden = wrongIds.size === 0;

          fbEl.hidden = false;
          fbEl.innerHTML = `<strong>${isOk ? "✓ 正解！" : "✕ 不正解"}</strong>　${escapeHtml(item.explain)}`;
          nextBtn.hidden = false;
          nextBtn.textContent = curIdx + 1 >= activePool.length ? "結果を見る →" : "次の問題へ →";
        });
      });
    }

    nextBtn.addEventListener("click", () => {
      curIdx += 1;
      renderQuestion();
    });

    restartBtn.addEventListener("click", () => {
      activePool = DATA.QUIZ_QUESTIONS.map((q, idx) => ({ ...q, id: idx }));
      curIdx = 0;
      score = 0;
      answered = 0;
      wrongIds.clear();
      renderQuestion();
    });

    reviewBtn.addEventListener("click", () => {
      const subset = DATA.QUIZ_QUESTIONS.map((q, idx) => ({ ...q, id: idx })).filter((q) =>
        wrongIds.has(q.id)
      );
      if (subset.length === 0) return;
      activePool = subset;
      curIdx = 0;
      score = 0;
      answered = 0;
      renderQuestion();
    });

    renderQuestion();

    // --- Glossary ---
    const gFilters = $("#glossary-filters");
    const gSearch = $("#glossary-search");
    const gCount = $("#glossary-count");
    const gGrid = $("#glossary-grid");

    const cats = ["すべて", ...Array.from(new Set(DATA.GLOSSARY.map((g) => g.cat)))];
    let activeCat = "すべて";

    function renderGlossary() {
      gFilters.innerHTML = cats
        .map(
          (c) =>
            `<button type="button" class="chip ${c === activeCat ? "is-active" : ""}" data-gcat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join("");

      const q = (gSearch.value || "").trim().toLowerCase();
      const filtered = DATA.GLOSSARY.filter((item) => {
        if (activeCat !== "すべて" && item.cat !== activeCat) return false;
        if (!q) return true;
        return (
          item.term.toLowerCase().includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.def.toLowerCase().includes(q)
        );
      });

      gCount.textContent = `${filtered.length} / ${DATA.GLOSSARY.length} 語`;
      gGrid.innerHTML =
        filtered.length > 0
          ? filtered
              .map(
                (item) => `
                  <article class="glossary-card">
                    <div class="glossary-head">
                      <div>
                        <div class="glossary-term">${escapeHtml(item.term)}</div>
                        <span class="glossary-en">${escapeHtml(item.en)}</span>
                      </div>
                      <span class="glossary-cat">${escapeHtml(item.cat)}</span>
                    </div>
                    <p class="glossary-def">${escapeHtml(item.def)}</p>
                  </article>
                `
              )
              .join("")
          : `<p style="grid-column:1/-1;color:var(--ink-muted);padding:16px 0;">該当する用語が見つかりませんでした。別のキーワードをお試しください。</p>`;

      $$("[data-gcat]", gFilters).forEach((btn) =>
        btn.addEventListener("click", () => {
          activeCat = btn.dataset.gcat;
          renderGlossary();
        })
      );
    }

    gSearch.addEventListener("input", renderGlossary);
    renderGlossary();

    // Expose helper for global search jumping to glossary
    window.ECON_JUMP_GLOSSARY = (term) => {
      activeCat = "すべて";
      gSearch.value = term;
      renderGlossary();
      const el = $("#glossary");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    };
  }

  /* ========================================================================
     12. Global Cross-Site Search Modal (Ctrl+K / Cmd+K)
     ======================================================================== */
  function initGlobalSearch() {
    const modal = $("#search-modal");
    const openBtn = $("#open-search-btn");
    const closeBtn = $("#close-search-btn");
    const input = $("#global-search-input");
    const resultsEl = $("#global-search-results");
    if (!modal || !input || !resultsEl) return;

    const index = [
      ...DATA.ROADMAP.map((r) => ({
        kind: `第${r.num}章`,
        title: r.title,
        desc: r.desc,
        action: () => {
          const t = $(`#${r.id}`);
          if (t) t.scrollIntoView({ behavior: "smooth" });
        }
      })),
      ...DATA.THOUGHT_HISTORY.map((h) => ({
        kind: `経済思想史 (${h.era})`,
        title: `${h.name} — ${h.work}`,
        desc: h.desc,
        action: () => {
          const t = $("#history-filters");
          if (t) t.scrollIntoView({ behavior: "smooth" });
        }
      })),
      ...DATA.GLOSSARY.map((g) => ({
        kind: `用語辞典 · ${g.cat}`,
        title: `${g.term} (${g.en})`,
        desc: g.def,
        action: () => {
          if (typeof window.ECON_JUMP_GLOSSARY === "function") {
            window.ECON_JUMP_GLOSSARY(g.term);
          }
        }
      }))
    ];

    function renderResults(query) {
      const q = (query || "").trim().toLowerCase();
      const matched = q
        ? index
            .filter(
              (item) =>
                item.title.toLowerCase().includes(q) ||
                item.desc.toLowerCase().includes(q) ||
                item.kind.toLowerCase().includes(q)
            )
            .slice(0, 14)
        : index.slice(0, 7);

      if (matched.length === 0) {
        resultsEl.innerHTML =
          '<p style="padding:18px;color:var(--ink-muted);font-size:0.88rem;">一致する項目がありませんでした。</p>';
        return;
      }

      resultsEl.innerHTML = matched
        .map(
          (item, i) => `
            <button type="button" class="search-result-item" data-sidx="${i}">
              <div class="search-result-meta">${escapeHtml(item.kind)}</div>
              <div class="search-result-title">${escapeHtml(item.title)}</div>
              <div class="search-result-desc">${escapeHtml(item.desc.slice(0, 90))}${item.desc.length > 90 ? "…" : ""}</div>
            </button>
          `
        )
        .join("");

      $$("[data-sidx]", resultsEl).forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = matched[Number(btn.dataset.sidx)];
          closeModal();
          if (item && item.action) item.action();
        });
      });
    }

    function openModal() {
      modal.classList.add("is-open");
      input.value = "";
      renderResults("");
      window.setTimeout(() => input.focus(), 20);
    }

    function closeModal() {
      modal.classList.remove("is-open");
    }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    input.addEventListener("input", () => renderResults(input.value));

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openModal();
      } else if (e.key === "Escape" && modal.classList.contains("is-open")) {
        closeModal();
      }
    });
  }

  /* ========================================================================
     Boot & Responsive Redraw
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initNavigation();
    initRoadmapAndProgress();
    initHeroMarket();
    initMicroSection();
    initMacroSection();
    initFinanceSection();
    initGameSection();
    initBehavioralSection();
    initInternationalAndHistory();
    initQuizAndGlossary();
    initGlobalSearch();

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(redrawAll, 140);
    });
  });
})();
