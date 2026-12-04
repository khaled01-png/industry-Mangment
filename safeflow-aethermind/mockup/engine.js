// Rules engine for the prototype. Pure functions: records in, derived facts out. No DOM.
// Every number about risk, ETA, projected stock and revenue on screen comes from derive().
// These are explainable rules, not a trained model. In the product they run on the server,
// behind the same interface, so a statistical or ML predictor can replace a rule later.
(function () {
  const DONE_SHIP = ["Stored", "Dispatched", "Delivered"], DONE_ORDER = ["Dispatched", "In transit", "Delivered", "Cancelled"];
  const SEV = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
  const pad = (n) => String(n).padStart(2, "0");
  const fmtT = (m) => { const d = Math.floor(m / 1440), t = `${pad(Math.floor((m % 1440) / 60))}:${pad(m % 60)}`; return d === 0 ? t : d === 1 ? `tomorrow ${t}` : `in ${d} days, ${t}`; };
  const fmtD = (m) => (m >= 1440 ? `${+(m / 1440).toFixed(1)} day${m >= 2880 ? "s" : ""}` : m >= 120 ? `${+(m / 60).toFixed(1)} h` : `${Math.round(m)} min`);
  const money = (v) => `৳ ${v.toFixed(1)} L`;
  const num = (v, unit) => (unit === "pcs" ? `${Math.round(v).toLocaleString("en")} pcs` : `${+v.toFixed(1)} ${unit}`);

  function locPath(L, id) { const out = []; while (id && L[id]) { out.unshift(Object.assign({ id }, L[id])); id = L[id].parent; } return out; }
  const countryOf = (L, id) => (locPath(L, id)[0] || {}).name;

  // Which free truck should take a delivery, and why. Returns candidates, best first.
  function recommendVehicle(D, ship) {
    return D.vehicles.filter((v) => v.type === "Truck").map((v) => {
      const checks = [["On site", true], ["Licence valid", v.licence === "VALID"], ["Not assigned elsewhere", !!v.free || v.ship === ship.id], ["Roadworthy", !v.down], ["Capacity " + (v.cap || 0) + " t", (v.cap || 0) >= 8]];
      return { v, checks, score: checks.filter((c) => c[1]).length, ok: checks.every((c) => c[1]) };
    }).sort((a, b) => b.score - a.score || (a.v.at === "LD" ? -1 : 1));
  }

  // Give a delivery the best free truck. Used by the what-if fix and by manager actions.
  function assignVehicle(D, shipId) {
    const s = D.outbound.find((x) => x.id === shipId), best = recommendVehicle(D, s).find((r) => r.ok && r.v.id !== s.vehicle);
    if (!best) return null;
    const old = D.vehicles.find((v) => v.id === s.vehicle); if (old) old.ship = null;
    s.vehicle = best.v.id; Object.assign(best.v, { ship: s.id, free: false, cargo: `Assigned to ${s.id}` });
    return best.v;
  }

  function derive(D, M) {
    const L = M.locations, X = { ships: {}, inv: {}, orders: {}, gates: {}, incidents: [] };
    const veh = (id) => D.vehicles.find((v) => v.id === id), zone = (id) => D.zones.find((z) => z.id === id);
    const all = D.inbound.map((s) => [s, "IN"]).concat(D.outbound.map((s) => [s, "OUT"]));
    const openOrders = D.orders.filter((o) => !DONE_ORDER.includes(o.status));

    // ---- gates: queue, load and a recommended alternative
    D.zones.filter((z) => z.kind === "GATE").forEach((z) => {
      const queue = D.vehicles.filter((v) => v.at === z.id), load = queue.length / z.cap;
      X.gates[z.id] = { queue, load, wait: queue.length * z.proc + (z.blocked || 0), blocked: z.blocked || 0, level: z.blocked ? "BLOCKED" : load >= 0.75 ? "HIGH" : load >= 0.5 ? "MEDIUM" : "LOW" };
    });
    Object.keys(X.gates).forEach((id) => { const z = zone(id), g = X.gates[id];
      const alt = D.zones.filter((o) => o.kind === "GATE" && o.dir === z.dir && o.id !== id).map((o) => [o, X.gates[o.id]]).sort((a, b) => a[1].wait - b[1].wait)[0];
      g.alt = alt && (g.level === "HIGH" || g.level === "BLOCKED") && alt[1].wait < g.wait ? alt[0] : null; });

    // ---- shipments: predicted time = schedule + known delay causes (the ETA rule)
    const needBy = {};
    openOrders.forEach((o) => { if (o.needs) needBy[o.needs.sku] = Math.min(needBy[o.needs.sku] || Infinity, o.needs.by); });
    all.forEach(([s, dir]) => {
      const v = veh(s.vehicle), done = DONE_SHIP.includes(s.status), held = !done && !!v && v.licence === "EXPIRED";
      const reasons = done ? [] : (s.delays || []).slice();
      if (!done && v && v.down) reasons.push({ r: `Vehicle ${v.id} is unavailable`, m: 90 });
      const gi = s.path.findIndex((p) => p.loc === s.gate);
      if (dir === "IN" && !done && s.status !== "Unloading" && s.at <= gi && X.gates[s.gate].blocked) {
        if (s.divert && s.at < gi) reasons.push({ r: `Diverted to the ${zone(s.divert).name}`, m: 10 });
        else reasons.push({ r: `${zone(s.gate).name} is blocked`, m: X.gates[s.gate].blocked });
      }
      const delay = reasons.reduce((n, r) => n + r.m, 0), pred = held ? null : s.sched + delay, nb = needBy[s.sku];
      const stage = s.path[Math.max(s.at, 0)], prev = s.path.slice(0, Math.max(s.at, 0)).reverse().find((p) => p.loc), next = s.path.slice(Math.max(s.at, 0) + 1).find((p) => p.loc);
      const where = s.at < 0 ? { planned: true, path: locPath(L, s.path[0].loc) } : stage.loc ? { path: locPath(L, stage.loc) } : { transit: stage, from: prev && locPath(L, prev.loc), to: next && locPath(L, next.loc), path: prev ? locPath(L, prev.loc) : [] };
      X.ships[s.id] = { s, dir, done, held, reasons, delay, pred, late: !done && (held || delay >= 15), where, next: next && locPath(L, next.loc),
        secure: dir === "IN" && !done && !held && (s.status === "Unloading" || nb == null || pred <= nb), needBy: nb,
        label: held ? "Held" : !done && delay >= 15 ? "Delayed" : s.status, origin: countryOf(L, s.path[0].loc), dest: countryOf(L, s.path[s.path.length - 1].loc) };
    });

    // ---- inventory: projected = on hand + secure incoming − reserved
    D.inventory.forEach((p) => {
      const inc = D.inbound.filter((s) => s.sku === p.sku && s.status !== "Stored"), secure = inc.filter((s) => X.ships[s.id].secure);
      const res = openOrders.map((o) => (o.needs && o.needs.sku === p.sku ? [o, o.needs.q] : o.reserve && o.reserve.sku === p.sku ? [o, o.reserve.q] : null)).filter(Boolean);
      const incoming = inc.reduce((n, s) => n + s.q, 0), secureIn = secure.reduce((n, s) => n + s.q, 0), reserved = (p.hold || 0) + res.reduce((n, r) => n + r[1], 0);
      const projected = p.cur + secureIn - reserved, cover = p.use ? p.cur / p.use : null;
      X.inv[p.sku] = { p, inc, insecure: inc.filter((s) => !X.ships[s.id].secure), incoming, secureIn, reserved, resOrders: res.map((r) => r[0]), projected, cover,
        onhand: cover == null ? "OK" : cover < 2 ? "CRITICAL" : cover < 4 ? "LOW" : "OK", short: projected < 0, level: Math.round((p.cur / p.cap) * 100) };
    });

    // ---- orders: at risk if the delivery will leave late, or a material it needs will fall short
    D.orders.forEach((o) => {
      const open = !DONE_ORDER.includes(o.status), ship = X.ships[o.ship], why = [];
      if (open && ship && ship.late) why.push(`Delivery ${o.ship} is predicted ${fmtD(ship.delay)} late`);
      if (open && o.needs && X.inv[o.needs.sku] && X.inv[o.needs.sku].short) why.push(`${X.inv[o.needs.sku].p.name} falls short by ${num(-X.inv[o.needs.sku].projected, X.inv[o.needs.sku].p.unit)} (${o.needs.why})`);
      X.orders[o.id] = { o, open, atRisk: why.length > 0, why };
    });
    const riskOrders = (list) => list.filter((o) => X.orders[o.id].atRisk), rev = (list) => list.reduce((n, o) => n + o.value, 0);
    const acts = (ref) => Object.keys(M.actions).filter((k) => M.actions[k].for === ref && M.actions[k].ok(D)).map((k) => Object.assign({ key: k }, M.actions[k]));
    const A = (type, id, label) => ({ type, id, label: label || id });
    const add = (inc) => { inc.rev = rev(inc.orders || []); inc.actions = inc.actions || []; X.incidents.push(inc); };
    const covered = {};

    // ---- incidents
    D.vehicles.filter((v) => v.licence === "EXPIRED").forEach((v) => {
      const s = all.map((p) => p[0]).find((x) => x.vehicle === v.id && !DONE_SHIP.includes(x.status));
      const orders = s ? riskOrders(openOrders.filter((o) => o.needs && o.needs.sku === s.sku)) : [];
      if (s) covered[s.sku] = true;
      add({ id: "INC-" + v.id, sev: orders.length ? "CRITICAL" : s ? "HIGH" : "LOW", kind: "Compliance", ref: "vehicle:" + v.id, manager: v.manager, orders,
        what: `Truck ${v.id} is held at the ${zone(v.at).name}: licence expired on ${v.expires}`,
        why: s ? `It carries ${s.product.toLowerCase()} for ${s.id}.${orders.length ? ` ${orders.map((o) => o.id).join(", ")} can't proceed without it.` : ""}` : "Its cargo has been transferred; the vehicle itself may not enter.",
        do: s ? (acts(s.id)[0] ? acts(s.id)[0].label + "." : "Ask the carrier for a compliant vehicle.") : "Ask the carrier to collect the vehicle.",
        affects: [A("vehicle", v.id)].concat(s ? [A("ship", s.id), A("zone", s.to, zone(s.to).name)] : [], orders.map((o) => A("order", o.id))),
        actions: s ? acts(s.id) : [], notes: ["Ask the carrier for a compliant vehicle", "Notify the customer if dyeing slips"] });
    });
    all.forEach(([s, dir]) => { const x = X.ships[s.id];
      if (!x.late || x.held) return;
      const orders = riskOrders(dir === "OUT" ? openOrders.filter((o) => o.ship === s.id) : x.secure ? [] : openOrders.filter((o) => o.needs && o.needs.sku === s.sku));
      if (dir === "IN" && !x.secure) covered[s.sku] = true;
      const r = rev(orders), cur = x.where.path.map((p) => p.name).slice(-2).join(", ");
      add({ id: "INC-" + s.id, sev: r >= 10 ? "CRITICAL" : orders.length ? "HIGH" : "MEDIUM", kind: dir === "OUT" ? "Delivery" : "Shipment", ref: "ship:" + s.id, manager: s.manager, orders,
        what: `${dir === "OUT" ? "Delivery" : "Shipment"} ${s.id} is predicted ${fmtD(x.delay)} late` + (dir === "IN" ? ` · ${s.qty} ${s.product.toLowerCase()}` : ` · ${s.country}`),
        why: x.reasons.filter((q) => q.m >= 10).map((q) => q.r).join("; ") + "." + (orders.length ? ` Affects ${orders.map((o) => o.id).join(", ")}.` : ""),
        do: acts(s.id)[0] ? acts(s.id)[0].label + "." : dir === "OUT" ? "Tell the customer the new dispatch time." : "Confirm the new arrival time with the carrier.",
        affects: [A("ship", s.id)].concat(s.vehicle && veh(s.vehicle) ? [A("vehicle", s.vehicle)] : [], dir === "IN" ? [A("zone", s.to, zone(s.to).name)] : [], orders.map((o) => A("order", o.id))),
        actions: acts(s.id), where: cur, notes: dir === "IN" ? ["Move the order's ship date", "Source the shortfall locally"] : ["Reassign a vehicle", "Tell the customer the new time"] });
    });
    D.inventory.forEach((p) => { const i = X.inv[p.sku];
      if (i.short && !covered[p.sku]) {
        const orders = riskOrders(i.resOrders);
        add({ id: "INC-" + p.sku, sev: orders.length ? "HIGH" : "MEDIUM", kind: "Inventory", ref: "zone:" + p.wh, manager: "MH", orders,
          what: `${p.name}: projected stock falls short by ${num(-i.projected, p.unit)}`, why: `${num(p.cur, p.unit)} on hand and ${num(i.secureIn, p.unit)} arriving in time, against ${num(i.reserved, p.unit)} reserved.`,
          do: "Raise an urgent purchase order or reallocate stock.", affects: [A("zone", p.wh, zone(p.wh).name)].concat(orders.map((o) => A("order", o.id))) });
      } else if (i.onhand !== "OK" && !i.short) {
        const arriving = i.inc.map((s) => `${s.qty} on ${s.id} (${X.ships[s.id].label.toLowerCase()})`).join(", ");
        add({ id: "INC-" + p.sku, sev: i.onhand === "CRITICAL" ? "MEDIUM" : "LOW", kind: "Inventory", ref: "zone:" + p.wh, manager: "MH", orders: [],
          what: `${p.name}: about ${i.cover.toFixed(1)} days of cover on hand`, why: `${num(p.cur, p.unit)} in stock against daily use of ${num(p.use, p.unit)}.`,
          do: arriving ? `Confirm the resupply is stored: ${arriving}.` : "Raise a purchase order.", affects: [A("zone", p.wh, zone(p.wh).name)].concat(i.inc.map((s) => A("ship", s.id))) });
      }
    });
    D.vehicles.filter((v) => v.licence === "EXPIRING").forEach((v) => add({ id: "INC-LIC-" + v.id, sev: "LOW", kind: "Compliance", ref: "vehicle:" + v.id, manager: v.manager, orders: [],
      what: `Licence for truck ${v.id} expires on ${v.expires}`, why: v.ship ? `It is assigned to ${v.ship}.` : "It is on site today.", do: `Notify ${v.company}.`, affects: [A("vehicle", v.id)].concat(v.ship ? [A("ship", v.ship)] : []) }));
    Object.keys(X.gates).forEach((id) => { const g = X.gates[id], z = zone(id);
      if (g.level !== "HIGH" && g.level !== "BLOCKED") return;
      add({ id: "INC-GATE-" + id, sev: g.blocked ? "HIGH" : "MEDIUM", kind: "Gate", ref: "zone:" + id, manager: "RK", orders: [],
        what: g.blocked ? `${z.name} is blocked for ${fmtD(g.blocked)}` : `${z.name} is congested: ${g.queue.length} of ${z.cap} bays in use`, why: `Estimated wait is ${fmtD(g.wait)}.`,
        do: g.alt ? `Send the next inbound vehicle to the ${g.alt.name}.` : "Add a second checker at the gate.", affects: [A("zone", id, z.name)].concat(g.queue.map((v) => A("vehicle", v.id))) });
    });
    X.incidents.sort((a, b) => SEV.indexOf(a.sev) - SEV.indexOf(b.sev) || b.rev - a.rev);

    // ---- totals used by every screen
    const atRisk = D.orders.filter((o) => X.orders[o.id].atRisk), live = all.filter((p) => !["Delivered", "Stored"].includes(p[0].status) && p[0].at >= 0);
    X.total = { rar: rev(atRisk), open: rev(openOrders), ordersAtRisk: atRisk.length, active: live.length, delayed: all.filter((p) => X.ships[p[0].id].late).length,
      short: D.inventory.filter((p) => X.inv[p.sku].short).length, low: D.inventory.filter((p) => X.inv[p.sku].onhand === "LOW").length, crit: D.inventory.filter((p) => X.inv[p.sku].onhand === "CRITICAL").length,
      critical: X.incidents.filter((i) => i.sev === "CRITICAL").length, incidents: X.incidents.length, held: D.vehicles.filter((v) => v.licence === "EXPIRED").length,
      avgDelay: (() => { const l = all.map((p) => X.ships[p[0].id]).filter((x) => x.late && !x.held); return l.length ? l.reduce((n, x) => n + x.delay, 0) / l.length : 0; })() };
    return X;
  }

  window.SafeFlowEngine = { derive, fmtT, fmtD, money, num, locPath, recommendVehicle, assignVehicle };
})();
