// ILLUSTRATIVE MOCK DATA for the Round 1 static prototype.
// Every company, person, vehicle, quantity and value here is invented. Nothing is a measurement.
// This file is the single source of truth. Records point at each other by id:
//   location ← shipment → product (sku) ← order → delivery shipment → vehicle → zone/gate
// Everything the screens show about risk, ETA, projected stock and revenue is derived from these
// records by engine.js. Walkthrough steps, manager actions and what-if scenarios only edit records.
(function () {
  const T = (h, m, day) => (day || 0) * 1440 + h * 60 + m;   // minutes from midnight today

  // ---- locations: country → city → port / facility. Factory zones are added below as children of FA.
  const locations = {
    BD: { name: "Bangladesh", type: "COUNTRY", code: "BD" },
    "BD-GZ": { name: "Gazipur", type: "CITY", parent: "BD", lat: 24.0, lon: 90.42 },
    FA: { name: "Demo Knit Campus · Factory A", type: "FACILITY", parent: "BD-GZ" },
    "BD-CTG": { name: "Chattogram", type: "CITY", parent: "BD", lat: 22.33, lon: 91.83 },
    "CTG-PORT": { name: "Chattogram Port", type: "PORT", parent: "BD-CTG", lat: 22.31, lon: 91.8 },
    "CTG-ICD": { name: "Karnaphuli Chemicals depot", type: "FACILITY", parent: "BD-CTG" },
    "BD-BEN": { name: "Benapole", type: "CITY", parent: "BD", lat: 23.04, lon: 88.89 },
    "BEN-LP": { name: "Benapole land port", type: "PORT", parent: "BD-BEN" },
    CN: { name: "China", type: "COUNTRY", code: "CN" },
    "CN-QD": { name: "Qingdao", type: "CITY", parent: "CN", lat: 36.07, lon: 120.32 },
    "QD-MILL": { name: "Eastern Yarn mill", type: "FACILITY", parent: "CN-QD" },
    "QD-PORT": { name: "Qingdao Port", type: "PORT", parent: "CN-QD" },
    "CN-SX": { name: "Shaoxing", type: "CITY", parent: "CN", lat: 30.0, lon: 120.58 },
    "SX-PLANT": { name: "Supplier dye works", type: "FACILITY", parent: "CN-SX" },
    "CN-NB": { name: "Ningbo", type: "CITY", parent: "CN", lat: 29.87, lon: 121.55 },
    "NB-PORT": { name: "Ningbo Port", type: "PORT", parent: "CN-NB" },
    IN: { name: "India", type: "COUNTRY", code: "IN" },
    "IN-SU": { name: "Surat", type: "CITY", parent: "IN", lat: 21.17, lon: 72.83 },
    "SU-PLANT": { name: "Meghna Fibres plant", type: "FACILITY", parent: "IN-SU" },
    "IN-TIR": { name: "Tiruppur", type: "CITY", parent: "IN", lat: 11.11, lon: 77.34 },
    "TIR-PLANT": { name: "Deccan Threads mill", type: "FACILITY", parent: "IN-TIR" },
    "IN-PET": { name: "Petrapole", type: "CITY", parent: "IN", lat: 23.04, lon: 88.87 },
    "PET-LP": { name: "Petrapole land port", type: "PORT", parent: "IN-PET" },
    "IN-KOL": { name: "Kolkata", type: "CITY", parent: "IN", lat: 22.57, lon: 88.36 },
    "KOL-WH": { name: "Kolkata Garments warehouse", type: "FACILITY", parent: "IN-KOL" },
    MY: { name: "Malaysia", type: "COUNTRY", code: "MY" },
    "MY-KL": { name: "Klang", type: "CITY", parent: "MY", lat: 3.0, lon: 101.39 },
    "KL-PLANT": { name: "Bay Polymers plant", type: "FACILITY", parent: "MY-KL" },
    "KL-PORT": { name: "Port Klang", type: "PORT", parent: "MY-KL" },
    AE: { name: "UAE", type: "COUNTRY", code: "AE" },
    "AE-DXB": { name: "Dubai", type: "CITY", parent: "AE", lat: 25.01, lon: 55.06 },
    "DXB-PORT": { name: "Jebel Ali Port", type: "PORT", parent: "AE-DXB" },
    "DXB-DC": { name: "Gulf Apparel distribution centre", type: "FACILITY", parent: "AE-DXB" },
    NP: { name: "Nepal", type: "COUNTRY", code: "NP" },
    "NP-BIR": { name: "Birgunj", type: "CITY", parent: "NP", lat: 27.01, lon: 84.88 },
    "BIR-DP": { name: "Birgunj dry port", type: "PORT", parent: "NP-BIR" },
    "NP-KTM": { name: "Kathmandu", type: "CITY", parent: "NP", lat: 27.72, lon: 85.32 },
    "KTM-DC": { name: "Himal Retail depot", type: "FACILITY", parent: "NP-KTM" },
    DE: { name: "Germany", type: "COUNTRY", code: "DE" },
    "DE-HH": { name: "Hamburg", type: "CITY", parent: "DE", lat: 53.54, lon: 9.98 },
    "HH-PORT": { name: "Port of Hamburg", type: "PORT", parent: "DE-HH" },
    "HH-DC": { name: "Nordhaus distribution centre", type: "FACILITY", parent: "DE-HH" }
  };
  const SEA = (note) => ({ leg: "Sea freight", note }), ROAD = (note) => ({ leg: "Road", note });
  const at = (loc, t) => ({ loc, t });

  const factory = {
    name: "Factory A",
    now: T(14, 30),
    kpi: { vehicles: 12, inbound: 17, outbound: 23, pending: 8, stock: 68, value: "৳ 42.6 L" },
    trend: { stock: [74, 73, 72, 71, 70, 69, 69, 68], outbound: [2, 5, 8, 11, 14, 17, 20, 23] },
    zones: [
      { id: "IG", name: "Import gate", kind: "GATE", dir: "IN", count: 6, cap: 4, proc: 6, x: 86, y: 130 },
      { id: "MG", name: "Main gate", kind: "GATE", dir: "IN", count: 11, cap: 4, proc: 6, x: 86, y: 340 },
      { id: "ST", name: "Import storage", kind: "WAREHOUSE", fill: 54, x: 300, y: 130 },
      { id: "RW", name: "Raw materials", kind: "WAREHOUSE", fill: 38, x: 300, y: 340 },
      { id: "PH", name: "Production", kind: "PRODUCTION", fill: 82, x: 510, y: 235 },
      { id: "PK", name: "Packaging", kind: "PACKAGING", fill: 64, x: 712, y: 130 },
      { id: "FG", name: "Finished goods", kind: "WAREHOUSE", fill: 81, x: 712, y: 340 },
      { id: "LD", name: "Loading dock", kind: "LOADING", fill: 75, x: 900, y: 340 },
      { id: "EG", name: "Export gate", kind: "GATE", dir: "OUT", count: 23, cap: 4, proc: 5, x: 914, y: 130 }
    ],
    links: [
      { d: "M152 130H216", w: 9 }, { d: "M152 340H216", w: 11 }, { d: "M300 176V294", w: 6 },
      { d: "M384 130C412 130 398 218 426 218", w: 7 }, { d: "M384 340C412 340 398 252 426 252", w: 11 },
      { d: "M594 218C618 218 604 130 628 130", w: 11 }, { d: "M712 176V294", w: 11 }, { d: "M796 340H816", w: 12 }, { d: "M905 294V176", w: 12 }
    ],
    managers: { RK: "R. Karim · Inbound logistics", SA: "S. Akter · Dispatch", MH: "M. Hossain · Warehouse" },
    vehicles: [
      { id: "V-102", reg: "DM-TA-11-4821", type: "Truck", cap: 14, company: "Eastern Yarn Ltd", driver: "A. Mia", licence: "VALID", expires: "14 Mar 2027", state: "Unloading", at: "RW", cargo: "Cotton yarn 30s · 12 t", ship: "IN-2041", manager: "RK", since: "14:02" },
      { id: "V-118", reg: "DM-TA-13-0934", type: "Truck", cap: 10, company: "Meghna Fibres", driver: "S. Islam", licence: "VALID", expires: "02 Aug 2027", state: "Checked in", at: "MG", cargo: "Polyester fibre · 8 t", ship: "IN-2043", manager: "RK", since: "14:24" },
      { id: "V-135", reg: "DM-TA-13-8875", type: "Truck", cap: 8, company: "Bay Polymers", driver: "F. Ahmed", licence: "VALID", expires: "18 Apr 2027", state: "Unloading", at: "ST", cargo: "Elastane · 2.5 t", ship: "IN-2044", manager: "RK", since: "14:20" },
      { id: "V-104", reg: "DM-TA-15-7730", type: "Truck", cap: 12, company: "Padma Freight", driver: "R. Ali", licence: "VALID", expires: "21 Jan 2027", state: "Loading", at: "LD", cargo: "Polo shirts · 4,800 pcs", ship: "D-204", manager: "SA", since: "13:48" },
      { id: "V-127", reg: "DM-TA-14-3306", type: "Truck", cap: 12, company: "Jamuna Carriers", driver: "M. Khan", licence: "EXPIRING", expires: "11 Dec 2026", state: "Waiting to load", at: "LD", cargo: "Empty, collecting D-206", ship: "D-206", manager: "SA", since: "14:29" },
      { id: "V-140", reg: "DM-TA-16-1042", type: "Truck", cap: 12, free: true, company: "Jamuna Carriers", driver: "N. Roy", licence: "VALID", expires: "30 Sep 2027", state: "Checked in", at: "MG", cargo: "Empty, awaiting assignment", ship: null, manager: "SA", since: "14:10" },
      { id: "V-122", reg: "DM-TA-12-6641", type: "Truck", cap: 6, free: true, company: "Factory fleet", driver: "H. Sarker", licence: "VALID", expires: "05 May 2027", state: "Loading transfer", at: "ST", cargo: "Cotton yarn 30s · 4 t", ship: null, manager: "MH", since: "Fleet" },
      { id: "F-07", reg: "Fleet F-07", type: "Forklift", company: "Factory fleet", driver: "P. Das", licence: "VALID", expires: "Inspection due Feb 2027", state: "Working", at: "PH", cargo: "Work in progress · 2 pallets", ship: null, manager: "MH", since: "Fleet" },
      { id: "F-03", reg: "Fleet F-03", type: "Forklift", company: "Factory fleet", driver: "B. Paul", licence: "VALID", expires: "Inspection due Jan 2027", state: "Working", at: "PK", cargo: "Packed cartons · 1 pallet", ship: null, manager: "MH", since: "Fleet" },
      { id: "F-11", reg: "Fleet F-11", type: "Forklift", company: "Factory fleet", driver: "L. Biswas", licence: "VALID", expires: "Inspection due Mar 2027", state: "Working", at: "RW", cargo: "Polyester fibre · 1 pallet", ship: null, manager: "MH", since: "Fleet" },
      { id: "F-05", reg: "Fleet F-05", type: "Forklift", company: "Factory fleet", driver: "D. Barua", licence: "VALID", expires: "Inspection due Dec 2026", state: "Working", at: "FG", cargo: "Polo shirts · 1 pallet", ship: "D-204", manager: "SA", since: "Fleet" },
      { id: "S-02", reg: "Fleet S-02", type: "Shuttle", company: "Factory fleet", driver: "O. Faruk", licence: "VALID", expires: "27 Jul 2027", state: "Staff shuttle", at: "PH", cargo: "Staff shuttle", ship: null, manager: "MH", since: "Fleet" }
    ],
    // Shipments. `path` is the journey; `at` is the index of the current stage. sched = planned arrival
    // (inbound) or dispatch (outbound); delays = known causes in minutes. `value` is in lakh taka.
    inbound: [
      { id: "IN-2041", vehicle: "V-102", party: "Eastern Yarn Ltd", product: "Cotton yarn 30s", sku: "RM-YRN-30", q: 12, qty: "12 t", value: 30.0, country: "China", time: "14:02", gate: "IG", to: "RW", status: "Unloading", manager: "RK", sched: T(14, 0), delays: [{ r: "Gate processing", m: 2 }],
        path: [at("QD-MILL", "22 Oct"), at("QD-PORT", "26 Oct"), SEA("19 days"), at("CTG-PORT", "16 Nov"), ROAD("V-102"), at("IG", "14:02"), at("RW", "14:08")], at: 6 },
      { id: "IN-2043", vehicle: "V-118", party: "Meghna Fibres", product: "Polyester fibre", sku: "RM-PES-01", q: 8, qty: "8 t", value: 9.6, country: "India", time: "14:24", gate: "MG", to: "RW", status: "Arrived", manager: "RK", sched: T(14, 20), delays: [{ r: "Gate processing", m: 4 }],
        path: [at("SU-PLANT", "24 Nov"), at("PET-LP", "27 Nov"), at("BEN-LP", "27 Nov"), ROAD("V-118"), at("MG", "14:24"), at("RW")], at: 4 },
      { id: "IN-2044", vehicle: "V-135", party: "Bay Polymers", product: "Elastane", sku: "RM-ELA-02", q: 2.5, qty: "2.5 t", value: 14.5, country: "Malaysia", time: "14:20", gate: "IG", to: "ST", status: "Unloading", manager: "RK", sched: T(14, 15), delays: [{ r: "Gate processing", m: 5 }],
        path: [at("KL-PLANT", "9 Nov"), at("KL-PORT", "11 Nov"), SEA("9 days"), at("CTG-PORT", "21 Nov"), ROAD("V-135"), at("IG", "14:20"), at("ST", "14:26")], at: 6 },
      { id: "IN-2046", vehicle: null, party: "Karnaphuli Chemicals", product: "Reactive dyes", sku: "RM-DYE-07", q: 1.8, qty: "1.8 t", value: 7.4, country: "China", time: "ETA 14:35", gate: "MG", to: "ST", status: "Arriving", manager: "RK", sched: T(14, 35), delays: [],
        path: [at("SX-PLANT", "28 Oct"), at("NB-PORT", "31 Oct"), SEA("17 days"), at("CTG-PORT", "18 Nov"), at("CTG-ICD", "20 Nov"), ROAD("carrier truck"), at("MG"), at("ST")], at: 5 },
      { id: "IN-2048", vehicle: null, party: "Deccan Threads", product: "Sewing thread", sku: "RM-THR-03", q: 600, qty: "600 cones", value: 1.9, country: "India", time: "ETA 16:10", gate: "MG", to: "RW", status: "In transit", manager: "RK", sched: T(16, 10), delays: [],
        path: [at("TIR-PLANT", "23 Nov"), at("PET-LP", "27 Nov"), at("BEN-LP", "28 Nov"), ROAD("carrier truck"), at("MG"), at("RW")], at: 3 },
      { id: "IN-2050", vehicle: null, party: "Eastern Yarn Ltd", product: "Cotton yarn 30s", sku: "RM-YRN-30", q: 20, qty: "20 t", value: 50.0, country: "China", time: "ETA tomorrow 09:00", gate: "IG", to: "RW", status: "At port", manager: "RK", sched: T(9, 0, 1), delays: [],
        path: [at("QD-MILL", "4 Nov"), at("QD-PORT", "7 Nov"), SEA("20 days"), at("CTG-PORT", "27 Nov"), ROAD("carrier truck"), at("IG"), at("RW")], at: 3 }
    ],
    outbound: [
      { id: "D-204", order: "ORD-204", vehicle: "V-104", party: "Gulf Apparel Trading", product: "Polo shirts", sku: "FG-POL-04", q: 4800, qty: "4,800 pcs", value: 5.3, country: "UAE", time: "Due 16:30", status: "Loading", manager: "SA", sched: T(16, 30), delays: [{ r: "Loading is behind plan at bay 2", m: 20 }],
        path: [at("FG", "13:40"), at("LD", "13:52"), at("EG"), ROAD("V-104"), at("CTG-PORT"), SEA("12 days"), at("DXB-PORT"), at("DXB-DC")], at: 1 },
      { id: "D-201", order: "ORD-201", vehicle: "V-109", party: "Kolkata Garments", product: "Knit T-shirts", sku: "FG-TEE-11", q: 9600, qty: "9,600 pcs", value: 8.6, country: "India", time: "Left 14:27", status: "Dispatched", manager: "SA", sched: T(14, 30), delays: [],
        path: [at("FG", "13:10"), at("LD", "13:25"), at("EG", "14:27"), ROAD("V-109"), at("BEN-LP"), at("PET-LP"), at("KOL-WH")], at: 3 },
      { id: "D-206", order: "ORD-206", vehicle: "V-127", party: "Himal Retail", product: "Hoodies", sku: "FG-HOD-09", q: 2400, qty: "2,400 pcs", value: 6.1, country: "Nepal", time: "Due 17:15", status: "Preparing", manager: "SA", sched: T(17, 15), delays: [],
        path: [at("FG", "14:05"), at("LD"), at("EG"), ROAD("V-127"), at("BIR-DP"), at("KTM-DC")], at: 0 },
      { id: "D-207", order: "ORD-207", vehicle: null, party: "Gulf Apparel Trading", product: "Kids wear", sku: "FG-KID-02", q: 3000, qty: "3,000 pcs", value: 4.2, country: "UAE", time: "Due 18:00", status: "Pending", manager: "SA", sched: T(18, 0), delays: [],
        path: [at("PH", "In dyeing"), at("FG"), at("LD"), at("EG"), ROAD("unassigned"), at("CTG-PORT"), SEA("12 days"), at("DXB-PORT"), at("DXB-DC")], at: 0 },
      { id: "D-212", order: "ORD-212", vehicle: null, party: "Nordhaus Retail", product: "Knit T-shirts", sku: "FG-TEE-11", q: 80000, qty: "80,000 pcs", value: 36.8, country: "Germany", time: "Due in 6 days", status: "Planned", manager: "SA", sched: T(15, 0, 6), delays: [],
        path: [at("PH", "Knitting starts tomorrow"), at("FG"), at("LD"), at("EG"), ROAD("unassigned"), at("CTG-PORT"), SEA("26 days"), at("HH-PORT"), at("HH-DC")], at: -1 },
      { id: "D-198", order: "ORD-198", vehicle: "V-096", party: "Kolkata Garments", product: "Leggings", sku: "FG-LEG-06", q: 6000, qty: "6,000 pcs", value: 4.9, country: "India", time: "13:05", status: "Delivered", manager: "SA", sched: T(13, 0), delays: [],
        path: [at("FG", "Yesterday"), at("LD", "Yesterday"), at("EG", "Yesterday"), ROAD("V-096"), at("BEN-LP", "06:10"), at("PET-LP", "08:40"), at("KOL-WH", "13:05")], at: 6 }
    ],
    // Orders. reserve = finished stock held for it; needs = raw material it must have by a time.
    orders: [
      { id: "ORD-204", customer: "Gulf Apparel Trading", product: "Polo shirts", qty: "4,800 pcs", value: 5.3, ship: "D-204", status: "Ready", promised: "Dispatch by 16:30 today", manager: "SA", reserve: { sku: "FG-POL-04", q: 4800 } },
      { id: "ORD-201", customer: "Kolkata Garments", product: "Knit T-shirts", qty: "9,600 pcs", value: 8.6, ship: "D-201", status: "In transit", promised: "Dispatch by 14:30 today", manager: "SA" },
      { id: "ORD-206", customer: "Himal Retail", product: "Hoodies", qty: "2,400 pcs", value: 6.1, ship: "D-206", status: "Packed", promised: "Dispatch by 17:15 today", manager: "SA", reserve: { sku: "FG-HOD-09", q: 2400 } },
      { id: "ORD-207", customer: "Gulf Apparel Trading", product: "Kids wear", qty: "3,000 pcs", value: 4.2, ship: "D-207", status: "Processing", promised: "Dispatch by 18:00 today", manager: "SA", needs: { sku: "RM-DYE-07", q: 1.1, by: T(15, 30), why: "dyeing must start by 15:30" } },
      { id: "ORD-212", customer: "Nordhaus Retail", product: "Knit T-shirts", qty: "80,000 pcs", value: 36.8, ship: "D-212", status: "Confirmed", promised: "Ship in 6 days", manager: "SA", needs: { sku: "RM-YRN-30", q: 40, by: T(14, 0, 1), why: "knitting starts tomorrow at 14:00" } },
      { id: "ORD-198", customer: "Kolkata Garments", product: "Leggings", qty: "6,000 pcs", value: 4.9, ship: "D-198", status: "Delivered", promised: "Deliver by 14:00 today", manager: "SA" }
    ],
    // Stock on hand. cap = warehouse space for it; use = average daily use; hold = reserved outside orders.
    inventory: [
      { sku: "RM-YRN-30", name: "Cotton yarn 30s", cat: "Raw material", wh: "RW", cur: 18.4, unit: "t", cap: 48, use: 5.2 },
      { sku: "RM-PES-01", name: "Polyester fibre", cat: "Raw material", wh: "RW", cur: 22, unit: "t", cap: 36, use: 3, hold: 4 },
      { sku: "RM-ELA-02", name: "Elastane", cat: "Raw material", wh: "ST", cur: 1.1, unit: "t", cap: 5, use: 0.6, hold: 0.8 },
      { sku: "RM-DYE-07", name: "Reactive dyes", cat: "Raw material", wh: "ST", cur: 0.9, unit: "t", cap: 3.3, use: 0.25 },
      { sku: "FG-TEE-11", name: "Knit T-shirts", cat: "Finished goods", wh: "FG", cur: 41200, unit: "pcs", cap: 50800 },
      { sku: "FG-POL-04", name: "Polo shirts", cat: "Finished goods", wh: "FG", cur: 9100, unit: "pcs", cap: 16000 },
      { sku: "FG-HOD-09", name: "Hoodies", cat: "Finished goods", wh: "FG", cur: 3100, unit: "pcs", cap: 6000 }
    ],
    timeline: [
      ["14:29", "Gate in", "V-127 entered through the Main gate · collecting D-206"],
      ["14:27", "Gate out", "D-201 left through the Export gate · 9,600 pcs to India"],
      ["14:24", "Gate in", "V-118 entered through the Main gate · IN-2043"],
      ["14:20", "Gate in", "V-135 entered through the Import gate · IN-2044"],
      ["14:12", "Inventory", "Elastane fell below 2 days of cover"],
      ["14:02", "Warehouse", "IN-2041 unloading started at Raw materials"],
      ["13:05", "Delivery", "D-198 delivered · India"]
    ],
    gatelog: [
      { t: "14:29", dir: "IN", vehicle: "V-127", company: "Jamuna Carriers", cargo: "Empty, collecting D-206", gate: "Main gate", check: "EXPIRING" },
      { t: "14:27", dir: "OUT", vehicle: "V-109", company: "Padma Freight", cargo: "Knit T-shirts · 9,600 pcs · D-201", gate: "Export gate", check: "VALID" },
      { t: "14:24", dir: "IN", vehicle: "V-118", company: "Meghna Fibres", cargo: "Polyester fibre · 8 t · IN-2043", gate: "Main gate", check: "VALID" },
      { t: "14:20", dir: "IN", vehicle: "V-135", company: "Bay Polymers", cargo: "Elastane · 2.5 t · IN-2044", gate: "Import gate", check: "VALID" },
      { t: "14:10", dir: "IN", vehicle: "V-140", company: "Jamuna Carriers", cargo: "Empty, awaiting assignment", gate: "Main gate", check: "VALID" },
      { t: "14:02", dir: "IN", vehicle: "V-102", company: "Eastern Yarn Ltd", cargo: "Cotton yarn 30s · 12 t · IN-2041", gate: "Import gate", check: "VALID" },
      { t: "13:48", dir: "IN", vehicle: "V-104", company: "Padma Freight", cargo: "Empty, collecting D-204", gate: "Main gate", check: "VALID" },
      { t: "13:05", dir: "OUT", vehicle: "V-096", company: "Padma Freight", cargo: "Leggings · 6,000 pcs · D-198", gate: "Export gate", check: "VALID" },
      { t: "12:41", dir: "OUT", vehicle: "V-088", company: "Jamuna Carriers", cargo: "Knit T-shirts · 7,200 pcs · D-195", gate: "Export gate", check: "VALID" }
    ],
    trade: { imports: [["China", 38], ["India", 21], ["Malaysia", 12]], exports: [["India", 42], ["UAE", 31], ["Nepal", 18]] },
    review: {
      hours: ["06", "07", "08", "09", "10", "11", "12", "13", "14", "15"],
      vin: [1, 3, 2, 2, 1, 2, 1, 2, 3, 0], vout: [0, 2, 3, 3, 2, 3, 2, 3, 4, 1],
      received: [["Cotton yarn 30s", "12 t", "China"], ["Polyester fibre", "8 t", "India"], ["Elastane", "2.5 t", "Malaysia"], ["Carton boxes", "4,000 pcs", "Bangladesh"]],
      dispatched: [["Knit T-shirts", "16,800 pcs", "India"], ["Leggings", "6,000 pcs", "India"], ["Polo shirts", "4,800 pcs", "UAE"], ["Hoodies", "1,200 pcs", "Nepal"]],
      managers: [["S. Akter · Dispatch", 24, 17], ["R. Karim · Inbound logistics", 17, 14], ["M. Hossain · Warehouse", 21, 19]],
      stats: [["16 / 24", "Deliveries dispatched"], ["93%", "Dispatched on time"], ["47 min", "Average time on site"], ["1", "Vehicle held at gate"], ["৳ 47.9 L", "Value dispatched"]]
    }
  };
  factory.zones.forEach((z) => { locations[z.id] = { name: z.name, type: z.kind === "GATE" ? "GATE" : "ZONE", parent: "FA" }; });

  const find = (list, id) => list.find((x) => x.id === id);
  const log = (d, t, k, m) => d.timeline.unshift([t, k, m]);

  // ---- walkthrough: each step edits records; every screen follows from the records.
  const steps = [
    { label: "Site overview", clock: "14:30", now: T(14, 30), narration: "One screen for the whole factory: what is coming in, what is going out, what is in stock, and what is at risk." },
    { label: "Gate check", clock: "14:36", now: T(14, 36), narration: "A truck with an expired licence arrives and is held. The system follows the chain: its shipment, the stock it carries, the order that needs it.",
      apply(d) {
        d.kpi.vehicles++;
        d.vehicles.push({ id: "V-131", reg: "CM-TA-08-2217", type: "Truck", cap: 5, company: "Karnaphuli Chemicals", driver: "J. Uddin", licence: "EXPIRED", expires: "12 Nov 2026", state: "Held at gate", at: "MG", cargo: "Reactive dyes · 1.8 t", ship: "IN-2046", manager: "RK", since: "14:36" });
        const s = find(d.inbound, "IN-2046"); Object.assign(s, { vehicle: "V-131", time: "14:36", status: "At gate", at: 6 }); s.path[5].note = "V-131"; s.path[6].t = "14:36";
        log(d, "14:36", "Compliance", "V-131 held at the Main gate · licence expired");
        d.gatelog.unshift({ t: "14:36", dir: "HELD", vehicle: "V-131", company: "Karnaphuli Chemicals", cargo: "Reactive dyes · 1.8 t · IN-2046", gate: "Main gate", check: "EXPIRED" });
      } },
    { label: "Stock received", clock: "14:52", now: T(14, 52), narration: "Unloading finishes. Stock rises on its own, the low-stock warning clears, and the empty truck checks out.",
      apply(d) {
        d.kpi.vehicles--; d.kpi.stock = 71; d.trend.stock.push(71);
        d.vehicles = d.vehicles.filter((v) => v.id !== "V-102");
        find(d.inbound, "IN-2041").status = "Stored";
        d.inventory.find((p) => p.sku === "RM-YRN-30").cur += 12;
        find(d.zones, "RW").fill = 52;
        log(d, "14:49", "Inventory", "Cotton yarn 30s: +12 t stored at Raw materials · IN-2041"); log(d, "14:52", "Gate out", "V-102 left empty through the Main gate");
        d.gatelog.unshift({ t: "14:52", dir: "OUT", vehicle: "V-102", company: "Eastern Yarn Ltd", cargo: "Empty · IN-2041 stored", gate: "Main gate", check: "VALID" });
      } },
    { label: "Delivery dispatched", clock: "15:18", now: T(15, 18), narration: "Delivery D-204 is loaded and leaves. Stock, the order, export figures, value and revenue at risk all update together.",
      apply(d) {
        d.kpi.vehicles--; d.kpi.outbound = 24; d.kpi.pending = 7; d.kpi.value = "৳ 47.9 L"; d.trend.outbound.push(24);
        d.vehicles = d.vehicles.filter((v) => v.id !== "V-104");
        const s = find(d.outbound, "D-204"); Object.assign(s, { time: "Left 15:18", status: "Dispatched", at: 3, delays: [] }); s.path[2].t = "15:18";
        find(d.orders, "ORD-204").status = "Dispatched";
        d.inventory.find((p) => p.sku === "FG-POL-04").cur -= 4800;
        find(d.zones, "FG").fill = 77; find(d.zones, "EG").count = 24;
        d.trade.exports.find((c) => c[0] === "UAE")[1] = 32;
        log(d, "15:18", "Gate out", "D-204 left through the Export gate · 4,800 pcs to the UAE");
        d.gatelog.unshift({ t: "15:18", dir: "OUT", vehicle: "V-104", company: "Padma Freight", cargo: "Polo shirts · 4,800 pcs · D-204", gate: "Export gate", check: "VALID" });
      } },
    { label: "Disruption", clock: "15:40", now: T(15, 40), view: "risk", narration: "A yarn shipment is delayed two days at Chattogram Port. The system traces the impact to stock, an order and revenue, and proposes an action you can test first.",
      apply(d) {
        const s = find(d.inbound, "IN-2050"); s.delays.push({ r: "Port congestion at Chattogram: berth and customs backlog", m: 2880 }); s.time = "ETA in 3 days";
        log(d, "15:40", "Supply chain", "IN-2050 delayed 2 days at Chattogram Port · 20 t cotton yarn");
      } }
  ];

  // ---- manager actions: one click each. They edit records; the engine recalculates everything else.
  const actions = {
    "transfer:IN-2046": { for: "IN-2046", label: "Approve supervised transfer to fleet truck V-122", outcome: "Dyes reach Import storage about 25 min later; V-131 stays outside.",
      ok: (d) => !!find(d.vehicles, "V-131"),
      apply(d, t) { const s = find(d.inbound, "IN-2046"); s.vehicle = "V-122"; s.status = "Unloading"; s.at = 7; s.delays = []; s.sched = d.now; s.transferred = true;
        Object.assign(find(d.vehicles, "V-122"), { state: "Unloading", cargo: "Reactive dyes · 1.8 t", ship: "IN-2046", free: false });
        Object.assign(find(d.vehicles, "V-131"), { cargo: "Empty after transfer", ship: null });
        log(d, t, "Manager action", "Supervised transfer approved: IN-2046 moved to fleet truck V-122"); } },
    "priority:D-204": { for: "D-204", label: "Give bay 2 priority for D-204", outcome: "Loading finishes on time; dispatch at 16:30.",
      ok: (d) => find(d.outbound, "D-204").status === "Loading",
      apply(d, t) { find(d.outbound, "D-204").delays = []; log(d, t, "Manager action", "Loading bay 2 prioritised for D-204"); } },
    "split:IN-2050": { for: "IN-2050", label: "Release 12 t by express road tonight", outcome: "12 t arrives tomorrow 11:00, in time for knitting; 8 t follows by the delayed route.",
      ok: (d) => find(d.inbound, "IN-2050").q === 20,
      apply(d, t) { const s = find(d.inbound, "IN-2050"); s.q = 8; s.qty = "8 t"; s.value = 20;
        d.inbound.push({ id: "IN-2050-R", vehicle: null, party: "Eastern Yarn Ltd", product: "Cotton yarn 30s", sku: "RM-YRN-30", q: 12, qty: "12 t", value: 30, country: "China", time: "ETA tomorrow 11:00", gate: "IG", to: "RW", status: "In transit", manager: "RK", sched: T(11, 0, 1), delays: [],
          path: [at("QD-MILL", "4 Nov"), at("QD-PORT", "7 Nov"), SEA("20 days"), at("CTG-PORT", "27 Nov"), ROAD("express road"), at("IG"), at("RW")], at: 4 });
        log(d, t, "Manager action", "IN-2050 split: 12 t released by express road as IN-2050-R"); } }
  };

  // ---- what-if scenarios: a change to try on a copy of the current records, plus a fix to test.
  const scenarios = [
    { id: "port", label: "Port delay on yarn", desc: "IN-2050 is held 2 more days at Chattogram Port",
      apply(d) { find(d.inbound, "IN-2050").delays.push({ r: "Further port delay (what-if)", m: 2880 }); },
      fix: { label: "Release 12 t by express road tonight", apply(d) { if (actions["split:IN-2050"].ok(d)) actions["split:IN-2050"].apply(d, "—"); } } },
    { id: "gate", label: "Main gate blocked", desc: "The Main gate is closed for 2 hours",
      apply(d) { find(d.zones, "MG").blocked = 120; },
      fix: { label: "Send inbound traffic to the Import gate", apply(d) { d.inbound.forEach((s) => { if (s.gate === "MG") s.divert = "IG"; }); } } },
    { id: "truck", label: "Truck breaks down", desc: "V-127, assigned to delivery D-206, becomes unavailable",
      apply(d) { const v = find(d.vehicles, "V-127"); if (v) { v.down = true; v.state = "Broken down"; } },
      fix: { label: "Reassign D-206 to the recommended vehicle", assign: "D-206" } },
    { id: "dyes", label: "Dye delivery runs late", desc: "IN-2046 reaches the factory 90 minutes behind schedule",
      apply(d) { const s = find(d.inbound, "IN-2046"); if (s.status !== "Unloading") s.delays.push({ r: "Carrier running late (what-if)", m: 90 }); },
      fix: { label: "Start dyeing with stock on hand, top up on arrival", apply(d) { find(d.orders, "ORD-207").needs.q = 0.9; } } }
  ];

  window.SAFEFLOW_MOCK = { campus: "Demo Knit Campus", locations, factory, steps, actions, scenarios };
})();
