const $ = id => document.getElementById(id);
const REPO = 'https://github.com/baleshwarece-jpg/';
const ico = n => `<svg><use href="#i-${n}"/></svg>`;
const G = Scene3D;

/* ---------- lists ---------- */
{
  const hack = REPO + 'HACKATHON_PROJ';
  // [name, short line, tile colour or board day, icon, paragraphs, kit, link]
  const P = [
    ['Smart posture vest', 'Wearable that feels you slouch', 29, '', ['Three motion sensors sit on the upper, middle and lower spine and share one I²C bus. The vest streams over Wi-Fi to a dashboard where a 3D model copies your posture live, and a small motor buzzes when you slouch.', 'Co-built for Electrolython 2026 as Team Heisenberg. The board pictured is my own MPU6050 breakout.'], 'ESP8266, ESP32, 3× MPU6050, Blender 3D model'],
    ['Privacy-first AIOps platform', 'Top 20 of 160 teams, CICADA hackathon', 'white', 'shield', ['Monitors distributed servers without sending raw data off-site. An on-site collector scrubs sensitive fields, holds data in a FIFO buffer when the link drops, and an audit panel shows every payload that went out.', 'The dashboard groups related alerts and explains the likely root cause. Fixes run only as simulations, after a person approves them. Built by a team of three in 24 hours.'], 'Python, FastAPI, TLS'],
    ['Mini Autonomous Vehicle', '1:10 scale self-driving car', 'orange', 'car', ['A collaborative build with true Ackermann steering, where the inner front wheel turns more sharply than the outer. I work on the hardware and on connecting ROS2 with TensorRT inference.'], 'ROS2, TensorRT, embedded hardware'],
    ['AI quality inspector', 'Conveyor that sorts by camera', 'orange', 'belt', ['Sorts parts automatically and reports live OEE on a dashboard. Built for a 24-hour hackathon.'], 'Computer vision, dashboard'],
    ['OptiScan', 'Phone-based cancer screening, in development', 'lime', 'eye', ['A phone, a 3D-printed lens and an AI model that together aim to screen for oral and cervical cancer in rural primary health centres. Team Applesoft, shortlisted for the Vishwakarma Awards. We’re writing the design specification now, and it is not a medical device yet.'], 'Optics, 3D printing, AI']
  ];
  $('projects').innerHTML = P.map(([t, s, c, i, d, k, u], n) => `<details class="row"${n ? '' : ' open'}><summary><span class="th ${typeof c === 'number' ? '' : c}">${typeof c === 'number' ? `<canvas width="312" height="312" data-still="${c}"></canvas>` : ico(i)}</span><span><h3>${t}</h3><small>${s}</small></span><span class="go">${ico('arrow')}</span></summary><div class="more">${d.map(x => `<p>${x}</p>`).join('')}<p class="kit">${k}${u ? `. <a href="${u}">Code on GitHub</a>` : ''}</p></div></details>`).join('');
  $('recordList').innerHTML = [
    ['Avionics Lead, Team Cygnus', 'Aeronautical Department, DSCE', 'Current'],
    ['1st Runner-Up, Sensors Enclave 4.0', 'Hardware hackathon by BMSCE IEEE PES and Sensors Council, for IC VISION', 'Nov 2026'],
    ['Top 20 of 160, CICADA', '24-hour hackathon at Atria Institute of Technology', 'Nov 2026'],
    ['B.E. in Electronics and Communication', 'Dayananda Sagar College of Engineering, Bangalore', '2025 to 2029'],
    ['Member, The Point Seven', 'ECE club at DSCE', 'Current'],
    ['Certifications', 'R Programming, IIT Bombay Spoken Tutorial (90%). PCB Design Course. Basics of Python, Infosys Springboard. AI Foundation Course, Jio Institute.', '2026']
  ].map(([t, d, w]) => `<div class="rec"><div><h3>${t}</h3><small>${d}</small></div><time>${w}</time></div>`).join('');
  $('toolList').innerHTML = [
    ['layers', 'KiCad 8', 'Schematic, footprints, 2-layer layout'], ['chip', 'STM32 and ESP32', 'Embedded C and C++, Arduino'], ['wave', 'MATLAB, Simulink', 'Kalman filters, RF link budgets'], ['bolt', 'Multisim', 'Buck, boost, LDO, H-bridge, class-D'],
    ['car', 'ROS2, TensorRT', 'Autonomous vehicle stack'], ['code', 'Python, FastAPI', 'JavaScript, REST and LLM APIs'], ['grid', 'I²C, SPI, UART, CAN', 'Sensors, radios and displays'], ['belt', 'Lab bench', 'Oscilloscope, soldering, 3D printing']
  ].map(([i, t, d]) => `<div class="tool"><i>${ico(i)}</i><span><b>${t}</b><small>${d}</small></span></div>`).join('');
}
/* ---------- CanSat EKF: port of init_params.m, trajectory_dynamics.m, sensor_noise_model.m, ekf_core.m ---------- */
function fly(noise) {
  const dt = .001, g = 9.80665, rho = 1.225, m = .35, tau = 2, sa2 = .25;
  const q = [dt ** 5 / 20, dt ** 4 / 8, dt ** 3 / 6, dt ** 3 / 3, dt ** 2 / 2, dt].map(v => v * sa2);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  let z = 0, v = 100, a = 0, x0 = 0, x1 = 100, x2 = 0, open = false, tOpen = 0, zb = .3, ai = 0, apo = 0;
  let P = [1, 0, 0, 2, 0, .5];                               // p00 p01 p02 p11 p12 p22
  const out = []; let eb = 0, ef = 0, n = 0, t = 0;
  const upd = (i, meas, R) => {                               // scalar update; R is diagonal so this equals the batch form
    const [p00, p01, p02, p11, p12, p22] = P, h = i ? [p02, p12, p22] : [p00, p01, p02], S = h[i ? 2 : 0] + R, y = meas - (i ? x2 : x0);
    const k = h.map(c => c / S); x0 += k[0] * y; x1 += k[1] * y; x2 += k[2] * y;
    P = [p00 - k[0] * h[0], p01 - k[0] * h[1], p02 - k[0] * h[2], p11 - k[1] * h[1], p12 - k[1] * h[2], p22 - k[2] * h[2]];
  };
  for (let s = 0; s < 120000; s++, t = s * dt) {
    const CA = open ? 1.75 * .196 : .47 * .0066;
    a = -g - .5 * rho * CA * Math.abs(v) * v / m; v += a * dt; z += v * dt + .5 * a * dt * dt;
    if (z <= 0 && s > 100) break;
    apo = Math.max(apo, z);
    if (s % 20 === 0) zb = z + .3 + noise * gauss();
    if (s % 10 === 0) ai = a + .05 + .15 * gauss();
    // predict
    const f = 1 - dt / tau, h = dt * dt / 2; x0 += dt * x1 + h * x2; x1 += dt * x2; x2 *= f;
    const [p00, p01, p02, p11, p12, p22] = P;
    const a0 = p00 + dt * p01 + h * p02, a1 = p01 + dt * p11 + h * p12, a2 = p02 + dt * p12 + h * p22, b1 = p11 + dt * p12, b2 = p12 + dt * p22;
    P = [a0 + dt * a1 + h * a2 + q[0], a1 + dt * a2 + q[1], a2 * f + q[2], b1 + dt * b2 + q[3], b2 * f + q[4], p22 * f * f + q[5]];
    // update
    upd(0, zb, noise * noise); upd(1, ai, .0225);
    if (s % 1000 === 0 && s) upd(0, z + 2.5 * gauss(), 6.25);
    // deployment logic of run_standalone.m: estimated altitude above 50 m and speed below 2 m/s
    if (!open && x0 > 50 && Math.abs(x1) < 2) { open = true; tOpen = t; }
    if (s % 20 === 0) { eb += (zb - z) ** 2; ef += (x0 - z) ** 2; n++; if (s % 100 === 0) out.push([t, z, zb, x0]); }
  }
  return { out, apo, tOpen, eb: Math.sqrt(eb / n), ef: Math.sqrt(ef / n), T: t };
}
{
  let F;
  const plot = () => {
    const el = $('alt'), W = el.clientWidth, H = el.clientHeight, l = 38, b = 26, tm = Math.ceil(F.T / 10) * 10, zm = Math.ceil((F.apo + 30) / 50) * 50;
    const X = t => l + t / tm * (W - l - 4), Y = z => (H - b) - z / zm * (H - b - 8);
    let s = ''; for (let z = 0; z <= zm; z += 100) s += `<path d="M${l} ${Y(z)}H${W}" stroke="#393534"/><text x="${l - 8}" y="${Y(z) + 4}" text-anchor="end" fill="#aaa19e">${z} m</text>`;
    for (let t = W < 480 ? 20 : 10; t < tm; t += W < 480 ? 20 : 10) s += `<text x="${X(t)}" y="${H - 3}" text-anchor="middle" fill="#aaa19e">${t} s</text>`;
    s += F.out.map(r => `<circle cx="${X(r[0]).toFixed(1)}" cy="${Y(r[2]).toFixed(1)}" r="1.8" fill="#8d8481"/>`).join('');
    s += `<path d="M${F.out.map(r => X(r[0]).toFixed(1) + ' ' + Y(r[3]).toFixed(1)).join('L')}" fill="none" stroke="#f46c38" stroke-width="3.5" stroke-linejoin="round"/>`;
    const o = F.out.find(r => r[0] >= F.tOpen) || F.out[0], ox = X(o[0]), oy = Y(o[1]);
    s += `<circle cx="${ox}" cy="${oy}" r="6" fill="#c5ff41"/><path d="M${ox} ${oy - 8}V${oy - 28}H${ox + 14}" stroke="#c5ff41" stroke-width="1.5" fill="none"/><text x="${ox + 20}" y="${oy - 23}" fill="#fff" font-size="15">Parachute opens at ${o[1].toFixed(0)} m</text>`;
    el.innerHTML = s;
  };
  const run = () => {
    const n = +$('noise').value; F = fly(n); $('noiseOut').textContent = n.toFixed(1) + ' m';
    $('figs').innerHTML = `<div><dt>${F.eb.toFixed(1)} m</dt><dd>typical barometer<br>error (RMS)</dd></div><div class="hi"><dt>${F.ef.toFixed(1)} m</dt><dd>error after<br>my filter</dd></div><div><dt>${F.T.toFixed(0)} s</dt><dd>from launch<br>to landing</dd></div>`; plot();
  };
  let raf = 0; $('noise').addEventListener('input', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); }); $('again').addEventListener('click', run);
  run(); new ResizeObserver(plot).observe($('alt'));
}

