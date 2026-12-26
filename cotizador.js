/* ==========================================================================
   cotizador.js — Módulo reutilizable de cotización para Vicky Nails
   Se integra directamente en index.html (libreta) y reservar.html (clientas)
   ========================================================================== */

(() => {
  "use strict";

  const PRICES_KEY = "vicky_nails_quote_prices_v1";

  const DEFAULT_CATALOG = {
    bases: [
      { id: "semi", label: "Semipermanente", desc: "Color liso sobre uña natural", price: 12, mins: 50 },
      { id: "rubber", label: "Rubber Base", desc: "Refuerzo nivelador + color", price: 15, mins: 60 },
      { id: "softgel", label: "Soft Gel", desc: "Extensiones ligeras y naturales", price: 18, mins: 75 },
      { id: "acrilico", label: "Acrílico / Polygel", desc: "Estructura esculpida resistente", price: 20, mins: 90 },
      { id: "retoque", label: "Retoque", desc: "Mantenimiento de set previo", price: 13, mins: 65 }
    ],
    lengths: [
      { id: "corto", label: "Corto", price: 0, mins: 0 },
      { id: "medio", label: "Medio", price: 2, mins: 10 },
      { id: "largo", label: "Largo", price: 4, mins: 15 },
      { id: "xl", label: "XL", price: 7, mins: 25 }
    ],
    colors: [
      { id: "combo", label: "2 o más colores", desc: "Combinados o degradé suave", price: 2, mins: 5 },
      { id: "efecto", label: "Efecto especial", desc: "Cromo, ojo de gato, aura o baby boomer", price: 4, mins: 15 },
      { id: "mate", label: "Acabado mate", desc: "Top coat aterciopelado", price: 1, mins: 0 }
    ],
    details: [
      { id: "frances", label: "Francés / micro-francés", desc: "Punta blanca o de color", price: 3, mins: 15 },
      { id: "minimal", label: "Lunares / líneas / corazones", desc: "Diseño minimalista delicado", price: 3, mins: 10 },
      { id: "foil", label: "Foil / pan de oro / sticker", desc: "Acentos metálicos o decorativos", price: 2, mins: 5 },
      { id: "mano2", label: "Mano alzada (2 uñas)", desc: "Flores, animal print o figuras", price: 5, mins: 20 },
      { id: "elaborado", label: "Diseño elaborado", desc: "Arte en 4 o más uñas", price: 8, mins: 30 },
      { id: "relieve", label: "Relieve 3D / gel sólido", desc: "Texturas, gotas o lazos 3D", price: 5, mins: 20 }
    ],
    stones: [
      { id: "s0", label: "Sin pedrería", desc: "Liso o solo con arte", price: 0, mins: 0 },
      { id: "s1", label: "1 a 4 piedritas", desc: "Toque sutil", price: 2, mins: 5 },
      { id: "s2", label: "5 a 10 piedritas", desc: "Detalle llamativo", price: 4, mins: 10 },
      { id: "s3", label: "11 a 20 piedritas", desc: "Uñas protagonistas", price: 7, mins: 15 },
      { id: "s4", label: "Full pedrería", desc: "Diseño cargado / glam", price: 10, mins: 25 }
    ],
    extras: [
      { id: "retiro", label: "Retiro previo", desc: "Retirar semipermanente, soft gel o acrílico", price: 3, mins: 20 },
      { id: "spa", label: "Hidratación / spa", desc: "Exfoliación suave y crema nutritiva", price: 4, mins: 15 }
    ],
    repairPrice: 2
  };

  function esc(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadPrices() {
    try {
      const raw = localStorage.getItem(PRICES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function savePrices(obj) {
    try {
      localStorage.setItem(PRICES_KEY, JSON.stringify(obj));
    } catch {}
  }

  function mountCotizador(container, options = {}) {
    if (!container) return null;

    const {
      getStudio = () => ({ name: "Vicky Nails", currency: "$" }),
      editablePrices = true,
      showActions = true,
      ctaLabel = "Agendar con este precio",
      onUseQuote = null,
      onChange = null,
      onNotify = () => {}
    } = options;

    let customPrices = loadPrices();
    let editorOpen = false;

    let selectedBase = "semi";
    let selectedLength = "corto";
    let selectedColors = new Set();
    let selectedDetails = new Set();
    let selectedStone = "s0";
    let selectedExtras = new Set();
    let repairCount = 0;

    const getPrice = (key, fallback) => {
      const v = Number(customPrices[key]);
      return Number.isFinite(v) && v >= 0 ? v : fallback;
    };

    const money = (n) => {
      const cur = (getStudio()?.currency) || "$";
      const num = Number(n || 0);
      return `${cur}${Number.isInteger(num) ? num : num.toFixed(2)}`;
    };

    function compute() {
      const items = [];
      let total = 0;
      let mins = 0;

      const base = DEFAULT_CATALOG.bases.find((b) => b.id === selectedBase) || DEFAULT_CATALOG.bases[0];
      const bp = getPrice(`base_${base.id}`, base.price);
      items.push({ label: base.label, price: bp });
      total += bp;
      mins += base.mins;

      const len = DEFAULT_CATALOG.lengths.find((l) => l.id === selectedLength) || DEFAULT_CATALOG.lengths[0];
      const lp = getPrice(`len_${len.id}`, len.price);
      if (lp > 0) {
        items.push({ label: `Largo ${len.label}`, price: lp });
        total += lp;
      }
      mins += len.mins;

      DEFAULT_CATALOG.colors.forEach((c) => {
        if (selectedColors.has(c.id)) {
          const p = getPrice(`col_${c.id}`, c.price);
          items.push({ label: c.label, price: p });
          total += p;
          mins += c.mins;
        }
      });

      DEFAULT_CATALOG.details.forEach((d) => {
        if (selectedDetails.has(d.id)) {
          const p = getPrice(`det_${d.id}`, d.price);
          items.push({ label: d.label, price: p });
          total += p;
          mins += d.mins;
        }
      });

      const stone = DEFAULT_CATALOG.stones.find((s) => s.id === selectedStone) || DEFAULT_CATALOG.stones[0];
      const sp = getPrice(`st_${stone.id}`, stone.price);
      if (stone.id !== "s0" && sp > 0) {
        items.push({ label: `Pedrería (${stone.label})`, price: sp });
        total += sp;
        mins += stone.mins;
      }

      DEFAULT_CATALOG.extras.forEach((ex) => {
        if (selectedExtras.has(ex.id)) {
          const p = getPrice(`ex_${ex.id}`, ex.price);
          items.push({ label: ex.label, price: p });
          total += p;
          mins += ex.mins;
        }
      });

      const repUnit = getPrice("repair_unit", DEFAULT_CATALOG.repairPrice);
      if (repairCount > 0) {
        const rp = repairCount * repUnit;
        items.push({ label: `Reparación (${repairCount} ${repairCount === 1 ? "uña" : "uñas"})`, price: rp });
        total += rp;
        mins += repairCount * 5;
      }

      const studioName = getStudio()?.name || "Vicky Nails";
      const summary = items.map((i) => `${i.label} (${money(i.price)})`).join(" · ");
      const waLines = [
        `¡Hola! Hice una cotización en *${studioName}* 💅`,
        ``,
        ...items.map((i) => `• ${i.label}: ${money(i.price)}`),
        ``,
        `💰 *Total estimado:* ${money(total)} (~${mins} min)`,
        `¿Me confirmas el precio final y disponibilidad?`
      ];

      return {
        designName: `${base.label} cotizado`,
        base,
        len,
        stone,
        items,
        total,
        mins,
        repUnit,
        summary,
        waUrl: `https://wa.me/?text=${encodeURIComponent(waLines.join("\n"))}`
      };
    }

    function priceEditorRows() {
      return [
        ...DEFAULT_CATALOG.bases.map((b) => ({ key: `base_${b.id}`, label: b.label, def: b.price })),
        ...DEFAULT_CATALOG.lengths.filter((l) => l.id !== "corto").map((l) => ({ key: `len_${l.id}`, label: `Largo ${l.label}`, def: l.price })),
        ...DEFAULT_CATALOG.colors.map((c) => ({ key: `col_${c.id}`, label: c.label, def: c.price })),
        ...DEFAULT_CATALOG.details.map((d) => ({ key: `det_${d.id}`, label: d.label, def: d.price })),
        ...DEFAULT_CATALOG.stones.filter((s) => s.id !== "s0").map((s) => ({ key: `st_${s.id}`, label: s.label, def: s.price })),
        ...DEFAULT_CATALOG.extras.map((ex) => ({ key: `ex_${ex.id}`, label: ex.label, def: ex.price })),
        { key: "repair_unit", label: "Reparación c/u", def: DEFAULT_CATALOG.repairPrice }
      ];
    }

    function render(emitChange = true) {
      customPrices = loadPrices();
      const q = compute();

      container.innerHTML = `
        <div class="qt-embedded">
          ${editablePrices ? `
            <div class="qt-toolbar-top">
              <span class="badge badge-accent">Referencial · ajustable</span>
              <button type="button" class="btn btn-outline btn-sm" data-qt-toggle-prices>
                ${editorOpen ? "Cerrar precios" : "Ajustar precios"}
              </button>
            </div>
            ${editorOpen ? `
              <div class="bk-card quote-editor">
                <div class="quote-editor-head">
                  <div>
                    <h3 class="bk-step-title">Precios de referencia</h3>
                    <p class="bk-step-sub">Se guardan automáticamente y aplican también para tus clientas.</p>
                  </div>
                  <button type="button" class="btn btn-outline btn-sm" data-qt-reset-prices>Restaurar</button>
                </div>
                <div class="quote-editor-grid">
                  ${priceEditorRows().map((r) => `
                    <label class="quote-price-row">
                      <span>${esc(r.label)}</span>
                      <input type="number" step="0.5" min="0" class="input quote-price-input" data-qt-pkey="${esc(r.key)}" value="${getPrice(r.key, r.def)}" />
                    </label>
                  `).join("")}
                </div>
              </div>
            ` : ""}
          ` : ""}

          <div class="qt-section-block">
            <span class="qt-block-label">Técnica base</span>
            <div class="qt-options-grid">
              ${DEFAULT_CATALOG.bases.map((b) => {
                const p = getPrice(`base_${b.id}`, b.price);
                return `
                  <button type="button" class="qt-opt ${selectedBase === b.id ? "selected" : ""}" data-qt-base="${b.id}">
                    <div class="qt-opt-top">
                      <strong>${esc(b.label)}</strong>
                      <span class="qt-opt-price">${esc(money(p))}</span>
                    </div>
                    <span class="qt-opt-desc">${esc(b.desc)}</span>
                  </button>`;
              }).join("")}
            </div>
          </div>

          <div class="qt-section-block">
            <span class="qt-block-label">Largo de las uñas</span>
            <div class="qt-pill-grid">
              ${DEFAULT_CATALOG.lengths.map((l) => {
                const p = getPrice(`len_${l.id}`, l.price);
                return `
                  <button type="button" class="qt-len-btn ${selectedLength === l.id ? "selected" : ""}" data-qt-len="${l.id}">
                    <strong>${esc(l.label)}</strong>
                    <span>${p === 0 ? "Incluido" : `+${esc(money(p))}`}</span>
                  </button>`;
              }).join("")}
            </div>
          </div>

          <div class="qt-section-block">
            <span class="qt-block-label">Colores y acabado</span>
            <div class="qt-options-grid">
              ${DEFAULT_CATALOG.colors.map((c) => {
                const p = getPrice(`col_${c.id}`, c.price);
                return `
                  <button type="button" class="qt-opt ${selectedColors.has(c.id) ? "selected" : ""}" data-qt-color="${c.id}">
                    <div class="qt-opt-top">
                      <strong>${esc(c.label)}</strong>
                      <span class="qt-opt-price">+${esc(money(p))}</span>
                    </div>
                    <span class="qt-opt-desc">${esc(c.desc)}</span>
                  </button>`;
              }).join("")}
            </div>
          </div>

          <div class="qt-section-block">
            <span class="qt-block-label">Detalles y diseño</span>
            <div class="qt-options-grid">
              ${DEFAULT_CATALOG.details.map((d) => {
                const p = getPrice(`det_${d.id}`, d.price);
                return `
                  <button type="button" class="qt-opt ${selectedDetails.has(d.id) ? "selected" : ""}" data-qt-detail="${d.id}">
                    <div class="qt-opt-top">
                      <strong>${esc(d.label)}</strong>
                      <span class="qt-opt-price">+${esc(money(p))}</span>
                    </div>
                    <span class="qt-opt-desc">${esc(d.desc)}</span>
                  </button>`;
              }).join("")}
            </div>
          </div>

          <div class="qt-section-block">
            <span class="qt-block-label">Pedrería y cristales</span>
            <div class="qt-stones-grid">
              ${DEFAULT_CATALOG.stones.map((s) => {
                const p = getPrice(`st_${s.id}`, s.price);
                return `
                  <button type="button" class="qt-opt ${selectedStone === s.id ? "selected" : ""}" data-qt-stone="${s.id}">
                    <div class="qt-opt-top">
                      <strong>${esc(s.label)}</strong>
                      <span class="qt-opt-price">${p === 0 ? `${money(0)}` : `+${esc(money(p))}`}</span>
                    </div>
                    <span class="qt-opt-desc">${esc(s.desc)}</span>
                  </button>`;
              }).join("")}
            </div>
          </div>

          <div class="qt-section-block">
            <span class="qt-block-label">Extras opcionales</span>
            <div class="qt-options-grid">
              ${DEFAULT_CATALOG.extras.map((ex) => {
                const p = getPrice(`ex_${ex.id}`, ex.price);
                return `
                  <button type="button" class="qt-opt ${selectedExtras.has(ex.id) ? "selected" : ""}" data-qt-extra="${ex.id}">
                    <div class="qt-opt-top">
                      <strong>${esc(ex.label)}</strong>
                      <span class="qt-opt-price">+${esc(money(p))}</span>
                    </div>
                    <span class="qt-opt-desc">${esc(ex.desc)}</span>
                  </button>`;
              }).join("")}
            </div>
            <div class="qt-stepper-row">
              <div>
                <strong>Reparación de uña rota</strong>
                <span class="qt-stepper-sub">+${esc(money(q.repUnit))} por uña</span>
              </div>
              <div class="qt-stepper">
                <button type="button" data-qt-rep="minus" aria-label="Quitar reparación">−</button>
                <span>${repairCount}</span>
                <button type="button" data-qt-rep="plus" aria-label="Agregar reparación">+</button>
              </div>
            </div>
          </div>

          <div class="qt-breakdown-card bk-card" style="margin-bottom:0">
            <div class="qt-breakdown-head">
              <h3 class="bk-step-title">Desglose estimado</h3>
              <button type="button" class="btn btn-outline btn-sm" data-qt-clear>Limpiar</button>
            </div>
            <div class="qt-breakdown-list">
              ${q.items.map((item) => `
                <div class="qt-breakdown-item">
                  <span>${esc(item.label)}</span>
                  <strong>${esc(money(item.price))}</strong>
                </div>
              `).join("")}
            </div>
            <div class="qt-total-row">
              <div>
                <span class="qt-total-label">Total estimado</span>
                <span class="qt-time-est">Duración aprox.: ${q.mins} min</span>
              </div>
              <strong class="qt-total-value">${esc(money(q.total))}</strong>
            </div>
            <p class="qt-disclaimer">
              Precio aproximado de referencia (promedio $15–$25 según diseño). El valor final se confirma al ver la uña o foto de referencia.
            </p>
            ${showActions ? `
              <div class="qt-cta-row" style="margin-top:12px">
                <a class="btn btn-whatsapp" href="${esc(q.waUrl)}" target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                  WhatsApp
                </a>
                <button type="button" class="btn btn-primary" data-qt-use>${esc(ctaLabel)}</button>
              </div>
            ` : ""}
          </div>
        </div>
      `;

      if (emitChange && onChange) onChange(q);
    }

    function updateTotalsOnly() {
      const q = compute();
      const list = container.querySelector(".qt-breakdown-list");
      const totalEl = container.querySelector(".qt-total-value");
      const timeEl = container.querySelector(".qt-time-est");
      const waEl = container.querySelector(".qt-cta-row .btn-whatsapp");
      if (list) {
        list.innerHTML = q.items.map((item) => `
          <div class="qt-breakdown-item">
            <span>${esc(item.label)}</span>
            <strong>${esc(money(item.price))}</strong>
          </div>
        `).join("");
      }
      if (totalEl) totalEl.textContent = money(q.total);
      if (timeEl) timeEl.textContent = `Duración aprox.: ${q.mins} min`;
      if (waEl) waEl.href = q.waUrl;
      // Update option card prices without losing input focus
      container.querySelectorAll("[data-qt-base]").forEach((btn) => {
        const b = DEFAULT_CATALOG.bases.find((x) => x.id === btn.dataset.qtBase);
        const span = btn.querySelector(".qt-opt-price");
        if (b && span) span.textContent = money(getPrice(`base_${b.id}`, b.price));
      });
      container.querySelectorAll("[data-qt-len]").forEach((btn) => {
        const l = DEFAULT_CATALOG.lengths.find((x) => x.id === btn.dataset.qtLen);
        const span = btn.querySelector("span");
        if (l && span) {
          const p = getPrice(`len_${l.id}`, l.price);
          span.textContent = p === 0 ? "Incluido" : `+${money(p)}`;
        }
      });
      container.querySelectorAll("[data-qt-color]").forEach((btn) => {
        const c = DEFAULT_CATALOG.colors.find((x) => x.id === btn.dataset.qtColor);
        const span = btn.querySelector(".qt-opt-price");
        if (c && span) span.textContent = `+${money(getPrice(`col_${c.id}`, c.price))}`;
      });
      container.querySelectorAll("[data-qt-detail]").forEach((btn) => {
        const d = DEFAULT_CATALOG.details.find((x) => x.id === btn.dataset.qtDetail);
        const span = btn.querySelector(".qt-opt-price");
        if (d && span) span.textContent = `+${money(getPrice(`det_${d.id}`, d.price))}`;
      });
      container.querySelectorAll("[data-qt-stone]").forEach((btn) => {
        const s = DEFAULT_CATALOG.stones.find((x) => x.id === btn.dataset.qtStone);
        const span = btn.querySelector(".qt-opt-price");
        if (s && span) {
          const p = getPrice(`st_${s.id}`, s.price);
          span.textContent = p === 0 ? money(0) : `+${money(p)}`;
        }
      });
      container.querySelectorAll("[data-qt-extra]").forEach((btn) => {
        const ex = DEFAULT_CATALOG.extras.find((x) => x.id === btn.dataset.qtExtra);
        const span = btn.querySelector(".qt-opt-price");
        if (ex && span) span.textContent = `+${money(getPrice(`ex_${ex.id}`, ex.price))}`;
      });
      if (onChange) onChange(q);
    }

    container.addEventListener("click", (e) => {
      const baseBtn = e.target.closest("[data-qt-base]");
      if (baseBtn) {
        selectedBase = baseBtn.dataset.qtBase;
        render();
        return;
      }
      const lenBtn = e.target.closest("[data-qt-len]");
      if (lenBtn) {
        selectedLength = lenBtn.dataset.qtLen;
        render();
        return;
      }
      const colBtn = e.target.closest("[data-qt-color]");
      if (colBtn) {
        const id = colBtn.dataset.qtColor;
        selectedColors.has(id) ? selectedColors.delete(id) : selectedColors.add(id);
        render();
        return;
      }
      const detBtn = e.target.closest("[data-qt-detail]");
      if (detBtn) {
        const id = detBtn.dataset.qtDetail;
        selectedDetails.has(id) ? selectedDetails.delete(id) : selectedDetails.add(id);
        render();
        return;
      }
      const stoneBtn = e.target.closest("[data-qt-stone]");
      if (stoneBtn) {
        selectedStone = stoneBtn.dataset.qtStone;
        render();
        return;
      }
      const extraBtn = e.target.closest("[data-qt-extra]");
      if (extraBtn) {
        const id = extraBtn.dataset.qtExtra;
        selectedExtras.has(id) ? selectedExtras.delete(id) : selectedExtras.add(id);
        render();
        return;
      }
      const repBtn = e.target.closest("[data-qt-rep]");
      if (repBtn) {
        if (repBtn.dataset.qtRep === "minus" && repairCount > 0) repairCount--;
        if (repBtn.dataset.qtRep === "plus" && repairCount < 10) repairCount++;
        render();
        return;
      }
      if (e.target.closest("[data-qt-clear]")) {
        selectedBase = "semi";
        selectedLength = "corto";
        selectedColors.clear();
        selectedDetails.clear();
        selectedStone = "s0";
        selectedExtras.clear();
        repairCount = 0;
        render();
        onNotify("Cotización reiniciada");
        return;
      }
      if (e.target.closest("[data-qt-toggle-prices]")) {
        editorOpen = !editorOpen;
        render(false);
        return;
      }
      if (e.target.closest("[data-qt-reset-prices]")) {
        customPrices = {};
        savePrices(customPrices);
        render();
        onNotify("Precios restaurados");
        return;
      }
      if (e.target.closest("[data-qt-use]")) {
        if (onUseQuote) onUseQuote(compute());
      }
    });

    container.addEventListener("input", (e) => {
      const inp = e.target.closest("[data-qt-pkey]");
      if (!inp) return;
      const val = Number(inp.value);
      if (Number.isFinite(val) && val >= 0) {
        customPrices[inp.dataset.qtPkey] = val;
        savePrices(customPrices);
        updateTotalsOnly();
      }
    });

    render();

    return {
      getQuote: compute,
      refresh: () => render(false)
    };
  }

  window.VickyCotizador = { mount: mountCotizador };
})();
