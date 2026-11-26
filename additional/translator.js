(function (global) {
  "use strict";

  const IE = global.IndexEngine;

  const SYM_BUTTONS = ["ε", "δ", "∂", "_", "i", "j", "k", "l", "m", "+", "−", "(", ")"];

  const EXAMPLES = [
    { label: "u_i w_i", desc: "Skalarprodukt" },
    { label: "ε_ijk u_j w_k", desc: "Kreuzprodukt u × w" },
    { label: "ε_ikj u_j w_k", desc: "Vertauscht: −(u × w)" },
    { label: "ε_jki u_j w_k", desc: "Zyklisch: +(u × w)" },
    { label: "ε_ijk ∂_j u_k", desc: "Rotation ∇ × u" },
    { label: "ε_ijk ∂_j ∂_k f", desc: "Rotation eines Gradienten" },
    { label: "δ_ij u_j", desc: "Kronecker-δ Kontraktion" },
    { label: "ε_ijk ε_klm u_j ∂_l w_m", desc: "Doppel-ε (B5 Kontraktion)" },
    { label: "u_j ∂_j w_i", desc: "Richtungsableitung (u·∇)w" },
    { label: "A_ij v_j", desc: "Matrix × Vektor" },
    { label: "A_ij B_jk", desc: "Matrix × Matrix" }
  ];

  const state = {
    expr: "ε_ijk u_j w_k",
    useXYZ: true,
    schwarz: true,
    hoverIdx: null,
    selectedRow: 0
  };

  const inputEl = document.getElementById("expr-input");
  const symRowEl = document.getElementById("sym-buttons");
  const chipsEl = document.getElementById("example-chips");
  const sideExEl = document.getElementById("sidebar-examples");
  const outEl = document.getElementById("translator-output");
  const readoutEl = document.getElementById("translator-readout");
  const optXyzEl = document.getElementById("opt-xyz");
  const optSchwarzEl = document.getElementById("opt-schwarz");

  function insertAtCursor(text) {
    const start = inputEl.selectionStart !== null ? inputEl.selectionStart : inputEl.value.length;
    const end = inputEl.selectionEnd !== null ? inputEl.selectionEnd : inputEl.value.length;
    const val = inputEl.value;
    inputEl.value = val.slice(0, start) + text + val.slice(end);
    const nextPos = start + text.length;
    inputEl.setSelectionRange(nextPos, nextPos);
    inputEl.focus();
    state.expr = inputEl.value;
    render();
  }

  function buildButtons() {
    symRowEl.innerHTML = "";
    for (const sym of SYM_BUTTONS) {
      const b = document.createElement("button");
      b.className = "sym-btn";
      b.type = "button";
      b.textContent = sym;
      b.addEventListener("click", () => insertAtCursor(sym === "−" ? "-" : sym));
      symRowEl.appendChild(b);
    }

    chipsEl.innerHTML = "";
    sideExEl.innerHTML = "";
    for (const ex of EXAMPLES) {
      const chip = document.createElement("button");
      chip.className = "chip-btn";
      chip.type = "button";
      chip.textContent = ex.label;
      chip.title = ex.desc;
      chip.addEventListener("click", () => {
        state.expr = ex.label;
        state.selectedRow = 0;
        inputEl.value = ex.label;
        render();
      });
      chipsEl.appendChild(chip);

      const navBtn = document.createElement("button");
      navBtn.className = "nav-btn";
      navBtn.type = "button";
      navBtn.innerHTML = `<span class="nav-code">${ex.label}</span><span>${ex.desc}</span>`;
      navBtn.addEventListener("click", () => {
        state.expr = ex.label;
        state.selectedRow = 0;
        inputEl.value = ex.label;
        render();
      });
      sideExEl.appendChild(navBtn);
    }
  }

  function renderOutput() {
    const ast = IE.parseAndValidate(state.expr);
    if (!ast.ok) {
      outEl.innerHTML = `<div class="err-banner">⚠ ${ast.error}</div>`;
      readoutEl.innerHTML = `
        <div class="metric-row"><span class="metric-label">Status</span><span class="metric-value" style="color:#dc2626;">Regelverstoß / Syntax</span></div>
      `;
      return;
    }

    const exp = IE.expandCartesian(ast, { useXYZ: state.useXYZ, schwarz: state.schwarz });
    const vecForm = IE.recognizeVectorForm(ast, exp);
    const tokHTML = IE.tokenizeNormalizedHTML(ast.normalized, exp.colorMap, state.hoverIdx);

    let html = `
      <div class="idx-expr-bar">${tokHTML}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span class="dim-badge dim-ok">${vecForm}</span>
      </div>
    `;

    if (exp.rank === 0) {
      const ent = exp.entries[0];
      html += `
        <div class="idx-card">
          <h4>Ausgeschriebene Skalar-Summe</h4>
          <div class="idx-expr-bar" style="font-size:15px;">${IE.renderEntryHTML(ent, exp.coordLabels, state.hoverIdx)}</div>
        </div>
      `;
    } else if (exp.rank === 1) {
      if (state.selectedRow >= 3 || state.selectedRow < 0) state.selectedRow = 0;
      const freeName = exp.freeIndices[0];
      html += `
        <div class="idx-card">
          <h4>Übersetzter 3D-Spaltenvektor (Zeile anklicken für Levi-Civita-Details)</h4>
          <div class="vec-columns">
            <div style="font-weight:700;font-family:ui-monospace,monospace;">(v)<sub><span class="idx-pill idx-free" data-idx="${freeName}">${freeName}</span></sub> =</div>
            <div class="vec-bracket" style="min-width:240px;">
              ${exp.entries
                .map((ent, rIdx) => {
                  const hi = state.selectedRow === rIdx ? " hi" : "";
                  return `<div class="vec-row${hi}" data-row="${rIdx}"><span class="vec-label">${exp.coordLabels[rIdx]}:</span><span>${IE.renderEntryHTML(ent, exp.coordLabels, state.hoverIdx)}</span></div>`;
                })
                .join("")}
            </div>
          </div>
        </div>
      `;
    } else {
      const f0 = exp.freeIndices[0], f1 = exp.freeIndices[1];
      html += `
        <div class="idx-card">
          <h4>Übersetzte 3×3-Matrix (<span class="idx-pill idx-free" data-idx="${f0}">${f0}</span> = Zeile, <span class="idx-pill idx-free" data-idx="${f1}">${f1}</span> = Spalte)</h4>
          <div class="mat-board">
            <div class="mat-grid" style="grid-template-columns: repeat(3, minmax(110px, auto));">
              ${exp.entries
                .map((ent, idx) => {
                  const r = Math.floor(idx / 3), c = idx % 3;
                  return `<div class="mat-cell" style="padding:6px 8px;height:auto;min-height:38px;font-size:12.5px;" title="(${exp.coordLabels[r]}, ${exp.coordLabels[c]})">${IE.renderEntryHTML(ent, exp.coordLabels, state.hoverIdx)}</div>`;
                })
                .join("")}
            </div>
          </div>
        </div>
      `;
    }

    // Surviving Levi-Civita combinations for selected component
    const activeEntry = exp.rank === 1 ? exp.entries[state.selectedRow] : exp.entries[0];
    if (activeEntry && activeEntry.survivingEps && activeEntry.survivingEps.length > 0) {
      const compTitle = exp.rank === 1 ? `für ${exp.freeIndices[0]} = ${exp.coordLabels[state.selectedRow]}` : "";
      html += `
        <div class="idx-card">
          <h4>Überlebende Levi-Civita-Kombinationen ${compTitle} (${activeEntry.survivingEps.length} von ${Math.pow(3, ast.dummyIndices.length)} ungleich 0)</h4>
          <table class="surv-table">
            <thead>
              <tr>
                <th>Dummy-Belegung</th>
                <th>ε-Werte</th>
                <th>Vorzeichen</th>
                <th>Beitrag</th>
              </tr>
            </thead>
            <tbody>
              ${activeEntry.survivingEps
                .slice(0, 18)
                .map((row) => {
                  const dAssign = ast.dummyIndices
                    .map((d) => `${d}=${exp.coordLabels[row.assign[d]]}`)
                    .join(", ");
                  const epsList = row.epsInfo
                    .map((ep) => `ε(${ep.vals.map((v) => exp.coordLabels[v]).join(",")})=${ep.sign > 0 ? "+1" : "−1"}`)
                    .join(" · ");
                  const sCol = row.netCoeff > 0 ? "#166534" : "#991b1b";
                  const fStr = row.factors
                    .map((f) => {
                      const d = f.derivs.map((c) => `∂_${exp.coordLabels[c]}`).join("");
                      const sub = f.coords.length ? `_${f.coords.map((c) => exp.coordLabels[c]).join("")}` : "";
                      return `${d}${f.base}${sub}`;
                    })
                    .join(" ");
                  return `<tr><td>${dAssign}</td><td>${epsList}</td><td style="font-weight:700;color:${sCol};">${row.netCoeff > 0 ? "+" : ""}${row.netCoeff}</td><td>${fStr || "1"}</td></tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    outEl.innerHTML = html;

    // Update inspector readout
    const freeStr = ast.freeIndices.length ? ast.freeIndices.join(", ") : "keine (Skalar)";
    const dummyStr = ast.dummyIndices.length ? ast.dummyIndices.join(", ") : "keine";
    readoutEl.innerHTML = `
      <div class="formula-line">${ast.normalized}</div>
      <div class="metric-row"><span class="metric-label">Rang</span><span class="metric-value">${ast.rank} (${["Skalar", "Vektor", "Matrix"][ast.rank]})</span></div>
      <div class="metric-row"><span class="metric-label">Freie Indizes (grün)</span><span class="metric-value">${freeStr}</span></div>
      <div class="metric-row"><span class="metric-label">Summationsindizes</span><span class="metric-value">${dummyStr}</span></div>
      <div class="metric-row"><span class="metric-label">Erkannte Form</span><span class="metric-value">${vecForm}</span></div>
    `;

    // Attach hover and row-click events
    outEl.querySelectorAll("[data-idx]").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        state.hoverIdx = el.dataset.idx;
        render();
      });
      el.addEventListener("mouseleave", () => {
        state.hoverIdx = null;
        render();
      });
    });

    outEl.querySelectorAll("[data-row]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedRow = parseInt(row.dataset.row, 10);
        render();
      });
    });

    // Mark active preset chip
    for (const chip of chipsEl.querySelectorAll(".chip-btn")) {
      chip.classList.toggle("active", chip.textContent === state.expr);
    }
  }

  function render() {
    renderOutput();
  }

  inputEl.addEventListener("input", () => {
    state.expr = inputEl.value;
    render();
  });
  optXyzEl.addEventListener("change", () => {
    state.useXYZ = optXyzEl.checked;
    render();
  });
  optSchwarzEl.addEventListener("change", () => {
    state.schwarz = optSchwarzEl.checked;
    render();
  });

  buildButtons();
  render();
})(window);
