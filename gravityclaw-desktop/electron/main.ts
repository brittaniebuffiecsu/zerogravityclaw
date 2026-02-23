import { app, BrowserWindow } from "electron";
import path from "path";
import { fileURLToPath } from "url";

const isDev = process.env.NODE_ENV === "development";

// ESM path workaround
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 450,
    height: 800,
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

async function startNativeBackend() {
  try {
    console.log("Booting unified ZeroZeroGravityClaw backend natively inside Electron...");
    // We import the compiled backend file (index.js) dynamically
    // so it executes within this node process, eliminating the need for bash scripts
    // and allowing it to be bundled into the .app
    await import("../../src/index.js");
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
  if (process.platform !== "darwin") {
    app.quit();
  }
});
