(function (global) {
  "use strict";

  const ALL_MODULES =
    global.SHEET_MODULES || [
      ...(global.Blatt05Integrals || []),
      ...(global.Blatt05Fields || [])
    ];

  let activeMod = ALL_MODULES[0];
  let activeParams = {};
  let activeState = {};
  let activeCanvases = {};
  let animFrame = null;
  let animLastTs = 0;

  function stopAnim(updateBtn = true) {
    if (animFrame !== null) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
      animLastTs = 0;
    }
    if (updateBtn) {
      const b = document.getElementById("play-anim-btn");
      if (b) {
        b.textContent = "▶ Abspielen";
        b.classList.remove("active");
      }
    }
  }

  function cloneDefaults(defs) {
    const out = {};
    for (const [k, v] of Object.entries(defs || {})) {
      out[k] = Array.isArray(v) ? [...v] : v;
    }
    return out;
  }

  const navEl = document.getElementById("problem-nav");
  const badgeEl = document.getElementById("problem-badge");
  const titleEl = document.getElementById("problem-title");
  const subtitleEl = document.getElementById("problem-subtitle");
  const presetsEl = document.getElementById("preset-buttons");
  const stageEl = document.getElementById("canvas-stage");
  const controlsEl = document.getElementById("controls-container");
  const readoutEl = document.getElementById("readout-container");
  const insightEl = document.getElementById("insight-container");

  function buildNav() {
    navEl.innerHTML = "";
    const groups = new Map();
    for (const mod of ALL_MODULES) {
      if (!groups.has(mod.navGroup)) groups.set(mod.navGroup, []);
      groups.get(mod.navGroup).push(mod);
    }
    for (const [grp, mods] of groups.entries()) {
      const lbl = document.createElement("div");
      lbl.className = "nav-section-label";
      lbl.textContent = grp;
      navEl.appendChild(lbl);

      for (const mod of mods) {
        const btn = document.createElement("button");
        btn.className = "nav-btn" + (mod.id === activeMod.id ? " active" : "");
        btn.dataset.modId = mod.id;
        btn.innerHTML = `<span class="nav-code">${mod.code}</span><span>${mod.title}</span>`;
        btn.addEventListener("click", () => selectModule(mod.id));
        navEl.appendChild(btn);
      }
    }
  }

  function buildStage() {
    stageEl.innerHTML = "";
    const layout =
      typeof activeMod.layout === "function"
        ? activeMod.layout(activeParams)
        : activeMod.layout;
    stageEl.className = "canvas-stage" + (layout === "split" ? " split" : "");
    activeCanvases = {};

    const panels =
      typeof activeMod.panels === "function"
        ? activeMod.panels(activeParams)
        : activeMod.panels;

    for (const p of panels) {
      const card = document.createElement("div");
      card.className = "panel-card" + (p.fullWidth ? " full-width" : "");

      const head = document.createElement("div");
      head.className = "panel-title-row";
      const t = document.createElement("div");
      t.className = "panel-title";
      t.textContent = p.title;
      head.appendChild(t);

      if (p.type === "3d") {
        const pills = document.createElement("div");
        pills.className = "view-pills";
        const views = [
          { label: "3D", yaw: 0.72, pitch: 0.44 },
          { label: "Oben", yaw: 0.0, pitch: 1.46 },
          { label: "Seite", yaw: 0.0, pitch: 0.05 }
        ];
        for (const v of views) {
          const b = document.createElement("button");
          b.className = "view-pill";
          b.textContent = v.label;
          b.addEventListener("click", () => {
            const sc = activeState["sc_" + p.id] || activeState.sc3d;
            if (sc) sc.setView(v.yaw, v.pitch);
          });
          pills.appendChild(b);
        }
        head.appendChild(pills);
      }

      let stageNode;
      if (p.type === "dom") {
        stageNode = document.createElement("div");
        stageNode.className = "dom-stage";
        stageNode.id = `dom-${p.id}`;
      } else {
        stageNode = document.createElement("canvas");
        stageNode.className = "viz-canvas" + (p.compact ? " compact" : "");
        stageNode.id = `canvas-${p.id}`;
      }
      activeCanvases[p.id] = stageNode;

      const cap = document.createElement("div");
      cap.className = "panel-caption";
      cap.textContent = p.caption;

      card.appendChild(head);
      card.appendChild(stageNode);
      card.appendChild(cap);
      stageEl.appendChild(card);
    }
  }

  function buildPresets() {
    presetsEl.innerHTML = "";
    const list =
      typeof activeMod.presets === "function"
        ? activeMod.presets(activeParams)
        : activeMod.presets || [];
    for (const pr of list) {
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = pr.label;
      btn.addEventListener("click", () => {
        stopAnim();
        Object.assign(activeParams, pr.patch);
        if (pr.rebuildStage) {
          activeState = {};
          buildStage();
        }
        buildPresets();
        buildControls();
        renderActive();
      });
      presetsEl.appendChild(btn);
    }
  }

  function buildControls() {
    controlsEl.innerHTML = "";
    const animKeyName =
      typeof activeMod.animKey === "function"
        ? activeMod.animKey(activeParams)
        : activeMod.animKey;
    const defs = activeMod.controls(activeParams);
    const animDef = animKeyName
      ? defs.find((d) => d.type === "range" && (d.alias || d.key) === animKeyName)
      : null;
    if (animDef) {
      const bar = document.createElement("div");
      bar.className = "play-row";
      const playBtn = document.createElement("button");
      playBtn.id = "play-anim-btn";
      playBtn.className = "play-btn" + (animFrame !== null ? " active" : "");
      playBtn.textContent = animFrame !== null ? "⏸ Pause" : "▶ Abspielen";
      playBtn.addEventListener("click", () => {
        if (animFrame !== null) {
          stopAnim();
          return;
        }
        const key = animDef.alias || animDef.key;
        const lo = animDef.min;
        const hi = animDef.max;
        if (activeParams[key] >= hi - 1e-6) activeParams[key] = lo;
        playBtn.textContent = "⏸ Pause";
        playBtn.classList.add("active");
        animLastTs = 0;
        const tick = (ts) => {
          if (animFrame === null) return;
          if (!animLastTs) animLastTs = ts;
          const dt = Math.min(0.08, (ts - animLastTs) / 1000);
          animLastTs = ts;
          let cur = activeParams[key] + ((hi - lo) / 6.0) * dt;
          if (cur > hi) cur = lo + (cur - hi);
          const step = animDef.step || 0.01;
          const isInt = Number.isInteger(animDef.step) && animDef.step >= 1;
          activeParams[key] = Math.min(hi, Math.max(lo, cur));
          const valEl = document.getElementById(`val-${key}`);
          if (valEl) valEl.textContent = animDef.hideValue ? (animDef.hiddenText || "aktiv") : isInt ? Math.round(activeParams[key]).toString() : Number(activeParams[key]).toFixed(2);
          const inpEl = document.getElementById(`ctrl-${key}`);
          if (inpEl) inpEl.value = activeParams[key];
          renderActive();
          animFrame = requestAnimationFrame(tick);
        };
        animFrame = requestAnimationFrame(tick);
      });
      bar.appendChild(playBtn);
      controlsEl.appendChild(bar);
    }

    for (const d of defs) {
      const key = d.alias || d.key;
      const wrap = document.createElement("div");
      wrap.className = "control-item";

      if (d.type === "range") {
        const head = document.createElement("div");
        head.className = "control-head";
        const lbl = document.createElement("span");
        lbl.textContent = d.label;
        const val = document.createElement("span");
        val.className = "control-val";
        const isInt = Number.isInteger(d.step) && d.step >= 1;
        val.id = `val-${key}`;
        val.textContent = d.hideValue ? (d.hiddenText || "aktiv") : isInt ? Math.round(activeParams[key]).toString() : Number(activeParams[key]).toFixed(2);
        head.appendChild(lbl);
        head.appendChild(val);

        const inp = document.createElement("input");
        inp.type = "range";
        inp.min = d.min;
        inp.max = d.max;
        inp.step = d.step;
        inp.value = activeParams[key];
        inp.id = `ctrl-${key}`;
        inp.addEventListener("input", () => {
          stopAnim();
          activeParams[key] = parseFloat(inp.value);
          val.textContent = d.hideValue ? (d.hiddenText || "aktiv") : isInt ? Math.round(activeParams[key]).toString() : Number(activeParams[key]).toFixed(2);
          renderActive();
          syncControlsFromParams();
        });
        wrap.appendChild(head);
        wrap.appendChild(inp);
      } else if (d.type === "seg") {
        const head = document.createElement("div");
        head.className = "control-head";
        head.textContent = d.label;
        const grp = document.createElement("div");
        grp.className = "seg-group";
        for (const opt of d.options) {
          const b = document.createElement("button");
          b.className = "seg-btn" + (activeParams[key] === opt.v ? " active" : "");
          b.textContent = opt.t;
          b.addEventListener("click", () => {
            stopAnim();
            activeParams[key] = opt.v;
            if (d.rebuildStage) {
              activeState = {};
              buildStage();
            }
            buildPresets();
            buildControls();
            renderActive();
          });
          grp.appendChild(b);
        }
        wrap.appendChild(head);
        wrap.appendChild(grp);
      } else if (d.type === "check") {
        const lbl = document.createElement("label");
        lbl.className = "check-row";
        const inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = Boolean(activeParams[key]);
        inp.addEventListener("change", () => {
          activeParams[key] = inp.checked;
          buildControls();
          renderActive();
        });
        const span = document.createElement("span");
        span.textContent = d.label;
        lbl.appendChild(inp);
        lbl.appendChild(span);
        wrap.appendChild(lbl);
      } else if (d.type === "button") {
        const b = document.createElement("button");
        b.className = "btn";
        b.textContent = d.label;
        b.addEventListener("click", () => {
          if (d.onClick) d.onClick(activeParams, activeState);
          renderActive();
        });
        wrap.appendChild(b);
      }
      controlsEl.appendChild(wrap);
    }
  }

  function syncControlsFromParams() {
    const defs = activeMod.controls(activeParams);
    for (const d of defs) {
      if (d.type !== "range") continue;
      const key = d.alias || d.key;
      const inp = document.getElementById(`ctrl-${key}`);
      const val = document.getElementById(`val-${key}`);
      const isInt = Number.isInteger(d.step) && d.step >= 1;
      if (inp) {
        inp.min = d.min;
        inp.max = d.max;
        inp.value = activeParams[key];
      }
      if (val) val.textContent = d.hideValue ? (d.hiddenText || "aktiv") : isInt ? Math.round(activeParams[key]).toString() : Number(activeParams[key]).toFixed(2);
    }
  }

  function updateMetaText() {
    const bText =
      typeof activeMod.badge === "function"
        ? activeMod.badge(activeParams)
        : activeMod.badge;
    const bCls =
      typeof activeMod.badgeClass === "function"
        ? activeMod.badgeClass(activeParams)
        : activeMod.badgeClass;
    const ins =
      typeof activeMod.insight === "function"
        ? activeMod.insight(activeParams)
        : activeMod.insight;

    badgeEl.textContent = bText;
    badgeEl.className = "badge" + (bCls ? " " + bCls : "");
    insightEl.innerHTML = ins;
  }

  function renderActive() {
    updateMetaText();
    const panels =
      typeof activeMod.panels === "function"
        ? activeMod.panels(activeParams)
        : activeMod.panels;
    const cards = stageEl.querySelectorAll(".panel-card");
    if (panels && cards.length === panels.length) {
      panels.forEach((p, i) => {
        const tEl = cards[i].querySelector(".panel-title");
        const cEl = cards[i].querySelector(".panel-caption");
        if (tEl) tEl.textContent = p.title;
        if (cEl) cEl.textContent = p.caption;
      });
    }
    activeMod.render(activeCanvases, activeParams, activeState, (opts) => {
      if (opts === true || (opts && opts.rebuildControls)) {
        buildControls();
      } else {
        syncControlsFromParams();
      }
      renderActive();
    });
    readoutEl.innerHTML = activeMod.readout(activeParams, activeState);
  }

  function selectModule(id) {
    stopAnim(false);
    const found = ALL_MODULES.find((m) => m.id === id);
    if (!found) return;
    activeMod = found;
    activeParams = cloneDefaults(found.defaults);
    activeState = {};

    for (const btn of navEl.querySelectorAll(".nav-btn")) {
      btn.classList.toggle("active", btn.dataset.modId === id);
    }

    titleEl.textContent = activeMod.title;
    subtitleEl.textContent = activeMod.subtitle;

    buildPresets();
    buildStage();
    buildControls();
    renderActive();
    window.scrollTo({ top: 0, behavior: "instant" });
    const mainEl = document.querySelector(".workspace");
    if (mainEl) mainEl.scrollTop = 0;
  }

  window.addEventListener("resize", () => {
    renderActive();
  });

  buildNav();
  selectModule(ALL_MODULES[0].id);
})(window);
