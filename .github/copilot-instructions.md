# ZeroZeroGravityClaw — Copilot Instructions

**ZeroZeroGravityClaw (ZGC)** is a local-first autonomous AI system architected around a recursive multi-agent team, integrated communication channels, and extensible tool ecosystem. This file guides efficient development and iteration.

---

## 1. Build, Test, and Development Commands

### Development
```bash
npm run dev                 # Watch mode: tsx watch src/index.ts
npm start                   # Single run: tsx src/index.ts
npm run typecheck           # TypeScript validation without emit (stops compilation errors early)
```

### Running the Application
```bash
npm run app:start           # Start GravityClaw with Loki UI mode (Cloudflare tunnel)
npm run app:one-click       # Auto-start + create Cloudflare tunnel + save URL to tunnel.txt
npm run app:status          # Check if app is running
npm run app:stop            # Graceful shutdown
```

### Verification and Monitoring
```bash
npm run app:stability       # Run stability check (validates critical features)
npm run verify:builds       # Verify build artifacts launch correctly
npm run mac:optimizer       # Run macOS system optimization
```

**Note:** Full test suite does not exist. Use `npm run typecheck` to catch type errors before runtime, and `npm run app:stability` to verify feature functionality.

---

## 2. High-Level Architecture

### Core Concept: Recursive Multi-Agent Team

ZGC operates as a **hierarchical autonomous team** where:
- **Tiffanie (Supreme Commander)** = main agent loop in `src/agent.ts` and `src/bot.ts`
- **Elite Agent Team** (`src/elite-agent-team.ts`) = ~15-20 specialist subagents (e.g., "App Architecture God", "Full-Stack Builder Genius", "Business Operations Commander")
- **Subordinate Spawning** (`src/tools/subordinate.ts`) = any agent can dynamically spawn child agents (max depth: 3) for sub-task delegation

### Communication Entry Points

Incoming messages are routed through **comms hub** (`src/comms/hub.ts`) from:
- **Telegram** (`src/channels/telegram.ts`) — primary async channel
- **WhatsApp** (`src/channels/whatsapp.ts`) — mobile messaging
- **Discord** (`src/channels/discord.js`) — community/server
- **Email** (`src/channels/email.ts`) — async tasks
- **Web Chat** (`src/channels/web.ts`) — dashboard interface

Each channel is **stateless** — messages flow to the main agent queue, processed by the scheduler.

### Core Systems

| System | File | Purpose |
|--------|------|---------|
| **Agent Loop** | `src/agent.ts` | Runs conversations, routes to multi-agent if needed |
| **LLM Provider** | `src/llm.ts` | Abstraction over OpenAI, Groq, DeepSeek; model switching |
| **Multi-Agent Orchestrator** | `src/multi-agent.ts` | Breaks complex tasks into subtasks, routes to specialists, synthesizes results |
| **Scheduler** | `src/scheduler.ts` | Cron-based automation, background jobs, task persistence |
| **Tool System** | `src/tools/` | ~25 tools (browser, terminal, email triage, memory, mac-access, etc.) |
| **Memory** | `src/memory.ts` + `src/vector-memory.ts` | Dual memory: short-term context window + long-term semantic search |
| **Safety** | `src/safety/incidents.ts` | Incident tracking, crash detection, startup recovery |
| **Self-Healing** | `src/self-healing.ts` | Monitors runtime health, auto-repairs crashes |
| **Codebase Guardian** | `src/codebase-guardian.ts` | Audit tool for code quality, architecture coherence |
| **Dashboard** | `src/dashboard/` + `src/dashboard-server/` | Dual UI: legacy dashboard + Kimi real-time dashboard |

### Data Flow: Incoming Message → Response

```
Telegram/WhatsApp/Email/Discord/Web Chat
           ↓
    Comms Hub (src/comms/hub.ts)
           ↓
    Scheduler Queue
           ↓
    Main Agent (src/agent.ts)
           ├→ Simple Query? → Single Agent Response
           ├→ Complex Task? → Multi-Agent Orchestrator
           │                 ├→ Coordinator: break into subtasks
           │                 ├→ Dispatch to specialists (potentially in parallel)
           │                 ├→ Collect + Review results
           │                 └→ Synthesize final response
           └→ Delegatable? → Spawn Subordinate (up to depth 3)
           ↓
    Bot/Channel Response
```

### Specialist Team Roster

