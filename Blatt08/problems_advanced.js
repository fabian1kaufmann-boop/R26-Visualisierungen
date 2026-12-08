(function (global) {
  "use strict";

  const { Scene3D, scalarColor, vecAdd, vecSub, vecScale, vecDot, vecCross, vecLen, vecNorm } = global.Eng3D;
  const { Plot2D } = global.Eng2D;

  function fmt(v, d = 3) {
    if (!Number.isFinite(v)) return "∞";
    const c = Math.abs(v) < 1e-9 ? 0 : v;
    return Number(c.toFixed(d)).toString();
  }

  function addPlanePatch(sc, uVec, vVec, halfSpan, color = [59, 130, 246], alpha = 0.25) {
    const segs = 4;
    for (let i = 0; i < segs; i++) {
      const a0 = -halfSpan + (2 * halfSpan * i) / segs;
      const a1 = -halfSpan + (2 * halfSpan * (i + 1)) / segs;
      for (let j = 0; j < segs; j++) {
        const b0 = -halfSpan + (2 * halfSpan * j) / segs;
        const b1 = -halfSpan + (2 * halfSpan * (j + 1)) / segs;
        const p1 = vecAdd(vecScale(uVec, a0), vecScale(vVec, b0));
        const p2 = vecAdd(vecScale(uVec, a1), vecScale(vVec, b0));
        const p3 = vecAdd(vecScale(uVec, a1), vecScale(vVec, b1));
        const p4 = vecAdd(vecScale(uVec, a0), vecScale(vVec, b1));
        sc.addPolygon([p1, p2, p3, p4], { color, alpha, unlit: true });
      }
    }
  }

  function renderPhasorSVG(re, im, label, color = "#2563eb") {
    const mag = Math.hypot(re, im);
    const cx = 42, cy = 44, R = 26;
    const scale = mag > 1e-6 ? R * Math.min(1, mag) : 0;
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
  // 5. B5 / H5: Entartetes Eigenwertproblem, Gram-Schmidt & 4×4-Blöcke
  // =========================================================================
  const ModDegenerateGSB5H5 = {
    id: "b5_h5_degenerate_gs",
    navGroup: "Entartung & Gram-Schmidt",
    code: "B5 / H5",
    badge: (s) => (s.mode === "b5" ? "Beispielaufgabe 5" : "Hausaufgabe 5"),
    badgeClass: (s) => (s.mode === "b5" ? "" : "hw"),
    title: "Entartete Eigenwerte, Gram-Schmidt & 4×4-Blockstruktur",
    subtitle: "Warum entartete Eigenwerte eine ganze 2D-Eigenebene aufspannen — und wie Gram-Schmidt darin eine 90°-Basis baut.",
    layout: (s) => (s.mode === "h5_blk" ? "single" : "split"),
    defaults: { mode: "b5", gsT: 1.0, rotDeg: 0, h5RotDeg: 45, showCross: true, groupBlocks: false },
    presets: (s) => {
      if (s.mode === "b5") {
        return [
          { label: "Vor GS (gs = 0)", patch: { gsT: 0.0, rotDeg: 0 } },
          { label: "Nach Gram-Schmidt (gs = 1)", patch: { gsT: 1.0, rotDeg: 0 } },
          { label: "Eigenbasis um 35° drehen", patch: { gsT: 1.0, rotDeg: 35 } }
        ];
      }
      if (s.mode === "h5_gs") {
        return [
          { label: "Winkel 45° in Ebene", patch: { h5RotDeg: 45, showCross: true } },
          { label: "Um 60° gedreht", patch: { h5RotDeg: 105, showCross: true } }
        ];
      }
      return [
        { label: "Original-Reihenfolge (1,2,3,4)", patch: { groupBlocks: false } },
        { label: "Nach (1,4) & (2,3) gruppiert", patch: { groupBlocks: true } }
      ];
    },
    panels(s) {
      if (s.mode === "b5") {
        return [
          {
            id: "c3d",
            type: "3d",
            title: "B5: 2D-Eigenebene (λ₁,₂ = 1) ⊥ v₃ (λ₃ = 7) & Gram-Schmidt",
            caption: "Ziehen zum Drehen. In der blauen Eigenebene darfst du v'₁, v'₂ frei wählen — Gram-Schmidt zieht den v'₁-Anteil von v₂ ab!"
          },
          { id: "domR", type: "dom", title: "B5: Lösung & Gram-Schmidt-Rechnung", caption: "Sobald die Spalten orthonormal sind, gilt T⁻¹ = Tᵀ." }
        ];
      }
      if (s.mode === "h5_gs") {
        return [
          {
            id: "c3d",
            type: "3d",
            title: "H5(a): Prinzip — Einfacher EV n fixiert die 2D-Eigenebene ⊥ n",
            caption: "Generisches 3D-Modell (nicht die Lösung von H5a!): Der einfache Eigenvektor n legt die gesamte grüne Eigenebene fest; mit einem Vektor v_a darin ist v_b = n × v_a sofort senkrecht!"
          },
          {
            id: "domR",
            type: "dom",
            title: "Gegebene Matrix H5(a) & Hinweis aus dem Blatt",
            caption: "Allgemeine Geometrie ohne H5(a)-Eigenwerte vorwegzunehmen."
          }
        ];
      }
      return [
        {
          id: "domL",
          type: "dom",
          title: "H5(b): Versteckte 2×2-Blockstruktur der 4×4-Matrix A",
          caption: "Schalte 'Zeilen/Spalten gruppieren' um: Warum zerfällt det(A − λ1) sofort in zwei 2×2-Blöcke?"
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
            { v: "b5", t: "B5: Eigenebene + GS" },
            { v: "h5_gs", t: "H5(a): Ebene ⊥ n" },
            { v: "h5_blk", t: "H5(b): 4×4-Blöcke" }
          ]
        }
      ];
      if (s.mode === "b5") {
        list.push({ type: "range", key: "gsT", label: "Gram-Schmidt-Schritt", min: 0.0, max: 1.0, step: 0.02 });
        list.push({ type: "range", key: "rotDeg", label: "Eigenbasis in Ebene drehen (°)", min: 0, max: 180, step: 5 });
      } else if (s.mode === "h5_gs") {
        list.push({ type: "range", key: "h5RotDeg", label: "Eigenvektor v_a in Ebene ⊥ n drehen (°)", min: 0, max: 180, step: 5 });
        list.push({ type: "check", key: "showCross", label: "Partner v_b = n × v_a (90°) zeigen" });
      } else {
        list.push({ type: "check", key: "groupBlocks", label: "Zeilen/Spalten (1,4) & (2,3) gruppieren" });
      }
      return list;
    },
    render(canvases, s, state) {
      if (s.mode === "b5" || s.mode === "h5_gs") {
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 66, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.render3D(state.sc3d, s);
        }
        this.render3D(state.sc3d, s);
        this.renderDom(canvases.domR, s);
      } else {
        this.renderH5BlkDom(canvases.domL, s);
      }
    },
    render3D(sc, s) {
      sc.clear();
      sc.addAxes(1.6, ["x¹", "x²", "x³"]);

      if (s.mode === "b5") {
        const v3 = vecNorm([1, -1, 2]);
        const b1 = vecNorm([1, 1, 0]);
        const b2 = vecNorm([-1, 1, 1]);
        const a = (s.rotDeg * Math.PI) / 180;
        const v1p = vecAdd(vecScale(b1, Math.cos(a)), vecScale(b2, Math.sin(a)));
        const v2pBasis = vecAdd(vecScale(b1, -Math.sin(a)), vecScale(b2, Math.cos(a)));

        addPlanePatch(sc, b1, b2, 1.35, [59, 130, 246], 0.22);
        sc.addArrow([0, 0, 0], vecScale(v3, 1.25), { color: "#dc2626", lineWidth: 2.9, label: "v₃ (λ₃=7)" });

        const v2Raw = vecAdd(vecScale(v1p, 0.8), vecScale(v2pBasis, 1.05));
        const projLen = vecDot(v1p, v2Raw);
        const projVec = vecScale(v1p, projLen);
        const vCur = vecSub(v2Raw, vecScale(projVec, s.gsT));

        sc.addArrow([0, 0, 0], v1p, { color: "#059669", lineWidth: 2.8, label: "v'₁" });
        sc.addLine([0, 0, 0], v2Raw, { color: "rgba(100,116,139,0.45)", dash: [4, 3], lineWidth: 1.6 });
        if (s.gsT < 0.98) {
          sc.addLine(v2Raw, vCur, { color: "#d97706", dash: [3, 3], lineWidth: 1.9 });
          sc.addArrow([0, 0, 0], projVec, { color: "#d97706", lineWidth: 1.9, headSize: 6, label: "Anteil längs v'₁" });
        }
        sc.addArrow([0, 0, 0], vCur, { color: "#2563eb", lineWidth: 2.8, label: s.gsT > 0.96 ? "v'₂⊥ (90°!)" : "v₂ − t·Proj" });
      } else {
        const n = vecNorm([0.35, -0.55, 0.76]);
        const e1 = vecNorm(vecCross(n, [1, 0, 0]));
        const e2 = vecCross(n, e1);
        addPlanePatch(sc, e1, e2, 1.3, [16, 185, 129], 0.22);

        const a = (s.h5RotDeg * Math.PI) / 180;
        const va = vecAdd(vecScale(e1, Math.cos(a)), vecScale(e2, Math.sin(a)));
        const vb = vecCross(n, va);

        sc.addArrow([0, 0, 0], vecScale(n, 1.2), { color: "#dc2626", lineWidth: 2.9, label: "n (zu einfachem λ₁)" });
        sc.addArrow([0, 0, 0], va, { color: "#059669", lineWidth: 2.8, label: "v_a ∈ Ebene" });

        // Small 3D right-angle corner between n and va
        const sN = vecScale(n, 0.24), sA = vecScale(va, 0.24);
        sc.addLine(sN, vecAdd(sN, sA), { color: "#059669", lineWidth: 1.5 });
        sc.addLine(sA, vecAdd(sN, sA), { color: "#059669", lineWidth: 1.5 });

        if (s.showCross) {
          sc.addArrow([0, 0, 0], vb, { color: "#2563eb", lineWidth: 2.8, label: "v_b = n × v_a (90°)" });
          const sB = vecScale(vb, 0.24);
          sc.addLine(sA, vecAdd(sA, sB), { color: "#2563eb", lineWidth: 1.5 });
          sc.addLine(sB, vecAdd(sA, sB), { color: "#2563eb", lineWidth: 1.5 });
        }
      }
      sc.render();
    },
    renderDom(root, s) {
      const gaussDiagHtml = `
        <table class="mini-table">
          <thead><tr><th>Gauß-Diagnose bei (A − λ1)v = 0</th><th>Bedeutung</th></tr></thead>
          <tbody>
            <tr><td><code>0 Nullzeilen</code></td><td>Rechenfehler! <code>λ</code> ist kein Eigenwert (<code>det ≠ 0</code>).</td></tr>
            <tr><td><code>1 Nullzeile</code></td><td>1 freier Parameter ⇒ 1D-Eigenlinie.</td></tr>
            <tr><td><code>2 Nullzeilen</code></td><td>2 freie Parameter ⇒ 2D-Eigenebene ⇒ GS <em>nur</em> hier anwenden!</td></tr>
          </tbody>
        </table>
      `;
      if (s.mode === "b5") {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">B5: Gegebene Matrix A &amp; Gram-Schmidt-Lösung</div>
            <div class="mat-board" style="padding:2px 0;">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(40px, auto));">
                <div class="mat-cell">2</div><div class="mat-cell">−1</div><div class="mat-cell">2</div>
                <div class="mat-cell">−1</div><div class="mat-cell">2</div><div class="mat-cell">−2</div>
                <div class="mat-cell">2</div><div class="mat-cell">−2</div><div class="mat-cell">5</div>
              </div>
            </div>
            <div class="formula-line">det(A−λ1) = −(λ−1)²(λ−7)  ⇒  λ₁=λ₂=1, λ₃=7</div>
            <div class="formula-line">Eigenebene (λ=1): v¹ − v² + 2v³ = 0  (2 freie Parameter!)</div>
            <div class="formula-line">v'₁ = 1/√2 (1,1,0)ᵀ,  v'₂,⊥ = v₂ − v'₁(v'₁·v₂) = (−1,1,1)ᵀ</div>
            <div class="formula-line">T = [[1/√2, −1/√3, 1/√6], [1/√2, 1/√3, −1/√6], [0, 1/√3, 2/√6]]</div>
            ${gaussDiagHtml}
          </div>
        `;
      } else {
        root.innerHTML = `
          <div class="gauss-step-card">
            <div style="font-size:13px;font-weight:700;">H5(a): Gegebene Matrix &amp; Hinweis</div>
            <div class="mat-board">
              <span class="mat-op">A =</span>
              <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(44px, auto));">
                <div class="mat-cell">15</div><div class="mat-cell">6</div><div class="mat-cell">−3</div>
                <div class="mat-cell">6</div><div class="mat-cell">6</div><div class="mat-cell">6</div>
                <div class="mat-cell">−3</div><div class="mat-cell">6</div><div class="mat-cell">15</div>
              </div>
            </div>
            <div class="formula-line">Hinweis vom Blatt: v₃ = 1/√3 (1, 1, 1)ᵀ  (zu λ₂ = λ₃)</div>
            <div class="formula-line">Trick im ℝ³: v_b = n × v₃  (oder Gram-Schmidt in Ebene ⊥ n)</div>
            <div style="font-size:12.5px;color:#475569;">
              Der einfache Eigenvektor <code>n</code> spannt die gesamte 2D-Eigenebene <code>⊥ n</code> eindeutig auf — daher genügt ein weiterer Vektor darin (hier <code>v₃</code>) plus <code>n × v₃</code> (oder GS)!
            </div>
            ${gaussDiagHtml}
          </div>
        `;
      }
    },
    renderH5BlkDom(root, s) {
      const M = [
        ["−1", "0", "0", "2i"],
        ["0", "7", "2", "0"],
        ["0", "2", "4", "0"],
        ["−2i", "0", "0", "2"]
      ];
      const order = s.groupBlocks ? [0, 3, 1, 2] : [0, 1, 2, 3];
      const isA = (idx) => idx === 0 || idx === 3;
      const cells = [];
      for (const r of order) {
        for (const c of order) {
          let cls = "mat-cell";
          if (isA(r) && isA(c)) cls += " block-a";
          else if (!isA(r) && !isA(c)) cls += " block-b";
          else cls += " block-zero";
          cells.push(`<div class="${cls}">${M[r][c]}</div>`);
        }
      }
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">H5(b): 4×4-Matrix A (${s.groupBlocks ? "Basis umgeordnet: (1,4 | 2,3)" : "Original-Indexreihenfolge (1,2,3,4)"})</div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch" style="background:#93c5fd;"></span> Block {1, 4}</span>
            <span class="legend-item"><span class="swatch" style="background:#6ee7b7;"></span> Block {2, 3}</span>
            <span class="legend-item"><span class="swatch" style="background:#cbd5e1;"></span> Entkoppelte Nullen</span>
          </div>
          <div class="mat-board">
            <span class="mat-op">${s.groupBlocks ? "A_umg =" : "A ="}</span>
            <div class="mat-grid" style="grid-template-columns:repeat(4, minmax(48px, auto));">
              ${cells.join("")}
            </div>
          </div>
          <div class="formula-line">Hinweis vom Blatt: v₃ = 1/√5 (0, 1, −2, 0)ᵀ  (zu λ₂ = λ₃)</div>
          <div style="font-size:12.5px;color:#475569;">
            <strong>Erkenntnis:</strong> Die Zeilen/Spalten <code>{1, 4}</code> (blau) mischen niemals mit <code>{2, 3}</code> (grün)! Wenn du <code>det(A − λ1)</code> nach Nullzeilen/-spalten entwickelst, zerfällt das 4×4-Polynom sofort in das Produkt zweier einfacher 2×2-Determinanten.
          </div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>Block-Bonus für Eigenvektoren (automatische Orthogonalität!):</strong><br/>
            Jeder Eigenvektor aus dem <code>{1,4}</code>-Block hat die Form <code>(u¹, 0, 0, u⁴)ᵀ</code>, jeder aus <code>{2,3}</code> die Form <code>(0, w², w³, 0)ᵀ</code> ⇒ ihr Skalarprodukt <code>u†w = 0</code> verschwindet automatisch — selbst bei entarteten Eigenwerten aus verschiedenen Blöcken!
          </div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b5") {
        return `
          <div class="formula-line">det(A−λ1) = −(λ−1)²(λ−7),   Tᵀ = T⁻¹</div>
          <div class="metric-row"><span class="metric-label">Spur / Det Check</span><span class="metric-value">1+1+7 = 9,  1·1·7 = 7 ✓</span></div>
        `;
      }
      return `
        <div class="formula-line">Gram-Schmidt: v'₂,⊥ = v₂ − v'₁⟨v'₁, v₂⟩,  v'₂ = v'₂,⊥ / ‖v'₂,⊥‖</div>
        <div class="metric-row"><span class="metric-label">Checks am Ende</span><span class="metric-value">∑λ = Tr A, ∏λ = det A, TDT⁻¹ = A</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b5"
        ? `<p><strong>B5:</strong> Bei entarteten Eigenwerten bleibt nach dem Gauß-Verfahren nur noch eine einzige Gleichung übrig — sie beschreibt die 2D-Eigenebene senkrecht zu <code>v₃</code>. Drehe den Regler „Eigenbasis in Ebene drehen“, um zu sehen, dass jede orthonormale Wahl in dieser Ebene <code>A</code> diagonalisiert.</p>`
        : s.mode === "h5_gs"
        ? `<p><strong>Hausaufgabe 5(a):</strong> Bestimme zuerst den einfachen Eigenvektor (<code>n</code>): Er legt die 2D-Eigenebene senkrecht zu ihm fest. Zusammen mit dem Hinweis <code>v₃ = (1,1,1)ᵀ/√3</code> findest du den zweiten Eigenvektor in dieser Ebene direkt per Kreuzprodukt <code>n × v₃</code> oder Gram-Schmidt!</p>`
        : `<p><strong>Hausaufgabe 5(b):</strong> Schalte oben auf <em>gruppiert</em> um — man sieht sofort, warum sich die 4×4-Matrix komplett in ein blaues 2×2-System und ein grünes 2×2-System aufspaltet (inklusive hermitesch konjugiertem <code>T⁻¹ = T†</code>).</p>`
  };

  // =========================================================================
  // 6. B6 / H6: Allgemeine mehrdimensionale Gauß-Integrale
  // =========================================================================
  const ModGaussIntegralB6H6 = {
    id: "b6_h6_gauss_integral",
    navGroup: "Gauß-Integrale",
    code: "B6 / H6",
    badge: (s) => (s.mode === "h6" ? "Hausaufgabe 6" : "Beispielaufgabe 6"),
    badgeClass: (s) => (s.mode === "h6" ? "hw" : ""),
    title: "Mehrdim. Gauß-Integrale & Hauptachsen",
    subtitle: "Wie das orthogonale Diagonalisieren von A Mischterme im Exponenten entfernt und das Integral entkoppelt.",
    layout: "split",
    defaults: { mode: "b6", a: 1.0 },
    presets: (s) =>
      s.mode === "b6"
        ? [
            { label: "Kontrolle a = 1 (I = π/(2√3))", patch: { a: 1.0 } },
            { label: "Kreis a = 3 (Mischterm = 0)", patch: { a: 3.0 } },
            { label: "Gestreckt a = 0.4", patch: { a: 0.4 } }
          ]
        : [
            { label: "Kontrolle a = 3 (Pfannkuchen)", patch: { a: 3.0 } },
            { label: "Kugel a = 1 (Mischterm = 0)", patch: { a: 1.0 } },
            { label: "Zigarre a = 0.35", patch: { a: 0.35 } }
          ],
    panels(s) {
      if (s.mode === "b6") {
        return [
          {
            id: "c2dL",
            type: "2d",
            title: "B6: Original (x, y) — gedrehte Gauß-Glocke (45°)",
            caption: "Mischterm 2(a−3)xy koppelt x & y. Rot/Grün = Hauptachsen v₁, v₂; gestrichelt = Einheitsquadrat (Fläche 1)."
          },
          {
            id: "c2dR",
            type: "2d",
            title: "B6: Transformiert (x̃, ỹ) — entkoppelt mit J = |det T| = 1",
            caption: "In Eigenkoordinaten verschwinden Mischterme (2a x̃² + 6 ỹ²); das Quadrat wird zur Raute (Fläche 1 ⇒ J = 1)."
          }
        ];
      }
      return [
        {
          id: "c3d",
          type: "3d",
          title: "H6: 3D-Niveaufläche Exponent(x,y,z) = 1 (Kugel / Zigarre / Pfannkuchen)",
          caption: "Ziehen zum Drehen. Beobachte die Rotationssymmetrie um die Raumdiagonale (1, 1, 1)!"
        },
        {
          id: "domR",
          type: "dom",
          title: "Gegebenes 3D-Gauß-Integral & allgemeine Formel (H6)",
          caption: "Symmetrisiere den Exponenten zu xᵀAx und bestimme die 3 Eigenwerte von A."
        }
      ];
    },
    controls(s) {
      return [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabe",
          rebuildStage: true,
          options: [
            { v: "b6", t: "B6: 2D-Gauß" },
            { v: "h6", t: "H6: 3D-Gauß" }
          ]
        },
        { type: "range", key: "a", label: "Parameter a > 0", min: 0.25, max: 4.0, step: 0.05 }
      ];
    },
    render(canvases, s, state) {
      if (s.mode === "b6") {
        if (!state.pL) state.pL = new Plot2D(canvases.c2dL, { xMin: -1.6, xMax: 1.6, yMin: -1.6, yMax: 1.6 });
        if (!state.pR) state.pR = new Plot2D(canvases.c2dR, { xMin: -1.6, xMax: 1.6, yMin: -1.6, yMax: 1.6 });
        this.renderB6Left(state.pL, s);
        this.renderB6Right(state.pR, s);
      } else {
        if (!state.sc3d) {
          // Sideways camera angle perpendicular to (1,1,1) so cigar/pancake silhouette is immediately clear
          state.sc3d = new Scene3D(canvases.c3d, { yaw: -0.65, pitch: 0.25, baseScale: 96, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderH63D(state.sc3d, s);
        }
        this.renderH63D(state.sc3d, s);
        this.renderH6Dom(canvases.domR, s);
      }
    },
    renderB6Left(p2d, s) {
      const m = p2d.begin();
      const a = s.a;
      const fn = (x, y) => Math.exp(-((a + 3) * x * x + 2 * (a - 3) * x * y + (a + 3) * y * y));
      p2d.drawScalarField(m, fn, 0, 1, 70, 70);
      p2d.drawContours(m, fn, [0.15, 0.35, 0.6, 0.85], 70, 70, "#334155");
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "x", yLabel: "y" });
      p2d.drawPolyline(m, [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], { closed: true, color: "#0f172a", dash: [4, 3], lineWidth: 1.4 });
      const r2 = Math.SQRT1_2;
      p2d.drawArrow(m, [0, 0], [r2, r2], { color: "#dc2626", lineWidth: 2.5, label: "v₁ (λ₁=2a)" });
      p2d.drawArrow(m, [0, 0], [r2, -r2], { color: "#059669", lineWidth: 2.5, label: "v₂ (λ₂=6)" });
    },
    renderB6Right(p2d, s) {
      const m = p2d.begin();
      const a = s.a;
      const fn = (u, v) => Math.exp(-(2 * a * u * u + 6 * v * v));
      p2d.drawScalarField(m, fn, 0, 1, 70, 70);
      p2d.drawContours(m, fn, [0.15, 0.35, 0.6, 0.85], 70, 70, "#334155");
      p2d.drawGridAndAxes(m, { xStep: 0.5, yStep: 0.5, xLabel: "x̃", yLabel: "ỹ" });
      const s2 = Math.SQRT1_2;
      p2d.drawPolyline(m, [[-s2, 0], [0, s2], [s2, 0], [0, -s2]], { closed: true, color: "#0f172a", dash: [4, 3], lineWidth: 1.4 });
      p2d.drawArrow(m, [0, 0], [1, 0], { color: "#dc2626", lineWidth: 2.5, label: "x̃-Achse" });
      p2d.drawArrow(m, [0, 0], [0, 1], { color: "#059669", lineWidth: 2.5, label: "ỹ-Achse" });
    },
    renderH63D(sc, s) {
      sc.clear();
      sc.addAxes(1.4, ["x", "y", "z"]);
      const a = s.a;
      // Symmetry axis (1, 1, 1)
      sc.addLine([-1.05, -1.05, -1.05], [1.05, 1.05, 1.05], { color: "#7c3aed", dash: [4, 3], lineWidth: 2.0 });
      sc.addText([-0.92, -0.92, -1.02], "Achse (1,1,1)", { color: "#6d28d9" });

      // Evaluate level set directly from GIVEN quadratic exponent = 1 (NO matrix A or eigenvalues computed!)
      const quad = (x, y, z) =>
        (a + 2) * (x * x + y * y + z * z) + 2 * (a - 1) * (x * y + y * z + x * z);
      const tCol = a < 1 ? 0.15 : Math.abs(a - 1) < 0.08 ? 0.45 : 0.85;
      const baseRgb = scalarColor(tCol);
      sc.addParametricSurface(0, Math.PI, 18, 0, Math.PI * 2, 32, (th, ph) => {
        const ux = Math.sin(th) * Math.cos(ph);
        const uy = Math.sin(th) * Math.sin(ph);
        const uz = Math.cos(th);
        const q = Math.max(0.05, quad(ux, uy, uz));
        const rad = 1 / Math.sqrt(q);
        return { p: [rad * ux, rad * uy, rad * uz], color: baseRgb };
      }, { alpha: 0.65 });
      sc.render();
    },
    renderH6Dom(root, s) {
      const shapeTxt =
        Math.abs(s.a - 1) < 0.08
          ? "a ≈ 1: Perfekte Kugel (Mischterm 2(a−1) ≈ 0, alle 3 Achsen gleich lang)"
          : s.a > 1
          ? "a > 1: Abgeflachter Pfannkuchen senkrecht zur (1,1,1)-Achse (2 lange, 1 kurze Achse!)"
          : "a < 1: Längliche Zigarre entlang der (1,1,1)-Achse (1 lange, 2 gleich kurze Achsen!)";
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Hausaufgabe 6: Gegebenes 3D-Gauß-Integral</div>
          <div class="formula-line">I(a) = ∫ dx dy dz exp(−[(a+2)(x²+y²+z²) + 2(a−1)(xy+yz+xz)])</div>
          <div class="formula-line">Allgemeine Formel (aus B6):  I = √(πⁿ / det A),   J = |det T| = 1</div>
          <div style="font-size:12.5px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:7px 9px;">
            <strong>Geometrie bei a = ${fmt(s.a, 2)}:</strong> ${shapeTxt}
          </div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>½-Regel &amp; warum T herausfällt (generisch):</strong><br/>
            • Mischterm <code>2c₁₂·xy = c₁₂·xy + c₁₂·yx</code> symmetrisch auf <code>A₁₂ = A₂₁ = c₁₂</code> aufteilen (Faktor ½ nicht vergessen!).<br/>
            • <code>A = Aᵀ</code> ⇒ orthogonales <code>T</code> existiert mit <code>J = |det T| = 1</code> ⇒ <code>I = ∏√(π/λ_i) = √(πⁿ / det A)</code> (nur Eigenwerte <code>λ_i &gt; 0</code> nötig!).
          </div>
          <div class="metric-row"><span class="metric-label">Kontrollergebnis (vom Blatt)</span><span class="metric-value">I(3) = 1/9 √(π³)</span></div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b6") {
        const I = Math.PI / (2 * Math.sqrt(3 * s.a));
        return `
          <div class="formula-line">A = [[a+3, a−3], [a−3, a+3]] ⇒ λ₁=2a, λ₂=6, det A = 12a</div>
          <div class="formula-line">T = 1/√2 [[1, 1], [1, −1]],   det T = −1,  J = |det T| = 1</div>
          <div class="metric-row"><span class="metric-label">Integral I(a) = π/(2√(3a))</span><span class="metric-value">${fmt(I, 4)}</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle a = 1</span><span class="metric-value">π/(2√3) ≈ ${fmt(Math.PI / (2 * Math.sqrt(3)), 4)} ✓</span></div>
        `;
      }
      return `
        <div class="formula-line">Exponent = xᵀ A x   mit symmetrischer 3×3-Matrix A</div>
        <div class="metric-row"><span class="metric-label">Parameter a</span><span class="metric-value">${fmt(s.a, 2)}</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle a = 3</span><span class="metric-value">I(3) = 1/9 √(π³)</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b6"
        ? `<p><strong>B6:</strong> Eine orthogonale Diagonalisierung überführt das Koordinatensystem starr (hier eine Drehspiegelung mit <code>det T = −1</code>, also <code>J = |det T| = 1</code>; mit <code>−v₂</code> wäre <code>det T = +1</code> eine reine Drehung) auf die Hauptachsen der Ellipse. Ohne Mischterme zerfällt <code>e^(−x̃ᵀDx̃)</code> sofort in zwei 1D-Gauß-Integrale!</p>`
        : `<p><strong>Hausaufgabe 6:</strong> Dreh das 3D-Ellipsoid links! Da <code>x, y, z</code> völlig symmetrisch auftreten, ist die Form um <code>(1,1,1)</code> rotationssymmetrisch — genau das verrät dir, warum zwei Eigenwerte entartet sind (und dass du <code>T</code> nicht explizit brauchst, weil <code>|det T| = 1</code>).</p>`
  };

  // =========================================================================
  // 7. B7 / H7: Spin-½ & Spin-1 Matrizen [Bonus]
  // =========================================================================
  const ModSpinB7H7 = {
    id: "b7_h7_spin",
    navGroup: "Spin-Matrizen [Bonus]",
    code: "B7 / H7",
    badge: (s) => (s.mode === "h7" ? "Hausaufgabe 7 [Bonus]" : "Beispielaufgabe 7 [Bonus]"),
    badgeClass: (s) => (s.mode === "h7" ? "hw" : ""),
    title: "Spin-½ & Spin-1 Matrizen: Eigenzustände & Phasenwahl",
    subtitle: "Warum S_x, S_y, S_z dasselbe Spektrum besitzen und wie die Phasenkonvention die globale Phase e^(iα) festlegt.",
    layout: "split",
    defaults: { mode: "b7", spinAxis: "y", eigPick: 0, phaseDeg: 45, h7Case: "std", h7PhaseDeg: 60 },
    presets: (s) =>
      s.mode === "b7"
        ? [
            { label: "Konvention v¹ > 0 reell (α = 0°)", patch: { phaseDeg: 0 } },
            { label: "S_y (+½) mit Phase 45°", patch: { spinAxis: "y", eigPick: 0, phaseDeg: 45 } },
            { label: "S_z (−½)", patch: { spinAxis: "z", eigPick: 1, phaseDeg: 0 } }
          ]
        : [
            { label: "Standard α = 0° (c¹ > 0)", patch: { h7Case: "std", h7PhaseDeg: 0 } },
            { label: "Sonderfall c¹ = 0 (α = 0° ⇒ c² > 0)", patch: { h7Case: "zero1", h7PhaseDeg: 0 } },
            { label: "Sonderfall c¹ = 0 gedreht (α = 90°)", patch: { h7Case: "zero1", h7PhaseDeg: 90 } }
          ],
    panels(s) {
      if (s.mode === "b7") {
        return [
          {
            id: "c3d",
            type: "3d",
            title: "B7 (Spin-½): Bloch-Kugel mit Eigenzuständen von S_x, S_y, S_z",
            caption: "Ziehen zum Drehen. Alle drei Operatoren sind räumliche Drehungen derselben Pauli-Struktur — darum haben alle λ = ±½!"
          },
          {
            id: "domR",
            type: "dom",
            title: `B7: Eigenvektor & komplexe Phasen-Uhren für S_${s.spinAxis}`,
            caption: "Drehe die globale Phase α: Beide Zeiger drehen gemeinsam. Bei α = 0° zeigt die erste Komponente positiv auf +Re!"
          }
        ];
      }
      return [
        {
          id: "domL",
          type: "dom",
          title: "H7 (Spin-1): Gegebene 3×3-Matrizen S_x, S_y, S_z",
          caption: "Alle drei Matrizen sind hermitesch (S_j† = S_j) und spurfrei."
        },
        {
          id: "domR",
          type: "dom",
          title: "Phasenkonvention-Tester (generischer 3D-Testvektor)",
          caption: "Übe das Festlegen der globalen Phase e^(iα) anhand eines beliebigen Beispielvektors (kein H7-Eigenvektor!)."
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
            { v: "b7", t: "B7: Spin-½" },
            { v: "h7", t: "H7: Spin-1" }
          ]
        },
        {
          type: "seg",
          key: "spinAxis",
          label: "Spin-Matrix",
          options: [{ v: "x", t: "S_x" }, { v: "y", t: "S_y" }, { v: "z", t: "S_z" }]
        }
      ];
      if (s.mode === "b7") {
        list.push({
          type: "seg",
          key: "eigPick",
          label: "Eigenwert",
          options: [{ v: 0, t: "λ = +½" }, { v: 1, t: "λ = −½" }]
        });
        list.push({ type: "range", key: "phaseDeg", label: "Globale Phase α (°)", min: 0, max: 360, step: 5 });
      } else {
        list.push({
          type: "seg",
          key: "h7Case",
          label: "Testvektor-Typ",
          options: [
            { v: "std", t: "Standard (c¹ ≠ 0)" },
            { v: "zero1", t: "Sonderfall (c¹ = 0)" }
          ]
        });
        list.push({ type: "range", key: "h7PhaseDeg", label: "Test-Phase α (°)", min: 0, max: 360, step: 5 });
      }
      return list;
    },
    getSpinHalfVec(axis, pick) {
      const s2 = Math.SQRT1_2;
      if (axis === "x") return pick === 0 ? [[s2, 0], [s2, 0]] : [[s2, 0], [-s2, 0]];
      if (axis === "y") return pick === 0 ? [[s2, 0], [0, s2]] : [[s2, 0], [0, -s2]];
      return pick === 0 ? [[1, 0], [0, 0]] : [[0, 0], [1, 0]];
    },
    render(canvases, s, state) {
      if (s.mode === "b7") {
        if (!state.sc3d) {
          state.sc3d = new Scene3D(canvases.c3d, { yaw: 0.72, pitch: 0.42, baseScale: 74, target: [0, 0, 0] });
          state.sc3d.onRender = () => this.renderBloch3D(state.sc3d, s);
        }
        this.renderBloch3D(state.sc3d, s);
        this.renderB7Dom(canvases.domR, s);
      } else {
        this.renderH7LeftDom(canvases.domL, s);
        this.renderH7RightDom(canvases.domR, s);
      }
    },
    renderBloch3D(sc, s) {
      sc.clear();
      sc.addAxes(1.3, ["x", "y", "z"]);
      const N = 36;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
        sc.addLine([Math.cos(a0), Math.sin(a0), 0], [Math.cos(a1), Math.sin(a1), 0], { color: "rgba(100,116,139,0.3)", dash: [3, 3] });
        sc.addLine([Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a1), 0, Math.sin(a1)], { color: "rgba(100,116,139,0.22)", dash: [3, 3] });
        sc.addLine([0, Math.cos(a0), Math.sin(a0)], [0, Math.cos(a1), Math.sin(a1)], { color: "rgba(100,116,139,0.22)", dash: [3, 3] });
      }

      const poles = [
        { axis: "x", sign: 0, p: [1, 0, 0], lbl: "|+x⟩" },
        { axis: "x", sign: 1, p: [-1, 0, 0], lbl: "|−x⟩" },
        { axis: "y", sign: 0, p: [0, 1, 0], lbl: "|+y⟩" },
        { axis: "y", sign: 1, p: [0, -1, 0], lbl: "|−y⟩" },
        { axis: "z", sign: 0, p: [0, 0, 1], lbl: "|+z⟩" },
        { axis: "z", sign: 1, p: [0, 0, -1], lbl: "|−z⟩" }
      ];
      for (const pl of poles) {
        const isCur = pl.axis === s.spinAxis && pl.sign === s.eigPick;
        const isOp = pl.axis === s.spinAxis;
        if (isCur) {
          sc.addArrow([0, 0, 0], pl.p, { color: "#dc2626", lineWidth: 3.2, label: `${pl.lbl} (${s.eigPick === 0 ? "+½" : "−½"})` });
        } else {
          sc.addPoint(pl.p, { color: isOp ? "#2563eb" : "#64748b", radius: isOp ? 5.2 : 3.8, label: pl.lbl });
        }
      }
      sc.render();
    },
    renderB7Dom(root, s) {
      const vec = this.getSpinHalfVec(s.spinAxis, s.eigPick);
      const a = (s.phaseDeg * Math.PI) / 180;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rotC = ([r, im]) => [r * ca - im * sa, r * sa + im * ca];
      const v1 = rotC(vec[0]);
      const v2 = rotC(vec[1]);
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">B7: S_${s.spinAxis}, Eigenwert λ = ${s.eigPick === 0 ? "+½" : "−½"}</div>
          <div class="formula-line">v_j,a (α = ${s.phaseDeg}°) = e^(iα) · v_konvention</div>
          <div class="phasor-grid">
            ${renderPhasorSVG(v1[0], v1[1], "1. Komponente v¹", "#dc2626")}
            ${renderPhasorSVG(v2[0], v2[1], "2. Komponente v²", "#2563eb")}
          </div>
          <div style="font-size:12px;color:#475569;">
            Jeder Eigenvektor ist nur bis auf eine globale Phase <code>e^(iα)</code> eindeutig! Bei <code>α = 0°</code> liegt die erste nicht-verschwindende Komponente positiv auf der reellen Achse.
          </div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>Achtung Winkel-Falle (180° vs. 90°):</strong> Die Bloch-Kugel verdoppelt Hilbert-Raum-Winkel (<code>θ_Bloch = 2·θ_Hilbert</code>). Deshalb stehen <strong>orthogonale</strong> Eigenzustände wie <code>|+z⟩</code> und <code>|−z⟩</code> hier <strong>180° gegenüber</strong> (antipodal) — nicht bei 90° wie reelle Eigenvektoren im ℝ³!
          </div>
        </div>
      `;
    },
    renderH7LeftDom(root, s) {
      const mats = {
        x: { pre: "S_x = 1/√2", cells: ["0", "1", "0", "1", "0", "1", "0", "1", "0"] },
        y: { pre: "S_y = 1/√2", cells: ["0", "−i", "0", "i", "0", "−i", "0", "i", "0"] },
        z: { pre: "S_z =", cells: ["1", "0", "0", "0", "0", "0", "0", "0", "−1"] }
      };
      const cur = mats[s.spinAxis];
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Gegebene Spin-1-Matrix S_${s.spinAxis} (H7 Bonus)</div>
          <div class="mat-board">
            <span class="mat-op">${cur.pre}</span>
            <div class="mat-grid" style="grid-template-columns:repeat(3, minmax(46px, auto));">
              ${cur.cells.map((v) => `<div class="mat-cell">${v}</div>`).join("")}
            </div>
          </div>
          <div class="metric-row"><span class="metric-label">Hermitizität</span><span class="metric-value">S_j† = S_j  (reelle Eigenwerte)</span></div>
          <div class="metric-row"><span class="metric-label">Kontrolle (vom Blatt)</span><span class="metric-value">∑_{a=1}^3 λ_{j,a} = 0</span></div>
        </div>
      `;
    },
    renderH7RightDom(root, s) {
      const a = (s.h7PhaseDeg * Math.PI) / 180;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rotC = ([r, im]) => [r * ca - im * sa, r * sa + im * ca];
      const isZero1 = s.h7Case === "zero1";
      // Arbitrary generic test vectors (NOT Spin-1 eigenvectors!)
      const baseVec = isZero1
        ? [[0, 0], [0.5, 0], [0, -Math.sqrt(3) / 2]]
        : [[0.5, 0], [0, 0.5], [-Math.SQRT1_2, 0]];
      const c1 = rotC(baseVec[0]);
      const c2 = rotC(baseVec[1]);
      const c3 = rotC(baseVec[2]);
      const formulaTxt = isZero1
        ? "c(α) = e^(iα) · (0, ½, −(√3/2)i)ᵀ"
        : "c(α) = e^(iα) · (½, ½i, −1/√2)ᵀ";
      const noteTxt = isZero1
        ? `Hier ist <strong>Komponente 1 = 0</strong> (wie bei <code>S_z</code>-Eigenvektoren!). Deshalb greift die Fallback-Regel: Wähle <code>α</code> so, dass die <strong>2. Komponente</strong> (oder 3., falls auch 2. = 0) positiv auf <code>+Re</code> zeigt.`
        : `Multiplizierst du einen normierten komplexen Eigenvektor mit <code>e^(iα)</code>, bleiben <code>‖v‖ = 1</code> und <code>S_j v = λ v</code> erhalten — die Konvention wählt <code>α</code> so, dass Komponente 1 (oder falls 0, Komponente 2 bzw. 3) auf <code>+Re</code> liegt.`;
      root.innerHTML = `
        <div class="gauss-step-card">
          <div style="font-size:13px;font-weight:700;">Globale Phasen-Konvention (${isZero1 ? "Sonderfall c¹ = 0" : "Beispiel-Testvektor"})</div>
          <div class="formula-line">${formulaTxt}   <span style="color:#64748b;">(kein Eigenvektor von H7)</span></div>
          <div class="phasor-grid three">
            ${renderPhasorSVG(c1[0], c1[1], "Komponente 1", "#dc2626")}
            ${renderPhasorSVG(c2[0], c2[1], "Komponente 2", "#059669")}
            ${renderPhasorSVG(c3[0], c3[1], "Komponente 3", "#2563eb")}
          </div>
          <div style="font-size:12px;color:#475569;">${noteTxt}</div>
          <div style="font-size:12px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:7px 9px;">
            <strong>Phasenkonvention von Hand (3 Schritte):</strong><br/>
            1. Normiere <code>v</code> auf <code>‖v‖ = 1</code>. 2. Wähle den ersten Eintrag <code>v^k ≠ 0</code> (mit <code>v^k = |v^k|e^(iα)</code>). 3. Multipliziere <strong>alle</strong> Komponenten gemeinsam mit <code>e^(−iα) = v̄^k / |v^k|</code> (Merke: <code>−1 ↦ ·(−1)</code>, <code>+i ↦ ·(−i)</code>, <code>−i ↦ ·(+i)</code> — niemals nur eine Komponente drehen!).
          </div>
        </div>
      `;
    },
    readout(s) {
      if (s.mode === "b7") {
        return `
          <div class="formula-line">S_x, S_y, S_z haben alle λ₁ = +½, λ₂ = −½  (∑λ = 0 ✓)</div>
          <div class="metric-row"><span class="metric-label">Aktiver Operator</span><span class="metric-value">S_${s.spinAxis}</span></div>
          <div class="metric-row"><span class="metric-label">Globale Phase α</span><span class="metric-value">${s.phaseDeg}°</span></div>
        `;
      }
      return `
        <div class="formula-line">S_j ∈ ℂ^(3×3)   (j = x, y, z)</div>
        <div class="metric-row"><span class="metric-label">Kontrolle 1</span><span class="metric-value">Alle 3 haben dieselben Eigenwerte</span></div>
        <div class="metric-row"><span class="metric-label">Kontrolle 2</span><span class="metric-value">∑_{a=1}^3 λ_{j,a} = 0</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b7"
        ? `<p><strong>B7 (Spin-½):</strong> <em>Raumisotropie:</em> Ein Stern-Gerlach-Magnet misst entlang <code>x, y, z</code> dieselben Eigenwerte <code>±½</code> — algebraisch spiegelt das unitäre Ähnlichkeit von <code>S_x, S_y, S_z</code> wider. Auf der Bloch-Kugel (<code>θ_Bloch = 2·θ_Hilbert</code>) sitzen orthogonale Zustände <code>180°</code> gegenüber.</p>`
        : `<p><strong>Hausaufgabe 7 (Spin-1):</strong> Wie bei Spin-½ sind <code>S_x, S_y, S_z</code> wegen Raumisotropie unitär ähnlich und besitzen alle dasselbe reelle Spektrum (da <code>S_z</code> schon diagonal ist, siehst du die erwarteten Eigenwerte sofort als Check!). Wähle die globale Phase so, dass der erste nicht-verschwindende Eintrag positiv reell ist.</p>`
  };

  global.Blatt08Advanced = [
    ModDegenerateGSB5H5,
    ModGaussIntegralB6H6,
    ModSpinB7H7
  ];
})(window);
