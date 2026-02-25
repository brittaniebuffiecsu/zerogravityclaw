import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { logActivity } from "./dashboard/activity-log.js";
import { snapshotManager } from "./safety/snapshot.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../data");
const PROPOSALS_FILE = join(DATA_DIR, "proposals.json");

export type ProposalStatus = "pending" | "approved" | "rejected" | "executed" | "reverted";

export interface PendingProposal {
  id: string;
  createdAt: string;
  type: "repair" | "maintenance" | "proactive_action" | "self_improvement";
  description: string;
  impact: string;
  category: "system" | "code" | "content";
  status: ProposalStatus;
  action: {
    type: "callback" | "command";
    target: string; // function name or shell command
    params?: any;
  };
  snapshotId?: string;
  approvedAt?: string;
  executedAt?: string;
}

class ProposalRegistry {
  private proposals: PendingProposal[] = [];

  constructor() {
    this.load();
  }

  private load(): void {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
    if (existsSync(PROPOSALS_FILE)) {
      try {
        this.proposals = JSON.parse(readFileSync(PROPOSALS_FILE, "utf-8"));
      } catch {
        this.proposals = [];
      }
    }
  }

  private save(): void {
    writeFileSync(PROPOSALS_FILE, JSON.stringify(this.proposals, null, 2));
  }

  public propose(proposal: Omit<PendingProposal, "id" | "createdAt" | "status">): PendingProposal {
    const newProposal: PendingProposal = {
      ...proposal,
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      status: "pending",
    };

    this.proposals.unshift(newProposal);
    this.save();
    
    logActivity("system", "internal", `New proposal created: ${proposal.description}`, { proposalId: newProposal.id });
    return newProposal;
  }

  public getPending(): PendingProposal[] {
    return this.proposals.filter(p => p.status === "pending");
  }

  public getById(id: string): PendingProposal | undefined {
    return this.proposals.find(p => p.id === id);
  }

  public async approve(id: string): Promise<boolean> {
    const proposal = this.getById(id);
    if (!proposal || proposal.status !== "pending") return false;

    proposal.status = "approved";
    proposal.approvedAt = new Date().toISOString();
    this.save();
    
    logActivity("system", "internal", `Proposal approved: ${proposal.description}`, { proposalId: id });
    return true;
  }

  public async reject(id: string): Promise<boolean> {
    const proposal = this.getById(id);
    if (!proposal || proposal.status !== "pending") return false;

    proposal.status = "rejected";
    
    // Automatic Rollback on Rejection if it was a trial change
    if (proposal.snapshotId) {
       console.log(`[Safety] Proposal ${id} rejected. Triggering automatic rollback of trial changes.`);
       await snapshotManager.rollback(proposal.snapshotId);
       proposal.status = "reverted";
    }

    this.save();
    logActivity("system", "internal", `Proposal rejected: ${proposal.description}`, { proposalId: id });
    return true;
  }

  public async executeProposal(id: string): Promise<boolean> {
    const proposal = this.getById(id);
    if (!proposal || proposal.status !== "approved") {
        console.error(`[Proposals] Cannot execute proposal ${id}: Status is ${proposal?.status}`);
        return false;
    }

    try {
      console.log(`🚀 [Proposals] Executing authorized action: ${proposal.description}`);
      
      const params = proposal.action.params || {};

      if (proposal.action.type === "callback") {
        switch (proposal.action.target) {
          case "runFullOptimization": {
            const { runFullOptimization } = await import("./mac-optimizer.js");
            const { bot } = await import("./bot.js");
            const { config } = await import("./config.js");
            await runFullOptimization(bot as any, config.allowedUserIds[0]);
            break;
          }
          case "runAutonomousGuardian": {
              const { runAutonomousGuardian } = await import("./mac-optimizer.js");
              const { bot } = await import("./bot.js");
              const { config } = await import("./config.js");
              await runAutonomousGuardian(bot as any, config.allowedUserIds[0]);
              break;
          }
          case "runSoloAgent": {
            const { runSoloAgent } = await import("./agent.js");
            await runSoloAgent(params.prompt, params.systemPrompt, proposal.id);
            break;
          }
          case "runAgent": {
            const { runAgent } = await import("./agent.js");
            await runAgent(params.message, params.instruction, proposal.id);
            break;
          }
          default:
            console.warn(`[Proposals] Unknown callback target: ${proposal.action.target}`);
        }
      } else if (proposal.action.type === "command") {
        const { exec } = await import("child_process");
        const { promisify } = await import("util");
        const execAsync = promisify(exec);
        await execAsync(proposal.action.target);
      }

      this.updateStatus(id, "executed");
      await this.generateReceipt(proposal);
      return true;
    } catch (err: any) {
      console.error(`[Proposals] Execution failed for ${id}:`, err.message);
      return false;
    }
  }

  public updateStatus(id: string, status: ProposalStatus): void {
    const proposal = this.getById(id);
    if (proposal) {
      proposal.status = status;
      if (status === "executed") proposal.executedAt = new Date().toISOString();
      this.save();
    }
  }

  private async generateReceipt(proposal: PendingProposal): Promise<void> {
    const receipt = `🧾 **Final Approval Receipt**\n\n**Action authorized:**\n${proposal.description}\n\n**Execution Details:**\n- Proposal ID: \`${proposal.id}\`\n- Approved At: ${proposal.approvedAt}\n- Executed At: ${new Date().toISOString()}\n- Snapshot: ${proposal.snapshotId ? proposal.snapshotId : "None (Safe Action)"}\n\nThis action is now finalized. Trial Phase protection for this task is closed.`;
    
    try {
      const { sendAdminNotification } = await import("./bot.js");
      await sendAdminNotification(receipt);
    } catch (err) {
      console.error("[Proposals] Failed to send receipt:", err);
    }
  }
}

export const proposalRegistry = new ProposalRegistry();