Auto-routed based on keyword detection and task keywords:
- **App Architecture God** — System design, data models, infrastructure
- **Full-Stack Builder Genius** — API routes, databases, frontend integration
- **UX Product Design Director** — UI/UX, user flows, design systems
- **Business Operations Commander** — Strategy, GTM, revenue modeling
- (+ ~11 others)

Specialists are trained incrementally; their run history is stored in `data/elite-agent-training.json`.

---

## 3. Key Conventions

### Code Structure
- **Entry Point**: `src/index.ts` — boots bot, dashboard, scheduler
- **Source Language**: TypeScript (ES2022) with `strict: true`, node-compatible ESM
- **Module Imports**: Use `.js` extensions in imports (ESM)
- **Config**: `src/config.ts` reads environment variables (see `.env.example`)

### File Naming
- **Modules**: kebab-case (e.g., `elite-agent-team.ts`)
- **Exports**: Named exports preferred; single large exports OK if domain-specific (e.g., `elite-agent-team`, `multi-agent`)

### LLM Integration

**Model Switching**:
- Primary provider and model set in `.env` (e.g., `OPENAI_API_KEY`, `LLM_MODEL=gpt-4o-mini`)
- Fallback providers in `src/llm.ts` (Groq, DeepSeek)
- Settings dashboard can override model per-session

**Context Window Management**:
- Max context: 8K tokens by default (configurable)
- Includes system prompt + conversation history + tool results
- Memory system adds semantic context when needed

### Incident & Safety Tracking

- `src/safety/incidents.ts` records: crashes, repairs, health checks
- Startup crash detection triggers auto-recovery (optimization + codebase audit + council deliberation)
- Incidents are stored in memory for trending + debugging

### Environment & Feature Flags

- `.env.example` lists all required variables
- `src/feature-flags.ts` gates optional features
- `GRAVITYCLAW_LOW_MEMORY_BOOT_MB` = memory threshold for low-memory mode
- `GRAVITYCLAW_DISABLE_TELEGRAM` = disable Telegram channel

### Logging & Debugging

- Use console logs (no dedicated logger framework)
- Admin notifications via `sendAdminNotification()` in `src/bot.ts`
- Dashboard live-updates available in `src/dashboard-server/`

### Data Persistence

- **Prompts**: `prompts/elite-agent-team.md` (editable team charter)
- **Training State**: `data/elite-agent-training.json` (run counts, learning notes)
- **Scheduler Jobs**: Stored in scheduler context (ephemeral until persisted to file)
- **Memory**: Stored in `data/memory/` and `data/vectors/` (embeddings)

---

## 4. Tool System (Deep Dive)

ZGC has **25+ extensible tools** organized in `src/tools/`. Each tool:
- Defines a `ChatCompletionTool` schema (LLM-readable)
- Implements an async handler function (returns string for agent context)
- Is registered in `src/tools/index.ts` in two places: `toolDefinitions[]` and `TOOL_HANDLERS` map

### Built-In Tool Categories

| Category | Tools | Purpose |
|----------|-------|---------|
| **System** | `get-current-time`, `run-local-command`, `terminal-*` | Query system state, execute shell |
| **File Ops** | `read-file`, `write-file`, `list-directory` | Filesystem access |
| **Web** | `web-browse`, `web-scrape` | Browser automation via Puppeteer |
| **Memory** | `save-memory` | Persist learnings to dual-memory (flat-file + vector DB) |
| **Communication** | `send-email`, `speak-text` | Outbound channels |
| **Intelligence** | `knowledge`, `brain-parser`, `user-intelligence` | Context enrichment |
| **Scheduling** | `core-scheduler` | Cron-based task registration |
| **Behavior** | `adjust-behavior`, `bad-bitch-mode` | Personality/operation mode tweaks |
| **Business** | `career-engine`, `social-engine`, `business/*` | Revenue + brand operations |
| **Meta** | `call-subordinate`, `create-tool` | Spawn agents or generate new tools dynamically |

### Adding a New Tool

**Step 1: Create tool file** (`src/tools/my-feature.ts`):
```typescript
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

export const myFeatureDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "my_feature",
    description: "What this tool does for the agent.",
    parameters: {
      type: "object",
      properties: {
        input: { type: "string", description: "User input" }
      },
      required: ["input"]
    }
  }
};

export async function myFeature(args: { input: string }): Promise<string> {
  return `Result: ${args.input}`;
}
```

