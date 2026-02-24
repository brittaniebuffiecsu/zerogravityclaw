# ZGC Cloud Departments Guide

## Why this matters
Heavy multi-agent runs can overload a local laptop if orchestration is not capacity-aware.
ZGC now supports adaptive scaling and cloud-aware routing so large projects can run with bigger teams while protecting local performance.

## New orchestration behavior
- Team size auto-scales by complexity and workload size.
- Minimum collaborative team is 5 agents, then scales upward for larger/urgent work.
- Each lead specialist can spawn a focused helper subteam when needed.
- A worker-slot budget prevents runaway spawning.
- Execution mode auto-selects between:
  - `local-safe`
  - `balanced-cloud`
  - `cloud-first`

## Settings you can tune
Use `/api/settings` and update `orchestration`:

```json
{
  "orchestration": {
    "adaptiveScaling": true,
    "cloudPreference": "auto",
    "minAgents": 5,
    "maxAgentsLocal": 8,
    "maxAgentsCloud": 16,
    "allowSubteams": true,
    "maxSubteamSizeLocal": 2,
    "maxSubteamSizeCloud": 5,
    "maxTotalWorkersLocal": 28,
    "maxTotalWorkersCloud": 80
  }
}
```

## Cloud deployment patterns
1. Single VM runner (fastest setup)
- Run dashboard/API on one VM.
- Keep local machine as control panel only.
- Good for small team departments and daily operations.

2. Queue + worker fleet (recommended for business operations)
- API receives tasks and pushes to queue.
- Stateless worker pods process tasks in parallel.
- Best for predictable throughput and stable local performance.

3. Mixed local + cloud hybrid
- Local machine handles sensitive files and approvals.
- Cloud workers handle research, strategy, content, and code generation bursts.
- Best for privacy + scale balance.

## Suggested department layout
1. Product/Engineering Department
- App Architecture God
- Full-Stack Builder Genius
- AI and Computer Science Genius
- Tech Support Commander

2. Growth/Revenue Department
- Marketing and Growth Genius
- Sales Closing Strategist
- Revenue Ops Operator
- Finance CFO Strategist

3. Operations/Admin Department
- Business Operations Commander
- Executive Assistant Secretary
- Research and Database Chief
- Agent Spawn Orchestrator

4. Content/Brand Department
- Brand Persona Clone
- Writing Coach Pro
- Memoir Biographer
- Prompt Engineering Guru

## Performance safeguards
- Keep `cloudPreference` as `auto` or `cloud-first` for large projects.
- Use `maxTotalWorkersLocal` to cap local fanout.
- Require explicit approval for destructive actions (already enforced).
- Use staggered scheduling for recurring automation batches.
- Log every spawned subteam and monitor latency/error rates.

## Rollout checklist
1. Add cloud API keys in dashboard settings.
2. Set orchestration profile (`auto` or `cloud-first`).
3. Run a medium test workflow, then an enterprise-scale workflow.
4. Verify that local CPU/memory pressure stays stable.
5. Increase cloud worker caps gradually.
