/* Stage 5: balance a clock tree. Delays use the Elmore model: resistance x the capacitance after it. */
{
const GROUPS = [[18, 12, 14, 22], [26, 8, 14, 34], [10, 36, 30, 8]], SX = [80, 290, 430, 640];   // flops in the four groups, for each chip
let SINK; TQ.clockLevel = l => { SINK = SX.map((x, i) => ({ x, n:GROUPS[l][i] })); }; TQ.clockLevel(1);
const Y = { root:44, trunk:140, sub:290, sink:400 };
const R = .1, C = .11, LEN = 100, CPIN = .55, BUF = { cin:2.2, r:.95, d:26 };         // per 100 px; buffer model
const wire = (len, load) => (len / LEN) * R * 10 * ((len / LEN) * C * 10 / 2 + load);
const wcap = len => len / LEN * C * 10;
const LIM = { skew:10, cap:35, lat:260 };
/* t = [root split, left split, right split] from 0 to 1. b = seven buffer sites: root, left, right, then four leaves. */
TQ.clock = (t, b) => {
  const drives = [];                                                                // load on every driver
  const site = (on, cap, delays) => { if (!on) return { cap, delays }; drives.push(cap); return { cap:BUF.cin, delays:delays.map(v => v + BUF.d + BUF.r * cap) }; };
  const leaf = SINK.map((s, i) => { const L = Y.sink - Y.sub, load = s.n * CPIN; return site(b[3 + i], load + wcap(L), [wire(L, load)]); });
  const join = (l, r, x0, x1, f) => { const a = (x1 - x0) * f, z = (x1 - x0) * (1 - f);
    return { cap:l.cap + r.cap + wcap(x1 - x0), delays:[...l.delays.map(v => v + wire(a, l.cap)), ...r.delays.map(v => v + wire(z, r.cap))], x:x0 + a }; };
  const side = (i, f) => { const j = join(leaf[i], leaf[i + 1], SINK[i].x, SINK[i + 1].x, f), L = Y.sub - Y.trunk;
    const u = { cap:j.cap + wcap(L), delays:j.delays.map(v => v + wire(L, j.cap)) }; return { ...site(b[1 + i / 2], u.cap, u.delays), x:j.x }; };
  const l = side(0, t[1]), r = side(2, t[2]), top = join(l, r, l.x, r.x, t[0]);
  const rootLen = Math.abs(top.x - 360) + Y.trunk - Y.root, up = site(b[0], top.cap + wcap(rootLen), top.delays.map(v => v + wire(rootLen, top.cap)));
  drives.push(up.cap);
  const arr = up.delays.map(v => v + BUF.r * up.cap);
  return { arr, skew:Math.max(...arr) - Math.min(...arr), lat:Math.max(...arr), cap:Math.max(...drives), x:[top.x, l.x, r.x], bufs:b.filter(Boolean).length };
};
TQ.clockLimits = LIM;
const GROUP = ['A', 'B', 'C', 'D'];
TQ.stages.push({
  time: 140,
  start(g) { this.g = g; TQ.clockLevel(g.lvl); this.t = [.5, .5, .5]; this.b = Array(7).fill(0); this.sel = 0; this.drag = -1; this.age = 0; this.keys = {}; this.hold = 0; this.skewMax = [18, 11, 7][g.lvl]; this.go(); this.coach(); },
  go() { this.r = TQ.clock(this.t, this.b); },
  ok() { const r = this.r; return r.skew <= this.skewMax && r.lat <= LIM.lat && r.cap <= LIM.cap; },
  update(dt) {
    this.age += dt;
    const dir = (this.keys.ArrowRight ? 1 : 0) - (this.keys.ArrowLeft ? 1 : 0);
    if (dir && this.sel < 3) { this.t[this.sel] = TQ.clamp(this.t[this.sel] + dir * dt * .22, 0, 1); this.go(); }
    if (this.ok() && this.drag < 0 && !dir) { if ((this.hold += dt) > 1.1) this.g.win(1.2 - this.r.skew / this.skewMax * .45 - Math.max(0, this.r.bufs - 3) * .15, `Skew is only ${this.r.skew.toFixed(1)} ps, with ${this.r.bufs} buffers. All ${SINK.reduce((a, s) => a + s.n, 0)} flops move on the same beat.`); }
    else this.hold = 0;
  },
  sites() { const [m, l, r] = this.r.x; return [[360, 82], [l, 186], [r, 186], ...SINK.map(s => [s.x, 338])]; },
  taps() { const [m, l, r] = this.r.x; return [[m, Y.trunk], [l, Y.sub], [r, Y.sub]]; },
  flip(i) { this.b[i] = this.b[i] ? 0 : 1; this.go(); this.g.sound('click');
    this.coach(this.b[i] ? 'Buffer added.' : 'Buffer removed.'); },
  coach(pre = '') { const r = this.r, a = r.arr; this.g.say(`${pre} ${r.cap > LIM.cap ? 'One signal is pushing too much. Tap a triangle to add a buffer.' : r.lat > LIM.lat ? 'The clock takes too long. Use fewer buffers.' :
    r.skew > this.skewMax ? `Group ${GROUP[a.indexOf(r.lat)]} gets the clock last. Drag a red circle towards it.` : 'Very good. Balanced!'}`.trim()); },
  pointer(type, x, y, down) {
    if (type === 'down') {
      const all = [...this.taps(), ...this.sites()], dist = all.map(p => Math.hypot(p[0] - x, p[1] - y)), i = dist.indexOf(Math.min(...dist));
      if (dist[i] > 48) return; this.sel = i; if (i < 3) this.drag = i; else this.flip(i - 3);
    } else if (type === 'move' && this.drag >= 0 && down) {
      const [a, z] = [[this.r.x[1], this.r.x[2]], [SINK[0].x, SINK[1].x], [SINK[2].x, SINK[3].x]][this.drag]; this.t[this.drag] = TQ.clamp((x - a) / (z - a), 0, 1); this.go();
    } else if (type === 'up') { if (this.drag >= 0) this.coach(); this.drag = -1; }
  },
  key(code, down) { this.keys[code] = down; if (!down) { if (/Left|Right/.test(code)) this.coach(); return; }
    if (code === 'KeyE' || code === 'ArrowDown') this.sel = (this.sel + 1) % 10; if (code === 'KeyQ' || code === 'ArrowUp') this.sel = (this.sel + 9) % 10;
    if ((code === 'Space' || code === 'Enter') && this.sel > 2) this.flip(this.sel - 3); },
  meters() { const r = this.r; return [{ l:`Skew (max ${this.skewMax} ps)`, v:r.skew.toFixed(1) + ' ps', ok:r.skew <= this.skewMax }, { l:`Longest trip (max ${LIM.lat} ps)`, v:Math.round(r.lat) + ' ps', ok:r.lat <= LIM.lat },
    { l:`Heaviest push (max ${LIM.cap} fF)`, v:r.cap.toFixed(0) + ' fF', ok:r.cap <= LIM.cap }, { l:'Buffers used', v:r.bufs }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, r = this.r, [m, l, q] = r.x; d.floor(c);
    const g = '#56d694', L = (...p) => d.line(c, p, g, 5);
    const paths = SINK.map((s, i) => { const side = i < 2 ? l : q; return [[360, Y.root], [360, 104], [m, 104], [m, Y.trunk], [side, Y.trunk], [side, Y.sub], [s.x, Y.sub], [s.x, Y.sink]]; });
    paths.forEach(p => L(...p));
    const T = (this.age % 2.4) / 1.7, latest = r.lat;                                 // a pulse that reaches each group at its true time
    paths.forEach((p, i) => { const f = T * latest / r.arr[i]; if (f > 1) return; let len = 0; const seg = p.slice(1).map((e, n) => { const v = Math.abs(e[0] - p[n][0]) + Math.abs(e[1] - p[n][1]); len += v; return v; });
      let go = f * len; for (let n = 0; n < seg.length; n++) { if (go <= seg[n]) { const u = seg[n] ? go / seg[n] : 0; d.dot(c, p[n][0] + (p[n + 1][0] - p[n][0]) * u, p[n][1] + (p[n + 1][1] - p[n][1]) * u, 8, '#fff'); break; } go -= seg[n]; } });
    d.box(c, 300, 14, 120, 32, k.yellow, null, 6); d.text(c, 'Clock', 360, 31, k.ink, 22, 'center', 700);
    this.sites().forEach(([x, y], i) => { const on = this.b[i], sel = this.sel === i + 3; c.beginPath(); c.moveTo(x - 18, y - 15); c.lineTo(x + 18, y - 15); c.lineTo(x, y + 18); c.closePath(); c.fillStyle = on ? k.yellow : k.core; c.fill(); c.setLineDash(on ? [] : [5, 4]); c.strokeStyle = sel ? '#fff' : k.yellow; c.lineWidth = sel ? 5 : 2.5; c.stroke(); c.setLineDash([]); });
    this.taps().forEach(([x, y], i) => { d.dot(c, x, y, 17, k.red, this.sel === i ? '#fff' : '#7a1c26', 4); d.text(c, '↔', x, y + 1, '#fff', 20, 'center', 800); });
    const early = Math.min(...r.arr);
    SINK.forEach((s, i) => { const w = 110, x = TQ.clamp(s.x - w / 2, 10, 600), lit = T * latest > r.arr[i], late = r.arr[i] - early;
      d.box(c, x, Y.sink, w, 48, lit ? '#2f8f62' : '#4a3780', '#fff', 6, 1.5); d.text(c, `${GROUP[i]}: ${s.n} flops`, x + w / 2, Y.sink + 25, '#fff', 20, 'center', 700);
      const full = Math.max(40, r.skew); d.box(c, x, 462, w, 16, '#1d1433', null, 4); d.box(c, x, 462, Math.max(4, w * late / full), 16, late <= this.skewMax ? k.green : k.orange, null, 4);
      d.text(c, late < .05 ? 'first' : `+${late.toFixed(0)} ps`, x + w / 2, 500, '#fff', 21, 'center', 700); });
  }
});
}
