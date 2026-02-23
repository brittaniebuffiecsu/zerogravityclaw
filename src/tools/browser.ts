
import puppeteer, { Browser, Page } from "puppeteer";

let browserInstance: Browser | null = null;
let activePage: Page | null = null;

export const browser_action = {
  type: "function",
  function: {
    name: "browser_action",
    description: "Control a live, headless web browser to interact with dynamic web applications. You can navigate, click, type, scroll, and extract content from websites that require JavaScript rendering or logging in.",
    parameters: {
      type: "object",
      properties: {
      action: {
        type: "string",
        description: "The action to perform: 'goto', 'click', 'type', 'extract', 'scroll', 'close'",
        enum: ["goto", "click", "type", "extract", "scroll", "close"]
      },
      url: {
        type: "string",
        description: "The URL to navigate to (required if action is 'goto')"
      },
      selector: {
        type: "string",
        description: "The CSS selector for the element to interact with (required for 'click', 'type', and 'extract')"
      },
      text: {
        type: "string",
        description: "The text to type into the element (required if action is 'type')"
      }
    },
      required: ["action"],
    }
  },
  execute: async (args: Record<string, unknown>): Promise<string> => {
    const action = String(args.action);

    try {
      if (action === "close") {
        if (browserInstance) {
          await browserInstance.close();
          browserInstance = null;
          activePage = null;
          return "Browser instance closed successfully.";
        }
        return "Browser is already closed.";
      }

      if (!browserInstance) {
        console.log("  🌐 Launching Puppeteer Browser Instance...");
        // Launch headless browser (adjust args for server environments if needed)
        browserInstance = await puppeteer.launch({ 
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        activePage = await browserInstance.newPage();
        
        // Anti-bot detection mitigation basics
        await activePage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36');
        await activePage.setViewport({ width: 1280, height: 800 });
      }

      if (!activePage) {
        return "Error: activePage is null.";
      }

      switch (action) {
        case "goto": {
          const url = String(args.url || "");
          if (!url) return "Error: 'url' parameter is required for 'goto' action.";
          await activePage.goto(url, { waitUntil: "networkidle2" });
          const title = await activePage.title();
          return `Successfully navigated to ${url}. Page title is "${title}".`;
        }

        case "click": {
          const selector = String(args.selector || "");
          if (!selector) return "Error: 'selector' parameter is required for 'click' action.";
          await activePage.waitForSelector(selector, { timeout: 5000 });
          await activePage.click(selector);
          return `Successfully clicked on element matching selector: ${selector}.`;
        }

        case "type": {
          const selector = String(args.selector || "");
          const text = String(args.text || "");
          if (!selector || !text) return "Error: 'selector' and 'text' parameters are required for 'type' action.";
          await activePage.waitForSelector(selector, { timeout: 5000 });
          // Clear the field first
          await activePage.click(selector, { clickCount: 3 });
          await activePage.keyboard.press('Backspace');
          await activePage.type(selector, text, { delay: 50 });
          return `Successfully typed text into element matching selector: ${selector}.`;
        }

        case "extract": {
          const selector = String(args.selector || "body");
          await activePage.waitForSelector(selector, { timeout: 5000 });
          const textContent = await activePage.$eval(selector, (el) => (el as HTMLElement).innerText || el.textContent);
          return `Extracted text from ${selector}:\n\n${textContent?.trim().slice(0, 4000) || ""}`; 
        }

        case "scroll": {
          await activePage.evaluate(() => {
            window.scrollBy(0, window.innerHeight);
          });
          return "Scrolled down one viewport height.";
        }

        default:
          return `Error: Unknown action '${action}'.`;
      }
    } catch (error: any) {
      console.error(`  ❌ Browser Action '${action}' failed: ${error.message}`);
      return `Error executing browser action '${action}': ${error.message}`;
    }
  }
};
