# Live Model Switch Benchmark (2026-02-24)

- Benchmark type: live API calls via current configured providers
- Auto-tune: enabled (`applyWinner=true`)
- Current configured provider keys during run: Groq only

## Pass 1
- Requests per mode: 6
- Winner: `ranked_reset_5`

| Mode | Success | Avg Latency (ms) | P95 (ms) | Models Used | Score |
|---|---:|---:|---:|---|---:|
| ranked_reset_5 | 100% | 372 | 392 | llama-3.1-8b-instant | 9954.56 |
| cost_saver | 100% | 449 | 492 | llama-3.3-70b-versatile | 9944.4 |
| resilience_cycle | 100% | 457 | 540 | llama-3.3-70b-versatile | 9941.84 |
| latency_first | 100% | 490 | 575 | llama-3.3-70b-versatile | 9937.8 |
| adaptive_health | 100% | 1736 | 1722 | llama-3.3-70b-versatile | 9792.24 |

## Pass 2
- Requests per mode: 10
- Winner: `ranked_reset_5`

| Mode | Success | Avg Latency (ms) | P95 (ms) | Models Used | Score |
|---|---:|---:|---:|---|---:|
| ranked_reset_5 | 100% | 357 | 441 | llama-3.1-8b-instant | 9953.8 |
| adaptive_health | 100% | 1436 | 1685 | llama-3.3-70b-versatile | 9817.72 |
| latency_first | 100% | 1730 | 2663 | llama-3.3-70b-versatile | 9755.08 |
| cost_saver | 100% | 2492 | 2676 | llama-3.3-70b-versatile | 9693.6 |
| resilience_cycle | 100% | 2550 | 2683 | llama-3.3-70b-versatile | 9688.68 |

## Selected Default
- `ranked_reset_5`
- Reason: fastest average latency with equal reliability (100% success), and matches required fallback behavior (top-first, descend, reset every 5).
