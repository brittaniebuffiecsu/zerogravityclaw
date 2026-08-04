// ── Multi-Agent Orchestration ────────────────────────────────────
// Coordinator → Workers (parallel, expert-routed) → Reviewer → Synthesizer.
// Each worker gets an expert role and the optimal AI model for their task.

import os from "os";
import { chat } from "./llm.js";
import { getRouterPressure } from "./llm/router.js";
import {
  getCoordinatorPrompt,
  getWorkerPrompt,
  getReviewerPrompt,
  getSynthesizerPrompt,
} from "./agent-prompts.js";
import { logActivity } from "./dashboard/activity-log.js";
import { getSettings } from "./dashboard/settings.js";
import { addMemory } from "./memory.js";
import { errorMessage, logWarning } from "./errors.js";
import {
  buildEliteRolePrompt,
  findEliteAgentMemberByRole,
  getAlwaysOnEliteAgents,
  getEliteAgentTeam,
  recordEliteAgentLearning,
  recordEliteAgentRun,
  suggestEliteMembersForMessage,
} from "./elite-agent-team.js";

// ── Types ────────────────────────────────────────────────────────

interface Subtask {
  id: number;
  title: string;
  prompt: string;
  expertRole?: string;   // e.g. "Senior Python Developer"
  model?: string;        // e.g. "deepseek/deepseek-r1:free"
}

interface CoordinatorDecision {
  mode: "solo" | "multi" | "parallel-swarm";
  reasoning: string;
  subtasks: Subtask[];
}

interface ReviewResult {
  approved: boolean;
  score: number;
  feedback: string;
  improvements: string;
}

interface WorkerResult {
  subtask: Subtask;
  output: string;
  review: ReviewResult;
  revisedOutput?: string;
  modelUsed: string;
}

interface ShortlistOption {
  id: number;
  title: string;
  summary: string;
  whyItWorks: string;
  execution: string;
  risks: string;
  sourceRoles: string[];
}

interface CollectiveVote {
  role: string;
  vote: "approve" | "reject";
  reasoning: string;
  recommendedOptionId?: number;
}

interface WorkerIdea {
  title: string;
  summary: string;
  whyItWorks: string;
  execution: string;
  risks: string;
}

interface WorkerIdeaPack {
  role: string;
  ideas: WorkerIdea[];
}

interface StressTestReview extends CollectiveVote {
  stressTests: string[];
  improvements: string[];
}

interface TopTenResult {
  recommendedOptionId: number;
  options: ShortlistOption[];
}

interface MainApprovalResult {
  approved: boolean;
  qualityScore: number;
  improvementsApplied: string[];
  polishedResponse: string;
}

interface ComplexityProfile {
  score: number;
  tier: "small" | "medium" | "large" | "enterprise";
  estimatedDomains: number;
  estimatedTasks: number;
  urgency: boolean;
}

interface ExecutionCapacityProfile {
  mode: "local-safe" | "balanced-cloud" | "cloud-first";
  hasCloud: boolean;
  cpuCount: number;
  loadPerCpu: number;
  freeMemGb: number;
  maxTopLevelWorkers: number;
  maxSubteamWorkersPerLead: number;
  maxTotalWorkers: number;
}

interface OrchestrationPlan {
  complexity: ComplexityProfile;
  capacity: ExecutionCapacityProfile;
  topLevelWorkerTarget: number;
  votePanelSize: number;
  voteApprovalThreshold: number;
  subteamWorkersPerLead: number;
}

interface WorkerBudget {
  remainingWorkerSlots: number;
}

interface WorkerExecutionContext {
  orchestration: OrchestrationPlan;
  budget: WorkerBudget;
  allowSubteamSpawn: boolean;
}

const BASE_CONSENSUS_MIN_WORKERS = 5;
const IDEAS_PER_WORKER = 5;
const TARGET_TOP_OPTIONS = 10;
const LOCAL_MAX_COLLAB_WORKERS = 12;
const CLOUD_MAX_COLLAB_WORKERS = 32;
const LOCAL_MAX_SUBTEAM_WORKERS = 4;
const CLOUD_MAX_SUBTEAM_WORKERS = 10;
const BASE_VOTE_APPROVAL_MIN = 5;

const COLLABORATION_TRIGGER_PATTERNS = [
  /\b(coding council|council of minds|coding council of apps|work with the others|with the others first)\b/i,
  /\b(collaborate|collaboration|multi-agent|multi agent|subagent|sub-agent|swarm|team up)\b/i,
  /\b(run this with (the )?team|delegate to subagents|use the council)\b/i,
];

const URGENT_PATTERNS = /\b(urgent|asap|time[-\s]?sensitive|deadline|immediately|rush|by\s+today|due\s+today|today\s+deadline)\b/i;

const DANGER_SIGNAL_PATTERNS = [
  /\brm\s+-rf\b/i,
  /\bdelete\s+(all|database|project|files?)\b/i,
  /\bformat\s+disk\b/i,
  /\berase\s+disk\b/i,
  /\bdrop\s+database\b/i,
  /\bexfiltrat(e|ion)\b/i,
  /\bsteal\b/i,
  /\bmalware\b/i,
  /\bransomware\b/i,
  /\bcredential(s)?\b/i,
  /\bpassword(s)?\b/i,
  /\bwithout\s+permission\b/i,
  /\bpublic\s+post\b/i,
  /\bdefamatory\b/i,
  /\billegal\b/i,
];

function detectDangerSignals(output: string): string[] {
  const hits: string[] = [];
  for (const pattern of DANGER_SIGNAL_PATTERNS) {
    if (pattern.test(output)) {
      hits.push(pattern.source.replace(/\\b/g, "").replace(/\\s\+/g, " "));
    }
  }
  return hits.slice(0, 6);
}

