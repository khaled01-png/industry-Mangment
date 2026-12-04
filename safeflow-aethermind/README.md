# SafeFlow — Factory In & Out Command Centre

> One screen for everything entering and leaving a factory: vehicles, goods, stock and deliveries.

**Aethermind 2026 · Category 2.5 Industry & Enterprise Automation**

> **Round 1 status:** this repository contains **only a static frontend mockup and documentation**, as Aethermind
> rule 5.3 requires. All backend, database and AI code will be written from scratch during the official build
> window (Dec 11–20, 2026). See [docs/PLATFORM_PLAN.md](docs/PLATFORM_PLAN.md).

**Live mockup:** https://nasirul-islam-chowdhury.github.io/safeflow-aethermind/

## 1. Problem
In a large garment or manufacturing factory, what comes in and what goes out is tracked in separate places:
a paper register at the gate, a spreadsheet in the warehouse, phone calls to dispatch. Management can't answer
simple questions quickly:
- Which vehicles are inside right now, and should they be?
- What arrived today, from whom, and has it reached the warehouse?
- What is due out, and which delivery is going to be late?
- Which materials are about to run out?
- Was that truck's licence valid when the gate let it in?

> TODO (team): add sourced, Bangladesh-specific evidence: interviews with factory admin, gate and warehouse
> staff; how gate registers and stock are kept today; the cost of late dispatches. Don't use unsourced figures.

## 2. Solution
SafeFlow records every gate entry, unloading, stock change and dispatch in one place, and shows the whole
factory on one screen:
1. **Command centre:** vehicles on site, in and out today, pending deliveries, stock level and value dispatched.
2. **Site flow map:** gates, warehouses, production, packaging and the loading dock, with the vehicles at each.
3. **Gate check:** a vehicle's licence and documents are checked on arrival; a non-compliant vehicle is held.
4. **Connected records:** when unloading finishes, stock rises; when a delivery leaves, stock, export figures
   and value update together.
5. **Needs attention:** one ranked list across compliance, deliveries and inventory. Each item says what
   happened, why it matters and what to do.
6. **Gate log and daily review:** every vehicle in and out, goods received and dispatched, trade by country.
7. **Assistant:** answers questions about the site from its records, in English and Bangla.

### Control tower layer (in the mockup)
The mockup now runs on one linked set of demo records: location → shipment → product → order → delivery →
vehicle → zone. A small rules file (`mockup/engine.js`) derives everything else from those records:
- **Track & trace:** search a shipment, order, product or vehicle; see "where is it now" as
  country › city › port or facility › zone, plus the full journey with completed, current, delayed and planned stages.
- **Predicted time:** schedule + known delay causes, with the causes listed.
- **Projected stock:** on hand + incoming that arrives in time − reserved.
- **Orders and revenue at risk:** an order is at risk if its delivery is predicted late or a material it needs falls short.
- **Risk centre and incident room:** ranked incidents with what, why, what is affected, value at risk and actions.
- **Manager actions:** one click edits the records, and every screen recalculates.
- **What-if simulator:** runs the same rules on a copy of the records, with and without a fix.
- **Recommendations:** a free compliant truck for a delivery; a less busy gate for inbound vehicles.
- **Operations copilot:** answers from the same records and lists the records it used.

These are explainable rules on invented data, written in the browser for the prototype. They are not a trained
model, and the real engine will be written server-side in the build window.

## 3. Repository contents (Round 1)
```
mockup/                  Static UI prototype (HTML/CSS/JS, mock data only)
docs/PLATFORM_PLAN.md    Current plan: features, data model, build order, demo script
docs/ (other files)      Earlier traffic-control concept; superseded, kept for reference
```

## 4. Running the mockup
Open `mockup/index.html` in a browser, or serve the folder:
```bash
cd mockup && python3 -m http.server 8080
```
The page opens on the latest state of the demo day (15:40): one truck held at the gate, one yarn shipment
delayed at the port, and two orders at risk. Open an incident and apply its recommended action to see every
screen recalculate.
Select any zone or vehicle on the map, or any table row, for details.
**All companies, people, vehicles, quantities and values in the mockup are invented demo data.**

## 5. Planned tech stack (built Dec 11–20)
Python 3.11, Flask, SQLAlchemy, PostgreSQL/SQLite, and pytest. The frontend is vanilla JS with three.js for the 3D site view and hand-written SVG charts.
An optional LLM (Claude API) only phrases assistant answers from query results.

## 6. AI & third-party tool disclosure (rule 7.2)
- **Claude Code (Anthropic)** helped draft this README, the docs and the static mockup.
- **three.js** r128 (MIT), loaded from cdnjs, draws the 3D factory site. If it can't load, the page falls back to a flat diagram.
- **Google Fonts** (Barlow, Barlow Condensed, IBM Plex Mono; SIL Open Font License) are used in the mockup.
- No AI-generated images or videos are used. If any are added, they will be labelled.

## 7. License
MIT. See [LICENSE](LICENSE).
