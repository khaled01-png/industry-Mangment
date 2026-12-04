> **Superseded.** This file describes the earlier traffic-control concept. The current plan is [PLATFORM_PLAN.md](PLATFORM_PLAN.md).

# SafeFlow — Demo Scripts

Message arc: **PROBLEM → INTELLIGENCE → SAFETY → IMPACT**

## A. Demo Day live product demo (8 minutes)
| Time | Step | What to show | What to say |
|---|---|---|---|
| 0:00 | Hook | Dashboard, normal shift | "Factory campuses mix trucks, forklifts and thousands of workers at fixed-time junctions. SafeFlow makes them safe and measurable." |
| 0:45 | Truck surge | Inject an East dock truck batch | The congestion score climbs to about 80 and a queue-spike anomaly appears with what/why/action |
| 1:45 | Explainability | Recommendation card | "It switched to East–West because of score 82, 41 s wait, 4 trucks and 1.7× pressure. No black box." |
| 2:30 | Assistant | Ask "Why is East–West green?" and the same question in Bangla | Answers cite the tools and records they used |
| 3:30 | Emergency | Inject a fire tender from North | Preemption through ALL_RED. Time-to-green recorded |
| 4:30 | Safety gate | Trigger the unsafe-proposal test | Rejection shown in the log: "AI can't bypass safety" |
| 5:15 | Failure | Controller NACK | DEGRADED, everything ALL RED, CRITICAL alert, technician recommendation |
| 6:00 | Analytics | KPI cards and trends | Wait, throughput, emergency stats, sensor uptime |
| 6:45 | What-if | Shift-peak scenario, fixed-time vs SafeFlow | Clearly labelled "Simulation Result (seed N)" |
| 7:30 | Close | | Impact recap, plus the SDG 8.8 link |

Backup: a recorded run of the same script in case the venue network or laptop fails.

## B. Round 1 video (3 minutes, follows rule 3.3)
| Time | Content |
|---|---|
| 0:00–0:30 | Team, product name, problem (worker safety + congestion on factory campuses in Bangladesh) |
| 0:30–2:25 | Walk through the mockup scenes 1→5, then the architecture diagram (safety gate > optimizer > AI) and the tech stack |
| 2:25–2:45 | SDG 8.8: safe working environments, plus the measurable indicators |
| 2:45–3:00 | Go-to-market: pilot with 1–2 factories / EPZ, then SaaS per junction |

## C. Judge-facing key innovation points
1. A safety gate that provably outranks AI, with rejections shown live.
2. Every decision explained in numbers.
3. Predictive and anomaly intelligence built on our own data pipeline, not a prompt wrapper.
4. A grounded Bangla/English ops assistant.
5. Reproducible what-if simulation for honest impact claims.
