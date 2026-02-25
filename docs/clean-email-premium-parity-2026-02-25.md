# Clean Email Premium Feature Parity in ZGC

Date: February 25, 2026 (US)

## Goal

Recreate the core feature set commonly associated with Clean Email premium subscriptions using ZGC-native code and infrastructure (no copied proprietary code).

## Official source references used

- Features overview: https://clean.email/features?focus=mobile
- Auto Clean: https://clean.email/auto-clean
- Unsubscriber: https://clean.email/unsubscriber
- Screener: https://clean.email/help/tools/screener
- Keep Newest: https://clean.email/keep-newest
- Smart Folders: https://clean.email/smart-folders
- Read Later: https://clean.email/read-later
- Privacy Monitor: https://clean.email/privacy-monitor
- Pricing/plans reference: https://clean.email/pricing-and-plans

## What was cloned into ZGC

### 1) Smart Folders
- Implemented as category-based smart buckets from incoming email signals (newsletter, social, finance, security, primary).
- Code: `src/dashboard-server/core/InboxPowerSuite.ts`

### 2) Screener (new sender gate)
- New sender queue with allow/block decisions.
- Decisions update sender profiles and feed future filtering.
- API: `POST /api/personal/inbox-suite/screener`

### 3) Unsubscriber + sender mute controls
- Candidate detection for newsletter/promotional senders.
- Actions: `unsubscribe`, `mute_sender`, `trash`, `archive`, `read_later`.
- API: `POST /api/personal/inbox-suite/actions`

### 4) Auto Clean rules
- Rule engine with matcher fields (`senderIncludes`, `subjectIncludes`, `tag`, `olderThanDays`, `minImportance`).
- Rule actions: `archive`, `trash`, `read_later`, `mute_sender`, `keep_newest`, `unsubscribe`.
- APIs:
  - `POST /api/personal/inbox-suite/rules`
  - `PUT /api/personal/inbox-suite/rules/:id/toggle`
  - `DELETE /api/personal/inbox-suite/rules/:id`

### 5) Keep Newest behavior
- Implemented through action `keep_newest` with configurable `keepCount`.
- Older messages for a sender are selected for archive action.
- API: `POST /api/personal/inbox-suite/actions`

### 6) Read Later queue
- Manual and rule-driven queue via action `read_later`.
- Visible in dashboard list.

### 7) Privacy Monitor behavior
- Risk flags generated from suspicious subjects and risky sender-domain signals.
- Privacy alerts surfaced in dashboard with one-click block sender.

### 8) Action History / audit trail
- Every inbox action is recorded with timestamp, mode (automated/manual), sender, affected IDs, and note.

## New code added

- Core engine:
  - `src/dashboard-server/core/InboxPowerSuite.ts`
  - `src/dashboard-server/core/index.ts`
- API wiring:
  - `src/dashboard-server/index.ts`
- Agent tool surface:
  - `src/tools/inbox-premium.ts`
  - `src/tools/index.ts`
  - `src/subscription.ts`
  - `src/dashboard/settings.ts`
- Dashboard UI:
  - `src/dashboard/public/index.html`
  - `src/dashboard/public/app.js`
  - `src/dashboard/public/styles.css`

## Dashboard usage

### Personal panel controls
- Sync Inbox Suite
- Quick actions: Unsubscribe Top 3, Archive Newsletters
- Screener actions: Allow / Block sender
- Unsubscriber actions: Unsubscribe / Read Later / Trash
- Rule management: Add, enable/disable, delete
- Privacy monitor: Block risky senders
- Read later queue: Archive/Trash queued items

## API quick examples

```bash
# Get current inbox premium snapshot
curl http://localhost:3333/api/personal/inbox-suite

# Sync from current personal hub email signals
curl -X POST http://localhost:3333/api/personal/inbox-suite/sync -H 'content-type: application/json' -d '{}'

# Add rule: archive newsletters older than 14 days
curl -X POST http://localhost:3333/api/personal/inbox-suite/rules \
  -H 'content-type: application/json' \
  -d '{
    "name":"Archive old newsletters",
    "action":"archive",
    "matcher":{"tag":"newsletter","olderThanDays":14}
  }'

# Block sender in screener
curl -X POST http://localhost:3333/api/personal/inbox-suite/screener \
  -H 'content-type: application/json' \
  -d '{"sender":"alerts@example.com","decision":"block"}'
```

## Agent tool usage

Tool: `inbox_premium`
- `action: snapshot`
- `action: add_rule`
- `action: toggle_rule`
- `action: delete_rule`
- `action: screener`
- `action: apply_action`

## Important implementation note

This release clones feature behavior and workflow patterns, not proprietary backend internals. Real mailbox-side execution beyond feed-based intelligence is best handled via connected automations (n8n/Make/Zapier/webhooks) or a future direct IMAP/OAuth action executor.

## Next upgrade (optional)

1. Add Gmail/Microsoft OAuth mailbox action executor (archive/delete/label/unsubscribe links).
2. Add one-click rollback for last N actions.
3. Add daily digest notifications for unread Read Later queue and privacy alerts.
4. Add per-mailbox profiles for multi-account premium cleaning.
