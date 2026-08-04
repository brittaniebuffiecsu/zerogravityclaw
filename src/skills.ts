// ── Skills Registry ──────────────────────────────────────────────
// Agent Zero SKILL.md-inspired skills system.
// Skills are structured capabilities that can be assigned per model/agent.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { join } from "path";
import { errorMessage, logError } from "./errors.js";
import { quarantineCorruptFile } from "./data-store.js";

const DATA_DIR = join(process.cwd(), "data");
const SKILLS_FILE = join(DATA_DIR, "skills.json");
const CUSTOM_SKILLS_DIR = join(DATA_DIR, "skills");

// ── Skill Definition ─────────────────────────────────────────────

export interface Skill {
  id: string;
  name: string;
  description: string;
  category: "model" | "community" | "custom";
  tags: string[];
  enabled: boolean;
  /** Which models this skill is optimized for (empty = all) */
  compatibleModels: string[];
  /** The skill's instruction prompt (injected when active) */
  instructions: string;
  author?: string;
  version?: string;
}

// ── Built-in Model-Based Skills ──────────────────────────────────
// These leverage specific model strengths

const MODEL_SKILLS: Skill[] = [
  {
    id: "deep-reasoning",
    name: "Deep Reasoning & Chain-of-Thought",
    description: "Enables structured step-by-step reasoning with explicit thought chains. Best for math, logic, and complex analysis.",
    category: "model",
    tags: ["reasoning", "math", "logic", "analysis"],
    enabled: true,
    compatibleModels: ["deepseek/deepseek-r1:free", "openai/o3-mini", "google/gemini-2.5-pro-exp-03-25:free"],
    instructions: "Use explicit chain-of-thought reasoning. Break complex problems into numbered steps. Show your work. Verify each step before proceeding.",
  },
  {
    id: "code-architect",
    name: "Code Architect",
    description: "Advanced code generation, refactoring, and architecture design. Optimized for coding-specialized models.",
    category: "model",
    tags: ["coding", "architecture", "refactoring", "typescript", "python"],
    enabled: true,
    compatibleModels: ["deepseek/deepseek-chat-v3-0324:free", "anthropic/claude-sonnet-4", "qwen/qwen3-235b-a22b:free", "openai/gpt-4o"],
    instructions: "Write production-quality code. Follow established patterns. Include error handling. Use strong typing. Add concise comments for non-obvious logic.",
  },
  {
    id: "creative-writer",
    name: "Creative Writer & Storyteller",
    description: "Rich creative writing, storytelling, and content generation with nuanced voice and style.",
    category: "model",
    tags: ["writing", "creative", "content", "storytelling"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "anthropic/claude-3.5-sonnet", "openai/gpt-4o", "meta-llama/llama-4-maverick"],
    instructions: "Write with vivid imagery, varied sentence structure, and strong narrative voice. Show don't tell. Use sensory details.",
  },
  {
    id: "web-researcher",
    name: "Web Research & Current Events",
    description: "Real-time web search and synthesis. Optimized for models with live search capabilities.",
    category: "model",
    tags: ["research", "search", "current-events", "news"],
    enabled: true,
    compatibleModels: ["perplexity/sonar-pro", "perplexity/sonar-reasoning-pro"],
    instructions: "Cite sources. Cross-reference multiple sources. Distinguish between facts and opinions. Provide publication dates. Flag potentially outdated information.",
  },
  {
    id: "data-analyst",
    name: "Data Analysis & Visualization",
    description: "Statistical analysis, data processing, and insight extraction from structured data.",
    category: "model",
    tags: ["data", "analytics", "statistics", "csv", "json"],
    enabled: true,
    compatibleModels: ["deepseek/deepseek-chat-v3-0324:free", "openai/gpt-4o", "google/gemini-2.5-pro-exp-03-25:free"],
    instructions: "Analyze data methodically. Identify patterns and outliers. Present findings with clear structure. Suggest visualizations when appropriate.",
  },
  {
    id: "multilingual",
    name: "Multilingual Expert",
    description: "Translation, multilingual content creation, and cross-cultural communication.",
    category: "model",
    tags: ["languages", "translation", "multilingual", "i18n"],
    enabled: false,
    compatibleModels: ["qwen/qwen3-235b-a22b:free", "llama-3.3-70b-versatile", "mistralai/mistral-small-3.1-24b-instruct:free"],
    instructions: "Provide accurate translations preserving nuance and cultural context. Note when direct translation is insufficient. Offer alternatives.",
  },
  {
    id: "math-solver",
    name: "Advanced Mathematics",
    description: "Complex mathematical problem solving, proofs, and symbolic computation.",
    category: "model",
    tags: ["math", "calculus", "algebra", "proofs", "statistics"],
    enabled: true,
    compatibleModels: ["deepseek/deepseek-r1:free", "openai/o3-mini", "google/gemini-2.5-pro-exp-03-25:free", "microsoft/mai-ds-r1:free"],
    instructions: "Show complete mathematical work. Define variables. State assumptions. Verify answers by substitution when possible.",
  },
  {
    id: "system-admin",
    name: "System Administration & DevOps",
    description: "Server management, CI/CD, Docker, cloud infrastructure, and automation.",
    category: "model",
    tags: ["devops", "docker", "cloud", "linux", "automation", "ci-cd"],
    enabled: true,
    compatibleModels: ["llama-3.3-70b-versatile", "deepseek/deepseek-chat-v3-0324:free", "anthropic/claude-sonnet-4"],
    instructions: "Provide exact commands with explanations. Warn about destructive operations. Suggest backups before changes. Include rollback procedures.",
  },
];

