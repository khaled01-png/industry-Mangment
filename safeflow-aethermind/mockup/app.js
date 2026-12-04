// Round 1 static prototype. This file only draws. Records live in mock-data.js; every derived
// fact (risk, ETA, projected stock, revenue at risk) comes from engine.js. Nothing is hardcoded twice.
(function () {
  const M = window.SAFEFLOW_MOCK, E = window.SafeFlowEngine, L = M.locations;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const byId = (list, id) => list.find((x) => x.id === id);
  const TONE = { VALID: "go", OK: "go", Delivered: "go", Stored: "go", Dispatched: "go", HEALTHY: "go", OUT: "info", IN: "info", LOW: "info",
    EXPIRING: "caution", "At risk": "caution", "AT RISK": "caution", WARNING: "caution", "Waiting to load": "caution", Delayed: "caution", HIGH: "caution", MEDIUM: "caution",
    EXPIRED: "stop", CRITICAL: "stop", Held: "stop", HELD: "stop", "Held at gate": "stop", SHORTFALL: "stop", BLOCKED: "stop", "Broken down": "stop", INFO: "info" };
  const tone = (k) => TONE[k] || "info";
  const badge = (text, t) => `<span class="badge ${t || tone(text)}">${esc(text)}</span>`;
  const VIEWS = ["overview", "trace", "risk", "whatif", "gate", "review"];
  const TITLES = { overview: "Command centre", trace: "Track & trace", risk: "Risk centre", whatif: "What-if simulator", gate: "Gate log", review: "Daily review" };
  let D = null, X = null, idx = 0, cur = "overview", board = "inbound", gate = "ALL", open = null, typing = null, lastQ = 0, applied = [], sel = "ship:IN-2050", scn = 0, find = "";

  const clone = (o) => JSON.parse(JSON.stringify(o));
  // State = starting records + walkthrough steps so far + manager actions taken.
  function stateAt(i) {
    const d = clone(M.factory);
    for (let k = 1; k <= i; k++) if (M.steps[k].apply) M.steps[k].apply(d);
    d.now = M.steps[i].now;
    applied.forEach((key) => runAction(d, key, M.steps[i].clock));
    return d;
  }
  function runAction(d, key, t) {
    if (key.startsWith("assign:")) { const v = E.assignVehicle(d, key.slice(7)); if (v) d.timeline.unshift([t, "Manager action", `${v.id} assigned to ${key.slice(7)}`]); return; }
    const a = M.actions[key]; if (a && a.ok(d)) a.apply(d, t);
  }
  const zoneName = (id) => byId(D.zones, id).name;
  const ships = () => D.inbound.concat(D.outbound);
  const shipOf = (id) => byId(ships(), id);

  // ================================================================ indicators
  function spark(arr) {
    const w = 68, h = 24, min = Math.min(...arr), max = Math.max(...arr), r = max - min || 1;
    const pts = arr.map((v, i) => [(i / (arr.length - 1)) * w, h - 3 - ((v - min) / r) * (h - 6)]);
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="var(--text-3)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${w}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="3" fill="var(--tone)"/></svg>`;
  }
  function drawKpis() {
    const k = D.kpi, t = X.total, today = D.outbound.filter((s) => X.ships[s.id].late).length;
    const items = [
      ["Vehicles on site", k.vehicles, t.held ? "stop" : "go", t.held ? `${t.held} held at gate` : "All cleared at gate", ""],
      ["In today", k.inbound, "info", `${D.inbound.filter((x) => !["Scheduled", "Stored", "At port", "In transit", "Arriving"].includes(x.status)).length} being handled now`, ""],
      ["Out today", k.outbound, "info", "Since 06:00", spark(D.trend.outbound)],
      ["Pending deliveries", k.pending, today ? "caution" : "go", today ? `${today} running late` : "All on schedule", ""],
      ["Stock level", `${k.stock}<small>%</small>`, t.crit ? "stop" : t.low ? "caution" : "go", `${t.low} low, ${t.crit} critical`, spark(D.trend.stock)],
      ["Dispatched today", esc(k.value), "info", "Demo data", ""]
    ];
    $("kpis").innerHTML = items.map(([l, v, tn, sub, sp]) => `<div class="kpi ${tn}"><div class="kpi-l">${l}</div><div class="kpi-row"><div class="kpi-v">${v}</div>${sp}</div><div class="kpi-s"><i class="dot"></i>${sub}</div></div>`).join("");
    const tw = [
      ["Active shipments", t.active, "info", "In and out", "trace"], ["Delayed or held", t.delayed, t.delayed ? "caution" : "go", t.delayed ? `Average ${E.fmtD(t.avgDelay || 0)} late` : "None", "risk"],
      ["Orders at risk", t.ordersAtRisk, t.ordersAtRisk ? "stop" : "go", `of ${D.orders.filter((o) => X.orders[o.id].open).length} open`, "risk"],
      ["Revenue at risk", E.money(t.rar), t.rar >= 10 ? "stop" : t.rar ? "caution" : "go", `of ${E.money(t.open)} open orders`, "risk"],
      ["Projected shortfalls", t.short, t.short ? "stop" : "go", t.short ? "Stock won't cover orders" : "Stock covers orders", "risk"],
      ["Critical incidents", t.critical, t.critical ? "stop" : "go", `${t.incidents} open in total`, "risk"]
    ];
    $("tower").innerHTML = tw.map(([l, v, tn, sub, go]) => `<button class="kpi ${tn}" data-view="${go}"><div class="kpi-l">${l}</div><div class="kpi-v">${v}</div><div class="kpi-s"><i class="dot"></i>${sub}</div></button>`).join("");
  }

  // ================================================================ site map (3D, with flat fallback)
  function zoneMark(z) {
    const gateZ = z.kind === "GATE", w = gateZ ? 132 : 168, h = 92, vs = D.vehicles.filter((v) => v.at === z.id);
    const shown = vs.slice(0, vs.length > 3 ? 2 : 3);
    let chips = shown.map((v, i) => { const t = v.licence === "EXPIRED" ? "stop" : v.licence === "EXPIRING" ? "caution" : "";
      return `<g class="chip ${t}" data-open="vehicle:${v.id}" tabindex="0" role="button" aria-label="${v.id} ${esc(v.type)}, ${esc(v.state)}" transform="translate(${12 + i * 49} 60)"><rect width="45" height="21" rx="10.5"/><text x="22.5" y="14.5" text-anchor="middle">${v.id}</text></g>`; }).join("");
    if (vs.length > shown.length) chips += `<text class="more" x="${12 + shown.length * 49 + 4}" y="74.5">+${vs.length - shown.length}</text>`;
    if (!vs.length) chips = `<text class="more" x="12" y="74.5">No vehicles</text>`;
    const side = gateZ ? `<text class="z-num" x="${w - 12}" y="34" text-anchor="end">${z.count}</text><text class="z-kind" x="${w - 12}" y="48" text-anchor="end">${z.dir} TODAY</text>`
      : `<text class="z-num sm" x="${w - 12}" y="29" text-anchor="end">${z.fill}%</text><rect x="12" y="45" width="${w - 24}" height="3.5" rx="1.75" class="z-track"/><rect x="12" y="45" width="${((w - 24) * z.fill) / 100}" height="3.5" rx="1.75" class="z-fill ${z.kind === "WAREHOUSE" && z.fill < 40 ? "caution" : ""}"/>`;
    return `<g class="zone ${z.kind.toLowerCase()}${gateZ ? " " + z.dir.toLowerCase() : ""}${open === "zone:" + z.id ? " sel" : ""}" data-open="zone:${z.id}" tabindex="0" role="button" aria-label="${esc(z.name)}" transform="translate(${z.x - w / 2} ${z.y - h / 2})">
      <rect class="z-box" width="${w}" height="${h}" rx="11"/><text x="12" y="24" class="z-name">${esc(z.name)}</text>${gateZ ? "" : `<text x="12" y="38" class="z-kind">${z.kind}</text>`}${side}${chips}</g>`;
  }
  let S3 = null;
  function drawMap() {
    if (S3 === null) { S3 = (window.SafeFlowSite3D && window.SafeFlowSite3D($("site3d"))) || false; if (S3) $("site3d").parentNode.classList.add("is3d"); }
    if (S3) return S3.update(D);
    $("site-map").innerHTML = `${D.links.map((l) => `<path class="lk" d="${l.d}" stroke-width="${l.w}"/><path class="lk-dash" d="${l.d}"/>`).join("")}${D.zones.map(zoneMark).join("")}`;
  }

  // ================================================================ shared pieces
  const alertLi = (n) => `<li class="alert ${tone(n.sev)}"><div><span class="sev">${n.sev} · ${esc(n.kind).toUpperCase()}${n.rev ? ` · ${E.money(n.rev)} AT RISK` : ""}</span>
    <h3>${esc(n.what)}</h3><dl><dt>Why</dt><dd>${esc(n.why)}</dd><dt>Do</dt><dd>${esc(n.do)}</dd></dl><button class="link" data-open="inc:${n.id}">Open incident →</button></div></li>`;
  const crumbs = (path) => path.map((p) => `<span class="cr">${p.type === "COUNTRY" ? `<i>${p.code}</i>` : ""}${esc(p.name)}</span>`).join("<b>›</b>");
  const inFactory = (path) => path.some((p) => p.id === "FA");
  const coords = (path) => { const p = path.slice().reverse().find((q) => q.lat != null); return p ? `${p.lat.toFixed(2)}° N, ${p.lon.toFixed(2)}° E · ${inFactory(path) ? "factory site, " : ""}${esc(p.name)}` : ""; };
  // Inside the factory, say so first; the country and city are only the site's address.
  const inside = (path) => `<p class="inside"><i class="dot go"></i>Inside ${esc(M.factory.name)} · <b>${esc(path[path.length - 1].name)}</b></p><div class="addr">Site address</div>`;
  function whereHtml(x) {
    const w = x.where, s = x.s;
    const body = w.planned ? `<div class="crumbs">${crumbs(w.path)}</div><p>Not started. ${esc(s.path[0].t || "Planned")}.</p>`
      : w.transit ? `<p class="transit">In transit · ${esc(w.transit.leg)}${w.transit.note ? ` (${esc(w.transit.note)})` : ""}</p><div class="crumbs">${crumbs(w.from || [])}</div><div class="to">to</div><div class="crumbs">${crumbs(w.to || [])}</div>`
        : `${inFactory(w.path) ? inside(w.path) : ""}<div class="crumbs">${crumbs(w.path)}</div>${coords(w.path) ? `<p class="geo">${coords(w.path)}</p>` : ""}`;
    return `<div class="wherenow"><div class="eyebrow">Where is it now?</div>${body}</div>`;
  }
  function etaRows(x) {
    const s = x.s, word = x.dir === "IN" ? "arrival" : "dispatch";
    if (x.done) return row("Status", badge(s.status));
    return row(`Scheduled ${word}`, E.fmtT(s.sched)) + row(`Predicted ${word}`, x.held ? badge("On hold", "stop") : `${E.fmtT(x.pred)}${x.delay >= 1 ? ` <span class="${x.late ? "late" : "muted"}">+${E.fmtD(x.delay)}</span>` : ""}`)
      + (x.reasons.length ? row("Because", x.reasons.map((r) => `${esc(r.r)} (+${E.fmtD(r.m)})`).join("<br>")) : "") + (x.held ? row("Because", "Vehicle held at the gate") : "");
  }
  function journey(stages) { // stages: [{p, state}]
    return `<ol class="journey">${stages.map(({ p, state, tag }) => { const path = p.loc ? E.locPath(L, p.loc) : null;
      return `<li class="${state}"><i></i><div><b>${p.loc ? esc(L[p.loc].name) : esc(p.leg)}</b><span>${path ? esc(path.slice(0, -1).map((q) => q.name).reverse().join(", ")) : esc(p.note || "")}</span></div>
        <em>${{ done: p.t || "Done", now: "Now", late: "Delayed", held: "Held", plan: "Planned" }[state]}${tag ? `<small>${tag}</small>` : ""}</em></li>`; }).join("")}</ol>`;
  }
  function stagesOf(s, tag) { const x = X.ships[s.id];
    return s.path.map((p, i) => ({ p, tag, state: x.done && s.status !== "Dispatched" ? "done" : i < s.at ? "done" : i === s.at ? (x.held ? "held" : x.late ? "late" : "now") : "plan" })); }

  // ================================================================ overview lists
  function drawAttention() {
    const list = X.incidents;
    $("att-count").textContent = list.length ? `${list.length} open` : "";
    $("attention").innerHTML = list.length ? list.slice(0, 4).map(alertLi).join("") + (list.length > 4 ? `<li><button class="link" data-view="risk">All ${list.length} in the Risk centre →</button></li>` : "")
      : '<li class="calm go"><i class="dot"></i>All clear. Nothing needs your attention.</li>';
  }
  function table(head, rows) { return `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`; }
  function invNote(i) {
    if (i.short) return `Short by ${E.num(-i.projected, i.p.unit)} for ${i.resOrders.map((o) => o.id).join(", ")}`;
    if (i.onhand !== "OK") return `About ${i.cover.toFixed(1)} days of cover`;
    return i.inc.length ? `${i.inc.map((s) => s.id).join(", ")} arriving` : i.reserved ? `Reserved for ${i.resOrders.map((o) => o.id).join(", ") || "production"}` : "";
  }
  function drawBoard() {
    document.querySelectorAll("#board-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.board === board)));
    if (board === "inventory") {
      $("board").innerHTML = table(["Product", "Warehouse", "On hand", "Level", "Incoming", "Reserved", "Projected", "Status"], D.inventory.map((p) => { const i = X.inv[p.sku], st = i.short ? "SHORTFALL" : i.onhand === "OK" ? "HEALTHY" : i.onhand;
        return `<tr data-open="zone:${p.wh}" tabindex="0"><td><b>${esc(p.name)}</b><small>${p.sku} · ${p.cat}</small></td><td>${zoneName(p.wh)}</td><td class="n">${E.num(p.cur, p.unit)}</td>
        <td><span class="lvl ${i.onhand === "CRITICAL" ? "stop" : i.onhand === "LOW" ? "caution" : ""}"><i style="width:${Math.min(i.level, 100)}%"></i></span></td>
        <td class="n">${i.incoming ? "+" + E.num(i.incoming, p.unit) : "—"}${i.insecure.length ? `<small class="late">${E.num(i.incoming - i.secureIn, p.unit)} not in time</small>` : ""}</td><td class="n">${i.reserved ? "−" + E.num(i.reserved, p.unit) : "—"}</td>
        <td class="n"><b class="${i.short ? "late" : ""}">${E.num(i.projected, p.unit)}</b></td><td>${badge(st, st === "LOW" ? "caution" : null)}<small>${esc(invNote(i))}</small></td></tr>`; }));
      return;
    }
    const inb = board === "inbound";
    $("board").innerHTML = table([inb ? "Shipment" : "Delivery", "Vehicle", "Product", "Qty", inb ? "From" : "To", "Time", "Status"],
      D[board].map((s) => `<tr data-open="ship:${s.id}" tabindex="0"><td><b>${s.id}</b><small>${esc(s.party)}</small></td><td>${s.vehicle || "—"}</td><td>${esc(s.product)}</td><td class="n">${s.qty}</td><td>${s.country}</td><td class="n">${s.time}</td><td>${badge(X.ships[s.id].label)}</td></tr>`));
  }
  function drawLog() {
    const tn = { Compliance: "stop", Inventory: "caution", "Supply chain": "caution", "Gate in": "info", "Gate out": "go", Delivery: "go", "Manager action": "go" };
    $("site-log").innerHTML = D.timeline.slice(0, 9).map(([t, k, m]) => `<li><time>${t}</time><i class="dot ${tn[k] || "info"}"></i><span><b>${k}</b> ${esc(m)}</span></li>`).join("");
  }
  function drawTrade() {
    const col = (title, rows) => { const max = Math.max(...rows.map((r) => r[1])); return `<div><div class="eyebrow">${title}</div>${rows.map(([c, n]) => `<button class="tr-row" data-open="country:${c}"><span>${c}</span><span class="tr-bar"><i style="width:${(n / max) * 100}%"></i></span><b>${n}</b></button>`).join("")}</div>`; };
    $("trade").innerHTML = col("Imports from", D.trade.imports) + col("Exports to", D.trade.exports);
  }
  function drawGate() {
    document.querySelectorAll("#gate-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.gate === gate)));
    const rows = D.gatelog.filter((g) => gate === "ALL" || g.dir === gate);
    $("gate-board").innerHTML = rows.length ? table(["Time", "Direction", "Vehicle", "Company", "Cargo", "Gate", "Licence check"], rows.map((g) => `<tr><td class="n">${g.t}</td><td>${badge(g.dir, g.dir === "HELD" ? "stop" : g.dir === "OUT" ? "go" : "info")}</td><td><b>${g.vehicle}</b></td><td>${esc(g.company)}</td><td>${esc(g.cargo)}</td><td>${g.gate}</td><td>${badge(g.check)}</td></tr>`))
      : '<p class="empty-row">No vehicles in this group today.</p>';
  }

  // ================================================================ review (unchanged)
  function drawReview() {
    const R = D.review, el = $("c-flow"), W = Math.max(el.clientWidth, 280), H = 240, l = 30, r = 12, t = 16, b = 26, max = 5;
    const step = (W - l - r) / R.hours.length, bw = Math.min(step * 0.3, 18), y = (v) => t + (1 - v / max) * (H - t - b);
    const grid = [0, max].map((v) => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("");
    const bars = R.hours.map((h, i) => { const cx = l + step * (i + 0.5);
      return `<rect x="${cx - bw - 1.5}" y="${y(R.vin[i])}" width="${bw}" height="${y(0) - y(R.vin[i])}" rx="2" fill="#ECEEF1"><title>${h}:00 · ${R.vin[i]} in</title></rect>
        <rect x="${cx + 1.5}" y="${y(R.vout[i])}" width="${bw}" height="${y(0) - y(R.vout[i])}" rx="2" fill="#666D78"><title>${h}:00 · ${R.vout[i]} out</title></rect><text x="${cx}" y="${H - 6}" text-anchor="middle">${h}</text>`; }).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vehicles in and out by hour">${grid}${bars}</svg>`;
    const goods = (rows) => rows.map(([n, q, c]) => `<li><b>${esc(n)}</b><span>${c}</span><em>${q}</em></li>`).join("");
    $("g-in").innerHTML = goods(R.received); $("g-out").innerHTML = goods(R.dispatched);
    $("mgr").innerHTML = R.managers.map(([n, a, d]) => `<div class="mgr"><div><span>${esc(n)}</span><b>${d}<small> / ${a}</small></b></div><span class="tr-bar"><i style="width:${(d / a) * 100}%"></i></span></div>`).join("");
    $("stats").innerHTML = R.stats.map(([v, lab]) => `<div><b>${esc(v)}</b>${lab}</div>`).join("");
  }

  // ================================================================ track & trace
  function traceItems() {
    const q = find.trim().toLowerCase();
    const items = ships().map((s) => ({ ref: "ship:" + s.id, id: s.id, sub: `${s.product} · ${s.qty}`, tag: X.ships[s.id].label, hay: [s.id, s.product, s.sku, s.vehicle, s.party, s.country, s.order].join(" ") }))
      .concat(D.orders.map((o) => ({ ref: "order:" + o.id, id: o.id, sub: `${o.customer} · ${o.product}`, tag: X.orders[o.id].atRisk ? "At risk" : o.status, hay: [o.id, o.customer, o.product, o.ship].join(" ") })));
    return q ? items.filter((i) => i.hay.toLowerCase().includes(q)) : items;
  }
  function drawTrace() {
    const items = traceItems();
    $("trace-list").innerHTML = items.length ? items.map((i) => `<button data-trace="${i.ref}" aria-pressed="${i.ref === sel}"><b>${i.id}</b><span>${esc(i.sub)}</span>${badge(i.tag)}</button>`).join("") : '<p class="fine">Nothing matches that search.</p>';
    const [kind, id] = sel.split(":"), el = $("trace-detail");
    if (kind === "order") {
      const o = byId(D.orders, id); if (!o) return (el.innerHTML = "");
      const xo = X.orders[id], del = shipOf(o.ship), feeds = o.needs ? D.inbound.filter((s) => s.sku === o.needs.sku && s.status !== "Stored") : [];
      const feed = feeds.find((s) => !X.ships[s.id].secure) || feeds[0];
      const stages = (feed ? stagesOf(feed, feed.id) : []).concat(del ? stagesOf(del, del.id) : []);
      el.innerHTML = `<div class="panel-h"><div><div class="eyebrow">Order · ${esc(o.customer)}</div><h2 class="big">${o.id}</h2></div><div class="sh-badges">${badge(o.status)}${xo.atRisk ? badge("At risk", "stop") : ""}</div></div>
        <div class="tr-grid"><div>${del ? whereHtml(X.ships[del.id]) : ""}<dl class="sh-dl">${row("Product", `${esc(o.product)} · ${o.qty}`)}${row("Value", E.money(o.value))}${row("Promised", esc(o.promised))}${row("Delivery", `<button class="link in" data-trace="ship:${o.ship}">${o.ship}</button>`)}
          ${o.needs ? row("Needs", `${E.num(o.needs.q, X.inv[o.needs.sku].p.unit)} ${esc(X.inv[o.needs.sku].p.name.toLowerCase())}: ${esc(o.needs.why)}`) : ""}${feeds.length ? row("Supplied by", feeds.map((s) => `<button class="link in" data-trace="ship:${s.id}">${s.id}</button> ${badge(X.ships[s.id].label)}`).join(" ")) : ""}
          ${row("Responsible", esc(D.managers[o.manager]))}${xo.atRisk ? row("At risk because", xo.why.map(esc).join("<br>")) : ""}</dl></div>
        <div><div class="eyebrow">End-to-end journey</div>${journey(stages)}</div></div>`;
      return;
    }
    const s = shipOf(id); if (!s) return (el.innerHTML = "");
    const x = X.ships[id], v = byId(D.vehicles, s.vehicle), inc = X.incidents.find((n) => n.affects.some((a) => a.type === "ship" && a.id === id));
    el.innerHTML = `<div class="panel-h"><div><div class="eyebrow">${x.dir === "IN" ? "Inbound shipment" : "Outbound delivery"} · ${esc(s.party)}</div><h2 class="big">${s.id}</h2></div><div class="sh-badges">${badge(x.label)}${inc ? badge(inc.sev) : ""}</div></div>
      <div class="tr-grid"><div>${whereHtml(x)}<dl class="sh-dl">${row("Product", `${esc(s.product)} · ${s.qty}`)}${row("Value", E.money(s.value))}${row("Route", `${esc(x.origin)} → ${esc(x.dest)}`)}${etaRows(x)}
        ${row("Vehicle", s.vehicle ? (v ? `<button class="link in" data-open="vehicle:${v.id}">${v.id}</button> · ${esc(v.state)}` : `${s.vehicle} (off site)`) : "Not assigned")}${x.next ? row("Next stop", esc(x.next.map((p) => p.name).reverse().join(", "))) : ""}
        ${s.order ? row("Order", `<button class="link in" data-trace="order:${s.order}">${s.order}</button>`) : ""}${row("Responsible", esc(D.managers[s.manager]))}${inc ? row("Incident", `<button class="link in" data-open="inc:${inc.id}">${esc(inc.what)}</button>`) : ""}</dl></div>
      <div><div class="eyebrow">Journey</div>${journey(stagesOf(s))}</div></div>`;
  }

  // ================================================================ risk centre
  function drawRisk() {
    const t = X.total;
    $("risk-sum").innerHTML = [[E.money(t.rar), "Revenue at risk", t.rar ? "stop" : "go"], [E.money(t.open), "Open order value", ""], [esc(D.kpi.value), "Dispatched today · demo data", ""], [t.ordersAtRisk, "Orders at risk", t.ordersAtRisk ? "stop" : "go"], [t.short, "Projected shortfalls", t.short ? "stop" : "go"]]
      .map(([v, lab, tn]) => `<div class="${tn}"><b>${v}</b>${lab}</div>`).join("");
    $("risk-count").textContent = `${X.incidents.length} open · ranked by severity, then value`;
    $("risk-list").innerHTML = X.incidents.length ? X.incidents.map(alertLi).join("") : '<li class="calm go"><i class="dot"></i>No open incidents.</li>';
    $("risk-orders").innerHTML = table(["Order", "Product", "Value", "Promised", "Status"], D.orders.map((o) => { const xo = X.orders[o.id];
      return `<tr data-trace="order:${o.id}" tabindex="0"><td><b>${o.id}</b><small>${esc(o.customer)}</small></td><td>${esc(o.product)}<small>${o.qty}</small></td><td class="n">${E.money(o.value)}</td><td>${esc(o.promised)}</td><td>${xo.atRisk ? badge("At risk", "stop") : badge(o.status)}${xo.atRisk ? `<small>${esc(xo.why[0])}</small>` : ""}</td></tr>`; }));
    $("risk-reset").hidden = !applied.length;
  }

  // ================================================================ what-if
  function simulate(sc) {
    const b = clone(D); sc.apply(b); const c = clone(b);
    let pick = null;
    if (sc.fix.assign) pick = E.assignVehicle(c, sc.fix.assign); else sc.fix.apply(c);
    return { xa: X, xb: E.derive(b, M), xc: E.derive(c, M), b, pick };
  }
  function drawSim() {
    $("scn-list").innerHTML = M.scenarios.map((s, i) => `<button aria-pressed="${i === scn}" data-scn="${i}"><b>${esc(s.label)}</b><span>${esc(s.desc)}</span></button>`).join("");
    const sc = M.scenarios[scn], r = simulate(sc), cols = [r.xa, r.xb, r.xc];
    const rows = [["Revenue at risk", (x) => E.money(x.total.rar), (x) => x.total.rar], ["Orders at risk", (x) => x.total.ordersAtRisk, (x) => x.total.ordersAtRisk], ["Shipments delayed or held", (x) => x.total.delayed, (x) => x.total.delayed],
      ["Projected shortfalls", (x) => x.total.short, (x) => x.total.short], ["Critical incidents", (x) => x.total.critical, (x) => x.total.critical], ["Average delay", (x) => (x.total.avgDelay ? E.fmtD(x.total.avgDelay) : "—"), (x) => x.total.avgDelay]];
    const fresh = r.xb.incidents.filter((n) => { const o = r.xa.incidents.find((m) => m.id === n.id); return !o || o.sev !== n.sev || o.rev !== n.rev; });
    const rec = r.pick ? E.recommendVehicle(r.b, shipOf(sc.fix.assign)).find((q) => q.v.id === r.pick.id) : null;
    $("scn-result").innerHTML = `<div class="panel-h"><h2>${esc(sc.desc)}</h2><span class="tag-sim">Simulation · rule-based estimate, not a guarantee</span></div>
      <div class="sim"><div class="sim-h"><span></span><span>Now</span><span>If it happens</span><span>With the fix</span></div>
      ${rows.map(([lab, f, n]) => `<div class="sim-r"><span>${lab}</span>${cols.map((x, i) => `<b class="${i && n(x) > n(cols[0]) ? "late" : i === 2 && n(x) < n(cols[1]) ? "good" : ""}">${f(x)}</b>`).join("")}</div>`).join("")}</div>
      <h3 class="sub">What it would cause</h3><ul class="alerts">${fresh.length ? fresh.slice(0, 3).map((n) => `<li class="alert ${tone(n.sev)}"><div><span class="sev">${n.sev} · ${esc(n.kind).toUpperCase()}${n.rev ? ` · ${E.money(n.rev)} AT RISK` : ""}</span><h3>${esc(n.what)}</h3><dl><dt>Why</dt><dd>${esc(n.why)}</dd></dl></div></li>`).join("") : '<li class="calm go"><i class="dot"></i>No new incidents in the current state.</li>'}</ul>
      <div class="cmp-rec"><div class="eyebrow">Recommended action</div><p>${esc(sc.fix.label)}${r.pick ? `: <b>${r.pick.id}</b>` : ""}</p>
      ${rec ? `<ul class="checks">${rec.checks.map((c) => `<li class="${c[1] ? "go" : "stop"}">${c[1] ? "✓" : "✕"} ${esc(c[0])}</li>`).join("")}</ul>` : ""}
      <p class="fine">Tested on a copy of the current records. Nothing on the other screens changes.</p></div>`;
  }

  // ================================================================ detail sheet
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const li = (ref, b, span, extra) => `<li ${ref ? `data-open="${ref}" tabindex="0"` : ""}><b>${b}</b><span>${span}</span>${extra || ""}</li>`;
  const REF = { ship: "ship", vehicle: "vehicle", zone: "zone", order: "order" };
  function recBlock(s) {
    const list = E.recommendVehicle(D, s), best = list.find((r) => r.ok); if (!best) return `<p class="sh-note caution">No free compliant truck is on site right now.</p>`;
    const other = list.find((r) => !r.ok);
    return `<h3>Recommended vehicle</h3><div class="sh-route"><div class="rt go"><span>Recommended</span><b>${best.v.id}</b><em>${esc(best.v.company)}</em></div>
      <ul class="checks">${best.checks.map((c) => `<li class="go">✓ ${esc(c[0])}</li>`).join("")}</ul>
      ${other ? `<p class="fine">Not ${other.v.id}: it fails “${esc(other.checks.filter((c) => !c[1]).map((c) => c[0].toLowerCase()).join("”, “"))}”.</p>` : ""}
      <button class="act" data-act="assign:${s.id}">Assign ${best.v.id} to ${s.id}</button></div>`;
  }
  function sheetHtml() {
    const [kind, id] = open.split(/:(.*)/s);
    if (kind === "vehicle") {
      const v = byId(D.vehicles, id); if (!v) return null;
      return [`${esc(v.type)} · ${esc(v.company)}`, `${v.id} <small>${esc(v.reg)}</small>`, `
        <div class="sh-badges">${badge(v.state)}${badge("Licence " + v.licence.toLowerCase(), tone(v.licence))}</div>
        <dl class="sh-dl">${row("Location", `Inside ${esc(M.factory.name)} · <b>${esc(zoneName(v.at))}</b>`)}${row(v.since === "Fleet" ? "Belongs to" : "On site since", v.since === "Fleet" ? "Factory fleet" : v.since)}${row("Cargo", esc(v.cargo))}
          ${v.ship ? row("Shipment", `<button class="link in" data-open="ship:${v.ship}">${v.ship}</button> ${X.ships[v.ship] ? badge(X.ships[v.ship].label) : ""}`) : ""}${row("Driver", esc(v.driver))}
          ${row(v.type === "Forklift" ? "Inspection" : v.licence === "EXPIRED" ? "Licence expired" : "Licence valid to", esc(v.expires))}${row("Responsible", esc(D.managers[v.manager]))}</dl>
        ${v.licence === "EXPIRED" ? '<p class="sh-note stop">Entry is blocked until a valid licence is on record. The gate check runs before a vehicle is let in.</p>' : ""}`];
    }
    if (kind === "ship") {
      const s = shipOf(id); if (!s) return null; const x = X.ships[id], v = byId(D.vehicles, s.vehicle), inc = X.incidents.find((n) => n.affects.some((a) => a.type === "ship" && a.id === id));
      return [`${x.dir === "IN" ? "Inbound shipment" : "Outbound delivery"} · ${esc(s.party)}`, `${s.id} <small>${esc(s.product)} · ${s.qty}</small>`, `
        <div class="sh-badges">${badge(x.label)}${inc ? badge(inc.sev) : ""}</div>${whereHtml(x)}
        <dl class="sh-dl">${row("Route", `${esc(x.origin)} → ${esc(x.dest)}`)}${etaRows(x)}${row("Value", E.money(s.value))}
          ${row("Vehicle", s.vehicle ? (v ? `<button class="link in" data-open="vehicle:${v.id}">${v.id}</button> · ${esc(v.state)}` : `${s.vehicle} (off site)`) : "Not assigned")}
          ${s.order ? row("Order", `<button class="link in" data-open="order:${s.order}">${s.order}</button> ${X.orders[s.order].atRisk ? badge("At risk", "stop") : ""}`) : ""}${row("Responsible", esc(D.managers[s.manager]))}</dl>
        ${inc ? `<p class="sh-note ${tone(inc.sev)}">${esc(inc.what)}. <button class="link in" data-open="inc:${inc.id}">Open incident →</button></p>` : ""}
        ${x.dir === "OUT" && !s.vehicle && !x.done && s.at >= 0 ? recBlock(s) : ""}
        <button class="act ghost" data-trace="ship:${s.id}">Open full journey in Track &amp; trace →</button>`];
    }
    if (kind === "order") {
      const o = byId(D.orders, id); if (!o) return null; const xo = X.orders[id];
      return [`Order · ${esc(o.customer)}`, `${o.id} <small>${esc(o.product)} · ${o.qty}</small>`, `
        <div class="sh-badges">${badge(o.status)}${xo.atRisk ? badge("At risk", "stop") : ""}</div>
        <div class="sh-stats"><div class="${xo.atRisk ? "stop" : ""}"><b>${E.money(o.value)}</b>${xo.atRisk ? "Value at risk" : "Order value"}</div><div><b>${o.ship}</b>Delivery</div></div>
        <dl class="sh-dl">${row("Promised", esc(o.promised))}${o.needs ? row("Needs", `${E.num(o.needs.q, X.inv[o.needs.sku].p.unit)} ${esc(X.inv[o.needs.sku].p.name.toLowerCase())}; ${esc(o.needs.why)}`) : ""}${o.reserve ? row("Reserved stock", `${E.num(o.reserve.q, "pcs")}`) : ""}
          ${row("Responsible", esc(D.managers[o.manager]))}${xo.atRisk ? row("At risk because", xo.why.map(esc).join("<br>")) : ""}</dl>
        <button class="act ghost" data-trace="order:${o.id}">Open end-to-end journey →</button>`];
    }
    if (kind === "inc") {
      const n = X.incidents.find((q) => q.id === id);
      if (!n) return ["Incident", "Resolved", `<p class="sh-note go">This incident is no longer open. The records behind it have changed; see Site activity for what was done.</p><button class="act ghost" data-view="risk">Back to the Risk centre →</button>`];
      return [`Incident room · ${esc(n.kind)}`, `${n.id.replace("INC-", "Incident ")}`, `
        <div class="sh-badges">${badge(n.sev)}${n.rev ? badge(E.money(n.rev) + " at risk", "stop") : ""}</div>
        <dl class="sh-dl">${row("What", esc(n.what))}${row("Why", esc(n.why))}${n.where ? row("Where", esc(n.where)) : ""}${row("Owner", esc(D.managers[n.manager] || "Unassigned"))}</dl>
        <h3>What is affected</h3><ul class="sh-list">${n.affects.map((a) => { const o = a.type === "order" && byId(D.orders, a.id);
          return li(`${REF[a.type]}:${a.id}`, a.type.charAt(0).toUpperCase() + a.type.slice(1), esc(a.label) + (o ? ` · ${esc(o.customer)}` : ""), o ? badge(E.money(o.value), "stop") : ""); }).join("")}</ul>
        <h3>Recommended actions</h3>${n.actions.length ? n.actions.map((a) => `<div class="action"><p><b>${esc(a.label)}</b><span>Expected: ${esc(a.outcome)}</span></p><button class="act" data-act="${a.key}">Apply</button></div>`).join("") : `<p class="sh-note info">${esc(n.do)}</p>`}
        ${(n.notes || []).length ? `<ul class="notes">${n.notes.map((x) => `<li>Also consider: ${esc(x)}</li>`).join("")}</ul>` : ""}
        <button class="act ghost" data-view="whatif">Test alternatives in the What-if simulator →</button>`];
    }
    if (kind === "country") {
      const ours = ships().filter((s) => X.ships[s.id].origin === id || X.ships[s.id].dest === id); if (!Object.values(L).some((p) => p.type === "COUNTRY" && p.name === id)) return null;
      const code = Object.keys(L).find((k) => L[k].name === id && L[k].type === "COUNTRY"), places = Object.keys(L).filter((k) => L[k].parent === code);
      const here = ours.filter((s) => { const p = X.ships[s.id].where.path[0]; return p && p.name === id; });
      const imp = ours.filter((s) => X.ships[s.id].dir === "IN"), exp = ours.filter((s) => X.ships[s.id].dir === "OUT"), sum = (l) => l.reduce((n, s) => n + s.value, 0);
      const late = ours.filter((s) => X.ships[s.id].late), worst = X.incidents.find((n) => n.affects.some((a) => a.type === "ship" && ours.some((s) => s.id === a.id)));
      return ["Country", `<i class="cc">${L[code].code}</i> ${esc(id)}`, `
        <div class="sh-stats"><div><b>${ours.filter((s) => !X.ships[s.id].done || s.status === "Dispatched").length}</b>Active shipments</div><div class="${late.length ? "stop" : ""}"><b>${late.length}</b>Delayed or held</div>
          <div><b>${E.money(sum(imp))}</b>Import value</div><div><b>${E.money(sum(exp))}</b>Export value</div></div>
        <dl class="sh-dl">${row("Risk", worst ? badge(worst.sev) : badge("LOW", "go"))}${row("Delivered", `${ours.filter((s) => s.status === "Delivered").length} today`)}</dl>
        <h3>Places</h3><ul class="sh-list">${places.map((c) => li(null, esc(L[c].name), Object.keys(L).filter((k) => L[k].parent === c).map((k) => esc(L[k].name)).join(" · ") || "—")).join("")}</ul>
        <h3>In this country right now</h3><ul class="sh-list">${here.length ? here.map((s) => li("ship:" + s.id, s.id, `${esc(s.product)} · ${s.qty} · ${esc(X.ships[s.id].where.path.slice(1).map((p) => p.name).join(" › "))}`, badge(X.ships[s.id].label))).join("") : "<li class='none'>Nothing right now</li>"}</ul>
        <h3>All shipments on this lane</h3><ul class="sh-list">${ours.map((s) => li("ship:" + s.id, s.id, `${esc(s.product)} · ${s.qty}`, badge(X.ships[s.id].label))).join("")}</ul>`];
    }
    const z = byId(D.zones, id); if (!z) return null;
    const vs = D.vehicles.filter((v) => v.at === id), stock = D.inventory.filter((p) => p.wh === id), heading = D.inbound.filter((s) => s.to === id && s.status !== "Stored");
    const log = D.gatelog.filter((g) => g.gate === z.name).slice(0, 5), g = X.gates[id];
    const soon = g ? D.inbound.filter((s) => s.gate === id && s.at >= 0 && s.at < s.path.findIndex((p) => p.loc === id) && X.ships[s.id].pred != null && X.ships[s.id].pred <= D.now + 120) : [];
    return [z.kind === "GATE" ? `Gate · ${z.dir.toLowerCase()}` : z.kind.charAt(0) + z.kind.slice(1).toLowerCase(), esc(z.name), `
      <div class="sh-stats">${z.kind === "GATE" ? `<div><b>${z.count}</b>Vehicles ${z.dir.toLowerCase()} today</div>` : `<div><b>${z.fill}%</b>${z.kind === "WAREHOUSE" ? "Space used" : "Utilisation"}</div>`}<div><b>${vs.length}</b>Vehicles here now</div>
        ${g ? `<div class="${tone(g.level)}"><b>${g.queue.length} / ${z.cap}</b>Bays in use · ${g.level.toLowerCase()}</div><div><b>${E.fmtD(g.wait)}</b>Estimated wait</div>` : ""}</div>
      ${g ? `<dl class="sh-dl">${row("Processing time", `${z.proc} min per vehicle`)}${row("Next 2 hours", soon.length ? `${soon.map((s) => s.id).join(", ")} due · queue would reach ${Math.min(g.queue.length + soon.length, z.cap + 2)} of ${z.cap}` : "No arrivals scheduled")}</dl>
        ${g.alt ? `<p class="sh-note caution"><b>Recommended gate:</b> send the next inbound vehicle to the ${esc(g.alt.name)} (wait ${E.fmtD(X.gates[g.alt.id].wait)} against ${E.fmtD(g.wait)} here).</p>` : ""}` : ""}
      <h3>Vehicles here</h3><ul class="sh-list">${vs.length ? vs.map((v) => li("vehicle:" + v.id, v.id, `${esc(v.type)} · ${esc(v.state)}`, v.licence !== "VALID" ? badge(v.licence) : "")).join("") : "<li class='none'>None right now</li>"}</ul>
      ${stock.length ? `<h3>Stock held here</h3><ul class="sh-list">${stock.map((p) => { const i = X.inv[p.sku]; return li(null, esc(p.name), `${E.num(p.cur, p.unit)} on hand · ${E.num(i.projected, p.unit)} projected`, i.short ? badge("SHORTFALL") : i.onhand !== "OK" ? badge(i.onhand, i.onhand === "LOW" ? "caution" : null) : ""); }).join("")}</ul>` : ""}
      ${heading.length ? `<h3>Inbound heading here</h3><ul class="sh-list">${heading.map((s) => li("ship:" + s.id, s.id, `${esc(s.product)} · ${s.qty}`, badge(X.ships[s.id].label))).join("")}</ul>` : ""}
      ${log.length ? `<h3>Latest through this gate</h3><ul class="sh-list">${log.map((q) => li(null, q.t, `${q.vehicle} · ${esc(q.cargo)}`, badge(q.dir, q.dir === "HELD" ? "stop" : "info"))).join("")}</ul>` : ""}`];
  }
  function drawSheet() {
    const el = $("sheet"), parts = open && sheetHtml();
    if (!parts) { open = null; el.classList.remove("on"); return; }
    el.innerHTML = `<header><div><div class="eyebrow">${parts[0]}</div><h2>${parts[1]}</h2></div><button class="x" data-close aria-label="Close details">×</button></header><div class="sh-body">${parts[2]}</div>`;
    el.classList.add("on");
  }
  function openRef(ref) { open = ref; drawSheet(); drawMap(); }

  // ================================================================ operations copilot
  // Answers are built from the same records and derived facts as the screens, and list what they used.
  const COUNTRIES = Object.values(L).filter((p) => p.type === "COUNTRY").map((p) => p.name);
  function pathText(x) { const w = x.where; if (!w.planned && !w.transit && inFactory(w.path)) return `inside ${M.factory.name}, in ${w.path[w.path.length - 1].name} (${w.path.slice(0, 2).map((p) => p.name).reverse().join(", ")})`; return w.planned ? `still planned, starting at ${w.path.map((p) => p.name).join(" › ")}` : w.transit ? `in transit by ${w.transit.leg.toLowerCase()} from ${w.from.map((p) => p.name).reverse().join(", ")} to ${w.to.map((p) => p.name).reverse().join(", ")}` : w.path.map((p) => p.name).join(" › "); }
  function ask(q) {
    const t = q.toLowerCase(), id = (q.match(/\b(IN-\d+(?:-R)?|D-\d+|ORD-\d+|[VF]-\d+)\b/i) || [])[0], ID = id && id.toUpperCase(), bn = /[ঀ-৿]/.test(q);
    let s = ID && shipOf(ID); const o = ID && byId(D.orders, ID), v = ID && byId(D.vehicles, ID);
    const prod = D.inventory.find((p) => t.includes(p.name.toLowerCase().split(" ").slice(0, 2).join(" ")) || t.includes(p.name.toLowerCase().split(" ")[0] + " ")), country = COUNTRIES.find((c) => t.includes(c.toLowerCase()));
    const top = X.incidents[0];
    if (o && !s) s = shipOf(o.ship);
    if (s && /destin|facility|deliver(ed)? to|going|gets|ends? up/.test(t)) { const end = E.locPath(L, s.path[s.path.length - 1].loc), port = s.path.slice().reverse().find((p) => p.loc && L[p.loc].type === "PORT");
      return { a: `${s.id} (${s.product}, ${s.qty}) is bound for ${end.map((p) => p.name).join(" › ")}${port ? `, entering through ${L[port.loc].name}` : ""}. It is ${pathText(X.ships[s.id])} now.`, src: ["ship:" + s.id, "country:" + end[0].name].concat(s.order ? ["order:" + s.order] : []) }; }
    if (/where|location|কোথায়|track/.test(t) || bn) {
      if (s) { const x = X.ships[s.id]; return bn ? { a: `${s.id} (${s.product}, ${s.qty}) এখন আছে: ${pathText(x)}। অবস্থা: ${x.label}${x.late && !x.held ? `, ${E.fmtD(x.delay)} দেরি` : ""}।`, src: ["ship:" + s.id] }
        : { a: `${s.id} (${s.product}, ${s.qty}) is ${x.where.planned || x.where.transit || inFactory(x.where.path) ? "" : "at "}${pathText(x)}. Status: ${x.label.toLowerCase()}.${x.next ? ` Next stop: ${x.next.map((p) => p.name).reverse().join(", ")}.` : ""}${x.pred != null && !x.done ? ` Predicted ${x.dir === "IN" ? "arrival" : "dispatch"} ${E.fmtT(x.pred)}.` : ""}`, src: ["ship:" + s.id].concat(s.vehicle && byId(D.vehicles, s.vehicle) ? ["vehicle:" + s.vehicle] : []) }; }
      if (v) return { a: `${v.id} is at ${E.locPath(L, v.at).map((p) => p.name).join(" › ")}, ${v.state.toLowerCase()}. Cargo: ${v.cargo}.`, src: ["vehicle:" + v.id] };
      if (prod) { const i = X.inv[prod.sku], inc = i.inc.map((q2) => `${q2.qty} on ${q2.id}, ${pathText(X.ships[q2.id])}`);
        return { a: `${prod.name}: ${E.num(prod.cur, prod.unit)} is in ${zoneName(prod.wh)} at Factory A.${inc.length ? " On the way: " + inc.join("; ") + "." : ""}${country ? ` In ${country}: ${i.inc.filter((q2) => (X.ships[q2.id].where.path[0] || {}).name === country).map((q2) => q2.qty).join(", ") || "none right now"}.` : ""}`, src: ["zone:" + prod.wh].concat(i.inc.map((q2) => "ship:" + q2.id)) }; }
    }
    if (/why/.test(t) && s) { const x = X.ships[s.id]; return { a: x.held ? `${s.id} is on hold because its vehicle ${s.vehicle} was stopped at the gate with an expired licence.` : x.late ? `${s.id} is predicted ${E.fmtD(x.delay)} late. Cause: ${x.reasons.map((r) => r.r).join("; ")}.` : `${s.id} is not delayed. It is ${x.label.toLowerCase()}${x.pred != null && !x.done ? `, predicted for ${E.fmtT(x.pred)}` : ""}.`, src: ["ship:" + s.id].concat(x.held ? ["vehicle:" + s.vehicle] : []) }; }
    if (/assign|which (vehicle|truck)/.test(t)) { const d = (s && X.ships[s.id].dir === "OUT" && s) || D.outbound.find((q2) => !q2.vehicle && q2.at >= 0 && !X.ships[q2.id].done); if (!d) return { a: "Every active delivery already has a vehicle.", src: [] };
      const r = E.recommendVehicle(D, d).find((q2) => q2.ok); return r ? { a: `${r.v.id} for ${d.id}. It passes every check: ${r.checks.map((c) => c[0].toLowerCase()).join(", ")}.`, src: ["vehicle:" + r.v.id, "ship:" + d.id] } : { a: `No free compliant truck is on site for ${d.id} right now.`, src: ["ship:" + d.id] }; }
    if (/revenue|money|value at risk|how much/.test(t)) { const l = D.orders.filter((q2) => X.orders[q2.id].atRisk); return { a: l.length ? `${E.money(X.total.rar)} is at risk across ${l.length} order${l.length > 1 ? "s" : ""}: ${l.map((q2) => `${q2.id} (${E.money(q2.value)})`).join(", ")}. Open orders total ${E.money(X.total.open)}.` : `No revenue is at risk. Open orders total ${E.money(X.total.open)}.`, src: l.map((q2) => "order:" + q2.id) }; }
    if (/order/.test(t)) { if (o) { const xo = X.orders[o.id]; return { a: `${o.id} for ${o.customer} (${o.product}, ${o.qty}, ${E.money(o.value)}) is ${o.status.toLowerCase()}. ${xo.atRisk ? "It is at risk: " + xo.why.join("; ") + "." : "It is on track."}`, src: ["order:" + o.id, "ship:" + o.ship] }; }
      const l = D.orders.filter((q2) => X.orders[q2.id].atRisk); return { a: l.length ? l.map((q2) => `${q2.id} (${q2.customer}, ${E.money(q2.value)}): ${X.orders[q2.id].why[0]}.`).join(" ") : "No orders are at risk.", src: l.map((q2) => "order:" + q2.id) }; }
    if (/delay|late|held/.test(t)) { const l = ships().filter((q2) => X.ships[q2.id].late); return { a: l.length ? l.map((q2) => { const x = X.ships[q2.id]; return x.held ? `${q2.id} is held at the gate.` : `${q2.id} is ${E.fmtD(x.delay)} late (${x.reasons[x.reasons.length - 1].r.toLowerCase()}).`; }).join(" ") : "Nothing is delayed.", src: l.map((q2) => "ship:" + q2.id) }; }
    if (/gate|congest|queue/.test(t)) { const g = Object.keys(X.gates).sort((a, b) => X.gates[b].load - X.gates[a].load)[0], x = X.gates[g]; return { a: `The ${zoneName(g)} is busiest: ${x.queue.length} of ${byId(D.zones, g).cap} bays in use, about ${E.fmtD(x.wait)} wait (${x.level.toLowerCase()}).${x.alt ? ` Send the next inbound vehicle to the ${x.alt.name}.` : ""}`, src: ["zone:" + g].concat(x.queue.map((q2) => "vehicle:" + q2.id)) }; }
    if (/short|stock|inventory|low/.test(t)) { const l = D.inventory.filter((p) => X.inv[p.sku].short || X.inv[p.sku].onhand !== "OK"); return { a: l.length ? l.map((p) => { const i = X.inv[p.sku]; return `${p.name}: ${E.num(p.cur, p.unit)} on hand, ${E.num(i.projected, p.unit)} projected (${i.short ? "shortfall" : i.onhand.toLowerCase()}).`; }).join(" ") : "Every product is healthy on hand and projected.", src: l.map((p) => "zone:" + p.wh).filter((r, i2, a) => a.indexOf(r) === i2) }; }
    if (/licen|compli/.test(t)) { const l = D.vehicles.filter((q2) => q2.licence !== "VALID"); return { a: l.length ? l.map((q2) => `${q2.id} (${q2.company}): licence ${q2.licence === "EXPIRED" ? "expired on" : "expires on"} ${q2.expires}${q2.licence === "EXPIRED" ? ", held at the gate" : ""}.`).join(" ") : "Every vehicle on site has a valid licence.", src: l.map((q2) => "vehicle:" + q2.id) }; }
    if (/inside|on site|how many vehicle/.test(t)) return { a: `${D.vehicles.length} vehicles are inside Factory A: ${D.vehicles.filter((q2) => q2.type === "Truck").length} trucks, ${D.vehicles.filter((q2) => q2.type === "Forklift").length} forklifts and ${D.vehicles.filter((q2) => q2.type === "Shuttle").length} shuttle.${X.total.held ? ` ${X.total.held} is held at a gate.` : ""}`, src: D.zones.filter((z) => D.vehicles.some((q2) => q2.at === z.id)).slice(0, 4).map((z) => "zone:" + z.id) };
    if (country) { const l = ships().filter((q2) => X.ships[q2.id].origin === country || X.ships[q2.id].dest === country); return { a: `${country}: ${l.length} shipments on this lane, ${l.filter((q2) => X.ships[q2.id].late).length} delayed or held. ${l.map((q2) => `${q2.id} ${X.ships[q2.id].label.toLowerCase()}`).join(", ")}.`, src: ["country:" + country].concat(l.slice(0, 3).map((q2) => "ship:" + q2.id)) }; }
    if (/export|import|country/.test(t)) { const e = D.trade.exports.slice().sort((a, b) => b[1] - a[1])[0]; return { a: `${e[0]} received the most exports this month, with ${e[1]} shipments.`, src: ["country:" + e[0]] }; }
    if (/incident|critical|attention|what should|manager|do first|risk/.test(t)) return top ? { a: `${X.total.critical} critical of ${X.total.incidents} open. First: ${top.what}. ${top.why} Recommended: ${top.do}${top.rev ? ` ${E.money(top.rev)} is at risk.` : ""}`, src: ["inc:" + top.id].concat(top.affects.slice(0, 3).map((a) => `${REF[a.type]}:${a.id}`)) } : { a: "No open incidents.", src: [] };
    return null;
  }
  const PRESETS = ["Where is IN-2050 now?", "Which orders are at risk?", "How much revenue is at risk?", "Why is D-204 late?", "Which vehicle should take D-207?", "What should the manager do first?", "IN-2050 এখন কোথায়?"];
  PRESETS.forEach((q, i) => { const b = document.createElement("button"); b.textContent = q; b.onclick = () => answer(q, true, i); $("chips").appendChild(b); });
  function answer(q, animate, i) {
    if (i != null) lastQ = i; clearInterval(typing);
    const r = ask(q) || { a: "I can answer about shipments, orders, vehicles, gates, stock, revenue at risk and incidents. Try a shipment or order number.", src: [] };
    const label = (ref) => ref.split(/:(.*)/s)[1].replace("INC-", "Incident ").replace(/^([A-Z]{2})$/, (c) => zoneName(c));
    $("reply").innerHTML = `<div class="reply-q">${esc(q)}</div><div class="reply-a" id="reply-a"></div><div class="reply-src">${r.src.length ? "Records used " + r.src.map((ref) => `<button class="src" data-open="${ref}">${esc(label(ref))}</button>`).join("") : ""}<span>· mock data, rule-based</span></div>`;
    const el = $("reply-a");
    if (!animate || STILL) { el.textContent = r.a; return; }
    const words = r.a.split(" "); let n = 0;
    typing = setInterval(() => { el.textContent = words.slice(0, ++n).join(" "); if (n >= words.length) clearInterval(typing); }, 22);
  }
  $("q").addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target.value.trim()) return; lastQ = -1; lastText = e.target.value; answer(e.target.value, true); e.target.value = ""; });
  let lastText = "";

  // ================================================================ clicks and keys
  function act(e) {
    const t = e.target.closest("[data-act],[data-trace],[data-view],[data-scn],[data-open],[data-close],[data-board],[data-gate],[data-reset]");
    if (!t) return false;
    const d = t.dataset;
    if (d.act) { applied.push(d.act); rebuild(); }
    else if ("reset" in d) { applied = []; rebuild(); }
    else if (d.trace) { sel = d.trace; open = null; drawSheet(); view("trace"); }
    else if (d.view) { open = null; drawSheet(); view(d.view); }
    else if (d.scn) { scn = +d.scn; drawSim(); }
    else if (d.board) { board = d.board; drawBoard(); }
    else if (d.gate) { gate = d.gate; drawGate(); }
    else if ("close" in d) openRef(null);
    else openRef(d.open);
    return true;
  }
  [$("main"), $("sheet")].forEach((n) => {
    n.addEventListener("click", act);
    n.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[tabindex]") && act(e)) e.preventDefault(); });
  });
  $("trace-q").addEventListener("input", (e) => { find = e.target.value; const it = traceItems(); if (it.length && !it.some((i) => i.ref === sel)) sel = it[0].ref; drawTrace(); });

  // ================================================================ views and walkthrough
  function view(v) {
    if (!VIEWS.includes(v)) v = "overview";
    cur = v;
    VIEWS.forEach((n) => { $("view-" + n).hidden = n !== v; });
    document.querySelectorAll(".rail-nav button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    $("title").innerHTML = `${esc(M.factory.name)} <span>· ${TITLES[v]}</span>`;
    if (v === "review") drawReview();
    if (location.hash.slice(1) !== v) history.replaceState(null, "", "#" + v);
  }
  document.querySelector(".rail-nav").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) { open = null; drawSheet(); view(b.dataset.view); } });
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (cur === "review") drawReview(); }, 150); });

  // One place redraws everything from the records, so no screen can fall out of step with another.
  function drawAll() {
    X = E.derive(D, M);
    drawKpis(); drawMap(); drawAttention(); drawBoard(); drawLog(); drawTrade(); drawGate(); drawTrace(); drawRisk(); drawSim(); drawSheet();
    if (cur === "review") drawReview();
    if (lastQ >= 0) answer(PRESETS[lastQ], false); else if (lastText) answer(lastText, false);
  }
  function rebuild() { D = stateAt(idx); drawAll(); }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open) openRef(null); });

  // The page shows the latest state: the starting records with every recorded event applied.
  function show(i) {
    idx = i;
    $("crumb").textContent = M.campus;
    $("clock").textContent = M.steps[i].clock + " BST";
    rebuild();
    view(cur);
  }

  cur = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "overview";
  show(M.steps.length - 1);
  window.addEventListener("hashchange", () => view(location.hash.slice(1)));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (cur === "review") drawReview(); });
})();
