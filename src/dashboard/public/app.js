const API = "";
const POLL_ACTIVE_MS = 7000;
const POLL_IDLE_MS = 26000;
const LIFE_STORAGE_KEY = "zgc.life.os.v4";
const SHOWCASE_STORAGE_KEY = "zgc.showcase.v1";
const COMMAND_STORAGE_KEY = "zgc.command.deck.v1";
const UI_CUSTOMIZATION_STORAGE_KEY = "zgc.ui.customization.v3";
const UI_COLOR_MIGRATION_KEY = "zgc.ui.palette.migration.v5";
const UI_TEMPLATE_LIBRARY_STORAGE_KEY = "zgc.ui.template-library.v1";
const UI_STYLESHEET_STORAGE_KEY = "zgc.ui.stylesheet.v2";
const AGENT_AVATAR_STORAGE_KEY = "zgc.agent.avatars.v1";
const LIFE_SLIDESHOW_INTERVAL_MS = 4200;
const MAX_AVATAR_UPLOAD_BYTES = 2 * 1024 * 1024;

const UI_PRESETS = {
  rose_glass: {
    label: "Rose Glass",
    colors: {
      primary: "#ff4ea8",
      accent: "#e8c48e",
      tertiary: "#ffd9ef",
      bgStart: "#020206",
      bgMid: "#08070b",
      bgEnd: "#121019",
      text: "#fff7fc",
      muted: "#d8c8d2",
    },
  },
  noir_gold: {
    label: "Noir Gold",
    colors: {
      primary: "#f7c978",
      accent: "#e69ad0",
      tertiary: "#fbead1",
      bgStart: "#08080a",
      bgMid: "#111116",
      bgEnd: "#1c1a18",
      text: "#fff6ea",
      muted: "#e3d7c5",
    },
  },
  cotton_candy: {
    label: "Cotton Candy",
    colors: {
      primary: "#ff71cb",
      accent: "#7fd9ff",
      tertiary: "#ffe0f6",
      bgStart: "#180b21",
      bgMid: "#261238",
      bgEnd: "#31174a",
      text: "#fff5ff",
      muted: "#ecd7f5",
    },
  },
  crystal_blue: {
    label: "Crystal Blue",
    colors: {
      primary: "#6fc6ff",
      accent: "#f0d296",
      tertiary: "#d9f1ff",
      bgStart: "#06101c",
      bgMid: "#0d1b2a",
      bgEnd: "#152438",
      text: "#f4fbff",
      muted: "#caddea",
    },
  },
  obsidian_rose_gold: {
    label: "Obsidian Rose Gold",
    colors: {
      primary: "#ff4ea8",
      accent: "#d6a24f",
      tertiary: "#ffd8ec",
      bgStart: "#020103",
      bgMid: "#09060d",
      bgEnd: "#140d17",
      text: "#fff4fb",
      muted: "#dcc5d3",
    },
  },
};

const NAV_PANEL_DEFAULT_ORDER = [
  "panel-overview",
  "panel-planner",
  "panel-comms",
  "panel-controls",
  "panel-personal",
  "panel-life",
  "panel-monitor",
];

const OVERVIEW_MODULE_DEFAULT_ORDER = [
  "landingHeroScene",
  "overviewMetrics",
  "overviewCommandRow",
  "overviewMoneyRow",
  "overviewShowcaseRow",
  "overviewStatusRow",
];

const NAV_PANEL_LABELS = {
  "panel-overview": "Overview",
  "panel-planner": "Planner",
  "panel-comms": "Comms",
  "panel-controls": "Controls",
  "panel-personal": "Personal Ops",
  "panel-life": "Life OS",
  "panel-monitor": "Monitor",
};

const OVERVIEW_MODULE_LABELS = {
  landingHeroScene: "Hero",
  overviewMetrics: "Metrics",
  overviewCommandRow: "Task Workspace",
  overviewMoneyRow: "Money Snapshot",
  overviewShowcaseRow: "Activity Pulse",
  overviewStatusRow: "Active + Focus",
};

const BUILTIN_UI_TEMPLATE_BLUEPRINTS = [
  {
    id: "rose-command",
    name: "Rose Command",
    description: "Balanced all-round setup with glossy pink + champagne tones.",
    presetId: "rose_glass",
    overrides: {
      layout: { mode: "balanced", sidebarWidth: 304, gap: 12, radius: 16 },
      glass: { blur: 26, saturation: 142, surfaceAlpha: 0.7, borderAlpha: 0.38 },
      typography: { mainFont: "Manrope", displayFont: "Fraunces", monoFont: "JetBrains Mono" },
    },
  },
  {
    id: "focus-gold",
    name: "Focus Gold",
    description: "High-focus command mode with tighter spacing and reduced visual noise.",
    presetId: "noir_gold",
    overrides: {
      layout: { mode: "focus", sidebarWidth: 286, gap: 10, radius: 14, cardPadding: 11 },
      glass: { blur: 20, saturation: 128, surfaceAlpha: 0.74, borderAlpha: 0.3 },
      effects: { ambientFx: false, showOrbs: false },
    },
  },
  {
    id: "creator-candy",
    name: "Creator Candy",
    description: "Energetic creator workspace with vivid accents and showcase motion.",
    presetId: "cotton_candy",
    overrides: {
      layout: { mode: "studio", sidebarWidth: 330, gap: 14, radius: 18, cardPadding: 13 },
      glass: { blur: 30, saturation: 162, surfaceAlpha: 0.66, borderAlpha: 0.4 },
      effects: { motion: true, ambientFx: true, showOrbs: true },
    },
  },
  {
    id: "crystal-ops",
    name: "Crystal Ops",
    description: "Cool analytic style for monitoring and operations-heavy sessions.",
    presetId: "crystal_blue",
    overrides: {
      layout: { mode: "balanced", sidebarWidth: 300, gap: 12, radius: 14 },
      glass: { blur: 22, saturation: 148, surfaceAlpha: 0.7, borderAlpha: 0.33 },
      typography: { mainFont: "Space Grotesk", displayFont: "DM Serif Display", monoFont: "IBM Plex Mono" },
    },
  },
  {
    id: "obsidian-command",
    name: "Obsidian Command",
    description: "Black, pink, and metallic-gold executive command surface with compact cards.",
    presetId: "obsidian_rose_gold",
    overrides: {
      layout: { mode: "focus", sidebarWidth: 300, gap: 12, radius: 16, cardPadding: 12 },
      glass: { blur: 24, saturation: 146, surfaceAlpha: 0.74, borderAlpha: 0.36 },
      typography: { mainFont: "Sora", displayFont: "Fraunces", monoFont: "Space Mono" },
    },
  },
];

const state = {
  overview: null,
  models: [],
  personalHub: null,
  personalWorkflows: null,
  commsStatus: null,
  life: null,
  lifeUi: {
    slideshowIndex: 0,
    slideshowPlaying: true,
  },
  showcase: {
    enabled: true,
    ambient: true,
  },
  panel: "panel-overview",
  refreshing: false,
  command: null,
  uiCustomization: null,
  uiTemplateLibrary: null,
  uiStylesheet: null,
  agentAvatars: {},
  datastores: null,
  terminal: {
    sessions: [],
    activeSession: null,
    polling: false
  },
};

const TOOL_FEATURE_REQUIREMENTS = {
  run_command: "command_execution",
  write_file: "file_write",
  mac_gui_control: "desktop_automation",
  core_scheduler: "automations",
  create_custom_tool: "custom_tools",
  call_subordinate: "multi_agent",
  clone_voice: "voice_tools",
};

const CONTROL_TOGGLE_FEATURE_REQUIREMENTS = {
  schedulerEnabled: "automations",
  automationsEnabled: "automations",
  researcherEnabled: "autonomous_loops",
  heartbeatEnabled: "autonomous_loops",
  isPaused: null,
  subagentsPaused: null,
};

const TASK_STATUSES = ["todo", "in_progress", "blocked", "done"];
const TASK_STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

const TASK_PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

const LIFE_WRITING_PROMPTS = [
  "Describe a turning point where you chose yourself when it felt impossible.",
  "Write a letter from your future self thanking you for one brave step you take this week.",
  "Tell the story of a small win that changed your energy for the whole day.",
  "What lesson did survival teach you that now becomes your superpower?",
  "Capture one memory that deserves to be in your memoir chapter one.",
  "Write the scene of the day you became the CEO of your peace.",
  "What would your daughters say they love most about you?",
  "Draft a coaching lesson from something you overcame.",
  "What is one old belief you are releasing, and what replaces it?",
  "Write your origin story as if it were opening narration in a film.",
];

const LIFE_QUOTES = [
  "I protect my peace and still pursue big dreams.",
  "Tiny aligned actions create massive life change.",
  "Rest is productive when it protects your power.",
  "My healing and my ambition can coexist.",
  "Discipline is self-love in action.",
  "I can be soft, strategic, and unstoppable.",
  "I celebrate progress, not perfection.",
  "My story is valuable, and my voice is needed.",
];

const LIFE_ASTRO_INSIGHTS = [
  "Cosmic note: choose one intention and honor it before noon.",
  "Energy check: protect your focus from noise and comparison.",
  "Moon-mode guidance: slow down enough to hear your intuition.",
  "Mercury reminder: write first, refine later.",
  "Venus vibe: romanticize your routines and make them beautiful.",
  "Saturn wisdom: one hard task done early unlocks your momentum.",
];

const LIFE_TAROT_DRAWS = [
  "The Empress: nurture yourself the way you nurture everyone else.",
  "Strength: your gentleness and courage can exist together.",
  "The Star: keep faith, your long vision is still valid.",
  "The Chariot: decide and move; momentum follows commitment.",
  "Queen of Pentacles: stabilize home, health, and money one step at a time.",
  "Eight of Pentacles: mastery grows from consistent reps.",
];

const LIFE_HISTORY_FACTS = [
  "Black history: Madam C.J. Walker became one of the first self-made Black women millionaires in the U.S. through beauty entrepreneurship.",
  "Black history: Shirley Chisholm became the first Black woman elected to the U.S. Congress in 1968.",
  "Black history: Dr. Patricia Bath invented a laser cataract treatment technique that transformed eye surgery.",
  "Black history: Garrett Morgan invented an early traffic signal design and a safety hood used in rescues.",
  "Fun history: The first known alarm clock was engineered to ring at a specific hour in the 18th century.",
  "Fun history: Public libraries expanded rapidly in the early 1900s and transformed access to education.",
  "Fun history: The term 'computer' once referred to a person who performed calculations.",
  "Fun history: Sticky notes came from a failed attempt to make a super-strong adhesive.",
];

const LIFE_CONTENT_IDEAS = [
  { topic: "memoir", title: "Memoir structure for beginners", url: "https://www.youtube.com/results?search_query=memoir+writing+for+beginners" },
  { topic: "autism", title: "Autistic toddler communication strategies", url: "https://www.youtube.com/results?search_query=autistic+toddler+communication+strategies" },
  { topic: "adhd", title: "ADHD time-blocking and focus hacks", url: "https://www.youtube.com/results?search_query=adhd+focus+time+blocking" },
  { topic: "burnout", title: "Burnout recovery routines", url: "https://www.youtube.com/results?search_query=burnout+recovery+routines" },
  { topic: "nonprofit", title: "How to launch a nonprofit step-by-step", url: "https://www.youtube.com/results?search_query=how+to+start+a+nonprofit" },
  { topic: "credit", title: "Credit repair basics", url: "https://www.youtube.com/results?search_query=credit+repair+basics" },
  { topic: "business", title: "Low-cost online business ideas", url: "https://www.youtube.com/results?search_query=low+cost+online+business+ideas" },
  { topic: "women", title: "Black women entrepreneur motivation", url: "https://www.youtube.com/results?search_query=black+women+entrepreneur+motivation" },
];

let revealObserver = null;
let cursorSpotlight = null;
let experienceInitialized = false;
let lifeFocusTicker = null;
let lifeSlideshowTicker = null;
let refreshTicker = null;

document.addEventListener("DOMContentLoaded", () => {
  bindGlobalErrorHandlers();
  bindNavigation();
  bindGeneralActions();
  initUiCustomizationState();
  initUiTemplateLibraryState();
  initUiStylesheetState();
  loadAgentAvatarState();
  bindCustomizationActions();
  initCommandState();
  bindCommandActions();
  initShowcaseState();
  bindShowcaseActions();
  bindPlannerActions();
  bindCommsActions();
  bindControlActions();
  bindPersonalActions();
  initLifeState();
  bindLifeActions();
  startLifeFocusTicker();
  startLifeSlideshowTicker();
  initExperienceLayer();
  applyUiStylesheetState();
  applyUiCustomization();
  applyStartupPanelPreference();
  initTerminalState();
  bindTerminalActions();
  renderCustomizationControls();
  applyShowcaseState();

  appendChatMessage("agent", "Mission Control ready. I can plan, run, and monitor work end-to-end.");
  renderLife();
  renderCommandDesk();
  refreshAll();
  startRefreshLoop();
  document.addEventListener("visibilitychange", () => {
    startRefreshLoop();
  });
});

function el(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const node = el(id);
  if (node) {
    node.textContent = String(value ?? "");
  }
  return node;
}

function safe(text) {
  const div = document.createElement("div");
  div.textContent = String(text ?? "");
  return div.innerHTML;
}

function normalizeImageUrl(value) {
  return String(value || "").trim();
}

function normalizeAgentAvatarMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(raw)) {
    const id = String(key || "").trim();
    const url = normalizeImageUrl(value);
    if (!id || !url) continue;
    cleaned[id] = url;
  }
  return cleaned;
}

function loadAgentAvatarState() {
  try {
    const raw = localStorage.getItem(AGENT_AVATAR_STORAGE_KEY);
    if (!raw) {
      state.agentAvatars = {};
      return;
    }
    state.agentAvatars = normalizeAgentAvatarMap(JSON.parse(raw));
  } catch {
    state.agentAvatars = {};
  }
}

function saveAgentAvatarState() {
  try {
    localStorage.setItem(AGENT_AVATAR_STORAGE_KEY, JSON.stringify(normalizeAgentAvatarMap(state.agentAvatars)));
  } catch {
    // ignore quota/storage exceptions for optional avatar customization
  }
}

function getAgentAvatarUrl(agentKey) {
  if (!agentKey) return "";
  return normalizeImageUrl(state.agentAvatars?.[agentKey]);
}

function setAgentAvatarUrl(agentKey, imageUrl) {
  const key = String(agentKey || "").trim();
  if (!key) return false;
  const normalized = normalizeImageUrl(imageUrl);
  if (!normalized) return false;
  state.agentAvatars = normalizeAgentAvatarMap({
    ...(state.agentAvatars || {}),
    [key]: normalized,
  });
  saveAgentAvatarState();
  return true;
}

function clearAgentAvatarUrl(agentKey) {
  const key = String(agentKey || "").trim();
  if (!key || !state.agentAvatars || typeof state.agentAvatars !== "object") return false;
  if (!(key in state.agentAvatars)) return false;
  const next = { ...state.agentAvatars };
  delete next[key];
  state.agentAvatars = normalizeAgentAvatarMap(next);
  saveAgentAvatarState();
  return true;
}

function getInitials(name, fallback = "AI") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return String(fallback).slice(0, 2).toUpperCase();
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return initials || String(fallback).slice(0, 2).toUpperCase();
}

function buildAvatarMarkup({ imageUrl = "", fallback = "AI", alt = "Avatar" }) {
  const url = normalizeImageUrl(imageUrl);
  const fallbackText = safe(getInitials(fallback, "AI"));
  if (!url) {
    return `<span class="agent-avatar">${fallbackText}</span>`;
  }
  return `<span class="agent-avatar has-image"><img src="${safe(url)}" alt="${safe(alt)}" loading="lazy" /></span>`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("File could not be read."));
    reader.readAsDataURL(file);
  });
}

