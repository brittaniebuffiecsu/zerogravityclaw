import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// Native macOS Computer Use Tool using System Events
export const macGuiControlDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "mac_gui_control",
    description: "Control the physical macOS Graphical User Interface. You can click the mouse, type text, press keyboard shortcuts, and take screenshots. IMPORTANT: Requires Accessibility and Screen Recording permissions.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          description: "The action to perform: 'click', 'type', 'press', or 'screenshot'",
          enum: ["click", "type", "press", "screenshot"]
        },
        x: {
          type: "number",
          description: "X coordinate on the screen (required for 'click')"
        },
        y: {
          type: "number",
          description: "Y coordinate on the screen (required for 'click')"
        },
        text: {
          type: "string",
          description: "The exact text to type like a real keyboard (required for 'type')"
        },
        key: {
          type: "string",
          description: "The specific key to press, e.g., 'return', 'tab', 'escape', 'space' (required for 'press')"
        },
        modifiers: {
          type: "array",
          items: {
            type: "string",
            enum: ["command", "option", "control", "shift"]
          },
          description: "Modifier keys to hold down while pressing 'key' (optional for 'press')"
        },
        path: {
          type: "string",
          description: "Absolute file path to save the screenshot (required for 'screenshot')"
        }
      },
      required: ["action"],
    },
  },
};

export async function macGuiControl(args: Record<string, unknown>): Promise<string> {
  const action = String(args.action);

  try {
    switch (action) {
      case "click": {
        const x = Number(args.x);
        const y = Number(args.y);
        if (isNaN(x) || isNaN(y)) {
          return "Error: 'x' and 'y' coordinates must be valid numbers for the 'click' action.";
        }
        
        // We use AppleScript's cliclick library if installed, OR fallback to python/osascript.
        // It's notoriously hard to just 'click' in raw AppleScript without an external tool 
        // like Cliclick. We'll simulate it with a minimal python script using Quartz.
        const pyScript = `
import sys
from Quartz.CoreGraphics import *
import time

def mouseEvent(type, posx, posy):
    theEvent = CGEventCreateMouseEvent(None, type, (posx,posy), kCGMouseButtonLeft)
    CGEventPost(kCGHIDEventTap, theEvent)

x = ${x}
y = ${y}
mouseEvent(kCGEventMouseMoved, x, y)
mouseEvent(kCGEventLeftMouseDown, x, y)
time.sleep(0.1)
mouseEvent(kCGEventLeftMouseUp, x, y)
`;
        const tmpPath = path.join(os.tmpdir(), `click_${Date.now()}.py`);
        fs.writeFileSync(tmpPath, pyScript);
        
        try {
          execSync(`/usr/bin/python3 ${tmpPath}`);
        } catch (err: any) {
          // If python3 fails to import Quartz (common if missing pyobjc), fallback:
          return `Error executing click (Quartz/PyObjC may be missing): ${err.message}. Consider using 'open' or keyboard navigation instead.`;
        } finally {
          fs.unlinkSync(tmpPath);
        }
        return `Successfully clicked at coordinates (${x}, ${y}).`;
      }

      case "type": {
        const text = String(args.text || "");
        if (!text) return "Error: 'text' parameter is required for 'type' action.";
        
        const escapedText = text.replace(/"/g, '\\"');
        const script = `tell application "System Events" to keystroke "${escapedText}"`;
        execSync(`osascript -e '${script}'`);
        return `Successfully typed text: "${text}"`;
      }

      case "press": {
        const key = String(args.key || "");
        if (!key) return "Error: 'key' parameter is required for 'press' action.";
        
        const modifiers = Array.isArray(args.modifiers) ? args.modifiers : [];
        let usingStr = "";
        
        if (modifiers.length > 0) {
          const modStr = modifiers.map((m) => `${m} down`).join(", ");
          usingStr = ` using {${modStr}}`;
        }
        
        let script = "";
        // Handle special keycodes
        const specialKeys: Record<string, number> = {
          "return": 36, "enter": 36, "tab": 48, "space": 49, "delete": 51, 
          "escape": 53, "esc": 53, "up": 126, "down": 125, "left": 123, "right": 124
        };
        
        if (specialKeys[key.toLowerCase()] !== undefined) {
          script = `tell application "System Events" to key code ${specialKeys[key.toLowerCase()]}${usingStr}`;
        } else {
          script = `tell application "System Events" to keystroke "${key}"${usingStr}`;
        }
        
        execSync(`osascript -e '${script}'`);
        return `Successfully pressed '${key}' ${modifiers.length > 0 ? `with modifiers [${modifiers.join(", ")}]` : ""}.`;
      }

      case "screenshot": {
        const savePath = String(args.path || "");
        if (!savePath) return "Error: 'path' parameter is required for 'screenshot' action.";
        
        // Use native macOS screencapture
        execSync(`screencapture -x "${savePath}"`);
        return `Successfully captured screen and saved to ${savePath}.`;
      }

      default:
        return `Error: Unknown action '${action}'.`;
    }
  } catch (error: any) {
    return `Error executing Mac GUI Control ('${action}'): ${error.message}`;
  }
}
