# ZGC Walkthrough and User Guide

Audience: founder operator + public users

## 1. Quick Start (Founder)

1. Start app: `npm run app:start`
2. Open dashboard: `http://localhost:3333`
3. Confirm model and controls in settings/control panel.
4. Add top 3 tasks for the day.
5. Run one agent chat request with a concrete outcome.

## 2. First-Session Walkthrough (15 Minutes)

## Minute 1-3: Setup

1. Open settings and confirm identity and preferences.
2. Confirm plan and entitlement mode.
3. Confirm dashboard layout and theme preferences.

## Minute 4-7: Planning

1. Add 3 mission-critical tasks.
2. Mark one task as immediate focus.
3. Set due dates and tags.

## Minute 8-11: Execution

1. Open chat and issue one specific command.
2. Review output and action steps.
3. Save key outputs to notes/docs.

## Minute 12-15: Personal Ops

1. Connect one integration (Notion, Notes, or webhook bridge).
2. Run one personal workflow.
3. Review recommendations and schedule next check-in.

## 3. Public User Onboarding Flow

1. Create account/trial.
2. Choose use-case path:
- productivity
- business growth
- creator mode
3. Import or create initial tasks.
4. Complete first automation setup.
5. Complete first daily review workflow.

## 4. Core Navigation Guide

## Overview

Use for system health, high-level metrics, and current focus.

## Planner

Use for tasks, priorities, due dates, and progress state.

## Comms

Use for chat actions and command-driven execution.

## Personal Ops

Use for personal intelligence, connectors, workflows, and recommendations.

## Monitor

Use for run history, activity log, and execution traceability.

## 5. Common Workflows

## Workflow A: Daily Planning

1. Import tasks from chat/browser notes.
2. Prioritize top 3 outcomes.
3. Delegate sub-steps.
4. Track completion and blockers.

## Workflow B: Content Sprint

1. Define one campaign goal.
2. Generate long-form + short-form drafts.
3. Create posting schedule.
4. Queue follow-up engagement actions.

## Workflow C: Revenue Sprint

1. Build outreach target list.
2. Generate outreach messages.
3. Run follow-up queue.
4. Track responses and next actions.

## 6. Integrations Setup Guide

## Zapier/Make/n8n

1. Create connector in Personal Ops.
2. Save inbound token and outbound webhook URL.
3. Test inbound event payload.
4. Verify outbound trigger event delivery.

## Notion

1. Create connector.
2. Add integration token + database ID.
3. Run Notion digest workflow.

## Apple Notes

1. Enable connector.
2. Set default folder.
3. Run notes digest workflow.

## 7. Data and Backup Basics

Current storage model:

- local app data files in `data/`
- optional cloud mount endpoint for additional backup path
- release artifacts in `dist/releases/`

Backup routine:

1. Daily: copy key `data/` files.
2. Weekly: archive full project + release artifacts.
3. Monthly: validate restore from backup copy.

## 8. Export and Reporting

1. Copy and archive key JSON and markdown records from `data/`.
2. Export release bundles for distribution from `dist/releases/`.
3. Publish weekly founder update using changelog + metrics summary.

## 9. Troubleshooting

## App not loading

1. Check process status: `npm run app:status`
2. Check logs: `server.log`
3. Restart: `npm run app:stop` then `npm run app:start`

## Auto-start issues

1. Check launch agent status:
- `bash scripts/install-launch-agent.sh --status`
2. Reinstall launch agent if needed:
- `npm run app:launchd:remove`
- `npm run app:launchd:install`

## Connector not syncing

1. Confirm connector is enabled.
2. Confirm required fields are populated.
3. Re-run personal sync endpoint.

## 10. Best Practices

1. Keep tasks outcome-based, not vague.
2. Use weekly metrics review to drive decisions.
3. Run one launch or sales sprint every week.
4. Store wins and lessons for faster future cycles.
