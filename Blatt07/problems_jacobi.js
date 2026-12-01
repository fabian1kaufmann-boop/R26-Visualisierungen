(function (global) {
  "use strict";

  const { Scene3D, scalarColor, vecAdd, vecSub, vecScale, vecLen } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function addBox3D(sc, origin, v1, v2, v3, color = [59, 130, 246], labels = ["e₁", "e₂", "e₃"]) {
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
      sc.addPolygon(f, { color, alpha: 0.48, stroke: "rgba(15, 23, 42, 0.35)", lineWidth: 1.2 });
    }
    sc.addArrow(origin, P1, { color: "#dc2626", lineWidth: 2.6, label: labels[0] });
    sc.addArrow(origin, P2, { color: "#059669", lineWidth: 2.6, label: labels[1] });
    sc.addArrow(origin, P3, { color: "#2563eb", lineWidth: 2.6, label: labels[2] });
  }

  // =========================================================================
  // 5. B5 / H5: Jacobi-Determinante für Zylinder- & Kugelkoordinaten
  // =========================================================================
  const ModJacobi3D = {
    id: "b5_h5_jacobi3d",
    navGroup: "Jacobi-Determinante",
    code: "B5 / H5",
    badge: (s) => (s.mode === "b5" ? "Beispielaufgabe 5" : "Hausaufgabe 5"),
    badgeClass: (s) => (s.mode === "b5" ? "" : "hw"),
    title: "Jacobi-Matrix & Volumenelement dV (Zylinder / Kugel)",
    subtitle: "Wie sich das krummlinige Volumenelement mit dem Abstand zur Achse (ρ) bzw. den Polen (r, θ) dehnt und staucht.",
    layout: "split",
    defaults: { mode: "b5", rho: 1.2, phiDeg: 40, z0: 0.7, r: 1.4, thetaDeg: 55 },
    presets: (s) =>
      s.mode === "b5"
        ? [
            { label: "Standard (ρ=1.2, φ=40°)", patch: { rho: 1.2, phiDeg: 40, z0: 0.7 } },
            { label: "Nah an z-Achse (ρ=0.35)", patch: { rho: 0.35, phiDeg: 40, z0: 0.7 } }
          ]
        : [
            { label: "Äquator (θ=90°)", patch: { r: 1.4, thetaDeg: 90, phiDeg: 40 } },
            { label: "Nah am Pol (θ=20°)", patch: { r: 1.4, thetaDeg: 20, phiDeg: 40 } }
          ],
    panels: [
      { id: "c3d", type: "3d", title: "3D-Volumenelement dV im krummlinigen Netz", caption: "Ziehen zum Drehen. Beobachte, wie sich die Seitenlängen der bunten Zelle bei Bewegung ändern." },
      { id: "mat", type: "dom", title: "Jacobi-Matrix & Koordinatenrelation", caption: "Spalten der Jacobi-Matrix J sind genau die Tangentialvektoren an die Koordinatenlinien." }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Koordinatensystem",
          options: [{ v: "b5", t: "B5: Zylinder (ρ,φ,z)" }, { v: "h5", t: "H5: Kugel (r,θ,φ)" }]
        }
      ];
      if (s.mode === "b5") {
        list.push({ type: "range", key: "rho", label: "Radius ρ", min: 0.25, max: 1.9, step: 0.05 });
        list.push({ type: "range", key: "phiDeg", label: "Winkel φ (°)", min: 0, max: 350, step: 5 });
        list.push({ type: "range", key: "z0", label: "Höhe z", min: 0.2, max: 1.6, step: 0.05 });
      } else {
        list.push({ type: "range", key: "r", label: "Radius r", min: 0.4, max: 1.8, step: 0.05 });
        list.push({ type: "range", key: "thetaDeg", label: "Polarwinkel θ (°)", min: 10, max: 170, step: 5 });
        list.push({ type: "range", key: "phiDeg", label: "Azimut φ (°)", min: 0, max: 350, step: 5 });
      }
      return list;
    },
    render(canvases, s, state) {
      if (!state.sc_c3d) {
        state.sc_c3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 72, target: [0, 0, 0.5] });
        state.sc_c3d.onRender = () => this.render3D(state.sc_c3d, s);
      }
      this.render3D(state.sc_c3d, s);
      this.renderDom(canvases.mat, s);
    },
    render3D(sc, s) {
      sc.clear();
      if (s.mode === "b5") {
        sc.target = [0, 0, 0.7];
        sc.baseScale = 70;
        sc.addAxes(2.1, ["x", "y", "z"]);

        const ph = (s.phiDeg * Math.PI) / 180;
        const dr = 0.32, dph = 0.35, dz = 0.34;
        const cyl = (r, p, z) => [r * Math.cos(p), r * Math.sin(p), z];

        // Faint cylinder reference ring
        for (let i = 0; i < 36; i++) {
          const a0 = (i / 36) * Math.PI * 2, a1 = ((i + 1) / 36) * Math.PI * 2;
          sc.addLine(cyl(s.rho, a0, s.z0), cyl(s.rho, a1, s.z0), { color: "rgba(100,116,139,0.35)", dash: [3, 3] });
        }

        // Curved cylindrical cell
        sc.addParametricSurface(s.rho, s.rho + dr, 4, ph, ph + dph, 5, (r, p) => ({ p: cyl(r, p, s.z0), color: [59, 130, 246] }), { alpha: 0.72 });
        sc.addParametricSurface(s.rho, s.rho + dr, 4, ph, ph + dph, 5, (r, p) => ({ p: cyl(r, p, s.z0 + dz), color: [59, 130, 246] }), { alpha: 0.72 });
        sc.addParametricSurface(ph, ph + dph, 5, s.z0, s.z0 + dz, 4, (p, z) => ({ p: cyl(s.rho, p, z), color: [16, 185, 129] }), { alpha: 0.72 });
        sc.addParametricSurface(ph, ph + dph, 5, s.z0, s.z0 + dz, 4, (p, z) => ({ p: cyl(s.rho + dr, p, z), color: [16, 185, 129] }), { alpha: 0.72 });

        const O = cyl(s.rho, ph, s.z0);
        sc.addLine([0, 0, s.z0], O, { color: "#b45309", lineWidth: 2.2, dash: [4, 3] });
        sc.addText(vecScale(vecAdd([0, 0, s.z0], O), 0.5), "ρ", { color: "#b45309" });
        sc.addArrow(O, vecAdd(O, [0.55 * Math.cos(ph), 0.55 * Math.sin(ph), 0]), { color: "#dc2626", label: "∂r/∂ρ" });
        sc.addArrow(O, vecAdd(O, [-0.5 * s.rho * Math.sin(ph), 0.5 * s.rho * Math.cos(ph), 0]), { color: "#059669", label: "∂r/∂φ" });
        sc.addArrow(O, vecAdd(O, [0, 0, 0.5]), { color: "#2563eb", label: "∂r/∂z" });
      } else {
        sc.target = [0, 0, 0.2];
        sc.baseScale = 72;
        sc.addAxes(2.1, ["x", "y", "z"]);

        const th = (s.thetaDeg * Math.PI) / 180;
        const ph = (s.phiDeg * Math.PI) / 180;
        const dr = 0.28, dth = 0.28, dph = 0.34;
        const sph = (r, t, p) => [r * Math.sin(t) * Math.cos(p), r * Math.sin(t) * Math.sin(p), r * Math.cos(t)];

        // Reference sphere meridian & parallel
        for (let i = 0; i < 32; i++) {
          const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
          sc.addLine(sph(s.r, th, a0), sph(s.r, th, a1), { color: "rgba(100,116,139,0.35)", dash: [3, 3] });
        }

        // Meridian arc from +z pole down to O (showing angle theta)
        for (let i = 0; i < 16; i++) {
          const t0 = (th * i) / 16, t1 = (th * (i + 1)) / 16;
          sc.addLine(sph(s.r, t0, ph), sph(s.r, t1, ph), { color: "#059669", lineWidth: 1.9, dash: [3, 3] });
        }
        if (th > 0.22) {
          sc.addText(sph(s.r * 1.07, 0.5 * th, ph), "θ", { color: "#047857" });
        }

        sc.addParametricSurface(th, th + dth, 5, ph, ph + dph, 5, (t, p) => ({ p: sph(s.r, t, p), color: [59, 130, 246] }), { alpha: 0.72 });
        sc.addParametricSurface(th, th + dth, 5, ph, ph + dph, 5, (t, p) => ({ p: sph(s.r + dr, t, p), color: [59, 130, 246] }), { alpha: 0.72 });
        sc.addParametricSurface(s.r, s.r + dr, 4, ph, ph + dph, 5, (r, p) => ({ p: sph(r, th, p), color: [245, 158, 11] }), { alpha: 0.72 });
        sc.addParametricSurface(s.r, s.r + dr, 4, th, th + dth, 5, (r, t) => ({ p: sph(r, t, ph), color: [16, 185, 129] }), { alpha: 0.72 });

        const O = sph(s.r, th, ph);
        const zProj = [0, 0, s.r * Math.cos(th)];
        sc.addLine([0, 0, 0], O, { color: "#64748b", lineWidth: 1.8, dash: [4, 3] });
        sc.addText(vecScale(O, 0.5), "r", { color: "#475569" });
        sc.addLine(zProj, O, { color: "#2563eb", lineWidth: 2.2, dash: [4, 3] });

        const er = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
        const et = [Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th)];
        const ep = [-Math.sin(ph), Math.cos(ph), 0];
        sc.addArrow(O, vecAdd(O, vecScale(er, 0.45)), { color: "#dc2626", label: "dr" });
        sc.addArrow(O, vecAdd(O, vecScale(et, 0.35 * s.r)), { color: "#059669", label: "dθ-Kante" });
        sc.addArrow(O, vecAdd(O, vecScale(ep, 0.35 * s.r * Math.sin(th))), { color: "#2563eb", label: "dφ-Kante" });
      }
      sc.render();
    },
    renderDom(root, s) {
      if (!root) return;
      if (s.mode === "b5") {
        const ph = (s.phiDeg * Math.PI) / 180;
        const c = Math.cos(ph), sn = Math.sin(ph);
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Jacobi-Matrix J = ∂(x,y,z)/∂(ρ,φ,z) (B5)</div>
            <div class="mat-board">
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(76px, auto));">
                <div class="mat-cell">cos φ</div><div class="mat-cell">−ρ sin φ</div><div class="mat-cell">0</div>
                <div class="mat-cell">sin φ</div><div class="mat-cell">ρ cos φ</div><div class="mat-cell">0</div>
                <div class="mat-cell">0</div><div class="mat-cell">0</div><div class="mat-cell">1</div>
              </div>
            </div>
            <div class="formula-line">det(J) = ρ (cos²φ + sin²φ) = ρ = ${fmt(s.rho, 2)}</div>
            <div class="formula-line">det(J⁻¹) = 1/ρ = ${fmt(1 / s.rho, 3)},   det(J)·det(J⁻¹) = 1 ✓</div>
          </div>
          <div class="gauss-step-card">
            <div class="metric-row"><span class="metric-label">cos φ / sin φ</span><span class="metric-value">${fmt(c, 3)} / ${fmt(sn, 3)}</span></div>
            <div class="metric-row"><span class="metric-label">Volumenelement</span><span class="metric-value">dV = ρ dρ dφ dz</span></div>
          </div>
        `;
      } else {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">Kugelkoordinaten-Transformation (H5)</div>
            <div class="formula-line">x = r sin θ cos φ,  y = r sin θ sin φ,  z = r cos θ</div>
            <div style="font-size:12.5px;color:#475569;">
              Beobachte die blaue <code>dφ-Kante</code> in der 3D-Zelle, wenn du <code>θ</code> gegen <code>10°</code> (Pol) oder <code>90°</code> (Äquator) schiebst, und vergleiche beide mit der <code>dθ-Kante</code>!
            </div>
          </div>
          <div class="gauss-step-card">
            <div class="metric-row"><span class="metric-label">Aktueller Punkt (r, θ, φ)</span><span class="metric-value">(${fmt(s.r, 2)}, ${s.thetaDeg}°, ${s.phiDeg}°)</span></div>
            <div class="metric-row"><span class="metric-label">Kontrolle H5(b)</span><span class="metric-value">J · J⁻¹ = 1</span></div>
            <div class="metric-row"><span class="metric-label">Kontrolle H5(c)</span><span class="metric-value">det(J)·det(J⁻¹) = 1</span></div>
          </div>
        `;
      }
    },
    readout(s) {
      return s.mode === "b5"
        ? `<div class="formula-line">J = ∂(x,y,z)/∂(ρ,φ,z),  det(J) = ρ</div>`
        : `<div class="formula-line">J = ∂(x,y,z)/∂(r,θ,φ)   (Hausaufgabe 5)</div>`;
    },
    insight: (s) =>
      s.mode === "b5"
        ? `<p><strong>Warum steht ρ im Volumenelement?</strong> Ein Winkelstück <code>dφ</code> entspricht bei größerem Abstand <code>ρ</code> von der z-Achse einem längeren Bogenstück <code>ρ dφ</code> — genau die Länge der grünen Tangente <code>∂r/∂φ</code>.</p>`
        : `<p><strong>Hausaufgabe 5:</strong> Achte geometrisch darauf, wieso die Breite der Zelle in <code>φ</code>-Richtung nicht nur mit <code>r</code>, sondern auch am Pol (<code>θ → 0, π</code>) schrumpft!</p>`
  };

  // =========================================================================
  // 6. B6 / H6: 3D-Variablentransformation (Scherung -> Entkopplung)
  // =========================================================================
  const ModVarTrafo3D = {
    id: "b6_h6_vartrafo3d",
    navGroup: "Variablentransformation",
    code: "B6 / H6",
    badge: (s) => (s.mode === "b6" ? "Beispielaufgabe 6" : "Hausaufgabe 6"),
    badgeClass: (s) => (s.mode === "b6" ? "" : "hw"),
    title: "3D-Variablentransformation: Scherung → Würfel",
    subtitle: "Wie eine lineare Substitution gekoppelte Variablen in drei unabhängige 1D-Integrale entkoppelt.",
    layout: "split",
    defaults: { mode: "b6", a: 1.2, b: 1.2, c: 1.2, d: 2.0 },
    presets: (s) =>
      s.mode === "b6"
        ? [
            { label: "Kontrolle a=b=c=√π", patch: { a: Math.sqrt(Math.PI), b: Math.sqrt(Math.PI), c: Math.sqrt(Math.PI) } },
            { label: "Standard (1.2, 1.2, 1.2)", patch: { a: 1.2, b: 1.2, c: 1.2 } }
          ]
        : [
            { label: "Kontrolle a=b=c=π, d=2", patch: { a: Math.PI, b: Math.PI, c: Math.PI, d: 2.0 } },
            { label: "Scherung d = 0.5", patch: { a: 1.5, b: 1.5, c: 1.5, d: 0.5 } }
          ],
    panels: [
      { id: "c3dL", type: "3d", title: "Originalraum (x, y, z): geschertes Spat zu u,v,w ∈ [−1,1]", caption: "Ziehen zum Drehen. Die gekoppelte Transformation entspricht diesem schrägen Spat." },
      { id: "c3dR", type: "3d", title: "Zielraum (u, v, w): entkoppelter Einheitswürfel [−1,1]³", caption: "Ziehen zum Drehen. In (u, v, w) zerfällt das Dreifachintegral in drei 1D-Integrale." }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          options: [{ v: "b6", t: "B6: Gauß-3D" }, { v: "h6", t: "H6: Lorentz-3D" }]
        },
        { type: "range", key: "a", label: "Parameter a", min: 0.6, max: 3.4, step: 0.1 },
        { type: "range", key: "b", label: "Parameter b", min: 0.6, max: 3.4, step: 0.1 },
        { type: "range", key: "c", label: "Parameter c", min: 0.6, max: 3.4, step: 0.1 }
      ];
      if (s.mode === "h6") {
        list.push({ type: "range", key: "d", label: "Scherungsparameter d", min: 0.2, max: 3.0, step: 0.1 });
      }
      return list;
    },
    render(canvases, s, state) {
      if (!state.sc_c3dL) {
        state.sc_c3dL = new Scene3D(canvases.c3dL, { yaw: 0.72, pitch: 0.42, baseScale: 58, target: [0, 0, 0] });
        state.sc_c3dL.onRender = () => this.renderLeft3D(state.sc_c3dL, s);
      }
      if (!state.sc_c3dR) {
        state.sc_c3dR = new Scene3D(canvases.c3dR, { yaw: 0.72, pitch: 0.42, baseScale: 68, target: [0, 0, 0] });
        state.sc_c3dR.onRender = () => this.renderRight3D(state.sc_c3dR);
      }
      this.renderLeft3D(state.sc_c3dL, s);
      this.renderRight3D(state.sc_c3dR);
    },
    renderLeft3D(sc, s) {
      sc.clear();
      sc.addAxes(2.0, ["x", "y", "z"]);
      const { a, b, c, d } = s;
      // Map (u, v, w) in [-1, 1]^3 -> (x, y, z)
      let map;
      if (s.mode === "b6") {
        map = (u, v, w) => [
          0.5 * (u / a + v / b + w / c),
          0.5 * (u / a - v / b - w / c),
          0.5 * (u / a + v / b - w / c)
        ];
      } else {
        map = (u, v, w) => {
          const y = (a * u + d * b * v + d * c * w) / (2 * d + 1);
          const z = y - c * w;
          const x = 2 * y - b * v - c * w;
          return [x, y, z];
        };
      }
      const O = map(-1, -1, -1);
      const v1 = vecSub(map(1, -1, -1), O);
      const v2 = vecSub(map(-1, 1, -1), O);
      const v3 = vecSub(map(-1, -1, 1), O);
      const maxM = Math.max(1.2, vecLen(v1), vecLen(v2), vecLen(v3));
      sc.baseScale = Math.min(72, 115 / maxM);
      addBox3D(sc, O, v1, v2, v3, s.mode === "b6" ? [59, 130, 246] : [16, 185, 129], ["Δu", "Δv", "Δw"]);
      sc.render();
    },
    renderRight3D(sc) {
      sc.clear();
      sc.addAxes(1.8, ["u", "v", "w"]);
      addBox3D(sc, [-1, -1, -1], [2, 0, 0], [0, 2, 0], [0, 0, 2], [245, 158, 11], ["Δu", "Δv", "Δw"]);
      sc.render();
    },
    readout(s) {
      if (s.mode === "b6") {
        const J = 1 / (2 * s.a * s.b * s.c);
        const I = Math.pow(Math.PI, 1.5) * J;
        return `
          <div class="formula-line">u = a(x+y),  v = b(z−y),  w = c(x−z)</div>
          <div class="formula-line">J = |∂(u,v,w)/∂(x,y,z)|⁻¹ = 1/(2abc)</div>
          <div class="metric-row"><span class="metric-label">Jacobi-Faktor J</span><span class="metric-value">${fmt(J, 4)}</span></div>
          <div class="metric-row"><span class="metric-label">Integral I = √(π³)/(2abc)</span><span class="metric-value">${fmt(I, 4)}</span></div>
        `;
      }
      return `
        <div class="formula-line">u = (xd+y)/a,  v = (y+z−x)/b,  w = (y−z)/c</div>
        <div class="metric-row"><span class="metric-label">Parameter (a,b,c,d)</span><span class="metric-value">(${fmt(s.a, 2)}, ${fmt(s.b, 2)}, ${fmt(s.c, 2)}, ${fmt(s.d, 1)})</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle a=b=c=π, d=2</span><span class="metric-value">I = 1/5</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b6"
        ? `<p><strong>B6:</strong> In <code>(x, y, z)</code> sind alle drei Koordinaten im Exponenten gemischt. Die Transformation entkoppelt das Integral zu <code>J · ∫ e^(−u²) du ∫ e^(−v²) dv ∫ e^(−w²) dw</code>.</p>`
        : `<p><strong>Hausaufgabe 6:</strong> Da die gegebene Transformation <code>(u, v, w)</code> direkt von <code>(x, y, z)</code> abhängt, berechnest du die Jacobi-Determinante am schnellsten über die Inverse <code>|det(∂(u,v,w)/∂(x,y,z))|⁻¹</code>.</p>`
  };

  // =========================================================================
  // 7. B7 / H7: 2D-Variablentransformation (x, y) <-> (X, Y)
  // =========================================================================
  const ModVarTrafo2D = {
    id: "b7_h7_vartrafo2d",
    navGroup: "Variablentransformation",
    code: "B7 / H7",
    badge: (s) => (s.mode === "b7" ? "Beispielaufgabe 7 [Bonus]" : "Hausaufgabe 7 [Bonus]"),
    badgeClass: (s) => (s.mode === "b7" ? "" : "hw"),
    title: "2D-Variablentransformation (x, y) ↔ (X, Y)",
    subtitle: "Wie sich schiefe Integrationsgebiete durch einen linearen Koordinatenwechsel entzerren lassen.",
    layout: "split",
    defaults: {
      mode: "b7",
      domPick: "Q",
      xSlice: 0.75,
      a: 0.5,
      X0: 0.75,
      Y0: 0.25
    },
    presets: (s) =>
      s.mode === "b7"
        ? [
            { label: "Quadrat Q", patch: { domPick: "Q", xSlice: 0.75 } },
            { label: "Dreieck D", patch: { domPick: "D", xSlice: 0.55 } }
          ]
        : [
            { label: "Schnitt X₀ = 0.75 (a = 0.5)", patch: { a: 0.5, X0: 0.75, Y0: 0.25 } },
            { label: "Kontrolle a = 2^(−1/3)", patch: { a: Math.pow(2, -1 / 3), X0: 0.9, Y0: 0.2 } }
          ],
    panels: (s) => [
      {
        id: "c2dL",
        type: "2d",
        title: "Original-Ebene (x, y)",
        caption:
          s.mode === "b7"
            ? "Farbige Ränder entsprechen direkt den gleichfarbigen Geraden rechts. Rot = Schnitt zu festem X."
            : "Das vorgegebene (X, Y)-Netz auf T_a abgebildet: Grüne Linien X = const, lila Linien Y = const, rot gestrichelt = Scanlinie X = X₀."
      },
      {
        id: "c2dR",
        type: "2d",
        title: "Transformierte Ebene (X, Y)",
        caption:
          s.mode === "b7"
            ? "Die rote Schnittlinie zeigt den Integrationsbereich von Y bei festem X."
            : "Klicken/Ziehen in (X, Y): Bewege die rote Scanlinie X = X₀ und die grüne Zelle links durch das Trapez T_a!"
      }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [{ v: "b7", t: "B7 (mit Lösung)" }, { v: "h7", t: "H7 (Sandbox)" }]
        }
      ];
      if (s.mode === "b7") {
        list.push({
          type: "seg",
          key: "domPick",
          label: "Gebiet",
          options: [{ v: "Q", t: "Quadrat Q" }, { v: "D", t: "Dreieck D" }]
        });
        list.push({
          type: "range",
          key: "xSlice",
          label: "Schnitt X",
          min: 0.05,
          max: s.domPick === "Q" ? 1.95 : 0.95,
          step: 0.05
        });
      } else {
        list.push({ type: "range", key: "a", label: "Trapez-Parameter a ∈ (0, 1)", min: 0.15, max: 0.85, step: 0.05 });
        list.push({ type: "range", key: "X0", label: "Feste Linie X₀", min: 0.0, max: 1.3, step: 0.05 });
        list.push({ type: "range", key: "Y0", label: "Punkt Y₀ entlang X₀", min: -1.4, max: 1.8, step: 0.05 });
      }
      return list;
    },
    render(canvases, s, state, syncUI) {
      if (s.mode === "b7" && s.domPick === "D" && s.xSlice > 0.95) s.xSlice = 0.55;
      if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { keepAspect: true });
      if (!state.pR) {
        state.pR = new Plot2D(canvases.c2dR, { keepAspect: true });
        state.pR.attachProbe((wx, wy) => {
          if (s.mode === "h7") {
            s.X0 = Number(Math.max(0.0, Math.min(1.3, wx)).toFixed(2));
            s.Y0 = Number(Math.max(-1.4, Math.min(1.8, wy)).toFixed(2));
            syncUI();
          }
        });
      }
      if (s.mode === "b7") {
        this.renderB7(state.pL, state.pR, s);
      } else {
        this.renderH7(state.pL, state.pR, s);
      }
    },
    renderB7(pL, pR, s) {
      // Left: (x, y)
      pL.setBounds(-0.25, 1.35, -0.25, 1.35);
      const mL = pL.begin();
      pL.drawGridAndAxes(mL, { xStep: 0.5, yStep: 0.5, xLabel: "x", yLabel: "y" });
      const polyL = s.domPick === "Q" ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [1, 0], [0, 1]];
      pL.drawPolyline(mL, polyL, { closed: true, color: "rgba(100,116,139,0.35)", fill: "rgba(37,99,235,0.09)", lineWidth: 1.2 });

      // Color-matched edges on (x, y)
      pL.drawPolyline(mL, [[0, 0], [1, 0]], { color: "#2563eb", lineWidth: 2.8 });
      pL.drawPolyline(mL, [[0, 0], [0, 1]], { color: "#7c3aed", lineWidth: 2.8 });
      if (s.domPick === "Q") {
        pL.drawPolyline(mL, [[0, 1], [1, 1]], { color: "#059669", lineWidth: 2.8 });
        pL.drawPolyline(mL, [[1, 0], [1, 1]], { color: "#d97706", lineWidth: 2.8 });
      } else {
        pL.drawPolyline(mL, [[1, 0], [0, 1]], { color: "#059669", lineWidth: 2.8 });
      }

      const X = s.xSlice;
      const yMinSeg = X <= 1 ? -X : X - 2;
      const yMaxSeg = X <= 1 ? X : 2 - X;
      pL.drawPolyline(
        mL,
        [[0.5 * (X + yMinSeg), 0.5 * (X - yMinSeg)], [0.5 * (X + yMaxSeg), 0.5 * (X - yMaxSeg)]],
        { color: "#dc2626", lineWidth: 2.8 }
      );

      const { ctx: ctxL } = mL;
      ctxL.save();
      ctxL.font = "700 11px Segoe UI, sans-serif";
      const lblL = (wx, wy, txt, col, align = "center", base = "middle") => {
        const [px, py] = pL.toPx(wx, wy, mL);
        ctxL.fillStyle = col;
        ctxL.textAlign = align;
        ctxL.textBaseline = base;
        ctxL.fillText(txt, px, py);
      };
      lblL(0.5, -0.05, "y = 0", "#2563eb", "center", "top");
      lblL(-0.05, 0.5, "x = 0", "#7c3aed", "right", "middle");
      if (s.domPick === "Q") {
        lblL(0.5, 1.05, "y = 1", "#059669", "center", "bottom");
        lblL(1.05, 0.5, "x = 1", "#d97706", "left", "middle");
      } else {
        lblL(0.54, 0.54, "x+y = 1", "#059669", "left", "bottom");
      }
      ctxL.restore();

      // Right: (X, Y)
      pR.setBounds(-0.3, 2.3, -1.25, 1.25);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: 0.5, xLabel: "X", yLabel: "Y" });
      const polyR = s.domPick === "Q" ? [[0, 0], [1, -1], [2, 0], [1, 1]] : [[0, 0], [1, -1], [1, 1]];
      pR.drawPolyline(mR, polyR, { closed: true, color: "rgba(100,116,139,0.35)", fill: "rgba(16,185,129,0.10)", lineWidth: 1.2 });

      if (s.domPick === "Q") {
        pR.drawPolyline(mR, [[1, -1.18], [1, 1.18]], { color: "#94a3b8", dash: [4, 3], lineWidth: 1.4 });
        pR.drawPolyline(mR, [[0, 0], [1, 1]], { color: "#2563eb", lineWidth: 2.8 });
        pR.drawPolyline(mR, [[0, 0], [1, -1]], { color: "#7c3aed", lineWidth: 2.8 });
        pR.drawPolyline(mR, [[1, -1], [2, 0]], { color: "#059669", lineWidth: 2.8 });
        pR.drawPolyline(mR, [[1, 1], [2, 0]], { color: "#d97706", lineWidth: 2.8 });
      } else {
        pR.drawPolyline(mR, [[0, 0], [1, 1]], { color: "#2563eb", lineWidth: 2.8 });
        pR.drawPolyline(mR, [[0, 0], [1, -1]], { color: "#7c3aed", lineWidth: 2.8 });
        pR.drawPolyline(mR, [[1, -1], [1, 1]], { color: "#059669", lineWidth: 2.8 });
      }

      const { ctx: ctxR } = mR;
      ctxR.save();
      ctxR.font = "700 11px Segoe UI, sans-serif";
      const lblR = (wx, wy, txt, col, align = "center", base = "middle") => {
        const [px, py] = pR.toPx(wx, wy, mR);
        ctxR.fillStyle = col;
        ctxR.textAlign = align;
        ctxR.textBaseline = base;
        ctxR.fillText(txt, px, py);
      };
      lblR(0.45, 0.56, "Y = X", "#2563eb", "right", "bottom");
      lblR(0.45, -0.56, "Y = −X", "#7c3aed", "right", "top");
      if (s.domPick === "Q") {
        lblR(1.55, 0.55, "Y = 2−X", "#d97706", "left", "bottom");
        lblR(1.55, -0.55, "Y = X−2", "#059669", "left", "top");
        lblR(1.02, -1.14, "X = 1", "#64748b", "left", "bottom");
      } else {
        lblR(1.06, 0.0, "X = 1", "#059669", "left", "middle");
      }
      ctxR.restore();

      pR.drawArrow(mR, [X, yMinSeg], [X, yMaxSeg], {
        color: "#dc2626",
        lineWidth: 2.8,
        label: `[${fmt(yMinSeg, 2)}, ${fmt(yMaxSeg, 2)}]`,
        labelOffset: [8, -8]
      });
    },
    renderH7(pL, pR, s) {
      const a = s.a;
      const fwd = (X, Y) => [0.6 * X + 0.6 * Y, 0.6 * X - 0.4 * Y];

      // Left: (x, y) trapezoid Ta + forward-mapped (X, Y) grid (NO inverse map!)
      pL.setBounds(-0.25, 1.75, -0.25, 1.25);
      const mL = pL.begin();
      pL.drawScalarField(
        mL,
        (x, y) => {
          if (x < 0 || y < 0 || y > 1 - (2 / 3) * x || y < a - (2 / 3) * x) return NaN;
          return Math.cos(Math.PI * Math.pow((2 / 3) * x + y, 3)) * (x - y);
        },
        -1.2,
        1.2,
        75,
        75
      );
      pL.drawGridAndAxes(mL, { xStep: 0.5, yStep: 0.5, xLabel: "x", yLabel: "y" });

      // Forward-mapped (X, Y) coordinate grid in (x, y)
      const xVals = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2];
      for (const Xv of xVals) {
        pL.drawPolyline(mL, [fwd(Xv, -1.6), fwd(Xv, 2.0)], { color: "rgba(5, 150, 105, 0.34)", lineWidth: 1.15 });
      }
      const yVals = [-1.0, -0.5, 0, 0.5, 1.0, 1.5];
      for (const Yv of yVals) {
        pL.drawPolyline(mL, [fwd(0, Yv), fwd(1.4, Yv)], { color: "rgba(124, 58, 237, 0.22)", lineWidth: 1.0 });
      }

      // Highlighted Trapezoid Ta edges
      pL.drawPolyline(mL, [[0, a], [1.5 * a, 0]], { color: "#0f172a", lineWidth: 2.6 });
      pL.drawPolyline(mL, [[0, 1], [1.5, 0]], { color: "#0f172a", lineWidth: 2.6 });
      pL.drawPolyline(mL, [[0, a], [0, 1]], { color: "#d97706", lineWidth: 3.0 });
      pL.drawPolyline(mL, [[1.5 * a, 0], [1.5, 0]], { color: "#2563eb", lineWidth: 3.0 });

      const { ctx: ctxL } = mL;
      ctxL.save();
      ctxL.font = "700 11px Segoe UI, sans-serif";
      const lbl = (wx, wy, txt, col, align = "center", base = "middle") => {
        const [px, py] = pL.toPx(wx, wy, mL);
        ctxL.fillStyle = col;
        ctxL.textAlign = align;
        ctxL.textBaseline = base;
        ctxL.fillText(txt, px, py);
      };
      lbl(-0.04, 0.5 * (a + 1), "x=0", "#b45309", "right", "middle");
      lbl(0.75 * (a + 1), -0.04, "y=0", "#1d4ed8", "center", "top");
      lbl(0.36 * (a + 1), 0.25 * (a + 1), "T_a", "#0f172a", "center", "middle");
      ctxL.restore();

      // Forward scan line X = X0 & small cell + probe
      pL.drawPolyline(mL, [fwd(s.X0, -1.6), fwd(s.X0, 2.0)], { color: "#dc2626", dash: [6, 3], lineWidth: 2.4 });
      const dC = 0.18;
      pL.drawPolyline(
        mL,
        [fwd(s.X0, s.Y0), fwd(s.X0 + dC, s.Y0), fwd(s.X0 + dC, s.Y0 + dC), fwd(s.X0, s.Y0 + dC)],
        { closed: true, color: "#059669", fill: "rgba(16,185,129,0.28)", lineWidth: 1.8 }
      );
      const ptL = fwd(s.X0, s.Y0);
      pL.drawPoint(mL, ptL, { color: "#dc2626", radius: 5, label: "(x, y)", offset: [7, -7] });

      // Right: (X, Y) plane matching grid + vertical scan line X = X0 + cell + probe
      pR.setBounds(-0.2, 1.45, -1.6, 1.9);
      const mR = pR.begin();
      pR.drawGridAndAxes(mR, { xStep: 0.5, yStep: 0.5, xLabel: "X", yLabel: "Y" });
      for (const Xv of xVals) {
        pR.drawPolyline(mR, [[Xv, -1.6], [Xv, 1.9]], { color: "rgba(5, 150, 105, 0.34)", lineWidth: 1.15 });
      }
      for (const Yv of yVals) {
        pR.drawPolyline(mR, [[-0.2, Yv], [1.45, Yv]], { color: "rgba(124, 58, 237, 0.22)", lineWidth: 1.0 });
      }
      pR.drawPolyline(mR, [[s.X0, -1.6], [s.X0, 1.9]], { color: "#dc2626", dash: [6, 3], lineWidth: 2.4 });
      pR.drawPolyline(
        mR,
        [[s.X0, s.Y0], [s.X0 + dC, s.Y0], [s.X0 + dC, s.Y0 + dC], [s.X0, s.Y0 + dC]],
        { closed: true, color: "#059669", fill: "rgba(16,185,129,0.28)", lineWidth: 1.8 }
      );
      pR.drawPoint(mR, [s.X0, s.Y0], { color: "#dc2626", radius: 5, label: "(X₀, Y₀)", offset: [7, -7] });

      const { ctx: ctxR } = mR;
      ctxR.save();
      ctxR.font = "700 11.5px Segoe UI, sans-serif";
      ctxR.fillStyle = "#dc2626";
      ctxR.textAlign = "left";
      ctxR.textBaseline = "top";
      const [spx, spy] = pR.toPx(s.X0, 1.82, mR);
      ctxR.fillText(`X = ${fmt(s.X0, 2)}`, Math.min(mR.ox + mR.plotW - 58, spx + 5), spy);
      ctxR.restore();
    },
    readout(s) {
      if (s.mode === "b7") {
        const X = s.xSlice;
        const yLo = X <= 1 ? -X : X - 2;
        const yHi = X <= 1 ? X : 2 - X;
        return `
          <div class="formula-line">x = ½(X+Y), y = ½(X−Y) ⇔ X = x+y, Y = x−y</div>
          <div class="formula-line">det J = −½,  |det J| = ½,  det J⁻¹ = −2</div>
          <div class="metric-row"><span class="metric-label">Y-Grenzen bei X=${fmt(X, 2)}</span><span class="metric-value">[${fmt(yLo, 2)}, ${fmt(yHi, 2)}]</span></div>
          <div class="metric-row"><span class="metric-label">I₁(Q) / I₂(n)</span><span class="metric-value">1 / 1/((n+1)(n+2))</span></div>
        `;
      }
      const pxy = [0.6 * s.X0 + 0.6 * s.Y0, 0.6 * s.X0 - 0.4 * s.Y0];
      return `
        <div class="formula-line">x = ⅗X + ⅗Y,   y = ⅗X − ⅖Y</div>
        <div class="metric-row"><span class="metric-label">Trapez-Parameter a</span><span class="metric-value">${fmt(s.a, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">Sonde (X₀, Y₀) ↦ (x, y)</span><span class="metric-value">(${fmt(s.X0, 2)}, ${fmt(s.Y0, 2)}) ↦ (${fmt(pxy[0], 2)}, ${fmt(pxy[1], 2)})</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle H7(b)</span><span class="metric-value">I(2^(−1/3)) = −1/(8π)</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b7"
        ? `<p><strong>B7:</strong> Das Quadrat <code>Q</code> wird in <code>(X, Y)</code> zu einer um 45° gedrehten Raute mit doppelter Fläche (daher <code>|det J| = ½</code>). Die rote Linie zeigt, warum das <code>Y</code>-Integral bei <code>X = 1</code> in zwei Abschnitte zerfällt.</p>`
        : `<p><strong>H7 Sandbox:</strong> Die grünen <code>X = const</code>-Linien laufen exakt parallel zu den schrägen Trapezrändern — schiebe die rote Scanlinie <code>X₀</code> und beobachte, wo sie die gelbe (<code>x=0</code>) und blaue (<code>y=0</code>) Wand trifft!</p>`
  };

  global.Blatt07Jacobi = [
    ModJacobi3D,
    ModVarTrafo3D,
    ModVarTrafo2D
  ];
})(window);
