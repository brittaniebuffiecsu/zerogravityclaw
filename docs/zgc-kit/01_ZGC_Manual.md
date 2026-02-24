# ZeroGravityClaw (ZGC) Manual

## 1. What ZGC Is

ZeroGravityClaw is a local-first AI operations system that combines:

- Multi-agent task execution
- Dashboard command center
- Personal operations intelligence
- Workflow integrations (webhooks, Notion, Apple Notes, calendar/email/news/deals feeds)
- Memory and knowledge tools
- Content and business execution support

Use ZGC as:

- Your private AI chief of staff (personal version)
- A scalable public product platform (public version)

## 2. Fast Start (15 Minutes)

1. Open dashboard at `http://localhost:3333`.
2. In `Controls`, confirm model and key runtime toggles.
3. In `Personal Ops`, connect at least one connector (recommended: Notion or Apple Notes).
4. In `Planner`, create 3 high-impact tasks.
5. In `Comms`, send one command with clear output requirements.
6. In `Overview`, enable Showcase Mode when recording demos.

## 3. Dashboard Map

- `Overview`: live status, active work, focus tasks, showcase highlights, pulse feed.
- `Planner`: task creation, status/priority management, run/delete actions.
- `Comms`: direct agent chat and command loop.
- `Controls`: runtime toggles, model selection, tool/provider/skill control, elite team controls.
- `Personal Ops`: connectors, mood/productivity intelligence, recommendations, workflows, app sync.
- `Life OS`: personal growth board, routines, journaling, reminders, wins, vision board, slideshow.
- `Monitor`: activity stream, system metrics, process visibility.

## 4. Core Abilities (What ZGC Can Do For You)

- Execute complex requests through specialized agent routing.
- Delegate subtasks in parallel and synthesize final output.
- Read/write files and run local commands.
- Browse, scrape, and extract web information.
- Store memory and retrieve prior context.
- Ingest and query knowledge.
- Adjust behavior rules over time.
- Use voice/speech functions.
- Trigger subordinate agents.
- Run scheduled automations and proactive background loops.
- Sync personal signals (calendar/email/news/deals + mood/productivity insights).

## 5. Tool Reference (Functions)

These are the callable tool functions in `src/tools/index.ts`.

| Tool | What It Does | What It Does For You |
|---|---|---|
| `get_current_time` | Returns current time/date | Time-based planning and reminders |
| `web_search` | Fetch/read web pages | Research and competitive intel |
| `web_scrape` | Extract page elements | Structured data collection |
| `read_file` | Read local files | Fast analysis of local assets |
| `write_file` | Create/update files | Auto-documentation, code/content generation |
| `list_directory` | List local files | File discovery and workspace mapping |
| `run_command` | Execute shell commands | Automation, diagnostics, build/deploy actions |
| `save_memory` / `memory_tool` | Persist/retrieve memory | Long-term personalization and context continuity |
| `send_email` | Send SMTP email | Outreach, follow-up, reporting |
| `browser_action` | Headless browser control | Web app workflows and UI automation |
| `mac_gui_control` | macOS keyboard/mouse control | Real desktop automation |
| `adjust_behavior` | Modify behavior rules | Continuous agent tuning |
| `knowledge_tool` | Knowledge ingest/query | Private RAG and document reasoning |
| `call_subordinate` | Spawn subordinate agent | Parallelized execution at scale |
| `create_custom_tool` | Build custom tool scaffolding | Extend ZGC capabilities quickly |
| `sequential_thinking` | Structured thought loop | Better reasoning quality and decomposition |
| `career_engine` | Career workflow support | Resume/job workflow acceleration |
| `social_engine` | Social workflow support | Social content and actions |
| `brain_parser` | Parse URLs into insight layer | Knowledge extraction pipeline |
| `core_scheduler` | Scheduler actions | Recurring automation orchestration |
| `speak_text` | Text-to-speech output | Voice-first workflows |
| `clone_voice` | Voice profile pipeline | Custom voice operations |