/* ---------- profile card: his name on a chip ---------- */
if (G) document.fonts.load('700 100px Poppins').catch(() => 0).then(() => {
  const v = G.view($('chip3d'), { yaw: -.42, pitch: .98, dist: 92, spin: 0, sway: .2, ground: 0, y: 0, min: .5, max: 1.4 }); v.fit = .85;
  v.scene.add(G.chip([['BALESHWAR S', 420, 118, 700], ['ELECTRONICS STUDENT', 545, 58, 500], ['PATH: STILL ROUTING', 640, 58, 500]])); v.reach(24); v.parallax($('card')); v.dirty = 3;
});
/* ---------- hero: three of his boards ---------- */
if (G) {
  const v = G.view($('hero3d'), { yaw: -.55, pitch: .72, dist: 178, spin: 0, sway: .16, ground: null });
  const put = (d, x, y, z, rx, ry, rz, s) => { const o = G.board(BOARDS[d - 1], { look: d === 20 ? 'orange' : 'black' }), g = new G.T3.Group(); g.add(o); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); v.scene.add(g); return g; };
  const L = [put(30, 8, 3, 6, .1, .1, -.06, 1.45), put(17, 27, -27, 14, -.2, .5, .2, .62), ...(innerWidth > 1100 ? [put(20, 43, 23, -34, .3, -.3, .28, .6)] : [])], y0 = L.map(g => g.position.y), r0 = L.map(g => g.rotation.z);
  v.reach(60); v.fit = 1.1; v.parallax(document.body);
  if (!G.calm) v.tick = t => { L.forEach((g, i) => { g.position.y = y0[i] + Math.sin(t * .8 + i * 2.1) * 1.6; g.rotation.z = r0[i] + Math.sin(t * .6 + i) * .035; }); return true; };
}