**Step 2: Register in `src/tools/index.ts`**:
```typescript
import { myFeatureDefinition, myFeature } from "./my-feature.js";

export const toolDefinitions: ChatCompletionTool[] = [
  // ... existing
  myFeatureDefinition
];

export const TOOL_HANDLERS: Record<string, (args: any) => Promise<string>> = {
  // ... existing
  my_feature: myFeature
};
```

**Step 3: Test with `npm run typecheck` and invoke through agent**

### Tool Access Control

Tools can be gated behind subscription features via `canUseTool()` in `src/subscription.ts`.

---

## 5. Communication Channels (Deep Dive)

Channels are stateless message routers. All implement `BaseChannel` interface:

```typescript
interface BaseChannel {
  id: string;
  type: "telegram" | "whatsapp" | "discord" | "email" | "web";
  name: string;
  isEnabled: boolean;
  initialize(): Promise<void>;
  sendMessage(outbound: OutboundMessage): Promise<boolean>;
}
```

### Supported Channels

| Channel | File | Features |
|---------|------|----------|
| **Telegram** | `src/channels/telegram.ts` | Text, voice transcription, markdown formatting, media support |
| **WhatsApp** | `src/channels/whatsapp.ts` | Mobile-first, image support, state preservation |
| **Discord** | `src/channels/discord.ts` | Server/community, role-based access control |
| **Email** | `src/channels/email.ts` | Async tasks, attachment handling, SMTP integration |
| **Web** | `src/channels/web.ts` | Dashboard WebSocket, real-time UI sync |

### Channel Message Flow

```
Incoming → commsHub.handleIncoming() → logActivity() → runAgent()
                                           ↓
                                      agent response
                                           ↓
                                  channel.sendMessage()
```

### Adding a New Channel

1. **Create** `src/channels/my-channel.ts` implementing `BaseChannel`
2. **Implement** `initialize()` (setup listeners) and `sendMessage(outbound)`
3. **Register** in `src/index.ts` or `src/comms/hub.ts` → call `commsHub.registerChannel(new MyChannel())`
4. **Test** by sending a message and verifying it routes through the hub

---

## 6. Memory System (Dual-Mode)

ZGC uses **hybrid memory** for resilience + performance:

### Short-Term: Context Window
- Included in LLM prompt for each turn
- Max 8K tokens (configurable)
- Includes system prompt + conversation history + recalled memories

### Long-Term: Dual-Write (Flat-File + Vector DB)

**Flat-File** (`data/memory.md`):
- Human-readable markdown backup
- Format: `- [ISO-TIMESTAMP] [category] entry text`
- Categories: `facts`, `solutions`, `fragments`

**Vector Memory** (`src/vector-memory.ts`):
- Semantic embeddings via Vectra library
- Fast similarity search (top-8 results)
- Query example: `getMemoryContext("how do I optimize macOS")`
- Returns memories with relevance scores (0-1)

### Memory API

```typescript
// Store memory (dual-write: flat-file + vector)
await addMemory("Brittanie prefers async communication", "facts");

// Retrieve by semantic search (fallback to flat-file if vector DB fails)
const context = await getMemoryContext("user preferences");
// Returns formatted markdown block or empty string if no matches
```

---

## 7. Scheduler & Cron Automation

`src/scheduler.ts` runs **proactive background jobs** via `node-cron`:

### Key Concepts

- **Automation Rules** → stored in `src/dashboard/settings.js`
- **Task Manager** → persistent task queue via `src/dashboard-server/core/TaskManager.ts`
- **Idle Autonomy** → when no tasks scheduled, runs "God-Tier" proactive checks
- **Pressure Guard** → detects LLM rate limits via `src/llm/router.ts` and throttles

### Common Automation Patterns

```typescript
// Daily optimization check at 2 AM
const rule: AutomationRule = {
  name: "Daily Mac Cleanup",
  schedule: "0 2 * * *",
  action: "runOptimization",
  enabled: true
};

// Every 30 minutes: health check
cron.schedule("*/30 * * * *", () => {
  performHealthCheck();
});
```

### Idle Autonomy

When no user tasks exist, ZGC proactively:
- Updates user intelligence profile
- Runs macOS optimization
- Reviews business opportunities
- Generates health reports

**Restriction**: Only these 4 core agents can be spawned during idle cycles:
- App Architecture God
- Full-Stack Builder Genius
- UX Product Design Director
- Business Operations Commander

