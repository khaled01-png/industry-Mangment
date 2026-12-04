> **Superseded.** This file describes the earlier traffic-control concept. The current plan is [PLATFORM_PLAN.md](PLATFORM_PLAN.md).

# SafeFlow — Safety Architecture

`SAFETY GATE > RULES > OPTIMIZER > AI`

## Invariants (enforced by a pure `safety_gate.validate(phases, prev_desired, new_desired, actual)`)
1. At most one phase is GREEN at any time.
2. While a phase is GREEN or YELLOW, every conflicting direction is RED.
3. A phase may only become GREEN if the **previous desired** state had all conflicting directions RED,
   **and** the controller has **confirmed** (ACK) all RED. That confirmation is the ALL_RED interlock.
4. The stage sequence is always GREEN → YELLOW (≥ yellow time) → ALL_RED (≥ clearance time) → GREEN. Stages are never skipped.
5. No GREEN is ever requested while the junction is DEGRADED or the actual state is UNKNOWN.

Any violation is **rejected**, logged as `SAFETY_GATE_REJECTED`, and the current safe sequence continues.

## Fail-safe behaviour
| Situation | Response |
|---|---|
| Controller NACK / FAILED | DEGRADED: desired → ALL RED, pending commands cancelled, CRITICAL alert |
| No ACK within timeout | 1 retry, then DEGRADED |
| ACK reports a different state | DEGRADED, keep reported actual state for diagnosis |
| Controller OFFLINE | DEGRADED until reconnect + successful ALL_RED resync ACK |
| Backend restart | Actual state → UNKNOWN, pending commands abandoned, ALL_RED resync before any GREEN |
| Sensor offline | Direction falls back to predictor baseline. Flagged in health and alerts |
| Emergency | Served through the normal safe sequence. Pre-empts manual/auto but never the gate |
| Manual override | Safe sequence only. Refused while DEGRADED. Auto-expires |

## Input safety
Strict schema validation, idempotent `event_id`, per-direction sequence numbers, stale/delayed timestamp handling,
and server time as the authoritative wait clock.

## Planned tests (Dec 11–20)
- Property test: random proposal streams never produce an unsafe desired state.
- An optimizer proposal to go GREEN during YELLOW is rejected.
- An AI/assistant cannot call any signal-changing tool (the tool registry is read-only).
- NACK, timeout, mismatch and offline each lead to DEGRADED and ALL RED.
- Restart never trusts the previous actual state.
- An emergency during manual override is served safely, and manual resumes afterwards.
