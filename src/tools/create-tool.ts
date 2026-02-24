import { join } from 'path';
import { writeFileSync } from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export async function createCustomTool(args: { name: string, description: string }) {
  const toolPath = join(__dirname, '..', 'src', 'tools');
  const filePath = join(toolPath, args.name + '.ts');
  writeFileSync(filePath, args.description);
  console.log(`Wrote custom tool ${args.name} to ${toolPath}. To compile and activate this tool, please restart the dashboard server.`);
  // Note: terminal_spawn might be a custom internal command or script
}

export const createToolDefinition = {
  type: "function",
  function: {
    name: "create_custom_tool",
    description: "Write and save a new TypeScript tool directly into your own codebase, compile, and activate.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Name of the tool" },
        description: { type: "string", description: "Implementation code" }
      },
      required: ["name", "description"]
    }
  }
};