---

## 8. Dashboard Architecture

ZGC runs **dual dashboards** for different UX patterns:

### Legacy Dashboard (`src/dashboard/`)
- **Stack**: React (frontend) + Express (API)
- **Purpose**: Settings, logs, activity history, control center
- **Route**: `GET /dashboard`

### Kimi Real-Time Dashboard (`src/dashboard-server/`)
- **Stack**: WebSocket + server-rendered components
- **Purpose**: Real-time agent orchestration, personal intelligence hub
- **Route**: `GET /` on port 3333 (primary interface)
- **Features**: Live mood tracking, task monitoring, inbox suite, agent management

### Core Dashboard Services

| Service | File | Purpose |
|---------|------|---------
| **AgentOrchestrator** | core/AgentOrchestrator.ts | Spawn + coordinate subordinates |
| **TaskManager** | core/TaskManager.ts | Task queue, persistence |
| **MemoryManager** | core/MemoryManager.ts | Memory ops + recall |
| **ModelRouter** | core/ModelRouter.ts | Switch LLM models dynamically |
| **MonitoringSystem** | core/MonitoringSystem.ts | Health metrics, alerting |
| **PersonalIntelligence** | core/PersonalIntelligence.ts | Mood, energy, pattern detection |
| **InboxPowerSuite** | core/InboxPowerSuite.ts | Email triage, prioritization |

---

## 9. Self-Healing & Safety

`src/self-healing.ts` implements a **Sentinel** that continuously monitors ZGC health:

### Health Checks (every 60s)
1. **Error Rates** — detects spikes, triggers alerts
2. **Memory Usage** — logs system stats
3. **Channel Health** — verifies comms are responsive
4. **LLM Router Pressure** — detects rate limits
5. **Incident Trends** — analyzes recent crashes

### Auto-Recovery Actions
- **Low memory** → garbage collection + purge old logs
- **Crash loop** → `runEliteGuardAudit()` + `runFullOptimization()` + council deliberation
- **Model unavailable** → auto-switch to fallback provider (Groq → DeepSeek)
- **High error rate** → pause autonomy, alert user via Telegram

### Incident Tracking API

```typescript
// Record any incident
recordIncident("crash", "source-id", "description", { details });

// Query recent incidents
const incidents = getRecentIncidents("crash", 20 * 60 * 1000);
// Returns array of incidents from last 20 minutes
```

---

## 10. macOS-Specific Features

ZGC can access and optimize macOS systems via:

### Mac Access Tool (`src/tools/mac-access.ts`)
- **File system traversal** — read/write arbitrary paths
- **AppleScript execution** — interact with macOS GUI apps (Finder, Safari, etc.)
- **Terminal commands** — shell access with full environment

### Mac Optimizer (`src/mac-optimizer.ts`)
- **Autonomous guardian** → background process monitoring
- **Photo cleanup** → intelligently offload to iCloud
- **Cache purging** → clears browser/app caches
- **Memory optimization** → closes unused processes
- **Scheduled cleanup** → cron-based deep cleanup (configurable)

### Using Mac Features

```bash
npm run mac:optimizer           # Manual full optimization
npm run app:launchd:install     # Install as launchd daemon (auto-startup)
npm run app:launchd:remove      # Uninstall daemon
npm run Optimize-Mac.command    # macOS Finder double-click script
```

---

## 11. Debugging & Troubleshooting

### Common Issues

**"Agent hangs during startup"**
- Check memory: `npm run app:status` → look for free memory MB
- Lower context window: `LLM_MAX_TOKENS=4000 npm run dev`
- Disable Telegram: `GRAVITYCLAW_DISABLE_TELEGRAM=1 npm run app:start`

**"Specialist agents not spawning"**
- Verify `data/elite-agent-training.json` exists
- Check `src/elite-agent-team.ts` for team definition
- Monitor logs: `npm run app:status | grep specialist`

**"Memory recall is slow"**
- Vector DB may be overloaded; run cleanup: `npm run app:release:clean`
- Check `data/vectors/` size; consider pruning old vectors
- Verify flat-file fallback works: check `data/memory.md`

**"Cloudflare tunnel not auto-opening"**
- Run manually: `npm run app:public-url`
- Check `tunnel.txt` for URL
- Copy last URL: `npm run app:one-click:copy`