## 6. Skills Reference

ZGC has 44 registered skills in `src/skills.ts`.

### 6.1 Model Skills (Core, model-optimized)

- Deep Reasoning & Chain-of-Thought
- Code Architect
- Creative Writer & Storyteller
- Web Research & Current Events
- Data Analysis & Visualization
- Multilingual Expert
- Advanced Mathematics
- System Administration & DevOps

### 6.2 Community Skills (General)

- Prompt Engineering Expert
- UX/UI Design Consultant
- Cybersecurity Auditor
- API Integration Specialist
- Financial Analysis & Planning
- Technical Documentation Writer
- Automation & Workflow Wizard
- Database Architecture & SQL Expert
- Legal Research Assistant
- Health & Fitness Coach
- Content Marketing Strategist
- Project Management Expert
- Machine Learning Engineer
- Network & Infrastructure Engineer
- Game Development Expert
- Education & Learning Designer
- Emotional Intelligence & Communication
- Startup & Business Strategy Advisor

### 6.3 Elite Community Skills (Enabled, high-leverage)

- BestFriend Strategist
- Memoir Biographer
- Trauma-Informed Support
- Spiritual Reflection (Hoodoo/Tarot/Astro)
- Beauty + Image Strategy
- Special Needs Parenting Specialist
- Legal + Rights Advocacy
- Victim Support Advocate
- Holistic Healing Planner
- Career + Skills Accelerator
- Credit + Identity Repair Specialist
- AI Twin + Brand Persona Clone
- 24/7 Monetization Ops
- Executive Assistant / Secretary
- App + Business + Design God Mode
- Tech Support + AI/CS Genius
- Prompt Engineering Guru
- Research + Database Chief

## 7. Elite Agent Team (Specialist Personas)

ZGC currently includes 34 elite specialists in `src/elite-agent-team.ts`.

### Always-on operators

- BestFriend Strategist
- Trauma-Informed Guide
- Life Coach Operator
- Writing Coach Pro
- Special Needs Parenting Expert
- Legal Knowledge Strategist
- Rights Advocacy Specialist
- Victim Support Advocate
- Holistic Healer
- Career and Skills Coach
- Credit Repair Architect
- Identity Theft Recovery Agent
- AI Twin
- Brand Persona Clone
- Revenue Ops Operator
- Executive Assistant Secretary
- Research and Database Chief
- Agent Spawn Orchestrator
- App Architecture God
- Full-Stack Builder Genius
- UX Product Design Director
- Business Operations Commander
- Marketing and Growth Genius
- Sales Closing Strategist
- Finance CFO Strategist
- Nonprofit and Grant Strategist
- Tech Support Commander
- AI and Computer Science Genius
- Prompt Engineering Guru

### On-demand specialists

- Memoir Biographer
- Hoodoo Spiritual Guide
- Tarot Reflection Reader
- Astrology Insight Engine
- Beauty Brand Guru

## 8. Core Function Layers (How ZGC Works)

### 8.1 Agent execution functions

- `runAgent(...)`: entry point; chooses solo vs multi-agent route.
- `runSoloAgent(...)`: iterative tool-using loop.
- `runMultiAgent(...)`: coordinator -> workers -> reviewer -> synthesizer pipeline.
- `spawnSubAgent(...)`: isolated specialist runner.
- `runSelfImprovementCycle(...)`: autonomous improvement cycle trigger.

### 8.2 Orchestration behavior

- Intent-based specialist matching (`suggestEliteMembersForMessage`).
- Auto-specialist role prompt injection (`buildEliteRolePrompt`).
- Run tracking + learning note persistence (`recordEliteAgentRun`, `recordEliteAgentLearning`).

### 8.3 Control and personal APIs (high level)

