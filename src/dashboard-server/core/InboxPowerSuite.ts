import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { ReviewEmail } from "./PersonalIntelligence.js";

export type InboxRuleAction = "archive" | "trash" | "read_later" | "mute_sender" | "keep_newest" | "unsubscribe";
export type SenderDecision = "allow" | "block";

export interface InboxRuleMatcher {
  senderIncludes?: string;
  subjectIncludes?: string;
  tag?: string;
  olderThanDays?: number;
  minImportance?: number;
}

export interface InboxAutoRule {
  id: string;
  name: string;
  enabled: boolean;
  matcher: InboxRuleMatcher;
  action: InboxRuleAction;
  keepCount?: number;
  createdAt: string;
  updatedAt: string;
  lastAppliedAt?: string;
}

export interface SenderProfile {
  sender: string;
  status: "pending" | "allowed" | "blocked" | "muted" | "unsubscribed";
  firstSeenAt: string;
  lastSeenAt: string;
  messageCount: number;
}

export interface InboxActionRecord {
  id: string;
  at: string;
  action: InboxRuleAction | "allow_sender" | "block_sender";
  automated: boolean;
  sender?: string;
  itemIds: string[];
  ruleId?: string;
  note?: string;
}

export interface InboxMessage {
  id: string;
  sender: string;
  senderKey: string;
  senderDomain: string;
  subject: string;
  receivedAt: string;
  importance: number;
  reason: string;
  source: string;
  tags: string[];
  unknownSender: boolean;
  canUnsubscribe: boolean;
  riskFlags: string[];
}

export interface InboxPrivacyAlert {
  id: string;
  sender: string;
  subject: string;
  riskFlags: string[];
  severity: "medium" | "high";
  receivedAt: string;
}

export interface InboxSmartFolder {
  id: string;
  label: string;
  count: number;
  sampleSubjects: string[];
}

export interface InboxPowerSnapshot {
  generatedAt: string;
  stats: {
    totalMessages: number;
    screenerCount: number;
    unsubscribeCount: number;
    readLaterCount: number;
    privacyAlertCount: number;
    rulesEnabled: number;
    blockedSenders: number;
    mutedSenders: number;
    unsubscribedSenders: number;
    actionsLast7Days: number;
  };
  smartFolders: InboxSmartFolder[];
  screenerQueue: InboxMessage[];
  unsubscribeCandidates: InboxMessage[];
  readLaterQueue: InboxMessage[];
  privacyAlerts: InboxPrivacyAlert[];
  rules: InboxAutoRule[];
  senderProfiles: SenderProfile[];
  actionHistory: InboxActionRecord[];
  recommendations: string[];
}

interface PersistedState {
  rules: InboxAutoRule[];
  senderProfiles: SenderProfile[];
  readLaterIds: string[];
  actionHistory: InboxActionRecord[];
}

const HISTORY_LIMIT = 1200;
const SUSPICIOUS_SUBJECT_TERMS = [
  "verify your account",
  "password reset",
  "security alert",
  "wire transfer",
  "urgent action required",
  "gift card",
  "suspended",
];

const SUBSCRIBE_TERMS = ["unsubscribe", "newsletter", "digest", "promo", "offer", "marketing"];
const SOCIAL_TERMS = ["mention", "follower", "friend request", "comment", "like", "social"];
const FINANCE_TERMS = ["invoice", "receipt", "statement", "tax", "payment", "bank", "refund"];
const SHOPPING_TERMS = ["order", "shipping", "delivered", "tracking", "sale", "cart"];

