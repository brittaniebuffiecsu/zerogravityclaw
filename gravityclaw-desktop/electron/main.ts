import { app, BrowserWindow } from "electron";
import { spawn, type ChildProcessWithoutNullStreams } from "child_process";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
const BACKEND_URL = process.env.GRAVITYCLAW_BACKEND_URL || "http://127.0.0.1:3333";

// ESM path workaround
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let backendProcess: ChildProcessWithoutNullStreams | null = null;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function resolveProjectRoot(): string {
  if (process.env.GRAVITYCLAW_PROJECT_ROOT) {
    return process.env.GRAVITYCLAW_PROJECT_ROOT;
  }
  if (isDev) {
    return path.resolve(__dirname, "../..");
  }
  return path.resolve(process.resourcesPath, "app");
}

async function isBackendAlive(): Promise<boolean> {
  const timeout = setTimeout(() => {}, 0);
  clearTimeout(timeout);
  try {
    const response = await fetch(`${BACKEND_URL}/api/status`);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForBackend(maxAttempts = 40, intervalMs = 500): Promise<boolean> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await isBackendAlive()) return true;
    await wait(intervalMs);
  }
  return false;
}

function findNodeBinary(): string {
  if (process.env.GRAVITYCLAW_NODE_BIN) return process.env.GRAVITYCLAW_NODE_BIN;
  return "node";
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 450,
    height: 800,
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

async function startNativeBackend() {
  if (await isBackendAlive()) {
    console.log("Backend already running; reusing existing process.");
    return;
  }

  try {
    const projectRoot = resolveProjectRoot();
    const entry = path.join(projectRoot, "src", "index.ts");
    if (!existsSync(entry)) {
      console.warn(`Backend entry not found at ${entry}. Launch backend separately if needed.`);
      return;
    }

    const nodeBinary = findNodeBinary();
    console.log(`Booting backend via ${nodeBinary} at ${projectRoot}`);
    backendProcess = spawn(nodeBinary, ["--import", "tsx", "src/index.ts"], {
      cwd: projectRoot,
      env: {
        ...process.env,
        GRAVITYCLAW_DISABLE_TELEGRAM: process.env.GRAVITYCLAW_DISABLE_TELEGRAM || "1",
      },
      stdio: "ignore",
      detached: false,
    });

    backendProcess.on("exit", (code, signal) => {
      console.warn(`Backend process exited (code=${code ?? "null"}, signal=${signal ?? "null"}).`);
      backendProcess = null;
    });

    const started = await waitForBackend();
    if (!started) {
      console.warn("Backend did not pass health check within timeout.");
    }
  } catch (err) {
    console.error("Failed to start native backend from Electron:", err);
  }
}

app.whenReady().then(async () => {
  await startNativeBackend();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill("SIGTERM");
    backendProcess = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});
