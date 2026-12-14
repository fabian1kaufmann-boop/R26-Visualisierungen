(function (global) {
  "use strict";

  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function drawUnitCircle2D(p2d, m, opts = {}) {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const th = (i / 72) * Math.PI * 2;
      pts.push([Math.cos(th), Math.sin(th)]);
    }
    p2d.drawPolyline(m, pts, {
      closed: true,
      color: opts.color || "#cbd5e1",
      dash: opts.dash,
      lineWidth: opts.lineWidth || 1.4
    });
  }

  function drawSlopeField2D(p2d, m, slopeFn, opts = {}) {
    const cols = opts.cols || 15;
    const rows = opts.rows || 13;
    const { ctx, ox, oy, plotW, plotH } = m;
    const dxW = (p2d.xMax - p2d.xMin) / cols;
    const dyW = (p2d.yMax - p2d.yMin) / rows;
    const lenPx = opts.lenPx || 14;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, plotW, plotH);
    ctx.clip();
    for (let i = 0; i < cols; i++) {
      const x = p2d.xMin + (i + 0.5) * dxW;
      for (let j = 0; j < rows; j++) {
        const y = p2d.yMin + (j + 0.5) * dyW;
        const sl = slopeFn(x, y);
        if (!Number.isFinite(sl)) continue;
        // True world slope sl scaled cleanly into pixel space
        const d = Math.hypot(m.sx, sl * m.sy) || 1;
        const dx = (lenPx * 0.5) / d;
        const dy = sl * dx;
        const [p1x, p1y] = p2d.toPx(x - dx, y - dy, m);
        const [p2x, p2y] = p2d.toPx(x + dx, y + dy, m);
        ctx.strokeStyle = opts.colorFn ? opts.colorFn(x, y, sl) : "rgba(59, 130, 246, 0.52)";
        ctx.lineWidth = opts.lineWidth || 1.4;
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // =========================================================================
  // 5. B5 & H5: Separable DGL (ẋ = x² vs. Richtungsfeld y' = −x²/y³)
  // =========================================================================
  const ModSepOdeB5H5 = {
    id: "b5_h5_sep_ode",
    navGroup: "Separable DGL",
    code: "B5 / H5",
    badge: (s) => (s.mode === "b5" ? "Beispielaufgabe 5" : "Hausaufgabe 5"),
    badgeClass: (s) => (s.mode === "b5" ? "" : "hw"),
    title: "Separable Differentialgleichungen & Richtungsfelder",
    subtitle: "Wie Richtungsfeld und Anfangswert die Lösungskurve und ihr maximales Definitionsintervall festlegen.",
    layout: "split",
    animKey: (s) => (s.mode === "b5" ? "tProbe" : null),
    defaults: { mode: "b5", icPick: "i", t0: 0, x0: 1, tProbe: -0.6, px: -1.0, py: 1.2 },
    presets: (s) =>
      s.mode === "b5"
        ? [
            { label: "B5(i): x(0) = 1", patch: { icPick: "i", t0: 0, x0: 1, tProbe: -0.5 } },
            { label: "B5(ii): x(2) = −1", patch: { icPick: "ii", t0: 2, x0: -1, tProbe: 2.4 } }
          ]
        : [
            { label: "H5(i) Start (0, 1)", patch: { px: 0.0, py: 1.0 } },
            { label: "H5(ii) Start (0, −1)", patch: { px: 0.0, py: -1.0 } },
            { label: "Steiler bei y → 0", patch: { px: -1.0, py: 0.45 } }
          ],
    panels: (s) =>
      s.mode === "b5"
        ? [
            { id: "c2dL", type: "2d", title: "Lösungskurve x(t) = 1/(t* − t) & Richtungsfeld ẋ = x²", caption: "Klicken verschiebt Startpunkt (t₀, x₀). Gestrichelt: zweiter Hyperbel-Ast jenseits der Polstelle t*." },
            { id: "c2dR", type: "2d", title: "Konsistenzprüfung B5(b): Ableitung ẋ(t) vs. [x(t)]²", caption: "Grün (x²) und gestrichelt schwarz (ẋ) fallen auf dem gesamten Definitionsintervall exakt zusammen!" }
          ]
        : [
            { id: "c2dL", type: "2d", title: "Richtungsfeld y' = −x²/y³ (ohne Lösungskurve!)", caption: "Klicken bewegt Messpunkt (x, y). Rot: fallend (y > 0) | Grün: steigend (y < 0) | y = 0: Steigung → ±∞." },
            { id: "c2dR", type: "2d", title: "Steigungsprofil y'(y) = −x²/y³ bei festem x", caption: "Hausaufgabe 5(b): Warum ist y' = 0 bei x = 0 ohne Vorzeichenwechsel, und warum wird |y'| → ∞ bei y → 0?" }
          ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b5", t: "B5: ẋ = x²" },
            { v: "h5", t: "H5: y' = −x²/y³ (HA)" }
          ]
        }
      ];
      if (s.mode === "b5") {
        list.push({
          type: "seg",
          key: "icPick",
          label: "Anfangsbedingung",
          options: [
            { v: "i", t: "(i) x(0)=1" },
            { v: "ii", t: "(ii) x(2)=−1" },
            { v: "custom", t: "Frei" }
          ]
        });
        if (s._lastIc !== s.icPick) {
          if (s.icPick === "i") {
            s.t0 = 0;
            s.x0 = 1;
            s.tProbe = -0.5;
          } else if (s.icPick === "ii") {
            s.t0 = 2;
            s.x0 = -1;
            s.tProbe = 2.4;
          }
          s._lastIc = s.icPick;
        }
        if (s.icPick === "i") {
          s.t0 = 0;
          s.x0 = 1;
        } else if (s.icPick === "ii") {
          s.t0 = 2;
          s.x0 = -1;
        } else {
          list.push({ type: "range", key: "t0", label: "Startzeit t₀", min: -2.0, max: 3.0, step: 0.1 });
          list.push({ type: "range", key: "x0", label: "Startwert x₀", min: -2.5, max: 2.5, step: 0.1 });
        }
        list.push({ type: "range", key: "tProbe", label: "Prüfzeit t", min: -2.5, max: 3.5, step: 0.05 });
      } else {
        list.push({ type: "range", key: "px", label: "Testpunkt x", min: -3.0, max: 2.2, step: 0.1 });
        list.push({ type: "range", key: "py", label: "Testpunkt y", min: -2.5, max: 2.5, step: 0.1 });
      }
      return list;
    },
    evalB5(s, t) {
      if (Math.abs(s.x0) < 1e-3) return { x: 0, dx: 0, tStar: Infinity, isEq: true, activeSide: true };
      const tStar = s.t0 + 1 / s.x0;
      const activeSide = (s.t0 < tStar && t < tStar) || (s.t0 > tStar && t > tStar);
      const denom = tStar - t;
      if (Math.abs(denom) < 1e-4) return { x: NaN, dx: NaN, tStar, isEq: false, activeSide };
      const x = 1 / denom;
      return { x, dx: x * x, tStar, isEq: false, activeSide };
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: false });
        state.p2dL.attachProbe((wx, wy) => {
          if (s.mode === "b5") {
            const needRebuild = s.icPick !== "custom";
            s.icPick = "custom";
            s._lastIc = "custom";
            s.t0 = Number(Math.max(-2.0, Math.min(3.0, wx)).toFixed(1));
            s.x0 = Number(Math.max(-2.5, Math.min(2.5, wy)).toFixed(1));
            syncUI(needRebuild);
          } else {
            s.px = Number(Math.max(-3.0, Math.min(2.2, wx)).toFixed(1));
            s.py = Number(Math.max(-2.5, Math.min(2.5, wy)).toFixed(1));
            syncUI();
          }
        });
      }
      if (!state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
      }
      if (s.mode === "b5") {
        this.renderB5(state.p2dL, state.p2dR, s);
      } else {
        this.renderH5(state.p2dL, state.p2dR, s);
      }
    },
    renderB5(pL, pR, s) {
      const tMin = -2.6, tMax = 3.6, yMin = -4.2, yMax = 4.2;
      pL.setBounds(tMin, tMax, yMin, yMax);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "t", yLabel: "x(t)" });
      drawSlopeField2D(pL, mL, (_t, x) => x * x, {
        cols: 15,
        rows: 13,
        colorFn: () => "rgba(37, 99, 235, 0.35)"
      });

      const isEq = Math.abs(s.x0) < 1e-3;
      const tStar = isEq ? Infinity : s.t0 + 1 / s.x0;
      const onLeftBranch = isEq || s.t0 < tStar;

      const sampleBranch = (a, b) => {
        const out = [];
        for (let i = 0; i <= 120; i++) {
          const t = a + (i / 120) * (b - a);
          const x = 1 / (tStar - t);
          if (Math.abs(x) <= 5.5) out.push([t, x]);
        }
        return out;
      };

      if (isEq) {
        pL.drawPolyline(mL, [[tMin, 0], [tMax, 0]], { color: "#059669", lineWidth: 2.8 });
      } else if (Number.isFinite(tStar)) {
        const leftPts = tStar > tMin + 0.06 ? sampleBranch(tMin, Math.min(tMax, tStar - 0.04)) : [];
        const rightPts = tStar < tMax - 0.06 ? sampleBranch(Math.max(tMin, tStar + 0.04), tMax) : [];
        if (leftPts.length >= 2) {
          pL.drawPolyline(mL, leftPts, {
            color: onLeftBranch ? "#059669" : "rgba(100,116,139,0.45)",
            dash: onLeftBranch ? null : [4, 4],
            lineWidth: onLeftBranch ? 2.8 : 1.7
          });
        }
        if (rightPts.length >= 2) {
          pL.drawPolyline(mL, rightPts, {
            color: !onLeftBranch ? "#059669" : "rgba(100,116,139,0.45)",
            dash: !onLeftBranch ? null : [4, 4],
            lineWidth: !onLeftBranch ? 2.8 : 1.7
          });
        }
        if (tStar >= tMin && tStar <= tMax) {
          pL.drawPolyline(mL, [[tStar, yMin], [tStar, yMax]], { color: "#dc2626", dash: [5, 4], lineWidth: 1.7 });
        }
      }
      pL.drawPoint(mL, [s.t0, s.x0], { color: "#2563eb", radius: 5, clip: true, label: `Start (${fmt(s.t0, 1)}, ${fmt(s.x0, 1)})` });

      const evP = this.evalB5(s, s.tProbe);
      if (evP.activeSide && Number.isFinite(evP.x) && Math.abs(evP.x) < 4.5) {
        const dt = 0.35;
        pL.drawPolyline(mL, [[s.tProbe - dt, evP.x - evP.dx * dt], [s.tProbe + dt, evP.x + evP.dx * dt]], {
          color: "#d97706",
          lineWidth: 2.3
        });
        pL.drawPoint(mL, [s.tProbe, evP.x], { color: "#dc2626", radius: 4.6, clip: true, label: `x=${fmt(evP.x, 2)}` });
      }

      // Right plot: dx/dt vs x^2 along active side
      pR.setBounds(tMin, tMax, -0.3, 6.5);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 1, xLabel: "t", yLabel: "ẋ(t) = x²" });
      if (isEq) {
        pR.drawPolyline(mR, [[tMin, 0], [tMax, 0]], { color: "#059669", lineWidth: 2.8 });
      } else if (Number.isFinite(tStar)) {
        const a = onLeftBranch ? tMin : Math.max(tMin, tStar + 0.08);
        const b = onLeftBranch ? Math.min(tMax, tStar - 0.08) : tMax;
        if (b > a) {
          const ptsSq = [];
          for (let i = 0; i <= 120; i++) {
            const t = a + (i / 120) * (b - a);
            const v = 1 / ((tStar - t) * (tStar - t));
            if (v <= 7.5) ptsSq.push([t, v]);
          }
          if (ptsSq.length >= 2) {
            pR.drawPolyline(mR, ptsSq, { color: "#059669", lineWidth: 2.8 });
            pR.drawPolyline(mR, ptsSq, { color: "#0f172a", lineWidth: 1.6, dash: [5, 4] });
          }
        }
        if (tStar >= tMin && tStar <= tMax) {
          pR.drawPolyline(mR, [[tStar, -0.3], [tStar, 6.5]], { color: "#dc2626", dash: [4, 4], lineWidth: 1.4 });
        }
      }
      if (evP.activeSide && Number.isFinite(evP.dx) && evP.dx <= 6.5) {
        pR.drawPoint(mR, [s.tProbe, evP.dx], { color: "#dc2626", radius: 4.8, clip: true, label: `ẋ=x²=${fmt(evP.dx, 2)}` });
      }
    },
    renderH5(pL, pR, s) {
      pL.setBounds(-3.4, 2.4, -2.8, 2.8);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
      pL.drawPolyline(mL, [[-3.4, 0], [2.4, 0]], { color: "#dc2626", dash: [5, 4], lineWidth: 1.6 });

      drawSlopeField2D(pL, mL, (x, y) => (Math.abs(y) < 0.22 ? NaN : -(x * x) / (y * y * y)), {
        cols: 15,
        rows: 14,
        colorFn: (_x, y) => (y > 0 ? "rgba(220, 38, 38, 0.58)" : "rgba(5, 150, 105, 0.58)")
      });

      pL.drawPoint(mL, [0, 1], { color: "#2563eb", radius: 5.2, offset: [8, -10], label: "Start (i): (0, 1)" });
      pL.drawPoint(mL, [0, -1], { color: "#7c3aed", radius: 5.2, offset: [8, 14], label: "Start (ii): (0, −1)" });

      const isSingY0 = Math.abs(s.py) < 0.08;
      if (isSingY0) {
        pL.drawPolyline(mL, [[s.px, -0.55], [s.px, 0.55]], { color: "#d97706", lineWidth: 2.8 });
        pL.drawPoint(mL, [s.px, 0], { color: "#dc2626", radius: 4.8, offset: [10, -14], label: "y' → ±∞ (senkrecht!)" });
      } else {
        const sl = -(s.px * s.px) / (s.py * s.py * s.py);
        const len = Math.hypot(1, sl) || 1;
        const u = [0.55 / len, (0.55 * sl) / len];
        pL.drawPolyline(mL, [[s.px - u[0], s.py - u[1]], [s.px + u[0], s.py + u[1]]], { color: "#d97706", lineWidth: 2.8 });
        pL.drawPoint(mL, [s.px, s.py], { color: "#0f172a", radius: 4.8, offset: [10, -14], label: `y'=${fmt(sl, 2)}` });
      }

      // Right plot: qualitative slope profile y'(y) = -px^2 / y^3 vs y at fixed px
      const yLim = 5.5;
      pR.setBounds(-2.6, 2.6, -yLim, yLim);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 2, xLabel: "y", yLabel: "y'(x, y)" });
      pR.drawPolyline(mR, [[0, -yLim], [0, yLim]], { color: "#dc2626", dash: [4, 4], lineWidth: 1.5 });
      const negBranch = [], posBranch = [];
      for (let i = 0; i <= 140; i++) {
        const yv = -2.5 + (i / 140) * 5.0;
        if (Math.abs(yv) < 0.25) continue;
        const sv = -(s.px * s.px) / (yv * yv * yv);
        if (Math.abs(sv) > yLim * 1.15) continue;
        if (yv < 0) negBranch.push([yv, sv]);
        else posBranch.push([yv, sv]);
      }
      if (negBranch.length >= 2) pR.drawPolyline(mR, negBranch, { color: "#059669", lineWidth: 2.4 });
      if (posBranch.length >= 2) pR.drawPolyline(mR, posBranch, { color: "#dc2626", lineWidth: 2.4 });
      if (!isSingY0) {
        const slNow = -(s.px * s.px) / (s.py * s.py * s.py);
        if (Math.abs(slNow) <= yLim) {
          pR.drawPoint(mR, [s.py, slNow], { color: "#0f172a", radius: 4.8, clip: true, offset: [10, -14], label: `y'=${fmt(slNow, 2)}` });
        }
      }
    },
    readout(s) {
      if (s.mode === "h5") {
        const isSingY0 = Math.abs(s.py) < 0.08;
        const sl = isSingY0 ? NaN : -(s.px * s.px) / (s.py * s.py * s.py);
        return `
          <div class="formula-line">y'(x) = −x² / y³,   Anfangswerte: y(0) = +1 oder y(0) = −1</div>
          <div class="metric-row"><span class="metric-label">Messpunkt (x, y)</span><span class="metric-value">(${fmt(s.px, 2)}, ${fmt(s.py, 2)})</span></div>
          <div class="metric-row"><span class="metric-label">Lokale Steigung y' = −x²/y³</span><span class="metric-value">${isSingY0 ? "Singularität y = 0 (y' → ±∞)" : fmt(sl, 3)}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle (Blatt)</span><span class="metric-value">y(−1) = ±(7/3)^(1/4)</span></div>
        `;
      }
      const ev = this.evalB5(s, s.tProbe);
      if (ev.isEq) {
        return `
          <div class="formula-line">ẋ(t) = x²  ⇒  Gleichgewichtslösung x(t) ≡ 0  (für t ∈ ℝ)</div>
          <div class="metric-row"><span class="metric-label">x(${fmt(s.tProbe, 2)}) / ẋ</span><span class="metric-value">0 / 0</span></div>
        `;
      }
      const dom = s.t0 < ev.tStar ? `(−∞, ${fmt(ev.tStar, 2)})` : `(${fmt(ev.tStar, 2)}, ∞)`;
      return `
        <div class="formula-line">ẋ(t) = x²  ⇒  x(t) = 1 / (t* − t)   mit t* = t₀ + 1/x₀ = ${fmt(ev.tStar, 2)}</div>
        <div class="metric-row"><span class="metric-label">Definitionsbereich</span><span class="metric-value">${dom}</span></div>
        <div class="metric-row"><span class="metric-label">x(${fmt(s.tProbe, 2)})</span><span class="metric-value">${!ev.activeSide ? "außerhalb " + dom : Number.isFinite(ev.x) ? fmt(ev.x, 4) : "Polstelle t*"}</span></div>
        <div class="metric-row"><span class="metric-label">ẋ(t) = [x(t)]²</span><span class="metric-value">${!ev.activeSide ? "anderer Hyperbel-Ast" : Number.isFinite(ev.dx) ? fmt(ev.dx, 4) : "∞"}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b5"
        ? `<p><strong>Zwei Startwerte, dieselbe Hyperbel (B5):</strong> Sowohl <code>x(0)=1</code> als auch <code>x(2)=−1</code> liefern <code>x(t) = 1/(1−t)</code> — jedoch auf getrennten Ästen links <code>(−∞, 1)</code> bzw. rechts <code>(1, ∞)</code> der Polstelle <code>t* = 1</code>!</p>`
        : `<p><strong>Hausaufgabe 5:</strong> Lies die qualitativen Eigenschaften direkt aus <code>y' = −x²/y³</code> ab: Bei <code>x = 0</code> ist <code>y' = 0</code>; für <code>y &gt; 0</code> fällt jede Lösung streng monoton bis auf die Nullstelle <code>y = 0</code> mit unendlicher Steigung.</p>`
  };

  // =========================================================================
  // 6. B6 & H6: Barometrische Höhenformel vs. Bakterienpopulation mit Toxin
  // =========================================================================
  const ModPhysOdeB6H6 = {
    id: "b6_h6_phys_ode",
    navGroup: "Physikalische DGL",
    code: "B6 / H6",
    badge: (s) => (s.mode === "b6" ? "Beispielaufgabe 6" : "Hausaufgabe 6"),
    badgeClass: (s) => (s.mode === "b6" ? "" : "hw"),
    title: "Barometrische Höhenformel & Toxin-Population",
    subtitle: "Wie lineare Temperaturabnahme einen endlichen Höhenrand erzeugt — und wie man H6(b) rein aus der DGL ṅ = (γ−aτt)n analysiert.",
    layout: "split",
    animKey: (s) => (s.mode === "b6" ? "xProbe" : "tProbe"),
    defaults: { mode: "b6", alpha: 1.0, bSlope: 0.4, T0: 1.2, x0: 0.0, xProbe: 0.9, gamma: 1.5, aRate: 1.0, tau: 1.0, tProbe: 0.9, nProbe: 1.0 },
    presets: (s) =>
      s.mode === "b6"
        ? [
            { label: "Linear vs. Isotherm", patch: { alpha: 1.0, bSlope: 0.4, T0: 1.2, x0: 0.0, xProbe: 1.2 } },
            { label: "Kontrolle α=b=T₀=x₀=1", patch: { alpha: 1.0, bSlope: 1.0, T0: 1.0, x0: 1.0, xProbe: 1.0 } }
          ]
        : [
            { label: "Wachstum t < γ/(aτ)", patch: { gamma: 1.5, aRate: 1.0, tau: 1.0, tProbe: 0.6, nProbe: 1.2 } },
            { label: "Maximum t = γ/(aτ)", patch: { gamma: 1.5, aRate: 1.0, tau: 1.0, tProbe: 1.5, nProbe: 1.5 } },
            { label: "Sterben t > γ/(aτ)", patch: { gamma: 1.5, aRate: 1.0, tau: 1.0, tProbe: 2.4, nProbe: 0.9 } }
          ],
    panels: (s) =>
      s.mode === "b6"
        ? [
            { id: "c2dL", type: "2d", title: "Druckverlauf p(x)/p₀ vs. isotherme Atmosphäre", caption: "Grün: T(x) = T₀ − b(x−x₀) → p(x) erreicht 0 bei T(x_max) = 0 | Gestrichelt: konstanter Limes b → 0." },
            { id: "c2dR", type: "2d", title: "Temperatur T(x) & relative Abnahmerate α/T(x)", caption: "Wenn T(x) → 0 sinkt, divergiert die relative Abnahmerate −p'/p = α/T(x)." }
          ]
        : [
            { id: "c2dL", type: "2d", title: "Ratenbilanz H6(b): Wachstum γ vs. Toxin aτt", caption: "Grün = Wachstum (ṅ/n > 0) | Rot = Vernichtung (ṅ/n < 0) — direkt aus ṅ = (γ − aτt)n ohne Lösung!" },
            { id: "c2dR", type: "2d", title: "Richtungsfeld in der (t, n)-Ebene (ohne n(t)-Spoiler!)", caption: "Klicken bewegt Messpunkt (t, n). Alle Steigungen kippen exakt bei t = γ/(aτ) von positiv auf negativ." }
          ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b6", t: "B6: Höhenformel" },
            { v: "h6", t: "H6: Bakterien/Toxin (HA)" }
          ]
        }
      ];
      if (s.mode === "b6") {
        list.push({ type: "range", key: "alpha", label: "Konstante α", min: 0.2, max: 2.5, step: 0.1 });
        list.push({ type: "range", key: "bSlope", label: "Temp.-Steigung b", min: 0.05, max: 1.5, step: 0.05 });
        list.push({ type: "range", key: "T0", label: "Basistemperatur T₀", min: 0.6, max: 2.5, step: 0.1 });
        list.push({ type: "range", key: "x0", label: "Start-Höhe x₀", min: 0.0, max: 1.5, step: 0.1 });
        list.push({ type: "range", key: "xProbe", label: "Höhe x", min: 0.0, max: 4.0, step: 0.05 });
      } else {
        list.push({ type: "range", key: "gamma", label: "Wachstumsrate γ", min: 0.5, max: 2.8, step: 0.1 });
        list.push({ type: "range", key: "aRate", label: "Toxin-Zufuhr a", min: 0.3, max: 2.2, step: 0.1 });
        list.push({ type: "range", key: "tau", label: "Wirkungskonstante τ", min: 0.3, max: 2.2, step: 0.1 });
        list.push({ type: "range", key: "tProbe", label: "Zeit t", min: 0.0, max: 3.8, step: 0.05 });
        list.push({ type: "range", key: "nProbe", label: "Testwert n", min: 0.2, max: 2.4, step: 0.05 });
      }
      return list;
    },
    evalB6(s, x) {
      const T = s.T0 - s.bSlope * (x - s.x0);
      if (T <= 0) return { T: 0, pRatio: 0, iso: Math.exp(-(s.alpha / s.T0) * (x - s.x0)) };
      return {
        T,
        pRatio: Math.pow(T / s.T0, s.alpha / s.bSlope),
        iso: Math.exp(-(s.alpha / s.T0) * (x - s.x0))
      };
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: false });
        state.p2dL.attachProbe((wx) => {
          if (s.mode === "b6") {
            s.xProbe = Number(Math.max(0, Math.min(4.0, wx)).toFixed(2));
          } else {
            s.tProbe = Number(Math.max(0, Math.min(3.8, wx)).toFixed(2));
          }
          syncUI();
        });
      }
      if (!state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
        state.p2dR.attachProbe((wx, wy) => {
          if (s.mode === "h6") {
            s.tProbe = Number(Math.max(0, Math.min(3.8, wx)).toFixed(2));
            s.nProbe = Number(Math.max(0.2, Math.min(2.4, wy)).toFixed(2));
            syncUI();
          }
        });
      }
      canvases.c2dR.classList.toggle("probe", s.mode === "h6");
      if (s.mode === "b6") this.renderB6(state.p2dL, state.p2dR, s);
      else this.renderH6(state.p2dL, state.p2dR, s);
    },
    renderB6(pL, pR, s) {
      const xStart = Math.max(0, s.x0 - 0.5);
      const xEnd = 4.2;
      const xCeil = s.x0 + s.T0 / s.bSlope;
      let yMax = 1.6;
      const ptsP = [], ptsIso = [], ptsT = [], ptsRate = [];
      for (let i = 0; i <= 150; i++) {
        const x = xStart + (i / 150) * (xEnd - xStart);
        const ev = this.evalB6(s, x);
        ptsP.push([x, ev.pRatio]);
        ptsIso.push([x, ev.iso]);
        yMax = Math.max(yMax, ev.pRatio * 1.15, ev.iso * 1.15);
        ptsT.push([x, ev.T]);
        ptsRate.push([x, ev.T > 0.04 ? Math.min(5.8, s.alpha / ev.T) : NaN]);
      }
      yMax = Math.min(4.5, yMax);
      pL.setBounds(xStart - 0.1, xEnd + 0.1, -0.08, yMax);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 0.5, xLabel: "x", yLabel: "p(x)/p₀" });
      pL.drawPolyline(mL, ptsIso, { color: "#64748b", dash: [5, 4], lineWidth: 2.0 });
      pL.drawSignedArea(mL, ptsP, { xCut: s.xProbe, posFill: "rgba(5, 150, 105, 0.22)" });
      pL.drawPolyline(mL, ptsP, { color: "#059669", lineWidth: 2.7 });
      if (xCeil >= xStart && xCeil <= xEnd) {
        pL.drawPolyline(mL, [[xCeil, -0.05], [xCeil, yMax]], { color: "#dc2626", dash: [4, 4], lineWidth: 1.6 });
      }
      const evNow = this.evalB6(s, s.xProbe);
      pL.drawPoint(mL, [s.xProbe, Math.min(yMax, evNow.pRatio)], { color: "#dc2626", radius: 4.8, clip: true, offset: [8, -14], label: `p/p₀=${fmt(evNow.pRatio, 2)}` });

      pR.setBounds(xStart - 0.1, xEnd + 0.1, -0.1, 5.2);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "T(x) & α/T" });
      pR.drawPolyline(mR, ptsT, { color: "#d97706", lineWidth: 2.5 });
      pR.drawPolyline(mR, ptsRate, { color: "#dc2626", lineWidth: 2.2, dash: [5, 4] });
      if (xCeil >= xStart && xCeil <= xEnd) {
        pR.drawPolyline(mR, [[xCeil, -0.1], [xCeil, 5.2]], { color: "#dc2626", dash: [3, 3], lineWidth: 1.3 });
      }
      pR.drawPolyline(mR, [[s.xProbe, 0], [s.xProbe, 5.2]], { color: "#2563eb", lineWidth: 1.4, dash: [3, 3] });
      pR.drawPoint(mR, [s.xProbe, Math.max(0, evNow.T)], { color: "#d97706", radius: 4.5, clip: true, offset: [8, -14], label: `T=${fmt(evNow.T, 2)}` });
    },
    renderH6(pL, pR, s) {
      const tMax = 4.0;
      const tTurn = s.gamma / (s.aRate * s.tau);
      const yMin = -4.0, yMax = Math.max(3.2, s.gamma * 1.4);
      pL.setBounds(-0.1, tMax, yMin, yMax);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "t", yLabel: "Raten" });

      const netPts = [], deathPts = [], birthPts = [];
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * tMax;
        birthPts.push([t, s.gamma]);
        deathPts.push([t, s.aRate * s.tau * t]);
        netPts.push([t, s.gamma - s.aRate * s.tau * t]);
      }
      pL.drawSignedArea(mL, netPts, { xCut: s.tProbe });
      pL.drawPolyline(mL, birthPts, { color: "#2563eb", lineWidth: 1.8, dash: [4, 3] });
      pL.drawPolyline(mL, deathPts, { color: "#dc2626", lineWidth: 1.8, dash: [4, 3] });
      pL.drawPolyline(mL, netPts, { color: "#0f172a", lineWidth: 2.5 });
      if (tTurn <= tMax) {
        pL.drawPolyline(mL, [[tTurn, yMin], [tTurn, yMax]], { color: "#d97706", dash: [5, 4], lineWidth: 1.7 });
      }
      const netNow = s.gamma - s.aRate * s.tau * s.tProbe;
      pL.drawPoint(mL, [s.tProbe, netNow], { color: netNow >= 0 ? "#059669" : "#dc2626", radius: 4.8, clip: true, offset: [10, -14], label: `ṅ/n=${fmt(netNow, 2)}` });

      const { ctx, ox, oy, plotW } = mL;
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#2563eb";
      ctx.fillText("-- γ", ox + plotW - 6, oy + 12);
      ctx.fillStyle = "#dc2626";
      ctx.fillText("-- aτt", ox + plotW - 6, oy + 25);
      ctx.fillStyle = "#0f172a";
      ctx.fillText("— ṅ/n", ox + plotW - 6, oy + 38);

      // Right plot: PURE (t, n) direction field (ZERO analytic n(t) curve!)
      pR.setBounds(-0.1, tMax, 0, 2.75);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 0.5, xLabel: "t", yLabel: "n" });
      drawSlopeField2D(pR, mR, (t, n) => (s.gamma - s.aRate * s.tau * t) * n, {
        cols: 15,
        rows: 11,
        colorFn: (t) => (t < tTurn ? "rgba(5, 150, 105, 0.65)" : "rgba(220, 38, 38, 0.65)")
      });
      if (tTurn <= tMax) {
        pR.drawPolyline(mR, [[tTurn, 0], [tTurn, 2.75]], { color: "#d97706", dash: [5, 4], lineWidth: 1.7 });
      }
      const nDot = netNow * s.nProbe;
      const dtA = 0.28;
      pR.drawArrow(mR, [s.tProbe, s.nProbe], [s.tProbe + dtA, s.nProbe + dtA * nDot], {
        color: "#0f172a",
        lineWidth: 2.5,
        clip: true
      });
      pR.drawPoint(mR, [s.tProbe, s.nProbe], { color: "#0f172a", radius: 4.8, clip: true, offset: [10, -14], label: `ṅ=${fmt(nDot, 2)}` });
    },
    readout(s) {
      if (s.mode === "b6") {
        const ev = this.evalB6(s, s.xProbe);
        const xCeil = s.x0 + s.T0 / s.bSlope;
        return `
          <div class="formula-line">p(x)/p₀ = (T(x)/T₀)^(α/b),  T(x) = T₀ − b(x − x₀)</div>
          <div class="metric-row"><span class="metric-label">Temperatur T(${fmt(s.xProbe, 2)})</span><span class="metric-value">${fmt(ev.T, 3)}</span></div>
          <div class="metric-row"><span class="metric-label">Druck p(x)/p₀</span><span class="metric-value">${fmt(ev.pRatio, 4)}</span></div>
          <div class="metric-row"><span class="metric-label">Nullstelle p(x_max)=0</span><span class="metric-value">x_max = ${fmt(xCeil, 2)}</span></div>
        `;
      }
      const tTurn = s.gamma / (s.aRate * s.tau);
      const netRel = s.gamma - s.aRate * s.tau * s.tProbe;
      let areaNum = 0;
      const steps = 80;
      for (let i = 0; i < steps; i++) {
        const tm = ((i + 0.5) / steps) * s.tProbe;
        areaNum += (s.gamma - s.aRate * s.tau * tm) * (s.tProbe / steps);
      }
      return `
        <div class="formula-line">ṅ = (γ − aτt) n,   Umkippunkt t* = γ/(aτ) = ${fmt(tTurn, 3)}</div>
        <div class="metric-row"><span class="metric-label">Relative Rate ṅ/n bei t=${fmt(s.tProbe, 2)}</span><span class="metric-value">${fmt(netRel, 3)} (${netRel > 0.02 ? "wächst" : netRel < -0.02 ? "schrumpft" : "Maximum"})</span></div>
        <div class="metric-row"><span class="metric-label">Netto-Fläche ∫₀ᵗ (ṅ/n) dτ</span><span class="metric-value">${fmt(areaNum, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle (c)</span><span class="metric-value">τ=a=n₀=1, γ=√(ln 2) ⇒ n(√(ln 2)) = √2</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle (d)</span><span class="metric-value">τ=4, a=2/ln 2, γ=3 ⇒ t_h = ln 2</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b6"
        ? `<p><strong>Endliche Atmosphäre vs. Exponentialabfall (B6):</strong> Weil <code>T(x)</code> bei <code>x_max = x₀ + T₀/b</code> auf 0 fällt, bricht der Druck dort als Potenzgesetz ab, während isotherme Luft (<code>b → 0</code>) exponentiell weiterläuft.</p>`
        : `<p><strong>Hausaufgabe 6(b) &amp; (d):</strong> Ohne <code>n(t)</code> explizit zu kennen, siehst du an <code>ṅ = (γ − aτt)n</code>: links von <code>t* = γ/(aτ)</code> überwiegt die Vermehrung (grün), rechts dominiert das Toxin (rot) bis <code>n→0</code>. Die schattierte Netto-Fläche links misst <code>∫₀ᵗ (ṅ/n) dτ = ln(n(t)/n₀)</code>!</p>`
  };

  // =========================================================================
  // 7. B7 & H7: Lineare Homogene DGL-Systeme ẋ = A x (Moden & Eigenrichtungen)
  // =========================================================================
  const ModLinSysB7H7 = {
    id: "b7_h7_lin_sys",
    navGroup: "Lineare DGL-Systeme",
    code: "B7 / H7",
    badge: (s) => (s.mode === "b7" ? "Beispielaufgabe 7" : "Hausaufgabe 7"),
    badgeClass: (s) => (s.mode === "b7" ? "" : "hw"),
    title: "Lineare DGL-Systeme ẋ = A·x: Eigenmoden & Phasenraum",
    subtitle: "Wie Eigenvektoren die Lösungsbahnen als Überlagerung zweier Exponentialmoden v₁ e^(λ₁t) + v₂ e^(λ₂t) aufspannen.",
    layout: "split",
    animKey: (s) => (s.mode === "b7" ? "tPos" : "scanDeg"),
    defaults: { mode: "b7", tPos: 0.35, x0_1: 2.0, x0_2: 1.0, scanDeg: 25 },
    presets: (s) =>
      s.mode === "b7"
        ? [
            { label: "B7 Start x(0) = (2, 1)ᵀ", patch: { x0_1: 2.0, x0_2: 1.0, tPos: 0.35 } },
            { label: "Reine Mode v₊ (λ=+1)", patch: { x0_1: 2.0, x0_2: -1.0, tPos: 0.35 } },
            { label: "Reine Mode v₋ (λ=−1)", patch: { x0_1: 1.0, x0_2: 2.0, tPos: 0.35 } }
          ]
        : [
            { label: "Startpunkt x(0) = (1, 3)ᵀ", patch: { scanDeg: 25 } },
            { label: "Testrichtung horizontal", patch: { scanDeg: 0 } }
          ],
    panels: (s) =>
      s.mode === "b7"
        ? [
            { id: "c2dL", type: "2d", title: "Phasenraum ẋ = A x & Modenzerlegung c⁺e^t v₊ + c⁻e^(−t) v₋", caption: "Klicken bewegt x(0). Rot: wachsende Mode (λ=+1) | Blau: abklingende Mode (λ=−1) | Grün: Summe x(t)." },
            { id: "c2dR", type: "2d", title: "Zeitverlauf x₁(t), x₂(t) & Moden-Amplituden", caption: "Beobachte, wie x(t) für große t → +∞ vollständig in Richtung v₊ kippt." }
          ]
        : [
            { id: "c2dL", type: "2d", title: "Richtungsfeld ẋ = A x & spoilerfreier Eigenrichtungs-Scanner", caption: "Hausaufgabe 7: Vergleiche u (blau) und Au (rot) auf dem Einheitskreis. Punkt (1, 3)ᵀ markiert x(0)." },
            { id: "c2dR", type: "2d", title: "Vorzeichen von u·Âu (Einwärts vs. Auswärts)", caption: "Anders als der Sattelpunkt B7 weist A·u hier in ALLE Richtungen nach außen!" }
          ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b7", t: "B7: Sattelpunkt" },
            { v: "h7", t: "H7: Scanner (HA)" }
          ]
        }
      ];
      if (s.mode === "b7") {
        list.push({ type: "range", key: "tPos", label: "Zeit t ∈ [−1.1, 1.1]", min: -1.1, max: 1.1, step: 0.04 });
        list.push({ type: "range", key: "x0_1", label: "Start x₁(0)", min: -2.4, max: 2.4, step: 0.1 });
        list.push({ type: "range", key: "x0_2", label: "Start x₂(0)", min: -2.4, max: 2.4, step: 0.1 });
      } else {
        list.push({
          type: "range",
          key: "scanDeg",
          label: "Testrichtung u scannen",
          min: 0,
          max: 360,
          step: 2,
          hideValue: true,
          hiddenText: "aktiv"
        });
      }
      return list;
    },
    evalB7(s, t) {
      const s5 = Math.sqrt(5);
      const vp = [2 / s5, -1 / s5];
      const vm = [1 / s5, 2 / s5];
      const cp = (2 * s.x0_1 - s.x0_2) / s5;
      const cm = (s.x0_1 + 2 * s.x0_2) / s5;
      const ep = Math.exp(t);
      const em = Math.exp(-t);
      const mPlus = [cp * ep * vp[0], cp * ep * vp[1]];
      const mMinus = [cm * em * vm[0], cm * em * vm[1]];
      return {
        vp,
        vm,
        cp,
        cm,
        mPlus,
        mMinus,
        x: [mPlus[0] + mMinus[0], mPlus[1] + mMinus[1]]
      };
    },
    mulA(mode, v) {
      if (mode === "b7") {
        return [(3 * v[0] - 4 * v[1]) / 5, (-4 * v[0] - 3 * v[1]) / 5];
      }
      return [(3 * v[0] - v[1]) / 2, (-v[0] + 3 * v[1]) / 2];
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: true });
        state.p2dL.attachProbe((wx, wy) => {
          if (s.mode === "b7") {
            s.x0_1 = Number(Math.max(-2.4, Math.min(2.4, wx)).toFixed(1));
            s.x0_2 = Number(Math.max(-2.4, Math.min(2.4, wy)).toFixed(1));
            syncUI();
          } else {
            s.scanDeg = Number((((Math.atan2(wy, wx) * 180) / Math.PI + 360) % 360).toFixed(0));
            syncUI();
          }
        });
      }
      if (!state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
      }
      if (s.mode === "b7") this.renderB7(state.p2dL, state.p2dR, s);
      else this.renderH7(state.p2dL, state.p2dR, s);
    },
    renderB7(pL, pR, s) {
      pL.setBounds(-3.4, 3.4, -3.4, 3.4);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x₁", yLabel: "x₂" });
      pL.drawVectorField(mL, (x, y) => this.mulA("b7", [x, y]), 11, 11, {
        scale: 0.16,
        maxArrow: 0.28,
        color: "rgba(100, 116, 139, 0.35)"
      });

      const s5 = Math.sqrt(5);
      pL.drawPolyline(mL, [[-6 / s5, 3 / s5], [6 / s5, -3 / s5]], { color: "rgba(220, 38, 38, 0.5)", dash: [5, 4], lineWidth: 1.8 });
      pL.drawPolyline(mL, [[-3 / s5, -6 / s5], [3 / s5, 6 / s5]], { color: "rgba(37, 99, 235, 0.5)", dash: [5, 4], lineWidth: 1.8 });

      // Background hyperbolic trajectories
      for (const seed of [[2, -1.8], [-2, 1.8], [1.2, 2.2], [-1.2, -2.2]]) {
        const bg = [];
        for (let i = 0; i <= 40; i++) {
          const t = -0.9 + (i / 40) * 1.8;
          const ev = this.evalB7({ x0_1: seed[0], x0_2: seed[1] }, t);
          bg.push(ev.x);
        }
        pL.drawPolyline(mL, bg, { color: "rgba(148, 163, 184, 0.45)", lineWidth: 1.3 });
      }

      const mainCurve = [];
      for (let i = 0; i <= 80; i++) {
        const t = -1.1 + (i / 80) * 2.2;
        mainCurve.push(this.evalB7(s, t).x);
      }
      pL.drawPolyline(mL, mainCurve, { color: "#059669", lineWidth: 2.5 });

      const now = this.evalB7(s, s.tPos);
      const lenP = Math.hypot(now.mPlus[0], now.mPlus[1]);
      const lenM = Math.hypot(now.mMinus[0], now.mMinus[1]);
      const lenX = Math.hypot(now.x[0], now.x[1]);
      // Parallelogram modal decomposition
      pL.drawArrow(mL, [0, 0], now.mPlus, { color: "#dc2626", lineWidth: 2.2, clip: true, labelOffset: [8, 12], label: lenP > 0.25 ? "c⁺e^t v₊" : "" });
      pL.drawArrow(mL, [0, 0], now.mMinus, { color: "#2563eb", lineWidth: 2.2, clip: true, labelOffset: [-58, -10], label: lenM > 0.25 ? "c⁻e^(−t) v₋" : "" });
      pL.drawArrow(mL, now.mPlus, now.x, { color: "#2563eb", lineWidth: 1.4, dash: [3, 3], clip: true });
      pL.drawArrow(mL, now.mMinus, now.x, { color: "#dc2626", lineWidth: 1.4, dash: [3, 3], clip: true });
      pL.drawArrow(mL, [0, 0], now.x, { color: "#059669", lineWidth: 2.8, clip: true, labelOffset: [10, -10], label: lenX > 0.2 ? "x(t)" : "" });
      pL.drawPoint(mL, [s.x0_1, s.x0_2], { color: "#0f172a", radius: 4.5, clip: true, offset: [8, 12], label: "x(0)" });

      // Right plot: x_1(t), x_2(t) and modal amplitudes
      const pts1 = [], pts2 = [], ptsMp = [], ptsMm = [];
      let yLim = 2.5;
      for (let i = 0; i <= 100; i++) {
        const t = -1.1 + (i / 100) * 2.2;
        const ev = this.evalB7(s, t);
        const ampP = ev.cp * Math.exp(t);
        const ampM = ev.cm * Math.exp(-t);
        pts1.push([t, ev.x[0]]);
        pts2.push([t, ev.x[1]]);
        ptsMp.push([t, ampP]);
        ptsMm.push([t, ampM]);
        yLim = Math.max(yLim, Math.abs(ev.x[0]), Math.abs(ev.x[1]), Math.abs(ampP), Math.abs(ampM));
      }
      yLim = Math.min(7.5, yLim * 1.12);
      pR.setBounds(-1.15, 1.15, -yLim, yLim);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: yLim > 4 ? 2 : 1, xLabel: "t", yLabel: "xᵢ(t)" });
      pR.drawPolyline(mR, ptsMp, { color: "rgba(220, 38, 38, 0.55)", dash: [4, 4], lineWidth: 1.8 });
      pR.drawPolyline(mR, ptsMm, { color: "rgba(37, 99, 235, 0.55)", dash: [4, 4], lineWidth: 1.8 });
      pR.drawPolyline(mR, pts1, { color: "#0f172a", lineWidth: 2.5 });
      pR.drawPolyline(mR, pts2, { color: "#7c3aed", lineWidth: 2.5 });
      pR.drawPolyline(mR, [[s.tPos, -yLim], [s.tPos, yLim]], { color: "#d97706", lineWidth: 1.6 });
      pR.drawPoint(mR, [s.tPos, now.x[0]], { color: "#0f172a", radius: 4.5, clip: true, offset: [8, -12], label: `x₁=${fmt(now.x[0], 2)}` });
      pR.drawPoint(mR, [s.tPos, now.x[1]], { color: "#7c3aed", radius: 4.5, clip: true, offset: [8, 14], label: `x₂=${fmt(now.x[1], 2)}` });
      const { ctx, ox, oy, plotW } = mR;
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#0f172a";
      ctx.fillText("— x₁(t)", ox + plotW - 6, oy + 12);
      ctx.fillStyle = "#7c3aed";
      ctx.fillText("— x₂(t)", ox + plotW - 6, oy + 25);
      ctx.fillStyle = "#dc2626";
      ctx.fillText("-- c⁺e^t", ox + plotW - 6, oy + 38);
      ctx.fillStyle = "#2563eb";
      ctx.fillText("-- c⁻e^(−t)", ox + plotW - 6, oy + 51);
    },
    renderH7(pL, pR, s) {
      pL.setBounds(-3.0, 3.0, -2.5, 4.2);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x₁", yLabel: "x₂" });
      pL.drawVectorField(mL, (x, y) => this.mulA("h7", [x, y]), 11, 11, {
        scale: 0.14,
        maxArrow: 0.28,
        color: "rgba(100, 116, 139, 0.36)"
      });
      drawUnitCircle2D(pL, mL, { color: "#cbd5e1" });
      const imgEll = [];
      for (let i = 0; i <= 72; i++) {
        const th = (i / 72) * Math.PI * 2;
        imgEll.push(this.mulA("h7", [Math.cos(th), Math.sin(th)]));
      }
      pL.drawPolyline(mL, imgEll, { closed: true, color: "rgba(220, 38, 38, 0.35)", dash: [4, 4], lineWidth: 1.5 });

      // Given initial condition x(0) = (1, 3)^T and instantaneous velocity A x(0)
      const x0 = [1, 3];
      const dx0 = this.mulA("h7", x0);
      pL.drawArrow(mL, x0, [x0[0] + dx0[0] * 0.25, x0[1] + dx0[1] * 0.25], { color: "#2563eb", lineWidth: 2.1, clip: true, label: "ẋ(0) = A x(0)", labelOffset: [8, -10] });
      pL.drawPoint(mL, x0, { color: "#0f172a", radius: 5, offset: [8, 12], label: "x(0)=(1,3)ᵀ" });

      const ang = (s.scanDeg * Math.PI) / 180;
      const u = [Math.cos(ang), Math.sin(ang)];
      const Au = this.mulA("h7", u);
      const magAu = Math.hypot(Au[0], Au[1]) || 1;
      const cross = u[0] * (Au[1] / magAu) - u[1] * (Au[0] / magAu);
      const nearEig = Math.abs(cross) < 0.055;
      pL.drawArrow(mL, [0, 0], u, { color: "#2563eb", lineWidth: 2.5, label: "u" });
      pL.drawArrow(mL, [0, 0], Au, {
        color: nearEig ? "#059669" : "#dc2626",
        lineWidth: 2.6,
        clip: true,
        labelOffset: [8, -14],
        label: nearEig ? "Fast kollinear (Eigenrichtung!)" : "Au"
      });

      // Right plot: qualitative normalized alignment u·Âu > 0 AND sharp collinearity deviation |u×Âu|
      pR.setBounds(0, 360, -1.2, 1.2);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 90, yStep: 0.5, xLabel: "Richtung", yLabel: "Ausrichtung", hideXTicks: true });
      const h7Pts = [], b7Pts = [], crossPts = [];
      for (let deg = 0; deg <= 360; deg += 4) {
        const th = (deg * Math.PI) / 180;
        const dir = [Math.cos(th), Math.sin(th)];
        const vh = this.mulA("h7", dir);
        const nh = Math.hypot(vh[0], vh[1]) || 1;
        h7Pts.push([deg, (dir[0] * vh[0] + dir[1] * vh[1]) / nh]);
        crossPts.push([deg, Math.abs(dir[0] * vh[1] - dir[1] * vh[0]) / nh]);
        const vb = this.mulA("b7", dir);
        const nb = Math.hypot(vb[0], vb[1]) || 1;
        b7Pts.push([deg, (dir[0] * vb[0] + dir[1] * vb[1]) / nb]);
      }
      pR.drawPolyline(mR, b7Pts, { color: "rgba(100,116,139,0.45)", dash: [4, 4], lineWidth: 1.6 });
      pR.drawSignedArea(mR, h7Pts, { posFill: "rgba(5, 150, 105, 0.16)" });
      pR.drawPolyline(mR, h7Pts, { color: "#059669", lineWidth: 2.5 });
      pR.drawPolyline(mR, crossPts, { color: "#d97706", dash: [5, 3], lineWidth: 2.1 });
      pR.drawPolyline(mR, [[s.scanDeg, -1.15], [s.scanDeg, 1.15]], { color: "#2563eb", lineWidth: 1.6 });

      const { ctx, ox, oy, plotW } = mR;
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#059669";
      ctx.fillText("— u·Âu > 0 (auswärts)", ox + plotW - 6, oy + 12);
      ctx.fillStyle = "#d97706";
      ctx.fillText("-- |u×Âu| (0 = Eigenrichtung)", ox + plotW - 6, oy + 25);
    },
    readout(s) {
      if (s.mode === "h7") {
        const ang = (s.scanDeg * Math.PI) / 180;
        const u = [Math.cos(ang), Math.sin(ang)];
        const Au = this.mulA("h7", u);
        const mag = Math.hypot(Au[0], Au[1]) || 1;
        const nearEig = Math.abs(u[0] * (Au[1] / mag) - u[1] * (Au[0] / mag)) < 0.055;
        return `
          <div class="formula-line">ẋ(t) = A·x(t),  A = ½ [[3, −1], [−1, 3]],  x(0) = (1, 3)ᵀ</div>
          <div class="metric-row"><span class="metric-label">Scanner-Status</span><span class="metric-value">${nearEig ? "Fast kollinear (Eigenrichtung!)" : "Nicht kollinear"}</span></div>
          <div class="metric-row"><span class="metric-label">Orientierung u · Âu</span><span class="metric-value">&gt; 0 (nach außen gerichtet)</span></div>
          <div class="metric-row"><span class="metric-label">Hinweis</span><span class="metric-value">Winkel &amp; Eigenwerte verborgen (HA)</span></div>
        `;
      }
      const now = this.evalB7(s, s.tPos);
      return `
        <div class="formula-line">λ± = ±1,  v₊ = 1/√5 (2,−1)ᵀ,  v₋ = 1/√5 (1,2)ᵀ</div>
        <div class="formula-line">x(t) = c⁺ e^t v₊ + c⁻ e^(−t) v₋  (c⁺=${fmt(now.cp, 2)}, c⁻=${fmt(now.cm, 2)})</div>
        <div class="metric-row"><span class="metric-label">x(0)</span><span class="metric-value">(${fmt(s.x0_1, 2)}, ${fmt(s.x0_2, 2)})ᵀ</span></div>
        <div class="metric-row"><span class="metric-label">x(t=${fmt(s.tPos, 2)})</span><span class="metric-value">(${fmt(now.x[0], 3)}, ${fmt(now.x[1], 3)})ᵀ</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b7"
        ? `<p><strong>Sattelpunkt-Dynamik (B7):</strong> Jede Lösung ist eine Summe der wachsenden Mode <code>e^t v₊</code> (rot) und der abklingenden Mode <code>e^(−t) v₋</code> (blau). Starte genau auf <code>v₋</code> (oder <code>v₊</code>) über die Presets, um reine Eigenmoden zu sehen.</p>`
        : `<p><strong>Hausaufgabe 7:</strong> Scanne über den Einheitskreis (blau): die rot gestrichelte Bildellipse <code>A(S¹)</code> verrät mit ihren Hauptachsen geometrisch beide senkrechten Eigenrichtungen. Rechts sinkt <code>|u × Âu|</code> dort scharf auf <code>0</code>, während <code>u · Âu &gt; 0</code> für alle Winkel zeigt, dass <code>A u</code> überall nach außen zeigt!</p>`
  };

  global.Blatt09ODE = [ModSepOdeB5H5, ModPhysOdeB6H6, ModLinSysB7H7];
})(window);