function clampNumber(value, min, max, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function hexToRgb(hex) {
  const normalized = String(hex || "").trim().toLowerCase().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/.test(normalized)) return null;
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function isPurpleWeighted(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  return rgb.r > rgb.g + 10 && rgb.b > rgb.g + 10;
}

function shouldMigratePaletteToRose(customization) {
  const colors = customization?.colors || {};
  const bgColors = [colors.bgStart, colors.bgMid, colors.bgEnd].filter(Boolean);
  if (!bgColors.length) return false;
  const purpleBgCount = bgColors.filter((hex) => isPurpleWeighted(hex)).length;
  return purpleBgCount >= 1;
}

function normalizeOrderedIds(order, allowed) {
  const list = Array.isArray(order) ? order.map((id) => String(id || "").trim()) : [];
  const result = [];
  const seen = new Set();
  for (const id of list) {
    if (!allowed.includes(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of allowed) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

function normalizeHiddenIds(hidden, allowed, fallbackOrder) {
  const list = Array.isArray(hidden) ? hidden.map((id) => String(id || "").trim()) : [];
  const seen = new Set();
  const cleaned = [];
  for (const id of list) {
    if (!allowed.includes(id) || seen.has(id)) continue;
    seen.add(id);
    cleaned.push(id);
  }
  if (cleaned.length >= allowed.length && fallbackOrder?.length) {
    const forcedVisible = fallbackOrder[0];
    return cleaned.filter((id) => id !== forcedVisible);
  }
  return cleaned;
}

function createDefaultUiCustomization() {
  return {
    presetId: "obsidian_rose_gold",
    identity: {
      dashboardName: "",
      avatarEmoji: "",
      avatarImageUrl: "",
      startupPanel: "panel-overview",
      topbarTitle: "",
      topbarSubtitle: "",
      heroKicker: "",
      heroTitle: "",
      heroSubtitle: "",
    },
    colors: {
      ...UI_PRESETS.obsidian_rose_gold.colors,
    },
    backgroundImageUrl: "",
    backgroundImageOpacity: 0.25,
    glass: {
      blur: 22,
      saturation: 152,
      surfaceAlpha: 0.74,
      borderAlpha: 0.38,
    },
    layout: {
      mode: "focus",
      sidebarWidth: 296,
      maxWidth: 1800,
      gap: 14,
      radius: 16,
      cardPadding: 13,
    },
    panels: {
      order: [...NAV_PANEL_DEFAULT_ORDER],
      hidden: [],
    },
    overviewModules: {
      order: [...OVERVIEW_MODULE_DEFAULT_ORDER],
      hidden: [],
    },
    typography: {
      baseScale: 1,
      headingScale: 1.04,
      mainFont: "Sora",
      displayFont: "Fraunces",
      monoFont: "Space Mono",
    },
    effects: {
      motion: true,
      ambientFx: true,
      showOrbs: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function normalizeUiCustomization(raw) {
  const defaults = createDefaultUiCustomization();
  if (!raw || typeof raw !== "object") return defaults;

  return {
    ...defaults,
    ...raw,
    identity: {
      ...defaults.identity,
      ...(raw.identity || {}),
      avatarImageUrl: String(raw?.identity?.avatarImageUrl || "").trim(),
      startupPanel: NAV_PANEL_DEFAULT_ORDER.includes(String(raw?.identity?.startupPanel || ""))
        ? String(raw.identity.startupPanel)
        : defaults.identity.startupPanel,
      topbarTitle: String(raw?.identity?.topbarTitle || "").trim().slice(0, 90),
      topbarSubtitle: String(raw?.identity?.topbarSubtitle || "").trim().slice(0, 140),
      heroKicker: String(raw?.identity?.heroKicker || "").trim().slice(0, 60),
      heroTitle: String(raw?.identity?.heroTitle || "").trim().slice(0, 120),
      heroSubtitle: String(raw?.identity?.heroSubtitle || "").trim().slice(0, 260),
    },
    colors: {
      ...defaults.colors,
      ...(raw.colors || {}),
    },
    glass: {
      ...defaults.glass,
      ...(raw.glass || {}),
      blur: clampNumber(raw?.glass?.blur, 8, 50, defaults.glass.blur),
      saturation: clampNumber(raw?.glass?.saturation, 80, 220, defaults.glass.saturation),
      surfaceAlpha: clampNumber(raw?.glass?.surfaceAlpha, 0.3, 0.95, defaults.glass.surfaceAlpha),
      borderAlpha: clampNumber(raw?.glass?.borderAlpha, 0.1, 0.9, defaults.glass.borderAlpha),
    },
    layout: {
      ...defaults.layout,
      ...(raw.layout || {}),
      mode: ["balanced", "focus", "studio"].includes(String(raw?.layout?.mode || ""))
        ? String(raw.layout.mode)
        : defaults.layout.mode,
      sidebarWidth: clampNumber(raw?.layout?.sidebarWidth, 240, 430, defaults.layout.sidebarWidth),
      maxWidth: clampNumber(raw?.layout?.maxWidth, 1180, 2200, defaults.layout.maxWidth),
      gap: clampNumber(raw?.layout?.gap, 6, 30, defaults.layout.gap),
      radius: clampNumber(raw?.layout?.radius, 6, 34, defaults.layout.radius),
      cardPadding: clampNumber(raw?.layout?.cardPadding, 8, 24, defaults.layout.cardPadding),
    },
    panels: {
      order: normalizeOrderedIds(raw?.panels?.order, NAV_PANEL_DEFAULT_ORDER),
      hidden: normalizeHiddenIds(
        raw?.panels?.hidden,
        NAV_PANEL_DEFAULT_ORDER,
        normalizeOrderedIds(raw?.panels?.order, NAV_PANEL_DEFAULT_ORDER),
      ),
    },
    overviewModules: {
      order: normalizeOrderedIds(raw?.overviewModules?.order, OVERVIEW_MODULE_DEFAULT_ORDER),
      hidden: normalizeHiddenIds(
        raw?.overviewModules?.hidden,
        OVERVIEW_MODULE_DEFAULT_ORDER,
        normalizeOrderedIds(raw?.overviewModules?.order, OVERVIEW_MODULE_DEFAULT_ORDER),
      ),
    },
    typography: {
      ...defaults.typography,
      ...(raw.typography || {}),
      baseScale: clampNumber(raw?.typography?.baseScale, 0.88, 1.18, defaults.typography.baseScale),
      headingScale: clampNumber(raw?.typography?.headingScale, 0.9, 1.25, defaults.typography.headingScale),
    },
    effects: {
      ...defaults.effects,
      ...(raw.effects || {}),
      motion: Boolean(raw?.effects?.motion ?? defaults.effects.motion),
      ambientFx: Boolean(raw?.effects?.ambientFx ?? defaults.effects.ambientFx),
      showOrbs: Boolean(raw?.effects?.showOrbs ?? defaults.effects.showOrbs),
    },
    backgroundImageUrl: String(raw.backgroundImageUrl || "").trim(),
    backgroundImageOpacity: clampNumber(raw.backgroundImageOpacity, 0, 0.85, defaults.backgroundImageOpacity),
  };
}

function clonePresetState(presetId) {
  const preset = UI_PRESETS[presetId] || UI_PRESETS.obsidian_rose_gold;
  const defaults = createDefaultUiCustomization();
  return normalizeUiCustomization({
    ...defaults,
    presetId: presetId in UI_PRESETS ? presetId : "obsidian_rose_gold",
    colors: {
      ...defaults.colors,
      ...preset.colors,
    },
  });
}

function initUiCustomizationState() {
  try {
    const raw = localStorage.getItem(UI_CUSTOMIZATION_STORAGE_KEY);
    state.uiCustomization = normalizeUiCustomization(raw ? JSON.parse(raw) : null);
  } catch {
    state.uiCustomization = createDefaultUiCustomization();
  }

  const alreadyMigrated = localStorage.getItem(UI_COLOR_MIGRATION_KEY) === "1";
  const shouldForceRoseRefresh =
    state.uiCustomization?.presetId === "rose_glass" || shouldMigratePaletteToRose(state.uiCustomization);
  if (!alreadyMigrated && shouldForceRoseRefresh) {
    state.uiCustomization.presetId = "obsidian_rose_gold";
    state.uiCustomization.colors = {
      ...state.uiCustomization.colors,
      ...UI_PRESETS.obsidian_rose_gold.colors,
    };
    saveUiCustomizationState();
  }
  if (!alreadyMigrated) {
    try {
      localStorage.setItem(UI_COLOR_MIGRATION_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }

  // Enforce the requested global visual direction: black + pink + metallic gold.
  state.uiCustomization.presetId = "obsidian_rose_gold";
  state.uiCustomization.colors = {
    ...state.uiCustomization.colors,
    ...UI_PRESETS.obsidian_rose_gold.colors,
  };
  // Keep the public dashboard layout stable and predictable even if old local config existed.
  state.uiCustomization.layout = {
    ...state.uiCustomization.layout,
    mode: "focus",
    sidebarWidth: 296,
    maxWidth: 1800,
    gap: 14,
    radius: 16,
    cardPadding: 13,
  };
  state.uiCustomization.panels = {
    order: [...NAV_PANEL_DEFAULT_ORDER],
    hidden: [],
  };
  state.uiCustomization.overviewModules = {
    order: [...OVERVIEW_MODULE_DEFAULT_ORDER],
    hidden: [],
  };
  state.uiCustomization.typography = {
    ...state.uiCustomization.typography,
    mainFont: "Sora",
    displayFont: "Fraunces",
    monoFont: "Space Mono",
    baseScale: 1,
    headingScale: 1.04,
  };
  saveUiCustomizationState();
}

function saveUiCustomizationState() {
  if (!state.uiCustomization) return;
  state.uiCustomization.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(UI_CUSTOMIZATION_STORAGE_KEY, JSON.stringify(state.uiCustomization));
  } catch {
    // ignore storage errors
  }
}

function createDefaultUiStylesheetState() {
  return {
    enabled: false,
    sourceType: "",
    url: "",
    cssText: "",
    updatedAt: new Date().toISOString(),
  };
}

function normalizeUiStylesheetState(raw) {
  const defaults = createDefaultUiStylesheetState();
  if (!isPlainObject(raw)) return defaults;
  const sourceType = ["url", "css"].includes(String(raw.sourceType || "")) ? String(raw.sourceType) : "";
  return {
    ...defaults,
    ...raw,
    enabled: Boolean(raw.enabled && sourceType),
    sourceType,
    url: String(raw.url || "").trim(),
    cssText: String(raw.cssText || ""),
    updatedAt: String(raw.updatedAt || defaults.updatedAt),
  };
}

function initUiStylesheetState() {
  try {
    // Hard reset legacy stylesheet overrides so core dashboard theme stays consistent.
    localStorage.removeItem("zgc.ui.stylesheet.v1");
    const raw = localStorage.getItem(UI_STYLESHEET_STORAGE_KEY);
    state.uiStylesheet = normalizeUiStylesheetState(raw ? JSON.parse(raw) : null);
  } catch {
    state.uiStylesheet = createDefaultUiStylesheetState();
  }
  state.uiStylesheet.enabled = false;
}

function saveUiStylesheetState() {
  if (!state.uiStylesheet) return;
  state.uiStylesheet.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(UI_STYLESHEET_STORAGE_KEY, JSON.stringify(state.uiStylesheet));
  } catch {
    // ignore storage errors
  }
}

function upsertStyleTag(id, content) {
  let tag = document.getElementById(id);
  if (!(tag instanceof HTMLStyleElement)) {
    tag = document.createElement("style");
    tag.id = id;
    document.head.appendChild(tag);
  }
  tag.textContent = String(content || "");
}

function removeTagById(id) {
  const tag = document.getElementById(id);
  if (tag) tag.remove();
}

function applyUiStylesheetState() {
  const style = state.uiStylesheet || createDefaultUiStylesheetState();
  removeTagById("zgc-custom-theme-link");
  removeTagById("zgc-custom-theme-inline");
  document.body.classList.remove("custom-stylesheet-on");

  if (!style.enabled) return;

  if (style.sourceType === "url" && style.url) {
    const link = document.createElement("link");
    link.id = "zgc-custom-theme-link";
    link.rel = "stylesheet";
    link.href = style.url;
    document.head.appendChild(link);
    document.body.classList.add("custom-stylesheet-on");
    return;
  }

  if (style.sourceType === "css" && style.cssText.trim()) {
    upsertStyleTag("zgc-custom-theme-inline", style.cssText);
    document.body.classList.add("custom-stylesheet-on");
  }
}

function setUiStylesheetFromUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) {
    notify("Enter a stylesheet URL first.", "error");
    return false;
  }
  state.uiStylesheet = normalizeUiStylesheetState({
    enabled: true,
    sourceType: "url",
    url,
    cssText: "",
  });
  saveUiStylesheetState();
  applyUiStylesheetState();
  renderCustomizationControls();
  notify("Community stylesheet applied from URL.");
  return true;
}

function setUiStylesheetFromCss(rawCss) {
  const cssText = String(rawCss || "");
  if (!cssText.trim()) {
    notify("Paste CSS text first.", "error");
    return false;
  }
  state.uiStylesheet = normalizeUiStylesheetState({
    enabled: true,
    sourceType: "css",
    cssText,
    url: "",
  });
  saveUiStylesheetState();
  applyUiStylesheetState();
  renderCustomizationControls();
  notify("Community stylesheet applied from text.");
  return true;
}

function disableUiStylesheet() {
  state.uiStylesheet = normalizeUiStylesheetState({
    ...(state.uiStylesheet || createDefaultUiStylesheetState()),
    enabled: false,
  });
  saveUiStylesheetState();
  applyUiStylesheetState();
  renderCustomizationControls();
  notify("Custom stylesheet disabled.");
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function mergeUiCustomization(base, overrides = {}) {
  const source = isPlainObject(overrides) ? overrides : {};
  return normalizeUiCustomization({
    ...base,
    ...source,
    identity: {
      ...(base?.identity || {}),
      ...(source.identity || {}),
    },
    colors: {
      ...(base?.colors || {}),
      ...(source.colors || {}),
    },
    glass: {
      ...(base?.glass || {}),
      ...(source.glass || {}),
    },
    layout: {
      ...(base?.layout || {}),
      ...(source.layout || {}),
    },
    panels: {
      ...(base?.panels || {}),
      ...(source.panels || {}),
    },
    overviewModules: {
      ...(base?.overviewModules || {}),
      ...(source.overviewModules || {}),
    },
    typography: {
      ...(base?.typography || {}),
      ...(source.typography || {}),
    },
    effects: {
      ...(base?.effects || {}),
      ...(source.effects || {}),
    },
  });
}

function sanitizeTemplateId(value, fallbackPrefix = "template") {
  const cleaned = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  if (cleaned) return cleaned;
  return `${fallbackPrefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildUniqueTemplateId(name, blockedIds) {
  const taken = blockedIds instanceof Set ? blockedIds : new Set();
  const base = sanitizeTemplateId(name, "template");
  let candidate = `tpl-${base}`;
  let counter = 2;
  while (taken.has(candidate)) {
    candidate = `tpl-${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function createBuiltinUiTemplates() {
  return BUILTIN_UI_TEMPLATE_BLUEPRINTS.map((blueprint) => {
    const base = clonePresetState(blueprint.presetId);
    return {
      id: sanitizeTemplateId(blueprint.id || blueprint.name, "builtin"),
      name: String(blueprint.name || "Template"),
      description: String(blueprint.description || ""),
      builtIn: true,
      createdAt: "builtin",
      updatedAt: "builtin",
      customization: mergeUiCustomization(base, blueprint.overrides || {}),
    };
  });
}

function getBuiltinTemplateIdSet() {
  return new Set(createBuiltinUiTemplates().map((template) => template.id));
}

function getUiCustomizationTemplatePayload(raw) {
  if (!isPlainObject(raw)) return null;
  if (isPlainObject(raw.customization)) return raw.customization;
  if (isPlainObject(raw.uiCustomization)) return raw.uiCustomization;
  if (isPlainObject(raw.theme)) return raw.theme;
  if (isPlainObject(raw.style)) return raw.style;

  const signatureKeys = [
    "presetId",
    "identity",
    "colors",
    "backgroundImageUrl",
    "backgroundImageOpacity",
    "glass",
    "layout",
    "panels",
    "overviewModules",
    "typography",
    "effects",
  ];
  if (signatureKeys.some((key) => key in raw)) return raw;
  return null;
}

function normalizeUiTemplateEntry(raw, index = 0) {
  if (!isPlainObject(raw)) return null;
  const payload = getUiCustomizationTemplatePayload(raw);
  if (!payload) return null;

  const now = new Date().toISOString();
  const fallbackName = `Imported Template ${index + 1}`;
  const nameRaw = String(raw.name || raw.label || raw.title || fallbackName).trim();
  return {
    id: sanitizeTemplateId(raw.id || nameRaw, "template"),
    name: nameRaw.slice(0, 70) || fallbackName,
    description: String(raw.description || raw.summary || "").trim().slice(0, 220),
    createdAt: String(raw.createdAt || now),
    updatedAt: String(raw.updatedAt || now),
    builtIn: false,
    customization: normalizeUiCustomization(payload),
  };
}

function createDefaultUiTemplateLibrary() {
  const builtins = createBuiltinUiTemplates();
  return {
    selectedId: builtins[0]?.id || "",
    custom: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeUiTemplateLibrary(raw) {
  const defaults = createDefaultUiTemplateLibrary();
  if (!isPlainObject(raw)) return defaults;

  const builtins = createBuiltinUiTemplates();
  const builtinIds = new Set(builtins.map((template) => template.id));
  const sourceTemplates = Array.isArray(raw.custom)
    ? raw.custom
    : Array.isArray(raw.templates)
      ? raw.templates
      : [];
  const blockedIds = new Set(builtinIds);
  const custom = [];

  sourceTemplates.forEach((entry, index) => {
    const normalized = normalizeUiTemplateEntry(entry, index);
    if (!normalized) return;

    let nextId = normalized.id;
    if (!nextId || blockedIds.has(nextId)) {
      nextId = buildUniqueTemplateId(normalized.name, blockedIds);
    }
    blockedIds.add(nextId);
    custom.push({
      ...normalized,
      id: nextId,
      builtIn: false,
    });
  });

  const selectedId = String(raw.selectedId || "").trim();
  const allIds = new Set([...builtinIds, ...custom.map((template) => template.id)]);

  return {
    ...defaults,
    custom,
    selectedId: allIds.has(selectedId) ? selectedId : custom[0]?.id || defaults.selectedId,
    updatedAt: String(raw.updatedAt || defaults.updatedAt),
  };
}

function getUiTemplateCatalog() {
  const builtins = createBuiltinUiTemplates();
  const custom = Array.isArray(state.uiTemplateLibrary?.custom) ? state.uiTemplateLibrary.custom : [];
  return [...builtins, ...custom];
}

function findUiTemplateById(templateId) {
  const key = String(templateId || "").trim();
  if (!key) return null;
  return getUiTemplateCatalog().find((template) => template.id === key) || null;
}

function initUiTemplateLibraryState() {
  try {
    const raw = localStorage.getItem(UI_TEMPLATE_LIBRARY_STORAGE_KEY);
    state.uiTemplateLibrary = normalizeUiTemplateLibrary(raw ? JSON.parse(raw) : null);
  } catch {
    state.uiTemplateLibrary = createDefaultUiTemplateLibrary();
  }
}

function saveUiTemplateLibraryState() {
  if (!state.uiTemplateLibrary) return;
  state.uiTemplateLibrary.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(UI_TEMPLATE_LIBRARY_STORAGE_KEY, JSON.stringify(state.uiTemplateLibrary));
  } catch {
    // ignore storage errors
  }
}

function applyUiTemplate(templateId, options = {}) {
  if (!state.uiCustomization || !state.uiTemplateLibrary) return false;
  const template = findUiTemplateById(templateId);
  if (!template) return false;

  state.uiTemplateLibrary.selectedId = template.id;
  state.uiCustomization = normalizeUiCustomization(template.customization);

  applyUiCustomization();
  applyStartupPanelPreference();
  applyShowcaseState();
  renderCustomizationControls();
  renderTopbar();
  saveUiCustomizationState();
  saveUiTemplateLibraryState();

  if (options.notify !== false) {
    notify(`Template applied: ${template.name}.`);
  }
  return true;
}

function saveCurrentUiTemplate(rawName) {
  if (!state.uiCustomization || !state.uiTemplateLibrary) return null;

  const typedName = String(rawName || "").trim().slice(0, 70);
  const fallbackName = `My Template ${state.uiTemplateLibrary.custom.length + 1}`;
  const nextName = typedName || fallbackName;
  const now = new Date().toISOString();

  const customTemplates = Array.isArray(state.uiTemplateLibrary.custom) ? state.uiTemplateLibrary.custom : [];
  const selectedCustom = customTemplates.find((template) => template.id === state.uiTemplateLibrary.selectedId);
  const shouldUpdateSelected =
    Boolean(selectedCustom) &&
    (!typedName || selectedCustom.name.toLowerCase() === nextName.toLowerCase());

  let finalTemplate = null;
  if (shouldUpdateSelected && selectedCustom) {
    selectedCustom.name = nextName;
    selectedCustom.customization = normalizeUiCustomization(state.uiCustomization);
    selectedCustom.updatedAt = now;
    finalTemplate = selectedCustom;
  } else {
    const blockedIds = new Set(getUiTemplateCatalog().map((template) => template.id));
    const newTemplate = {
      id: buildUniqueTemplateId(nextName, blockedIds),
      name: nextName,
      description: "",
      builtIn: false,
      createdAt: now,
      updatedAt: now,
      customization: normalizeUiCustomization(state.uiCustomization),
    };
    customTemplates.unshift(newTemplate);
    finalTemplate = newTemplate;
  }

  state.uiTemplateLibrary.custom = customTemplates.slice(0, 96);
  state.uiTemplateLibrary.selectedId = finalTemplate?.id || state.uiTemplateLibrary.selectedId;
  saveUiTemplateLibraryState();
  renderCustomizationControls();
  return finalTemplate;
}

function deleteSelectedCustomUiTemplate() {
  if (!state.uiTemplateLibrary) return false;
  const selectedId = String(state.uiTemplateLibrary.selectedId || "").trim();
  if (!selectedId) return false;

  const builtinIds = getBuiltinTemplateIdSet();
  if (builtinIds.has(selectedId)) return false;

  const custom = Array.isArray(state.uiTemplateLibrary.custom) ? state.uiTemplateLibrary.custom : [];
  const before = custom.length;
  state.uiTemplateLibrary.custom = custom.filter((template) => template.id !== selectedId);
  if (state.uiTemplateLibrary.custom.length === before) return false;

  const fallback = state.uiTemplateLibrary.custom[0]?.id || createBuiltinUiTemplates()[0]?.id || "";
  state.uiTemplateLibrary.selectedId = fallback;
  saveUiTemplateLibraryState();
  renderCustomizationControls();
  return true;
}

function parseUiTemplateImportPayload(payload) {
  const rows = [];
  if (Array.isArray(payload)) {
    rows.push(...payload);
  } else if (isPlainObject(payload)) {
    if (Array.isArray(payload.templates)) rows.push(...payload.templates);
    else if (isPlainObject(payload.template)) rows.push(payload.template);
    else rows.push(payload);
  }

  return rows
    .map((row, index) => normalizeUiTemplateEntry(row, index))
    .filter(Boolean);
}

function extractStylesheetImportPayload(payload) {
  if (!isPlainObject(payload)) return null;
  const fromRootUrl = String(payload.stylesheetUrl || payload.styleUrl || "").trim();
  const fromRootCss = String(payload.stylesheetCss || payload.styleCss || payload.cssText || "");
  const fromSheetObject = isPlainObject(payload.stylesheet) ? payload.stylesheet : null;
  const fromSheetUrl = String(fromSheetObject?.url || "").trim();
  const fromSheetCss = String(fromSheetObject?.cssText || fromSheetObject?.css || "");

  const url = fromRootUrl || fromSheetUrl;
  if (url) return { sourceType: "url", url };

  const cssText = fromRootCss || fromSheetCss;
  if (cssText.trim()) return { sourceType: "css", cssText };
  return null;
}

function importUiTemplatesFromText(rawText, sourceLabel = "text") {
  if (!state.uiTemplateLibrary) return 0;
  const text = String(rawText || "").trim();
  if (!text) {
    notify("Paste template JSON first.", "error");
    return 0;
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    notify("Template JSON is invalid.", "error");
    return 0;
  }

  const incoming = parseUiTemplateImportPayload(parsed);
  const stylesheetPayload = extractStylesheetImportPayload(parsed);
  if (!incoming.length) {
    if (!stylesheetPayload) {
      notify("No valid template payload found.", "error");
      return 0;
    }
  }

  const existingIds = new Set(getUiTemplateCatalog().map((template) => template.id));
  const existingNames = new Set(
    getUiTemplateCatalog().map((template) => String(template.name || "").trim().toLowerCase()).filter(Boolean),
  );

  let imported = 0;
  let latestId = "";
  for (const row of incoming) {
    const now = new Date().toISOString();
    let nextName = String(row.name || `Imported Template ${imported + 1}`).trim().slice(0, 70);
    if (!nextName) nextName = `Imported Template ${imported + 1}`;

    const baseName = nextName;
    let suffix = 2;
    while (existingNames.has(nextName.toLowerCase())) {
      nextName = `${baseName} ${suffix}`.slice(0, 70);
      suffix += 1;
    }
    existingNames.add(nextName.toLowerCase());

    const nextId =
      !row.id || existingIds.has(row.id) ? buildUniqueTemplateId(nextName, existingIds) : String(row.id);
    existingIds.add(nextId);

    state.uiTemplateLibrary.custom.unshift({
      ...row,
      id: nextId,
      name: nextName,
      builtIn: false,
      createdAt: row.createdAt || now,
      updatedAt: now,
      customization: normalizeUiCustomization(row.customization),
    });
    latestId = nextId;
    imported += 1;
  }

  state.uiTemplateLibrary.custom = state.uiTemplateLibrary.custom.slice(0, 96);
  if (latestId) state.uiTemplateLibrary.selectedId = latestId;
  saveUiTemplateLibraryState();

  let importedStylesheet = false;
  if (stylesheetPayload?.sourceType === "url" && stylesheetPayload.url) {
    state.uiStylesheet = normalizeUiStylesheetState({
      enabled: true,
      sourceType: "url",
      url: stylesheetPayload.url,
      cssText: "",
    });
    saveUiStylesheetState();
    applyUiStylesheetState();
    importedStylesheet = true;
  } else if (stylesheetPayload?.sourceType === "css" && stylesheetPayload.cssText) {
    state.uiStylesheet = normalizeUiStylesheetState({
      enabled: true,
      sourceType: "css",
      cssText: stylesheetPayload.cssText,
      url: "",
    });
    saveUiStylesheetState();
    applyUiStylesheetState();
    importedStylesheet = true;
  }

  renderCustomizationControls();
  if (imported > 0 && importedStylesheet) {
    notify(`Imported ${imported} template${imported === 1 ? "" : "s"} and community stylesheet from ${sourceLabel}.`);
  } else if (imported > 0) {
    notify(imported === 1 ? `Imported 1 template from ${sourceLabel}.` : `Imported ${imported} templates from ${sourceLabel}.`);
  } else if (importedStylesheet) {
    notify(`Imported community stylesheet from ${sourceLabel}.`);
  }
  return imported;
}

function exportUiTemplate(templateId) {
  const template = findUiTemplateById(templateId);
  if (!template) return false;

  const payload = {
    schemaVersion: 1,
    app: "ZeroGravityClaw",
    exportedAt: new Date().toISOString(),
    templates: [
      {
        id: template.id,
        name: template.name,
        description: template.description || "",
        customization: normalizeUiCustomization(template.customization),
      },
    ],
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${sanitizeTemplateId(template.name, "zgc-template")}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}

function toRgba(hex, alpha) {
  const value = String(hex || "").replace("#", "").trim();
  if (!/^[\da-fA-F]{6}$/.test(value)) return `rgba(255,255,255,${alpha})`;
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function setRootVar(name, value) {
  document.documentElement.style.setProperty(name, String(value));
}

function getVisiblePanelOrder() {
  if (!state.uiCustomization) return [...NAV_PANEL_DEFAULT_ORDER];
  const order = normalizeOrderedIds(state.uiCustomization.panels?.order, NAV_PANEL_DEFAULT_ORDER);
  const hidden = new Set(normalizeHiddenIds(state.uiCustomization.panels?.hidden, NAV_PANEL_DEFAULT_ORDER, order));
  const visible = order.filter((id) => !hidden.has(id));
  return visible.length ? visible : [order[0] || NAV_PANEL_DEFAULT_ORDER[0]];
}

function applyPanelCustomization() {
  if (!state.uiCustomization) return;
  const panels = state.uiCustomization.panels || { order: [...NAV_PANEL_DEFAULT_ORDER], hidden: [] };
  panels.order = normalizeOrderedIds(panels.order, NAV_PANEL_DEFAULT_ORDER);
  panels.hidden = normalizeHiddenIds(panels.hidden, NAV_PANEL_DEFAULT_ORDER, panels.order);

  const nav = el("panelNav");
  if (nav) {
    const buttons = new Map(
      Array.from(nav.querySelectorAll("button[data-target]")).map((button) => [button.dataset.target, button]),
    );
    const fragment = document.createDocumentFragment();
    panels.order.forEach((id) => {
      const button = buttons.get(id);
      if (button) fragment.appendChild(button);
    });
    buttons.forEach((button, id) => {
      if (!panels.order.includes(id)) fragment.appendChild(button);
    });
    nav.appendChild(fragment);
    const hiddenSet = new Set(panels.hidden);
    buttons.forEach((button, id) => {
      button.classList.toggle("nav-hidden", hiddenSet.has(id));
    });
  }

  const hiddenSet = new Set(panels.hidden);
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("panel-disabled", hiddenSet.has(panel.id));
  });

  document.querySelectorAll("[data-jump]").forEach((button) => {
    const targetId = button.dataset.jump;
    const hidden = Boolean(targetId && hiddenSet.has(targetId));
    button.classList.toggle("jump-hidden", hidden);
    if (button instanceof HTMLButtonElement) {
      button.disabled = hidden;
    }
  });

  if (state.panel && hiddenSet.has(state.panel)) {
    const fallback = getVisiblePanelOrder()[0];
    if (fallback) {
      switchPanel(fallback);
    }
  }
}

function applyOverviewModuleCustomization() {
  if (!state.uiCustomization) return;
  const modules = state.uiCustomization.overviewModules || {
    order: [...OVERVIEW_MODULE_DEFAULT_ORDER],
    hidden: [],
  };
  modules.order = normalizeOrderedIds(modules.order, OVERVIEW_MODULE_DEFAULT_ORDER);
  modules.hidden = normalizeHiddenIds(modules.hidden, OVERVIEW_MODULE_DEFAULT_ORDER, modules.order);

  const panel = el("panel-overview");
  if (!panel) return;
  const nodeMap = new Map(
    OVERVIEW_MODULE_DEFAULT_ORDER.map((id) => [id, document.getElementById(id)]).filter((row) => row[1]),
  );
  const fragment = document.createDocumentFragment();
  modules.order.forEach((id) => {
    const node = nodeMap.get(id);
    if (node) fragment.appendChild(node);
  });
  nodeMap.forEach((node, id) => {
    if (!modules.order.includes(id)) fragment.appendChild(node);
  });
  panel.appendChild(fragment);

  const hiddenSet = new Set(modules.hidden);
  modules.order.forEach((id) => {
    const node = nodeMap.get(id);
    if (node) node.classList.toggle("module-hidden", hiddenSet.has(id));
  });
}

function applyUiCustomization() {
  if (!state.uiCustomization) return;
  const custom = state.uiCustomization;

  setRootVar("--accent", custom.colors.primary);
  setRootVar("--accent-2", custom.colors.accent);
  setRootVar("--accent-3", custom.colors.tertiary);
  setRootVar("--text", custom.colors.text);
  setRootVar("--text-muted", custom.colors.muted);

  setRootVar("--ui-primary", custom.colors.primary);
  setRootVar("--ui-accent", custom.colors.accent);
  setRootVar("--ui-tertiary", custom.colors.tertiary);
  setRootVar("--ui-bg-start", custom.colors.bgStart);
  setRootVar("--ui-bg-mid", custom.colors.bgMid);
  setRootVar("--ui-bg-end", custom.colors.bgEnd);
  setRootVar("--ui-text", custom.colors.text);
  setRootVar("--ui-muted", custom.colors.muted);

  setRootVar("--ui-glass-blur", `${custom.glass.blur}px`);
  setRootVar("--ui-glass-saturation", `${custom.glass.saturation}%`);
  setRootVar("--ui-surface-alpha", custom.glass.surfaceAlpha);
  setRootVar("--ui-border-alpha", custom.glass.borderAlpha);
  setRootVar("--ui-surface-color", toRgba(custom.colors.bgMid, custom.glass.surfaceAlpha));
  setRootVar("--ui-border-color", toRgba(custom.colors.accent, custom.glass.borderAlpha));
  setRootVar("--ui-border-strong", toRgba(custom.colors.tertiary, Math.min(0.95, custom.glass.borderAlpha + 0.18)));

  setRootVar("--ui-sidebar-width", `${custom.layout.sidebarWidth}px`);
  setRootVar("--ui-max-width", `${custom.layout.maxWidth}px`);
  setRootVar("--ui-gap", `${custom.layout.gap}px`);
  setRootVar("--ui-radius", `${custom.layout.radius}px`);
  setRootVar("--ui-card-padding", `${custom.layout.cardPadding}px`);

  setRootVar("--ui-font-scale", custom.typography.baseScale);
  setRootVar("--ui-heading-scale", custom.typography.headingScale);
  setRootVar("--font-main", `'${custom.typography.mainFont}', "Avenir Next", sans-serif`);
  setRootVar("--font-display", `'${custom.typography.displayFont}', "Playfair Display", serif`);
  setRootVar("--font-mono", `'${custom.typography.monoFont}', "JetBrains Mono", monospace`);

  setRootVar("--ui-bg-image", custom.backgroundImageUrl ? `url("${custom.backgroundImageUrl.replace(/"/g, '\\"')}")` : "none");
  setRootVar("--ui-bg-image-opacity", custom.backgroundImageUrl ? custom.backgroundImageOpacity : 0);
  setRootVar(
    "--ui-bg-overlay-alpha",
    custom.backgroundImageUrl ? (1 - custom.backgroundImageOpacity).toFixed(2) : "0.22",
  );

  document.body.classList.remove("layout-balanced", "layout-focus", "layout-studio");
  document.body.classList.add(`layout-${custom.layout.mode}`);
  document.body.classList.toggle("motion-off", !custom.effects.motion);
  document.body.classList.toggle("hide-orbs", !custom.effects.showOrbs);

  applyPanelCustomization();
  applyOverviewModuleCustomization();
}

function applyStartupPanelPreference() {
  if (!state.uiCustomization) return;
  const preferred = String(state.uiCustomization.identity?.startupPanel || "").trim();
  if (!preferred) return;
  const visible = getVisiblePanelOrder();
  const panelId = visible.includes(preferred) ? preferred : visible[0];
  if (panelId) {
    switchPanel(panelId);
  }
}

async function syncUiCustomizationTheme() {
  if (!state.uiCustomization) return;
  const custom = state.uiCustomization;
  const fallbackTheme = state.overview?.settings?.theme || {};
  const dashboardName =
    custom.identity.dashboardName ||
    fallbackTheme.dashboardName ||
    "ZeroGravityClaw";
  const avatarEmoji = custom.identity.avatarEmoji || fallbackTheme.avatarEmoji || "🪐";

  try {
    await api("/api/theme", {
      method: "PUT",
      body: JSON.stringify({
        dashboardName,
        avatarEmoji,
        primaryColor: custom.colors.primary,
        accentColor: custom.colors.accent,
        backgroundColor: custom.colors.bgStart,
        cardColor: toRgba(custom.colors.bgMid, custom.glass.surfaceAlpha),
        fontFamily: custom.typography.mainFont,
      }),
    });
  } catch {
    // local customization remains active even if server sync fails
  }
}

function createDefaultCommandState() {
  return {
    selectedTaskId: "",
    notes: "",
    plans: [],
    chatActions: [],
    browserActions: [],
    money: {
      spendable: 0,
      receivable: 0,
      pipeline: 0,
      confidence: 40,
      monthlyExpense: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

function normalizeCommandState(raw) {
  const defaults = createDefaultCommandState();
  if (!raw || typeof raw !== "object") return defaults;
  return {
    ...defaults,
    ...raw,
    plans: Array.isArray(raw.plans) ? raw.plans : defaults.plans,
    chatActions: Array.isArray(raw.chatActions) ? raw.chatActions : defaults.chatActions,
    browserActions: Array.isArray(raw.browserActions) ? raw.browserActions : defaults.browserActions,
    money: {
      ...defaults.money,
      ...(raw.money || {}),
    },
  };
}

function initCommandState() {
  try {
    const raw = localStorage.getItem(COMMAND_STORAGE_KEY);
    state.command = normalizeCommandState(raw ? JSON.parse(raw) : null);
  } catch {
    state.command = createDefaultCommandState();
  }
}

function saveCommandState() {
  if (!state.command) return;
  state.command.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(COMMAND_STORAGE_KEY, JSON.stringify(state.command));
  } catch {
    // ignore storage errors
  }
}

function normalizeActionTitle(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildActionItemsFromText(input, source) {
  const text = String(input || "").trim();
  if (!text) return [];
  const rows = text
    .split(/\n+/)
    .map((row) => row.trim())
    .filter(Boolean);

  const imperativeHints =
    /\b(add|apply|book|build|buy|call|check|clean|collect|complete|contact|create|draft|email|fill|follow up|launch|pay|post|publish|read|reply|research|review|schedule|send|submit|update|watch|write)\b/i;
  const explicitAction = /\b(todo|to do|action item|follow[-\s]?up|next step|urgent|must|should|need to)\b/i;
  const urlLike = /\bhttps?:\/\/\S+/i;
  const items = [];

  for (const row of rows) {
    const candidates = row
      .split(/[.;](?=\s+[A-Z0-9]|$)/g)
      .map((part) => part.trim())
      .filter(Boolean);

    for (const candidate of candidates) {
      if (candidate.length < 8) continue;
      if (!(imperativeHints.test(candidate) || explicitAction.test(candidate) || urlLike.test(candidate))) continue;

      const cleaned = candidate
        .replace(/^\s*[-*•\d.)]+\s*/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleaned) continue;

      items.push({
        id: makeItemId("action"),
        title: cleaned.slice(0, 170),
        source,
        status: "todo",
        createdAt: new Date().toISOString(),
      });
    }
  }

  return items.slice(0, 40);
}

function mergeActions(targetKey, incoming) {
  if (!state.command || !Array.isArray(incoming) || !incoming.length) return 0;
  const bucket = Array.isArray(state.command[targetKey]) ? state.command[targetKey] : [];
  const seen = new Set(bucket.map((item) => normalizeActionTitle(item.title)));
  let added = 0;
  for (const row of incoming) {
    const key = normalizeActionTitle(row.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    bucket.unshift(row);
    added += 1;
  }
  state.command[targetKey] = bucket.slice(0, 180);
  return added;
}

function captureChatActions(userMessage, agentMessage) {
  if (!state.command) return;
  const combined = `${String(userMessage || "")}\n${String(agentMessage || "")}`;
  const items = buildActionItemsFromText(combined, "chat");
  if (!items.length) return;
  const added = mergeActions("chatActions", items.slice(0, 10));
  if (!added) return;
  saveCommandState();
  renderCommandDesk();
}

function buildAutonomousPlan(task) {
  const title = String(task?.title || "Task").trim();
  const details = String(task?.details || "").trim();
  const lower = `${title} ${details}`.toLowerCase();

  const subtasks = [
    "Define the exact deliverable and done criteria in one sentence.",
    "Collect required links, files, and account access in one working folder.",
    "Run the fastest first action that can be completed in 20 minutes.",
    "Execute highest-impact step and log proof of completion.",
    "Prepare follow-up message/update and schedule next checkpoint.",
  ];

  if (/\b(form|application|submit|upload)\b/.test(lower)) {
    subtasks.unshift("List every required field/document and mark missing items.");
    subtasks.push("Submit the form, save confirmation screenshot, and schedule follow-up.");
  }
  if (/\b(content|post|youtube|social|marketing|ad)\b/.test(lower)) {
    subtasks.unshift("Draft 3 hooks and select one with highest conversion potential.");
    subtasks.push("Repurpose the final asset into at least 2 additional channels.");
  }
  if (/\bgrant|investor|fund|pitch|sponsor|donation\b/.test(lower)) {
    subtasks.unshift("Build a target list of 10 aligned contacts and score by fit.");
    subtasks.push("Send first outreach wave and schedule follow-up sequence.");
  }
  if (/\bcredit|identity|dispute|fraud|theft\b/.test(lower)) {
    subtasks.unshift("Create incident timeline and gather all supporting documents.");
    subtasks.push("Track bureau/case responses with deadlines and escalation path.");
  }

  const guidance = [
    "Work in one focused sprint first to create momentum.",
    "Batch similar actions together to reduce context switching.",
    "Automate repeated follow-ups with templates and scheduled reminders.",
  ];

  const scripts = [
    "Outreach template: Hi [Name], I help [audience] achieve [result]. Quick ask: [specific request].",
    "Follow-up template: Checking in on [topic]. Key update: [progress]. Next step: [ask].",
    "Progress update template: Completed [X], blocked by [Y], next move [Z] by [date].",
  ];

  const resources = [
    "Create a single source-of-truth note with links + deadlines.",
    "Track execution in Planner with `todo -> in_progress -> done` flow.",
    "Use calendar blocks and reminders for all external dependencies.",
  ];

  const contacts = [
    "Decision-maker or approver",
    "Implementation helper (assistant/ops/contact)",
    "Accountability reviewer (Tiffanie checkpoint)",
  ];

  return {
    id: makeItemId("plan"),
    taskId: task?.id || "",
    taskTitle: title,
    createdAt: new Date().toISOString(),
    subtasks: subtasks.slice(0, 10),
    guidance,
    scripts,
    resources,
    contacts,
  };
}

function getEntitlements() {
  return state.overview?.entitlements || null;
}

function isFeatureEnabled(feature) {
  const ent = getEntitlements();
  if (!ent || !feature) return true;
  return Boolean(ent.featureFlags?.[feature]);
}

function getFeatureLockReason(feature) {
  const ent = getEntitlements();
  if (!ent || !feature) return "";
  const row = (ent.lockedFeatures || []).find((item) => item.feature === feature);
  return row?.reason || "Upgrade required.";
}

function getRequiredPlan(feature) {
  const ent = getEntitlements();
  if (!ent || !feature) return "";
  const row = (ent.lockedFeatures || []).find((item) => item.feature === feature);
  return row?.requiredPlan || "";
}

function requireFeatureOrNotify(feature, contextLabel) {
  if (isFeatureEnabled(feature)) return true;
  const required = getRequiredPlan(feature);
  const reason = getFeatureLockReason(feature);
  notify(`${contextLabel} locked${required ? ` (${required})` : ""}: ${reason}`, "error");
  return false;
}

function getRefreshIntervalMs() {
  return document.visibilityState === "visible" ? POLL_ACTIVE_MS : POLL_IDLE_MS;
}

function startRefreshLoop() {
  if (refreshTicker) {
    clearInterval(refreshTicker);
  }

  refreshTicker = setInterval(() => {
    refreshAll({ quiet: true });
  }, getRefreshIntervalMs());
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(`${API}${path}`, { ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const message = isJson ? payload.error || JSON.stringify(payload) : payload;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return payload;
}

function notify(message, type = "info") {
  const rack = el("toastRack");
  if (!rack) return;

  const toast = document.createElement("div");
  toast.className = `toast${type === "error" ? " error" : ""}`;
  toast.textContent = message;
  rack.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function bindNavigation() {
  const nav = el("panelNav");
  if (!nav) return;

  nav.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-target]");
    if (!button) return;
    switchPanel(button.dataset.target);
  });

  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      switchPanel(button.dataset.jump);
    });
  });
}

function switchPanel(panelId) {
  if (state.uiCustomization?.panels?.hidden?.includes(panelId)) {
    notify("That panel is hidden in Customization Studio.", "error");
    return;
  }
  state.panel = panelId;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.target === panelId);
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === panelId);
  });
  if (panelId === "panel-life") {
    renderLife();
  }
  applyExperienceDecorations();
}

function bindGeneralActions() {
  el("refreshAllBtn")?.addEventListener("click", () => refreshAll());
  el("refreshRunsBtn")?.addEventListener("click", () => refreshAll());
  el("refreshSystemBtn")?.addEventListener("click", () => refreshAll());
  el("taskFilter")?.addEventListener("change", () => renderPlanner());

  el("setMainAgentAvatarBtn")?.addEventListener("click", () => {
    const status = state.overview?.status || {};
    const avatarKey = getPrimaryAgentAvatarKey(status);
    const label = getPrimaryAgentLabel(status);
    const current = getAgentAvatarUrl(avatarKey);
    const next = window.prompt(`Set avatar URL for ${label}:`, current || "");
    if (next === null) return;
    const normalized = normalizeImageUrl(next);
    if (!normalized) {
      clearAgentAvatarUrl(avatarKey);
      renderOverviewPanel();
      notify("Main agent avatar removed.");
      return;
    }
    setAgentAvatarUrl(avatarKey, normalized);
    renderOverviewPanel();
    notify("Main agent avatar updated.");
  });

  el("uploadMainAgentAvatarBtn")?.addEventListener("click", () => {
    const status = state.overview?.status || {};
    const avatarKey = getPrimaryAgentAvatarKey(status);
    const label = getPrimaryAgentLabel(status);
    const picker = el("agentAvatarFileInput");
    if (!(picker instanceof HTMLInputElement)) return;
    picker.dataset.agentAvatarKey = avatarKey;
    picker.dataset.agentName = label;
    picker.click();
  });

  el("clearMainAgentAvatarBtn")?.addEventListener("click", () => {
    const status = state.overview?.status || {};
    const avatarKey = getPrimaryAgentAvatarKey(status);
    if (clearAgentAvatarUrl(avatarKey)) {
      renderOverviewPanel();
      notify("Main agent avatar cleared.");
    }
  });
}

function bindCommandActions() {
  el("overviewTaskSelect")?.addEventListener("change", (event) => {
    if (!state.command) return;
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    state.command.selectedTaskId = target.value;
    saveCommandState();
  });

  el("overviewAddQuickTaskBtn")?.addEventListener("click", async () => {
    const input = el("overviewQuickTaskInput");
    if (!(input instanceof HTMLInputElement)) return;
    const title = input.value.trim();
    if (!title) {
      notify("Add a quick task title first.", "error");
      return;
    }

    try {
      const task = await api("/api/control/tasks", {
        method: "POST",
        body: JSON.stringify({
          title,
          details: "Quick capture from Task Desk",
          priority: "high",
          tags: ["task-desk"],
        }),
      });
      if (state.command) {
        state.command.selectedTaskId = task.id;
        saveCommandState();
      }
      input.value = "";
      notify("Quick task added.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("overviewBuildPlanBtn")?.addEventListener("click", () => {
    if (!state.command) return;
    const tasks = state.overview?.tasks || [];
    const selected = tasks.find((task) => task.id === state.command.selectedTaskId);
    const quickTitle = String(el("overviewQuickTaskInput")?.value || "").trim();
    const sourceTask =
      selected ||
      (quickTitle
        ? {
            id: "",
            title: quickTitle,
            details: "Captured from Task Desk",
          }
        : null);

    if (!sourceTask) {
      notify("Pick or add a task first.", "error");
      return;
    }

    const plan = buildAutonomousPlan(sourceTask);
    state.command.plans.unshift(plan);
    state.command.plans = state.command.plans.slice(0, 40);
    saveCommandState();
    renderCommandDesk();
    notify("Autonomous plan generated.");
  });

  el("overviewPushSubtasksBtn")?.addEventListener("click", async () => {
    if (!state.command) return;
    const plan = state.command.plans[0];
    if (!plan) {
      notify("Generate a plan first.", "error");
      return;
    }

    try {
      const batch = plan.subtasks.slice(0, 8);
      await Promise.all(
        batch.map((step) =>
          api("/api/control/tasks", {
            method: "POST",
            body: JSON.stringify({
              title: step,
              details: `Subtask from plan: ${plan.taskTitle}`,
              priority: "medium",
              tags: ["autoplan", "subtask"],
            }),
          }),
        ),
      );
      notify(`Pushed ${batch.length} subtasks to Planner.`);
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("overviewImportChatActionsBtn")?.addEventListener("click", () => {
    if (!state.command) return;
    const text = String(el("overviewChatImportInput")?.value || "").trim();
    if (!text) {
      notify("Paste chat content first.", "error");
      return;
    }
    const items = buildActionItemsFromText(text, "chat");
    const added = mergeActions("chatActions", items);
    saveCommandState();
    renderCommandDesk();
    notify(added ? `${added} action items imported.` : "No new action items found.");
  });

  el("overviewImportBrowserActionsBtn")?.addEventListener("click", () => {
    if (!state.command) return;
    const text = String(el("overviewBrowserImportInput")?.value || "").trim();
    if (!text) {
      notify("Paste browser/tab content first.", "error");
      return;
    }
    const items = buildActionItemsFromText(text, "browser");
    const added = mergeActions("browserActions", items);
    saveCommandState();
    renderCommandDesk();
    notify(added ? `${added} browser actions imported.` : "No new browser actions found.");
  });

  el("overviewActionFeedList")?.addEventListener("click", async (event) => {
    if (!state.command) return;
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const source = button.dataset.source;
    const itemId = button.dataset.itemId;
    if (!source || !itemId) return;

    const key = source === "browser" ? "browserActions" : "chatActions";
    const rows = state.command[key] || [];
    const row = rows.find((item) => item.id === itemId);
    if (!row) return;

    if (button.dataset.action === "toggle-action-done") {
      row.status = row.status === "done" ? "todo" : "done";
      saveCommandState();
      renderCommandDesk();
      return;
    }

    if (button.dataset.action === "delete-action-item") {
      state.command[key] = rows.filter((item) => item.id !== itemId);
      saveCommandState();
      renderCommandDesk();
      return;
    }

    if (button.dataset.action === "add-action-task") {
      try {
        await api("/api/control/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: row.title.slice(0, 120),
            details: `Captured from ${source} action feed`,
            priority: "medium",
            tags: ["captured-action", source],
          }),
        });
        row.status = "done";
        saveCommandState();
        renderCommandDesk();
        notify("Action pushed to Planner.");
        await refreshAll({ quiet: true });
      } catch (error) {
        notify(error.message, "error");
      }
    }
  });

  el("overviewSaveMoneyBtn")?.addEventListener("click", () => {
    if (!state.command) return;
    const read = (id) => Number(el(id)?.value || 0);
    state.command.money = {
      spendable: Math.max(0, read("overviewMoneySpendableInput")),
      receivable: Math.max(0, read("overviewMoneyReceivableInput")),
      pipeline: Math.max(0, read("overviewMoneyPipelineInput")),
      confidence: Math.max(0, Math.min(100, read("overviewMoneyConfidenceInput"))),
      monthlyExpense: Math.max(0, read("overviewMoneyExpenseInput")),
    };
    saveCommandState();
    renderCommandDesk();
    notify("Money model saved.");
  });

  el("overviewSaveNotesBtn")?.addEventListener("click", () => {
    if (!state.command) return;
    const text = String(el("overviewNotesInput")?.value || "").trim();
    state.command.notes = text;
    saveCommandState();
    renderCommandDesk();
    notify("Task desk notes saved.");
  });
}

function updateUiCustomizationFromControl(controlId, rawValue) {
  if (!state.uiCustomization) return;
  const custom = state.uiCustomization;

  switch (controlId) {
    case "customDashboardNameInput":
      custom.identity.dashboardName = String(rawValue || "").trim();
      break;
    case "customAvatarInput":
      custom.identity.avatarEmoji = String(rawValue || "").trim().slice(0, 4);
      break;
    case "customAvatarImageInput":
      custom.identity.avatarImageUrl = String(rawValue || "").trim();
      break;
    case "customStartupPanelSelect":
      custom.identity.startupPanel = NAV_PANEL_DEFAULT_ORDER.includes(String(rawValue))
        ? String(rawValue)
        : custom.identity.startupPanel;
      break;
    case "customTopbarTitleInput":
      custom.identity.topbarTitle = String(rawValue || "").trim().slice(0, 90);
      break;
    case "customTopbarSubtitleInput":
      custom.identity.topbarSubtitle = String(rawValue || "").trim().slice(0, 140);
      break;
    case "customHeroKickerInput":
      custom.identity.heroKicker = String(rawValue || "").trim().slice(0, 60);
      break;
    case "customHeroTitleInput":
      custom.identity.heroTitle = String(rawValue || "").trim().slice(0, 120);
      break;
    case "customHeroSubtitleInput":
      custom.identity.heroSubtitle = String(rawValue || "").trim().slice(0, 260);
      break;
    case "customLayoutModeSelect":
      custom.layout.mode = ["balanced", "focus", "studio"].includes(String(rawValue)) ? String(rawValue) : "balanced";
      break;
    case "customPresetSelect":
      custom.presetId = String(rawValue || custom.presetId || "rose_glass");
      break;
    case "customPrimaryColorInput":
      custom.colors.primary = String(rawValue || custom.colors.primary);
      break;
    case "customAccentColorInput":
      custom.colors.accent = String(rawValue || custom.colors.accent);
      break;
    case "customTertiaryColorInput":
      custom.colors.tertiary = String(rawValue || custom.colors.tertiary);
      break;
    case "customBgStartInput":
      custom.colors.bgStart = String(rawValue || custom.colors.bgStart);
      break;
    case "customBgMidInput":
      custom.colors.bgMid = String(rawValue || custom.colors.bgMid);
      break;
    case "customBgEndInput":
      custom.colors.bgEnd = String(rawValue || custom.colors.bgEnd);
      break;
    case "customTextColorInput":
      custom.colors.text = String(rawValue || custom.colors.text);
      break;
    case "customMutedColorInput":
      custom.colors.muted = String(rawValue || custom.colors.muted);
      break;
    case "customBgImageUrlInput":
      custom.backgroundImageUrl = String(rawValue || "").trim();
      break;
    case "customBgImageOpacityRange":
      custom.backgroundImageOpacity = clampNumber(rawValue, 0, 0.85, custom.backgroundImageOpacity);
      break;
    case "customGlassBlurRange":
      custom.glass.blur = clampNumber(rawValue, 8, 50, custom.glass.blur);
      break;
    case "customGlassSaturationRange":
      custom.glass.saturation = clampNumber(rawValue, 80, 220, custom.glass.saturation);
      break;
    case "customSurfaceOpacityRange":
      custom.glass.surfaceAlpha = clampNumber(rawValue, 0.3, 0.95, custom.glass.surfaceAlpha);
      break;
    case "customBorderAlphaRange":
      custom.glass.borderAlpha = clampNumber(rawValue, 0.1, 0.9, custom.glass.borderAlpha);
      break;
    case "customSidebarWidthRange":
      custom.layout.sidebarWidth = clampNumber(rawValue, 240, 430, custom.layout.sidebarWidth);
      break;
    case "customMaxWidthRange":
      custom.layout.maxWidth = clampNumber(rawValue, 1180, 2200, custom.layout.maxWidth);
      break;
    case "customGapRange":
      custom.layout.gap = clampNumber(rawValue, 6, 30, custom.layout.gap);
      break;
    case "customRadiusRange":
      custom.layout.radius = clampNumber(rawValue, 6, 34, custom.layout.radius);
      break;
    case "customCardPaddingRange":
      custom.layout.cardPadding = clampNumber(rawValue, 8, 24, custom.layout.cardPadding);
      break;
    case "customBaseScaleRange":
      custom.typography.baseScale = clampNumber(rawValue, 0.88, 1.18, custom.typography.baseScale);
      break;
    case "customHeadingScaleRange":
      custom.typography.headingScale = clampNumber(rawValue, 0.9, 1.25, custom.typography.headingScale);
      break;
    case "customMainFontSelect":
      custom.typography.mainFont = String(rawValue || custom.typography.mainFont);
      break;
    case "customDisplayFontSelect":
      custom.typography.displayFont = String(rawValue || custom.typography.displayFont);
      break;
    case "customMonoFontSelect":
      custom.typography.monoFont = String(rawValue || custom.typography.monoFont);
      break;
    case "customMotionToggle":
      custom.effects.motion = Boolean(rawValue);
      break;
    case "customAmbientToggle":
      custom.effects.ambientFx = Boolean(rawValue);
      break;
    case "customOrbsToggle":
      custom.effects.showOrbs = Boolean(rawValue);
      break;
    default:
      break;
  }
}

function bindCustomizationActions() {
  const form = el("customizationForm");
  if (!form) return;

  bindCustomOrderListInteractions("customPanelNavList", "panels");
  bindCustomOrderListInteractions("customOverviewModuleList", "overviewModules");

  const applyCustomizationAndPersist = (options = {}) => {
    applyUiCustomization();
    applyShowcaseState();
    renderTopbar();
    renderOverviewPanel();
    if (options.applyStartupPanel) {
      applyStartupPanelPreference();
    }
    renderCustomizationControls();
    saveUiCustomizationState();
  };

  const applyLive = (target) => {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;
    if (target.closest("[data-customization-skip-live='true']")) return;
    const rawValue =
      target instanceof HTMLInputElement && target.type === "checkbox" ? target.checked : target.value;
    updateUiCustomizationFromControl(target.id, rawValue);
    applyCustomizationAndPersist({ applyStartupPanel: target.id === "customStartupPanelSelect" });
  };

  form.addEventListener("input", (event) => {
    applyLive(event.target);
  });
  form.addEventListener("change", (event) => {
    applyLive(event.target);
  });

  el("customUploadAvatarBtn")?.addEventListener("click", () => {
    const input = el("customAvatarImageFileInput");
    if (input instanceof HTMLInputElement) {
      input.click();
    }
  });

  el("customAvatarImageFileInput")?.addEventListener("change", async (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!state.uiCustomization) return;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_AVATAR_UPLOAD_BYTES) {
      notify("Use an avatar image under 2MB.", "error");
      input.value = "";
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      state.uiCustomization.identity.avatarImageUrl = dataUrl;
      applyCustomizationAndPersist();
      notify("Profile photo updated.");
    } catch (error) {
      notify(error.message || "Could not read profile photo.", "error");
    } finally {
      input.value = "";
    }
  });

  el("customClearAvatarImageBtn")?.addEventListener("click", () => {
    if (!state.uiCustomization) return;
    state.uiCustomization.identity.avatarImageUrl = "";
    applyCustomizationAndPersist();
    notify("Profile photo removed.");
  });

  el("customApplyPresetBtn")?.addEventListener("click", () => {
    if (!state.uiCustomization) return;
    const select = el("customPresetSelect");
    const presetId =
      select instanceof HTMLSelectElement && select.value in UI_PRESETS ? select.value : "rose_glass";
    const preset = UI_PRESETS[presetId] || UI_PRESETS.rose_glass;
    state.uiCustomization.presetId = presetId;
    state.uiCustomization.colors = {
      ...state.uiCustomization.colors,
      ...preset.colors,
    };
    applyCustomizationAndPersist();
    notify(`${preset.label} preset applied.`);
  });

  el("customSaveBtn")?.addEventListener("click", async () => {
    saveUiCustomizationState();
    await syncUiCustomizationTheme();
    renderTopbar();
    notify("Customization saved.");
  });

  el("customResetBtn")?.addEventListener("click", async () => {
    state.uiCustomization = createDefaultUiCustomization();
    applyUiCustomization();
    applyStartupPanelPreference();
    applyShowcaseState();
    renderOverviewPanel();
    renderCustomizationControls();
    renderTopbar();
    saveUiCustomizationState();
    await syncUiCustomizationTheme();
    notify("Customization reset to defaults.");
  });

  el("customTemplateSelect")?.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLSelectElement) || !state.uiTemplateLibrary) return;
    const selectedId = String(event.target.value || "").trim();
    if (!selectedId) return;
    state.uiTemplateLibrary.selectedId = selectedId;
    saveUiTemplateLibraryState();
    renderCustomizationControls();
  });

  el("customApplyTemplateBtn")?.addEventListener("click", () => {
    const select = el("customTemplateSelect");
    const selectedId =
      select instanceof HTMLSelectElement
        ? String(select.value || "").trim()
        : String(state.uiTemplateLibrary?.selectedId || "").trim();
    if (!selectedId) {
      notify("Select a template first.", "error");
      return;
    }
    if (!applyUiTemplate(selectedId)) {
      notify("Could not apply that template.", "error");
    }
  });

  el("customSaveTemplateBtn")?.addEventListener("click", () => {
    const name = String(el("customTemplateNameInput")?.value || "").trim();
    const template = saveCurrentUiTemplate(name);
    if (!template) {
      notify("Could not save template.", "error");
      return;
    }
    notify(`Template saved: ${template.name}.`);
  });

  el("customDeleteTemplateBtn")?.addEventListener("click", () => {
    if (!state.uiTemplateLibrary) return;
    const selectedId = String(state.uiTemplateLibrary.selectedId || "");
    if (!selectedId) {
      notify("Select a template first.", "error");
      return;
    }
    if (getBuiltinTemplateIdSet().has(selectedId)) {
      notify("Preset templates cannot be deleted.", "error");
      return;
    }
    const removed = deleteSelectedCustomUiTemplate();
    if (!removed) {
      notify("Template could not be deleted.", "error");
      return;
    }
    notify("Custom template deleted.");
  });

  el("customExportTemplateBtn")?.addEventListener("click", () => {
    const select = el("customTemplateSelect");
    const selectedId =
      select instanceof HTMLSelectElement
        ? String(select.value || "").trim()
        : String(state.uiTemplateLibrary?.selectedId || "").trim();
    if (!selectedId) {
      notify("Select a template first.", "error");
      return;
    }
    const template = findUiTemplateById(selectedId);
    if (!template || !exportUiTemplate(selectedId)) {
      notify("Could not export template.", "error");
      return;
    }
    notify(`Template exported: ${template.name}.`);
  });

  el("customImportTemplateBtn")?.addEventListener("click", () => {
    const text = String(el("customTemplateImportInput")?.value || "").trim();
    importUiTemplatesFromText(text, "text");
  });

  el("customImportTemplateFileBtn")?.addEventListener("click", () => {
    const input = el("customTemplateFileInput");
    if (input instanceof HTMLInputElement) {
      input.click();
    }
  });

  el("customTemplateFileInput")?.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      importUiTemplatesFromText(text, file.name || "file");
      input.value = "";
    };
    reader.onerror = () => {
      notify("Template file could not be read.", "error");
      input.value = "";
    };
    reader.readAsText(file);
  });

  el("customApplyStylesheetUrlBtn")?.addEventListener("click", () => {
    const url = String(el("customStylesheetUrlInput")?.value || "").trim();
    setUiStylesheetFromUrl(url);
  });

  el("customApplyStylesheetCssBtn")?.addEventListener("click", () => {
    const cssText = String(el("customStylesheetCssInput")?.value || "");
    setUiStylesheetFromCss(cssText);
  });

  el("customDisableStylesheetBtn")?.addEventListener("click", () => {
    disableUiStylesheet();
  });

  el("customClearStylesheetCssBtn")?.addEventListener("click", () => {
    const input = el("customStylesheetCssInput");
    if (input instanceof HTMLTextAreaElement) {
      input.value = "";
    }
    const current = state.uiStylesheet || createDefaultUiStylesheetState();
    state.uiStylesheet = normalizeUiStylesheetState({
      ...(state.uiStylesheet || createDefaultUiStylesheetState()),
      cssText: "",
      enabled: current.sourceType === "css" ? false : current.enabled,
    });
    saveUiStylesheetState();
    applyUiStylesheetState();
    renderCustomizationControls();
    notify("CSS text cleared.");
  });

  el("customImportStylesheetFileBtn")?.addEventListener("click", () => {
    const input = el("customStylesheetFileInput");
    if (input instanceof HTMLInputElement) {
      input.click();
    }
  });

  el("customStylesheetFileInput")?.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const cssText = String(reader.result || "");
      if (cssText.trim()) {
        setUiStylesheetFromCss(cssText);
      } else {
        notify("Selected stylesheet file was empty.", "error");
      }
      input.value = "";
    };
    reader.onerror = () => {
      notify("Stylesheet file could not be read.", "error");
      input.value = "";
    };
    reader.readAsText(file);
  });
}

