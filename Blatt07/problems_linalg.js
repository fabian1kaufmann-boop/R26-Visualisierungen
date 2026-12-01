(function (global) {
  "use strict";

  const { Scene3D, vecAdd, vecSub, vecScale, vecDot, vecCross, vecLen, vecNorm } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function addPlaneQuad(sc, normal, rhs, center, halfSpan, color, alpha = 0.36, tag = null, tagColor = "#1e293b") {
    const n2 = vecDot(normal, normal);
    if (n2 < 1e-10) return;
    const n = vecNorm(normal);
    const ref = Math.abs(n[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
    const u = vecNorm(vecCross(n, ref));
    const v = vecCross(n, u);
    const proj = (rhs - vecDot(normal, center)) / n2;
    const p0 = vecAdd(center, vecScale(normal, proj));

    const segs = 4;
    for (let i = 0; i < segs; i++) {
      const a0 = -halfSpan + (2 * halfSpan * i) / segs;
      const a1 = -halfSpan + (2 * halfSpan * (i + 1)) / segs;
      for (let j = 0; j < segs; j++) {
        const b0 = -halfSpan + (2 * halfSpan * j) / segs;
        const b1 = -halfSpan + (2 * halfSpan * (j + 1)) / segs;
        const q1 = vecAdd(p0, vecAdd(vecScale(u, a0), vecScale(v, b0)));
        const q2 = vecAdd(p0, vecAdd(vecScale(u, a1), vecScale(v, b0)));
        const q3 = vecAdd(p0, vecAdd(vecScale(u, a1), vecScale(v, b1)));
        const q4 = vecAdd(p0, vecAdd(vecScale(u, a0), vecScale(v, b1)));
        sc.addPolygon([q1, q2, q3, q4], { color, alpha, unlit: true });
      }
    }
    if (tag) {
      const corner = vecAdd(p0, vecAdd(vecScale(u, halfSpan * 0.86), vecScale(v, halfSpan * 0.86)));
      sc.addText(corner, tag, { color: tagColor, font: "700 12px ui-monospace, Consolas, monospace", zBias: 0.16 });
    }
  }

  function addPlaneIntersectionLine(sc, n1, d1, n2, d2, center, halfSpan, opts = {}) {
    const dir = vecCross(n1, n2);
    const det = vecDot(dir, dir);
    if (det < 1e-8) return false;
    const a11 = vecDot(n1, n1);
    const a12 = vecDot(n1, n2);
    const a22 = vecDot(n2, n2);
    const r1 = d1 - vecDot(n1, center);
    const r2 = d2 - vecDot(n2, center);
    const alpha = (r1 * a22 - r2 * a12) / det;
    const beta = (a11 * r2 - a12 * r1) / det;
    const p0 = vecAdd(center, vecAdd(vecScale(n1, alpha), vecScale(n2, beta)));
    if (vecLen(vecSub(p0, center)) > halfSpan * 1.75) return false;
    const dHat = vecNorm(dir);
    const L = halfSpan * 1.15;
    sc.addLine(vecSub(p0, vecScale(dHat, L)), vecAdd(p0, vecScale(dHat, L)), {
      color: opts.color || "#1e293b",
      lineWidth: opts.lineWidth || 2.5,
      dash: opts.dash || null,
      zBias: 0.09
    });
    return true;
  }

  function addPlaneOutline(sc, normal, rhs, center, halfSpan, color, dash = [5, 4]) {
    const n2 = vecDot(normal, normal);
    if (n2 < 1e-10) return;
    const n = vecNorm(normal);
    const ref = Math.abs(n[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
    const u = vecNorm(vecCross(n, ref));
    const v = vecCross(n, u);
    const proj = (rhs - vecDot(normal, center)) / n2;
    const p0 = vecAdd(center, vecScale(normal, proj));
    const c0 = vecAdd(p0, vecAdd(vecScale(u, -halfSpan), vecScale(v, -halfSpan)));
    const c1 = vecAdd(p0, vecAdd(vecScale(u, halfSpan), vecScale(v, -halfSpan)));
    const c2 = vecAdd(p0, vecAdd(vecScale(u, halfSpan), vecScale(v, halfSpan)));
    const c3 = vecAdd(p0, vecAdd(vecScale(u, -halfSpan), vecScale(v, halfSpan)));
    const pts = [c0, c1, c2, c3];
    for (let i = 0; i < 4; i++) {
      sc.addLine(pts[i], pts[(i + 1) % 4], { color, lineWidth: 1.6, dash, zBias: 0.05 });
    }
  }

  function interpolatePlaneEq(eqA, eqB, t) {
    if (!eqA && !eqB) return null;
    if (!eqA) return { eq: eqB, alphaMul: t, vanished: false };
    const lenA = vecLen(eqA.slice(0, 3));
    const lenB = eqB ? vecLen(eqB.slice(0, 3)) : 0;
    if (lenA < 1e-9) return eqB ? { eq: eqB, alphaMul: t, vanished: false } : null;
    if (!eqB || lenB < 1e-9) {
      return {
        eq: [eqA[0], eqA[1], eqA[2], eqA[3] + t * 2.5 * lenA],
        alphaMul: Math.max(0, 1 - t),
        vanished: t > 0.85
      };
    }
    const uA = eqA.map((v) => v / lenA);
    let uB = eqB.map((v) => v / lenB);
    if (uA[0] * uB[0] + uA[1] * uB[1] + uA[2] * uB[2] < 0) {
      uB = uB.map((v) => -v);
    }
    return {
      eq: uA.map((v, i) => (1 - t) * v + t * uB[i]),
      alphaMul: 1,
      vanished: false
    };
  }

  function planesDiffer(eqA, eqB) {
    if (!eqA && !eqB) return false;
    if (!eqA || !eqB) return true;
    const lenA = vecLen(eqA.slice(0, 3));
    const lenB = vecLen(eqB.slice(0, 3));
    if (lenA < 1e-9 || lenB < 1e-9) return Math.abs(lenA - lenB) > 1e-6;
    const uA = eqA.map((v) => v / lenA);
    let uB = eqB.map((v) => v / lenB);
    const dot = uA[0] * uB[0] + uA[1] * uB[1] + uA[2] * uB[2];
    if (dot < 0) uB = uB.map((v) => -v);
    return Math.abs(dot) < 0.9995 || Math.abs(uA[3] - uB[3]) > 1e-3;
  }

  function rodrigues(v, axis, theta) {
    const n = vecNorm(axis);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const ndv = vecDot(n, v);
    const ncv = vecCross(n, v);
    return [
      v[0] * c + ncv[0] * s + n[0] * ndv * (1 - c),
      v[1] * c + ncv[1] * s + n[1] * ndv * (1 - c),
      v[2] * c + ncv[2] * s + n[2] * ndv * (1 - c)
    ];
  }

  function add3DArc(sc, pStart, axis, theta, opts = {}) {
    if (Math.abs(theta) < 0.04) return;
    const steps = 18;
    let prev = pStart;
    for (let k = 1; k <= steps; k++) {
      const cur = rodrigues(pStart, axis, (theta * k) / steps);
      if (k === steps && opts.arrow !== false) {
        sc.addArrow(prev, cur, {
          color: opts.color || "#7c3aed",
          lineWidth: opts.lineWidth || 2.0,
          headSize: 7,
          zBias: 0.1
        });
      } else {
        sc.addLine(prev, cur, {
          color: opts.color || "#7c3aed",
          lineWidth: opts.lineWidth || 2.0,
          dash: opts.dash || null,
          zBias: 0.1
        });
      }
      prev = cur;
    }
  }

  function draw2DArc(p2d, m, radius, ang0, ang1, opts = {}) {
    if (Math.abs(ang1 - ang0) < 0.03) return;
    const { ctx } = m;
    const steps = 24;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = ang0 + ((ang1 - ang0) * i) / steps;
      const [px, py] = p2d.toPx(radius * Math.cos(a), radius * Math.sin(a), m);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = opts.color || "#475569";
    ctx.lineWidth = opts.lineWidth || 1.6;
    if (opts.dash) ctx.setLineDash(opts.dash);
    ctx.stroke();
    ctx.setLineDash([]);

    if (opts.arrow) {
      const aPrev = ang0 + (ang1 - ang0) * 0.92;
      const [x1, y1] = p2d.toPx(radius * Math.cos(aPrev), radius * Math.sin(aPrev), m);
      const [x2, y2] = p2d.toPx(radius * Math.cos(ang1), radius * Math.sin(ang1), m);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const hs = 6.5;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - hs * Math.cos(ang - 0.45), y2 - hs * Math.sin(ang - 0.45));
      ctx.lineTo(x2 - hs * Math.cos(ang + 0.45), y2 - hs * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fillStyle = opts.color || "#475569";
      ctx.fill();
    }

    if (opts.label) {
      const aMid = 0.5 * (ang0 + ang1);
      const rLab = radius + (opts.labelPad !== undefined ? opts.labelPad : 0.11);
      const [lx, ly] = p2d.toPx(rLab * Math.cos(aMid), rLab * Math.sin(aMid), m);
      ctx.font = opts.font || "700 12px Segoe UI, sans-serif";
      ctx.fillStyle = opts.color || "#334155";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.label, lx, ly);
    }
    ctx.restore();
  }

  function drawRightAngle2D(p2d, m, vertex, uDir, vDir, size, color = "#475569") {
    const p1 = [vertex[0] + uDir[0] * size, vertex[1] + uDir[1] * size];
    const p12 = [p1[0] + vDir[0] * size, p1[1] + vDir[1] * size];
    const p2 = [vertex[0] + vDir[0] * size, vertex[1] + vDir[1] * size];
    p2d.drawPolyline(m, [p1, p12, p2], { color, lineWidth: 1.3 });
  }

  function addParallelepiped(sc, c1, c2, c3, color = [59, 130, 246], labels = ["s₁", "s₂", "s₃"]) {
    const O = [0, 0, 0];
    const P12 = vecAdd(c1, c2);
    const P13 = vecAdd(c1, c3);
    const P23 = vecAdd(c2, c3);
    const P123 = vecAdd(P12, c3);

    const faces = [
      [O, c1, P12, c2],
      [c3, P13, P123, P23],
      [O, c1, P13, c3],
      [c2, P12, P123, P23],
      [O, c2, P23, c3],
      [c1, P12, P123, P13]
    ];
    for (const f of faces) {
      sc.addPolygon(f, { color, alpha: 0.34, stroke: "rgba(30, 58, 138, 0.45)", lineWidth: 1.2 });
    }
    sc.addArrow(O, c1, { color: "#dc2626", lineWidth: 2.6, label: labels[0] });
    sc.addArrow(O, c2, { color: "#059669", lineWidth: 2.6, label: labels[1] });
    sc.addArrow(O, c3, { color: "#2563eb", lineWidth: 2.6, label: labels[2] });
  }

  // =========================================================================
  // 1. B1 / H1: Gauß-Algorithmus, Matrix-Inversion & 3D-Ebenen
  // =========================================================================
  const B1_STEPS_A = [
    {
      label: "Start [A | b]",
      op: "Ausgangssystem Ax = b",
      geoNote: "Ausgangslage: drei schief im Raum liegende Ebenen.",
      eqs: [[3, 2, -1, 1], [2, -2, 4, -2], [-1, 0.5, -1, 0]],
      rows: [
        ["3", "2", "−1", "1"],
        ["2", "−2", "4", "−2"],
        ["−1", "1/2", "−1", "0"]
      ],
      pivots: [[0, 0]]
    },
    {
      label: "Schritt 1 (Spalte 1)",
      op: "[2]→½(3[2]−2[1]),  [3]→6[3]+2[1]",
      geoNote: "Nullen in Spalte 1: Ebenen [2] & [3] kippen um ihre Schnittgerade mit [1], bis sie parallel zur x¹-Achse liegen.",
      eqs: [[3, 2, -1, 1], [0, -5, 7, -4], [0, 7, -8, 2]],
      rows: [
        ["3", "2", "−1", "1"],
        ["0", "−5", "7", "−4"],
        ["0", "7", "−8", "2"]
      ],
      pivots: [[1, 1]]
    },
    {
      label: "Schritt 2 (Stufenform)",
      op: "[1]→⅓(5[1]+2[2]),  [2]→−[2],  [3]→⅑(7[2]+5[3])",
      geoNote: "Stufenform: [1] kippt parallel zur x²-Achse, [3] kippt waagerecht (x³ = −2 direkt ablesbar!).",
      eqs: [[5, 0, 3, -1], [0, 5, -7, 4], [0, 0, 1, -2]],
      rows: [
        ["5", "0", "3", "−1"],
        ["0", "5", "−7", "4"],
        ["0", "0", "1", "−2"]
      ],
      pivots: [[2, 2]]
    },
    {
      label: "Schritt 3 (Diagonalform)",
      op: "[1]→⅕([1]−3[3]),  [2]→⅕([2]+7[3])",
      geoNote: "Diagonalform: Alle 3 Ebenen stehen jetzt senkrecht auf den Koordinatenachsen (x¹=1, x²=−2, x³=−2) — am selben Schnittpunkt!",
      eqs: [[1, 0, 0, 1], [0, 1, 0, -2], [0, 0, 1, -2]],
      rows: [
        ["1", "0", "0", "1"],
        ["0", "1", "0", "−2"],
        ["0", "0", "1", "−2"]
      ],
      pivots: [[0, 0], [1, 1], [2, 2]]
    }
  ];

  const B1_STEPS_B = [
    {
      label: "Start (2 Gleichungen)",
      op: "Unterste Gleichung entfernt",
      geoNote: "Zwei Ebenen schneiden sich in einer festen Geraden x(λ).",
      eqs: [[3, 2, -1, 1], [2, -2, 4, -2]],
      rows: [
        ["3", "2", "−1", "1"],
        ["2", "−2", "4", "−2"]
      ],
      pivots: [[0, 0]]
    },
    {
      label: "Schritt 1",
      op: "[2] → ½(3[2] − 2[1])",
      geoNote: "[2] kippt um die Lösungsgerade, bis sie parallel zur x¹-Achse liegt — die Schnittgerade bleibt exakt dieselbe!",
      eqs: [[3, 2, -1, 1], [0, -5, 7, -4]],
      rows: [
        ["3", "2", "−1", "1"],
        ["0", "−5", "7", "−4"]
      ],
      pivots: [[1, 1]]
    },
    {
      label: "Schritt 2 (x³ = λ setzen)",
      op: "Ergänze [3]: 0·x¹ + 0·x² + 1·x³ = λ",
      geoNote: "Neue Ebene [3] (waagerecht, x³ = λ) wählt einen Punkt x(λ) auf der Geraden aus.",
      eqs: (lam) => [[3, 2, -1, 1], [0, -5, 7, -4], [0, 0, 1, lam]],
      rows: [
        ["3", "2", "−1", "1"],
        ["0", "−5", "7", "−4"],
        ["0", "0", "1", "λ"]
      ],
      pivots: [[2, 2]]
    },
    {
      label: "Schritt 3 (Gerade x(λ))",
      op: "Auflösen liefert 1-parametrige Lösungsgerade",
      geoNote: "Alle 3 Ebenen schnappen in die Achsenwände um den Punkt x(λ) ein — bewege λ!",
      eqs: (lam) => [[1, 0, 0, -0.2 - 0.6 * lam], [0, 1, 0, 0.8 + 1.4 * lam], [0, 0, 1, lam]],
      rows: [
        ["1", "0", "0", "−⅕(1+3λ)"],
        ["0", "1", "0", "⅕(4+7λ)"],
        ["0", "0", "1", "λ"]
      ],
      pivots: [[0, 0], [1, 1], [2, 2]]
    }
  ];

  const B1_STEPS_C = [
    {
      label: "Start (neue 3. Gl.)",
      op: "−x¹ + 2/7 x² − x³ = 0",
      geoNote: "Drei Ebenen bilden ein offenes Dreiecksprisma (3 parallele Schnittkanten, kein gemeinsamer Punkt).",
      eqs: [[3, 2, -1, 1], [2, -2, 4, -2], [-1, 2 / 7, -1, 0]],
      rows: [
        ["3", "2", "−1", "1"],
        ["2", "−2", "4", "−2"],
        ["−1", "2/7", "−1", "0"]
      ],
      pivots: [[0, 0]]
    },
    {
      label: "Schritt 1",
      op: "[2]→½(3[2]−2[1]),  [3]→6[3]+2[1]",
      geoNote: "[2] und [3] kippen parallel zur x¹-Achse — und liegen jetzt exakt parallel zueinander mit Lücke!",
      eqs: [[3, 2, -1, 1], [0, -5, 7, -4], [0, 40 / 7, -8, 2]],
      rows: [
        ["3", "2", "−1", "1"],
        ["0", "−5", "7", "−4"],
        ["0", "40/7", "−8", "2"]
      ],
      pivots: [[1, 1]]
    },
    {
      label: "Schritt 2 (Widerspruch!)",
      op: "[3] → 8[2] + 7[3]",
      geoNote: "Widerspruch 0 = −18: Der Normalenvektor von [3] kollabiert zu 0, Ebene [3] verschwindet ins Unendliche!",
      eqs: [[5, 0, 3, -1], [0, 5, -7, 4], [0, 0, 0, -18]],
      rows: [
        ["5", "0", "3", "−1"],
        ["0", "5", "−7", "4"],
        ["0", "0", "0", "−18"]
      ],
      warnRow: 2
    }
  ];

  const B1_STEPS_D = [
    {
      label: "Start [A | 1]",
      op: "Erweiterte 3×6-Matrix",
      geoNote: "Ausgangslage (linke Seite A): drei schief im Raum liegende Ebenen.",
      eqs: [[3, 2, -1, 1], [2, -2, 4, -2], [-1, 0.5, -1, 0]],
      rows: [
        ["3", "2", "−1", "1", "0", "0"],
        ["2", "−2", "4", "0", "1", "0"],
        ["−1", "1/2", "−1", "0", "0", "1"]
      ]
    },
    {
      label: "Schritt 1",
      op: "[2]→½(3[2]−2[1]),  [3]→6[3]+2[1]",
      geoNote: "Ebenen [2] & [3] kippen parallel zur x¹-Achse (derselbe Ablauf auf der linken Seite A wie bei Ax = b).",
      eqs: [[3, 2, -1, 1], [0, -5, 7, -4], [0, 7, -8, 2]],
      rows: [
        ["3", "2", "−1", "1", "0", "0"],
        ["0", "−5", "7", "−1", "3/2", "0"],
        ["0", "7", "−8", "2", "0", "6"]
      ]
    },
    {
      label: "Schritt 2 (Stufenform)",
      op: "[1]→⅓(5[1]+2[2]),  [2]→−[2],  [3]→⅑(7[2]+5[3])",
      geoNote: "Stufenform: [1] steht senkrecht auf x¹/x³, [3] liegt waagerecht.",
      eqs: [[5, 0, 3, -1], [0, 5, -7, 4], [0, 0, 1, -2]],
      rows: [
        ["5", "0", "3", "1", "1", "0"],
        ["0", "5", "−7", "1", "−3/2", "0"],
        ["0", "0", "1", "1/3", "7/6", "10/3"]
      ]
    },
    {
      label: "Schritt 3 [1 | A⁻¹]",
      op: "[1]→⅕([1]−3[3]),  [2]→⅕([2]+7[3])",
      geoNote: "Links entsteht die Einheitsmatrix 1 (drei orthogonale Koordinatenwände) — rechts steht A⁻¹!",
      eqs: [[1, 0, 0, 1], [0, 1, 0, -2], [0, 0, 1, -2]],
      rows: [
        ["1", "0", "0", "0", "−1/2", "−2"],
        ["0", "1", "0", "2/3", "4/3", "14/3"],
        ["0", "0", "1", "1/3", "7/6", "10/3"]
      ]
    }
  ];

  const ModGaussB1H1 = {
    id: "b1_h1_gauss",
    navGroup: "Gleichungssysteme & Inverse",
    code: "B1 / H1",
    badge: (s) => (s.mode === "h1" ? "Hausaufgabe 1" : "Beispielaufgabe 1"),
    badgeClass: (s) => (s.mode === "h1" ? "hw" : ""),
    title: "Gauß-Algorithmus, Matrix-Inversion & 3D-Ebenen",
    subtitle: "Geometrische Bedeutung von Ax = b als Schnitt dreier Ebenen im ℝ³ (eindeutig, Gerade oder Widerspruch).",
    layout: "split",
    defaults: { mode: "b1a", step: 0, morph: 1.0, lam: -1.0, a: 2.0, h1Right: "b", h1k: 0.0 },
    presets: (s) =>
      s.mode === "h1"
        ? [
            { label: "Kontrollwert a = 2 (k = 0)", patch: { a: 2.0, h1k: 0.0 } },
            { label: "Ebenenbüschel-Test (k = −0.5)", patch: { a: 2.0, h1k: -0.5 } }
          ]
        : [
            { label: "B1(a) Eindeutig", patch: { mode: "b1a", step: 3, morph: 1.0 } },
            { label: "B1(b) Gerade (∞)", patch: { mode: "b1b", step: 3, morph: 1.0 } },
            { label: "B1(c) Widerspruch (0)", patch: { mode: "b1c", step: 2, morph: 1.0 } },
            { label: "B1(d) Inversion [A|1]", patch: { mode: "b1d", step: 3, morph: 1.0 } }
          ],
    panels: (s) => [
      {
        id: "c3d",
        type: "3d",
        title: "3D-Ebenen der Gleichungen im ℝ³",
        caption:
          s.mode === "h1"
            ? "Ziehen zum Drehen. Beobachte die feste Kipp-Achse E₁∩E₂, wenn du Test-Operation k ≠ 0 wählst."
            : "Ziehen zum Drehen. Jede Gauß-Umformung kippt Ebenen um ihre feste Schnittgerade (gelbe Kipp-Achse)."
      },
      {
        id: "mat",
        type: "dom",
        title: "Erweiterte Koeffizientenmatrix",
        caption:
          s.mode === "h1"
            ? "Nutze den Regler k links/rechts, um eine reversible Zeilenoperation [2] → [2] + k·[1] live zu testen."
            : "Klicke auf Start → Schritt 1 → 2 → 3 und verfolge live, wie sich die 3D-Ebenen zu Achsenwänden ausrichten."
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
            { v: "b1a", t: "B1(a)" },
            { v: "b1b", t: "B1(b)" },
            { v: "b1c", t: "B1(c)" },
            { v: "b1d", t: "B1(d) A⁻¹" },
            { v: "h1", t: "H1 (HA)" }
          ]
        }
      ];
      if (s.mode === "h1") {
        list.push({ type: "range", key: "a", label: "Parameter a ∈ [−3, 3]", min: -3.0, max: 3.0, step: 0.1 });
        list.push({ type: "range", key: "h1k", label: "Test-Zeilenop: [2] → [2] + k·[1]", min: -2.0, max: 2.0, step: 0.1 });
        list.push({
          type: "seg",
          key: "h1Right",
          label: "Erweiterte Matrix",
          options: [{ v: "b", t: "[A(a) | b]" }, { v: "I", t: "[A(a) | 1]" }]
        });
      } else {
        list.push({ type: "range", key: "morph", label: "Schritt-Übergang (vorher → aktuell)", min: 0.0, max: 1.0, step: 0.02 });
        if (s.mode === "b1b") {
          list.push({ type: "range", key: "lam", label: "Parameter λ (für x³ = λ)", min: -2.5, max: 1.5, step: 0.1 });
        }
      }
      return list;
    },
    getB1Steps(mode) {
      if (mode === "b1a") return B1_STEPS_A;
      if (mode === "b1b") return B1_STEPS_B;
      if (mode === "b1c") return B1_STEPS_C;
      return B1_STEPS_D;
    },
    startStepAnim(s, state, fromStep) {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      if (fromStep === s.step) {
        state.animT = null;
        return;
      }
      state.fromStep = fromStep;
      state.animT = 0;
      const t0 = performance.now();
      const dur = 520;
      const tick = (now) => {
        if (!state.sc3d || !state.sc3d.canvas || !state.sc3d.canvas.isConnected) {
          state.rafId = null;
          state.animT = null;
          return;
        }
        const raw = Math.min(1, (now - t0) / dur);
        state.animT = 1 - Math.pow(1 - raw, 3);
        this.render3D(state.sc3d, s, state);
        if (raw < 1) {
          state.rafId = requestAnimationFrame(tick);
        } else {
          state.rafId = null;
          state.animT = null;
          this.render3D(state.sc3d, s, state);
        }
      };
      state.rafId = requestAnimationFrame(tick);
    },
    render(canvases, s, state, syncUI) {
      if (!state.sc3d) {
        state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 48, target: [0.2, -0.5, -0.5] });
        state.sc3d.onRender = () => this.render3D(state.sc3d, s, state);
      }

      if (s.mode !== "h1") {
        const steps = this.getB1Steps(s.mode);
        if (s.step >= steps.length) s.step = steps.length - 1;
      }

      if (state.lastMode === undefined) {
        state.lastMode = s.mode;
        state.lastStep = s.step;
        state.lastMorph = s.morph;
        state.fromStep = Math.max(0, s.step - 1);
      } else if (state.lastMode !== s.mode) {
        if (state.rafId) cancelAnimationFrame(state.rafId);
        state.rafId = null;
        state.animT = null;
        state.fromStep = Math.max(0, s.step - 1);
        state.lastMode = s.mode;
        state.lastStep = s.step;
        state.lastMorph = s.morph;
      } else if (s.mode !== "h1" && state.lastStep !== s.step) {
        const prev = state.lastStep;
        state.lastStep = s.step;
        state.lastMorph = s.morph;
        this.startStepAnim(s, state, prev);
      } else if (s.mode !== "h1" && Math.abs((state.lastMorph ?? s.morph) - s.morph) > 1e-6) {
        if (state.rafId) cancelAnimationFrame(state.rafId);
        state.rafId = null;
        state.animT = null;
        state.fromStep = Math.max(0, s.step - 1);
        state.lastMorph = s.morph;
      }

      this.render3D(state.sc3d, s, state);
      this.renderDom(canvases.mat, s, syncUI, state);
    },
    render3D(sc, s, state) {
      sc.clear();
      if (s.mode === "h1") {
        sc.target = [0, 0, 0];
        sc.baseScale = 52;
        sc.addAxes(3.0, ["x¹", "x²", "x³"]);
        const a = s.a;
        const k = s.h1k || 0;
        const n1 = [a, 1, 1], d1 = 1;
        const n2Orig = [1, a, 1], d2Orig = -2;
        const n2 = [1 + k * a, a + k, 1 + k], d2 = -2 + k * 1;
        const n3 = [1, 1, a], d3 = 1;

        addPlaneQuad(sc, n1, d1, [0, 0, 0], 2.2, [220, 38, 38], 0.30, "[1]", "#991b1b");
        addPlaneQuad(sc, n2, d2, [0, 0, 0], 2.2, [37, 99, 235], 0.34, "[2]", "#1e40af");
        addPlaneQuad(sc, n3, d3, [0, 0, 0], 2.2, [16, 185, 129], 0.30, "[3]", "#065f46");

        if (Math.abs(k) > 1e-4) {
          addPlaneOutline(sc, n2Orig, d2Orig, [0, 0, 0], 2.2, "rgba(37, 99, 235, 0.55)");
          addPlaneIntersectionLine(sc, n1, d1, n2Orig, d2Orig, [0, 0, 0], 2.2, { color: "#f59e0b", lineWidth: 3.4 });
          addPlaneIntersectionLine(sc, n2, d2, n3, d3, [0, 0, 0], 2.2, { color: "#1e293b", lineWidth: 2.2 });
          addPlaneIntersectionLine(sc, n3, d3, n1, d1, [0, 0, 0], 2.2, { color: "#1e293b", lineWidth: 2.2 });
        } else {
          addPlaneIntersectionLine(sc, n1, d1, n2, d2, [0, 0, 0], 2.2, { color: "#1e293b", lineWidth: 2.3 });
          addPlaneIntersectionLine(sc, n2, d2, n3, d3, [0, 0, 0], 2.2, { color: "#1e293b", lineWidth: 2.3 });
          addPlaneIntersectionLine(sc, n3, d3, n1, d1, [0, 0, 0], 2.2, { color: "#1e293b", lineWidth: 2.3 });
        }
        sc.render();
        return;
      }

      sc.target = [0.4, -1.2, -1.2];
      sc.baseScale = 44;
      sc.addAxes(3.2, ["x¹", "x²", "x³"]);

      const steps = this.getB1Steps(s.mode);
      const stepIdx = Math.min(steps.length - 1, s.step);
      const isAnim = state && state.animT !== null && state.animT !== undefined;
      const t = isAnim ? state.animT : s.morph;
      const prevIdx = isAnim && state.fromStep !== undefined ? Math.min(steps.length - 1, state.fromStep) : Math.max(0, stepIdx - 1);

      const getEqs = (stObj) => (typeof stObj.eqs === "function" ? stObj.eqs(s.lam) : stObj.eqs);
      const prevEqs = getEqs(steps[prevIdx]);
      const currEqs = getEqs(steps[stepIdx]);

      const ctr = s.mode === "b1b" && stepIdx >= 2
        ? [-0.2 - 0.6 * s.lam, 0.8 + 1.4 * s.lam, s.lam]
        : [1, -2, -2];
      if (s.mode === "b1b") sc.target = [0.1, -0.3, -0.8];

      const planeColors = [
        [220, 38, 38],
        [37, 99, 235],
        s.mode === "b1c" ? [217, 119, 6] : [16, 185, 129]
      ];
      const tagColors = ["#991b1b", "#1e40af", s.mode === "b1c" ? "#92400e" : "#065f46"];
      const activePlanes = [null, null, null];

      for (let i = 0; i < 3; i++) {
        const eqA = prevEqs[i] || null;
        const eqB = currEqs[i] || null;
        const res = interpolatePlaneEq(eqA, eqB, stepIdx === prevIdx ? 1 : t);
        if (res && res.alphaMul > 0.02) {
          const baseAlpha = s.mode === "b1c" && i === 2 ? 0.36 : 0.31;
          const nVec = res.eq.slice(0, 3);
          addPlaneQuad(sc, nVec, res.eq[3], ctr, 2.4, planeColors[i], baseAlpha * res.alphaMul, `[${i + 1}]`, tagColors[i]);
          if (!res.vanished && res.alphaMul > 0.25 && vecLen(nVec) > 1e-6) {
            activePlanes[i] = res.eq;
          }
        }
        if (stepIdx !== prevIdx && eqA && planesDiffer(eqA, eqB)) {
          addPlaneOutline(sc, eqA.slice(0, 3), eqA[3], ctr, 2.4, `rgba(${planeColors[i][0]},${planeColors[i][1]},${planeColors[i][2]},0.5)`);
          if (eqB && vecLen(eqB.slice(0, 3)) > 1e-6) {
            addPlaneIntersectionLine(sc, eqA.slice(0, 3), eqA[3], eqB.slice(0, 3), eqB[3], ctr, 2.4, {
              color: "#f59e0b",
              lineWidth: 3.1
            });
          }
        }
      }

      if (s.mode === "b1a" || s.mode === "b1d") {
        const pairs = [[0, 1], [1, 2], [2, 0]];
        for (const [i, j] of pairs) {
          if (activePlanes[i] && activePlanes[j]) {
            addPlaneIntersectionLine(sc, activePlanes[i].slice(0, 3), activePlanes[i][3], activePlanes[j].slice(0, 3), activePlanes[j][3], ctr, 2.4, {
              color: "#334155",
              lineWidth: 2.1
            });
          }
        }
        sc.addPoint([1, -2, -2], { color: "#0f172a", radius: 6.0, label: "Schnittpunkt x = (1, −2, −2)ᵀ" });
      } else if (s.mode === "b1b") {
        addPlaneIntersectionLine(sc, [3, 2, -1], 1, [2, -2, 4], -2, [1, -2, -2], 2.6, { color: "#059669", lineWidth: 3.6 });
        if (stepIdx >= 2) {
          const ptL = [-0.2 - 0.6 * s.lam, 0.8 + 1.4 * s.lam, s.lam];
          sc.addPoint(ptL, { color: "#059669", radius: 5.8, label: `x(${fmt(s.lam, 1)})` });
        } else {
          sc.addPoint([-0.2, 0.8, 0], { color: "#059669", radius: 5.0, label: "Schnittgerade x(λ)" });
        }
      } else {
        const pairs = [[0, 1], [1, 2], [2, 0]];
        for (const [i, j] of pairs) {
          if (activePlanes[i] && activePlanes[j]) {
            addPlaneIntersectionLine(sc, activePlanes[i].slice(0, 3), activePlanes[i][3], activePlanes[j].slice(0, 3), activePlanes[j][3], ctr, 2.4, {
              color: "#b45309",
              lineWidth: 2.4
            });
          }
        }
        if (stepIdx === 2 && t > 0.55) {
          sc.addText([1, -2, 0.65], "Ebene [3]: 0 = −18 (kein Schnitt!)", { color: "#b91c1c" });
        }
      }
      sc.render();
    },
    renderDom(root, s, syncUI, state) {
      if (!root) return;
      const tagClasses = ["e1", "e2", s.mode === "b1c" ? "e3w" : "e3"];
      if (s.mode === "h1") {
        const a = s.a;
        const k = s.h1k || 0;
        const aStr = fmt(a, 2);
        const kActive = Math.abs(k) > 1e-4;
        const row2Left = kActive
          ? [fmt(1 + k * a, 2), fmt(a + k, 2), fmt(1 + k, 2)]
          : ["1", aStr, "1"];
        const row2Right =
          s.h1Right === "b"
            ? [kActive ? fmt(-2 + k, 2) : "−2"]
            : kActive
            ? [fmt(k, 2), "1", "0"]
            : ["0", "1", "0"];
        const rows =
          s.h1Right === "b"
            ? [
                [aStr, "1", "1", "1"],
                row2Left.concat(row2Right),
                ["1", "1", aStr, "1"]
              ]
            : [
                [aStr, "1", "1", "1", "0", "0"],
                row2Left.concat(row2Right),
                ["1", "1", aStr, "0", "0", "1"]
              ];
        const cols = rows[0].length;
        const tpl = `34px repeat(3, minmax(42px, auto)) 8px repeat(${cols - 3}, minmax(40px, auto))`;
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="font-size:13px;font-weight:700;">Erweiterte Matrix für a = ${aStr}${kActive ? ` &nbsp;(k = ${fmt(k, 1)})` : ""}</div>
              ${kActive ? `<button class="proof-step-btn" id="h1-reset-k">Zurücksetzen (k=0)</button>` : ""}
            </div>
            <div class="legend-row">
              <span class="legend-item"><span class="eq-tag e1">[1]</span> Rote Ebene</span>
              <span class="legend-item"><span class="eq-tag e2">[2]</span> Blaue Ebene</span>
              <span class="legend-item"><span class="eq-tag e3">[3]</span> Grüne Ebene</span>
              ${
                kActive
                  ? `<span class="legend-item"><span class="swatch" style="background:#f59e0b;height:4px;"></span> Feste Kipp-Achse E₁∩E₂</span>`
                  : `<span class="legend-item"><span class="swatch" style="background:#1e293b;height:3px;"></span> Paarweise Schnittgeraden</span>`
              }
            </div>
            ${
              kActive
                ? `<div style="font-size:12.5px;font-weight:700;color:#1e40af;">Aktive Test-Operation: <code>[2] → [2] + (${fmt(k, 1)})·[1]</code></div>`
                : ""
            }
            <div style="overflow-x:auto;">
              <div class="aug-mat" style="grid-template-columns:${tpl};">
                ${rows
                  .map((r, ri) => {
                    const hiRow = kActive && ri === 1;
                    const badge = `<div class="eq-tag ${tagClasses[ri]}">[${ri + 1}]</div>`;
                    const left = r.slice(0, 3).map((v) => `<div class="aug-cell${hiRow ? " pivot" : ""}">${v}</div>`).join("");
                    const right = r.slice(3).map((v) => `<div class="aug-cell rhs${hiRow ? " pivot" : ""}">${v}</div>`).join("");
                    return `${badge}${left}<div class="aug-sep"></div>${right}`;
                  })
                  .join("")}
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;">
              ${
                kActive
                  ? "Die blaue Ebene <strong>[2]</strong> schwenkt um die gelbe Schnittgerade <code>E₁∩E₂</code> — dadurch bleibt die Gesamtlösung exakt erhalten!"
                  : "Ziehe <code>a</code>, um Parallelität/Entartung zu finden, oder teste mit <code>k</code>, wie eine Zeilenaddition die blaue Ebene kippt."
              }
            </div>
          </div>
        `;
        const resetBtn = root.querySelector("#h1-reset-k");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            s.h1k = 0.0;
            syncUI();
          });
        }
        return;
      }

      const steps = this.getB1Steps(s.mode);
      if (s.step >= steps.length) s.step = steps.length - 1;
      const st = steps[s.step];
      const nRight = st.rows[0].length - 3;
      const tpl = `34px repeat(3, minmax(42px, auto)) 8px repeat(${nRight}, minmax(42px, auto))`;

      root.innerHTML = `
        <div class="proof-steps">
          ${steps
            .map(
              (item, idx) =>
                `<button class="proof-step-btn${s.step === idx ? " active" : ""}" data-gs="${idx}">${item.label}</button>`
            )
            .join("")}
        </div>
        <div class="gauss-step-card">
          <div class="legend-row">
            <span class="legend-item"><span class="eq-tag e1">[1]</span> Ebene 1</span>
            <span class="legend-item"><span class="eq-tag e2">[2]</span> Ebene 2</span>
            ${
              s.mode === "b1b" && s.step < 2
                ? `<span class="legend-item"><span class="swatch" style="background:#059669;height:4px;"></span> Schnittgerade E₁∩E₂</span>`
                : `<span class="legend-item"><span class="eq-tag ${tagClasses[2]}">[3]</span> Ebene 3</span>`
            }
            ${
              s.step > 0
                ? `<span class="legend-item"><span class="swatch" style="background:#f59e0b;height:4px;"></span> Kipp-Achse (bleibt fix)</span>`
                : ""
            }
          </div>
          <div style="font-size:12.5px;font-weight:700;color:#1e293b;">Umformung: <code>${st.op}</code></div>
          <div style="font-size:12px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;">
            ${st.geoNote}
          </div>
          <div style="overflow-x:auto;">
            <div class="aug-mat" style="grid-template-columns:${tpl};">
              ${st.rows
                .map((r, ri) => {
                  const isWarn = st.warnRow === ri;
                  const badge = `<div class="eq-tag ${tagClasses[ri] || "e3"}">[${ri + 1}]</div>`;
                  const left = r
                    .slice(0, 3)
                    .map((v, ci) => {
                      const isPiv = st.pivots && st.pivots.some(([pr, pc]) => pr === ri && pc === ci);
                      return `<div class="aug-cell${isWarn ? " warn" : isPiv ? " pivot" : ""}">${v}</div>`;
                    })
                    .join("");
                  const right = r
                    .slice(3)
                    .map((v) => `<div class="aug-cell rhs${isWarn ? " warn" : ""}">${v}</div>`)
                    .join("");
                  return `${badge}${left}<div class="aug-sep"></div>${right}`;
                })
                .join("")}
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-gs]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextIdx = parseInt(b.dataset.gs, 10);
          if (state) state.lastMorph = 1.0;
          s.morph = 1.0;
          s.step = nextIdx;
          syncUI();
        });
      });
    },
    readout(s) {
      if (s.mode === "h1") {
        return `
          <div class="formula-line">A(a) x = b,  b = (1, −2, 1)ᵀ</div>
          <div class="metric-row"><span class="metric-label">Parameter a</span><span class="metric-value">${fmt(s.a, 2)}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle (a = 2)</span><span class="metric-value">‖x‖ = √6</span></div>
        `;
      }
      if (s.mode === "b1a") {
        return `
          <div class="formula-line">Eindeutige Lösung: x = (1, −2, −2)ᵀ</div>
          <div class="metric-row"><span class="metric-label">Betrag ‖x‖</span><span class="metric-value">√(1+4+4) = 3</span></div>
        `;
      }
      if (s.mode === "b1b") {
        return `
          <div class="formula-line">x(λ) = (−⅕ − ⅗λ,  ⅘ + 7/5 λ,  λ)ᵀ  (λ ∈ ℝ)</div>
          <div class="metric-row"><span class="metric-label">Lösungsmenge</span><span class="metric-value">1D-Gerade (∞ Lösungen)</span></div>
        `;
      }
      if (s.mode === "b1c") {
        return `
          <div class="formula-line">0·x¹ + 0·x² + 0·x³ = −18  (Widerspruch!)</div>
          <div class="metric-row"><span class="metric-label">Lösungsmenge</span><span class="metric-value">∅ (0 Lösungen)</span></div>
        `;
      }
      return `
        <div class="formula-line">A⁻¹ = ⅓ [[0, −3/2, −6], [2, 4, 14], [1, 7/2, 10]]</div>
        <div class="metric-row"><span class="metric-label">Check x = A⁻¹ b</span><span class="metric-value">(1, −2, −2)ᵀ</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "h1"
        ? `<p><strong>Hausaufgabe 1:</strong> Jede Zeile von <code>A(a)x = b</code> beschreibt eine Ebene im ℝ³. Verändere <code>a</code> und beobachte, bei welchen Werten zwei oder drei Ebenen parallel werden oder sich nicht mehr in einem Punkt treffen.</p>`
        : `<p><strong>Geometrie linearer Gleichungssysteme (B1):</strong> 3 Ebenen schneiden sich im Regelfall in einem Punkt (a). Fehlt eine Gleichung, bleibt die Schnittgerade zweier Ebenen übrig (b). Bei einem Widerspruch bilden die drei Ebenen ein offenes Dreiecksprisma ohne gemeinsamen Punkt (c).</p>`
  };

  // =========================================================================
  // 2. B2 / H2: Drehmatrizen in 2D & 3D (Spalten = Bildbasis, AB ≠ BA)
  // =========================================================================
  const ModRotationsB2H2 = {
    id: "b2_h2_rotations",
    navGroup: "Drehmatrizen 2D & 3D",
    code: "B2 / H2",
    badge: (s) => (s.mode === "b2" ? "Beispielaufgabe 2" : "Hausaufgabe 2"),
    badgeClass: (s) => (s.mode === "b2" ? "" : "hw"),
    title: "Drehmatrizen in 2D & 3D (und AB ≠ BA)",
    subtitle: "Warum die Spalten der Drehmatrix genau die gedrehten Basisvektoren sind — und warum 3D-Drehungen nicht kommutieren.",
    layout: "split",
    defaults: {
      mode: "b2",
      thetaDeg: 30,
      phiDeg: 25,
      axis: "e3",
      stepProg: 2.0
    },
    presets: (s) => {
      if (s.mode === "b2") {
        return [
          { label: "θ = 0", patch: { thetaDeg: 0 } },
          { label: "θ = π/6 (30°)", patch: { thetaDeg: 30 } },
          { label: "θ = π/4 (45°)", patch: { thetaDeg: 45 } },
          { label: "θ = π/2 (90°)", patch: { thetaDeg: 90 } },
          { label: "θ = π (180°)", patch: { thetaDeg: 180 } }
        ];
      }
      if (s.mode === "h2_axis") {
        return [
          { label: "Um e₁ (θ = 30°)", patch: { axis: "e1", thetaDeg: 30 } },
          { label: "Um e₂ (θ = 30°)", patch: { axis: "e2", thetaDeg: 30 } },
          { label: "Um e₃ (θ = 30°)", patch: { axis: "e3", thetaDeg: 30 } }
        ];
      }
      return [
        { label: "Start (t = 0)", patch: { stepProg: 0 } },
        { label: "Nach 1. Drehung (t = 1)", patch: { stepProg: 1 } },
        { label: "Endergebnis (t = 2)", patch: { stepProg: 2 } }
      ];
    },
    panels: (s) => {
      if (s.mode === "b2") {
        return [
          { id: "c2dL", type: "2d", title: "2D-Drehung: e₁ ↦ e'₁ (Spalte 1) & e₂ ↦ e'₂ (Spalte 2)", caption: "Rot = e'₁, Blau = e'₂, Grün = gedrehter Vektor r'." },
          { id: "c2dR", type: "2d", title: "Additionstheorem-Geometrie: θ + φ", caption: "Die drei rechtwinkligen Dreiecke aus B2(c) mit Diagonalen 1, cos φ, sin φ." }
        ];
      }
      if (s.mode === "h2_axis") {
        return [
          { id: "c3d", type: "3d", title: "3D-Drehung der Basis (e₁, e₂, e₃) um Achse", caption: "Ziehen zum Drehen. Gestrichelt = Ausgangsbasis, Durchgezogen = gedrehte Basis e'ⱼ." },
          { id: "c2dR", type: "2d", title: "Blick entlang der Drehachse (von +n nach 0)", caption: "Zeigt die effektive 2D-Drehung in der Ebene senkrecht zur gewählten Drehachse." }
        ];
      }
      return [
        { id: "c3dL", type: "3d", title: "Reihenfolge 1: Erst B, dann A → A(Bv)", caption: "Ziehen zum Drehen. L-Rahmen + v=(1,0,1)ᵀ erst um Achse B (π/2), dann um e₃ (π)." },
        { id: "c3dR", type: "3d", title: "Reihenfolge 2: Erst A, dann B → B(Av)", caption: "Ziehen zum Drehen. Dieselben Drehungen in umgekehrter Reihenfolge: anderes Endergebnis!" }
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
            { v: "b2", t: "B2 (2D)" },
            { v: "h2_axis", t: "H2(a) Achsen" },
            { v: "h2_noncomm", t: "H2(c,d) AB vs BA" }
          ]
        }
      ];
      if (s.mode === "b2") {
        list.push({ type: "range", key: "thetaDeg", label: "Drehwinkel θ (°)", min: 0, max: 180, step: 2 });
        list.push({ type: "range", key: "phiDeg", label: "Zweiter Winkel φ (°) für (c)", min: 5, max: 60, step: 1 });
      } else if (s.mode === "h2_axis") {
        list.push({
          type: "seg",
          key: "axis",
          label: "Drehachse",
          options: [{ v: "e1", t: "e₁" }, { v: "e2", t: "e₂" }, { v: "e3", t: "e₃" }, { v: "n", t: "(1,1,1)/√3" }]
        });
        list.push({ type: "range", key: "thetaDeg", label: "Drehwinkel θ (°)", min: -180, max: 180, step: 5 });
      } else {
        list.push({ type: "range", key: "stepProg", label: "Animations-Fortschritt t ∈ [0, 2]", min: 0, max: 2, step: 0.04 });
      }
      return list;
    },
    getAxisVec(axisKey) {
      if (axisKey === "e1") return [1, 0, 0];
      if (axisKey === "e2") return [0, 1, 0];
      if (axisKey === "e3") return [0, 0, 1];
      return vecNorm([1, 1, 1]);
    },
    getOrthoFrame(axisKey) {
      if (axisKey === "e1") return { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], uLab: "e₂", vLab: "e₃", nLab: "e₁" };
      if (axisKey === "e2") return { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], uLab: "e₃", vLab: "e₁", nLab: "e₂" };
      if (axisKey === "e3") return { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], uLab: "e₁", vLab: "e₂", nLab: "e₃" };
      return {
        n: vecNorm([1, 1, 1]),
        u: vecNorm([-1, 1, 0]),
        v: vecNorm([-1, -1, 2]),
        uLab: "u ⊥ n",
        vLab: "v ⊥ n",
        nLab: "(1,1,1)/√3"
      };
    },
    render(canvases, s, state) {
      if (s.mode === "b2") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -1.4, xMax: 1.4, yMin: -1.4, yMax: 1.4 });
        if (!state.pR) state.pR = new Plot2D(canvases.c2dR, { xMin: -0.14, xMax: 1.32, yMin: -0.22, yMax: 1.14 });
        this.renderB2Left(state.pL, s);
        this.renderB2Right(state.pR, s);
      } else if (s.mode === "h2_axis") {
        if (!state.sc_c3d) {
          state.sc_c3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 92, target: [0, 0, 0] });
          state.sc_c3d.onRender = () => this.renderH2Axis3D(state.sc_c3d, s);
        }
        if (!state.pR) state.pR = new Plot2D(canvases.c2dR, { xMin: -1.4, xMax: 1.4, yMin: -1.4, yMax: 1.4 });
        this.renderH2Axis3D(state.sc_c3d, s);
        this.renderH2Axis2D(state.pR, s);
      } else {
        if (!state.sc_c3dL) {
          state.sc_c3dL = new Scene3D(canvases.c3dL, { yaw: 0.72, pitch: 0.42, baseScale: 84, target: [0, 0, 0] });
          state.sc_c3dL.onRender = () => this.renderH2NonComm(state.sc_c3dL, s, true);
        }
        if (!state.sc_c3dR) {
          state.sc_c3dR = new Scene3D(canvases.c3dR, { yaw: 0.72, pitch: 0.42, baseScale: 84, target: [0, 0, 0] });
          state.sc_c3dR.onRender = () => this.renderH2NonComm(state.sc_c3dR, s, false);
        }
        this.renderH2NonComm(state.sc_c3dL, s, true);
        this.renderH2NonComm(state.sc_c3dR, s, false);
      }
    },
    renderB2Left(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "x", yLabel: "y" });
      const { ctx } = m;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = (i / 80) * Math.PI * 2;
        const [px, py] = p2d.toPx(Math.cos(t), Math.sin(t), m);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      const th = (s.thetaDeg * Math.PI) / 180;
      const c = Math.cos(th), sn = Math.sin(th);
      const e1p = [c, sn];
      const e2p = [-sn, c];

      draw2DArc(p2d, m, 0.34, 0, th, { color: "#dc2626", arrow: true, label: "θ", labelPad: 0.1 });
      draw2DArc(p2d, m, 0.34, Math.PI / 2, Math.PI / 2 + th, { color: "#2563eb", arrow: true, label: "θ", labelPad: 0.1 });

      if (s.thetaDeg >= 16 && s.thetaDeg <= 164 && Math.abs(s.thetaDeg - 90) >= 12) {
        p2d.drawPolyline(m, [[c, sn], [c, 0]], { color: "rgba(220,38,38,0.55)", dash: [4, 3], lineWidth: 1.5 });
        p2d.drawPolyline(m, [[-sn, c], [-sn, 0]], { color: "rgba(37,99,235,0.55)", dash: [4, 3], lineWidth: 1.5 });
        const [px1, py1] = p2d.toPx(c, 0, m);
        const [pm1x, pm1y] = p2d.toPx(c, sn * 0.52, m);
        const [px2, py2] = p2d.toPx(-sn, 0, m);
        ctx.save();
        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.fillStyle = "#b91c1c";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText("cos θ", px1, py1 + 4);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("sin θ", pm1x + 5, pm1y);
        ctx.fillStyle = "#1d4ed8";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText("−sin θ", px2, py2 + 4);
        ctx.restore();
      }

      p2d.drawArrow(m, [0, 0], [1, 0], { color: "rgba(220,38,38,0.3)", dash: [4, 3], label: "e₁" });
      p2d.drawArrow(m, [0, 0], [0, 1], { color: "rgba(37,99,235,0.3)", dash: [4, 3], label: "e₂" });
      p2d.drawArrow(m, [0, 0], e1p, { color: "#dc2626", lineWidth: 2.6, label: "e'₁" });
      p2d.drawArrow(m, [0, 0], e2p, { color: "#2563eb", lineWidth: 2.6, label: "e'₂" });

      const r0 = [0.7, 0.35];
      const rp = [r0[0] * c - r0[1] * sn, r0[0] * sn + r0[1] * c];
      p2d.drawArrow(m, [0, 0], r0, { color: "rgba(5,150,105,0.35)", dash: [3, 3], label: "r" });
      p2d.drawArrow(m, [0, 0], rp, { color: "#059669", lineWidth: 2.3, label: "R_θ r" });
    },
    renderB2Right(p2d, s) {
      const m = p2d.begin();
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "x", yLabel: "y" });
      const th = Math.min(0.84, Math.max(0.26, (s.thetaDeg * Math.PI) / 180));
      const ph = Math.min(Math.PI / 2 - th - 0.14, Math.max(0.22, (s.phiDeg * Math.PI) / 180));
      const tot = th + ph;

      const O = [0, 0];
      const A = [Math.cos(tot), Math.sin(tot)];
      const B = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th)];
      const Cx = [B[0], 0];
      const Bx = [A[0], 0];
      const K = [B[0], A[1]];

      p2d.drawPolyline(m, [O, Cx, B], { closed: true, color: "#64748b", fill: "rgba(100,116,139,0.08)", lineWidth: 1.6 });
      p2d.drawPolyline(m, [O, B, A], { closed: true, color: "#2563eb", fill: "rgba(37,99,235,0.12)", lineWidth: 2.1 });
      p2d.drawPolyline(m, [B, K, A], { closed: true, color: "#d97706", fill: "rgba(245,158,11,0.14)", lineWidth: 1.9 });
      p2d.drawPolyline(m, [O, Bx, A], { closed: false, color: "#dc2626", dash: [4, 3], lineWidth: 1.8 });

      drawRightAngle2D(p2d, m, Cx, [-1, 0], [0, 1], 0.045, "#64748b");
      drawRightAngle2D(p2d, m, B, [-Math.cos(th), -Math.sin(th)], [-Math.sin(th), Math.cos(th)], 0.045, "#2563eb");
      drawRightAngle2D(p2d, m, K, [-1, 0], [0, -1], 0.045, "#d97706");

      draw2DArc(p2d, m, 0.25, 0, th, { color: "#475569", label: "θ", labelPad: 0.07 });
      draw2DArc(p2d, m, 0.33, th, tot, { color: "#2563eb", label: "φ", labelPad: 0.08 });

      // Small angle θ at B between vertical BK and BA
      const { ctx } = m;
      ctx.save();
      ctx.beginPath();
      const rB = 0.14;
      for (let i = 0; i <= 14; i++) {
        const ang = Math.PI / 2 + (th * i) / 14;
        const [px, py] = p2d.toPx(B[0] + rB * Math.cos(ang), B[1] + rB * Math.sin(ang), m);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const aMid = Math.PI / 2 + th * 0.5;
      const [tlx, tly] = p2d.toPx(B[0] + (rB + 0.06) * Math.cos(aMid), B[1] + (rB + 0.06) * Math.sin(aMid), m);
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.fillStyle = "#b45309";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("θ", tlx, tly);

      const drawSegLabel = (p, txt, color, align = "center", baseline = "middle", off = [0, 0]) => {
        const [px, py] = p2d.toPx(p[0], p[1], m);
        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = baseline;
        ctx.fillText(txt, px + off[0], py + off[1]);
      };

      drawSegLabel([0.5 * A[0], 0.5 * A[1]], "1", "#1d4ed8", "right", "bottom", [-4, -3]);
      drawSegLabel([0.52 * B[0], 0.52 * B[1]], "cos φ", "#475569", "left", "top", [4, 4]);
      drawSegLabel([0.5 * (B[0] + A[0]), 0.5 * (B[1] + A[1])], "sin φ", "#1d4ed8", "left", "bottom", [6, -2]);
      drawSegLabel([B[0], 0.5 * B[1]], "sin θ cos φ", "#475569", "left", "middle", [6, 0]);
      drawSegLabel([B[0], 0.5 * (B[1] + A[1])], "cos θ sin φ", "#b45309", "left", "middle", [6, 0]);
      drawSegLabel([0.5 * (K[0] + A[0]), K[1]], "sin θ sin φ", "#b45309", "left", "bottom", [2, -6]);
      drawSegLabel([0.5 * Cx[0], 0], "cos θ cos φ", "#334155", "center", "top", [0, 6]);
      drawSegLabel([Bx[0], 0.45 * A[1]], "sin(θ+φ)", "#dc2626", "right", "middle", [-6, 0]);
      drawSegLabel(A, "(cos(θ+φ), sin(θ+φ))", "#dc2626", "right", "bottom", [-6, -6]);
      ctx.restore();

      p2d.drawPoint(m, A, { color: "#dc2626" });
      p2d.drawPoint(m, B, { color: "#2563eb" });
    },
    renderH2Axis3D(sc, s) {
      sc.clear();
      sc.addAxes(1.35, ["e₁", "e₂", "e₃"]);
      const fr = this.getOrthoFrame(s.axis);
      const n = fr.n;
      const th = (s.thetaDeg * Math.PI) / 180;

      // Axis line and rotation disk
      sc.addArrow(vecScale(n, -0.35), vecScale(n, 1.28), { color: "#7c3aed", lineWidth: 2.8, label: "Achse n" });
      for (let i = 0; i < 32; i++) {
        const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
        const p0 = vecAdd(vecScale(fr.u, 0.85 * Math.cos(a0)), vecScale(fr.v, 0.85 * Math.sin(a0)));
        const p1 = vecAdd(vecScale(fr.u, 0.85 * Math.cos(a1)), vecScale(fr.v, 0.85 * Math.sin(a1)));
        sc.addLine(p0, p1, { color: "rgba(124, 58, 237, 0.35)", dash: [4, 3] });
      }

      const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const cols = ["#dc2626", "#059669", "#2563eb"];
      for (let j = 0; j < 3; j++) {
        sc.addArrow([0, 0, 0], vecScale(basis[j], 0.95), { color: "rgba(100,116,139,0.28)", headSize: 6 });
        const ep = rodrigues(basis[j], n, th);
        const isFix = vecLen(vecSub(ep, basis[j])) < 1e-4 && Math.abs(vecDot(basis[j], n)) > 0.99;
        sc.addArrow([0, 0, 0], ep, { color: cols[j], lineWidth: 2.8, label: isFix ? `e'${j + 1} (fix)` : `e'${j + 1}` });
        if (Math.abs(vecDot(basis[j], n)) < 0.99) {
          add3DArc(sc, vecScale(basis[j], 0.72), n, th, { color: cols[j], lineWidth: 1.9 });
        }
      }
      sc.render();
    },
    renderH2Axis2D(p2d, s) {
      const m = p2d.begin();
      const fr = this.getOrthoFrame(s.axis);
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: fr.uLab, yLabel: fr.vLab });
      const { ctx } = m;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const t = (i / 72) * Math.PI * 2;
        const [px, py] = p2d.toPx(Math.cos(t), Math.sin(t), m);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      const th = (s.thetaDeg * Math.PI) / 180;
      const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const cols = ["#dc2626", "#059669", "#2563eb"];
      for (let j = 0; j < 3; j++) {
        const p0 = [vecDot(basis[j], fr.u), vecDot(basis[j], fr.v)];
        const ep = rodrigues(basis[j], fr.n, th);
        const p1 = [vecDot(ep, fr.u), vecDot(ep, fr.v)];
        const rProj = Math.hypot(p0[0], p0[1]);
        if (rProj < 0.08) {
          p2d.drawPoint(m, [0, 0], { color: cols[j], radius: 5.5 });
          continue;
        }
        p2d.drawArrow(m, [0, 0], p0, { color: "rgba(100,116,139,0.38)", dash: [3, 3], label: `e${j + 1}` });
        p2d.drawArrow(m, [0, 0], p1, { color: cols[j], lineWidth: 2.5, label: `e'${j + 1}` });
        const a0 = Math.atan2(p0[1], p0[0]);
        draw2DArc(p2d, m, 0.36 * rProj + 0.18, a0, a0 + th, { color: cols[j], arrow: true, label: "θ", labelPad: 0.09 });
      }

      ctx.save();
      ctx.font = "700 12px Segoe UI, sans-serif";
      ctx.fillStyle = "#6d28d9";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(`⊙ Achse ${fr.nLab} (aus Bild)`, m.ox + m.plotW - 8, m.oy + 8);
      ctx.restore();
    },
    renderH2NonComm(sc, s, bFirst) {
      sc.clear();
      sc.addAxes(1.4, ["e₁", "e₂", "e₃"]);
      const axA = [0, 0, 1];
      const angA = Math.PI;
      const axB = vecNorm([-1, 0, 1]);
      const angB = Math.PI / 2;

      const t1 = Math.min(1, s.stepProg);
      const t2 = Math.max(0, s.stepProg - 1);

      const firstAx = bFirst ? axB : axA;
      const firstAng = bFirst ? angB : angA;
      const firstCol = bFirst ? "#d97706" : "#7c3aed";
      const secAx = bFirst ? axA : axB;
      const secAng = bFirst ? angA : angB;
      const secCol = bFirst ? "#7c3aed" : "#d97706";

      const xform = (pt) => {
        const p1 = rodrigues(pt, firstAx, firstAng * t1);
        return rodrigues(p1, secAx, secAng * t2);
      };

      // Draw rotation axes
      sc.addArrow([0, 0, 0], vecScale(axA, 1.25), { color: "rgba(124,58,237,0.45)", label: "A-Achse" });
      sc.addArrow([0, 0, 0], vecScale(axB, 1.25), { color: "rgba(217,119,6,0.55)", label: "B-Achse" });

      // Asymmetric L-frame object + vector v = (1, 0, 1)
      const O = [0, 0, 0];
      const v0 = [1, 0, 1];
      const tipA = [0.85, 0, 0];
      const tipB = [0.85, 0.45, 0];
      const vMid = rodrigues(v0, firstAx, firstAng * t1);
      const vCur = xform(v0);
      const lA = xform(tipA);
      const lB = xform(tipB);

      add3DArc(sc, v0, firstAx, firstAng * t1, { color: firstCol, lineWidth: 2.3, dash: [4, 3] });
      if (t1 > 0.25 && t2 > 0.02) {
        sc.addArrow(O, vMid, { color: firstCol, lineWidth: 1.8, headSize: 7, label: "1. Schritt" });
        add3DArc(sc, vMid, secAx, secAng * t2, { color: secCol, lineWidth: 2.6 });
      }

      sc.addArrow(O, v0, { color: "rgba(100,116,139,0.35)", dash: [4, 3], label: "v₀" });
      sc.addLine(O, lA, { color: "#059669", lineWidth: 2.4 });
      sc.addLine(lA, lB, { color: "#059669", lineWidth: 2.4 });
      sc.addArrow(O, vCur, { color: "#dc2626", lineWidth: 3.0, label: bFirst ? "A(Bv)" : "B(Av)" });
      sc.render();
    },
    readout(s) {
      if (s.mode === "b2") {
        const th = (s.thetaDeg * Math.PI) / 180;
        const c = Math.cos(th), sn = Math.sin(th);
        return `
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <div class="mat-grid" style="grid-template-columns:repeat(2, minmax(56px, auto));padding:5px 8px;">
              <div class="mat-cell" style="height:28px;font-size:12.5px;border-color:#fca5a5;background:#fef2f2;color:#991b1b;">${fmt(c, 3)}</div>
              <div class="mat-cell" style="height:28px;font-size:12.5px;border-color:#93c5fd;background:#eff6ff;color:#1e40af;">${fmt(-sn, 3)}</div>
              <div class="mat-cell" style="height:28px;font-size:12.5px;border-color:#fca5a5;background:#fef2f2;color:#991b1b;">${fmt(sn, 3)}</div>
              <div class="mat-cell" style="height:28px;font-size:12.5px;border-color:#93c5fd;background:#eff6ff;color:#1e40af;">${fmt(c, 3)}</div>
            </div>
            <div style="flex:1;min-width:170px;">
              <div class="formula-line">R_θ = [ <span style="color:#dc2626;font-weight:700;">e'₁</span> | <span style="color:#2563eb;font-weight:700;">e'₂</span> ]</div>
              <div class="metric-row"><span class="metric-label" style="color:#dc2626;font-weight:600;">Spalte 1 (e'₁)</span><span class="metric-value">(${fmt(c, 3)}, ${fmt(sn, 3)})ᵀ</span></div>
              <div class="metric-row"><span class="metric-label" style="color:#2563eb;font-weight:600;">Spalte 2 (e'₂)</span><span class="metric-value">(${fmt(-sn, 3)}, ${fmt(c, 3)})ᵀ</span></div>
            </div>
          </div>
        `;
      }
      if (s.mode === "h2_axis") {
        return `
          <div class="formula-line">(R_θ(n))^i_j = δ_ij cos θ + n_i n_j(1 − cos θ) − ε_ijk n_k sin θ</div>
          <div class="metric-row"><span class="metric-label">Gewählte Achse</span><span class="metric-value">${s.axis}</span></div>
          <div class="metric-row"><span class="metric-label">Winkel θ</span><span class="metric-value">${s.thetaDeg}°</span></div>
        `;
      }
      return `
        <div class="formula-line">A = R_π(e₃),  B = R_(π/2)((e₃ − e₁)/√2),  v = (1, 0, 1)ᵀ</div>
        <div class="metric-row"><span class="metric-label">Fortschritt t</span><span class="metric-value">${fmt(s.stepProg, 2)} (${s.stepProg <= 1 ? "1. Drehung" : "2. Drehung"})</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle H2(f): C = AB</span><span class="metric-value">n₂ = 1/√3</span></div>
      `;
    },
    insight: (s) => {
      if (s.mode === "b2") {
        return `<p><strong>Merksatz für jede Abbildungsmatrix:</strong> Die <em>j</em>-te Spalte von <code>R_θ</code> ist einfach das Bild <code>e'ⱼ</code> des <em>j</em>-ten Basisvektors! Links siehst du direkt: rot = Spalte 1, blau = Spalte 2.</p>`;
      }
      if (s.mode === "h2_axis") {
        return `<p><strong>Hausaufgabe 2(a–b):</strong> Drehe die 3D-Ansicht oder schaue rechts entlang der Drehachse <code>n</code>, um abzulesen, wohin die drei Basisvektoren <code>e₁, e₂, e₃</code> abgebildet werden.</p>`;
      }
      return `<p><strong>Warum kommutieren 3D-Drehungen nicht?</strong> Schiebe <code>t</code> von <code>0</code> auf <code>2</code>: Beide Fenster starten bei demselben <code>v₀</code> und dem grünen L-Rahmen — aber da die erste Drehung den Vektor unterschiedlich relativ zur zweiten Achse legt, landen <code>A(Bv)</code> und <code>B(Av)</code> an völlig verschiedenen Orten!</p>`;
    }
  };

  // =========================================================================
  // 3. B3 / H3: Basistransformation & lineare Abbildung in E²
  // =========================================================================
  const ModBasisTrafoB3H3 = {
    id: "b3_h3_basistrafo",
    navGroup: "Basistransformation in E²",
    code: "B3 / H3",
    badge: (s) => (s.mode === "b3" ? "Beispielaufgabe 3" : "Hausaufgabe 3"),
    badgeClass: (s) => (s.mode === "b3" ? "" : "hw"),
    title: "Basistransformation & Lineare Abbildung in E²",
    subtitle: "Derselbe physikalische Vektor x̂ in alter {v̂ⱼ} und neuer Basis {v̂'ᵢ}, sowie aktive Abbildung Â: x̂ ↦ ẑ.",
    layout: "split",
    defaults: {
      mode: "b3",
      x1: 1.0,
      x2: 2.0,
      showOld: true,
      showNew: true,
      showZ: true,
      c1: 1.5,
      c2: 0.4
    },
    presets: (s) =>
      s.mode === "b3"
        ? [
            { label: "B3(c,f): x = (1, 2)ᵀ", patch: { x1: 1.0, x2: 2.0, showZ: true } },
            { label: "B3(d): y' = (3/4, 1/3)ᵀ = v̂₁", patch: { x1: 1.0, x2: 0.0, showZ: false } }
          ]
        : [
            { label: "Testvektor v̂₁ + v̂₂", patch: { c1: 1.0, c2: 1.0 } },
            { label: "Alter Basisvektor v̂₁", patch: { c1: 1.0, c2: 0.0 } },
            { label: "Alter Basisvektor v̂₂", patch: { c1: 0.0, c2: 1.0 } }
          ],
    panels: [
      { id: "c2d", type: "2d", title: "Euklidische Ebene E² mit zwei Koordinatennetzen (Klicken)", caption: "Blau = alte Basis {v̂₁, v̂₂} | Grün = neue Basis {v̂'₁, v̂'₂}. Gestrichelt = Parallelogramm-Zerlegung." },
      { id: "info", type: "dom", title: "Basisvektoren, Koordinaten & Abbildungsmatrizen", caption: "Vergleich zwischen passivem Koordinatenwechsel und aktiver Abbildung Â." }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [{ v: "b3", t: "B3 (mit Lösung)" }, { v: "h3", t: "H3 (Hausaufgabe)" }]
        },
        { type: "check", key: "showOld", label: "Altes Gitter {v̂₁, v̂₂} (blau)" },
        { type: "check", key: "showNew", label: "Neues Gitter {v̂'₁, v̂'₂} (grün)" }
      ];
      if (s.mode === "b3") {
        list.push({ type: "range", key: "x1", label: "Alte Koordinate x¹", min: -1.5, max: 2.0, step: 0.1 });
        list.push({ type: "range", key: "x2", label: "Alte Koordinate x²", min: -1.5, max: 2.5, step: 0.1 });
        list.push({ type: "check", key: "showZ", label: "Bildvektor ẑ = Âx̂ anzeigen" });
      } else {
        list.push({ type: "range", key: "c1", label: "Test-Anteil entlang v̂₁", min: -2.0, max: 2.5, step: 0.25 });
        list.push({ type: "range", key: "c2", label: "Test-Anteil entlang v̂₂", min: -2.0, max: 2.5, step: 0.25 });
      }
      return list;
    },
    drawBasisGrid(p2d, m, v1, v2, color) {
      const { ctx, ox, oy, plotW, plotH } = m;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, plotW, plotH);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.05;
      for (let k = -8; k <= 8; k++) {
        const a0 = [k * v1[0] - 8 * v2[0], k * v1[1] - 8 * v2[1]];
        const a1 = [k * v1[0] + 8 * v2[0], k * v1[1] + 8 * v2[1]];
        const p0 = p2d.toPx(a0[0], a0[1], m);
        const p1 = p2d.toPx(a1[0], a1[1], m);
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.stroke();

        const b0 = [-8 * v1[0] + k * v2[0], -8 * v1[1] + k * v2[1]];
        const b1 = [8 * v1[0] + k * v2[0], 8 * v1[1] + k * v2[1]];
        const q0 = p2d.toPx(b0[0], b0[1], m);
        const q1 = p2d.toPx(b1[0], b1[1], m);
        ctx.beginPath();
        ctx.moveTo(q0[0], q0[1]);
        ctx.lineTo(q1[0], q1[1]);
        ctx.stroke();
      }
      ctx.restore();
    },
    render(canvases, s, state, syncUI) {
      if (!state.p2d) {
        state.p2d = new Plot2D(canvases.c2d, { keepAspect: true });
        state.p2d.attachProbe((wx, wy) => {
          if (s.mode === "b3") {
            // Solve wx = x1*3 - 0.5*x2, wy = x1*1 + 1.5*x2 (det = 5)
            const x1 = (1.5 * wx + 0.5 * wy) / 5;
            const x2 = (-1.0 * wx + 3.0 * wy) / 5;
            s.x1 = Number(Math.max(-1.5, Math.min(2.0, x1)).toFixed(2));
            s.x2 = Number(Math.max(-1.5, Math.min(2.5, x2)).toFixed(2));
          } else {
            // Solve wx = 0.2*c1 - 1.2*c2, wy = 0.6*c1 + 0.4*c2 (det = 0.8)
            const c1 = (0.4 * wx + 1.2 * wy) / 0.8;
            const c2 = (-0.6 * wx + 0.2 * wy) / 0.8;
            s.c1 = Number(Math.max(-2.0, Math.min(2.5, c1)).toFixed(2));
            s.c2 = Number(Math.max(-2.0, Math.min(2.5, c2)).toFixed(2));
          }
          syncUI();
        });
      }
      this.render2D(state.p2d, s);
      this.renderDom(canvases.info, s);
    },
    render2D(p2d, s) {
      if (s.mode === "b3") {
        p2d.setBounds(-2.2, 5.4, -1.6, 5.4);
        const m = p2d.begin();
        const v1 = [3, 1], v2 = [-0.5, 1.5];
        const v1p = [4, 0], v2p = [0, 3];

        if (s.showOld) this.drawBasisGrid(p2d, m, v1, v2, "rgba(37, 99, 235, 0.22)");
        if (s.showNew) this.drawBasisGrid(p2d, m, v1p, v2p, "rgba(5, 150, 105, 0.22)");
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "ê₁", yLabel: "ê₂" });

        if (s.showOld) {
          p2d.drawArrow(m, [0, 0], v1, { color: "#2563eb", lineWidth: 2.3, label: "v̂₁" });
          p2d.drawArrow(m, [0, 0], v2, { color: "#2563eb", lineWidth: 2.3, label: "v̂₂" });
        }
        if (s.showNew) {
          p2d.drawArrow(m, [0, 0], v1p, { color: "#059669", lineWidth: 2.3, label: "v̂'₁" });
          p2d.drawArrow(m, [0, 0], v2p, { color: "#059669", lineWidth: 2.3, label: "v̂'₂" });
        }

        const xVec = [s.x1 * v1[0] + s.x2 * v2[0], s.x1 * v1[1] + s.x2 * v2[1]];
        const xp1 = 0.75 * s.x1 - 0.125 * s.x2;
        const xp2 = (1 / 3) * s.x1 + 0.5 * s.x2;

        // Parallelogram components of x in old & new basis
        if (s.showOld) {
          const ox1 = [s.x1 * v1[0], s.x1 * v1[1]];
          const ox2 = [s.x2 * v2[0], s.x2 * v2[1]];
          p2d.drawPolyline(m, [ox1, xVec], { color: "#2563eb", dash: [4, 3], lineWidth: 1.5 });
          p2d.drawPolyline(m, [ox2, xVec], { color: "#2563eb", dash: [4, 3], lineWidth: 1.5 });
          if (Math.abs(s.x1) > 0.2) {
            p2d.drawPoint(m, ox1, { color: "#2563eb", radius: 3.5, label: "x¹ v̂₁", textColor: "#1d4ed8", offset: [6, 12] });
          }
          if (Math.abs(s.x2) > 0.2) {
            p2d.drawPoint(m, ox2, { color: "#2563eb", radius: 3.5, label: "x² v̂₂", textColor: "#1d4ed8", offset: [-36, -6] });
          }
        }
        if (s.showNew) {
          const nx1 = [xp1 * v1p[0], 0];
          const nx2 = [0, xp2 * v2p[1]];
          p2d.drawPolyline(m, [nx1, xVec], { color: "#059669", dash: [4, 3], lineWidth: 1.5 });
          p2d.drawPolyline(m, [nx2, xVec], { color: "#059669", dash: [4, 3], lineWidth: 1.5 });
          if (Math.abs(xp1) > 0.15) {
            p2d.drawPoint(m, nx1, { color: "#059669", radius: 3.5, label: "x'¹ v̂'₁", textColor: "#047857", offset: [4, -10] });
          }
          if (Math.abs(xp2) > 0.15) {
            p2d.drawPoint(m, nx2, { color: "#059669", radius: 3.5, label: "x'² v̂'₂", textColor: "#047857", offset: [-42, 4] });
          }
        }
        p2d.drawArrow(m, [0, 0], xVec, { color: "#dc2626", lineWidth: 2.8, label: "x̂" });

        if (s.showZ) {
          const zVec = [2 * xVec[0], xVec[1]];
          if (Math.abs(xVec[0]) > 0.2) {
            p2d.drawArrow(m, xVec, zVec, {
              color: "#7c3aed",
              dash: [4, 3],
              lineWidth: 1.7,
              headSize: 7,
              label: "×2 längs v̂'₁",
              labelPos: "mid",
              labelOffset: [0, -8]
            });
          }
          p2d.drawArrow(m, [0, 0], zVec, { color: "#7c3aed", lineWidth: 2.8, label: "ẑ = Âx̂" });
        }
      } else {
        // H3 (NO SPOILERS): plot purely in abstract {v̂'₁, v̂'₂} frame using ONLY the given relation v̂₁=(1/5,3/5), v̂₂=(-6/5,2/5)
        p2d.setBounds(-2.2, 2.2, -1.6, 2.2);
        const m = p2d.begin();
        const v1 = [0.2, 0.6], v2 = [-1.2, 0.4];
        const v1p = [1, 0], v2p = [0, 1];

        if (s.showOld) this.drawBasisGrid(p2d, m, v1, v2, "rgba(37, 99, 235, 0.24)");
        if (s.showNew) this.drawBasisGrid(p2d, m, v1p, v2p, "rgba(5, 150, 105, 0.22)");
        p2d.drawGridAndAxes(m, { xStep: 1, yStep: 1, xLabel: "v̂'₁", yLabel: "v̂'₂" });

        if (s.showOld) {
          p2d.drawArrow(m, [0, 0], v1, { color: "#2563eb", lineWidth: 2.4, label: "v̂₁" });
          p2d.drawArrow(m, [0, 0], v2, { color: "#2563eb", lineWidth: 2.4, label: "v̂₂" });
        }
        if (s.showNew) {
          p2d.drawArrow(m, [0, 0], v1p, { color: "#059669", lineWidth: 2.4, label: "v̂'₁" });
          p2d.drawArrow(m, [0, 0], v2p, { color: "#059669", lineWidth: 2.4, label: "v̂'₂" });
        }

        const wVec = [s.c1 * v1[0] + s.c2 * v2[0], s.c1 * v1[1] + s.c2 * v2[1]];
        if (s.showOld) {
          const pC1 = [s.c1 * v1[0], s.c1 * v1[1]];
          const pC2 = [s.c2 * v2[0], s.c2 * v2[1]];
          p2d.drawPolyline(m, [pC1, wVec], { color: "#2563eb", dash: [4, 3], lineWidth: 1.5 });
          p2d.drawPolyline(m, [pC2, wVec], { color: "#2563eb", dash: [4, 3], lineWidth: 1.5 });
          if (Math.abs(s.c1) > 0.25) {
            p2d.drawPoint(m, pC1, { color: "#2563eb", radius: 3.5, label: "c₁v̂₁", textColor: "#1d4ed8", offset: [6, 6] });
          }
          if (Math.abs(s.c2) > 0.25) {
            p2d.drawPoint(m, pC2, { color: "#2563eb", radius: 3.5, label: "c₂v̂₂", textColor: "#1d4ed8", offset: [-32, -8] });
          }
        }
        if (s.showNew) {
          p2d.drawPolyline(m, [[wVec[0], 0], wVec], { color: "#059669", dash: [4, 3], lineWidth: 1.5 });
          p2d.drawPolyline(m, [[0, wVec[1]], wVec], { color: "#059669", dash: [4, 3], lineWidth: 1.5 });
        }
        p2d.drawArrow(m, [0, 0], wVec, { color: "#dc2626", lineWidth: 2.8, label: "x̂" });
      }
    },
    renderDom(root, s) {
      if (!root) return;
      const commHtml = `
        <div class="comm-diag">
          <div class="comm-node old">x<small>alt {v̂ⱼ}</small></div>
          <div class="comm-h-arrow"><span>A</span><div class="comm-h-line"></div></div>
          <div class="comm-node old">z<small>alt {v̂ⱼ}</small></div>
          <div class="comm-v-arrows"><span>↓ T</span><span>↑ T⁻¹</span></div>
          <div style="font-size:11px;color:#475569;text-align:center;line-height:1.3;">A' = T A T⁻¹<br>A = T⁻¹ A' T</div>
          <div class="comm-v-arrows"><span>↓ T</span><span>↑ T⁻¹</span></div>
          <div class="comm-node new">x'<small>neu {v̂'ᵢ}</small></div>
          <div class="comm-h-arrow"><span>A'</span><div class="comm-h-line"></div></div>
          <div class="comm-node new">z'<small>neu {v̂'ᵢ}</small></div>
        </div>
      `;
      if (s.mode === "h3") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Kommutatives Diagramm (Basiswechsel ↔ Abbildung)</div>
            ${commHtml}
            <div class="formula-line">v̂₁ = ⅕ v̂'₁ + ⅗ v̂'₂,   v̂₂ = −⁶⁄₅ v̂'₁ + ⅖ v̂'₂</div>
            <div style="font-size:12.5px;color:#475569;">
              Der Plot links zeichnet die Ebene im abstrakten <code>{v̂'₁, v̂'₂}</code>-Netz: Derselbe rote Pfeil <code>x̂</code> zerlegt sich sowohl blau (<code>c₁v̂₁ + c₂v̂₂</code>) als auch grün (<code>x'¹v̂'₁ + x'²v̂'₂</code>).
            </div>
          </div>
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Gegebener Testvektor &amp; Kontrollen</div>
            <div class="metric-row"><span class="metric-label">Aktuell gewählt</span><span class="metric-value">${fmt(s.c1, 2)} v̂₁ + ${fmt(s.c2, 2)} v̂₂</span></div>
            <div class="metric-row"><span class="metric-label">Kontrolle (a) T</span><span class="metric-value">∑_j T²_j = 1</span></div>
            <div class="metric-row"><span class="metric-label">Kontrolle (c) x=(2,−½)ᵀ</span><span class="metric-value">∑_i x'^i = 2</span></div>
            <div class="metric-row"><span class="metric-label">Kontrolle (f) z'</span><span class="metric-value">⅓ (5, 1)ᵀ</span></div>
          </div>
        `;
        return;
      }

      const xp1 = 0.75 * s.x1 - 0.125 * s.x2;
      const xp2 = (1 / 3) * s.x1 + 0.5 * s.x2;
      const zp1 = 2 * xp1, zp2 = xp2;
      const z1 = 1.9 * s.x1 - 0.15 * s.x2;
      const z2 = -0.6 * s.x1 + 1.1 * s.x2;
      const xStd = [3 * s.x1 - 0.5 * s.x2, s.x1 + 1.5 * s.x2];
      const zStd = [2 * xStd[0], xStd[1]];

      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Kommutatives Diagramm &amp; Matrizen (B3)</div>
          ${commHtml}
          <div class="formula-line">T = [[3/4, −1/8], [1/3, 1/2]],   T⁻¹ = [[6/5, 3/10], [−4/5, 9/5]]</div>
          <div class="formula-line">A' = [[2, 0], [0, 1]],   A = T⁻¹ A' T = 1/10 [[19, −3/2], [−6, 11]]</div>
        </div>
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Komponenten von x̂ und ẑ = Âx̂</div>
          <div class="metric-row"><span class="metric-label">Alte Basis x</span><span class="metric-value">(${fmt(s.x1, 2)}, ${fmt(s.x2, 2)})ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">Neue Basis x' = Tx</span><span class="metric-value">(${fmt(xp1, 2)}, ${fmt(xp2, 2)})ᵀ</span></div>
          <div class="metric-row"><span class="metric-label">Standardbasis x̂ (g)</span><span class="metric-value">(${fmt(xStd[0], 2)}, ${fmt(xStd[1], 2)})ᵀ</span></div>
          ${
            s.showZ
              ? `
            <div class="metric-row"><span class="metric-label">Bild z = Ax (alt)</span><span class="metric-value">(${fmt(z1, 2)}, ${fmt(z2, 2)})ᵀ</span></div>
            <div class="metric-row"><span class="metric-label">Bild z' = A'x' (neu)</span><span class="metric-value">(${fmt(zp1, 2)}, ${fmt(zp2, 2)})ᵀ</span></div>
            <div class="metric-row"><span class="metric-label">Standardbasis ẑ (g)</span><span class="metric-value">(${fmt(zStd[0], 2)}, ${fmt(zStd[1], 2)})ᵀ</span></div>`
              : ""
          }
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "h3") {
        return `
          <div class="formula-line">x̂ = v̂ⱼ xʲ = v̂'ᵢ x'^i</div>
          <div class="metric-row"><span class="metric-label">Anteil (c₁, c₂)</span><span class="metric-value">(${fmt(s.c1, 2)}, ${fmt(s.c2, 2)})</span></div>
        `;
      }
      return `
        <div class="formula-line">v̂₁ = (3, 1)ᵀ,  v̂₂ = (−½, 3/2)ᵀ  ⇒  v̂'₁=(4,0)ᵀ, v̂'₂=(0,3)ᵀ</div>
        <div class="metric-row"><span class="metric-label">Aktion von Â</span><span class="metric-value">Streckt v̂'₁ (×2), erhält v̂'₂</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "h3"
        ? `<p><strong>Basistransformation (H3):</strong> Ein Vektor ist ein geometrischer Pfeil — nur seine Koordinaten ändern sich, wenn du vom blauen Netz zum grünen Netz wechselst! Achte bei (a) darauf, ob die Koeffizienten von <code>v̂ⱼ</code> zeilen- oder spaltenweise in <code>T</code> stehen.</p>`
        : `<p><strong>Passiv vs. Aktiv (B3):</strong> Schalte zwischen den beiden Gittern hin und her: <code>x̂</code> selbst bewegt sich nicht (passiver Basiswechsel <code>x' = Tx</code>). Die Abbildung <code>Â</code> hingegen streckt <code>x̂</code> zu <code>ẑ</code> entlang der <code>v̂'₁</code>-Achse um den Faktor 2 — genau deshalb ist <code>A' = diag(2, 1)</code> in der neuen Basis diagonal!</p>`
  };

  // =========================================================================
  // 4. B4 / H4: Determinanten, Laplace-Entwicklung & Dimensions-Engpass
  // =========================================================================
  function det2(m) {
    return m[0][0] * m[1][1] - m[0][1] * m[1][0];
  }

  function detN(m) {
    const n = m.length;
    if (n === 1) return m[0][0];
    if (n === 2) return det2(m);
    let s = 0;
    for (let j = 0; j < n; j++) {
      if (m[0][j] === 0) continue;
      const sub = m.slice(1).map((r) => r.filter((_, c) => c !== j));
      s += (j % 2 === 0 ? 1 : -1) * m[0][j] * detN(sub);
    }
    return s;
  }

  const ModDeterminantsB4H4 = {
    id: "b4_h4_determinants",
    navGroup: "Determinanten & Rang",
    code: "B4 / H4",
    badge: (s) => (s.mode === "b4_laplace" ? "Beispielaufgabe 4" : "Hausaufgabe 4"),
    badgeClass: (s) => (s.mode === "b4_laplace" ? "" : "hw"),
    title: "Determinanten, Kofaktoren & Dimensions-Engpass",
    subtitle: "Laplace-Entwicklung entlang von Null-Zeilen/Spalten, Spatvolumen (det = 0 bei Abhängigkeit) und R⁴ → R² → R⁴.",
    layout: (s) => (s.mode === "h4_pipe" ? "single" : "split"),
    defaults: {
      mode: "b4_laplace",
      matPick: "C",
      expType: "row",
      expIdx: 1,
      a: 1.0,
      b: 2.0,
      c: 1.0,
      d: 3.0,
      e: 2.0,
      vecView: "cols"
    },
    presets: (s) => {
      if (s.mode === "b4_laplace") {
        return [
          { label: "B4: B (3×3, Spalte 3)", patch: { matPick: "B", expType: "col", expIdx: 2 } },
          { label: "B4: C(1,2) (4×4, Zeile 2)", patch: { matPick: "C", a: 1, b: 2, expType: "row", expIdx: 1 } }
        ];
      }
      if (s.mode === "h4_d") {
        return [{ label: "Kontrollwert c=1, d=3, e=2", patch: { c: 1, d: 3, e: 2 } }];
      }
      return [];
    },
    panels: (s) => {
      if (s.mode === "b4_laplace") {
        return [
          { id: "lap", type: "dom", title: "Laplace-Entwicklung & Schachbrett-Vorzeichen", caption: "Klicke eine Zeile oder Spalte an, um nach ihr zu entwickeln." },
          { id: "c3d", type: "3d", title: "Geometrie: Spaltenvektoren & Spatvolumen", caption: "Ziehen zum Drehen. |det| entspricht der aufgespannten Fläche (2×2) bzw. dem Spatvolumen (3×3)." }
        ];
      }
      if (s.mode === "h4_d") {
        const isRows = s.vecView === "rows";
        return [
          {
            id: "c3d",
            type: "3d",
            title: isRows ? "3D-Spat der Zeilen von D(c, d, e)" : "3D-Spat der Spalten von D(c, d, e)",
            caption: "Ziehen zum Drehen. Beobachte, wann die 3 Vektoren in einer Ebene kollabieren (Volumen → 0)!"
          },
          { id: "mat", type: "dom", title: "Matrix D(c, d, e)", caption: "Wann werden Zeilen oder Spalten linear abhängig?" }
        ];
      }
      return [
        { id: "pipe", type: "dom", title: "Dimensions-Engpass bei AB (2×2) vs. BA (4×4)", caption: "Warum hängt die Invertierbarkeit von AB vs. BA allein von der Zwischendimension ab?" }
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
            { v: "b4_laplace", t: "B4: Laplace" },
            { v: "h4_d", t: "H4(a): Spat D" },
            { v: "h4_pipe", t: "H4(b,c): AB vs BA" }
          ]
        }
      ];
      if (s.mode === "b4_laplace") {
        list.push({
          type: "seg",
          key: "matPick",
          label: "Matrix aus B4",
          options: [{ v: "A", t: "A (2×2)" }, { v: "B", t: "B (3×3)" }, { v: "C", t: "C (4×4)" }]
        });
        if (s.matPick === "C") {
          list.push({ type: "range", key: "a", label: "Parameter a", min: -2, max: 3, step: 0.5 });
          list.push({ type: "range", key: "b", label: "Parameter b", min: -2, max: 3, step: 0.5 });
        }
      } else if (s.mode === "h4_d") {
        list.push({
          type: "seg",
          key: "vecView",
          label: "3D-Spat aus",
          rebuildStage: true,
          options: [{ v: "cols", t: "Spalten (s₁,s₂,s₃)" }, { v: "rows", t: "Zeilen (z₁,z₂,z₃)" }]
        });
        list.push({ type: "range", key: "c", label: "Parameter c", min: -2.0, max: 4.0, step: 0.25 });
        list.push({ type: "range", key: "d", label: "Parameter d", min: -2.0, max: 4.0, step: 0.25 });
        list.push({ type: "range", key: "e", label: "Parameter e", min: -2.0, max: 4.0, step: 0.25 });
      }
      return list;
    },
    getMatB4(s) {
      if (s.matPick === "A") return [[2, 1], [5, -3]];
      if (s.matPick === "B") return [[3, 2, 1], [4, -3, 1], [2, -1, 1]];
      const a = s.a, b = s.b;
      return [[a, a, a, 0], [a, 0, 0, b], [0, 0, b, b], [a, b, b, 0]];
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "b4_laplace") {
        this.renderB4Dom(canvases.lap, s, syncUI);
        if (!state.sc_c3d) {
          state.sc_c3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 38, target: [1.5, 0, 1] });
          state.sc_c3d.onRender = () => this.renderB43D(state.sc_c3d, s);
        }
        this.renderB43D(state.sc_c3d, s);
      } else if (s.mode === "h4_d") {
        if (!state.sc_c3d) {
          state.sc_c3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 42, target: [1, 1.5, 1.5] });
          state.sc_c3d.onRender = () => this.renderH4D3D(state.sc_c3d, s);
        }
        this.renderH4D3D(state.sc_c3d, s);
        this.renderH4DDom(canvases.mat, s);
      } else {
        this.renderH4Pipe(canvases.pipe);
      }
    },
    renderB4Dom(root, s, syncUI) {
      const M = this.getMatB4(s);
      const n = M.length;
      if (s.expIdx >= n) s.expIdx = 0;

      const rowBtns = Array.from({ length: n }, (_, i) =>
        `<button class="proof-step-btn${s.expType === "row" && s.expIdx === i ? " active" : ""}" data-et="row" data-ei="${i}">Zeile ${i + 1}</button>`
      ).join("");
      const colBtns = Array.from({ length: n }, (_, j) =>
        `<button class="proof-step-btn${s.expType === "col" && s.expIdx === j ? " active" : ""}" data-et="col" data-ei="${j}">Spalte ${j + 1}</button>`
      ).join("");

      const gridCells = [];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const active = (s.expType === "row" && s.expIdx === i) || (s.expType === "col" && s.expIdx === j);
          const sign = (i + j) % 2 === 0 ? "+" : "−";
          let cls = "mat-cell";
          if (active) {
            cls += (i + j) % 2 === 0 ? " cof-pos" : " cof-neg";
            if (M[i][j] === 0) cls += " cof-zero";
          } else if (
            (s.expType === "row" && s.expIdx !== i) ||
            (s.expType === "col" && s.expIdx !== j)
          ) {
            cls += " cof-minor";
          }
          gridCells.push(`<div class="${cls}">${active ? `${sign}${fmt(M[i][j], 2)}` : fmt(M[i][j], 2)}</div>`);
        }
      }

      const termsHtml = [];
      for (let k = 0; k < n; k++) {
        const r = s.expType === "row" ? s.expIdx : k;
        const c = s.expType === "row" ? k : s.expIdx;
        const val = M[r][c];
        const sgnNum = (r + c) % 2 === 0 ? 1 : -1;
        const sgn = sgnNum > 0 ? "+" : "−";
        if (val === 0) {
          termsHtml.push(`<div class="subminor-term zero">${sgn} 0 · [entfällt]</div>`);
          continue;
        }
        const sub = M.filter((_, ri) => ri !== r).map((row) => row.filter((_, ci) => ci !== c));
        const subDet = detN(sub);
        const signedTerm = sgnNum * val * subDet;
        const subFlatCells = sub
          .map((row) => row.map((v) => `<span>${fmt(v, 2)}</span>`).join(""))
          .join("");
        termsHtml.push(`
          <div class="subminor-term">
            <span>${sgn}(${fmt(val, 2)}) ·</span>
            <div class="mini-det" style="grid-template-columns:repeat(${n - 1}, auto);">${subFlatCells}</div>
            <span>= ${fmt(signedTerm, 2)}</span>
          </div>
        `);
      }

      root.innerHTML = `
        <div class="proof-steps">${rowBtns}</div>
        <div class="proof-steps">${colBtns}</div>
        <div class="mat-board">
          <div class="mat-grid" style="grid-template-columns:repeat(${n}, minmax(52px, auto));">
            ${gridCells.join("")}
          </div>
        </div>
        <div class="subminor-strip">
          ${termsHtml.join("")}
          <span style="margin-left:auto;">= <strong>${fmt(detN(M), 3)}</strong></span>
        </div>
      `;

      root.querySelectorAll("[data-et]").forEach((b) => {
        b.addEventListener("click", () => {
          s.expType = b.dataset.et;
          s.expIdx = parseInt(b.dataset.ei, 10);
          syncUI();
        });
      });
    },
    renderB43D(sc, s) {
      sc.clear();
      const M = this.getMatB4(s);
      if (s.matPick === "A") {
        sc.target = [1.5, 1, 0];
        sc.baseScale = 36;
        sc.addAxes(4.5, ["x", "y", "z"]);
        const c1 = [M[0][0], M[1][0], 0];
        const c2 = [M[0][1], M[1][1], 0];
        sc.addPolygon([[0, 0, 0], c1, vecAdd(c1, c2), c2], { color: [16, 185, 129], alpha: 0.45 });
        sc.addArrow([0, 0, 0], c1, { color: "#dc2626", label: "s₁" });
        sc.addArrow([0, 0, 0], c2, { color: "#2563eb", label: "s₂" });
      } else if (s.matPick === "B") {
        sc.target = [2, -1, 1];
        sc.baseScale = 40;
        sc.addAxes(4.5, ["x", "y", "z"]);
        const c1 = [M[0][0], M[1][0], M[2][0]];
        const c2 = [M[0][1], M[1][1], M[2][1]];
        const c3 = [M[0][2], M[1][2], M[2][2]];
        addParallelepiped(sc, c1, c2, c3, [59, 130, 246]);
      } else {
        sc.target = [1, 1, 1];
        sc.baseScale = 46;
        sc.addAxes(3.5, ["x", "y", "z"]);
        // Show 3D projection of first 3 columns in R³ (rows 1-3) for intuition
        const c1 = [M[0][0], M[1][0], M[2][0]];
        const c2 = [M[0][1], M[1][1], M[2][1]];
        const c3 = [M[0][2], M[1][2], M[2][2]];
        addParallelepiped(sc, c1, c2, c3, [217, 119, 6]);
        sc.addText([0, 0, -0.5], "(Projektion von C auf 3D)", { color: "#64748b" });
      }
      sc.render();
    },
    renderH4D3D(sc, s) {
      sc.clear();
      sc.target = [0.8, 1.2, 1.2];
      sc.baseScale = 42;
      sc.addAxes(4.0, ["x", "y", "z"]);
      const D = [
        [1, s.c, 0],
        [s.d, 2, 3],
        [2, 2, s.e]
      ];
      if (s.vecView === "rows") {
        addParallelepiped(sc, D[0], D[1], D[2], [124, 58, 237], ["z₁", "z₂", "z₃"]);
      } else {
        const c1 = [D[0][0], D[1][0], D[2][0]];
        const c2 = [D[0][1], D[1][1], D[2][1]];
        const c3 = [D[0][2], D[1][2], D[2][2]];
        addParallelepiped(sc, c1, c2, c3, [16, 185, 129], ["s₁", "s₂", "s₃"]);
      }
      sc.render();
    },
    renderH4DDom(root, s) {
      const D = [
        ["1", fmt(s.c, 2), "0"],
        [fmt(s.d, 2), "2", "3"],
        ["2", "2", fmt(s.e, 2)]
      ];
      const vecCols = ["#dc2626", "#059669", "#2563eb"];
      const isRows = s.vecView === "rows";
      const labels = isRows ? ["z₁", "z₂", "z₃"] : ["s₁", "s₂", "s₃"];
      const cellsHtml = D.map((row, ri) =>
        row
          .map((val, ci) => {
            const idx = isRows ? ri : ci;
            const bCol = vecCols[idx];
            const style = isRows
              ? `border-left:3.5px solid ${bCol};`
              : `border-top:3.5px solid ${bCol};`;
            const isParam = (ri === 0 && ci === 1) || (ri === 1 && ci === 0) || (ri === 2 && ci === 2);
            return `<div class="mat-cell${isParam ? " rhs" : ""}" style="${style}">${val}</div>`;
          })
          .join("")
      ).join("");

      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Matrix D(c, d, e) — ${isRows ? "Zeilenansicht" : "Spaltenansicht"}</div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch" style="background:#dc2626;"></span> ${labels[0]}</span>
            <span class="legend-item"><span class="swatch" style="background:#059669;"></span> ${labels[1]}</span>
            <span class="legend-item"><span class="swatch" style="background:#2563eb;"></span> ${labels[2]}</span>
          </div>
          <div class="mat-board">
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(54px, auto));">
              ${cellsHtml}
            </div>
          </div>
          <div style="font-size:12.5px;color:#475569;">
            Schalte oben zwischen <strong>Spalten</strong> und <strong>Zeilen</strong> um: Wann fallen zwei Vektoren (<code>s₁, s₂, s₃</code> oder <code>z₁, z₂, z₃</code>) direkt aufeinander?
          </div>
        </div>
      `;
    },
    renderH4Pipe(root) {
      const svg2D = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <line x1="8" y1="42" x2="60" y2="42" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="14" y1="46" x2="14" y2="6" stroke="#94a3b8" stroke-width="1.2"/>
        <rect x="20" y="14" width="24" height="22" fill="rgba(37,99,235,0.22)" stroke="#2563eb" stroke-width="1.8" rx="2"/>
      </svg>`;
      const svgSheetIn4D = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <line x1="34" y1="26" x2="10" y2="40" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="58" y2="40" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="34" y2="5" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="57" y2="14" stroke="#cbd5e1" stroke-width="1.2"/>
        <polygon points="16,32 38,14 52,22 30,40" fill="rgba(37,99,235,0.28)" stroke="#1d4ed8" stroke-width="1.8"/>
      </svg>`;
      const svgPara2D = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <line x1="8" y1="42" x2="60" y2="42" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="14" y1="46" x2="14" y2="6" stroke="#94a3b8" stroke-width="1.2"/>
        <polygon points="18,38 42,32 50,12 26,18" fill="rgba(5,150,105,0.25)" stroke="#059669" stroke-width="1.8"/>
      </svg>`;
      const svg4DCube = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <rect x="14" y="18" width="22" height="22" fill="rgba(37,99,235,0.14)" stroke="#2563eb" stroke-width="1.4"/>
        <rect x="28" y="8" width="22" height="22" fill="rgba(37,99,235,0.14)" stroke="#2563eb" stroke-width="1.4"/>
        <line x1="14" y1="18" x2="28" y2="8" stroke="#60a5fa" stroke-width="1.2"/>
        <line x1="36" y1="18" x2="50" y2="8" stroke="#60a5fa" stroke-width="1.2"/>
        <line x1="14" y1="40" x2="28" y2="30" stroke="#60a5fa" stroke-width="1.2"/>
        <line x1="36" y1="40" x2="50" y2="30" stroke="#60a5fa" stroke-width="1.2"/>
      </svg>`;
      const svgCrushed2D = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <rect x="10" y="10" width="48" height="32" fill="rgba(220,38,38,0.10)" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="3,2" rx="3"/>
        <polygon points="18,34 44,30 50,16 24,20" fill="rgba(220,38,38,0.28)" stroke="#b91c1c" stroke-width="1.8"/>
      </svg>`;
      const svgFlatIn4D = `<svg class="pipe-svg" viewBox="0 0 68 52">
        <line x1="34" y1="26" x2="10" y2="40" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="58" y2="40" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="34" y2="5" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="34" y1="26" x2="57" y2="14" stroke="#cbd5e1" stroke-width="1.2"/>
        <polygon points="14,34 40,16 54,20 28,38" fill="rgba(220,38,38,0.28)" stroke="#dc2626" stroke-width="1.8"/>
      </svg>`;

      root.innerHTML = `
        <div class="idx-card">
          <h4>Teil (b): Abbildungskette AB (2×2-Matrix)</h4>
          <div class="pipe-flow">
            <div class="pipe-node">${svg2D}ℝ²<span>Start (2D)</span></div>
            <div class="pipe-arrow">─ B(4×2) ▶</div>
            <div class="pipe-node wide">${svgSheetIn4D}ℝ⁴<span>2D-Blatt im ℝ⁴</span></div>
            <div class="pipe-arrow">─ A(2×4) ▶</div>
            <div class="pipe-node">${svgPara2D}ℝ²<span>Ziel (2D)</span></div>
          </div>
        </div>
        <div class="idx-card">
          <h4>Teil (c): Abbildungskette BA (4×4-Matrix)</h4>
          <div class="pipe-flow">
            <div class="pipe-node wide">${svg4DCube}ℝ⁴<span>Start (4D)</span></div>
            <div class="pipe-arrow">─ A(2×4) ▶</div>
            <div class="pipe-node bottleneck">${svgCrushed2D}ℝ²<span>Engpass! (≤ 2D)</span></div>
            <div class="pipe-arrow">─ B(4×2) ▶</div>
            <div class="pipe-node wide">${svgFlatIn4D}ℝ⁴<span>Ziel (2D-Blatt!)</span></div>
          </div>
        </div>
        <div style="font-size:13px;color:#334155;padding:4px 6px;">
          Schau auf die Skizzen: In (c) wird ein volles 4D-Volumen zuerst auf höchstens 2D gequetscht und danach in den ℝ⁴ zurückgelegt — sein 4D-Bild bleibt ein plattgedrücktes 2D-Blatt!
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b4_laplace") {
        const M = this.getMatB4(s);
        return `
          <div class="formula-line">det(${s.matPick}) = ${fmt(detN(M), 3)}</div>
          <div class="metric-row"><span class="metric-label">Größe</span><span class="metric-value">${M.length} × ${M.length}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle C(1, 2)</span><span class="metric-value">det C = −4</span></div>
        `;
      }
      if (s.mode === "h4_d") {
        return `
          <div class="formula-line">D = [[1, c, 0], [d, 2, 3], [2, 2, e]]</div>
          <div class="metric-row"><span class="metric-label">Parameter (c, d, e)</span><span class="metric-value">(${fmt(s.c, 2)}, ${fmt(s.d, 2)}, ${fmt(s.e, 2)})</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle (1, 3, 2)</span><span class="metric-value">det D = −2</span></div>
        `;
      }
      return `
        <div class="formula-line">A ∈ ℝ^(2×4),  B ∈ ℝ^(4×2)</div>
        <div class="metric-row"><span class="metric-label">Produkt AB</span><span class="metric-value">2 × 2</span></div>
        <div class="metric-row"><span class="metric-label">Produkt BA</span><span class="metric-value">4 × 4</span></div>
      `;
    },
    insight: (s) => {
      if (s.mode === "b4_laplace") {
        return `<p><strong>Laplace-Trick (B4):</strong> Entwickle immer nach der Zeile oder Spalte mit den meisten Nullen (z.B. Spalte 3 bei <code>B</code> oder Zeile 2 bei <code>C</code>) — jede Null spart eine komplette Unterdeterminante.</p>`;
      }
      if (s.mode === "h4_d") {
        return `<p><strong>Hausaufgabe 4(a):</strong> Die Determinante verschwindet immer dann, wenn zwei Zeilen oder Spalten proportional bzw. linear abhängig sind (dann kollabiert das 3D-Spat zu einer flachen Ebene).</p>`;
      }
      return `<p><strong>Hausaufgabe 4(b–c):</strong> Schau dir den Weg durch die Räume an: Bei <code>BA</code> geht ein 4-dimensionaler Raum durch einen 2-dimensionalen Flaschenhals — dabei geht zwangsläufig Information verloren.</p>`;
    }
  };

  global.Blatt07LinAlg = [
    ModGaussB1H1,
    ModRotationsB2H2,
    ModBasisTrafoB3H3,
    ModDeterminantsB4H4
  ];
})(window);