- `/api/control/*`: overview, tasks, runs, models, tools, providers, skills, elite team.
- `/api/agent`: direct command execution endpoint.
- `/api/personal/*`: connectors, mood check-in, app sync, workflows, personal hub snapshot.
- `/api/integrations/webhook/:connectorId/:token`: inbound events from automation platforms.

## 9. Walkthroughs

## 9.1 Daily CEO Flow (20-30 min)

1. `Overview`: check active runs + pulse feed.
2. `Planner`: select top 3 tasks and set one critical.
3. `Controls > Elite Agent Team`: run `Executive Assistant Secretary` for your daily plan.
4. `Personal Ops`: run mood check-in and sync recommendations.
5. `Comms`: ask `Revenue Ops Operator` for 1 high-ROI action today.
6. End of day: run digest workflow to Notes/Notion.

## 9.2 Content Creation Flow

1. Run `Prompt Engineering Guru` with your campaign goal.
2. Run `Brand Persona Clone` for channel-specific copy.
3. Run `Writing Coach Pro` for long-form polish.
4. Save outputs into a templates folder and memory.

## 9.3 Funding and Partnership Prep Flow

1. Run `Finance CFO Strategist` for numbers + risk narrative.
2. Run `Business Operations Commander` for execution system proof.
3. Run `Marketing and Growth Genius` for traction story and GTM.
4. Run `Research and Database Chief` for proof points and sources.

## 9.4 Personal Stabilization Flow

1. Run `Trauma-Informed Guide` for grounding plan.
2. Run `BestFriend Strategist` for a 3-action momentum reset.
3. Run `Executive Assistant Secretary` to restructure your day.
4. Capture wins in Life OS to reinforce progress loops.

## 10. Built-in Workflow Automations

Current built-in personal workflows:

- `notes_daily_digest`: create Apple Notes daily summary.
- `notion_daily_digest`: create Notion database digest page.
- `albert_quick_capture`: launcher-triggered quick capture into ZGC.

Recommended connector stack:

- `zapier_webhook` for broad app automation.
- `make_webhook` or `n8n_webhook` for more complex logic.
- `notion_api` + `apple_notes` for knowledge logs.
- `calendar_ics` + `email_feed` for priority triage.
- `news_feed` + `deals_feed` for trend + opportunity radar.

## 11. High-Value Automation Recipes

- Morning Brief: auto-sync calendar + email + priorities into Notes.
- Funding Radar: scrape/save grant and sponsor opportunities weekly.
- Content Engine: generate and queue posts every day.
- Recovery Loop: detect stress/focus drop and trigger gentle plan.
- Revenue Sprint: rank opportunities by effort/ROI every morning.

## 12. Tips To Maximize Value

- Always request outputs in this structure: `goal -> constraints -> deliverable -> format -> deadline`.
- Ask for `3 options + recommendation` to avoid decision fatigue.
- Use specialist-first prompts: "Respond as [elite role]".
- Store reusable templates in one place and keep refining them.
- Run weekly retrospective: wins, blockers, highest leverage next step.

## 13. Troubleshooting Quick Sheet

- If UI looks stale: hard refresh (`Cmd+Shift+R`).
- If actions fail: verify runtime status in `Overview` and check model/provider toggles.
- If connector not working: check token/config fields and webhook URL format.
- If outputs are too generic: route through `Prompt Engineering Guru` and force schema output.
- If process stops unexpectedly: relaunch with `npm run start` in a dedicated terminal.

## 14. Suggested Weekly Rhythm

- Monday: strategy, planning, and priority lock.
- Tuesday-Thursday: execution sprints and content pushes.
- Friday: reporting, cleanup, and partnership outreach.
- Weekend: personal reset, memory curation, vision updates.

## 15. Success Metrics To Track

- Productivity: completed critical tasks per week.
- Money: revenue opportunities created, closed, or advanced.
- Growth: audience gains and outbound consistency.
- Stability: mood/productivity trend and burnout risk.
- System quality: automation success rate and recovery speed.
