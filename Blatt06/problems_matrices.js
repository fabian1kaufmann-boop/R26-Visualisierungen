(function (global) {
  "use strict";

  const SETS = {
    b8: {
      P: [
        [4, -3, 1],
        [2, 2, -4]
      ],
      Q: [
        [3, 0, 1],
        [1, 2, 5],
        [1, -6, -1]
      ],
      R: [
        [3, 0],
        [1, 2],
        [1, -6]
      ],
      ctrl: {
        PQ: "∑_i (PQ)^i_1 = 14",
        PR: "∑_i (PR)^i_1 = 14",
        QR: "∑_i (QR)^i_1 = 16",
        RP: "∑_i (RP)^i_1 = 12",
        QQ: "∑_i (QQ)^i_1 = 16"
      }
    },
    h8: {
      P: [
        [2, 0, 3],
        [-5, 2, 7],
        [3, -3, 7],
        [2, 4, 0]
      ],
      Q: [
        [-3, 1],
        [-1, 0],
        [2, 1]
      ],
      R: [
        [6, -1, 4],
        [4, 4, -4],
        [-4, -4, 6]
      ],
      ctrl: {
        PQ: "∑_i (PQ)^i_1 = 25",
        PR: "∑_i (PR)^i_1 = −44",
        RQ: "∑_i (RQ)^i_1 = −5",
        RR: "∑_i (RR)^i_1 = 8"
      }
    }
  };

  function mulMat(A, B) {
    const m = A.length;
    const k = A[0].length;
    const n = B[0].length;
    const C = [];
    for (let i = 0; i < m; i++) {
      const row = [];
      for (let j = 0; j < n; j++) {
        let sum = 0;
        for (let t = 0; t < k; t++) sum += A[i][t] * B[t][j];
        row.push(sum);
      }
      C.push(row);
    }
    return C;
  }

  function fmtTerm(a, b) {
    const sa = a < 0 ? `(${a})` : `${a}`;
    const sb = b < 0 ? `(${b})` : `${b}`;
    return `${sa}·${sb}`;
  }

  const ModMatrices = {
    id: "b8_h8_matrices",
    navGroup: "Matrizen I",
    code: "B8 / H8",
    badge: (s) => (s.mode === "b8" ? "Beispielaufgabe 8" : "Hausaufgabe 8"),
    badgeClass: (s) => (s.mode === "b8" ? "" : "hw"),
    title: "Visuelle Matrixmultiplikation (Zeile × Spalte)",
    subtitle: "Dimensionsprüfung (m × k₁) · (k₂ × n) und interaktive Hervorhebung von Zeile i und Spalte j.",
    layout: "single",
    defaults: { mode: "b8", pair: "PQ", viewMode: "dot", selRow: 0, selCol: 0 },
    presets: (s) =>
      s.mode === "b8"
        ? [
            { label: "PQ (2×3 · 3×3)", patch: { pair: "PQ", selRow: 0, selCol: 0 } },
            { label: "PR (2×3 · 3×2)", patch: { pair: "PR", selRow: 0, selCol: 0 } },
            { label: "QR (3×3 · 3×2)", patch: { pair: "QR", selRow: 0, selCol: 0 } },
            { label: "RP (3×2 · 2×3)", patch: { pair: "RP", selRow: 0, selCol: 0 } },
            { label: "QQ (3×3 · 3×3)", patch: { pair: "QQ", selRow: 0, selCol: 0 } }
          ]
        : [
            { label: "Test: PQ", patch: { pair: "PQ", selRow: 0, selCol: 0 } },
            { label: "Test: QP", patch: { pair: "QP", selRow: 0, selCol: 0 } },
            { label: "Test: PR", patch: { pair: "PR", selRow: 0, selCol: 0 } },
            { label: "Test: PP", patch: { pair: "PP", selRow: 0, selCol: 0 } },
            { label: "Test: RQ", patch: { pair: "RQ", selRow: 0, selCol: 0 } }
          ],
    panels: [
      {
        id: "mat",
        type: "dom",
        title: "Interaktive Matrixmultiplikation A · B = C",
        caption: "Klicke oder fahre über ein Element Cⁱⱼ in der Ergebnismatrix, um die beteiligten Einträge in A und B hervorzuheben."
      }
    ],
    controls(s) {
      const list = [
        {
          type: "seg",
          key: "mode",
          label: "Aufgabensatz",
          options: [
            { v: "b8", t: "B8 (mit Lösung)" },
            { v: "h8", t: "H8 (Hausaufgabe)" }
          ]
        },
        {
          type: "seg",
          key: "pair",
          label: "Matrixprodukt A·B wählen",
          options: [
            { v: "PQ", t: "PQ" },
            { v: "PR", t: "PR" },
            { v: "QR", t: "QR" },
            { v: "RP", t: "RP" },
            { v: "QQ", t: "QQ" },
            { v: "PP", t: "PP" },
            { v: "QP", t: "QP" },
            { v: "RQ", t: "RQ" },
            { v: "RR", t: "RR" }
          ]
        }
      ];
      if (s.mode === "b8") {
        list.push({
          type: "seg",
          key: "viewMode",
          label: "Darstellung (B8)",
          options: [
            { v: "dot", t: "Zeile × Spalte" },
            { v: "col", t: "Spalten-Kombination" }
          ]
        });
      }
      return list;
    },
    getMatrices(s) {
      const set = SETS[s.mode];
      const nameA = s.pair[0];
      const nameB = s.pair[1];
      const A = set[nameA];
      const B = set[nameB];
      const m = A.length;
      const k1 = A[0].length;
      const k2 = B.length;
      const n = B[0].length;
      const valid = k1 === k2;
      return { set, nameA, nameB, A, B, m, k1, k2, n, valid };
    },
    buildMatHTML(title, mat, opts = {}) {
      const cols = mat[0].length;
      const wrap = document.createElement("div");
      wrap.className = "mat-wrap";
      const lbl = document.createElement("div");
      lbl.className = "mat-title";
      lbl.textContent = title;
      const grid = document.createElement("div");
      grid.className = "mat-grid";
      grid.style.gridTemplateColumns = `repeat(${cols}, minmax(36px, auto))`;

      for (let i = 0; i < mat.length; i++) {
        for (let j = 0; j < cols; j++) {
          const cell = document.createElement("div");
          cell.className = "mat-cell";
          if (opts.hiRow === i) cell.classList.add("mat-row-hi");
          if (opts.hiCol === j) cell.classList.add("mat-col-hi");
          if (opts.hiCell && opts.hiCell[0] === i && opts.hiCell[1] === j) {
            cell.classList.add("mat-res-hi");
          }
          if (opts.onSelect) {
            cell.classList.add("clickable");
            cell.addEventListener("click", () => opts.onSelect(i, j));
            cell.addEventListener("mouseenter", () => opts.onSelect(i, j));
          }
          cell.textContent = String(mat[i][j]);
          grid.appendChild(cell);
        }
      }
      wrap.appendChild(lbl);
      wrap.appendChild(grid);
      return wrap;
    },
    render(stages, s, _state, syncUI) {
      const root = stages.mat;
      if (!root) return;
      root.innerHTML = "";
      const info = this.getMatrices(s);
      const isHW = s.mode === "h8";

      const badge = document.createElement("div");
      badge.className = "dim-badge " + (info.valid ? "dim-ok" : "dim-err");
      badge.textContent = info.valid
        ? `✓ Definiert: (${info.m} × ${info.k1}) · (${info.k2} × ${info.n}) → Ergebnis (${info.m} × ${info.n})`
        : `✗ Nicht definiert: Spalten von ${info.nameA} (${info.k1}) ≠ Zeilen von ${info.nameB} (${info.k2})`;
      root.appendChild(badge);

      const board = document.createElement("div");
      board.className = "mat-board";

      let selR = s.selRow;
      let selC = s.selCol;
      if (!info.valid) {
        selR = -1;
        selC = -1;
      } else {
        if (selR >= info.m || selR < 0) selR = 0;
        if (selC >= info.n || selC < 0) selC = 0;
        s.selRow = selR;
        s.selCol = selC;
      }

      const isColView = !isHW && s.viewMode === "col";

      board.appendChild(
        this.buildMatHTML(`${info.nameA} (${info.m}×${info.k1})`, info.A, {
          hiRow: info.valid && !isColView ? selR : -1
        })
      );

      const opDot = document.createElement("div");
      opDot.className = "mat-op";
      opDot.textContent = "·";
      board.appendChild(opDot);

      board.appendChild(
        this.buildMatHTML(`${info.nameB} (${info.k2}×${info.n})`, info.B, {
          hiCol: info.valid ? selC : -1
        })
      );

      if (info.valid) {
        const opEq = document.createElement("div");
        opEq.className = "mat-op";
        opEq.textContent = "=";
        board.appendChild(opEq);

        // In H8 (homework), NEVER compute or display product values! Show '?' placeholders.
        const dispC = isHW
          ? Array.from({ length: info.m }, () => Array.from({ length: info.n }, () => "?"))
          : mulMat(info.A, info.B);

        board.appendChild(
          this.buildMatHTML(`${s.pair} (${info.m}×${info.n})`, dispC, {
            hiCol: isColView ? selC : -1,
            hiCell: [selR, selC],
            onSelect: (ri, cj) => {
              if (s.selRow === ri && s.selCol === cj) return;
              s.selRow = ri;
              s.selCol = cj;
              syncUI();
            }
          })
        );
      }

      root.appendChild(board);

      if (info.valid) {
        const detail = document.createElement("div");
        detail.className = "mat-dot-detail";
        const idxHTML = `(${info.nameA}${info.nameB})<sup>${selR + 1}</sup><sub>${selC + 1}</sub>`;
        if (isHW) {
          const symTerms = [];
          for (let t = 0; t < info.k1; t++) {
            symTerms.push(`${info.nameA}<sup>${selR + 1}</sup><sub>${t + 1}</sub>·${info.nameB}<sup>${t + 1}</sup><sub>${selC + 1}</sub>`);
          }
          detail.innerHTML = `${idxHTML} = ${symTerms.join(" + ")} = ?  (selbst aus den hervorgehobenen Einträgen berechnen)`;
        } else if (isColView) {
          const colTerms = [];
          for (let t = 0; t < info.k1; t++) {
            const colVec = info.A.map((row) => row[t]).join(", ");
            const w = info.B[t][selC];
            const ws = w < 0 ? `(${w})` : `${w}`;
            colTerms.push(`${ws}·(${colVec})ᵀ`);
          }
          const resMat = mulMat(info.A, info.B);
          const resCol = resMat.map((row) => row[selC]).join(", ");
          detail.innerHTML = `Spalte ${selC + 1} von ${s.pair} = ${colTerms.join(" + ")} = (${resCol})ᵀ`;
        } else {
          const terms = [];
          let sum = 0;
          for (let t = 0; t < info.k1; t++) {
            const av = info.A[selR][t];
            const bv = info.B[t][selC];
            terms.push(fmtTerm(av, bv));
            sum += av * bv;
          }
          detail.innerHTML = `${idxHTML} = ${terms.join(" + ")} = <strong>${sum}</strong>`;
        }
        root.appendChild(detail);
      }
    },
    readout(s) {
      const info = this.getMatrices(s);
      const isHW = s.mode === "h8";
      const ctrl = info.set.ctrl[s.pair];
      if (!info.valid) {
        return `
          <div class="formula-line">AB definiert ⇔ Spalten(A) = Zeilen(B)</div>
          <div class="metric-row"><span class="metric-label">Paar ${s.pair}</span><span class="metric-value">${info.k1} ≠ ${info.k2} (ungültig)</span></div>
        `;
      }
      if (isHW) {
        return `
          <div class="formula-line">(AB)^i_j = ∑_k A^i_k B^k_j</div>
          <div class="metric-row"><span class="metric-label">Dimensionen</span><span class="metric-value">(${info.m}×${info.k1})·(${info.k2}×${info.n}) → ${info.m}×${info.n}</span></div>
          ${ctrl ? `<div class="metric-row"><span class="metric-label">Kontrollergebnis</span><span class="metric-value">${ctrl}</span></div>` : `<div class="metric-row"><span class="metric-label">Status</span><span class="metric-value">Selbst berechnen</span></div>`}
        `;
      }
      const C = mulMat(info.A, info.B);
      let col1Sum = 0;
      for (let i = 0; i < C.length; i++) col1Sum += C[i][0];
      return `
        <div class="formula-line">(AB)^i_j = ∑_k A^i_k B^k_j</div>
        <div class="metric-row"><span class="metric-label">Dimension von ${s.pair}</span><span class="metric-value">${info.m} × ${info.n}</span></div>
        <div class="metric-row"><span class="metric-label">Summe 1. Spalte ∑_i (${s.pair})^i_1</span><span class="metric-value">${col1Sum}</span></div>
      `;
    },
    insight: (s) =>
      s.mode === "b8"
        ? `<p><strong>Zeile × Spalte (B8):</strong> Ein Produkt <code>AB</code> existiert genau dann, wenn die Spaltenzahl von <code>A</code> gleich der Zeilenzahl von <code>B</code> ist. Markiere ein blau/gelbes Paar, um das Skalarprodukt für jeden Eintrag zu sehen.</p>`
        : `<p><strong>Hausaufgabe 8:</strong> Teste zuerst, welche der 9 Paare überhaupt definiert sind! Fahre anschließend über die <code>?</code>-Felder der Produktmatrix, um optisch zu verfolgen, welche Zeile (blau) und Spalte (gelb) miteinander multipliziert werden.</p>`
  };

  global.Blatt06Matrices = [ModMatrices];
})(window);
