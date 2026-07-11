import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import os from "os";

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

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "python-sandbox-"));
  const scriptPath = path.join(tmpDir, "script.py");
  await fs.writeFile(scriptPath, code, "utf-8");

  return new Promise((resolve) => {
    // Assuming python3 is available in the environment
    const proc = spawn("python3", [scriptPath], { cwd: tmpDir });
    let out = "";
    let err = "";

    proc.stdout.on("data", (data) => (out += data.toString()));
    proc.stderr.on("data", (data) => (err += data.toString()));

    proc.on("close", async (code) => {
      // Clean up
      try { await fs.rm(tmpDir, { recursive: true, force: true }); } catch {}
      
      let result = `Exit Code: ${code}\n`;
      if (out) result += `Standard Output:\n${out}\n`;
      if (err) result += `Standard Error:\n${err}\n`;
      
      resolve(result.trim());
    });
  });
}
