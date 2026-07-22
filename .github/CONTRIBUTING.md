Contributing to ZeroZeroGravityClaw (ZGC)

Thank you for contributing. This repo favors small, verifiable changes and clear PRs.

1) Branches
- Use feature- or fix- prefixes: feature/<short-desc>, fix/<short-desc>
- Rebase or merge main before opening PR

2) Local Checks (run before pushing)
- npm run typecheck
- npx tsx scripts/test-comm.ts (smoke comms)
- npm run app:stability (optional for behavior changes)

3) PR Requirements
- Clear summary and focused description
- Link any relevant issues
- Include before/after screenshots for UI changes
- Confirm typecheck passes and provide CI log URL if failing
- Update prompts or elite-agent-team.md when changing agent behavior
- If adding tools/channels, add docs in src/ and update .github/copilot-instructions.md

4) CI Checklist (what CI must validate)
- TypeScript compilation (npm run typecheck)
- Lint/type rules (if added)
- Smoke verification for critical scripts (verify:builds)

5) Reviewing
- Prefer small commits and describe rationale in PR
- When approving, ensure tests/typecheck pass and no secrets are added

6) Releases
- Tag release branches using release/x.y.z
- Use npm run app:build:all for packaging macOS bundles (mac-only)


If you need a contributor onboarding guide or templates, open an issue titled "contributor-onboarding".
