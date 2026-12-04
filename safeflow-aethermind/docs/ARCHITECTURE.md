> **Superseded.** This file describes the earlier traffic-control concept. The current plan is [PLATFORM_PLAN.md](PLATFORM_PLAN.md).

# SafeFlow — Planned Architecture

Status: **design document (Round 1)**. No backend code exists yet. Implementation starts Dec 11, 2026.

## 1. Layered architecture
```
 Field layer          Sensors (loop/camera/RFID)      Signal controllers (PLC)
                              │ events                      ▲ commands │ ACK/NACK
                              ▼                             │          ▼
 Ingestion            /api/sensor-events            ControllerPort (REST sim → MQTT)
                      validation · idempotency · sequence/stale checks
                              │
 Core (SAFETY)        ┌──────────────────────────────────────────────┐
                      │ Signal state machine  GREEN→YELLOW→ALL_RED→GREEN │
                      │ SAFETY GATE  (pure, last word on every change)  │
                      │ desired vs actual · ACK correlation · fail-safe │
                      └──────────────────────────────────────────────┘
                              ▲ proposals only
 Intelligence         Optimizer · Congestion score · Predictor · Anomaly engine
                      Risk & health scoring · Recommendation engine
                              │
 Interaction          Ops assistant (intent router + tools [+ optional LLM phrasing])
                      Scenario simulator (seeded, fixed-time vs SafeFlow)
                              │
 Presentation         REST API → control-room dashboard (twin, alerts, analytics)
 Persistence          SQLAlchemy: junctions, vehicle_passages, commands, device_events,
                      decisions, anomalies, audit_log, processed_events
```
Priority order, which the code structure enforces: **SAFETY GATE > RULES > OPTIMIZER > AI**.

## 2. Planned package layout
```
app/
  api/            routes (junctions, sensors, controller, analytics, assistant, simulation)
  core/           state_machine.py, safety_gate.py, domain.py
  intelligence/   optimizer.py, congestion.py, predictor.py, anomaly.py, risk.py, recommend.py
  assistant/      intents.py, tools.py, llm.py (optional)
  simulation/     scenarios.py, runner.py, baseline_fixed_time.py
  models/         SQLAlchemy models
  schemas/        input validation
tests/
web/              dashboard (evolved from mockup/)
```

## 3. Data model (key tables)
| Table | Purpose |
|---|---|
| `junctions` | Config + live control state (mode, stage, phase, desired/actual signals) |
| `vehicle_passages` | One row per vehicle: arrived_at, served_at, cleared_at, type, direction. **Never deleted**, so it feeds analytics, prediction and emergency response time |
| `commands` | Controller commands with status (PENDING/ACKED/FAILED/TIMED_OUT/…) |
| `device_events` | Sensor/controller status history, used for uptime and flapping detection |
| `decisions` | Every optimizer proposal + safety gate verdict + reasons (the explainability log) |
| `anomalies` | Detected anomalies with severity, what/why/action, open/acknowledged/resolved |
| `audit_log` | Append-only operational history |
| `processed_events` | Idempotency keys (retention-pruned) |

## 4. Data flow: one sensor event
1. A sensor POSTs `VEHICLE_ARRIVED`. The event is validated, deduplicated by `event_id`, and checked for sequence and staleness.
2. A `vehicle_passages` row is inserted and an audit entry written.
3. The engine tick runs: the optimizer scores the phases and produces a **proposal + reasons**.
4. The safety gate validates the proposal against the current desired/actual state. It is approved or rejected, and the verdict is stored in `decisions`.
5. If approved, the state machine advances one stage and a command is sent to the controller.
6. The controller ACKs. The actual state is updated. A mismatch or NACK triggers DEGRADED (ALL RED).
7. The anomaly, risk and health engines re-evaluate. The dashboard polls `/status`, `/alerts` and `/analytics`.

## 5. Scalability path
- Single site: Flask + SQLite/PostgreSQL, one engine process per site.
- Multi-site SaaS: a site gateway at the edge runs the safety core locally, so safety never depends on internet
  connectivity. The cloud receives an event stream for analytics, prediction and the assistant.
- The controller adapter moves from the REST simulator to MQTT, and later Modbus/PLC.
