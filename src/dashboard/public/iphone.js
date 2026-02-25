const API = "";

const state = {
  status: null,
  tasks: [],
  refreshing: false,
};

function el(id) {
  return document.getElementById(id);
}

function safe(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function notify(message, type = "info") {
  const rack = el("toastRack");
  if (!rack) return;
  const node = document.createElement("div");
  node.className = `toast${type === "error" ? " error" : ""}`;
  node.textContent = String(message || "");
  rack.appendChild(node);
  setTimeout(() => node.remove(), 2800);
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

function formatAge(dateText) {
  const value = new Date(dateText || "").getTime();
  if (!Number.isFinite(value)) return "--";
  const diffMs = Math.max(0, Date.now() - value);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function renderStatus() {
  const status = state.status || {};
  const runtimeState = String(status.runtimeState || "offline");
  const runtimeMessage = String(status.runtimeMessage || "Unavailable");

  const botStateValue = el("botStateValue");
  if (botStateValue) {
    botStateValue.textContent = status.botOnline ? "online" : "offline";
  }

  const modelValue = el("modelValue");
  if (modelValue) {
    modelValue.textContent = String(status.model || "--");
  }

  const updatedValue = el("updatedValue");
  if (updatedValue) {
    updatedValue.textContent = formatAge(status.serverTime || new Date().toISOString());
  }

  const runtimeMessageValue = el("runtimeMessageValue");
  if (runtimeMessageValue) {
    runtimeMessageValue.textContent = runtimeMessage;
  }

  const runtimePill = el("runtimePill");
  if (runtimePill) {
    runtimePill.textContent = runtimeState.replaceAll("_", " ");
    runtimePill.classList.remove("ok", "warn", "danger");
    if (runtimeState === "running") {
      runtimePill.classList.add("ok");
    } else if (runtimeState === "paused" || runtimeState === "maintenance") {
      runtimePill.classList.add("warn");
    } else {
      runtimePill.classList.add("danger");
    }
  }
}

function sortTasks(tasks) {
  const statusWeight = {
    in_progress: 0,
    todo: 1,
    blocked: 2,
    done: 3,
  };

  return [...tasks].sort((a, b) => {
    const aWeight = statusWeight[a.status] ?? 10;
    const bWeight = statusWeight[b.status] ?? 10;
    if (aWeight !== bWeight) return aWeight - bWeight;
    const aTs = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const bTs = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return bTs - aTs;
  });
}

function renderTasks() {
  const taskList = el("taskList");
  if (!taskList) return;

  const tasks = sortTasks(Array.isArray(state.tasks) ? state.tasks : []).slice(0, 18);
  const total = Array.isArray(state.tasks) ? state.tasks.length : 0;

  const taskMeta = el("taskMeta");
  if (taskMeta) {
    const openCount = (state.tasks || []).filter((task) => task.status !== "done").length;
    taskMeta.textContent = `${openCount} open • ${total} total`;
  }

  if (!tasks.length) {
    taskList.innerHTML = `<div class="task-empty">No tasks yet. Send your first note capture above.</div>`;
    return;
  }

  taskList.innerHTML = tasks
    .map((task) => {
      const status = String(task.status || "todo");
      const priority = String(task.priority || "medium");
      return `
        <article class="task-row">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
            <p class="task-title">${safe(task.title)}</p>
            <span class="badge ${safe(status)}">${safe(status.replaceAll("_", " "))}</span>
          </div>
          <p class="task-meta">Priority: ${safe(priority)} • Updated: ${safe(formatAge(task.updatedAt || task.createdAt))}</p>
          <div class="task-actions">
            <button class="btn" type="button" data-action="run-task" data-task-id="${safe(task.id)}" ${status === "done" ? "disabled" : ""}>Run</button>
            <button class="btn" type="button" data-action="copy-task" data-task-id="${safe(task.id)}">Copy</button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function refreshAll({ quiet = false } = {}) {
  if (state.refreshing) return;
  state.refreshing = true;

  try {
    const [status, tasks] = await Promise.all([api("/api/status"), api("/api/control/tasks")]);
    state.status = status;
    state.tasks = Array.isArray(tasks) ? tasks : [];
    renderStatus();
    renderTasks();
    if (!quiet) notify("Synced");
  } catch (error) {
    notify(error.message, "error");
  } finally {
    state.refreshing = false;
  }
}

async function runCapture() {
  const noteInput = el("quickNoteInput");
  if (!(noteInput instanceof HTMLTextAreaElement)) return;

  const text = noteInput.value.trim();
  if (!text) {
    notify("Paste note text first.", "error");
    return;
  }

  const priority = String(el("quickPriorityInput")?.value || "high");
  const tags = String(el("quickTagsInput")?.value || "iphone,notes,inbox");
  const autoRun = Boolean(el("quickAutoRunInput")?.checked);
  const sendBtn = el("sendCaptureBtn");

  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = "Sending...";
  }

  try {
    const result = await api("/api/integrations/notes/import/shortcut", {
      method: "POST",
      body: JSON.stringify({
        text,
        priority,
        tags,
        autoRun,
        noteTitle: "iPhone Dashboard Capture",
        folderName: "iPhone Dashboard",
      }),
    });

    const created = Number(result?.created || 0);
    const skipped = Number(result?.skippedDuplicates || 0);
    notify(`Imported ${created} task${created === 1 ? "" : "s"}${skipped ? ` • ${skipped} duplicate${skipped === 1 ? "" : "s"} skipped` : ""}`);

    if (created > 0) {
      noteInput.value = "";
    }

    await refreshAll({ quiet: true });
  } catch (error) {
    notify(error.message, "error");
  } finally {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = "Send to ZGC";
    }
  }
}

async function copyTask(taskId) {
  const task = (state.tasks || []).find((row) => row.id === taskId);
  if (!task) return;
  const text = [
    `Task: ${task.title}`,
    `Status: ${task.status}`,
    `Priority: ${task.priority}`,
    task.details ? `Details: ${task.details}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    await navigator.clipboard.writeText(text);
    notify("Task copied.");
  } catch {
    notify("Copy failed. Try again.", "error");
  }
}

async function runTask(taskId, button) {
  if (!taskId) return;
  if (button) {
    button.disabled = true;
    button.textContent = "Running...";
  }

  try {
    await api(`/api/control/tasks/${encodeURIComponent(taskId)}/run`, { method: "POST" });
    notify("Task run complete.");
    await refreshAll({ quiet: true });
  } catch (error) {
    notify(error.message, "error");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Run";
    }
  }
}

function bindActions() {
  el("refreshBtn")?.addEventListener("click", () => refreshAll());
  el("sendCaptureBtn")?.addEventListener("click", () => runCapture());

  el("copyAppUrlBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify("App URL copied.");
    } catch {
      notify("Copy failed.", "error");
    }
  });

  el("clearCaptureBtn")?.addEventListener("click", () => {
    const noteInput = el("quickNoteInput");
    if (noteInput instanceof HTMLTextAreaElement) noteInput.value = "";
  });

  el("taskList")?.addEventListener("click", async (event) => {
    const target = event.target.closest("button[data-action]");
    if (!target) return;

    const action = target.dataset.action;
    const taskId = target.dataset.taskId;
    if (!taskId) return;

    if (action === "run-task") {
      await runTask(taskId, target);
      return;
    }

    if (action === "copy-task") {
      await copyTask(taskId);
    }
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw-iphone.js").catch((error) => {
      console.warn("Service worker registration failed", error);
    });
  });
}

function showInstallHint() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if (isIos && !isStandalone) {
    setTimeout(() => {
      notify("Install: Safari Share -> Add to Home Screen");
    }, 800);
  }
}

bindActions();
registerServiceWorker();
showInstallHint();
refreshAll({ quiet: true });
setInterval(() => refreshAll({ quiet: true }), 15000);
