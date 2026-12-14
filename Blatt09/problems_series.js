(function (global) {
  "use strict";

  const { Scene3D, vecAdd, vecScale } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function cMul(z1, z2) {
    return [z1[0] * z2[0] - z1[1] * z2[1], z1[0] * z2[1] + z1[1] * z2[0]];
  }

  function cExpI(zr, zi) {
    const r = Math.exp(-zi);
    return [r * Math.cos(zr), r * Math.sin(zr)];
  }

  function cCos(zr, zi) {
    return [Math.cos(zr) * Math.cosh(zi), -Math.sin(zr) * Math.sinh(zi)];
  }

  function cSin(zr, zi) {
    return [Math.sin(zr) * Math.cosh(zi), Math.cos(zr) * Math.sinh(zi)];
  }

  function fmtC(z, d = 2) {
    const re = fmt(z[0], d);
    const im = Math.abs(z[1]) < 1e-4 ? 0 : z[1];
    if (im === 0) return re;
    return `${re} ${im >= 0 ? "+" : "−"} ${fmt(Math.abs(im), d)}i`;
  }

  function mulMat2(A, B) {
    return [
      [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
      [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]
    ];
  }

  function mulMat2Vec(M, v) {
    return [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
  }

  function addMat2(A, B) {
    return [
      [A[0][0] + B[0][0], A[0][1] + B[0][1]],
      [A[1][0] + B[1][0], A[1][1] + B[1][1]]
    ];
  }

  function scaleMat2(M, k) {
    return [
      [M[0][0] * k, M[0][1] * k],
      [M[1][0] * k, M[1][1] * k]
    ];
  }

  function drawUnitSquareMapped2D(p2d, m, M, opts = {}) {
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => mulMat2Vec(M, p));
    p2d.drawPolyline(m, corners, {
      closed: true,
      color: opts.color || "#2563eb",
      fill: opts.fill || "rgba(37, 99, 235, 0.14)",
      dash: opts.dash,
      lineWidth: opts.lineWidth || 2.1
    });
    const e1 = mulMat2Vec(M, [1, 0]);
    const e2 = mulMat2Vec(M, [0, 1]);
    p2d.drawArrow(m, [0, 0], e1, { color: opts.c1 || "#dc2626", lineWidth: 2.1, dash: opts.dash, clip: true, label: opts.l1 });
    p2d.drawArrow(m, [0, 0], e2, { color: opts.c2 || "#059669", lineWidth: 2.1, dash: opts.dash, clip: true, label: opts.l2 });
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

  function rotVec3(n, th, v) {
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const ndv = n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
    const ncv = [
      n[1] * v[2] - n[2] * v[1],
      n[2] * v[0] - n[0] * v[2],
      n[0] * v[1] - n[1] * v[0]
    ];
    return [
      v[0] * ct + n[0] * ndv * (1 - ct) + ncv[0] * st,
      v[1] * ct + n[1] * ndv * (1 - ct) + ncv[1] * st,
      v[2] * ct + n[2] * ndv * (1 - ct) + ncv[2] * st
    ];
  }

  function factorial(k) {
    let f = 1;
    for (let i = 2; i <= k; i++) f *= i;
    return f;
  }

  // =========================================================================
  // 1. B1 & H1: Euler-Formel, Additionstheoreme & Cos/Sin-Potenzen
  // =========================================================================
  const ModEulerB1H1 = {
    id: "b1_h1_euler",
    navGroup: "Euler-Formel & Trigonometrie",
    code: "B1 / H1",
    badge: (s) => (s.mode === "b1" ? "Beispielaufgabe 1" : "Hausaufgabe 1"),
    badgeClass: (s) => (s.mode === "b1" ? "" : "hw"),
    title: "Euler-Formel: Additionstheoreme & Potenzen",
    subtitle: "Wie e^(i(a+b)) = e^(ia)e^(ib) Winkel dreht — und warum reelle vs. komplexe Argumente verschieden wirken.",
    layout: "split",
    animKey: "aDeg",
    defaults: { mode: "b1", aDeg: 35, bDeg: 50, imagA: 0.0, h1Fn: "cos2" },
    presets: (s) =>
      s.mode === "b1"
        ? [
            { label: "Reell a=35°, b=50°", patch: { aDeg: 35, bDeg: 50, imagA: 0.0 } },
            { label: "a = b = 45°", patch: { aDeg: 45, bDeg: 45, imagA: 0.0 } },
            { label: "Komplex Im(a) = 0.45", patch: { aDeg: 35, bDeg: 50, imagA: 0.45 } }
          ]
        : [
            { label: "Winkel a = 0°", patch: { aDeg: 0 } },
            { label: "Winkel a = 45°", patch: { aDeg: 45 } },
            { label: "Winkel a = 90°", patch: { aDeg: 90 } }
          ],
    panels: (s) =>
      s.mode === "b1"
        ? [
            {
              id: "c2dL",
              type: "2d",
              title: "Komplexe Ebene ℂ: Dreieck e^(ia)·e^(ib)",
              caption: "Blau: e^(ia) | Gelb: e^(ib) | Grün: e^(i(a+b)) = cos(b)·e^(ia) + sin(b)·(i e^(ia))."
            },
            {
              id: "c2dR",
              type: "2d",
              title: "Terme des Additionstheorems & Re/Im-Falle bei a ∈ ℂ",
              caption: "Bei a ∈ ℝ addieren sich die Balken zu cos(a+b) und sin(a+b). Für Im(a) ≠ 0 hilft der Mittelwert mit e^(−i(a+b))."
            }
          ]
        : [
            {
              id: "c2dL",
              type: "2d",
              title: "Phasor-Paare e^(±ia) & Oberwellen in ℂ",
              caption: "Konjugierte Paare e^(±ia) projizieren reell auf cos a (Mittelpunkt) bzw. imaginär auf sin a."
            },
            {
              id: "c2dR",
              type: "2d",
              title: "Wellenform & harmonische Zerlegung (Klicken/Ziehen bewegt a)",
              caption: "Schwarz = Potenz | Blau = Grundterm | Gelb gestrichelt = Oberwelle (Frequenz 2a bzw. 3a)."
            }
          ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b1", t: "B1: Additionstheoreme" },
            { v: "h1", t: "H1: Potenzen (HA)" }
          ]
        }
      ];
      if (s.mode === "h1") {
        list.push({
          type: "seg",
          key: "h1Fn",
          label: "Identität",
          options: [
            { v: "cos2", t: "cos² a" },
            { v: "sin2", t: "sin² a" },
            { v: "cos3", t: "cos³ a" },
            { v: "sin3", t: "sin³ a" }
          ]
        });
      }
      list.push({ type: "range", key: "aDeg", label: "Winkel Re(a) (°)", min: -180, max: 180, step: 2 });
      if (s.mode === "b1") {
        list.push({ type: "range", key: "bDeg", label: "Winkel b (°)", min: -180, max: 180, step: 2 });
        list.push({ type: "range", key: "imagA", label: "Imaginärteil Im(a)", min: -0.7, max: 0.7, step: 0.05 });
      }
      return list;
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: true });
      }
      if (!state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
        state.p2dR.attachProbe((wx) => {
          if (s.mode === "h1") {
            const deg = ((wx * 180) / Math.PI + 540) % 360 - 180;
            s.aDeg = Number(deg.toFixed(0));
            syncUI();
          }
        });
      }
      canvases.c2dR.classList.toggle("probe", s.mode === "h1");
      if (s.mode === "b1") {
        this.renderB1Left(state.p2dL, s);
        this.renderB1Right(state.p2dR, s);
      } else {
        this.renderH1Left(state.p2dL, s);
        this.renderH1Right(state.p2dR, s);
      }
    },
    renderB1Left(p2d, s) {
      const a = (s.aDeg * Math.PI) / 180;
      const b = (s.bDeg * Math.PI) / 180;
      const ai = s.imagA;
      const isComplex = Math.abs(ai) > 1e-4;
      const maxR = Math.max(1.45, Math.exp(Math.abs(ai)) * 1.2);
      p2d.setBounds(-maxR, maxR, -maxR, maxR);
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "Re", yLabel: "Im" });
      drawUnitCircle2D(p2d, m, { color: "#cbd5e1" });

      const ea = cExpI(a, ai);
      const eb = cExpI(b, 0);
      const eab = cMul(ea, eb);

      // Right-triangle decomposition: e^{ia} * (cos b + i sin b)
      const cLeg = [ea[0] * Math.cos(b), ea[1] * Math.cos(b)];
      const iEa = [-ea[1], ea[0]];
      const sLegEnd = [cLeg[0] + iEa[0] * Math.sin(b), cLeg[1] + iEa[1] * Math.sin(b)];

      // Drop projections onto Re/Im axes for the orthogonal corner
      p2d.drawPolyline(m, [[cLeg[0], 0], cLeg, [0, cLeg[1]]], { color: "rgba(148,163,184,0.35)", dash: [2, 3], lineWidth: 1.1 });
      p2d.drawArrow(m, [0, 0], cLeg, { color: "#64748b", lineWidth: 1.8, dash: [4, 3], clip: true, label: "cos(b)e^(ia)", labelPos: "mid", labelOffset: [0, 14] });
      p2d.drawArrow(m, cLeg, sLegEnd, { color: "#7c3aed", lineWidth: 1.9, dash: [4, 3], clip: true, label: "i sin(b)e^(ia)", labelPos: "mid", labelOffset: [16, -10] });

      if (isComplex) {
        const emab = cExpI(-(a + b), -ai);
        const midCos = [0.5 * (eab[0] + emab[0]), 0.5 * (eab[1] + emab[1])];
        p2d.drawArrow(m, [0, 0], emab, { color: "#dc2626", lineWidth: 1.9, dash: [5, 4], clip: true, label: "e^(−i(a+b))" });
        p2d.drawPolyline(m, [eab, emab], { color: "rgba(15,23,42,0.3)", dash: [3, 3], lineWidth: 1.3 });
        p2d.drawPoint(m, midCos, { color: "#0f172a", radius: 4.5, clip: true, label: "½(e^+ + e^−) = cos(a+b)" });
      }

      p2d.drawArrow(m, [0, 0], ea, { color: "#2563eb", lineWidth: 2.5, clip: true, label: "e^(ia)" });
      p2d.drawArrow(m, [0, 0], eb, { color: "#d97706", lineWidth: 2.1, clip: true, label: "e^(ib)", labelOffset: [8, 12] });
      p2d.drawArrow(m, [0, 0], eab, { color: "#059669", lineWidth: 2.9, clip: true, label: "e^(i(a+b))", labelOffset: [8, -12] });
      p2d.drawPoint(m, eab, { color: "#059669", radius: 4.5, clip: true });
    },
    renderB1Right(p2d, s) {
      const a = (s.aDeg * Math.PI) / 180;
      const b = (s.bDeg * Math.PI) / 180;
      const ai = s.imagA;
      const isComplex = Math.abs(ai) > 1e-4;

      if (!isComplex) {
        p2d.setBounds(0, 6.2, -1.55, 1.55);
        const m = p2d.begin();
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 0.5, xLabel: "", yLabel: "Wert", hideXTicks: true });
        const bars = [
          { x: 0.55, v: Math.cos(a) * Math.cos(b), col: "#2563eb", lbl: "cos a cos b" },
          { x: 1.55, v: -Math.sin(a) * Math.sin(b), col: "#dc2626", lbl: "−sin a sin b" },
          { x: 2.55, v: Math.cos(a + b), col: "#059669", lbl: "cos(a+b)" },
          { x: 3.75, v: Math.sin(a) * Math.cos(b), col: "#d97706", lbl: "sin a cos b" },
          { x: 4.75, v: Math.cos(a) * Math.sin(b), col: "#9333ea", lbl: "cos a sin b" },
          { x: 5.70, v: Math.sin(a + b), col: "#7c3aed", lbl: "sin(a+b)" }
        ];
        const { ctx } = m;
        bars.forEach((bar, idx) => {
          const [px0, py0] = p2d.toPx(bar.x - 0.34, 0, m);
          const [px1, py1] = p2d.toPx(bar.x + 0.34, bar.v, m);
          ctx.fillStyle = bar.col + "33";
          ctx.strokeStyle = bar.col;
          ctx.lineWidth = 2;
          const top = Math.min(py0, py1);
          const h = Math.max(2, Math.abs(py1 - py0));
          ctx.fillRect(px0, top, px1 - px0, h);
          ctx.strokeRect(px0, top, px1 - px0, h);
          ctx.fillStyle = "#1e293b";
          ctx.font = "600 9.5px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          const yStagger = idx % 2 === 0 ? 11 : 21;
          ctx.fillText(bar.lbl, 0.5 * (px0 + px1), m.oy + m.plotH + yStagger);
        });
      } else {
        const ea = cExpI(a, ai);
        const eb = cExpI(b, 0);
        const eab = cMul(ea, eb);
        const cosAb = cCos(a + b, ai);
        const sinAb = cSin(a + b, ai);
        const yMax = Math.max(1.8, Math.abs(eab[0]), Math.abs(cosAb[0]), Math.abs(eab[1]), Math.abs(sinAb[0])) * 1.28;
        p2d.setBounds(0, 4.4, -yMax, yMax);
        const m2 = p2d.begin();
        p2d.drawGridAndAxes(m2, { xStep: 1, yStep: 1, xLabel: "", yLabel: "Re", hideXTicks: true });
        const bars = [
          { x: 0.65, v: eab[0], col: "#d97706", lbl: "Re(e^i(a+b))" },
          { x: 1.70, v: cosAb[0], col: "#059669", lbl: "Re cos(a+b)" },
          { x: 2.75, v: eab[1], col: "#dc2626", lbl: "Im(e^i(a+b))" },
          { x: 3.80, v: sinAb[0], col: "#2563eb", lbl: "Re sin(a+b)" }
        ];
        const { ctx } = m2;
        bars.forEach((bar, idx) => {
          const [px0, py0] = p2d.toPx(bar.x - 0.34, 0, m2);
          const [px1, py1] = p2d.toPx(bar.x + 0.34, bar.v, m2);
          ctx.fillStyle = bar.col + "33";
          ctx.strokeStyle = bar.col;
          ctx.lineWidth = 2;
          const top = Math.min(py0, py1);
          const h = Math.max(2, Math.abs(py1 - py0));
          ctx.fillRect(px0, top, px1 - px0, h);
          ctx.strokeRect(px0, top, px1 - px0, h);
          ctx.fillStyle = "#1e293b";
          ctx.font = "600 10px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(bar.lbl, 0.5 * (px0 + px1), m2.oy + m2.plotH + (idx % 2 === 0 ? 11 : 22));
        });
      }
    },
    renderH1Left(p2d, s) {
      const a = (s.aDeg * Math.PI) / 180;
      const isCubic = s.h1Fn === "cos3" || s.h1Fn === "sin3";
      const kHarm = isCubic ? 3 : 2;
      p2d.setBounds(-1.35, 1.35, -1.35, 1.35);
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "Re", yLabel: "Im" });
      drawUnitCircle2D(p2d, m, { color: "#cbd5e1" });

      const ep = [Math.cos(a), Math.sin(a)];
      const em = [Math.cos(a), -Math.sin(a)];
      const nearZero = Math.abs(Math.sin(a)) < 0.2;
      p2d.drawPolyline(m, [ep, em], { color: "rgba(37,99,235,0.3)", dash: [3, 3], lineWidth: 1.4 });
      p2d.drawPoint(m, [Math.cos(a), 0], { color: "#0f172a", radius: 4, label: "cos a", offset: [6, -12] });
      p2d.drawArrow(m, [0, 0], ep, { color: "#2563eb", lineWidth: 2.4, clip: true, label: "e^(ia)", labelOffset: nearZero ? [6, -14] : [6, -4] });
      p2d.drawArrow(m, [0, 0], em, { color: "#60a5fa", lineWidth: 2.0, dash: [4, 3], clip: true, label: "e^(−ia)", labelOffset: nearZero ? [6, 14] : [6, 8] });

      const ekp = [Math.cos(kHarm * a), Math.sin(kHarm * a)];
      const ekm = [Math.cos(kHarm * a), -Math.sin(kHarm * a)];
      p2d.drawArrow(m, [0, 0], ekp, { color: "#d97706", lineWidth: 2.2, clip: true, label: `e^(${kHarm}ia)`, labelOffset: [-34, -10] });
      p2d.drawArrow(m, [0, 0], ekm, { color: "#f59e0b", lineWidth: 1.8, dash: [4, 3], clip: true });
    },
    renderH1Right(p2d, s) {
      const aNow = ((s.aDeg * Math.PI) / 180 + Math.PI * 2) % (Math.PI * 2);
      p2d.setBounds(-0.15, Math.PI * 2 + 0.15, -1.25, 1.32);
      const m = p2d.begin();
      const piFmt = (x) => {
        const q = Math.round(x / (Math.PI / 2));
        if (Math.abs(x - q * (Math.PI / 2)) > 0.08) return "";
        return ["0", "π/2", "π", "3π/2", "2π"][q] || "";
      };
      p2d.drawGridAndAxes(m, { xStep: Math.PI / 2, yStep: 0.5, xLabel: "a", yLabel: "Wert", xTickFmt: piFmt });

      const evalTarget = (x) => {
        if (s.h1Fn === "cos2") return Math.cos(x) ** 2;
        if (s.h1Fn === "sin2") return Math.sin(x) ** 2;
        if (s.h1Fn === "cos3") return Math.cos(x) ** 3;
        return Math.sin(x) ** 3;
      };
      const evalFund = (x) => {
        if (s.h1Fn === "cos2" || s.h1Fn === "sin2") return 0.5;
        if (s.h1Fn === "cos3") return 0.75 * Math.cos(x);
        return 0.75 * Math.sin(x);
      };
      const evalHarm = (x) => {
        if (s.h1Fn === "cos2") return 0.5 * Math.cos(2 * x);
        if (s.h1Fn === "sin2") return -0.5 * Math.cos(2 * x);
        if (s.h1Fn === "cos3") return 0.25 * Math.cos(3 * x);
        return -0.25 * Math.sin(3 * x);
      };

      const ptsT = [], ptsF = [], ptsH = [];
      for (let i = 0; i <= 140; i++) {
        const x = (i / 140) * Math.PI * 2;
        ptsT.push([x, evalTarget(x)]);
        ptsF.push([x, evalFund(x)]);
        ptsH.push([x, evalHarm(x)]);
      }
      p2d.drawPolyline(m, ptsF, { color: "#2563eb", lineWidth: 1.8, dash: [5, 4] });
      p2d.drawPolyline(m, ptsH, { color: "#d97706", lineWidth: 1.8, dash: [3, 3] });
      p2d.drawPolyline(m, ptsT, { color: "#0f172a", lineWidth: 2.7 });
      p2d.drawPolyline(m, [[aNow, -1.2], [aNow, 1.2]], { color: "#059669", lineWidth: 1.6 });
      p2d.drawPoint(m, [aNow, evalTarget(aNow)], { color: "#dc2626", radius: 4.8, label: `${fmt(evalTarget(aNow), 2)}` });

      const { ctx, ox, oy, plotW } = m;
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#0f172a";
      ctx.fillText("— Summe", ox + plotW - 6, oy + 12);
      ctx.fillStyle = "#2563eb";
      ctx.fillText("-- Grundterm", ox + plotW - 6, oy + 25);
      ctx.fillStyle = "#d97706";
      ctx.fillText("·· Oberwelle", ox + plotW - 6, oy + 38);
    },
    readout(s) {
      const a = (s.aDeg * Math.PI) / 180;
      const b = (s.bDeg * Math.PI) / 180;
      if (s.mode === "h1") {
        const formulas = {
          cos2: "cos² a = ½ + ½ cos(2a)",
          sin2: "sin² a = ½ − ½ cos(2a)",
          cos3: "cos³ a = ¾ cos a + ¼ cos(3a)",
          sin3: "sin³ a = ¾ sin a − ¼ sin(3a)"
        };
        const val =
          s.h1Fn === "cos2" ? Math.cos(a) ** 2 : s.h1Fn === "sin2" ? Math.sin(a) ** 2 : s.h1Fn === "cos3" ? Math.cos(a) ** 3 : Math.sin(a) ** 3;
        return `
          <div class="formula-line">Euler-Darstellung: cos a = (e^(ia)+e^(−ia))/2, sin a = (e^(ia)−e^(−ia))/(2i)</div>
          <div class="formula-line">${formulas[s.h1Fn]}</div>
          <div class="metric-row"><span class="metric-label">Winkel a</span><span class="metric-value">${s.aDeg}°</span></div>
          <div class="metric-row"><span class="metric-label">Funktionswert</span><span class="metric-value">${fmt(val, 4)}</span></div>
        `;
      }
      const ai = s.imagA;
      const ea = cExpI(a, ai);
      const eb = cExpI(b, 0);
      const eab = cMul(ea, eb);
      const cosAb = cCos(a + b, ai);
      const sinAb = cSin(a + b, ai);
      return `
        <div class="formula-line">e^(i(a+b)) = e^(ia) e^(ib)</div>
        <div class="formula-line">Allgemein (a ∈ ℂ): e^(i(a+b)) ± e^(−i(a+b)) = e^(ia)e^(ib) ± e^(−ia)e^(−ib)</div>
        <div class="metric-row"><span class="metric-label">e^(i(a+b))</span><span class="metric-value">${fmtC(eab, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">cos(a + b)</span><span class="metric-value">${fmtC(cosAb, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">sin(a + b)</span><span class="metric-value">${fmtC(sinAb, 3)}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b1"
        ? `<p><strong>Drehung &amp; komplexes a (B1):</strong> Für reelles <code>a, b</code> liegt <code>e^(ia)</code> auf dem Einheitskreis; Multiplikation mit <code>e^(ib) = cos b + i sin b</code> dreht um <code>b</code> und erzeugt den negativen Term <code>−sin a sin b</code> über <code>i² = −1</code>.</p><p>Schiebe <code>Im(a) ≠ 0</code>: Plötzlich stimmt <code>Re(e^(i(a+b)))</code> nicht mehr mit <code>cos(a+b)</code> überein — daher braucht <code>a ∈ ℂ</code> den Vergleich über <code>e^(i(a+b)) ± e^(−i(a+b))</code>!</p>`
        : `<p><strong>Hausaufgabe 1:</strong> Blau zeigt die Grundfrequenz <code>e^(±ia)</code>, gelb die entstehende Oberwelle (<code>2a</code> bei Quadraten, <code>3a</code> bei dritten Potenzen). Nutze den Binomialsatz für <code>(e^(ia) ± e^(−ia))^n</code> in deiner Herleitung.</p>`
  };

  // =========================================================================
  // 2. B2 & H2: Taylor-Entwicklungen & Faktorisierungsfalle
  // =========================================================================
  const ModTaylorB2H2 = {
    id: "b2_h2_taylor",
    navGroup: "Taylor-Entwicklungen",
    code: "B2 / H2",
    badge: (s) => (s.mode === "b2" ? "Beispielaufgabe 2" : "Hausaufgabe 2"),
    badgeClass: (s) => (s.mode === "b2" ? "" : "hw"),
    title: "Taylor-Entwicklungen & verkettete Reihen",
    subtitle: "Wie Taylorpolynome Funktionen lokal annähern — und warum man bei e^(cos x) den Faktor e¹ herausziehen muss.",
    layout: "split",
    defaults: { mode: "b2", b2Fn: "a", h2Fn: "a", order: 4, xProbe: 0.45, showTrap: false },
    presets: (s) =>
      s.mode === "b2"
        ? [
            { label: "B2(a): 1/(1−sin x)", patch: { b2Fn: "a", order: 4, xProbe: 0.45, showTrap: false } },
            { label: "B2(b): sin(ln x)", patch: { b2Fn: "b", order: 2, xProbe: 1.35, showTrap: false } },
            { label: "B2(c): e^(cos x) + Falle", patch: { b2Fn: "c", order: 2, xProbe: 0.55, showTrap: true } }
          ]
        : [
            { label: "H2(a): cos(x)/(1−x)", patch: { h2Fn: "a", xProbe: 0.35 } },
            { label: "H2(b): e^(cos(x²+x))", patch: { h2Fn: "b", xProbe: 0.35 } },
            { label: "H2(c): e^(−x) ln(x)", patch: { h2Fn: "c", xProbe: 1.35 } }
          ],
    panels: (s) =>
      s.mode === "b2"
        ? [
            {
              id: "c2dL",
              type: "2d",
              title: "Funktion f(x) vs. Taylorpolynom T_N(x)",
              caption: "Klicken/Ziehen prüft x. Schwarz = exakt | Grün = T_N(x) | Rot gestrichelt = naive Falle ohne e¹."
            },
            {
              id: "c2dR",
              type: "2d",
              title: "Approximationsfehler |f(x) − T_N(x)|",
              caption: "Je höher die Ordnung N, desto flacher schmiegt sich der Fehler an die x-Achse bei x₀."
            }
          ]
        : [
            {
              id: "c2dL",
              type: "2d",
              title: "Funktionsverlauf & Entwicklungszentrum x₀",
              caption: "Hausaufgabe ohne Spoiler: Erkunde Kurve, Polstellen/Singularitäten und Messpunkt (x, f(x))."
            },
            {
              id: "c2dR",
              type: "2d",
              title: "Elementare Bausteine der Funktion",
              caption: "Zerlegung in bekannte Standardfunktionen — achte darauf, wo das innere Argument für x → x₀ nicht 0 wird!"
            }
          ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b2", t: "B2 (mit Lösung)" },
            { v: "h2", t: "H2 (Hausaufgabe)" }
          ]
        }
      ];
      if (s.mode === "b2") {
        list.push({
          type: "seg",
          key: "b2Fn",
          label: "Funktion (B2)",
          options: [
            { v: "a", t: "(a) 1/(1−sin x)" },
            { v: "b", t: "(b) sin(ln x)" },
            { v: "c", t: "(c) e^(cos x)" }
          ]
        });
        const maxOrd = s.b2Fn === "a" ? 4 : 2;
        if (s.order > maxOrd) s.order = maxOrd;
        list.push({ type: "range", key: "order", label: "Taylor-Ordnung N", min: 0, max: maxOrd, step: 1 });
        if (s.b2Fn === "c") {
          list.push({ type: "check", key: "showTrap", label: "Falle ohne e¹-Faktorisierung zeigen" });
        }
      } else {
        list.push({
          type: "seg",
          key: "h2Fn",
          label: "Funktion (H2)",
          options: [
            { v: "a", t: "(a) cos x /(1−x)" },
            { v: "b", t: "(b) e^(cos(x²+x))" },
            { v: "c", t: "(c) e^(−x) ln x" }
          ]
        });
      }
      const bnd = this.getDomain(s);
      s.xProbe = Number(Math.max(bnd.pMin, Math.min(bnd.pMax, s.xProbe)).toFixed(2));
      list.push({ type: "range", key: "xProbe", label: "Testpunkt x", min: bnd.pMin, max: bnd.pMax, step: 0.03 });
      return list;
    },
    getDomain(s) {
      if (s.mode === "b2") {
        if (s.b2Fn === "a") return { x0: 0, xMin: -1.3, xMax: 1.72, yMin: -0.5, yMax: 5.5, pMin: -1.1, pMax: 1.32, pole: Math.PI * 0.5 };
        if (s.b2Fn === "b") return { x0: 1, xMin: -0.1, xMax: 2.3, yMin: -1.3, yMax: 1.3, pMin: 0.2, pMax: 2.1, pole: 0 };
        return { x0: 0, xMin: -1.6, xMax: 1.6, yMin: 0.5, yMax: 3.3, pMin: -1.4, pMax: 1.4, pole: null };
      }
      if (s.h2Fn === "a") return { x0: 0, xMin: -1.1, xMax: 1.18, yMin: -0.5, yMax: 4.8, pMin: -0.95, pMax: 0.82, pole: 1.0 };
      if (s.h2Fn === "b") return { x0: 0, xMin: -1.4, xMax: 1.2, yMin: 0.2, yMax: 3.3, pMin: -1.1, pMax: 1.0, pole: null };
      return { x0: 1, xMin: -0.1, xMax: 2.4, yMin: -1.1, yMax: 0.5, pMin: 0.3, pMax: 2.2, pole: 0 };
    },
    evalExact(s, x) {
      if (s.mode === "b2") {
        if (s.b2Fn === "a") {
          const d = 1 - Math.sin(x);
          return Math.abs(d) < 0.04 ? NaN : 1 / d;
        }
        if (s.b2Fn === "b") return x > 0.02 ? Math.sin(Math.log(x)) : NaN;
        return Math.exp(Math.cos(x));
      }
      if (s.h2Fn === "a") {
        const d = 1 - x;
        return Math.abs(d) < 0.03 ? NaN : Math.cos(x) / d;
      }
      if (s.h2Fn === "b") return Math.exp(Math.cos(x * x + x));
      return x > 0.02 ? Math.exp(-x) * Math.log(x) : NaN;
    },
    evalTaylorB2(s, x) {
      const ord = s.order;
      if (s.b2Fn === "a") {
        const coeffs = [1, 1, 1, 5 / 6, 2 / 3];
        let sum = 0;
        let pow = 1;
        for (let k = 0; k <= ord; k++) {
          sum += coeffs[k] * pow;
          pow *= x;
        }
        return sum;
      }
      if (s.b2Fn === "b") {
        const y = x - 1;
        const coeffs = [0, 1, -0.5];
        let sum = 0;
        let pow = 1;
        for (let k = 0; k <= ord; k++) {
          sum += coeffs[k] * pow;
          pow *= y;
        }
        return sum;
      }
      const coeffs = [Math.E, 0, -0.5 * Math.E];
      let sum = 0;
      let pow = 1;
      for (let k = 0; k <= ord; k++) {
        sum += coeffs[k] * pow;
        pow *= x;
      }
      return sum;
    },
    evalTrapB2c(x, ord) {
      const arg = 1 - 0.5 * x * x;
      let sum = 0;
      let f = 1;
      let pow = 1;
      for (let l = 0; l <= ord; l++) {
        if (l > 0) f *= l;
        sum += pow / f;
        pow *= arg;
      }
      return sum;
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: false });
        state.p2dL.attachProbe((wx) => {
          const bnd = this.getDomain(s);
          s.xProbe = Number(Math.max(bnd.pMin, Math.min(bnd.pMax, wx)).toFixed(2));
          syncUI();
        });
      }
      if (!state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
      }
      if (s.mode === "b2") {
        this.renderB2(state.p2dL, state.p2dR, s);
      } else {
        this.renderH2(state.p2dL, state.p2dR, s);
      }
    },
    renderB2(pL, pR, s) {
      const bnd = this.getDomain(s);
      pL.setBounds(bnd.xMin, bnd.xMax, bnd.yMin, bnd.yMax);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 0.5, yStep: 1, xLabel: "x", yLabel: "f(x)" });

      const ptsF = [], ptsT = [], ptsTrap = [], bandPts = [], errPts = [], errTrapPts = [];
      let maxErr = 0.08;
      const N = 160;
      for (let i = 0; i <= N; i++) {
        const x = bnd.xMin + (i / N) * (bnd.xMax - bnd.xMin);
        const fxRaw = this.evalExact(s, x);
        const fx = Number.isFinite(fxRaw) && Math.abs(fxRaw) <= bnd.yMax * 1.8 ? fxRaw : NaN;
        const tx = this.evalTaylorB2(s, x);
        ptsF.push([x, fx]);
        ptsT.push([x, tx]);
        const err = Number.isFinite(fx) ? Math.abs(fx - tx) : NaN;
        errPts.push([x, err]);
        const nearCenter = Math.abs(x - bnd.x0) <= 0.85;
        if (nearCenter && Number.isFinite(err)) maxErr = Math.max(maxErr, err);
        if (s.b2Fn === "c" && s.showTrap) {
          const tr = this.evalTrapB2c(x, s.order);
          ptsTrap.push([x, tr]);
          const eTr = Number.isFinite(fx) ? Math.abs(fx - tr) : NaN;
          errTrapPts.push([x, eTr]);
          if (nearCenter && Number.isFinite(eTr)) maxErr = Math.max(maxErr, eTr);
        }
      }
      for (let i = 0; i <= N; i++) {
        if (Number.isFinite(ptsF[i][1]) && Number.isFinite(ptsT[i][1])) bandPts.push(ptsF[i]);
      }
      for (let i = N; i >= 0; i--) {
        if (Number.isFinite(ptsF[i][1]) && Number.isFinite(ptsT[i][1])) bandPts.push(ptsT[i]);
      }
      pL.drawFilledBand(mL, bandPts, { fill: "rgba(16, 185, 129, 0.16)", color: "transparent", lineWidth: 0 });

      pL.drawPolyline(mL, ptsF, { color: "#0f172a", lineWidth: 2.5 });
      pL.drawPolyline(mL, ptsT, { color: "#059669", lineWidth: 2.4 });
      if (ptsTrap.length) {
        pL.drawPolyline(mL, ptsTrap, { color: "#dc2626", lineWidth: 2.1, dash: [5, 4] });
      }
      if (bnd.pole !== null && bnd.pole >= bnd.xMin && bnd.pole <= bnd.xMax) {
        pL.drawPolyline(mL, [[bnd.pole, bnd.yMin], [bnd.pole, bnd.yMax]], { color: "#dc2626", dash: [4, 4], lineWidth: 1.5 });
        pL.drawPoint(mL, [bnd.pole, bnd.yMax * 0.88], { color: "#dc2626", radius: 0.1, offset: [-36, 0], label: "Pol" });
      }
      pL.drawPolyline(mL, [[bnd.x0, bnd.yMin], [bnd.x0, bnd.yMax]], { color: "rgba(37,99,235,0.35)", dash: [3, 3], lineWidth: 1.3 });
      const fxP = this.evalExact(s, s.xProbe);
      const txP = this.evalTaylorB2(s, s.xProbe);
      pL.drawPoint(mL, [s.xProbe, fxP], { color: "#0f172a", radius: 4.5, clip: true, label: `f=${fmt(fxP, 2)}` });
      pL.drawPoint(mL, [s.xProbe, txP], { color: "#059669", radius: 4.5, clip: true, offset: [8, 14], label: `T_${s.order}=${fmt(txP, 2)}` });

      const yTop = Math.min(2.4, Math.max(0.18, maxErr * 1.15));
      pR.setBounds(bnd.xMin, bnd.xMax, -0.05 * yTop, yTop);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: Number((yTop / 4).toFixed(2)), xLabel: "x", yLabel: "|f−T|" });
      pR.drawSignedArea(mR, errPts, { posFill: "rgba(5, 150, 105, 0.2)" });
      pR.drawPolyline(mR, errPts, { color: "#059669", lineWidth: 2.3 });
      if (errTrapPts.length) {
        pR.drawPolyline(mR, errTrapPts, { color: "#dc2626", lineWidth: 2.1, dash: [5, 4] });
      }
      pR.drawPoint(mR, [s.xProbe, Math.abs(fxP - txP)], { color: "#059669", radius: 4.5, clip: true, label: `${fmt(Math.abs(fxP - txP), 3)}` });
    },
    renderH2(pL, pR, s) {
      const bnd = this.getDomain(s);
      pL.setBounds(bnd.xMin, bnd.xMax, bnd.yMin, bnd.yMax);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 0.5, yStep: 1, xLabel: "x", yLabel: "f(x)" });
      const pts = [];
      for (let i = 0; i <= 150; i++) {
        const x = bnd.xMin + (i / 150) * (bnd.xMax - bnd.xMin);
        const v = this.evalExact(s, x);
        pts.push([x, Number.isFinite(v) && Math.abs(v) <= bnd.yMax * 1.8 ? v : NaN]);
      }
      pL.drawPolyline(mL, pts, { color: "#0f172a", lineWidth: 2.6 });
      pL.drawPolyline(mL, [[bnd.x0, bnd.yMin], [bnd.x0, bnd.yMax]], { color: "#2563eb", dash: [4, 4], lineWidth: 1.4 });
      if (bnd.pole !== null && bnd.pole >= bnd.xMin && bnd.pole <= bnd.xMax) {
        pL.drawPolyline(mL, [[bnd.pole, bnd.yMin], [bnd.pole, bnd.yMax]], { color: "#dc2626", dash: [4, 4], lineWidth: 1.5 });
        pL.drawPoint(mL, [bnd.pole, bnd.yMax * 0.85], { color: "#dc2626", radius: 0.1, offset: [6, 0], label: "Pol/Sing." });
      }
      const fxP = this.evalExact(s, s.xProbe);
      pL.drawPoint(mL, [s.xProbe, fxP], { color: "#dc2626", radius: 4.8, clip: true, label: `(${fmt(s.xProbe, 2)}, ${fmt(fxP, 2)})` });

      // Right plot: building blocks ONLY (zero Taylor coefficients / derivatives!)
      pR.setBounds(bnd.xMin, bnd.xMax, -1.5, 4.0);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: 1, xLabel: "x", yLabel: "Bausteine" });
      const c1 = [], c2 = [];
      for (let i = 0; i <= 150; i++) {
        const x = bnd.xMin + (i / 150) * (bnd.xMax - bnd.xMin);
        if (s.h2Fn === "a") {
          c1.push([x, Math.cos(x)]);
          c2.push([x, Math.abs(1 - x) < 0.04 ? NaN : 1 / (1 - x)]);
        } else if (s.h2Fn === "b") {
          c1.push([x, Math.cos(x * x + x)]);
          c2.push([x, x * x + x]);
        } else {
          c1.push([x, Math.exp(-x)]);
          c2.push([x, x > 0.03 ? Math.log(x) : NaN]);
        }
      }
      pR.drawPolyline(mR, c1, { color: "#2563eb", lineWidth: 2.2 });
      pR.drawPolyline(mR, c2, { color: "#d97706", lineWidth: 2.2, dash: [5, 4] });
      pR.drawPolyline(mR, [[bnd.x0, -1.5], [bnd.x0, 4.0]], { color: "rgba(15,23,42,0.3)", dash: [3, 3], lineWidth: 1.2 });
      if (s.h2Fn === "b") {
        pR.drawPoint(mR, [0, 1], { color: "#dc2626", radius: 4.5, label: "u(0) = 1 ≠ 0!" });
      } else if (s.h2Fn === "c") {
        pR.drawPoint(mR, [1, Math.exp(-1)], { color: "#2563eb", radius: 4.5, label: "e^(−1) ≠ 0" });
      }
      const { ctx, ox, oy, plotW } = mR;
      const lbls =
        s.h2Fn === "a" ? ["cos x", "1/(1−x)"] : s.h2Fn === "b" ? ["u(x)=cos(x²+x)", "x²+x"] : ["e^(−x)", "ln x"];
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#2563eb";
      ctx.fillText(`— ${lbls[0]}`, ox + plotW - 6, oy + 12);
      ctx.fillStyle = "#d97706";
      ctx.fillText(`-- ${lbls[1]}`, ox + plotW - 6, oy + 25);
    },
    readout(s) {
      if (s.mode === "h2") {
        const fx = this.evalExact(s, s.xProbe);
        const specs = {
          a: { f: "f(x) = cos(x) / (1 − x)", x0: "0", ctrl: "½ x³" },
          b: { f: "g(x) = e^(cos(x² + x))", x0: "0", ctrl: "−e x³" },
          c: { f: "h(x) = e^(−x) ln(x)", x0: "1", ctrl: "(4/3) e⁻¹ (x − 1)³" }
        }[s.h2Fn];
        return `
          <div class="formula-line">${specs.f}  um x₀ = ${specs.x0}</div>
          <div class="metric-row"><span class="metric-label">Testpunkt x / x−x₀</span><span class="metric-value">${fmt(s.xProbe, 2)} / ${fmt(s.xProbe - Number(specs.x0), 2)}</span></div>
          <div class="metric-row"><span class="metric-label">Funktionswert f(x)</span><span class="metric-value">${fmt(fx, 4)}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle 3. Ord. (Blatt)</span><span class="metric-value">${specs.ctrl}</span></div>
        `;
      }
      const fx = this.evalExact(s, s.xProbe);
      const tx = this.evalTaylorB2(s, s.xProbe);
      const fms = {
        a: "f(x) = 1/(1−sin x) = 1 + x + x² + (5/6)x³ + (2/3)x⁴ + O(x⁵)",
        b: "g(x) = sin(ln x) = (x−1) − ½(x−1)² + O((x−1)³)",
        c: "h(x) = e^(cos x) = e · [1 − ½x² + O(x⁴)]"
      };
      return `
        <div class="formula-line">${fms[s.b2Fn]}</div>
        <div class="metric-row"><span class="metric-label">Exakt f(${fmt(s.xProbe, 2)})</span><span class="metric-value">${fmt(fx, 5)}</span></div>
        <div class="metric-row"><span class="metric-label">Taylor T_${s.order}(x)</span><span class="metric-value">${fmt(tx, 5)}</span></div>
        <div class="metric-row"><span class="metric-label">Fehler |f − T_${s.order}|</span><span class="metric-value">${fmt(Math.abs(fx - tx), 5)}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b2"
        ? s.b2Fn === "c"
          ? `<p><strong>Falle bei B2(c):</strong> Laut Aufgabe wird bis 2. Ordnung entwickelt; schaltest du die rote Falle (ohne herausgezogenes <code>e¹</code>) ein, liefert <code>2.5 − x² + ⅛x⁴</code> schon bei <code>x=0</code> nur <code>2.5</code> statt <code>e ≈ 2.718</code> — das Argument muss für <code>x→x₀</code> gegen 0 gehen!</p>`
          : `<p><strong>Substitution vs. Ableiten (B2):</strong> Bei Verknüpfungen wie <code>1/(1−sin x)</code> oder <code>sin(ln(1+y))</code> spart das Einsetzen bekannter Grundreihen viele Produkt-/Quotientenregel-Terme.</p>`
        : `<p><strong>Hausaufgabe 2:</strong> Rechts siehst du die Grundbausteine (<code>cos x</code> &amp; <code>1/(1−x)</code>, bzw. inneres Argument <code>u(x)=cos(x²+x)</code>, bzw. <code>e^(−x)</code> &amp; <code>ln x</code>). Achte bei (b) auf <code>u(0)=1</code> und bei (c) auf die Verschiebung <code>z = x − 1</code>.</p>`
  };

  // =========================================================================
  // 3. B3 & H3: Funktionen von Matrizen (Taylor-Reihe vs. Diagonalisierung)
  // =========================================================================
  const ModMatrixExpB3H3 = {
    id: "b3_h3_matrix_exp",
    navGroup: "Funktionen von Matrizen",
    code: "B3 / H3",
    badge: (s) => (s.mode.startsWith("b3") ? "Beispielaufgabe 3" : "Hausaufgabe 3"),
    badgeClass: (s) => (s.mode.startsWith("b3") ? "" : "hw"),
    title: "Matrixfunktionen f(A) via Taylor-Reihe & Eigenbasis",
    subtitle: "Nilpotenter Abbruch (A^l = 0), zyklische Matrixpotenzen und das Zusammenspiel von Reihe vs. Diagonalisierung.",
    layout: "split",
    animKey: (s) => (s.mode === "b3b" || s.mode === "h3d" ? "theta" : null),
    defaults: { mode: "b3b", aVal: 1.1, bVal: 1.0, theta: 1.05, nTerms: 3, nTheta: 55, nPhi: 35, uAng: 25 },
    presets: (s) => {
      if (s.mode === "b3a") return [{ label: "a = 1.2 (N = 1 exakt)", patch: { aVal: 1.2, nTerms: 1 } }];
      if (s.mode === "b3b") {
        return [
          { label: "Kontrolle θ = −π/6", patch: { theta: -Math.PI / 6, nTerms: 5 } },
          { label: "θ = π/2 (N = 4)", patch: { theta: Math.PI / 2, nTerms: 4 } }
        ];
      }
      if (s.mode === "h3d") {
        return [{ label: "Kontrolle θ=−π/2, n=(1,−1,1)/√3", patch: { theta: -Math.PI / 2, nTheta: 54.7, nPhi: -45 } }];
      }
      return [{ label: "Kontrolle b = ln 2 ≈ 0.693", patch: { bVal: Math.log(2), uAng: 25 } }];
    },
    panels: (s) => {
      if (s.mode === "h3a") {
        return [
          { id: "c3d", type: "3d", title: "3D-Wirkung von A auf die Basisvektoren e₁, e₂, e₃", caption: "Ziehen zum Drehen. A bildet e₃ → b·e₂ und e₂ → a·e₁ ab und löscht e₁ aus!" },
          { id: "c2dR", type: "2d", title: "Nilpotente Schiebekette in der Basis", caption: "Wie oft musst du A anwenden, bis jeder Basisvektor auf 0 landet? (Hausaufgabe ohne Spoiler)" }
        ];
      }
      if (s.mode === "h3d") {
        return [
          { id: "c3d", type: "3d", title: "Drehachse n auf der Einheitskugel S²", caption: "Ziehen zum Drehen. Achse n = (n₁, n₂, n₃)ᵀ definiert Ω = n_j S_j." },
          { id: "c2dR", type: "2d", title: "Komplexer Phasenkreis für θ", caption: "Hausaufgabe 3(d): Zeige zunächst Ω² über {S_i, S_j} = ½δ_ij 1 und summiere dann die Reihe für e^(iθΩ)." }
        ];
      }
      if (s.mode === "h3b") {
        return [
          { id: "c2dL", type: "2d", title: "Geometrische Wirkung von B = b·σ₁ (KEIN e^B!)", caption: "Klicken bewegt Testvektor u. σ₁ spiegelt an der Diagonalen y = x; b skaliert die Länge." },
          { id: "c2dR", type: "2d", title: "Vergleich: Rotation σ̃ (90°) vs. Spiegelung σ₁", caption: "Überlege dir anhand σ₁² = 1 vs. σ̃² = −1, welche Funktionen bei B statt cos/sin auftreten!" }
        ];
      }
      if (s.mode === "b3a") {
        return [
          { id: "c2dL", type: "2d", title: "Partialsumme S_N(A) auf dem Einheitsquadrat", caption: "Ab N = 1 ändert sich die Scherung nicht mehr, da A² = 0." },
          { id: "c2dR", type: "2d", title: "Term-Normen ‖A^l / l!‖_F nach Ordnung l", caption: "Die Matrixreihe bricht exakt nach dem l = 1-Term ab." }
        ];
      }
      return [
        { id: "c2dL", type: "2d", title: "Partialsumme S_N(θσ̃) vs. exaktes e^(θσ̃) = R_θ", caption: "Grün gestrichelt: exakte Rotation R_θ | Blau: Taylor-Partialsumme S_N(A)." },
        { id: "c2dR", type: "2d", title: "Taylor-Spirale S_N(θσ̃)·e₁ & Eigenwerte e^(±iθ)", caption: "Links: S_N·e₁ nähert (cos θ, sin θ)ᵀ | Hellblaue Punkte auf S¹: Eigenphasen e^(±iθ) der Diagonalisierung." }
      ];
    },
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Teilaufgabe",
          rebuildStage: true,
          options: [
            { v: "b3a", t: "B3(a): Nilpotent" },
            { v: "b3b", t: "B3(b/d): e^(θσ̃)" },
            { v: "h3a", t: "H3(a): 3×3 (HA)" },
            { v: "h3b", t: "H3(b/c): bσ₁ (HA)" },
            { v: "h3d", t: "H3(d): SU(2) (HA)" }
          ]
        }
      ];
      if (s.mode === "b3a") {
        list.push({ type: "range", key: "aVal", label: "Parameter a", min: -2.0, max: 2.0, step: 0.1 });
        list.push({ type: "range", key: "nTerms", label: "Abbruch-Ordnung N", min: 0, max: 5, step: 1 });
      } else if (s.mode === "b3b") {
        list.push({ type: "range", key: "theta", label: "Winkel θ (rad)", min: -3.14, max: 3.14, step: 0.05 });
        list.push({ type: "range", key: "nTerms", label: "Taylor-Ordnung N", min: 0, max: 10, step: 1 });
      } else if (s.mode === "h3a") {
        list.push({ type: "range", key: "aVal", label: "Parameter a (Eintrag 1,2)", min: -2.0, max: 2.0, step: 0.1 });
        list.push({ type: "range", key: "bVal", label: "Parameter b (Eintrag 2,3)", min: -2.0, max: 2.0, step: 0.1 });
      } else if (s.mode === "h3b") {
        list.push({ type: "range", key: "bVal", label: "Parameter b", min: 0.2, max: 1.6, step: 0.05 });
        list.push({ type: "range", key: "uAng", label: "Testvektor-Winkel (°)", min: 0, max: 360, step: 5 });
      } else {
        list.push({ type: "range", key: "theta", label: "Winkel θ (rad)", min: -3.14, max: 3.14, step: 0.05 });
        list.push({ type: "range", key: "nTheta", label: "Achse Polarwinkel ϑ (°)", min: 5, max: 175, step: 2 });
        list.push({ type: "range", key: "nPhi", label: "Achse Azimut φ (°)", min: -180, max: 180, step: 5 });
      }
      return list;
    },
    evalSNB3b(theta, N) {
      const sTilde = [[0, -1], [1, 0]];
      let sum = [[0, 0], [0, 0]];
      let pow = [[1, 0], [0, 1]];
      let fact = 1;
      let thPow = 1;
      for (let l = 0; l <= N; l++) {
        if (l > 0) {
          fact *= l;
          thPow *= theta;
          pow = mulMat2(pow, sTilde);
        }
        sum = addMat2(sum, scaleMat2(pow, thPow / fact));
      }
      return sum;
    },
    getUnitN(s) {
      const nt = (s.nTheta * Math.PI) / 180;
      const np = (s.nPhi * Math.PI) / 180;
      return [Math.sin(nt) * Math.cos(np), Math.sin(nt) * Math.sin(np), Math.cos(nt)];
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "h3a" || s.mode === "h3d") {
        if (canvases.c3d && !state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 78, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.render3DMode(state.sc3d, s);
        }
        if (canvases.c2dR && !state.p2dR) {
          state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: s.mode === "h3d" });
        }
        if (state.sc3d) this.render3DMode(state.sc3d, s);
        if (state.p2dR) this.render2DRightH3(state.p2dR, s);
        return;
      }
      if (canvases.c2dL && !state.p2dL) {
        state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: true });
        if (s.mode === "h3b") {
          state.p2dL.attachProbe((wx, wy) => {
            s.uAng = Number((((Math.atan2(wy, wx) * 180) / Math.PI + 360) % 360).toFixed(0));
            syncUI();
          });
        }
      }
      if (canvases.c2dR && !state.p2dR) {
        state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: s.mode === "b3b" });
      }
      if (s.mode === "b3a") this.renderB3a(state.p2dL, state.p2dR, s);
      else if (s.mode === "b3b") this.renderB3b(state.p2dL, state.p2dR, s);
      else this.renderH3b(state.p2dL, state.p2dR, s);
    },
    renderB3a(pL, pR, s) {
      pL.setBounds(-2.3, 2.5, -0.5, 2.0);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x₁", yLabel: "x₂" });
      const M = s.nTerms >= 1 ? [[1, s.aVal], [0, 1]] : [[1, 0], [0, 1]];
      drawUnitSquareMapped2D(pL, mL, [[1, 0], [0, 1]], { color: "#cbd5e1", fill: "transparent", dash: [4, 4], c1: "#94a3b8", c2: "#94a3b8" });
      drawUnitSquareMapped2D(pL, mL, M, { color: "#2563eb", l1: "e₁", l2: "e^A e₂" });

      pR.setBounds(-0.5, 5.5, 0, Math.max(2.6, Math.abs(s.aVal) * 1.3));
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 0.5, xLabel: "Ordnung l", yLabel: "‖A^l/l!‖_F" });
      const { ctx } = mR;
      const norms = [Math.SQRT2, Math.abs(s.aVal), 0, 0, 0, 0];
      for (let l = 0; l <= 5; l++) {
        if (norms[l] <= 0) continue;
        const [px0, py0] = pR.toPx(l - 0.28, 0, mR);
        const [px1, py1] = pR.toPx(l + 0.28, norms[l], mR);
        ctx.fillStyle = l <= s.nTerms ? "rgba(37, 99, 235, 0.28)" : "rgba(148, 163, 184, 0.22)";
        ctx.strokeStyle = l <= s.nTerms ? "#2563eb" : "#94a3b8";
        ctx.lineWidth = 2;
        const top = Math.min(py0, py1);
        const h = Math.max(2, py0 - py1);
        ctx.fillRect(px0, top, px1 - px0, h);
        ctx.strokeRect(px0, top, px1 - px0, h);
      }
    },
    renderB3b(pL, pR, s) {
      pL.setBounds(-2.1, 2.1, -2.1, 2.1);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x₁", yLabel: "x₂" });
      drawUnitCircle2D(pL, mL, { color: "#cbd5e1" });
      const exactR = [[Math.cos(s.theta), -Math.sin(s.theta)], [Math.sin(s.theta), Math.cos(s.theta)]];
      const SN = this.evalSNB3b(s.theta, s.nTerms);
      drawUnitSquareMapped2D(pL, mL, exactR, { color: "#059669", fill: "rgba(5, 150, 105, 0.14)", dash: [4, 4], c1: "#059669", c2: "#059669" });
      drawUnitSquareMapped2D(pL, mL, SN, { color: "#2563eb", fill: "rgba(37, 99, 235, 0.18)", l1: `S_${s.nTerms} e₁`, l2: `S_${s.nTerms} e₂` });
      pL.drawPoint(mL, [Math.cos(s.theta), Math.sin(s.theta)], { color: "#059669", radius: 4.5, clip: true, offset: [-42, -12], label: "exakt R_θ" });

      pR.setBounds(-2.0, 2.0, -2.0, 2.0);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 1, yStep: 1, xLabel: "x₁ / Re", yLabel: "x₂ / Im" });
      drawUnitCircle2D(pR, mR, { color: "#cbd5e1" });
      const ep = [Math.cos(s.theta), Math.sin(s.theta)];
      const em = [Math.cos(s.theta), -Math.sin(s.theta)];
      pR.drawPolyline(mR, [ep, em], { color: "rgba(124, 58, 237, 0.35)", dash: [4, 3], lineWidth: 1.5 });
      pR.drawPoint(mR, em, { color: "#7c3aed", radius: 4.2, clip: true, offset: [8, 12], label: "e^(−iθ)" });
      const spiral = [[0, 0]];
      for (let k = 0; k <= s.nTerms; k++) {
        const Mk = this.evalSNB3b(s.theta, k);
        spiral.push(mulMat2Vec(Mk, [1, 0]));
      }
      for (let k = 1; k < spiral.length; k++) {
        const col = k % 2 === 1 ? "#2563eb" : "#d97706";
        pR.drawArrow(mR, spiral[k - 1], spiral[k], { color: col, lineWidth: 2.0, headSize: 6, clip: true });
      }
      pR.drawPoint(mR, ep, { color: "#059669", radius: 5.5, clip: true, offset: [-58, -14], label: "R_θ e₁ / e^(iθ)" });
      pR.drawPoint(mR, spiral[spiral.length - 1], { color: "#dc2626", radius: 4.5, clip: true, offset: [8, 14], label: `S_${s.nTerms}` });
    },
    renderH3b(pL, pR, s) {
      pL.setBounds(-2.1, 2.1, -2.1, 2.1);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 1, yStep: 1, xLabel: "x₁", yLabel: "x₂" });
      const B = [[0, s.bVal], [s.bVal, 0]];
      pL.drawPolyline(mL, [[-2, -2], [2, 2]], { color: "rgba(5, 150, 105, 0.45)", dash: [5, 4], lineWidth: 1.6 });
      pL.drawPolyline(mL, [[-2, 2], [2, -2]], { color: "rgba(124, 58, 237, 0.4)", dash: [5, 4], lineWidth: 1.6 });
      drawUnitSquareMapped2D(pL, mL, [[1, 0], [0, 1]], { color: "#cbd5e1", fill: "transparent", dash: [4, 4], c1: "#94a3b8", c2: "#94a3b8" });
      drawUnitSquareMapped2D(pL, mL, B, { color: "#7c3aed", fill: "rgba(124, 58, 237, 0.14)" });
      pL.drawPoint(mL, [0, s.bVal], { color: "#dc2626", radius: 3.5, offset: [-32, -8], label: "B e₁" });
      pL.drawPoint(mL, [s.bVal, 0], { color: "#059669", radius: 3.5, offset: [6, 12], label: "B e₂" });
      const ang = (s.uAng * Math.PI) / 180;
      const u = [Math.cos(ang), Math.sin(ang)];
      const Bu = mulMat2Vec(B, u);
      const nearEig = Math.abs(Math.abs(u[0]) - Math.abs(u[1])) < 0.06;
      pL.drawArrow(mL, [0, 0], u, { color: "#2563eb", lineWidth: 2.3, clip: true, label: "u" });
      pL.drawArrow(mL, [0, 0], Bu, {
        color: nearEig ? "#059669" : "#dc2626",
        lineWidth: 2.5,
        clip: true,
        label: nearEig ? "Kollinear (Eigenrichtung!)" : "Bu",
        labelOffset: [8, -10]
      });

      pR.setBounds(-1.45, 1.45, -1.45, 1.45);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: 0.5, xLabel: "x₁", yLabel: "x₂" });
      drawUnitCircle2D(pR, mR, { color: "#cbd5e1" });
      pR.drawArrow(mR, [0, 0], [1, 0], { color: "#0f172a", lineWidth: 2.2, label: "e₁", labelOffset: [6, -12] });
      pR.drawArrow(mR, [0, 0], [0, 1], { color: "#059669", lineWidth: 2.2, label: "σ̃ e₁ = σ₁ e₁" });
      pR.drawArrow(mR, [0, 1], [-1, 0], { color: "#2563eb", lineWidth: 2.2, dash: [4, 3], label: "σ̃² e₁ = −e₁", labelOffset: [8, -12] });
      pR.drawArrow(mR, [0, 1], [1, 0], { color: "#dc2626", lineWidth: 2.2, dash: [4, 3], labelOffset: [-68, 16], label: "σ₁² e₁ = +e₁" });
    },
    render3DMode(sc, s) {
      sc.clear();
      if (s.mode === "h3a") {
        sc.target = [0.2, 0.2, 0.2];
        sc.baseScale = 75;
        sc.addAxes(2.1, ["e₁", "e₂", "e₃"]);
        sc.addArrow([0, 0, 0], [1, 0, 0], { color: "#94a3b8", lineWidth: 1.6, label: "e₁ (→0)" });
        sc.addArrow([0, 0, 0], [0, 1, 0], { color: "#2563eb", lineWidth: 2.0, label: "e₂" });
        sc.addArrow([0, 0, 0], [0, 0, 1], { color: "#059669", lineWidth: 2.0, label: "e₃" });
        sc.addArrow([0, 1, 0], [s.aVal, 0, 0], { color: "#dc2626", lineWidth: 2.3, dash: [4, 3], label: "A e₂ = a e₁" });
        sc.addArrow([0, 0, 1], [0, s.bVal, 0], { color: "#d97706", lineWidth: 2.3, dash: [4, 3], label: "A e₃ = b e₂" });
        sc.render();
        return;
      }
      sc.target = [0, 0, 0];
      sc.baseScale = 105;
      sc.addAxes(1.3, ["x", "y", "z"]);
      for (const lat of [-Math.PI / 4, 0, Math.PI / 4]) {
        const r = Math.cos(lat);
        const z = Math.sin(lat);
        for (let i = 0; i < 32; i++) {
          const p0 = (i / 32) * Math.PI * 2;
          const p1 = ((i + 1) / 32) * Math.PI * 2;
          sc.addLine([r * Math.cos(p0), r * Math.sin(p0), z], [r * Math.cos(p1), r * Math.sin(p1), z], {
            color: "rgba(148,163,184,0.35)",
            lineWidth: 1.0
          });
        }
      }
      const n = this.getUnitN(s);
      sc.addArrow([0, 0, 0], n, { color: "#d97706", lineWidth: 3.0, label: "n (‖n‖=1)" });
      sc.addPoint(n, { color: "#dc2626", radius: 5 });
      sc.render();
    },
    render2DRightH3(pR, s) {
      if (s.mode === "h3a") {
        pR.setBounds(-0.4, 3.6, -0.8, 1.4);
        const m = pR.begin();
        const { ctx } = m;
        const nodes = [
          { x: 0.35, y: 0.3, lbl: "e₃", col: "#059669" },
          { x: 1.35, y: 0.3, lbl: `${fmt(s.bVal, 2)} e₂`, col: "#d97706" },
          { x: 2.35, y: 0.3, lbl: "A²e₃ = ?", col: "#2563eb" },
          { x: 3.25, y: 0.3, lbl: "…", col: "#64748b" }
        ];
        for (let i = 0; i < 3; i++) {
          pR.drawArrow(m, [nodes[i].x + 0.24, 0.3], [nodes[i + 1].x - 0.24, 0.3], {
            color: "#334155",
            lineWidth: 2.0,
            label: "A·",
            labelPos: "mid",
            labelOffset: [0, -10]
          });
        }
        for (const nd of nodes) {
          const [px, py] = pR.toPx(nd.x, nd.y, m);
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = nd.col;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(px, py, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#0f172a";
          ctx.font = "700 11.5px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(nd.lbl, px, py);
        }
        return;
      }
      pR.setBounds(-1.35, 1.35, -1.35, 1.35);
      const m = pR.begin();
      pR.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "Re", yLabel: "Im" });
      drawUnitCircle2D(pR, m, { color: "#cbd5e1" });
      pR.drawArrow(m, [0, 0], [Math.cos(s.theta), Math.sin(s.theta)], { color: "#2563eb", lineWidth: 2.5, label: "e^(iθ)" });
    },
    readout(s) {
      if (s.mode === "b3a") {
        const M = s.nTerms >= 1 ? [[1, s.aVal], [0, 1]] : [[1, 0], [0, 1]];
        return `
          <div class="formula-line">A = [[0, a], [0, 0]],  A² = 0  ⇒  e^A = 1 + A</div>
          <div class="metric-row"><span class="metric-label">S_${s.nTerms}(A)</span><span class="metric-value">[[${fmt(M[0][0], 2)}, ${fmt(M[0][1], 2)}], [0, 1]]</span></div>
          <div class="metric-row"><span class="metric-label">Status</span><span class="metric-value">${s.nTerms === 0 ? "Noch fehlender A¹-Term" : "Exakte Summe erreicht ✓"}</span></div>
        `;
      }
      if (s.mode === "b3b") {
        const SN = this.evalSNB3b(s.theta, s.nTerms);
        const R = [[Math.cos(s.theta), -Math.sin(s.theta)], [Math.sin(s.theta), Math.cos(s.theta)]];
        const err = Math.hypot(SN[0][0] - R[0][0], SN[0][1] - R[0][1], SN[1][0] - R[1][0], SN[1][1] - R[1][1]);
        return `
          <div class="formula-line">σ̃² = −1 ⇒ e^(θσ̃) = 1 cos θ + σ̃ sin θ = T diag(e^(iθ), e^(−iθ)) T⁻¹</div>
          <div class="metric-row"><span class="metric-label">Exakt R_θ</span><span class="metric-value">[[${fmt(R[0][0], 3)}, ${fmt(R[0][1], 3)}], [${fmt(R[1][0], 3)}, ${fmt(R[1][1], 3)}]]</span></div>
          <div class="metric-row"><span class="metric-label">Fehler ‖S_${s.nTerms} − R_θ‖_F</span><span class="metric-value">${fmt(err, 4)}</span></div>
        `;
      }
      if (s.mode === "h3a") {
        return `
          <div class="formula-line">A = [[0, a, 0], [0, 0, b], [0, 0, 0]]  (a=${fmt(s.aVal, 2)}, b=${fmt(s.bVal, 2)})</div>
          <div class="metric-row"><span class="metric-label">Wirkung auf Basis</span><span class="metric-value">e₃ ↦ be₂, e₂ ↦ ae₁, e₁ ↦ 0</span></div>
          <div class="metric-row"><span class="metric-label">Aufgabe</span><span class="metric-value">Berechne A², A³ und e^A selbst</span></div>
        `;
      }
      if (s.mode === "h3b") {
        return `
          <div class="formula-line">B = b·σ₁ mit σ₁ = [[0, 1], [1, 0]],  b = ${fmt(s.bVal, 3)}</div>
          <div class="metric-row"><span class="metric-label">Kontrolle b = ln 2 (Blatt)</span><span class="metric-value">e^B = ¼ [[5, 3], [3, 5]]</span></div>
        `;
      }
      const n = this.getUnitN(s);
      return `
        <div class="formula-line">C = iθ Ω,  Ω = n_j S_j,  {S_i, S_j} = ½ δ_ij 1</div>
        <div class="metric-row"><span class="metric-label">Achse n</span><span class="metric-value">(${fmt(n[0], 2)}, ${fmt(n[1], 2)}, ${fmt(n[2], 2)})ᵀ</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle (Blatt)</span><span class="metric-value">θ=−π/2, n=(1,−1,1)/√3</span></div>
      `;
    },
    insight: (s) => {
      if (s.mode.startsWith("b3")) {
        return `<p><strong>Zwei gleichwertige Wege (B3):</strong> Für <code>σ̃² = −1</code> ordnet sich die Taylor-Reihe in gerade Potenzen (<code>cos θ</code>) und ungerade Potenzen (<code>sin θ</code>). Über Diagonalisierung entstehen genau die komplexen Eigenwerte <code>±iθ</code>.</p>`;
      }
      if (s.mode === "h3a") {
        return `<p><strong>Hausaufgabe 3(a):</strong> Jede Anwendung von <code>A</code> schiebt den Vektor entlang der Kette um eine Position weiter nach links. Ab welcher Potenz <code>A^l</code> verschwinden alle Einträge?</p>`;
      }
      if (s.mode === "h3b") {
        return `<p><strong>Hausaufgabe 3(b, c):</strong> Im Gegensatz zu <code>σ̃</code> (<code>σ̃² = −1</code>) ist <code>σ₁</code> eine Spiegelung mit <code>σ₁² = +1</code>. Löse sowohl per Taylor-Reihe als auch über Eigenwerte/Eigenvektoren von <code>B</code>.</p>`;
      }
      return `<p><strong>Hausaufgabe 3(d) [Bonus]:</strong> Berechne zuerst <code>Ω²</code> mithilfe von <code>S_i S_j + S_j S_i = ½δ_ij 1</code> und nutze <code>‖n‖ = 1</code>, bevor du die Exponentialreihe aufspaltest.</p>`;
    }
  };

  // =========================================================================
  // 4. B4 & H4: Lie-Generatoren R_θ = lim [1 + θ/m σ̃]^m & SO(3)-Trotter
  // =========================================================================
  const ModLieRotB4H4 = {
    id: "b4_h4_lie_rot",
    navGroup: "Lie-Generatoren & Rotationen",
    code: "B4 / H4",
    badge: (s) => (s.mode === "b4" ? "Beispielaufgabe 4" : "Hausaufgabe 4"),
    badgeClass: (s) => (s.mode === "b4" ? "" : "hw"),
    title: "Exponentialdarstellung der Rotationsmatrix (2D & 3D)",
    subtitle: "Wie unendlich viele infinitesimale Teilschritte der Größe θ/m die endliche Rotation e^(θσ̃) bzw. e^(θΩ) erzeugen.",
    layout: "split",
    animKey: "theta",
    defaults: { mode: "b4", theta: 1.55, mSteps: 5, nTheta: 52, nPhi: 36, showTrotter: true },
    presets: (s) =>
      s.mode === "b4"
        ? [
            { label: "m = 3 (grob)", patch: { theta: 1.6, mSteps: 3 } },
            { label: "m = 25 (glatt)", patch: { theta: 1.6, mSteps: 25 } }
          ]
        : [
            { label: "Beliebige Achse n (m = 4)", patch: { theta: 1.5, nTheta: 52, nPhi: 36, mSteps: 4, showTrotter: true } },
            { label: "Beliebige Achse n (m = 20)", patch: { theta: 1.5, nTheta: 52, nPhi: 36, mSteps: 20, showTrotter: true } }
          ],
    panels: (s) =>
      s.mode === "b4"
        ? [
            { id: "c2dL", type: "2d", title: "2D-Produktzerlegung [1 + (θ/m)σ̃]^m · x₀", caption: "Grün: wahrer Kreisbogen R_θ x₀ | Rot/Gelb: m tangentiale Einzelschritte der Größe θ/m." },
            { id: "c2dR", type: "2d", title: "Konvergenz gegen R_θ für m → ∞", caption: "Abweichung ‖x_m − R_θ x₀‖ und Radiusüberschuss r_m − 1 fallen mit O(1/m)." }
          ]
        : [
            { id: "c3d", type: "3d", title: "3D-Rotation R_θ(n) & Gl. (2)-Produkt [m Schritte]", caption: "Ziehen zum Drehen. Grün: exakter Endpunkt R_θ(n)v₀ | Rot: m Einzelschritte um e₃, e₂, e₁." },
            { id: "c2dR", type: "2d", title: "Fehler der Zerlegung Gl. (2) nach m", caption: "Für große m kommutieren die Achsendrehungen näherungsweise und treffen den exakten Kreis." }
          ],
    controls(s) {
      const maxM = s.mode === "b4" ? 40 : 24;
      s.mSteps = Math.min(maxM, Math.max(1, Math.round(s.mSteps)));
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Dimension",
          rebuildStage: true,
          options: [
            { v: "b4", t: "B4: 2D SO(2)" },
            { v: "h4", t: "H4: 3D SO(3) (HA)" }
          ]
        },
        { type: "range", key: "theta", label: "Drehwinkel θ (rad)", min: -3.14, max: 3.14, step: 0.05 },
        { type: "range", key: "mSteps", label: "Schrittzahl m", min: 1, max: maxM, step: 1 }
      ];
      if (s.mode === "h4") {
        list.push({ type: "range", key: "nTheta", label: "Achse n: Polarwinkel ϑ (°)", min: 5, max: 175, step: 2 });
        list.push({ type: "range", key: "nPhi", label: "Achse n: Azimut φ (°)", min: -180, max: 180, step: 5 });
        list.push({ type: "check", key: "showTrotter", label: "m-Schritt-Kette aus Gl. (2) zeigen" });
      }
      return list;
    },
    getAxisN(s) {
      const nt = (s.nTheta * Math.PI) / 180;
      const np = (s.nPhi * Math.PI) / 180;
      return [Math.sin(nt) * Math.cos(np), Math.sin(nt) * Math.sin(np), Math.cos(nt)];
    },
    trotterPoints(s, v0, mCount, withSubsteps = false) {
      const n = this.getAxisN(s);
      const dt = s.theta / mCount;
      const pts = [v0];
      let v = [...v0];
      for (let k = 0; k < mCount; k++) {
        // Sheet Eq. (2): R_{n1 theta/m}(e1) R_{n2 theta/m}(e2) R_{n3 theta/m}(e3)
        v = rotVec3([0, 0, 1], n[2] * dt, v);
        if (withSubsteps) pts.push(v);
        v = rotVec3([0, 1, 0], n[1] * dt, v);
        if (withSubsteps) pts.push(v);
        v = rotVec3([1, 0, 0], n[0] * dt, v);
        pts.push(v);
      }
      return pts;
    },
    render(canvases, s, state) {
      if (s.mode === "b4") {
        if (canvases.c2dL && !state.p2dL) state.p2dL = new Plot2D(canvases.c2dL, { keepAspect: true });
        if (canvases.c2dR && !state.p2dR) state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
        if (state.p2dL && state.p2dR) this.renderB4(state.p2dL, state.p2dR, s);
      } else {
        if (canvases.c3d && !state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 105, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderH4_3D(state.sc3d, s);
        }
        if (canvases.c2dR && !state.p2dR) state.p2dR = new Plot2D(canvases.c2dR, { keepAspect: false });
        if (state.sc3d) this.renderH4_3D(state.sc3d, s);
        if (state.p2dR) this.renderH4_2D(state.p2dR, s);
      }
    },
    renderB4(pL, pR, s) {
      const mCount = Math.min(40, Math.max(1, Math.round(s.mSteps)));
      const dt = s.theta / mCount;
      const pts = [[1, 0]];
      let x = [1, 0];
      let maxR = 1.45;
      for (let k = 0; k < mCount; k++) {
        x = [x[0] - dt * x[1], dt * x[0] + x[1]];
        pts.push(x);
        maxR = Math.max(maxR, Math.hypot(x[0], x[1]) * 1.15);
      }
      pL.setBounds(-maxR, maxR, -maxR, maxR);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 0.5, yStep: 0.5, xLabel: "x₁", yLabel: "x₂" });
      drawUnitCircle2D(pL, mL, { color: "#cbd5e1" });

      const arcPts = [];
      for (let i = 0; i <= 50; i++) {
        const a = (i / 50) * s.theta;
        arcPts.push([Math.cos(a), Math.sin(a)]);
      }
      pL.drawPolyline(mL, arcPts, { color: "#059669", lineWidth: 2.6 });
      pL.drawArrow(mL, [0, 0], [Math.cos(s.theta), Math.sin(s.theta)], {
        color: "#059669",
        lineWidth: 2.4,
        clip: true,
        label: "R_θ x₀",
        labelOffset: [-42, -12]
      });
      for (let k = 0; k < mCount; k++) {
        pL.drawArrow(mL, pts[k], pts[k + 1], { color: "#dc2626", lineWidth: 1.7, headSize: 5.5, clip: true });
      }
      pL.drawPoint(mL, pts[mCount], { color: "#d97706", radius: 4.8, clip: true, offset: [10, 14], label: `m=${mCount}` });

      const errPts = [];
      const radPts = [];
      let yMax = 0.25;
      for (let k = 1; k <= 40; k++) {
        const h = s.theta / k;
        let vx = 1, vy = 0;
        for (let i = 0; i < k; i++) {
          const nx = vx - h * vy;
          const ny = h * vx + vy;
          vx = nx;
          vy = ny;
        }
        const err = Math.hypot(vx - Math.cos(s.theta), vy - Math.sin(s.theta));
        const rEx = Math.hypot(vx, vy) - 1;
        errPts.push([k, err]);
        radPts.push([k, rEx]);
        yMax = Math.max(yMax, err * 1.12, rEx * 1.12);
      }
      yMax = Math.min(3.5, yMax);
      pR.setBounds(0, 41, -0.05 * yMax, yMax);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 10, yStep: Number((yMax / 4).toFixed(2)), xLabel: "m", yLabel: "Fehler" });
      pR.drawPolyline(mR, errPts, { color: "#dc2626", lineWidth: 2.3 });
      pR.drawPolyline(mR, radPts, { color: "#d97706", lineWidth: 2.0, dash: [4, 3] });
      pR.drawPolyline(mR, [[mCount, 0], [mCount, yMax]], { color: "#2563eb", lineWidth: 1.5, dash: [3, 3] });
    },
    renderH4_3D(sc, s) {
      sc.clear();
      sc.addAxes(1.3, ["x₁", "x₂", "x₃"]);
      const n = this.getAxisN(s);
      // Choose deterministic v0 orthogonal/skew to n so orbit is clearly visible
      const rawV = Math.abs(n[0]) < 0.7 ? [1, 0, 0.2] : [0, 1, 0.2];
      const vLen = Math.hypot(rawV[0], rawV[1], rawV[2]);
      const v0 = vecScale(rawV, 1 / vLen);
      const vRot = rotVec3(n, s.theta, v0);

      // Orbit circle around axis n
      const orbPts = [];
      for (let i = 0; i <= 48; i++) {
        orbPts.push(rotVec3(n, (i / 48) * Math.PI * 2, v0));
      }
      for (let i = 0; i < 48; i++) {
        sc.addLine(orbPts[i], orbPts[i + 1], { color: "rgba(5, 150, 105, 0.32)", lineWidth: 1.4 });
      }
      // Rodrigues vectors
      const ndv = n[0] * v0[0] + n[1] * v0[1] + n[2] * v0[2];
      const vPar = vecScale(n, ndv);
      sc.addLine([0, 0, 0], vPar, { color: "rgba(217, 119, 6, 0.55)", dash: [4, 4], lineWidth: 1.5 });
      sc.addLine(vPar, v0, { color: "rgba(37, 99, 235, 0.4)", dash: [3, 3], lineWidth: 1.3 });
      sc.addLine(vPar, vRot, { color: "rgba(5, 150, 105, 0.45)", dash: [3, 3], lineWidth: 1.3 });

      sc.addArrow([0, 0, 0], n, { color: "#d97706", lineWidth: 2.8, label: "n" });
      sc.addArrow([0, 0, 0], v0, { color: "#2563eb", lineWidth: 2.4, label: "v₀" });
      sc.addArrow([0, 0, 0], vRot, { color: "#059669", lineWidth: 2.8, label: "R_θ(n)v₀" });

      if (s.showTrotter) {
        const mCount = Math.min(24, Math.max(1, Math.round(s.mSteps)));
        const pts = this.trotterPoints(s, v0, mCount, mCount <= 5);
        for (let k = 0; k < pts.length - 1; k++) {
          sc.addLine(pts[k], pts[k + 1], { color: "#dc2626", lineWidth: 2.3, zBias: 0.05 });
        }
        const end = pts[pts.length - 1];
        const dist = Math.hypot(end[0] - vRot[0], end[1] - vRot[1], end[2] - vRot[2]);
        sc.addPoint(end, { color: "#dc2626", radius: 4.8, label: dist < 0.08 ? "" : `m=${mCount}` });
      }
      sc.render();
    },
    renderH4_2D(pR, s) {
      const mCount = Math.min(24, Math.max(1, Math.round(s.mSteps)));
      const n = this.getAxisN(s);
      const rawV = Math.abs(n[0]) < 0.7 ? [1, 0, 0.2] : [0, 1, 0.2];
      const v0 = vecScale(rawV, 1 / Math.hypot(rawV[0], rawV[1], rawV[2]));
      const exact = rotVec3(n, s.theta, v0);

      const errPts = [];
      let yMax = 0.2;
      for (let k = 1; k <= 24; k++) {
        const pts = this.trotterPoints(s, v0, k);
        const end = pts[pts.length - 1];
        const e = Math.hypot(end[0] - exact[0], end[1] - exact[1], end[2] - exact[2]);
        errPts.push([k, e]);
        yMax = Math.max(yMax, e * 1.15);
      }
      yMax = Math.min(2.2, yMax);
      pR.setBounds(0, 25, -0.05 * yMax, yMax);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 4, yStep: Number((yMax / 4).toFixed(2)), xLabel: "m", yLabel: "Gl.(2)-Fehler" });
      pR.drawPolyline(mR, errPts, { color: "#dc2626", lineWidth: 2.4 });
      pR.drawPolyline(mR, [[mCount, 0], [mCount, yMax]], { color: "#2563eb", dash: [3, 3], lineWidth: 1.5 });
      pR.drawPoint(mR, errPts[mCount - 1], { color: "#dc2626", radius: 4.6, label: `${fmt(errPts[mCount - 1][1], 3)}` });
    },
    readout(s) {
      if (s.mode === "b4") {
        const mCount = Math.min(40, Math.max(1, Math.round(s.mSteps)));
        const h = s.theta / mCount;
        let vx = 1, vy = 0;
        for (let i = 0; i < mCount; i++) {
          const nx = vx - h * vy;
          const ny = h * vx + vy;
          vx = nx;
          vy = ny;
        }
        const err = Math.hypot(vx - Math.cos(s.theta), vy - Math.sin(s.theta));
        return `
          <div class="formula-line">R_θ = lim_{m→∞} [1 + (θ/m)σ̃]^m = e^(θσ̃),  σ̃ = [[0,−1],[1,0]]</div>
          <div class="metric-row"><span class="metric-label">Schrittzahl m / Schritt θ/m</span><span class="metric-value">${mCount} / ${fmt(h, 3)}</span></div>
          <div class="metric-row"><span class="metric-label">Radiusüberschuss r_m − 1</span><span class="metric-value">${fmt(Math.hypot(vx, vy) - 1, 4)}</span></div>
          <div class="metric-row"><span class="metric-label">Abweichung zu R_θ x₀</span><span class="metric-value">${fmt(err, 4)}</span></div>
        `;
      }
      const n = this.getAxisN(s);
      const mCount = Math.min(24, Math.max(1, Math.round(s.mSteps)));
      const rawV = Math.abs(n[0]) < 0.7 ? [1, 0, 0.2] : [0, 1, 0.2];
      const v0 = vecScale(rawV, 1 / Math.hypot(rawV[0], rawV[1], rawV[2]));
      const end = this.trotterPoints(s, v0, mCount)[mCount];
      const ex = rotVec3(n, s.theta, v0);
      const err = Math.hypot(end[0] - ex[0], end[1] - ex[1], end[2] - ex[2]);
      return `
        <div class="formula-line">Gl.(2): R_{θ/m}(n) = R_{n₁θ/m}(e₁) R_{n₂θ/m}(e₂) R_{n₃θ/m}(e₃) + O((θ/m)²)</div>
        <div class="metric-row"><span class="metric-label">Drehachse n</span><span class="metric-value">(${fmt(n[0], 2)}, ${fmt(n[1], 2)}, ${fmt(n[2], 2)})ᵀ</span></div>
        <div class="metric-row"><span class="metric-label">Gl.(2)-Abweichung (m=${mCount})</span><span class="metric-value">${fmt(err, 4)}</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle (Blatt)</span><span class="metric-value">[τ_i, τ_j] = ε_ijk τ_k,  ∑τ_i² = −2·1</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b4"
        ? `<p><strong>Generator der 2D-Drehung (B4):</strong> Jeder Einzelschritt addiert <code>(θ/m)σ̃ x</code> senkrecht zu <code>x</code> (Tangente!), schiebt das Polygon dadurch leicht nach außen (<code>r_m &gt; 1</code>), fällt aber im Limes <code>m → ∞</code> exakt auf den Einheitskreis zurück.</p>`
        : `<p><strong>Hausaufgabe 4 (SO(3)):</strong> Da 3D-Rotationen um verschiedene Achsen <em>nicht kommutieren</em>, weicht ein einziger Teilschritt <code>m = 1</code> sichtbar vom grünen Kreis ab. Für große <code>m</code> verschwinden die <code>O((θ/m)²)</code>-Kommutatorfehler! (Matrizen <code>τ₁, τ₂, τ₃</code> werden bewusst nicht gespoilert.)</p>`
  };

  global.Blatt09Series = [ModEulerB1H1, ModTaylorB2H2, ModMatrixExpB3H3, ModLieRotB4H4];
})(window);
