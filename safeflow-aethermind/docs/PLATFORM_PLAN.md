# SafeFlow — Factory In & Out Command Centre: Plan

Status: **plan only**. No backend code exists yet; the build starts Dec 11, 2026.

> **Rule check (Aethermind 5.2 / 5.3).** Nothing from any earlier project is reused or copied. Everything is
> written from scratch in the build window.

**Scope decision.** The product is about what **enters and leaves** the factory: vehicles, goods, stock and
deliveries. Road traffic, junctions and signal control are **out of scope**.

**One-line story:** one screen that shows everything coming into and going out of the factory, and tells
management what needs attention.

**Design principle: overview first, detail on demand.** Every number and every block on the main screen can be
selected to see the vehicle, shipment or stock item behind it.

---

## A. Features
| Module | What it does |
|---|---|
| Gate | Records every vehicle in and out; checks licence and documents on arrival; holds non-compliant vehicles |
| Inbound | Shipment arrives → unloaded → stored; stock rises automatically |
| Inventory | Stock by product and warehouse, reserved quantity, reorder level, batches and expiry |
| Outbound | Delivery order → loading → dispatch → delivered; stock falls automatically |
| Trade and value | Imports and exports by country; value dispatched (derived from shipments) |
| Alerts | One list across modules: held vehicle, delivery at risk, low stock, expiry, licence expiring |
| Assistant | Answers site questions from database queries, in English and Bangla |
| Command centre | KPIs, site flow map, alerts, activity feed, boards, gate log, daily review |

## B. Data model
Imports, exports and deliveries are **one `shipments` table** with a direction.
```
factories ─┬─ zones (GATE | WAREHOUSE | PRODUCTION | PACKAGING | LOADING)
           └─ managers (department)

vehicles (reg_no, type, company, driver_name, state, current_zone)
compliance_documents (vehicle_id, kind, number, expires_on)   → status computed: VALID / EXPIRING / EXPIRED / MISSING
gate_events (vehicle_id, gate_zone_id, direction IN | OUT | HELD, at, check_result)   → never deleted

products (sku, name, category RAW | WIP | FINISHED, unit, unit_value, reorder_level)
stock_batches (product_id, warehouse_zone_id, batch_no, qty, reserved_qty, produced_on, expires_on)
stock_moves (batch_id, shipment_id, qty, kind IN | OUT | DAMAGE | ADJUST, at)

orders (reference, customer, product_id, qty, value, due_at, status)
shipments (direction INBOUND | OUTBOUND, order_id?, vehicle_id, product_id, qty, counterparty, country,
           gate_zone_id, target_zone_id, manager_id, expected_at, arrived_at, departed_at, delivered_at, value, status)

alerts (kind, severity, what, why, action, entity_ref, status)
events (at, kind, entity_ref, message)        ← activity feed and audit
processed_events                              ← idempotency for incoming gate and warehouse events
```
- **Revenue is derived** from delivered outbound shipments. No separate ledger unless invoicing is built.
- **Multi-factory** is supported by `factory_id` on site tables. The demo runs one factory.

## C. Where the intelligence is
Each item changes something an operator sees, and each explains itself.
| Capability | Method | Output |
|---|---|---|
| Stock-out projection | Daily use rate from `stock_moves` vs. stock on hand and incoming shipments | "Cotton yarn reaches critical level in about 3 days" |
| Delivery delay risk | Time left to the due time vs. typical loading and gate times for that product and dock | "D-204 may miss its 16:30 dispatch" |
| Expiry warning | Batch expiry dates vs. planned dispatches | "Batch B-112 expires before its planned dispatch" |
| Compliance check | Document dates at the gate | Hold, with the reason |
| Unusual activity | Vehicle on site far longer than normal; quantity received differs from the order | Alert with what / why / action |
| Assistant | Intent router → read-only queries → templated answer (optional LLM phrasing, EN/BN) | Answers that cite the records used |

