# ZGC Changelog

Date: February 24, 2026
Version line: `v1.0.0` launch candidate track

## Added

1. Unified hybrid server mounting both dashboard stacks on one runtime.
2. Plan and entitlement system with feature gating by tier.
3. Godmode activation-key flow and direct-link purchase/download paths.
4. Personal intelligence module with connector catalog and sync snapshots.
5. Integration bridges for Zapier, Make, n8n, Notion, Apple Notes, and launcher workflows.
6. Personal/public macOS packaging scripts and release artifact generation.
7. LaunchAgent startup support for background auto-run at login.
8. Public landing page and launch kit pages.
9. Expanded specialist team roster and multi-agent routing structure.

## Improved

1. Dashboard customization and theme handling.
2. Workflow and connector management APIs.
3. Activity logging, run history, and operations visibility.
4. Tool safety checks for risky command execution paths.

## Operational Surfaces

1. Core dashboard APIs: control center, tasks, runs, providers, settings.
2. External API key-protected endpoint path (`/api/v1/*`).
3. Personal ops routes for connectors, workflows, and sync.
4. Optional cloud storage mount endpoint for external volume workflows.

## Known Gaps (Current)

1. Production billing processor integration is not fully wired.
2. Native iOS app project is not included in this repository yet.
3. Dedicated one-click export/import API for all user data is not fully packaged.
4. Some connectors require external setup before full functionality.

## Immediate Next Release Priorities

1. Billing and subscription fulfillment backend integration.
2. Full admin auth/RBAC for non-public dashboard endpoints.
3. Export/import and backup automation APIs.
4. iOS wrapper/native client implementation track.
5. Conversion analytics and funnel instrumentation hardening.