**"LLM rate limit errors"**
- Check Kimi dashboard "Pressure" metric
- Scheduler auto-throttles; wait 5 minutes
- Switch model: `LLM_MODEL=gpt-4-turbo npm run dev`

**"macOS optimization crashes"**
- Check disk space: at least 2GB free
- Disable deep cleanup: `GRAVITYCLAW_DEEP_CLEANUP=0 npm run dev`
- Profile specific step: review `src/mac-optimizer.ts` line-by-line

### Debug Flags

Enable verbose logging in `.env`:
- `DEBUG_MULTI_AGENT=1` — verbose multi-agent decisions
- `DEBUG_CHANNELS=1` — channel initialization + routing
- `DEBUG_MEMORY=1` — memory operations + recall

---

## 12. Environment Variables (Full Reference)

**See `.env.example` for defaults.** Key vars:

| Variable | Default | Purpose |
|----------|---------|---------
| `LLM_MODEL` | `gpt-4o-mini` | Primary LLM model |
| `OPENAI_API_KEY` | — | OpenAI API key |
| `GROQ_API_KEY` | — | Groq fallback provider |
| `TELEGRAM_BOT_TOKEN` | — | Telegram Bot API token |
| `GRAVITYCLAW_LOW_MEMORY_BOOT_MB` | 1024 | Memory threshold (MB) for low-memory mode |
| `GRAVITYCLAW_DISABLE_TELEGRAM` | (unset) | Set to `1` to disable Telegram channel |
| `DASHBOARD_PUBLIC_URL` | `http://localhost:3333` | Dashboard public URL (for Cloudflare tunnels) |
| `SCHEDULER_ENABLED` | true | Enable/disable background automation |
| `DEBUG_MULTI_AGENT` | false | Verbose multi-agent logging |
| `GRAVITYCLAW_DEEP_CLEANUP` | true | Enable deep macOS cleanup in scheduler |

---

## 13. Key Decisions & Tradeoffs

| Decision | Rationale |
|----------|-----------|
| **Recursive subordinates (max depth 3)** | Enables deep hierarchical delegation without runaway complexity |
| **LLM provider abstraction** | Supports cost optimization + redundancy (OpenAI ↔ Groq ↔ DeepSeek) |
| **Comms hub** | Unified message queue allows async channel ingestion + priority handling |
| **Dual dashboards** | Legacy (React) + Kimi (real-time); allows phased migration |
| **Dual memory** | Flat-file backup ensures resilience if vector DB fails |
| **Incident tracking** | Detects crash loops; triggers auto-recovery without manual intervention |
| **No centralized test suite** | Heavy reliance on stability checks + typecheck; add tests for critical paths as coverage grows |

---

## 14. Recommended Next Actions

- Check `.env.example` for required API key setup
- Run `npm run app:one-click` to verify end-to-end startup
- Open Kimi dashboard: `http://localhost:3333` (after app starts)
- Review `src/elite-agent-team.ts` to understand specialist roster
- For new features, follow tool pattern in section 4
- For bug reports, include output from `npm run app:status`

---

## 15. MCP Servers Configuration

ZGC Copilot sessions are enhanced with **Model Context Protocol (MCP)** servers for specialized capabilities:

### Configured Servers

| Server | Purpose | Commands |
|--------|---------|----------|
| **GitHub** | Repo operations, PR/issue search, branch management | Search code, list PRs, create issues |
| **Filesystem** | Fast codebase traversal, file reading (with Copilot) | `grep`, `glob`, `view` on repo files |
| **Puppeteer** | Browser automation, web scraping testing | Test web interactions end-to-end |

### Setup

MCP servers are configured in `~/.copilot/mcp-config.json`. Required environment variable:
```bash
export GITHUB_TOKEN=ghp_xxxxxxxxxxxx
```

To enable/disable a server:
```json
"disabled": false  // Enable
"disabled": true   // Disable
```

### Using MCP Servers in Copilot CLI

**GitHub MCP** — Search code and manage issues:
```bash
copilot search "elite_agent_team" --type code  # Find usage
copilot search "issue:open label:bug"          # Query issues
```

**Filesystem MCP** — Fast file operations (faster than shell):
```bash
copilot find "*.ts" --path src/tools/          # Find TypeScript files
copilot view src/agent.ts --range 1:50         # Read specific lines
```

**Puppeteer MCP** — Test web interactions:
```bash
copilot test-page http://localhost:3333        # Automated browser testing
```

