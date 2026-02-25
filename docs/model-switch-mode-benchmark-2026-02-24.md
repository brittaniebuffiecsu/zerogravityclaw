# Model Switch Mode Benchmark (2026-02-24)

## Command
`npx tsx scripts/benchmark-switch-mode.ts <mode> <runs>`

## Results
- ranked_reset_5: tasks=160, success=100.00%, avgLatency=435ms, p95=554ms, avgAttempts=1.04, score=9928.80
- adaptive_health: tasks=80, success=100.00%, avgLatency=448ms, p95=554ms, avgAttempts=1.04, score=9927.50
- latency_first: tasks=160, success=100.00%, avgLatency=435ms, p95=554ms, avgAttempts=1.04, score=9928.80
- cost_saver: tasks=160, success=100.00%, avgLatency=435ms, p95=554ms, avgAttempts=1.04, score=9928.80
- resilience_cycle: tasks=160, success=100.00%, avgLatency=435ms, p95=554ms, avgAttempts=1.04, score=9928.80

## Default selected
`ranked_reset_5`

Reason: tied for best speed/reliability score and matches the required fallback behavior (top-ranked start, descend, reset to top every 5 model hops).
