import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import os from "os";
import { errorMessage, logWarning } from "../errors.js";

export const pythonSandboxDefinition = {
  type: "function",
  function: {
    name: "python_sandbox",
    description: "Execute arbitrary Python code in an isolated sandbox. Ideal for data analysis, complex math, or creating quick scripts. Code must be fully self-contained (imports included).",
    parameters: {
      type: "object",
      properties: {
        code: { type: "string", description: "The raw Python code to execute." }
      },
      required: ["code"]
    }
  }
};

export async function pythonSandbox(args: Record<string, unknown>): Promise<string> {
  const code = String(args.code || "");
  if (!code.trim()) return "Error: No python code provided.";

  let tmpDir: string;
  let scriptPath: string;
  try {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "python-sandbox-"));
    scriptPath = path.join(tmpDir, "script.py");
    await fs.writeFile(scriptPath, code, "utf-8");
  } catch (error) {
    return `Error: Failed to prepare the python sandbox: ${errorMessage(error)}`;
  }

  const cleanup = async () => {
    try {
      await fs.rm(tmpDir, { recursive: true, force: true });
    } catch (error) {
      logWarning("python-sandbox", `Failed to remove ${tmpDir}: ${errorMessage(error)}`);
    }
  };

  return new Promise((resolve) => {
    // Assuming python3 is available in the environment
    const proc = spawn("python3", [scriptPath], { cwd: tmpDir });
    let out = "";
    let err = "";
    let settled = false;

    const settle = async (result: string) => {
      if (settled) return;
      settled = true;
      await cleanup();
      resolve(result);
    };

    proc.stdout.on("data", (data) => (out += data.toString()));
    proc.stderr.on("data", (data) => (err += data.toString()));

    proc.on("error", (error) => {
      logWarning("python-sandbox", error);
      void settle(`Error: Failed to run python3: ${errorMessage(error)}`);
    });

    proc.on("close", (code) => {
      let result = `Exit Code: ${code}\n`;
      if (out) result += `Standard Output:\n${out}\n`;
      if (err) result += `Standard Error:\n${err}\n`;

      void settle(result.trim());
    });
  });
}
