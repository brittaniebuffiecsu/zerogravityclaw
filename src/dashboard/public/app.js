const API = "";
const POLL_MS = 7000;

const state = {
  overview: null,
  models: [],
  panel: "panel-overview",
  refreshing: false,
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

document.addEventListener("DOMContentLoaded", () => {
  bindNavigation();
  bindGeneralActions();
  bindPlannerActions();
  bindCommsActions();
  bindControlActions();

  appendChatMessage("agent", "Mission Control ready. I can plan, run, and monitor work end-to-end.");
  refreshAll();
  setInterval(() => {
    refreshAll({ quiet: true });
  }, POLL_MS);
});

function el(id) {
  return document.getElementById(id);
}

function safe(text) {
  const div = document.createElement("div");
  div.textContent = String(text ?? "");
  return div.innerHTML;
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
  state.panel = panelId;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.target === panelId);
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === panelId);
  });
}

function bindGeneralActions() {
  el("refreshAllBtn")?.addEventListener("click", () => refreshAll());
  el("refreshRunsBtn")?.addEventListener("click", () => refreshAll());
  el("refreshSystemBtn")?.addEventListener("click", () => refreshAll());
  el("taskFilter")?.addEventListener("change", () => renderPlanner());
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
      el("taskPriorityInput").value = "medium";
      notify("Task created.");
      await refreshAll({ quiet: true });
    } catch (error) {
      notify(error.message, "error");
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

function bindCommsActions() {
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

async function submitChat() {
  const input = el("chatInput");
  if (!input) return;

  const message = input.value.trim();
  if (!message) return;

  input.value = "";
  appendChatMessage("user", message);
  appendChatMessage("agent", "Thinking...", { pending: true });

  try {
    const result = await api("/api/agent", {
      method: "POST",
      body: JSON.stringify({ message }),
    });

    removePendingChat();
    appendChatMessage("agent", result.response || "No response.");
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

function bindControlActions() {
  el("saveAgentControlsBtn")?.addEventListener("click", async () => {
    const payload = {
      schedulerEnabled: el("toggle-schedulerEnabled")?.checked,
      automationsEnabled: el("toggle-automationsEnabled")?.checked,
      osGuardianEnabled: el("toggle-osGuardianEnabled")?.checked,
      deepCleanupEnabled: el("toggle-deepCleanupEnabled")?.checked,
      researcherEnabled: el("toggle-researcherEnabled")?.checked,
      heartbeatEnabled: el("toggle-heartbeatEnabled")?.checked,
      agentChatEnabled: el("toggle-agentChatEnabled")?.checked,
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

  el("applyModelBtn")?.addEventListener("click", async () => {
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

  el("toolToggleList")?.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const toolName = target.dataset.tool;
    if (!toolName) return;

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
}

async function refreshAll(options = {}) {
  if (state.refreshing) return;
  state.refreshing = true;

  try {
    const [overview, models] = await Promise.all([
      api("/api/control/overview"),
      api("/api/control/models"),
    ]);

    state.overview = overview;
    state.models = models;
    renderAll();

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

function renderAll() {
  if (!state.overview) return;

  renderStatus();
  renderTopbar();
  renderOverviewPanel();
  renderPlanner();
  renderControls();
  renderMonitor();
}

function renderStatus() {
  const status = state.overview.status || {};
  updateGlobalStatus(Boolean(status.botOnline), status.botOnline ? "Online" : "Offline");
}

function updateGlobalStatus(online, text) {
  const dot = el("globalStatusDot");
  const textNode = el("globalStatusText");
  if (!dot || !textNode) return;

  dot.className = `dot ${online ? "online" : "offline"}`;
  textNode.textContent = text;
}

function renderTopbar() {
  const settings = state.overview.settings || {};
  const topbarModel = el("topbarModel");
  if (topbarModel) {
    topbarModel.textContent = `Model: ${settings.model || "--"}`;
  }

  const title = settings.theme?.dashboardName || "ZeroGravityClaw";
  const avatar = settings.theme?.avatarEmoji || "GX";
  el("brandTitle").textContent = title;
  el("brandAvatar").textContent = avatar;
}

function renderOverviewPanel() {
  const status = state.overview.status || {};
  const tasks = state.overview.tasks || [];
  const runs = state.overview.activeRuns || [];

  const openTasks = tasks.filter((t) => t.status !== "done").length;
  const workingTasks = tasks.filter((t) => t.status === "in_progress").length;

  el("metricAgent").textContent = status.botOnline ? "Online" : "Offline";
  el("metricAgentMeta").textContent = status.botUsername ? `@${status.botUsername}` : "No bot handle";
  el("metricUptime").textContent = formatUptime(status.uptime || 0);
  el("metricTasks").textContent = `${openTasks}`;
  el("metricTasksMeta").textContent = `${workingTasks} in progress`;
  el("metricRuns").textContent = `${runs.length}`;
  el("metricRunsMeta").textContent = runs.length ? "Execution in flight" : "No active run";

  const activeRunList = el("activeRunList");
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

  const focusList = el("focusTaskList");
  const focusTasks = tasks
    .filter((task) => task.status === "in_progress" || task.status === "todo")
    .slice(0, 8);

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

function renderControls() {
  const controls = state.overview.controls || {};

  [
    "schedulerEnabled",
    "automationsEnabled",
    "osGuardianEnabled",
    "deepCleanupEnabled",
    "researcherEnabled",
    "heartbeatEnabled",
    "agentChatEnabled",
  ].forEach((key) => {
    const node = el(`toggle-${key}`);
    if (node) {
      node.checked = Boolean(controls[key]);
    }
  });

  renderModelSelect();
  renderToolToggles();
  renderProviderToggles();
  renderSkillToggles();
}

function renderModelSelect() {
  const select = el("modelSelect");
  if (!select) return;

  const modelRows = state.models || [];
  const seen = new Set();
  const options = [];

  for (const row of modelRows) {
    const key = `${row.providerId}::${row.model}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const providerLabel = row.providerEnabled ? row.providerName : `${row.providerName} (disabled provider)`;
    options.push(
      `<option value="${safe(row.model)}" ${row.selected ? "selected" : ""}>${safe(row.model)} - ${safe(providerLabel)}</option>`,
    );
  }

  select.innerHTML = options.length ? options.join("") : `<option value="">No models available</option>`;
}

function renderToolToggles() {
  const container = el("toolToggleList");
  if (!container) return;

  const tools = state.overview.settings?.tools || [];
  container.innerHTML = tools.length
    ? tools
        .map(
          (tool) => `
      <label class="toggle-row">
        <div class="meta">
          <strong>${safe(tool.name)}</strong>
          <span>${safe(tool.description || "")}</span>
        </div>
        <input type="checkbox" data-tool="${safe(tool.name)}" ${tool.enabled ? "checked" : ""} />
      </label>`,
        )
        .join("")
    : `<div class="list-item"><p>No tools discovered.</p></div>`;
}

function renderProviderToggles() {
  const container = el("providerToggleList");
  if (!container) return;

  const providers = state.overview.providers || [];
  container.innerHTML = providers.length
    ? providers
        .map(
          (provider) => `
      <label class="toggle-row">
        <div class="meta">
          <strong>${safe(provider.name)}</strong>
          <span>${safe(provider.apiUrl || "")}${provider.hasApiKey ? " | key set" : " | key missing"}</span>
        </div>
        <input type="checkbox" data-provider="${safe(provider.id)}" ${provider.enabled ? "checked" : ""} />
      </label>`,
        )
        .join("")
    : `<div class="list-item"><p>No providers discovered.</p></div>`;
}

function renderSkillToggles() {
  const container = el("skillToggleList");
  if (!container) return;

  const skills = state.overview.skills || [];
  container.innerHTML = skills.length
    ? skills
        .map(
          (skill) => `
      <label class="toggle-row">
        <div class="meta">
          <strong>${safe(skill.name)}</strong>
          <span>${safe(skill.description || "")}</span>
        </div>
        <input type="checkbox" data-skill="${safe(skill.id)}" ${skill.enabled ? "checked" : ""} />
      </label>`,
        )
        .join("")
    : `<div class="list-item"><p>No skills discovered.</p></div>`;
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