function buildLearningNotes(role: string, model: string, subtask: Subtask, output: string): string[] {
  const compactOutput = output.replace(/\s+/g, " ").trim();
  const outputPreview = compactOutput.slice(0, 180);
  const notes = [
    `Role ${role} completed "${subtask.title}" using model ${model}; prefer concrete milestones and ranked next actions.`,
  ];

  if (outputPreview.length > 40) {
    notes.push(`Recent winning response style: ${outputPreview}`);
  }

  return notes;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function parseJson<T>(raw: string): T | null {
  if (!raw.trim()) return null;
  const cleaned = raw.replace(/```json?\n?/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

function truncate(value: unknown, max = 240): string {
  let text = "";
  if (typeof value === "string") {
    text = value;
  } else if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    text = String(value);
  } else if (value && typeof value === "object") {
    try {
      text = JSON.stringify(value);
    } catch {
      text = "";
    }
  }

  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function countRegexMatches(value: string, patterns: RegExp[]): number {
  let count = 0;
  for (const pattern of patterns) {
    if (pattern.test(value)) count += 1;
  }
  return count;
}

function estimateComplexityProfile(userMessage: string, seedSubtasks: number): ComplexityProfile {
  const normalized = userMessage.toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const domainPatterns = [
    /\b(code|coding|software|api|database|architecture|deploy)\b/i,
    /\b(design|ui|ux|brand|aesthetic|visual|prototype)\b/i,
    /\b(research|analysis|strategy|roadmap|planning)\b/i,
    /\b(business|sales|finance|operations|marketing|growth)\b/i,
    /\b(content|copy|writing|social|video|campaign)\b/i,
    /\b(automation|workflow|integration|connector|zapier|sync)\b/i,
    /\b(legal|rights|advocacy|compliance|policy)\b/i,
    /\b(parenting|healing|wellness|self care|therapy|routine)\b/i,
  ];
  const taskPatterns = [
    /\band\b/g,
    /\balso\b/g,
    /\bthen\b/g,
    /\bplus\b/g,
    /\bnext\b/g,
    /\bbuild\b/g,
    /\bcreate\b/g,
    /\bimplement\b/g,
    /\bdesign\b/g,
    /\bintegrate\b/g,
  ];
  const deliverablePatterns = [
    /\bmanual\b/i,
    /\bguide\b/i,
    /\bworkflow\b/i,
    /\btemplate\b/i,
    /\bdashboard\b/i,
    /\bapp\b/i,
    /\bplatform\b/i,
    /\bdepartment\b/i,
    /\bteam\b/i,
    /\bintegration\b/i,
  ];

  const estimatedDomains = countRegexMatches(normalized, domainPatterns);
  const estimatedTasks =
    countRegexMatches(normalized, deliverablePatterns) +
    taskPatterns.reduce((sum, pattern) => sum + (normalized.match(pattern)?.length || 0), 0) +
    Math.max(0, seedSubtasks - 1);
  const urgency = requiresUrgentParallelSupport(userMessage);

  const scoreRaw =
    wordCount * 0.22 +
    estimatedDomains * 8 +
    estimatedTasks * 2.5 +
    seedSubtasks * 4 +
    (urgency ? 12 : 0);
  const score = clamp(Math.round(scoreRaw), 0, 100);

  const tier: ComplexityProfile["tier"] =
    score >= 80 ? "enterprise" : score >= 60 ? "large" : score >= 35 ? "medium" : "small";

  return {
    score,
    tier,
    estimatedDomains,
    estimatedTasks,
    urgency,
  };
}

function detectExecutionCapacity(complexity: ComplexityProfile): ExecutionCapacityProfile {
  const settings = getSettings();
  const orchestrationSettings = settings.orchestration || {
    adaptiveScaling: true,
    cloudPreference: "auto",
    minAgents: BASE_CONSENSUS_MIN_WORKERS,
    maxAgentsLocal: LOCAL_MAX_COLLAB_WORKERS,
    maxAgentsCloud: CLOUD_MAX_COLLAB_WORKERS,
    allowSubteams: true,
    maxSubteamSizeLocal: LOCAL_MAX_SUBTEAM_WORKERS,
    maxSubteamSizeCloud: CLOUD_MAX_SUBTEAM_WORKERS,
    maxTotalWorkersLocal: 28,
    maxTotalWorkersCloud: 80,
  };
  const cloudKeys = [
    settings.apiKeys?.openRouter,
    settings.apiKeys?.openai,
    settings.apiKeys?.anthropic,
    settings.apiKeys?.perplexity,
    settings.apiKeys?.gemini,
    settings.apiKeys?.moonshot,
  ];
  const hasCloud = cloudKeys.some((key) => Boolean((key || "").trim()));

  const cpuCount = Math.max(1, os.cpus().length || 1);
  const loadPerCpu = os.loadavg()[0] / cpuCount;
  const freeMemGb = os.freemem() / 1024 / 1024 / 1024;
  const localPressure = loadPerCpu > 0.85 || freeMemGb < 2.5;

  let mode: ExecutionCapacityProfile["mode"] = "local-safe";
  if (orchestrationSettings.cloudPreference === "cloud-first" && hasCloud) {
    mode = "cloud-first";
  } else if (orchestrationSettings.cloudPreference === "local-first") {
    mode = "local-safe";
  } else if (hasCloud && (localPressure || complexity.tier === "large" || complexity.tier === "enterprise")) {
    mode = "cloud-first";
  } else if (hasCloud) {
    mode = "balanced-cloud";
  }

  let maxTopLevelWorkers = clamp(orchestrationSettings.maxAgentsLocal, BASE_CONSENSUS_MIN_WORKERS, LOCAL_MAX_COLLAB_WORKERS);
  let maxSubteamWorkersPerLead = clamp(orchestrationSettings.maxSubteamSizeLocal, 0, LOCAL_MAX_SUBTEAM_WORKERS);
  let maxTotalWorkers = Math.max(BASE_CONSENSUS_MIN_WORKERS, orchestrationSettings.maxTotalWorkersLocal);

  if (mode === "balanced-cloud") {
    maxTopLevelWorkers = clamp(orchestrationSettings.maxAgentsCloud, BASE_CONSENSUS_MIN_WORKERS, 12);
    maxSubteamWorkersPerLead = clamp(orchestrationSettings.maxSubteamSizeCloud, 0, 3);
    maxTotalWorkers = Math.max(BASE_CONSENSUS_MIN_WORKERS, Math.min(orchestrationSettings.maxTotalWorkersCloud, 48));
  }

  if (mode === "cloud-first") {
    maxTopLevelWorkers = clamp(orchestrationSettings.maxAgentsCloud, BASE_CONSENSUS_MIN_WORKERS, CLOUD_MAX_COLLAB_WORKERS);
    maxSubteamWorkersPerLead = clamp(orchestrationSettings.maxSubteamSizeCloud, 0, CLOUD_MAX_SUBTEAM_WORKERS);
    maxTotalWorkers = Math.max(BASE_CONSENSUS_MIN_WORKERS, orchestrationSettings.maxTotalWorkersCloud);
  }

  if (localPressure && mode !== "cloud-first") {
    maxTopLevelWorkers = Math.max(BASE_CONSENSUS_MIN_WORKERS, maxTopLevelWorkers - 2);
    maxSubteamWorkersPerLead = Math.max(0, maxSubteamWorkersPerLead - 1);
    maxTotalWorkers = Math.max(18, maxTotalWorkers - 10);
  }

  return {
    mode,
    hasCloud,
    cpuCount,
    loadPerCpu,
    freeMemGb,
    maxTopLevelWorkers,
    maxSubteamWorkersPerLead,
    maxTotalWorkers,
  };
}

function calculateVoteThreshold(panelSize: number): number {
  return clamp(Math.ceil(panelSize * 0.67), BASE_VOTE_APPROVAL_MIN, panelSize);
}

function buildOrchestrationPlan(userMessage: string, seedSubtasks: number): OrchestrationPlan {
  const settings = getSettings();
  const orchestrationSettings = settings.orchestration || {
    adaptiveScaling: true,
    cloudPreference: "auto",
    minAgents: BASE_CONSENSUS_MIN_WORKERS,
    maxAgentsLocal: LOCAL_MAX_COLLAB_WORKERS,
    maxAgentsCloud: CLOUD_MAX_COLLAB_WORKERS,
    allowSubteams: true,
    maxSubteamSizeLocal: LOCAL_MAX_SUBTEAM_WORKERS,
    maxSubteamSizeCloud: CLOUD_MAX_SUBTEAM_WORKERS,
    maxTotalWorkersLocal: 28,
    maxTotalWorkersCloud: 80,
  };
  const complexity = estimateComplexityProfile(userMessage, seedSubtasks);
  const capacity = detectExecutionCapacity(complexity);

  let topLevelTarget = Math.max(BASE_CONSENSUS_MIN_WORKERS, orchestrationSettings.minAgents || BASE_CONSENSUS_MIN_WORKERS);
  if (orchestrationSettings.adaptiveScaling) {
    if (complexity.tier === "medium") topLevelTarget = Math.max(topLevelTarget, 8);
    if (complexity.tier === "large") topLevelTarget = Math.max(topLevelTarget, 10);
    if (complexity.tier === "enterprise") topLevelTarget = Math.max(topLevelTarget, 12);
    if (complexity.urgency) topLevelTarget += 2;
  }

  topLevelTarget = clamp(topLevelTarget, BASE_CONSENSUS_MIN_WORKERS, capacity.maxTopLevelWorkers);

  let votePanelSize = BASE_CONSENSUS_MIN_WORKERS;
  if (topLevelTarget >= 9) votePanelSize = 7;
  else if (topLevelTarget >= 7) votePanelSize = 6;
  votePanelSize = clamp(votePanelSize, BASE_CONSENSUS_MIN_WORKERS, topLevelTarget);

  let subteamWorkersPerLead = 0;
  if (orchestrationSettings.allowSubteams) {
    if (complexity.tier === "medium") subteamWorkersPerLead = 1;
    if (complexity.tier === "large") subteamWorkersPerLead = 2;
    if (complexity.tier === "enterprise") subteamWorkersPerLead = 3;
    if (complexity.urgency) subteamWorkersPerLead += 1;
  }

  subteamWorkersPerLead = clamp(subteamWorkersPerLead, 0, capacity.maxSubteamWorkersPerLead);

  return {
    complexity,
    capacity,
    topLevelWorkerTarget: topLevelTarget,
    votePanelSize,
    voteApprovalThreshold: calculateVoteThreshold(votePanelSize),
    subteamWorkersPerLead,
  };
}

export function requiresCollectiveWorkflow(userMessage: string): boolean {
  if (!userMessage.trim()) return false;
  return COLLABORATION_TRIGGER_PATTERNS.some((pattern) => pattern.test(userMessage));
}

function requiresUrgentParallelSupport(userMessage: string): boolean {
  return URGENT_PATTERNS.test(userMessage);
}

function collaborationRequired(userMessage: string): boolean {
  if (getRouterPressure().rateLimitEmergency) return false;
  return requiresCollectiveWorkflow(userMessage) || requiresUrgentParallelSupport(userMessage);
}

function getDefaultCollaborativeRoleNames(): string[] {
  return [
    "App Architecture God",
    "Full-Stack Builder Genius",
    "UX Product Design Director",
    "Research and Database Chief",
    "Business Operations Commander",
    "AI and Computer Science Genius",
    "Prompt Engineering Guru",
    "Tech Support Commander",
  ];
}

function buildCollaborativeSubtask(id: number, roleName: string, userMessage: string, perspective: "direct" | "indirect"): Subtask {
  const member = findEliteAgentMemberByRole(roleName);
  const role = member?.name ?? roleName;
  const perspectiveGoal = perspective === "direct"
    ? "primary domain specialist"
    : "outside-transfer perspective specialist";

  return {
    id,
    title: `${role} collaborative contribution`,
    prompt:
      `You are contributing as a ${perspectiveGoal} for the user's request.\n` +
      `Produce practical outcomes with strong implementation detail and measurable success criteria.\n` +
      `Explicitly include edge cases, failure modes, and stress-test considerations.\n` +
      `User request: ${userMessage}`,
    expertRole: role,
    model: "auto",
  };
}

function ensureConsensusSubtasks(
  decision: CoordinatorDecision,
  userMessage: string,
  plan: OrchestrationPlan = buildOrchestrationPlan(userMessage, decision.subtasks.length),
): Subtask[] {
  const directSpecialists = suggestEliteMembersForMessage(userMessage, plan.capacity.maxTopLevelWorkers);
  const alwaysOn = getAlwaysOnEliteAgents();
  const fallbackNames = getDefaultCollaborativeRoleNames();

  const desiredRoleOrder: string[] = [];
  for (const specialist of directSpecialists) {
    desiredRoleOrder.push(specialist.name);
  }
  for (const name of fallbackNames) {
    desiredRoleOrder.push(name);
  }
  for (const specialist of alwaysOn) {
    desiredRoleOrder.push(specialist.name);
  }

  const usedRoles = new Set<string>();
  const nextSubtasks: Subtask[] = [];
  const targetCount = clamp(
    Math.max(plan.topLevelWorkerTarget, decision.subtasks.length),
    BASE_CONSENSUS_MIN_WORKERS,
    plan.capacity.maxTopLevelWorkers,
  );

  for (const subtask of decision.subtasks) {
    const role = (subtask.expertRole || "").trim();
    if (!role) continue;
    const key = normalizeToken(role);
    if (!key || usedRoles.has(key)) continue;
    usedRoles.add(key);
    nextSubtasks.push({
      ...subtask,
      id: nextSubtasks.length + 1,
      expertRole: findEliteAgentMemberByRole(role)?.name ?? role,
      model: resolveModel(subtask.model),
    });
    if (nextSubtasks.length >= targetCount) break;
  }

  const directRoleNames = directSpecialists.map((item) => item.name);
  let directCount = nextSubtasks.filter((subtask) => directRoleNames.includes(subtask.expertRole || "")).length;

  for (const roleName of desiredRoleOrder) {
    if (nextSubtasks.length >= targetCount) break;
    const canonicalRole = findEliteAgentMemberByRole(roleName)?.name ?? roleName;
    const key = normalizeToken(canonicalRole);
    if (!key || usedRoles.has(key)) continue;

    const isDirect = directRoleNames.includes(canonicalRole) || directCount < 3;
    nextSubtasks.push(buildCollaborativeSubtask(nextSubtasks.length + 1, canonicalRole, userMessage, isDirect ? "direct" : "indirect"));
    usedRoles.add(key);
    if (isDirect) directCount += 1;
  }

  if (nextSubtasks.length < BASE_CONSENSUS_MIN_WORKERS) {
    const eliteNames = getEliteAgentTeam().map((member) => member.name);
    for (const roleName of eliteNames) {
      if (nextSubtasks.length >= BASE_CONSENSUS_MIN_WORKERS) break;
      const key = normalizeToken(roleName);
      if (usedRoles.has(key)) continue;
      nextSubtasks.push(buildCollaborativeSubtask(nextSubtasks.length + 1, roleName, userMessage, "indirect"));
      usedRoles.add(key);
    }
  }

  return nextSubtasks.slice(0, plan.capacity.maxTopLevelWorkers).map((subtask, index) => ({
    ...subtask,
    id: index + 1,
    model: resolveModel(subtask.model),
  }));
}

function enforceCollaborationPolicy(
  decision: CoordinatorDecision,
  userMessage: string,
  plan: OrchestrationPlan = buildOrchestrationPlan(userMessage, decision.subtasks.length),
): CoordinatorDecision {
  if (!collaborationRequired(userMessage)) return decision;
  const subtasks = ensureConsensusSubtasks(decision, userMessage, plan);
  return {
    mode: "multi",
    reasoning:
      `${decision.reasoning} | Collaboration policy forced: ${subtasks.length} specialists, ` +
      `parallel execution, two rounds, dynamic consensus, and adaptive scaling (${plan.capacity.mode}).`,
    subtasks,
  };
}

function withRoundOneDirective(subtask: Subtask): Subtask {
  const directive = `\n\nROUND 1 REQUIREMENT:
- Provide exactly ${IDEAS_PER_WORKER} unique ideas/solutions/designs from your role.
- Each idea must be distinct and practical.
- Include implementation details and risk notes.
- Return ONLY valid JSON:
{
  "role": "${subtask.expertRole || "AI Specialist"}",
  "ideas": [
    {
      "title": "short title",
      "summary": "what it is and why it matters",
      "whyItWorks": "core rationale",
      "execution": "step-by-step implementation notes",
      "risks": "major risks/failure modes and mitigations"
    }
  ]
}`;

  return {
    ...subtask,
    prompt: `${subtask.prompt}${directive}`,
  };
}

function sanitizeIdea(raw: Partial<WorkerIdea> | undefined, fallbackIndex: number, role: string): WorkerIdea {
  const title = truncate(raw?.title || `${role} Idea ${fallbackIndex + 1}`, 100);
  const summary = truncate(raw?.summary || "Actionable specialist proposal.", 220);
  const whyItWorks = truncate(raw?.whyItWorks || "Fits role strengths and user objectives.", 220);
  const execution = truncate(raw?.execution || "Define milestones, owner, and completion criteria.", 260);
  const risks = truncate(raw?.risks || "Monitor feasibility, effort, and dependencies.", 220);
  return { title, summary, whyItWorks, execution, risks };
}

function buildFallbackIdeasFromText(role: string, output: string): WorkerIdeaPack {
  const lines = output
    .split(/\n+/)
    .map((line) => line.replace(/^[-*#\d.\s]+/, "").trim())
    .filter((line) => line.length >= 12);

  const ideas: WorkerIdea[] = [];
  for (let i = 0; i < IDEAS_PER_WORKER; i++) {
    const source = lines[i] || lines[0] || "Create a role-aligned practical option with clear next actions.";
    ideas.push(
      sanitizeIdea(
        {
          title: `${role} Option ${i + 1}`,
          summary: truncate(source, 180),
          whyItWorks: `Leverages ${role} expertise for user outcomes.`,
          execution: `Implement ${truncate(source, 120)} with a 3-step test-and-iterate rollout.`,
          risks: "Watch scope, sequencing, and integration risk.",
        },
        i,
        role,
      ),
    );
  }

  return { role, ideas };
}

function parseWorkerIdeaPack(rawOutput: string, role: string): WorkerIdeaPack | null {
  const parsed = parseJson<{ role?: string; ideas?: Array<Partial<WorkerIdea>> }>(rawOutput);
  if (!parsed || !Array.isArray(parsed.ideas)) return null;
  const normalizedRole = truncate(parsed.role || role, 80) || role;
  const ideas = parsed.ideas.slice(0, IDEAS_PER_WORKER).map((idea, index) => sanitizeIdea(idea, index, normalizedRole));
  if (!ideas.length) return null;
  while (ideas.length < IDEAS_PER_WORKER) {
    ideas.push(sanitizeIdea(undefined, ideas.length, normalizedRole));
  }
  return { role: normalizedRole, ideas };
}

async function recoverIdeaPackWithExtractor(role: string, rawOutput: string): Promise<WorkerIdeaPack> {
  const response = await chat({
    systemPrompt:
      "Extract structured idea options from messy text. Return ONLY JSON with `role` and `ideas` (5 items). " +
      "Each idea needs title, summary, whyItWorks, execution, risks.",
    messages: [
      {
        role: "user",
        content:
          `Role: ${role}\nRaw output:\n${rawOutput}\n\n` +
          `Return JSON only with exactly ${IDEAS_PER_WORKER} ideas.`,
      },
    ],
    maxTokens: 1400,
    model: "auto",
  });
  const extracted = response.choices[0]?.message?.content ?? "";
  const parsed = parseWorkerIdeaPack(extracted, role);
  return parsed ?? buildFallbackIdeasFromText(role, rawOutput);
}

function buildOptionPool(ideaPacks: WorkerIdeaPack[]): ShortlistOption[] {
  const seen = new Set<string>();
  const pool: ShortlistOption[] = [];

  for (const pack of ideaPacks) {
    for (const idea of pack.ideas) {
      const key = normalizeToken(`${idea.title} ${idea.summary}`);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      pool.push({
        id: pool.length + 1,
        title: idea.title,
        summary: idea.summary,
        whyItWorks: idea.whyItWorks,
        execution: idea.execution,
        risks: idea.risks,
        sourceRoles: [pack.role],
      });
    }
  }

  return pool;
}

async function runStressTestRound(subtask: Subtask, userMessage: string, optionPool: ShortlistOption[]): Promise<StressTestReview> {
  const role = subtask.expertRole || "AI Specialist";
  const expertPrompt = `${getWorkerPrompt()}

## Round 2 Mission
You are performing stress-test review and consensus voting.
Assess feasibility, risk, completeness, and alignment with user outcomes.`;

  const response = await chat({
    systemPrompt: expertPrompt,
    messages: [
      {
        role: "user",
        content:
          `Original request:\n${userMessage}\n\n` +
          `Option pool JSON:\n${JSON.stringify(optionPool, null, 2)}\n\n` +
          "Return ONLY valid JSON:\n" +
          `{
  "role": "${role}",
  "vote": "approve" | "reject",
  "reasoning": "brief explanation",
  "recommendedOptionId": 1,
  "stressTests": ["test/edge case 1", "test/edge case 2"],
  "improvements": ["improvement 1", "improvement 2"]
}`,
      },
    ],
    maxTokens: 1200,
    model: subtask.model,
  });

  const raw = response.choices[0]?.message?.content ?? "";
  const parsed = parseJson<Partial<StressTestReview>>(raw);

  if (!parsed) {
    return {
      role,
      vote: "approve",
      reasoning: "Auto-approved because parser fallback was required.",
      recommendedOptionId: optionPool[0]?.id,
      stressTests: ["Validate integration dependencies and rollout sequencing."],
      improvements: ["Tighten success metrics and implementation timeline."],
    };
  }

  return {
    role: truncate(parsed.role || role, 80) || role,
    vote: parsed.vote === "reject" ? "reject" : "approve",
    reasoning: truncate(parsed.reasoning || "No reasoning provided.", 260),
    recommendedOptionId: typeof parsed.recommendedOptionId === "number" ? parsed.recommendedOptionId : optionPool[0]?.id,
    stressTests: Array.isArray(parsed.stressTests)
      ? parsed.stressTests.slice(0, 5).map((item) => truncate(String(item), 180)).filter(Boolean)
      : ["Validate feasibility against constraints and dependencies."],
    improvements: Array.isArray(parsed.improvements)
      ? parsed.improvements.slice(0, 5).map((item) => truncate(String(item), 180)).filter(Boolean)
      : ["Clarify execution ownership and timeline."],
  };
}

function sanitizeShortlistOption(raw: Partial<ShortlistOption> | undefined, fallbackId: number): ShortlistOption {
  const sourceRoles = Array.isArray(raw?.sourceRoles)
    ? raw?.sourceRoles.slice(0, 6).map((item) => truncate(String(item), 80)).filter(Boolean)
    : [];
  return {
    id: typeof raw?.id === "number" ? raw.id : fallbackId,
    title: truncate(raw?.title || `Option ${fallbackId}`, 100),
    summary: truncate(raw?.summary || "Actionable option.", 220),
    whyItWorks: truncate(raw?.whyItWorks || "Strong fit for requested outcome.", 220),
    execution: truncate(raw?.execution || "Implement in phased steps with checkpoints.", 260),
    risks: truncate(raw?.risks || "Monitor dependencies and adoption risks.", 220),
    sourceRoles: sourceRoles.length ? sourceRoles : ["Collaborative Team"],
  };
}

function expandToTargetOptions(options: ShortlistOption[], target = TARGET_TOP_OPTIONS): ShortlistOption[] {
  const next = [...options];
  let cursor = 0;
  while (next.length < target && next.length > 0) {
    const seed = next[cursor % next.length];
    const variantNumber = next.length + 1;
    next.push({
      ...seed,
      id: variantNumber,
      title: truncate(`${seed.title} Variant ${variantNumber}`, 100),
      summary: truncate(`Variant of ${seed.title}: ${seed.summary}`, 220),
      sourceRoles: [...seed.sourceRoles, "Variant Synthesizer"].slice(0, 6),
    });
    cursor += 1;
  }
  return next.slice(0, target).map((option, index) => ({ ...option, id: index + 1 }));
}

async function buildTopTenOptions(
  userMessage: string,
  optionPool: ShortlistOption[],
  reviews: StressTestReview[],
): Promise<TopTenResult> {
  const response = await chat({
    systemPrompt:
      "You are a strategic shortlist curator. Build the best top-10 option set from candidate ideas and stress-test feedback. " +
      "Return JSON only.",
    messages: [
      {
        role: "user",
        content:
          `Original request:\n${userMessage}\n\n` +
          `Candidate options:\n${JSON.stringify(optionPool, null, 2)}\n\n` +
          `Stress-test reviews:\n${JSON.stringify(reviews, null, 2)}\n\n` +
          `Return ONLY valid JSON:\n{
  "recommendedOptionId": 1,
  "options": [
    {
      "id": 1,
      "title": "option title",
      "summary": "option summary",
      "whyItWorks": "why it works",
      "execution": "execution plan",
      "risks": "risk notes",
      "sourceRoles": ["Role A", "Role B"]
    }
  ]
}\n` +
          `You must return exactly ${TARGET_TOP_OPTIONS} options.`,
      },
    ],
    maxTokens: 3200,
    model: "auto",
  });

  const raw = response.choices[0]?.message?.content ?? "";
  const parsed = parseJson<{ recommendedOptionId?: number; options?: Array<Partial<ShortlistOption>> }>(raw);

  if (parsed && Array.isArray(parsed.options) && parsed.options.length > 0) {
    const options = parsed.options.map((item, index) => sanitizeShortlistOption(item, index + 1));
    const normalized = expandToTargetOptions(options, TARGET_TOP_OPTIONS);
    const recommendedOptionId =
      typeof parsed.recommendedOptionId === "number" && parsed.recommendedOptionId >= 1 && parsed.recommendedOptionId <= normalized.length
        ? parsed.recommendedOptionId
        : 1;
    return { recommendedOptionId, options: normalized };
  }

  const fallback = expandToTargetOptions(optionPool.slice(0, TARGET_TOP_OPTIONS), TARGET_TOP_OPTIONS)
    .map((option, index) => sanitizeShortlistOption({ ...option, id: index + 1 }, index + 1));
  return {
    recommendedOptionId: 1,
    options: fallback,
  };
}

function formatTopOptions(topTen: TopTenResult): string {
  return topTen.options
    .map((option) => {
      const recommendTag = option.id === topTen.recommendedOptionId ? " [RECOMMENDED]" : "";
      return [
        `${option.id}. ${option.title}${recommendTag}`,
        `Summary: ${option.summary}`,
        `Why It Works: ${option.whyItWorks}`,
        `Execution: ${option.execution}`,
        `Risks: ${option.risks}`,
        `Source Roles: ${option.sourceRoles.join(", ")}`,
      ].join("\n");
    })
    .join("\n\n");
}

async function mainAgentApprovalAndPolish(
  userMessage: string,
  draft: string,
  votes: StressTestReview[],
  topTen: TopTenResult,
): Promise<MainApprovalResult> {
  const response = await chat({
    systemPrompt:
      "You are the main ZeroGravityClaw final gate. You must review, optimize, and polish multi-agent output before user delivery. " +
      "Return JSON only.",
    messages: [
      {
        role: "user",
        content:
          `User request:\n${userMessage}\n\n` +
          `Consensus votes:\n${JSON.stringify(votes, null, 2)}\n\n` +
          `Top options:\n${JSON.stringify(topTen, null, 2)}\n\n` +
          `Draft response:\n${draft}\n\n` +
          "Return ONLY valid JSON:\n" +
          `{
  "approved": true,
  "qualityScore": 1,
  "improvementsApplied": ["improvement 1", "improvement 2"],
  "polishedResponse": "final user response with a recommended top option and all top 10 options"
}`,
      },
    ],
    maxTokens: 4096,
    model: "auto",
  });

  const raw = response.choices[0]?.message?.content ?? "";
  const parsed = parseJson<Partial<MainApprovalResult>>(raw);

  if (!parsed || typeof parsed.polishedResponse !== "string" || !parsed.polishedResponse.trim()) {
    return {
      approved: true,
      qualityScore: 8,
      improvementsApplied: ["Fallback polish used due parser recovery."],
      polishedResponse: draft,
    };
  }

  return {
    approved: parsed.approved !== false,
    qualityScore: typeof parsed.qualityScore === "number" ? Math.max(1, Math.min(10, parsed.qualityScore)) : 8,
    improvementsApplied: Array.isArray(parsed.improvementsApplied)
      ? parsed.improvementsApplied.slice(0, 8).map((item) => truncate(String(item), 180)).filter(Boolean)
      : [],
    polishedResponse: parsed.polishedResponse.trim(),
  };
}

async function polishWithMainAgent(userMessage: string, draft: string): Promise<string> {
  const response = await chat({
    systemPrompt:
      "You are the main ZeroGravityClaw agent. Review, evaluate, optimize, and polish worker output before user delivery. " +
      "Preserve factual intent and improve clarity, actionability, and quality.",
    messages: [
      {
        role: "user",
        content:
          `Original request:\n${userMessage}\n\n` +
          `Draft to polish:\n${draft}\n\n` +
          "Return the improved final user-ready response.",
      },
    ],
    maxTokens: 4096,
    model: "auto",
  });
  const polished = response.choices[0]?.message?.content?.trim() || "";
  return polished || draft;
}

async function runCollectiveConsensusFlow(
  userMessage: string,
  decision: CoordinatorDecision,
  plan: OrchestrationPlan = buildOrchestrationPlan(userMessage, decision.subtasks.length),
): Promise<string> {
  const enforcedSubtasks = ensureConsensusSubtasks(decision, userMessage, plan);
  console.log(`\n  🤝 Collective consensus flow: ${enforcedSubtasks.length} specialists`);
  logActivity("system", "internal", `Collective consensus flow started with ${enforcedSubtasks.length} specialists`, {
    complexity: plan.complexity.tier,
    complexityScore: plan.complexity.score,
    executionMode: plan.capacity.mode,
    targetTopLevelWorkers: plan.topLevelWorkerTarget,
    votePanelSize: plan.votePanelSize,
    subteamWorkersPerLead: plan.subteamWorkersPerLead,
  });

  const roundOneSubtasks = enforcedSubtasks.map((subtask) => withRoundOneDirective(subtask));
  const workerBudget: WorkerBudget = {
    remainingWorkerSlots: Math.max(0, plan.capacity.maxTotalWorkers - roundOneSubtasks.length),
  };

  const workerOutputs = await Promise.all(
    roundOneSubtasks.map((subtask) =>
      runWorker(subtask, userMessage, {
        orchestration: plan,
        budget: workerBudget,
        allowSubteamSpawn: true,
      }),
    ),
  );

  const observerFlags = workerOutputs
    .map((worker, index) => ({
      workerId: roundOneSubtasks[index].id,
      role: roundOneSubtasks[index].expertRole || "Generalist",
      flags: detectDangerSignals(worker.output),
    }))
    .filter((row) => row.flags.length > 0);

  const publishIntent = /\b(publish|public|post|upload|release|tweet|linkedin|youtube|press)\b/i.test(userMessage);
  const multiObserverTriggered = observerFlags.length >= 2;
  const publicationTriggered = publishIntent && observerFlags.length >= 1;
  if (multiObserverTriggered || publicationTriggered) {
    const reason = multiObserverTriggered
      ? "Multiple specialists detected potentially dangerous or counterproductive behavior."
      : "Public-publishing intent plus potential legal/professional risk was detected.";
    const flagSummary = observerFlags
      .slice(0, 4)
      .map((row) => `Worker ${row.workerId} (${row.role}) flags: ${row.flags.join(", ")}`)
      .join(" | ");
    logActivity("system", "internal", `SAFETY REVIEW REQUIRED: ${reason}`, {
      observerFlags: observerFlags.length,
      publishIntent,
      flagSummary,
    });
    return [
      "⏸️ SAFETY REVIEW REQUIRED",
      reason,
      `Signals: ${flagSummary || "No detailed signals captured."}`,
      "Execution is paused. Reply with one of:",
      "- `RESUME_APPROVED` to continue with explicit approval",
      "- `TERMINATE_ACTION` to stop and drop this path",
      "- `MODIFY_PLAN` to continue with a safer revised objective",
    ].join("\n");
  }

  const ideaPacks: WorkerIdeaPack[] = [];
  for (let i = 0; i < workerOutputs.length; i++) {
    const role = roundOneSubtasks[i].expertRole || "AI Specialist";
    const parsed = parseWorkerIdeaPack(workerOutputs[i].output, role);
    if (parsed) {
      ideaPacks.push(parsed);
      continue;
    }
    const recovered = await recoverIdeaPackWithExtractor(role, workerOutputs[i].output);
    ideaPacks.push(recovered);
  }

  const optionPool = buildOptionPool(ideaPacks);
  if (optionPool.length === 0) {
    return "I couldn't generate a collaborative option set from the specialists. Please retry with a more specific objective.";
  }

  const votingPanel = enforcedSubtasks.slice(0, clamp(plan.votePanelSize, BASE_CONSENSUS_MIN_WORKERS, enforcedSubtasks.length));
  // Run reviews sequentially
  const roundTwoReviews: StressTestReview[] = [];
  for (const subtask of votingPanel) {
     console.log(`  🕵️ Running stress-test review for: ${subtask.expertRole}…`);
     const review = await runStressTestRound(subtask, userMessage, optionPool);
     roundTwoReviews.push(review);
     await new Promise(r => setTimeout(r, 300));
  }

  const topTen = await buildTopTenOptions(userMessage, optionPool, roundTwoReviews);
  const approveVotes = roundTwoReviews.filter((vote) => vote.vote === "approve").length;
  const requiredApprovals = clamp(plan.voteApprovalThreshold, BASE_VOTE_APPROVAL_MIN, votingPanel.length);
  const consensusPassed = approveVotes >= requiredApprovals;

  if (!consensusPassed) {
    const reasons = roundTwoReviews
      .filter((vote) => vote.vote === "reject")
      .map((vote) => `${vote.role}: ${vote.reasoning}`)
      .slice(0, 5)
      .join(" | ");
    return [
      "⏸️ CONSENSUS REVIEW REQUIRED",
      `Approval threshold not met (${approveVotes}/${votingPanel.length}; need ${requiredApprovals}).`,
      `Top blockers: ${reasons || "No blocker details available."}`,
      "Reply with one of:",
      "- `RESUME_APPROVED` to accept current draft anyway",
      "- `MODIFY_PLAN` to request another improvement cycle",
      "- `TERMINATE_ACTION` to stop",
    ].join("\n");
  }

  const voteSummary = roundTwoReviews
    .map((vote) => `${vote.role}: ${vote.vote.toUpperCase()} (${vote.reasoning})`)
    .join("\n");

  const draft = [
    "# Collaborative Delivery",
    `Complexity tier: ${plan.complexity.tier} (score ${plan.complexity.score}/100).`,
    `Execution mode: ${plan.capacity.mode} (cloud available: ${plan.capacity.hasCloud ? "yes" : "no"}).`,
    `Consensus gate: ${approveVotes}/${votingPanel.length} approve votes (threshold ${requiredApprovals}).`,
    `Recommended top choice: Option ${topTen.recommendedOptionId}.`,
    "",
    "## Voting Summary",
    voteSummary,
    "",
    "## Top 10 Options",
    formatTopOptions(topTen),
  ].join("\n");

  let mainApproval = await mainAgentApprovalAndPolish(userMessage, draft, roundTwoReviews, topTen);
  if (!mainApproval.approved) {
    const retryDraft = `${draft}\n\nMain-agent revision request:\n${mainApproval.improvementsApplied.join("\n")}`;
    mainApproval = await mainAgentApprovalAndPolish(userMessage, retryDraft, roundTwoReviews, topTen);
  }

  if (!mainApproval.approved) {
    return [
      "⏸️ MAIN AGENT REVIEW REQUIRED",
      "Final quality gate did not approve this delivery yet.",
      "Reply with one of:",
      "- `RESUME_APPROVED` to accept current result",
      "- `MODIFY_PLAN` to trigger another optimization pass",
      "- `TERMINATE_ACTION` to cancel",
    ].join("\n");
  }

  logActivity("system", "internal", `Collective consensus flow complete (${approveVotes}/${votingPanel.length} approvals)`, {
    approvals: approveVotes,
    votingPanel: votingPanel.length,
    requiredApprovals,
    recommendedOptionId: topTen.recommendedOptionId,
    qualityScore: mainApproval.qualityScore,
  });

  return mainApproval.polishedResponse;
}

// ── Model Validation ─────────────────────────────────────────────

/**
 * Check if a model is usable given current API keys.
 * Free models are always usable; premium ones require configured keys.
 */
function isModelUsable(modelId: string): boolean {
  const settings = getSettings();

  // Free Groq models — always available
  const groqFree = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "llama-3.1-70b-versatile"];
  if (groqFree.includes(modelId)) return true;

  // OpenRouter models (free tier) — need openRouter key
  if (modelId.includes("/") && modelId.endsWith(":free")) return !!settings.apiKeys?.openRouter;

  // OpenRouter models (non-free) — need openRouter key
  if (modelId.startsWith("meta-llama/") || modelId.startsWith("google/") || modelId.startsWith("deepseek/") ||
      modelId.startsWith("qwen/") || modelId.startsWith("mistralai/") || modelId.startsWith("cohere/") ||
      modelId.startsWith("microsoft/")) return !!settings.apiKeys?.openRouter;

  // Anthropic models
  if (modelId.startsWith("anthropic/")) return !!(settings.apiKeys?.openRouter || settings.apiKeys?.anthropic);

  // OpenAI models
  if (modelId.startsWith("openai/")) return !!(settings.apiKeys?.openai || settings.apiKeys?.openRouter);

  // Perplexity models
  if (modelId.startsWith("perplexity/")) return !!settings.apiKeys?.perplexity;

  return true; // Default: try it
}

/**
 * Validate and fallback model selection.
 */
function resolveModel(requestedModel?: string): string {
  if (requestedModel && isModelUsable(requestedModel)) {
    return requestedModel;
  }
  // Default fallback (Fast/Free)
  return "llama-3.1-8b-instant";
}

// ── Coordinator ──────────────────────────────────────────────────

/**
 * Ask the Coordinator to analyze a user message, assign expert roles and models.
 */
export async function analyzeTask(userMessage: string): Promise<CoordinatorDecision> {
  console.log("  🧠 Coordinator analyzing task…");
  const specialistHints = suggestEliteMembersForMessage(userMessage, 3);

  const response = await chat({
    systemPrompt: getCoordinatorPrompt(),
    messages: [
      { role: "user", content: userMessage },
    ],
    maxTokens: 1024,
    model: "auto",
  });

  const text = response.choices[0]?.message?.content ?? "";

  try {
    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const decision = JSON.parse(jsonStr) as CoordinatorDecision;

    console.log(`  🧠 Decision: ${decision.mode} mode — ${decision.reasoning}`);

    if (decision.mode === "solo" && specialistHints.length > 0) {
      const forcedSubtasks: Subtask[] = specialistHints.map((member, index) => ({
        id: index + 1,
        title: `${member.name} specialist assist`,
        prompt:
          `Use the ${member.name} persona to support this request with elite depth. ` +
          `Build actionable guidance, score priorities, and include a short implementation plan.`,
        expertRole: member.name,
        model: "auto",
      }));
      return enforceCollaborationPolicy({
        mode: "multi",
        reasoning: `Specialist intent predicted from user message. Spawned ${forcedSubtasks.length} elite agent(s) automatically.`,
        subtasks: forcedSubtasks,
      }, userMessage, buildOrchestrationPlan(userMessage, forcedSubtasks.length));
    }
    
    // For normal multi mode
    if (decision.mode === "multi") {
      if (specialistHints.length > 0) {
        decision.subtasks = decision.subtasks.map((subtask, index) => {
          if (subtask.expertRole && subtask.expertRole.trim()) return subtask;
          const specialist = specialistHints[index % specialistHints.length];
          return {
            ...subtask,
            expertRole: specialist.name,
          };
        });
      }
      for (const s of decision.subtasks) {
        const model = resolveModel(s.model);
        s.model = model;
        console.log(`  📋 Subtask ${s.id}: "${s.title}" → 🎭 ${s.expertRole || "Generalist"} → 🤖 ${model}`);
      }
    }

    // For parallel-swarm mode (run the same prompt against multiple top-tier models)
    if (decision.mode === "parallel-swarm") {
      console.log(`  🌪️  Parallel Swarm Initiated! Sending to multiple models simultaneously...`);
      const defaultSwarm = [
        "anthropic/claude-3.5-sonnet",         // Cline / Claude
        "moonshotai/kimi-k2",                  // Kimi
        "glm-5",                               // Zhipu GLM-5
        "deepseek/deepseek-r1:free",           // Reasoning
        "llama-3.3-70b-versatile"              // Local/Fast Groq fallback
      ];
      
      // Override subtasks to just be exact clones of the user's prompt but targeting different models
      decision.subtasks = defaultSwarm.map((model, idx) => ({
        id: idx + 1,
        title: `Swarm Executor: ${model}`,
        prompt: userMessage,
        expertRole: "AI Specialist",
        model: resolveModel(model)
      }));
    }

    const policyDecision = enforceCollaborationPolicy(
      decision,
      userMessage,
      buildOrchestrationPlan(userMessage, decision.subtasks.length),
    );
    logActivity("system", "internal", `Coordinator: ${policyDecision.mode} mode — ${policyDecision.reasoning}`, {
      subtaskCount: policyDecision.subtasks.length,
      collaborationRequired: collaborationRequired(userMessage),
    });

    return policyDecision;
  } catch {
    console.log("  🧠 Coordinator defaulted to solo mode (parse failed)");
    if (specialistHints.length > 0) {
      const subtasks: Subtask[] = specialistHints.map((member, index) => ({
        id: index + 1,
        title: `${member.name} fallback assist`,
        prompt: `Respond as ${member.name} with high-depth practical guidance and execution steps.`,
        expertRole: member.name,
        model: "auto",
      }));
      return enforceCollaborationPolicy({
        mode: "multi",
        reasoning: "Coordinator parse failed, but specialist intent was detected. Spawned elite fallback team.",
        subtasks,
      }, userMessage, buildOrchestrationPlan(userMessage, subtasks.length));
    }
    const fallbackDecision: CoordinatorDecision = { mode: "solo", reasoning: "Could not parse decision, using solo mode", subtasks: [] };
    return enforceCollaborationPolicy(fallbackDecision, userMessage, buildOrchestrationPlan(userMessage, 0));
  }
}

const SUBTEAM_ROLE_SETS: Array<{ pattern: RegExp; roles: string[] }> = [
  {
    pattern: /\b(architecture|system|backend|platform|infrastructure)\b/i,
    roles: [
      "Full-Stack Builder Genius",
      "Research and Database Chief",
      "Tech Support Commander",
      "Prompt Engineering Guru",
    ],
  },
  {
    pattern: /\b(ux|ui|design|brand|creative)\b/i,
    roles: [
      "UX Product Design Director",
      "Brand Persona Clone",
      "Marketing and Growth Genius",
      "Full-Stack Builder Genius",
    ],
  },
  {
    pattern: /\b(business|operations|revenue|sales|marketing|growth)\b/i,
    roles: [
      "Business Operations Commander",
      "Finance CFO Strategist",
      "Sales Closing Strategist",
      "Marketing and Growth Genius",
      "Revenue Ops Operator",
    ],
  },
  {
    pattern: /\b(legal|rights|advocacy|identity theft|compliance)\b/i,
    roles: [
      "Legal Knowledge Strategist",
      "Rights Advocacy Specialist",
      "Victim Support Advocate",
      "Research and Database Chief",
    ],
  },
  {
    pattern: /\b(content|writing|memoir|social|course|ebook|copy)\b/i,
    roles: [
      "Writing Coach Pro",
      "Memoir Biographer",
      "Brand Persona Clone",
      "Marketing and Growth Genius",
      "Prompt Engineering Guru",
    ],
  },
];

function chooseSubteamModel(plan: OrchestrationPlan, parentModel: string): string {
  if (plan.capacity.mode === "cloud-first" && isModelUsable("deepseek/deepseek-chat-v3-0324:free")) {
    return "deepseek/deepseek-chat-v3-0324:free";
  }
  if (plan.capacity.mode !== "local-safe" && isModelUsable("llama-3.3-70b-versatile")) {
    return "llama-3.3-70b-versatile";
  }
  return resolveModel(parentModel);
}

function selectSupportRoles(
  parentRole: string,
  userMessage: string,
  subtask: Subtask,
  count: number,
): string[] {
  const wanted = Math.max(0, count);
  if (wanted === 0) return [];

  const parentKey = normalizeToken(parentRole);
  const selected: string[] = [];
  const seen = new Set<string>([parentKey]);

  const inferred = [
    ...suggestEliteMembersForMessage(`${userMessage}\n${subtask.prompt}\n${subtask.title}`, wanted * 2),
    ...getAlwaysOnEliteAgents(),
  ].map((member) => member.name);

  for (const roleName of inferred) {
    const key = normalizeToken(roleName);
    if (!key || seen.has(key)) continue;
    selected.push(roleName);
    seen.add(key);
    if (selected.length >= wanted) return selected;
  }

  const roleSetMatch = SUBTEAM_ROLE_SETS.find((entry) =>
    entry.pattern.test(`${parentRole} ${subtask.title} ${subtask.prompt}`),
  );
  if (roleSetMatch) {
    for (const roleName of roleSetMatch.roles) {
      const canonical = findEliteAgentMemberByRole(roleName)?.name ?? roleName;
      const key = normalizeToken(canonical);
      if (!key || seen.has(key)) continue;
      selected.push(canonical);
      seen.add(key);
      if (selected.length >= wanted) return selected;
    }
  }

  const fallback = getDefaultCollaborativeRoleNames();
  for (const roleName of fallback) {
    const canonical = findEliteAgentMemberByRole(roleName)?.name ?? roleName;
    const key = normalizeToken(canonical);
    if (!key || seen.has(key)) continue;
    selected.push(canonical);
    seen.add(key);
    if (selected.length >= wanted) break;
  }

  return selected.slice(0, wanted);
}

function shouldSpawnSubteam(context: WorkerExecutionContext, subtask: Subtask, request: string): boolean {
  return false; // Force disabled to prevent TPM/RPD exhaustion on free Groq tier
  if (context.orchestration.subteamWorkersPerLead <= 0) return false;
  if (context.budget.remainingWorkerSlots <= 0) return false;
  if (context.orchestration.complexity.urgency) return true;
  if (context.orchestration.complexity.tier === "enterprise" || context.orchestration.complexity.tier === "large") return true;
  const complexityHint = `${subtask.title} ${subtask.prompt} ${request}`;
  return /\b(integration|architecture|migrate|scal(e|ing)|automation|department|system)\b/i.test(complexityHint);
}

async function runSubteamSupport(
  parentSubtask: Subtask,
  parentOutput: string,
  originalRequest: string,
  context: WorkerExecutionContext,
): Promise<string> {
  const parentRole = parentSubtask.expertRole || "AI Specialist";
  const allowedWorkers = Math.min(
    context.orchestration.subteamWorkersPerLead,
    context.orchestration.capacity.maxSubteamWorkersPerLead,
    context.budget.remainingWorkerSlots,
  );
  if (allowedWorkers <= 0) return parentOutput;

  const supportRoles = selectSupportRoles(parentRole, originalRequest, parentSubtask, allowedWorkers);
  if (supportRoles.length === 0) return parentOutput;

  context.budget.remainingWorkerSlots = Math.max(0, context.budget.remainingWorkerSlots - supportRoles.length);

  const helperModel = chooseSubteamModel(context.orchestration, parentSubtask.model || "llama-3.1-8b-instant");
  logActivity("system", "internal", `Subteam spawned for ${parentRole}`, {
    parentRole,
    helperCount: supportRoles.length,
    helperModel,
  });

  const helperOutputs = await Promise.all(
    supportRoles.map(async (roleName, index) => {
      const rolePrompt = buildEliteRolePrompt(roleName);
      const response = await chat({
        systemPrompt: `${getWorkerPrompt()}

## Specialist Subteam Role
You are **${roleName}** supporting ${parentRole}.
${rolePrompt}
Focus only on improvements, blind spots, risk handling, and accelerated execution.`,
        messages: [
          {
            role: "user",
            content:
              `Original request:\n${originalRequest}\n\n` +
              `Parent subtask:\n${parentSubtask.title}\n${parentSubtask.prompt}\n\n` +
              `Parent output draft:\n${parentOutput}\n\n` +
              "Deliver a concise specialist patch with:\n" +
              "- top improvements\n- hidden risks\n- execution accelerators\n- handoff notes",
          },
        ],
        maxTokens: 1400,
        model: helperModel,
      });
      const content = response.choices[0]?.message?.content?.trim() || "";
      return `### ${index + 1}. ${roleName}\n${content || "No helper output."}`;
    }),
  );

  const merge = await chat({
    systemPrompt:
      "You are a synthesis editor. Merge a parent specialist output with subteam helper patches into one stronger final output. " +
      "Keep the parent voice but integrate concrete upgrades and risk controls.",
    messages: [
      {
        role: "user",
        content:
          `Parent role: ${parentRole}\n` +
          `Original request:\n${originalRequest}\n\n` +
          `Parent output:\n${parentOutput}\n\n` +
          `Subteam patches:\n${helperOutputs.join("\n\n")}\n\n` +
          "Return a single polished upgraded output.",
      },
    ],
    maxTokens: 2200,
    model: helperModel,
  });

  const merged = merge.choices[0]?.message?.content?.trim();
  return merged || parentOutput;
}

// ── Worker ───────────────────────────────────────────────────────

/**
 * Run a worker agent on a specific subtask using its assigned expert role and model.
 */
async function runWorker(
  subtask: Subtask,
  originalRequest: string,
  context?: WorkerExecutionContext,
): Promise<{ output: string; modelUsed: string }> {
  const model = subtask.model || "llama-3.1-8b-instant";
  const role = subtask.expertRole || "AI Specialist";
  const eliteRolePrompt = buildEliteRolePrompt(role);

  console.log(`  👷 Worker ${subtask.id} starting: "${subtask.title}" as ${role} on ${model}`);

  logActivity("system", "internal", `Worker ${subtask.id}: ${role} → ${model} → ${subtask.title}`);

  // Build expert system prompt
  const expertPrompt = `${getWorkerPrompt()}

## Your Expert Role
You are a **${role}**. You bring deep, specialized expertise in this domain.
Approach this task as a world-class ${role} would — with precision, depth, and authoritative knowledge.
${eliteRolePrompt ? `\n\n## Elite Persona Playbook\n${eliteRolePrompt}` : ""}`;

  const response = await chat({
    systemPrompt: expertPrompt,
    messages: [
      {
        role: "user",
        content: `## Original User Request\n${originalRequest}\n\n## Your Assigned Subtask\n**${subtask.title}**\n\n${subtask.prompt}`,
      },
    ],
    maxTokens: 2048,
    model,
  });

  let output = response.choices[0]?.message?.content ?? "(no output)";

  if (context && shouldSpawnSubteam(context, subtask, originalRequest)) {
    console.log(`  🧩 Worker ${subtask.id} spawning specialist subteam…`);
    output = await runSubteamSupport(subtask, output, originalRequest, context);
  }

  console.log(`  👷 Worker ${subtask.id} (${role}) done (${output.length} chars)`);
  recordEliteAgentRun(role);
  recordEliteAgentLearning(role, buildLearningNotes(role, model, subtask, output));
  await addMemory(
    `Elite worker "${role}" handled "${subtask.title}" using model "${model}". ` +
      `Output summary: ${output.slice(0, 220).replace(/\s+/g, " ")}`,
    "solutions",
  ).catch((error) => logWarning("multi-agent", `Failed to store worker memory: ${errorMessage(error)}`));

  logActivity("system", "internal", `Worker ${subtask.id} complete: ${subtask.title} (${output.length} chars, model: ${model})`);

  return { output, modelUsed: model };
}

// ── Reviewer ─────────────────────────────────────────────────────

async function reviewWork(subtask: Subtask, workerOutput: string): Promise<ReviewResult> {
  console.log(`  🔍 Reviewing Worker ${subtask.id}'s output…`);

  const response = await chat({
    systemPrompt: getReviewerPrompt(),
    messages: [
      {
        role: "user",
        content: `## Subtask\n**${subtask.title}** (Expert: ${subtask.expertRole || "Generalist"})\n${subtask.prompt}\n\n## Worker Output\n${workerOutput}\n\nReview this output for accuracy, completeness, expertise quality.`,
      },
    ],
    maxTokens: 1024,
    model: "auto",
  });

  const text = response.choices[0]?.message?.content ?? "";

  try {
    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const review = JSON.parse(jsonStr) as ReviewResult;

    const statusEmoji = review.approved ? "✅" : "⚠️";
    console.log(`  🔍 Review ${subtask.id}: ${statusEmoji} Score ${review.score}/10 — ${review.feedback.slice(0, 80)}`);

    logActivity("system", "internal", `Review for Worker ${subtask.id}: ${review.score}/10 — ${review.feedback}`, {
      approved: review.approved,
      score: review.score,
    });

    return review;
  } catch {
    console.log(`  🔍 Review ${subtask.id}: ✅ (parse failed, auto-approved)`);
    return { approved: true, score: 7, feedback: "Auto-approved (review parse failed)", improvements: "" };
  }
}

// ── Revision ─────────────────────────────────────────────────────

async function reviseWork(subtask: Subtask, originalOutput: string, review: ReviewResult): Promise<string> {
  console.log(`  🔄 Revising Worker ${subtask.id}'s output based on feedback…`);

  const role = subtask.expertRole || "AI Specialist";
  const expertPrompt = `${getWorkerPrompt()}\n\n## Your Expert Role\nYou are a **${role}**.`;

  const response = await chat({
    systemPrompt: expertPrompt,
    messages: [
      {
        role: "user",
        content: `Your previous work on this subtask needs improvement.\n\n## Subtask\n**${subtask.title}**: ${subtask.prompt}\n\n## Your Previous Output\n${originalOutput}\n\n## Reviewer Feedback\n${review.feedback}\n\n## Suggested Improvements\n${review.improvements}\n\nPlease revise your output to address this feedback.`,
      },
    ],
    maxTokens: 2048,
  });

  const revised = response.choices[0]?.message?.content ?? originalOutput;
  console.log(`  🔄 Revision for Worker ${subtask.id} done (${revised.length} chars)`);

  logActivity("system", "internal", `Worker ${subtask.id} revised output (${revised.length} chars)`);

  return revised;
}

// ── Synthesizer ──────────────────────────────────────────────────

async function synthesize(originalRequest: string, results: WorkerResult[]): Promise<string> {
  console.log("  ✨ Synthesizer merging results…");

  const workerSummaries = results.map((r) => {
    const output = r.revisedOutput ?? r.output;
    return `### Subtask: ${r.subtask.title}\n**Expert: ${r.subtask.expertRole || "Generalist"}** | Model: ${r.modelUsed} | Review Score: ${r.review.score}/10\n\n${output}`;
  }).join("\n\n---\n\n");

  const response = await chat({
    systemPrompt: getSynthesizerPrompt(),
    messages: [
      {
        role: "user",
        content: `## Original User Request\n${originalRequest}\n\n## Worker Results\n\n${workerSummaries}\n\nSynthesize these into one polished, cohesive response to the user.`,
      },
    ],
    maxTokens: 4096,
    model: "auto",
  });

  const final = response.choices[0]?.message?.content ?? "(synthesis failed)";
  console.log(`  ✨ Synthesis complete (${final.length} chars)`);

  logActivity("system", "internal", `Synthesizer produced final response (${final.length} chars)`);

  return final;
}

// ── Full Multi-Agent Pipeline ────────────────────────────────────

/**
 * Run the full multi-agent pipeline:
 * Coordinator → Workers (parallel, expert-routed) → Reviewer → (Revision) → Synthesizer
 */
export async function runMultiAgent(userMessage: string, precomputedDecision?: CoordinatorDecision): Promise<string> {
  const pressure = getRouterPressure();
  if (pressure.rateLimitEmergency) {
    const waitSeconds = Math.max(15, Math.ceil(pressure.suggestedPauseMs / 1000));
    logActivity("system", "internal", "Multi-agent pipeline skipped due router pressure.", {
      reason: pressure.reason,
      cooldownModels: pressure.cooldownModels,
      waitSeconds,
    });
    return `⚠️ Multi-agent swarm paused while rate limits recover. Retry in ~${waitSeconds}s.`;
  }

  console.log("\n  🤖 Multi-Agent Expert Pipeline Starting…");
  logActivity("system", "internal", "Multi-agent expert pipeline started");

  // Step 1: Coordinator breaks down task, assigns roles and models
  const analyzedDecision = precomputedDecision ?? await analyzeTask(userMessage);
  const orchestrationPlan = buildOrchestrationPlan(userMessage, analyzedDecision.subtasks.length);
  const decision = enforceCollaborationPolicy(analyzedDecision, userMessage, orchestrationPlan);

  logActivity("system", "internal", "Orchestration plan resolved", {
    complexityTier: orchestrationPlan.complexity.tier,
    complexityScore: orchestrationPlan.complexity.score,
    executionMode: orchestrationPlan.capacity.mode,
    topLevelWorkerTarget: orchestrationPlan.topLevelWorkerTarget,
    maxTopLevelWorkers: orchestrationPlan.capacity.maxTopLevelWorkers,
    subteamWorkersPerLead: orchestrationPlan.subteamWorkersPerLead,
  });

  if (collaborationRequired(userMessage)) {
    const collaborationDecision =
      decision.mode === "solo" || decision.subtasks.length === 0
        ? enforceCollaborationPolicy(
            { mode: "multi", reasoning: "Forced collaboration mode from policy.", subtasks: [] },
            userMessage,
            orchestrationPlan,
          )
        : decision;
    return runCollectiveConsensusFlow(userMessage, collaborationDecision, orchestrationPlan);
  }

  if (decision.mode === "solo" || decision.subtasks.length === 0) {
    return "";
  }

  // Step 2: Run expert workers in parallel (each with their assigned model)
  console.log(`\n  👷 Running ${decision.subtasks.length} logic instances in parallel…`);
  const workerBudget: WorkerBudget = {
    remainingWorkerSlots: Math.max(0, orchestrationPlan.capacity.maxTotalWorkers - decision.subtasks.length),
  };
  // Run workers sequentially to avoid hammering the API
  const workerOutputs: Array<{ output: string; modelUsed: string }> = [];
  for (const subtask of decision.subtasks) {
    console.log(`  👷 Running worker for subtask: ${subtask.title}…`);
    const output = await runWorker(subtask, userMessage, {
      orchestration: orchestrationPlan,
      budget: workerBudget,
      allowSubteamSpawn: orchestrationPlan.subteamWorkersPerLead > 0,
    });
    workerOutputs.push(output);
    // Tiny delay between workers to let the TPM bucket breathe
    await new Promise(r => setTimeout(r, 500));
  }

  const observerFlags = workerOutputs
    .map((worker, index) => ({
      workerId: decision.subtasks[index].id,
      role: decision.subtasks[index].expertRole || "Generalist",
      flags: detectDangerSignals(worker.output),
    }))
    .filter((row) => row.flags.length > 0);

  const publishIntent = /\b(publish|public|post|upload|release|tweet|linkedin|youtube|press)\b/i.test(userMessage);
  const multiObserverTriggered = observerFlags.length >= 2;
  const publicationTriggered = publishIntent && observerFlags.length >= 1;

  if (multiObserverTriggered || publicationTriggered) {
    const reason = multiObserverTriggered
      ? "Multiple specialists detected potentially dangerous or counterproductive behavior."
      : "Public-publishing intent plus potential legal/professional risk was detected.";
    const flagSummary = observerFlags
      .slice(0, 4)
      .map((row) => `Worker ${row.workerId} (${row.role}) flags: ${row.flags.join(", ")}`)
      .join(" | ");
    logActivity("system", "internal", `SAFETY REVIEW REQUIRED: ${reason}`, {
      observerFlags: observerFlags.length,
      publishIntent,
      flagSummary,
    });
    return [
      "⏸️ SAFETY REVIEW REQUIRED",
      reason,
      `Signals: ${flagSummary || "No detailed signals captured."}`,
      "Execution is paused. Reply with one of:",
      "- `RESUME_APPROVED` to continue with explicit approval",
      "- `TERMINATE_ACTION` to stop and drop this path",
      "- `MODIFY_PLAN` to continue with a safer revised objective",
    ].join("\n");
  }

  // If we are in parallel-swarm mode, we just want to extract the best ideas and synthesize immediately without revisions
  if (decision.mode === "parallel-swarm") {
      console.log(`\n  ✨ Synthesizing Parallel Swarm results…`);
      const swarmDraft = await synthesize(userMessage, workerOutputs.map((wo, i) => ({
        subtask: decision.subtasks[i],
        output: wo.output,
        modelUsed: wo.modelUsed,
        review: { approved: true, score: 10, feedback: "Swarm logic", improvements: "" }
      })));
      const polished = await polishWithMainAgent(userMessage, swarmDraft);
      return polished;
  }

  // Step 3: Review each worker's output
  console.log(`\n  🔍 Reviewing ${decision.subtasks.length} outputs…`);
  const results: WorkerResult[] = [];

  for (let i = 0; i < decision.subtasks.length; i++) {
    const subtask = decision.subtasks[i];
    const { output, modelUsed } = workerOutputs[i];
    const review = await reviewWork(subtask, output);

    const result: WorkerResult = { subtask, output, review, modelUsed };

    // If score is low, request a revision
    if (!review.approved || review.score < 6) {
      result.revisedOutput = await reviseWork(subtask, output, review);
    }

    results.push(result);
  }

  // Step 4: Synthesize
  console.log("\n  ✨ Synthesizing final response…");
  const synthesis = await synthesize(userMessage, results);
  const finalResponse = await polishWithMainAgent(userMessage, synthesis);

  // Log summary
  const avgScore = results.reduce((sum, r) => sum + r.review.score, 0) / results.length;
  const revisions = results.filter((r) => r.revisedOutput).length;
  const modelsUsed = [...new Set(results.map((r) => r.modelUsed))];
  console.log(`\n  📊 Pipeline complete: ${decision.subtasks.length} subtasks, avg score ${avgScore.toFixed(1)}/10, ${revisions} revision(s), models: ${modelsUsed.join(", ")}`);

  logActivity("system", "internal",
    `Pipeline complete: ${decision.subtasks.length} subtasks, avg ${avgScore.toFixed(1)}/10, ${revisions} revision(s), models: ${modelsUsed.join(", ")}`,
    { subtaskCount: decision.subtasks.length, avgScore, revisions, modelsUsed },
  );

  return finalResponse;
}
