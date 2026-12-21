/* Builds real 3D circuit boards from KiCad geometry. 1 unit = 1 mm, y is up. Needs three.js r128. */
const Scene3D = (() => {
  if (!window.THREE) return null;
  const T3 = THREE, THICK = 1.6;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const small = matchMedia('(max-width:700px)').matches;

  /* ---- materials ---- */
  const lin = c => new T3.Color(c).convertSRGBToLinear();
  const std = (color, rough, metal, more = {}) => new T3.MeshStandardMaterial({ ...more, color: lin(color), roughness: rough, metalness: metal, envMapIntensity: metal ? 1.05 : .38, ...(more.emissive ? { emissive: lin(more.emissive) } : {}) });
  const MAT = {
    black: std('#17181a', .5, 0), dark: std('#26282b', .62, 0), rubber: std('#0c0c0d', .85, 0), white: std('#e9e7e2', .5, 0),
    metal: std('#d4d7da', .27, 1), brushed: std('#aeb2b6', .42, 1), gold: std('#f0bd55', .24, 1), solder: std('#c3c7cb', .32, 1),
    tan: std('#b99b6b', .6, 0), beige: std('#d9bd8d', .55, 0), orange: std('#d9822b', .45, 0), blue: std('#1f58b8', .42, 0),
    green: std('#1c6b4f', .45, 0), relay: std('#e6e2d8', .42, 0), brown: std('#6b3a1c', .5, 0), red: std('#b8261f', .5, 0),
    ledR: std('#ff3b28', .22, 0, { transparent: true, opacity: .86, emissive: '#7a1008' }), ledG: std('#4be08a', .25, 0, { emissive: '#0f7a3b' }), ledY: std('#ffd23b', .25, 0, { emissive: '#7a5a00' })
  };
  const GEO = {
    box: new T3.BoxGeometry(1, 1, 1), cyl: new T3.CylinderGeometry(.5, .5, 1, 32), ball: new T3.SphereGeometry(.5, 28, 18),
    dome: new T3.SphereGeometry(.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), hex: new T3.CylinderGeometry(.5, .5, 1, 6)
  };

  /* ---- studio lighting, baked once per renderer ---- */
  function studio(r) {
    const s = new T3.Scene(), pm = new T3.PMREMGenerator(r);
    s.background = new T3.Color('#1b1a19');
    const lamp = (x, y, z, w, h, c, i) => { const m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ color: new T3.Color(c).multiplyScalar(i), side: T3.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    lamp(0, 9, 0, 9, 6, '#ffffff', 7); lamp(-9, 4, 3, 3, 8, '#ffffff', 6); lamp(9, 3, -2, 3, 9, '#ffb48a', 7); lamp(0, 3, 10, 10, 2, '#ffffff', 2.5); lamp(2, -8, 0, 12, 12, '#6b6660', .5);
    const t = pm.fromScene(s, .025).texture; pm.dispose(); return t;
  }
  function renderer(canvas, w, h) {
    const r = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    r.setPixelRatio(1); r.setSize(w, h, false); r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap; return r;
  }
  function stage(r) {
    const s = new T3.Scene(); s.environment = studio(r);
    const k = new T3.DirectionalLight('#fff4e8', 2.1); k.castShadow = true; k.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); k.shadow.bias = -.0006; k.shadow.normalBias = .08;
    const u = new T3.DirectionalLight('#dfe6ff', 2.4); u.position.set(40, -100, 60); s.add(k, k.target, u); s.userData.key = k; return s;
  }

  /* ---- painted copper, mask and silkscreen ---- */
  const LOOK = {
    black: { mask: '#101113', pour: '#1b1d20', trace: '#33373c', silk: '#f3f1ec' },
    orange: { mask: '#c8431a', pour: '#d9511f', trace: '#f07a45', silk: '#fff6ee' }
  };
  function paint(b, side, look, res) {
    const k = Math.min(res / Math.max(b.w, b.h), 42), W = Math.round(b.w * k), H = Math.round(b.h * k), L = LOOK[look];
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; return [c, g]; };
    const [cc, c] = mk(), [mc, m] = mk(), [hc, h] = mk();
    const fill = (g, col) => { g.fillStyle = col; g.fillRect(-1, -1, b.w + 2, b.h + 2); };
    fill(c, L.mask); fill(m, 'rgb(0,118,0)'); fill(h, '#555');
    const pour = new Path2D(side === 'F' ? b.zf : b.zb), cu = side === 'F' ? b.f : b.b;
    c.fillStyle = L.pour; c.fill(pour); h.fillStyle = '#777'; h.fill(pour);
    for (const [w, d] of cu) { const p = new Path2D(d); for (const [g, col] of [[c, L.trace], [h, '#999']]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(p); } }
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    for (const [x, y, s, d] of b.v) { dot(x, y, s / 2, L.trace); dot(x, y, d / 2, '#0a0a0a'); }
    for (const [x, y, w, hh, rot, shp, hole, sd] of b.p) {
      if (sd !== 'T' && sd !== side) continue;
      for (const [g, col] of [[c, '#e9b757'], [m, 'rgb(0,66,255)'], [h, '#a8a8a8']]) {
        g.save(); g.translate(x, y); g.rotate(rot * Math.PI / 180); g.fillStyle = col; g.beginPath();
        const r = shp === 2 ? .12 : Math.min(w, hh) / 2, a = w / 2, q = hh / 2;
        g.moveTo(-a + r, -q); g.arcTo(a, -q, a, q, r); g.arcTo(a, q, -a, q, r); g.arcTo(-a, q, -a, -q, r); g.arcTo(-a, -q, a, -q, r); g.fill(); g.restore();
      }
      if (hole) { dot(x, y, hole / 2, '#070707'); m.fillStyle = 'rgb(0,230,0)'; m.beginPath(); m.arc(x, y, hole / 2, 0, 7); m.fill(); }
    }
    if (side === 'F') {
      c.strokeStyle = L.silk; c.lineWidth = .15; c.stroke(new Path2D(b.s)); c.fillStyle = L.silk; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const [s, x, y, rot, z] of b.t) { c.save(); c.translate(x, y); c.rotate(-(((rot + 90) % 180 + 180) % 180 - 90) * Math.PI / 180); c.font = `600 ${z * 1.25}px Poppins,Arial,sans-serif`; c.fillText(s, 0, 0); c.restore(); }
    }
    const tex = (cv, srgb) => { const t = new T3.CanvasTexture(cv); t.anisotropy = 8; if (srgb) t.encoding = T3.sRGBEncoding; return t; };
    const mr = tex(mc);
    return new T3.MeshStandardMaterial({ map: tex(cc, 1), roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, bumpMap: tex(hc), bumpScale: .035, envMapIntensity: .55, side: side === 'F' ? T3.FrontSide : T3.BackSide });
  }

  function outline(b) {
    const subs = b.e.split('M').filter(Boolean).map(s => s.split('L').map(p => p.trim().split(' ').map(Number)));
    const area = p => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
    let best = subs.sort((p, q) => area(q) - area(p))[0];
    if (!best || area(best) < b.w * b.h * .55) best = [[0, 0], [b.w, 0], [b.w, b.h], [0, b.h]];
    return new T3.Shape(best.map(p => new T3.Vector2(p[0], -p[1])));
  }

  /* ---- chip markings ---- */
  const marks = new Map();
  function marking(text, w, d) {
    const key = text + w + d; if (marks.has(key)) return marks.get(key);
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(64, Math.round(512 * d / w)); const g = c.getContext('2d');
    g.fillStyle = 'rgba(214,214,208,.88)'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = Math.min(c.height * .34, 110);
    g.font = `500 ${f}px Poppins,Arial,sans-serif`; const mw = g.measureText(text).width; if (mw > 430) { f *= 430 / mw; g.font = `500 ${f}px Poppins,Arial,sans-serif`; }
    g.fillText(text, 256, c.height / 2);
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8;
    const mat = new T3.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }); marks.set(key, mat); return mat;
  }

  /* ---- component library: footprint name -> solid parts ---- */
  function populate(b, group) {
    const inst = new Map(), byPart = {};
    for (const p of b.p) (byPart[p[8]] = byPart[p[8]] || []).push(p);
    const M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler();
    for (const [id, ref, lib, value, ox, oy, rot, x0, y0, x1, y1] of b.m) {
      if (/Mounting|TestPoint|Logo|Fiducial|^NetTie/i.test(lib)) continue;
      const rad = rot * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
      const base = new T3.Matrix4().makeRotationY(rad).setPosition(ox, THICK, oy);
      const add = (geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
        M.compose(new T3.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new T3.Vector3(sx, sy, sz)).premultiply(base);
        const k = geo + '|' + mat; if (!inst.has(k)) inst.set(k, []); inst.get(k).push(M.clone());
      };
      const pads = (byPart[id] || []).map(p => { const dx = p[0] - ox, dy = p[1] - oy; const a = (p[4] + rot) * Math.PI / 180, turned = Math.abs(Math.sin(a)) > .7; return { x: dx * cs - dy * sn, z: dx * sn + dy * cs, w: turned ? p[3] : p[2], d: turned ? p[2] : p[3], hole: p[6], n: p[7] }; });
      const cx = (x0 + x1) / 2, cz = (y0 + y1) / 2, W = Math.max(.6, x1 - x0), D = Math.max(.6, y1 - y0);
      const label = (txt, y, w, d) => { if (!txt || txt.length > 22) return; const m = new T3.Mesh(new T3.PlaneGeometry(w, d), marking(txt.replace(/ \(.*/, ''), w, d)); const g = new T3.Group(); g.applyMatrix4(base); m.rotation.x = -Math.PI / 2; m.position.set(cx, y + .02, cz); if (d > w * 1.3) { m.geometry = new T3.PlaneGeometry(d, w); m.material = marking(txt.replace(/ \(.*/, ''), d, w); m.rotation.z = Math.PI / 2; } g.add(m); group.add(g); };
      const pins = (h, w = .5, mat = 'metal') => pads.forEach(p => p.hole && add('box', mat, p.x, h / 2 - 1.2, p.z, w, h + 2.4, w * .6));
      const joints = () => pads.forEach(p => p.hole && p.hole < 2.5 && add('ball', 'solder', p.x, -THICK, p.z, Math.min(p.w, p.d) * .85, 1, Math.min(p.w, p.d) * .85));
      const dia = +(/_D([\d.]+)mm/.exec(lib) || [])[1];
      joints();

      if (/^(R_Axial|D_DO|D_A-405)/.test(lib)) {
        const [a, c] = pads; if (!a || !c) continue; const len = Math.hypot(c.x - a.x, c.z - a.z), ang = -Math.atan2(c.z - a.z, c.x - a.x), mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
        const R = /^R/.test(lib), d = R ? (/0204/.test(lib) ? 1.7 : 2.4) : /35/.test(lib) ? 1.9 : 2.6, bl = R ? (/0204/.test(lib) ? 3.6 : 6.3) : /35/.test(lib) ? 3.8 : 5, y = d / 2 + .35;
        const at = t => [mx + Math.cos(ang) * t, mz - Math.sin(ang) * t];
        add('cyl', 'metal', mx, y, mz, .55, len, .55, 0, ang, Math.PI / 2); for (const p of [a, c]) { add('cyl', 'metal', p.x, y / 2 - .6, p.z, .55, y + 1.2, .55); add('ball', 'metal', p.x, y, p.z, .55, .55, .55); }
        add('cyl', R ? 'beige' : 'black', mx, y, mz, d * .9, bl, d * .9, 0, ang, Math.PI / 2);
        if (R) { for (const s of [-1, 1]) { const [px, pz] = at(s * bl * .38); add('ball', 'beige', px, y, pz, bl * .3, d, d, 0, ang, 0); } [['brown', -.2], ['black', -.07], ['red', .06], ['gold', .24]].forEach(([m, t]) => { const [px, pz] = at(t * bl); add('cyl', m, px, y, pz, d * .92, bl * .07, d * .92, 0, ang, Math.PI / 2); }); }
        else { const s = Math.hypot(...Object.values(at(-bl * .34))) ? at(-bl * .34) : [mx, mz]; add('cyl', 'metal', s[0], y, s[1], d * .93, bl * .13, d * .93, 0, ang, Math.PI / 2); }
      } else if (/^CP_Radial/.test(lib)) {
        const h = Math.max(7, (dia || 5) * 1.25), d = dia || W; add('cyl', 'black', cx, h / 2, cz, d, h, d); add('cyl', 'brushed', cx, h, cz, d * .86, .22, d * .86); add('box', 'dark', cx, h + .1, cz, d * .7, .06, .16); add('box', 'dark', cx, h + .1, cz, .16, .06, d * .7); add('box', 'white', cx + d / 2 - .06, h / 2, cz, .2, h * .86, d * .32); pins(1);
      } else if (/^C_Disc/.test(lib)) { add('ball', 'orange', cx, W / 2 + 1, cz, W, W, Math.min(D, 3)); pins(1.6); }
      else if (/^C_(Rect|Radial)/.test(lib)) { add('box', 'red', cx, 5.5, cz, W, 10, D); pins(1); }
      else if (/^LED_D/.test(lib)) { const d = dia || 5, m = /g/i.test(value) && !/red|orange/i.test(value) ? 'ledG' : 'ledR'; add('cyl', m, cx, d * .42, cz, d, d * .84, d); add('dome', m, cx, d * .84, cz, d, d, d); add('cyl', m, cx, .4, cz, d * 1.16, .8, d * 1.16); pins(.5); }
      else if (/^(R|C|L|Fuse|LED|D_SOD|D_SMA)_?.*?(\d{4}_|SOD-123|SMA)/.test(lib)) {
        const [a, c] = pads; if (!a || !c) continue; const hz = Math.abs(c.x - a.x) > Math.abs(c.z - a.z), n = (/_(\d\d)(\d\d)_/.exec(lib) || [0, '08', '05']), l = n[1] * .254 * (/SOD|SMA/.test(lib) ? 1.25 : 1), w = n[2] * .254, mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
        const t = lib[0], h = t === 'C' ? w * .72 : t === 'L' || t === 'D' ? w * .75 : Math.max(.4, w * .42), body = t === 'C' ? 'tan' : t === 'L' && /^LED/.test(lib) ? (/D1|green|pass/i.test(ref + value) ? 'ledG' : /D2|red|fail/i.test(ref + value) ? 'ledR' : 'ledY') : t === 'F' ? 'green' : 'black';
        const bx = (o, m, L, hh) => hz ? add('box', m, mx + o, hh / 2, mz, L, hh, w) : add('box', m, mx, hh / 2, mz + o, w, hh, L);
        bx(0, body, l * .66, h * 1.02); bx(-l * .41, 'solder', l * .18, h); bx(l * .41, 'solder', l * .18, h);
      } else if (/^PinHeader/.test(lib)) {
        const s = /1.27/.test(lib) ? 1.27 : 2.54; if (/Horizontal/.test(lib)) pads.forEach(p => { add('box', 'black', p.x + 2.8, 1.27, p.z, s, s, s); add('box', 'gold', p.x + 5, 1.27, p.z, 9, .64, .64); });
        else pads.forEach(p => { add('box', 'black', p.x, s / 2, p.z, s * .985, s, s * .985); add('box', 'gold', p.x, 4.2, p.z, .64 * s / 2.54, 11, .64 * s / 2.54); });
      } else if (/^PinSocket|^Arduino_Nano/.test(lib)) pads.forEach(p => { add('box', 'black', p.x, 4.25, p.z, 2.52, 8.5, 2.52); add('box', 'rubber', p.x, 8.52, p.z, 1, .06, 1); add('cyl', 'gold', p.x, 8.4, p.z, .7, .3, .7); });
      else if (/^TerminalBlock/.test(lib)) {
        const v = D > W * 1.05 && pads.length > 1 && Math.abs(pads[1].z - pads[0].z) > 1, m = 'green';
        add('box', m, cx, 3.4, cz, W, 6.8, D); v ? add('box', m, cx, 8.2, cz, W * .62, 3.2, D) : add('box', m, cx, 8.2, cz, W, 3.2, D * .62);
        const f = v ? (x1 - cx > 0 ? 1 : -1) : 1;
        pads.forEach(p => { add('cyl', 'brushed', v ? cx : p.x, 9.75, v ? p.z : cz, 3.5, .3, 3.5); add('box', 'rubber', v ? cx : p.x, 9.92, v ? p.z : cz, .55, .06, 3); v ? add('box', 'rubber', cx + f * W / 2, 3.2, p.z, .1, 3.6, 3.4) : add('box', 'rubber', p.x, 3.2, cz + D / 2, 3.4, 3.6, .1); }); pins(1);
      } else if (/ZIF|DIP_Socket-14/.test(lib)) {
        const px = pads.map(p => p.x), pz = pads.map(p => p.z), ax = Math.min(...px), bx = Math.max(...px), az = Math.min(...pz), bz = Math.max(...pz), mx = (ax + bx) / 2, mz = (az + bz) / 2, long = bz - az > bx - ax, w = bx - ax + (long ? 7.2 : 12), d = bz - az + (long ? 12 : 7.2);
        add('box', 'green', mx, 4, mz, w, 8, d); add('box', 'dark', mx, 8.05, mz, long ? 3.4 : bx - ax + 3, .5, long ? bz - az + 3 : 3.4);
        pads.forEach(p => { add('box', 'rubber', p.x, 8.03, p.z, long ? 2.6 : .8, .1, long ? .8 : 2.6); add('box', 'gold', p.x, 8.06, p.z, long ? 1.6 : .3, .08, long ? .3 : 1.6); });
        long ? (add('cyl', 'metal', mx + w / 2 - 1.2, 13, mz - d / 2 + 2, 1.3, 12, 1.3, -.5), add('cyl', 'white', mx + w / 2 - 1.2, 19, mz - d / 2 - 1.2, 2.6, 5, 2.6, -.5)) : (add('cyl', 'metal', mx - w / 2 + 2, 13, mz + d / 2 - 1.2, 1.3, 12, 1.3, 0, 0, .5), add('cyl', 'white', mx - w / 2 - 1.2, 19, mz + d / 2 - 1.2, 2.6, 5, 2.6, 0, 0, .5));
      } else if (/^Relay/.test(lib)) { const h = /G5V/.test(lib) ? 11 : 15; add('box', 'relay', cx, h / 2 + .2, cz, W, h, D); add('box', 'black', cx, .4, cz, W * .98, .8, D * .98); label(value, h + .2, W * .9, D * .9); }
      else if (/^Buzzer/.test(lib)) { const d = /15x/.test(lib) ? 15 : 12, h = 9; add('cyl', 'black', cx, h / 2, cz, d, h, d); add('cyl', 'dark', cx, h, cz, d * .84, .2, d * .84); add('cyl', 'rubber', cx, h + .1, cz, 2.2, .2, 2.2); }
      else if (/^SW_PUSH|AD-121/.test(lib)) { const s = /12mm/.test(lib) ? 12 : 6, px = pads.map(p => p.x), pz = pads.map(p => p.z), mx = (Math.min(...px) + Math.max(...px)) / 2, mz = (Math.min(...pz) + Math.max(...pz)) / 2; add('box', 'black', mx, 1.7, mz, s, 3.4, s); add('box', 'brushed', mx, 3.5, mz, s * .96, .3, s * .96); add('cyl', 'dark', mx, 5, mz, s * .56, 3, s * .56); for (const i of [-1, 1]) for (const j of [-1, 1]) add('cyl', 'black', mx + i * s * .38, 3.7, mz + j * s * .38, s * .13, .2, s * .13); }
      else if (/^USB_A/.test(lib)) { add('box', 'metal', cx, 2.35, cz, W, 4.5, D); add('box', 'rubber', x1, 2.35, cz, .12, 3.9, D - .7); add('box', 'white', x1 + .02, 1.5, cz, .14, 1.8, D - 1.1); for (const s of [-1, 1]) add('box', 'rubber', x1 - 6.5, 4.62, cz + s * 2.9, 2.4, .1, 2.4); }
      else if (/^USB/.test(lib)) { const h = /_A_/.test(lib) ? 7 : /Mini/.test(lib) ? 3.9 : 3.2, long = W >= D; add('box', 'metal', cx, h / 2 + .1, cz, W, h, D); add('box', 'rubber', cx, h / 2 + .1, cz + D / 2, W * .84, h * .6, .12); if (!long || /Mini/.test(lib)) add('box', 'rubber', cx, h / 2 + .1, cz, W + .06, h * .55, D * .5); }
      else if (/^Potentiometer/.test(lib)) { if (/3299|3266/.test(lib)) { add('box', 'blue', cx, 5, cz, W, 9.6, D); add('cyl', 'gold', x0 + 1.4, 9.9, cz, 2, 1, 2); } else { add('box', 'dark', cx, 4, cz, W, 8, D); add('cyl', 'brushed', cx, 11, cz, 6, 8, 6); add('cyl', 'black', cx, 16, cz, 12, 6, 12); add('box', 'white', cx, 19.05, cz - 3, .7, .1, 4.6); } pins(1); }
      else if (/^Crystal/.test(lib)) add('box', 'metal', cx, .45, cz, W, .9, D);
      else if (/^TO-220|MINICAST/.test(lib)) { add('box', 'black', cx, 9, cz, 10, 9, 4.2); add('box', 'brushed', cx, 13, cz - 1.7, 10, 15, 1.2); add('cyl', 'rubber', cx, 17.4, cz - 1.05, 3.6, .1, 3.6, Math.PI / 2); pins(5, .8); }
      else if (/^TO-92/.test(lib)) { add('cyl', 'black', cx, 4.6, cz, 4.8, 4.8, 4.2); pins(2.4); }
      else if (/^TO-39/.test(lib)) { add('cyl', 'metal', cx, 3.8, cz, 8.4, 6.4, 8.4); add('cyl', 'metal', cx, .8, cz, 9.2, .6, 9.2); pins(.6); }
      else if (/LDR/.test(lib)) { add('cyl', 'orange', cx, 3, cz, 5, 1.6, 4.4); add('cyl', 'white', cx, 3.85, cz, 4.2, .1, 3.6); pins(2.2); }
      else if (/^(DIP|SOIC|SO-|SOT|LQFP|QFN|InvenSense|Texas|TO-263)/.test(lib)) {
        const dip = /^DIP/.test(lib), flat = /QFN|InvenSense|Texas/.test(lib), h = dip ? 3.4 : flat ? .85 : /TO-263/.test(lib) ? 4.4 : /SOT-23/.test(lib) ? 1.05 : 1.55, y = dip ? .7 : flat ? 0 : .12;
        const w = dip ? Math.min(W, 6.5) : W, d = D; add('box', 'black', cx, y + h / 2, cz, w, h, d);
        if (dip) { pads.forEach(p => { add('box', 'metal', p.x, 1.1, p.z, .28, 3.4, 1.2); add('box', 'metal', p.x, -1, p.z, .28, 2.6, .5); add('box', 'metal', p.x - Math.sign(p.x - cx) * .5, 2.6, p.z, 1.1, .28, 1.2); }); add('cyl', 'rubber', cx, y + h, y0 + .4, 1.8, .06, 1.8); }
        else if (!flat) pads.forEach(p => { const ex = Math.max(Math.abs(p.x - cx) - w / 2, 0), ez = Math.max(Math.abs(p.z - cz) - d / 2, 0), sx = Math.sign(p.x - cx), sz = Math.sign(p.z - cz); if (p.w > w * .6 && p.d > d * .6) return; if (ex >= ez) { const t = Math.min(p.d * .72, 3); add('box', 'metal', p.x, .16, p.z, p.w * .62, .18, t); add('box', 'metal', cx + sx * (w / 2 + ex * .3), h * .34, p.z, ex * .62, .18, t, 0, 0, -sx * .9); } else { const t = Math.min(p.w * .72, 3); add('box', 'metal', p.x, .16, p.z, t, .18, p.d * .62); add('box', 'metal', p.x, h * .34, cz + sz * (d / 2 + ez * .3), t, .18, ez * .62, sz * .9); } });
        if (Math.min(w, d) > 2.4) { if (!dip) add('cyl', 'dark', x0 + w * .13, y + h, y0 + d * .13, .7, .04, .7); label(value, y + h, w * .92, d * .92); }
      } else if (/DHT/.test(lib)) { add('box', 'blue', cx, 3, cz, W, 5.6, D); for (let i = -2; i < 3; i++) add('box', 'rubber', cx, 5.85, cz + i * D * .14, W * .7, .1, D * .06); }
      else if (/^Jack/.test(lib)) { add('box', 'black', cx, 2.6, cz, W, 5.2, D); add('cyl', 'brushed', x0 - 1, 2.6, cz, 5, 2.4, 5, 0, 0, Math.PI / 2); }
      else if (W * D < 700) { add('box', 'black', cx, 1.5, cz, W, 3, D); pins(1); label(value, 3, W * .9, D * .9); }
    }
    for (const [k, l] of inst) { const [g, m] = k.split('|'), n = new T3.InstancedMesh(GEO[g], MAT[m], l.length); l.forEach((x, i) => n.setMatrixAt(i, x)); n.castShadow = n.receiveShadow = true; n.frustumCulled = false; group.add(n); }
  }

  /* ---- whole board, centred on the origin ---- */
  function board(b, { look = 'black', res = small ? 1024 : 2048, parts = true } = {}) {
    const root = new T3.Group(), g = new T3.Group(), sh = outline(b); root.add(g); g.position.set(-b.w / 2, 0, -b.h / 2);
    const core = new T3.Mesh(new T3.ExtrudeGeometry(sh, { depth: THICK, bevelEnabled: false }), std(look === 'black' ? '#6f6442' : '#e3c08a', .75, 0)); core.rotation.x = -Math.PI / 2; core.castShadow = core.receiveShadow = true; g.add(core);
    for (const side of ['F', 'B']) {
      const geo = new T3.ShapeGeometry(sh), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / b.w, 1 + p.getY(i) / b.h);
      const m = new T3.Mesh(geo, paint(b, side, look, res)); m.rotation.x = -Math.PI / 2; m.position.y = side === 'F' ? THICK + .015 : -.015; m.receiveShadow = side === 'F'; g.add(m);
    }
    const pop = new T3.Group(); g.add(pop); if (parts) populate(b, pop); root.userData.parts = pop; return root;
  }
  function free(o) { o.traverse(n => { if (n.isInstancedMesh) n.dispose(); else if (n.isMesh) { n.geometry.dispose(); const m = n.material; if (m.map && !([...marks.values()].includes(m))) { for (const k of ['map', 'roughnessMap', 'bumpMap']) m[k] && m[k].dispose(); m.dispose(); } } }); }

  /* ---- printed enclosure from the STL ---- */
  function shell(d, color, rough) {
    const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, P = new Int16Array(bin(d.p)), I = new Uint16Array(bin(d.i)), v = new Float32Array(I.length * 3);
    for (let i = 0; i < I.length; i++) { const k = I[i] * 3; v[i * 3] = P[k] / 100 - 75; v[i * 3 + 1] = P[k + 2] / 100 - 7.5; v[i * 3 + 2] = 50 - P[k + 1] / 100; }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(v, 3)); g.computeVertexNormals();
    const m = new T3.Mesh(g, std(color, rough, 0)); m.castShadow = m.receiveShadow = true; return m;
  }

  /* ---- live view: drag to orbit, slow idle turn, renders only while on screen ---- */
  function view(host, { yaw = -.6, pitch = .62, dist = 100, fov = 26, spin = .12, sway = .0, y = 0, ground = 0, min = .08, max = 1.45 } = {}) {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); host.prepend(canvas);
    const r = renderer(canvas, 10, 10), s = stage(r), cam = new T3.PerspectiveCamera(fov, 1, 1, 4000), v = { scene: s, yaw, pitch, dist, y, tick: null, dirty: 2 };
    const ty = { yaw, pitch }; let drag = null, on = false, last = 0, raf = 0, t = 0, mx = 0, my = 0, idle = 0;
    if (ground !== null) { const p = new T3.Mesh(new T3.PlaneGeometry(2000, 2000), new T3.ShadowMaterial({ opacity: .34 })); p.rotation.x = -Math.PI / 2; p.position.y = ground; p.receiveShadow = true; s.add(p); v.floor = p; }
    v.reach = R => { const k = s.userData.key; k.position.set(-R * .9, R * 2.1, R * .8); const c = k.shadow.camera; c.left = c.bottom = -R * 1.35; c.right = c.top = R * 1.35; c.near = 1; c.far = R * 6; c.updateProjectionMatrix(); };
    v.reach(dist * .4);
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); v.dirty = 2; };
    v.aim = (a, b) => { ty.yaw = a; ty.pitch = b; }; v.look = ty;
    const frame = now => {
      raf = on ? requestAnimationFrame(frame) : 0; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      if (!drag && !calm && now > idle) { ty.yaw += spin * dt; v.dirty = Math.max(v.dirty, spin || sway ? 1 : 0); }
      const ay = ty.yaw + mx * .22 + (calm ? 0 : Math.sin(t * .5) * sway), ap = Math.max(-1.45, Math.min(max, ty.pitch + my * .12));
      const dy = ay - v.yaw, dp = ap - v.pitch; if (Math.abs(dy) + Math.abs(dp) > .0004) { const k = 1 - Math.exp(-dt * 7); v.yaw += dy * k; v.pitch += dp * k; v.dirty = 1; }
      if (v.tick && v.tick(t, dt)) v.dirty = 1;
      if (v.dirty > 0) { v.dirty--; const asp = Math.max(1, (v.fit || 1.25) / cam.aspect), D = v.dist * asp; cam.position.set(Math.sin(v.yaw) * Math.cos(v.pitch) * D, v.y + Math.sin(v.pitch) * D, Math.cos(v.yaw) * Math.cos(v.pitch) * D); cam.lookAt(0, v.y, 0); r.render(s, cam); }
    };
    const io = new IntersectionObserver(e => { const was = on; on = e[e.length - 1].isIntersecting; if (on && !was) { last = performance.now(); v.dirty = 2; if (!raf) raf = requestAnimationFrame(frame); } }, { rootMargin: '80px' }); io.observe(host);
    new ResizeObserver(size).observe(host); size();
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, ty.yaw, ty.pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (drag) { ty.yaw = drag[2] - (e.clientX - drag[0]) * .009; ty.pitch = Math.max(v.under ? -1.4 : min, Math.min(max, drag[3] + (e.clientY - drag[1]) * .007)); idle = performance.now() + 3500; } });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => drag = null);
    v.parallax = el => el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = el.getBoundingClientRect(); mx = -((e.clientX - b.left) / b.width - .5); my = (e.clientY - b.top) / b.height - .5; });
    v.nudge = (a, b) => { ty.yaw += a; ty.pitch = Math.max(min, Math.min(max, ty.pitch + b)); idle = performance.now() + 3500; };
    return v;
  }

  /* ---- stills for the gallery: one shared renderer ---- */
  let still = null;
  function photo(b, canvas, look = 'black') {
    const W = canvas.width, H = canvas.height;
    if (!still) { const c = document.createElement('canvas'), r = renderer(c, W, H); still = { c, r, s: stage(r), cam: new T3.PerspectiveCamera(24, W / H, 1, 2000) }; const p = new T3.Mesh(new T3.PlaneGeometry(2000, 2000), new T3.ShadowMaterial({ opacity: .3 })); p.rotation.x = -Math.PI / 2; p.position.y = -.1; p.receiveShadow = true; still.s.add(p); }
    const { c, r, s, cam } = still, o = board(b, { look, res: 900 }), R = Math.hypot(b.w, b.h) / 2, k = s.userData.key;
    r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    if (b.h > b.w * 1.15) o.rotation.y = Math.PI / 2; s.add(o);
    k.position.set(-R, R * 2.4, R * .9); const q = k.shadow.camera; q.left = q.bottom = -R * 1.4; q.right = q.top = R * 1.4; q.far = R * 6; q.updateProjectionMatrix();
    const D = R * (b.m.some(m => /^USB_A/.test(m[2])) ? 6 : 4.75); cam.position.set(-Math.sin(.5) * Math.cos(.78) * D, Math.sin(.78) * D, Math.cos(.5) * Math.cos(.78) * D); cam.lookAt(0, 1, 0); r.render(s, cam);
    const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(c, 0, 0); s.remove(o); free(o);
  }
  /* ---- profile card: one big chip on an orange board, name laser-etched on top ---- */
  function chip(lines) {
    const root = new T3.Group(), N = 14, pitch = 1.3, S = 21, H = 2.6, Y = .5;
    const cv = (s, draw) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
    // board artwork: every pin fans out to a via
    const art = cv(2048, (g, s) => {
      const k = s / 120, off = i => (i - (N - 1) / 2) * pitch; g.fillStyle = '#f46c38'; g.fillRect(0, 0, s, s); g.scale(k, k); g.translate(60, 60); g.lineCap = g.lineJoin = 'round';
      for (let q = 0; q < 4; q++) { g.save(); g.rotate(q * Math.PI / 2);
        for (let i = 0; i < N; i++) { const x = off(i), d = Math.abs(i - (N - 1) / 2), sg = Math.sign(x), y1 = 15 + (N / 2 - d) * 1.15, run = 2 + d * 1.5, x2 = x + sg * run, y2 = y1 + run, end = y2 + 3 + (i * 7 + q * 3) % 5 * 2.4, far = i % 3 === 1 ? 62 : end;
          g.strokeStyle = '#ffa87f'; g.lineWidth = .5; g.beginPath(); g.moveTo(x, 12); g.lineTo(x, y1); g.lineTo(x2, y2); g.lineTo(x2, far); g.stroke();
          g.fillStyle = '#ffd9a0'; g.fillRect(x - .38, 11.2, .76, 2.6);
          if (far === end) { g.beginPath(); g.arc(x2, end, .95, 0, 7); g.fill(); g.fillStyle = '#7a2a0d'; g.beginPath(); g.arc(x2, end, .42, 0, 7); g.fill(); } }
        g.restore(); }
    });
    const pcb = new T3.Mesh(new T3.PlaneGeometry(120, 120), new T3.MeshBasicMaterial({ map: art, toneMapped: false })); pcb.rotation.x = -Math.PI / 2; pcb.position.y = -.04; root.add(pcb);
    const b = .45, a = S / 2 - b, sh = new T3.Shape([[-a, -a], [a, -a], [a, a], [-a, a]].map(p => new T3.Vector2(...p)));
    const body = new T3.Mesh(new T3.ExtrudeGeometry(sh, { depth: H - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3 }), std('#141517', .46, 0)); body.rotation.x = -Math.PI / 2; body.position.y = Y + b; body.castShadow = body.receiveShadow = true; root.add(body);
    const etch = cv(1024, (g, s) => {
      g.fillStyle = 'rgba(236,232,224,.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach(([t, y, z, w]) => { g.font = `${w} ${z}px Poppins,Arial,sans-serif`; g.fillText(t, s / 2, y); });
      g.beginPath(); g.arc(120, s - 120, 34, 0, 7); g.lineWidth = 7; g.strokeStyle = 'rgba(236,232,224,.6)'; g.stroke();
    });
    const top = new T3.Mesh(new T3.PlaneGeometry(S - 1.4, S - 1.4), new T3.MeshStandardMaterial({ map: etch, transparent: true, roughness: .6, envMapIntensity: .4 })); top.rotation.x = -Math.PI / 2; top.position.y = Y + H + .02; root.add(top);
    const parts = [[S / 2 + .35, 1.75, .9, 0], [S / 2 + 1.15, 1, 1.75, -1.2], [S / 2 + 1.95, .2, 1.3, 0]], m4 = new T3.Matrix4(), e = new T3.Euler(0, 0, 0, 'YXZ'), qn = new T3.Quaternion();
    const legs = new T3.InstancedMesh(GEO.box, MAT.gold, 4 * N * 3); let n = 0;
    for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) for (const [r, y, len, tilt] of parts) { const t = (i - (N - 1) / 2) * pitch, an = s * Math.PI / 2; m4.compose(new T3.Vector3(Math.cos(an) * r + Math.sin(an) * t, y, -Math.sin(an) * r + Math.cos(an) * t), qn.setFromEuler(e.set(0, an, tilt)), new T3.Vector3(len, .24, .62)); legs.setMatrixAt(n++, m4); }
    legs.castShadow = legs.receiveShadow = true; legs.frustumCulled = false; root.add(legs); return root;
  }
  return { chip, T3, board, shell, view, photo, free, calm, small };
})();
