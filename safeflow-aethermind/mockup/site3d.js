// 3D factory site (three.js). Presentation only: it draws the state app.js hands it.
// Returns null when WebGL or three.js is unavailable; app.js then keeps the flat flow map.
(function () {
  window.SafeFlowSite3D = function (host) {
    const T = window.THREE;
    if (!T) return null;
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true }); } catch (e) { return null; }

    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const C = { go: css("--go"), caution: css("--caution"), stop: css("--stop") };
    const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const BG = 0x0b0c0f, RAD = Math.PI / 180, S = 1; // S: vehicle scale against the site
    const X0 = -600, X1 = 1600, Z0 = -420, Z1 = 880, TEX = 1.3;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.innerHTML = '<div class="s3-tags"></div>';
    host.prepend(renderer.domElement);
    const tags = host.querySelector(".s3-tags");

    // ---------- scene, camera, light
    const scene = new T.Scene();
    scene.fog = new T.Fog(BG, 1500, 2700);
    const cam = new T.PerspectiveCamera(30, 1000 / 620, 10, 6000);
    const target = new T.Vector3(455, 0, 305), el = 50 * RAD, az = 12 * RAD, dist = 1290;
    cam.position.set(target.x + dist * Math.sin(az) * Math.cos(el), dist * Math.sin(el), target.z + dist * Math.cos(az) * Math.cos(el));
    cam.lookAt(target);
    scene.add(new T.AmbientLight(0xffffff, 0.62), new T.HemisphereLight(0xdfe8ff, 0x101216, 0.3));
    const sun = new T.DirectionalLight(0xffffff, 0.85);
    sun.position.set(target.x - 380, 720, target.z - 300); sun.target.position.copy(target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 620, bottom: -620, near: 10, far: 2200 });
    scene.add(sun, sun.target);

    // ---------- modelling kit
    const geos = {}, mats = {};
    const geo = (k, make) => geos[k] || (geos[k] = make());
    const mat = (c, o) => { const k = c + JSON.stringify(o || ""); return mats[k] || (mats[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.62, metalness: 0.08 }, o))); };
    const glow = (c) => mats["g" + c] || (mats["g" + c] = new T.MeshBasicMaterial({ color: c }));
    function box(w, h, d, m, x, y, z) {
      const b = new T.Mesh(geo(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), typeof m === "object" ? m : mat(m));
      b.position.set(x, y, z); b.castShadow = true; return b;
    }
    function wheel(x, z, r, w) {
      const c = new T.Mesh(geo(`w${r},${w}`, () => new T.CylinderGeometry(r, r, w, 16)), mat(0x0b0c0f, { roughness: 0.9 }));
      c.rotation.z = Math.PI / 2; c.position.set(x, r, z); c.castShadow = true; return c;
    }
    const GLASS = mat(0x0d1116, { roughness: 0.15, metalness: 0.4 }), HEAD = glow(0xfff3cf), TAIL = glow(0xd2382c);
    const PAINT = [0xd5d9de, 0x8c949f, 0x3b4553, 0xb7af9f], BOXC = [0x7a4b3c, 0x3e5d69, 0x5a636f, 0x857647, 0x4d6b52];
    const hash = (s) => [...s].reduce((n, c) => n + c.charCodeAt(0), 0);

    // Vehicles face -Z at rotation 0.
    function truck(n, empty) {
      const g = new T.Group(), c = BOXC[n % BOXC.length];
      g.add(box(20, 3, 76, 0x15181c, 0, 6, 0), box(22, 19, 17, 0xe9ecef, 0, 16.5, -30.5), box(19, 7, 0.6, GLASS, 0, 20.5, -39.1), box(22.5, 6, 8, GLASS, 0, 20.5, -33),
        box(5, 1.8, 0.6, HEAD, -7.5, 9.5, -39.1), box(5, 1.8, 0.6, HEAD, 7.5, 9.5, -39.1), box(5, 1.8, 0.6, TAIL, -8.5, 9, 39.1), box(5, 1.8, 0.6, TAIL, 8.5, 9, 39.1));
      if (empty) g.add(box(24, 2, 57, 0x2b2f35, 0, 8.5, 10.5), box(24, 8, 1.2, 0x2b2f35, 0, 12, -17.5));
      else { g.add(box(24, 25, 57, c, 0, 20.5, 10.5), box(24.4, 1, 57.4, mat(c, { roughness: 0.4 }), 0, 33.2, 10.5)); for (let z = -12; z < 38; z += 8) g.add(box(24.5, 23, 0.8, mat(c, { roughness: 0.9 }), 0, 20.5, z)); }
      [-30, 16, 29].forEach((z) => g.add(wheel(-11, z, 4.8, 3.2), wheel(11, z, 4.8, 3.2)));
      return g;
    }
    function forklift() {
      const g = new T.Group(), dark = 0x17191d;
      g.add(box(16, 9, 16, 0xe0a526, 0, 8, 6), box(16, 8, 5, 0xb5811b, 0, 7.5, 13.5), box(6, 4, 6, dark, 0, 14.5, 8),
        box(1.7, 27, 1.7, 0x2b2f35, -5, 15.5, -3.5), box(1.7, 27, 1.7, 0x2b2f35, 5, 15.5, -3.5), box(11.7, 1.7, 1.7, 0x2b2f35, 0, 28, -3.5), box(12, 6, 1, 0x2b2f35, 0, 5.5, -4.8),
        box(2, 1.2, 13, 0xb8bec6, -5, 2.6, -11), box(2, 1.2, 13, 0xb8bec6, 5, 2.6, -11), box(11, 8, 9, 0x8a6a3c, 0, 7.2, -11),
        box(1, 11, 1, dark, -6.8, 18, 0), box(1, 11, 1, dark, 6.8, 18, 0), box(1, 11, 1, dark, -6.8, 18, 12.5), box(1, 11, 1, dark, 6.8, 18, 12.5), box(15, 1, 14, dark, 0, 23.8, 6.2),
        wheel(-8.6, -1, 3.8, 2.8), wheel(8.6, -1, 3.8, 2.8), wheel(-8, 12, 3, 2.4), wheel(8, 12, 3, 2.4));
      return g;
    }
    function van(n) {
      const g = new T.Group(), c = PAINT[n % PAINT.length];
      g.add(box(20, 15, 46, c, 0, 10.5, 0), box(18, 6, 0.6, GLASS, 0, 14, -23.1), box(20.5, 5, 30, GLASS, 0, 14.5, -3),
        box(4.5, 1.6, 0.6, HEAD, -6.5, 6.5, -23.1), box(4.5, 1.6, 0.6, HEAD, 6.5, 6.5, -23.1), box(4.5, 1.6, 0.6, TAIL, -6.5, 6.5, 23.1), box(4.5, 1.6, 0.6, TAIL, 6.5, 6.5, 23.1),
        wheel(-9.6, -14, 3.8, 2.6), wheel(9.6, -14, 3.8, 2.6), wheel(-9.6, 14, 3.8, 2.6), wheel(9.6, 14, 3.8, 2.6));
      return g;
    }
    function model(v) {
      const n = hash(v.id), g = v.type === "Forklift" ? forklift() : v.type === "Shuttle" ? van(n) : truck(n, /^Empty/.test(v.cargo));
      g.scale.setScalar(v.type === "Forklift" ? S * 1.15 : S); return g;
    }
    const LEN = { Truck: 78 * S, Forklift: 34 * S, Shuttle: 46 * S };

    // ---------- ground: driveways, aprons and parking bays painted on a plane
    const gc = document.createElement("canvas");
    gc.width = (X1 - X0) * TEX; gc.height = (Z1 - Z0) * TEX;
    const gtex = new T.CanvasTexture(gc);
    gtex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const plane = new T.PlaneGeometry(X1 - X0, Z1 - Z0);
    const ground = new T.Mesh(plane, new T.MeshBasicMaterial({ map: gtex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const shade = new T.Mesh(plane, new T.ShadowMaterial({ opacity: 0.5 }));
    shade.rotation.x = -Math.PI / 2; shade.position.set((X0 + X1) / 2, 0.3, (Z0 + Z1) / 2); shade.receiveShadow = true;
    scene.add(ground, shade);
    let dirty = true;
    function paintGround(D) {
      const ways = D.links.map((l) => l.d).concat(["M-600 130H86", "M-600 340H86", "M914 130H1600"]);
      const lane = (w, col, extra) => ways.map((d) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${extra || ""}/>`).join("");
      const aprons = D.zones.filter((z) => z.kind !== "GATE").map((z) => { let bays = ""; for (let i = 0; i <= 4; i++) bays += `M${z.x - 74 + i * 32} ${z.y + 36}v84`;
        return `<rect x="${z.x - 82}" y="${z.y + 28}" width="164" height="98" rx="6" fill="#191C21" stroke="#2B3037"/><path d="${bays}" stroke="#E8EAED" stroke-opacity=".28" stroke-width="1.2"/>`; }).join("");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X0} ${Z0} ${X1 - X0} ${Z1 - Z0}" width="${gc.width}" height="${gc.height}">
        <defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#fff" opacity=".07"/></pattern></defs>
        <rect x="${X0}" y="${Z0}" width="${X1 - X0}" height="${Z1 - Z0}" fill="#0B0C0F"/><rect x="${X0}" y="${Z0}" width="${X1 - X0}" height="${Z1 - Z0}" fill="url(#dots)"/>
        ${lane(36, "#2B3037")}${lane(32, "#1D2025")}${aprons}${lane(1.4, "#E8EAED", 'stroke-opacity=".4" stroke-dasharray="10 12"')}</svg>`;
      const img = new Image();
      img.onload = () => { gc.getContext("2d").drawImage(img, 0, 0, gc.width, gc.height); gtex.needsUpdate = true; dirty = true; };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }

    // ---------- buildings (static)
    const HEIGHT = { WAREHOUSE: 34, PRODUCTION: 46, PACKAGING: 30, LOADING: 12 };
    function edged(b) { b.receiveShadow = true; const e = new T.LineSegments(new T.EdgesGeometry(b.geometry), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 })); e.position.copy(b.position); scene.add(b, e); }
    function build(D) {
      D.zones.forEach((z) => {
        if (z.kind === "GATE") {
          const red = mat(0xc5281c), white = mat(0xe9ecef);
          scene.add(box(5, 20, 5, 0x3a4048, z.x, 10, z.y - 22), box(5, 20, 5, 0x3a4048, z.x, 10, z.y + 22), box(20, 16, 16, 0x1c2026, z.x + 4, 8, z.y - 38));
          for (let i = 0; i < 4; i++) scene.add(box(3, 3, 10, i % 2 ? white : red, z.x, 15, z.y - 15 + i * 10));
          return;
        }
        const h = HEIGHT[z.kind];
        edged(box(150, h, 60, mat(0x171a1f, { roughness: 0.95 }), z.x, h / 2, z.y - 4));
        if (z.kind === "LOADING") { [-60, 0, 60].forEach((dx) => scene.add(box(3, 22, 3, 0x3a4048, z.x + dx, 23, z.y + 22))); edged(box(156, 2.5, 30, mat(0x20242a), z.x, 35, z.y + 12)); }
        else if (z.kind === "PRODUCTION") { [-45, 0, 45].forEach((dx) => edged(box(34, 7, 52, mat(0x1c2026), z.x + dx, h + 3.5, z.y - 4))); scene.add(box(9, 26, 9, 0x2b2f35, z.x + 60, h + 13, z.y - 20)); }
        else [-52, -18, 18, 52].forEach((dx) => scene.add(box(22, 14, 1, 0x2b2f35, z.x + dx, 8, z.y + 26.4)));
      });
    }

    // ---------- per-state content
    const dyn = new T.Group(); scene.add(dyn);
    let pins = [], pulses = [], movers = [], built = false;
    function pin(html, x, y, z, cls, ref, label) {
      const n = document.createElement(ref ? "button" : "div");
      n.className = "s3-tag " + cls; n.innerHTML = html;
      if (ref) { n.dataset.open = ref; n.setAttribute("aria-label", label); }
      tags.appendChild(n); pins.push({ n, p: new T.Vector3(x, y, z) });
    }
    function ring(x, z, col, pulse) {
      const r = new T.Mesh(geo("ring", () => new T.RingGeometry(0.86, 1, 48)), new T.MeshBasicMaterial({ color: col, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: 0.9 }));
      r.rotation.x = -Math.PI / 2; r.position.set(x, 0.9, z); r.scale.setScalar(52); dyn.add(r); if (pulse) pulses.push(r);
    }
    function update(D) {
      if (!built) { build(D); paintGround(D); built = true; }
      while (dyn.children.length) dyn.remove(dyn.children[0]);
      tags.innerHTML = ""; pins = []; pulses = []; movers = [];

      D.zones.forEach((z) => {
        const gate = z.kind === "GATE", vs = D.vehicles.filter((v) => v.at === z.id).sort((a, b) => (b.licence === "EXPIRED") - (a.licence === "EXPIRED")); // a held vehicle sits at the barrier
        pin(`<b>${z.name}</b><span>${gate ? `${z.count} ${z.dir.toLowerCase()} today` : `${z.fill}% ${z.kind === "WAREHOUSE" ? "full" : "in use"}`}</span>`,
          z.x, gate ? 44 : HEIGHT[z.kind] + (z.kind === "LOADING" ? 26 : 2), z.y - (gate ? 30 : 4), (gate ? "zone" : "zone roof") + (!gate && z.kind === "WAREHOUSE" && z.fill < 40 ? " caution" : ""), "zone:" + z.id, z.name);
        vs.forEach((v, i) => {
          const m = model(v), len = LEN[v.type];
          let x, zz;
          if (gate) { x = z.x - 30 - i * 96 - len / 2; zz = z.y; m.rotation.y = -90 * RAD; }
          else { x = z.x - 58 + i * 32; zz = z.y + 40 + len / 2; }
          m.position.set(x, 0, zz); dyn.add(m);
          const flag = v.licence === "EXPIRED" ? "stop" : v.licence === "EXPIRING" ? "caution" : "";
          if (flag) ring(x, zz, C[flag], flag === "stop");
          pin(v.id, x, v.type === "Truck" ? 46 : 36, zz, "veh " + flag, "vehicle:" + v.id, `${v.id} ${v.type}, ${v.state}`);
        });
      });

      if (!STILL) {
        const go = (v, a, b, dur, off, bounce) => { const m = model(v); dyn.add(m); movers.push({ m, a, b, dur, off, bounce }); };
        go({ id: "in-1", type: "Truck", cargo: "x" }, [-560, 130], [150, 130], 15000, 0);
        go({ id: "out-3", type: "Truck", cargo: "x" }, [930, 130], [1560, 130], 13000, 0.35);
        go({ id: "fl-1", type: "Forklift" }, [300, 186], [300, 284], 7000, 0, true);
        go({ id: "fl-2", type: "Forklift" }, [712, 186], [712, 284], 8200, 0.4, true);
      }
      place(); dirty = true;
    }

    function place() {
      pins.forEach(({ n, p }) => { const v = p.clone().project(cam); n.style.left = ((v.x + 1) / 2) * 100 + "%"; n.style.top = ((1 - v.y) / 2) * 100 + "%"; });
    }
    function size() { const w = host.clientWidth; if (!w) return; renderer.setSize(w, Math.round(w * 0.62), false); place(); dirty = true; }
    if (window.ResizeObserver) new ResizeObserver(size).observe(host); else window.addEventListener("resize", size);
    size();

    function frame(t) {
      requestAnimationFrame(frame);
      if (!host.offsetParent || document.hidden) return;
      if (!movers.length && !pulses.length && !dirty) return;
      dirty = false;
      movers.forEach((o) => {
        let p = (t / o.dur + o.off) % 1, back = false;
        if (o.bounce) { back = p > 0.5; p = back ? 2 - p * 2 : p * 2; }
        const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1];
        o.m.position.set(o.a[0] + dx * p, 0, o.a[1] + dz * p);
        o.m.rotation.y = Math.atan2(-dx, -dz) + (back ? Math.PI : 0);
        if (!o.bounce) { const k = Math.min(1, p * 12, (1 - p) * 12); o.m.scale.setScalar(S * Math.max(k, 0.001)); }
      });
      pulses.forEach((r) => { const p = (t / 1200) % 1; r.scale.setScalar(40 + 40 * p); r.material.opacity = 0.9 * (1 - p); });
      renderer.render(scene, cam);
    }
    requestAnimationFrame(frame);
    return { update };
  };
})();
