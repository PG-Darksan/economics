/* ==========================================================================
   経済学アトラス (Economics Atlas) — High-DPI Canvas Economics Chart Engine
   ========================================================================== */

window.ECON_ATLAS_CHARTS = (function () {
  "use strict";

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return isDark
      ? {
          bg: "#1b222c",
          grid: "rgba(255, 255, 255, 0.08)",
          axis: "rgba(226, 232, 240, 0.45)",
          text: "#e9e5dc",
          muted: "#95a3b8",
          green: "#3cb892",
          greenSoft: "rgba(60, 184, 146, 0.22)",
          terracotta: "#eb6f47",
          terracottaSoft: "rgba(235, 111, 71, 0.25)",
          slate: "#5ea1df",
          slateSoft: "rgba(94, 161, 223, 0.22)",
          amber: "#e5a93b",
          amberSoft: "rgba(229, 169, 59, 0.24)",
          ghost: "rgba(160, 174, 192, 0.35)"
        }
      : {
          bg: "#fcfbf8",
          grid: "rgba(25, 34, 46, 0.07)",
          axis: "rgba(25, 34, 46, 0.48)",
          text: "#19222e",
          muted: "#626d7d",
          green: "#1d634d",
          greenSoft: "rgba(29, 99, 77, 0.16)",
          terracotta: "#c94922",
          terracottaSoft: "rgba(201, 73, 34, 0.19)",
          slate: "#2d5585",
          slateSoft: "rgba(45, 85, 133, 0.16)",
          amber: "#b57a17",
          amberSoft: "rgba(181, 122, 23, 0.2)",
          ghost: "rgba(98, 109, 125, 0.32)"
        };
  }

  function setupCanvas(canvas, aspectH) {
    const parentW = canvas.parentElement ? canvas.parentElement.clientWidth : 560;
    const cssW = Math.max(280, Math.floor(parentW));
    const cssH = aspectH || Math.round(cssW * 0.62);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cssW, h: cssH };
  }

  function drawDot(ctx, x, y, r, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLabelPill(ctx, text, x, y, bg, color) {
    ctx.save();
    ctx.font = '600 11px "JetBrains Mono", "Noto Sans JP", sans-serif';
    const padX = 6;
    const m = ctx.measureText(text);
    const bw = m.width + padX * 2;
    const bh = 20;
    const rx = Math.max(4, Math.min(x - bw / 2, ctx.canvas.clientWidth - bw - 4));
    const ry = y - bh / 2;

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(rx, ry, bw, bh, 5);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, rx + bw / 2, ry + bh / 2 + 0.5);
    ctx.restore();
  }

  /* ========================================================================
     1. Hero Live Supply & Demand Mini Market
     ======================================================================== */
  function drawHeroMarket(canvas, state) {
    const { ctx, w, h } = setupCanvas(canvas, 290);
    const C = getThemeColors();
    const pad = { l: 46, r: 22, t: 24, b: 38 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const maxQ = 100;
    const maxP = 100;
    const toX = (q) => pad.l + (q / maxQ) * pw;
    const toY = (p) => pad.t + ph - (p / maxP) * ph;

    // Subtle grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    for (let v = 20; v <= 80; v += 20) {
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(v));
      ctx.lineTo(w - pad.r, toY(v));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(toX(v), pad.t);
      ctx.lineTo(toX(v), pad.t + ph);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(w - pad.r, pad.t + ph);
    ctx.stroke();

    // Axis titles
    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("価格 P", pad.l - 34, pad.t + 6);
    ctx.textAlign = "right";
    ctx.fillText("数量 Q", w - pad.r, pad.t + ph + 26);

    // Baseline D0: P = 90 - 0.8Q, S0: P = 10 + 0.8Q => Q0=50, P0=50
    const a0 = 90;
    const c0 = 10;
    const slope = 0.8;

    const a = a0 + (state.demandShift || 0);
    const c = c0 - (state.supplyShift || 0); // positive supplyShift = rightward/downward shift (cheaper supply)

    const qEq = Math.max(5, Math.min(95, (a - c) / (2 * slope)));
    const pEq = Math.max(5, Math.min(95, c + slope * qEq));

    // Shaded Consumer & Producer Surplus
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(Math.min(maxP, a)));
    ctx.lineTo(toX(qEq), toY(pEq));
    ctx.lineTo(toX(0), toY(pEq));
    ctx.closePath();
    ctx.fillStyle = C.greenSoft;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(toX(0), toY(Math.max(0, c)));
    ctx.lineTo(toX(qEq), toY(pEq));
    ctx.lineTo(toX(0), toY(pEq));
    ctx.closePath();
    ctx.fillStyle = C.slateSoft;
    ctx.fill();

    // Baseline ghost curves
    if (state.demandShift !== 0 || state.supplyShift !== 0) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = C.ghost;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(a0));
      ctx.lineTo(toX(100), toY(a0 - slope * 100));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(toX(0), toY(c0));
      ctx.lineTo(toX(100), toY(c0 + slope * 100));
      ctx.stroke();
      ctx.restore();

      drawDot(ctx, toX(50), toY(50), 4, C.ghost);
    }

    // Active Demand curve
    const qDStart = Math.max(0, (a - maxP) / slope);
    const qDEnd = Math.min(maxQ, a / slope);
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(toX(qDStart), toY(a - slope * qDStart));
    ctx.lineTo(toX(qDEnd), toY(a - slope * qDEnd));
    ctx.stroke();

    // Active Supply curve
    const qSStart = Math.max(0, -c / slope);
    const qSEnd = Math.min(maxQ, (maxP - c) / slope);
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(toX(qSStart), toY(c + slope * qSStart));
    ctx.lineTo(toX(qSEnd), toY(c + slope * qSEnd));
    ctx.stroke();

    // Dashed projection lines
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = C.terracotta;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(pEq));
    ctx.lineTo(toX(qEq), toY(pEq));
    ctx.lineTo(toX(qEq), pad.t + ph);
    ctx.stroke();
    ctx.restore();

    // Labels for D and S
    ctx.font = '700 12px "JetBrains Mono", sans-serif';
    ctx.fillStyle = C.green;
    ctx.textAlign = "right";
    ctx.fillText("D (需要)", toX(Math.min(qDEnd, 96)), toY(Math.max(8, a - slope * Math.min(qDEnd, 96))) - 8);

    ctx.fillStyle = C.slate;
    ctx.textAlign = "right";
    ctx.fillText("S (供給)", toX(Math.min(qSEnd, 96)), toY(Math.min(94, c + slope * Math.min(qSEnd, 96))) - 8);

    // Equilibrium point
    drawDot(ctx, toX(qEq), toY(pEq), 6.5, C.terracotta, C.bg);
    drawLabelPill(ctx, `E* (${Math.round(qEq)}, ${Math.round(pEq)})`, toX(qEq) + 46, toY(pEq) - 16, C.terracotta, "#fff");

    // Axis ticks for P* and Q*
    ctx.fillStyle = C.terracotta;
    ctx.font = '700 11px "JetBrains Mono", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(String(Math.round(pEq)), pad.l - 6, toY(pEq) + 4);
    ctx.textAlign = "center";
    ctx.fillText(String(Math.round(qEq)), toX(qEq), pad.t + ph + 15);

    const cs = Math.max(0, 0.5 * (a - pEq) * qEq);
    const ps = Math.max(0, 0.5 * (pEq - c) * qEq);
    return {
      price: Math.round(pEq),
      qty: Math.round(qEq),
      surplus: Math.round(cs + ps)
    };
  }

  /* ========================================================================
     2. Microeconomic Market Lab (Equilibrium, Tax, Deadweight Loss, Controls)
     ======================================================================== */
  function drawMicroMarket(canvas, params) {
    const { ctx, w, h } = setupCanvas(canvas, 370);
    const C = getThemeColors();
    const pad = { l: 52, r: 28, t: 28, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const maxQ = 100;
    const maxP = 120;
    const toX = (q) => pad.l + (q / maxQ) * pw;
    const toY = (p) => pad.t + ph - (p / maxP) * ph;

    // Grid & numeric ticks
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = C.muted;
    ctx.font = '500 10.5px "JetBrains Mono", sans-serif';

    for (let p = 20; p <= 100; p += 20) {
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(p));
      ctx.lineTo(w - pad.r, toY(p));
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(String(p), pad.l - 8, toY(p) + 3.5);
    }
    for (let q = 20; q <= 100; q += 20) {
      ctx.beginPath();
      ctx.moveTo(toX(q), pad.t);
      ctx.lineTo(toX(q), pad.t + ph);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(String(q), toX(q), pad.t + ph + 16);
    }

    // Demand: P_d(Q) = a - bQ
    // Supply: P_s(Q) = c + dQ
    const b = params.demandSlope; // 0.45 (elastic) to 1.8 (inelastic)
    const d = 0.85;
    // Anchor baseline around Q=50, P=60 when shifts are 0
    const a = 60 + 50 * b + params.demandShift;
    const c = 60 - 50 * d - params.supplyShift;

    const pDemand = (q) => a - b * q;
    const pSupply = (q) => c + d * q;

    const qFree = Math.max(0, Math.min(maxQ, (a - c) / (b + d)));
    const pFree = pSupply(qFree);

    let qTrade = qFree;
    let pBuyer = pFree;
    let pSeller = pFree;
    let taxRev = 0;
    let cs = 0;
    let ps = 0;
    let dwl = 0;
    let shortage = 0;
    let surplusQty = 0;

    const mode = params.controlMode || "tax"; // "tax" | "ceiling" | "floor"
    const tax = mode === "tax" ? Math.max(0, params.tax || 0) : 0;

    if (mode === "tax") {
      qTrade = Math.max(0, Math.min(maxQ, (a - c - tax) / (b + d)));
      pBuyer = pDemand(qTrade);
      pSeller = pSupply(qTrade);
      taxRev = tax * qTrade;
      cs = 0.5 * Math.max(0, a - pBuyer) * qTrade;
      ps = 0.5 * Math.max(0, pSeller - Math.max(0, c)) * qTrade;
      dwl = 0.5 * tax * Math.max(0, qFree - qTrade);

      // Draw CS area
      if (qTrade > 0) {
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.min(maxP, a)));
        ctx.lineTo(toX(qTrade), toY(pBuyer));
        ctx.lineTo(toX(0), toY(pBuyer));
        ctx.closePath();
        ctx.fillStyle = C.greenSoft;
        ctx.fill();

        // Draw PS area
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.max(0, c)));
        ctx.lineTo(toX(qTrade), toY(pSeller));
        ctx.lineTo(toX(0), toY(pSeller));
        ctx.closePath();
        ctx.fillStyle = C.slateSoft;
        ctx.fill();
      }

      // Draw Tax Revenue rectangle & DWL triangle
      if (tax > 0 && qTrade > 0) {
        ctx.fillStyle = C.amberSoft;
        ctx.fillRect(toX(0), toY(pBuyer), toX(qTrade) - toX(0), toY(pSeller) - toY(pBuyer));

        ctx.beginPath();
        ctx.moveTo(toX(qTrade), toY(pBuyer));
        ctx.lineTo(toX(qFree), toY(pFree));
        ctx.lineTo(toX(qTrade), toY(pSeller));
        ctx.closePath();
        ctx.fillStyle = C.terracottaSoft;
        ctx.fill();
      }
    } else if (mode === "ceiling") {
      const pCap = params.controlPrice;
      const isBinding = pCap < pFree;
      if (isBinding) {
        const qSupplied = Math.max(0, (pCap - c) / d);
        const qDemanded = Math.min(maxQ, Math.max(0, (a - pCap) / b));
        qTrade = qSupplied;
        pBuyer = pCap;
        pSeller = pCap;
        shortage = Math.max(0, qDemanded - qSupplied);
        const pWtpAtQ = pDemand(qTrade);
        cs = 0.5 * ((a - pCap) + (pWtpAtQ - pCap)) * qTrade;
        ps = 0.5 * Math.max(0, pCap - Math.max(0, c)) * qTrade;
        dwl = 0.5 * (pWtpAtQ - pCap) * Math.max(0, qFree - qTrade);

        // CS trapezoid
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.min(maxP, a)));
        ctx.lineTo(toX(qTrade), toY(pWtpAtQ));
        ctx.lineTo(toX(qTrade), toY(pCap));
        ctx.lineTo(toX(0), toY(pCap));
        ctx.closePath();
        ctx.fillStyle = C.greenSoft;
        ctx.fill();

        // PS triangle
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.max(0, c)));
        ctx.lineTo(toX(qTrade), toY(pCap));
        ctx.lineTo(toX(0), toY(pCap));
        ctx.closePath();
        ctx.fillStyle = C.slateSoft;
        ctx.fill();

        // DWL triangle
        ctx.beginPath();
        ctx.moveTo(toX(qTrade), toY(pWtpAtQ));
        ctx.lineTo(toX(qFree), toY(pFree));
        ctx.lineTo(toX(qTrade), toY(pCap));
        ctx.closePath();
        ctx.fillStyle = C.terracottaSoft;
        ctx.fill();

        // Shortage bar
        ctx.strokeStyle = C.terracotta;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(toX(qSupplied), toY(pCap));
        ctx.lineTo(toX(qDemanded), toY(pCap));
        ctx.stroke();
      } else {
        cs = 0.5 * Math.max(0, a - pFree) * qFree;
        ps = 0.5 * Math.max(0, pFree - Math.max(0, c)) * qFree;
      }
    } else if (mode === "floor") {
      const pFloor = params.controlPrice;
      const isBinding = pFloor > pFree;
      if (isBinding) {
        const qDemanded = Math.max(0, (a - pFloor) / b);
        const qSupplied = Math.min(maxQ, Math.max(0, (pFloor - c) / d));
        qTrade = qDemanded;
        pBuyer = pFloor;
        pSeller = pFloor;
        surplusQty = Math.max(0, qSupplied - qDemanded);
        const pCostAtQ = pSupply(qTrade);
        cs = 0.5 * Math.max(0, a - pFloor) * qTrade;
        ps = 0.5 * ((pFloor - Math.max(0, c)) + (pFloor - pCostAtQ)) * qTrade;
        dwl = 0.5 * (pFloor - pCostAtQ) * Math.max(0, qFree - qTrade);

        // CS triangle
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.min(maxP, a)));
        ctx.lineTo(toX(qTrade), toY(pFloor));
        ctx.lineTo(toX(0), toY(pFloor));
        ctx.closePath();
        ctx.fillStyle = C.greenSoft;
        ctx.fill();

        // PS trapezoid
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(Math.max(0, c)));
        ctx.lineTo(toX(qTrade), toY(pCostAtQ));
        ctx.lineTo(toX(qTrade), toY(pFloor));
        ctx.lineTo(toX(0), toY(pFloor));
        ctx.closePath();
        ctx.fillStyle = C.slateSoft;
        ctx.fill();

        // DWL triangle
        ctx.beginPath();
        ctx.moveTo(toX(qTrade), toY(pFloor));
        ctx.lineTo(toX(qFree), toY(pFree));
        ctx.lineTo(toX(qTrade), toY(pCostAtQ));
        ctx.closePath();
        ctx.fillStyle = C.terracottaSoft;
        ctx.fill();

        // Surplus bar
        ctx.strokeStyle = C.terracotta;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(toX(qDemanded), toY(pFloor));
        ctx.lineTo(toX(qSupplied), toY(pFloor));
        ctx.stroke();
      } else {
        cs = 0.5 * Math.max(0, a - pFree) * qFree;
        ps = 0.5 * Math.max(0, pFree - Math.max(0, c)) * qFree;
      }
    }

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(w - pad.r, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("価格 P (円)", pad.l - 42, pad.t - 10);
    ctx.textAlign = "right";
    ctx.fillText("取引量 Q (万個)", w - pad.r, pad.t + ph + 34);

    // Draw Demand curve clipped to viewport
    const qD0 = Math.max(0, (a - maxP) / b);
    const qD1 = Math.min(maxQ, a / b);
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(toX(qD0), toY(pDemand(qD0)));
    ctx.lineTo(toX(qD1), toY(pDemand(qD1)));
    ctx.stroke();

    // Draw Supply curve clipped to viewport
    const qS0 = Math.max(0, -c / d);
    const qS1 = Math.min(maxQ, (maxP - c) / d);
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(toX(qS0), toY(pSupply(qS0)));
    ctx.lineTo(toX(qS1), toY(pSupply(qS1)));
    ctx.stroke();

    // Shifted Supply + Tax line
    if (mode === "tax" && tax > 0) {
      const qST0 = Math.max(0, -(c + tax) / d);
      const qST1 = Math.min(maxQ, (maxP - c - tax) / d);
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(toX(qST0), toY(pSupply(qST0) + tax));
      ctx.lineTo(toX(qST1), toY(pSupply(qST1) + tax));
      ctx.stroke();
      ctx.restore();
    }

    // Price control line
    if (mode === "ceiling" || mode === "floor") {
      const pCtrl = params.controlPrice;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = C.terracotta;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(pCtrl));
      ctx.lineTo(w - pad.r, toY(pCtrl));
      ctx.stroke();
      ctx.restore();
      const label = mode === "ceiling" ? `価格上限 P=${pCtrl}` : `価格下限 P=${pCtrl}`;
      drawLabelPill(ctx, label, w - pad.r - 58, toY(pCtrl) - 14, C.terracotta, "#fff");
    }

    // Dashed equilibrium lines
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = C.muted;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(pBuyer));
    ctx.lineTo(toX(qTrade), toY(pBuyer));
    ctx.lineTo(toX(qTrade), pad.t + ph);
    ctx.stroke();
    if (mode === "tax" && tax > 0) {
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(pSeller));
      ctx.lineTo(toX(qTrade), toY(pSeller));
      ctx.stroke();
    }
    ctx.restore();

    // Points
    drawDot(ctx, toX(qFree), toY(pFree), 5, C.ghost, C.bg);
    drawDot(ctx, toX(qTrade), toY(pBuyer), 6.5, C.terracotta, C.bg);
    if (mode === "tax" && tax > 0) {
      drawDot(ctx, toX(qTrade), toY(pSeller), 5.5, C.amber, C.bg);
    }

    // Curve labels
    ctx.font = '700 12px "JetBrains Mono", sans-serif';
    ctx.fillStyle = C.green;
    ctx.textAlign = "right";
    ctx.fillText("D", toX(Math.min(qD1, 96)), toY(Math.max(6, pDemand(Math.min(qD1, 96)))) - 8);
    ctx.fillStyle = C.slate;
    ctx.fillText("S", toX(Math.min(qS1, 96)), toY(Math.min(112, pSupply(Math.min(qS1, 96)))) - 8);

    // Elasticity at free equilibrium: |(dQ/dP)*(P/Q)| = (1/b)*(pFree/qFree)
    const elasticity = qFree > 0 ? (1 / b) * (pFree / qFree) : 0;
    const buyerTaxShare = tax > 0 ? Math.round(((pBuyer - pFree) / tax) * 100) : 0;

    return {
      pBuyer: Math.round(pBuyer * 10) / 10,
      pSeller: Math.round(pSeller * 10) / 10,
      qTrade: Math.round(qTrade * 10) / 10,
      cs: Math.round(cs),
      ps: Math.round(ps),
      taxRev: Math.round(taxRev),
      dwl: Math.round(dwl),
      totalSurplus: Math.round(cs + ps + taxRev),
      shortage: Math.round(shortage * 10) / 10,
      surplusQty: Math.round(surplusQty * 10) / 10,
      elasticity: Math.round(elasticity * 100) / 100,
      buyerTaxShare
    };
  }

  /* ========================================================================
     3. Macro IS-LM Analysis Simulator
     ======================================================================== */
  function drawIsLm(canvas, params) {
    const { ctx, w, h } = setupCanvas(canvas, 350);
    const C = getThemeColors();
    const pad = { l: 52, r: 26, t: 26, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const maxY = 1000; // GDP (兆円)
    const maxR = 8; // 利子率 (%)
    const toX = (y) => pad.l + (y / maxY) * pw;
    const toY = (r) => pad.t + ph - (r / maxR) * ph;

    // Grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = C.muted;
    ctx.font = '500 10.5px "JetBrains Mono", sans-serif';
    for (let r = 1; r <= 7; r += 1) {
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(r));
      ctx.lineTo(w - pad.r, toY(r));
      ctx.stroke();
      if (r % 2 === 0 || r === 1) {
        ctx.textAlign = "right";
        ctx.fillText(`${r}%`, pad.l - 8, toY(r) + 3.5);
      }
    }
    for (let y = 200; y <= 1000; y += 200) {
      ctx.beginPath();
      ctx.moveTo(toX(y), pad.t);
      ctx.lineTo(toX(y), pad.t + ph);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(String(y), toX(y), pad.t + ph + 16);
    }

    // IS curve: r = baseR - slopeIS * (Y - (baseY + fiscalShift * mult * 0.45))
    // Normal baseline: Y0 = 500, r0 = 3.0% | Liquidity trap recession baseline: Y0 = 380, r0 = 0.25%
    const mpc = params.mpc; // 0.4 ~ 0.85
    const mult = 1 / (1 - mpc);
    const slopeIS = 0.008 / (mult / 2.5); // steeper when mpc is lower, flatter when mpc is higher
    const baseY = params.trap ? 380 : 500;
    const baseR = params.trap ? 0.25 : 3.0;

    const isFn = (y, fiscalShift) => baseR - slopeIS * (y - (baseY + fiscalShift * mult * 0.45));

    const lmFn = (y, moneyShift, trap) => {
      if (trap) {
        // Horizontal near 0.25% up to threshold (Keynesian liquidity trap), then smoothly rises
        const knee = 620 + moneyShift * 2.2;
        if (y <= knee) return 0.25;
        return 0.25 + 0.011 * Math.pow((y - knee) / 100, 1.55) * 100;
      }
      return Math.max(0.1, 3.0 + 0.0085 * (y - (500 + moneyShift * 2.2)));
    };

    function solveEq(fiscalShift, moneyShift, trap) {
      let bestY = baseY;
      let minDiff = Infinity;
      for (let y = 80; y <= 960; y += 2) {
        const diff = Math.abs(isFn(y, fiscalShift) - lmFn(y, moneyShift, trap));
        if (diff < minDiff) {
          minDiff = diff;
          bestY = y;
        }
      }
      return { y: bestY, r: Math.max(0.1, Math.min(maxR, lmFn(bestY, moneyShift, trap))) };
    }

    const eq0 = solveEq(0, 0, params.trap);
    const eq1 = solveEq(params.fiscalShift, params.moneyShift, params.trap);

    // Draw baseline ghost IS0 & LM0
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = C.ghost;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let started = false;
    for (let y = 60; y <= 960; y += 10) {
      const r = isFn(y, 0);
      if (r >= 0 && r <= maxR) {
        if (!started) {
          ctx.moveTo(toX(y), toY(r));
          started = true;
        } else ctx.lineTo(toX(y), toY(r));
      }
    }
    ctx.stroke();

    ctx.beginPath();
    started = false;
    for (let y = 60; y <= 960; y += 10) {
      const r = lmFn(y, 0, params.trap);
      if (r >= 0 && r <= maxR) {
        if (!started) {
          ctx.moveTo(toX(y), toY(r));
          started = true;
        } else ctx.lineTo(toX(y), toY(r));
      }
    }
    ctx.stroke();
    ctx.restore();

    // Draw active IS1
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    started = false;
    for (let y = 40; y <= 980; y += 8) {
      const r = isFn(y, params.fiscalShift);
      if (r >= 0 && r <= maxR) {
        if (!started) {
          ctx.moveTo(toX(y), toY(r));
          started = true;
        } else ctx.lineTo(toX(y), toY(r));
      }
    }
    ctx.stroke();

    // Draw active LM1
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    started = false;
    for (let y = 40; y <= 980; y += 8) {
      const r = lmFn(y, params.moneyShift, params.trap);
      if (r >= 0 && r <= maxR) {
        if (!started) {
          ctx.moveTo(toX(y), toY(r));
          started = true;
        } else ctx.lineTo(toX(y), toY(r));
      }
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(w - pad.r, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("利子率 r (%)", pad.l - 42, pad.t - 10);
    ctx.textAlign = "right";
    ctx.fillText("実質GDP Y (兆円)", w - pad.r, pad.t + ph + 34);

    // Dotted guidelines for E1
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = C.terracotta;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(eq1.r));
    ctx.lineTo(toX(eq1.y), toY(eq1.r));
    ctx.lineTo(toX(eq1.y), pad.t + ph);
    ctx.stroke();
    ctx.restore();

    // Equilibrium points
    drawDot(ctx, toX(eq0.y), toY(eq0.r), 5, C.ghost, C.bg);
    drawDot(ctx, toX(eq1.y), toY(eq1.r), 6.5, C.terracotta, C.bg);

    drawLabelPill(
      ctx,
      `E1 (Y=${Math.round(eq1.y)}, r=${eq1.r.toFixed(2)}%)`,
      toX(eq1.y),
      Math.max(pad.t + 16, toY(eq1.r) - 22),
      C.terracotta,
      "#fff"
    );

    // Curve tags
    ctx.font = '700 12px "JetBrains Mono", sans-serif';
    ctx.fillStyle = C.green;
    ctx.textAlign = "left";
    ctx.fillText("IS (財市場)", pad.l + 10, pad.t + 18);
    ctx.fillStyle = C.slate;
    ctx.textAlign = "right";
    ctx.fillText("LM (貨幣市場)", w - pad.r - 8, pad.t + 18);

    // Crowding-out calculation: horizontal IS shift at r0 minus actual ΔY
    const fullHorizontalShift = params.fiscalShift * mult * 0.45;
    const actualDeltaY = eq1.y - eq0.y;
    const crowdingOut =
      params.fiscalShift > 0 && params.moneyShift === 0
        ? Math.max(0, Math.round(fullHorizontalShift - actualDeltaY))
        : 0;

    return {
      y0: Math.round(eq0.y),
      r0: eq0.r.toFixed(2),
      y1: Math.round(eq1.y),
      r1: eq1.r.toFixed(2),
      deltaY: Math.round(actualDeltaY),
      deltaR: (eq1.r - eq0.r).toFixed(2),
      multiplier: mult.toFixed(2),
      crowdingOut
    };
  }

  /* ========================================================================
     4. Keynesian Multiplier Ripple Bar Chart
     ======================================================================== */
  function drawMultiplier(canvas, params) {
    const { ctx, w, h } = setupCanvas(canvas, 330);
    const C = getThemeColors();
    const pad = { l: 54, r: 22, t: 30, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const g = params.initialSpend; // 兆円
    const c = params.mpc;
    const rounds = 8;
    const waves = [];
    let cum = 0;
    for (let i = 0; i < rounds; i++) {
      const val = g * Math.pow(c, i);
      cum += val;
      waves.push({ step: i + 1, val, cum });
    }
    const totalInfinite = g / (1 - c);
    const maxVal = Math.max(totalInfinite * 1.12, g * 1.2);

    const toY = (v) => pad.t + ph - (v / maxVal) * ph;

    // Grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const val = (maxVal / 4) * i;
      const y = toY(val);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.font = '500 10.5px "JetBrains Mono", sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(val.toFixed(1), pad.l - 8, y + 3.5);
    }

    // Theoretical limit dashed line
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = C.terracotta;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(totalInfinite));
    ctx.lineTo(w - pad.r, toY(totalInfinite));
    ctx.stroke();
    ctx.restore();
    drawLabelPill(
      ctx,
      `理論上限 ΔY = ${totalInfinite.toFixed(1)}兆円`,
      w - pad.r - 86,
      toY(totalInfinite) - 12,
      C.terracotta,
      "#fff"
    );

    // Bars (per-round increment) & Cumulative line
    const slotW = pw / rounds;
    const barW = Math.min(34, slotW * 0.56);

    waves.forEach((item, idx) => {
      const cx = pad.l + slotW * idx + slotW / 2;
      const topY = toY(item.val);
      const bh = pad.t + ph - topY;

      ctx.fillStyle = idx === 0 ? C.green : C.slate;
      ctx.beginPath();
      ctx.roundRect(cx - barW / 2, topY, barW, Math.max(2, bh), [4, 4, 0, 0]);
      ctx.fill();

      // Label below
      ctx.fillStyle = C.muted;
      ctx.font = '600 10.5px "JetBrains Mono", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(`第${item.step}波`, cx, pad.t + ph + 16);

      // Value above bar
      ctx.fillStyle = C.text;
      ctx.font = '600 10px "JetBrains Mono", sans-serif';
      ctx.fillText(item.val.toFixed(1), cx, topY - 5);
    });

    // Cumulative curve
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    waves.forEach((item, idx) => {
      const cx = pad.l + slotW * idx + slotW / 2;
      const cy = toY(item.cum);
      if (idx === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();

    waves.forEach((item, idx) => {
      const cx = pad.l + slotW * idx + slotW / 2;
      drawDot(ctx, cx, toY(item.cum), 4.2, C.amber, C.bg);
    });

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(w - pad.r, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("波及額 (兆円)", pad.l - 46, pad.t - 10);

    return {
      multiplier: (1 / (1 - c)).toFixed(2),
      totalImpact: totalInfinite.toFixed(1),
      wave8Cum: cum.toFixed(1),
      coveragePct: Math.round((cum / totalInfinite) * 100)
    };
  }

  /* ========================================================================
     5. Credit Creation (Fractional Reserve Banking) Chart
     ======================================================================== */
  function drawCreditCreation(canvas, params) {
    const { ctx, w, h } = setupCanvas(canvas, 310);
    const C = getThemeColors();
    const pad = { l: 56, r: 22, t: 28, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const deposit0 = params.initialDeposit; // 万円
    const r = params.reserveRate / 100; // 0.02 ~ 0.30
    const steps = 8;
    const rows = [];
    let cumDeposit = 0;
    for (let i = 0; i < steps; i++) {
      const dep = deposit0 * Math.pow(1 - r, i);
      const res = dep * r;
      const loan = dep - res;
      cumDeposit += dep;
      rows.push({ bank: i + 1, dep, res, loan, cum: cumDeposit });
    }
    const maxDepositTotal = deposit0 / r;
    const maxBar = deposit0 * 1.15;
    const toY = (v) => pad.t + ph - (v / maxBar) * ph;

    // Grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const v = (maxBar / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(v));
      ctx.lineTo(w - pad.r, toY(v));
      ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.font = '500 10.5px "JetBrains Mono", sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(Math.round(v).toLocaleString("ja-JP"), pad.l - 8, toY(v) + 3.5);
    }

    const slotW = pw / steps;
    const barW = Math.min(36, slotW * 0.58);

    rows.forEach((row, idx) => {
      const cx = pad.l + slotW * idx + slotW / 2;
      const loanTop = toY(row.loan);
      const depTop = toY(row.dep);
      const baseY = pad.t + ph;

      // Loan part (bottom)
      ctx.fillStyle = C.green;
      ctx.fillRect(cx - barW / 2, loanTop, barW, Math.max(1, baseY - loanTop));

      // Reserve part (top)
      ctx.fillStyle = C.amber;
      ctx.beginPath();
      ctx.roundRect(cx - barW / 2, depTop, barW, Math.max(2, loanTop - depTop), [4, 4, 0, 0]);
      ctx.fill();

      ctx.fillStyle = C.muted;
      ctx.font = '600 10.5px "JetBrains Mono", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(`銀行${row.bank}`, cx, baseY + 16);

      ctx.fillStyle = C.text;
      ctx.font = '600 9.5px "JetBrains Mono", sans-serif';
      ctx.fillText(Math.round(row.dep).toLocaleString("ja-JP"), cx, depTop - 5);
    });

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.lineTo(w - pad.r, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("各行の預金増 (万円)", pad.l - 48, pad.t - 10);

    return {
      multiplier: (1 / r).toFixed(1),
      totalMoney: Math.round(maxDepositTotal),
      createdMoney: Math.round(maxDepositTotal - deposit0)
    };
  }

  /* ========================================================================
     6. Prospect Theory Value Function (Behavioral Economics)
     ======================================================================== */
  function drawProspectCurve(canvas, params) {
    const { ctx, w, h } = setupCanvas(canvas, 340);
    const C = getThemeColors();
    const pad = { l: 38, r: 28, t: 28, b: 32 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    const lambda = params.lambda; // 1.0 ~ 3.5 (default 2.25)
    const alpha = params.alpha; // 0.45 ~ 1.0 (default 0.88)

    const maxX = 10; // ±10万円
    const maxV = Math.max(12, Math.pow(maxX, alpha) * lambda * 1.06);
    const originX = pad.l + pw * 0.5;
    const originY = pad.t + ph * 0.42; // shift slightly upward since losses go deeper

    const toX = (x) => originX + (x / maxX) * (pw * 0.47);
    const toY = (v) => originY - (v / maxV) * (ph * 0.52);

    // Subtle quadrant shading
    ctx.fillStyle = C.greenSoft;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(originX, pad.t, w - pad.r - originX, originY - pad.t);
    ctx.fillStyle = C.terracottaSoft;
    ctx.fillRect(pad.l, originY, originX - pad.l, pad.t + ph - originY);
    ctx.globalAlpha = 1;

    // Grid lines
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    [-10, -5, 5, 10].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(toX(x), pad.t);
      ctx.lineTo(toX(x), pad.t + ph);
      ctx.stroke();
    });

    // Axes through origin (Reference Point)
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pad.l, originY);
    ctx.lineTo(w - pad.r, originY);
    ctx.moveTo(originX, pad.t);
    ctx.lineTo(originX, pad.t + ph);
    ctx.stroke();

    // Linear rational baseline
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = C.ghost;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(toX(-maxX), toY(-maxX));
    ctx.lineTo(toX(maxX), toY(maxX));
    ctx.stroke();
    ctx.restore();

    // Value function v(x)
    const valFn = (x) => (x >= 0 ? Math.pow(x, alpha) : -lambda * Math.pow(-x, alpha));

    // Gain half (concave)
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= maxX; x += 0.2) {
      const px = toX(x);
      const py = toY(valFn(x));
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Loss half (convex & steeper)
    ctx.strokeStyle = C.terracotta;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x >= -maxX; x -= 0.2) {
      const px = toX(x);
      const py = toY(valFn(x));
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Highlight +5 vs -5 comparison
    const vGain5 = valFn(5);
    const vLoss5 = valFn(-5);

    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(toX(5), originY);
    ctx.lineTo(toX(5), toY(vGain5));
    ctx.lineTo(originX, toY(vGain5));
    ctx.stroke();

    ctx.strokeStyle = C.terracotta;
    ctx.beginPath();
    ctx.moveTo(toX(-5), originY);
    ctx.lineTo(toX(-5), toY(vLoss5));
    ctx.lineTo(originX, toY(vLoss5));
    ctx.stroke();
    ctx.restore();

    drawDot(ctx, originX, originY, 4.5, C.text, C.bg);
    drawDot(ctx, toX(5), toY(vGain5), 5.5, C.green, C.bg);
    drawDot(ctx, toX(-5), toY(vLoss5), 5.5, C.terracotta, C.bg);

    drawLabelPill(ctx, `+5万円 → +${vGain5.toFixed(1)}`, toX(5) + 8, toY(vGain5) - 16, C.green, "#fff");
    drawLabelPill(ctx, `-5万円 → ${vLoss5.toFixed(1)}`, toX(-5) - 8, toY(vLoss5) + 18, C.terracotta, "#fff");

    // Axis captions
    ctx.fillStyle = C.muted;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("利得 (+万円) →", w - pad.r, originY - 8);
    ctx.textAlign = "left";
    ctx.fillText("← 損失 (-万円)", pad.l, originY - 8);
    ctx.textAlign = "center";
    ctx.fillText("主観的価値（喜び）", originX, pad.t + 10);
    ctx.fillText("主観的価値（痛み）", originX, pad.t + ph - 4);

    return {
      gain5: vGain5.toFixed(2),
      loss5: Math.abs(vLoss5).toFixed(2),
      painRatio: (Math.abs(vLoss5) / vGain5).toFixed(2)
    };
  }

  return {
    drawHeroMarket,
    drawMicroMarket,
    drawIsLm,
    drawMultiplier,
    drawCreditCreation,
    drawProspectCurve
  };
})();
