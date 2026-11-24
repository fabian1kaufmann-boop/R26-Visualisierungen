(function (global) {
  "use strict";

  const { Scene3D, scalarColor, vecAdd, vecScale } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function fmtVec(v, d = 2) {
    return `(${v.map((x) => fmt(x, d)).join(", ")})ᵀ`;
  }

  // =========================================================================
  // 1. B1 & H1: Linienintegral, Potential & Wegunabhängigkeit
  // =========================================================================
  const ModLineIntegral = {
    id: "b1_h1_line_integral",
    navGroup: "Vektorfelder & Linienintegrale",
    code: "B1 / H1",
    badge: (s) => (s.mode === "b1" ? "Beispielaufgabe 1" : "Hausaufgabe 1"),
    badgeClass: (s) => (s.mode === "b1" ? "" : "hw"),
    title: "Linienintegral, Potential & Wegunabhängigkeit",
    subtitle: "Vektorfeld entlang eines Weges γ von 0 nach b und Veranschaulichung der Wegverformung.",
    layout: "split",
    defaults: {
      mode: "b1",
      pathType: "line",
      bow: 0.45,
      tPos: 0.55,
      bScale: Math.sqrt(Math.log(2))
    },
    presets: (s) =>
      s.mode === "b1"
        ? [
            { label: "Gerade γ₁", patch: { pathType: "line", tPos: 0.55 } },
            { label: "Gebogener Weg", patch: { pathType: "arc", bow: 0.65, tPos: 0.55 } },
            { label: "Achsenparallel (Stufen)", patch: { pathType: "steps", tPos: 0.55 } }
          ]
        : [
            { label: "Kontrolle b = √(ln 2)", patch: { bScale: Math.sqrt(Math.log(2)), tPos: 0.55 } },
            { label: "b = 1.0", patch: { bScale: 1.0, tPos: 0.55 } }
          ],
    panels: [
      { id: "c3d", type: "3d", title: "3D-Vektorfeld u(r) & Integrationsweg γ", caption: "Ziehen zum Drehen. Grün: Tangente ṙ(t) | Rot: Feldvektor u(r(t))." },
      { id: "c2d", type: "2d", title: "Integrand entlang t ∈ [0, 1]", caption: "Bei B1 bleibt die Fläche ∫₀¹ ṙ·u dt für alle Wege gleich 2. Bei H1 siehst du die Feldkomponenten u_x, u_y, u_z." }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          options: [
            { v: "b1", t: "B1 (mit Lösung)" },
            { v: "h1", t: "H1 (Hausaufgabe)" }
          ]
        }
      ];
      if (s.mode === "b1") {
        list.push({
          type: "seg",
          key: "pathType",
          label: "Weg γ von 0 nach (1,1,1)ᵀ",
          options: [
            { v: "line", t: "Gerade γ₁" },
            { v: "arc", t: "Bogen" },
            { v: "steps", t: "Stufen" }
          ]
        });
        if (s.pathType === "arc") {
          list.push({ type: "range", key: "bow", label: "Weg-Verformung α", min: -1.1, max: 1.1, step: 0.05 });
        }
      } else {
        list.push({ type: "range", key: "bScale", label: "Parameter b (Ziel b(1,2,1)ᵀ)", min: 0.25, max: 1.2, step: 0.02 });
      }
      list.push({ type: "range", key: "tPos", label: "Kurvenparameter t ∈ [0, 1]", min: 0.04, max: 0.96, step: 0.02 });
      return list;
    },
    evalPath(s, t) {
      if (s.mode === "h1") {
        const b = s.bScale;
        const r = [b * t, 2 * b * t, b * t];
        const dr = [b, 2 * b, b];
        const u = [
          r[0] * Math.exp(r[1] * r[2]),
          r[1] * Math.exp(r[0] * r[2]),
          r[2] * Math.exp(r[0] * r[1])
        ];
        return { r, dr, u };
      }
      let r, dr;
      if (s.pathType === "line") {
        r = [t, t, t];
        dr = [1, 1, 1];
      } else if (s.pathType === "arc") {
        const a = s.bow;
        r = [t + a * t * (1 - t), t - a * t * (1 - t), t * t];
        dr = [1 + a * (1 - 2 * t), 1 - a * (1 - 2 * t), 2 * t];
      } else {
        if (t <= 1 / 3) {
          r = [3 * t, 0, 0];
          dr = [3, 0, 0];
        } else if (t <= 2 / 3) {
          r = [1, 3 * t - 1, 0];
          dr = [0, 3, 0];
        } else {
          r = [1, 1, 3 * t - 2];
          dr = [0, 0, 3];
        }
      }
      const [x, y, z] = r;
      const u = [2 * x * y + z * z * z, x * x, 3 * x * z * z];
      return { r, dr, u };
    },
    integrateB1(s) {
      const N = 240;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N;
        const ev = this.evalPath(s, t);
        sum += (ev.dr[0] * ev.u[0] + ev.dr[1] * ev.u[1] + ev.dr[2] * ev.u[2]) / N;
      }
      return sum;
    },
    render(canvases, s, state) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 105, target: [0.5, 0.5, 0.5] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s);
      }
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { keepAspect: false });
      }
      this.render3D(state.sc3d, s);
      this.render2D(state.p2d, s);
    },
    render3D(sc, s) {
      sc.clear();
      const isH1 = s.mode === "h1";
      const endPt = isH1 ? [s.bScale, 2 * s.bScale, s.bScale] : [1, 1, 1];
      sc.target = [endPt[0] * 0.5, endPt[1] * 0.5, endPt[2] * 0.5];
      const maxE = Math.max(1.2, endPt[1]);
      sc.baseScale = Math.min(115, 130 / maxE);
      sc.addAxes(maxE * 1.15, ["x", "y", "z"]);

      // Sample 3D vector field grid
      const ptsGrid = isH1 ? [0.15, 0.55, 0.95] : [0.15, 0.55, 0.95];
      for (const gx of ptsGrid) {
        for (const gy of ptsGrid) {
          for (const gz of [0.2, 0.8]) {
            const p = isH1 ? [gx * s.bScale, gy * 2 * s.bScale, gz * s.bScale] : [gx, gy, gz];
            const u = isH1
              ? [p[0] * Math.exp(p[1] * p[2]), p[1] * Math.exp(p[0] * p[2]), p[2] * Math.exp(p[0] * p[1])]
              : [2 * p[0] * p[1] + p[2] ** 3, p[0] ** 2, 3 * p[0] * p[2] ** 2];
            const mag = Math.hypot(u[0], u[1], u[2]);
            if (mag < 1e-4) continue;
            const len = Math.min(0.24, 0.06 * mag);
            sc.addArrow(p, vecAdd(p, vecScale(u, len / mag)), {
              color: "rgba(37, 99, 235, 0.45)",
              lineWidth: 1.2,
              headSize: 5
            });
          }
        }
      }

      // Curve polyline
      const N = 60;
      let prev = this.evalPath(s, 0).r;
      for (let i = 1; i <= N; i++) {
        const cur = this.evalPath(s, i / N).r;
        sc.addLine(prev, cur, { color: "#0f172a", lineWidth: 2.6, zBias: 0.04 });
        prev = cur;
      }

      const cur = this.evalPath(s, s.tPos);
      const tLen = Math.hypot(cur.dr[0], cur.dr[1], cur.dr[2]) || 1;
      const uLen = Math.hypot(cur.u[0], cur.u[1], cur.u[2]) || 1;
      sc.addArrow(cur.r, vecAdd(cur.r, vecScale(cur.dr, 0.35 / tLen)), { color: "#059669", lineWidth: 2.6, label: "ṙ(t)" });
      sc.addArrow(cur.r, vecAdd(cur.r, vecScale(cur.u, Math.min(0.42, 0.14 * uLen) / uLen)), { color: "#dc2626", lineWidth: 2.6, label: "u(r)" });

      sc.addPoint([0, 0, 0], { color: "#2563eb", label: "0" });
      sc.addPoint(endPt, { color: "#059669", label: "b" });
      sc.addPoint(cur.r, { color: "#dc2626", radius: 5.2, label: "r(t)" });
      sc.render();
    },
    render2D(p2d, s) {
      if (s.mode === "b1") {
        const N = 160;
        const vals = [];
        let yMax = 4.0, yMin = -0.5;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const ev = this.evalPath(s, t);
          const d = ev.dr[0] * ev.u[0] + ev.dr[1] * ev.u[1] + ev.dr[2] * ev.u[2];
          vals.push([t, d]);
          if (d > yMax) yMax = d * 1.1;
          if (d < yMin) yMin = d * 1.15;
        }
        p2d.setBounds(-0.08, 1.08, yMin, Math.max(4.5, yMax));
        const m = p2d.begin();
        p2d.drawGridAndAxes(m, { xStep: 0.25, yStep: 1, xLabel: "t", yLabel: "ṙ·u" });

        const { ctx, ox, oy, plotW, plotH } = m;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, plotW, plotH);
        ctx.clip();

        ctx.beginPath();
        const [sx0, sy0] = p2d.toPx(0, 0, m);
        ctx.moveTo(sx0, sy0);
        for (const [t, d] of vals) {
          const [px, py] = p2d.toPx(t, d, m);
          ctx.lineTo(px, py);
        }
        const [sx1, sy1] = p2d.toPx(1, 0, m);
        ctx.lineTo(sx1, sy1);
        ctx.closePath();
        ctx.fillStyle = "rgba(16, 185, 129, 0.24)";
        ctx.fill();

        ctx.beginPath();
        vals.forEach(([t, d], idx) => {
          const [px, py] = p2d.toPx(t, d, m);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = "#047857";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();

        const cur = this.evalPath(s, s.tPos);
        const curDot = cur.dr[0] * cur.u[0] + cur.dr[1] * cur.u[1] + cur.dr[2] * cur.u[2];
        p2d.drawPoint(m, [s.tPos, curDot], { color: "#dc2626", label: `ṙ·u = ${fmt(curDot, 2)}` });
      } else {
        // H1: plot only the 3 components u_x, u_y, u_z along t (NO integral value / dot product!)
        const N = 120;
        let maxU = 2.0;
        const ptsX = [], ptsY = [], ptsZ = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const { u } = this.evalPath(s, t);
          ptsX.push([t, u[0]]);
          ptsY.push([t, u[1]]);
          ptsZ.push([t, u[2]]);
          maxU = Math.max(maxU, u[0], u[1], u[2]);
        }
        p2d.setBounds(-0.08, 1.08, -0.3, Math.min(18, maxU * 1.15));
        const m = p2d.begin();
        const yStep = maxU > 8 ? 2 : 1;
        p2d.drawGridAndAxes(m, { xStep: 0.25, yStep, xLabel: "t", yLabel: "u_i(r(t))" });
        p2d.drawPolyline(m, ptsX, { color: "#dc2626", lineWidth: 2.1 });
        p2d.drawPolyline(m, ptsY, { color: "#059669", lineWidth: 2.1 });
        p2d.drawPolyline(m, ptsZ, { color: "#2563eb", lineWidth: 2.1 });

        const curU = this.evalPath(s, s.tPos).u;
        p2d.drawPoint(m, [s.tPos, curU[0]], { color: "#dc2626", radius: 4, label: "u_x" });
        p2d.drawPoint(m, [s.tPos, curU[1]], { color: "#059669", radius: 4, label: "u_y" });
        p2d.drawPoint(m, [s.tPos, curU[2]], { color: "#2563eb", radius: 4, label: "u_z" });
      }
    },
    readout(s) {
      const cur = this.evalPath(s, s.tPos);
      if (s.mode === "h1") {
        return `
          <div class="formula-line">u(r) = (x e^(yz), y e^(xz), z e^(xy))ᵀ</div>
          <div class="formula-line">Weg γ: 0 → b = b(1, 2, 1)ᵀ  (b = ${fmt(s.bScale, 3)})</div>
          <div class="metric-row"><span class="metric-label">r(t) bei t=${fmt(s.tPos, 2)}</span><span class="metric-value">${fmtVec(cur.r, 2)}</span></div>
          <div class="metric-row"><span class="metric-label">u(r(t))</span><span class="metric-value">${fmtVec(cur.u, 2)}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle: b² = ln 2</span><span class="metric-value">W[γ] = 7/2</span></div>
        `;
      }
      const dot = cur.dr[0] * cur.u[0] + cur.dr[1] * cur.u[1] + cur.dr[2] * cur.u[2];
      const numInt = this.integrateB1(s);
      return `
        <div class="formula-line">∇ × u = 0 auf ℝ³  ⇒  u = ∇φ mit φ(r) = x²y + xz³</div>
        <div class="formula-line">I₁ = φ(1,1,1) − φ(0,0,0) = 2</div>
        <div class="metric-row"><span class="metric-label">Punkt r(t)</span><span class="metric-value">${fmtVec(cur.r, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">ṙ(t) · u(r(t))</span><span class="metric-value">${fmt(dot, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">Num. Integral ∫₀¹ ṙ·u dt</span><span class="metric-value">${fmt(numInt, 4)}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b1"
        ? `<p><strong>Wegunabhängigkeit (B1):</strong> Verforme den Weg zwischen <code>Gerade</code>, <code>Bogen</code> (mit α) und <code>Stufen</code>! Obwohl sich der Verlauf von <code>ṙ(t)·u</code> stark ändert, bleibt die grüne Fläche darunter exakt <strong>2</strong>.</p>`
        : `<p><strong>Hausaufgabe 1:</strong> Betrachte die drei Komponenten <code>u_x, u_y, u_z</code> entlang der Geraden von <code>0</code> nach <code>b(1,2,1)ᵀ</code>. Überlege dir selbst durch Testen von <code>∂_i u_j − ∂_j u_i</code>, ob <code>W[γ]</code> vom Weg abhängt.</p>`
  };

  // =========================================================================
  // 2. B2/B3 & H2/H3: Divergenz (Flussbox) & Rotation (Schaufelrad)
  // =========================================================================
  const ModDivCurl = {
    id: "b2_b3_div_curl",
    navGroup: "Divergenz & Rotation",
    code: "B2/B3 & H2/H3",
    badge: (s) => (s.mode === "h2b" ? "Hausaufgabe 2b & 3b" : "Beispielaufgaben 2 & 3"),
    badgeClass: (s) => (s.mode === "h2b" ? "hw" : ""),
    title: "Divergenz (Flussbox) & Rotation (Schaufelrad)",
    subtitle: "Wie aus parallelen Vektoren u = a·f(r) oder (a·r)b Quellen/Senken und Scher-Wirbel entstehen.",
    layout: "split",
    defaults: {
      mode: "b2b",
      fnType: "r",
      op: "curl",
      aDeg: 0,
      bDeg: 90,
      polyWhich: "div_b2a",
      px: 1.0,
      py: 1.0,
      pz: 1.0
    },
    presets: (s) => {
      if (s.mode === "b2b") {
        return [
          { label: "B2(b) Divergenz", patch: { op: "div", aDeg: 0, px: 1.2, py: 0.4 } },
          { label: "B3(b) Rotation (Scherung)", patch: { op: "curl", aDeg: 0, px: 0.3, py: 1.2 } }
        ];
      }
      if (s.mode === "b2a") {
        return [
          { label: "B2(a) Kontrolle (1,1,1)ᵀ", patch: { polyWhich: "div_b2a", px: 1, py: 1, pz: 1 } },
          { label: "B3(a) Kontrolle (3,2,1)ᵀ", patch: { polyWhich: "curl_b3a", px: 3, py: 2, pz: 1 } }
        ];
      }
      return [
        { label: "a ∥ b (0°, 0°)", patch: { aDeg: 0, bDeg: 0 } },
        { label: "a ⊥ b (0°, 90°)", patch: { aDeg: 0, bDeg: 90 } }
      ];
    },
    panels: [
      { id: "c3d", type: "3d", title: "3D-Vektorfeld & Testpunkt r₀", caption: "Ziehen zum Drehen." },
      { id: "c2d", type: "2d", title: "xy-Schnitt (Klicken verschiebt Testpunkt r₀)", caption: "Bei B2b/B3b zeigt die Box den Netto-Fluss bzw. das Schaufelrad die lokale Drehung." }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Feldtyp",
          options: [
            { v: "b2b", t: "B2b/3b: a·f(r)" },
            { v: "b2a", t: "B2a/3a: Polynome" },
            { v: "h2b", t: "H2b/3b: (a·r)b" }
          ]
        }
      ];
      if (s.mode === "b2b") {
        list.push({
          type: "seg",
          key: "op",
          label: "Geometrisches Werkzeug",
          options: [{ v: "div", t: "Flussbox (∇·u)" }, { v: "curl", t: "Schaufelrad (∇×u)" }]
        });
        list.push({
          type: "seg",
          key: "fnType",
          label: "Radiale Funktion f(r)",
          options: [{ v: "r", t: "f(r) = r" }, { v: "r2", t: "f(r) = r²" }, { v: "gauss", t: "exp(−r²/2)" }]
        });
        list.push({ type: "range", key: "aDeg", label: "Richtung von a (°)", min: 0, max: 360, step: 5 });
      } else if (s.mode === "b2a") {
        list.push({
          type: "seg",
          key: "polyWhich",
          label: "Beispiel",
          options: [{ v: "div_b2a", t: "B2(a) Divergenz" }, { v: "curl_b3a", t: "B3(a) Rotation" }]
        });
        list.push({ type: "range", key: "pz", label: "Ebene z₀", min: 0.2, max: 2.5, step: 0.1 });
      } else {
        list.push({ type: "range", key: "aDeg", label: "Richtung von a (°)", min: 0, max: 360, step: 5 });
        list.push({ type: "range", key: "bDeg", label: "Richtung von b (°)", min: 0, max: 360, step: 5 });
      }
      list.push({ type: "range", key: "px", label: "Testpunkt x₀", min: -2.0, max: 3.2, step: 0.1 });
      list.push({ type: "range", key: "py", label: "Testpunkt y₀", min: -2.0, max: 2.5, step: 0.1 });
      return list;
    },
    evalB2B(s, x, y) {
      const r = Math.hypot(x, y);
      let f, fp;
      if (s.fnType === "r") {
        f = r;
        fp = 1;
      } else if (s.fnType === "r2") {
        f = r * r;
        fp = 2 * r;
      } else {
        f = Math.exp(-0.5 * r * r);
        fp = -r * f;
      }
      const ang = (s.aDeg * Math.PI) / 180;
      const ax = Math.cos(ang), ay = Math.sin(ang);
      const u = [ax * f, ay * f, 0];
      const rr = Math.max(1e-4, r);
      const div = ((x * ax + y * ay) / rr) * fp;
      const curlZ = ((x * ay - y * ax) / rr) * fp;
      return { u, div, curlZ, ax, ay };
    },
    evalPoly(s, x, y, z) {
      if (s.polyWhich === "div_b2a") {
        return {
          u: [x * y * z, y * y, z * z * z],
          div: y * z + 2 * y + 3 * z * z
        };
      }
      return {
        u: [x * y * z, y * y, z * z],
        curl: [0, x * y, -x * z]
      };
    },
    evalH2B(s, x, y) {
      const aA = (s.aDeg * Math.PI) / 180;
      const aB = (s.bDeg * Math.PI) / 180;
      const ax = Math.cos(aA), ay = Math.sin(aA);
      const bx = Math.cos(aB), by = Math.sin(aB);
      const sDot = ax * x + ay * y;
      return { ax, ay, bx, by, sDot, u: [sDot * bx, sDot * by, 0] };
    },
    render(canvases, s, state, syncUI) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.48, baseScale: 72, target: [0, 0, 0] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s);
      }
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { xMin: -2.2, xMax: 2.2, yMin: -2.2, yMax: 2.2 });
        state.p2d.attachProbe((wx, wy) => {
          const limMax = s.mode === "b2a" ? 3.2 : 2.0;
          s.px = Number(Math.max(-2.0, Math.min(limMax, wx)).toFixed(2));
          s.py = Number(Math.max(-2.0, Math.min(2.4, wy)).toFixed(2));
          syncUI();
        });
      }
      this.render3D(state.sc3d, s);
      this.render2D(state.p2d, s);
    },
    render3D(sc, s) {
      sc.clear();
      if (s.mode === "b2a") {
        sc.target = [1.2, 1.0, s.pz * 0.8];
        sc.baseScale = 58;
        sc.addAxes(3.2, ["x", "y", "z"]);
        for (const gx of [0.5, 1.5, 2.5]) {
          for (const gy of [0.5, 1.5]) {
            const p = [gx, gy, s.pz];
            const u = this.evalPoly(s, gx, gy, s.pz).u;
            const mag = Math.hypot(u[0], u[1], u[2]) || 1;
            sc.addArrow(p, vecAdd(p, vecScale(u, Math.min(0.45, 0.08 * mag) / mag)), {
              color: "rgba(37, 99, 235, 0.65)",
              lineWidth: 1.5,
              headSize: 6
            });
          }
        }
        const u0 = this.evalPoly(s, s.px, s.py, s.pz).u;
        const m0 = Math.hypot(u0[0], u0[1], u0[2]) || 1;
        sc.addArrow([s.px, s.py, s.pz], vecAdd([s.px, s.py, s.pz], vecScale(u0, 0.55 / m0)), { color: "#dc2626", label: "u(r₀)" });
        sc.addPoint([s.px, s.py, s.pz], { color: "#0f172a", label: "r₀" });
      } else {
        sc.target = [0, 0, 0];
        sc.baseScale = 78;
        sc.addAxes(2.1, ["x", "y", "z"]);
        for (let gx = -1.6; gx <= 1.61; gx += 0.8) {
          for (let gy = -1.6; gy <= 1.61; gy += 0.8) {
            for (const gz of [-0.6, 0.6]) {
              const p = [gx, gy, gz];
              const u = s.mode === "b2b" ? this.evalB2B(s, gx, gy).u : this.evalH2B(s, gx, gy).u;
              const mag = Math.hypot(u[0], u[1]);
              if (mag < 0.02) continue;
              const len = Math.min(0.42, 0.22 * mag);
              sc.addArrow(p, vecAdd(p, [(u[0] / mag) * len, (u[1] / mag) * len, 0]), {
                color: "rgba(37, 99, 235, 0.55)",
                lineWidth: 1.3,
                headSize: 5.5
              });
            }
          }
        }
        if (s.mode === "h2b") {
          const ev = this.evalH2B(s, 0, 0);
          sc.addArrow([0, 0, 0], [ev.ax * 0.9, ev.ay * 0.9, 0], { color: "#d97706", lineWidth: 2.5, label: "a" });
          sc.addArrow([0, 0, 0], [ev.bx * 0.9, ev.by * 0.9, 0], { color: "#059669", lineWidth: 2.5, label: "b" });
        } else {
          const ev = this.evalB2B(s, s.px, s.py);
          sc.addArrow([0, 0, 0], [ev.ax * 0.9, ev.ay * 0.9, 0], { color: "#d97706", lineWidth: 2.5, label: "a" });
        }
        sc.addPoint([s.px, s.py, 0], { color: "#dc2626", label: "r₀" });
      }
      sc.render();
    },
    render2D(p2d, s) {
      if (s.mode === "b2a") {
        p2d.setBounds(-0.4, 3.6, -0.4, 2.8);
        const m = p2d.begin();
        if (s.polyWhich === "div_b2a") {
          p2d.drawScalarField(m, (x, y) => this.evalPoly(s, x, y, s.pz).div, 0, 10, 64, 64);
        } else {
          p2d.drawScalarField(m, (x, y) => Math.hypot(x * y, x * s.pz), 0, 7, 64, 64);
        }
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
        p2d.drawVectorField(m, (x, y) => {
          const u = this.evalPoly(s, x, y, s.pz).u;
          return [u[0], u[1]];
        }, 10, 10, { scale: 0.08, maxArrow: 0.25 });
        p2d.drawPoint(m, [s.px, s.py], { color: "#dc2626", label: `r₀=(${fmt(s.px, 1)}, ${fmt(s.py, 1)}, ${fmt(s.pz, 1)})` });
        return;
      }

      p2d.setBounds(-2.2, 2.2, -2.2, 2.2);
      const m = p2d.begin();

      if (s.mode === "b2b") {
        p2d.drawScalarField(
          m,
          (x, y) => {
            const ev = this.evalB2B(s, x, y);
            return s.op === "div" ? ev.div : ev.curlZ;
          },
          -2.5,
          2.5,
          72,
          72
        );
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
        p2d.drawVectorField(m, (x, y) => this.evalB2B(s, x, y).u, 11, 11, { scale: 0.16, maxArrow: 0.26 });

        // Draw Gauss flux box OR paddlewheel at probe (px, py)
        const ev0 = this.evalB2B(s, s.px, s.py);
        if (s.op === "div") {
          const d = 0.28;
          p2d.drawPolyline(
            m,
            [
              [s.px - d, s.py - d],
              [s.px + d, s.py - d],
              [s.px + d, s.py + d],
              [s.px - d, s.py + d]
            ],
            {
              closed: true,
              color: ev0.div >= 0 ? "#dc2626" : "#2563eb",
              fill: ev0.div >= 0 ? "rgba(220,38,38,0.16)" : "rgba(37,99,235,0.16)",
              lineWidth: 2.2
            }
          );
          p2d.drawPoint(m, [s.px, s.py], { color: "#0f172a", label: `∇·u=${fmt(ev0.div, 2)}` });
        } else {
          // Paddlewheel blades + circular rotation arrow
          const { ctx } = m;
          const [cx, cy] = p2d.toPx(s.px, s.py, m);
          const rad = 18;
          ctx.save();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          for (let k = 0; k < 4; k++) {
            const th = (k * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(cx - rad * Math.cos(th), cy - rad * Math.sin(th));
            ctx.lineTo(cx + rad * Math.cos(th), cy + rad * Math.sin(th));
            ctx.stroke();
          }
          if (Math.abs(ev0.curlZ) > 0.05) {
            ctx.beginPath();
            ctx.arc(cx, cy, rad + 6, 0.2, Math.PI * 1.45);
            ctx.strokeStyle = ev0.curlZ > 0 ? "#059669" : "#dc2626";
            ctx.lineWidth = 2.4;
            ctx.stroke();
          }
          ctx.restore();
          p2d.drawPoint(m, [s.px, s.py], { color: "#dc2626", label: `(∇×u)_z=${fmt(ev0.curlZ, 2)}`, offset: [24, -10] });
        }
      } else {
        // H2b / H3b: NO div/curl heatmap or paddlewheel! Only constant vectors a, b and amplitude planes a·r = const
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
        const ev0 = this.evalH2B(s, s.px, s.py);
        // Lines a·r = c
        for (const cVal of [-1.5, -0.75, 0, 0.75, 1.5]) {
          const tx = -ev0.ay, ty = ev0.ax;
          const pA = [cVal * ev0.ax - 4 * tx, cVal * ev0.ay - 4 * ty];
          const pB = [cVal * ev0.ax + 4 * tx, cVal * ev0.ay + 4 * ty];
          p2d.drawPolyline(m, [pA, pB], {
            color: cVal === 0 ? "#64748b" : "rgba(100,116,139,0.45)",
            dash: [4, 4],
            lineWidth: cVal === 0 ? 1.8 : 1.0
          });
        }
        p2d.drawVectorField(m, (x, y) => this.evalH2B(s, x, y).u, 11, 11, { scale: 0.14, maxArrow: 0.28 });
        p2d.drawArrow(m, [0, 0], [ev0.ax * 0.9, ev0.ay * 0.9], { color: "#d97706", lineWidth: 2.5, label: "a" });
        p2d.drawArrow(m, [0, 0], [ev0.bx * 0.9, ev0.by * 0.9], { color: "#059669", lineWidth: 2.5, label: "b" });
        p2d.drawPoint(m, [s.px, s.py], { color: "#dc2626", label: `r₀` });
      }
    },
    readout(s) {
      if (s.mode === "h2b") {
        const ev = this.evalH2B(s, s.px, s.py);
        return `
          <div class="formula-line">u(r) = (a · r) b   (a, b ∈ ℝ³ konstant)</div>
          <div class="metric-row"><span class="metric-label">a (Einheitsvektor)</span><span class="metric-value">(${fmt(ev.ax, 2)}, ${fmt(ev.ay, 2)}, 0)ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">b (Einheitsvektor)</span><span class="metric-value">(${fmt(ev.bx, 2)}, ${fmt(ev.by, 2)}, 0)ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">u(r₀) bei (${fmt(s.px, 1)}, ${fmt(s.py, 1)}, 0)</span><span class="metric-value">(${fmt(ev.u[0], 2)}, ${fmt(ev.u[1], 2)}, 0)ᵀ</span></div>
        `;
      }
      if (s.mode === "b2a") {
        const res = this.evalPoly(s, s.px, s.py, s.pz);
        if (s.polyWhich === "div_b2a") {
          return `
            <div class="formula-line">∇ · (xyz, y², z³)ᵀ = yz + 2y + 3z²</div>
            <div class="metric-row"><span class="metric-label">Punkt r₀</span><span class="metric-value">(${fmt(s.px, 1)}, ${fmt(s.py, 1)}, ${fmt(s.pz, 1)})ᵀ</span></div>
            <div class="metric-row"><span class="metric-label">∇ · u(r₀)</span><span class="metric-value">${fmt(res.div, 3)}</span></div>
          `;
        }
        return `
          <div class="formula-line">∇ × (xyz, y², z²)ᵀ = (0, xy, −xz)ᵀ</div>
          <div class="metric-row"><span class="metric-label">Punkt r₀</span><span class="metric-value">(${fmt(s.px, 1)}, ${fmt(s.py, 1)}, ${fmt(s.pz, 1)})ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">∇ × u(r₀)</span><span class="metric-value">${fmtVec(res.curl, 2)}</span></div>
        `;
      }
      const ev = this.evalB2B(s, s.px, s.py);
      return `
        <div class="formula-line">∇ · [a f(r)] = (r·a / r) f'(r)   (B2b)</div>
        <div class="formula-line">∇ × [a f(r)] = (r×a / r) f'(r)   (B3b)</div>
        <div class="metric-row"><span class="metric-label">∇ · u(r₀) (Flussbox)</span><span class="metric-value">${fmt(ev.div, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">(∇ × u)_z (Schaufelrad)</span><span class="metric-value">${fmt(ev.curlZ, 3)}</span></div>
      `;
    },
    insight: (s) => {
      if (s.mode === "h2b") {
        return `<p><strong>Hausaufgabe 2(b) &amp; 3(b):</strong> Alle Feldvektoren zeigen parallel zu <code>b</code>, aber ihre Stärke und ihr Vorzeichen ändern sich senkrecht zu den gestrichelten Ebenen <code>a·r = const</code>.</p><p>Vergleiche <code>a ∥ b</code> und <code>a ⊥ b</code>: Wann fließt mehr Feld aus einer kleinen Box heraus (Divergenz), und wann entsteht seitliche Scherung für ein Schaufelrad (Rotation)?</p>`;
      }
      if (s.mode === "b2a") {
        return `<p>Klicke die Kontrollergebnisse <code>(1,1,1)ᵀ</code> (B2a: <code>∇·u = 6</code>) und <code>(3,2,1)ᵀ</code> (B3a: <code>∇×u = (0, 6, −3)ᵀ</code>) an und beobachte die räumliche Änderung der Komponenten.</p>`;
      }
      return `<p><strong>Warum hat ein paralleles Feld Rotation?</strong> Obwohl alle Pfeile von <code>a·f(r)</code> in Richtung <code>a</code> zeigen, wächst bzw. schrumpft ihre Länge quer zu <code>a</code>! Diese Scherung dreht das Schaufelrad um die Achse <code>r × a</code>.</p>`;
    }
  };

  // =========================================================================
  // 3. B4 & B5: Rotation eines Gradientenfelds & Nabla-Felder
  // =========================================================================
  const ModNablaB4B5 = {
    id: "b4_b5_nabla",
    navGroup: "Divergenz & Rotation",
    code: "B4 / B5",
    badge: "Beispielaufgaben 4 & 5",
    badgeClass: "",
    title: "Rotation eines Gradientenfelds & Nabla-Identitäten",
    subtitle: "∇ × (∇f) = 0 auf einer Potentiallandschaft sowie Punktcheck für alle Ausdrücke aus B5(a, c).",
    layout: "split",
    defaults: { mode: "b4", lx: 0.7, ly: 0.4, px: 1, py: 1, pz: 1 },
    presets: (s) =>
      s.mode === "b4"
        ? [{ label: "Schleife bei (0.7, 0.4)", patch: { lx: 0.7, ly: 0.4 } }]
        : [
            { label: "B5(a) Punkt (1, 1, 1)ᵀ", patch: { px: 1, py: 1, pz: 1 } },
            { label: "B5(c) Punkt (1, −1, 1)ᵀ", patch: { px: 1, py: -1, pz: 1 } }
          ],
    panels: [
      { id: "c3d", type: "3d", title: "3D-Skalarfeld f(x, y)", caption: "Ziehen zum Drehen." },
      { id: "c2d", type: "2d", title: "Konturlinien & ∇f (Klicken verschiebt Testschleife / Punkt)", caption: "Im Gradientenfeld verschwindet die Zirkulation ∮ dr · ∇f = 0 überall." }
    ],
    controls(s) {
      const list = [
        { type: "seg", key: "mode", label: "Ansicht", options: [{ v: "b4", t: "B4: ∇×(∇f) = 0" }, { v: "b5", t: "B5: Felder-Check" }] }
      ];
      if (s.mode === "b4") {
        list.push({ type: "range", key: "lx", label: "Schleifen-Zentrum x", min: -1.4, max: 1.4, step: 0.05 });
        list.push({ type: "range", key: "ly", label: "Schleifen-Zentrum y", min: -1.4, max: 1.4, step: 0.05 });
      } else {
        list.push({ type: "range", key: "px", label: "x", min: -1.5, max: 1.8, step: 0.1 });
        list.push({ type: "range", key: "py", label: "y", min: -1.5, max: 1.8, step: 0.1 });
        list.push({ type: "range", key: "pz", label: "z (≠ 0)", min: 0.4, max: 2.0, step: 0.1 });
      }
      return list;
    },
    fHill(x, y) {
      return Math.exp(-0.45 * (x * x + y * y)) + 0.25 * x * y;
    },
    gradHill(x, y) {
      const e = Math.exp(-0.45 * (x * x + y * y));
      return [-0.9 * x * e + 0.25 * y, -0.9 * y * e + 0.25 * x];
    },
    render(canvases, s, state, syncUI) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.48, baseScale: 72, target: [0, 0, 0.5] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s);
      }
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { xMin: -2.1, xMax: 2.1, yMin: -2.1, yMax: 2.1 });
        state.p2d.attachProbe((wx, wy) => {
          if (s.mode === "b4") {
            s.lx = Number(Math.max(-1.4, Math.min(1.4, wx)).toFixed(2));
            s.ly = Number(Math.max(-1.4, Math.min(1.4, wy)).toFixed(2));
          } else {
            s.px = Number(Math.max(-1.5, Math.min(1.8, wx)).toFixed(2));
            s.py = Number(Math.max(-1.5, Math.min(1.8, wy)).toFixed(2));
          }
          syncUI();
        });
      }
      this.render3D(state.sc3d, s);
      this.render2D(state.p2d, s);
    },
    render3D(sc, s) {
      sc.clear();
      sc.addAxes(2.1, ["x", "y", "f"]);
      if (s.mode === "b4") {
        sc.addParametricSurface(-1.9, 1.9, 26, -1.9, 1.9, 26, (x, y) => {
          const z = this.fHill(x, y);
          return { p: [x, y, z], color: scalarColor((z + 0.4) / 1.6) };
        }, { alpha: 0.85 });
        const N = 36;
        const rad = 0.6;
        for (let i = 0; i < N; i++) {
          const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2;
          const x0 = s.lx + rad * Math.cos(t0), y0 = s.ly + rad * Math.sin(t0);
          const x1 = s.lx + rad * Math.cos(t1), y1 = s.ly + rad * Math.sin(t1);
          sc.addLine([x0, y0, this.fHill(x0, y0) + 0.03], [x1, y1, this.fHill(x1, y1) + 0.03], { color: "#059669", lineWidth: 2.8, zBias: 0.06 });
        }
      } else {
        sc.addParametricSurface(-1.7, 1.7, 26, -1.7, 1.7, 26, (x, y) => {
          const z = s.pz * Math.exp(-x * x);
          return { p: [x, y, z], color: scalarColor(z / Math.max(0.5, s.pz)) };
        }, { alpha: 0.84 });
        sc.addPoint([s.px, s.py, s.pz * Math.exp(-s.px * s.px) + 0.03], { color: "#dc2626", label: "r₀" });
      }
      sc.render();
    },
    render2D(p2d, s) {
      p2d.setBounds(-2.0, 2.0, -2.0, 2.0);
      const m = p2d.begin();
      if (s.mode === "b4") {
        p2d.drawScalarField(m, (x, y) => this.fHill(x, y), -0.4, 1.2, 72, 72);
        p2d.drawContours(m, (x, y) => this.fHill(x, y), [-0.2, 0.0, 0.2, 0.4, 0.6, 0.8, 1.0], 72, 72);
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
        p2d.drawVectorField(m, (x, y) => this.gradHill(x, y), 11, 11, { scale: 0.24, maxArrow: 0.24 });

        const rad = 0.6;
        const pts = [];
        for (let i = 0; i < 40; i++) {
          const t = (i / 40) * Math.PI * 2;
          pts.push([s.lx + rad * Math.cos(t), s.ly + rad * Math.sin(t)]);
        }
        p2d.drawPolyline(m, pts, { closed: true, color: "#059669", lineWidth: 2.5, arrows: true });
        p2d.drawPoint(m, [s.lx, s.ly], { color: "#059669", label: "∮ dr·∇f = 0" });
      } else {
        p2d.drawScalarField(m, (x, y) => s.pz * Math.exp(-x * x), 0, s.pz, 64, 64);
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
        p2d.drawVectorField(m, (x, y) => [x * x * y, 0], 10, 10, { scale: 0.14, maxArrow: 0.25 });
        p2d.drawPoint(m, [s.px, s.py], { color: "#dc2626", label: `(${fmt(s.px, 1)}, ${fmt(s.py, 1)}, ${fmt(s.pz, 1)})` });
      }
    },
    readout(s) {
      if (s.mode === "b4") {
        let circ = 0;
        const N = 120;
        const rad = 0.6;
        for (let i = 0; i < N; i++) {
          const t = (i / N) * Math.PI * 2;
          const dt = (Math.PI * 2) / N;
          const x = s.lx + rad * Math.cos(t), y = s.ly + rad * Math.sin(t);
          const g = this.gradHill(x, y);
          circ += (g[0] * (-rad * Math.sin(t)) + g[1] * (rad * Math.cos(t))) * dt;
        }
        return `
          <div class="formula-line">∇ × (∇f) = 0  (Satz von Schwarz: ∂_j ∂_k f = ∂_k ∂_j f)</div>
          <div class="metric-row"><span class="metric-label">Schleifenzentrum</span><span class="metric-value">(${fmt(s.lx, 2)}, ${fmt(s.ly, 2)})</span></div>
          <div class="metric-row"><span class="metric-label">Zirkulation ∮ dr · ∇f</span><span class="metric-value">${fmt(circ, 5)}</span></div>
        `;
      }
      const { px: x, py: y, pz: z } = s;
      const ex2 = Math.exp(-x * x);
      const gradF = [-2 * x * z * ex2, 0, ex2];
      const gradG = [0, 1 / z, -y / (z * z)];
      const lapF = -2 * z * ex2 * (1 - 2 * x * x);
      const lapG = (2 * y) / (z * z * z);
      const divU = 2 * x * y;
      const curlU = [0, 0, -x * x];
      const divW = 2 * x;
      const curlW = [0, 0, -3 * y * y];
      return `
        <div class="formula-line">f = z e^(-x²), g = y/z, u = x²y e_x, w = (x²+y³) e_x</div>
        <div class="metric-row"><span class="metric-label">∇f / ∇²f</span><span class="metric-value">${fmtVec(gradF, 2)} / ${fmt(lapF, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">∇g / ∇²g</span><span class="metric-value">${fmtVec(gradG, 2)} / ${fmt(lapG, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">∇·u / ∇×u</span><span class="metric-value">${fmt(divU, 2)} / ${fmtVec(curlU, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">∇·w / ∇×w</span><span class="metric-value">${fmt(divW, 2)} / ${fmtVec(curlW, 2)}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b4"
        ? `<p>Jeder geschlossene Weg auf der Potentiallandschaft <code>f(x,y)</code> endet wieder auf derselben Höhe, auf der er startet. Da es keine „Escher-Treppe“ gibt, gilt lokal überall <code>∇ × (∇f) = 0</code>.</p>`
        : `<p>Hier kannst du die Felder aus <strong>B5(a)</strong> und <strong>B5(c)</strong> an den Kontrollpunkten <code>(1,1,1)ᵀ</code> und <code>(1,−1,1)ᵀ</code> direkt überprüfen.</p>`
  };

  // =========================================================================
  // 4. B6: Magnetfeld eines stromdurchflossenen Leiters & Topologie
  // =========================================================================
  const ModWireB6 = {
    id: "b6_wire_topology",
    navGroup: "Topologie & Singularität",
    code: "B6",
    badge: "Beispielaufgabe 6",
    badgeClass: "",
    title: "Magnetfeld eines Leiters & nicht-einfachzusammenhängende Gebiete",
    subtitle: "B(r) = c/(x²+y²) (−y, x, 0)ᵀ: Obwohl ∂_i B^j − ∂_j B^i = 0 für ρ ≠ 0, hängt ∮ dr·B vom Umschließen der z-Achse ab.",
    layout: "split",
    defaults: { c: 1.0, R: 1.4, cx: 1.5, cy: 1.5, rLoop: 0.55, showRect: true },
    presets: [
      { label: "Schleife außerhalb (W = 0)", patch: { cx: 1.5, cy: 1.5, rLoop: 0.55 } },
      { label: "Schleife um Leiter (W = 2πc)", patch: { cx: 0.15, cy: 0.1, rLoop: 0.75 } }
    ],
    panels: [
      { id: "c3d", type: "3d", title: "3D-Leiter (z-Achse) & Magnetfeld B(r)", caption: "Ziehen zum Drehen. Schwarze Linie = stromdurchflossener Leiter (Singularität)." },
      { id: "c2d", type: "2d", title: "xy-Ebene: γ_K, Rechteck γ_R & ziehbare Testschleife", caption: "Klicken/Ziehen verschiebt die Testschleife. Grün = (0,0) außerhalb (W=0) | Rot = (0,0) umschlossen (W=2πc)." }
    ],
    controls() {
      return [
        { type: "range", key: "c", label: "Konstante c", min: 0.5, max: 2.0, step: 0.1 },
        { type: "range", key: "R", label: "Kreisradius R (γ_K)", min: 0.5, max: 2.4, step: 0.1 },
        { type: "range", key: "cx", label: "Testschleife x_c", min: -2.0, max: 2.2, step: 0.05 },
        { type: "range", key: "cy", label: "Testschleife y_c", min: -2.0, max: 2.8, step: 0.05 },
        { type: "range", key: "rLoop", label: "Testschleife Radius", min: 0.25, max: 1.1, step: 0.05 },
        { type: "check", key: "showRect", label: "Rechteckweg γ_R aus (c) zeigen" }
      ];
    },
    evalB(c, x, y) {
      const r2 = x * x + y * y;
      if (r2 < 1e-4) return [0, 0, 0];
      return [(-c * y) / r2, (c * x) / r2, 0];
    },
    loopIntegral(s) {
      const N = 240;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        const dt = (Math.PI * 2) / N;
        const x = s.cx + s.rLoop * Math.cos(t);
        const y = s.cy + s.rLoop * Math.sin(t);
        const B = this.evalB(s.c, x, y);
        const dx = -s.rLoop * Math.sin(t);
        const dy = s.rLoop * Math.cos(t);
        sum += (B[0] * dx + B[1] * dy) * dt;
      }
      return sum;
    },
    render(canvases, s, state, syncUI) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.44, baseScale: 62, target: [0.4, 0.5, 0] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s);
      }
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { xMin: -2.4, xMax: 2.8, yMin: -2.0, yMax: 3.3 });
        state.p2d.attachProbe((wx, wy) => {
          s.cx = Number(Math.max(-2.0, Math.min(2.2, wx)).toFixed(2));
          s.cy = Number(Math.max(-2.0, Math.min(2.8, wy)).toFixed(2));
          syncUI();
        });
      }
      this.render3D(state.sc3d, s);
      this.render2D(state.p2d, s);
    },
    render3D(sc, s) {
      sc.clear();
      sc.addAxes(2.4, ["x", "y", "z"]);
      sc.addLine([0, 0, -1.6], [0, 0, 1.8], { color: "#0f172a", lineWidth: 3.6, zBias: 0.08 });
      sc.addText([0.08, 0.08, 1.75], "Leiter (Singularität)", { color: "#dc2626" });

      for (const z of [-0.7, 0.7]) {
        for (const r of [0.8, 1.6]) {
          for (let k = 0; k < 8; k++) {
            const ph = (k / 8) * Math.PI * 2;
            const p = [r * Math.cos(ph), r * Math.sin(ph), z];
            const B = this.evalB(s.c, p[0], p[1]);
            const mag = Math.hypot(B[0], B[1]) || 1;
            const len = Math.min(0.45, 0.25 * mag);
            sc.addArrow(p, vecAdd(p, [(B[0] / mag) * len, (B[1] / mag) * len, 0]), {
              color: "rgba(37, 99, 235, 0.55)",
              lineWidth: 1.4,
              headSize: 5.5
            });
          }
        }
      }

      // Circle gamma_K
      for (let i = 0; i < 40; i++) {
        const t0 = (i / 40) * Math.PI * 2, t1 = ((i + 1) / 40) * Math.PI * 2;
        sc.addLine([s.R * Math.cos(t0), s.R * Math.sin(t0), 0], [s.R * Math.cos(t1), s.R * Math.sin(t1), 0], {
          color: "#d97706",
          lineWidth: 2.2,
          zBias: 0.04
        });
      }

      // Rectangle gamma_R
      if (s.showRect) {
        const rp = [[1, 0, 0], [2, 0, 0], [2, 3, 0], [1, 3, 0]];
        for (let i = 0; i < 4; i++) {
          sc.addLine(rp[i], rp[(i + 1) % 4], { color: "#7c3aed", lineWidth: 2.4, zBias: 0.05 });
        }
      }

      // Draggable loop
      const encloses = Math.hypot(s.cx, s.cy) < s.rLoop;
      const col = encloses ? "#dc2626" : "#059669";
      for (let i = 0; i < 36; i++) {
        const t0 = (i / 36) * Math.PI * 2, t1 = ((i + 1) / 36) * Math.PI * 2;
        sc.addLine(
          [s.cx + s.rLoop * Math.cos(t0), s.cy + s.rLoop * Math.sin(t0), 0.02],
          [s.cx + s.rLoop * Math.cos(t1), s.cy + s.rLoop * Math.sin(t1), 0.02],
          { color: col, lineWidth: 2.8, zBias: 0.07 }
        );
      }
      sc.render();
    },
    render2D(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });
      p2d.drawVectorField(m, (x, y) => {
        if (Math.hypot(x, y) < 0.3) return null;
        const B = this.evalB(s.c, x, y);
        return [B[0], B[1]];
      }, 13, 13, { scale: 0.2, maxArrow: 0.25 });

      // Circle gamma_K
      const kPts = [];
      for (let i = 0; i < 50; i++) {
        const t = (i / 50) * Math.PI * 2;
        kPts.push([s.R * Math.cos(t), s.R * Math.sin(t)]);
      }
      p2d.drawPolyline(m, kPts, { closed: true, color: "#d97706", lineWidth: 2, dash: [5, 4], arrows: true });

      // Rectangle gamma_R
      if (s.showRect) {
        p2d.drawPolyline(m, [[1, 0], [2, 0], [2, 3], [1, 3]], {
          closed: true,
          color: "#7c3aed",
          fill: "rgba(124, 58, 237, 0.14)",
          lineWidth: 2.2,
          arrows: true
        });
      }

      // Draggable test loop
      const encloses = Math.hypot(s.cx, s.cy) < s.rLoop;
      const tCol = encloses ? "#dc2626" : "#059669";
      const tFill = encloses ? "rgba(220, 38, 38, 0.14)" : "rgba(5, 150, 105, 0.14)";
      const loopPts = [];
      for (let i = 0; i < 44; i++) {
        const t = (i / 44) * Math.PI * 2;
        loopPts.push([s.cx + s.rLoop * Math.cos(t), s.cy + s.rLoop * Math.sin(t)]);
      }
      p2d.drawPolyline(m, loopPts, { closed: true, color: tCol, fill: tFill, lineWidth: 2.5, arrows: true });
      p2d.drawPoint(m, [s.cx, s.cy], { color: tCol, label: encloses ? "W = 2πc" : "W = 0" });
      p2d.drawPoint(m, [0, 0], { color: "#0f172a", radius: 6, label: "Leiter (0,0)" });
    },
    readout(s) {
      const encloses = Math.hypot(s.cx, s.cy) < s.rLoop;
      const wTest = this.loopIntegral(s);
      const wCircle = 2 * Math.PI * s.c;
      return `
        <div class="formula-line">∂_i B^j − ∂_j B^i = 0 für √(x² + y²) ≠ 0</div>
        <div class="formula-line">W[γ_R]/c = 0 + arctan(3/2) + [arctan(2/3) − arctan(1/3)] − arctan(3) = 0</div>
        <div class="metric-row"><span class="metric-label">Testschleife (num. Integral)</span><span class="metric-value">${fmt(wTest, 4)} (${encloses ? "umschließt (0,0)" : "zusammenziehbar"})</span></div>
        <div class="metric-row"><span class="metric-label">Kreis W[γ_K] = 2πc</span><span class="metric-value">${fmt(wCircle, 4)}</span></div>
        <div class="metric-row"><span class="metric-label">Rechteck W[γ_R]</span><span class="metric-value">0</span></div>
      `;
    },
    insight: `
      <p><strong>Warum reicht ∇ × B = 0 nicht aus?</strong> Ziehe die Testschleife über den Ursprung! Sobald sie die Singularität <code>(0, 0)</code> umschließt, lässt sie sich nicht mehr innerhalb von <code>ℝ² \ {(0,0)}</code> auf einen Punkt zusammenziehen, und das Integral springt von <code>0</code> auf <code>2πc</code>.</p>
      <p>Das Rechteck <code>γ_R</code> (violett) umschließt den Ursprung <em>nicht</em> — es liegt komplett im einfach zusammenhängenden Gebiet <code>U_γR</code>, daher gilt <code>W[γ_R] = 0</code>.</p>
    `
  };

  // =========================================================================
  // 5. H6: Linienintegral über Dreieck γ_D(a) um Singularität (NO SPOILERS!)
  // =========================================================================
  const ModTriangleH6 = {
    id: "h6_triangle_topology",
    navGroup: "Topologie & Singularität",
    code: "H6",
    badge: "Hausaufgabe 6",
    badgeClass: "hw",
    title: "Dreiecksweg γ_D(a) auf ℝ³ \\ {z-Achse}",
    subtitle: "Geometrie des Vektorfelds B(r) und des Dreiecks mit Eckpunkten (−1,−1,0)ᵀ, (1,−1,0)ᵀ, (a,1,0)ᵀ.",
    layout: "split",
    defaults: { a: 0.0, n: 0, showCircle: false, R: 1.3 },
    presets: [
      { label: "a = 0 (Mitte)", patch: { a: 0.0 } },
      { label: "a = −1.0", patch: { a: -1.0 } },
      { label: "a = +1.0", patch: { a: 1.0 } },
      { label: "a = 1.7", patch: { a: 1.7 } }
    ],
    panels: [
      { id: "c3d", type: "3d", title: "3D-Raum ohne z-Achse & Weg γ_D", caption: "Ziehen zum Drehen. Schwarze Linie = z-Achse (Singularität bei x=y=0)." },
      { id: "c2d", type: "2d", title: "xy-Ebene: Dreieck γ_D(a) (Klicken/Ziehen verschiebt a)", caption: "Verschiebe die obere Ecke (a, 1) zwischen a = −2 und a = 2 und beobachte die Lage zum Ursprung (0,0)." }
    ],
    controls(s) {
      const list = [
        { type: "range", key: "a", label: "Eckpunkt-Parameter a ∈ [−2, 2]", min: -2.0, max: 2.0, step: 0.05 },
        {
          type: "seg",
          key: "n",
          label: "Exponent n testen",
          options: [{ v: 0, t: "n = 0" }, { v: 1, t: "n = 1" }, { v: 2, t: "n = 2" }, { v: 3, t: "n = 3" }]
        },
        { type: "check", key: "showCircle", label: "Kreis γ_K (Teil b) anzeigen" }
      ];
      if (s.showCircle) {
        list.push({ type: "range", key: "R", label: "Kreisradius R", min: 0.5, max: 1.8, step: 0.1 });
      }
      return list;
    },
    evalBH6(n, x, y) {
      const r2 = x * x + y * y;
      if (r2 < 0.05) return [0, 0, 0];
      const den = r2 * r2;
      return [(-y * Math.pow(x, n)) / den, Math.pow(x, n + 1) / den, 0];
    },
    render(canvases, s, state, syncUI) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.45, baseScale: 68, target: [0, 0, 0] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s);
      }
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { xMin: -2.4, xMax: 2.4, yMin: -1.8, yMax: 1.8 });
        state.p2d.attachProbe((wx) => {
          s.a = Number(Math.max(-2.0, Math.min(2.0, wx)).toFixed(2));
          syncUI();
        });
      }
      this.render3D(state.sc3d, s);
      this.render2D(state.p2d, s);
    },
    render3D(sc, s) {
      sc.clear();
      sc.addAxes(2.1, ["x", "y", "z"]);
      sc.addLine([0, 0, -1.4], [0, 0, 1.5], { color: "#0f172a", lineWidth: 3.4, zBias: 0.08 });

      const tri = [[-1, -1, 0], [1, -1, 0], [s.a, 1, 0]];
      sc.addPolygon(tri, { color: [59, 130, 246], alpha: 0.22 });
      for (let i = 0; i < 3; i++) {
        sc.addLine(tri[i], tri[(i + 1) % 3], { color: "#2563eb", lineWidth: 2.8, zBias: 0.05 });
      }
      sc.addPoint([s.a, 1, 0], { color: "#dc2626", label: `(${fmt(s.a, 2)}, 1, 0)` });

      if (s.showCircle) {
        for (let i = 0; i < 36; i++) {
          const t0 = (i / 36) * Math.PI * 2, t1 = ((i + 1) / 36) * Math.PI * 2;
          sc.addLine([s.R * Math.cos(t0), s.R * Math.sin(t0), 0.02], [s.R * Math.cos(t1), s.R * Math.sin(t1), 0.02], {
            color: "#d97706",
            lineWidth: 2.2,
            zBias: 0.06
          });
        }
      }
      sc.render();
    },
    render2D(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });

      p2d.drawVectorField(m, (x, y) => {
        if (Math.hypot(x, y) < 0.35) return null;
        const B = this.evalBH6(s.n, x, y);
        return [B[0], B[1]];
      }, 13, 11, { scale: 0.16, maxArrow: 0.25 });

      if (s.showCircle) {
        const kPts = [];
        for (let i = 0; i < 50; i++) {
          const t = (i / 50) * Math.PI * 2;
          kPts.push([s.R * Math.cos(t), s.R * Math.sin(t)]);
        }
        p2d.drawPolyline(m, kPts, { closed: true, color: "#d97706", lineWidth: 2, dash: [5, 4], arrows: true });
      }

      const tri = [[-1, -1], [1, -1], [s.a, 1]];
      p2d.drawPolyline(m, tri, {
        closed: true,
        color: "#2563eb",
        fill: "rgba(37, 99, 235, 0.15)",
        lineWidth: 2.6,
        arrows: true
      });

      p2d.drawPoint(m, [-1, -1], { color: "#1e293b", radius: 4, offset: [-26, 12], label: "(-1,-1)" });
      p2d.drawPoint(m, [1, -1], { color: "#1e293b", radius: 4, offset: [6, 12], label: "(1,-1)" });
      p2d.drawPoint(m, [s.a, 1], { color: "#dc2626", radius: 5.5, label: `(a=${fmt(s.a, 2)}, 1)` });
      p2d.drawPoint(m, [0, 0], { color: "#dc2626", radius: 5.5, label: "(0,0) ∉ D" });
    },
    readout(s) {
      return `
        <div class="formula-line">B(r) = (x² + y²)⁻² · (−y xⁿ, xⁿ⁺¹, 0)ᵀ</div>
        <div class="formula-line">Ecken γ_D: (−1,−1,0)ᵀ, (1,−1,0)ᵀ, (a,1,0)ᵀ</div>
        <div class="metric-row"><span class="metric-label">Gewählter Exponent n</span><span class="metric-value">n = ${s.n}</span></div>
        <div class="metric-row"><span class="metric-label">Parameter a</span><span class="metric-value">${fmt(s.a, 2)}</span></div>
      `;
    },
    insight: `
      <p><strong>Hinweis zur Anschauung:</strong> Prüfe in Teil (a) zunächst analytisch, für welches <code>n</code> die Bedingung <code>∂_i B^j − ∂_j B^i = 0</code> abseits der z-Achse gilt.</p>
      <p>Schiebe danach <code>a</code> von <code>−2</code> nach <code>+2</code> und beobachte, wann das Dreieck <code>γ_D</code> den ausgeschlossenen Ursprung <code>(0, 0)</code> umschließt und wann die Kanten ihn kreuzen.</p>
    `
  };

  // =========================================================================
  // 6. B7 & H7: 2D-Vektorfelder skizzieren [Bonus]
  // =========================================================================
  const ModSketchFields = {
    id: "b7_h7_sketch_fields",
    navGroup: "Vektorfelder skizzieren",
    code: "B7 / H7",
    badge: (s) => (s.mode.startsWith("b7") ? "Beispielaufgabe 7 [Bonus]" : "Hausaufgabe 7 [Bonus]"),
    badgeClass: (s) => (s.mode.startsWith("b7") ? "" : "hw"),
    title: "2D-Vektorfelder skizzieren (Zentrierte Pfeile)",
    subtitle: "Vergleich von Pfeilrichtung und relativer Länge (B7 vollständig, H7 als Punkt-für-Punkt Skizzierhilfe).",
    layout: "single",
    defaults: { mode: "b7a", arrowScale: 0.45, px: 0.6, py: 0.6 },
    presets: (s) =>
      s.mode.startsWith("b7")
        ? [
            { label: "B7(a): u(r) = (cos y, 0)ᵀ", patch: { mode: "b7a", arrowScale: 0.48, px: 0.8, py: 0.0 } },
            { label: "B7(b): w(r) = (x, −y)ᵀ/r", patch: { mode: "b7b", arrowScale: 0.16, px: 0.5, py: 0.5 } }
          ]
        : [
            { label: "H7(a): u(r) = (cos x, 0)ᵀ", patch: { mode: "h7a" } },
            { label: "H7(b): w(r) = (2y, −x)ᵀ", patch: { mode: "h7b" } }
          ],
    panels: [
      { id: "c2d", type: "2d", title: "2D-Vektorfeld mit Mittelpunkt bei r (Klicken im Plot)", caption: "B7 zeigt das ganze Feld mit wählbarer Pfeileinheit. H7 zeigt nur Punkte, die du selbst anklickst!" }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Vektorfeld",
          options: [
            { v: "b7a", t: "B7(a)" },
            { v: "b7b", t: "B7(b)" },
            { v: "h7a", t: "H7(a) (HA)" },
            { v: "h7b", t: "H7(b) (HA)" }
          ]
        }
      ];
      if (s.mode.startsWith("b7")) {
        list.push({ type: "range", key: "arrowScale", label: "Pfeil-Skalierung (Bild vs. Ort)", min: 0.1, max: 0.8, step: 0.02 });
      } else {
        list.push({
          type: "button",
          key: "clearPts",
          label: "Alle gesetzten Punkte löschen",
          onClick: (_p, state) => {
            state.samples = [];
            state.lastMode = s.mode;
          }
        });
      }
      return list;
    },
    evalVec(mode, x, y) {
      if (mode === "b7a") return [Math.cos(y), 0];
      if (mode === "b7b") {
        const r = Math.hypot(x, y);
        return r < 1e-4 ? [0, 0] : [x / r, -y / r];
      }
      if (mode === "h7a") return [Math.cos(x), 0];
      return [2 * y, -x];
    },
    render(canvases, s, state, syncUI) {
      if (state.lastMode !== s.mode) {
        state.samples = [];
        state.lastMode = s.mode;
        if (s.mode === "b7b") s.arrowScale = 0.16;
        if (s.mode === "b7a") s.arrowScale = 0.48;
      }
      if (!state.samples) state.samples = [];

      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { keepAspect: true });
        state.p2d.attachProbe((wx, wy) => {
          if (s.mode.startsWith("h7")) {
            if (state.samples.length >= 30) state.samples.shift();
            state.samples.push([Number(wx.toFixed(2)), Number(wy.toFixed(2))]);
          } else {
            s.px = Number(wx.toFixed(2));
            s.py = Number(wy.toFixed(2));
          }
          syncUI();
        }, { clickOnly: true });
      }

      const p2d = state.p2d;
      if (s.mode === "b7a") {
        p2d.keepAspect = false;
        p2d.setBounds(-3.6, 3.6, -Math.PI - 0.5, Math.PI + 0.5);
      } else if (s.mode === "b7b") {
        p2d.keepAspect = true;
        p2d.setBounds(-1.35, 1.35, -1.35, 1.35);
      } else if (s.mode === "h7a") {
        p2d.keepAspect = false;
        p2d.setBounds(-Math.PI - 0.5, Math.PI + 0.5, -2.5, 2.5);
      } else {
        p2d.keepAspect = true;
        p2d.setBounds(-2.2, 2.2, -2.2, 2.2);
      }

      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "y" });

      if (s.mode === "b7a") {
        for (let ix = -3; ix <= 3; ix += 1) {
          for (let iy = -3; iy <= 3; iy += 0.5) {
            const v = this.evalVec("b7a", ix, iy);
            p2d.drawCenteredArrow(m, [ix, iy], v, { color: "rgba(185, 28, 28, 0.72)", scale: s.arrowScale, maxLen: 0.75 });
          }
        }
        const v0 = this.evalVec("b7a", s.px, s.py);
        p2d.drawCenteredArrow(m, [s.px, s.py], v0, { color: "#059669", lineWidth: 2.6, scale: s.arrowScale, maxLen: 0.9 });
        p2d.drawPoint(m, [s.px, s.py], { color: "#0f172a", label: "r₀" });
      } else if (s.mode === "b7b") {
        const coords = [-1, -0.6, -0.25, 0.25, 0.6, 1];
        for (const ix of coords) {
          for (const iy of coords) {
            const v = this.evalVec("b7b", ix, iy);
            p2d.drawCenteredArrow(m, [ix, iy], v, { color: "rgba(185, 28, 28, 0.78)", scale: s.arrowScale, maxLen: 0.28 });
          }
        }
        const v0 = this.evalVec("b7b", s.px, s.py);
        p2d.drawCenteredArrow(m, [s.px, s.py], v0, { color: "#059669", lineWidth: 2.6, scale: s.arrowScale, maxLen: 0.34 });
        p2d.drawPoint(m, [s.px, s.py], { color: "#0f172a", label: "r₀" });
      } else {
        // H7a / H7b: ONLY plot user-clicked points (never auto-plot full field!)
        const sc = s.mode === "h7a" ? 0.5 : 0.16;
        const maxL = s.mode === "h7a" ? 0.75 : 0.65;
        for (const [sx, sy] of state.samples) {
          const v = this.evalVec(s.mode, sx, sy);
          p2d.drawCenteredArrow(m, [sx, sy], v, { color: "#2563eb", lineWidth: 2.2, scale: sc, maxLen: maxL });
          p2d.drawPoint(m, [sx, sy], { color: "#0f172a", radius: 3.6 });
        }
      }
    },
    readout(s, state) {
      if (s.mode.startsWith("h7")) {
        const given = s.mode === "h7a" ? "u(r) = (cos x, 0)ᵀ" : "w(r) = (2y, −x)ᵀ";
        const pts = state && state.samples ? state.samples : [];
        const last = pts.length ? pts[pts.length - 1] : null;
        const vLast = last ? this.evalVec(s.mode, last[0], last[1]) : null;
        return `
          <div class="formula-line">${given}</div>
          <div class="metric-row"><span class="metric-label">Gesetzte Testpunkte</span><span class="metric-value">${pts.length} / 30</span></div>
          ${last ? `<div class="metric-row"><span class="metric-label">Letzter Punkt r</span><span class="metric-value">(${fmt(last[0], 2)}, ${fmt(last[1], 2)})ᵀ</span></div>` : ""}
          ${vLast ? `<div class="metric-row"><span class="metric-label">Vektor dort</span><span class="metric-value">(${fmt(vLast[0], 2)}, ${fmt(vLast[1], 2)})ᵀ</span></div>` : ""}
        `;
      }
      const v0 = this.evalVec(s.mode, s.px, s.py);
      const given = s.mode === "b7a" ? "u(r) = (cos y, 0)ᵀ" : "w(r) = (x, −y)ᵀ / √(x² + y²)";
      return `
        <div class="formula-line">${given}</div>
        <div class="metric-row"><span class="metric-label">Testpunkt r₀</span><span class="metric-value">(${fmt(s.px, 2)}, ${fmt(s.py, 2)})ᵀ</span></div>
        <div class="metric-row"><span class="metric-label">Vektor am Punkt</span><span class="metric-value">(${fmt(v0[0], 3)}, ${fmt(v0[1], 3)})ᵀ</span></div>
        <div class="metric-row"><span class="metric-label">Betrag ‖Vektor‖</span><span class="metric-value">${fmt(Math.hypot(v0[0], v0[1]), 3)}</span></div>
      `;
    },
    insight: (s) =>
      s.mode.startsWith("b7")
        ? `<p><strong>Skizzier-Regel (B7):</strong> Jeder Pfeil hat seinen Mittelpunkt bei <code>r</code>; die Pfeilspitze skaliert mit der Länge. Für Orts- und Bildvektoren darfst du getrennte Längeneinheiten wählen, damit sich Pfeile nicht überlappen.</p>`
        : `<p><strong>Skizzier-Hilfe (H7):</strong> Das Feld startet leer, damit du zuerst selbst skizzierst! Klicke einzelne Punkte (z.B. auf den Achsen, Diagonalen oder bei <code>x = 0, π/2, π</code>) an, um deinen eigenen Pfeil zu überprüfen.</p>`
  };

  global.Blatt06Fields = [
    ModLineIntegral,
    ModDivCurl,
    ModNablaB4B5,
    ModWireB6,
    ModTriangleH6,
    ModSketchFields
  ];
})(window);
