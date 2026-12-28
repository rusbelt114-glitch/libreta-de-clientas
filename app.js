/* ==========================================================================
   app.js — Lógica completa de Tu Libreta de Clientas
   Agenda, clientas, colores, alergias, retoques, esmaltes, diseños, WhatsApp,
   tarjeta de sellos, respaldo JSON y soporte PWA
   ========================================================================== */

(() => {
  "use strict";

  let state = loadState();
  let currentTab = "inicio";
  let clientFilter = "all";
  let polishFilter = "all";
  let designFilter = "all";
  let showCompletedMonth = false;
  let deferredInstallPrompt = null;

  const MONTHS_ES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  const MONTHS_SHORT = [
    "ene", "feb", "mar", "abr", "may", "jun",
    "jul", "ago", "sep", "oct", "nov", "dic"
  ];
  const DAYS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DAYS_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

  /* ---------- Utilities ---------- */

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(amount) {
    const num = Number(amount || 0);
    const cur = state.studio.currency || "$";
    if (Number.isInteger(num)) {
      return `${cur}${num.toLocaleString("es-VE")}`;
    }
    return `${cur}${num.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatShortDate(iso) {
    const d = parseISODate(iso);
    if (!d) return "Sin fecha";
    return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  }

  function formatDayHeading(iso) {
    const diff = diffDaysFromToday(iso);
    if (diff === 0) return { label: "Hoy", isToday: true };
    if (diff === 1) return { label: "Mañana", isToday: false };
    const d = parseISODate(iso);
    if (!d) return { label: iso, isToday: false };
    const dayName = DAYS_ES[d.getDay()];
    return {
      label: `${dayName.charAt(0).toUpperCase() + dayName.slice(1)}, ${d.getDate()} de ${MONTHS_ES[d.getMonth()]}`,
      isToday: false
    };
  }

  function getRetouchMeta(client) {
    const diff = diffDaysFromToday(client.nextRetouch);
    if (diff === null) {
      return { status: "none", diff: null, text: "Sin fecha de retoque", shortText: "Sin fecha", cls: "badge-neutral" };
    }
    if (diff < 0) {
      const n = Math.abs(diff);
      return {
        status: "overdue",
        diff,
        text: `Retoque hace ${n} ${n === 1 ? "día" : "días"}`,
        shortText: `Atrasada ${n}d`,
        cls: "badge-overdue"
      };
    }
    if (diff === 0) {
      return { status: "soon", diff, text: "¡Le toca retoque hoy!", shortText: "Hoy", cls: "badge-overdue" };
    }
    if (diff === 1) {
      return { status: "soon", diff, text: "Retoque mañana", shortText: "Mañana", cls: "badge-soon" };
    }
    if (diff <= 5) {
      return {
        status: "soon",
        diff,
        text: `Retoque en ${diff} días (${formatShortDate(client.nextRetouch)})`,
        shortText: `En ${diff}d`,
        cls: "badge-soon"
      };
    }
    return {
      status: "ok",
      diff,
      text: `Retoque el ${formatShortDate(client.nextRetouch)}`,
      shortText: formatShortDate(client.nextRetouch),
      cls: "badge-ok"
    };
  }

  function getClient(id) {
    return state.clients.find((c) => c.id === id) || null;
  }

  function getPolish(id) {
    return state.polishes.find((p) => p.id === id) || null;
  }

  function getDesign(id) {
    return state.designs.find((d) => d.id === id) || null;
  }

  function clientHasUpcomingAppointment(clientId) {
    const today = todayISO();
    return state.appointments.some(
      (a) => a.clientId === clientId && a.status === "scheduled" && a.date >= today
    );
  }

  function getPolishesByIds(ids) {
    return (ids || []).map((id) => getPolish(id)).filter(Boolean);
  }

  function initials(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
  }

  function polishNamesText(ids) {
    const list = getPolishesByIds(ids).map((p) => p.name);
    if (!list.length) return "tus colores favoritos";
    if (list.length === 1) return list[0];
    return `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`;
  }

  function cleanPhone(phone) {
    return String(phone || "").replace(/[^\d]/g, "");
  }

  function buildWhatsAppUrl(client, customMessage) {
    const phone = cleanPhone(client.phone);
    const tpl = customMessage || state.studio.whatsappTemplate ||
      "Hola {nombre} 💕 Soy de {estudio}. ¡Ya casi te toca tu retoque! ¿Qué día te queda bien para agendar?";
    const msg = tpl
      .replace(/\{nombre\}/gi, (client.name || "").split(" ")[0] || "bella")
      .replace(/\{estudio\}/gi, state.studio.name || "mi estudio")
      .replace(/\{colores\}/gi, polishNamesText(client.polishIds))
      .replace(/\{fecha\}/gi, formatShortDate(client.nextRetouch));
    return phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  function persist() {
    const ok = saveState(state);
    if (!ok) {
      toast("Espacio lleno: borra fotos pesadas o haz un respaldo.");
    }
  }

  function toast(msg) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function compressImageFile(file, maxSide = 600, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Imagen inválida"));
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let w = img.width;
          let h = img.height;
          if (w > h && w > maxSide) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else if (h >= w && h > maxSide) {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Realistic SVG Nail Polish Bottle ---------- */

  function isLightHex(hex) {
    const clean = String(hex || "#888").replace("#", "");
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 205;
  }

  function renderBottleSVG(hex, isMini = false) {
    const safeHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#c45371";
    const stroke = isLightHex(safeHex) ? "rgba(60,40,48,0.22)" : "rgba(0,0,0,0.08)";
    return `
      <svg class="polish-svg" viewBox="0 0 64 96" aria-hidden="true">
        <!-- Cap -->
        <rect x="23" y="4" width="18" height="31" rx="2.5" fill="#231c1f"/>
        <rect x="25.5" y="6" width="3.2" height="27" rx="1.4" fill="rgba(255,255,255,0.2)"/>
        <rect x="22" y="32" width="20" height="4" rx="1.5" fill="#3a2f34"/>
        <!-- Glass neck -->
        <rect x="24.5" y="36" width="15" height="6" fill="rgba(255,255,255,0.55)" stroke="rgba(42,29,34,0.1)" stroke-width="0.7"/>
        <!-- Bottle outer glass -->
        <path d="M16 42h32a6 6 0 0 1 6 6v36a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V48a6 6 0 0 1 6-6Z"
              fill="rgba(255,255,255,0.72)" stroke="${stroke}" stroke-width="1"/>
        <!-- Liquid polish inside -->
        <path d="M14 48a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v33a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6Z"
              fill="${safeHex}"/>
        <!-- Bottom glass thickness -->
        <path d="M14 80h36v2a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5Z" fill="rgba(0,0,0,0.14)"/>
        <!-- Gloss highlights -->
        ${isMini ? "" : `
          <rect x="18" y="49" width="5" height="29" rx="2.5" fill="rgba(255,255,255,0.34)"/>
          <rect x="43" y="51" width="2.6" height="22" rx="1.3" fill="rgba(255,255,255,0.18)"/>
        `}
      </svg>`;
  }

  function renderSwatchesHTML(polishIds, showNames = false, max = 5) {
    const list = getPolishesByIds(polishIds);
    if (!list.length) return "";
    const shown = list.slice(0, max);
    const extra = list.length - shown.length;
    return `
      <div class="swatches-row">
        ${shown.map((p) => `<span class="swatch-dot ${showNames ? "swatch-dot-sm" : ""}" style="background:${esc(p.hex)}" title="${esc(p.name)}"></span>`).join("")}
        ${extra > 0 ? `<span class="swatch-names">+${extra}</span>` : ""}
        ${showNames ? `<span class="swatch-names">${esc(shown.map((p) => p.name).join(" · "))}</span>` : ""}
      </div>`;
  }

  function renderThumbHTML(design, clientName, extraClass = "") {
    if (design && design.image) {
      return `<img class="thumb ${extraClass}" src="${esc(design.image)}" alt="${esc(design.name)}" loading="lazy" />`;
    }
    return `<div class="thumb thumb-monogram ${extraClass}" aria-hidden="true">${esc(initials(clientName))}</div>`;
  }

  /* ---------- Navigation ---------- */

  let ownerCotizador = null;

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${tab}`));
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === tab);
    });
    const labels = {
      inicio: "Nueva cita",
      clientas: "Nueva clienta",
      esmaltes: "Nuevo esmalte",
      disenos: "Nuevo diseño",
      cotizar: "Nueva cita"
    };
    const ctaLabel = document.getElementById("desktop-cta-label");
    if (ctaLabel) ctaLabel.textContent = labels[tab] || "Agregar";
    if (tab === "cotizar" && ownerCotizador) ownerCotizador.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderAll();
  }

  function handleAddCTA() {
    if (currentTab === "inicio" || currentTab === "cotizar") openAppointmentModal();
    else if (currentTab === "clientas") openClientModal();
    else if (currentTab === "esmaltes") openPolishModal();
    else if (currentTab === "disenos") openDesignModal();
  }

  /* ---------- Rendering ---------- */

  function renderHeader() {
    const { name, subtitle, avatar } = state.studio;
    document.getElementById("header-studio-name").textContent = name || "Vicky Nails";
    document.getElementById("header-studio-sub").textContent = subtitle || "Tu libreta de clientas";
    document.getElementById("header-avatar").src = avatar || "./assets/studio-avatar.jpg";
    document.title = `${name || "Vicky Nails"} · Tu libreta de clientas`;

    const demoSlot = document.getElementById("demo-banner-slot");
    if (state.hasDemoData) {
      demoSlot.innerHTML = `
        <div class="demo-pill">
          <span>Estás viendo ejemplos para conocer tu libreta.</span>
          <button type="button" id="btn-banner-clear">Empezar en blanco</button>
        </div>`;
      demoSlot.querySelector("#btn-banner-clear").addEventListener("click", confirmClearDemo);
    } else {
      demoSlot.innerHTML = "";
    }

    const overdueCount = state.clients.filter((c) => {
      const m = getRetouchMeta(c);
      return (m.status === "overdue" || (m.diff !== null && m.diff <= 7)) && !clientHasUpcomingAppointment(c.id);
    }).length;
    document.getElementById("nav-dot-inicio").hidden = overdueCount === 0;

    const lowPolishCount = state.polishes.filter((p) => p.stock === "low" || p.stock === "out").length;
    document.getElementById("nav-dot-esmaltes").hidden = lowPolishCount === 0;
  }

  function renderInicio() {
    const today = todayISO();
    const in7 = addDaysISO(today, 7);
    const now = new Date();
    const curMonthPrefix = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
    const curMonthName = MONTHS_ES[now.getMonth()];

    const weekAppts = state.appointments
      .filter((a) => a.status === "scheduled" && a.date >= today && a.date <= in7)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

    const monthCompleted = state.appointments
      .filter((a) => a.status === "completed" && String(a.date || "").startsWith(curMonthPrefix))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    const earnedMonth = monthCompleted.reduce((sum, a) => sum + Number(a.price || 0), 0);

    document.getElementById("kpi-strip").innerHTML = `
      <div class="kpi-cell">
        <span class="kpi-value">${weekAppts.length}</span>
        <span class="kpi-label">citas esta<br/>semana</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-value">${esc(formatMoney(earnedMonth))}</span>
        <span class="kpi-label">ganado en<br/>${esc(curMonthName)}</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-value">${state.clients.length}</span>
        <span class="kpi-label">clientas<br/>anotadas</span>
      </div>
    `;

    // Agenda grouped by day
    const agendaEl = document.getElementById("agenda-container");
    if (!weekAppts.length) {
      agendaEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </div>
          <h3>Agenda libre esta semana</h3>
          <p>Agrega tu próxima cita para llevar control de tus horarios y retoques.</p>
          <button class="btn btn-primary" type="button" id="empty-add-appt">+ Agendar cita</button>
        </div>`;
      agendaEl.querySelector("#empty-add-appt").addEventListener("click", () => openAppointmentModal());
    } else {
      const grouped = new Map();
      weekAppts.forEach((a) => {
        if (!grouped.has(a.date)) grouped.set(a.date, []);
        grouped.get(a.date).push(a);
      });
      agendaEl.innerHTML = Array.from(grouped.entries()).map(([date, list]) => {
        const heading = formatDayHeading(date);
        return `
          <div class="day-group">
            <div class="day-label ${heading.isToday ? "is-today" : ""}">
              ${heading.isToday ? `<span class="dot-today"></span>` : ""}
              <span>${esc(heading.label)}</span>
            </div>
            <div class="agenda-list">
              ${list.map((a) => {
                const client = getClient(a.clientId);
                const design = getDesign(a.designId) || (client ? getDesign(client.favoriteDesignId) : null);
                const clientName = client ? client.name : "Clienta eliminada";
                return `
                  <article class="appointment-card">
                    <div class="appointment-top">
                      ${renderThumbHTML(design, clientName)}
                      <div class="appt-info">
                        <div class="appt-time-row">
                          <span class="appt-time">${esc(a.time || "Hora por definir")}</span>
                          <span class="appt-price">${esc(formatMoney(a.price))}</span>
                        </div>
                        <div class="appt-client">${esc(clientName)}</div>
                        <div class="appt-design">
                          <span>${esc(a.designName || (design ? design.name : "Servicio de uñas"))}</span>
                        </div>
                        ${renderSwatchesHTML(a.polishIds?.length ? a.polishIds : (client?.polishIds || []), true, 4)}
                      </div>
                    </div>
                    <div class="appt-actions">
                      <button class="btn btn-outline btn-sm" type="button" data-action="edit-appt" data-id="${esc(a.id)}">Cambiar</button>
                      <button class="btn btn-primary btn-sm" type="button" data-action="complete-appt" data-id="${esc(a.id)}">Ya vino</button>
                    </div>
                  </article>`;
              }).join("")}
            </div>
          </div>`;
      }).join("");
    }

    // Completed this month toggle
    const compEl = document.getElementById("completed-section");
    if (monthCompleted.length) {
      compEl.innerHTML = `
        <button class="toggle-link" type="button" id="btn-toggle-completed">
          <span>${showCompletedMonth ? "▾" : "▸"}</span>
          <span>Ver ${monthCompleted.length} ${monthCompleted.length === 1 ? "cita realizada" : "citas realizadas"} en ${esc(curMonthName)}</span>
        </button>
        ${showCompletedMonth ? `
          <div class="completed-list">
            ${monthCompleted.map((a) => {
              const client = getClient(a.clientId);
              return `
                <div class="completed-item">
                  <div>
                    <strong>${esc(client ? client.name : "Clienta")}</strong>
                    <span> · ${esc(a.designName || "Servicio")} · ${esc(formatShortDate(a.date))}</span>
                  </div>
                  <strong>${esc(formatMoney(a.price))}</strong>
                </div>`;
            }).join("")}
          </div>` : ""}`;
      compEl.querySelector("#btn-toggle-completed").addEventListener("click", () => {
        showCompletedMonth = !showCompletedMonth;
        renderInicio();
      });
    } else {
      compEl.innerHTML = "";
    }

    // Les toca retoque (overdue or within 7 days, no upcoming appointment)
    const dueClients = state.clients
      .filter((c) => {
        if (clientHasUpcomingAppointment(c.id)) return false;
        const m = getRetouchMeta(c);
        return m.diff !== null && m.diff <= 7;
      })
      .sort((a, b) => (a.nextRetouch || "").localeCompare(b.nextRetouch || ""));

    const retouchEl = document.getElementById("retouch-container");
    if (!dueClients.length) {
      retouchEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 6 9 17l-5-5"/></svg>
          </div>
          <h3>¡Todo al día!</h3>
          <p>Todas tus clientas con retoque próximo ya tienen cita o aún les faltan días.</p>
        </div>`;
    } else {
      retouchEl.innerHTML = `<div class="retouch-list">
        ${dueClients.map((c) => {
          const m = getRetouchMeta(c);
          const design = getDesign(c.favoriteDesignId);
          return `
            <article class="retouch-card ${m.status === "overdue" ? "is-overdue" : ""}">
              <div class="retouch-top">
                ${renderThumbHTML(design, c.name, "thumb-circle")}
                <div class="retouch-body">
                  <div class="retouch-name-row">
                    <button type="button" class="retouch-name" data-action="open-client" data-id="${esc(c.id)}">${esc(c.name)}</button>
                    <span class="badge ${m.cls}">${esc(m.shortText)}</span>
                  </div>
                  <div class="retouch-meta">${esc(c.shape || "Uña")} · ${esc(c.length || "")} · ${esc(m.text)}</div>
                  ${renderSwatchesHTML(c.polishIds, true, 4)}
                </div>
              </div>
              <div class="retouch-actions">
                <a class="btn btn-whatsapp btn-sm" href="${esc(buildWhatsAppUrl(c))}" target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                  WhatsApp
                </a>
                <button class="btn btn-soft btn-sm" type="button" data-action="book-client" data-id="${esc(c.id)}">Agendar</button>
              </div>
            </article>`;
        }).join("")}
      </div>`;
    }
  }

  function renderClientas() {
    document.getElementById("clients-count").textContent =
      `${state.clients.length} ${state.clients.length === 1 ? "clienta" : "clientas"}`;

    const filters = [
      { id: "all", label: "Todas" },
      { id: "due", label: "Les toca pronto" },
      { id: "overdue", label: "Atrasadas" },
      { id: "allergies", label: "Con alergias" }
    ];
    document.getElementById("client-filters").innerHTML = filters.map((f) => `
      <button class="pill ${clientFilter === f.id ? "active" : ""}" type="button" data-cfilter="${f.id}">${f.label}</button>
    `).join("");

    const q = document.getElementById("client-search").value.trim().toLowerCase();
    document.getElementById("client-search-clear").hidden = !q;

    let list = [...state.clients];
    if (clientFilter === "due") {
      list = list.filter((c) => {
        const d = getRetouchMeta(c).diff;
        return d !== null && d <= 7;
      });
    } else if (clientFilter === "overdue") {
      list = list.filter((c) => getRetouchMeta(c).status === "overdue");
    } else if (clientFilter === "allergies") {
      list = list.filter((c) => String(c.allergies || "").trim().length > 0);
    }

    if (q) {
      list = list.filter((c) => {
        const colors = getPolishesByIds(c.polishIds).map((p) => p.name).join(" ");
        const hay = `${c.name} ${c.phone} ${c.shape} ${c.length} ${c.serviceType} ${c.allergies} ${c.notes} ${colors}`.toLowerCase();
        return hay.includes(q);
      });
    }

    list.sort((a, b) => (a.nextRetouch || "9999").localeCompare(b.nextRetouch || "9999"));

    const container = document.getElementById("clients-container");
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
          </div>
          <h3>${q || clientFilter !== "all" ? "Sin resultados" : "Aún no tienes clientas"}</h3>
          <p>${q || clientFilter !== "all" ? "Prueba otra búsqueda o cambia el filtro." : "Anota a tu primera clienta con sus colores y fecha de retoque."}</p>
          <button class="btn btn-primary" type="button" id="empty-add-client">+ Agregar clienta</button>
        </div>`;
      container.querySelector("#empty-add-client").addEventListener("click", () => openClientModal());
    } else {
      container.innerHTML = list.map((c) => {
        const m = getRetouchMeta(c);
        const design = getDesign(c.favoriteDesignId);
        const retouchSpanClass = m.status === "overdue" ? "overdue-text" : (m.status === "soon" ? "soon-text" : "");
        return `
          <button class="client-card" type="button" data-action="open-client" data-id="${esc(c.id)}">
            ${renderThumbHTML(design, c.name, "thumb-circle")}
            <div class="client-card-body">
              <div class="client-card-top">
                <span class="client-name">${esc(c.name)}</span>
                ${c.allergies ? `<span class="badge badge-allergy">Alergia</span>` : ""}
              </div>
              <div class="client-sub">
                ${esc(c.shape || "Uña")} · ${esc(c.length || "Medio")} ·
                <span class="${retouchSpanClass}">${esc(m.text)}</span>
              </div>
              <div class="client-card-footer">
                ${renderSwatchesHTML(c.polishIds, true, 4) || `<span class="swatch-names">Sin colores anotados</span>`}
                <span class="stamp-mini">${Number(c.stamps || 0)}/10 sellos</span>
              </div>
            </div>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>
          </button>`;
      }).join("");
    }

    // Notebook tools section
    const toolsEl = document.getElementById("notebook-tools");
    toolsEl.innerHTML = `
      ${state.hasDemoData ? `
        <button class="notebook-row" type="button" id="tool-clear-demo">
          <div class="notebook-row-left">
            <div class="notebook-icon is-danger">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
            </div>
            <div>
              <span class="notebook-title">Borrar los ejemplos y empezar</span>
              <span class="notebook-desc">Lo que ves ahora son ejemplos para que conozcas la libreta</span>
            </div>
          </div>
          <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
        </button>` : ""}
      <button class="notebook-row" type="button" id="tool-booking-link">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>
          </div>
          <div>
            <span class="notebook-title">Página para tus clientas (Reservar)</span>
            <span class="notebook-desc">Incluye catálogo y cotizador integrado para tus clientas</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="notebook-row" type="button" id="tool-studio">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </div>
          <div>
            <span class="notebook-title">Datos de mi estudio</span>
            <span class="notebook-desc">Nombre, logo, moneda, ciclo de retoque y mensaje de WhatsApp</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="notebook-row" type="button" id="tool-install">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 18h.01"/></svg>
          </div>
          <div>
            <span class="notebook-title">Ponla en tu pantalla</span>
            <span class="notebook-desc">Para abrirla desde tu celular como una app</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="notebook-row" type="button" id="tool-export-csv">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
          </div>
          <div>
            <span class="notebook-title">Exportar para Google Sheets (CSV)</span>
            <span class="notebook-desc">Descarga tus clientas o reservas listas para subir a tu Drive</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="notebook-row" type="button" id="tool-backup">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </div>
          <div>
            <span class="notebook-title">Copiar respaldo</span>
            <span class="notebook-desc">Todo se guarda en este dispositivo, guarda una copia</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="notebook-row" type="button" id="tool-restore">
        <div class="notebook-row-left">
          <div class="notebook-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          </div>
          <div>
            <span class="notebook-title">Cargar respaldo</span>
            <span class="notebook-desc">Si cambiaste de celular o tienes una copia guardada</span>
          </div>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    `;

    const clearBtn = toolsEl.querySelector("#tool-clear-demo");
    if (clearBtn) clearBtn.addEventListener("click", confirmClearDemo);
    toolsEl.querySelector("#tool-booking-link").addEventListener("click", () => {
      const bookingUrl = new URL("./reservar.html", window.location.href).href;
      openModal({
        title: "Link para tus clientas",
        bodyHTML: `
          <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 12px">
            Comparte este enlace en tu Instagram o WhatsApp para que tus clientas elijan diseño, forma, colores, día y hora y te envíen la solicitud lista.
          </p>
          <input class="input" type="text" readonly value="${esc(bookingUrl)}" id="bk-share-input" style="font-size:0.8rem" />
          <p style="font-size:0.74rem;color:var(--text-soft);margin:10px 0 0">
            Tip de demo: si la pruebas desde este mismo dispositivo, la cita también se agrega sola a tu agenda.
          </p>
        `,
        footerHTML: `
          <button class="btn btn-outline" style="flex:1" type="button" id="bk-share-copy">Copiar link</button>
          <a class="btn btn-primary" style="flex:1" href="./reservar.html">Abrir vista clienta</a>
        `,
        onMount: (body, footer) => {
          footer.querySelector("#bk-share-copy").addEventListener("click", async () => {
            try {
              await navigator.clipboard.writeText(bookingUrl);
              toast("Link copiado al portapapeles");
            } catch {
              body.querySelector("#bk-share-input").select();
              document.execCommand("copy");
              toast("Link copiado");
            }
          });
        }
      });
    });
    toolsEl.querySelector("#tool-export-csv").addEventListener("click", openCsvExportModal);
    toolsEl.querySelector("#tool-studio").addEventListener("click", openStudioModal);
    toolsEl.querySelector("#tool-install").addEventListener("click", openInstallModal);
    toolsEl.querySelector("#tool-backup").addEventListener("click", openBackupModal);
    toolsEl.querySelector("#tool-restore").addEventListener("click", openRestoreModal);
  }

  function renderEsmaltes() {
    document.getElementById("polishes-count").textContent =
      `${state.polishes.length} ${state.polishes.length === 1 ? "color" : "colores"}`;

    const filters = [
      { id: "all", label: "Todos" },
      { id: "low", label: "Poco / Agotado" },
      { id: "Gel", label: "Gel" },
      { id: "Semipermanente", label: "Semipermanente" },
      { id: "Tradicional", label: "Tradicional" }
    ];
    document.getElementById("polish-filters").innerHTML = filters.map((f) => `
      <button class="pill ${polishFilter === f.id ? "active" : ""}" type="button" data-pfilter="${f.id}">${f.label}</button>
    `).join("");

    const q = document.getElementById("polish-search").value.trim().toLowerCase();
    document.getElementById("polish-search-clear").hidden = !q;

    let list = [...state.polishes];
    if (polishFilter === "low") {
      list = list.filter((p) => p.stock === "low" || p.stock === "out");
    } else if (polishFilter !== "all") {
      list = list.filter((p) => p.finish === polishFilter);
    }
    if (q) {
      list = list.filter((p) =>
        `${p.name} ${p.brand} ${p.code} ${p.finish} ${p.notes}`.toLowerCase().includes(q)
      );
    }

    const container = document.getElementById("polishes-container");
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="9" y="2" width="6" height="7" rx="1"/><path d="M7 11a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z"/></svg>
          </div>
          <h3>${q || polishFilter !== "all" ? "No hay esmaltes así" : "Tu colección está vacía"}</h3>
          <p>${q || polishFilter !== "all" ? "Prueba otro filtro o búsqueda." : "Agrega tus colores para asignarlos rápido a cada clienta."}</p>
          <button class="btn btn-primary" type="button" id="empty-add-polish">+ Agregar color</button>
        </div>`;
      container.querySelector("#empty-add-polish").addEventListener("click", () => openPolishModal());
      return;
    }

    container.innerHTML = list.map((p) => {
      const uses = state.clients.filter((c) => (c.polishIds || []).includes(p.id)).length;
      const badge = p.stock === "low"
        ? `<span class="polish-badge low">Poco</span>`
        : p.stock === "out"
          ? `<span class="polish-badge out">Agotado</span>`
          : "";
      return `
        <button class="polish-card" type="button" data-action="edit-polish" data-id="${esc(p.id)}">
          <div class="polish-stage">
            ${badge}
            ${renderBottleSVG(p.hex)}
            ${uses ? `<span class="polish-uses" title="${uses} clientas usan este color">${uses}</span>` : ""}
          </div>
          <span class="polish-name">${esc(p.name)}</span>
          <span class="polish-finish">${esc(p.finish || "Gel")}${p.brand ? ` · ${esc(p.brand)}` : ""}</span>
        </button>`;
    }).join("");
  }

  function renderDisenos() {
    document.getElementById("designs-count").textContent =
      `${state.designs.length} ${state.designs.length === 1 ? "diseño" : "diseños"}`;

    const categories = ["Todos", ...new Set(state.designs.map((d) => d.category).filter(Boolean))];
    document.getElementById("design-filters").innerHTML = categories.map((cat) => {
      const id = cat === "Todos" ? "all" : cat;
      return `<button class="pill ${designFilter === id ? "active" : ""}" type="button" data-dfilter="${esc(id)}">${esc(cat)}</button>`;
    }).join("");

    const q = document.getElementById("design-search").value.trim().toLowerCase();
    document.getElementById("design-search-clear").hidden = !q;

    let list = [...state.designs];
    if (designFilter !== "all") {
      list = list.filter((d) => d.category === designFilter);
    }
    if (q) {
      list = list.filter((d) => {
        const colors = getPolishesByIds(d.polishIds).map((p) => p.name).join(" ");
        return `${d.name} ${d.category} ${d.notes} ${colors}`.toLowerCase().includes(q);
      });
    }

    const container = document.getElementById("designs-container");
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
          </div>
          <h3>${q || designFilter !== "all" ? "No encontramos ese diseño" : "Sube tus primeros trabajos"}</h3>
          <p>${q || designFilter !== "all" ? "Prueba otra búsqueda." : "Crea tu catálogo visual para mostrarle ideas a tus clientas."}</p>
          <button class="btn btn-primary" type="button" id="empty-add-design">+ Agregar diseño</button>
        </div>`;
      container.querySelector("#empty-add-design").addEventListener("click", () => openDesignModal());
      return;
    }

    container.innerHTML = list.map((d) => `
      <button class="design-card" type="button" data-action="view-design" data-id="${esc(d.id)}">
        <div class="design-img-wrap">
          <img class="design-img" src="${esc(d.image || "./assets/frances-almendra.jpg")}" alt="${esc(d.name)}" loading="lazy" />
          ${d.category ? `<span class="design-cat-pill">${esc(d.category)}</span>` : ""}
        </div>
        <div class="design-info">
          <h3 class="design-title">${esc(d.name)}</h3>
          <div class="design-meta">${esc(formatMoney(d.price))} · ${esc(d.duration || 60)} min</div>
          ${renderSwatchesHTML(d.polishIds, false, 5)}
        </div>
      </button>
    `).join("");
  }

  function renderAll() {
    renderHeader();
    renderInicio();
    renderClientas();
    renderEsmaltes();
    renderDisenos();
  }

  /* ---------- Modal Helper ---------- */

  const backdrop = document.getElementById("modal-backdrop");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalFooter = document.getElementById("modal-footer");

  function openModal({ title, bodyHTML, footerHTML = "", onMount }) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHTML;
    modalBody.scrollTop = 0;
    modalFooter.innerHTML = footerHTML;
    modalFooter.style.display = footerHTML ? "flex" : "none";
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    if (onMount) onMount(modalBody, modalFooter);
  }

  function closeModal() {
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  function bindPolishPicker(container, initialIds = []) {
    const selected = new Set(initialIds);
    const chips = container.querySelectorAll(".polish-chip");
    chips.forEach((chip) => {
      const id = chip.dataset.pid;
      chip.classList.toggle("selected", selected.has(id));
      chip.addEventListener("click", () => {
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        chip.classList.toggle("selected", selected.has(id));
      });
    });
    return () => Array.from(selected);
  }

  function renderPolishPickerHTML(selectedIds = []) {
    if (!state.polishes.length) {
      return `<p style="font-size:0.8rem;color:var(--text-muted);margin:0;">Aún no tienes esmaltes guardados. Puedes agregarlos en la pestaña <strong>Esmaltes</strong>.</p>`;
    }
    return `<div class="polish-picker">
      ${state.polishes.map((p) => `
        <button type="button" class="polish-chip ${selectedIds.includes(p.id) ? "selected" : ""}" data-pid="${esc(p.id)}">
          <span class="swatch-dot swatch-dot-sm" style="background:${esc(p.hex)}"></span>
          <span>${esc(p.name)}</span>
        </button>`).join("")}
    </div>`;
  }

  /* ---------- Client Detail Modal ---------- */

  function openClientDetail(clientId) {
    const client = getClient(clientId);
    if (!client) return;
    const m = getRetouchMeta(client);
    const design = getDesign(client.favoriteDesignId);
    const stamps = Math.max(0, Math.min(10, Number(client.stamps || 0)));
    const remaining = Math.max(0, 10 - stamps);
    const history = [...(client.history || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    const stampsHTML = Array.from({ length: 10 }, (_, i) => {
      if (i === 9) {
        return `<div class="stamp-slot ${stamps >= 10 ? "filled is-gift" : "is-gift"}"><span>Gratis</span></div>`;
      }
      if (i < stamps) {
        const p = getPolish(client.polishIds?.[i % (client.polishIds?.length || 1)]);
        return `<div class="stamp-slot filled">${renderBottleSVG(p ? p.hex : "#c45371", true)}</div>`;
      }
      return `<div class="stamp-slot"><span>${i + 1}</span></div>`;
    }).join("");

    const loyaltyMsg = remaining === 0
      ? `Hola ${client.name.split(" ")[0]} 🎉 ¡Completaste tus 10 sellos en ${state.studio.name}! Tu próximo manicure es GRATIS 💕`
      : `Hola ${client.name.split(" ")[0]} 💅 Llevas ${stamps} de 10 sellos en ${state.studio.name}. ¡Te faltan ${remaining} para tu manicure gratis!`;

    openModal({
      title: "Ficha de clienta",
      bodyHTML: `
        <div class="detail-hero">
          ${renderThumbHTML(design, client.name, "detail-avatar")}
          <div>
            <h4 class="detail-name">${esc(client.name)}</h4>
            <div class="detail-phone">${client.phone ? esc(client.phone) : "Sin teléfono"} · Ciclo cada ${Number(client.retouchDays || state.studio.defaultRetouchDays)} días</div>
          </div>
        </div>

        <div class="detail-banner ${m.status === "overdue" ? "overdue" : (m.status === "soon" ? "soon" : "ok")}">
          <div>
            <strong>${esc(m.text)}</strong>
            <span>Última visita: ${client.lastVisit ? esc(formatShortDate(client.lastVisit)) : "Sin registrar"}</span>
          </div>
          <button class="btn btn-primary btn-sm" type="button" id="cd-book">Agendar retoque</button>
        </div>

        ${client.allergies ? `
          <div class="allergy-banner">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span>Alergia / cuidado: ${esc(client.allergies)}</span>
          </div>` : ""}

        <div class="detail-grid">
          <div class="info-box">
            <div class="info-box-label">Forma y largo</div>
            <div class="info-box-value">${esc(client.shape || "—")} · ${esc(client.length || "—")}</div>
          </div>
          <div class="info-box">
            <div class="info-box-label">Técnica habitual</div>
            <div class="info-box-value">${esc(client.serviceType || "—")}</div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-section-head">
            <h5 class="detail-section-title">Sus colores</h5>
            <button class="btn btn-soft btn-sm" type="button" id="cd-edit-colors">Editar</button>
          </div>
          ${client.polishIds?.length
            ? `<div class="polish-picker">
                ${getPolishesByIds(client.polishIds).map((p) => `
                  <span class="polish-chip selected" style="cursor:default">
                    <span class="swatch-dot swatch-dot-sm" style="background:${esc(p.hex)}"></span>
                    <span>${esc(p.name)} <small style="opacity:.7">(${esc(p.finish || "Gel")})</small></span>
                  </span>`).join("")}
              </div>`
            : `<p style="font-size:0.8rem;color:var(--text-muted);margin:0;">Sin colores registrados todavía.</p>`}
        </div>

        ${client.notes ? `
          <div class="detail-section">
            <h5 class="detail-section-title" style="margin-bottom:4px">Notas</h5>
            <p style="font-size:0.84rem;color:var(--text-muted);margin:0">${esc(client.notes)}</p>
          </div>` : ""}

        <div class="detail-section">
          <div class="detail-section-head">
            <h5 class="detail-section-title">Tarjeta de puntos (${stamps}/10)</h5>
          </div>
          <div class="stamp-card">
            <div class="stamp-slots">${stampsHTML}</div>
            <div class="stamp-caption">
              ${remaining === 0
                ? "¡Premio desbloqueado! Su próximo servicio es gratis."
                : `Le faltan ${remaining} ${remaining === 1 ? "sello" : "sellos"} para su manicure gratis.`}
            </div>
            <div class="stamp-actions">
              <button class="btn btn-outline btn-sm" type="button" id="cd-stamp-minus">−1</button>
              <button class="btn btn-primary btn-sm" type="button" id="cd-stamp-plus">${stamps >= 10 ? "Reiniciar" : "Poner sello"}</button>
              <a class="btn btn-whatsapp btn-sm" href="${esc(buildWhatsAppUrl(client, loyaltyMsg))}" target="_blank" rel="noopener noreferrer">Mandar puntos</a>
            </div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-section-head">
            <h5 class="detail-section-title">Historial de visitas (${history.length})</h5>
            <button class="btn btn-soft btn-sm" type="button" id="cd-log-visit">+ Registrar visita</button>
          </div>
          ${history.length
            ? `<div class="history-list">
                ${history.map((h) => `
                  <div class="history-item">
                    <div class="history-top">
                      <strong>${esc(h.designName || "Servicio")}</strong>
                      <span>${esc(formatMoney(h.price))}</span>
                    </div>
                    <div class="history-date">${esc(formatShortDate(h.date))}</div>
                    ${renderSwatchesHTML(h.polishIds, true, 4)}
                    ${h.notes ? `<p class="history-notes">${esc(h.notes)}</p>` : ""}
                  </div>`).join("")}
              </div>`
            : `<p style="font-size:0.8rem;color:var(--text-muted);margin:0;">Aún no hay visitas en su historial.</p>`}
        </div>
      `,
      footerHTML: `
        <a class="btn btn-whatsapp" style="flex:1" href="${esc(buildWhatsAppUrl(client))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button class="btn btn-outline" style="flex:1" type="button" id="cd-edit">Editar ficha</button>
      `,
      onMount: (body, footer) => {
        body.querySelector("#cd-book").addEventListener("click", () => {
          openAppointmentModal({ clientId: client.id });
        });
        body.querySelector("#cd-edit-colors").addEventListener("click", () => openClientModal(client.id));
        body.querySelector("#cd-log-visit").addEventListener("click", () => openPastVisitModal(client.id));
        body.querySelector("#cd-stamp-plus").addEventListener("click", () => {
          client.stamps = stamps >= 10 ? 0 : stamps + 1;
          persist();
          renderAll();
          toast(client.stamps === 0 ? "Tarjeta reiniciada" : `Sello agregado (${client.stamps}/10)`);
          openClientDetail(client.id);
        });
        body.querySelector("#cd-stamp-minus").addEventListener("click", () => {
          if (stamps > 0) {
            client.stamps = stamps - 1;
            persist();
            renderAll();
            openClientDetail(client.id);
          }
        });
        footer.querySelector("#cd-edit").addEventListener("click", () => openClientModal(client.id));
      }
    });
  }

  /* ---------- Client Create / Edit Modal ---------- */

  function openClientModal(editId = null) {
    const existing = editId ? getClient(editId) : null;
    const defaultCycle = Number(state.studio.defaultRetouchDays || 21);
    const initialLast = existing?.lastVisit || todayISO();
    const initialNext = existing?.nextRetouch || addDaysISO(initialLast, existing?.retouchDays || defaultCycle);

    openModal({
      title: existing ? "Editar clienta" : "Nueva clienta",
      bodyHTML: `
        <form id="client-form" class="form-grid">
          <div class="field">
            <label for="cf-name">Nombre *</label>
            <input id="cf-name" class="input" type="text" required placeholder="Ej: Valentina Pérez" value="${esc(existing?.name || "")}" />
          </div>
          <div class="form-row">
            <div class="field">
              <label for="cf-phone">WhatsApp / teléfono</label>
              <input id="cf-phone" class="input" type="tel" placeholder="584121234567" value="${esc(existing?.phone || "")}" />
            </div>
            <div class="field">
              <label for="cf-service">Técnica habitual</label>
              <select id="cf-service" class="select">
                ${SERVICE_TYPES.map((s) => `<option value="${esc(s)}" ${existing?.serviceType === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="cf-shape">Forma de uña</label>
              <select id="cf-shape" class="select">
                ${NAIL_SHAPES.map((s) => `<option value="${esc(s)}" ${existing?.shape === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cf-length">Largo</label>
              <select id="cf-length" class="select">
                ${NAIL_LENGTHS.map((l) => `<option value="${esc(l)}" ${existing?.length === l ? "selected" : ""}>${esc(l)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="cf-last">Última cita / visita</label>
              <input id="cf-last" class="input" type="date" value="${esc(initialLast)}" />
            </div>
            <div class="field">
              <label for="cf-cycle">Retoque cada (días)</label>
              <input id="cf-cycle" class="input" type="number" min="7" max="60" value="${esc(existing?.retouchDays || defaultCycle)}" />
            </div>
          </div>
          <div class="field">
            <label for="cf-next">¿Cuándo le toca retoque?</label>
            <input id="cf-next" class="input" type="date" value="${esc(initialNext)}" />
          </div>
          <div class="field">
            <label for="cf-design">Diseño favorito / último</label>
            <select id="cf-design" class="select">
              <option value="">Sin diseño específico</option>
              ${state.designs.map((d) => `<option value="${esc(d.id)}" ${existing?.favoriteDesignId === d.id ? "selected" : ""}>${esc(d.name)} (${esc(formatMoney(d.price))})</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <span class="field-label">Sus colores de esmalte</span>
            <div id="cf-polish-picker">${renderPolishPickerHTML(existing?.polishIds || [])}</div>
          </div>
          <div class="field">
            <label for="cf-allergies">Alergias o sensibilidades</label>
            <input id="cf-allergies" class="input" type="text" placeholder="Ej: Alergia a HEMA, sensible a acetona..." value="${esc(existing?.allergies || "")}" />
          </div>
          <div class="field">
            <label for="cf-notes">Notas</label>
            <textarea id="cf-notes" class="textarea" placeholder="Preferencias, trucos, cuidado de cutícula...">${esc(existing?.notes || "")}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        ${existing ? `<button class="btn btn-danger" type="button" id="cf-delete">Eliminar</button>` : ""}
        <button class="btn btn-primary" style="flex:1" type="submit" form="client-form">${existing ? "Guardar cambios" : "Guardar clienta"}</button>
      `,
      onMount: (body, footer) => {
        const getSelectedPolishes = bindPolishPicker(body.querySelector("#cf-polish-picker"), existing?.polishIds || []);
        const lastInput = body.querySelector("#cf-last");
        const cycleInput = body.querySelector("#cf-cycle");
        const nextInput = body.querySelector("#cf-next");

        const recalcNext = () => {
          if (lastInput.value && cycleInput.value) {
            nextInput.value = addDaysISO(lastInput.value, Number(cycleInput.value));
          }
        };
        lastInput.addEventListener("change", recalcNext);
        cycleInput.addEventListener("input", recalcNext);

        body.querySelector("#client-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = body.querySelector("#cf-name").value.trim();
          if (!name) return;
          const payload = {
            name,
            phone: body.querySelector("#cf-phone").value.trim(),
            serviceType: body.querySelector("#cf-service").value,
            shape: body.querySelector("#cf-shape").value,
            length: body.querySelector("#cf-length").value,
            lastVisit: lastInput.value || todayISO(),
            retouchDays: Number(cycleInput.value || defaultCycle),
            nextRetouch: nextInput.value || addDaysISO(lastInput.value || todayISO(), defaultCycle),
            favoriteDesignId: body.querySelector("#cf-design").value,
            polishIds: getSelectedPolishes(),
            allergies: body.querySelector("#cf-allergies").value.trim(),
            notes: body.querySelector("#cf-notes").value.trim()
          };
          if (existing) {
            Object.assign(existing, payload);
            toast("Clienta actualizada");
          } else {
            state.clients.push({
              id: uid("c"),
              stamps: 0,
              history: [],
              ...payload
            });
            toast("Clienta guardada");
          }
          persist();
          renderAll();
          closeModal();
        });

        const delBtn = footer.querySelector("#cf-delete");
        if (delBtn) {
          delBtn.addEventListener("click", () => {
            confirmAction(
              `¿Eliminar a ${existing.name}?`,
              "Se borrarán su ficha y sus citas pendientes.",
              "Sí, eliminar",
              () => {
                state.clients = state.clients.filter((c) => c.id !== existing.id);
                state.appointments = state.appointments.filter((a) => a.clientId !== existing.id);
                persist();
                renderAll();
                closeModal();
                toast("Clienta eliminada");
              }
            );
          });
        }
      }
    });
  }

  /* ---------- Past Visit Modal ---------- */

  function openPastVisitModal(clientId) {
    const client = getClient(clientId);
    if (!client) return;
    const defaultDesign = getDesign(client.favoriteDesignId);
    openModal({
      title: `Registrar visita · ${client.name.split(" ")[0]}`,
      bodyHTML: `
        <form id="visit-form" class="form-grid">
          <div class="form-row">
            <div class="field">
              <label for="vf-date">Fecha de visita</label>
              <input id="vf-date" class="input" type="date" required value="${todayISO()}" />
            </div>
            <div class="field">
              <label for="vf-price">Precio cobrado</label>
              <input id="vf-price" class="input" type="number" step="0.01" min="0" value="${esc(defaultDesign?.price ?? 25)}" />
            </div>
          </div>
          <div class="field">
            <label for="vf-design">Diseño realizado</label>
            <select id="vf-design" class="select">
              <option value="">Otro / personalizado</option>
              ${state.designs.map((d) => `<option value="${esc(d.id)}" ${defaultDesign?.id === d.id ? "selected" : ""}>${esc(d.name)} (${esc(formatMoney(d.price))})</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="vf-custom-name">Nombre del diseño / servicio</label>
            <input id="vf-custom-name" class="input" type="text" placeholder="Ej: Set almendra nude" value="${esc(defaultDesign?.name || "")}" />
          </div>
          <div class="field">
            <span class="field-label">Colores usados</span>
            <div id="vf-polishes">${renderPolishPickerHTML(client.polishIds || [])}</div>
          </div>
          <div class="field">
            <label for="vf-notes">Notas de la visita</label>
            <textarea id="vf-notes" class="textarea" placeholder="Qué le gustó, si hubo que reparar alguna uña..."></textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" type="button" id="vf-back">Volver</button>
        <button class="btn btn-primary" style="flex:1" type="submit" form="visit-form">Guardar visita</button>
      `,
      onMount: (body, footer) => {
        const getPolishes = bindPolishPicker(body.querySelector("#vf-polishes"), client.polishIds || []);
        const designSelect = body.querySelector("#vf-design");
        const priceInput = body.querySelector("#vf-price");
        const customInput = body.querySelector("#vf-custom-name");

        designSelect.addEventListener("change", () => {
          const d = getDesign(designSelect.value);
          if (d) {
            priceInput.value = d.price;
            customInput.value = d.name;
          }
        });

        footer.querySelector("#vf-back").addEventListener("click", () => openClientDetail(client.id));

        body.querySelector("#visit-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const date = body.querySelector("#vf-date").value || todayISO();
          const price = Number(priceInput.value || 0);
          const designId = designSelect.value;
          const designName = customInput.value.trim() || (getDesign(designId)?.name || "Servicio de uñas");
          const polishIds = getPolishes();
          const notes = body.querySelector("#vf-notes").value.trim();

          client.history = client.history || [];
          client.history.unshift({
            id: uid("h"),
            date,
            designId,
            designName,
            polishIds,
            price,
            notes
          });
          if (!client.lastVisit || date >= client.lastVisit) {
            client.lastVisit = date;
            client.nextRetouch = addDaysISO(date, Number(client.retouchDays || state.studio.defaultRetouchDays || 21));
            if (polishIds.length) client.polishIds = polishIds;
            if (designId) client.favoriteDesignId = designId;
          }
          client.stamps = Math.min(10, Number(client.stamps || 0) + 1);
          state.appointments.push({
            id: uid("a"),
            clientId: client.id,
            date,
            time: "12:00",
            designId,
            designName,
            polishIds,
            price,
            status: "completed",
            notes
          });
          persist();
          renderAll();
          toast("Visita guardada y retoque actualizado");
          openClientDetail(client.id);
        });
      }
    });
  }

  /* ---------- Appointment Create / Edit Modal ---------- */

  function openAppointmentModal({ appointmentId = null, clientId = null, designId = null, quote = null } = {}) {
    const existing = appointmentId ? state.appointments.find((a) => a.id === appointmentId) : null;
    const preClient = existing ? getClient(existing.clientId) : (clientId ? getClient(clientId) : state.clients[0] || null);
    const preDesign = quote
      ? null
      : (existing
        ? getDesign(existing.designId)
        : (designId ? getDesign(designId) : (preClient ? getDesign(preClient.favoriteDesignId) : null)));
    const initialPolishes = quote
      ? []
      : (existing?.polishIds?.length
        ? existing.polishIds
        : (preDesign?.polishIds?.length ? preDesign.polishIds : (preClient?.polishIds || [])));
    const initialPrice = existing?.price ?? quote?.price ?? preDesign?.price ?? 25;
    const initialName = existing?.designName || quote?.designName || preDesign?.name || "";
    const initialNotes = existing?.notes || (quote?.summary ? `Cotización: ${quote.summary}` : "");

    openModal({
      title: existing ? "Cambiar cita" : "Nueva cita",
      bodyHTML: `
        <form id="appt-form" class="form-grid">
          <div class="field">
            <label for="af-client">Clienta *</label>
            ${state.clients.length ? `
              <select id="af-client" class="select" required>
                ${state.clients.map((c) => `<option value="${esc(c.id)}" ${preClient?.id === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
                <option value="__new__">+ Registrar clienta nueva...</option>
              </select>` : `
              <input id="af-new-name" class="input" type="text" required placeholder="Nombre de la clienta" />
            `}
            <div id="af-new-client-wrap" style="margin-top:8px" hidden>
              <input id="af-new-inline" class="input" type="text" placeholder="Nombre de la nueva clienta" />
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="af-date">Fecha *</label>
              <input id="af-date" class="input" type="date" required value="${esc(existing?.date || todayISO())}" />
            </div>
            <div class="field">
              <label for="af-time">Hora *</label>
              <input id="af-time" class="input" type="time" required value="${esc(existing?.time || "10:00")}" />
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="af-design">Diseño del catálogo</label>
              <select id="af-design" class="select">
                <option value="">Personalizado</option>
                ${state.designs.map((d) => `<option value="${esc(d.id)}" ${preDesign?.id === d.id ? "selected" : ""}>${esc(d.name)} (${esc(formatMoney(d.price))})</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="af-price">Precio</label>
              <input id="af-price" class="input" type="number" step="0.01" min="0" value="${esc(initialPrice)}" />
            </div>
          </div>

          <div class="field">
            <label for="af-dname">Descripción / servicio</label>
            <input id="af-dname" class="input" type="text" placeholder="Ej: Retoque francés almendra" value="${esc(initialName)}" />
          </div>

          <div class="field">
            <span class="field-label">Colores a usar</span>
            <div id="af-polishes">${renderPolishPickerHTML(initialPolishes)}</div>
          </div>

          <div class="field">
            <label for="af-notes">Notas</label>
            <textarea id="af-notes" class="textarea" placeholder="Ej: Traer uña rota, base sin HEMA...">${esc(initialNotes)}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        ${existing ? `<button class="btn btn-danger" type="button" id="af-delete">Cancelar cita</button>` : ""}
        <button class="btn btn-primary" style="flex:1" type="submit" form="appt-form">${existing ? "Guardar cambio" : "Agendar cita"}</button>
      `,
      onMount: (body, footer) => {
        let getPolishes = bindPolishPicker(body.querySelector("#af-polishes"), initialPolishes);
        const clientSel = body.querySelector("#af-client");
        const inlineWrap = body.querySelector("#af-new-client-wrap");
        const designSel = body.querySelector("#af-design");
        const priceInput = body.querySelector("#af-price");
        const dnameInput = body.querySelector("#af-dname");

        if (clientSel) {
          clientSel.addEventListener("change", () => {
            inlineWrap.hidden = clientSel.value !== "__new__";
            if (clientSel.value !== "__new__") {
              const c = getClient(clientSel.value);
              if (c && !existing) {
                const fav = getDesign(c.favoriteDesignId);
                if (fav) {
                  designSel.value = fav.id;
                  priceInput.value = fav.price;
                  dnameInput.value = fav.name;
                }
                body.querySelector("#af-polishes").innerHTML = renderPolishPickerHTML(c.polishIds || []);
                getPolishes = bindPolishPicker(body.querySelector("#af-polishes"), c.polishIds || []);
              }
            }
          });
        }

        designSel.addEventListener("change", () => {
          const d = getDesign(designSel.value);
          if (d) {
            priceInput.value = d.price;
            dnameInput.value = d.name;
            body.querySelector("#af-polishes").innerHTML = renderPolishPickerHTML(d.polishIds || []);
            getPolishes = bindPolishPicker(body.querySelector("#af-polishes"), d.polishIds || []);
          }
        });

        body.querySelector("#appt-form").addEventListener("submit", (e) => {
          e.preventDefault();
          let targetClientId = clientSel ? clientSel.value : "__new__";
          if (targetClientId === "__new__") {
            const newName = (body.querySelector("#af-new-inline")?.value || body.querySelector("#af-new-name")?.value || "").trim();
            if (!newName) {
              toast("Escribe el nombre de la clienta");
              return;
            }
            const newClient = {
              id: uid("c"),
              name: newName,
              phone: "",
              shape: "Almendra",
              length: "Medio",
              serviceType: "Semipermanente",
              retouchDays: Number(state.studio.defaultRetouchDays || 21),
              lastVisit: todayISO(),
              nextRetouch: addDaysISO(todayISO(), Number(state.studio.defaultRetouchDays || 21)),
              allergies: "",
              polishIds: getPolishes(),
              favoriteDesignId: designSel.value,
              stamps: 0,
              notes: "",
              history: []
            };
            state.clients.push(newClient);
            targetClientId = newClient.id;
          }

          const payload = {
            clientId: targetClientId,
            date: body.querySelector("#af-date").value || todayISO(),
            time: body.querySelector("#af-time").value || "10:00",
            designId: designSel.value,
            designName: dnameInput.value.trim() || (getDesign(designSel.value)?.name || "Servicio de uñas"),
            price: Number(priceInput.value || 0),
            polishIds: getPolishes(),
            notes: body.querySelector("#af-notes").value.trim(),
            status: "scheduled"
          };

          if (existing) {
            Object.assign(existing, payload);
            toast("Cita actualizada");
          } else {
            state.appointments.push({ id: uid("a"), ...payload });
            toast("Cita agendada");
          }
          persist();
          renderAll();
          closeModal();
        });

        const delBtn = footer.querySelector("#af-delete");
        if (delBtn) {
          delBtn.addEventListener("click", () => {
            state.appointments = state.appointments.filter((a) => a.id !== existing.id);
            persist();
            renderAll();
            closeModal();
            toast("Cita cancelada");
          });
        }
      }
    });
  }

  function completeAppointment(apptId) {
    const appt = state.appointments.find((a) => a.id === apptId);
    if (!appt) return;
    appt.status = "completed";

    const client = getClient(appt.clientId);
    if (client) {
      const visitDate = todayISO();
      const cycle = Number(client.retouchDays || state.studio.defaultRetouchDays || 21);
      client.lastVisit = visitDate;
      client.nextRetouch = addDaysISO(visitDate, cycle);
      if (appt.polishIds?.length) client.polishIds = [...appt.polishIds];
      if (appt.designId) client.favoriteDesignId = appt.designId;
      client.stamps = Math.min(10, Number(client.stamps || 0) + 1);
      client.history = client.history || [];
      client.history.unshift({
        id: uid("h"),
        date: visitDate,
        designId: appt.designId,
        designName: appt.designName,
        polishIds: appt.polishIds || [],
        price: appt.price,
        notes: appt.notes || ""
      });
    }

    persist();
    renderAll();

    if (client) {
      openModal({
        title: "¡Cita completada!",
        bodyHTML: `
          <div style="text-align:center;padding:8px 0">
            <p style="margin:0 0 8px;font-size:0.96rem;"><strong>${esc(client.name)}</strong> ya vino hoy.</p>
            <p style="margin:0 0 12px;font-size:0.86rem;color:var(--text-muted)">
              Actualizamos sus colores, le sumamos 1 sello (${client.stamps}/10) y su próximo retoque queda para el <strong>${esc(formatShortDate(client.nextRetouch))}</strong>.
            </p>
          </div>
        `,
        footerHTML: `
          <button class="btn btn-outline" style="flex:1" type="button" id="done-close">Listo</button>
          <button class="btn btn-primary" style="flex:1" type="button" id="done-next">Agendar retoque</button>
        `,
        onMount: (_, footer) => {
          footer.querySelector("#done-close").addEventListener("click", closeModal);
          footer.querySelector("#done-next").addEventListener("click", () => {
            openAppointmentModal({ clientId: client.id });
            const dateEl = document.getElementById("af-date");
            if (dateEl && client.nextRetouch) dateEl.value = client.nextRetouch;
          });
        }
      });
    } else {
      toast("Cita marcada como realizada");
    }
  }

  /* ---------- Polish Create / Edit Modal ---------- */

  function openPolishModal(editId = null) {
    const existing = editId ? getPolish(editId) : null;
    const initHex = existing?.hex || "#d86484";
    const users = existing
      ? state.clients.filter((c) => (c.polishIds || []).includes(existing.id))
      : [];

    openModal({
      title: existing ? "Editar esmalte" : "Nuevo esmalte",
      bodyHTML: `
        <form id="polish-form" class="form-grid">
          <div class="bottle-preview-box">
            <div id="pf-bottle-preview">${renderBottleSVG(initHex)}</div>
            <div>
              <strong id="pf-preview-name" style="display:block;font-size:1.05rem">${esc(existing?.name || "Tu nuevo color")}</strong>
              <span id="pf-preview-sub" style="font-size:0.78rem;color:var(--text-muted)">${esc(existing?.finish || "Gel")}</span>
            </div>
          </div>

          <div class="field">
            <label>Color</label>
            <div class="color-input-row">
              <input id="pf-color" class="color-native" type="color" value="${esc(initHex)}" />
              <input id="pf-hex" class="input" type="text" value="${esc(initHex)}" maxlength="7" />
            </div>
            <div class="color-palette-grid">
              ${PRESET_SWATCHES.map((hex) => `
                <button type="button" class="palette-swatch ${hex.toLowerCase() === initHex.toLowerCase() ? "selected" : ""}" style="background:${hex}" data-swatch="${hex}" aria-label="Color ${hex}"></button>
              `).join("")}
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="pf-name">Nombre *</label>
              <input id="pf-name" class="input" type="text" required placeholder="Ej: Rosa palo" value="${esc(existing?.name || "")}" />
            </div>
            <div class="field">
              <label for="pf-finish">Tipo / acabado</label>
              <select id="pf-finish" class="select">
                ${POLISH_FINISHES.map((f) => `<option value="${esc(f)}" ${existing?.finish === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="pf-brand">Marca</label>
              <input id="pf-brand" class="input" type="text" placeholder="Ej: OPI, Masglo..." value="${esc(existing?.brand || "")}" />
            </div>
            <div class="field">
              <label for="pf-code">Número / código</label>
              <input id="pf-code" class="input" type="text" placeholder="Ej: 042" value="${esc(existing?.code || "")}" />
            </div>
          </div>

          <div class="field">
            <label for="pf-stock">¿Cómo está de cantidad?</label>
            <select id="pf-stock" class="select">
              <option value="ok" ${existing?.stock === "ok" || !existing ? "selected" : ""}>Disponible</option>
              <option value="low" ${existing?.stock === "low" ? "selected" : ""}>Queda poco (reponer pronto)</option>
              <option value="out" ${existing?.stock === "out" ? "selected" : ""}>Agotado</option>
            </select>
          </div>

          <div class="field">
            <label for="pf-notes">Notas</label>
            <input id="pf-notes" class="input" type="text" placeholder="Ej: Necesita 2 capas finas" value="${esc(existing?.notes || "")}" />
          </div>

          ${users.length ? `
            <div class="field">
              <span class="field-label">Clientas que usan este color (${users.length})</span>
              <div class="polish-picker">
                ${users.map((c) => `<button type="button" class="polish-chip" data-jump-client="${esc(c.id)}">${esc(c.name)}</button>`).join("")}
              </div>
            </div>` : ""}
        </form>
      `,
      footerHTML: `
        ${existing ? `<button class="btn btn-danger" type="button" id="pf-delete">Eliminar</button>` : ""}
        <button class="btn btn-primary" style="flex:1" type="submit" form="polish-form">${existing ? "Guardar cambios" : "Guardar color"}</button>
      `,
      onMount: (body, footer) => {
        const colorEl = body.querySelector("#pf-color");
        const hexEl = body.querySelector("#pf-hex");
        const nameEl = body.querySelector("#pf-name");
        const finishEl = body.querySelector("#pf-finish");
        const previewBottle = body.querySelector("#pf-bottle-preview");
        const previewName = body.querySelector("#pf-preview-name");
        const previewSub = body.querySelector("#pf-preview-sub");

        const syncColor = (hex) => {
          if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
          colorEl.value = hex;
          hexEl.value = hex;
          previewBottle.innerHTML = renderBottleSVG(hex);
          body.querySelectorAll(".palette-swatch").forEach((sw) => {
            sw.classList.toggle("selected", sw.dataset.swatch.toLowerCase() === hex.toLowerCase());
          });
        };

        colorEl.addEventListener("input", () => syncColor(colorEl.value));
        hexEl.addEventListener("input", () => syncColor(hexEl.value));
        body.querySelectorAll(".palette-swatch").forEach((sw) => {
          sw.addEventListener("click", () => syncColor(sw.dataset.swatch));
        });
        nameEl.addEventListener("input", () => {
          previewName.textContent = nameEl.value.trim() || "Tu nuevo color";
        });
        finishEl.addEventListener("change", () => {
          previewSub.textContent = finishEl.value;
        });

        body.querySelectorAll("[data-jump-client]").forEach((btn) => {
          btn.addEventListener("click", () => openClientDetail(btn.dataset.jumpClient));
        });

        body.querySelector("#polish-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = nameEl.value.trim();
          if (!name) return;
          const payload = {
            name,
            hex: colorEl.value,
            finish: finishEl.value,
            brand: body.querySelector("#pf-brand").value.trim(),
            code: body.querySelector("#pf-code").value.trim(),
            stock: body.querySelector("#pf-stock").value,
            notes: body.querySelector("#pf-notes").value.trim()
          };
          if (existing) {
            Object.assign(existing, payload);
            toast("Esmalte actualizado");
          } else {
            state.polishes.push({ id: uid("p"), ...payload });
            toast("Color agregado");
          }
          persist();
          renderAll();
          closeModal();
        });

        const delBtn = footer.querySelector("#pf-delete");
        if (delBtn) {
          delBtn.addEventListener("click", () => {
            confirmAction(
              `¿Eliminar ${existing.name}?`,
              "Se quitará de tu inventario de esmaltes.",
              "Sí, eliminar",
              () => {
                state.polishes = state.polishes.filter((p) => p.id !== existing.id);
                state.clients.forEach((c) => {
                  c.polishIds = (c.polishIds || []).filter((id) => id !== existing.id);
                });
                state.designs.forEach((d) => {
                  d.polishIds = (d.polishIds || []).filter((id) => id !== existing.id);
                });
                persist();
                renderAll();
                closeModal();
                toast("Esmalte eliminado");
              }
            );
          });
        }
      }
    });
  }

  /* ---------- Design View / Create / Edit Modals ---------- */

  function openDesignView(designId) {
    const d = getDesign(designId);
    if (!d) return;
    openModal({
      title: d.name,
      bodyHTML: `
        <img class="design-hero-img" src="${esc(d.image || "./assets/frances-almendra.jpg")}" alt="${esc(d.name)}" />
        <div class="detail-grid">
          <div class="info-box">
            <div class="info-box-label">Precio</div>
            <div class="info-box-value">${esc(formatMoney(d.price))}</div>
          </div>
          <div class="info-box">
            <div class="info-box-label">Duración</div>
            <div class="info-box-value">${esc(d.duration || 60)} min</div>
          </div>
        </div>
        ${d.category ? `<span class="badge badge-accent" style="margin-bottom:10px">${esc(d.category)}</span>` : ""}
        ${d.polishIds?.length ? `
          <div class="detail-section">
            <h5 class="detail-section-title" style="margin-bottom:7px">Colores usados</h5>
            <div class="polish-picker">
              ${getPolishesByIds(d.polishIds).map((p) => `
                <span class="polish-chip selected" style="cursor:default">
                  <span class="swatch-dot swatch-dot-sm" style="background:${esc(p.hex)}"></span>
                  <span>${esc(p.name)}</span>
                </span>`).join("")}
            </div>
          </div>` : ""}
        ${d.notes ? `<p style="font-size:0.86rem;color:var(--text-muted);margin:12px 0 0">${esc(d.notes)}</p>` : ""}
      `,
      footerHTML: `
        <button class="btn btn-outline" style="flex:1" type="button" id="dv-edit">Editar</button>
        <button class="btn btn-primary" style="flex:1" type="button" id="dv-book">Agendar este</button>
      `,
      onMount: (_, footer) => {
        footer.querySelector("#dv-edit").addEventListener("click", () => openDesignModal(d.id));
        footer.querySelector("#dv-book").addEventListener("click", () => openAppointmentModal({ designId: d.id }));
      }
    });
  }

  function openDesignModal(editId = null) {
    const existing = editId ? getDesign(editId) : null;
    let currentImage = existing?.image || PRESET_DESIGN_IMAGES[0];

    openModal({
      title: existing ? "Editar diseño" : "Nuevo diseño",
      bodyHTML: `
        <form id="design-form" class="form-grid">
          <div class="field">
            <span class="field-label">Foto del trabajo</span>
            <div class="image-upload-box">
              <img id="df-preview" class="image-preview-sm" src="${esc(currentImage)}" alt="Vista previa" />
              <div style="flex:1">
                <label class="btn btn-soft btn-sm" for="df-file" style="cursor:pointer;display:inline-flex;margin-bottom:4px">Subir foto del celular</label>
                <input id="df-file" type="file" accept="image/*" hidden />
                <div style="font-size:0.72rem;color:var(--text-soft)">O elige una foto de ejemplo abajo</div>
              </div>
            </div>
            <div class="preset-thumbs">
              ${PRESET_DESIGN_IMAGES.map((src) => `
                <button type="button" class="preset-thumb ${src === currentImage ? "selected" : ""}" data-preset="${src}">
                  <img src="${src}" alt="Ejemplo" />
                </button>`).join("")}
            </div>
          </div>

          <div class="field">
            <label for="df-name">Nombre del diseño *</label>
            <input id="df-name" class="input" type="text" required placeholder="Ej: Francés micro rosa" value="${esc(existing?.name || "")}" />
          </div>

          <div class="form-row">
            <div class="field">
              <label for="df-price">Precio</label>
              <input id="df-price" class="input" type="number" step="0.01" min="0" value="${esc(existing?.price ?? 25)}" />
            </div>
            <div class="field">
              <label for="df-duration">Duración (min)</label>
              <input id="df-duration" class="input" type="number" min="15" step="5" value="${esc(existing?.duration ?? 60)}" />
            </div>
          </div>

          <div class="field">
            <label for="df-category">Categoría / estilo</label>
            <input id="df-category" class="input" type="text" placeholder="Ej: Clásico, Minimal, Novia, Tendencia..." value="${esc(existing?.category || "")}" />
          </div>

          <div class="field">
            <span class="field-label">Colores usados en este diseño</span>
            <div id="df-polishes">${renderPolishPickerHTML(existing?.polishIds || [])}</div>
          </div>

          <div class="field">
            <label for="df-notes">Notas</label>
            <textarea id="df-notes" class="textarea" placeholder="Detalles técnicos, pincel, glitter...">${esc(existing?.notes || "")}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        ${existing ? `<button class="btn btn-danger" type="button" id="df-delete">Eliminar</button>` : ""}
        <button class="btn btn-primary" style="flex:1" type="submit" form="design-form">${existing ? "Guardar cambios" : "Guardar diseño"}</button>
      `,
      onMount: (body, footer) => {
        const getPolishes = bindPolishPicker(body.querySelector("#df-polishes"), existing?.polishIds || []);
        const preview = body.querySelector("#df-preview");

        body.querySelectorAll(".preset-thumb").forEach((btn) => {
          btn.addEventListener("click", () => {
            currentImage = btn.dataset.preset;
            preview.src = currentImage;
            body.querySelectorAll(".preset-thumb").forEach((b) => b.classList.toggle("selected", b === btn));
          });
        });

        body.querySelector("#df-file").addEventListener("change", async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            currentImage = await compressImageFile(file, 600, 0.78);
            preview.src = currentImage;
            body.querySelectorAll(".preset-thumb").forEach((b) => b.classList.remove("selected"));
            toast("Foto cargada");
          } catch {
            toast("No se pudo cargar la foto");
          }
        });

        body.querySelector("#design-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = body.querySelector("#df-name").value.trim();
          if (!name) return;
          const payload = {
            name,
            price: Number(body.querySelector("#df-price").value || 0),
            duration: Number(body.querySelector("#df-duration").value || 60),
            category: body.querySelector("#df-category").value.trim(),
            image: currentImage,
            polishIds: getPolishes(),
            notes: body.querySelector("#df-notes").value.trim()
          };
          if (existing) {
            Object.assign(existing, payload);
            toast("Diseño actualizado");
          } else {
            state.designs.push({ id: uid("d"), ...payload });
            toast("Diseño guardado");
          }
          persist();
          renderAll();
          closeModal();
        });

        const delBtn = footer.querySelector("#df-delete");
        if (delBtn) {
          delBtn.addEventListener("click", () => {
            confirmAction(
              `¿Eliminar "${existing.name}"?`,
              "Se quitará de tu galería de diseños.",
              "Sí, eliminar",
              () => {
                state.designs = state.designs.filter((d) => d.id !== existing.id);
                persist();
                renderAll();
                closeModal();
                toast("Diseño eliminado");
              }
            );
          });
        }
      }
    });
  }

  /* ---------- Studio Settings, Backup, Restore & Install ---------- */

  function openStudioModal() {
    let avatarData = state.studio.avatar || "./assets/studio-avatar.jpg";
    openModal({
      title: "Datos de mi estudio",
      bodyHTML: `
        <form id="studio-form" class="form-grid">
          <div class="image-upload-box">
            <img id="sf-avatar-prev" class="detail-avatar" src="${esc(avatarData)}" alt="Avatar" />
            <div>
              <label class="btn btn-soft btn-sm" for="sf-avatar-file" style="cursor:pointer;display:inline-flex;margin-bottom:4px">Cambiar foto o logo</label>
              <input id="sf-avatar-file" type="file" accept="image/*" hidden />
              <div style="font-size:0.72rem;color:var(--text-soft)">Aparecerá arriba en tu libreta</div>
            </div>
          </div>
          <div class="field">
            <label for="sf-name">Nombre de tu estudio o marca</label>
            <input id="sf-name" class="input" type="text" required value="${esc(state.studio.name || "")}" />
          </div>
          <div class="field">
            <label for="sf-sub">Subtítulo</label>
            <input id="sf-sub" class="input" type="text" value="${esc(state.studio.subtitle || "Tu libreta de clientas")}" />
          </div>
          <div class="form-row">
            <div class="field">
              <label for="sf-currency">Moneda</label>
              <select id="sf-currency" class="select">
                <option value="$" ${state.studio.currency === "$" ? "selected" : ""}>$ (USD / COP / MXN)</option>
                <option value="Bs." ${state.studio.currency === "Bs." ? "selected" : ""}>Bs. (Bolívares)</option>
                <option value="€" ${state.studio.currency === "€" ? "selected" : ""}>€ (Euros)</option>
                <option value="S/" ${state.studio.currency === "S/" ? "selected" : ""}>S/ (Soles)</option>
              </select>
            </div>
            <div class="field">
              <label for="sf-days">Retoque por defecto (días)</label>
              <input id="sf-days" class="input" type="number" min="7" max="60" value="${esc(state.studio.defaultRetouchDays || 21)}" />
            </div>
          </div>
          <div class="field">
            <label for="sf-wa">Mensaje de recordatorio por WhatsApp</label>
            <textarea id="sf-wa" class="textarea" style="min-height:92px">${esc(state.studio.whatsappTemplate || "")}</textarea>
            <span style="font-size:0.72rem;color:var(--text-soft)">Variables: {nombre}, {estudio}, {colores}, {fecha}</span>
          </div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" type="button" id="sf-backup">Respaldo</button>
        <button class="btn btn-primary" style="flex:1" type="submit" form="studio-form">Guardar ajustes</button>
      `,
      onMount: (body, footer) => {
        body.querySelector("#sf-avatar-file").addEventListener("change", async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            avatarData = await compressImageFile(file, 320, 0.82);
            body.querySelector("#sf-avatar-prev").src = avatarData;
          } catch {
            toast("No se pudo cargar la foto");
          }
        });
        footer.querySelector("#sf-backup").addEventListener("click", openBackupModal);
        body.querySelector("#studio-form").addEventListener("submit", (e) => {
          e.preventDefault();
          state.studio.name = body.querySelector("#sf-name").value.trim() || "Vicky Nails";
          state.studio.subtitle = body.querySelector("#sf-sub").value.trim() || "Tu libreta de clientas";
          state.studio.currency = body.querySelector("#sf-currency").value;
          state.studio.defaultRetouchDays = Number(body.querySelector("#sf-days").value || 21);
          state.studio.whatsappTemplate = body.querySelector("#sf-wa").value.trim();
          state.studio.avatar = avatarData;
          persist();
          renderAll();
          closeModal();
          toast("Ajustes guardados");
        });
      }
    });
  }

  function csvCell(val) {
    const s = String(val ?? "");
    return `"${s.replace(/"/g, '""')}"`;
  }

  function downloadTextFile(filename, content, mime = "text/csv;charset=utf-8;") {
    const blob = new Blob(["\uFEFF" + content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function openCsvExportModal() {
    openModal({
      title: "Exportar para Google Sheets",
      bodyHTML: `
        <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 12px">
          Descarga tus tablas en formato <strong>CSV</strong> listas para importar a tu hoja de Google Drive (<em>Archivo → Importar → Subir</em>).
        </p>
        <p style="font-size:0.76rem;color:var(--text-soft);margin:0">
          Las columnas coinciden exactamente con las pestañas <strong>Clientas</strong> y <strong>Reservas</strong> (sin columna de contraseñas).
        </p>
      `,
      footerHTML: `
        <button class="btn btn-outline" style="flex:1" type="button" id="csv-dl-reservas">Reservas (.csv)</button>
        <button class="btn btn-primary" style="flex:1" type="button" id="csv-dl-clientas">Clientas (.csv)</button>
      `,
      onMount: (_, footer) => {
        footer.querySelector("#csv-dl-clientas").addEventListener("click", () => {
          const header = ["ID", "Nombre", "Apellido", "Teléfono", "Forma", "Largo", "Alergias", "Colores favoritos", "Sellos", "Fecha registro", "Notas"];
          const rows = state.clients.map((c) => {
            const split = splitFullName(c.name);
            const colors = getPolishesByIds(c.polishIds).map((p) => p.name).join(" · ");
            return [
              c.id,
              c.firstName || split.firstName,
              c.lastName || split.lastName,
              c.phone || "",
              c.shape || "",
              c.length || "",
              c.allergies || "",
              colors,
              Number(c.stamps || 0),
              c.registeredAt || todayISO(),
              c.notes || ""
            ].map(csvCell).join(",");
          });
          downloadTextFile(`clientas-vicky-nails-${todayISO()}.csv`, [header.map(csvCell).join(","), ...rows].join("\n"));
          toast("CSV de clientas descargado");
        });
        footer.querySelector("#csv-dl-reservas").addEventListener("click", () => {
          const header = ["ID", "Fecha", "Hora", "Clienta", "Teléfono", "Estilo / Diseño", "Precio o rango", "Forma y largo", "Notas", "Estado"];
          const rows = state.appointments.map((a) => {
            const c = getClient(a.clientId);
            return [
              a.id,
              a.date || "",
              a.time || "",
              c ? c.name : "",
              c ? (c.phone || "") : "",
              a.designName || "",
              formatMoney(a.price),
              c ? `${c.shape || ""} · ${c.length || ""}` : "",
              a.notes || "",
              a.status === "completed" ? "Realizada" : "Agendada"
            ].map(csvCell).join(",");
          });
          downloadTextFile(`reservas-vicky-nails-${todayISO()}.csv`, [header.map(csvCell).join(","), ...rows].join("\n"));
          toast("CSV de reservas descargado");
        });
      }
    });
  }

  function openBackupModal() {
    const json = JSON.stringify(state, null, 2);
    openModal({
      title: "Copiar respaldo",
      bodyHTML: `
        <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">
          Tus datos se guardan en este navegador. Copia el texto o descarga el archivo para tenerlo seguro si cambias de celular.
        </p>
        <textarea class="textarea" readonly style="min-height:150px;font-family:monospace;font-size:0.72rem" id="bk-text">${esc(json)}</textarea>
      `,
      footerHTML: `
        <button class="btn btn-outline" style="flex:1" type="button" id="bk-download">Descargar .json</button>
        <button class="btn btn-primary" style="flex:1" type="button" id="bk-copy">Copiar texto</button>
      `,
      onMount: (body, footer) => {
        footer.querySelector("#bk-copy").addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(json);
            toast("Respaldo copiado al portapapeles");
          } catch {
            body.querySelector("#bk-text").select();
            document.execCommand("copy");
            toast("Respaldo copiado");
          }
        });
        footer.querySelector("#bk-download").addEventListener("click", () => {
          const blob = new Blob([json], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `respaldo-libreta-${todayISO()}.json`;
          a.click();
          URL.revokeObjectURL(url);
          toast("Archivo descargado");
        });
      }
    });
  }

  function applyImportedState(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.clients)) {
        toast("El respaldo no tiene el formato correcto");
        return false;
      }
      state = {
        ...createEmptyState(),
        ...parsed,
        studio: { ...createEmptyState().studio, ...(parsed.studio || {}) },
        clients: Array.isArray(parsed.clients) ? parsed.clients : [],
        polishes: Array.isArray(parsed.polishes) ? parsed.polishes : [],
        designs: Array.isArray(parsed.designs) ? parsed.designs : [],
        appointments: Array.isArray(parsed.appointments) ? parsed.appointments : []
      };
      persist();
      renderAll();
      closeModal();
      toast("Respaldo restaurado correctamente");
      return true;
    } catch {
      toast("No se pudo leer el respaldo JSON");
      return false;
    }
  }

  function openRestoreModal() {
    openModal({
      title: "Cargar respaldo",
      bodyHTML: `
        <p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 10px">
          Pega aquí tu respaldo o selecciona el archivo <strong>.json</strong> que descargaste.
        </p>
        <textarea id="rs-text" class="textarea" style="min-height:130px;font-family:monospace;font-size:0.72rem" placeholder="Pega aquí el texto del respaldo..."></textarea>
        <div style="margin-top:10px">
          <button class="btn btn-soft btn-sm" type="button" id="rs-file-btn">Elegir archivo .json</button>
        </div>
      `,
      footerHTML: `
        <button class="btn btn-outline" type="button" id="rs-cancel">Cancelar</button>
        <button class="btn btn-primary" style="flex:1" type="button" id="rs-apply">Restaurar datos</button>
      `,
      onMount: (body, footer) => {
        footer.querySelector("#rs-cancel").addEventListener("click", closeModal);
        body.querySelector("#rs-file-btn").addEventListener("click", () => {
          document.getElementById("backup-file-input").click();
        });
        footer.querySelector("#rs-apply").addEventListener("click", () => {
          const val = body.querySelector("#rs-text").value.trim();
          if (!val) {
            toast("Pega el texto o elige un archivo .json");
            return;
          }
          applyImportedState(val);
        });
      }
    });
  }

  function openInstallModal() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice.outcome === "accepted") toast("¡App agregada a tu pantalla!");
        deferredInstallPrompt = null;
      });
      return;
    }
    openModal({
      title: "Ponla en tu pantalla",
      bodyHTML: `
        <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 8px">
          Así puedes abrir tu libreta desde el celular como si fuera una app:
        </p>
        <div class="install-steps">
          <div class="install-step">
            <span class="step-num">1</span>
            <div><strong>En iPhone (Safari):</strong> toca el botón <em>Compartir</em> y luego elige <em>Agregar a pantalla de inicio</em>.</div>
          </div>
          <div class="install-step">
            <span class="step-num">2</span>
            <div><strong>En Android (Chrome):</strong> toca el menú <em>⋮</em> arriba a la derecha y elige <em>Agregar a pantalla principal</em> o <em>Instalar app</em>.</div>
          </div>
          <div class="install-step">
            <span class="step-num">3</span>
            <div><strong>Tip:</strong> funciona incluso sin internet después de abrirla la primera vez.</div>
          </div>
        </div>
      `,
      footerHTML: `<button class="btn btn-primary btn-full" type="button" id="inst-ok">Entendido</button>`,
      onMount: (_, footer) => {
        footer.querySelector("#inst-ok").addEventListener("click", closeModal);
      }
    });
  }

  function confirmAction(title, message, confirmLabel, onConfirm) {
    openModal({
      title,
      bodyHTML: `<p style="font-size:0.9rem;color:var(--text-muted);margin:4px 0">${esc(message)}</p>`,
      footerHTML: `
        <button class="btn btn-outline" style="flex:1" type="button" id="cf-no">Cancelar</button>
        <button class="btn btn-danger" style="flex:1" type="button" id="cf-yes">${esc(confirmLabel)}</button>
      `,
      onMount: (_, footer) => {
        footer.querySelector("#cf-no").addEventListener("click", closeModal);
        footer.querySelector("#cf-yes").addEventListener("click", onConfirm);
      }
    });
  }

  function confirmClearDemo() {
    confirmAction(
      "¿Borrar ejemplos y empezar?",
      "Se eliminarán las clientas, citas, esmaltes y diseños de ejemplo para que empieces tu libreta en blanco.",
      "Sí, empezar",
      () => {
        state = createEmptyState({ ...state.studio });
        persist();
        renderAll();
        closeModal();
        toast("¡Lista para anotar tus clientas!");
      }
    );
  }

  /* ---------- Event Wiring ---------- */

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.nav));
  });

  document.getElementById("fab-add").addEventListener("click", handleAddCTA);
  document.getElementById("btn-desktop-add").addEventListener("click", handleAddCTA);
  document.getElementById("btn-studio-profile").addEventListener("click", openStudioModal);
  document.getElementById("btn-header-settings").addEventListener("click", openStudioModal);

  document.getElementById("modal-close").addEventListener("click", closeModal);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop.classList.contains("open")) closeModal();
  });

  // Search inputs
  const bindSearch = (inputId, clearId, renderFn) => {
    const inp = document.getElementById(inputId);
    const clr = document.getElementById(clearId);
    inp.addEventListener("input", renderFn);
    clr.addEventListener("click", () => {
      inp.value = "";
      renderFn();
      inp.focus();
    });
  };
  bindSearch("client-search", "client-search-clear", renderClientas);
  bindSearch("polish-search", "polish-search-clear", renderEsmaltes);
  bindSearch("design-search", "design-search-clear", renderDisenos);

  // Delegated clicks inside main views
  document.querySelector(".app-main").addEventListener("click", (e) => {
    const cFilterBtn = e.target.closest("[data-cfilter]");
    if (cFilterBtn) {
      clientFilter = cFilterBtn.dataset.cfilter;
      renderClientas();
      return;
    }
    const pFilterBtn = e.target.closest("[data-pfilter]");
    if (pFilterBtn) {
      polishFilter = pFilterBtn.dataset.pfilter;
      renderEsmaltes();
      return;
    }
    const dFilterBtn = e.target.closest("[data-dfilter]");
    if (dFilterBtn) {
      designFilter = dFilterBtn.dataset.dfilter;
      renderDisenos();
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const { action, id } = actionEl.dataset;
    if (action === "edit-appt") openAppointmentModal({ appointmentId: id });
    else if (action === "complete-appt") completeAppointment(id);
    else if (action === "open-client") openClientDetail(id);
    else if (action === "book-client") openAppointmentModal({ clientId: id });
    else if (action === "edit-polish") openPolishModal(id);
    else if (action === "view-design") openDesignView(id);
  });

  // Backup file import
  document.getElementById("backup-file-input").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImportedState(String(reader.result || ""));
    reader.readAsText(file);
    e.target.value = "";
  });

  // PWA install prompt & SW registration
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // Mount integrated quote calculator
  if (window.VickyCotizador) {
    ownerCotizador = window.VickyCotizador.mount(
      document.getElementById("owner-cotizador-mount"),
      {
        getStudio: () => state.studio,
        editablePrices: true,
        showActions: true,
        ctaLabel: "Agendar con este precio",
        onNotify: toast,
        onUseQuote: (q) => openAppointmentModal({
          quote: {
            designName: q.designName,
            price: q.total,
            summary: q.summary
          }
        })
      }
    );
  }

  // Initial render
  renderAll();
})();