function reorderById(list, sourceId, targetId, placeAfter = false) {
  if (!Array.isArray(list)) return list;
  const sourceIndex = list.indexOf(sourceId);
  const targetIndex = list.indexOf(targetId);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return list;

  const next = [...list];
  const [item] = next.splice(sourceIndex, 1);
  let insertionIndex = targetIndex;
  if (placeAfter && sourceIndex < targetIndex) {
    insertionIndex = targetIndex;
  } else if (placeAfter && sourceIndex > targetIndex) {
    insertionIndex = targetIndex + 1;
  } else if (!placeAfter && sourceIndex < targetIndex) {
    insertionIndex = targetIndex - 1;
  }
  next.splice(Math.max(0, insertionIndex), 0, item);
  return next;
}

function bindCustomOrderListInteractions(containerId, scopeKey) {
  const container = el(containerId);
  if (!container) return;

  let draggingId = "";

  container.addEventListener("dragstart", (event) => {
    const item = event.target.closest(".custom-order-item");
    if (!item) return;
    draggingId = item.dataset.itemId || "";
    if (!draggingId) return;
    item.classList.add("dragging");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggingId);
    }
  });

  container.addEventListener("dragend", () => {
    draggingId = "";
    container.querySelectorAll(".custom-order-item.dragging").forEach((node) => node.classList.remove("dragging"));
    container.querySelectorAll(".custom-order-item.drag-over").forEach((node) => node.classList.remove("drag-over"));
  });

  container.addEventListener("dragover", (event) => {
    const target = event.target.closest(".custom-order-item");
    if (!target || !draggingId) return;
    event.preventDefault();
    container.querySelectorAll(".custom-order-item.drag-over").forEach((node) => node.classList.remove("drag-over"));
    target.classList.add("drag-over");
  });

  container.addEventListener("drop", (event) => {
    const target = event.target.closest(".custom-order-item");
    if (!target || !draggingId || !state.uiCustomization) return;
    event.preventDefault();
    const targetId = target.dataset.itemId || "";
    if (!targetId || targetId === draggingId) return;

    const rect = target.getBoundingClientRect();
    const placeAfter = event.clientY > rect.top + rect.height / 2;

    if (scopeKey === "panels") {
      state.uiCustomization.panels.order = reorderById(
        normalizeOrderedIds(state.uiCustomization.panels.order, NAV_PANEL_DEFAULT_ORDER),
        draggingId,
        targetId,
        placeAfter,
      );
    } else {
      state.uiCustomization.overviewModules.order = reorderById(
        normalizeOrderedIds(state.uiCustomization.overviewModules.order, OVERVIEW_MODULE_DEFAULT_ORDER),
        draggingId,
        targetId,
        placeAfter,
      );
    }

    saveUiCustomizationState();
    applyUiCustomization();
    renderCustomizationControls();
  });

  container.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.dataset.action !== "toggle-custom-visibility") return;
    const itemId = input.dataset.itemId || "";
    if (!itemId || !state.uiCustomization) return;

    if (scopeKey === "panels") {
      const hidden = new Set(state.uiCustomization.panels.hidden || []);
      if (input.checked) hidden.delete(itemId);
      else hidden.add(itemId);

      const order = normalizeOrderedIds(state.uiCustomization.panels.order, NAV_PANEL_DEFAULT_ORDER);
      if (hidden.size >= order.length) {
        notify("At least one panel must remain visible.", "error");
        input.checked = true;
        return;
      }
      state.uiCustomization.panels.hidden = Array.from(hidden);
    } else {
      const hidden = new Set(state.uiCustomization.overviewModules.hidden || []);
      if (input.checked) hidden.delete(itemId);
      else hidden.add(itemId);

      const order = normalizeOrderedIds(state.uiCustomization.overviewModules.order, OVERVIEW_MODULE_DEFAULT_ORDER);
      if (hidden.size >= order.length) {
        notify("At least one Overview module must remain visible.", "error");
        input.checked = true;
        return;
      }
      state.uiCustomization.overviewModules.hidden = Array.from(hidden);
    }

    saveUiCustomizationState();
    applyUiCustomization();
    renderCustomizationControls();
  });
}

function renderCustomOrderList(containerId, scopeKey, order, hidden, labels) {
  const container = el(containerId);
  if (!container) return;
  const hiddenSet = new Set(hidden || []);
  container.innerHTML = (order || [])
    .map((id) => {
      const label = labels[id] || id;
      const checked = !hiddenSet.has(id);
      return `
        <article class="custom-order-item" draggable="true" data-scope="${safe(scopeKey)}" data-item-id="${safe(id)}">
          <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
          <strong>${safe(label)}</strong>
          <label>
            <input type="checkbox" data-action="toggle-custom-visibility" data-item-id="${safe(id)}" ${checked ? "checked" : ""} />
            Show
          </label>
        </article>
      `;
    })
    .join("");
}

function renderUiTemplateLibraryControls() {
  if (!state.uiTemplateLibrary) return;

  const builtins = createBuiltinUiTemplates();
  const custom = Array.isArray(state.uiTemplateLibrary.custom) ? state.uiTemplateLibrary.custom : [];
  const allTemplates = [...builtins, ...custom];
  if (!allTemplates.length) return;

  const currentSelectedId = String(state.uiTemplateLibrary.selectedId || "").trim();
  const selectedId = allTemplates.some((template) => template.id === currentSelectedId)
    ? currentSelectedId
    : allTemplates[0].id;
  if (state.uiTemplateLibrary.selectedId !== selectedId) {
    state.uiTemplateLibrary.selectedId = selectedId;
    saveUiTemplateLibraryState();
  }

  const select = el("customTemplateSelect");
  if (select instanceof HTMLSelectElement) {
    const builtInOptions = builtins
      .map((template) => `<option value="${safe(template.id)}">${safe(template.name)}</option>`)
      .join("");
    const customOptions = custom.length
      ? custom.map((template) => `<option value="${safe(template.id)}">${safe(template.name)}</option>`).join("")
      : '<option value="" disabled>(no custom templates yet)</option>';
    const markup = `
      <optgroup label="Preset Templates">${builtInOptions}</optgroup>
      <optgroup label="My Templates">${customOptions}</optgroup>
    `;
    if (select.innerHTML !== markup) {
      select.innerHTML = markup;
    }
    setInputValueIfIdle("customTemplateSelect", selectedId);
  }

  const selectedTemplate = allTemplates.find((template) => template.id === selectedId) || allTemplates[0] || null;
  setInputValueIfIdle("customTemplateNameInput", selectedTemplate?.name || "");
  setText("customTemplateMeta", `${builtins.length} preset templates • ${custom.length} custom templates`);

  const deleteBtn = el("customDeleteTemplateBtn");
  if (deleteBtn instanceof HTMLButtonElement) {
    deleteBtn.disabled = !selectedTemplate || Boolean(selectedTemplate.builtIn);
  }

  const exportBtn = el("customExportTemplateBtn");
  if (exportBtn instanceof HTMLButtonElement) {
    exportBtn.disabled = !selectedTemplate;
  }
}

