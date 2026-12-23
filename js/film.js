/* film.js: the 3D world (made with Three.js). It shows one chip as a small city.
   Every film uses the same city, but builds a different layer and moves the camera in a different way. */
TQ.film = (() => {
  const cv = document.getElementById('gl'), glow = document.getElementById('glow'), T3 = window.THREE;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let R, S, C, set = {}, ok = false, job = null, now = 0, last = 0, slow = 0, quality = 1, ambient = null;
  const ease = u => u * u * (3 - 2 * u), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;     // same city every time
  const MACROS = [[0,0,7,5],[17,0,7,5],[0,14,5,4],[20,14,4,4]];
  const TINT = [['#120a26', '#ffcf6b', '#7a5cff'], ['#06141f', '#8fe3ff', '#1f8fc9'], ['#1c0812', '#ffb089', '#c9304f']];

  function dotTexture() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T3.CanvasTexture(c); }
  function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; }
  const std = o => new T3.MeshStandardMaterial(o);
  const bars = (n, mat) => { const m = new T3.InstancedMesh(new T3.BoxGeometry(1, 1, 1), mat, n); m.instanceMatrix.setUsage(T3.DynamicDrawUsage); m.frustumCulled = false; return m; };
  const M4 = () => new T3.Matrix4(), O = () => new T3.Object3D();
  const o = T3 ? O() : null;
  const put = (m, i, x, y, z, sx, sy, sz) => { o.position.set(x, y, z); o.scale.set(Math.max(.0001, sx), Math.max(.0001, sy), Math.max(.0001, sz)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };

  function build() {
    R = new T3.WebGLRenderer({ canvas:cv, antialias:true, powerPreference:'high-performance' });
    R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap;
    S = new T3.Scene(); S.background = new T3.Color('#120a26'); S.fog = new T3.FogExp2('#120a26', .016);
    C = new T3.PerspectiveCamera(42, 16 / 9, .1, 400);
    /* a small light studio, used for reflections on metal */
    const studio = new T3.Scene(); studio.background = new T3.Color('#1a1030'); [['#fff2cc', 9, 0, 9, 0, 14, 3], ['#7a5cff', -12, 3, 0, 3, 6, 14], ['#ff6aa0', 12, 2, 2, 3, 5, 12], ['#59c8ff', 0, 3, -13, 14, 4, 2]].forEach(([c, x, y, z, a, b, d]) => { const m = new T3.Mesh(new T3.BoxGeometry(a || 8, b, d), new T3.MeshBasicMaterial({ color:new T3.Color(c).multiplyScalar(4) })); m.position.set(x, y, z); studio.add(m); });
    const pm = new T3.PMREMGenerator(R); S.environment = pm.fromScene(studio, .05).texture;
    set.key = new T3.DirectionalLight('#ffe2b0', 2.6); set.key.position.set(16, 24, 12); set.key.castShadow = true; set.key.shadow.mapSize.set(2048, 2048); Object.assign(set.key.shadow.camera, { left:-18, right:18, top:16, bottom:-16, near:5, far:60 }); set.key.shadow.bias = -.0006; S.add(set.key);
    set.rim = new T3.PointLight('#7a5cff', 900, 70); set.rim.position.set(-18, 9, -14); S.add(set.rim);
    const dot = dotTexture();

    const chip = set.chip = new T3.Group(); S.add(chip);
    const base = new T3.Mesh(new T3.PlaneGeometry(260, 260), std({ color:'#0d0820', roughness:.42, metalness:.7 })); base.rotation.x = -Math.PI / 2; base.position.y = -1.6; base.receiveShadow = true; chip.add(base);
    const roads = bars(420, std({ color:'#c9922e', metalness:1, roughness:.3, emissive:'#5a3a00', emissiveIntensity:.35 }));   // gold lines on the board, going away from the chip
    for (let i = 0; i < 420; i++) { const side = i % 4, p = (rnd() - .5) * (side < 2 ? 18 : 24), a = (side < 2 ? 14 : 11) + rnd() * 26, l = 3 + rnd() * 16, sg = side % 2 ? 1 : -1; side < 2 ? put(roads, i, sg * (a + l / 2 - 3), -1.57, p + (rnd() < .3 ? sg * 6 : 0), l, .05, .1) : put(roads, i, p, -1.57, sg * (a + l / 2 - 3), .1, .05, l); } chip.add(roads);
    const die = new T3.Mesh(new T3.BoxGeometry(27.4, 1.5, 21.4), std({ color:'#241645', roughness:.25, metalness:.75 })); die.position.y = -.78; die.receiveShadow = die.castShadow = true; chip.add(die);
    const top = new T3.Mesh(new T3.PlaneGeometry(24.4, 18.4), new T3.MeshStandardMaterial({ roughness:.5, metalness:.5, map:paint(1024, 768, g => { g.fillStyle = '#2a1a52'; g.fillRect(0, 0, 1024, 768); g.strokeStyle = '#4b3585'; g.lineWidth = 2; for (let i = 0; i <= 30; i++) { g.beginPath(); g.moveTo(0, i * 25.6); g.lineTo(1024, i * 25.6); g.stroke(); } }) })); top.rotation.x = -Math.PI / 2; top.position.y = -.01; top.receiveShadow = true; chip.add(top);
    const pads = bars(88, std({ color:'#ffcf5c', metalness:1, roughness:.22 })); let k = 0; for (let i = 0; i < 25; i++) for (const z of [-9.9, 9.9]) put(pads, k++, -12 + i, .02, z, .6, .16, .55); for (let i = 0; i < 19; i++) for (const x of [-12.9, 12.9]) put(pads, k++, x, .02, -9 + i, .55, .16, .6); chip.add(pads);

    const inMacro = (x, z) => MACROS.some(m => x > m[0] - 12.5 && x < m[0] + m[2] - 11.5 && z > m[1] - 9.5 && z < m[1] + m[3] - 8.5);
    const list = []; for (let z = -8.6; z < 8.8; z += .62) for (let x = -11.7; x < 11.8;) { const w = .26 + rnd() * .5; if (!inMacro(x + w / 2, z) && rnd() < .86) list.push([x + w / 2, z, w, .16 + rnd() ** 3 * 1.0, rnd()]); x += w + .07; }
    list.sort((a, b) => a[4] - b[4]); set.cellList = list; set.cells = bars(list.length, std({ roughness:.48, metalness:.3, envMapIntensity:.45 })); const col = new T3.Color(); list.forEach((c, i) => { const t = Math.sin(c[0] * .45) + Math.cos(c[1] * .5 + c[0] * .2); col.set(t > .7 ? '#e0609f' : t > -.3 ? '#7f5cf0' : '#3d8fe0').offsetHSL(0, 0, (rnd() - .5) * .16); set.cells.setColorAt(i, col); }); set.cells.castShadow = set.cells.receiveShadow = true; chip.add(set.cells);
    const lights = new Float32Array(list.length * 3); list.forEach((c, i) => lights.set([c[0], c[3] + .06, c[1]], i * 3)); set.windows = points(lights, '#ffd98a', .2, dot); chip.add(set.windows);

    const face = paint(512, 512, g => { g.fillStyle = '#3a2470'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = `hsl(${255 + ((x * 7 + y * 5) % 40)},70%,${38 + ((x * 5 + y * 11) % 26)}%)`; g.fillRect(x * 32 + 4, y * 32 + 4, 24, 24); } g.fillStyle = '#ffd86b'; g.fillRect(246, 0, 20, 512); });
    set.macros = MACROS.map(m => { const b = new T3.Mesh(new T3.BoxGeometry(m[2] - .5, 1.05, m[3] - .5), [0, 1, 2, 3, 4, 5].map(i => std({ color:i === 2 ? '#ffffff' : '#6a45c9', map:i === 2 ? face : null, emissive:'#8a5cff', emissiveMap:i === 2 ? face : null, emissiveIntensity:i === 2 ? .7 : .05, roughness:.25, metalness:.6 }))); b.position.set(m[0] + m[2] / 2 - 12, .53, m[1] + m[3] / 2 - 9); b.castShadow = b.receiveShadow = true; chip.add(b); return b; });
    set.straps = bars(200, std({ color:'#ffc94a', metalness:1, roughness:.18, emissive:'#8a5200', emissiveIntensity:.35 })); set.straps.castShadow = true; chip.add(set.straps);
    set.routeList = []; for (let i = 0; i < 420; i++) { const h = i % 2, y = .98 + (i % 4) * .2, l = 1 + rnd() ** 2 * 8, a = (rnd() - .5) * 22, b = (rnd() - .5) * 17; set.routeList.push([h, y, l, clamp(h ? a : b, h ? -11.6 + l / 2 : -8.6 + l / 2, h ? 11.6 - l / 2 : 8.6 - l / 2), h ? b : a]); }
    set.routes = bars(420, std({ metalness:.5, roughness:.4, envMapIntensity:.55 })); set.routeList.forEach((r, i) => set.routes.setColorAt(i, col.set(r[0] ? '#3fa0ff' : '#ff4f58'))); chip.add(set.routes);
    set.tree = [[0,-9.6,0,0],[-6,0,6,0],[-6,-4.5,-6,4.5],[6,-4.5,6,4.5]]; for (const x of [-6, 6]) for (const z of [-4.5, 4.5]) { set.tree.push([x - 3, z, x + 3, z]); for (const q of [-3, 3]) set.tree.push([x + q, z - 2, x + q, z + 2]); }
    set.clock = bars(set.tree.length, std({ color:'#37e08a', emissive:'#0fd86a', emissiveIntensity:.75, roughness:.6, envMapIntensity:.3 })); chip.add(set.clock);
    set.pulse = points(new Float32Array(160 * 3), '#ffffff', .85, dot); chip.add(set.pulse);
    set.scan = new T3.Mesh(new T3.PlaneGeometry(20, 5), new T3.MeshBasicMaterial({ color:'#4ff0ff', transparent:true, opacity:.28, side:T3.DoubleSide, blending:T3.AdditiveBlending, depthWrite:false })); set.scan.rotation.y = Math.PI / 2; set.scan.position.y = 2; chip.add(set.scan);
    set.bugs = Array.from({ length:9 }, (_, i) => { const m = new T3.Mesh(new T3.TorusGeometry(.75, .1, 10, 30), new T3.MeshBasicMaterial({ color:'#ff2a3c' })); m.position.set(-9 + i * 2.3, 2, (rnd() - .5) * 13); chip.add(m); return m; });
    set.cards = [['Netlist','#fff6dc'],['LIB','#ffd86b'],['LEF','#9ad7ff'],['SDC','#a8f0c6'],['UPF','#ffb3c1'],['Tech','#d6c4ff']].map(([t, c], i) => { const m = new T3.Mesh(new T3.PlaneGeometry(3.4, 4.4), new T3.MeshBasicMaterial({ side:T3.DoubleSide, transparent:true, map:paint(256, 330, g => { g.fillStyle = c; g.beginPath(); g.roundRect(4, 4, 248, 322, 18); g.fill(); g.fillStyle = '#1f1530'; g.font = '800 56px Saira, sans-serif'; g.textAlign = 'center'; g.fillText(t, 128, 80); g.globalAlpha = .35; for (let k = 0; k < 8; k++) g.fillRect(28, 116 + k * 24, 100 + ((k * 53 + i * 31) % 100), 9); }) })); chip.add(m); return m; });
    const dust = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) dust.set([(rnd() - .5) * 70, rnd() * 26 - 1, (rnd() - .5) * 70], i * 3); set.dust = points(dust, '#ffd9a0', .16, dot); set.dust.material.opacity = .55; S.add(set.dust);

    /* the wafer, and the sand it is made from */
    const wf = set.wafer = new T3.Group(); S.add(wf);
    const img = paint(1024, 1024, g => { g.fillStyle = '#6d5bb0'; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 15; y++) for (let x = 0; x < 13; x++) if (Math.hypot(x * 79 + 38 - 512, y * 68 + 34 - 512) < 455) TQ.drawChip(g, x * 79 + 5, y * 68 + 5, 68, 56, 9); });
    set.disc = new T3.Mesh(new T3.CylinderGeometry(10, 10, .22, 96), [new T3.MeshStandardMaterial({ color:'#cfd4e6', metalness:1, roughness:.15 }), new T3.MeshPhysicalMaterial({ map:img, metalness:.75, roughness:.2, iridescence:1, iridescenceIOR:1.9, iridescenceThicknessRange:[200, 700], emissive:'#ffffff', emissiveMap:img, emissiveIntensity:.18 }), new T3.MeshStandardMaterial({ color:'#8890aa', metalness:1, roughness:.3 })]); wf.add(set.disc);
    const N = 9000, A = new Float32Array(N * 3), B = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const x = (rnd() - .5) * 44, z = (rnd() - .5) * 30, a = i * 2.39996, r = 10 * Math.sqrt(i / N); A.set([x, Math.sin(x * .3) * 1.6 + Math.cos(z * .35 + x * .15) * 1.3 - 3.5 + rnd() * .25, z], i * 3); B.set([Math.cos(a) * r, .14, Math.sin(a) * r], i * 3); }
    set.sandA = A; set.sandB = B; set.sand = points(A.slice(), '#ffb84d', .27, dot); wf.add(set.sand);
    set.burst = points(new Float32Array(500 * 3), '#ffe08a', .55, dot); set.burstDir = Array.from({ length:500 }, () => { const a = rnd() * 6.283, b = Math.acos(rnd() * 2 - 1), v = .3 + rnd(); return [Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v]; }); S.add(set.burst);
    /* the rank medal */
    const md = set.medal = new T3.Group(); S.add(md); const gold = std({ color:'#ffb300', metalness:.55, roughness:.3, emissive:'#c47400', emissiveIntensity:.55 }), dark = std({ color:'#2b1a58', metalness:.7, roughness:.2, emissive:'#3a1f80', emissiveIntensity:.5 });
    const hex = (r, h, m, z) => { const q = new T3.Mesh(new T3.CylinderGeometry(r, r, h, 6), m); q.rotation.x = Math.PI / 2; q.position.z = z; md.add(q); }; hex(4.2, .7, gold, 0); hex(3.6, .8, dark, 0);
    set.bars = Array.from({ length:5 }, (_, i) => { const g = new T3.Group(); for (const s of [-1, 1]) { const b = new T3.Mesh(new T3.BoxGeometry(2, .36, .3), gold); b.position.set(s * .86, 0, 0); b.rotation.z = -s * .5; g.add(b); } g.position.set(0, -1.5 + i * .68, .5); md.add(g); return g; });
    const st = new T3.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .8 : 1.9, a = i * Math.PI / 5; st[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } set.star = new T3.Mesh(new T3.ExtrudeGeometry(st, { depth:.4, bevelEnabled:true, bevelSize:.08, bevelThickness:.08 }), gold); set.star.position.z = .45; md.add(set.star);
    ok = true; size();
  }
  function points(arr, color, sz, map) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(arr, 3)); const p = new T3.Points(g, new T3.PointsMaterial({ color, size:sz, map, transparent:true, depthWrite:false, blending:T3.AdditiveBlending })); p.frustumCulled = false; return p; }

  /* ---- how far each layer is built, from 0 to 1 ---- */
  const seen = {};
  function layer(name, p) {
    if (seen[name] === p) return; seen[name] = p;
    if (name === 'macros') set.macros.forEach((m, i) => { const u = clamp(p * 1.9 - i * .3); m.visible = u > 0; m.position.y = .53 + (1 - ease(u)) ** 2 * 16; });
    if (name === 'cells') { const n = set.cellList.length; set.cells.visible = p > 0; set.cellList.forEach((c, i) => { const u = clamp((p * 1.25 - i / n) * 5), y = (1 - u) ** 2 * 7; put(set.cells, i, c[0], y + c[3] / 2, c[1], u ? c[2] : 0, u ? c[3] : 0, u ? .46 : 0); }); set.cells.instanceMatrix.needsUpdate = true; set.windows.visible = p >= 1; }
    if (name === 'straps') { let i = 0; const m = set.straps; m.visible = p > 0; const add = (x, y, z, a, b, c) => put(m, i++, x, y, z, p > 0 ? a : 0, b, c);
      for (const x of [-9, -4.5, 0, 4.5, 9]) for (const q of [-.22, .22]) { const l = 18.4 * ease(clamp(p * 1.5)); add(x + q, 2.35, -9.2 + l / 2, .28, .2, l); } for (const z of [-6, -2, 2, 6]) for (const q of [-.22, .22]) { const l = 24.4 * ease(clamp(p * 1.5 - .4)); add(-12.2 + l / 2, 2.62, z + q, l, .2, .28); }
      for (const x of [-9, -4.5, 0, 4.5, 9]) for (const z of [-6, -2, 2, 6]) { const h = 2.3 * ease(clamp(p * 3 - 2)); add(x, 2.3 - h / 2, z, .2, h, .2); } for (const z of [-9.25, 9.25]) add(0, 2.35, z, 25 * clamp(p * 3), .26, .4); for (const x of [-12.25, 12.25]) add(x, 2.35, 0, .4, .26, 18.9 * clamp(p * 3));
      while (i < 200) add(0, -9, 0, 0, 0, 0); m.instanceMatrix.needsUpdate = true; }
    if (name === 'clock') { set.clock.visible = p > 0; const n = set.tree.length; set.tree.forEach((t, i) => { const lv = i === 0 ? 0 : i === 1 ? 1 : i < 4 ? 2 : (i - 4) % 3 === 0 ? 3 : 4, u = ease(clamp(p * 5 - lv)), dx = t[2] - t[0], dz = t[3] - t[1], cx = i ? (t[0] + t[2]) / 2 : 0, cz = i ? (t[1] + t[3]) / 2 : t[1] + dz * u / 2; put(set.clock, i, cx, 3.1, cz, u ? Math.abs(dx) * u + .16 : 0, u ? .16 : 0, u ? Math.abs(dz) * u + .16 : 0); }); set.clock.instanceMatrix.needsUpdate = true; }
    if (name === 'routes') { set.routes.visible = p > 0; set.routeList.forEach(([h, y, l, a, b], i) => { const u = ease(clamp((p * 1.3 - i / 420) * 4)), q = l * u, s = a - l / 2 + q / 2; h ? put(set.routes, i, s, y, b, q, u ? .09 : 0, .12) : put(set.routes, i, b, y, s, .12, u ? .09 : 0, q); }); set.routes.instanceMatrix.needsUpdate = true; }
  }
  /* the state of the chip before a given step (0 to 9) */
  const ORDER = [null, 'macros', 'straps', 'cells', 'clock', 'routes'];
  function stageTo(step, p) { ORDER.forEach((n, i) => { if (n) layer(n, i < step ? 1 : i === step ? p : 0); }); }

  function look(kind, chip = 0) {
    set.chip.visible = kind === 'chip'; set.wafer.visible = kind === 'wafer' || kind === 'sand'; set.medal.visible = kind === 'medal'; set.disc.visible = kind === 'wafer'; set.sand.visible = kind === 'sand';
    const md = kind === 'medal'; R.toneMappingExposure = md ? 1 : 1.15; set.key.intensity = md ? 1.5 : 2.6; set.rim.intensity = md ? 250 : 900; const t = TINT[chip % 3]; S.background.set(t[0]); S.fog.color.set(t[0]); set.key.color.set(t[1]); set.rim.color.set(t[2]);
    set.scan.visible = false; set.pulse.visible = false; set.burst.visible = false; set.bugs.forEach(b => b.visible = false); set.cards.forEach(c => c.visible = false);
  }
  function pulses(t, onTree) { set.pulse.visible = true; const a = set.pulse.geometry.attributes.position; for (let i = 0; i < 160; i++) { if (onTree) { const s = set.tree[i % set.tree.length], u = (t * .8 + (i * .37) % 1) % 1; a.setXYZ(i, mix(s[0], s[2], u), 3.2, mix(s[1], s[3], u)); } else { const r = set.routeList[(i * 7) % 420], u = (t * (.5 + (i % 5) * .16) + (i * .37) % 1) % 1, p = r[3] - r[2] / 2 + r[2] * u; r[0] ? a.setXYZ(i, p, r[1] + .1, r[4]) : a.setXYZ(i, r[4], r[1] + .1, p); } } a.needsUpdate = true; set.pulse.material.color.set(onTree ? '#c8ffe2' : '#fff0c0'); }
  function boom(u, x, y, z, r = 14) { set.burst.visible = u > 0 && u < 1; const a = set.burst.geometry.attributes.position; set.burstDir.forEach((d, i) => { const q = r * (1 - (1 - u) ** 3); a.setXYZ(i, x + d[0] * q, y + d[1] * q - u * u * 3, z + d[2] * q); }); a.needsUpdate = true; set.burst.material.opacity = 1 - u; }

  const SHOTS = [                                        // camera from, camera to, look from, look to
    [[27, 17, 27], [16, 12, 29], [0, 0, 0], [0, 0, 0]],
    [[-17, 7.5, 13], [-6, 5.6, 10.5], [0, .2, -1], [5, 0, -4]],
    [[5, 27, 13], [-4, 21, 9], [0, 0, 0], [0, 0, 0]],
    [[15, 5.4, 11], [23, 13, 20], [0, .4, -2], [0, 0, 0]]];
  const V = (a, b, u) => [0, 1, 2].map(i => mix(a[i], b[i], u));
  function camera(shot, u, flip = 1) { if (calm) u = .5; u = ease(clamp(u)); const p = V(shot[0], shot[1], u), l = V(shot[2], shot[3], u), wide = Math.max(1, 1.25 / Math.max(.4, C.aspect)); C.position.set(l[0] * flip + (p[0] - l[0]) * flip * wide, l[1] + (p[1] - l[1]) * wide, l[2] + (p[2] - l[2]) * wide); C.lookAt(l[0] * flip, l[1], l[2]); }

  /* draws one moment of a film. m = mission, n = caption number, u = 0..1 inside that caption, t = seconds */
  function moment(m, n, u, t) {
    if (m === 0) {                                       // opening film: sand, wafer, chip, city, title
      if (n === 0) { look('sand'); const a = set.sand.geometry.attributes.position, q = ease(clamp(u * 2.2 - .9)); for (let i = 0; i < 27000; i++) a.array[i] = mix(set.sandA[i], set.sandB[i], q); a.needsUpdate = true; set.disc.visible = u > .9; set.wafer.rotation.set(0, u * .6, 0); camera([[4, 1.5, 24], [2, 12, 22], [0, -2, 0], [0, 0, 0]], u); return; }
      if (n === 1) { look('wafer'); set.wafer.rotation.set(.9 - u * .5, u * 1.6, 0); camera([[0, 9, 24], [3, 5, 12], [0, 0, 0], [2, 0, 2]], u); return; }
      look('chip'); stageTo(9, 1); pulses(t, false); camera([SHOTS[1], SHOTS[2], [[34, 22, 34], [18, 9, 24], [0, 0, 0], [0, 0, 0]]][n - 2], u); return;
    }
    if (m === 99) {                                      // last film: chip, wafer, light
      if (n === 0) { look('chip', 2); stageTo(9, 1); pulses(t, false); camera(SHOTS[3], u); return; }
      look('wafer', n - 1); set.wafer.rotation.set(1 - u * .4, t * .25, 0); boom((t * .35) % 1, Math.sin(Math.floor(t * .35) * 2.4) * 9, 6, -6); camera([[0, 8, 26], [0, 5, 20], [0, 0, 0], [0, 1, 0]], u); return;
    }
    const chip = ((m - 1) / 9) | 0, step = (m - 1) % 9, flip = chip === 1 ? -1 : 1, order = [[0, 1, 2, 3], [2, 1, 3, 0], [3, 2, 1, 0]][chip], all = clamp((n + u - .7) / 2.2);
    if (step === 8 && n >= 2) { look('wafer', chip); set.wafer.rotation.set(1.1 - u * .5, t * .3, 0); if (n === 3) boom(clamp(u * 1.6), 0, 2, 0, 18); camera([[0, 9, 25], [0, 6, 17], [0, 0, 0], [0, 0, 0]], n === 2 ? u * .5 : .5 + u * .5); return; }
    look('chip', chip); stageTo(Math.min(step, 6) || 0, step >= 1 && step <= 5 ? all : 1); if (step === 0) stageTo(0, 0);
    if (step === 0) set.cards.forEach((c, i) => { const q = clamp((n + u - .2 - i * .42) / 1.6); c.visible = q > 0 && q < 1; const a = i * 1.047 + t * .3, r = 11 * (1 - ease(q)) + .4; c.position.set(Math.cos(a) * r, 11 * (1 - ease(q)) + .2, Math.sin(a) * r * .8); c.quaternion.copy(C.quaternion); c.rotateZ(q * .5); c.scale.setScalar(1.15 - q * .8); });
    if (step === 4 && all > .9) pulses(t, true); if (step >= 6) pulses(t, false);
    if (step === 7) { set.scan.visible = true; const x = mix(-13, 13, clamp((n + u - .5) / 3)); set.scan.position.x = x; set.bugs.forEach((b, i) => { b.visible = true; b.lookAt(C.position); b.scale.setScalar(1 + Math.sin(t * 6 + i) * .15); b.material.color.set(b.position.x < x ? '#2bff8c' : '#ff2a3c'); }); }
    camera(SHOTS[order[n % 4]], u, flip);
  }

  function size() { if (!ok) return; const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * quality); R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); glow.width = Math.ceil(w / 7); glow.height = Math.ceil(h / 7); }
  function render() {
    set.dust.rotation.y = now * .01; R.render(S, C);
    if (quality === 1 && !matchMedia('(pointer:coarse)').matches) { const g = glow.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, 0, glow.width, glow.height); g.globalCompositeOperation = 'multiply'; g.drawImage(cv, 0, 0, glow.width, glow.height); g.drawImage(glow, 0, 0); glow.hidden = false; } else glow.hidden = true;   // bright parts glow softly
  }
  function frame(ms) {
    if (!job) { last = 0; return; } requestAnimationFrame(frame);
    const dt = last ? Math.min(.1, (ms - last) / 1000) : .016; if (last && ms - last > 45) slow++; else slow = Math.max(0, slow - .5); last = ms; now += dt;
    if (slow > 25 && quality > .55) { slow = 0; quality -= .25; R.shadowMap.enabled = quality > .8; size(); }      // slower computers get a lighter picture
    job(dt); if (job) render();
  }
  function go(fn) { const idle = !job; job = fn; if (idle) requestAnimationFrame(frame); }
  try { if (T3) build(); } catch (e) { ok = false; }
  if (!ok) cv.style.display = glow.style.display = 'none';
  addEventListener('resize', () => { size(); if (ok && !job && ambient) ambient(); });

  return {
    get ok() { return ok; }, moment, render, size,
    /* plays captions one after another. cb.caption(text), cb.end(), cb.hold() = true while the voice is still speaking */
    play(m, lines, cb) {
      let n = -1, u = 0, len = 1, t = 0; const next = () => { n++; u = 0; if (n >= lines.length) { this.stop(); cb.end(); return false; } len = Math.max(4.6, lines[n].split(' ').length * .36 + 1.6); cb.caption(lines[n], n); return true; };
      const step = dt => { t += dt; u += dt / len; if (u >= 1 && (!cb.hold() || u > 2.2)) { if (!next()) return; } if (ok) moment(m, n, Math.min(1, u), t); };
      this.stop(); next(); this.skip = () => next(); if (ok) go(step); else { const id = setInterval(() => step(.1), 100); this.off = () => clearInterval(id); }
    },
    title() { if (!ok) return; let t = 0; look('chip'); stageTo(9, 1); go(dt => { t += dt; pulses(t, false); const a = t * .07 + .7, w = innerWidth > 860 ? -7 : 0; C.position.set(Math.sin(a) * 27, 11 + Math.sin(t * .13) * 4, Math.cos(a) * 27); C.lookAt(0, w ? 0 : -6, 0); if (w) C.translateX(w); }); },
    medal(rank) { if (!ok) return; let t = 0; look('medal'); C.position.set(0, .6, 18.5 * Math.max(1, .9 / C.aspect)); C.lookAt(0, -2.3, 0); const top = rank === 10, n = rank > 5 ? rank - 5 : rank; set.star.visible = rank > 5; set.star.scale.setScalar(top ? 1.35 : .62); set.star.position.y = top ? 0 : 1.7; set.bars.forEach((b, i) => { b.visible = !top && i < n && (rank <= 5 || i < 4); b.scale.setScalar(rank > 5 ? .8 : 1); b.position.y = rank > 5 ? -2 + i * .62 : -.34 * (n - 1) + i * .68; }); set.medal.scale.setScalar(.01);
      go(dt => { t += dt; const s = clamp(t / .7), e = 1 + 2.7 * (s - 1) ** 3 + 1.7 * (s - 1) ** 2; set.medal.scale.setScalar(Math.max(.01, e)); set.medal.rotation.y = calm ? 0 : t < 1.4 ? (1 - ease(t / 1.4)) * 9 : Math.sin(t * .9) * .45; boom(clamp((t - .4) / 2.2), 0, 0, -1, 16); }); },
    /* one still picture behind the menus */
    still(m) { this.stop(); ambient = () => { if (m < 1) { look('chip'); stageTo(0, 0); } moment(Math.max(1, m), 3, .8, 1.3); render(); }; if (ok) ambient(); },
    stop() { job = null; ambient = null; this.off?.(); this.off = null; }
  };
})();
