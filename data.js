/* ==========================================================
   data.js — Datos de ejemplo y utilidades de fechas/formato
   ========================================================== */

const STORAGE_KEY = "libreta_clientas_state_v1";

const NAIL_SHAPES = [
  "Almendra",
  "Cuadrada",
  "Redonda",
  "Ovalada",
  "Coffin / Bailarina",
  "Stiletto"
];

const NAIL_LENGTHS = ["Corto", "Medio", "Largo", "XL"];

const SERVICE_TYPES = [
  "Semipermanente",
  "Soft Gel",
  "Rubber Base",
  "Acrílico",
  "Polygel",
  "Gel de construcción",
  "Tradicional"
];

const POLISH_FINISHES = [
  "Gel",
  "Semipermanente",
  "Tradicional",
  "Rubber Base",
  "Glitter",
  "Cat Eye",
  "Builder Gel"
];

const PRESET_SWATCHES = [
  "#c62828", "#e83e8c", "#f6c9d4", "#d9bda5",
  "#fbfaf7", "#bfa0e6", "#64122b", "#7fc3f5",
  "#8ce0b2", "#4e2a1e", "#1e1a1c", "#d8b67a",
  "#f48fb1", "#b56576", "#a43820", "#8d99ae",
  "#e07a5f", "#c9ada7", "#2b4162", "#d4a373"
];

