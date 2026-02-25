import { chat } from "./llm.js";
import { findEliteAgentMemberByRole, buildEliteRolePrompt } from "./elite-agent-team.js";
import { logActivity } from "./dashboard/activity-log.js";

interface DeliberationTurn {
  role: string;
  content: string;
  type: "brainstorm" | "critique" | "synthesis";
}

export interface DeliberationSession {
  id: string;
  context: string;
  turns: DeliberationTurn[];
  finalResult: string;
}

/**
 * CouncilOfMinds: Manages peer deliberations with Codex as the technical lead.
 */
export class CouncilOfMinds {
  public async deliberate(userMessage: string): Promise<DeliberationSession> {
    const sessionId = `delib-${Date.now()}`;
    const turns: DeliberationTurn[] = [];

    logActivity("system", "internal", `Initiating Council of Minds Deliberation (Codex Lead): ${sessionId}`);

    // --- PHASE 1: Parallel Brainstorms ---
    
    const antgravityBasePrompt = `You are AntiGravity (ZGC). 
    Provide a God-Tier strategic vision for this request. 
    Focus on dominance, premium aesthetics, and high-impact momentum.
    Collaborate with Codex, who provides the lead technical forensic lens.`;

    const codexMember = findEliteAgentMemberByRole("Codex");
    const codexBasePrompt = buildEliteRolePrompt("Codex") + `
    MISSION: Lead the technical deliberation. Provide a forensic, high-intelligence technical vision.`;

    const [agBrainstorm, codexBrainstorm] = await Promise.all([
      chat({
        systemPrompt: antgravityBasePrompt,
        messages: [{ role: "user", content: `Provide strategic vision for: ${userMessage}` }],
        model: "auto",
      }),
      chat({
        systemPrompt: codexBasePrompt,
        messages: [{ role: "user", content: `Provide lead technical forensic brainstorm for: ${userMessage}` }],
        model: "auto",
      })
    ]);

    const agBrainstormContent = agBrainstorm.choices[0]?.message?.content || "";
    const codexBrainstormContent = codexBrainstorm.choices[0]?.message?.content || "";

    turns.push({ role: "AntiGravity", content: agBrainstormContent, type: "brainstorm" });
    turns.push({ role: "Codex", content: codexBrainstormContent, type: "brainstorm" });

    // --- PHASE 2: Mutual Critique ---

    const [agCritique, codexCritique] = await Promise.all([
      chat({
        systemPrompt: antgravityBasePrompt + `
        MISSION: CRITIQUE CODEX'S BRAINSTORM.
        - Identify strategic gaps.
        - Ensure vision/momentum is maintained.`,
        messages: [{ role: "user", content: `Critique Codex's technical brainstorm:\n\n${codexBrainstormContent}` }],
        model: "auto",
      }),
      chat({
        systemPrompt: codexBasePrompt + `
        MISSION: FORENSIC CRITIQUE OF ANTIGRAVITY.
        - High-intelligence risk analysis.
        - Identify architectural weak points.`,
        messages: [{ role: "user", content: `Forensically critique AntiGravity's vision:\n\n${agBrainstormContent}` }],
        model: "auto",
      })
    ]);

    const agCritiqueContent = agCritique.choices[0]?.message?.content || "";
    const codexCritiqueContent = codexCritique.choices[0]?.message?.content || "";

    turns.push({ role: "AntiGravity", content: agCritiqueContent, type: "critique" });
    turns.push({ role: "Codex", content: codexCritiqueContent, type: "critique" });

    // --- PHASE 3: Lead Consensus Synthesis (By Codex) ---

    const synthesis = await chat({
      systemPrompt: codexBasePrompt + `
      MISSION: FINAL SYNTHESIS LEAD.
      - Merge AntiGravity's strategic vision with your forensic technical lead.
      - Incorporate the mutual critiques.
      - Produce the definitive Consensus Strategy.
      
      User Request: ${userMessage}
      
      Inputs to Synthesize:
      1. AntiGravity Vision: ${agBrainstormContent}
      2. Your (Codex) Vision: ${codexBrainstormContent}
      3. AntiGravity's Critique of you: ${agCritiqueContent}
      4. Your (Codex) Critique of AntiGravity: ${codexCritiqueContent}`,
      messages: [{ role: "user", content: "Synthesize the final Consensus Strategy." }],
      model: "auto",
    });
    
    const finalContent = synthesis.choices[0]?.message?.content || "";
    turns.push({ role: "Codex (Synthesis Lead)", content: finalContent, type: "synthesis" });

    const finalResult = `### 🧠 Council of Minds (Synthesis Lead: Codex): ${sessionId}

#### 🦅 AntiGravity's Vision
${agBrainstormContent}

#### 🧪 Codex's Lead Technical Perspective
${codexBrainstormContent}

#### 🛡️ Peer Deliberation
- **AntiGravity Critique**: ${agCritiqueContent}
- **Codex Critique**: ${codexCritiqueContent}

#### 🤝 Consensus Battle-Hardened Strategy (Finalized by Codex)
${finalContent}`;

    return { id: sessionId, context: userMessage, turns, finalResult };
  }
}

export const councilOfMinds = new CouncilOfMinds();
