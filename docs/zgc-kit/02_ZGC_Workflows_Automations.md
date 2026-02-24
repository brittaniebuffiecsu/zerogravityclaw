# ZGC Workflows and Automations Playbook

This guide gives practical workflows you can run immediately.

## 1. Workflow Design Formula

Use this pattern for every workflow:

1. Trigger
2. Inputs
3. Agent roles
4. Tools/connectors used
5. Output format
6. Success criteria
7. Follow-up automation

---

## 2. Daily Operating Workflows

## 2.1 Morning Command Center (15 min)

- Trigger: start of day
- Roles: Executive Assistant Secretary, Life Coach Operator
- Inputs: top 3 priorities, deadlines, current energy level
- Tools: memory, task board, personal sync
- Output:
  - Today plan (3 must-do, 2 should-do)
  - Time blocks
  - One risk to prevent
  - One self-care checkpoint

Prompt:

```text
Run Morning Command Center. Build my day plan using my current tasks, calendar pressure, and mood signals.
Output exactly: Must-Do 3, Should-Do 2, Time Blocks, Risk Prevention, Self-Care Checkpoint.
```

## 2.2 Evening Debrief + Reset (10 min)

- Trigger: end of day
- Roles: BestFriend Strategist, Executive Assistant Secretary
- Inputs: completed tasks, blocked tasks, emotional state
- Output:
  - Wins archive entry
  - Lessons learned
  - Carry-forward plan

Prompt:

```text
Run Evening Debrief. Help me log wins, extract lessons, and prepare tomorrow's first 3 actions.
Keep it supportive and concise.
```

---

## 3. Business and Income Workflows

## 3.1 Revenue Sprint Workflow

- Trigger: daily at fixed time
- Roles: Revenue Ops Operator, Sales Closing Strategist, Marketing and Growth Genius
- Inputs: current offers, audience channels, available hours
- Output:
  - Ranked opportunities by effort/ROI
  - Script and CTA for top opportunity
  - 1 same-day monetization action

Prompt:

```text
Run Revenue Sprint. Rank opportunities by effort, speed, and expected return.
Give me one top action I can execute in under 60 minutes with script + CTA.
```

## 3.2 Credit and Identity Recovery Workflow

- Trigger: weekly
- Roles: Credit Repair Architect, Identity Theft Recovery Agent, Legal Knowledge Strategist
- Output:
  - Ordered checklist
  - Documents required
  - Deadline timeline
  - Escalation paths

Prompt:

```text
Run Credit + Identity Recovery workflow.
Create a step-by-step action list for this week, including freezes, disputes, and evidence logs.
```

## 3.3 Nonprofit and Funding Workflow

- Trigger: weekly
- Roles: Nonprofit and Grant Strategist, Finance CFO Strategist, Research and Database Chief
- Output:
  - Grant/sponsor prospect list
  - Narrative angles
  - Submission calendar

Prompt:

```text
Run Funding Pipeline workflow for my nonprofit and mission projects.
Give me top targets, deadlines, and narrative hooks.
```

---

## 4. Content and Brand Workflows

## 4.1 Content Assembly Line

- Trigger: batch day
- Roles: Prompt Engineering Guru, Brand Persona Clone, Writing Coach Pro
- Output:
  - 7 content concepts
  - 3 polished post drafts
  - 1 long-form script
  - platform-specific variants

Prompt:

```text
Run Content Assembly Line for this theme: [topic].
Deliver ideas, drafts, and channel variants in a publish-ready format.
```

## 4.2 Memoir and Author Workflow

- Trigger: writing block or scheduled writing time
- Roles: Memoir Biographer, Writing Coach Pro, BestFriend Strategist
- Output:
  - chapter outline
  - scene prompts
  - 25-minute sprint plan

Prompt:

```text
Run Memoir Sprint workflow. Build chapter structure, 3 scene prompts, and a 25-minute writing sprint.
```

---

## 5. Personal Support Workflows

## 5.1 Nervous System Reset Workflow

- Trigger: stress spike or shutdown mode
- Roles: Trauma-Informed Guide, Holistic Healer, BestFriend Strategist
- Output:
  - 5-minute grounding plan
  - one practical task
  - one emotional boundary action

Prompt:

```text
Run Nervous System Reset. I need immediate grounding and one small action that rebuilds momentum.
```

## 5.2 Parenting Support Workflow

- Trigger: daily planning or overwhelm moment
- Roles: Special Needs Parenting Expert, Executive Assistant Secretary
- Output:
  - kid schedule blocks
  - communication support ideas
  - caregiver protection plan

Prompt:

```text
Run Parenting Support workflow for today.
Give me a realistic plan for my toddlers, including one communication support idea and one caregiver recovery checkpoint.
```

---

## 6. Integration Automation Workflows

## 6.1 Apple Notes Daily Digest

- Connector: `apple_notes`
- Workflow ID: `notes_daily_digest`
- Outcome: daily summary note

Run via API:

```bash
curl -X POST http://localhost:3333/api/personal/workflows/notes_daily_digest
```

## 6.2 Notion Daily Digest

- Connector: `notion_api` with token + database ID
- Workflow ID: `notion_daily_digest`

Run via API:

```bash
curl -X POST http://localhost:3333/api/personal/workflows/notion_daily_digest
```

## 6.3 Albert/Alfred Quick Capture

- Connector: `albert_launcher`
- Workflow ID: `albert_quick_capture`
- Outcome: instant capture into tasks/command flow

Run via API:

```bash
curl -X POST http://localhost:3333/api/personal/workflows/albert_quick_capture \
  -H "content-type: application/json" \
  -d '{"message":"Quick capture item"}'
```

## 6.4 Zapier/Make/n8n Incoming Events

Use webhook endpoint:

```text
POST /api/integrations/webhook/:connectorId/:token
```

Payload example:

```json
{
  "eventType": "user_message",
  "data": {
    "message": "Run my morning planning workflow"
  }
}
```

---

## 7. Weekly Automation Stack (Recommended)

- Daily:
  - Morning Command Center
  - Revenue Sprint
  - Evening Debrief
- 3x weekly:
  - Content Assembly Line mini run
- Weekly:
  - Funding Pipeline
  - Credit/Identity Recovery update
  - Personal retrospective + dashboard cleanup

---

## 8. Prompt Patterns That Improve Results

## Pattern A: Precision Tasking

```text
Role: [elite specialist]
Context: [your situation]
Objective: [exact outcome]
Constraints: [time, budget, emotional bandwidth]
Output format: [table/checklist/script]
Success metric: [how you'll measure]
```

## Pattern B: Fast Decision Support

```text
Give me 3 options ranked by ROI and stress cost.
Recommend one option and tell me exactly what to do in the next 30 minutes.
```

## Pattern C: Automation Builder

```text
Design a workflow with: trigger, conditions, actions, fallback, retry, and logging.
Output as implementation checklist + API calls.
```

---

## 9. KPI Dashboard For Workflow Performance

Track weekly:

- Completion rate: planned workflows vs executed workflows
- Cycle time: time from trigger to output
- Automation reliability: successful runs / total runs
- Value created: revenue, time saved, stress reduced
- Reuse rate: how often templates/prompts were reused

---

## 10. Workflow Upgrade Routine

Every Friday:

1. Keep: workflows that worked.
2. Fix: workflows with friction points.
3. Delete: workflows that are not used.
4. Add: one new high-leverage automation.

Use this prompt:

```text
Audit my current workflows. Keep, fix, delete, and add one new workflow.
Score each by impact, ease, and consistency.
```