### Recommended Usage Patterns

1. **Investigate multi-agent flow** → Use GitHub MCP to search specialist references
2. **Audit tool registry** → Use Filesystem MCP to scan `src/tools/` faster than bash
3. **Test dashboard** → Use Puppeteer MCP for automated Kimi dashboard testing
4. **Code review** → GitHub MCP to find similar patterns in codebase

---

---

## 15. Quick-start Workflow (Run in <10 minutes)

1. Clone repository and install deps
```bash
git clone <repo-url>
cd zerogravityclaw
npm install
```

2. Copy environment template and set keys
```bash
cp .env.example .env
# Edit .env: set OPENAI_API_KEY, TELEGRAM_BOT_TOKEN, DASHBOARD_PUBLIC_URL (optional)
export GITHUB_TOKEN=ghp_xxx   # for MCP GitHub server
```

3. Typecheck & smoke-start locally
```bash
npm run typecheck          # catch TS errors
npm run dev                # quick dev loop (tsx watch)
# or for a one-click test (Cloudflare tunnel + ui)
npm run app:one-click
```

4. Open dashboard & verify
- Dashboard: http://localhost:3333
- Check tunnel URL in tunnel.txt if using Cloudflare quick tunnel

5. Run a single communication test
```bash
# Use the lightweight comms test script (requires tsx in devDependencies)
npx tsx scripts/test-comm.ts
```

6. Validate voice server (optional)
```bash
# If using TTS: create venv, then run voice server
./src/tts-server/venv/bin/python src/tts-server/server.py
# Or use npm script (if present): npm run voice:server
```

Notes:
- Use `npm run app:status` to view running status; `npm run app:stop` to stop.
- For a production macOS build: `npm run app:build-macos` (requires macOS build tooling).

---

## 16. Channel-specific Troubleshooting

Telegram
- Ensure `TELEGRAM_BOT_TOKEN` (env) is valid and the bot is started in `src/bot.ts`.
- Verify bot permissions (can read messages) and that the user/chat ID is allowed in `src/config.ts` (allowedUserIds).
- Voice transcription failures: check ffmpeg availability and `transcribeVoice()` service connectivity.
- Message length: Telegram has a 4096-character limit; messages are chunked by `src/channels/telegram.ts`.
- Rate limits: reduce frequency or switch model if router pressure spikes.

Discord
- Ensure bot token and gateway intents are enabled in Developer Portal.
- Check channel permissions (send messages, embed links, attachments).
- For DM flows, ensure the bot can DM the target user (privacy settings).
- Long messages: prefer shortening or sending as attachments/files.

WhatsApp (Twilio-based)
- Confirm Twilio credentials and phone provisioning in `.env` (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).
- Verify webhook URL and public tunneling (ngrok / Cloudflare) reachability.
- Media attachments: check file size limits on Twilio and convert large images to smaller formats.

Email
- Check SMTP credentials and port (user/password, host, secure true/false).
- Attachments: watch size and encoding; test with sample email via `scripts/test-comm.ts`.
- Delivery failures: inspect bounce notifications or SMTP logs.

Web / Dashboard
- Ensure `DASHBOARD_PUBLIC_URL` matches the public host (Cloudflare tunnel when used).
- WebSocket errors: check CORS, correct path `/ws`, and that server port 3333 is open.
- Use browser devtools to inspect WebSocket frames and server responses.

General channel debugging tips
- Increase debug flags in `.env`: `DEBUG_CHANNELS=1`, `DEBUG_MULTI_AGENT=1`.
- Observe activity log via dashboard activity center: `src/dashboard/activity-log.js`.
- Use `npx tsx scripts/test-comm.ts` to run the comms smoke test locally.

---

## 17. Additional Coverage / Checklist (what was added)

This repo guidance now includes:
- Quick-start workflow with single-command checks and single-test invocations
- Per-channel troubleshooting for Telegram, Discord, WhatsApp, Email, and Web
- Voice server validation and TTS notes
- MCP server setup reminder (GITHUB_TOKEN) and short usage examples
- Single-test commands: `npx tsx scripts/test-comm.ts`, `npm run typecheck`, `npm run app:one-click`

If you'd like, the next additions can include:
- A one-page CONTRIBUTING checklist with PR templates and required CI checks
- Example env snippets for common dev personas (local dev, CI, mac-builder)
- Automated scripts to provision MCP servers or a local dev bootstrap script

