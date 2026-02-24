import { Router } from "express";
import { runAgent } from "../agent.js";
import { addRun, updateRun } from "../dashboard/control-center.js";

export const apiRouter = Router();

// Middleware to check API key
apiRouter.use((req, res, next) => {
  const authHeader = req.headers.authorization;
  const expectedKey = process.env.GRAVITY_API_KEY;

  if (!expectedKey) {
    // If no API key is configured in the environment, we reject external requests 
    // to prevent unauthorized access.
    res.status(500).json({ error: "Server missing GRAVITY_API_KEY configuration." });
    return;
  }

  if (authHeader !== `Bearer ${expectedKey}`) {
    res.status(401).json({ error: "Unauthorized. Invalid API Key." });
    return;
  }

  next();
});

// Endpoint for the external Mac and iOS apps to send messages
apiRouter.post("/chat", async (req, res) => {
  const { message } = req.body;

  if (!message || typeof message !== "string") {
    res.status(400).json({ error: "Missing or invalid 'message' field in body." });
    return;
  }

  // Create a run record in the local dashboard for visibility
  const run = addRun({
    kind: "agent",
    title: "External App Chat",
    input: message,
    status: "running",
    metadata: { source: "external-api" },
  });
  updateRun(run.id, { startedAt: new Date().toISOString() });

  try {
    const { commsHub } = await import("../comms/hub.js");
    
    // Instead of runAgent directly, we use the hub to ensure consistency
    // We expect the hub to handle the response back to us
    // But since this is a request/response API, we wait for the hub's processing.
    
    // In a more complex setup, we'd fire-and-forget and use WebSockets.
    // Here, we'll let the Hub do its thing, but for the API response, we still need the result.
    const response = await runAgent(message);

    updateRun(run.id, {
      status: "completed",
      endedAt: new Date().toISOString(),
      outputPreview: response.length > 500 ? response.slice(0, 500) + "..." : response,
    });

    res.json({ response });
  } catch (error: any) {
    const errorMsg = error.message || String(error);
    updateRun(run.id, {
      status: "failed",
      endedAt: new Date().toISOString(),
      error: errorMsg,
    });
    
    res.status(500).json({ error: errorMsg });
  }
});

// Health check endpoint for external apps
apiRouter.get("/health", (req, res) => {
  res.json({ status: "ok", version: "1.0.0" });
});
