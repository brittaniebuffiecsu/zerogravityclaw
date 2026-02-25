export type AiLandscapeCategory =
  | "ai_technologies"
  | "autonomous_agents"
  | "ai_business_builders"
  | "godmode_ai_teams"
  | "ai_agent_builders";

export type AdoptionStatus = "implemented" | "in_progress" | "planned";

export interface AiLandscapeEntry {
  id: string;
  name: string;
  category: AiLandscapeCategory;
  momentum: "viral" | "popular" | "new";
  powerScore: number;
  demandScore: number;
  whyItMatters: string;
  architecturePattern: string;
  sourceUrls: string[];
}

export interface FeatureDemandEntry {
  id: string;
  name: string;
  demandScore: number;
  whyDemanded: string;
  commonImplementations: string[];
  adoptionStatus: AdoptionStatus;
  zgcImplementation: string;
}

export interface ZgcAdoptionEntry {
  id: string;
  borrowedPattern: string;
  replicatedAs: string;
  status: AdoptionStatus;
  files: string[];
  basicExplanation: string;
}

const landscape: AiLandscapeEntry[] = [
  {
    id: "openai-chatgpt",
    name: "ChatGPT + OpenAI API",
    category: "ai_technologies",
    momentum: "popular",
    powerScore: 99,
    demandScore: 99,
    whyItMatters: "Largest mainstream adoption footprint and fastest moving product surface for multimodal AI.",
    architecturePattern: "Unified multimodal model endpoint + tool calling + hosted memory/tasks.",
    sourceUrls: [
      "https://openai.com/index/new-tools-for-building-agents/",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "anthropic-claude",
    name: "Claude + Anthropic API",
    category: "ai_technologies",
    momentum: "popular",
    powerScore: 97,
    demandScore: 94,
    whyItMatters: "Strong reasoning and enterprise adoption with clear agent engineering guidance.",
    architecturePattern: "Long-context reasoning + explicit tool use + conservative safety controls.",
    sourceUrls: [
      "https://www.anthropic.com/engineering/building-effective-agents",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "google-gemini",
    name: "Gemini + Google AI Stack",
    category: "ai_technologies",
    momentum: "popular",
    powerScore: 95,
    demandScore: 91,
    whyItMatters: "Major multimodal ecosystem with deep cloud and productivity integration.",
    architecturePattern: "Model families + managed agent builder + workspace integration.",
    sourceUrls: [
      "https://cloud.google.com/vertex-ai/generative-ai/docs/agent-builder/overview",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "deepseek-oss",
    name: "DeepSeek Open Models",
    category: "ai_technologies",
    momentum: "viral",
    powerScore: 92,
    demandScore: 93,
    whyItMatters: "Fast community uptake for high-capability open-weight reasoning models.",
    architecturePattern: "Open-weight frontier-style model served across open routers and local stacks.",
    sourceUrls: [
      "https://huggingface.co/models?search=deepseek",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "openai-operator",
    name: "Computer-Use Agents (Operator-style)",
    category: "autonomous_agents",
    momentum: "new",
    powerScore: 95,
    demandScore: 92,
    whyItMatters: "Users want agents that can operate real software, not just chat.",
    architecturePattern: "Perception -> tool/browser control -> checkpoints/human approval.",
    sourceUrls: [
      "https://openai.com/index/introducing-operator/",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
  },
  {
    id: "openhands",
    name: "OpenHands",
    category: "autonomous_agents",
    momentum: "viral",
    powerScore: 90,
    demandScore: 88,
    whyItMatters: "Popular open-source autonomous software engineer pattern with iterative tooling loops.",
    architecturePattern: "Agent loop + tool execution sandbox + repo context + patch/apply cycles.",
    sourceUrls: [
      "https://github.com/All-Hands-AI/OpenHands",
      "https://www.all-hands.dev/",
    ],
  },
  {
    id: "autogpt-platform",
    name: "AutoGPT Platform",
    category: "autonomous_agents",
    momentum: "popular",
    powerScore: 84,
    demandScore: 80,
    whyItMatters: "One of the first viral autonomous agent projects and still a reference architecture.",
    architecturePattern: "Goal-driven autonomous loop with memory, tools, and task decomposition.",
    sourceUrls: [
      "https://github.com/Significant-Gravitas/AutoGPT",
      "https://agpt.co/",
    ],
  },
  {
    id: "replit-agent",
    name: "Replit Agent",
    category: "autonomous_agents",
    momentum: "viral",
    powerScore: 90,
    demandScore: 89,
    whyItMatters: "Strong creator adoption for one-shot app generation plus deployment.",
    architecturePattern: "Prompt-to-app pipeline with automatic coding, debugging, and run environment orchestration.",
    sourceUrls: [
      "https://docs.replit.com/replitai/agent",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "n8n-ai-agents",
    name: "n8n AI Agents",
    category: "godmode_ai_teams",
    momentum: "viral",
    powerScore: 90,
    demandScore: 93,
    whyItMatters: "Bridges LLM decisions with robust production automation and integrations.",
    architecturePattern: "Workflow graph + trigger/action nodes + agent node + retries/webhooks.",
    sourceUrls: [
      "https://docs.n8n.io/advanced-ai/",
      "https://github.com/n8n-io/n8n",
    ],
  },
  {
    id: "zapier-ai-agents",
    name: "Zapier AI Agents",
    category: "godmode_ai_teams",
    momentum: "popular",
    powerScore: 84,
    demandScore: 88,
    whyItMatters: "Fastest path to no-code production automations across many SaaS systems.",
    architecturePattern: "Natural-language automation planning + app connectors + human-in-loop approvals.",
    sourceUrls: [
      "https://help.zapier.com/hc/en-us/articles/37268773630605-Use-Zapier-Agents",
      "https://zapier.com/blog/best-ai-agent-builder/",
    ],
  },
  {
    id: "airtable-cobuilder",
    name: "Airtable Cobuilder + AI Agents",
    category: "godmode_ai_teams",
    momentum: "new",
    powerScore: 83,
    demandScore: 84,
    whyItMatters: "Combines database-native operations with AI automation and team workflows.",
    architecturePattern: "Structured records + AI field logic + agents on top of business objects.",
    sourceUrls: [
      "https://www.airtable.com/platform/ai",
      "https://support.airtable.com/v1/docs/airtable-ai-overview",
    ],
  },
  {
    id: "microsoft-copilot-studio",
    name: "Microsoft Copilot Studio Agents",
    category: "godmode_ai_teams",
    momentum: "popular",
    powerScore: 88,
    demandScore: 89,
    whyItMatters: "Enterprise-heavy agent builder directly connected to Microsoft stack.",
    architecturePattern: "Prompt orchestration + enterprise connectors + governance + approvals.",
    sourceUrls: [
      "https://learn.microsoft.com/en-us/microsoft-copilot-studio/",
      "https://learn.microsoft.com/en-us/azure/ai-services/agents/overview",
    ],
  },
  {
    id: "salesforce-agentforce",
    name: "Salesforce Agentforce",
    category: "godmode_ai_teams",
    momentum: "new",
    powerScore: 88,
    demandScore: 87,
    whyItMatters: "Large CRM installed base with agentized service/sales workflows.",
    architecturePattern: "CRM-native context + action policies + role-specific agents + compliance controls.",
    sourceUrls: [
      "https://www.salesforce.com/agentforce/",
      "https://help.salesforce.com/s/articleView?id=release-notes.rn_aaf_summary.htm&release=254&type=5",
    ],
  },
  {
    id: "aws-bedrock-agents",
    name: "Amazon Bedrock Agents",
    category: "ai_agent_builders",
    momentum: "popular",
    powerScore: 89,
    demandScore: 86,
    whyItMatters: "Managed enterprise agent backend with AWS-native controls.",
    architecturePattern: "Planner + tool/action groups + knowledge bases + managed orchestration runtime.",
    sourceUrls: [
      "https://docs.aws.amazon.com/bedrock/latest/userguide/agents.html",
      "https://aws.amazon.com/bedrock/agents/",
    ],
  },
  {
    id: "google-agent-builder",
    name: "Google Vertex AI Agent Builder",
    category: "ai_agent_builders",
    momentum: "popular",
    powerScore: 88,
    demandScore: 85,
    whyItMatters: "Enterprise search, grounding, and agent deployment in one stack.",
    architecturePattern: "Grounded retrieval + tools + eval + managed hosting.",
    sourceUrls: [
      "https://cloud.google.com/vertex-ai/generative-ai/docs/agent-builder/overview",
      "https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview",
    ],
  },
  {
    id: "openai-agents-sdk",
    name: "OpenAI Agents SDK",
    category: "ai_agent_builders",
    momentum: "new",
    powerScore: 95,
    demandScore: 93,
    whyItMatters: "First-party orchestration toolkit for model+tool agents in production.",
    architecturePattern: "Responses API + hosted tools + multi-agent handoffs + tracing.",
    sourceUrls: [
      "https://openai.github.io/openai-agents-python/",
      "https://openai.com/index/new-tools-for-building-agents/",
    ],
  },
  {
    id: "langgraph",
    name: "LangGraph",
    category: "ai_agent_builders",
    momentum: "viral",
    powerScore: 93,
    demandScore: 94,
    whyItMatters: "State-machine approach to reliable, resumable agent workflows.",
    architecturePattern: "Graph state + explicit nodes/edges + checkpoints + human-in-loop.",
    sourceUrls: [
      "https://docs.langchain.com/oss/python/langgraph/overview",
      "https://github.com/langchain-ai/langgraph",
    ],
  },
  {
    id: "crewai",
    name: "CrewAI",
    category: "ai_agent_builders",
    momentum: "viral",
    powerScore: 90,
    demandScore: 91,
    whyItMatters: "Role-based agent team abstractions are easy for product teams to ship quickly.",
    architecturePattern: "Agents + tasks + process graph (crews/flows) + tooling hooks.",
    sourceUrls: [
      "https://docs.crewai.com/introduction",
      "https://github.com/crewAIInc/crewAI",
    ],
  },
  {
    id: "autogen",
    name: "Microsoft AutoGen",
    category: "ai_agent_builders",
    momentum: "popular",
    powerScore: 90,
    demandScore: 87,
    whyItMatters: "Strong framework for message-driven multi-agent collaboration.",
    architecturePattern: "Conversational agents + routing + tools + orchestrated workflows.",
    sourceUrls: [
      "https://microsoft.github.io/autogen/stable/",
      "https://github.com/microsoft/autogen",
    ],
  },
  {
    id: "semantic-kernel",
    name: "Semantic Kernel",
    category: "ai_agent_builders",
    momentum: "popular",
    powerScore: 87,
    demandScore: 84,
    whyItMatters: "Enterprise-friendly plugin and planner architecture with multi-language SDKs.",
    architecturePattern: "Plugins + planners + memory + policy/gov integration.",
    sourceUrls: [
      "https://learn.microsoft.com/en-us/semantic-kernel/overview/",
      "https://github.com/microsoft/semantic-kernel",
    ],
  },
  {
    id: "llamaindex-agents",
    name: "LlamaIndex Agent Workflows",
    category: "ai_agent_builders",
    momentum: "popular",
    powerScore: 88,
    demandScore: 85,
    whyItMatters: "Leading retrieval-first architecture for enterprise document-heavy agents.",
    architecturePattern: "Retriever + tool abstraction + workflow engine + evaluation pipeline.",
    sourceUrls: [
      "https://docs.llamaindex.ai/",
      "https://github.com/run-llama/llama_index",
    ],
  },
  {
    id: "dify",
    name: "Dify",
    category: "ai_agent_builders",
    momentum: "viral",
    powerScore: 87,
    demandScore: 90,
    whyItMatters: "Open-source app/agent studio with strong adoption among startups.",
    architecturePattern: "Visual workflow + model/provider routing + KB connectors + app publishing.",
    sourceUrls: [
      "https://docs.dify.ai/",
      "https://github.com/langgenius/dify",
    ],
  },
  {
    id: "flowise",
    name: "Flowise",
    category: "ai_agent_builders",
    momentum: "viral",
    powerScore: 86,
    demandScore: 88,
    whyItMatters: "Fast visual prototyping for chains/agents with growing production usage.",
    architecturePattern: "Node-based composition + tool nodes + model/provider abstraction.",
    sourceUrls: [
      "https://docs.flowiseai.com/",
      "https://github.com/FlowiseAI/Flowise",
    ],
  },
  {
    id: "model-context-protocol",
    name: "Model Context Protocol (MCP)",
    category: "ai_technologies",
    momentum: "viral",
    powerScore: 92,
    demandScore: 95,
    whyItMatters: "Rapidly becoming the interoperability standard between agents and external tools/data.",
    architecturePattern: "Client-server protocol for tool/resource discovery and invocation.",
    sourceUrls: [
      "https://modelcontextprotocol.io/introduction",
      "https://modelcontextprotocol.io/specification/2025-06-18",
    ],
  },
  {
    id: "lovable",
    name: "Lovable",
    category: "ai_business_builders",
    momentum: "viral",
    powerScore: 85,
    demandScore: 89,
    whyItMatters: "High-velocity prompt-to-product generation for non-technical and hybrid teams.",
    architecturePattern: "Prompt-driven full-stack generation + iterative edits + deploy handoff.",
    sourceUrls: [
      "https://docs.lovable.dev/",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "bolt-new",
    name: "Bolt.new",
    category: "ai_business_builders",
    momentum: "viral",
    powerScore: 86,
    demandScore: 90,
    whyItMatters: "Very fast browser-native app generation and iteration loop.",
    architecturePattern: "In-browser coding sandbox + LLM task executor + live preview/deploy flow.",
    sourceUrls: [
      "https://support.bolt.new/",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "vercel-v0",
    name: "Vercel v0",
    category: "ai_business_builders",
    momentum: "popular",
    powerScore: 84,
    demandScore: 87,
    whyItMatters: "Strong frontend generation tool directly tied to deployment pipelines.",
    architecturePattern: "Prompt-to-component/code + framework opinionation + deploy-ready output.",
    sourceUrls: [
      "https://v0.dev/docs",
      "https://a16z.com/100-gen-ai-apps-3/",
    ],
  },
  {
    id: "shopify-magic-sidekick",
    name: "Shopify Magic / Sidekick",
    category: "ai_business_builders",
    momentum: "popular",
    powerScore: 83,
    demandScore: 85,
    whyItMatters: "AI-native commerce operations and content generation in one business stack.",
    architecturePattern: "Domain-specific assistant with store data grounding and action pathways.",
    sourceUrls: [
      "https://www.shopify.com/ai",
      "https://help.shopify.com/en/manual/sidekick",
    ],
  },
  {
    id: "wix-ai-builder",
    name: "Wix AI Website Builder",
    category: "ai_business_builders",
    momentum: "popular",
    powerScore: 78,
    demandScore: 81,
    whyItMatters: "Large small-business user base for rapid web presence creation.",
    architecturePattern: "Guided brief -> template generation -> iterative assistant editing.",
    sourceUrls: [
      "https://support.wix.com/en/article/about-wix-ai-site-generator",
      "https://www.wix.com/ai-website-builder",
    ],
  },
  {
    id: "hubspot-ai",
    name: "HubSpot Breeze AI",
    category: "ai_business_builders",
    momentum: "new",
    powerScore: 80,
    demandScore: 82,
    whyItMatters: "AI embedded in CRM/marketing ops where teams already operate.",
    architecturePattern: "CRM-grounded assistants + workflow automations + channel publishing.",
    sourceUrls: [
      "https://www.hubspot.com/products/artificial-intelligence",
      "https://knowledge.hubspot.com/artificial-intelligence",
    ],
  },
  {
    id: "canva-magic-studio",
    name: "Canva Magic Studio",
    category: "ai_business_builders",
    momentum: "popular",
    powerScore: 79,
    demandScore: 84,
    whyItMatters: "Fast social and brand content generation at very large scale.",
    architecturePattern: "Template engine + multimodal generation + collaborative brand kit workflows.",
    sourceUrls: [
      "https://www.canva.com/magic-studio/",
      "https://www.canva.com/help/magic-studio/",
    ],
  },
  {
    id: "make-ai-agents",
    name: "Make AI Agents",
    category: "godmode_ai_teams",
    momentum: "new",
    powerScore: 82,
    demandScore: 85,
    whyItMatters: "No-code orchestrated agents tied to production automation scenarios.",
    architecturePattern: "Scenario graph + AI steps + connectors + scheduled/run triggers.",
    sourceUrls: [
      "https://www.make.com/en/help/tools/ai-agents",
      "https://www.make.com/en/blog/what-are-ai-agents",
    ],
  },
];

const featureDemand: FeatureDemandEntry[] = [
  {
    id: "multi-model-router",
    name: "Multi-model routing with health + fallback",
    demandScore: 99,
    whyDemanded: "Users want reliability, speed, and low costs without manual model switching.",
    commonImplementations: ["Adaptive scoring", "Provider failover", "Ranked fallback queues"],
    adoptionStatus: "implemented",
    zgcImplementation: "Adaptive router with ranked reset mode and runtime health scoring.",
  },
  {
    id: "tool-calling",
    name: "Reliable tool/function calling",
    demandScore: 98,
    whyDemanded: "Agent value depends on real actions, not chat-only responses.",
    commonImplementations: ["JSON schema tools", "Tool execution sandbox", "Retry semantics"],
    adoptionStatus: "implemented",
    zgcImplementation: "Unified tool registry with entitlement gates and execution handlers.",
  },
  {
    id: "agent-memory",
    name: "Persistent memory and retrieval",
    demandScore: 96,
    whyDemanded: "Users expect agents to remember context and long-running goals.",
    commonImplementations: ["Vector memory", "Semantic recall", "Fact/solution memory classes"],
    adoptionStatus: "implemented",
    zgcImplementation: "Memory + vector memory + memory tool for save/query/forget flows.",
  },
  {
    id: "workflow-automation",
    name: "Workflow automation with triggers and schedules",
    demandScore: 95,
    whyDemanded: "High-value use cases require scheduled, repeatable execution.",
    commonImplementations: ["Cron scheduler", "Event triggers", "Queue + run logs"],
    adoptionStatus: "implemented",
    zgcImplementation: "Scheduler + automations + control-center tasks/runs.",
  },
  {
    id: "human-approval",
    name: "Human checkpoints and approvals",
    demandScore: 94,
    whyDemanded: "Operators need control for risky actions in production.",
    commonImplementations: ["Approval nodes", "Pause/resume", "Escalation prompts"],
    adoptionStatus: "implemented",
    zgcImplementation: "Killswitch, pause controls, and role-level run management.",
  },
  {
    id: "browser-computer-use",
    name: "Browser and desktop control",
    demandScore: 93,
    whyDemanded: "Many workflows still depend on legacy websites and GUI systems.",
    commonImplementations: ["Browser automation", "Desktop automation", "Scripted macro replay"],
    adoptionStatus: "implemented",
    zgcImplementation: "Browser + mac GUI control tools with security gating.",
  },
  {
    id: "multimodal-i-o",
    name: "Multimodal input/output",
    demandScore: 92,
    whyDemanded: "Text-only agents lose value for media, voice, and documents.",
    commonImplementations: ["Vision models", "Speech-to-text", "Text-to-speech"],
    adoptionStatus: "implemented",
    zgcImplementation: "Speech pipeline, voice clone hooks, and multimodal model catalog support.",
  },
  {
    id: "evaluation-observability",
    name: "Tracing, observability, and runtime diagnostics",
    demandScore: 91,
    whyDemanded: "Teams need to debug agent failures and monitor quality over time.",
    commonImplementations: ["Run traces", "Latency/failure telemetry", "Quality scoring"],
    adoptionStatus: "implemented",
    zgcImplementation: "Runtime snapshots, router summary, activity logs, diagnostics APIs.",
  },
  {
    id: "no-code-ops-ui",
    name: "No-code operations dashboard",
    demandScore: 89,
    whyDemanded: "Non-dev operators need visibility and control without code changes.",
    commonImplementations: ["Control center", "Model selector", "Tool toggles"],
    adoptionStatus: "implemented",
    zgcImplementation: "Dashboard control APIs for tasks, models, tools, providers, and settings.",
  },
  {
    id: "connector-ecosystem",
    name: "Connector ecosystem and integration breadth",
    demandScore: 88,
    whyDemanded: "Adoption depends on linking business systems quickly.",
    commonImplementations: ["Native app connectors", "Webhooks", "OAuth-managed accounts"],
    adoptionStatus: "in_progress",
    zgcImplementation: "Email/Telegram/Web channels are integrated; broader SaaS connectors are expanding.",
  },
  {
    id: "evaluation-datasets",
    name: "Built-in eval sets and regression testing",
    demandScore: 87,
    whyDemanded: "Agent upgrades need measurable quality and reliability guarantees.",
    commonImplementations: ["Golden tasks", "Prompt eval harness", "A/B routing benchmarks"],
    adoptionStatus: "in_progress",
    zgcImplementation: "Live switch benchmark scripts are implemented; broader automated eval sets are next.",
  },
  {
    id: "self-improving-agents",
    name: "Self-improvement and autonomous optimization loops",
    demandScore: 86,
    whyDemanded: "Users want systems that proactively improve without manual retraining.",
    commonImplementations: ["Background researchers", "Code guardians", "Pattern mining"],
    adoptionStatus: "implemented",
    zgcImplementation: "Autonomous researcher, codebase guardian, and self-healing loops exist.",
  },
  {
    id: "policy-guardrails",
    name: "Policy and entitlement guardrails",
    demandScore: 85,
    whyDemanded: "Public/personal app variants need safe capability boundaries.",
    commonImplementations: ["Feature gating", "Plan controls", "Environment-level blocks"],
    adoptionStatus: "implemented",
    zgcImplementation: "Subscription and build-type entitlements enforce tool/model access.",
  },
  {
    id: "agent-market-intelligence",
    name: "Built-in competitive intelligence for feature planning",
    demandScore: 82,
    whyDemanded: "Teams want market-aware roadmaps directly in their agent stack.",
    commonImplementations: ["Landscape registry", "Trend ingestion", "Feature gap scoring"],
    adoptionStatus: "implemented",
    zgcImplementation: "New native AI landscape registry and planning tool added in this upgrade.",
  },
];

const zgcAdoption: ZgcAdoptionEntry[] = [
  {
    id: "adopt-router-architecture",
    borrowedPattern: "Adaptive + ranked model routing from modern agent runtimes",
    replicatedAs: "Mode-based router with ranked reset every 5 fallbacks",
    status: "implemented",
    files: ["src/llm/router.ts", "src/dashboard/settings.ts", "src/content-model-catalog.ts"],
    basicExplanation: "ZGC now tries top-ranked models first, walks down, and periodically resets to top for speed/reliability.",
  },
  {
    id: "adopt-tiered-model-access",
    borrowedPattern: "Tiered model access used by consumer/pro SaaS platforms",
    replicatedAs: "Per-plan unlock counts across every model category",
    status: "implemented",
    files: ["src/content-model-catalog.ts", "src/subscription.ts", "src/dashboard/server.ts"],
    basicExplanation: "Each plan unlocks progressively stronger models while keeping free users operational.",
  },
  {
    id: "adopt-agent-team-orchestration",
    borrowedPattern: "Crew/role-based multi-agent orchestration",
    replicatedAs: "Tiffanie + elite subagents with delegated subtasks",
    status: "implemented",
    files: ["src/agent.ts", "src/multi-agent.ts", "src/elite-agent-team.ts"],
    basicExplanation: "Complex requests are split across specialist agents and synthesized before final output.",
  },
  {
    id: "adopt-workflow-automation",
    borrowedPattern: "Automation graph and run-log loop from n8n/Make-style systems",
    replicatedAs: "Control-center tasks, scheduler automations, and run tracking",
    status: "implemented",
    files: ["src/scheduler.ts", "src/dashboard/control-center.ts", "src/dashboard/server.ts"],
    basicExplanation: "ZGC can run recurring jobs and keep a visible run history for operations.",
  },
  {
    id: "adopt-market-intel-module",
    borrowedPattern: "Product intelligence and feature benchmarking across AI competitors",
    replicatedAs: "Native AI landscape registry + `ai_landscape` tool",
    status: "implemented",
    files: ["src/ai-landscape.ts", "src/tools/ai-landscape.ts", "src/tools/index.ts"],
    basicExplanation: "ZGC can now query a ranked AI ecosystem list and produce native build plans from it.",
  },
  {
    id: "adopt-mcp-tooling",
    borrowedPattern: "Standardized tool interoperability via MCP",
    replicatedAs: "MCP-compatible adapter layer for external tool servers",
    status: "planned",
    files: ["src/tools/index.ts"],
    basicExplanation: "Next phase is a direct MCP client so external tools can plug into ZGC with less custom code.",
  },
  {
    id: "adopt-enterprise-connectors",
    borrowedPattern: "Wide SaaS connector ecosystems from Zapier/Agentforce/Copilot stacks",
    replicatedAs: "Connector pack with OAuth + policy checks",
    status: "planned",
    files: ["src/channels", "src/tools"],
    basicExplanation: "Next phase is a connector expansion to reduce custom integration work per customer.",
  },
];

export const communityTrendSources = {
  youtube: [
    "https://www.youtube.com/watch?v=NWOoGPKfisg",
    "https://academy.openai.com/public/videos/youtube-chat-completions-api-responses-api-optimization-and-agents-sdk-2025-06-12",
  ],
  reddit: [
    "https://www.reddit.com/r/n8n/comments/1mrwyb3/i_made_a_community_driven_n8n_ai_agent_template/",
    "https://www.reddit.com/r/Notion/comments/1erh9jp/who_is_building_ai_agents/",
  ],
  medium: [
    "https://n8n.medium.com/how-an-engineering-team-can-build-an-ai-agent-and-save-560-hours-per-month-adfca2c2176f",
    "https://n8n.medium.com/3-practical-ai-agent-tools-from-n8n-to-optimize-business-processes-2edeb1eab53d",
  ],
  substack: [
    "https://www.latent.space/p/agent",
    "https://www.oneusefulthing.org/p/godmothers-in-the-machine",
  ],
};

const rankByDemandAndPower = <T extends { demandScore: number; powerScore?: number }>(items: T[]): T[] =>
  [...items].sort((a, b) => {
    const aScore = a.demandScore * 0.55 + Number(a.powerScore || 0) * 0.45;
    const bScore = b.demandScore * 0.55 + Number(b.powerScore || 0) * 0.45;
    return bScore - aScore;
  });

export function getAiLandscape(category?: AiLandscapeCategory): AiLandscapeEntry[] {
  const rows = category ? landscape.filter((item) => item.category === category) : landscape;
  return rankByDemandAndPower(rows);
}

export function getFeatureDemand(): FeatureDemandEntry[] {
  return [...featureDemand].sort((a, b) => b.demandScore - a.demandScore);
}

export function getZgcAdoptionMatrix(): ZgcAdoptionEntry[] {
  const weight = (status: AdoptionStatus): number => {
    if (status === "implemented") return 3;
    if (status === "in_progress") return 2;
    return 1;
  };
  return [...zgcAdoption].sort((a, b) => weight(b.status) - weight(a.status));
}

export function getLandscapeCategories(): AiLandscapeCategory[] {
  return [
    "ai_technologies",
    "autonomous_agents",
    "ai_business_builders",
    "godmode_ai_teams",
    "ai_agent_builders",
  ];
}

export function summarizeNativeReplication(category?: AiLandscapeCategory): string {
  const selected = getAiLandscape(category).slice(0, 10);
  if (selected.length === 0) {
    return "No matching category data found for native replication planning.";
  }

  const bulletRows = selected.map((entry, index) => {
    return `${index + 1}. ${entry.name}: replicate "${entry.architecturePattern}" using existing ZGC modules + targeted adapters.`;
  });

  return [
    "Native replication strategy:",
    ...bulletRows,
    "",
    "Implementation baseline:",
    "- Keep orchestration local-first with provider failover.",
    "- Add patterns as tools/routes first, then expose in dashboard controls.",
    "- Gate risky capabilities via subscription/build entitlements.",
  ].join("\n");
}