Rules and statistics only. No claim of a trained model until there is real data to train one.

## D. Reduced or cut
| Idea | Decision |
|---|---|
| Roads, junctions, signals, route choice | Out of scope |
| Coupon / reference module | One `reference` field on orders |
| Five role dashboards | A role switch that filters the navigation |
| Financial module | Value cards derived from shipments, labelled demo data |
| Multiple factories | Schema-ready, one factory seeded |
| Temperature monitoring | A field only; no sensors, so no claim |

## E. Build order (Dec 11–20)
| Day | Theme | Done when |
|---|---|---|
| D1 | Skeleton and data model | App factory, all tables, seed script for one factory |
| D2 | Site state API | Read endpoints for KPIs, zones, vehicles, shipments and stock |
| D3 | Gate | Gate events with idempotency, vehicle lifecycle, compliance check and hold |
| D4 | Inbound and inventory | Unload → stock in; batches, reservations, reorder levels |
| D5 | Outbound | Order → shipment → load → dispatch → delivered; stock out |
| D6 | Command centre | KPI bar, flow map, boards, activity feed wired to the API |
| D7 | Alerts and projections | Stock-out, delay risk, expiry, licence expiry, unusual activity |
| D8 | Assistant | Intent router + read-only query tools (EN/BN) |
| D9 | Gate log, review, roles | Full gate log, daily review charts, role switch, operator sign-in |
| D10 | Harden and ship | Seeded demo scenario, tests, docs, deployment, backup recording |

Commits on at least 8 of the 10 days; each member pushes from their own account.

## F. Screens
```
Rail:  Overview · Gate log · Review
Overview   KPI bar · site flow map (gates → warehouses → production → dock → export gate, vehicles at each)
           · needs attention · site activity · inbound / outbound / inventory boards · trade · assistant
Gate log   Every vehicle in, out or held today, with the licence check result
Review     Vehicles in and out by hour · goods received and dispatched · who handled what · day totals
Details    Select a zone or vehicle → side panel with stock, vehicles there, shipment, licence, responsible manager
```

## G. Demo (about 4 minutes; matches the mockup walkthrough)
| Time | Step | Shows |
|---|---|---|
| 0:00 | Site overview | The whole factory on one screen |
| 0:40 | Gate check | A truck with an expired licence is held; its shipment is flagged; alert with action |
| 1:30 | Stock received | Unloading ends; stock rises; the low-stock warning clears; the empty truck checks out |
| 2:20 | Delivery dispatched | Out count, pending, stock, exports and value all update together |
| 3:00 | Daily review | In and out by hour, goods received and dispatched, who handled what |
| 3:30 | Assistant | Three questions, one in Bangla; answers cite the records used |

## H. Architecture
```
 Gate desk / scanners      Warehouse and dock staff        Managers (web)
        │ gate events            │ unload, load, stock            │
        ▼                        ▼                                ▼
 ┌────────────── API layer: validation · idempotency · sign-in ──────────────┐
 │  GATE                    LOGISTICS                 INVENTORY              │
 │  vehicle lifecycle       shipments · orders        products · batches     │
 │  compliance check        inbound / outbound        reservations · moves   │
 │        └──────────────┬──────────┴────────────┬──────────┘                │
 │                       ▼                       ▼                           │
 │   INTELLIGENCE: stock-out and expiry projection · delay risk ·            │
 │                 unusual activity · alert engine                           │
 │   ASSISTANT: intent router → read-only queries → templated answer         │
 └───────────────────────┬───────────────────────────────────────────────────┘
                         ▼
            Database (section B)  →  Command centre UI
```

## SDG note
Pick one primary target for the pitch and show a measurable indicator:
- **9.4** (resource-efficient industry): less waiting and fewer wasted trips at the gate and dock.
- **12.3** (reduce losses along supply chains), if expiry tracking for perishable goods is in scope.
- **8.8** (safe working environments) is weaker now that traffic safety is out of scope.