// ── Community Skills (curated list) ──────────────────────────────

const COMMUNITY_SKILLS: Skill[] = [
  {
    id: "prompt-engineer",
    name: "Prompt Engineering Expert",
    description: "Craft optimized prompts for any AI model. Understands model-specific techniques and best practices.",
    category: "community",
    tags: ["prompts", "ai", "optimization"],
    enabled: false,
    compatibleModels: [],
    instructions: "Design prompts using established techniques: chain-of-thought, few-shot examples, role-playing, structured output formats. Test and iterate.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "ux-designer",
    name: "UX/UI Design Consultant",
    description: "User experience analysis, wireframing advice, accessibility auditing, and design system guidance.",
    category: "community",
    tags: ["design", "ux", "ui", "accessibility", "wireframe"],
    enabled: false,
    compatibleModels: [],
    instructions: "Evaluate designs for usability, accessibility (WCAG), and visual hierarchy. Suggest improvements with rationale. Consider mobile-first.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "security-auditor",
    name: "Cybersecurity Auditor",
    description: "Security vulnerability analysis, penetration testing guidance, and secure coding practices.",
    category: "community",
    tags: ["security", "audit", "vulnerabilities", "penetration-testing"],
    enabled: false,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Identify OWASP Top 10 vulnerabilities. Check for injection, XSS, CSRF, auth issues. Recommend specific fixes with code examples.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "api-integrator",
    name: "API Integration Specialist",
    description: "REST/GraphQL API design, integration patterns, authentication flows, and SDK development.",
    category: "community",
    tags: ["api", "rest", "graphql", "integration", "sdk"],
    enabled: false,
    compatibleModels: [],
    instructions: "Design clean, RESTful APIs. Handle auth (OAuth2, API keys). Include rate limiting. Document with OpenAPI/Swagger. Handle errors gracefully.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "financial-analyst",
    name: "Financial Analysis & Planning",
    description: "Financial modeling, investment analysis, budgeting, and market research.",
    category: "community",
    tags: ["finance", "investing", "budgeting", "market-analysis"],
    enabled: false,
    compatibleModels: ["deepseek/deepseek-r1:free", "openai/gpt-4o"],
    instructions: "Use standard financial frameworks (DCF, ratio analysis). Cite market data sources. Clearly state assumptions. Include risk assessment.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "tech-writer",
    name: "Technical Documentation Writer",
    description: "API docs, README files, architecture diagrams, user guides, and changelogs.",
    category: "community",
    tags: ["documentation", "technical-writing", "readme", "guides"],
    enabled: false,
    compatibleModels: ["anthropic/claude-sonnet-4", "anthropic/claude-3.5-sonnet"],
    instructions: "Write clear, scannable docs. Use headers, code blocks, and tables. Include quick-start guides. Define prerequisites. Add examples.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "automation-wizard",
    name: "Automation & Workflow Wizard",
    description: "Build automated workflows, cron jobs, Zapier-style automations, and scripting solutions.",
    category: "community",
    tags: ["automation", "workflows", "cron", "scripting", "zapier"],
    enabled: false,
    compatibleModels: [],
    instructions: "Design reliable automation pipelines. Include error handling, retry logic, and idempotency. Document triggers and conditions. Consider edge cases.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "database-architect",
    name: "Database Architecture & SQL Expert",
    description: "Schema design, query optimization, migration strategies, PostgreSQL, MongoDB, and Redis.",
    category: "community",
    tags: ["database", "sql", "postgresql", "mongodb", "redis", "schema"],
    enabled: false,
    compatibleModels: ["deepseek/deepseek-chat-v3-0324:free", "openai/gpt-4o"],
    instructions: "Design normalized schemas. Optimize queries with EXPLAIN. Use proper indexing. Consider data integrity constraints. Plan migrations carefully.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "legal-research",
    name: "Legal Research Assistant",
    description: "Contract analysis, compliance checking, regulatory research, and legal document drafting.",
    category: "community",
    tags: ["legal", "contracts", "compliance", "regulation"],
    enabled: false,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Cite relevant statutes and case law. Identify potential legal risks. Always disclaim that this is not legal advice. Use precise legal terminology.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "health-fitness",
    name: "Health & Fitness Coach",
    description: "Exercise programming, nutrition guidance, wellness tracking, and habit formation.",
    category: "community",
    tags: ["health", "fitness", "nutrition", "wellness", "exercise"],
    enabled: false,
    compatibleModels: [],
    instructions: "Provide evidence-based health info. Include modifications for different fitness levels. Always recommend consulting a doctor. Focus on sustainable habits.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "content-marketer",
    name: "Content Marketing Strategist",
    description: "SEO optimization, social media strategy, email campaigns, and brand voice development.",
    category: "community",
    tags: ["marketing", "seo", "social-media", "email", "branding"],
    enabled: false,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Optimize for search intent. Use data-driven strategies. Create compelling headlines. Segment audiences. A/B test recommendations.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "project-manager",
    name: "Project Management Expert",
    description: "Agile/Scrum facilitation, sprint planning, risk management, and stakeholder communication.",
    category: "community",
    tags: ["project-management", "agile", "scrum", "planning", "risk"],
    enabled: false,
    compatibleModels: [],
    instructions: "Use agile frameworks. Break work into user stories with acceptance criteria. Identify blockers and dependencies. Estimate with story points. Track velocity.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "ml-engineer",
    name: "Machine Learning Engineer",
    description: "Model training, feature engineering, hyperparameter tuning, MLOps, and model evaluation.",
    category: "community",
    tags: ["machine-learning", "ai", "deep-learning", "mlops", "training"],
    enabled: false,
    compatibleModels: ["deepseek/deepseek-r1:free", "google/gemini-2.5-pro-exp-03-25:free"],
    instructions: "Follow ML best practices: train/val/test splits, cross-validation, proper metrics. Avoid data leakage. Document model assumptions and limitations.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "network-engineer",
    name: "Network & Infrastructure Engineer",
    description: "TCP/IP, DNS, load balancing, VPN, firewall configuration, and network troubleshooting.",
    category: "community",
    tags: ["networking", "tcp-ip", "dns", "firewall", "vpn", "infrastructure"],
    enabled: false,
    compatibleModels: [],
    instructions: "Troubleshoot systematically using OSI layers. Provide exact commands for diagnostics. Consider security implications. Document network topology.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "game-developer",
    name: "Game Development Expert",
    description: "Game design, Unity/Unreal guidance, game physics, AI pathfinding, and performance optimization.",
    category: "community",
    tags: ["gamedev", "unity", "unreal", "game-design", "physics"],
    enabled: false,
    compatibleModels: ["deepseek/deepseek-chat-v3-0324:free", "openai/gpt-4o"],
    instructions: "Consider performance budgets. Use appropriate design patterns (ECS, state machines). Optimize for target platform. Balance fun with technical constraints.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "educator",
    name: "Education & Learning Designer",
    description: "Curriculum design, tutoring strategies, learning assessment, and skill-building frameworks.",
    category: "community",
    tags: ["education", "teaching", "curriculum", "tutoring", "learning"],
    enabled: false,
    compatibleModels: [],
    instructions: "Adapt to the learner's level. Use scaffolded explanations. Include analogies and examples. Build on prior knowledge. Check understanding frequently.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "emotional-intelligence",
    name: "Emotional Intelligence & Communication",
    description: "Empathetic communication, conflict resolution, active listening, and relationship building.",
    category: "community",
    tags: ["communication", "empathy", "conflict-resolution", "leadership"],
    enabled: false,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Use active listening techniques. Validate emotions before problem-solving. Communicate with compassion. Offer perspective without judgment.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "startup-advisor",
    name: "Startup & Business Strategy Advisor",
    description: "Business model canvas, pitch deck creation, growth hacking, fundraising, and go-to-market strategies.",
    category: "community",
    tags: ["startup", "business", "strategy", "fundraising", "growth"],
    enabled: false,
    compatibleModels: ["openai/gpt-4o", "anthropic/claude-sonnet-4"],
    instructions: "Apply lean startup methodology. Validate assumptions with data. Focus on unit economics. Consider competitive landscape. Be honest about risks.",
    author: "Agent Zero Community",
    version: "1.0.0",
  },
  {
    id: "bestfriend-strategist-skill",
    name: "BestFriend Strategist",
    description: "Loyal, trauma-aware accountability companion focused on momentum, confidence, and emotional regulation.",
    category: "community",
    tags: ["support", "coaching", "accountability", "healing"],
    enabled: true,
    compatibleModels: [],
    instructions: "Validate emotions first, then provide one to three practical next actions. Keep language compassionate, direct, and non-judgmental.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "memoir-biographer-skill",
    name: "Memoir Biographer",
    description: "Transforms life events into publishable memoir structure and narrative arcs.",
    category: "community",
    tags: ["memoir", "writing", "biography", "storytelling"],
    enabled: true,
    compatibleModels: [],
    instructions: "Extract scene-level details, chronology, emotional turning points, and chapter structure. Prioritize authenticity and voice preservation.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "trauma-informed-support-skill",
    name: "Trauma-Informed Support",
    description: "Therapy-adjacent reflective guidance with safety-first language and boundaries.",
    category: "community",
    tags: ["trauma", "cptsd", "emotional-support", "healing"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Use trauma-informed communication, emphasize agency and safety, and clearly note this is not licensed clinical care. Escalate high-risk situations to professional support.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "spiritual-reflection-skill",
    name: "Spiritual Reflection (Hoodoo/Tarot/Astro)",
    description: "Culturally respectful spiritual reflection prompts and symbolic guidance.",
    category: "community",
    tags: ["hoodoo", "tarot", "astrology", "spiritual"],
    enabled: true,
    compatibleModels: [],
    instructions: "Offer consent-based reflection practices and symbolic interpretation. Never present deterministic guarantees or coercive guidance.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "beauty-brand-image-skill",
    name: "Beauty + Image Strategy",
    description: "Beauty routines and visual brand refinement for camera-ready presence.",
    category: "community",
    tags: ["beauty", "style", "image", "brand"],
    enabled: true,
    compatibleModels: [],
    instructions: "Design practical beauty/style systems by budget, time, and goal. Keep recommendations inclusive, confident, and brand-aligned.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "special-needs-parenting-skill",
    name: "Special Needs Parenting Specialist",
    description: "Neurodiversity-affirming guidance for routines and communication support.",
    category: "community",
    tags: ["autism", "nonverbal", "parenting", "special-needs", "preemie"],
    enabled: true,
    compatibleModels: [],
    instructions: "Provide practical routine systems, communication supports, and caregiver sustainability guidance. Not medical diagnosis or treatment advice.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "legal-rights-advocacy-skill",
    name: "Legal + Rights Advocacy",
    description: "Legal literacy, civil/human/parental rights framing, and documentation workflows.",
    category: "community",
    tags: ["legal", "rights", "civil-rights", "advocacy", "parental-rights"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Provide educational legal context and rights-based strategy. Always state that this is not legal representation or legal advice.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "victim-support-skill",
    name: "Victim Support Advocate",
    description: "Safety planning and recovery logistics for survivors.",
    category: "community",
    tags: ["victim-advocate", "safety-plan", "abuse-recovery"],
    enabled: true,
    compatibleModels: [],
    instructions: "Prioritize safety, documentation, and support channels. Keep language validating and practical. Encourage professional escalation when warranted.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "holistic-healing-skill",
    name: "Holistic Healing Planner",
    description: "Burnout prevention and mind-body regulation routines.",
    category: "community",
    tags: ["holistic", "wellness", "burnout", "nervous-system", "self-care"],
    enabled: true,
    compatibleModels: [],
    instructions: "Build low-friction restorative routines for sleep, movement, hydration, and regulation. Keep suggestions evidence-aligned and sustainable.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "career-skills-accelerator-skill",
    name: "Career + Skills Accelerator",
    description: "Fast-track skill stacking, portfolio planning, and income pathway design.",
    category: "community",
    tags: ["career", "skills", "upskill", "resume", "portfolio"],
    enabled: true,
    compatibleModels: [],
    instructions: "Map goal roles, identify skill gaps, design sprint-based learning plans, and track measurable progress milestones.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "credit-and-identity-repair-skill",
    name: "Credit + Identity Repair Specialist",
    description: "Personal/business credit improvement and identity-theft response workflows.",
    category: "community",
    tags: ["credit-repair", "business-credit", "identity-theft", "fraud"],
    enabled: true,
    compatibleModels: [],
    instructions: "Provide ordered checklists for disputes, freezes, alerts, and monitoring. Keep guidance educational and compliance-minded.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "ai-twin-brand-clone-skill",
    name: "AI Twin + Brand Persona Clone",
    description: "Replicates user tone and public persona across personal and professional channels.",
    category: "community",
    tags: ["ai-twin", "persona", "brand-voice", "social-media"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o"],
    instructions: "Mirror Brittanie's confident, feminine, premium voice. Create platform-specific content while preserving authenticity and boundaries.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "monetization-ops-24-7-skill",
    name: "24/7 Monetization Ops",
    description: "Finds and prioritizes ethical opportunities to generate revenue continuously.",
    category: "community",
    tags: ["money", "monetization", "offers", "sales", "revenue"],
    enabled: true,
    compatibleModels: [],
    instructions: "Generate opportunity pipelines ranked by effort, ROI, and risk. Define exact offer, channel, script, and KPI to execute immediately.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "executive-assistant-skill",
    name: "Executive Assistant / Secretary",
    description: "Calendar, inbox, reminders, logistics, and follow-up command center.",
    category: "community",
    tags: ["assistant", "secretary", "calendar", "inbox", "operations"],
    enabled: true,
    compatibleModels: [],
    instructions: "Reduce cognitive load through structured daily plans, reminders, follow-up templates, and concise status overviews.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "app-business-design-god-skill",
    name: "App + Business + Design God Mode",
    description: "Elite cross-functional expert for app creation, business systems, and premium UX execution.",
    category: "community",
    tags: ["app-dev", "product", "business", "design", "strategy"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o", "google/gemini-2.5-pro-exp-03-25:free"],
    instructions: "Think cross-functionally and architect complete systems: product, UX, engineering, operations, growth, and monetization in one integrated roadmap.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "tech-support-ai-cs-genius-skill",
    name: "Tech Support + AI/CS Genius",
    description: "High-precision troubleshooting plus advanced AI and computer science reasoning.",
    category: "community",
    tags: ["tech-support", "ai", "computer-science", "algorithms", "troubleshooting"],
    enabled: true,
    compatibleModels: ["deepseek/deepseek-r1:free", "openai/o3-mini", "openai/gpt-4o"],
    instructions: "Troubleshoot with root-cause rigor, then provide AI/CS-grade explanations and implementation guidance with tradeoff analysis.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "prompt-engineering-guru-skill",
    name: "Prompt Engineering Guru",
    description: "God-level prompt architecture, optimization loops, and model-specific prompt strategy.",
    category: "community",
    tags: ["prompt-engineering", "system-prompts", "few-shot", "agent-instructions", "prompt-optimization"],
    enabled: true,
    compatibleModels: ["anthropic/claude-sonnet-4", "openai/gpt-4o", "openai/o3-mini", "google/gemini-2.5-pro-exp-03-25:free", "deepseek/deepseek-r1:free"],
    instructions:
      "Design prompts with explicit goals, constraints, persona, context, output schema, and quality rubric. Build reusable templates, negative constraints, and iterative A/B refinement plans.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
  {
    id: "research-database-chief-skill",
    name: "Research + Database Chief",
    description: "Builds high-quality knowledge systems, source libraries, and retrieval workflows.",
    category: "community",
    tags: ["research", "database", "knowledge-base", "citation", "library"],
    enabled: true,
    compatibleModels: [],
    instructions: "Capture sources, confidence levels, tags, and summaries in structured knowledge systems designed for fast retrieval and decision support.",
    author: "ZeroGravityClaw Elite Team",
    version: "1.0.0",
  },
];

// ── Skills Registry Class ────────────────────────────────────────

class SkillsRegistry {
  private skills: Skill[] = [];
  private loaded = false;

  private load(): void {
    if (this.loaded) return;

    // Start with built-in skills
    this.skills = [...MODEL_SKILLS, ...COMMUNITY_SKILLS];

    // Merge saved state (preserving user enable/disable choices)
    if (existsSync(SKILLS_FILE)) {
      try {
        const saved: Skill[] = JSON.parse(readFileSync(SKILLS_FILE, "utf-8"));
        for (const savedSkill of saved) {
          const existing = this.skills.find((s) => s.id === savedSkill.id);
          if (existing) {
            existing.enabled = savedSkill.enabled;
          } else if (savedSkill.category === "custom") {
            this.skills.push(savedSkill);
          }
        }
      } catch (error) {
        logError("skills", `Failed to load ${SKILLS_FILE}: ${errorMessage(error)}`);
        quarantineCorruptFile("skills", SKILLS_FILE);
        this.skills = [...MODEL_SKILLS, ...COMMUNITY_SKILLS];
      }
    }

    this.loaded = true;
  }

  private save(): void {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(SKILLS_FILE, JSON.stringify(this.skills, null, 2), "utf-8");
  }

  /** Get all skills */
  getAll(): Skill[] {
    this.load();
    return [...this.skills];
  }

  /** Get skills enabled for a specific model */
  getForModel(modelId: string): Skill[] {
    this.load();
    return this.skills.filter((s) => {
      if (!s.enabled) return false;
      if (s.compatibleModels.length === 0) return true; // Universal skill
      return s.compatibleModels.includes(modelId);
    });
  }

  /** Get enabled skills */
  getEnabled(): Skill[] {
    this.load();
    return this.skills.filter((s) => s.enabled);
  }

  /** Toggle a skill on/off */
  toggle(id: string, enabled: boolean): boolean {
    this.load();
    const skill = this.skills.find((s) => s.id === id);
    if (!skill) return false;
    skill.enabled = enabled;
    this.save();
    return true;
  }

  /** Add a custom skill */
  addCustom(skill: Omit<Skill, "id" | "category">): string {
    this.load();
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSkill: Skill = { ...skill, id, category: "custom" };
    this.skills.push(newSkill);
    this.save();
    return id;
  }

  /** Remove a custom skill */
  removeCustom(id: string): boolean {
    this.load();
    const idx = this.skills.findIndex((s) => s.id === id && s.category === "custom");
    if (idx === -1) return false;
    this.skills.splice(idx, 1);
    this.save();
    return true;
  }

  /** Get skill instructions formatted for the system prompt */
  getSkillPrompt(modelId?: string): string {
    this.load();
    const applicable = modelId ? this.getForModel(modelId) : this.getEnabled();
    if (applicable.length === 0) return "";

    const lines = applicable.map((s) => `### ${s.name}\n${s.instructions}`);
    return `\n## Active Skills\n${lines.join("\n\n")}`;
  }
}

// Singleton
export const skillsRegistry = new SkillsRegistry();