const PRESET_DESIGN_IMAGES = [
  "./assets/frances-almendra.jpg",
  "./assets/glitter-lunares.jpg",
  "./assets/vino-lunares.jpg",
  "./assets/baby-boomer-negro.jpg",
  "./assets/chocolate-nude.jpg",
  "./assets/frances-cuadrado.jpg"
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseISODate(str) {
  if (!str) return null;
  const parts = str.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
}

function todayISO() {
  return toISODate(new Date());
}

function addDaysISO(isoDate, days) {
  const d = parseISODate(isoDate) || new Date();
  d.setDate(d.getDate() + Number(days || 0));
  return toISODate(d);
}

function diffDaysFromToday(isoDate) {
  const target = parseISODate(isoDate);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createDemoState() {
  const today = todayISO();

  const polishes = [
    { id: "p_rojo", name: "Rojo", hex: "#d62828", finish: "Gel", brand: "Masglo", code: "042", stock: "ok", notes: "Cobertura en 2 capas" },
    { id: "p_rosa", name: "Rosa", hex: "#f22f89", finish: "Semipermanente", brand: "Organic", code: "118", stock: "ok", notes: "Vibrante para verano" },
    { id: "p_ballet", name: "Ballet", hex: "#f7c7d4", finish: "Gel", brand: "OPI", code: "B04", stock: "low", notes: "Base favorita para francés" },
    { id: "p_nude", name: "Nude", hex: "#d5baa3", finish: "Rubber Base", brand: "Mia Secret", code: "N02", stock: "ok", notes: "Tono cálido translúcido" },
    { id: "p_blanco", name: "Blanco", hex: "#f8f7f4", finish: "Gel", brand: "Masglo", code: "001", stock: "ok", notes: "Ideal para puntas francesas" },
    { id: "p_lila", name: "Lila", hex: "#be9ce4", finish: "Semipermanente", brand: "Cherimoya", code: "087", stock: "ok", notes: "Pastel suave" },
    { id: "p_vino", name: "Vino", hex: "#6b0f26", finish: "Gel", brand: "OPI", code: "V19", stock: "low", notes: "Favorito de temporada" },
    { id: "p_azul", name: "Azul cielo", hex: "#82c4f8", finish: "Tradicional", brand: "Vogue", code: "034", stock: "ok", notes: "" },
    { id: "p_menta", name: "Menta", hex: "#88e0ae", finish: "Gel", brand: "Cherimoya", code: "056", stock: "ok", notes: "" },
    { id: "p_choco", name: "Chocolate", hex: "#4d2c1e", finish: "Gel", brand: "Mia Secret", code: "C14", stock: "ok", notes: "Espresso brillante" },
    { id: "p_negro", name: "Negro", hex: "#1b1819", finish: "Semipermanente", brand: "Organic", code: "009", stock: "ok", notes: "Para trazos y lunares" },
    { id: "p_champan", name: "Champán", hex: "#dcc296", finish: "Glitter", brand: "Cherimoya", code: "G12", stock: "out", notes: "Pedir reposición" }
  ];

  const designs = [
    {
      id: "d_frances_alm",
      name: "Francés almendra",
      price: 25,
      duration: 60,
      image: "./assets/frances-almendra.jpg",
      polishIds: ["p_ballet", "p_blanco"],
      category: "Clásico",
      notes: "Base ballet translúcida y punta sonrisa fina blanca."
    },
    {
      id: "d_glitter_lun",
      name: "Glitter con lunares",
      price: 30,
      duration: 75,
      image: "./assets/glitter-lunares.jpg",
      polishIds: ["p_ballet", "p_champan", "p_negro"],
      category: "Minimal",
      notes: "Micro glitter champán con lunares finos en negro y perla."
    },
    {
      id: "d_vino_lun",
      name: "Vino con lunares",
      price: 28,
      duration: 65,
      image: "./assets/vino-lunares.jpg",
      polishIds: ["p_vino", "p_nude"],
      category: "Tendencia",
      notes: "Vino profundo con uña de acento nude y lunares vino."
    },
    {
      id: "d_baby_negro",
      name: "Baby boomer negro",
      price: 35,
      duration: 85,
      image: "./assets/baby-boomer-negro.jpg",
      polishIds: ["p_ballet", "p_blanco", "p_negro"],
      category: "Elegante",
      notes: "Difuminado lechoso con micro-francés negro brillante."
    },
    {
      id: "d_choco_nude",
      name: "Chocolate y nude",
      price: 26,
      duration: 60,
      image: "./assets/chocolate-nude.jpg",
      polishIds: ["p_choco", "p_nude"],
      category: "Minimal",
      notes: "Alternado espresso chocolate y nude latte brillante."
    },
    {
      id: "d_frances_cuad",
      name: "Francés cuadrado",
      price: 24,
      duration: 55,
      image: "./assets/frances-cuadrado.jpg",
      polishIds: ["p_ballet", "p_blanco"],
      category: "Clásico",
      notes: "Uña corta cuadrada con francés delicado y brillo espejo."
    }
  ];

  const clients = [
    {
      id: "c_camila",
      name: "Camila Restrepo",
      phone: "584125550101",
      shape: "Ovalada",
      length: "Corto",
      serviceType: "Semipermanente",
      retouchDays: 21,
      lastVisit: addDaysISO(today, -24),
      nextRetouch: addDaysISO(today, -3),
      allergies: "Sensible a acetona pura",
      polishIds: ["p_vino", "p_nude"],
      favoriteDesignId: "d_vino_lun",
      stamps: 8,
      notes: "Prefiere retirado suave con torno y mucho aceite de cutícula.",
      history: [
        {
          id: "h_1",
          date: addDaysISO(today, -24),
          designName: "Vino con lunares",
          designId: "d_vino_lun",
          polishIds: ["p_vino", "p_nude"],
          price: 28,
          notes: "Quedó encantada con el tono vino."
        },
        {
          id: "h_2",
          date: addDaysISO(today, -46),
          designName: "Francés almendra",
          designId: "d_frances_alm",
          polishIds: ["p_ballet", "p_blanco"],
          price: 25,
          notes: ""
        }
      ]
    },
    {
      id: "c_laura",
      name: "Laura Gómez",
      phone: "584145550102",
      shape: "Almendra",
      length: "Medio",
      serviceType: "Soft Gel",
      retouchDays: 21,
      lastVisit: addDaysISO(today, -21),
      nextRetouch: today,
      allergies: "",
      polishIds: ["p_ballet", "p_champan", "p_negro"],
      favoriteDesignId: "d_glitter_lun",
      stamps: 7,
      notes: "Siempre pide diseños delicados con toque de brillo.",
      history: [
        {
          id: "h_3",
          date: addDaysISO(today, -21),
          designName: "Glitter con lunares",
          designId: "d_glitter_lun",
          polishIds: ["p_ballet", "p_champan", "p_negro"],
          price: 30,
          notes: "Usó la última gota de champán."
        }
      ]
    },
    {
      id: "c_mariela",
      name: "Mariela Duque",
      phone: "584245550103",
      shape: "Cuadrada",
      length: "Corto",
      serviceType: "Rubber Base",
      retouchDays: 21,
      lastVisit: addDaysISO(today, -20),
      nextRetouch: addDaysISO(today, 1),
      allergies: "",
      polishIds: ["p_ballet", "p_blanco"],
      favoriteDesignId: "d_frances_cuad",
      stamps: 4,
      notes: "Le gusta el largo cómodo para trabajar en oficina.",
      history: [
        {
          id: "h_4",
          date: addDaysISO(today, -20),
          designName: "Francés cuadrado",
          designId: "d_frances_cuad",
          polishIds: ["p_ballet", "p_blanco"],
          price: 24,
          notes: "Refuerzo fino en índice derecho."
        }
      ]
    },
    {
      id: "c_sofia",
      name: "Sofía Arango",
      phone: "584165550104",
      shape: "Redonda",
      length: "Corto",
      serviceType: "Semipermanente",
      retouchDays: 18,
      lastVisit: addDaysISO(today, -15),
      nextRetouch: addDaysISO(today, 3),
      allergies: "Alergia a HEMA",
      polishIds: ["p_choco", "p_nude"],
      favoriteDesignId: "d_choco_nude",
      stamps: 2,
      notes: "Usar exclusivamente base hipoalergénica sin HEMA.",
      history: [
        {
          id: "h_5",
          date: addDaysISO(today, -15),
          designName: "Chocolate y nude",
          designId: "d_choco_nude",
          polishIds: ["p_choco", "p_nude"],
          price: 26,
          notes: "Sin reacción alérgica."
        }
      ]
    },
    {
      id: "c_daniela",
      name: "Daniela Ríos",
      phone: "584125550105",
      shape: "Almendra",
      length: "Largo",
      serviceType: "Acrílico",
      retouchDays: 21,
      lastVisit: addDaysISO(today, -19),
      nextRetouch: addDaysISO(today, 2),
      allergies: "",
      polishIds: ["p_ballet", "p_blanco", "p_negro"],
      favoriteDesignId: "d_baby_negro",
      stamps: 1,
      notes: "Ama el baby boomer con punta negra bien definida.",
      history: [
        {
          id: "h_6",
          date: addDaysISO(today, -19),
          designName: "Baby boomer negro",
          designId: "d_baby_negro",
          polishIds: ["p_ballet", "p_blanco", "p_negro"],
          price: 35,
          notes: "Primer set con estructura almendra."
        }
      ]
    }
  ];

  const appointments = [
    {
      id: "a_laura",
      clientId: "c_laura",
      date: today,
      time: "10:30",
      designId: "d_glitter_lun",
      designName: "Glitter con lunares",
      polishIds: ["p_ballet", "p_champan", "p_negro"],
      price: 30,
      status: "scheduled",
      notes: "Retoque de las 3 semanas"
    },
    {
      id: "a_mariela",
      clientId: "c_mariela",
      date: addDaysISO(today, 1),
      time: "09:00",
      designId: "d_frances_cuad",
      designName: "Francés cuadrado",
      polishIds: ["p_ballet", "p_blanco"],
      price: 24,
      status: "scheduled",
      notes: ""
    },
    {
      id: "a_sofia",
      clientId: "c_sofia",
      date: addDaysISO(today, 3),
      time: "16:00",
      designId: "d_choco_nude",
      designName: "Chocolate y nude",
      polishIds: ["p_choco", "p_nude"],
      price: 26,
      status: "scheduled",
      notes: "Recordar base sin HEMA"
    },
    {
      id: "a_done_1",
      clientId: "c_camila",
      date: addDaysISO(today, -12),
      time: "14:00",
      designId: "d_frances_alm",
      designName: "Francés almendra",
      polishIds: ["p_ballet", "p_blanco"],
      price: 25,
      status: "completed",
      notes: "Mantenimiento y cambio de forma"
    },
    {
      id: "a_done_2",
      clientId: "c_daniela",
      date: addDaysISO(today, -5),
      time: "11:00",
      designId: "d_baby_negro",
      designName: "Baby boomer negro",
      polishIds: ["p_ballet", "p_blanco", "p_negro"],
      price: 35,
      status: "completed",
      notes: ""
    }
  ];

  return {
    version: 1,
    hasDemoData: true,
    studio: {
      name: "Vicky Nails",
      subtitle: "Tu libreta de clientas",
      avatar: "./assets/studio-avatar.jpg",
      currency: "$",
      defaultRetouchDays: 21,
      whatsappTemplate:
        "Hola {nombre} 💕 Soy de {estudio}. ¡Ya casi te toca tu retoque de uñas! La última vez hicimos {colores}. ¿Qué día te queda bien para agendar?"
    },
    clients,
    polishes,
    designs,
    appointments
  };
}

function createEmptyState(existingStudio) {
  return {
    version: 1,
    hasDemoData: false,
    studio: existingStudio || {
      name: "Vicky Nails",
      subtitle: "Tu libreta de clientas",
      avatar: "./assets/studio-avatar.jpg",
      currency: "$",
      defaultRetouchDays: 21,
      whatsappTemplate:
        "Hola {nombre} 💕 Soy de {estudio}. ¡Ya casi te toca tu retoque de uñas! La última vez hicimos {colores}. ¿Qué día te queda bien para agendar?"
    },
    clients: [],
    polishes: [],
    designs: [],
    appointments: []
  };
}

function splitFullName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function normalizePhone(phone) {
  let digits = String(phone || "").replace(/[^\d]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Match Venezuelan local 0412... with 58412...
  if (digits.startsWith("0") && digits.length === 11) {
    digits = "58" + digits.slice(1);
  }
  return digits;
}

function findClientByPhone(clients, inputPhone) {
  const target = normalizePhone(inputPhone);
  if (target.length < 7) return null;
  const tail = target.slice(-10);
  return (clients || []).find((c) => {
    const cur = normalizePhone(c.phone);
    if (!cur) return false;
    return cur === target || (tail.length >= 9 && cur.slice(-10) === tail);
  }) || null;
}

function ensureClientFields(c) {
  const split = splitFullName(c.name || `${c.firstName || ""} ${c.lastName || ""}`);
  return {
    ...c,
    firstName: c.firstName || split.firstName,
    lastName: c.lastName || split.lastName,
    name: (c.name || `${c.firstName || ""} ${c.lastName || ""}`).trim(),
    registeredAt: c.registeredAt || c.lastVisit || todayISO()
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoState();
      demo.clients = demo.clients.map(ensureClientFields);
      return demo;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      const demo = createDemoState();
      demo.clients = demo.clients.map(ensureClientFields);
      return demo;
    }
    const mergedStudio = { ...createDemoState().studio, ...(parsed.studio || {}) };
    if (mergedStudio.name === "Valen Nails") {
      mergedStudio.name = "Vicky Nails";
    }
    return {
      ...createDemoState(),
      ...parsed,
      studio: mergedStudio,
      clients: Array.isArray(parsed.clients) ? parsed.clients.map(ensureClientFields) : [],
      polishes: Array.isArray(parsed.polishes) ? parsed.polishes : [],
      designs: Array.isArray(parsed.designs) ? parsed.designs : [],
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : []
    };
  } catch (err) {
    console.warn("Error leyendo estado local:", err);
    const demo = createDemoState();
    demo.clients = demo.clients.map(ensureClientFields);
    return demo;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.warn("No se pudo guardar en localStorage:", err);
    return false;
  }
}
