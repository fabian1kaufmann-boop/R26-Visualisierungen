(function (global) {
  "use strict";

  const COORD_XYZ = ["x", "y", "z"];
  const COORD_123 = ["1", "2", "3"];

  function leviCivita(a, b, c) {
    if (a === b || b === c || a === c) return 0;
    const inv = (a > b ? 1 : 0) + (a > c ? 1 : 0) + (b > c ? 1 : 0);
    return inv % 2 === 0 ? 1 : -1;
  }

  function permSign(arr) {
    let inv = 0;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[i] > arr[j]) inv++;
      }
    }
    return inv % 2 === 0 ? 1 : -1;
  }

  function normalizeExpr(raw) {
    let s = (raw || "").trim();
    s = s.replace(/[−–]/g, "-").replace(/[·*]/g, " ");
    // Normalize braces around subscripts: _{ijk} -> _ijk
    s = s.replace(/_\{\s*([a-zA-Z]+)\s*\}/g, "_$1");
    // ASCII aliases for epsilon, delta, partial/del/d
    s = s.replace(/(?<![a-zA-Z])(?:epsilon|eps|ε)_?([a-z]{3})(?![a-zA-Z])/gi, (_, idx) => `ε_${idx.toLowerCase()}`);
    s = s.replace(/(?<![a-zA-Z])(?:delta|δ)_?([a-z]{2})(?![a-zA-Z])/gi, (_, idx) => `δ_${idx.toLowerCase()}`);
    s = s.replace(/(?<![a-zA-Z])(?:partial|del|∂)_?([a-z])(?![a-zA-Z])/gi, (_, idx) => `∂_${idx.toLowerCase()}`);
    s = s.replace(/(?<![a-zA-Z])d_([a-z])(?![a-zA-Z])/g, (_, idx) => `∂_${idx.toLowerCase()}`);
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }

  function splitTopLevelTerms(expr) {
    const terms = [];
    let depth = 0;
    let cur = "";
    let sign = 1;
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if (ch === "(") {
        depth++;
        cur += ch;
      } else if (ch === ")") {
        depth--;
        if (depth < 0) throw new Error("Zu viele schließende Klammern ')'.");
        cur += ch;
      } else if (depth === 0 && (ch === "+" || ch === "-")) {
        if (cur.trim().length > 0) {
          terms.push({ sign, raw: cur.trim() });
          cur = "";
          sign = ch === "+" ? 1 : -1;
        } else {
          sign *= ch === "+" ? 1 : -1;
        }
      } else {
        cur += ch;
      }
    }
    if (depth !== 0) throw new Error("Klammer '(' wurde nicht geschlossen.");
    if (cur.trim().length > 0) {
      terms.push({ sign, raw: cur.trim() });
    }
    return terms;
  }

  function extractParen(str, startIdx) {
    let depth = 0;
    for (let i = startIdx; i < str.length; i++) {
      if (str[i] === "(") depth++;
      else if (str[i] === ")") {
        depth--;
        if (depth === 0) {
          return { inner: str.slice(startIdx + 1, i), nextIdx: i + 1 };
        }
      }
    }
    throw new Error("Klammer '(' wurde nicht geschlossen.");
  }

  function parseFactorList(str) {
    const items = [];
    let i = 0;
    while (i < str.length) {
      if (str[i] === " ") {
        i++;
        continue;
      }
      if (str[i] === "(") {
        const { inner, nextIdx } = extractParen(str, i);
        items.push({ kind: "group", branches: parseSumToBranches(inner, false) });
        i = nextIdx;
        continue;
      }
      const rest = str.slice(i);
      let m = rest.match(/^\d+(?:\.\d+)?/);
      if (m) {
        items.push({ kind: "num", val: parseFloat(m[0]) });
        i += m[0].length;
        continue;
      }
      m = rest.match(/^ε_([a-z]{3})(?![a-zA-Z0-9])/);
      if (m) {
        items.push({ kind: "eps", indices: m[1].split(""), raw: m[0] });
        i += m[0].length;
        continue;
      }
      m = rest.match(/^δ_([a-z]{2})(?![a-zA-Z0-9])/);
      if (m) {
        items.push({ kind: "delta", indices: m[1].split(""), raw: m[0] });
        i += m[0].length;
        continue;
      }
      m = rest.match(/^∂_([a-z])(?![a-zA-Z0-9])/);
      if (m) {
        items.push({ kind: "deriv", idx: m[1], raw: m[0] });
        i += m[0].length;
        continue;
      }
      m = rest.match(/^([a-zA-Z][a-zA-Z0-9]*)_([a-z]{1,3})(?![a-zA-Z0-9])/);
      if (m) {
        items.push({
          kind: "sym",
          base: m[1],
          indices: m[2].split(""),
          derivs: [],
          raw: m[0]
        });
        i += m[0].length;
        continue;
      }
      m = rest.match(/^([a-zA-Z])(?![a-zA-Z0-9_])/);
      if (m) {
        items.push({
          kind: "sym",
          base: m[1],
          indices: [],
          derivs: [],
          raw: m[0]
        });
        i += m[0].length;
        continue;
      }
      const bad = rest.split(/\s+/)[0];
      throw new Error(`Unbekannter Ausdruck „${bad}“. Nutze z.B. u_i, w_k, A_ij, ε_ijk, δ_ij, ∂_j oder f.`);
    }
    return items;
  }

  function cloneBranch(b) {
    return {
      coeff: b.coeff,
      factors: b.factors.map((f) => ({
        ...f,
        indices: f.indices ? [...f.indices] : undefined,
        derivs: f.derivs ? [...f.derivs] : undefined
      })),
      termIdx: b.termIdx
    };
  }

  function applyDerivativeToBranches(dIdx, branches) {
    const out = [];
    for (const br of branches) {
      const symIndices = [];
      for (let k = 0; k < br.factors.length; k++) {
        if (br.factors[k].kind === "sym") symIndices.push(k);
      }
      // Constant (only eps/delta) differentiates to 0
      for (const pos of symIndices) {
        const nb = cloneBranch(br);
        nb.factors[pos].derivs.unshift(dIdx);
        out.push(nb);
      }
    }
    return out;
  }

  function combineItemsToBranches(items, baseSign, termIdx) {
    // Convert sequence of items (resolving deriv prefixes and distributing groups)
    let branches = [{ coeff: baseSign, factors: [], termIdx }];
    let pendingDerivs = [];

    for (const item of items) {
      if (item.kind === "deriv") {
        pendingDerivs.push(item.idx);
        continue;
      }
      if (item.kind === "num") {
        if (pendingDerivs.length > 0) {
          // Derivative of a pure number is 0
          return [];
        }
        for (const b of branches) b.coeff *= item.val;
        continue;
      }

      let rightBranches;
      if (item.kind === "group") {
        rightBranches = item.branches.map(cloneBranch);
      } else {
        rightBranches = [{ coeff: 1, factors: [cloneBranchFactor(item)], termIdx }];
      }

      // Apply pendingDerivs from innermost (rightmost) to outermost (leftmost)
      for (let d = pendingDerivs.length - 1; d >= 0; d--) {
        rightBranches = applyDerivativeToBranches(pendingDerivs[d], rightBranches);
      }
      pendingDerivs = [];

      if (rightBranches.length === 0) return [];

      const nextBranches = [];
      for (const lb of branches) {
        for (const rb of rightBranches) {
          nextBranches.push({
            coeff: lb.coeff * rb.coeff,
            factors: [...lb.factors.map(cloneBranchFactor), ...rb.factors.map(cloneBranchFactor)],
            termIdx
          });
        }
      }
      branches = nextBranches;
    }

    if (pendingDerivs.length > 0) {
      throw new Error(`Ableitung ∂_${pendingDerivs[pendingDerivs.length - 1]} hat keinen Operanden.`);
    }
    return branches;
  }

  function cloneBranchFactor(f) {
    return {
      ...f,
      indices: f.indices ? [...f.indices] : undefined,
      derivs: f.derivs ? [...f.derivs] : undefined
    };
  }

  function parseSumToBranches(raw, assignTermIdx = true) {
    const topTerms = splitTopLevelTerms(raw);
    if (topTerms.length === 0) throw new Error("Bitte einen Index-Ausdruck eingeben.");
    const all = [];
    topTerms.forEach((t, idx) => {
      const items = parseFactorList(t.raw);
      const brs = combineItemsToBranches(items, t.sign, assignTermIdx ? idx : 0);
      for (const b of brs) all.push(b);
    });
    return all;
  }

  function collectIndicesFromBranch(br) {
    const counts = new Map();
    const order = [];
    const addIdx = (ch) => {
      if (!counts.has(ch)) order.push(ch);
      counts.set(ch, (counts.get(ch) || 0) + 1);
    };
    for (const f of br.factors) {
      if (f.kind === "eps" || f.kind === "delta") {
        for (const ch of f.indices) addIdx(ch);
      } else if (f.kind === "sym") {
        for (const ch of f.derivs) addIdx(ch);
        for (const ch of f.indices) addIdx(ch);
      }
    }
    return { counts, order };
  }

  function parseAndValidate(rawInput) {
    const norm = normalizeExpr(rawInput);
    if (!norm) {
      return { ok: false, error: "Bitte einen Index-Ausdruck eingeben (z.B. ε_ijk u_j w_k)." };
    }
    let branches;
    try {
      branches = parseSumToBranches(norm, true);
    } catch (e) {
      return { ok: false, error: e.message || "Ausdruck konnte nicht geparst werden." };
    }

    const termList = splitTopLevelTerms(norm);
    const allFreeSets = [];
    const globalOrder = [];
    const allDummies = new Set();

    for (const br of branches) {
      const { counts, order } = collectIndicesFromBranch(br);
      const free = [];
      const dummies = [];
      for (const ch of order) {
        if (!globalOrder.includes(ch)) globalOrder.push(ch);
        const c = counts.get(ch);
        if (c > 2) {
          return {
            ok: false,
            error: `Index „${ch}“ kommt ${c}× im selben Term vor. Nach Einstein-Summenkonvention darf ein Index höchstens 2× pro Term auftreten.`
          };
        }
        if (c === 1) free.push(ch);
        else if (c === 2) {
          dummies.push(ch);
          allDummies.add(ch);
        }
      }
      if (dummies.length > 5) {
        return {
          ok: false,
          error: `Zu viele Summationsindizes (${dummies.length}) in einem Term (max. 5 unterstützt).`
        };
      }
      br.freeIndices = free;
      br.dummyIndices = dummies;
      allFreeSets.push(free);
    }

    const baseFree = branches.length > 0 ? [...branches[0].freeIndices] : [];
    const baseKey = [...baseFree].sort().join(",");
    for (let i = 1; i < branches.length; i++) {
      const key = [...branches[i].freeIndices].sort().join(",");
      if (key !== baseKey) {
        return {
          ok: false,
          error: `Freie Indizes stimmen nicht überein: Term 1 hat (${baseFree.join(", ") || "keine"}), ein weiterer Term hat (${branches[i].freeIndices.join(", ") || "keine"}).`
        };
      }
    }

    if (baseFree.length > 2) {
      return {
        ok: false,
        error: `Dieser Ausdruck hat ${baseFree.length} freie Indizes (${baseFree.join(", ")}). Der Übersetzer stellt Skalare (0), Vektoren (1) und 3×3-Matrizen (2) dar.`
      };
    }

    return {
      ok: true,
      normalized: norm,
      rawTerms: termList,
      branches,
      freeIndices: baseFree,
      dummyIndices: globalOrder.filter((ch) => allDummies.has(ch)),
      rank: baseFree.length
    };
  }

  function factorKey(f) {
    return `${f.base}|${f.derivs.join(",")}|${f.coords.join(",")}`;
  }

  function formatFactorHTML(f, coordLabels, activeIndex) {
    let derivHTML = "";
    for (let i = 0; i < f.derivs.length; i++) {
      const cLbl = coordLabels[f.derivs[i]];
      const idxName = f.derivNames[i];
      const hi = activeIndex && activeIndex === idxName ? " idx-hi-tok" : "";
      derivHTML += `<span class="tok-deriv${hi}" data-idx="${idxName}">∂<sub>${cLbl}</sub></span>`;
    }
    let subHTML = "";
    if (f.coords.length > 0) {
      const parts = f.coords.map((c, k) => {
        const idxName = f.coordNames[k];
        const hi = activeIndex && activeIndex === idxName ? " idx-hi-tok" : "";
        return `<span class="tok-coord${hi}" data-idx="${idxName}">${coordLabels[c]}</span>`;
      });
      subHTML = `<sub>${parts.join("")}</sub>`;
    }
    return `${derivHTML}<span class="tok-sym">${f.base}${subHTML}</span>`;
  }

  function expandCartesian(ast, opts = {}) {
    const useXYZ = opts.useXYZ !== undefined ? opts.useXYZ : true;
    const schwarz = opts.schwarz !== undefined ? opts.schwarz : true;
    const coordLabels = useXYZ ? COORD_XYZ : COORD_123;
    const free = ast.freeIndices;

    const freeTuples = [];
    if (free.length === 0) {
      freeTuples.push([]);
    } else if (free.length === 1) {
      for (let a = 0; a < 3; a++) freeTuples.push([a]);
    } else {
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) freeTuples.push([a, b]);
      }
    }

    const entries = freeTuples.map((tuple) => {
      const freeMap = {};
      free.forEach((ch, idx) => {
        freeMap[ch] = tuple[idx];
      });

      const merged = new Map();
      const survivingEps = [];

      for (const br of ast.branches) {
        const dummies = br.dummyIndices;
        const nComb = Math.pow(3, dummies.length);

        for (let mask = 0; mask < nComb; mask++) {
          const assign = { ...freeMap };
          let tmp = mask;
          for (let d = 0; d < dummies.length; d++) {
            assign[dummies[d]] = tmp % 3;
            tmp = Math.floor(tmp / 3);
          }

          let mult = br.coeff;
          const epsInfo = [];
          for (const f of br.factors) {
            if (f.kind === "delta") {
              if (assign[f.indices[0]] !== assign[f.indices[1]]) {
                mult = 0;
                break;
              }
            } else if (f.kind === "eps") {
              const eVal = leviCivita(assign[f.indices[0]], assign[f.indices[1]], assign[f.indices[2]]);
              if (eVal === 0) {
                mult = 0;
                break;
              }
              mult *= eVal;
              epsInfo.push({
                raw: f.raw,
                names: [...f.indices],
                vals: f.indices.map((ch) => assign[ch]),
                sign: eVal
              });
            }
          }
          if (mult === 0) continue;

          const symFactors = [];
          for (const f of br.factors) {
            if (f.kind !== "sym") continue;
            const derivPairs = f.derivs.map((ch) => ({ val: assign[ch], name: ch }));
            if (schwarz && derivPairs.length > 1) {
              derivPairs.sort((a, b) => a.val - b.val);
            }
            symFactors.push({
              base: f.base,
              derivs: derivPairs.map((p) => p.val),
              derivNames: derivPairs.map((p) => p.name),
              coords: f.indices.map((ch) => assign[ch]),
              coordNames: [...f.indices]
            });
          }

          symFactors.sort((a, b) => factorKey(a).localeCompare(factorKey(b)));
          const key = symFactors.length > 0 ? symFactors.map(factorKey).join("*") : "1";

          if (!merged.has(key)) {
            merged.set(key, {
              coeff: 0,
              factors: symFactors,
              involvedIndices: new Set(),
              epsExamples: []
            });
          }
          const slot = merged.get(key);
          slot.coeff += mult;
          for (const ch of Object.keys(assign)) slot.involvedIndices.add(ch);
          if (epsInfo.length > 0) {
            slot.epsExamples.push({ epsInfo, sign: mult, assign: { ...assign } });
            survivingEps.push({
              epsInfo,
              netCoeff: mult,
              assign: { ...assign },
              factors: symFactors
            });
          }
        }
      }

      const terms = [];
      for (const item of merged.values()) {
        if (Math.abs(item.coeff) > 1e-9) {
          terms.push(item);
        }
      }

      return {
        tuple,
        label: tuple.map((c) => coordLabels[c]).join(","),
        terms,
        survivingEps
      };
    });

    const colorMap = {};
    free.forEach((ch) => (colorMap[ch] = "idx-free"));
    ast.dummyIndices.forEach((ch, idx) => {
      colorMap[ch] = `idx-d${idx % 4}`;
    });

    return {
      rank: ast.rank,
      freeIndices: free,
      dummyIndices: ast.dummyIndices,
      coordLabels,
      colorMap,
      entries
    };
  }

  function recognizeVectorForm(ast, expanded) {
    if (!ast.ok) return "";
    const allZero = expanded.entries.every((e) => e.terms.length === 0);
    if (allZero) {
      const hasSecondDeriv = ast.branches.some((b) =>
        b.factors.some((f) => f.kind === "sym" && f.derivs.length >= 2)
      );
      const hasEps = ast.branches.some((b) => b.factors.some((f) => f.kind === "eps"));
      if (hasEps && hasSecondDeriv) {
        return "0  (Rotation eines Gradientenfelds / Satz von Schwarz: ∇ × (∇f) = 0)";
      }
      return "0  (Alle Komponenten heben sich auf)";
    }

    if (ast.branches.length === 1) {
      const b = ast.branches[0];
      const eps = b.factors.filter((f) => f.kind === "eps");
      const del = b.factors.filter((f) => f.kind === "delta");
      const syms = b.factors.filter((f) => f.kind === "sym");

      if (ast.rank === 0 && eps.length === 0 && del.length === 1 && syms.length === 0) {
        return "Spur der Einheitsmatrix: δ_ii = 3";
      }
      if (ast.rank === 0 && eps.length === 0 && syms.length === 1 && syms[0].derivs.length === 1 && syms[0].indices.length === 1) {
        return `Divergenz: ∇ · ${syms[0].base}`;
      }
      if (ast.rank === 0 && eps.length === 0 && syms.length === 1 && syms[0].derivs.length === 2 && syms[0].indices.length === 0) {
        return `Laplace-Operator: ∇²${syms[0].base}`;
      }
      if (ast.rank === 0 && eps.length === 0 && syms.length === 2 && syms[0].derivs.length === 0 && syms[1].derivs.length === 0 && syms[0].indices.length === 1 && syms[1].indices.length === 1) {
        return `Skalarprodukt: ${syms[0].base} · ${syms[1].base}`;
      }
      if (ast.rank === 1 && eps.length === 0 && syms.length === 1 && syms[0].derivs.length === 1 && syms[0].indices.length === 0) {
        return `Gradient: ∇${syms[0].base}`;
      }
      if (ast.rank === 1 && eps.length === 0 && del.length === 1 && syms.length === 1 && syms[0].indices.length === 1) {
        return `Kronecker-δ Kontraktion → Vektor ${syms[0].base}`;
      }
      if (ast.rank === 1 && eps.length === 0 && syms.length === 2 && syms[0].indices.length === 2 && syms[1].indices.length === 1) {
        return `Matrix-Vektor-Produkt: ${syms[0].base} ${syms[1].base}`;
      }
      if (ast.rank === 2 && eps.length === 0 && syms.length === 2 && syms[0].indices.length === 2 && syms[1].indices.length === 2) {
        return `Matrixprodukt: ${syms[0].base} ${syms[1].base}`;
      }
      if (ast.rank === 1 && eps.length === 1 && syms.length === 2 && syms[0].derivs.length === 0 && syms[1].derivs.length === 0) {
        const iFree = ast.freeIndices[0];
        const eIdx = eps[0].indices;
        const rest = eIdx.filter((c) => c !== iFree);
        if (rest.length === 2) {
          const pPos = eIdx.indexOf(iFree);
          const parity = pPos % 2 === 0 ? 1 : -1;
          const vA = syms[0].indices[0] === rest[0] ? syms[0].base : syms[1].base;
          const vB = syms[0].indices[0] === rest[0] ? syms[1].base : syms[0].base;
          const signSym = parity * b.coeff < 0 ? "−" : "";
          return `Kreuzprodukt: ${signSym}(${vA} × ${vB})`;
        }
      }
      if (ast.rank === 1 && eps.length === 1 && syms.length === 1 && syms[0].derivs.length === 1 && syms[0].indices.length === 1) {
        const iFree = ast.freeIndices[0];
        const eIdx = eps[0].indices;
        const pPos = eIdx.indexOf(iFree);
        const rest = eIdx.filter((c) => c !== iFree);
        if (rest.length === 2 && syms[0].derivs[0] === rest[0] && syms[0].indices[0] === rest[1]) {
          const parity = pPos % 2 === 0 ? 1 : -1;
          return parity * b.coeff < 0 ? `−(∇ × ${syms[0].base})` : `Rotation: ∇ × ${syms[0].base}`;
        }
        if (rest.length === 2 && syms[0].derivs[0] === rest[1] && syms[0].indices[0] === rest[0]) {
          const parity = (pPos % 2 === 0 ? 1 : -1) * -1;
          return parity * b.coeff < 0 ? `−(∇ × ${syms[0].base})` : `Rotation: ∇ × ${syms[0].base}`;
        }
      }
      if (ast.rank === 1 && eps.length === 2) {
        return "Doppeltes Kreuzprodukt / ε-Kontraktion (BAC-CAB-Regel)";
      }
      if (ast.rank === 1 && syms.length === 2 && syms[0].derivs.length === 0 && syms[1].derivs.length === 1) {
        if (syms[0].indices[0] === syms[1].derivs[0] && syms[1].indices[0] === ast.freeIndices[0]) {
          return `Richtungsableitung: (${syms[0].base} · ∇) ${syms[1].base}`;
        }
      }
    }

    const typeNames = ["Skalar (Rang 0)", "3D-Vektor (Rang 1)", "3×3-Matrix (Rang 2)"];
    return `Allgemeiner Ausdruck · ${typeNames[ast.rank]}`;
  }

  function tokenizeNormalizedHTML(norm, colorMap, activeIndex) {
    // Highlight individual index letters inside subscripts cleanly
    let html = "";
    let i = 0;
    while (i < norm.length) {
      const rest = norm.slice(i);
      const m = rest.match(/^(ε|δ|∂|[a-zA-Z][a-zA-Z0-9]*)_([a-z]{1,3})/);
      if (m) {
        const head = m[1];
        const subs = m[2].split("").map((ch) => {
          const cls = colorMap[ch] || "idx-free";
          const hi = activeIndex && activeIndex === ch ? " idx-active" : "";
          return `<span class="idx-pill ${cls}${hi}" data-idx="${ch}">${ch}</span>`;
        });
        html += `<span class="expr-tok">${head}<sub>${subs.join("")}</sub></span>`;
        i += m[0].length;
        continue;
      }
      if (norm[i] === " ") {
        html += " ";
      } else if (norm[i] === "+" || norm[i] === "-") {
        html += ` <span class="expr-op">${norm[i] === "-" ? "−" : "+"}</span> `;
      } else {
        html += norm[i];
      }
      i++;
    }
    return html.trim();
  }

  function renderEntryHTML(entry, coordLabels, activeIndex) {
    if (entry.terms.length === 0) {
      return `<span class="term-zero">0</span>`;
    }
    return entry.terms
      .map((term, idx) => {
        const c = term.coeff;
        const absC = Math.abs(c);
        const signStr = idx === 0 ? (c < 0 ? "−" : "") : c < 0 ? " − " : " + ";
        const coeffStr = term.factors.length === 0 ? String(absC) : absC === 1 ? "" : `${absC} `;
        const body = term.factors.map((f) => formatFactorHTML(f, coordLabels, activeIndex)).join(" ");
        const inv = Array.from(term.involvedIndices).join(",");
        const hi = activeIndex && term.involvedIndices.has(activeIndex) ? " hi" : "";
        return `<span class="term-chip${hi}" data-indices="${inv}">${signStr}${coeffStr}${body}</span>`;
      })
      .join("");
  }

  global.IndexEngine = {
    COORD_XYZ,
    COORD_123,
    leviCivita,
    permSign,
    normalizeExpr,
    parseAndValidate,
    expandCartesian,
    recognizeVectorForm,
    tokenizeNormalizedHTML,
    renderEntryHTML
  };
})(window);