function renderCustomizationControls() {
  if (!state.uiCustomization) return;
  const custom = state.uiCustomization;
  const settingsTheme = state.overview?.settings?.theme || {};

  renderUiTemplateLibraryControls();
  setInputValueIfIdle("customPresetSelect", custom.presetId || "rose_glass");
  setInputValueIfIdle("customDashboardNameInput", custom.identity.dashboardName || settingsTheme.dashboardName || "");
  setInputValueIfIdle("customAvatarInput", custom.identity.avatarEmoji || settingsTheme.avatarEmoji || "");
  setInputValueIfIdle("customAvatarImageInput", custom.identity.avatarImageUrl || "");
  const avatarPreview = el("customAvatarPreview");
  if (avatarPreview) {
    const fallback = custom.identity.avatarEmoji || settingsTheme.avatarEmoji || "GX";
    const imageUrl = normalizeImageUrl(custom.identity.avatarImageUrl);
    avatarPreview.classList.toggle("has-image", Boolean(imageUrl));
    if (imageUrl) {
      avatarPreview.innerHTML = `<img src="${safe(imageUrl)}" alt="Profile avatar" loading="lazy" />`;
    } else {
      avatarPreview.textContent = String(fallback).slice(0, 4);
    }
  }

  const clearAvatarButton = el("customClearAvatarImageBtn");
  if (clearAvatarButton instanceof HTMLButtonElement) {
    clearAvatarButton.disabled = !normalizeImageUrl(custom.identity.avatarImageUrl);
  }
  setInputValueIfIdle("customStartupPanelSelect", custom.identity.startupPanel || "panel-overview");
  setInputValueIfIdle("customTopbarTitleInput", custom.identity.topbarTitle || "");
  setInputValueIfIdle("customTopbarSubtitleInput", custom.identity.topbarSubtitle || "");
  setInputValueIfIdle("customHeroKickerInput", custom.identity.heroKicker || "");
  setInputValueIfIdle("customHeroTitleInput", custom.identity.heroTitle || "");
  setInputValueIfIdle("customHeroSubtitleInput", custom.identity.heroSubtitle || "");

  setInputValueIfIdle("customLayoutModeSelect", custom.layout.mode);

  renderCustomOrderList(
    "customPanelNavList",
    "panels",
    normalizeOrderedIds(custom.panels.order, NAV_PANEL_DEFAULT_ORDER),
    normalizeHiddenIds(custom.panels.hidden, NAV_PANEL_DEFAULT_ORDER, custom.panels.order),
    NAV_PANEL_LABELS,
  );
  renderCustomOrderList(
    "customOverviewModuleList",
    "overviewModules",
    normalizeOrderedIds(custom.overviewModules.order, OVERVIEW_MODULE_DEFAULT_ORDER),
    normalizeHiddenIds(custom.overviewModules.hidden, OVERVIEW_MODULE_DEFAULT_ORDER, custom.overviewModules.order),
    OVERVIEW_MODULE_LABELS,
  );

  setInputValueIfIdle("customPrimaryColorInput", custom.colors.primary);
  setInputValueIfIdle("customAccentColorInput", custom.colors.accent);
  setInputValueIfIdle("customTertiaryColorInput", custom.colors.tertiary);
  setInputValueIfIdle("customBgStartInput", custom.colors.bgStart);
  setInputValueIfIdle("customBgMidInput", custom.colors.bgMid);
  setInputValueIfIdle("customBgEndInput", custom.colors.bgEnd);
  setInputValueIfIdle("customTextColorInput", custom.colors.text);
  setInputValueIfIdle("customMutedColorInput", custom.colors.muted);
  setInputValueIfIdle("customBgImageUrlInput", custom.backgroundImageUrl || "");
  setInputValueIfIdle("customBgImageOpacityRange", String(custom.backgroundImageOpacity));

  setInputValueIfIdle("customGlassBlurRange", String(custom.glass.blur));
  setInputValueIfIdle("customGlassSaturationRange", String(custom.glass.saturation));
  setInputValueIfIdle("customSurfaceOpacityRange", String(custom.glass.surfaceAlpha));
  setInputValueIfIdle("customBorderAlphaRange", String(custom.glass.borderAlpha));

  setInputValueIfIdle("customSidebarWidthRange", String(custom.layout.sidebarWidth));
  setInputValueIfIdle("customMaxWidthRange", String(custom.layout.maxWidth));
  setInputValueIfIdle("customGapRange", String(custom.layout.gap));
  setInputValueIfIdle("customRadiusRange", String(custom.layout.radius));
  setInputValueIfIdle("customCardPaddingRange", String(custom.layout.cardPadding));
  setInputValueIfIdle("customBaseScaleRange", String(custom.typography.baseScale));
  setInputValueIfIdle("customHeadingScaleRange", String(custom.typography.headingScale));
  setInputValueIfIdle("customMainFontSelect", custom.typography.mainFont);
  setInputValueIfIdle("customDisplayFontSelect", custom.typography.displayFont);
  setInputValueIfIdle("customMonoFontSelect", custom.typography.monoFont);

  const motionToggle = el("customMotionToggle");
  if (motionToggle instanceof HTMLInputElement) motionToggle.checked = Boolean(custom.effects.motion);
  const ambientToggle = el("customAmbientToggle");
  if (ambientToggle instanceof HTMLInputElement) ambientToggle.checked = Boolean(custom.effects.ambientFx);
  const orbsToggle = el("customOrbsToggle");
  if (orbsToggle instanceof HTMLInputElement) orbsToggle.checked = Boolean(custom.effects.showOrbs);

  setText("customBgImageOpacityValue", custom.backgroundImageOpacity.toFixed(2));
  setText("customGlassBlurValue", String(custom.glass.blur));
  setText("customGlassSaturationValue", String(custom.glass.saturation));
  setText("customSurfaceOpacityValue", custom.glass.surfaceAlpha.toFixed(2));
  setText("customBorderAlphaValue", custom.glass.borderAlpha.toFixed(2));
  setText("customSidebarWidthValue", String(custom.layout.sidebarWidth));
  setText("customMaxWidthValue", String(custom.layout.maxWidth));
  setText("customGapValue", String(custom.layout.gap));
  setText("customRadiusValue", String(custom.layout.radius));
  setText("customCardPaddingValue", String(custom.layout.cardPadding));
  setText("customBaseScaleValue", custom.typography.baseScale.toFixed(2));
  setText("customHeadingScaleValue", custom.typography.headingScale.toFixed(2));

  const title = custom.identity.dashboardName || settingsTheme.dashboardName || "ZeroGravityClaw";
  const meta = `${custom.layout.mode} layout • ${UI_PRESETS[custom.presetId]?.label || "Custom"} • ${custom.effects.motion ? "Motion on" : "Motion off"}`;
  setText("customPreviewTitle", title);
  setText("customPreviewMeta", meta);

  const styleState = state.uiStylesheet || createDefaultUiStylesheetState();
  setInputValueIfIdle("customStylesheetUrlInput", styleState.url || "");
  setInputValueIfIdle("customStylesheetCssInput", styleState.cssText || "");
  const styleMeta =
    styleState.enabled && styleState.sourceType === "url"
      ? `Community stylesheet active from URL.`
      : styleState.enabled && styleState.sourceType === "css"
        ? `Community stylesheet active from custom CSS text.`
        : "No custom stylesheet active.";
  setText("customStylesheetMeta", styleMeta);

  const swatches = el("customPreviewSwatches");
  if (swatches) {
    const palette = [
      ["Primary", custom.colors.primary],
      ["Accent", custom.colors.accent],
      ["Tertiary", custom.colors.tertiary],
      ["BG", custom.colors.bgEnd],
      ["Text", custom.colors.text],
    ];
    swatches.innerHTML = palette
      .map(
        ([name, color]) => `
          <span class="theme-swatch" title="${safe(String(name))}" style="--swatch:${safe(String(color))};">
            <i></i><em>${safe(String(name))}</em>
          </span>
        `,
      )
      .join("");
  }

  const summary = el("customSummaryList");
  if (summary) {
    const panelOrder = normalizeOrderedIds(custom.panels.order, NAV_PANEL_DEFAULT_ORDER);
    const panelHidden = new Set(normalizeHiddenIds(custom.panels.hidden, NAV_PANEL_DEFAULT_ORDER, panelOrder));
    const visiblePanels = panelOrder.filter((id) => !panelHidden.has(id)).length;
    const moduleOrder = normalizeOrderedIds(custom.overviewModules.order, OVERVIEW_MODULE_DEFAULT_ORDER);
    const moduleHidden = new Set(
      normalizeHiddenIds(custom.overviewModules.hidden, OVERVIEW_MODULE_DEFAULT_ORDER, moduleOrder),
    );
    const visibleModules = moduleOrder.filter((id) => !moduleHidden.has(id)).length;

    const items = [
      { title: "Visibility", meta: `${visiblePanels}/${panelOrder.length} panels • ${visibleModules}/${moduleOrder.length} overview modules visible` },
      { title: "Glass", meta: `${custom.glass.blur}px blur • ${custom.glass.saturation}% saturation` },
      { title: "Layout", meta: `${custom.layout.sidebarWidth}px sidebar • ${custom.layout.maxWidth}px max width` },
      { title: "Spacing", meta: `${custom.layout.gap}px gap • ${custom.layout.radius}px radius • ${custom.layout.cardPadding}px padding` },
      { title: "Typography", meta: `${custom.typography.mainFont} / ${custom.typography.displayFont} / ${custom.typography.monoFont}` },
      { title: "Scale", meta: `${custom.typography.baseScale.toFixed(2)}x base • ${custom.typography.headingScale.toFixed(2)}x heading` },
      { title: "FX", meta: `${custom.effects.motion ? "motion" : "no motion"} • ${custom.effects.ambientFx ? "ambient on" : "ambient off"} • ${custom.effects.showOrbs ? "orbs on" : "orbs off"}` },
    ];
    summary.innerHTML = items
      .map(
        (item) => `
          <div class="list-item">
            <h4>${safe(item.title)}</h4>
            <p>${safe(item.meta)}</p>
          </div>
        `,
      )
      .join("");
  }
}

function bindGlobalErrorHandlers() {
  window.addEventListener("error", (event) => {
    const message = event?.error?.message || event?.message || "Unexpected UI error";
    notify(`UI error: ${message}`, "error");
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event?.reason;
    const message = reason?.message || String(reason || "Unhandled promise rejection");
    notify(`Async error: ${message}`, "error");
  });
}

function initShowcaseState() {
  try {
    const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed.enabled === "boolean") state.showcase.enabled = parsed.enabled;
    if (typeof parsed.ambient === "boolean") state.showcase.ambient = parsed.ambient;
  } catch {
    // ignore local storage parse errors
  }
}

function persistShowcaseState() {
  try {
    localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(state.showcase));
  } catch {
    // ignore local storage errors
  }
}

function applyShowcaseState() {
  const customAmbient = state.uiCustomization?.effects?.ambientFx ?? true;
  const ambientEnabled = Boolean(state.showcase.ambient && customAmbient);
  document.body.classList.toggle("showcase-mode", Boolean(state.showcase.enabled));
  document.body.classList.toggle("ambient-off", !ambientEnabled);

  const showcaseBtn = el("showcaseModeBtn");
  if (showcaseBtn) {
    showcaseBtn.textContent = state.showcase.enabled ? "Showcase On" : "Showcase Off";
    showcaseBtn.classList.toggle("btn-accent", state.showcase.enabled);
  }

  const ambientBtn = el("ambientFxBtn");
  if (ambientBtn) {
    ambientBtn.textContent = ambientEnabled ? "FX On" : "FX Off";
  }
}

function bindShowcaseActions() {
  el("showcaseModeBtn")?.addEventListener("click", () => {
    state.showcase.enabled = !state.showcase.enabled;
    persistShowcaseState();
    applyShowcaseState();
  });

  el("ambientFxBtn")?.addEventListener("click", () => {
    state.showcase.ambient = !state.showcase.ambient;
    persistShowcaseState();
    applyShowcaseState();
  });
}

