/* Stage 6: steer wires across a grid. Sideways = blue metal, up and down = red metal, every turn = a via. */
{
const NX = 18, NY = 12, U = 38, X0 = 18, Y0 = 42;
const MAPS = [
  { blocks:[[7,4,4,4]], pins:[[1,1,15,3],[2,5,14,9],[4,10,12,1],[1,8,6,2]], sparks:[] },
  { blocks:[[6,4,4,3],[12,7,3,2]], pins:[[1,1,16,8],[1,4,16,2],[3,10,10,1],[1,8,11,10],[13,0,15,11],[4,2,11,5]], sparks:[{ h:1, at:3, p:9, d:1, lo:0, hi:17 }, { h:0, at:11, p:2, d:1, lo:0, hi:6 }] },
  { blocks:[[4,3,2,3],[10,3,2,2],[10,7,3,2]], pins:[[1,1,16,10],[1,4,15,1],[2,10,8,1],[1,7,14,5],[3,1,16,6],[8,6,16,8],[7,10,13,0]], sparks:[{ h:1, at:9, p:3, d:1, lo:0, hi:8 }, { h:0, at:9, p:2, d:1, lo:0, hi:11 }, { h:1, at:9, p:15, d:-1, lo:10, hi:17 }] }];
let BLOCKS, PINS, blocked;
const HUE = ['#ffd23f', '#5fe0a0', '#ff9a3d', '#e58bff', '#7fd0ff', '#ffb3c1', '#c8f06a', '#d9d9e8'];
const NAME = 'ABCDEFGH', id = (x, y) => y * NX + x;
const level = l => { ({ blocks:BLOCKS, pins:PINS } = MAPS[l]); blocked = new Set(); BLOCKS.forEach(([x, y, w, h]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) blocked.add(id(i, j)); }); return MAPS[l]; };
level(1);
TQ.route = {
  NX, NY, level, get PINS() { return PINS; },
  /* who uses each cell on each layer: [sideways layer, up-down layer] */
  usage(paths, skip) {
    const use = [new Map(), new Map()];
    PINS.forEach((p, n) => { if (n !== skip) for (const c of [id(p[0], p[1]), id(p[2], p[3])]) { use[0].set(c, n); use[1].set(c, n); } });
    paths.forEach((path, n) => { if (n !== skip) for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]], l = a[1] === b[1] ? 0 : 1; use[l].set(id(...a), n); use[l].set(id(...b), n); } });
    return use;
  },
  /* returns '' if the step is legal, or the reason it is not */
  why(use, a, b) {
    if (b[0] < 0 || b[1] < 0 || b[0] >= NX || b[1] >= NY) return 'That is the edge.';
    if (blocked.has(id(...b))) return 'A big block is in the way. Go around it.';
    const l = a[1] === b[1] ? 0 : 1, m = l ? 'red (up and down)' : 'blue (sideways)', n = use[l].get(id(...b)), k = use[l].get(id(...a));
    if (n !== undefined) return `Stop! This would touch wire ${NAME[n]} on the ${m} floor. That is a short.`;
    if (k !== undefined) return `Stop! You cannot turn here. The via would touch wire ${NAME[k]} on the ${m} floor.`;
    return '';
  }
};
TQ.stages.push({
  time: 230,
  start(g) { this.g = g; const map = level(g.lvl); this.paths = PINS.map(() => []); this.done = PINS.map(() => false); this.sel = 0; this.pen = false; this.age = 0; this.hits = 0; this.mute = 0; this.safe = 0; this.begin(0);
    this.sparks = map.sparks.map(o => ({ ...o })); },
  begin(n) { this.sel = n; if (!this.done[n]) this.paths[n] = [[PINS[n][0], PINS[n][1]]]; },
  get head() { const p = this.paths[this.sel]; return p[p.length - 1]; },
  tools: [{ label:'Next wire (E)', fn() { this.next(); } }, { label:'Remove this wire (R)', fn() { this.rip(this.sel); } }],
  next() { for (let k = 1; k <= PINS.length; k++) { const n = (this.sel + k) % PINS.length; if (!this.done[n]) { if (this.paths[this.sel].length < 2 || this.done[this.sel]) return this.pick(n); this.paths[this.sel] = []; return this.pick(n); } } },
  pick(n) { this.begin(n); this.g.sound('click'); this.g.say(this.done[n] ? `Wire ${NAME[n]} is done. Press R to remove it.` : `Draw wire ${NAME[n]} to the other ${NAME[n]}.`); },
  rip(n) { this.done[n] = false; this.begin(n); this.g.sound('step'); this.g.say(`Wire ${NAME[n]} removed. Try another road.`); },
  step(dx, dy) {
    const n = this.sel; if (this.done[n]) return false; const path = this.paths[n], a = this.head, b = [a[0] + dx, a[1] + dy];
    if (path.length > 1 && path[path.length - 2][0] === b[0] && path[path.length - 2][1] === b[1]) { path.pop(); this.g.sound('step'); return true; }   // stepping back undoes
    const no = path.some(p => p[0] === b[0] && p[1] === b[1]) ? 'A wire must not cross itself.' : TQ.route.why(TQ.route.usage(this.paths, n), a, b);
    if (no) { if (this.mute <= 0) { this.g.say(no, true); this.g.sound('bad'); this.mute = .6; } return false; }
    path.push(b); this.g.sound('step');
    if (b[0] === PINS[n][2] && b[1] === PINS[n][3]) { this.done[n] = true; this.pen = false; this.g.points(60, X0 + (b[0] + .5) * U, Y0 + b[1] * U); this.g.sound('good');
      if (this.done.every(Boolean)) { const len = this.paths.reduce((s, p) => s + p.length - 1, 0), min = PINS.reduce((s, p) => s + Math.abs(p[0] - p[2]) + Math.abs(p[1] - p[3]), 0);
        this.g.win(1.05 - (len / min - 1) * 1.2 - this.hits * .15, `All ${PINS.length} pairs are joined, with ${len} steps of wire, ${this.vias()} vias and no short.`); }
      else { this.g.say(`Wire ${NAME[n]} is joined!`); this.next(); } }
    return true;
  },
  vias() { return this.paths.reduce((s, p) => { for (let i = 2; i < p.length; i++) if ((p[i][0] === p[i - 1][0]) !== (p[i - 1][0] === p[i - 2][0])) s++; return s; }, 0); },
  update(dt) {
    this.age += dt; this.mute -= dt; this.safe -= dt;
    for (const s of this.sparks) {
      s.p += s.d * dt * 3 * this.g.speed; if (s.p > s.hi) { s.p = s.hi; s.d = -1; } if (s.p < s.lo) { s.p = s.lo; s.d = 1; }
      const [x, y] = this.head, sx = s.h ? s.p : s.at, sy = s.h ? s.at : s.p;
      if (this.safe <= 0 && !this.done[this.sel] && this.paths[this.sel].length > 1 && Math.hypot(sx - x, sy - y) < .75) {
        this.hits++; this.safe = 1.8; this.pen = false; const n = this.sel; this.paths[n] = []; this.begin(n);
        if (this.g.mistake(`A spark hit wire ${NAME[n]}.`)) return;
      }
    }
  },
  key(code, down) { if (!down) return; const d = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] }[code];
    if (d) this.step(...d); if (code === 'KeyE') this.next(); if (code === 'KeyR') this.rip(this.sel); },
  pointer(type, px, py, down) {
    const x = Math.floor((px - X0) / U), y = Math.floor((py - Y0) / U);
    if (type === 'down') {
      const near = (a, b) => Math.abs((a + .5) * U + X0 - px) < 32 && Math.abs((b + .5) * U + Y0 - py) < 32;
      if (!this.done[this.sel] && near(...this.head)) { this.pen = true; return; }
      const n = PINS.findIndex(p => near(p[0], p[1]) || near(p[2], p[3])); if (n >= 0) { this.pick(n); this.pen = !this.done[n] && near(PINS[n][0], PINS[n][1]); }
    } else if (type === 'move' && this.pen && down) {
      for (let k = 0; k < 40 && this.pen; k++) { const [a, b] = this.head, dx = x - a, dy = y - b; if (!dx && !dy) break;
        const wide = Math.abs(dx) >= Math.abs(dy); if (!(wide ? this.step(Math.sign(dx), 0) : this.step(0, Math.sign(dy)))) break; }
    } else if (type === 'up') this.pen = false;
  },
  meters() { return [{ l:'Pairs joined', v:`${this.done.filter(Boolean).length} of ${PINS.length}`, ok:this.done.every(Boolean) }, { l:'Now drawing', v:NAME[this.sel] }, { l:'Wire used', v:this.paths.reduce((s, p) => s + Math.max(0, p.length - 1), 0) }, { l:'Vias', v:this.vias() }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, P = (x, y) => [X0 + (x + .5) * U, Y0 + (y + .5) * U];
    d.floor(c); d.box(c, X0, Y0, NX * U, NY * U, k.core, k.line, 2);
    c.fillStyle = '#6a57a0'; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const p = P(x, y); c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
    BLOCKS.forEach(([x, y, w, h]) => { d.box(c, X0 + x * U + 3, Y0 + y * U + 3, w * U - 6, h * U - 6, '#5a4391', k.lilac, 3); d.hatch(c, X0 + x * U + 3, Y0 + y * U + 3, w * U - 6, h * U - 6, k.lilac); d.text(c, 'Macro', X0 + (x + w / 2) * U, Y0 + (y + h / 2) * U, '#fff', 20); });
    this.sparks.forEach(s => s.h ? d.line(c, [P(s.lo, s.at), P(s.hi, s.at)], '#ffffff2c', 3, [2, 12]) : d.line(c, [P(s.at, s.lo), P(s.at, s.hi)], '#ffffff2c', 3, [2, 12]));
    for (const layer of [0, 1]) this.paths.forEach((p, n) => { for (let i = 1; i < p.length; i++) if ((p[i][1] === p[i - 1][1] ? 0 : 1) === layer) d.line(c, [P(...p[i - 1]), P(...p[i])], layer ? k.red : k.blue, n === this.sel && !this.done[n] ? 13 : 10); });
    this.paths.forEach((p, n) => { for (let i = 2; i < p.length; i++) if ((p[i][0] === p[i - 1][0]) !== (p[i - 1][0] === p[i - 2][0])) { const [x, y] = P(...p[i - 1]); d.box(c, x - 8, y - 8, 16, 16, '#fff', k.ink, 2); }
      if (p.length > 2) { const m = P(...p[p.length >> 1]); d.dot(c, ...m, 6, HUE[n], k.ink, 1.5); } });
    PINS.forEach((p, n) => [[p[0], p[1]], [p[2], p[3]]].forEach(q => { const [x, y] = P(...q), on = n === this.sel && !this.done[n]; if (on) d.dot(c, x, y, 21 + Math.sin(this.age * 6) * 3, null, '#fff', 3); d.box(c, x - 16, y - 16, 32, 32, HUE[n], k.ink, 5); d.text(c, NAME[n], x, y + 1, k.ink, 23, 'center', 800); }));
    if (!this.done[this.sel]) d.dot(c, ...P(...this.head), 9, '#fff', k.ink, 3);
    this.sparks.forEach(s => { const [x, y] = s.h ? P(s.p, s.at) : P(s.at, s.p); c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 8 : 19, a = i * Math.PI / 8 + this.age * 5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.globalAlpha = this.safe > 0 ? .35 : 1; c.fillStyle = '#fff4a8'; c.fill(); c.strokeStyle = k.red; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; });
  }
});
}
