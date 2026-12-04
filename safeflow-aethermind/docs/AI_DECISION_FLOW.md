> **Superseded.** This file describes the earlier traffic-control concept. The current plan is [PLATFORM_PLAN.md](PLATFORM_PLAN.md).

# SafeFlow — AI & Decision Flow

Principle: intelligence must change a real decision or recommendation, and it must explain itself.
AI never acts directly on signals. It produces **proposals** that the safety gate accepts or rejects.

## 1. Decision pipeline (every engine tick, about 1 s)
```
live queues + waits + vehicle types + device health + forecast
          │
          ▼
  Congestion score per direction (0–100)
          │
          ▼
  Optimizer → proposal {target_phase, reasons[], scores}
          │
          ▼
  Rules: min/max green, hysteresis, starvation, emergency > manual > auto
          │
          ▼
  SAFETY GATE ──reject──► logged as SAFETY_GATE_REJECTED (shown on dashboard)
          │ approve
          ▼
  State machine advances one stage (never skips YELLOW / ALL_RED)
```

## 2. Congestion score (explainable, 0–100)
Planned weighted sum, normalised and clipped:
| Factor | Example signal | Planned weight |
|---|---|---|
| Queue size | vehicles queued vs. lane capacity | 0.35 |
| Waiting time | oldest + average wait vs. starvation limit | 0.30 |
| Heavy-vehicle share | trucks/forklifts in queue | 0.15 |
| Emergency demand | emergency present → floor of 90 | override |
| Predicted growth | forecast queue in 15 min | 0.20 |

The weights are configuration and get tuned against simulation. Every score is returned with its factor breakdown.

## 3. Predictor (lightweight, pluggable)
- Baseline: arrival rate per direction × 15-min time-of-day bucket × weekday, learned from `vehicle_passages`.
- Live: an EWMA of recent arrivals, blended with the baseline. Output: expected queue and wait in 5/15 min, plus upcoming peaks (shift change).
- Interface `Predictor.forecast(junction, horizon) -> Forecast`, so a gradient-boosting or LSTM model can replace it once enough data exists.
- With little data, it falls back to the configured shift schedule and labels low confidence.

## 4. Anomaly engine
| Anomaly | Detection | Severity |
|---|---|---|
| Queue spike | z-score vs. time-of-day baseline > 3 | WARNING |
| Impossible sensor values | arrivals faster than physically possible / negative counts | WARNING |
| Sensor flapping | ≥ 3 offline transitions in 30 min | WARNING |
| Repeated controller failure | ≥ 2 NACK/timeouts in 24 h | CRITICAL |
| Desired ≠ actual | ACK mismatch | CRITICAL |
| Long wait | oldest vehicle > starvation limit | WARNING |
| Override abuse | > N manual overrides per shift | INFO |
| Stuck degraded | DEGRADED > 5 min | CRITICAL |

Each anomaly is stored with **what happened / why it matters / what to do**.

## 5. Risk score & junction health
- **Risk** (LOW/MEDIUM/HIGH/CRITICAL) is built from emergency presence, queue pressure, heavy-vehicle concentration,
  sensor/controller faults, state mismatch, long waits and manual override. It is advisory only.
- **Health %** is a weighted average of the flow, sensors, controller, safety and congestion components, each shown separately.

## 6. Recommendation engine
Rule templates over these signals, for example:
- "Increase EW green about 8 s: queue pressure high for 3 consecutive cycles."
- "Inspect the South sensor: 4 offline events today."

Recommendations that touch signal timing are only applied through config and still pass the safety gate.

## 7. Operations assistant (not a wrapper)
1. The **intent router** maps a question (English or Bangla) to an intent: why_phase, worst_junction, longest_wait,
   anomalies, emergencies_today, risk, investigate.
2. **Tool functions** query the database and engine, for example `get_status`, `get_last_decision`, `list_anomalies` and `get_forecast`.
3. The **answer** is filled into a template from the tool results. Optionally, an LLM (Claude API) rewrites the tool output
   into fluent English or Bangla. The prompt contains only the tool results, and the model is told not to add facts.
4. Every answer shows its sources (which tools and records). Without an API key, the assistant still works on templates.

## 8. Scenario simulator (impact measurement)
- Seeded random arrival generator per scenario (normal, truck surge, emergency, sensor failure, controller failure, shift peak).
- The same arrival stream runs through (a) a fixed-time controller baseline and (b) the SafeFlow engine with a fake clock.
- Metrics: average/max wait, max queue, throughput, emergency time-to-green, minutes at HIGH+ risk.
- All outputs are labelled **"Simulation Result"** with the seed, so they are reproducible. We won't claim real-world results without field data.