function bindPlannerActions() {
  const form = el("taskForm");
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = el("taskTitleInput")?.value.trim();
    if (!title) {
      notify("Task title is required.", "error");
      return;
    }

    const details = el("taskDetailsInput")?.value.trim() || "";
    const priority = el("taskPriorityInput")?.value || "medium";
    const tags = (el("taskTagsInput")?.value || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await api("/api/control/tasks", {
        method: "POST",
        body: JSON.stringify({ title, details, priority, tags }),
      });

      form.reset();
      const priorityInput = el("taskPriorityInput");
      if (priorityInput) priorityInput.value = "medium";
      notify("Task created.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  const runNotesImport = async (mode) => {
    const priority = el("taskPriorityInput")?.value || "medium";
    const tags = (el("taskTagsInput")?.value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const autoRun = Boolean(el("notesImportAutoRunInput")?.checked);
    const folder = (el("notesImportFolderInput")?.value || "").trim();
    const noteQuery = (el("notesImportQueryInput")?.value || "").trim();
    const textInput = el("notesImportTextInput");
    const pastedText = textInput?.value?.trim() || "";

    if (mode === "text" && !pastedText) {
      notify("Paste your iPhone Notes text first.", "error");
      return;
    }

    const payload = {
      source: mode === "text" ? "text_import" : "apple_notes",
      text: mode === "text" ? pastedText : "",
      folder,
      noteQuery,
      priority,
      tags,
      autoRun,
      autoRunLimit: 3,
    };

    try {
      const result = await api("/api/integrations/notes/import", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const created = Number(result?.created || 0);
      const skipped = Number(result?.skippedDuplicates || 0);
      const autoRunDone = Number(result?.autoRun?.completed || 0);
      const autoRunFailed = Number(result?.autoRun?.failed || 0);
      const summaryParts = [
        `Imported ${created} task${created === 1 ? "" : "s"}`,
        skipped ? `${skipped} duplicate${skipped === 1 ? "" : "s"} skipped` : "",
        autoRun ? `auto-run: ${autoRunDone} done${autoRunFailed ? `, ${autoRunFailed} failed` : ""}` : "",
      ].filter(Boolean);
      notify(summaryParts.join(" • ") || "Import completed.");
      if (result?.hint) {
        notify(String(result.hint));
      }
      if (mode === "text" && created > 0 && textInput) {
        textInput.value = "";
      }
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  };

  const importAppleBtn = el("importAppleNotesTasksBtn");
  importAppleBtn?.addEventListener("click", async () => {
    importAppleBtn.disabled = true;
    const originalLabel = importAppleBtn.textContent;
    importAppleBtn.textContent = "Importing...";
    try {
      await runNotesImport("apple");
    } finally {
      importAppleBtn.disabled = false;
      importAppleBtn.textContent = originalLabel || "Import Apple Notes";
    }
  });

  const importPastedBtn = el("importPastedNotesTasksBtn");
  importPastedBtn?.addEventListener("click", async () => {
    importPastedBtn.disabled = true;
    const originalLabel = importPastedBtn.textContent;
    importPastedBtn.textContent = "Importing...";
    try {
      await runNotesImport("text");
    } finally {
      importPastedBtn.disabled = false;
      importPastedBtn.textContent = originalLabel || "Import Pasted List";
    }
  });

  const board = el("taskBoard");
  board?.addEventListener("click", async (event) => {
    const target = event.target.closest("button[data-action]");
    if (!target) return;

    const taskId = target.dataset.taskId;
    if (!taskId) return;

    if (target.dataset.action === "delete-task") {
      try {
        await api(`/api/control/tasks/${taskId}`, { method: "DELETE" });
        notify("Task deleted.");
        await refreshAll({ quiet: true });
      } catch (error) {
        notify(error.message, "error");
      }
      return;
    }

    if (target.dataset.action === "run-task") {
      target.disabled = true;
      target.textContent = "Running...";
      try {
        await api(`/api/control/tasks/${taskId}/run`, { method: "POST" });
        notify("Task execution complete.");
        await refreshAll({ quiet: true });
      } catch (error) {
        notify(error.message, "error");
      } finally {
        target.disabled = false;
        target.textContent = "Run";
      }
    }
  });

  board?.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;

    const taskId = target.dataset.taskId;
    const field = target.dataset.field;
    if (!taskId || !field) return;

    try {
      await api(`/api/control/tasks/${taskId}`, {
        method: "PUT",
        body: JSON.stringify({ [field]: target.value }),
      });
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });
}


/** ── Multi-Terminal Commander ── **/
function initTerminalState() {
  state.terminal = {
    sessions: [],
    activeSession: null,
    polling: false,
  };
}

function bindTerminalActions() {
  const spawnBtn = el("termSpawnBtn");
  const nameInput = el("termNewName");
  const inputField = el("termInput");

  spawnBtn?.addEventListener("click", async () => {
    const name = nameInput.value.trim();
    if (!name) return notify("Please name your terminal session.", "error");

    try {
      await api("/api/terminals/spawn", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      nameInput.value = "";
      state.terminal.activeSession = name;
      await refreshTerminals();
      notify(`Terminal "${name}" spawned.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  inputField?.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      const input = inputField.value;
      if (!input || !state.terminal.activeSession) return;

      inputField.value = "";
      try {
        await api(`/api/terminals/${state.terminal.activeSession}/input`, {
          method: "POST",
          body: JSON.stringify({ input }),
        });
        // Immediate poll for responsive feel
        await refreshTerminals({ quiet: true });
      } catch (error) {
        notify(error.message, "error");
      }
    }
  });
}

async function refreshTerminals(options = {}) {
  try {
    const sessions = await api("/api/terminals");
    state.terminal.sessions = sessions;

    // Default to first session if none active
    if (!state.terminal.activeSession && sessions.length > 0) {
      state.terminal.activeSession = sessions[0].name;
    }

    renderTerminalUI();

    if (state.terminal.activeSession) {
      const { output } = await api(`/api/terminals/${state.terminal.activeSession}/output`);
      const outputEl = el("termOutput");
      if (outputEl) {
        outputEl.textContent = output || "Process started. Waiting for output...";
        outputEl.scrollTop = outputEl.scrollHeight;
      }
    }

    // Start polling if sessions exist
    if (sessions.some(s => s.status === "running") && !state.terminal.polling) {
      state.terminal.polling = true;
      startTerminalPoll();
    }
  } catch (error) {
    if (!options.quiet) notify("Failed to refresh terminals.", "error");
  }
}

function startTerminalPoll() {
  setTimeout(async () => {
    if (state.panel === "panel-monitor" && state.terminal.activeSession) {
      await refreshTerminals({ quiet: true });
    }
    startTerminalPoll();
  }, 2000);
}

function renderTerminalUI() {
  const tabsContainer = el("termTabs");
  if (!tabsContainer) return;

  tabsContainer.innerHTML = state.terminal.sessions.map(s => `
    <div class="term-tab ${s.name === state.terminal.activeSession ? 'active' : ''} ${s.status}"
         onclick="setActiveTerminal('${s.name}')">
      ${s.name} ${s.status === 'terminated' ? '⨯' : ''}
    </div>
  `).join("");
}

window.setActiveTerminal = (name) => {
  state.terminal.activeSession = name;
  refreshTerminals({ quiet: true });
};

function bindCommsActions() {
  el("refreshCommsStatusBtn")?.addEventListener("click", async () => {
    await refreshCommsStatus();
  });

  el("sendTelegramBtn")?.addEventListener("click", async () => {
    const message = String(el("commsTelegramMessageInput")?.value || "").trim();
    const chatIdRaw = String(el("commsTelegramChatIdInput")?.value || "").trim();
    if (!message) {
      notify("Write a Telegram message first.", "error");
      return;
    }
    try {
      const payload = {
        message,
        ...(chatIdRaw ? { chatId: chatIdRaw } : {}),
      };
      const result = await api("/api/comms/telegram/send", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      notify(`Telegram sent to ${result.chatId}.`);
      const input = el("commsTelegramMessageInput");
      if (input instanceof HTMLTextAreaElement) input.value = "";
      await refreshCommsStatus({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("sendEmailBtn")?.addEventListener("click", async () => {
    const to = String(el("commsEmailToInput")?.value || "").trim();
    const subject = String(el("commsEmailSubjectInput")?.value || "").trim();
    const body = String(el("commsEmailBodyInput")?.value || "").trim();
    if (!to || !subject || !body) {
      notify("Email needs to, subject, and body.", "error");
      return;
    }
    try {
      await api("/api/comms/email/send", {
        method: "POST",
        body: JSON.stringify({ to, subject, body, html: false }),
      });
      notify("Email sent.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("openVoiceCallBtn")?.addEventListener("click", () => {
    window.open("/call.html", "_blank", "noopener,noreferrer");
  });

  const createMeeting = async ({ openAfterCreate = false } = {}) => {
    const provider = String(el("commsMeetingProviderSelect")?.value || "jitsi").trim();
    const title = String(el("commsMeetingTitleInput")?.value || "ZGC Meeting").trim();
    const room = String(el("commsMeetingRoomInput")?.value || "").trim();
    const customUrl = String(el("commsMeetingCustomUrlInput")?.value || "").trim();
    try {
      const result = await api("/api/comms/meeting/create", {
        method: "POST",
        body: JSON.stringify({
          provider,
          title,
          room,
          ...(provider === "custom" ? { customUrl } : {}),
        }),
      });
      setInputValueIfIdle("commsMeetingLinkInput", result.meetingUrl || "");
      notify("Meeting link created.");
      if (openAfterCreate && result.meetingUrl) {
        window.open(result.meetingUrl, "_blank", "noopener,noreferrer");
      }
      return result;
    } catch (error) {
      notify(error.message, "error");
      return null;
    }
  };

  el("createMeetingBtn")?.addEventListener("click", async () => {
    await createMeeting();
  });

  el("startVideoChatBtn")?.addEventListener("click", async () => {
    const existing = String(el("commsMeetingLinkInput")?.value || "").trim();
    if (existing) {
      window.open(existing, "_blank", "noopener,noreferrer");
      return;
    }
    await createMeeting({ openAfterCreate: true });
  });

  el("openMeetingLinkBtn")?.addEventListener("click", () => {
    const link = String(el("commsMeetingLinkInput")?.value || "").trim();
    if (!link) {
      notify("Create a meeting link first.", "error");
      return;
    }
    window.open(link, "_blank", "noopener,noreferrer");
  });

  el("copyMeetingLinkBtn")?.addEventListener("click", async () => {
    const link = String(el("commsMeetingLinkInput")?.value || "").trim();
    if (!link) {
      notify("No meeting link to copy.", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      notify("Meeting link copied.");
    } catch {
      notify("Clipboard access failed. Copy manually from the field.", "error");
    }
  });

  const chatForm = el("chatForm");
  chatForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    await submitChat();
  });

  el("taskFromChatBtn")?.addEventListener("click", async () => {
    const message = el("chatInput")?.value.trim();
    if (!message) {
      notify("Write a message first.", "error");
      return;
    }

    try {
      await api("/api/control/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: message.slice(0, 90),
          details: message,
          priority: "medium",
          tags: ["from-chat"],
        }),
      });
      notify("Task created from draft message.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });
}

async function refreshCommsStatus(options = {}) {
  try {
    state.commsStatus = await api("/api/comms/channels");
    renderComms();
    if (!options.quiet) {
      notify("Communication channels synced.");
    }
  } catch (error) {
    if (!options.quiet) notify(error.message, "error");
  }
}

function renderComms() {
  const channels = state.commsStatus || {};
  const telegram = channels.telegram || {};
  const email = channels.email || {};
  const call = channels.call || {};
  const meeting = channels.meeting || {};

  const telegramStatus = telegram.enabled
    ? `Ready • bot @${telegram.botUsername || "--"} • default chat ${telegram.defaultChatId || "--"}`
    : "Not configured. Set TELEGRAM_CHAT_ID or ALLOWED_USER_IDS.";
  setText("commsTelegramStatus", telegramStatus);
  setInputValueIfIdle("commsTelegramChatIdInput", telegram.defaultChatId ? String(telegram.defaultChatId) : "");

  const emailStatus = email.enabled
    ? `Ready • from ${email.from || "configured SMTP account"}`
    : "Email not configured. Add SMTP_USER + SMTP_PASS in .env.";
  setText("commsEmailStatus", emailStatus);

  setText("commsCallStatus", call.enabled ? "Voice call mode is available." : "Voice call channel unavailable.");
  setText("commsMeetingStatus", meeting.enabled ? "Create instant rooms for video chats and meetings." : "Meeting channel unavailable.");
}

async function submitChat() {
  const input = el("chatInput");
  if (!input) return;

  const message = input.value.trim();
  if (!message) return;

  input.value = "";
  appendChatMessage("user", message);
  appendChatMessage("agent", "Thinking...", { pending: true });

  try {
    const memoryContext = buildAgentMemoryContext();
    const outboundMessage = memoryContext ? `${memoryContext}\n\nUser request:\n${message}` : message;
    const result = await api("/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: outboundMessage }),
    });

    removePendingChat();
    appendChatMessage("agent", result.response || "No response.");
    captureChatActions(message, result.response || "");
    await refreshAll({ quiet: true });
  } catch (error) {
    removePendingChat();
    appendChatMessage("agent", `Error: ${error.message}`);
    notify(error.message, "error");
  }
}

function appendChatMessage(role, message, options = {}) {
  const log = el("chatLog");
  if (!log) return;

  const bubble = document.createElement("div");
  bubble.className = `chat-msg ${role}`;
  if (options.pending) {
    bubble.dataset.pending = "1";
  }
  bubble.textContent = message;

  log.appendChild(bubble);
  log.scrollTop = log.scrollHeight;
}

function removePendingChat() {
  document.querySelectorAll("[data-pending='1']").forEach((node) => node.remove());
}

function featureTitle(feature) {
  return String(feature || "")
    .split("_")
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

function applyLockNote(container, feature, overrideReason = "") {
  if (!(container instanceof HTMLElement) || !feature) return;
  const locked = !isFeatureEnabled(feature);
  container.classList.toggle("locked", locked);
  container.dataset.locked = locked ? "1" : "0";

  let note = container.querySelector(".lock-note");
  if (!locked) {
    container.removeAttribute("title");
    if (note) note.remove();
    return;
  }

  const requiredPlan = getRequiredPlan(feature);
  const reason = overrideReason || getFeatureLockReason(feature);
  const detail = `${reason}${requiredPlan ? ` (requires ${requiredPlan})` : ""}`;
  container.title = detail;
  if (!note) {
    note = document.createElement("span");
    note.className = "lock-note";
    container.appendChild(note);
  }
  note.textContent = detail;
}

function formatPlanPrice(plan) {
  if (plan.oneTimeUsd) return `$${plan.oneTimeUsd} one-time`;
  if (typeof plan.monthlyUsd === "number") return `$${plan.monthlyUsd}/mo`;
  return "Custom pricing";
}

function setSubscriptionModalOpen(open) {
  const modal = el("subscriptionModal");
  if (!(modal instanceof HTMLElement)) return;
  modal.hidden = !open;
  document.body.classList.toggle("modal-open", Boolean(open));
}

function bindControlActions() {
  el("saveAgentControlsBtn")?.addEventListener("click", async () => {
    const requestedScheduler = Boolean(el("toggle-schedulerEnabled")?.checked);
    const requestedAutomations = Boolean(el("toggle-automationsEnabled")?.checked);
    const requestedResearcher = Boolean(el("toggle-researcherEnabled")?.checked);
    const requestedHeartbeat = Boolean(el("toggle-heartbeatEnabled")?.checked);

    if ((requestedScheduler || requestedAutomations) && !requireFeatureOrNotify("automations", "Automation controls")) {
      return;
    }
    if ((requestedResearcher || requestedHeartbeat) && !requireFeatureOrNotify("autonomous_loops", "Autonomous loop controls")) {
      return;
    }

    const payload = {
      schedulerEnabled: el("toggle-schedulerEnabled")?.checked,
      automationsEnabled: el("toggle-automationsEnabled")?.checked,
      osGuardianEnabled: el("toggle-osGuardianEnabled")?.checked,
      deepCleanupEnabled: el("toggle-deepCleanupEnabled")?.checked,
      researcherEnabled: el("toggle-researcherEnabled")?.checked,
      heartbeatEnabled: el("toggle-heartbeatEnabled")?.checked,
      agentChatEnabled: el("toggle-agentChatEnabled")?.checked,
      isPaused: el("toggle-isPaused")?.checked,
      subagentsPaused: el("toggle-subagentsPaused")?.checked,
    };

    try {
      await api("/api/control/agents", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      notify("Runtime controls applied.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });
  el("killSystemBtn")?.addEventListener("click", async () => {
    if (!confirm("Are you sure you want to stop the server and disable auto-restart?")) return;
    try {
      notify("🛑 Stopping server...");
      await api("/api/system/kill", { method: "POST" });
      notify("System offline.", "warning");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("rebootSystemBtn")?.addEventListener("click", async () => {
    if (!confirm("Are you sure you want to reboot the server with auto-restart enabled?")) return;
    try {
      notify("♻️ Rebooting server...");
      await api("/api/system/reboot", { method: "POST" });
      notify("System rebooting...", "success");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("killswitchBtn")?.addEventListener("click", async () => {
    if (!confirm("🚨 ARE YOU SURE? This will uninstall the LaunchAgent and hard-exit the process. You will need to manually restart from terminal later.")) {
      return;
    }
    try {
      notify("🚨 Activating Killswitch...");
      await api("/api/control/killswitch", { method: "POST" });
      notify("System shutting down. Goodbye.", "warning");
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("applyModelBtn")?.addEventListener("click", async () => {
    if (!requireFeatureOrNotify("advanced_models", "Model switching")) return;

    const model = el("modelSelect")?.value;
    if (!model) {
      notify("Select a model first.", "error");
      return;
    }

    try {
      await api("/api/control/model", {
        method: "PUT",
        body: JSON.stringify({ model }),
      });
      notify(`Active model set to ${model}.`);
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("modelSelect")?.addEventListener("change", () => {
    renderModelSelect();
  });

  el("modelCatalogList")?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger = target.closest("[data-model-pick]");
    if (!trigger) return;
    const model = String(trigger.getAttribute("data-model-pick") || "").trim();
    if (!model) return;
    const select = el("modelSelect");
    if (!(select instanceof HTMLSelectElement)) return;
    select.value = model;
    renderModelSelect();
  });

  el("toolToggleList")?.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const toolName = target.dataset.tool;
    if (!toolName) return;

     const requiredFeature = TOOL_FEATURE_REQUIREMENTS[toolName];
     if (requiredFeature && !requireFeatureOrNotify(requiredFeature, `Tool ${toolName}`)) {
      target.checked = !target.checked;
      return;
    }

    try {
      await api(`/api/control/tools/${encodeURIComponent(toolName)}`, {
        method: "PUT",
        body: JSON.stringify({ enabled: target.checked }),
      });
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("providerToggleList")?.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const providerId = target.dataset.provider;
    if (!providerId) return;

    if (!requireFeatureOrNotify("provider_control", "Provider controls")) {
      target.checked = !target.checked;
      return;
    }

    try {
      await api(`/api/control/providers/${encodeURIComponent(providerId)}/toggle`, {
        method: "PUT",
        body: JSON.stringify({ enabled: target.checked }),
      });
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("skillToggleList")?.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const skillId = target.dataset.skill;
    if (!skillId) return;

    if (!requireFeatureOrNotify("skill_control", "Skill controls")) {
      target.checked = !target.checked;
      return;
    }

    try {
      await api(`/api/control/skills/${encodeURIComponent(skillId)}/toggle`, {
        method: "PUT",
        body: JSON.stringify({ enabled: target.checked }),
      });
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("refreshEliteTeamBtn")?.addEventListener("click", async () => {
    await refreshAll();
  });

  el("eliteAgentRunForm")?.addEventListener("submit", async (event) => {
    if (!requireFeatureOrNotify("elite_team", "Elite specialist runs")) return;

    event.preventDefault();
    const memberId = el("eliteAgentSelect")?.value || "";
    if (!memberId) {
      notify("Select a specialist first.", "error");
      return;
    }

    const selectedText = el("eliteAgentSelect")?.selectedOptions?.[0]?.textContent || "this specialist";
    const userMessage = (el("eliteAgentMessageInput")?.value || "").trim();
    const fallback = defaultEliteRunMessage(selectedText);
    await runEliteMember(memberId, userMessage || fallback);
  });

  el("eliteTeamList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const action = button.dataset.action || "";
    const memberId = button.dataset.memberId || "";
    const memberName = button.dataset.memberName || "this specialist";

    if (action === "run-elite") {
      if (!requireFeatureOrNotify("elite_team", "Elite specialist runs")) return;
      if (!memberId) return;
      const userMessage = (el("eliteAgentMessageInput")?.value || "").trim();
      const fallback = defaultEliteRunMessage(memberName);
      await runEliteMember(memberId, userMessage || fallback, { quietRefresh: true });
      return;
    }

    const avatarKey = memberId ? `elite:${memberId}` : "";
    if (!avatarKey) return;

    if (action === "set-agent-avatar-url") {
      const current = getAgentAvatarUrl(avatarKey);
      const next = window.prompt(`Set avatar URL for ${memberName}:`, current || "");
      if (next === null) return;
      const normalized = normalizeImageUrl(next);
      if (!normalized) {
        clearAgentAvatarUrl(avatarKey);
        renderEliteTeamControls();
        renderOverviewPanel();
        notify(`Avatar removed for ${memberName}.`);
        return;
      }
      setAgentAvatarUrl(avatarKey, normalized);
      renderEliteTeamControls();
      renderOverviewPanel();
      notify(`Avatar updated for ${memberName}.`);
      return;
    }

    if (action === "upload-agent-avatar") {
      const picker = el("agentAvatarFileInput");
      if (!(picker instanceof HTMLInputElement)) return;
      picker.dataset.agentAvatarKey = avatarKey;
      picker.dataset.agentName = memberName;
      picker.click();
      return;
    }

    if (action === "clear-agent-avatar") {
      if (clearAgentAvatarUrl(avatarKey)) {
        renderEliteTeamControls();
        renderOverviewPanel();
        notify("Agent avatar cleared.");
      }
    }
  });

  el("agentAvatarFileInput")?.addEventListener("change", async (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    const avatarKey = String(input.dataset.agentAvatarKey || "").trim();
    const agentName = String(input.dataset.agentName || "Agent").trim();
    if (!file || !avatarKey) {
      input.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_UPLOAD_BYTES) {
      notify("Use an avatar image under 2MB.", "error");
      input.value = "";
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setAgentAvatarUrl(avatarKey, dataUrl);
      renderEliteTeamControls();
      renderOverviewPanel();
      notify(`${agentName} avatar uploaded.`);
    } catch (error) {
      notify(error.message || "Could not load image.", "error");
    } finally {
      input.value = "";
      input.removeAttribute("data-agent-avatar-key");
      input.removeAttribute("data-agent-name");
    }
  });

  el("openSubscriptionModalBtn")?.addEventListener("click", () => {
    setSubscriptionModalOpen(true);
  });

  el("closeSubscriptionModalBtn")?.addEventListener("click", () => {
    setSubscriptionModalOpen(false);
  });

  el("subscriptionModalBackdrop")?.addEventListener("click", () => {
    setSubscriptionModalOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setSubscriptionModalOpen(false);
    }
  });

  el("setPlanBtn")?.addEventListener("click", async () => {
    const plan = String(el("planSelect")?.value || "").trim();
    if (!plan) {
      notify("Select a plan first.", "error");
      return;
    }

    try {
      await api("/api/subscription/plan", {
        method: "PUT",
        body: JSON.stringify({ plan }),
      });
      notify(`Plan switched to ${plan}.`);
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("toggleAppStoreModeBtn")?.addEventListener("click", async () => {
    const current = Boolean(state.overview?.settings?.subscription?.appStoreCompliant);
    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          subscription: {
            ...(state.overview?.settings?.subscription || {}),
            appStoreCompliant: !current,
          },
        }),
      });
      notify(`App Store-safe mode ${!current ? "enabled" : "disabled"}.`);
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("activateGodmodeBtn")?.addEventListener("click", async () => {
    const key = String(el("godmodeKeyInput")?.value || "").trim().toUpperCase();
    if (!key) {
      notify("Enter your Godmode key first.", "error");
      return;
    }

    try {
      await api("/api/subscription/activate-godmode", {
        method: "POST",
        body: JSON.stringify({ licenseKey: key }),
      });
      notify("Godmode key activated.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("godmodePurchaseBtn")?.addEventListener("click", () => {
    const url = getEntitlements()?.purchase?.godModePurchaseUrl;
    if (!url) return;
    window.open(url, "_blank", "noopener");
  });

  el("godmodeDownloadBtn")?.addEventListener("click", () => {
    const url = getEntitlements()?.purchase?.godModeDownloadUrl;
    if (!url) return;
    window.open(url, "_blank", "noopener");
  });

  el("savePersonaSettingsBtn")?.addEventListener("click", async () => {
    const settings = state.overview?.settings || {};
    const currentPersonality = settings.personality || {};
    const currentVoice = currentPersonality.voice || {};

    const readNumber = (id, fallback, min, max) => {
      const value = Number(el(id)?.value);
      if (!Number.isFinite(value)) return fallback;
      return Math.max(min, Math.min(max, value));
    };

    const payload = {
      userProfile: {
        ...(settings.userProfile || {}),
        name: String(el("personaAgentNameInput")?.value || "").trim() || settings.userProfile?.name || "Master",
      },
      personality: {
        ...currentPersonality,
        systemPrompt: String(el("personaSystemPromptInput")?.value || currentPersonality.systemPrompt || ""),
        verbosity: readNumber("personaVerbosityInput", currentPersonality.verbosity || 5, 1, 10),
        formality: readNumber("personaFormalityInput", currentPersonality.formality || 4, 1, 10),
        humor: readNumber("personaHumorInput", currentPersonality.humor || 6, 1, 10),
        creativity: readNumber("personaCreativityInput", currentPersonality.creativity || 7, 1, 10),
        voice: {
          ...currentVoice,
          enabled: Boolean(el("personaVoiceEnabledToggle")?.checked),
          style: String(el("personaVoiceStyleInput")?.value || currentVoice.style || ""),
          speed: readNumber("personaVoiceSpeedInput", currentVoice.speed || 1, 0.5, 2),
          pitch: readNumber("personaVoicePitchInput", currentVoice.pitch || 0, -100, 100),
          elevenLabsVoiceId: String(el("personaVoiceIdInput")?.value || currentVoice.elevenLabsVoiceId || "").trim(),
        },
      },
    };

    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      notify("Agent voice and personality updated.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("saveWorkspaceSettingsBtn")?.addEventListener("click", async () => {
    const workspace = {
      contentOutputPath: String(el("workspaceContentPathInput")?.value || "").trim() || "./output/content",
      businessContentPath: String(el("workspaceBusinessPathInput")?.value || "").trim() || "./business",
      mediaLibraryPath: String(el("workspaceMediaPathInput")?.value || "").trim() || "./output/media",
      exportsPath: String(el("workspaceExportsPathInput")?.value || "").trim() || "./output/exports",
    };

    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ workspace }),
      });
      notify("Content and business locations saved.");
      await refreshAll({ quiet: true });
      await refreshDatastoreMap();
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("loadMemoryDbBtn")?.addEventListener("click", async () => {
    try {
      const payload = await api("/api/control/memory");
      const editor = el("memoryDbEditorInput");
      if (editor instanceof HTMLTextAreaElement) {
        editor.value = String(payload.content || "");
      }
      notify("Memory database loaded.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("saveMemoryDbBtn")?.addEventListener("click", async () => {
    const content = String(el("memoryDbEditorInput")?.value || "").trim();
    if (!content) {
      notify("Memory editor is empty.", "error");
      return;
    }
    try {
      await api("/api/control/memory", {
        method: "PUT",
        body: JSON.stringify({ content }),
      });
      notify("Memory database saved.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("exportSkillsDbBtn")?.addEventListener("click", () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      skills: state.overview?.skills || [],
      localSkills: state.overview?.localSkills || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "zgc-skills-export.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    notify("Skills database exported.");
  });

  el("refreshDatastoreInfoBtn")?.addEventListener("click", async () => {
    await refreshDatastoreMap();
  });
}

function defaultEliteRunMessage(memberName) {
  return `Run as ${memberName}. Analyze my top priorities today, then give a concise execution plan with milestones, risks, and next 3 actions.`;
}

async function runEliteMember(memberId, message, options = {}) {
  if (!memberId) return;
  const runButton = el("eliteAgentRunForm")?.querySelector("button[type='submit']");
  if (runButton) runButton.disabled = true;

  try {
    const payload = await api(`/api/control/elite-team/${encodeURIComponent(memberId)}/run`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });

    const resultNode = el("eliteRunResult");
    if (resultNode) {
      resultNode.innerHTML = `
        <div class="list-item">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
            <h4>${safe(payload.member?.name || memberId)}</h4>
            <span class="badge completed">completed</span>
          </div>
          <p>${safe((payload.response || "").slice(0, 1200))}</p>
        </div>
      `;
    }

    notify(`${payload.member?.name || "Specialist"} completed.`);
    appendChatMessage("agent", `[${payload.member?.name || memberId}] ${payload.response || ""}`);
    await refreshAll({ quiet: Boolean(options.quietRefresh) });
  } catch (error) {
    notify(error.message, "error");
  } finally {
    if (runButton) runButton.disabled = false;
  }
}

function bindPersonalActions() {
  const setInboxSuiteFromResponse = (payload) => {
    if (!state.personalHub) state.personalHub = {};
    if (payload && payload.inboxSuite) {
      state.personalHub.inboxSuite = payload.inboxSuite;
      return;
    }
    if (payload && payload.snapshot) {
      state.personalHub.inboxSuite = payload.snapshot;
      return;
    }
    if (payload && payload.stats && payload.smartFolders) {
      state.personalHub.inboxSuite = payload;
    }
  };

  const runInboxAction = async ({ action, sender = "", itemIds = [], keepCount = undefined, note = "" }) => {
    const payload = await api("/api/personal/inbox-suite/actions", {
      method: "POST",
      body: JSON.stringify({ action, sender, itemIds, keepCount, note }),
    });
    setInboxSuiteFromResponse(payload);
    renderPersonal();
    return payload;
  };

  el("syncPersonalBtn")?.addEventListener("click", async () => {
    await syncPersonalHub();
  });

  el("syncInboxSuiteBtn")?.addEventListener("click", async () => {
    try {
      const snapshot = await api("/api/personal/inbox-suite/sync", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setInboxSuiteFromResponse(snapshot);
      renderPersonal();
      notify("Inbox premium suite synced.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxQuickUnsubscribeBtn")?.addEventListener("click", async () => {
    const candidates = state.personalHub?.inboxSuite?.unsubscribeCandidates || [];
    if (!candidates.length) {
      notify("No unsubscribe candidates right now.");
      return;
    }
    const top = candidates.slice(0, 3).map((item) => item.id);
    try {
      await runInboxAction({ action: "unsubscribe", itemIds: top, note: "Quick unsubscribe top 3" });
      notify("Top unsubscribe actions queued.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxQuickArchiveBtn")?.addEventListener("click", async () => {
    const candidates = state.personalHub?.inboxSuite?.unsubscribeCandidates || [];
    const newsletterIds = candidates.filter((item) => (item.tags || []).includes("newsletter")).slice(0, 15).map((item) => item.id);
    if (!newsletterIds.length) {
      notify("No newsletter messages to archive.");
      return;
    }
    try {
      await runInboxAction({ action: "archive", itemIds: newsletterIds, note: "Quick archive newsletters" });
      notify("Newsletter archive action queued.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxRuleForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = String(el("inboxRuleNameInput")?.value || "").trim() || "Inbox rule";
    const subjectIncludes = String(el("inboxRuleSubjectInput")?.value || "").trim();
    const senderIncludes = String(el("inboxRuleSenderInput")?.value || "").trim();
    const tag = String(el("inboxRuleTagSelect")?.value || "").trim();
    const olderThanDays = Number(el("inboxRuleAgeInput")?.value || 0) || 0;
    const action = String(el("inboxRuleActionSelect")?.value || "archive").trim();

    try {
      const result = await api("/api/personal/inbox-suite/rules", {
        method: "POST",
        body: JSON.stringify({
          name,
          action,
          matcher: {
            subjectIncludes,
            senderIncludes,
            tag,
            olderThanDays,
          },
        }),
      });
      setInboxSuiteFromResponse(result);
      renderPersonal();
      notify("Auto-clean rule added.");
      if (el("inboxRuleNameInput")) el("inboxRuleNameInput").value = "";
      if (el("inboxRuleSubjectInput")) el("inboxRuleSubjectInput").value = "";
      if (el("inboxRuleSenderInput")) el("inboxRuleSenderInput").value = "";
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("refreshAppsBtn")?.addEventListener("click", async () => {
    try {
      await api("/api/personal/apps");
      await syncPersonalHub({ quiet: true });
      notify("Installed apps synced.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("moodCheckinForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const score = Number(el("moodCheckinRange")?.value || 50);
    const note = el("moodCheckinNote")?.value || "";

    try {
      const snapshot = await api("/api/personal/mood-checkin", {
        method: "POST",
        body: JSON.stringify({ score, note }),
      });
      state.personalHub = snapshot;
      renderPersonal();
      notify("Mood check-in saved.");
      const noteInput = el("moodCheckinNote");
      if (noteInput) noteInput.value = "";
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxScreenerList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='inbox-screener']");
    if (!button) return;
    const sender = String(button.dataset.sender || "").trim();
    const decision = String(button.dataset.decision || "").trim();
    if (!sender || !decision) return;

    try {
      const result = await api("/api/personal/inbox-suite/screener", {
        method: "POST",
        body: JSON.stringify({ sender, decision }),
      });
      setInboxSuiteFromResponse(result);
      renderPersonal();
      notify(`Sender ${decision === "allow" ? "allowed" : "blocked"}.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxPrivacyList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='inbox-screener']");
    if (!button) return;
    const sender = String(button.dataset.sender || "").trim();
    const decision = String(button.dataset.decision || "").trim();
    if (!sender || !decision) return;

    try {
      const result = await api("/api/personal/inbox-suite/screener", {
        method: "POST",
        body: JSON.stringify({ sender, decision }),
      });
      setInboxSuiteFromResponse(result);
      renderPersonal();
      notify(`Sender ${decision === "allow" ? "allowed" : "blocked"} from privacy monitor.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxUnsubscriberList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='inbox-manual-action']");
    if (!button) return;
    const action = String(button.dataset.inboxAction || "").trim();
    const sender = String(button.dataset.sender || "").trim();
    const itemId = String(button.dataset.itemId || "").trim();
    if (!action) return;

    try {
      await runInboxAction({
        action,
        sender,
        itemIds: itemId ? [itemId] : [],
        note: "Manual unsubscriber action",
      });
      notify(`Action queued: ${action}.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxReadLaterList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='inbox-manual-action']");
    if (!button) return;
    const action = String(button.dataset.inboxAction || "").trim();
    const itemId = String(button.dataset.itemId || "").trim();
    if (!action || !itemId) return;
    try {
      await runInboxAction({
        action,
        itemIds: [itemId],
        note: "Read-later queue action",
      });
      notify(`Action queued: ${action}.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("inboxRuleList")?.addEventListener("click", async (event) => {
    const toggleButton = event.target.closest("button[data-action='toggle-inbox-rule']");
    if (toggleButton) {
      const ruleId = String(toggleButton.dataset.ruleId || "").trim();
      const nextEnabled = toggleButton.dataset.nextEnabled === "1";
      if (!ruleId) return;
      try {
        const result = await api(`/api/personal/inbox-suite/rules/${encodeURIComponent(ruleId)}/toggle`, {
          method: "PUT",
          body: JSON.stringify({ enabled: nextEnabled }),
        });
        setInboxSuiteFromResponse(result);
        renderPersonal();
        notify(`Rule ${nextEnabled ? "enabled" : "disabled"}.`);
      } catch (error) {
        notify(error.message, "error");
      }
      return;
    }

    const deleteButton = event.target.closest("button[data-action='delete-inbox-rule']");
    if (!deleteButton) return;
    const ruleId = String(deleteButton.dataset.ruleId || "").trim();
    if (!ruleId) return;
    try {
      const result = await api(`/api/personal/inbox-suite/rules/${encodeURIComponent(ruleId)}`, {
        method: "DELETE",
      });
      setInboxSuiteFromResponse(result);
      renderPersonal();
      notify("Rule deleted.");
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("personalConnectorList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const card = button.closest(".connector-card");
    if (!card) return;

    const connectorId = card.dataset.connectorId;
    const connectorType = card.dataset.connectorType;
    const connectorName = card.dataset.connectorName;
    const connectorEnabled = card.dataset.enabled === "1";

    if (!connectorId) return;

    if (button.dataset.action === "toggle-connector") {
      const nextEnabled = button.dataset.nextEnabled === "1";
      try {
        await api(`/api/personal/connectors/${encodeURIComponent(connectorId)}/toggle`, {
          method: "PUT",
          body: JSON.stringify({ enabled: nextEnabled }),
        });
        await syncPersonalHub({ quiet: true });
        notify(`Connector ${nextEnabled ? "enabled" : "disabled"}.`);
      } catch (error) {
        notify(error.message, "error");
      }
      return;
    }

    if (button.dataset.action === "save-connector") {
      if (!connectorType || !connectorName) return;
      const config = {};
      card.querySelectorAll("[data-field-key]").forEach((input) => {
        if (!(input instanceof HTMLInputElement)) return;
        config[input.dataset.fieldKey] = input.value;
      });

      try {
        await api("/api/personal/connectors", {
          method: "POST",
          body: JSON.stringify({
            id: connectorId,
            name: connectorName,
            type: connectorType,
            enabled: connectorEnabled,
            config,
          }),
        });
        await syncPersonalHub({ quiet: true });
        notify("Connector saved.");
      } catch (error) {
        notify(error.message, "error");
      }
    }
  });

  el("personalMacAppsList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='toggle-app-connected']");
    if (!button) return;
    const appId = button.dataset.appId;
    const nextConnected = button.dataset.nextConnected === "1";
    if (!appId) return;

    try {
      await api(`/api/personal/apps/${encodeURIComponent(appId)}/connect`, {
        method: "PUT",
        body: JSON.stringify({ connected: nextConnected }),
      });
      await syncPersonalHub({ quiet: true });
      notify(`App ${nextConnected ? "connected" : "disconnected"}.`);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  el("workflowActionList")?.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action='run-workflow']");
    if (!button) return;
    if (!requireFeatureOrNotify("automations", "Personal workflow execution")) return;
    const workflowId = button.dataset.workflowId;
    if (!workflowId) return;

    let payload = {};
    if (workflowId === "albert_quick_capture") {
      const launcherMessage = window.prompt("Message to capture with Albert/Alfred:", "Quick capture from launcher");
      if (launcherMessage === null) return;
      payload = { message: launcherMessage };
    }

    try {
      const result = await api(`/api/personal/workflows/${encodeURIComponent(workflowId)}/run`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      notify(result.message || "Workflow completed.");
      if (result.command) {
        appendChatMessage("agent", `Launcher command generated:\n${result.command}`);
      }
      await syncPersonalHub({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
    }
  });
}

function makeItemId(prefix = "item") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function randomFrom(list, avoid) {
  if (!Array.isArray(list) || !list.length) return "";
  if (list.length === 1) return list[0];

  let candidate = list[Math.floor(Math.random() * list.length)];
  if (!avoid) return candidate;
  let attempts = 0;
  while (candidate === avoid && attempts < 8) {
    candidate = list[Math.floor(Math.random() * list.length)];
    attempts += 1;
  }
  return candidate;
}

function createDefaultLifeState() {
  return {
    profileName: "Brittanie",
    profileVibe: "Calm, feminine, powerful momentum",
    agentMemory:
      "I am a single mom building financial stability, healing, and high-impact businesses. I value concise, kind, practical support with clear next steps.",
    dailyIntent: "",
    dailyIntentAt: "",
    radar: {
      energy: 60,
      focus: 55,
      stress: 45,
      sleep: 52,
    },
    focusSprint: {
      task: "",
      minutes: 25,
      running: false,
      endAt: 0,
    },
    selfCare: [
      { id: makeItemId("selfcare"), title: "Hydrate + nourish body", done: false, createdAt: new Date().toISOString() },
      { id: makeItemId("selfcare"), title: "3 minute breathing reset", done: false, createdAt: new Date().toISOString() },
      { id: makeItemId("selfcare"), title: "Gentle recovery check-in", done: false, createdAt: new Date().toISOString() },
    ],
    parenting: [
      { id: makeItemId("parent"), title: "Prep toddler routine essentials", done: false, createdAt: new Date().toISOString() },
      { id: makeItemId("parent"), title: "Capture one cute moment", done: false, createdAt: new Date().toISOString() },
    ],
    degree: [{ id: makeItemId("degree"), title: "Research low-cost accelerated degree options", done: false, createdAt: new Date().toISOString() }],
    credit: [{ id: makeItemId("credit"), title: "Review credit report and dispute queue", done: false, createdAt: new Date().toISOString() }],
    mission: [{ id: makeItemId("mission"), title: "Define next mission milestone for nonprofit/B corp/church vision", done: false, createdAt: new Date().toISOString() }],
    social: [
      { id: makeItemId("social"), title: "Send one positive check-in message", done: false, createdAt: new Date().toISOString() },
      { id: makeItemId("social"), title: "Join one growth-aligned online conversation", done: false, createdAt: new Date().toISOString() },
    ],
    reminders: [],
    moneyIdeas: [],
    wins: [],
    journal: [],
    photos: [],
    interests: ["memoir writing", "autism parenting", "women entrepreneurship", "burnout recovery", "credit repair"],
    contentSuggestions: [],
    visionBoard: [],
    quotes: [...LIFE_QUOTES],
    activeQuote: LIFE_QUOTES[0],
    currentPrompt: LIFE_WRITING_PROMPTS[0],
    astroInsight: "",
    tarotInsight: "",
    historyFact: "",
    historyIndex: 0,
    lastUpdatedAt: new Date().toISOString(),
  };
}

function buildLifeContentSuggestions(interests = []) {
  const normalized = (Array.isArray(interests) ? interests : [])
    .map((item) => String(item || "").trim().toLowerCase())
    .filter(Boolean);
  const interestText = normalized.join(" ");

  const matches = LIFE_CONTENT_IDEAS.filter((idea) => interestText.includes(idea.topic));
  const merged = [...matches, ...LIFE_CONTENT_IDEAS];
  const unique = [];
  const seen = new Set();

  for (const row of merged) {
    const key = row.url;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      id: makeItemId("content"),
      title: row.title,
      topic: row.topic,
      url: row.url,
    });
    if (unique.length >= 8) break;
  }

  return unique;
}

function normalizeLifeState(raw) {
  const defaults = createDefaultLifeState();
  if (!raw || typeof raw !== "object") {
    defaults.contentSuggestions = buildLifeContentSuggestions(defaults.interests);
    defaults.astroInsight = randomFrom(LIFE_ASTRO_INSIGHTS, "");
    defaults.tarotInsight = randomFrom(LIFE_TAROT_DRAWS, "");
    defaults.historyFact = LIFE_HISTORY_FACTS[0];
    return defaults;
  }

  const merged = {
    ...defaults,
    ...raw,
    radar: {
      ...defaults.radar,
      ...(raw.radar || {}),
    },
    focusSprint: {
      ...defaults.focusSprint,
      ...(raw.focusSprint || {}),
    },
  };

  const arrayKeys = [
    "selfCare",
    "parenting",
    "degree",
    "credit",
    "mission",
    "social",
    "reminders",
    "moneyIdeas",
    "wins",
    "journal",
    "photos",
    "interests",
    "contentSuggestions",
    "visionBoard",
    "quotes",
  ];
  for (const key of arrayKeys) {
    merged[key] = Array.isArray(raw[key]) ? raw[key] : defaults[key];
  }

  merged.profileName = String(merged.profileName || defaults.profileName);
  merged.profileVibe = String(merged.profileVibe || defaults.profileVibe);
  merged.agentMemory = String(merged.agentMemory || defaults.agentMemory);
  merged.dailyIntent = String(merged.dailyIntent || "");
  merged.currentPrompt = String(merged.currentPrompt || randomFrom(LIFE_WRITING_PROMPTS, ""));
  merged.activeQuote = String(merged.activeQuote || merged.quotes[0] || LIFE_QUOTES[0]);
  merged.astroInsight = String(merged.astroInsight || randomFrom(LIFE_ASTRO_INSIGHTS, ""));
  merged.tarotInsight = String(merged.tarotInsight || randomFrom(LIFE_TAROT_DRAWS, ""));
  merged.historyFact = String(merged.historyFact || LIFE_HISTORY_FACTS[0]);
  merged.historyIndex = Number.isFinite(Number(merged.historyIndex)) ? Number(merged.historyIndex) : 0;

  if (!merged.contentSuggestions.length) {
    merged.contentSuggestions = buildLifeContentSuggestions(merged.interests);
  }
  if (!merged.quotes.length) {
    merged.quotes = [...LIFE_QUOTES];
  }

  return merged;
}

function initLifeState() {
  try {
    const raw = localStorage.getItem(LIFE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    state.life = normalizeLifeState(parsed);
  } catch (error) {
    state.life = normalizeLifeState(null);
    notify("Recovered from a Life OS data read issue.");
  }
  saveLifeState(false);
}

function saveLifeState(showError = true) {
  if (!state.life) return;
  try {
    state.life.lastUpdatedAt = new Date().toISOString();
    localStorage.setItem(LIFE_STORAGE_KEY, JSON.stringify(state.life));
  } catch (error) {
    if (showError) {
      notify("Could not save Life OS data. Reduce photo size or clear old items.", "error");
    }
  }
}

function setInputValueIfIdle(id, value) {
  const node = el(id);
  if (!node) return;
  if (document.activeElement === node) return;
  node.value = value ?? "";
}

function addLifeChecklistItem(listKey, title, extras = {}) {
  if (!state.life || !title) return;
  const list = Array.isArray(state.life[listKey]) ? state.life[listKey] : [];
  list.unshift({
    id: makeItemId(listKey),
    title,
    done: false,
    createdAt: new Date().toISOString(),
    ...extras,
  });
  state.life[listKey] = list.slice(0, 80);
  saveLifeState();
  renderLife();
}

function toggleLifeChecklistItem(listKey, itemId, done) {
  if (!state.life) return;
  const list = Array.isArray(state.life[listKey]) ? state.life[listKey] : [];
  const target = list.find((item) => item.id === itemId);
  if (!target) return;
  target.done = Boolean(done);
  saveLifeState();
  renderLife();
}

function removeLifeRecord(listKey, itemId) {
  if (!state.life) return;
  const list = Array.isArray(state.life[listKey]) ? state.life[listKey] : [];
  state.life[listKey] = list.filter((item) => item.id !== itemId);
  saveLifeState();
  renderLife();
}

function bindLifeChecklistInteractions(elementId, listKey) {
  const container = el(elementId);
  if (!container) return;

  container.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.dataset.action !== "toggle-life-item") return;
    const itemId = target.dataset.itemId;
    if (!itemId) return;
    toggleLifeChecklistItem(listKey, itemId, target.checked);
  });

  container.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-life-item']");
    if (!button) return;
    const itemId = button.dataset.itemId;
    if (!itemId) return;
    removeLifeRecord(listKey, itemId);
  });
}

function bindLifeActions() {
  el("lifeRefreshBtn")?.addEventListener("click", () => {
    renderLife();
    notify("Life board refreshed.");
  });

  el("lifeSaveProfileBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const profileName = el("lifeProfileNameInput")?.value.trim();
    const profileVibe = el("lifeProfileVibeInput")?.value.trim();
    if (profileName) state.life.profileName = profileName;
    if (profileVibe) state.life.profileVibe = profileVibe;
    saveLifeState();
    renderLife();
    notify("Profile vibe saved.");
  });

  el("lifeSaveMemoryBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.agentMemory = (el("lifeAgentMemoryInput")?.value || "").trim();
    saveLifeState();
    notify("Agent memory saved and will be used in chat context.");
  });

  el("lifeSaveIntentBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const intent = el("lifeDailyIntentInput")?.value.trim();
    if (!intent) {
      notify("Add your intention first.", "error");
      return;
    }
    state.life.dailyIntent = intent;
    state.life.dailyIntentAt = new Date().toISOString();
    saveLifeState();
    renderLife();
    notify("Daily intention saved.");
  });

  el("lifeAddPhotoBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const fileInput = el("lifePhotoInput");
    const captionInput = el("lifePhotoCaptionInput");
    if (!(fileInput instanceof HTMLInputElement)) return;
    const file = fileInput.files?.[0];
    if (!file) {
      notify("Select a photo first.", "error");
      return;
    }
    if (file.size > 800 * 1024) {
      notify("Use a photo under 800KB so it can save locally.", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || "");
      if (!src) {
        notify("Photo could not be read.", "error");
        return;
      }
      state.life.photos.unshift({
        id: makeItemId("photo"),
        src,
        caption: captionInput instanceof HTMLInputElement ? captionInput.value.trim() : "",
        createdAt: new Date().toISOString(),
      });
      state.life.photos = state.life.photos.slice(0, 30);
      state.lifeUi.slideshowIndex = 0;
      saveLifeState();
      refreshLife();
      refreshTerminals();
      fileInput.value = "";
      if (captionInput instanceof HTMLInputElement) captionInput.value = "";
      notify("Photo added.");
    };
    reader.onerror = () => {
      notify("Could not load the selected image.", "error");
    };
    reader.readAsDataURL(file);
  });

  el("lifePhotoGallery")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-photo']");
    if (!button) return;
    const photoId = button.dataset.photoId;
    if (!photoId || !state.life) return;
    state.life.photos = (state.life.photos || []).filter((photo) => photo.id !== photoId);
    state.lifeUi.slideshowIndex = 0;
    saveLifeState();
    renderLife();
  });

  el("lifeUpdateRadarBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.radar = {
      energy: Number(el("lifeEnergyRange")?.value || state.life.radar.energy),
      focus: Number(el("lifeFocusRange")?.value || state.life.radar.focus),
      stress: Number(el("lifeStressRange")?.value || state.life.radar.stress),
      sleep: Number(el("lifeSleepRange")?.value || state.life.radar.sleep),
    };
    saveLifeState();
    renderLife();
    notify("Radar updated.");
  });

  el("lifeStartFocusBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const task = (el("lifeFocusTaskInput")?.value || "").trim() || state.life.focusSprint.task || "Focused work";
    const minutes = Math.max(10, Math.min(90, Number(el("lifeFocusMinutesSelect")?.value || 25)));
    state.life.focusSprint = {
      task,
      minutes,
      running: true,
      endAt: Date.now() + minutes * 60 * 1000,
    };
    saveLifeState();
    renderLife();
    notify(`Started ${minutes} minute sprint.`);
  });

  el("lifeResetFocusBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const minutes = Math.max(10, Math.min(90, Number(el("lifeFocusMinutesSelect")?.value || 25)));
    state.life.focusSprint = {
      ...state.life.focusSprint,
      minutes,
      running: false,
      endAt: 0,
    };
    saveLifeState();
    renderLife();
    notify("Sprint reset.");
  });

  el("lifeMicroActionList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='use-micro-action']");
    if (!button) return;
    const task = button.dataset.task || "";
    const input = el("lifeFocusTaskInput");
    if (input instanceof HTMLInputElement) {
      input.value = task;
    }
    notify("Micro action loaded into focus task.");
  });

  el("lifeAddSelfCareBtn")?.addEventListener("click", () => {
    const title = (el("lifeSelfCareInput")?.value || "").trim();
    if (!title) {
      notify("Add a self-care checkpoint first.", "error");
      return;
    }
    addLifeChecklistItem("selfCare", title);
    const input = el("lifeSelfCareInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeNewPromptBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.currentPrompt = randomFrom(LIFE_WRITING_PROMPTS, state.life.currentPrompt);
    saveLifeState();
    renderLife();
  });

  el("lifeSaveJournalBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const text = (el("lifeJournalInput")?.value || "").trim();
    if (!text) {
      notify("Write something first.", "error");
      return;
    }
    const type = el("lifeJournalType")?.value || "journal";
    state.life.journal.unshift({
      id: makeItemId("journal"),
      type,
      prompt: state.life.currentPrompt,
      text,
      createdAt: new Date().toISOString(),
    });
    state.life.journal = state.life.journal.slice(0, 120);
    saveLifeState();
    renderLife();
    const input = el("lifeJournalInput");
    if (input instanceof HTMLTextAreaElement) input.value = "";
    notify("Entry saved.");
  });

  el("lifeJournalList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-journal']");
    if (!button) return;
    removeLifeRecord("journal", button.dataset.entryId || "");
  });

  el("lifeAddWinBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const title = (el("lifeWinTitleInput")?.value || "").trim();
    if (!title) {
      notify("Add a win title first.", "error");
      return;
    }
    const note = (el("lifeWinNoteInput")?.value || "").trim();
    const category = el("lifeWinCategorySelect")?.value || "healing";
    state.life.wins.unshift({
      id: makeItemId("win"),
      title,
      note,
      category,
      createdAt: new Date().toISOString(),
    });
    state.life.wins = state.life.wins.slice(0, 120);
    saveLifeState();
    renderLife();
    const titleInput = el("lifeWinTitleInput");
    const noteInput = el("lifeWinNoteInput");
    if (titleInput instanceof HTMLInputElement) titleInput.value = "";
    if (noteInput instanceof HTMLInputElement) noteInput.value = "";
    notify("Win archived.");
  });

  el("lifeWinsList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-win']");
    if (!button) return;
    removeLifeRecord("wins", button.dataset.winId || "");
  });

  el("lifeAddParentTaskBtn")?.addEventListener("click", () => {
    const title = (el("lifeParentTaskInput")?.value || "").trim();
    if (!title) {
      notify("Add a parenting task first.", "error");
      return;
    }
    addLifeChecklistItem("parenting", title);
    const input = el("lifeParentTaskInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeAddDegreeTaskBtn")?.addEventListener("click", () => {
    const title = (el("lifeDegreeTaskInput")?.value || "").trim();
    if (!title) {
      notify("Add a degree/career milestone first.", "error");
      return;
    }
    addLifeChecklistItem("degree", title);
    const input = el("lifeDegreeTaskInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeAddCreditTaskBtn")?.addEventListener("click", () => {
    const title = (el("lifeCreditTaskInput")?.value || "").trim();
    if (!title) {
      notify("Add a credit/identity task first.", "error");
      return;
    }
    addLifeChecklistItem("credit", title);
    const input = el("lifeCreditTaskInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeAddMissionTaskBtn")?.addEventListener("click", () => {
    const title = (el("lifeMissionTaskInput")?.value || "").trim();
    if (!title) {
      notify("Add a mission task first.", "error");
      return;
    }
    addLifeChecklistItem("mission", title);
    const input = el("lifeMissionTaskInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeSaveInterestsBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const input = (el("lifeInterestsInput")?.value || "").trim();
    const parsed = input
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 16);
    if (!parsed.length) {
      notify("Add at least one interest.", "error");
      return;
    }
    state.life.interests = parsed;
    state.life.contentSuggestions = buildLifeContentSuggestions(parsed);
    saveLifeState();
    renderLife();
    notify("Interests saved.");
  });

  el("lifeGenerateContentBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.contentSuggestions = buildLifeContentSuggestions(state.life.interests);
    saveLifeState();
    renderLife();
    notify("Suggestions refreshed.");
  });

  el("lifeAddReminderBtn")?.addEventListener("click", () => {
    const title = (el("lifeReminderTextInput")?.value || "").trim();
    if (!title) {
      notify("Add a reminder title first.", "error");
      return;
    }
    const dueAt = el("lifeReminderDateInput")?.value || "";
    addLifeChecklistItem("reminders", title, { dueAt });
    const textInput = el("lifeReminderTextInput");
    const dateInput = el("lifeReminderDateInput");
    if (textInput instanceof HTMLInputElement) textInput.value = "";
    if (dateInput instanceof HTMLInputElement) dateInput.value = "";
  });

  el("lifeAddMoneyIdeaBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const title = (el("lifeMoneyIdeaInput")?.value || "").trim();
    if (!title) {
      notify("Add an opportunity first.", "error");
      return;
    }
    const stage = el("lifeMoneyStageSelect")?.value || "idea";
    state.life.moneyIdeas.unshift({
      id: makeItemId("money"),
      title,
      stage,
      createdAt: new Date().toISOString(),
    });
    state.life.moneyIdeas = state.life.moneyIdeas.slice(0, 80);
    saveLifeState();
    renderLife();
    const input = el("lifeMoneyIdeaInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeMoneyIdeaList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-money-idea']");
    if (!button) return;
    removeLifeRecord("moneyIdeas", button.dataset.ideaId || "");
  });

  el("lifeNewQuoteBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.activeQuote = randomFrom(state.life.quotes.length ? state.life.quotes : LIFE_QUOTES, state.life.activeQuote);
    saveLifeState();
    renderLife();
  });

  el("lifeSaveQuoteBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const quote = (el("lifeCustomQuoteInput")?.value || "").trim();
    if (!quote) {
      notify("Write a quote first.", "error");
      return;
    }
    state.life.quotes.unshift(quote);
    state.life.quotes = state.life.quotes.slice(0, 120);
    state.life.activeQuote = quote;
    saveLifeState();
    renderLife();
    const input = el("lifeCustomQuoteInput");
    if (input instanceof HTMLInputElement) input.value = "";
  });

  el("lifeQuoteList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-quote']");
    if (!button || !state.life) return;
    const index = Number(button.dataset.quoteIndex);
    if (!Number.isFinite(index) || index < 0 || index >= state.life.quotes.length) return;
    const removed = state.life.quotes.splice(index, 1)[0];
    if (state.life.activeQuote === removed) {
      state.life.activeQuote = state.life.quotes[0] || LIFE_QUOTES[0];
    }
    saveLifeState();
    renderLife();
  });

  el("lifeAddVisionItemBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    const text = (el("lifeVisionItemInput")?.value || "").trim();
    if (!text) {
      notify("Add a vision statement first.", "error");
      return;
    }
    const tag = (el("lifeVisionTagInput")?.value || "").trim();
    state.life.visionBoard.unshift({
      id: makeItemId("vision"),
      text,
      tag,
      createdAt: new Date().toISOString(),
    });
    state.life.visionBoard = state.life.visionBoard.slice(0, 64);
    saveLifeState();
    renderLife();
    const textInput = el("lifeVisionItemInput");
    const tagInput = el("lifeVisionTagInput");
    if (textInput instanceof HTMLInputElement) textInput.value = "";
    if (tagInput instanceof HTMLInputElement) tagInput.value = "";
  });

  el("lifeVisionBoard")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete-vision-item']");
    if (!button) return;
    removeLifeRecord("visionBoard", button.dataset.visionId || "");
  });

  el("lifePullAstroBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.astroInsight = randomFrom(LIFE_ASTRO_INSIGHTS, state.life.astroInsight);
    saveLifeState();
    renderLife();
  });

  el("lifePullTarotBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.tarotInsight = randomFrom(LIFE_TAROT_DRAWS, state.life.tarotInsight);
    saveLifeState();
    renderLife();
  });

  el("lifeNextHistoryBtn")?.addEventListener("click", () => {
    if (!state.life) return;
    state.life.historyIndex = (state.life.historyIndex + 1) % LIFE_HISTORY_FACTS.length;
    state.life.historyFact = LIFE_HISTORY_FACTS[state.life.historyIndex];
    saveLifeState();
    renderLife();
  });

  el("lifePrevSlideBtn")?.addEventListener("click", () => {
    advanceLifeSlideshow(-1);
  });
  el("lifeNextSlideBtn")?.addEventListener("click", () => {
    advanceLifeSlideshow(1);
  });
  el("lifePlayPauseSlideBtn")?.addEventListener("click", () => {
    state.lifeUi.slideshowPlaying = !state.lifeUi.slideshowPlaying;
    renderLifeSlideshow();
  });
  el("lifeShuffleSlideshowBtn")?.addEventListener("click", () => {
    if (!state.life || !Array.isArray(state.life.photos) || state.life.photos.length < 2) return;
    const photos = [...state.life.photos];
    for (let index = photos.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [photos[index], photos[swapIndex]] = [photos[swapIndex], photos[index]];
    }
    state.life.photos = photos;
    state.lifeUi.slideshowIndex = 0;
    saveLifeState();
    renderLife();
  });

  bindLifeChecklistInteractions("lifeSelfCareChecklist", "selfCare");
  bindLifeChecklistInteractions("lifeParentingList", "parenting");
  bindLifeChecklistInteractions("lifeDegreeList", "degree");
  bindLifeChecklistInteractions("lifeCreditList", "credit");
  bindLifeChecklistInteractions("lifeMissionList", "mission");
  bindLifeChecklistInteractions("lifeSocialList", "social");
  bindLifeChecklistInteractions("lifeReminderList", "reminders");
}

function summarizeLifeChecklist(items) {
  const rows = Array.isArray(items) ? items : [];
  const done = rows.filter((item) => item.done).length;
  return {
    done,
    total: rows.length,
  };
}

function computeLifeNudges() {
  if (!state.life) return [];
  const life = state.life;
  const nudges = [];

  if (life.dailyIntent) {
    nudges.push({
      title: `Intention lock: ${life.dailyIntent}`,
      meta: life.dailyIntentAt ? `Set ${new Date(life.dailyIntentAt).toLocaleString()}` : "Set for today",
    });
  } else {
    nudges.push({
      title: "Set one daily intention before diving into tasks.",
      meta: "Clarity reduces overwhelm.",
    });
  }

  if (life.radar.stress >= 70) {
    nudges.push({
      title: "Stress is elevated. Switch to protection mode.",
      meta: "Try water, breathwork, and one low-pressure task.",
    });
  }
  if (life.radar.energy <= 40) {
    nudges.push({
      title: "Energy is low. Choose a restorative sprint.",
      meta: "10-minute reset first, then one tiny win.",
    });
  }
  if (life.radar.focus <= 45) {
    nudges.push({
      title: "Attention is scattered. Use a 15-minute micro sprint.",
      meta: "Pick one action with immediate payoff.",
    });
  }
  if (life.radar.sleep <= 45) {
    nudges.push({
      title: "Sleep debt detected. Simplify tonight's plan.",
      meta: "Aim for wind-down + screen boundary.",
    });
  }

  const selfCareStats = summarizeLifeChecklist(life.selfCare);
  if (selfCareStats.total && selfCareStats.done / selfCareStats.total < 0.5) {
    nudges.push({
      title: "Self-care checkpoint pending.",
      meta: "Complete one body-first action before next hard task.",
    });
  }

  const parentStats = summarizeLifeChecklist(life.parenting);
  if (parentStats.total - parentStats.done >= 3) {
    nudges.push({
      title: "Parenting board is heavy.",
      meta: "Batch two quick caregiving tasks together.",
    });
  }

  if (!life.wins.length) {
    nudges.push({
      title: "Add one win today, even if tiny.",
      meta: "Celebration builds momentum and confidence.",
    });
  }

  nudges.push({
    title: "Recovery nudge: delay any impulse by 10 minutes.",
    meta: "Ground with breath, water, or journaling before deciding.",
  });

  if (state.personalHub?.mood?.score !== undefined && Number(state.personalHub.mood.score) < 50) {
    nudges.push({
      title: "Mood support activated.",
      meta: "Reduce cognitive load and choose easier priorities first.",
    });
  }

  return nudges.slice(0, 9);
}

function getLifeMicroActions() {
  if (!state.life) return [];
  const actions = [
    "Open memoir doc and write one paragraph.",
    "Pay one bill or send one money follow-up.",
    "Log one parenting routine update.",
    "Set a timer and clear one inbox cluster.",
    "Capture one business opportunity idea.",
    "Take a 5 minute body reset, then restart.",
  ];

  if (state.life.radar.focus < 45) {
    actions.unshift("Do a 3-minute brain dump and pick one next step.");
  }
  if (state.life.radar.stress > 65) {
    actions.unshift("Do box breathing for 2 minutes before work.");
  }
  return actions.slice(0, 6);
}

function renderLifeChecklist(containerId, list, emptyMessage) {
  const container = el(containerId);
  if (!container) return;
  const rows = Array.isArray(list) ? list : [];

  container.innerHTML = rows.length
    ? rows
        .slice(0, 40)
        .map((item) => {
          const meta = [];
          if (item.dueAt) meta.push(new Date(item.dueAt).toLocaleString());
          if (item.createdAt) meta.push(timeAgo(item.createdAt));
          return `
            <div class="list-item life-check-item ${item.done ? "done" : ""}">
              <label class="life-check-row">
                <input type="checkbox" data-action="toggle-life-item" data-item-id="${safe(item.id)}" ${item.done ? "checked" : ""} />
                <span>${safe(item.title)}</span>
              </label>
              <div class="life-check-actions">
                <p>${safe(meta.join(" • "))}</p>
                <button class="btn btn-small" type="button" data-action="delete-life-item" data-item-id="${safe(item.id)}">Remove</button>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="list-item"><p>${safe(emptyMessage)}</p></div>`;
}

function renderLifeJournal() {
  const container = el("lifeJournalList");
  if (!container || !state.life) return;
  const rows = state.life.journal || [];
  container.innerHTML = rows.length
    ? rows
        .slice(0, 12)
        .map(
          (entry) => `
            <div class="list-item">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <h4>${safe((entry.type || "journal").replace(/_/g, " "))} • ${safe(timeAgo(entry.createdAt))}</h4>
                <button class="btn btn-small" type="button" data-action="delete-journal" data-entry-id="${safe(entry.id)}">Delete</button>
              </div>
              <p>${safe(entry.text || "")}</p>
            </div>
          `,
        )
        .join("")
    : `<div class="list-item"><p>No entries yet. Start with one paragraph.</p></div>`;
}

function renderLifeWins() {
  const container = el("lifeWinsList");
  if (!container || !state.life) return;
  const rows = state.life.wins || [];
  container.innerHTML = rows.length
    ? rows
        .slice(0, 18)
        .map(
          (win) => `
            <div class="list-item">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <h4>${safe(win.title)}</h4>
                <button class="btn btn-small" type="button" data-action="delete-win" data-win-id="${safe(win.id)}">Delete</button>
              </div>
              <p>${safe(win.note || "")} ${win.category ? `• ${safe(win.category)}` : ""}</p>
            </div>
          `,
        )
        .join("")
    : `<div class="list-item"><p>No wins logged yet. Add one to build momentum.</p></div>`;
}

function renderLifePhotos() {
  const container = el("lifePhotoGallery");
  if (!container || !state.life) return;
  const photos = Array.isArray(state.life.photos) ? state.life.photos : [];
  container.innerHTML = photos.length
    ? photos
        .slice(0, 12)
        .map(
          (photo) => `
            <figure class="life-photo-card">
              <img src="${safe(photo.src)}" alt="${safe(photo.caption || "Personal photo")}" loading="lazy" />
              <figcaption>
                <span>${safe(photo.caption || "Memory")}</span>
                <button class="btn btn-small" type="button" data-action="delete-photo" data-photo-id="${safe(photo.id)}">Remove</button>
              </figcaption>
            </figure>
          `,
        )
        .join("")
    : `<div class="list-item"><p>Add personal photos to celebrate wins and moments.</p></div>`;

  const hero = document.querySelector(".life-hero-card");
  if (hero instanceof HTMLElement) {
    if (photos.length) {
      hero.classList.add("life-hero-photo");
      hero.style.setProperty("--life-hero-photo", `url("${photos[0].src}")`);
    } else {
      hero.classList.remove("life-hero-photo");
      hero.style.removeProperty("--life-hero-photo");
    }
  }
}

function renderLifeMoneyIdeas() {
  const container = el("lifeMoneyIdeaList");
  if (!container || !state.life) return;
  const ideas = state.life.moneyIdeas || [];
  container.innerHTML = ideas.length
    ? ideas
        .slice(0, 16)
        .map(
          (idea) => `
            <div class="list-item">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <h4>${safe(idea.title)}</h4>
                <span class="badge">${safe(idea.stage || "idea")}</span>
              </div>
              <p>${safe(timeAgo(idea.createdAt))}</p>
              <div class="connector-actions">
                <button class="btn btn-small" type="button" data-action="delete-money-idea" data-idea-id="${safe(idea.id)}">Remove</button>
              </div>
            </div>
          `,
        )
        .join("")
    : `<div class="list-item"><p>No opportunities yet. Add one revenue move.</p></div>`;
}

function renderLifeQuotes() {
  const container = el("lifeQuoteList");
  if (!container || !state.life) return;
  const quotes = state.life.quotes || [];
  container.innerHTML = quotes.length
    ? quotes
        .slice(0, 10)
        .map(
          (quote, index) => `
            <div class="list-item">
              <h4>${safe(quote)}</h4>
              <div class="connector-actions">
                <button class="btn btn-small" type="button" data-action="delete-quote" data-quote-index="${index}">Delete</button>
              </div>
            </div>
          `,
        )
        .join("")
    : `<div class="list-item"><p>No saved quotes yet.</p></div>`;
}

function renderLifeVisionBoard() {
  const container = el("lifeVisionBoard");
  if (!container || !state.life) return;
  const rows = state.life.visionBoard || [];
  container.innerHTML = rows.length
    ? rows
        .slice(0, 18)
        .map(
          (vision) => `
            <article class="life-vision-pin">
              <h4>${safe(vision.text)}</h4>
              <p>${safe(vision.tag || "manifesting")}</p>
              <button class="btn btn-small" type="button" data-action="delete-vision-item" data-vision-id="${safe(vision.id)}">Unpin</button>
            </article>
          `,
        )
        .join("")
    : `<div class="list-item"><p>Pin your future: goals, feelings, places, milestones, identity.</p></div>`;
}

function renderLifeSlideshow() {
  const frame = el("lifeSlideshowFrame");
  const caption = el("lifeSlideshowCaption");
  const playPauseBtn = el("lifePlayPauseSlideBtn");
  if (!frame || !caption || !playPauseBtn || !state.life) return;

  playPauseBtn.textContent = state.lifeUi.slideshowPlaying ? "Pause" : "Play";
  const photos = state.life.photos || [];
  if (!photos.length) {
    frame.innerHTML = `<p class="muted">Add photos above to start your slideshow.</p>`;
    caption.textContent = "No photo selected yet.";
    return;
  }

  const index = ((state.lifeUi.slideshowIndex % photos.length) + photos.length) % photos.length;
  state.lifeUi.slideshowIndex = index;
  const photo = photos[index];
  frame.innerHTML = `<img src="${safe(photo.src)}" alt="${safe(photo.caption || "Slideshow photo")}" loading="lazy" />`;
  caption.textContent = photo.caption || `Photo ${index + 1} of ${photos.length}`;
}

function advanceLifeSlideshow(step = 1) {
  if (!state.life || !Array.isArray(state.life.photos) || !state.life.photos.length) return;
  state.lifeUi.slideshowIndex += step;
  renderLifeSlideshow();
}

function startLifeSlideshowTicker() {
  if (lifeSlideshowTicker) return;
  lifeSlideshowTicker = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (!state.lifeUi.slideshowPlaying) return;
    if (!state.life || !Array.isArray(state.life.photos) || state.life.photos.length < 2) return;
    advanceLifeSlideshow(1);
  }, LIFE_SLIDESHOW_INTERVAL_MS);
}

function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(min).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function renderLifeFocusTimer() {
  const timer = el("lifeFocusTimerDisplay");
  const meta = el("lifeFocusMeta");
  if (!timer || !meta || !state.life) return;

  const sprint = state.life.focusSprint || {};
  if (!sprint.running || !sprint.endAt) {
    timer.textContent = formatClock((Number(sprint.minutes) || 25) * 60);
    meta.textContent = "No active sprint. Start tiny and stack wins.";
    return;
  }

  const remainingSeconds = Math.max(0, Math.ceil((Number(sprint.endAt) - Date.now()) / 1000));
  timer.textContent = formatClock(remainingSeconds);
  meta.textContent = `In sprint: ${sprint.task || "Focused work"} (${sprint.minutes || 25} min)`;
}

function tickLifeFocusTimer() {
  if (!state.life) return;
  const sprint = state.life.focusSprint || {};
  if (!sprint.running || !sprint.endAt) {
    renderLifeFocusTimer();
    return;
  }

  const remainingMs = Number(sprint.endAt) - Date.now();
  if (remainingMs <= 0) {
    state.life.focusSprint.running = false;
    state.life.focusSprint.endAt = 0;
    state.life.wins.unshift({
      id: makeItemId("win"),
      title: `Completed focus sprint: ${sprint.task || "Focused work"}`,
      note: "Momentum stacked through consistency.",
      category: "productivity",
      createdAt: new Date().toISOString(),
    });
    state.life.wins = state.life.wins.slice(0, 120);
    saveLifeState();
    renderLife();
    notify("Sprint complete. Win logged.");
    return;
  }

  renderLifeFocusTimer();
}

function startLifeFocusTicker() {
  if (lifeFocusTicker) return;
  lifeFocusTicker = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    tickLifeFocusTimer();
  }, 1000);
}

function renderLife() {
  if (!state.life) return;
  const life = state.life;

  setInputValueIfIdle("lifeProfileNameInput", life.profileName || "");
  setInputValueIfIdle("lifeProfileVibeInput", life.profileVibe || "");
  setInputValueIfIdle("lifeAgentMemoryInput", life.agentMemory || "");
  setInputValueIfIdle("lifeDailyIntentInput", life.dailyIntent || "");
  setInputValueIfIdle("lifeFocusTaskInput", life.focusSprint?.task || "");
  setInputValueIfIdle("lifeFocusMinutesSelect", String(life.focusSprint?.minutes || 25));
  setInputValueIfIdle("lifeInterestsInput", (life.interests || []).join(", "));

  setInputValueIfIdle("lifeEnergyRange", String(life.radar.energy ?? 60));
  setInputValueIfIdle("lifeFocusRange", String(life.radar.focus ?? 55));
  setInputValueIfIdle("lifeStressRange", String(life.radar.stress ?? 45));
  setInputValueIfIdle("lifeSleepRange", String(life.radar.sleep ?? 52));

  const celebrationLine = el("lifeCelebrationLine");
  if (celebrationLine) {
    celebrationLine.textContent = `${life.profileName || "Boss Mom"} era: ${life.profileVibe || "aligned, feminine momentum"}.`;
  }

  const writingPrompt = el("lifeWritingPrompt");
  if (writingPrompt) {
    writingPrompt.textContent = life.currentPrompt || LIFE_WRITING_PROMPTS[0];
  }

  const quoteDisplay = el("lifeQuoteDisplay");
  if (quoteDisplay) {
    quoteDisplay.textContent = life.activeQuote || LIFE_QUOTES[0];
  }
  if (el("lifeAstroCard")) el("lifeAstroCard").textContent = life.astroInsight || randomFrom(LIFE_ASTRO_INSIGHTS, "");
  if (el("lifeTarotCard")) el("lifeTarotCard").textContent = life.tarotInsight || randomFrom(LIFE_TAROT_DRAWS, "");
  if (el("lifeHistoryCard")) el("lifeHistoryCard").textContent = life.historyFact || LIFE_HISTORY_FACTS[0];

  renderSimpleList("lifeNudgeList", computeLifeNudges(), "No nudges yet.");
  renderSimpleList(
    "lifeRadarSummaryList",
    [
      { title: `Energy ${life.radar.energy}%`, meta: life.radar.energy >= 60 ? "Strong baseline" : "Use gentle pacing" },
      { title: `Focus ${life.radar.focus}%`, meta: life.radar.focus >= 60 ? "Deep-work friendly" : "Use short sprints" },
      { title: `Stress ${life.radar.stress}%`, meta: life.radar.stress <= 45 ? "Regulated" : "Add regulation breaks" },
      { title: `Sleep ${life.radar.sleep}%`, meta: life.radar.sleep >= 60 ? "Recovery support active" : "Prioritize rest setup" },
    ],
    "Radar summary unavailable.",
  );

  const microActions = getLifeMicroActions();
  const microActionContainer = el("lifeMicroActionList");
  if (microActionContainer) {
    microActionContainer.innerHTML = microActions.length
      ? microActions
          .map(
            (task) => `
              <div class="list-item">
                <h4>${safe(task)}</h4>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="use-micro-action" data-task="${safe(task)}">Use</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No micro actions available.</p></div>`;
  }

  renderLifeFocusTimer();
  renderLifeChecklist("lifeSelfCareChecklist", life.selfCare, "No self-care checkpoints yet.");
  renderLifeChecklist("lifeParentingList", life.parenting, "No parenting tasks yet.");
  renderLifeChecklist("lifeDegreeList", life.degree, "No degree/career milestones yet.");
  renderLifeChecklist("lifeCreditList", life.credit, "No credit/identity tasks yet.");
  renderLifeChecklist("lifeMissionList", life.mission, "No mission tasks yet.");
  renderLifeChecklist("lifeSocialList", life.social, "No resocializing tasks yet.");
  renderLifeChecklist("lifeReminderList", life.reminders, "No reminders yet.");

  renderLifeJournal();
  renderLifeWins();
  renderLifePhotos();
  renderLifeMoneyIdeas();
  renderLifeQuotes();
  renderLifeVisionBoard();
  renderLifeSlideshow();

  renderSimpleList(
    "lifeContentList",
    (life.contentSuggestions || []).map((item) => ({
      title: item.title,
      meta: `Watch now • ${item.topic}`,
      href: item.url,
    })),
    "No suggestions yet. Save interests to personalize.",
  );

  applyExperienceDecorations();
}

function buildAgentMemoryContext() {
  if (!state.life) return "";
  const life = state.life;
  const selfCare = summarizeLifeChecklist(life.selfCare);
  const parenting = summarizeLifeChecklist(life.parenting);
  const degree = summarizeLifeChecklist(life.degree);
  const credit = summarizeLifeChecklist(life.credit);
  const mission = summarizeLifeChecklist(life.mission);

  const summary = [
    "[ZGC_USER_CONTEXT]",
    `Name: ${life.profileName || "User"}`,
    `Vibe Preference: ${life.profileVibe || "feminine, luxe, focused"}`,
    `Daily Intention: ${life.dailyIntent || "not set"}`,
    `Energy/Focus/Stress/Sleep: ${life.radar.energy}/${life.radar.focus}/${life.radar.stress}/${life.radar.sleep}`,
    `Self-care progress: ${selfCare.done}/${selfCare.total}`,
    `Parenting tasks: ${parenting.done}/${parenting.total}`,
    `Degree tasks: ${degree.done}/${degree.total}`,
    `Credit tasks: ${credit.done}/${credit.total}`,
    `Mission tasks: ${mission.done}/${mission.total}`,
    `Interests: ${(life.interests || []).join(", ")}`,
    `Agent memory: ${life.agentMemory || ""}`,
    "[/ZGC_USER_CONTEXT]",
  ].join("\n");

  return summary.slice(0, 2200);
}

async function refreshAll(options = {}) {
  if (state.refreshing) return;
  state.refreshing = true;

  try {
    const [overviewResult, modelsResult, hubResult, workflowsResult, datastoreResult, commsResult] = await Promise.allSettled([
      api("/api/control/overview"),
      api("/api/control/models"),
      api("/api/personal/hub"),
      api("/api/personal/workflows"),
      api("/api/control/datastores"),
      api("/api/comms/channels"),
    ]);

    if (overviewResult.status !== "fulfilled") {
      throw overviewResult.reason;
    }

    state.overview = overviewResult.value;
    if (modelsResult.status === "fulfilled" && Array.isArray(modelsResult.value)) {
      state.models = modelsResult.value;
    }
    if (hubResult.status === "fulfilled") {
      state.personalHub = hubResult.value;
    }
    if (workflowsResult.status === "fulfilled") {
      state.personalWorkflows = workflowsResult.value;
    }
    if (datastoreResult.status === "fulfilled") {
      state.datastores = datastoreResult.value;
    }
    if (commsResult.status === "fulfilled") {
      state.commsStatus = commsResult.value;
    }

    renderAll();
    refreshTerminals({ quiet: true });
    updateGlobalStatus(true, "Online");

    if (!options.quiet) {
      notify("Mission control synced.");
    }
  } catch (error) {
    updateGlobalStatus(false, error.message);
    if (!options.quiet) {
      notify(error.message, "error");
    }
  } finally {
    state.refreshing = false;
  }
}

async function syncPersonalHub(options = {}) {
  try {
    const [snapshot, workflows] = await Promise.all([
      api("/api/personal/sync", { method: "POST", body: JSON.stringify({}) }),
      api("/api/personal/workflows").catch(() => null),
    ]);
    state.personalHub = snapshot;
    if (workflows) state.personalWorkflows = workflows;
    renderPersonal();
    if (!options.quiet) notify("Personal hub synced.");
  } catch (error) {
    if (!options.quiet) notify(error.message, "error");
  }
}

function renderAll() {
  if (!state.overview) return;

  renderStatus();
  renderTopbar();
  renderOverviewPanel();
  renderShowcasePanel();
  renderPlanner();
  renderComms();
  renderControls();
  renderPersonal();
  renderLife();
  renderMonitor();
  applyExperienceDecorations();
}

function initExperienceLayer() {
  if (experienceInitialized) return;
  experienceInitialized = true;

  initRevealObserver();
  initCursorSpotlight();
  initOrbParallax();
  initKeyboardShortcuts();
  applyExperienceDecorations();
}

function initRevealObserver() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -8% 0px" },
  );
}

function applyExperienceDecorations() {
  document.querySelectorAll(".card, .metric-card, .kanban-col, .task-card, .list-item").forEach((node, index) => {
    if (!node.dataset.revealApplied) {
      node.dataset.revealApplied = "1";
      node.classList.add("reveal-item");
      const staggerIndex = index % 10;
      node.style.setProperty("--reveal-delay", `${staggerIndex * 22}ms`);
      if (revealObserver) {
        revealObserver.observe(node);
      } else {
        node.classList.add("is-visible");
      }
    }
  });

  document.querySelectorAll(".btn").forEach((button) => {
    if (button.dataset.magneticInit) return;
    button.dataset.magneticInit = "1";

    button.addEventListener("pointermove", (event) => {
      if (window.matchMedia("(pointer: coarse)").matches) return;
      const rect = button.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      button.style.transform = `translate(${x * 0.06}px, ${y * 0.08}px)`;
    });

    button.addEventListener("pointerleave", () => {
      button.style.transform = "";
    });
  });

  const tiltDisabled =
    window.matchMedia("(pointer: coarse)").matches ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!tiltDisabled) {
    document.querySelectorAll(".card, .kanban-col, .task-card").forEach((surface) => {
      if (!(surface instanceof HTMLElement)) return;
      if (surface.dataset.tiltInit) return;
      surface.dataset.tiltInit = "1";
      surface.classList.add("tilt-surface");

      surface.addEventListener("pointermove", (event) => {
        const rect = surface.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (event.clientY - rect.top) / Math.max(1, rect.height);
        const rotateY = (nx - 0.5) * 8;
        const rotateX = (0.5 - ny) * 7;
        surface.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
        surface.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
        surface.style.setProperty("--tilt-lift", "-1px");
      });

      surface.addEventListener("pointerleave", () => {
        surface.style.removeProperty("--tilt-y");
        surface.style.removeProperty("--tilt-x");
        surface.style.removeProperty("--tilt-lift");
      });
    });
  }
}

function initCursorSpotlight() {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  cursorSpotlight = document.createElement("div");
  cursorSpotlight.className = "cursor-spotlight";
  document.body.appendChild(cursorSpotlight);

  window.addEventListener("pointermove", (event) => {
    if (!cursorSpotlight) return;
    const x = event.clientX;
    const y = event.clientY;
    cursorSpotlight.style.transform = `translate(${x}px, ${y}px)`;
    cursorSpotlight.style.opacity = "1";
  });

  window.addEventListener("pointerleave", () => {
    if (cursorSpotlight) cursorSpotlight.style.opacity = "0";
  });
}

function initOrbParallax() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const orbA = document.querySelector(".bg-orb-a");
  const orbB = document.querySelector(".bg-orb-b");
  if (!orbA || !orbB) return;

  window.addEventListener("pointermove", (event) => {
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = (event.clientY / window.innerHeight) * 2 - 1;
    orbA.style.transform = `translate(${nx * 10}px, ${ny * 10}px)`;
    orbB.style.transform = `translate(${nx * -12}px, ${ny * -12}px)`;
  });
}

function initKeyboardShortcuts() {
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }

    if (!event.altKey) return;

    const mapping = {
      "1": "panel-overview",
      "2": "panel-planner",
      "3": "panel-comms",
      "4": "panel-controls",
      "5": "panel-personal",
      "6": "panel-life",
      "7": "panel-monitor",
    };
    const panelId = mapping[event.key];
    if (!panelId) return;
    event.preventDefault();
    switchPanel(panelId);
    notify(`Switched to ${panelId.replace("panel-", "")} (Alt+${event.key})`);
  });
}

function renderStatus() {
  const status = state.overview?.status || {};
  const statusLine = status.personaStatus || (status.botOnline ? "Online" : "Offline");
  const runtimeLine = status.runtimeState ? `${status.runtimeState.toUpperCase()}: ${status.runtimeMessage}` : "";
  updateGlobalStatus(Boolean(status.botOnline), statusLine, runtimeLine);
  renderRuntimeEvents(status.runtimeEvents || []);
}

function updateGlobalStatus(online, text, runtime) {
  const dot = el("globalStatusDot");
  const textNode = el("globalStatusText");
  const runtimeNode = el("globalRuntimeText");
  if (!dot || !textNode) return;

  dot.className = `dot ${online ? "online" : "offline"}`;
  textNode.textContent = text;
  if (runtimeNode) runtimeNode.textContent = runtime;
}

function renderRuntimeEvents(events) {
  const list = el("runtimeEventList");
  if (!list) return;
  list.innerHTML = events.length
    ? events.slice(0, 15).map(ev => `
      <div class="list-item" style="border-left: 4px solid var(--${ev.severity === 'error' ? 'danger' : ev.severity === 'warn' ? 'accent-2' : 'ok'});">
        <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-bottom:4px;">
          <span style="font-family:var(--font-mono);opacity:0.6;">${new Date(ev.ts).toLocaleTimeString()}</span>
          <span class="badge ${ev.severity}">${ev.state}</span>
        </div>
        <p style="margin:0;font-size:0.85rem;">${safe(ev.message)}</p>
      </div>
    `).join("")
    : `<div class="list-item"><p>No runtime events logged.</p></div>`;
}

function renderTopbar() {
  const settings = state.overview?.settings || {};
  const customIdentity = state.uiCustomization?.identity || {};
  const topbarSubtitle = el("topbarSubtitle");

  const title = customIdentity.dashboardName || settings.theme?.dashboardName || "ZeroGravityClaw";
  const avatar = customIdentity.avatarEmoji || settings.theme?.avatarEmoji || "GX";
  const subtitleText = customIdentity.topbarSubtitle || `Model: ${settings.model || "--"}`;
  const topbarTitle = customIdentity.topbarTitle || `${title} Mission HQ`;

  setText("brandTitle", title);
  setText("topbarTitle", topbarTitle);
  if (topbarSubtitle) {
    topbarSubtitle.textContent = subtitleText;
  }

  const avatarNode = el("brandAvatar");
  if (avatarNode) {
    const imageUrl = String(customIdentity.avatarImageUrl || "").trim();
    avatarNode.textContent = imageUrl ? "" : avatar;
    avatarNode.classList.toggle("avatar-image", Boolean(imageUrl));
    avatarNode.style.backgroundImage = imageUrl ? `url("${imageUrl.replace(/"/g, '\\"')}")` : "";
  }
}

function getPrimaryAgentAvatarKey(status = {}) {
  return status.botUsername ? `main:${status.botUsername}` : "main:primary";
}

function getPrimaryAgentLabel(status = {}) {
  return status.botUsername ? `@${status.botUsername}` : status.personaStatus || "Main Agent";
}

function renderPrimaryAgentAvatar(status = {}) {
  const avatarNode = el("metricAgentAvatar");
  if (!avatarNode) return;

  const label = getPrimaryAgentLabel(status);
  const avatarKey = getPrimaryAgentAvatarKey(status);
  const imageUrl = getAgentAvatarUrl(avatarKey);
  const fallback = getInitials(label, "AI");

  avatarNode.classList.toggle("has-image", Boolean(imageUrl));
  if (imageUrl) {
    avatarNode.innerHTML = `<img src="${safe(imageUrl)}" alt="${safe(label)} avatar" loading="lazy" />`;
  } else {
    avatarNode.textContent = fallback;
  }
  avatarNode.title = `${label} avatar`;
}

function renderOverviewPanel() {
  if (!state.overview) return;
  const status = state.overview.status || {};
  const tasks = state.overview.tasks || [];
  const runs = state.overview.activeRuns || [];
  const customIdentity = state.uiCustomization?.identity || {};

  setText("heroKickerText", customIdentity.heroKicker || "Mission Brief");
  setText("heroTitleText", customIdentity.heroTitle || "Run your day in one screen");
  setText(
    "heroSubtitleText",
    customIdentity.heroSubtitle ||
      "Priorities, task breakdowns, action capture, and agent execution status in one focused workspace.",
  );

  const openTasks = tasks.filter((t) => t.status !== "done").length;
  const workingTasks = tasks.filter((t) => t.status === "in_progress").length;

  setText("metricAgent", status.personaStatus || (status.botOnline ? "Online" : "Offline"));
  setText("metricAgentMeta", status.botUsername ? `@${status.botUsername}` : "No bot handle");
  setText("metricUptime", formatUptime(status.uptime || 0));
  setText("metricTasks", `${openTasks}`);
  setText("metricTasksMeta", `${workingTasks} in progress`);
  setText("metricRuns", `${runs.length}`);
  setText("metricRunsMeta", runs.length ? "Execution in flight" : "No active run");
  renderPrimaryAgentAvatar(status);
  const mainAgentAvatarKey = getPrimaryAgentAvatarKey(status);
  const clearMainAgentAvatarBtn = el("clearMainAgentAvatarBtn");
  if (clearMainAgentAvatarBtn instanceof HTMLButtonElement) {
    clearMainAgentAvatarBtn.disabled = !getAgentAvatarUrl(mainAgentAvatarKey);
  }

  const activeRunList = el("activeRunList");
  if (activeRunList) {
    activeRunList.innerHTML = runs.length
      ? runs
          .slice(0, 8)
          .map(
            (run) => `
        <div class="list-item">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
            <h4>${safe(run.title)}</h4>
            <span class="badge ${safe(run.status)}">${safe(run.status)}</span>
          </div>
          <p>${safe(run.input || "")}</p>
        </div>`,
          )
          .join("")
      : `<div class="list-item"><p>No active runs.</p></div>`;
  }

  const focusList = el("focusTaskList");
  const focusTasks = tasks
    .filter((task) => task.status === "in_progress" || task.status === "todo")
    .slice(0, 8);

  if (focusList) {
    focusList.innerHTML = focusTasks.length
      ? focusTasks
          .map(
            (task) => `
        <div class="list-item">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
            <h4>${safe(task.title)}</h4>
            <span class="badge">${safe(TASK_PRIORITY_LABELS[task.priority] || task.priority)}</span>
          </div>
          <p>${safe(task.details || "No details.")}</p>
        </div>`,
          )
          .join("")
      : `<div class="list-item"><p>No focus task yet. Add one in Planner.</p></div>`;
  }

  renderCommandDesk();
}

function clampPercent(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function renderShowcasePanel() {
  if (!state.overview) return;
  const tasks = state.overview.tasks || [];
  const runs = state.overview.runs || [];
  const activity = state.overview.activity || [];

  const completedTasks = tasks.filter((task) => task.status === "done").length;
  const openTasks = tasks.filter((task) => task.status !== "done").length;
  const inProgress = tasks.filter((task) => task.status === "in_progress").length;
  const runningRuns = runs.filter((run) => run.status === "running").length;
  const failedRuns = runs.filter((run) => run.status === "failed" || run.status === "error").length;
  const toolCalls = activity.filter((row) => row.type === "tool_call").length;

  const momentum = clampPercent(Math.round((completedTasks / Math.max(1, tasks.length)) * 100), 18, 100);
  const focus = clampPercent(Math.round((inProgress / Math.max(1, openTasks)) * 100 + 38), 20, 100);
  const automation = clampPercent(35 + toolCalls * 2 + runningRuns * 8, 22, 100);
  const stability = clampPercent(100 - failedRuns * 12, 28, 100);

  const metrics = [
    {
      label: "Momentum Index",
      value: momentum,
      tone: "pink",
      meta: `${completedTasks} tasks completed`,
    },
    {
      label: "Focus Velocity",
      value: focus,
      tone: "gold",
      meta: `${inProgress} in active execution`,
    },
    {
      label: "Automation Pulse",
      value: automation,
      tone: "cyan",
      meta: `${toolCalls} tool actions logged`,
    },
    {
      label: "System Stability",
      value: stability,
      tone: "mint",
      meta: failedRuns ? `${failedRuns} incidents to review` : "No failures detected",
    },
  ];

  const strip = el("showcaseMetricStrip");
  if (strip) {
    strip.innerHTML = metrics
      .map(
        (metric) => `
          <div class="showcase-bar-row">
            <div class="showcase-bar-head">
              <strong>${safe(metric.label)}</strong>
              <span>${safe(String(metric.value))}%</span>
            </div>
            <div class="showcase-bar-track">
              <div class="showcase-bar-fill tone-${safe(metric.tone)}" style="width:${safe(String(metric.value))}%;"></div>
            </div>
            <p>${safe(metric.meta)}</p>
          </div>
        `,
      )
      .join("");
  }

  const mini = el("showcaseMiniList");
  if (mini) {
    mini.innerHTML = metrics
      .slice(0, 3)
      .map(
        (metric) => `
          <div class="showcase-mini-item">
            <div class="showcase-mini-top">
              <strong>${safe(metric.label)}</strong>
              <span>${safe(String(metric.value))}%</span>
            </div>
            <div class="showcase-mini-track">
              <div class="showcase-mini-fill tone-${safe(metric.tone)}" style="width:${safe(String(metric.value))}%;"></div>
            </div>
          </div>
        `,
      )
      .join("");
  }

  const pulseList = el("showcasePulseList");
  if (pulseList) {
    const rows = activity.slice(0, 6);
    pulseList.innerHTML = rows.length
      ? rows
          .map((row) => {
            const time = row.timestamp ? new Date(row.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--";
            return `
              <div class="list-item showcase-pulse-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(row.type || "event")}</h4>
                  <span class="showcase-chip">${safe(time)}</span>
                </div>
                <p>${safe(String(row.content || "").slice(0, 160))}</p>
              </div>
            `;
          })
          .join("")
      : `<div class="list-item"><p>Pulse feed is warming up. Trigger an action to populate this stream.</p></div>`;
  }

  setText("showcasePulseMeta", `${runningRuns} live run${runningRuns === 1 ? "" : "s"} • ${toolCalls} tool calls today`);
  setText("showcaseSceneBadge", state.showcase.enabled ? "Showcase On" : "Live");
  setText("showcaseMiniBadge", state.showcase.enabled ? "On" : "Live");
}

function renderPlanner() {
  if (!state.overview) return;
  const tasks = state.overview.tasks || [];
  const filter = el("taskFilter")?.value || "all";

  for (const status of TASK_STATUSES) {
    const col = el(`taskCol-${status}`);
    if (!col) continue;

    const filtered = tasks.filter((task) => {
      if (task.status !== status) return false;
      if (filter === "all") return true;
      return task.status === filter;
    });

    col.innerHTML = filtered.length
      ? filtered.map((task) => renderTaskCard(task)).join("")
      : `<div class="list-item"><p>No ${TASK_STATUS_LABELS[status].toLowerCase()} tasks.</p></div>`;
  }
}

function renderCommandDesk() {
  if (!state.command) return;

  const tasks = state.overview?.tasks || [];
  const select = el("overviewTaskSelect");
  if (select) {
    const current = state.command.selectedTaskId || select.value || "";
    select.innerHTML = tasks.length
      ? tasks
          .map((task) => {
            const statusLabel = TASK_STATUS_LABELS[task.status] || task.status;
            return `<option value="${safe(task.id)}">${safe(task.title)} (${safe(statusLabel)})</option>`;
          })
          .join("")
      : `<option value="">No planner tasks yet</option>`;

    const exists = tasks.some((task) => task.id === current);
    const nextId = exists ? current : tasks[0]?.id || "";
    select.value = nextId;
    state.command.selectedTaskId = nextId;
  }

  const planList = el("overviewTaskPlanList");
  if (planList) {
    const plan = state.command.plans[0];
    planList.innerHTML = plan
      ? `
          <div class="list-item">
            <h4>${safe(plan.taskTitle)}</h4>
            <p>${safe(timeAgo(plan.createdAt))} • agent-ready execution plan</p>
          </div>
          <div class="list-item">
            <h4>Subtasks</h4>
            <ol class="plan-lines">${plan.subtasks.map((step) => `<li>${safe(step)}</li>`).join("")}</ol>
          </div>
          <div class="list-item">
            <h4>Guidance</h4>
            <ul class="plan-lines">${plan.guidance.map((step) => `<li>${safe(step)}</li>`).join("")}</ul>
          </div>
          <div class="list-item">
            <h4>Scripts</h4>
            <ul class="plan-lines">${plan.scripts.map((step) => `<li>${safe(step)}</li>`).join("")}</ul>
          </div>
          <div class="list-item">
            <h4>Contacts + Resources</h4>
            <ul class="plan-lines">${plan.contacts.concat(plan.resources).map((step) => `<li>${safe(step)}</li>`).join("")}</ul>
          </div>
        `
      : `<div class="list-item"><p>Select a task and click Build Plan.</p></div>`;

    if (state.command.notes) {
      planList.innerHTML += `
        <div class="list-item">
          <h4>Saved Notes</h4>
          <p>${safe(state.command.notes)}</p>
        </div>
      `;
    }
  }

  setInputValueIfIdle("overviewNotesInput", state.command.notes || "");

  const combined = [
    ...(state.command.chatActions || []).map((item) => ({ ...item, sourceKey: "chat" })),
    ...(state.command.browserActions || []).map((item) => ({ ...item, sourceKey: "browser" })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 16);

  const actionFeed = el("overviewActionFeedList");
  if (actionFeed) {
    actionFeed.innerHTML = combined.length
      ? combined
          .map(
            (item) => `
              <div class="list-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(item.title)}</h4>
                  <span class="badge ${item.status === "done" ? "completed" : "needs_config"}">${safe(item.sourceKey)}</span>
                </div>
                <p>${safe(timeAgo(item.createdAt))}</p>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="toggle-action-done" data-source="${safe(item.sourceKey)}" data-item-id="${safe(item.id)}">${item.status === "done" ? "Undo" : "Done"}</button>
                  <button class="btn btn-small btn-accent" type="button" data-action="add-action-task" data-source="${safe(item.sourceKey)}" data-item-id="${safe(item.id)}">Add to Planner</button>
                  <button class="btn btn-small" type="button" data-action="delete-action-item" data-source="${safe(item.sourceKey)}" data-item-id="${safe(item.id)}">Delete</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>Import chat or browser data to auto-build action queues.</p></div>`;
  }

  const money = state.command.money || {};
  setInputValueIfIdle("overviewMoneySpendableInput", String(money.spendable ?? 0));
  setInputValueIfIdle("overviewMoneyReceivableInput", String(money.receivable ?? 0));
  setInputValueIfIdle("overviewMoneyPipelineInput", String(money.pipeline ?? 0));
  setInputValueIfIdle("overviewMoneyConfidenceInput", String(money.confidence ?? 40));
  setInputValueIfIdle("overviewMoneyExpenseInput", String(money.monthlyExpense ?? 0));

  const projectedIncome = Number(money.spendable || 0) + Number(money.receivable || 0) + Number(money.pipeline || 0) * (Number(money.confidence || 0) / 100);
  const projectedSpendable = projectedIncome - Number(money.monthlyExpense || 0);
  const runwayMonths = Number(money.monthlyExpense || 0) > 0 ? Number(money.spendable || 0) / Number(money.monthlyExpense || 1) : 0;

  const moneySummary = el("overviewMoneySummaryList");
  if (moneySummary) {
    moneySummary.innerHTML = `
      <div class="list-item">
        <h4>Projected gross</h4>
        <p>$${projectedIncome.toFixed(2)}</p>
      </div>
      <div class="list-item">
        <h4>Projected spendable</h4>
        <p>$${projectedSpendable.toFixed(2)}</p>
      </div>
      <div class="list-item">
        <h4>Current runway</h4>
        <p>${runwayMonths.toFixed(1)} month(s)</p>
      </div>
      <div class="list-item">
        <h4>Confidence-adjusted pipeline</h4>
        <p>${Number(money.confidence || 0).toFixed(0)}%</p>
      </div>
    `;
  }
}

function renderTaskCard(task) {
  const tags = Array.isArray(task.tags) ? task.tags : [];
  const statusOptions = TASK_STATUSES.map(
    (status) => `<option value="${status}" ${status === task.status ? "selected" : ""}>${TASK_STATUS_LABELS[status]}</option>`,
  ).join("");

  const priorityOptions = ["low", "medium", "high", "critical"]
    .map(
      (priority) =>
        `<option value="${priority}" ${priority === task.priority ? "selected" : ""}>${TASK_PRIORITY_LABELS[priority]}</option>`,
    )
    .join("");

  return `
    <article class="task-card">
      <div class="task-head">
        <p class="task-title">${safe(task.title)}</p>
        <span class="badge">${safe(TASK_PRIORITY_LABELS[task.priority] || task.priority)}</span>
      </div>
      <p class="task-details">${safe(task.details || "No details provided.")}</p>
      <div class="task-controls">
        <select class="input slim" data-task-id="${safe(task.id)}" data-field="status">${statusOptions}</select>
        <select class="input slim" data-task-id="${safe(task.id)}" data-field="priority">${priorityOptions}</select>
      </div>
      <div class="tag-row">${tags.map((tag) => `<span class="tag">${safe(tag)}</span>`).join("")}</div>
      <div class="task-actions">
        <button class="btn btn-small" data-action="run-task" data-task-id="${safe(task.id)}">Run</button>
        <button class="btn btn-small" data-action="delete-task" data-task-id="${safe(task.id)}">Delete</button>
      </div>
    </article>
  `;
}

function renderDatastoreMap() {
  const container = el("datastoreMapList");
  if (!container) return;
  const snapshot = state.datastores;
  if (!snapshot) {
    container.innerHTML = `<div class="list-item"><p>Datastore map unavailable.</p></div>`;
    return;
  }

  const stores = Array.isArray(snapshot.stores) ? snapshot.stores : [];
  const skills = snapshot.skills || {};
  const rows = stores.map((store) => {
    const statusClass = store.exists ? "completed" : "blocked";
    const statusLabel = store.exists ? "available" : "missing";
    return `
      <div class="list-item">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
          <strong>${safe(store.label || store.id || "Store")}</strong>
          <span class="badge ${safe(statusClass)}">${safe(statusLabel)}</span>
        </div>
        <p>${safe(store.path || "--")}</p>
      </div>
    `;
  });
  rows.push(`
    <div class="list-item">
      <h4>Skills Coverage</h4>
      <p>Registry: ${safe(String(skills.registryCount || 0))} • Local: ${safe(String(skills.localCount || 0))}</p>
    </div>
  `);
  container.innerHTML = rows.join("");
}

async function refreshDatastoreMap() {
  try {
    state.datastores = await api("/api/control/datastores");
    renderDatastoreMap();
    notify("Datastore map refreshed.");
  } catch (error) {
    notify(error.message, "error");
  }
}

function renderControls() {
  const controls = state.overview.controls || {};
  const settings = state.overview.settings || {};
  const personality = settings.personality || {};
  const voice = personality.voice || {};
  const workspace = settings.workspace || {};
  const profile = settings.userProfile || {};

  const controlKeys = [
    "schedulerEnabled",
    "automationsEnabled",
    "osGuardianEnabled",
    "deepCleanupEnabled",
    "researcherEnabled",
    "heartbeatEnabled",
    "agentChatEnabled",
    "isPaused",
    "subagentsPaused",
  ];

  controlKeys.forEach((key) => {
    const node = el(`toggle-${key}`);
    if (node) {
      const requiredFeature = CONTROL_TOGGLE_FEATURE_REQUIREMENTS[key];
      const locked = Boolean(requiredFeature && !isFeatureEnabled(requiredFeature));
      node.checked = locked ? false : Boolean(controls[key]);
      node.disabled = locked;
      if (requiredFeature) {
        applyLockNote(node.closest(".toggle-item"), requiredFeature);
      }
    }
  });

  renderSubscriptionControls();
  renderModelSelect();
  renderToolToggles();
  renderProviderToggles();
  renderSkillToggles();
  renderEliteTeamControls();
  renderCustomizationControls();
  renderDatastoreMap();

  setInputValueIfIdle("personaAgentNameInput", profile.name || "");
  setInputValueIfIdle("personaVoiceStyleInput", voice.style || "");
  setInputValueIfIdle("personaVoiceSpeedInput", String(voice.speed ?? 1));
  setInputValueIfIdle("personaVoicePitchInput", String(voice.pitch ?? 0));
  setInputValueIfIdle("personaVoiceIdInput", voice.elevenLabsVoiceId || "");
  setInputValueIfIdle("personaSystemPromptInput", personality.systemPrompt || "");
  setInputValueIfIdle("personaVerbosityInput", String(personality.verbosity ?? 5));
  setInputValueIfIdle("personaCreativityInput", String(personality.creativity ?? 7));
  setInputValueIfIdle("personaFormalityInput", String(personality.formality ?? 4));
  setInputValueIfIdle("personaHumorInput", String(personality.humor ?? 6));
  const voiceToggle = el("personaVoiceEnabledToggle");
  if (voiceToggle instanceof HTMLInputElement) {
    voiceToggle.checked = Boolean(voice.enabled);
  }

  setInputValueIfIdle("workspaceContentPathInput", workspace.contentOutputPath || "./output/content");
  setInputValueIfIdle("workspaceBusinessPathInput", workspace.businessContentPath || "./business");
  setInputValueIfIdle("workspaceMediaPathInput", workspace.mediaLibraryPath || "./output/media");
  setInputValueIfIdle("workspaceExportsPathInput", workspace.exportsPath || "./output/exports");
}

function renderSubscriptionControls() {
  const entitlements = getEntitlements();
  const isPublicBuild = Boolean(entitlements?.isPublicBuild);
  document.body.dataset.buildType = String(entitlements?.buildType || "unknown");
  document.querySelectorAll("[data-public-build-only]").forEach((node) => {
    node.classList.toggle("build-hidden", !isPublicBuild);
  });

  if (!isPublicBuild) {
    setSubscriptionModalOpen(false);
    return;
  }

  const planSelect = el("planSelect");
  const plans = Array.isArray(entitlements?.purchase?.plans) ? entitlements.purchase.plans : [];
  const activePlan = String(entitlements?.plan || state.overview?.settings?.subscription?.plan || "free");
  const activeSummary = plans.find((plan) => plan.id === activePlan)?.summary || "Plan details unavailable.";

  if (planSelect) {
    const current = planSelect.value;
    planSelect.innerHTML = plans.length
      ? plans
          .map((plan) => {
            const label = `${plan.name} (${formatPlanPrice(plan)})`;
            return `<option value="${safe(plan.id)}">${safe(label)}</option>`;
          })
          .join("")
      : `<option value="free">Free</option>`;

    if (current && plans.some((plan) => plan.id === current)) {
      planSelect.value = current;
    } else {
      planSelect.value = activePlan;
    }
  }

  const currentPlanBadge = el("currentPlanBadge");
  if (currentPlanBadge) {
    currentPlanBadge.textContent = `${entitlements?.planName || activePlan}`;
    currentPlanBadge.className = `badge ${entitlements?.isGodMode ? "completed" : ""}`;
  }

  const summaryNode = el("planSummaryText");
  if (summaryNode) {
    summaryNode.textContent = activeSummary;
  }

  const appStoreSafe = Boolean(entitlements?.appStoreCompliant);
  const appStoreBadge = el("appStoreModeBadge");
  if (appStoreBadge) {
    appStoreBadge.textContent = appStoreSafe ? "App Store-safe mode" : "Direct mode";
    appStoreBadge.className = `badge ${appStoreSafe ? "needs_config" : "completed"}`;
  }

  const toggleModeBtn = el("toggleAppStoreModeBtn");
  if (toggleModeBtn) {
    toggleModeBtn.textContent = `App Store Safe: ${appStoreSafe ? "On" : "Off"}`;
  }

  const planCatalogList = el("planCatalogList");
  if (planCatalogList) {
    planCatalogList.innerHTML = plans.length
      ? plans
          .map((plan) => {
            const selected = plan.id === activePlan;
            return `
              <article class="plan-card ${selected ? "active" : ""}">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(plan.name)}</h4>
                  <span class="badge ${selected ? "connected" : ""}">${selected ? "active" : "available"}</span>
                </div>
                <p class="plan-price">${safe(formatPlanPrice(plan))}</p>
                <p>${safe(plan.summary || "")}</p>
                <p>${safe((plan.features || []).slice(0, 4).map(featureTitle).join(" • "))}</p>
              </article>
            `;
          })
          .join("")
      : `<div class="list-item"><p>No plans available.</p></div>`;
  }

  const lockedFeatureList = el("lockedFeatureList");
  if (lockedFeatureList) {
    const locked = Array.isArray(entitlements?.lockedFeatures) ? entitlements.lockedFeatures : [];
    lockedFeatureList.innerHTML = locked.length
      ? locked
          .slice(0, 24)
          .map(
            (row) => `
              <div class="list-item locked-feature">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <strong>${safe(featureTitle(row.feature))}</strong>
                  <span class="badge locked">${safe(row.requiredPlan || "upgrade")}</span>
                </div>
                <p>${safe(row.reason || "Upgrade required.")}</p>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>All listed capabilities are unlocked for this build.</p></div>`;
  }

  const purchaseBtn = el("godmodePurchaseBtn");
  if (purchaseBtn) {
    purchaseBtn.disabled = !entitlements?.purchase?.godModePurchaseUrl;
  }

  const downloadBtn = el("godmodeDownloadBtn");
  if (downloadBtn) {
    downloadBtn.disabled = !entitlements?.purchase?.godModeDownloadUrl;
  }
}

function renderModelSelect() {
  const select = el("modelSelect");
  if (!select) return;

  const modelRows = Array.isArray(state.models) ? state.models : [];
  const byModel = new Map();
  for (const row of modelRows) {
    const modelId = String(row?.model || "").trim();
    if (!modelId) continue;

    const existing = byModel.get(modelId);
    const rank = Number(row?.powerScore || 0) + (row?.providerEnabled ? 50 : 0) + (row?.selected ? 120 : 0);
    if (!existing || rank > existing.rank) {
      byModel.set(modelId, { ...row, rank });
    }
  }

  const rows = Array.from(byModel.values()).sort((a, b) => {
    const scoreDelta = Number(b?.powerScore || 0) - Number(a?.powerScore || 0);
    if (scoreDelta !== 0) return scoreDelta;
    return String(a?.model || "").localeCompare(String(b?.model || ""));
  });

  const selectedRow = rows.find((row) => row.selected) || rows[0] || null;
  const selectedModelId = String(select.value || selectedRow?.model || "").trim();

  const tierLabel = (tier) => {
    switch (String(tier || "").toLowerCase()) {
      case "elite":
        return "Elite";
      case "pro":
        return "Pro";
      case "balanced":
        return "Balanced";
      case "speed":
        return "Speed";
      default:
        return "Other";
    }
  };

  const tierWeight = (tier) => {
    switch (String(tier || "").toLowerCase()) {
      case "elite":
        return 1;
      case "pro":
        return 2;
      case "balanced":
        return 3;
      case "speed":
        return 4;
      default:
        return 5;
    }
  };

  const grouped = new Map();
  for (const row of rows) {
    const label = tierLabel(row.powerTier);
    if (!grouped.has(label)) grouped.set(label, []);
    grouped.get(label).push(row);
  }

  const optionMarkup = Array.from(grouped.entries())
    .sort((a, b) => tierWeight(a[0]) - tierWeight(b[0]))
    .map(([label, groupRows]) => {
      const options = groupRows
        .map((row) => {
          const usage = row?.usage || {};
          const provider = row.providerEnabled ? row.providerName : `${row.providerName} (unavailable)`;
          const usageHint = usage.requestLimit
            ? `${Number(usage.requestUsagePct || 0)}% req`
            : "no req cap";
          const selected = String(row.model) === selectedModelId;
          return `<option value="${safe(row.model)}" ${selected ? "selected" : ""} ${row.providerEnabled ? "" : "disabled"}>${safe(
            row.model,
          )} • ${safe(provider)} • ${safe(usageHint)}</option>`;
        })
        .join("");
      return `<optgroup label="${safe(label)}">${options}</optgroup>`;
    })
    .join("");

  select.innerHTML = optionMarkup || `<option value="">No models available</option>`;

  const finalSelected = rows.find((row) => String(row.model) === String(select.value || "").trim()) || selectedRow;
  if (finalSelected && !select.value) {
    select.value = finalSelected.model;
  }

  const catalog = el("modelCatalogList");
  if (catalog) {
    catalog.innerHTML = rows.length
      ? rows
          .map((row) => {
            const usage = row?.usage || {};
            const features = Array.isArray(row.features) ? row.features.slice(0, 6) : [];
            const isSelected = String(select.value || "") === String(row.model);
            const requestUsage = Number(usage.requestUsagePct || 0);
            const tokenUsage = Number(usage.tokenUsagePct || 0);
            const providerLabel = row.providerEnabled ? row.providerName : `${row.providerName} unavailable`;
            const limitText = usage.requestLimit
              ? `${Number(usage.requestsUsed || 0)} / ${Number(usage.requestLimit || 0)} req`
              : `${Number(usage.requestsUsed || 0)} req tracked`;
            const tokenText = usage.tokenLimit
              ? `${Number(usage.tokensUsed || 0)} / ${Number(usage.tokenLimit || 0)} tok`
              : `${Number(usage.tokensUsed || 0)} tok tracked`;

            return `
              <article class="model-catalog-item ${isSelected ? "selected" : ""} ${row.providerEnabled ? "" : "disabled"}">
                <div class="model-catalog-head">
                  <div>
                    <h3>${safe(row.model)}</h3>
                    <p>${safe(providerLabel)} • ${safe(tierLabel(row.powerTier))} • ${safe(row.speedClass || "balanced")}</p>
                  </div>
                  <button class="btn btn-small ${isSelected ? "btn-accent" : "btn-ghost"}" type="button" data-model-pick="${safe(
                    row.model,
                  )}" ${row.providerEnabled ? "" : "disabled"}>
                    ${isSelected ? "Selected" : "Use"}
                  </button>
                </div>
                <div class="model-feature-row">
                  ${features.map((feature) => `<span class="model-feature-pill">${safe(feature)}</span>`).join("") || "<span class=\"model-feature-pill\">general</span>"}
                </div>
                <div class="model-usage-block">
                  <div class="model-usage-label"><span>Requests</span><strong>${safe(limitText)}</strong></div>
                  <div class="model-usage-track"><i style="width:${safe(String(requestUsage))}%"></i></div>
                  <div class="model-usage-label"><span>Tokens</span><strong>${safe(tokenText)}</strong></div>
                  <div class="model-usage-track"><i style="width:${safe(String(tokenUsage))}%"></i></div>
                </div>
              </article>
            `;
          })
          .join("")
      : `<div class="list-item"><p>No model metadata available.</p></div>`;
  }

  const meta = el("modelSelectorMeta");
  if (meta) {
    const active = rows.find((row) => String(row.model) === String(select.value || "").trim()) || selectedRow;
    if (active) {
      const avgLatency = Number(active?.usage?.avgLatencyMs || 0);
      const failRate = Number(active?.usage?.failureRatePct || 0);
      meta.textContent = `Active: ${active.model} • Power ${Number(active.powerScore || 0)} • Avg latency ${avgLatency}ms • Fail rate ${failRate}%`;
    } else {
      meta.textContent = "No active model selected.";
    }
  }

  const locked = !isFeatureEnabled("advanced_models");
  select.disabled = locked;
  if (locked) {
    select.title = getFeatureLockReason("advanced_models");
  } else {
    select.removeAttribute("title");
  }

  const applyButton = el("applyModelBtn");
  if (applyButton) {
    applyButton.disabled = locked;
    if (locked) {
      applyButton.title = getFeatureLockReason("advanced_models");
    } else {
      applyButton.removeAttribute("title");
    }
  }

  const catalogButtons = document.querySelectorAll("#modelCatalogList [data-model-pick]");
  catalogButtons.forEach((button) => {
    if (!(button instanceof HTMLButtonElement)) return;
    button.disabled = locked || button.disabled;
    if (locked) {
      button.title = getFeatureLockReason("advanced_models");
    } else if (!button.disabled) {
      button.removeAttribute("title");
    }
  });
}

function renderToolToggles() {
  const container = el("toolToggleList");
  if (!container) return;

  const tools = state.overview.settings?.tools || [];
  const toolsToggleLocked = !isFeatureEnabled("custom_tools");
  const toolsToggleReason = getFeatureLockReason("custom_tools");
  const toolsTogglePlan = getRequiredPlan("custom_tools");
  container.innerHTML = tools.length
    ? tools
        .map((tool) => {
          const feature = TOOL_FEATURE_REQUIREMENTS[tool.name];
          const featureLocked = Boolean(feature && !isFeatureEnabled(feature));
          const locked = toolsToggleLocked || featureLocked;
          const reason = toolsToggleLocked
            ? `${toolsToggleReason}${toolsTogglePlan ? ` (requires ${toolsTogglePlan})` : ""}`
            : feature
              ? `${getFeatureLockReason(feature)}${getRequiredPlan(feature) ? ` (requires ${getRequiredPlan(feature)})` : ""}`
              : "";
          return `
            <label class="toggle-row ${locked ? "locked" : ""}" ${locked ? `title="${safe(reason)}"` : ""}>
              <div class="meta">
                <strong>${safe(tool.name)}</strong>
                <span>${safe(tool.description || "")}</span>
                ${locked ? `<span class="lock-note">${safe(reason)}</span>` : ""}
              </div>
              <input type="checkbox" data-tool="${safe(tool.name)}" ${tool.enabled ? "checked" : ""} ${locked ? "disabled" : ""} />
            </label>
          `;
        })
        .join("")
    : `<div class="list-item"><p>No tools discovered.</p></div>`;
}

function renderProviderToggles() {
  const container = el("providerToggleList");
  if (!container) return;

  const providers = state.overview.providers || [];
  const locked = !isFeatureEnabled("provider_control");
  const reason = `${getFeatureLockReason("provider_control")}${getRequiredPlan("provider_control") ? ` (requires ${getRequiredPlan("provider_control")})` : ""}`;
  container.innerHTML = providers.length
    ? providers
        .map(
          (provider) => `
      <label class="toggle-row ${locked ? "locked" : ""}" ${locked ? `title="${safe(reason)}"` : ""}>
        <div class="meta">
          <strong>${safe(provider.name)}</strong>
          <span>${safe(provider.apiUrl || "")}${provider.hasApiKey ? " | key set" : " | key missing"}</span>
          ${locked ? `<span class="lock-note">${safe(reason)}</span>` : ""}
        </div>
        <input type="checkbox" data-provider="${safe(provider.id)}" ${provider.enabled ? "checked" : ""} ${locked ? "disabled" : ""} />
      </label>`,
        )
        .join("")
    : `<div class="list-item"><p>No providers discovered.</p></div>`;
}

function renderSkillToggles() {
  const container = el("skillToggleList");
  if (!container) return;

  const skills = state.overview.skills || [];
  const locked = !isFeatureEnabled("skill_control");
  const reason = `${getFeatureLockReason("skill_control")}${getRequiredPlan("skill_control") ? ` (requires ${getRequiredPlan("skill_control")})` : ""}`;
  container.innerHTML = skills.length
    ? skills
        .map(
          (skill) => `
      <label class="toggle-row ${locked ? "locked" : ""}" ${locked ? `title="${safe(reason)}"` : ""}>
        <div class="meta">
          <strong>${safe(skill.name)}</strong>
          <span>${safe(skill.description || "")}</span>
          ${locked ? `<span class="lock-note">${safe(reason)}</span>` : ""}
        </div>
        <input type="checkbox" data-skill="${safe(skill.id)}" ${skill.enabled ? "checked" : ""} ${locked ? "disabled" : ""} />
      </label>`,
        )
        .join("")
    : `<div class="list-item"><p>No skills discovered.</p></div>`;
}

function renderEliteTeamControls() {
  const members = state.overview.eliteTeam || [];
  const training = state.overview.eliteTeamTraining || {};
  const stats = Array.isArray(training.memberStats) ? training.memberStats : [];
  const runMap = new Map(stats.map((row) => [row.id, row]));
  const locked = !isFeatureEnabled("elite_team");
  const lockReason = `${getFeatureLockReason("elite_team")}${getRequiredPlan("elite_team") ? ` (requires ${getRequiredPlan("elite_team")})` : ""}`;

  const alwaysOnCount = members.filter((member) => member.alwaysOn).length;
  const onDemandCount = Math.max(0, members.length - alwaysOnCount);

  if (el("eliteTeamMemberCount")) el("eliteTeamMemberCount").textContent = String(members.length);
  if (el("eliteTeamAlwaysOnCount")) el("eliteTeamAlwaysOnCount").textContent = String(alwaysOnCount);
  if (el("eliteTeamOnDemandCount")) el("eliteTeamOnDemandCount").textContent = String(onDemandCount);
  if (el("eliteTeamRunCount")) el("eliteTeamRunCount").textContent = String(training.totalRuns ?? 0);
  if (el("eliteTeamUpdatedAt")) {
    el("eliteTeamUpdatedAt").textContent = training.updatedAt
      ? `Last update: ${new Date(training.updatedAt).toLocaleString()}`
      : "Last update: --";
  }

  const select = el("eliteAgentSelect");
  if (select) {
    const current = select.value;
    select.innerHTML = members.length
      ? members
          .map((member) => {
            const row = runMap.get(member.id);
            const runs = row?.runs || 0;
            return `<option value="${safe(member.id)}">${safe(member.name)} (${member.alwaysOn ? "always-on" : "on-demand"}, runs: ${runs})</option>`;
          })
          .join("")
      : `<option value="">No specialists available</option>`;

    if (current && members.some((member) => member.id === current)) {
      select.value = current;
    }
    select.disabled = locked;
    if (locked) {
      select.title = lockReason;
    } else {
      select.removeAttribute("title");
    }
  }

  const promptInput = el("eliteAgentMessageInput");
  if (promptInput) {
    promptInput.disabled = locked;
    if (locked) {
      promptInput.title = lockReason;
    } else {
      promptInput.removeAttribute("title");
    }
  }

  const runButton = el("eliteAgentRunForm")?.querySelector("button[type='submit']");
  if (runButton) {
    runButton.disabled = locked;
    if (locked) {
      runButton.title = lockReason;
    } else {
      runButton.removeAttribute("title");
    }
  }

  const runResult = el("eliteRunResult");
  if (runResult && locked) {
    runResult.innerHTML = `<div class="list-item"><p>${safe(lockReason)}</p></div>`;
  }

  const list = el("eliteTeamList");
  if (!list) return;

  const sorted = [...members].sort((a, b) => {
    const aRuns = runMap.get(a.id)?.runs || 0;
    const bRuns = runMap.get(b.id)?.runs || 0;
    return bRuns - aRuns;
  });

  list.innerHTML = sorted.length
    ? sorted
        .map((member) => {
          const row = runMap.get(member.id);
          const runs = row?.runs || 0;
          const lastRun = row?.lastRunAt ? new Date(row.lastRunAt).toLocaleString() : "Never";
          const avatarKey = `elite:${member.id}`;
          const avatarUrl = getAgentAvatarUrl(avatarKey);
          const avatarMarkup = buildAvatarMarkup({
            imageUrl: avatarUrl,
            fallback: member.name || "AI",
            alt: `${member.name} avatar`,
          });
          return `
            <div class="list-item elite-member-row">
              <div class="elite-member-head">
                <div class="elite-member-identity">
                  ${avatarMarkup}
                  <div class="elite-member-name-wrap">
                    <h4>${safe(member.name)}</h4>
                    <p class="muted elite-member-meta">Last run: ${safe(lastRun)}</p>
                  </div>
                </div>
                <div class="elite-badge-row">
                  <span class="badge ${member.alwaysOn ? "completed" : "needs_config"}">${member.alwaysOn ? "always-on" : "on-demand"}</span>
                  <span class="badge connected">runs ${runs}</span>
                </div>
              </div>
              <p>${safe(member.title)} • ${safe(member.description)}</p>
              <div class="agent-avatar-tools">
                <button
                  class="btn btn-small"
                  type="button"
                  data-action="set-agent-avatar-url"
                  data-member-id="${safe(member.id)}"
                  data-member-name="${safe(member.name)}"
                >
                  Avatar URL
                </button>
                <button
                  class="btn btn-small"
                  type="button"
                  data-action="upload-agent-avatar"
                  data-member-id="${safe(member.id)}"
                  data-member-name="${safe(member.name)}"
                >
                  Upload Pic
                </button>
                <button
                  class="btn btn-small"
                  type="button"
                  data-action="clear-agent-avatar"
                  data-member-id="${safe(member.id)}"
                >
                  Reset
                </button>
              </div>
              <div class="connector-actions">
                <button
                  class="btn btn-small btn-accent"
                  type="button"
                  data-action="run-elite"
                  data-member-id="${safe(member.id)}"
                  data-member-name="${safe(member.name)}"
                  ${locked ? "disabled" : ""}
                  ${locked ? `title="${safe(lockReason)}"` : ""}
                >
                  Run
                </button>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="list-item"><p>No elite specialists loaded.</p></div>`;
}

function getInboxSuite() {
  return state.personalHub?.inboxSuite || null;
}

function renderInboxSuite() {
  const suite = getInboxSuite();
  const statsNode = el("inboxSuiteStats");
  const screenerNode = el("inboxScreenerList");
  const unsubNode = el("inboxUnsubscriberList");
  const rulesNode = el("inboxRuleList");
  const privacyNode = el("inboxPrivacyList");
  const readLaterNode = el("inboxReadLaterList");

  if (!suite) {
    if (statsNode) statsNode.textContent = "Run Personal Hub sync to load inbox suite.";
    if (screenerNode) screenerNode.innerHTML = `<div class="list-item"><p>No screener data.</p></div>`;
    if (unsubNode) unsubNode.innerHTML = `<div class="list-item"><p>No unsubscriber data.</p></div>`;
    if (rulesNode) rulesNode.innerHTML = `<div class="list-item"><p>No rules loaded.</p></div>`;
    if (privacyNode) privacyNode.innerHTML = `<div class="list-item"><p>No privacy alerts.</p></div>`;
    if (readLaterNode) readLaterNode.innerHTML = `<div class="list-item"><p>No read-later items.</p></div>`;
    return;
  }

  if (statsNode) {
    const stats = suite.stats || {};
    statsNode.textContent = `Inbox: ${stats.totalMessages || 0} • Screener: ${stats.screenerCount || 0} • Unsubscriber: ${stats.unsubscribeCount || 0} • Rules: ${stats.rulesEnabled || 0} • Privacy alerts: ${stats.privacyAlertCount || 0}`;
  }

  if (screenerNode) {
    const rows = suite.screenerQueue || [];
    screenerNode.innerHTML = rows.length
      ? rows
          .slice(0, 8)
          .map(
            (row) => `
              <div class="list-item">
                <h4>${safe(row.sender)}</h4>
                <p>${safe(row.subject)} • importance ${safe(String(row.importance || 0))}</p>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="inbox-screener" data-decision="allow" data-sender="${safe(row.sender)}">Allow</button>
                  <button class="btn btn-small btn-accent" type="button" data-action="inbox-screener" data-decision="block" data-sender="${safe(row.sender)}">Block</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No pending senders.</p></div>`;
  }

  if (unsubNode) {
    const rows = suite.unsubscribeCandidates || [];
    unsubNode.innerHTML = rows.length
      ? rows
          .slice(0, 10)
          .map(
            (row) => `
              <div class="list-item">
                <h4>${safe(row.subject)}</h4>
                <p>${safe(row.sender)}</p>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="inbox-manual-action" data-inbox-action="unsubscribe" data-sender="${safe(row.sender)}" data-item-id="${safe(row.id)}">Unsubscribe</button>
                  <button class="btn btn-small" type="button" data-action="inbox-manual-action" data-inbox-action="read_later" data-item-id="${safe(row.id)}">Read Later</button>
                  <button class="btn btn-small btn-accent" type="button" data-action="inbox-manual-action" data-inbox-action="trash" data-item-id="${safe(row.id)}">Trash</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No unsubscribe candidates.</p></div>`;
  }

  if (rulesNode) {
    const rows = suite.rules || [];
    rulesNode.innerHTML = rows.length
      ? rows
          .map(
            (rule) => `
              <div class="list-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(rule.name)}</h4>
                  <span class="badge ${rule.enabled ? "connected" : "needs_config"}">${rule.enabled ? "enabled" : "disabled"}</span>
                </div>
                <p>Action: ${safe(rule.action)} • Tag: ${safe(rule.matcher?.tag || "any")} • Age: ${safe(String(rule.matcher?.olderThanDays || 0))}d</p>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="toggle-inbox-rule" data-rule-id="${safe(rule.id)}" data-next-enabled="${rule.enabled ? "0" : "1"}">${rule.enabled ? "Disable" : "Enable"}</button>
                  <button class="btn btn-small btn-accent" type="button" data-action="delete-inbox-rule" data-rule-id="${safe(rule.id)}">Delete</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No auto-clean rules configured.</p></div>`;
  }

  if (privacyNode) {
    const rows = suite.privacyAlerts || [];
    privacyNode.innerHTML = rows.length
      ? rows
          .slice(0, 10)
          .map(
            (row) => `
              <div class="list-item">
                <h4>${safe(row.subject)}</h4>
                <p>${safe(row.sender)} • ${safe((row.riskFlags || []).join(", "))}</p>
                <div class="connector-actions">
                  <button class="btn btn-small btn-accent" type="button" data-action="inbox-screener" data-decision="block" data-sender="${safe(row.sender)}">Block Sender</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No privacy alerts right now.</p></div>`;
  }

  if (readLaterNode) {
    const rows = suite.readLaterQueue || [];
    readLaterNode.innerHTML = rows.length
      ? rows
          .slice(0, 10)
          .map(
            (row) => `
              <div class="list-item">
                <h4>${safe(row.subject)}</h4>
                <p>${safe(row.sender)} • queued for later</p>
                <div class="connector-actions">
                  <button class="btn btn-small" type="button" data-action="inbox-manual-action" data-inbox-action="archive" data-item-id="${safe(row.id)}">Archive</button>
                  <button class="btn btn-small btn-accent" type="button" data-action="inbox-manual-action" data-inbox-action="trash" data-item-id="${safe(row.id)}">Trash</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>Read-later queue is empty.</p></div>`;
  }
}

function renderPersonal() {
  const hub = state.personalHub;
  if (!hub) {
    setText("personalMoodScore", "--");
    setText("personalProductivityScore", "--");
    setText("personalApproach", "Personal hub unavailable. Sync to load.");
    renderInboxSuite();
    return;
  }

  setText("personalMoodScore", String(hub.mood?.score ?? "--"));
  setText("personalMoodMeta", `${hub.mood?.label || "steady"} (${hub.mood?.trend || "steady"})`);
  setText("personalProductivityScore", String(hub.productivity?.score ?? "--"));
  setText("personalProductivityMeta", `${hub.productivity?.trend || "steady"} | ${hub.productivity?.focusMinutes || 0} focus min`);
  setText("personalApproach", hub.mood?.recommendedApproach || "No adaptive guidance yet.");

  renderSimpleList(
    "personalRecommendationList",
    (hub.recommendations || []).map((item) => ({ title: item, meta: "" })),
    "No recommendations yet.",
  );

  renderSimpleList(
    "appRecommendationList",
    (hub.appRecommendations || []).map((item) => ({
      title: `${item.appName} (${item.priority})`,
      meta: `${item.reason} — ${item.suggestedWorkflow}`,
    })),
    "No app recommendations yet.",
  );

  const workflowContainer = el("workflowActionList");
  if (workflowContainer) {
    const workflows = state.personalWorkflows?.workflows || [];
    const workflowsLocked = !isFeatureEnabled("automations");
    const workflowsReason = `${getFeatureLockReason("automations")}${getRequiredPlan("automations") ? ` (requires ${getRequiredPlan("automations")})` : ""}`;
    workflowContainer.innerHTML = workflows.length
      ? workflows
          .map(
            (workflow) => `
              <div class="list-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(workflow.name)}</h4>
                  <span class="badge ${workflow.ready ? "completed" : "failed"}">${workflow.ready ? "ready" : "needs setup"}</span>
                </div>
                <p>${safe(workflow.description || "")}</p>
                ${workflowsLocked ? `<p class="lock-note">${safe(workflowsReason)}</p>` : ""}
                <div class="connector-actions">
                  <button
                    class="btn btn-small btn-accent"
                    data-action="run-workflow"
                    data-workflow-id="${safe(workflow.id)}"
                    type="button"
                    ${workflowsLocked ? "disabled" : ""}
                    ${workflowsLocked ? `title="${safe(workflowsReason)}"` : ""}
                  >Run</button>
                </div>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No workflows available.</p></div>`;
  }

  renderSimpleList(
    "personalCalendarList",
    (hub.calendarEvents || []).map((event) => ({
      title: event.title,
      meta: `${new Date(event.startsAt).toLocaleString()}${event.location ? ` • ${event.location}` : ""}`,
    })),
    "No calendar events. Connect ICS or webhook events.",
  );

  renderSimpleList(
    "personalEmailList",
    (hub.reviewEmails || []).map((email) => ({
      title: email.subject,
      meta: `${email.reason} • importance ${email.importance}`,
    })),
    "No email candidates. Connect email feed or webhook email events.",
  );
  renderInboxSuite();

  renderSimpleList(
    "personalNewsList",
    (hub.news || []).map((item) => ({
      title: item.title,
      meta: `${item.source} • relevance ${item.relevance}`,
      href: item.url,
    })),
    "No news items. Add feed URLs to News connector.",
  );

  renderSimpleList(
    "personalPromoList",
    (hub.freebies || []).map((item) => ({
      title: item.title,
      meta: `${item.provider} • score ${item.score}`,
      href: item.url,
    })),
    "No promos yet. Enable freebies/deals feed.",
  );

  const connectorContainer = el("personalConnectorList");
  if (connectorContainer) {
    const catalogMap = new Map((hub.connectorCatalog || []).map((template) => [template.type, template]));
    connectorContainer.innerHTML = (hub.connectors || []).length
      ? (hub.connectors || [])
          .map((connector) => {
            const template = catalogMap.get(connector.type);
            const fieldRows = (template?.fields || [])
              .map((field) => {
                const value = connector.config?.[field.key] || "";
                return `
                  <label class="connector-field-row">
                    <span>${safe(field.label)}</span>
                    <input
                      class="input slim"
                      type="${field.type === "password" ? "password" : "text"}"
                      data-field-key="${safe(field.key)}"
                      value="${safe(value)}"
                      placeholder="${safe(field.placeholder || "")}"
                    />
                  </label>
                `;
              })
              .join("");

            return `
              <div class="connector-card"
                data-connector-id="${safe(connector.id)}"
                data-connector-type="${safe(connector.type)}"
                data-connector-name="${safe(connector.name)}"
                data-enabled="${connector.enabled ? "1" : "0"}"
              >
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <strong>${safe(connector.name)}</strong>
                  <span class="badge ${safe(connector.status)}">${safe(connector.status)}</span>
                </div>
                <p class="muted" style="margin:4px 0 0;">${safe(connector.description || "")}</p>
                ${fieldRows}
                ${connector.lastError ? `<p class="muted" style="color:#a33c3c;margin-top:6px;">${safe(connector.lastError)}</p>` : ""}
                <div class="connector-actions">
                  <button
                    class="btn btn-small"
                    data-action="toggle-connector"
                    data-next-enabled="${connector.enabled ? "0" : "1"}"
                    type="button"
                  >${connector.enabled ? "Disable" : "Enable"}</button>
                  <button class="btn btn-small btn-accent" data-action="save-connector" type="button">Save</button>
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="list-item"><p>No connectors discovered.</p></div>`;
  }

  const webhookContainer = el("personalWebhookList");
  if (webhookContainer) {
    const endpoints = hub.webhookEndpoints || [];
    webhookContainer.innerHTML = endpoints.length
      ? endpoints
          .map(
            (endpoint) => `
              <div class="list-item">
                <h4>${safe(endpoint.name)}</h4>
                <p class="mono-wrap">${safe(endpoint.url)}</p>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No webhook endpoints configured yet.</p></div>`;
  }

  const appContainer = el("personalMacAppsList");
  if (appContainer) {
    const apps = hub.macApps || [];
    appContainer.innerHTML = apps.length
      ? apps
          .map(
            (app) => `
              <div class="list-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <h4>${safe(app.name)}</h4>
                  <button
                    class="btn btn-small"
                    data-action="toggle-app-connected"
                    data-app-id="${safe(app.id)}"
                    data-next-connected="${app.connected ? "0" : "1"}"
                    type="button"
                  >${app.connected ? "Connected" : "Connect"}</button>
                </div>
                <p>${safe((app.workflows || []).slice(0, 2).join(" • ") || "Workflow suggestions pending.")}</p>
              </div>
            `,
          )
          .join("")
      : `<div class="list-item"><p>No installed apps synced yet.</p></div>`;
  }
}

function renderSimpleList(elementId, items, emptyMessage) {
  const container = el(elementId);
  if (!container) return;
  container.innerHTML = items.length
    ? items
        .slice(0, 12)
        .map(
          (item) => `
      <div class="list-item">
        <h4>${safe(item.title)}</h4>
        ${item.href ? `<p><a href="${safe(item.href)}" target="_blank" rel="noreferrer">${safe(item.meta)}</a></p>` : `<p>${safe(item.meta || "")}</p>`}
      </div>`,
        )
        .join("")
    : `<div class="list-item"><p>${safe(emptyMessage)}</p></div>`;
}

function renderMonitor() {
  renderRunTable();
  renderSystemFacts();
  renderActivity();
}

function renderRunTable() {
  const tbody = el("runTableBody");
  if (!tbody) return;

  const runs = state.overview.runs || [];
  tbody.innerHTML = runs.length
    ? runs
        .slice(0, 120)
        .map(
          (run) => `
      <tr>
        <td><span class="badge ${safe(run.status)}">${safe(run.status)}</span></td>
        <td>${safe(run.kind)}</td>
        <td title="${safe(run.input || "")}">${safe(run.title)}</td>
        <td>${safe(timeAgo(run.startedAt || run.createdAt))}</td>
      </tr>`,
        )
        .join("")
    : `<tr><td colspan="4">No runs yet.</td></tr>`;
}

function renderSystemFacts() {
  const box = el("systemFacts");
  if (!box) return;

  const system = state.overview.system || {};
  const status = state.overview.status || {};

  const facts = [
    ["Load", Array.isArray(system.loadavg) ? system.loadavg.map((n) => Number(n).toFixed(2)).join(" / ") : "--"],
    ["Platform", system.platform || "--"],
    ["CPU", system.cpuModel || "--"],
    ["Cores", String(system.cpus || "--")],
    ["RAM", system.totalmem ? `${(system.totalmem / 1024 / 1024 / 1024).toFixed(1)} GB` : "--"],
    ["Free RAM", system.freemem ? `${(system.freemem / 1024 / 1024 / 1024).toFixed(1)} GB` : "--"],
    ["Bot", status.botUsername ? `@${status.botUsername}` : "--"],
    ["Uptime", formatUptime(status.uptime || 0)],
  ];

  box.innerHTML = facts
    .map(
      ([label, value]) => `
      <div class="fact">
        <h4>${safe(label)}</h4>
        <p>${safe(value)}</p>
      </div>`,
    )
    .join("");
}

function renderActivity() {
  const container = el("activityList");
  if (!container) return;

  const activity = state.overview.activity || [];
  container.innerHTML = activity.length
    ? activity
        .slice(0, 120)
        .map(
          (entry) => `
      <div class="list-item">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
          <h4>${safe(entry.type)} - ${safe(entry.direction || "")}</h4>
          <span class="badge">${safe(timeAgo(entry.timestamp))}</span>
        </div>
        <p>${safe(entry.content)}</p>
      </div>`,
        )
        .join("")
    : `<div class="list-item"><p>No activity yet.</p></div>`;
}

function timeAgo(iso) {
  if (!iso) return "--";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

function formatUptime(ms) {
  const sec = Math.floor(Number(ms || 0) / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);

  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Phase 3: God Mode interactivity
document.addEventListener("DOMContentLoaded", () => {
  const godmodeInput = document.getElementById("godmode-python-input");
  const godmodeOutput = document.getElementById("godmode-python-output");
  if (godmodeInput && godmodeOutput) {
    godmodeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        const code = godmodeInput.value;
        godmodeOutput.innerText += `\n> Executing...\n${code}\n> Done.`;
        godmodeInput.value = "";
        godmodeOutput.scrollTop = godmodeOutput.scrollHeight;
      }
    });
  }
});