/* ---------- IC VISION ---------- */
if (G) {
  const v = G.view($('ic3d'), { yaw: .5, pitch: .62, dist: 400, spin: .1, ground: -8, y: 12 }), g = new G.T3.Group(); v.scene.add(g); v.reach(125); v.fit = 1.5;
  const cap = { box: 'Printed enclosure, 157 × 107 × 25 mm, with board v6 inside. Drag to turn.', v6: 'Board v6: 150 × 100 mm, 2 layers, 125 parts, 92 nets. Drag to turn.', v1: 'Carrier v1.1: 100 × 40 mm, one 14-pin socket, USB-C. Drag to turn.' };
  const S = {}; let mode = 'box', cur = .62;
  const make = { v6: () => G.board(ICV.v6), v1: () => G.board(ICV.v1), box: () => { const o = new G.T3.Group(); o.userData = { base: G.shell(ICV.base, '#25282c', .7), lid: G.shell(ICV.lid, '#e8e6e1', .55), pcb: G.board(ICV.v6) }; o.add(o.userData.base, o.userData.lid, o.userData.pcb); return o; } };
  const set = m => { mode = m; if (!S[m]) { S[m] = make[m](); g.add(S[m]); } for (const k in S) S[k].visible = k === m; $('icCap').textContent = cap[m]; $('icOpen').style.visibility = m === 'box' ? '' : 'hidden'; v.dist = m === 'v1' ? 205 : m === 'v6' ? 305 : 385; v.floor.position.y = m === 'box' ? -8 : -6; for (const b of $('icSeg').children) b.setAttribute('aria-pressed', b.dataset.v === m); v.dirty = 3; };
  v.tick = (t, dt) => {
    const want = $('lift').value / 100; if (mode !== 'box') { v.y += (4 - v.y) * .1; return Math.abs(4 - v.y) > .05; }
    if (Math.abs(want - cur) < .0005 && S.box.userData.done) return false; cur += (want - cur) * (1 - Math.exp(-dt * 8));
    const u = S.box.userData; u.lid.position.y = cur * 74; u.pcb.position.y = cur * 26; v.y = 8 + cur * 26; u.done = Math.abs(want - cur) < .0005; return true;
  };
  $('icSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (S.box) S.box.userData.done = false; set(b.dataset.v); } }); set('box');
}

/* ---------- board gallery ---------- */
{
  const TOP = [17, 20, 22, 27, 29, 30], inCat = (b, c) => c === 'All' || (c === 'Highlights' ? TOP.includes(b.d) : b.c === c);
  const cats = ['Highlights', 'All', ...new Set(BOARDS.map(b => b.c))]; let cat = 'Highlights', cur = 0, v = null, model = null, under = false, bare = false;
  const link = b => REPO + 'PCB_PROJECTS/tree/HEAD/' + encodeURIComponent(b.g), shown = () => BOARDS.filter(b => inCat(b, cat));
  $('cats').innerHTML = cats.map(c => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${c} ${BOARDS.filter(b => inCat(b, c)).length}</button>`).join('');
  $('grid').innerHTML = BOARDS.map(b => b.e
    ? `<button type="button" data-d="${b.d}"><span class="ph"><canvas width="480" height="360" data-still="${b.d}"></canvas></span><b>${b.n}</b><small>Day ${b.d}, ${Math.round(b.w)} × ${Math.round(b.h)} mm</small></button>`
    : `<a href="${link(b)}" data-d="${b.d}"><span class="ph">Read the write-up</span><b>${b.n}</b><small>Day ${b.d}, on GitHub</small></a>`).join('');
  const sift = () => { const ok = new Set(shown().map(b => String(b.d))); for (const c of $('grid').children) c.style.display = ok.has(c.dataset.d) ? '' : 'none'; }; sift();
  $('cats').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; cat = t.dataset.c; for (const c of $('cats').children) c.setAttribute('aria-pressed', c === t);
    sift();
  });
  if (G) { // photograph each board as it nears the screen, one per frame
    const q = []; let busy = false; const next = () => { const c = q.shift(); if (!c) { busy = false; return; } G.photo(BOARDS[c.dataset.still - 1], c); requestAnimationFrame(() => setTimeout(next, 0)); };
    const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); q.push(e.target); } if (q.length && !busy) { busy = true; next(); } }, { rootMargin: '500px' });
    document.querySelectorAll('[data-still]').forEach(c => io.observe(c));
  }
  const show = d => {
    const b = BOARDS[d - 1]; cur = d; $('dT').textContent = b.n; $('dS').textContent = `Day ${b.d}, ${b.w} × ${b.h} mm, ${b.p.length} pads, ${b.v.length} vias`; $('dG').href = link(b);
    if (!G) return; if (!v) { v = G.view($('dB'), { yaw: -.5, pitch: .8, spin: .18, ground: null }); v.under = true; }
    if (model) { v.scene.remove(model); G.free(model); } model = G.board(b); model.userData.parts.visible = !bare; v.scene.add(model);
    const R = Math.hypot(b.w, b.h) / 2; v.dist = R * 5; v.reach(R * 1.1); v.fit = 1.05; v.y = 2; v.dirty = 3;
  };
  const move = k => { const l = shown().filter(b => b.e), i = l.findIndex(b => b.d === cur); show(l[(i + k + l.length) % l.length].d); };
  $('grid').addEventListener('click', e => { const t = e.target.closest('button'); if (t) { $('dlg').showModal(); show(+t.dataset.d); } });
  $('dF').addEventListener('click', () => { under = !under; v && v.aim(v.look.yaw, under ? -.8 : .8); });
  $('dC').addEventListener('click', () => { bare = !bare; $('dC').textContent = bare ? 'Show parts' : 'Hide parts'; $('dC').setAttribute('aria-pressed', bare); if (model) { model.userData.parts.visible = !bare; v.dirty = 3; } });
  $('dX').addEventListener('click', () => $('dlg').close()); $('dP').addEventListener('click', () => move(-1)); $('dN').addEventListener('click', () => move(1));
  $('dlg').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); });
}

/* ---------- tilt and navigation ---------- */
if (!matchMedia('(prefers-reduced-motion:reduce)').matches && matchMedia('(hover:hover)').matches) for (const el of [$('card'), ...document.querySelectorAll('.tile')]) {
  el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(); el.style.transform = `rotateY(${((e.clientX - b.left) / b.width - .5) * 14}deg) rotateX(${-((e.clientY - b.top) / b.height - .5) * 10}deg)`; });
  el.addEventListener('pointerleave', () => el.style.transform = '');
}
{
  const links = [...document.querySelectorAll('nav a')], secs = links.map(a => a.hash === '#top' ? $('hero') : document.querySelector(a.hash));
  const mark = () => { let k = 0; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .45) k = i; }); links.forEach((a, i) => a.classList.toggle('on', i === k)); }; addEventListener('scroll', mark, { passive: true }); mark();
}
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText('baleshwarece@gmail.com'); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Select the address above'; } });