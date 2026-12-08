(function (global) {
  "use strict";

  const { Scene3D, scalarColor, vecAdd, vecSub, vecScale, vecDot, vecCross, vecLen, vecNorm } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function mul2(M, v) {
    return [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
  }

  function mul3(M, v) {
    return [
      M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
      M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
      M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]
    ];
  }

  function drawCircle2D(p2d, m, r, opts = {}) {
    const { ctx, ox, oy, plotW, plotH } = m;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, plotW, plotH);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      const [px, py] = p2d.toPx(r * Math.cos(a), r * Math.sin(a), m);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    if (opts.dash) ctx.setLineDash(opts.dash);
    ctx.strokeStyle = opts.color || "#cbd5e1";
    ctx.lineWidth = opts.lineWidth || 1.3;
    ctx.stroke();
    ctx.restore();
  }

  function drawMappedEllipse2D(p2d, m, M, opts = {}) {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      pts.push(mul2(M, [Math.cos(a), Math.sin(a)]));
    }
    p2d.drawPolyline(m, pts, {
      closed: true,
      color: opts.color || "rgba(37, 99, 235, 0.55)",
      fill: opts.fill || "rgba(37, 99, 235, 0.07)",
      dash: opts.dash || null,
      lineWidth: opts.lineWidth || 1.9
    });
  }

  function drawRightAngle2D(p2d, m, u, v, size = 0.35, color = "#059669") {
    const nu = Math.hypot(u[0], u[1]) || 1;
    const nv = Math.hypot(v[0], v[1]) || 1;
    const du = [(u[0] / nu) * size, (u[1] / nu) * size];
    const dv = [(v[0] / nv) * size, (v[1] / nv) * size];
    p2d.drawPolyline(m, [du, [du[0] + dv[0], du[1] + dv[1]], dv], { color, lineWidth: 1.8 });
  }

  function addWireframeBox3D(sc, origin, v1, v2, v3, opts = {}) {
    const P1 = vecAdd(origin, v1);
    const P2 = vecAdd(origin, v2);
    const P3 = vecAdd(origin, v3);
    const P12 = vecAdd(P1, v2);
    const P13 = vecAdd(P1, v3);
    const P23 = vecAdd(P2, v3);
    const P123 = vecAdd(P12, v3);
    const edges = [
      [origin, P1], [origin, P2], [origin, P3],
      [P1, P12], [P1, P13], [P2, P12],
      [P2, P23], [P3, P13], [P3, P23],
      [P12, P123], [P13, P123], [P23, P123]
    ];
    for (const [a, b] of edges) {
      sc.addLine(a, b, {
        color: opts.color || "#94a3b8",
        lineWidth: opts.lineWidth || 1.3,
        dash: opts.dash || null,
        zBias: opts.zBias || 0.02
      });
    }
  }

  function addSolidBox3D(sc, origin, v1, v2, v3, color = [37, 99, 235], alpha = 0.24, edgeColor = "rgba(30, 58, 138, 0.5)") {
    const P1 = vecAdd(origin, v1);
    const P2 = vecAdd(origin, v2);
    const P3 = vecAdd(origin, v3);
    const P12 = vecAdd(P1, v2);
    const P13 = vecAdd(P1, v3);
    const P23 = vecAdd(P2, v3);
    const P123 = vecAdd(P12, v3);
    const faces = [
      [origin, P1, P12, P2],
      [P3, P13, P123, P23],
      [origin, P1, P13, P3],
      [P2, P12, P123, P23],
      [origin, P2, P23, P3],
      [P1, P12, P123, P13]
    ];
    for (const f of faces) {
      sc.addPolygon(f, { color, alpha, stroke: edgeColor, lineWidth: 1.1 });
    }
  }

  function addSphereRefCircles3D(sc, r, color = "rgba(100,116,139,0.28)") {
    const N = 36;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      sc.addLine([r * Math.cos(a0), r * Math.sin(a0), 0], [r * Math.cos(a1), r * Math.sin(a1), 0], { color, dash: [3, 3] });
      sc.addLine([r * Math.cos(a0), 0, r * Math.sin(a0)], [r * Math.cos(a1), 0, r * Math.sin(a1)], { color, dash: [3, 3] });
      sc.addLine([0, r * Math.cos(a0), r * Math.sin(a0)], [0, r * Math.cos(a1), r * Math.sin(a1)], { color, dash: [3, 3] });
    }
  }

  function renderPhasorSVG(re, im, label, color = "#2563eb", maxMag = 1.5) {
    const mag = Math.hypot(re, im);
    const cx = 42, cy = 44, R = 26;
    const scale = mag > 1e-6 ? R * Math.min(1, mag / maxMag) : 0;
    const nx = mag > 1e-6 ? re / mag : 0;
    const ny = mag > 1e-6 ? im / mag : 0;
    const px = cx + scale * nx;
    const py = cy - scale * ny;
    return `
      <div class="phasor-card">
        <strong>${label}</strong>
        <svg width="84" height="84" viewBox="0 0 84 84">
          <line x1="6" y1="${cy}" x2="78" y2="${cy}" stroke="#cbd5e1" stroke-width="1"/>
          <line x1="${cx}" y1="12" x2="${cx}" y2="78" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#94a3b8" stroke-dasharray="3,2" stroke-width="1.1"/>
          <text x="70" y="${cy - 3}" font-size="8.5" fill="#64748b">Re</text>
          <text x="45" y="11" font-size="8.5" fill="#64748b">Im</text>
          ${
            mag > 1e-6
              ? `<line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
                 <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="${color}"/>`
              : `<circle cx="${cx}" cy="${cy}" r="3.6" fill="#94a3b8"/>`
          }
        </svg>
        <span>${fmt(re, 2)} ${im >= 0 ? "+" : "−"} ${fmt(Math.abs(im), 2)}i</span>
      </div>
    `;
  }

  // =========================================================================
  // 1. B1 / H1: Orthogonale & Unitäre Matrizen (Ganzes Gitter + Testvektor)
  // =========================================================================
  const ModOrthoUnitaryB1H1 = {
    id: "b1_h1_ortho_unitary",
    navGroup: "Orthogonal & Unitär",
    code: "B1 / H1",
    badge: (s) => (s.mode === "h1" ? "Hausaufgabe 1" : "Beispielaufgabe 1"),
    badgeClass: (s) => (s.mode === "h1" ? "hw" : ""),
    title: "Orthogonale & unitäre Matrizen: Gitter & Normerhalt",
    subtitle: "Wie orthogonale/unitäre Abbildungen das gesamte Koordinatengitter starr drehen/spiegeln und jede Vektornorm erhalten.",
    layout: "split",
    defaults: { mode: "b1", thetaDeg: 35, h1Mat: "A" },
    presets: (s) =>
      s.mode === "b1"
        ? [
            { label: "θ = 0° (x ↦ (2,−1)ᵀ)", patch: { thetaDeg: 0 } },
            { label: "θ = 35°", patch: { thetaDeg: 35 } },
            { label: "θ = 90° (A = 1)", patch: { thetaDeg: 90 } }
          ]
        : [
            { label: "H1: Matrix A", patch: { h1Mat: "A" }, rebuildStage: true },
            { label: "H1: Matrix B", patch: { h1Mat: "B" }, rebuildStage: true },
            { label: "H1: Matrix C", patch: { h1Mat: "C" }, rebuildStage: true }
          ],
    panels(s) {
      if (s.mode === "b1") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "B1(a,b): Ganzes Koordinatengitter & x = (1, 2)ᵀ unter A(θ)",
            caption: "Grau = altes Gitter, Blau = transformiertes Gitter A(θ). Der grüne Vektor a = Ax bleibt exakt auf dem Kreis mit Radius √5."
          },
          {
            id: "domR",
            type: "dom",
            title: "B1(a,c): Gegenbeispiel Matrix B (nicht unitär)",
            caption: "Bei B ist BB† ≠ 1 — entsprechend wächst ‖By‖ gegenüber ‖y‖."
          }
        ];
      }
      if (s.h1Mat === "C") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "H1(a,c): Warum komplexe Normen Konjugation brauchen (Beispiel z = (2, 2i)ᵀ)",
            caption: "1D-Vergleich auf der reellen Achse (vertikal nur zur Trennung): Ohne Konjugation ergäbe 2² + (2i)² = 0! Erst mit Konjugation (†) bleiben alle Beiträge positiv."
          },
          {
            id: "domR",
            type: "dom",
            title: "Gegebene Matrix C & Konjugations-Check",
            caption: "Prüfe explizit C C† = 1 (Vorfaktor 1/√2 beachten!) und berechne c = Cy sowie ‖y‖ und ‖c‖."
          }
        ];
      }
      return [
        {
          id: "c3d",
          type: "3d",
          title: `H1(a,b): 3D-Koordinatengitter, Würfel & x = (1,2,−1)ᵀ unter ${s.h1Mat}`,
          caption: "Grau gestrichelt = Original-Würfel & x | Farbig = Bild unter der Matrix. Bleiben rechte Winkel UND Kantenlängen/Kugelradius erhalten?"
        },
        {
          id: "domR",
          type: "dom",
          title: `Gegebene Matrix ${s.h1Mat} & Testvektor x = (1, 2, −1)ᵀ`,
          caption: "Vergleiche die Spalten von A und B geometrisch im 3D-Bild links."
        }
      ];
    },
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b1", t: "B1 (A & B)" },
            { v: "h1", t: "H1 (A, B, C)" }
          ]
        }
      ];
      if (s.mode === "b1") {
        list.push({ type: "range", key: "thetaDeg", label: "Winkel θ (°)", min: 0, max: 360, step: 5 });
      } else {
        list.push({
          type: "seg",
          key: "h1Mat",
          label: "Matrix aus H1",
          rebuildStage: true,
          options: [
            { v: "A", t: "A (3×3)" },
            { v: "B", t: "B (3×3)" },
            { v: "C", t: "C (2×2 ℂ)" }
          ]
        });
      }
      return list;
    },
    render(canvases, s, state) {
      if (s.mode === "b1") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -3.2, xMax: 3.2, yMin: -3.2, yMax: 3.2 });
        this.renderB1Left(state.pL, s);
        this.renderB1Dom(canvases.domR);
      } else if (s.h1Mat === "C") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -0.6, xMax: 8.8, yMin: -1.6, yMax: 1.6 });
        state.pL.setBounds(-0.6, 8.8, -1.6, 1.6);
        this.renderH1Complex2D(state.pL);
        this.renderH1Dom(canvases.domR, s);
      } else {
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 42, target: [0.2, 0.3, 0.1] });
          state.sc3d.onRender = () => this.renderH13D(state.sc3d, s);
        }
        this.renderH13D(state.sc3d, s);
        this.renderH1Dom(canvases.domR, s);
      }
    },
    renderB1Left(p2d, s) {
      const m = p2d.begin();
      const th = (s.thetaDeg * Math.PI) / 180;
      const sn = Math.sin(th), cs = Math.cos(th);
      const A = [[sn, cs], [-cs, sn]];

      // Original coordinate grid (faint gray)
      for (let k = -3; k <= 3; k++) {
        p2d.drawPolyline(m, [[k, -3.5], [k, 3.5]], { color: "rgba(148,163,184,0.22)", lineWidth: 1 });
        p2d.drawPolyline(m, [[-3.5, k], [3.5, k]], { color: "rgba(148,163,184,0.22)", lineWidth: 1 });
      }
      // Transformed entire coordinate grid under A(theta)
      for (let k = -3; k <= 3; k++) {
        p2d.drawPolyline(m, [mul2(A, [k, -4]), mul2(A, [k, 4])], { color: "rgba(37,99,235,0.34)", lineWidth: 1.25 });
        p2d.drawPolyline(m, [mul2(A, [-4, k]), mul2(A, [4, k])], { color: "rgba(37,99,235,0.34)", lineWidth: 1.25 });
      }

      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x¹", yLabel: "x²" });
      drawCircle2D(p2d, m, 1, { color: "#94a3b8", lineWidth: 1.2 });
      drawCircle2D(p2d, m, Math.sqrt(5), { color: "rgba(5,150,105,0.45)", dash: [5, 3], lineWidth: 1.5 });

      const ae1 = mul2(A, [1, 0]);
      const ae2 = mul2(A, [0, 1]);
      p2d.drawPolyline(m, [[0, 0], ae1, [ae1[0] + ae2[0], ae1[1] + ae2[1]], ae2], {
        closed: true,
        color: "#2563eb",
        fill: "rgba(37,99,235,0.12)",
        lineWidth: 1.8
      });

      p2d.drawArrow(m, [0, 0], [1, 0], { color: "rgba(220,38,38,0.3)", dash: [4, 3], label: "e₁" });
      p2d.drawArrow(m, [0, 0], [0, 1], { color: "rgba(37,99,235,0.3)", dash: [4, 3], label: "e₂" });
      p2d.drawArrow(m, [0, 0], ae1, { color: "#dc2626", lineWidth: 2.5, label: "Ae₁" });
      p2d.drawArrow(m, [0, 0], ae2, { color: "#2563eb", lineWidth: 2.5, label: "Ae₂" });

      const x0 = [1, 2];
      const ax = mul2(A, x0);
      p2d.drawArrow(m, [0, 0], x0, { color: "rgba(15,23,42,0.45)", dash: [4, 3], label: "x" });
      p2d.drawArrow(m, [0, 0], ax, { color: "#059669", lineWidth: 2.9, label: "a = Ax" });
    },
    renderB1Dom(root) {
      const normY = Math.sqrt(6);
      const normBy = Math.sqrt(17);
      const normX = Math.sqrt(5);
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">B1(a): Orthogonalität A Aᵀ = 1 vs. B B† ≠ 1</div>
          <div class="formula-line">A Aᵀ = [[sin²θ + cos²θ, 0], [0, cos²θ + sin²θ]] = 1  ✓</div>
          <div class="mat-board" style="padding:2px 0;">
            <span class="mat-op">B = 1/(1−i)</span>
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(46px, auto));">
              <div class="mat-cell">2</div><div class="mat-cell">1+i</div><div class="mat-cell">0</div>
              <div class="mat-cell">1+i</div><div class="mat-cell">−1</div><div class="mat-cell">1</div>
              <div class="mat-cell">0</div><div class="mat-cell">2</div><div class="mat-cell">i</div>
            </div>
          </div>
          <div class="formula-line">Testvektor B1(c): y = (1, 2, i)ᵀ   ⇒   b = B y</div>
          <div class="mat-board" style="padding:2px 0;">
            <span class="mat-op">B B† = ½</span>
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(56px, auto));">
              <div class="aug-cell warn">6</div><div class="aug-cell rhs">1−3i</div><div class="aug-cell rhs">2+2i</div>
              <div class="aug-cell rhs">1+3i</div><div class="aug-cell warn">4</div><div class="aug-cell rhs">−2−i</div>
              <div class="aug-cell rhs">2−2i</div><div class="aug-cell rhs">−2+i</div><div class="aug-cell warn">5</div>
            </div>
            <span class="mat-op">≠ 1</span>
          </div>
        </div>
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Normvergleich (B1b vs B1c)</div>
          <div class="norm-bar-wrap">
            <div class="norm-bar-row"><span>‖x‖ (B1b)</span><div class="norm-bar-track"><div class="norm-bar-fill" style="width:${(normX / normBy) * 100}%;background:#059669;"></div></div><span>√5 ≈ ${fmt(normX, 2)}</span></div>
            <div class="norm-bar-row"><span>‖Ax‖ (orth.)</span><div class="norm-bar-track"><div class="norm-bar-fill" style="width:${(normX / normBy) * 100}%;background:#059669;"></div></div><span>√5 ✓</span></div>
            <div class="norm-bar-row"><span>‖y‖ (B1c)</span><div class="norm-bar-track"><div class="norm-bar-fill" style="width:${(normY / normBy) * 100}%;background:#2563eb;"></div></div><span>√6 ≈ ${fmt(normY, 2)}</span></div>
            <div class="norm-bar-row"><span>‖By‖ (nicht unit.)</span><div class="norm-bar-track"><div class="norm-bar-fill" style="width:100%;background:#dc2626;"></div></div><span>√17 ≈ ${fmt(normBy, 2)}</span></div>
          </div>
        </div>
      `;
    },
    renderH13D(sc, s) {
      sc.clear();
      const isA = s.h1Mat === "A";
      const M = isA
        ? [[0, 3, 0], [2, 0, 1], [-1, 0, 2]]
        : [[1 / 3, 2 / 3, -2 / 3], [-2 / 3, 2 / 3, 1 / 3], [2 / 3, 1 / 3, 2 / 3]];

      sc.baseScale = isA ? 20 : 42;
      sc.target = [0, 0, 0];
      sc.addAxes(isA ? 4.2 : 2.6, ["x¹", "x²", "x³"]);

      // Reference sphere at radius ||x|| = sqrt(6) and unit cube + planar grid
      const rx = Math.sqrt(6);
      addSphereRefCircles3D(sc, rx, "rgba(100,116,139,0.26)");
      addWireframeBox3D(sc, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], { color: "rgba(100,116,139,0.42)", dash: [4, 3] });

      // Subtle original z=0 coordinate grid [-1,1]^2 and transformed grid under M
      for (let k = -1; k <= 1; k++) {
        sc.addLine([k, -1, 0], [k, 1, 0], { color: "rgba(148,163,184,0.3)", lineWidth: 1 });
        sc.addLine([-1, k, 0], [1, k, 0], { color: "rgba(148,163,184,0.3)", lineWidth: 1 });
        sc.addLine(mul3(M, [k, -1, 0]), mul3(M, [k, 1, 0]), { color: "rgba(37,99,235,0.4)", lineWidth: 1.3 });
        sc.addLine(mul3(M, [-1, k, 0]), mul3(M, [1, k, 0]), { color: "rgba(37,99,235,0.4)", lineWidth: 1.3 });
      }

      const c1 = mul3(M, [1, 0, 0]);
      const c2 = mul3(M, [0, 1, 0]);
      const c3 = mul3(M, [0, 0, 1]);
      addSolidBox3D(sc, [0, 0, 0], c1, c2, c3, isA ? [245, 158, 11] : [37, 99, 235], 0.25);

      sc.addArrow([0, 0, 0], c1, { color: "#dc2626", label: `${s.h1Mat}e₁` });
      sc.addArrow([0, 0, 0], c2, { color: "#059669", label: `${s.h1Mat}e₂` });
      sc.addArrow([0, 0, 0], c3, { color: "#2563eb", label: `${s.h1Mat}e₃` });

      const x0 = [1, 2, -1];
      const mx = mul3(M, x0);
      sc.addArrow([0, 0, 0], x0, { color: "rgba(15,23,42,0.45)", lineWidth: 2, label: "x" });
      sc.addArrow([0, 0, 0], mx, { color: "#059669", lineWidth: 3.0, label: `${s.h1Mat}x` });
      sc.render();
    },
    renderH1Complex2D(p2d) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 2, yStep: 1, xLabel: "Reelle Summe", yLabel: "Spur" });
      p2d.drawArrow(m, [0, 0], [4, 0], { color: "#2563eb", lineWidth: 2.8, label: "Term 1: 2² = +4", labelPos: "mid", labelOffset: [0, -14] });
      p2d.drawArrow(m, [4, 0.55], [8, 0.55], { color: "#059669", lineWidth: 2.8, label: "mit †: (2i)*(2i) = +4 ⇒ 8 ✓", labelPos: "mid", labelOffset: [0, -14] });
      p2d.drawArrow(m, [4, -0.55], [0, -0.55], { color: "#dc2626", dash: [4, 3], lineWidth: 2.4, label: "ohne †: (2i)² = −4 ⇒ 0 ✗", labelPos: "mid", labelOffset: [0, 16] });
      p2d.drawPoint(m, [8, 0.55], { color: "#059669", radius: 4.5 });
      p2d.drawPoint(m, [0, -0.55], { color: "#dc2626", radius: 4.5 });
    },
    renderH1Dom(root, s) {
      if (s.h1Mat === "C") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Gegebene komplexe Matrix C (H1)</div>
            <div class="mat-board">
              <span class="mat-op">C = 1/√2</span>
              <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(48px, auto));">
                <div class="mat-cell">i</div><div class="mat-cell">1</div>
                <div class="mat-cell">−1</div><div class="mat-cell">−i</div>
              </div>
            </div>
            <div class="formula-line">Testvektor: y = (1, i)ᵀ,   c = C y</div>
            <div style="font-size:12.5px;color:#475569;">
              Erinnerung: Unitarität bedeutet <code>C C† = 1</code> (transponiert UND komplex konjugiert!), und <code>‖y‖² = ∑ |y^k|² = ∑ ȳ^k y^k</code>.
            </div>
            <div style="font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
              <strong>Vorfaktor-Falle:</strong> Bei einem komplexen Vorfaktor gilt <code>(α·M)† = ᾱ·M†</code> — immer <em>auch</em> den Skalar konjugieren (genau wie bei <code>B = 1/(1−i)·…</code> in B1a)!
            </div>
          </div>
        `;
        return;
      }
      const isA = s.h1Mat === "A";
      const cells = isA
        ? ["0", "3", "0", "2", "0", "1", "−1", "0", "2"]
        : ["1", "2", "−2", "−2", "2", "1", "2", "1", "2"];
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Gegebene Matrix ${s.h1Mat} (H1)</div>
          <div class="mat-board">
            <span class="mat-op">${isA ? "A =" : "B = ⅓"}</span>
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(44px, auto));">
              ${cells.map((v) => `<div class="mat-cell">${v}</div>`).join("")}
            </div>
          </div>
          <div class="formula-line">Testvektor: x = (1, 2, −1)ᵀ</div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>2-Check-Regel für MᵀM = 1:</strong><br/>
            1. Spalten paarweise senkrecht (<code>Nebendiagonale = 0</code>)<br/>
            2. Jede Spalte hat Länge 1 (<code>Diagonale = 1</code>) — sonst nur orthogonal, aber keine ONB!
          </div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b1") {
        const th = (s.thetaDeg * Math.PI) / 180;
        const ax = [Math.sin(th) + 2 * Math.cos(th), -Math.cos(th) + 2 * Math.sin(th)];
        return `
          <div class="formula-line">A(θ) = [[sin θ, cos θ], [−cos θ, sin θ]]</div>
          <div class="metric-row"><span class="metric-label">a = A x</span><span class="metric-value">(${fmt(ax[0], 2)}, ${fmt(ax[1], 2)})ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">‖x‖ vs ‖Ax‖</span><span class="metric-value">√5 = √5 (erhalten ✓)</span></div>
          <div class="metric-row"><span class="metric-label">‖y‖ vs ‖By‖</span><span class="metric-value">√6 ≠ √17</span></div>
        `;
      }
      return `
        <div class="formula-line">Orthogonal: MᵀM = 1   |   Unitär: U†U = 1</div>
        <div class="metric-row"><span class="metric-label">Aktuelle Matrix</span><span class="metric-value">H1: ${s.h1Mat}</span></div>
        <div class="metric-row"><span class="metric-label">Testvektor</span><span class="metric-value">${s.h1Mat === "C" ? "y = (1, i)ᵀ" : "x = (1, 2, −1)ᵀ"}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b1"
        ? `<p><strong>B1:</strong> Bei <code>A(θ)</code> rotiert das gesamte blaue Koordinatengitter starr (<code>det A(θ) = +1</code>) — jedes Einheitsquadrat bleibt ein Quadrat der Fläche 1 und <code>a = Ax</code> bleibt auf dem grünen <code>√5</code>-Kreis. Bei <code>B</code> zeigt <code>BB† ≠ 1</code>, dass die Norm nicht erhalten bleibt.</p>`
        : s.h1Mat === "C"
        ? `<p><strong>Hausaufgabe 1(c):</strong> Eine komplexe Matrix ist genau dann unitär, wenn <code>C C† = 1</code> gilt — dann bleiben Normen wie <code>‖Cy‖ = ‖y‖</code> erhalten. Achte auf das komplex konjugierte Skalarprodukt <code>⟨y, y⟩ = y†y = ∑|y^k|²</code>!</p>`
        : `<p><strong>Hausaufgabe 1:</strong> Eine reelle Matrix ist genau dann orthogonal, wenn ihre Spalten paarweise senkrecht stehen <em>und</em> Länge 1 haben (Orthonormalbasis). Vergleiche im 3D-Gitter links direkt die Kantenlängen des Bildwürfels von <code>A</code> vs. <code>B</code>!</p>`
  };

  // =========================================================================
  // 2. B2 / H2: Matrixdiagonalisierung (Eigenvektor-Scanner & Ähnlichkeit)
  // =========================================================================
  const ModDiagGeneralB2H2 = {
    id: "b2_h2_diag_general",
    navGroup: "Diagonalisierung",
    code: "B2 / H2",
    badge: (s) => (s.mode.startsWith("h2") ? "Hausaufgabe 2" : "Beispielaufgabe 2"),
    badgeClass: (s) => (s.mode.startsWith("h2") ? "hw" : ""),
    title: "Matrixdiagonalisierung: Eigenvektor-Scanner & Ähnlichkeit",
    subtitle: "Suche Richtungen u, in denen Au parallel zu u liegt — und prüfe TDT⁻¹ = A vs. T⁻¹AT = D.",
    layout: "split",
    defaults: { mode: "b2a", phiDeg: 26.6, h2PhiDeg: 68, thDeg: 55, phDeg: 35, showEigenGrid: true, checkMode: "TDTinv" },
    presets: (s) => {
      if (s.mode === "b2a") {
        return [
          { label: "Eigenrichtung v₁ = (2,1)ᵀ", patch: { phiDeg: 26.57 } },
          { label: "Eigenrichtung v₂ = (3,2)ᵀ", patch: { phiDeg: 33.69 } },
          { label: "Andere Richtung (90°)", patch: { phiDeg: 90 } }
        ];
      }
      if (s.mode === "h2a") {
        return [
          { label: "Startrichtung 1", patch: { h2PhiDeg: 68 } },
          { label: "Startrichtung 2", patch: { h2PhiDeg: 115 } }
        ];
      }
      return [];
    },
    panels(s) {
      if (s.mode === "b2a") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "B2(a): Eigenvektor-Scanner u(φ) vs Au (Klicken/Ziehen)",
            caption: "Blau = Einheitskreis S¹, Rot = Bildellipse A(S¹). Genau auf den grünen Eigenrichtungen {v₁, v₂} liegen u und Au kollinear!"
          },
          {
            id: "domR",
            type: "dom",
            title: "Eigenwerte, Eigenbasis T & Konsistenzcheck",
            caption: "Vergleich zwischen TDT⁻¹ = A und T⁻¹AT = D."
          }
        ];
      }
      if (s.mode === "b2bc") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "B2(b,c): Komplexe Eigenwerte in ℂ",
            caption: "Bei B2(b) & B2(c) sind die Eigenwerte komplex (±i bzw. 2i, 1±i)."
          },
          {
            id: "domR",
            type: "dom",
            title: "B2(b) & B2(c): Lösungen & Transformationen",
            caption: "Spalten von T sind die Eigenvektoren — T⁻¹ folgt per 2×2-Formel bzw. Gauß."
          }
        ];
      }
      if (s.mode === "h2a") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "H2(a): 2D-Eigenvektor-Scanner für A (Klicken/Ziehen)",
            caption: "Ziehe u(φ) um den Kreis! Wenn u und Au exakt in dieselbe oder entgegengesetzte (180°) Richtung zeigen, hast du einen Eigenvektor gefunden."
          },
          {
            id: "domR",
            type: "dom",
            title: "Gegebene Matrizen H2(a, b) & Konsistenzchecks",
            caption: "Überprüfe deine Handrechnung am Ende mit Tr(A), det(A) und TDT⁻¹ = A."
          }
        ];
      }
      return [
        {
          id: "c3d",
          type: "3d",
          title: "H2(c): 3D-Richtungsscanner & Kollinearitäts-Heatmap auf S²",
          caption: "Kugel-Farbe = |u · Â u| (Blau = stark verdreht, Gelb/Rot = Hot-Spots nahe Eigenrichtungen). Steuere u mit den Reglern in einen Hot-Spot!"
        },
        {
          id: "domR",
          type: "dom",
          title: "Gegebene 3×3-Matrix H2(c)",
          caption: "Tipp für det(A−λ1): Entwickle geschickt nach der ersten Zeile!"
        }
      ];
    },
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Modus",
          rebuildStage: true,
          options: [
            { v: "b2a", t: "B2(a) Scanner" },
            { v: "b2bc", t: "B2(b,c) Komplex" },
            { v: "h2a", t: "H2(a,b) 2D" },
            { v: "h2c", t: "H2(c) 3D" }
          ]
        }
      ];
      if (s.mode === "b2a") {
        list.push({ type: "range", key: "phiDeg", label: "Testrichtung u(φ) (°)", min: 0, max: 360, step: 1 });
      }
      if (s.mode === "h2a") {
        list.push({ type: "range", key: "h2PhiDeg", label: "Testrichtung u (ziehen/schieben)", min: 0, max: 360, step: 1, hideValue: true, hiddenText: "suche…" });
      }
      if (s.mode === "b2a") {
        list.push({ type: "check", key: "showEigenGrid", label: "Schiefe Eigenbasis {v₁, v₂} zeigen" });
        list.push({
          type: "seg",
          key: "checkMode",
          label: "Effizienz-Check",
          options: [{ v: "TDTinv", t: "TDT⁻¹ = A" }, { v: "TinvAT", t: "T⁻¹AT = D" }]
        });
      }
      if (s.mode === "h2c") {
        list.push({ type: "range", key: "thDeg", label: "Polarwinkel θ", min: 5, max: 175, step: 2, hideValue: true, hiddenText: "suche…" });
        list.push({ type: "range", key: "phDeg", label: "Azimut φ", min: 0, max: 358, step: 2, hideValue: true, hiddenText: "suche…" });
      }
      return list;
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "b2a" || s.mode === "h2a") {
        const b = s.mode === "b2a" ? 6.8 : 2.3;
        if (!state.pL) {
          state.pL = new Plot2D(canvases.c2dL, { xMin: -b, xMax: b, yMin: -b, yMax: b });
          state.pL.attachProbe((wx, wy) => {
            const ang = Number((((Math.atan2(wy, wx) * 180) / Math.PI + 360) % 360).toFixed(1));
            if (s.mode === "b2a") s.phiDeg = ang;
            else s.h2PhiDeg = ang;
            syncUI();
          });
        }
        state.pL.setBounds(-b, b, -b, b);
        this.renderScanner2D(state.pL, s);
        this.renderDom(canvases.domR, s);
      } else if (s.mode === "b2bc") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -2.4, xMax: 2.4, yMin: -2.4, yMax: 2.4 });
        this.renderComplexEigs2D(state.pL);
        this.renderDom(canvases.domR, s);
      } else {
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 58, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderH2C3D(state.sc3d, s);
        }
        this.renderH2C3D(state.sc3d, s);
        this.renderDom(canvases.domR, s);
      }
    },
    renderScanner2D(p2d, s) {
      const m = p2d.begin();
      const isB2 = s.mode === "b2a";
      const A = isB2 ? [[-1, 6], [-2, 6]] : [[4, -6], [3, -5]];

      if (isB2 && s.showEigenGrid) {
        const { ctx, ox, oy, plotW, plotH } = m;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, plotW, plotH);
        ctx.clip();
        ctx.strokeStyle = "rgba(16,185,129,0.22)";
        ctx.lineWidth = 1.05;
        const v1 = [2, 1], v2 = [3, 2];
        for (let k = -6; k <= 6; k++) {
          const p0 = p2d.toPx(k * v1[0] - 6 * v2[0], k * v1[1] - 6 * v2[1], m);
          const p1 = p2d.toPx(k * v1[0] + 6 * v2[0], k * v1[1] + 6 * v2[1], m);
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
          const q0 = p2d.toPx(-6 * v1[0] + k * v2[0], -6 * v1[1] + k * v2[1], m);
          const q1 = p2d.toPx(6 * v1[0] + k * v2[0], 6 * v1[1] + k * v2[1], m);
          ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke();
        }
        ctx.restore();
      }

      p2d.drawGridAndAxes(m, { xStep: isB2 ? 2 : 1, yStep: isB2 ? 2 : 1, xLabel: "x¹", yLabel: "x²" });
      if (isB2) {
        drawMappedEllipse2D(p2d, m, A, { color: "rgba(220,38,38,0.45)", fill: "rgba(220,38,38,0.06)" });
      }
      drawCircle2D(p2d, m, 1, { color: "#2563eb", lineWidth: 1.5 });

      if (isB2) {
        p2d.drawPolyline(m, [[-6, -3], [6, 3]], { color: "rgba(5,150,105,0.35)", dash: [5, 3], lineWidth: 1.4 });
        p2d.drawPolyline(m, [[-6, -4], [6, 4]], { color: "rgba(5,150,105,0.35)", dash: [5, 3], lineWidth: 1.4 });
        p2d.drawArrow(m, [0, 0], [2, 1], { color: "rgba(5,150,105,0.65)", lineWidth: 2, label: "v₁", labelOffset: [8, 8] });
        p2d.drawArrow(m, [0, 0], [3, 2], { color: "rgba(5,150,105,0.65)", lineWidth: 2, label: "v₂" });
      }

      const ph = ((isB2 ? s.phiDeg : s.h2PhiDeg) * Math.PI) / 180;
      const u = [Math.cos(ph), Math.sin(ph)];
      const Au = mul2(A, u);
      const lenAu = Math.hypot(Au[0], Au[1]) || 1;
      const crossNorm = Math.abs(u[0] * Au[1] - u[1] * Au[0]) / (lenAu + 1e-9);
      const collinear = crossNorm < 0.045;
      const plotAu = isB2 ? Au : [(Au[0] / lenAu) * 1.6, (Au[1] / lenAu) * 1.6];

      if (collinear) {
        p2d.drawPolyline(m, [[-10 * u[0], -10 * u[1]], [10 * u[0], 10 * u[1]]], { color: "rgba(16,185,129,0.45)", lineWidth: 4.5 });
      }
      p2d.drawArrow(m, [0, 0], plotAu, {
        color: collinear ? "#059669" : "#dc2626",
        lineWidth: 2.8,
        label: isB2 ? (collinear ? "Au (Eigenrichtung!)" : "Au") : collinear ? "Richtung Au (Eigenrichtung!)" : "Richtung Au"
      });
      p2d.drawArrow(m, [0, 0], u, { color: "#2563eb", lineWidth: 2.6, label: "u" });
    },
    renderComplexEigs2D(p2d) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "Re(λ)", yLabel: "Im(λ)" });
      drawCircle2D(p2d, m, 1, { color: "#cbd5e1", dash: [4, 3], lineWidth: 1.3 });
      p2d.drawPoint(m, [0, 1], { color: "#d97706", radius: 6, label: "B2(b): +i", offset: [-68, -5] });
      p2d.drawPoint(m, [0, -1], { color: "#d97706", radius: 6, label: "B2(b): −i", offset: [-68, -5] });
      p2d.drawPoint(m, [0, 2], { color: "#2563eb", radius: 6, label: "B2(c): 2i" });
      p2d.drawPoint(m, [1, 1], { color: "#2563eb", radius: 6, label: "B2(c): 1+i" });
      p2d.drawPoint(m, [1, -1], { color: "#2563eb", radius: 6, label: "B2(c): 1−i" });
    },
    renderH2C3D(sc, s) {
      sc.clear();
      sc.addAxes(2.0, ["x¹", "x²", "x³"]);

      const A = [[-1, 1, 0], [1, 1, 1], [3, -1, 2]];
      sc.addParametricSurface(0, Math.PI, 16, 0, Math.PI * 2, 28, (t, p) => {
        const dir = [Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p), Math.cos(t)];
        const Adir = mul3(A, dir);
        const col = Math.abs(vecDot(dir, Adir)) / (vecLen(Adir) + 1e-9);
        const heat = Math.pow(Math.max(0, Math.min(1, col)), 12);
        return { p: dir, color: scalarColor(heat) };
      }, { alpha: 0.36, unlit: true, stroke: "rgba(148,163,184,0.14)", lineWidth: 0.45, zBias: -0.02 });

      addSphereRefCircles3D(sc, 1.0, "rgba(100,116,139,0.22)");

      const th = (s.thDeg * Math.PI) / 180;
      const ph = (s.phDeg * Math.PI) / 180;
      const u = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      const Au = mul3(A, u);
      const lenAu = vecLen(Au) || 1;
      const sinAng = vecLen(vecCross(u, Au)) / lenAu;
      const collinear = sinAng < 0.08;
      const dirAu = vecScale(Au, 1.35 / lenAu);

      sc.addArrow([0, 0, 0], dirAu, { color: collinear ? "#059669" : "#dc2626", lineWidth: 2.8, label: collinear ? "Richtung Au (Eigenrichtung!)" : "Richtung Au", zBias: 0.14 });
      sc.addArrow([0, 0, 0], u, { color: "#0f172a", lineWidth: 2.8, label: "u", zBias: 0.15 });
      sc.addPoint(u, { color: collinear ? "#059669" : "#0f172a", radius: 5, zBias: 0.17 });
      sc.render();
    },
    renderDom(root, s) {
      if (s.mode === "b2a") {
        const cmpHtml =
          s.checkMode === "TDTinv"
            ? `<div class="formula-line">T D T⁻¹ = [[2,3],[1,2]] [[2,0],[0,3]] [[2,−3],[−1,2]] = [[−1,6],[−2,6]] = A ✓</div>
               <div style="font-size:12px;color:#065f46;"><strong>Schneller (O(n²)):</strong> <code>D · M</code> multipliziert einfach Zeile <code>i</code> von <code>M</code> mit <code>λ_i</code> — ganz ohne Matrixmultiplikation mit <code>A</code>!</div>`
            : `<div class="formula-line">T⁻¹ A T = [[2,−3],[−1,2]] [[−1,6],[−2,6]] [[2,3],[1,2]] = [[2,0],[0,3]] = D ✓</div>
               <div style="font-size:12px;color:#475569;">Hier müssen zwei vollbesetzte Matrizen <code>A</code> und <code>T</code> multipliziert werden.</div>`;
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B2(a): Gegebene Matrix A &amp; Lösung</div>
            <div class="mat-board" style="padding:2px 0;">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(42px, auto));">
                <div class="mat-cell">−1</div><div class="mat-cell">6</div>
                <div class="mat-cell">−2</div><div class="mat-cell">6</div>
              </div>
            </div>
            <div class="formula-line">det(A−λ1) = λ²−5λ+6 = (λ−2)(λ−3) ⇒ λ₁=2, λ₂=3</div>
            <div class="formula-line">T = [[2, 3], [1, 2]],   T⁻¹ = [[2, −3], [−1, 2]]</div>
            <div class="metric-row"><span class="metric-label">Spur &amp; Det</span><span class="metric-value" style="white-space:nowrap;">2+3=5=Tr(A), 2·3=6=det(A) ✓</span></div>
          </div>
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Konsistenzcheck: TDT⁻¹ vs T⁻¹AT</div>
            ${cmpHtml}
          </div>
        `;
        return;
      }
      if (s.mode === "b2bc") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B2(b): A = [[−i, 0], [2, i]]</div>
            <div class="formula-line">λ₁ = +i, v₁ = (0, 1)ᵀ  |  λ₂ = −i, v₂ = 1/√2 (1, i)ᵀ</div>
            <div class="formula-line">T = [[0, 1/√2], [1, i/√2]],   T⁻¹ = [[−i, 1], [√2, 0]]</div>
          </div>
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B2(c): A = [[1,0,−1],[0,2i,0],[1,0,1]]</div>
            <div class="formula-line">λ₁ = 2i (v₁=(0,1,0)ᵀ),  λ₂,₃ = 1±i (v = (1,0,∓i)ᵀ)</div>
            <div class="formula-line">T = [[0,1,1],[1,0,0],[0,−i,i]],  T⁻¹ = [[0,1,0],[½,0,i/2],[½,0,−i/2]]</div>
          </div>
        `;
        return;
      }
      if (s.mode === "h2a") {
        const ph = (s.h2PhiDeg * Math.PI) / 180;
        const u = [Math.cos(ph), Math.sin(ph)];
        const Au = mul2([[4, -6], [3, -5]], u);
        const crossNorm = Math.abs(u[0] * Au[1] - u[1] * Au[0]) / (Math.hypot(Au[0], Au[1]) + 1e-9);
        const isCol = crossNorm < 0.045;
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H2(a): Reelle 2×2-Matrix</div>
            <div class="formula-line">A = [[4, −6], [3, −5]]</div>
            <div class="dim-badge ${isCol ? "dim-ok" : "dim-err"}" style="justify-content:center;">
              ${isCol ? "Fast kollinear (Eigenrichtung!)" : "u und Au sind noch nicht kollinear — weiterdrehen"}
            </div>
            <div style="font-size:12.5px;color:#475569;">
              Nutze für die Handrechnung immer zuerst <code>det(A − λ1) = 0</code> und prüfe danach <code>∑λ_j = Tr(A)</code>, <code>∏λ_j = det(A)</code> sowie <code>T D T⁻¹ = A</code> (Normierungsvorschrift: <code>v¹_j = 1</code>).
            </div>
          </div>
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H2(b): Warum es keinen reellen 2D-Pfeilscanner gibt</div>
            <div class="mat-board">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(64px, auto));">
                <div class="mat-cell">2−i</div><div class="mat-cell">1+i</div>
                <div class="mat-cell">2+2i</div><div class="mat-cell">−1+2i</div>
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;">
              Da <code>A</code> auf <code>ℂ²</code> (4 reelle Dimensionen) wirkt und Eigenwerte Phasen in <code>ℂ</code> drehen (wie in <code>B2(b)</code>), reicht ein reeller 2D-Kreis nicht aus.
            </div>
            <div style="font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 9px;">
              <strong>2 Fallen bei nicht-hermiteschem A ∈ ℂ^(2×2):</strong><br/>
              1. <code>A ≠ A†</code> ⇒ <strong>kein</strong> <code>T⁻¹ = T†</code>, sondern <code>2×2</code>-Inversionsformel nutzen!<br/>
              2. Beim Auflösen nach <code>v²</code> (mit <code>v¹=1</code>): komplexe Brüche mit konjugiertem Nenner erweitern (<code>z/w = z·w̄/|w|²</code>).
            </div>
          </div>
        `;
        return;
      }
      const A = [[-1, 1, 0], [1, 1, 1], [3, -1, 2]];
      const th = (s.thDeg * Math.PI) / 180;
      const ph = (s.phDeg * Math.PI) / 180;
      const u = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      const Au = mul3(A, u);
      const isCol3 = vecLen(vecCross(u, Au)) / (vecLen(Au) + 1e-9) < 0.08;
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">H2(c): Gegebene 3×3-Matrix</div>
          <div class="mat-board">
            <span class="mat-op">A =</span>
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(44px, auto));">
              <div class="mat-cell">−1</div><div class="mat-cell">1</div><div class="mat-cell rhs">0</div>
              <div class="mat-cell">1</div><div class="mat-cell">1</div><div class="mat-cell">1</div>
              <div class="mat-cell">3</div><div class="mat-cell">−1</div><div class="mat-cell">2</div>
            </div>
          </div>
          <div class="dim-badge ${isCol3 ? "dim-ok" : "dim-err"}" style="justify-content:center;">
            ${isCol3 ? "Fast kollinear (Eigenrichtung!)" : "Steuere u in einen gelb/roten Hot-Spot auf der Kugel"}
          </div>
          <div style="font-size:12.5px;color:#475569;">
            Entwickle <code>det(A − λ1)</code> nach der 1. Zeile (sie enthält eine <code>0</code>!). Die Heatmap auf der Kugel markiert Richtungen hoher Kollinearität ohne Koordinaten zu verraten.
          </div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b2a") {
        const ph = (s.phiDeg * Math.PI) / 180;
        const u = [Math.cos(ph), Math.sin(ph)];
        const Au = mul2([[-1, 6], [-2, 6]], u);
        return `
          <div class="formula-line">A = [[−1, 6], [−2, 6]]   ⇒   λ₁=2, λ₂=3</div>
          <div class="metric-row"><span class="metric-label">u(φ)</span><span class="metric-value">(${fmt(u[0], 2)}, ${fmt(u[1], 2)})ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">Au</span><span class="metric-value">(${fmt(Au[0], 2)}, ${fmt(Au[1], 2)})ᵀ</span></div>
        `;
      }
      if (s.mode === "b2bc") {
        return `
          <div class="formula-line">∑λ_j = Tr(A),   ∏λ_j = det(A)</div>
          <div class="metric-row"><span class="metric-label">B2(b) Tr / Det</span><span class="metric-value">0 / 1</span></div>
          <div class="metric-row"><span class="metric-label">B2(c) Tr / Det</span><span class="metric-value">2+2i / 4i</span></div>
        `;
      }
      return `
        <div class="formula-line">Eigenwertgleichung: A v_j = λ_j v_j,   v¹_j = 1</div>
        <div class="metric-row"><span class="metric-label">Checks</span><span class="metric-value">∑λ=Tr A, ∏λ=det A, TDT⁻¹=A</span></div>
      `;
    },
    insight: (s) => {
      if (s.mode === "b2a") {
        return `<p><strong>B2(a):</strong> Eine Diagonalisierung wechselt in die schiefe grüne Eigenbasis <code>{v₁, v₂}</code>, in der <code>A</code> nur noch entlang der Achsen um <code>λ₁ = 2</code> bzw. <code>λ₂ = 3</code> streckt.</p>`;
      }
      if (s.mode === "b2bc") {
        return `<p><strong>Komplexe Eigenwerte:</strong> Ein reeller Dreh-Streck-Block ohne Fixrichtung (wie der <code>{1,3}</code>-Block in B2c) liefert komplex-konjugierte Paare <code>1 ± i</code>; in B2c sorgt zudem der komplexe Diagonaleintrag <code>A₂₂ = 2i</code> direkt für <code>λ₁ = 2i</code> (ohne <code>−2i</code>-Partner).</p>`;
      }
      if (s.mode === "h2c") {
        return `<p><strong>Hausaufgabe 2(c):</strong> Steuere den dunklen Testvektor <code>u</code> über die beiden Regler <code>θ</code> und <code>φ</code> in einen gelb-roten Hot-Spot der Heatmap (Ziehen im 3D-Fenster dreht die Kamera). Auf einer Eigenrichtung liegt <code>Au</code> exakt parallel oder antiparallel zu <code>u</code>!</p>`;
      }
      return `<p><strong>Hausaufgabe 2:</strong> Ziehe den blauen Testvektor <code>u</code> — eine Eigenrichtung liegt genau dort vor, wo <code>u</code> und die normierte Richtung <code>Au</code> parallel (oder exakt antiparallel bei negativem Eigenwert!) auf derselben Geraden liegen.</p>`;
    }
  };

  // =========================================================================
  // 3. B3 / H3: Symmetrische & Hermitesche Matrizen (90°-Eigenbasen)
  // =========================================================================
  const ModDiagSymHermB3H3 = {
    id: "b3_h3_sym_herm",
    navGroup: "Diagonalisierung",
    code: "B3 / H3",
    badge: (s) => (s.mode === "h3" ? "Hausaufgabe 3" : "Beispielaufgabe 3"),
    badgeClass: (s) => (s.mode === "h3" ? "hw" : ""),
    title: "Symmetrische & hermitesche Matrizen (T⁻¹ = Tᵀ bzw. T†)",
    subtitle: "Warum symmetrische/hermitesche Matrizen stets reelle Eigenwerte und orthogonale Eigenbasen besitzen.",
    layout: "split",
    defaults: { mode: "b3a_cmp", normed: true, b3Sub: "b", h3Pick: "a", h3PhiDeg: 58 },
    presets: (s) => {
      if (s.mode === "b3a_cmp") {
        return [
          { label: "Normiert (T⁻¹ = Tᵀ)", patch: { normed: true } },
          { label: "Unnormiert (T̃⁻¹ ≠ T̃ᵀ)", patch: { normed: false } }
        ];
      }
      if (s.mode === "h3") {
        return [
          { label: "H3(a) 2×2 reell", patch: { h3Pick: "a" }, rebuildStage: true },
          { label: "H3(b) 3×3 reell", patch: { h3Pick: "b" }, rebuildStage: true },
          { label: "H3(c) 3×3 hermitesch", patch: { h3Pick: "c" }, rebuildStage: true }
        ];
      }
      return [];
    },
    panels(s) {
      if (s.mode === "b3a_cmp") {
        return [
          { id: "c2dL", type: "2d", title: "Vergleich: Nicht-symmetrisch B2(a) → schief (7.1°)", caption: "Ohne Symmetrie stehen die Eigenvektoren im spitzen Winkel (arccos(8/√65) ≈ 7.1°) zueinander." },
          { id: "c2dR", type: "2d", title: `Symmetrisch B3(a): 90°-Hauptachsen (${s.normed ? "normiert ⇒ T⁻¹=Tᵀ" : "unnormiert ⇒ T̃⁻¹≠T̃ᵀ"})`, caption: "Rot = λ₁v₁ (+5), Blau = λ₂v₂ (−5, umgeklappt in Q3!). Sonderfall hier: |λ₁| = |λ₂| = 5 ⇒ A(S¹) bleibt ein Kreis (im Allg. Ellipse wie H3a)." }
        ];
      }
      if (s.mode === "b3bc") {
        return [
          { id: "c2dL", type: "2d", title: "Komplexes Skalarprodukt in ℂ: ⟨v₁, v₂⟩ = 0 vs v₁ᵀ v₂ ≠ 0", caption: "Spuren vertikal versetzt: Mit Konjugation † heben sich +½ und −½ zu 0 ✓ auf; ohne † addieren sie sich zu +1 ✗." },
          { id: "domR", type: "dom", title: `B3(${s.b3Sub}): Hermitesche Eigenwerte & unitäres T`, caption: "Reelle Eigenwerte trotz komplexer Einträge und T⁻¹ = T†." }
        ];
      }
      if (s.h3Pick === "a") {
        return [
          { id: "c2dL", type: "2d", title: "H3(a): Symmetrischer Richtungsscanner (Klicken/Ziehen)", caption: "Drehe u um den Kreis: Die beiden Eigenrichtungen (u ∥ Au) stehen exakt senkrecht aufeinander!" },
          { id: "domR", type: "dom", title: "Gegebene Matrix H3(a) & Orthogonalitäts-Check", caption: "Nutze die Normierung ‖v_j‖ = 1, damit T⁻¹ = Tᵀ sofort ohne Invertieren folgt." }
        ];
      }
      if (s.h3Pick === "b") {
        return [
          { id: "c3d", type: "3d", title: "H3(b): Bild der Einheitskugel unter A (3D → flache 2D-Scheibe!)", caption: "Ziehen zum Drehen. Beobachte, wie die 3D-Kugel komplett in eine 2D-Ebene kollabiert!" },
          { id: "domR", type: "dom", title: "Gegebene Matrix H3(b)", caption: "Welche Dimension hat das Bild — und was verrät das über det(A) und einen Eigenwert?" }
        ];
      }
      return [
        { id: "domL", type: "dom", title: "H3(c): Konjugiert-symmetrische Struktur A = A†", caption: "Reelle Diagonale (grün) + konjugierte Paare (blau / mint)." },
        { id: "domR", type: "dom", title: "Blatt-08 Entscheidungsbaum & Hermitesch-Check", caption: "Wann normieren? Wann gilt T⁻¹ = Tᵀ, T† oder Gauß?" }
      ];
    },
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Modus",
          rebuildStage: true,
          options: [
            { v: "b3a_cmp", t: "B3(a) vs B2(a)" },
            { v: "b3bc", t: "B3(b,c) Hermit." },
            { v: "h3", t: "H3 (a,b,c)" }
          ]
        }
      ];
      if (s.mode === "b3a_cmp") {
        list.push({ type: "check", key: "normed", label: "Normierte Eigenvektoren (T⁻¹ = Tᵀ)" });
      } else if (s.mode === "b3bc") {
        list.push({
          type: "seg",
          key: "b3Sub",
          label: "Aufgabe",
          options: [{ v: "b", t: "B3(b) 2×2" }, { v: "c", t: "B3(c) 3×3" }]
        });
      } else {
        list.push({
          type: "seg",
          key: "h3Pick",
          label: "Teilaufgabe",
          rebuildStage: true,
          options: [{ v: "a", t: "H3(a) 2×2" }, { v: "b", t: "H3(b) 3×3" }, { v: "c", t: "H3(c) 3×3 ℂ" }]
        });
        if (s.h3Pick === "a") {
          list.push({ type: "range", key: "h3PhiDeg", label: "Testrichtung u (ziehen/schieben)", min: 0, max: 360, step: 2, hideValue: true, hiddenText: "suche…" });
        }
      }
      return list;
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "b3a_cmp") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -6.8, xMax: 6.8, yMin: -6.8, yMax: 6.8 });
        if (!state.pR) state.pR = new Plot2D(canvases.c2dR, { xMin: -6.8, xMax: 6.8, yMin: -6.8, yMax: 6.8 });
        this.renderCmpLeft(state.pL);
        this.renderCmpRight(state.pR, s);
      } else if (s.mode === "b3bc") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -0.2, xMax: 1.25, yMin: -0.65, yMax: 0.65 });
        this.renderHermInner2D(state.pL);
        this.renderB3BCDom(canvases.domR, s);
      } else if (s.h3Pick === "a") {
        if (!state.pL) {
          state.pL = new Plot2D(canvases.c2dL, { xMin: -2.2, xMax: 2.2, yMin: -2.2, yMax: 2.2 });
          state.pL.attachProbe((wx, wy) => {
            s.h3PhiDeg = Number((((Math.atan2(wy, wx) * 180) / Math.PI + 360) % 360).toFixed(1));
            syncUI();
          });
        }
        this.renderH3A2D(state.pL, s);
        this.renderH3Dom(canvases.domR, s);
      } else if (s.h3Pick === "b") {
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 58, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderH3B3D(state.sc3d);
        }
        this.renderH3B3D(state.sc3d);
        this.renderH3Dom(canvases.domR, s);
      } else {
        this.renderH3Dom(canvases.domL, s);
        this.renderH3CDecisionDom(canvases.domR);
      }
    },
    renderCmpLeft(p2d) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 2, yStep: 2, xLabel: "x¹", yLabel: "x²" });
      drawMappedEllipse2D(p2d, m, [[-1, 6], [-2, 6]], { color: "rgba(100,116,139,0.55)" });
      drawCircle2D(p2d, m, 1, { color: "#cbd5e1" });
      p2d.drawArrow(m, [0, 0], [4, 2], { color: "#059669", lineWidth: 2.6, label: "v₁", labelOffset: [8, 8] });
      p2d.drawArrow(m, [0, 0], [4.5, 3], { color: "#2563eb", lineWidth: 2.6, label: "v₂ (schief: 7.1°)" });
    },
    renderCmpRight(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 2, yStep: 2, xLabel: "x¹", yLabel: "x²" });
      drawMappedEllipse2D(p2d, m, [[3, -4], [-4, -3]], { color: "rgba(5,150,105,0.65)", fill: "rgba(16,185,129,0.08)" });
      drawCircle2D(p2d, m, 1, { color: "#94a3b8", lineWidth: 1.4 });
      const s5 = Math.sqrt(5);
      const lam1v1 = [2 * s5, -s5];
      const lam2v2 = [-s5, -2 * s5];
      drawRightAngle2D(p2d, m, lam1v1, lam2v2, 0.75, "#059669");
      p2d.drawArrow(m, [0, 0], lam1v1, { color: "#dc2626", lineWidth: 2.8, label: "λ₁v₁ (+5)" });
      p2d.drawArrow(m, [0, 0], lam2v2, { color: "#2563eb", lineWidth: 2.8, label: "λ₂v₂ (−5, 90°)" });
      if (s.normed) {
        p2d.drawArrow(m, [0, 0], [2 / s5, -1 / s5], { color: "#0f172a", lineWidth: 2.2, label: "v₁" });
        p2d.drawArrow(m, [0, 0], [1 / s5, 2 / s5], { color: "#0f172a", lineWidth: 2.2, label: "v₂ (‖v‖=1)" });
      } else {
        p2d.drawArrow(m, [0, 0], [2, -1], { color: "#d97706", dash: [4, 3], lineWidth: 2.3, label: "ṽ₁=(2,−1)ᵀ" });
        p2d.drawArrow(m, [0, 0], [2, 4], { color: "#d97706", dash: [4, 3], lineWidth: 2.3, label: "ṽ₂=(2,4)ᵀ ≠ 1" });
      }
    },
    renderHermInner2D(p2d) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "Re", yLabel: "Spur" });
      p2d.drawArrow(m, [0, 0], [0.5, 0], { color: "#2563eb", lineWidth: 2.8, label: "Term 1 (+½)", labelPos: "mid", labelOffset: [0, -14] });
      p2d.drawArrow(m, [0.5, 0.28], [0, 0.28], { color: "#059669", lineWidth: 2.8, label: "mit †: −½ ⇒ 0 ✓", labelPos: "mid", labelOffset: [0, -14] });
      p2d.drawArrow(m, [0.5, -0.28], [1.0, -0.28], { color: "#dc2626", dash: [4, 3], lineWidth: 2.2, label: "ohne †: +½ ⇒ 1 ✗", labelPos: "mid", labelOffset: [0, 16] });
      p2d.drawPoint(m, [0, 0.28], { color: "#059669", radius: 4.5 });
      p2d.drawPoint(m, [1.0, -0.28], { color: "#dc2626", radius: 4.5 });
    },
    renderB3BCDom(root, s) {
      if (s.b3Sub === "b") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B3(b): Hermitesche 2×2-Matrix</div>
            <div class="mat-board" style="padding:2px 0;">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(42px, auto));">
                <div class="mat-cell pivot">1</div><div class="mat-cell block-a">i</div>
                <div class="mat-cell block-a">−i</div><div class="mat-cell pivot">1</div>
              </div>
            </div>
            <div class="formula-line">λ₁ = 0, λ₂ = 2  (Tr=2, det=0)  |  v₁ = 1/√2 (1, i)ᵀ, v₂ = 1/√2 (1, −i)ᵀ</div>
            <div class="formula-line">T = 1/√2 [[1, 1], [i, −i]],   T⁻¹ = T† = 1/√2 [[1, −i], [1, i]]</div>
          </div>
        `;
      } else {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B3(c): Hermitesche 3×3-Matrix</div>
            <div class="mat-board" style="padding:2px 0;">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(40px, auto));">
                <div class="mat-cell pivot">1</div><div class="mat-cell">0</div><div class="mat-cell block-a">−i</div>
                <div class="mat-cell">0</div><div class="mat-cell pivot">1</div><div class="mat-cell">0</div>
                <div class="mat-cell block-a">i</div><div class="mat-cell">0</div><div class="mat-cell pivot">1</div>
              </div>
            </div>
            <div class="formula-line">λ₁=1 (v₁=(0,1,0)ᵀ),  λ₂=0 (v₂=1/√2 (1,0,−i)ᵀ),  λ₃=2 (v₃=1/√2 (1,0,i)ᵀ)</div>
            <div class="formula-line">T⁻¹ = T† = [[0, 1, 0], [1/√2, 0, i/√2], [1/√2, 0, −i/√2]]</div>
          </div>
        `;
      }
    },
    renderH3A2D(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x¹", yLabel: "x²" });
      const A = [[-1.9, 0.3], [0.3, -1.1]];
      drawCircle2D(p2d, m, 1, { color: "#2563eb", lineWidth: 1.5 });
      const ph = (s.h3PhiDeg * Math.PI) / 180;
      const u = [Math.cos(ph), Math.sin(ph)];
      const Au = mul2(A, u);
      const lenAu = Math.hypot(Au[0], Au[1]) || 1;
      const dirAu = [(Au[0] / lenAu) * 1.55, (Au[1] / lenAu) * 1.55];
      const collinear = Math.abs(u[0] * Au[1] - u[1] * Au[0]) / (lenAu + 1e-9) < 0.045;
      p2d.drawArrow(m, [0, 0], dirAu, { color: collinear ? "#059669" : "#dc2626", lineWidth: 2.8, label: collinear ? "Richtung Au (Hauptachse!)" : "Richtung Au" });
      p2d.drawArrow(m, [0, 0], u, { color: "#2563eb", lineWidth: 2.5, label: "u" });
    },
    renderH3B3D(sc) {
      sc.clear();
      sc.addAxes(2.1, ["x¹", "x²", "x³"]);
      addSphereRefCircles3D(sc, 1.0, "rgba(100,116,139,0.28)");
      const A = [[0, 1, 0], [1, -1, 1], [0, 1, 0]];
      sc.addParametricSurface(0, Math.PI, 10, 0, Math.PI * 2, 18, (t, p) => {
        const u = [Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p), Math.cos(t)];
        return { p: mul3(A, u), color: [16, 185, 129] };
      }, { alpha: 0.62 });
      sc.render();
    },
    renderH3Dom(root, s) {
      if (s.h3Pick === "a") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H3(a): Symmetrische 2×2-Matrix</div>
            <div class="mat-board">
              <span class="mat-op">A = 1/10</span>
              <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(46px, auto));">
                <div class="mat-cell">−19</div><div class="mat-cell rhs">3</div>
                <div class="mat-cell rhs">3</div><div class="mat-cell">−11</div>
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;">Finde die Eigenwerte und normiere die Eigenvektoren (<code>‖v_j‖ = 1</code>), dann gilt automatisch <code>T⁻¹ = Tᵀ</code>.</div>
          </div>
        `;
      } else if (s.h3Pick === "b") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H3(b): Symmetrische 3×3-Matrix</div>
            <div class="mat-board">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(42px, auto));">
                <div class="mat-cell">0</div><div class="mat-cell">1</div><div class="mat-cell">0</div>
                <div class="mat-cell">1</div><div class="mat-cell">−1</div><div class="mat-cell">1</div>
                <div class="mat-cell">0</div><div class="mat-cell">1</div><div class="mat-cell">0</div>
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;">Drehe das 3D-Bild links: Welche Dimension hat das Bild der Einheitskugel — und was folgt daraus für <code>det(A)</code> und einen der Eigenwerte?</div>
          </div>
        `;
      } else {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H3(c): Hermitesche 3×3-Matrix (A = A†)</div>
            <div class="mat-board">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(44px, auto));">
                <div class="mat-cell pivot">1</div><div class="mat-cell block-a">i</div><div class="mat-cell block-zero">0</div>
                <div class="mat-cell block-a">−i</div><div class="mat-cell pivot">2</div><div class="mat-cell block-b">−i</div>
                <div class="mat-cell block-zero">0</div><div class="mat-cell block-b">i</div><div class="mat-cell pivot">1</div>
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;">
              Die Diagonale ist reell (grün), und gespiegelte Nebendiagonal-Paare (blau / mint) sind exakt komplex konjugiert zueinander (<code>A† = A</code>). Beim Ausmultiplizieren von <code>det(A−λ1)</code> aufpassen: <code>−(i)(−i) = +1</code> — und Faktor <code>(1−λ)</code> zuerst ausklammern!
            </div>
          </div>
        `;
      }
    },
    renderH3CDecisionDom(root) {
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Blatt-08 Entscheidungsbaum: Welche Basis &amp; Inverse?</div>
          <table class="mini-table">
            <thead><tr><th>Matrixtyp</th><th>Normieren?</th><th>Inverse T⁻¹</th></tr></thead>
            <tbody>
              <tr><td><strong>Allgemein</strong> (<code>H2</code>)</td><td>Nein (<code>v¹=1</code>)</td><td>Per 2×2-Formel / Gauß</td></tr>
              <tr><td><strong>Symmetrisch</strong> <code>A=Aᵀ</code></td><td><strong>Ja</strong> (<code>‖v‖=1</code>)</td><td><code>T⁻¹ = Tᵀ</code> (gratis!)</td></tr>
              <tr><td><strong>Hermitesch</strong> <code>A=A†</code></td><td><strong>Ja</strong> (<code>‖v‖=1</code>)</td><td><code>T⁻¹ = T†</code> (<code>i↦−i</code> &amp; transponieren!)</td></tr>
            </tbody>
          </table>
        </div>
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Warum haben hermitesche Matrizen reelle Eigenwerte?</div>
          <div class="formula-line">λ‖v‖² = v† A v = (v† A† v)† = (v† A v)† = λ̄‖v‖²  ⇒  λ = λ̄ ∈ ℝ ✓</div>
          <div style="font-size:12px;color:#475569;">
            Und bei verschiedenen Eigenwerten stehen die Spalten automatisch komplex-orthogonal (<code>v_i† v_j = 0</code>), sodass normiert sofort <code>T† T = 1</code> gilt.
          </div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b3a_cmp") {
        return s.normed
          ? `<div class="formula-line">T = 1/√5 [[2,1],[−1,2]]  ⇒  T⁻¹ = Tᵀ = 1/√5 [[2,−1],[1,2]]</div>
             <div class="metric-row"><span class="metric-label">Eigenwerte B3(a)</span><span class="metric-value">λ₁ = 5, λ₂ = −5</span></div>`
          : `<div class="formula-line">T̃ = [[2, 2], [−1, 4]]  ⇒  T̃⁻¹ = 1/10 [[4, −2], [1, 2]] ≠ T̃ᵀ</div>
             <div class="metric-row"><span class="metric-label">Hinweis</span><span class="metric-value">Ohne Normierung gilt T⁻¹ ≠ Tᵀ!</span></div>`;
      }
      if (s.mode === "b3bc") {
        return `<div class="formula-line">⟨v_i, v_j⟩ = ∑ (v_i^k)* v_j^k = δ_ij  ⇒  T⁻¹ = T†</div>`;
      }
      return `<div class="formula-line">Symmetrisch (A=Aᵀ): T⁻¹ = Tᵀ  |  Hermitesch (A=A†): T⁻¹ = T†</div>`;
    },
    insight: (s) =>
      s.mode === "h3"
        ? `<p><strong>Hausaufgabe 3:</strong> Weil alle drei Matrizen symmetrisch bzw. hermitesch sind, stehen die Eigenvektoren zu verschiedenen Eigenwerten bereits senkrecht aufeinander — normiere sie einfach auf Länge 1 (<code>‖v_j‖ = 1</code>), um <code>T⁻¹</code> gratis als <code>Tᵀ</code> bzw. <code>T†</code> zu bekommen!</p>`
        : `<p><strong>B3(a) vs B2(a):</strong> Nicht-symmetrische Matrizen haben oft schiefe Eigenvektoren (hier nur <code>7.1°</code>). Bei symmetrischen Matrizen stehen die Hauptachsen bei <code>90°</code> — bei B3(a) bleibt <code>A(S¹)</code> nur deshalb ein Kreis (Radius 5), weil <code>|λ₁| = |λ₂| = 5</code> ist (allgemein ergibt sich eine Ellipse wie in <code>H3(a)</code>).</p>`
  };

  // =========================================================================
  // 4. B4 / H4: Parameter-Matrix A(x) & Qubit H(B, Δ)
  // =========================================================================
  const ModParamQubitB4H4 = {
    id: "b4_h4_param_qubit",
    navGroup: "Parameter & Qubit",
    code: "B4 / H4",
    badge: (s) => (s.mode === "h4" ? "Hausaufgabe 4" : "Beispielaufgabe 4"),
    badgeClass: (s) => (s.mode === "h4" ? "hw" : ""),
    title: "Parameter-Matrizen & Qubit (Eigenwert-Kreuzung vs. Avoided Crossing)",
    subtitle: "Wie Eigenwerte & Eigenvektoren auf Parameter reagieren — und warum |Δ| > 0 beim Qubit eine Null-Lücke verhindert.",
    layout: "split",
    defaults: { mode: "b4", x: 4.0, B: 0.6, dAbs: 0.8, dPhiDeg: 30 },
    presets: (s) =>
      s.mode === "b4"
        ? [
            { label: "Kontrolle x = 4", patch: { x: 4.0 } },
            { label: "Entartung x = 2", patch: { x: 2.0 } },
            { label: "Entartung x = 3", patch: { x: 3.0 } }
          ]
        : [
            { label: "Kopplung Δ = 0 (Kreuzung!)", patch: { B: 0.0, dAbs: 0.0 } },
            { label: "Avoided Crossing (B = 0, |Δ|=0.8)", patch: { B: 0.0, dAbs: 0.8 } },
            { label: "Starkes Feld (B = 2.5)", patch: { B: 2.5, dAbs: 0.8 } }
          ],
    panels(s) {
      if (s.mode === "b4") {
        return [
          { id: "c2dL", type: "2d", title: "B4: Eigenwerte λ₁(x)=x, λ₂=2, λ₃=3 (Klicken)", caption: "Bei x = 2 und x = 3 kreuzt λ₁(x) die konstanten Eigenwerte." },
          { id: "c3d", type: "3d", title: "B4: Normierte Eigenvektoren v₁, v₂(x), v₃(x) im ℝ³", caption: "Ziehen zum Drehen. Beobachte BEIDE Kollapse: bei x = 2 fällt v₂ auf v₁, und bei x = 3 fällt v₃ auf v₁!" }
        ];
      }
      return [
        {
          id: "c2dL",
          type: "2d",
          title: "H4: Geometrie des effektiven Vektors (|Δ|, B) & Länge X (Ziehen)",
          caption: "Ziehe X im Plot oder bewege B: Bei |Δ| > 0 weicht die Hypotenuse X = √(B²+|Δ|²) um mindestens |Δ| vom Ursprung aus!"
        },
        {
          id: "domR",
          type: "dom",
          title: "Qubit-Hamiltonian H(B, Δ) & Phasenfaktor Δ = |Δ|e^(iφ)",
          caption: "Oben: Diagonale ±B vs. Kopplung Δ. Unten: Phasen-Uhren für Δ und Δ̄ (Radius skaliert mit |Δ|)."
        }
      ];
    },
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b4", t: "B4: Matrix A(x)" },
            { v: "h4", t: "H4: Qubit H(B,Δ)" }
          ]
        }
      ];
      if (s.mode === "b4") {
        list.push({ type: "range", key: "x", label: "Parameter x ∈ [0, 5]", min: 0.0, max: 5.0, step: 0.1 });
      } else {
        list.push({ type: "range", key: "B", label: "Feld-Parameter B", min: -3.0, max: 3.0, step: 0.1 });
        list.push({ type: "range", key: "dAbs", label: "Kopplung |Δ|", min: 0.0, max: 1.5, step: 0.05 });
        list.push({ type: "range", key: "dPhiDeg", label: "Phase φ (°) von Δ", min: 0, max: 360, step: 15 });
      }
      return list;
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "b4") {
        if (!state.pL) {
          state.pL = new Plot2D(canvases.c2dL, { xMin: -0.2, xMax: 5.2, yMin: -0.3, yMax: 5.2 });
          state.pL.attachProbe((wx) => {
            s.x = Number(Math.max(0, Math.min(5, wx)).toFixed(1));
            syncUI();
          });
        }
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 1.15, pitch: 0.36, baseScale: 68, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderB43D(state.sc3d, s);
        }
        this.renderB42D(state.pL, s);
        this.renderB43D(state.sc3d, s);
      } else {
        if (!state.pL) {
          state.pL = new Plot2D(canvases.c2dL, { xMin: -1.4, xMax: 3.0, yMin: -3.4, yMax: 3.4 });
          state.pL.attachProbe((wx, wy) => {
            s.dAbs = Number(Math.max(0, Math.min(1.5, wx)).toFixed(2));
            s.B = Number(Math.max(-3, Math.min(3, wy)).toFixed(1));
            syncUI();
          });
        }
        this.renderH42D(state.pL, s);
        this.renderH4Dom(canvases.domR, s);
      }
    },
    renderB42D(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "x", yLabel: "λ" });
      p2d.drawPolyline(m, [[0, 0], [5, 5]], { color: "#dc2626", lineWidth: 2.5 });
      p2d.drawPolyline(m, [[0, 2], [5, 2]], { color: "#059669", lineWidth: 2.3 });
      p2d.drawPolyline(m, [[0, 3], [5, 3]], { color: "#2563eb", lineWidth: 2.3 });
      p2d.drawPolyline(m, [[s.x, -0.2], [s.x, 5.1]], { color: "#64748b", dash: [4, 3], lineWidth: 1.6 });

      const nearCross = Math.abs(s.x - 2) < 0.45 || Math.abs(s.x - 3) < 0.45;
      p2d.drawPoint(m, [s.x, s.x], { color: "#dc2626", radius: 5, label: `λ₁=${fmt(s.x, 1)}`, offset: nearCross ? [-48, -10] : [8, -10] });
      p2d.drawPoint(m, [s.x, 2], { color: "#059669", radius: 5, label: "λ₂=2", offset: [10, 14] });
      p2d.drawPoint(m, [s.x, 3], { color: "#2563eb", radius: 5, label: "λ₃=3", offset: [10, -14] });
    },
    renderB43D(sc, s) {
      sc.clear();
      sc.addAxes(1.3, ["x¹", "x²", "x³"]);
      addSphereRefCircles3D(sc, 1.0, "rgba(100,116,139,0.22)");
      const v1 = vecNorm([1, 0, -1]);
      const v2 = vecNorm([1, 2 - s.x, -1]);
      const v3 = vecNorm([1, 3 - s.x, 2 - s.x]);
      const col2 = Math.abs(s.x - 2) < 0.08;
      const col3 = Math.abs(s.x - 3) < 0.08;
      sc.addArrow([0, 0, 0], v1, { color: "#dc2626", lineWidth: 2.8, label: col2 ? "v₁ = v₂ (Kollaps x=2!)" : col3 ? "v₁ = v₃ (Kollaps x=3!)" : "v₁" });
      sc.addArrow([0, 0, 0], v2, { color: "#059669", lineWidth: 2.6, label: col2 ? null : "v₂" });
      sc.addArrow([0, 0, 0], v3, { color: "#2563eb", lineWidth: 2.6, label: col3 ? null : "v₃" });
      sc.render();
    },
    renderH42D(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "|Δ|", yLabel: "B" });
      if (s.dAbs > 0.02) {
        drawCircle2D(p2d, m, s.dAbs, { color: "rgba(217,119,6,0.45)", dash: [4, 3], lineWidth: 1.5 });
      }
      p2d.drawPolyline(m, [[s.dAbs, -3.2], [s.dAbs, 3.2]], { color: "rgba(217,119,6,0.35)", dash: [5, 3], lineWidth: 1.5 });
      if (s.dAbs > 0.04) {
        p2d.drawArrow(m, [0, 0], [s.dAbs, 0], { color: "#d97706", lineWidth: 2.4, label: "|Δ|", labelPos: "mid", labelOffset: [s.dAbs < 0.35 ? 16 : 0, 15] });
      }
      if (Math.abs(s.B) > 0.04) {
        p2d.drawArrow(m, [s.dAbs, 0], [s.dAbs, s.B], { color: "#2563eb", lineWidth: 2.4, label: "B", labelPos: "mid", labelOffset: [12, 0] });
      }
      const lenX = Math.hypot(s.dAbs, s.B);
      if (lenX > 0.06) {
        p2d.drawArrow(m, [0, 0], [s.dAbs, s.B], { color: "#7c3aed", lineWidth: 3.0, label: "X", labelPos: "mid", labelOffset: [-10, -8] });
      } else {
        p2d.drawPoint(m, [0, 0], { color: "#7c3aed", radius: 5, label: "X = 0" });
      }
      if (s.dAbs > 0.08 && lenX > 0.25) {
        const ang = Math.atan2(s.B, s.dAbs);
        if (Math.abs(ang) > 0.14) {
          const rArc = Math.min(0.5, s.dAbs * 0.6);
          const arcPts = [];
          const steps = 16;
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * ang;
            arcPts.push([rArc * Math.cos(a), rArc * Math.sin(a)]);
          }
          p2d.drawPolyline(m, arcPts, { color: "rgba(124,58,237,0.75)", lineWidth: 1.8 });
          const [ax, ay] = p2d.toPx((rArc + 0.18) * Math.cos(ang * 0.5), (rArc + 0.18) * Math.sin(ang * 0.5), m);
          const { ctx } = m;
          ctx.save();
          ctx.font = "700 12px Segoe UI, sans-serif";
          ctx.fillStyle = "#6d28d9";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("α", ax, ay);
          ctx.restore();
        }
      }
    },
    renderH4Dom(root, s) {
      const ph = (s.dPhiDeg * Math.PI) / 180;
      const reD = s.dAbs * Math.cos(ph);
      const imD = s.dAbs * Math.sin(ph);
      const X = Math.hypot(s.B, s.dAbs);
      const ratio = s.dAbs > 1e-6 ? Math.abs(s.B) / s.dAbs : Infinity;
      const regime = s.dAbs < 1e-3 ? "Δ = 0: Entkoppelte Diagonalmatrix (Kreuzung bei B = 0)" : ratio > 2 ? "|B| ≫ |Δ|: Diagonale dominiert" : "|B| ≤ |Δ|: Starke Mischung durch Δ!";
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Qubit-Matrix H(B, Δ) &amp; Phasen von Δ</div>
          <div class="mat-board">
            <span class="mat-op">H =</span>
            <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(76px, auto));">
              <div class="mat-cell rhs">${fmt(s.B, 2)}</div><div class="mat-cell block-b"><span style="text-decoration:overline;">Δ</span></div>
              <div class="mat-cell block-b">Δ</div><div class="mat-cell rhs">${fmt(-s.B, 2)}</div>
            </div>
          </div>
          <div class="formula-line">X ≡ [B² + |Δ|²]^(1/2) = ${fmt(X, 3)}   (hier ≥ |Δ| = ${fmt(s.dAbs, 2)})</div>
          <div style="font-size:12px;color:#475569;"><strong>Regime:</strong> ${regime}</div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>Algebra- &amp; Grenzfall-Check für H4(b):</strong><br/>
            1. <code>|Δ|² = X² − B² = (X + B)(X − B)</code> hilft beim Kürzen von <code>√(X ± B)</code> (Vorzeichen <code>B − X = −(X − B) ≤ 0</code> beachten!).<br/>
            2. Schau direkt auf <code>H</code> für <code>B ≪ −|Δ|</code>, <code>B = 0</code> und <code>B ≫ +|Δ|</code>: Welcher Basisvektor <code>(1,0)ᵀ</code> vs. <code>(0,1)ᵀ</code> hat jeweils die niedrigere Diagonale?
          </div>
        </div>
        <div class="phasor-grid">
          ${renderPhasorSVG(reD, imD, "Δ = |Δ|e^(iφ)", "#059669", 1.5)}
          ${renderPhasorSVG(reD, -imD, "<span style='text-decoration:overline;'>Δ</span> = |Δ|e^(−iφ)", "#7c3aed", 1.5)}
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b4") {
        const col2 = Math.abs(s.x - 2) < 0.08;
        const col3 = Math.abs(s.x - 3) < 0.08;
        const status = col2
          ? "Defektiv: v₂ = v₁ (x = 2)!"
          : col3
          ? "Defektiv: v₃ = v₁ (x = 3)!"
          : "3 lin. unabh. Eigenvektoren ✓";
        return `
          <div class="formula-line">A(x) = [[x,1,0], [1,2,1], [3−x,−1,3]]  ⇒  λ₁=x, λ₂=2, λ₃=3</div>
          <div class="metric-row"><span class="metric-label">Basis-Status</span><span class="metric-value">${status}</span></div>
          <div class="metric-row"><span class="metric-label">v₁ (unnorm.)</span><span class="metric-value">(1, 0, −1)ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">v₂ (unnorm.)</span><span class="metric-value">(1, ${fmt(2 - s.x, 1)}, −1)ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">v₃ (unnorm.)</span><span class="metric-value">(1, ${fmt(3 - s.x, 1)}, ${fmt(2 - s.x, 1)})ᵀ</span></div>
        `;
      }
      const X = Math.hypot(s.B, s.dAbs);
      const ratioStr =
        s.dAbs > 1e-6
          ? fmt(s.B / s.dAbs, 2)
          : Math.abs(s.B) <= 1e-6
          ? "0/0 (undef.)"
          : s.B > 0
          ? "+∞"
          : "−∞";
      return `
        <div class="formula-line">H = [[B, Δ̄], [Δ, −B]],   X = [B² + |Δ|²]^(1/2)</div>
        <div class="metric-row"><span class="metric-label">Länge X</span><span class="metric-value">${fmt(X, 3)}</span></div>
        <div class="metric-row"><span class="metric-label">Verhältnis B/|Δ|</span><span class="metric-value">${ratioStr}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b4"
        ? `<p><strong>B4:</strong> <em>Rechentrick:</em> Ausmultiplizieren vermeiden! Mit dem Hinweis <code>λ = x</code> bleibt <code>(x−λ)(2−λ)(3−λ)</code> direkt stehen, da die restlichen Summanden <code>(3−x)+(x−λ)−(3−λ) = 0</code> sich aufheben. Sowohl bei <code>x = 2</code> (<code>v₂ → v₁</code>) als auch bei <code>x = 3</code> (<code>v₃ → v₁</code>) verliert <code>A(x)</code> eine Eigenrichtung — anders als in <code>B5</code>!</p>`
        : `<p><strong>Hausaufgabe 4 (Qubit):</strong> Sobald Kopplung <code>|Δ| &gt; 0</code> aktiv ist, kann die Hypotenuse <code>X = √(B²+|Δ|²)</code> bei keinem <code>B</code> zu Null werden — und genau die Drehung dieses rechtwinkligen Dreiecks bewirkt, dass Eigenwerte sich abstoßen und Eigenvektoren ihre Rollen tauschen.</p>`
  };

  global.Blatt08Eigen = [
    ModOrthoUnitaryB1H1,
    ModDiagGeneralB2H2,
    ModDiagSymHermB3H3,
    ModParamQubitB4H4
  ];
})(window);
