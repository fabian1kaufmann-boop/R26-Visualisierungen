(function (global) {
  "use strict";

  const IE = global.IndexEngine;
  const COORDS = ["x", "y", "z"];

  const B4_STEPS = [
    {
      title: "Start: Komponente i",
      formula: (iCls) =>
        `[∇ × (∇f)]<sub><span class="idx-pill ${iCls}" data-idx="i">i</span></sub> = ε<sub><span class="idx-pill ${iCls}" data-idx="i">i</span><span class="idx-pill idx-d0" data-idx="j">j</span><span class="idx-pill idx-d1" data-idx="k">k</span></sub> ∂<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ∂<sub><span class="idx-pill idx-d1" data-idx="k">k</span></sub> f`,
      desc: "Definition der Rotation angewendet auf den Gradienten (∇f)_k = ∂_k f.",
      sign: 1,
      swapDeriv: false,
      schwarz: false
    },
    {
      title: "(i) Antisymmetrie von ε",
      formula: (iCls) =>
        `= −ε<sub><span class="idx-pill ${iCls}" data-idx="i">i</span><span class="idx-pill idx-d1" data-idx="k">k</span><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ∂<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ∂<sub><span class="idx-pill idx-d1" data-idx="k">k</span></sub> f`,
      desc: "Vertauschen zweier Nachbarindizes (j ↔ k) im Levi-Civita-Symbol zieht ein Minuszeichen vor den Ausdruck — die Gesamtsumme ändert ihren Wert dadurch NICHT.",
      sign: -1,
      swapEps: true,
      swapDeriv: false,
      schwarz: false
    },
    {
      title: "(ii) Dummy-Indizes j ↔ k umbenennen",
      formula: (iCls) =>
        `= −ε<sub><span class="idx-pill ${iCls}" data-idx="i">i</span><span class="idx-pill idx-d0" data-idx="j">j</span><span class="idx-pill idx-d1" data-idx="k">k</span></sub> ∂<sub><span class="idx-pill idx-d1" data-idx="k">k</span></sub> ∂<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub> f`,
      desc: "j und k sind Summationsindizes (laufen beide über x, y, z). Umbenennen ändert nur die Buchstaben — die konkrete Summe rechts bleibt exakt gleich!",
      sign: -1,
      swapEps: false,
      swapDeriv: true,
      schwarz: false
    },
    {
      title: "(iii) Satz von Schwarz",
      formula: (iCls) =>
        `= −ε<sub><span class="idx-pill ${iCls}" data-idx="i">i</span><span class="idx-pill idx-d0" data-idx="j">j</span><span class="idx-pill idx-d1" data-idx="k">k</span></sub> ∂<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ∂<sub><span class="idx-pill idx-d1" data-idx="k">k</span></sub> f = −[∇ × (∇f)]<sub><span class="idx-pill ${iCls}" data-idx="i">i</span></sub>  ⇒  0`,
      desc: "Für glatte Felder gilt ∂_k ∂_j f = ∂_j ∂_k f. Damit ist der Ausdruck gleich minus sich selbst, also 0.",
      sign: -1,
      swapDeriv: false,
      schwarz: true
    }
  ];

  function cyclicTriangleSVG(parity) {
    const isPos = parity > 0;
    const col = isPos ? "#059669" : "#dc2626";
    const lbl = isPos ? "+1 (zyklisch / gerade)" : "−1 (antizyklisch / ungerade)";
    const dirNote = isPos ? "1 → 2 → 3 → 1 (Uhrzeigersinn)" : "1 → 3 → 2 → 1 (Gegenuhrzeigersinn)";
    return `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <svg width="136" height="116" viewBox="0 0 140 120" aria-label="Levi-Civita Zyklus">
          <defs>
            <marker id="lcArr" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill="${col}" />
            </marker>
          </defs>
          <circle cx="70" cy="66" r="30" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="4 3" />
          ${
            isPos
              ? `<path d="M 78 24 L 106 82" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />
                 <path d="M 96 94 L 40 94" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />
                 <path d="M 32 82 L 60 24" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />`
              : `<path d="M 60 24 L 32 82" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />
                 <path d="M 40 94 L 96 94" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />
                 <path d="M 106 82 L 78 24" stroke="${col}" stroke-width="2.4" marker-end="url(#lcArr)" />`
          }
          <circle cx="70" cy="18" r="13" fill="#ffffff" stroke="#1e293b" stroke-width="1.8" />
          <text x="70" y="23" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">1(x)</text>
          <circle cx="114" cy="94" r="13" fill="#ffffff" stroke="#1e293b" stroke-width="1.8" />
          <text x="114" y="99" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">2(y)</text>
          <circle cx="26" cy="94" r="13" fill="#ffffff" stroke="#1e293b" stroke-width="1.8" />
          <text x="26" y="99" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">3(z)</text>
        </svg>
        <div style="font-size:12.5px;">
          <div style="font-weight:700;color:${col};">${lbl}</div>
          <div style="color:#475569;margin-top:2px;">${dirNote}</div>
        </div>
      </div>
    `;
  }

  const ModIndexLab = {
    id: "b4_b5_indexlab",
    navGroup: "Indexnotation (B4 / B5)",
    code: "Index",
    badge: "Beispielaufgaben 4 & 5",
    badgeClass: "",
    title: "Index-Labor: Levi-Civita, B4 & B5(b)",
    subtitle: "Wie ε_ijk beim Vertauschen/Zyklisch-Schieben arbeitet und wie Index-Terme direkt in x, y, z-Vektoren übersetzen.",
    layout: "single",
    defaults: {
      tab: "levi",
      freeI: 0,
      perm: ["i", "j", "k"],
      swaps: 0,
      b4Step: 0,
      b5Part: "ii",
      deltaPick: "both",
      hoverIdx: null,
      hoverPair: null
    },
    presets: (s) => {
      if (s.tab === "levi") {
        return [
          { label: "Standard ε_ijk (+1)", patch: { perm: ["i", "j", "k"], swaps: 0 } },
          { label: "Getauscht ε_ikj (−1)", patch: { perm: ["i", "k", "j"], swaps: 1 } },
          { label: "Zyklisch ε_jki (+1)", patch: { perm: ["j", "k", "i"], swaps: 2 } }
        ];
      }
      if (s.tab === "b4") {
        return [
          { label: "Schritt 0: Start", patch: { b4Step: 0 } },
          { label: "Schritt 1: Antisymmetrie", patch: { b4Step: 1 } },
          { label: "Schritt 2: j ↔ k", patch: { b4Step: 2 } },
          { label: "Schritt 3: Schwarz", patch: { b4Step: 3 } }
        ];
      }
      return [
        { label: "B5(b)(ii) ∇(u·w)", patch: { b5Part: "ii", deltaPick: "both" } },
        { label: "B5(b)(i) ∇(fg)", patch: { b5Part: "i" } },
        { label: "B5(b)(iii) ∇·(fu)", patch: { b5Part: "iii" } }
      ];
    },
    panels: [
      {
        id: "lab",
        type: "dom",
        title: "Interaktive Gegenüberstellung: Indexnotation ⇄ 3D-Komponenten",
        caption: "Fahre mit der Maus über einen Index (i, j, k), eine Matrixzelle (j, k) oder eine Vektorzeile (x, y, z)."
      }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "tab",
          label: "Thema",
          options: [
            { v: "levi", t: "1. Levi-Civita ε_ijk" },
            { v: "b4", t: "2. B4: ∇×(∇f)=0" },
            { v: "b5", t: "3. B5(b): Kontraktion" }
          ]
        },
        {
          type: "seg",
          key: "freeI",
          label: "Freier Index i (Zeile)",
          options: [
            { v: 0, t: "i = 1 (x)" },
            { v: 1, t: "i = 2 (y)" },
            { v: 2, t: "i = 3 (z)" }
          ]
        }
      ];
      if (s.tab === "b5") {
        list.push({
          type: "seg",
          key: "b5Part",
          label: "Identität",
          options: [
            { v: "ii", t: "(ii) ∇(u·w)" },
            { v: "i", t: "(i) ∇(fg)" },
            { v: "iii", t: "(iii) ∇·(fu)" }
          ]
        });
      }
      return list;
    },
    permParity(perm) {
      const base = { i: 0, j: 1, k: 2 };
      return IE.permSign(perm.map((c) => base[c]));
    },
    evalPermAt(perm, freeI, jVal, kVal) {
      const map = { i: freeI, j: jVal, k: kVal };
      return IE.leviCivita(map[perm[0]], map[perm[1]], map[perm[2]]);
    },
    colorClass(ch) {
      if (ch === "i") return "idx-free";
      if (ch === "j") return "idx-d0";
      if (ch === "k") return "idx-d1";
      if (ch === "l") return "idx-d2";
      return "idx-d3";
    },
    updateHoverHighlights(root, s) {
      root.querySelectorAll("[data-idx]").forEach((el) => {
        el.classList.toggle("idx-active", Boolean(s.hoverIdx && el.dataset.idx === s.hoverIdx));
      });
      root.querySelectorAll(".term-chip[data-indices]").forEach((el) => {
        const list = el.dataset.indices ? el.dataset.indices.split(",") : [];
        el.classList.toggle("hi", Boolean(s.hoverIdx && list.includes(s.hoverIdx)));
      });
      root.querySelectorAll(".lc-cell[data-j][data-k]").forEach((el) => {
        const j = parseInt(el.dataset.j, 10);
        const k = parseInt(el.dataset.k, 10);
        el.classList.toggle("lc-hi", Boolean(s.hoverPair && s.hoverPair[0] === j && s.hoverPair[1] === k));
      });
      root.querySelectorAll(".vec-row[data-vec]").forEach((el) => {
        const c = parseInt(el.dataset.c, 10);
        const vec = el.dataset.vec;
        const on =
          vec === "u"
            ? s.hoverIdx === "j" || (s.hoverPair && s.hoverPair[0] === c)
            : s.hoverIdx === "k" || (s.hoverPair && s.hoverPair[1] === c);
        el.classList.toggle("hi", Boolean(on));
      });
    },
    attachHoverHandlers(root, s) {
      root.querySelectorAll("[data-idx]").forEach((el) => {
        el.addEventListener("mouseenter", () => {
          s.hoverIdx = el.dataset.idx;
          this.updateHoverHighlights(root, s);
        });
        el.addEventListener("mouseleave", () => {
          s.hoverIdx = null;
          this.updateHoverHighlights(root, s);
        });
      });
    },
    renderLevi(root, s, syncUI) {
      const parity = this.permParity(s.perm);
      const permStr = s.perm.join("");
      const idxPills = s.perm
        .map((ch) => {
          const hi = s.hoverIdx === ch ? " idx-active" : "";
          return `<span class="idx-pill ${this.colorClass(ch)}${hi}" data-idx="${ch}">${ch}</span>`;
        })
        .join("");

      const exprHTML = `
        <div class="idx-expr-bar">
          <span>${parity < 0 ? `<span style="color:#dc2626;font-weight:700;">−</span>` : ""}(u × w)<sub><span class="idx-pill idx-free${s.hoverIdx === "i" ? " idx-active" : ""}" data-idx="i">i</span></sub></span>
          <span>=</span>
          <span>ε<sub>${idxPills}</sub></span>
          <span>u<sub><span class="idx-pill idx-d0${s.hoverIdx === "j" ? " idx-active" : ""}" data-idx="j">j</span></sub></span>
          <span>w<sub><span class="idx-pill idx-d1${s.hoverIdx === "k" ? " idx-active" : ""}" data-idx="k">k</span></sub></span>
        </div>
      `;

      // Controls for swapping / cyclic shifting perm
      const permCard = document.createElement("div");
      permCard.className = "idx-card";
      permCard.innerHTML = `
        <h4>Reihenfolge in ε<sub>${permStr}</sub> manipulieren (${s.swaps} Vertauschung${s.swaps === 1 ? "" : "en"})</h4>
        ${exprHTML}
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <div class="lc-tiles">
              ${s.perm
                .map(
                  (ch, pos) => `
                <div class="lc-tile" data-idx="${ch}">
                  <span>${ch}</span>
                  <small>Pos ${pos + 1}</small>
                </div>`
                )
                .join("")}
            </div>
            <div class="proof-steps" style="margin-top:8px;">
              <button class="proof-step-btn" data-act="swap01">Tausche 1↔2</button>
              <button class="proof-step-btn" data-act="swap12">Tausche 2↔3</button>
              <button class="proof-step-btn" data-act="swap02">Tausche 1↔3</button>
              <button class="proof-step-btn" data-act="cyc">Zyklisch →</button>
              <button class="proof-step-btn" data-act="reset">Reset ijk</button>
            </div>
          </div>
          ${cyclicTriangleSVG(parity)}
        </div>
      `;
      root.appendChild(permCard);

      permCard.querySelectorAll("[data-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.act;
          const p = [...s.perm];
          if (act === "swap01") {
            [p[0], p[1]] = [p[1], p[0]];
            s.swaps++;
          } else if (act === "swap12") {
            [p[1], p[2]] = [p[2], p[1]];
            s.swaps++;
          } else if (act === "swap02") {
            [p[0], p[2]] = [p[2], p[0]];
            s.swaps++;
          } else if (act === "cyc") {
            s.perm = [p[1], p[2], p[0]];
            s.swaps += 2;
            syncUI();
            return;
          } else {
            s.perm = ["i", "j", "k"];
            s.swaps = 0;
            syncUI();
            return;
          }
          s.perm = p;
          syncUI();
        });
      });

      // Split: 3x3 (j, k) grid on left + Vector translation on right
      const split = document.createElement("div");
      split.className = "idx-split";

      // 3x3 filter grid for fixed i = s.freeI
      const gridCard = document.createElement("div");
      gridCard.className = "idx-card";
      let gridHTML = `<h4>3×3-Filter für festes <span class="idx-pill idx-free" data-idx="i">i = ${COORDS[s.freeI]}</span>: alle Paare (<span class="idx-pill idx-d0" data-idx="j">j</span>, <span class="idx-pill idx-d1" data-idx="k">k</span>)</h4>`;
      gridHTML += `<div class="lc-grid"><div></div><div class="lc-hdr">k=x</div><div class="lc-hdr">k=y</div><div class="lc-hdr">k=z</div>`;
      for (let j = 0; j < 3; j++) {
        gridHTML += `<div class="lc-hdr">j=${COORDS[j]}</div>`;
        for (let k = 0; k < 3; k++) {
          const v = this.evalPermAt(s.perm, s.freeI, j, k);
          const cls = v === 0 ? "lc-zero" : v > 0 ? "lc-pos" : "lc-neg";
          const hi = s.hoverPair && s.hoverPair[0] === j && s.hoverPair[1] === k ? " lc-hi" : "";
          const txt = v === 0 ? "0" : v > 0 ? `+1 (${COORDS[j]},${COORDS[k]})` : `−1 (${COORDS[j]},${COORDS[k]})`;
          gridHTML += `<div class="lc-cell ${cls}${hi}" data-j="${j}" data-k="${k}">${txt}</div>`;
        }
      }
      gridHTML += `</div>`;
      gridCard.innerHTML = gridHTML;

      // Right card: u, w and cross product result column vectors
      const vecCard = document.createElement("div");
      vecCard.className = "idx-card";
      const hiJ = s.hoverPair ? s.hoverPair[0] : -1;
      const hiK = s.hoverPair ? s.hoverPair[1] : -1;
      const ast = IE.parseAndValidate(`ε_${permStr} u_j w_k`);
      const exp = IE.expandCartesian(ast, { useXYZ: true, schwarz: true });

      const buildVecCol = (sym, hiCoord, activeIdxName) => {
        const idxHi = s.hoverIdx === activeIdxName;
        return `
          <div class="vec-bracket">
            ${[0, 1, 2]
              .map((c) => {
                const isRowHi = hiCoord === c || idxHi;
                return `<div class="vec-row${isRowHi ? " hi" : ""}" data-vec="${sym}" data-c="${c}"><span class="vec-label">${COORDS[c]}:</span><span>${sym}<sub>${COORDS[c]}</sub></span></div>`;
              })
              .join("")}
          </div>
        `;
      };

      const resRows = exp.entries
        .map((ent, rIdx) => {
          const isRowHi = s.freeI === rIdx;
          const rowHTML = IE.renderEntryHTML(ent, exp.coordLabels, s.hoverIdx);
          return `<div class="vec-row${isRowHi ? " hi" : ""}" data-row="${rIdx}"><span class="vec-label">${COORDS[rIdx]}:</span><span>${rowHTML}</span></div>`;
        })
        .join("");

      vecCard.innerHTML = `
        <h4>Direkter Vergleich in Spaltenvektoren</h4>
        <div class="vec-columns">
          ${buildVecCol("u", hiJ, "j")}
          <span class="mat-op">×</span>
          ${buildVecCol("w", hiK, "k")}
          <span class="mat-op">=</span>
          <div class="vec-bracket">${resRows}</div>
        </div>
      `;

      split.appendChild(gridCard);
      split.appendChild(vecCard);
      root.appendChild(split);

      gridCard.querySelectorAll(".lc-cell").forEach((cell) => {
        cell.addEventListener("mouseenter", () => {
          s.hoverPair = [parseInt(cell.dataset.j, 10), parseInt(cell.dataset.k, 10)];
          this.updateHoverHighlights(root, s);
        });
        cell.addEventListener("mouseleave", () => {
          s.hoverPair = null;
          this.updateHoverHighlights(root, s);
        });
      });

      vecCard.querySelectorAll("[data-row]").forEach((row) => {
        row.addEventListener("click", () => {
          s.freeI = parseInt(row.dataset.row, 10);
          syncUI();
        });
      });
    },
    renderB4(root, s, syncUI) {
      const step = B4_STEPS[s.b4Step];
      const iCoord = COORDS[s.freeI];
      const iCls = "idx-free";

      const cardTop = document.createElement("div");
      cardTop.className = "idx-card";
      cardTop.innerHTML = `
        <h4>B4 Beweisschritt wählen: ∇ × (∇f) = 0</h4>
        <div class="proof-steps">
          ${B4_STEPS.map(
            (st, idx) =>
              `<button class="proof-step-btn${s.b4Step === idx ? " active" : ""}" data-step="${idx}">${st.title}</button>`
          ).join("")}
        </div>
        <div class="idx-expr-bar">${step.formula(iCls)}</div>
        <div style="font-size:13px;color:#334155;">${step.desc}</div>
      `;
      root.appendChild(cardTop);

      cardTop.querySelectorAll("[data-step]").forEach((b) => {
        b.addEventListener("click", () => {
          s.b4Step = parseInt(b.dataset.step, 10);
          syncUI();
        });
      });

      // Side-by-side: what happens in concrete x, y, z terms for component freeI
      const epsSym = step.swapEps ? "ε_ikj" : "ε_ijk";
      const derivPart = step.swapDeriv ? "∂_k ∂_j f" : "∂_j ∂_k f";
      const ast = IE.parseAndValidate(`${step.sign < 0 ? "-" : ""}${epsSym} ${derivPart}`);
      const exp = IE.expandCartesian(ast, { useXYZ: true, schwarz: step.schwarz });

      const split = document.createElement("div");
      split.className = "idx-split";

      const left = document.createElement("div");
      left.className = "idx-card";
      const jIdx = (s.freeI + 1) % 3;
      const kIdx = (s.freeI + 2) % 3;
      left.innerHTML = `
        <h4>Ausgeschriebene Summe für <span class="idx-pill idx-free" data-idx="i">i = ${iCoord}</span></h4>
        <div class="idx-expr-bar" style="font-size:15px;">
          ${
            step.schwarz
              ? `<span class="term-zero">0  (hebt sich durch Schwarz exakt auf!)</span>`
              : step.swapDeriv
              ? `(−1) ∂<sub>${COORDS[kIdx]}</sub>∂<sub>${COORDS[jIdx]}</sub>f + (+1) ∂<sub>${COORDS[jIdx]}</sub>∂<sub>${COORDS[kIdx]}</sub>f`
              : `(+1) ∂<sub>${COORDS[jIdx]}</sub>∂<sub>${COORDS[kIdx]}</sub>f + (−1) ∂<sub>${COORDS[kIdx]}</sub>∂<sub>${COORDS[jIdx]}</sub>f`
          }
        </div>
        <div style="font-size:12.5px;color:#475569;">
          Beachte: Schritt 0, Schritt (i) und Schritt (ii) liefern rechts exakt dieselbe Vektorsumme — erst Schwarz in Schritt (iii) setzt sie zu 0!
        </div>
      `;

      const right = document.createElement("div");
      right.className = "idx-card";
      right.innerHTML = `
        <h4>Ergebnis im 3D-Vektor</h4>
        <div class="vec-bracket">
          ${exp.entries
            .map(
              (e, rIdx) =>
                `<div class="vec-row${s.freeI === rIdx ? " hi" : ""}" data-row="${rIdx}"><span class="vec-label">${COORDS[rIdx]}:</span><span>${IE.renderEntryHTML(e, COORDS, s.hoverIdx)}</span></div>`
            )
            .join("")}
        </div>
      `;

      split.appendChild(left);
      split.appendChild(right);
      root.appendChild(split);

      right.querySelectorAll("[data-row]").forEach((row) => {
        row.addEventListener("click", () => {
          s.freeI = parseInt(row.dataset.row, 10);
          syncUI();
        });
      });
    },
    renderB5(root, s, syncUI) {
      if (s.b5Part === "i" || s.b5Part === "iii") {
        const expr = s.b5Part === "i" ? "∂_i(f g)" : "∂_i(f u_i)";
        const rhs = s.b5Part === "i" ? "f ∂_i g + g ∂_i f" : "f ∂_i u_i + u_i ∂_i f";
        const ast = IE.parseAndValidate(expr);
        const exp = IE.expandCartesian(ast, { useXYZ: true, schwarz: true });
        const card = document.createElement("div");
        card.className = "idx-card";
        card.innerHTML = `
          <h4>B5(b)(${s.b5Part}): Produktregel in Indexnotation</h4>
          <div class="idx-expr-bar">${IE.tokenizeNormalizedHTML(ast.normalized, exp.colorMap, s.hoverIdx)} <span class="expr-op">=</span> ${IE.tokenizeNormalizedHTML(rhs, exp.colorMap, s.hoverIdx)}</div>
          <div class="vec-bracket">
            ${exp.entries
              .map(
                (e, rIdx) =>
                  `<div class="vec-row${exp.rank === 1 && s.freeI === rIdx ? " hi" : ""}"><span class="vec-label">${exp.rank === 0 ? "∑" : COORDS[rIdx]}:</span><span>${IE.renderEntryHTML(e, COORDS, s.hoverIdx)}</span></div>`
              )
              .join("")}
          </div>
        `;
        root.appendChild(card);
        return;
      }

      // B5(b)(ii): ε_ijk ε_klm contraction workbench
      const card = document.createElement("div");
      card.className = "idx-card";
      card.innerHTML = `
        <h4>B5(b)(ii): Doppel-Levi-Civita-Kontraktion in [u × (∇ × w)]<sub>i</sub></h4>
        <div class="idx-expr-bar" style="font-size:15.5px;">
          <span>ε<sub><span class="idx-pill idx-free" data-idx="i">i</span><span class="idx-pill idx-d0" data-idx="j">j</span><span class="idx-pill idx-d1" data-idx="k">k</span></sub></span>
          <span>u<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub></span>
          <span>ε<sub><span class="idx-pill idx-d1" data-idx="k">k</span><span class="idx-pill idx-d2" data-idx="l">l</span><span class="idx-pill idx-d3" data-idx="m">m</span></sub></span>
          <span>∂<sub><span class="idx-pill idx-d2" data-idx="l">l</span></sub> w<sub><span class="idx-pill idx-d3" data-idx="m">m</span></sub></span>
          <span class="expr-op">=</span>
          <span>ε<sub><span class="idx-pill idx-d1" data-idx="k">k</span><span class="idx-pill idx-free" data-idx="i">i</span><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ε<sub><span class="idx-pill idx-d1" data-idx="k">k</span><span class="idx-pill idx-d2" data-idx="l">l</span><span class="idx-pill idx-d3" data-idx="m">m</span></sub> u<sub><span class="idx-pill idx-d0" data-idx="j">j</span></sub> ∂<sub><span class="idx-pill idx-d2" data-idx="l">l</span></sub> w<sub><span class="idx-pill idx-d3" data-idx="m">m</span></sub></span>
        </div>
        <div style="font-size:12.5px;color:#475569;">
          <strong>Schritt 1 (Zyklisch schieben):</strong> ε<sub>ijk</sub> = ε<sub>kij</sub> (2 Nachbarvertauschungen → kein Vorzeichenwechsel!), damit der Summationsindex <span class="idx-pill idx-d1" data-idx="k">k</span> bei beiden ε vorne steht.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:13px;font-weight:700;">Schritt 2 (δ-Snap wählen):</span>
          <button class="delta-snap-btn${s.deltaPick === "both" ? " active" : ""}" data-dp="both">Beide Terme (δ_il δ_jm − δ_im δ_jl)</button>
          <button class="delta-snap-btn${s.deltaPick === "pos" ? " active" : ""}" data-dp="pos">+δ_il δ_jm  (l→i, m→j)</button>
          <button class="delta-snap-btn${s.deltaPick === "neg" ? " active" : ""}" data-dp="neg">−δ_im δ_jl  (m→i, l→j)</button>
        </div>
      `;
      root.appendChild(card);

      card.querySelectorAll("[data-dp]").forEach((b) => {
        b.addEventListener("click", () => {
          s.deltaPick = b.dataset.dp;
          syncUI();
        });
      });

      const exprStr =
        s.deltaPick === "pos"
          ? "δ_il δ_jm u_j ∂_l w_m"
          : s.deltaPick === "neg"
          ? "-δ_im δ_jl u_j ∂_l w_m"
          : "ε_ijk ε_klm u_j ∂_l w_m";
      const ast = IE.parseAndValidate(exprStr);
      const exp = IE.expandCartesian(ast, { useXYZ: true, schwarz: true });

      const split = document.createElement("div");
      split.className = "idx-split";

      const left = document.createElement("div");
      left.className = "idx-card";
      const snapHTML =
        s.deltaPick === "pos"
          ? `u<sub>j</sub> ∂<sub>i</sub> w<sub>j</sub>  <span style="color:#059669;">(erster Teil von ∇(u·w))</span>`
          : s.deltaPick === "neg"
          ? `−u<sub>j</sub> ∂<sub>j</sub> w<sub>i</sub> = −[(u·∇)w]<sub>i</sub>  <span style="color:#dc2626;">(kürzt sich mit +(u·∇)w weg!)</span>`
          : `u<sub>j</sub> ∂<sub>i</sub> w<sub>j</sub> − u<sub>j</sub> ∂<sub>j</sub> w<sub>i</sub>`;
      left.innerHTML = `
        <h4>Kollabierter Index-Ausdruck</h4>
        <div class="idx-expr-bar" style="font-size:15px;">${snapHTML}</div>
        <div style="font-size:12.5px;color:#475569;">
          Addiert man <code>w × (∇×u)</code> (vertauscht u ↔ w), entsteht der zweite Teil <code>w_j ∂_i u_j − (w·∇)u</code>. In B5(b)(ii) heben sich <code>−(u·∇)w</code> und <code>−(w·∇)u</code> mit den expliziten Zusatztermen genau weg!
        </div>
      `;

      const right = document.createElement("div");
      right.className = "idx-card";
      right.innerHTML = `
        <h4>Ausgeschriebener 3D-Vektor (für <span class="idx-pill idx-free" data-idx="i">i = ${COORDS[s.freeI]}</span> markiert)</h4>
        <div class="vec-bracket">
          ${exp.entries
            .map(
              (e, rIdx) =>
                `<div class="vec-row${s.freeI === rIdx ? " hi" : ""}" data-row="${rIdx}"><span class="vec-label">${COORDS[rIdx]}:</span><span>${IE.renderEntryHTML(e, COORDS, s.hoverIdx)}</span></div>`
            )
            .join("")}
        </div>
      `;

      split.appendChild(left);
      split.appendChild(right);
      root.appendChild(split);

      right.querySelectorAll("[data-row]").forEach((row) => {
        row.addEventListener("click", () => {
          s.freeI = parseInt(row.dataset.row, 10);
          syncUI();
        });
      });
    },
    render(stages, s, _state, syncUI) {
      const root = stages.lab;
      if (!root) return;
      root.innerHTML = "";
      if (s.tab === "levi") this.renderLevi(root, s, syncUI);
      else if (s.tab === "b4") this.renderB4(root, s, syncUI);
      else this.renderB5(root, s, syncUI);

      const trapsCard = document.createElement("div");
      trapsCard.className = "idx-card";
      trapsCard.style.marginTop = "2px";
      trapsCard.innerHTML = `
        <h4>3 typische Index-Fallen (v. Delft)</h4>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;font-size:12.5px;color:#334155;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:8px 10px;">
            <strong>1. Max. 2× derselbe Index:</strong><br/>In einem Term darf ein Index höchstens doppelt vorkommen (<code>ε_ijk u_i w_i</code> ist verboten, da <code>i</code> 3× vorkommt).
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:8px 10px;">
            <strong>2. Vor Kontraktion sortieren:</strong><br/>Für <code>ε_ijk ε_klm</code> zuerst zyklisch auf <code>ε_kij ε_klm</code> schieben (kein Vorzeichenwechsel), bevor <code>δ_il δ_jm − δ_im δ_jl</code> greift.
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:8px 10px;">
            <strong>3. Dummy-Namen vs. Vorzeichen:</strong><br/>Umbenennen <code>j ↔ k</code> ändert nie das Vorzeichen einer Summe — nur das Vertauschen in <code>ε_ijk</code> tut es.
          </div>
        </div>
      `;
      root.appendChild(trapsCard);

      this.attachHoverHandlers(root, s);
      this.updateHoverHighlights(root, s);
    },
    readout(s) {
      if (s.tab === "levi") {
        const parity = this.permParity(s.perm);
        return `
          <div class="formula-line">ε_${s.perm.join("")} = ${parity > 0 ? "+1" : "−1"} · ε_ijk</div>
          <div class="metric-row"><span class="metric-label">Aktueller freier Index</span><span class="metric-value">i = ${s.freeI + 1} (${COORDS[s.freeI]})</span></div>
          <div class="metric-row"><span class="metric-label">Vertauschungen</span><span class="metric-value">${s.swaps} (${s.swaps % 2 === 0 ? "gerade" : "ungerade"})</span></div>
          <div class="metric-row"><span class="metric-label">Vorzeichen</span><span class="metric-value">${parity > 0 ? "+1" : "−1"}</span></div>
        `;
      }
      if (s.tab === "b4") {
        return `
          <div class="formula-line">[∇ × (∇f)]_i = ε_ijk ∂_j ∂_k f = 0</div>
          <div class="metric-row"><span class="metric-label">Aktiver Beweisschritt</span><span class="metric-value">${B4_STEPS[s.b4Step].title}</span></div>
          <div class="metric-row"><span class="metric-label">Betrachtete Komponente</span><span class="metric-value">i = ${COORDS[s.freeI]}</span></div>
        `;
      }
      return `
        <div class="formula-line">ε_ijk ε_klm = δ_il δ_jm − δ_im δ_jl</div>
        <div class="metric-row"><span class="metric-label">Teilaufgabe</span><span class="metric-value">B5(b)(${s.b5Part})</span></div>
        <div class="metric-row"><span class="metric-label">Komponente</span><span class="metric-value">i = ${COORDS[s.freeI]}</span></div>
      `;
    },
    insight: (s) => {
      if (s.tab === "levi") {
        return `<p><strong>Grundregel für ε_ijk:</strong> Jeder einzelne Tausch zweier Indizes dreht das Vorzeichen um (<code>+1 ↔ −1</code>). Eine <em>zyklische Verschiebung</em> (<code>ijk → jki → kij</code>) entspricht zwei Vertauschungen und lässt das Vorzeichen gleich.</p><p>Fahre über eine aktive Zelle im 3×3-Gitter, um sofort zu sehen, welche Komponente von <code>u</code> und welche von <code>w</code> sie herauspickt.</p>`;
      }
      if (s.tab === "b4") {
        return `<p><strong>Warum darf man j ↔ k umbenennen?</strong> Beide Indizes sind Summationsindizes. Im ausgeschriebenen Vektor rechts siehst du, dass Schritt (ii) nur die Farben/Namen der Summationsindizes tauscht — die eigentliche Summe in x, y, z bleibt exakt dieselbe!</p>`;
      }
      return `<p><strong>Trick bei ε_ijk ε_klm:</strong> Bringe den gemeinsamen Summationsindex <code>k</code> durch zyklisches Verschieben an die erste (oder letzte) Stelle beider ε-Symbole, bevor du die δ-Regel anwendest. So passiert kein Vorzeichenfehler.</p>`;
    }
  };

  global.Blatt06IndexLab = [ModIndexLab];
})(window);
