> **Superseded.** This file describes the earlier traffic-control concept. The current plan is [PLATFORM_PLAN.md](PLATFORM_PLAN.md).

# SafeFlow — Build Plan (Dec 11 12:00 PM → Dec 20 11:59 PM, 2026)

Rules this plan respects (Aethermind 5.2/5.3):
- No backend, DB, API or AI code is committed before Dec 11 12:00 PM.
- Commits are made on at least 8 of the 10 days, and every coding member pushes from their own GitHub account.
- No old-project code is copied in. Everything is written fresh in this repo.

| Day | Date | Theme | Done when |
|---|---|---|---|
| D1 | Dec 11 | Skeleton | Flask app factory, config via env, SQLAlchemy models (incl. `vehicle_passages`, `decisions`, `anomalies`), pytest wired |
| D2 | Dec 12 | Safety core | `safety_gate` + state machine + fake clock, safety tests green |
| D3 | Dec 13 | Ingestion | Sensor/controller APIs, validation, idempotency, ACK/NACK, degraded mode, restart recovery |
| D4 | Dec 14 | Optimizer | Congestion score + explainable optimizer + `decisions` log, tests |
| D5 | Dec 15 | Predict & detect | Predictor (baseline + EWMA) + anomaly engine with what/why/action |
| D6 | Dec 16 | Risk & recommend | Risk score, junction health, recommendation engine, emergency response metrics |
| D7 | Dec 17 | Simulation | Seeded scenarios, fixed-time baseline, comparison API ("Simulation Result") |
| D8 | Dec 18 | Assistant | Intent router + read-only tools + optional Claude phrasing (EN/BN) |
| D9 | Dec 19 | Dashboard | Replace mock data with live API calls, analytics endpoints, API-key auth for operator commands, rate limiting |
| D10 | Dec 20 | Harden & ship | Full test pass, README/API docs, deployment, demo rehearsal + backup recording |
| Demo | Dec 21 | 10:00–12:30 polish only | Code freeze 14:00 |

Split the work between members (for example: safety core, intelligence, simulation/assistant, frontend) so each person
has their own commit history.
