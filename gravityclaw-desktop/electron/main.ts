import { app, BrowserWindow, Tray, Menu, nativeImage } from "electron";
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
let tray: Tray | null = null;
let mainWindow: BrowserWindow | null = null;

function updateTrayMenu() {
  if (!tray) return;
  const contextMenu = Menu.buildFromTemplate([
    {
      label: backendProcess ? "Stop Backend" : "Start Backend",
      click: async () => {
        if (backendProcess) {
          backendProcess.kill("SIGTERM");
          backendProcess = null;
          updateTrayMenu();
        } else {
          await startNativeBackend();
        }
      }
    },
    { type: "separator" },
    { label: "Show Dashboard", click: () => createWindow() },
    { type: "separator" },
    { 
      label: "Quit", 
      click: () => {
        if (backendProcess) backendProcess.kill("SIGTERM");
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function resolveProjectRoot(): string {
  if (process.env.GRAVITYCLAW_PROJECT_ROOT) {
    return process.env.GRAVITYCLAW_PROJECT_ROOT;
  }
  if (isDev) {
    return path.resolve(__dirname, "../..");
  }
  return path.resolve(process.resourcesPath, "backend-app");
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
  if (!isDev) return path.join(process.resourcesPath, "bin", "node");
  return "node";
}

function createWindow() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    minWidth: 360,
    minHeight: 600,
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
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

    const appName = app.getName();
    let buildType = appName.includes("Personal") ? "personal" : "public";
    try {
      const configPath = path.join(projectRoot, "build-config.json");
      if (existsSync(configPath)) {
        const config = require(configPath);
        buildType = config.buildType || buildType;
      }
    } catch (e) {
      // Ignored
    }

    const nodeBinary = findNodeBinary();
    console.log(`Booting backend via ${nodeBinary} at ${projectRoot} [Mode: ${buildType}]`);
    backendProcess = spawn(nodeBinary, ["--import", "tsx", "src/index.ts"], {
      cwd: projectRoot,
      env: {
        ...process.env,
        BUILD_TYPE: buildType,
        GRAVITYCLAW_DISABLE_TELEGRAM: process.env.GRAVITYCLAW_DISABLE_TELEGRAM || "1",
      },
      stdio: "ignore",
      detached: false,
    });

    backendProcess.on("exit", (code, signal) => {
      console.warn(`Backend process exited (code=${code ?? "null"}, signal=${signal ?? "null"}).`);
      backendProcess = null;
      updateTrayMenu();
    });

    backendProcess.on("error", (err) => {
      console.warn("Failed to spawn backend process:", err);
      backendProcess = null;
    });

    const started = await waitForBackend();
    if (!started) {
      console.warn("Backend did not pass health check within timeout.");
    }
    updateTrayMenu();
  } catch (err) {
    console.error("Failed to start native backend from Electron:", err);
  }
}

app.whenReady().then(async () => {
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("ZGC");
  tray.setToolTip("ZeroGravityClaw");
  updateTrayMenu();

  await startNativeBackend();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  // Do nothing. The app should stay running in the Menu Bar.
});
