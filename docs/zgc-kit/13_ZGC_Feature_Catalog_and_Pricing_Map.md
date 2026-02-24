# ZGC Feature Catalog and Pricing Map

This is the launch-facing feature catalog for sales pages, onboarding, and internal planning.

## 1. Core Product Modules

## 1.1 Command Center

- Overview dashboard
- Task management
- Run history and activity feed
- Runtime controls and system status

## 1.2 Agent Operations

- Solo or multi-agent routing
- Specialist role delegation
- Tool execution with entitlement checks
- Main output synthesis and review

## 1.3 Personal Intelligence

- Calendar event ingestion (connector dependent)
- Review email prioritization (connector dependent)
- News and freebies feed personalization
- Mood and productivity trend signals
- Recommendations engine

## 1.4 Integrations and Workflows

- Zapier webhook bridge
- Make webhook bridge
- n8n bridge
- Albert/launcher quick capture bridge
- Notion daily digest workflow
- Apple Notes daily digest workflow

## 1.5 Customization and Preferences

- Theme and UI customization
- Personality and behavior settings
- Tool toggles and orchestration controls
- Plan and entitlement surface

## 1.6 Packaging and Distribution

- Personal and public macOS builds
- Download release artifacts with checksums
- LaunchAgent startup support

## 2. Capability Categories

## Productivity

- task creation, prioritization, tracking
- actionable next-step generation
- reminders and routine support

## Business Growth

- outreach drafting
- content production support
- revenue workflow support
- partnership and sponsor pipeline support

## Life Operations

- personal planning workflows
- family schedule coordination support
- journaling and reflection support

## 3. Plan/Tier Feature Map

Source of truth: `src/subscription.ts`.

## Free

- `core_dashboard`
- `chat`
- `planner`
- `personal_hub`

## Starter

Adds:

- `automations`
- `knowledge_tools`
- `voice_tools`
- `browser_automation`

## Pro

Adds:

- `multi_agent`
- `advanced_models`
- `provider_control`
- `skill_control`
- `elite_team`
- `custom_tools`

## Business

Adds:

- `cloud_departments`
- `priority_support`

## Godmode

Includes all feature flags, including:

- `file_write`
- `command_execution`
- `desktop_automation`
- `autonomous_loops`

## 4. App Store-Safe Behavior

In public app-store-compliant mode, the following are blocked:

- `file_write`
- `command_execution`
- `desktop_automation`
- `autonomous_loops`

This supports store-safe distribution while preserving advanced direct mode options.

## 5. Integration Catalog (Launch Messaging)

## Automation Bridges

- Zapier
- Make
- n8n

## Knowledge and Notes

- Notion
- Apple Notes

## Feed Inputs

- calendar ICS
- email feed
- news feed
- deals/freebies feed

## Local Ecosystem

- launcher bridge (Albert/Alfred style)
- installed app detection and recommendation support

## 6. Data and Storage Summary

Primary storage model today:

1. Local JSON and markdown files under `data/`
2. Browser localStorage for certain UI state and dashboard-side preferences
3. Optional mounted cloud storage via rclone endpoint

## 7. Sales-Friendly Feature Bundles

## Bundle A: Daily Control

- command center
- planner
- chat
- personal hub

## Bundle B: Automation Scale

- connectors
- workflows
- automation bridges

## Bundle C: Advanced Operator

- multi-agent routing
- model/provider/skill controls
- elite specialist roster

## Bundle D: Power Mode

- local command and file operations
- desktop automation
- autonomy loops

## 8. Add-On Product Ideas (Monetizable)

- industry-specific workflow packs
- prompt packs by role and outcome
- launch templates and operating templates
- onboarding and implementation service
- premium strategy sessions