const DEFAULT_RULES: InboxAutoRule[] = [
  {
    id: "rule-newsletter-archive-14d",
    name: "Archive old newsletters",
    enabled: true,
    matcher: { tag: "newsletter", olderThanDays: 14 },
    action: "archive",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "rule-social-trash-21d",
    name: "Trash stale social notifications",
    enabled: false,
    matcher: { tag: "social", olderThanDays: 21 },
    action: "trash",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function normalizeText(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function asIso(value: string | undefined): string {
  const parsed = new Date(value || Date.now());
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function senderToDomain(sender: string): string {
  const raw = String(sender || "").trim().toLowerCase();
  const emailMatch = raw.match(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})/i);
  if (emailMatch) return emailMatch[1].toLowerCase();
  const hostMatch = raw.match(/([a-z0-9.-]+\.[a-z]{2,})/i);
  return hostMatch ? hostMatch[1].toLowerCase() : "";
}

function keywordHits(text: string, keywords: string[]): number {
  const normalized = normalizeText(text);
  let hits = 0;
  for (const keyword of keywords) {
    if (normalized.includes(keyword)) hits += 1;
  }
  return hits;
}

function inferTags(email: ReviewEmail): string[] {
  const subject = normalizeText(email.subject || "");
  const reason = normalizeText(email.reason || "");
  const from = normalizeText(email.from || "");
  const combined = `${subject} ${reason} ${from}`;
  const tags = new Set<string>();
  if (keywordHits(combined, SUBSCRIBE_TERMS) > 0) tags.add("newsletter");
  if (keywordHits(combined, SOCIAL_TERMS) > 0) tags.add("social");
  if (keywordHits(combined, FINANCE_TERMS) > 0) tags.add("finance");
  if (keywordHits(combined, SHOPPING_TERMS) > 0) tags.add("shopping");
  if (!tags.size) tags.add("primary");
  return Array.from(tags);
}

function inferRiskFlags(email: ReviewEmail, senderDomain: string): string[] {
  const subject = normalizeText(email.subject || "");
  const flags: string[] = [];
  for (const term of SUSPICIOUS_SUBJECT_TERMS) {
    if (subject.includes(term)) flags.push(`suspicious_subject:${term}`);
  }
  if (senderDomain.endsWith(".ru") || senderDomain.endsWith(".top") || senderDomain.endsWith(".xyz")) {
    flags.push("high_risk_tld");
  }
  if (!senderDomain) {
    flags.push("missing_sender_domain");
  }
  return flags;
}

function sortByNewest<T extends { receivedAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
}

export class InboxPowerSuite {
  private dataDir: string;
  private dataFile: string;
  private state: PersistedState;
  private currentMessages: InboxMessage[] = [];

  constructor(dataDir = "./data") {
    this.dataDir = dataDir;
    this.dataFile = path.join(this.dataDir, "inbox-power-suite.json");
    this.state = {
      rules: [],
      senderProfiles: [],
      readLaterIds: [],
      actionHistory: [],
    };
    this.ensureDataDir();
    this.loadState();
    this.ensureDefaultRules();
  }

  private ensureDataDir(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  private loadState(): void {
    if (!fs.existsSync(this.dataFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.dataFile, "utf-8")) as Partial<PersistedState>;
      this.state.rules = Array.isArray(raw.rules) ? raw.rules : [];
      this.state.senderProfiles = Array.isArray(raw.senderProfiles) ? raw.senderProfiles : [];
      this.state.readLaterIds = Array.isArray(raw.readLaterIds) ? raw.readLaterIds : [];
      this.state.actionHistory = Array.isArray(raw.actionHistory) ? raw.actionHistory : [];
    } catch {
      this.state = {
        rules: [],
        senderProfiles: [],
        readLaterIds: [],
        actionHistory: [],
      };
    }
  }

  private saveState(): void {
    const persisted: PersistedState = {
      rules: this.state.rules,
      senderProfiles: this.state.senderProfiles,
      readLaterIds: this.state.readLaterIds.slice(-5000),
      actionHistory: this.state.actionHistory.slice(-HISTORY_LIMIT),
    };
    fs.writeFileSync(this.dataFile, JSON.stringify(persisted, null, 2));
  }

  private ensureDefaultRules(): void {
    if (this.state.rules.length > 0) return;
    this.state.rules = DEFAULT_RULES.map((rule) => ({ ...rule }));
    this.saveState();
  }

  private senderKey(value: string): string {
    return normalizeText(value || "unknown sender");
  }

  private getSenderProfile(sender: string): SenderProfile {
    const key = this.senderKey(sender);
    const existing = this.state.senderProfiles.find((profile) => this.senderKey(profile.sender) === key);
    if (existing) return existing;

    const created: SenderProfile = {
      sender: sender || "Unknown sender",
      status: "pending",
      firstSeenAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      messageCount: 0,
    };
    this.state.senderProfiles.push(created);
    return created;
  }

  private normalizeMessages(reviewEmails: ReviewEmail[]): InboxMessage[] {
    const unique = new Map<string, InboxMessage>();
    for (const email of reviewEmails) {
      const sender = (email.from || email.source || "Unknown sender").trim();
      const senderDomain = senderToDomain(sender);
      const tags = inferTags(email);
      const riskFlags = inferRiskFlags(email, senderDomain);
      const senderProfile = this.getSenderProfile(sender);
      const canUnsubscribe = tags.includes("newsletter") || keywordHits(email.subject || "", SUBSCRIBE_TERMS) > 0;
      const id = String(email.id || randomUUID());
      const item: InboxMessage = {
        id,
        sender,
        senderKey: this.senderKey(sender),
        senderDomain,
        subject: String(email.subject || "No subject").trim(),
        receivedAt: asIso(email.receivedAt),
        importance: Math.max(1, Math.min(5, Number(email.importance || 3))),
        reason: String(email.reason || "").trim(),
        source: String(email.source || "").trim(),
        tags,
        unknownSender: senderProfile.status === "pending" && senderProfile.messageCount <= 2,
        canUnsubscribe,
        riskFlags,
      };
      unique.set(id, item);
    }
    return sortByNewest(Array.from(unique.values()));
  }

  private refreshSenderProfiles(messages: InboxMessage[]): void {
    const counts = new Map<string, { sender: string; count: number; lastSeenAt: string }>();
    for (const message of messages) {
      const row = counts.get(message.senderKey) || { sender: message.sender, count: 0, lastSeenAt: message.receivedAt };
      row.count += 1;
      if (new Date(message.receivedAt).getTime() > new Date(row.lastSeenAt).getTime()) {
        row.lastSeenAt = message.receivedAt;
      }
      counts.set(message.senderKey, row);
    }

    for (const [key, row] of counts.entries()) {
      const profile = this.state.senderProfiles.find((item) => this.senderKey(item.sender) === key) || this.getSenderProfile(row.sender);
      profile.messageCount = row.count;
      profile.lastSeenAt = row.lastSeenAt;
      if (!profile.firstSeenAt) profile.firstSeenAt = row.lastSeenAt;
    }
  }

  private olderThanDays(receivedAt: string, days: number): boolean {
    if (!days || days <= 0) return true;
    const ms = Date.now() - new Date(receivedAt).getTime();
    return ms >= days * 24 * 60 * 60 * 1000;
  }

  private messageMatchesRule(message: InboxMessage, rule: InboxAutoRule): boolean {
    const matcher = rule.matcher || {};
    if (matcher.senderIncludes) {
      const needle = normalizeText(matcher.senderIncludes);
      if (!message.senderKey.includes(needle) && !message.senderDomain.includes(needle)) return false;
    }
    if (matcher.subjectIncludes) {
      const needle = normalizeText(matcher.subjectIncludes);
      if (!normalizeText(message.subject).includes(needle)) return false;
    }
    if (matcher.tag) {
      const tag = normalizeText(matcher.tag);
      if (!message.tags.map(normalizeText).includes(tag)) return false;
    }
    if (matcher.olderThanDays && !this.olderThanDays(message.receivedAt, matcher.olderThanDays)) return false;
    if (matcher.minImportance && message.importance < matcher.minImportance) return false;
    return true;
  }

  private hasRuleAlreadyTouched(ruleId: string, messageId: string): boolean {
    return this.state.actionHistory.some((record) => record.ruleId === ruleId && record.itemIds.includes(messageId));
  }

  private recordAction(row: Omit<InboxActionRecord, "id" | "at">): InboxActionRecord {
    const record: InboxActionRecord = {
      id: randomUUID(),
      at: new Date().toISOString(),
      ...row,
    };
    this.state.actionHistory.push(record);
    if (this.state.actionHistory.length > HISTORY_LIMIT) {
      this.state.actionHistory = this.state.actionHistory.slice(-HISTORY_LIMIT);
    }
    return record;
  }

  private applyActionToState(
    action: InboxRuleAction,
    itemIds: string[],
    opts: { sender?: string; keepCount?: number; automated?: boolean; ruleId?: string; note?: string } = {},
  ): { affectedIds: string[]; record: InboxActionRecord } {
    const sender = String(opts.sender || "").trim();
    const automated = Boolean(opts.automated);
    const keepCount = Math.max(1, Number(opts.keepCount || 1));
    let affectedIds = [...itemIds];

    if ((action === "mute_sender" || action === "unsubscribe") && sender) {
      const profile = this.getSenderProfile(sender);
      profile.status = action === "mute_sender" ? "muted" : "unsubscribed";
    }

    if (action === "keep_newest" && sender) {
      const senderKey = this.senderKey(sender);
      const senderItems = this.currentMessages.filter((item) => item.senderKey === senderKey);
      const sorted = sortByNewest(senderItems);
      affectedIds = sorted.slice(keepCount).map((item) => item.id);
      action = "archive";
    }

    if (action === "read_later") {
      const set = new Set(this.state.readLaterIds);
      for (const id of affectedIds) set.add(id);
      this.state.readLaterIds = Array.from(set);
    }

    if (action === "archive" || action === "trash") {
      if (this.state.readLaterIds.length) {
        const remove = new Set(affectedIds);
        this.state.readLaterIds = this.state.readLaterIds.filter((id) => !remove.has(id));
      }
    }

    const record = this.recordAction({
      action,
      automated,
      sender: sender || undefined,
      itemIds: affectedIds,
      ruleId: opts.ruleId,
      note: opts.note,
    });

    return { affectedIds, record };
  }

  private runAutoRules(messages: InboxMessage[]): void {
    for (const rule of this.state.rules.filter((item) => item.enabled)) {
      const candidates = messages.filter((message) => this.messageMatchesRule(message, rule));
      const targetIds = candidates
        .map((item) => item.id)
        .filter((id) => !this.hasRuleAlreadyTouched(rule.id, id));
      if (!targetIds.length) continue;

      this.applyActionToState(rule.action, targetIds, {
        automated: true,
        ruleId: rule.id,
        keepCount: rule.keepCount,
        note: `Auto rule applied: ${rule.name}`,
      });
      rule.lastAppliedAt = new Date().toISOString();
      rule.updatedAt = rule.lastAppliedAt;
    }
  }

  private buildSmartFolders(messages: InboxMessage[]): InboxSmartFolder[] {
    const buckets = [
      { id: "newsletter", label: "Newsletters & Promotions", match: (m: InboxMessage) => m.tags.includes("newsletter") },
      { id: "social", label: "Social Notifications", match: (m: InboxMessage) => m.tags.includes("social") },
      { id: "finance", label: "Finance & Receipts", match: (m: InboxMessage) => m.tags.includes("finance") || m.tags.includes("shopping") },
      { id: "security", label: "Security & Alerts", match: (m: InboxMessage) => m.riskFlags.length > 0 },
      { id: "primary", label: "Primary Inbox", match: (m: InboxMessage) => m.tags.includes("primary") },
    ];

    return buckets.map((bucket) => {
      const rows = messages.filter(bucket.match);
      return {
        id: bucket.id,
        label: bucket.label,
        count: rows.length,
        sampleSubjects: rows.slice(0, 4).map((item) => item.subject),
      };
    });
  }

  private buildRecommendations(snapshot: Omit<InboxPowerSnapshot, "recommendations">): string[] {
    const rows: string[] = [];
    if (snapshot.screenerQueue.length > 0) {
      rows.push(`Review ${snapshot.screenerQueue.length} new senders in Screener to reduce inbox noise.`);
    }
    if (snapshot.unsubscribeCandidates.length > 0) {
      rows.push(`Unsubscribe or mute ${Math.min(5, snapshot.unsubscribeCandidates.length)} noisy newsletter senders first.`);
    }
    if (snapshot.privacyAlerts.length > 0) {
      rows.push(`Address ${snapshot.privacyAlerts.length} privacy/security alert${snapshot.privacyAlerts.length === 1 ? "" : "s"} now.`);
    }
    if (snapshot.readLaterQueue.length > 0) {
      rows.push(`Run a Read Later batch on ${snapshot.readLaterQueue.length} queued email${snapshot.readLaterQueue.length === 1 ? "" : "s"}.`);
    }
    if (!rows.length) {
      rows.push("Inbox premium suite is stable. Keep auto rules active and run weekly cleanup.");
    }
    return rows.slice(0, 6);
  }

  private buildSnapshot(): InboxPowerSnapshot {
    const messages = this.currentMessages;
    const senderProfiles = [...this.state.senderProfiles].sort((a, b) => b.messageCount - a.messageCount);
    const blockedSenders = senderProfiles.filter((item) => item.status === "blocked").length;
    const mutedSenders = senderProfiles.filter((item) => item.status === "muted").length;
    const unsubscribedSenders = senderProfiles.filter((item) => item.status === "unsubscribed").length;
    const readLaterSet = new Set(this.state.readLaterIds);
    const readLaterQueue = sortByNewest(messages.filter((item) => readLaterSet.has(item.id))).slice(0, 40);
    const screenerQueue = sortByNewest(
      messages.filter((item) => {
        const profile = senderProfiles.find((p) => this.senderKey(p.sender) === item.senderKey);
        return (profile?.status || "pending") === "pending" && item.unknownSender;
      }),
    ).slice(0, 40);
    const unsubscribeCandidates = sortByNewest(
      messages.filter((item) => {
        if (!item.canUnsubscribe) return false;
        const profile = senderProfiles.find((p) => this.senderKey(p.sender) === item.senderKey);
        const status = profile?.status || "pending";
        return status !== "blocked" && status !== "muted" && status !== "unsubscribed";
      }),
    ).slice(0, 40);

    const privacyAlerts: InboxPrivacyAlert[] = sortByNewest(messages)
      .filter((item) => item.riskFlags.length > 0)
      .slice(0, 30)
      .map((item) => ({
        id: item.id,
        sender: item.sender,
        subject: item.subject,
        riskFlags: item.riskFlags,
        severity: item.riskFlags.some((flag) => flag === "high_risk_tld") ? "high" : "medium",
        receivedAt: item.receivedAt,
      }));

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const actionsLast7Days = this.state.actionHistory.filter((row) => new Date(row.at).getTime() >= sevenDaysAgo).length;
    const smartFolders = this.buildSmartFolders(messages);
    const snapshotBase = {
      generatedAt: new Date().toISOString(),
      stats: {
        totalMessages: messages.length,
        screenerCount: screenerQueue.length,
        unsubscribeCount: unsubscribeCandidates.length,
        readLaterCount: readLaterQueue.length,
        privacyAlertCount: privacyAlerts.length,
        rulesEnabled: this.state.rules.filter((rule) => rule.enabled).length,
        blockedSenders,
        mutedSenders,
        unsubscribedSenders,
        actionsLast7Days,
      },
      smartFolders,
      screenerQueue,
      unsubscribeCandidates,
      readLaterQueue,
      privacyAlerts,
      rules: this.state.rules,
      senderProfiles,
      actionHistory: [...this.state.actionHistory].slice(-80).reverse(),
    };

    return {
      ...snapshotBase,
      recommendations: this.buildRecommendations(snapshotBase),
    };
  }

  public syncFromEmails(reviewEmails: ReviewEmail[]): InboxPowerSnapshot {
    this.currentMessages = this.normalizeMessages(reviewEmails || []);
    this.refreshSenderProfiles(this.currentMessages);
    this.runAutoRules(this.currentMessages);
    this.saveState();
    return this.buildSnapshot();
  }

  public getSnapshot(): InboxPowerSnapshot {
    return this.buildSnapshot();
  }

  public upsertRule(input: {
    id?: string;
    name: string;
    enabled?: boolean;
    matcher?: InboxRuleMatcher;
    action: InboxRuleAction;
    keepCount?: number;
  }): InboxAutoRule {
    const now = new Date().toISOString();
    const existing = input.id ? this.state.rules.find((rule) => rule.id === input.id) : undefined;

    if (existing) {
      existing.name = String(input.name || existing.name).trim() || existing.name;
      existing.enabled = typeof input.enabled === "boolean" ? input.enabled : existing.enabled;
      existing.matcher = { ...existing.matcher, ...(input.matcher || {}) };
      existing.action = input.action || existing.action;
      existing.keepCount = input.keepCount || existing.keepCount;
      existing.updatedAt = now;
      this.saveState();
      return existing;
    }

    const created: InboxAutoRule = {
      id: input.id || `rule-${randomUUID()}`,
      name: String(input.name || "Inbox rule").trim() || "Inbox rule",
      enabled: typeof input.enabled === "boolean" ? input.enabled : true,
      matcher: input.matcher || {},
      action: input.action,
      keepCount: input.keepCount,
      createdAt: now,
      updatedAt: now,
    };
    this.state.rules.unshift(created);
    this.saveState();
    return created;
  }

  public toggleRule(ruleId: string, enabled: boolean): InboxAutoRule | null {
    const rule = this.state.rules.find((item) => item.id === ruleId);
    if (!rule) return null;
    rule.enabled = enabled;
    rule.updatedAt = new Date().toISOString();
    this.saveState();
    return rule;
  }

  public deleteRule(ruleId: string): boolean {
    const before = this.state.rules.length;
    this.state.rules = this.state.rules.filter((item) => item.id !== ruleId);
    const deleted = this.state.rules.length !== before;
    if (deleted) this.saveState();
    return deleted;
  }

  public resolveSenderDecision(sender: string, decision: SenderDecision): SenderProfile {
    const profile = this.getSenderProfile(sender);
    profile.status = decision === "allow" ? "allowed" : "blocked";
    profile.lastSeenAt = new Date().toISOString();
    this.recordAction({
      action: decision === "allow" ? "allow_sender" : "block_sender",
      automated: false,
      sender: profile.sender,
      itemIds: [],
      note: "Screener decision",
    });
    this.saveState();
    return profile;
  }

  public applyManualAction(input: {
    action: InboxRuleAction;
    itemIds?: string[];
    sender?: string;
    keepCount?: number;
    note?: string;
  }): { affectedIds: string[]; record: InboxActionRecord } {
    const action = input.action;
    const itemIds = Array.isArray(input.itemIds) ? input.itemIds.filter(Boolean) : [];
    const sender = String(input.sender || "").trim();

    const effectiveIds = (() => {
      if (itemIds.length > 0) return itemIds;
      if (sender) {
        const key = this.senderKey(sender);
        return this.currentMessages.filter((item) => item.senderKey === key).map((item) => item.id);
      }
      return [];
    })();

    const result = this.applyActionToState(action, effectiveIds, {
      sender,
      keepCount: input.keepCount,
      automated: false,
      note: input.note || "Manual inbox premium action",
    });

    this.saveState();
    return result;
  }
}

