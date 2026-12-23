/* Stage 3: add power straps. The heat map is solved from a resistor grid each time a strap changes. */
{
const NX = 13, NY = 10, P = 52, MAX = 6; let LIMIT = 5, HOT, LOAD;
const { x:X0, y:Y0 } = TQ.CORE;
const SPOTS = [                                                    // name, x, y, radius, current
  [['Motor', 4, 4.5, 1.6, 5], ['Brain', 8.5, 4.5, 1.6, 5]],
  [['CPU', 4, 3, 1.7, 5], ['GPU', 8.5, 6, 1.7, 5], ['Radio', 9, 2.6, 1.1, 3]],
  [['NPU 1', 3, 2.6, 1.3, 5.5], ['NPU 2', 6, 6.2, 1.4, 5.5], ['NPU 3', 9.4, 3, 1.3, 5.5]]];
TQ.powerLevel = l => { HOT = SPOTS[l]; LIMIT = [6, 5, 5][l]; LOAD = Array.from({ length:NX * NY }, (_, n) => { const x = n % NX, y = (n / NX) | 0; return .7 + HOT.reduce((a, h) => a + h[4] * Math.exp(-((x - h[1]) ** 2 + (y - h[2]) ** 2) / h[3] ** 2), 0); }); };
TQ.powerLevel(1);
/* Ohm's law at every node: V = (sum of neighbour V x conductance - current) / (sum of conductance).
   Repeating this until it settles is the Gauss-Seidel method. Edge nodes sit on the ring, so their drop is 0. */
TQ.solveIR = (v, h) => {
  const d = new Float64Array(NX * NY), gh = y => h.includes(y) ? 9 : 1, gv = x => v.includes(x) ? 9 : .25;
  for (let k = 0; k < 160; k++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
    const n = y * NX + x, a = gh(y), b = gv(x), t = (a * (d[n - 1] + d[n + 1]) + b * (d[n - NX] + d[n + NX]) + LOAD[n] * .62) / (2 * a + 2 * b);
    d[n] += 1.6 * (t - d[n]);
  }
  return { d, worst:Math.max(...d) };
};
TQ.stages.push({
  time: 90,
  start(g) { this.g = g; TQ.powerLevel(g.lvl); this.v = []; this.h = []; this.hover = null; this.cur = ['v', 6]; this.age = 0; this.solve(); },
  solve() { const r = TQ.solveIR(this.v, this.h); this.d = r.d; this.worst = r.worst; },
  update(dt) { this.age += dt; if (this.won && (this.won -= dt) <= 0) { this.won = 0; const n = this.v.length + this.h.length;
      TQ.chip.straps = { v:this.v.slice(), h:this.h.slice() }; this.g.win(n <= 4 ? 1 : n === 5 ? .7 : .35, `The worst power loss is only ${this.worst.toFixed(1)}%, with ${n} straps. Fewer straps leave more space for other wires.`); } },
  toggle(kind, i) {
    if (this.won) return; const a = this[kind], at = a.indexOf(i), before = this.worst;
    if (at >= 0) a.splice(at, 1); else if (this.v.length + this.h.length >= MAX) { this.g.sound('bad'); return this.g.say('You have used all 6 straps. Remove one first. The other metal is needed for signal wires.', true); } else a.push(i);
    this.solve(); this.g.sound('click');
    if (this.worst <= LIMIT) { this.won = .9; this.g.say('Now every gate gets good power.'); }
    else this.g.say(at >= 0 ? 'Strap removed.' : before - this.worst < .3 ? 'That helped only a little. Try a line through the brightest spot.' : `Good. The loss went from ${before.toFixed(1)}% to ${this.worst.toFixed(1)}%.`);
  },
  near(x, y) { const i = TQ.clamp(Math.round((x - X0) / P), 1, NX - 2), j = TQ.clamp(Math.round((y - Y0) / P), 1, NY - 2);
    return Math.abs(x - X0 - i * P) < Math.abs(y - Y0 - j * P) ? ['v', i] : ['h', j]; },
  pointer(type, x, y) { if (type === 'up') return; this.cur = this.near(x, y); if (type === 'down') this.toggle(...this.cur); },
  key(code, down) {
    if (!down) return; const [k, i] = this.cur;
    if (code === 'ArrowLeft' || code === 'ArrowRight') this.cur = ['v', k === 'v' ? TQ.clamp(i + (code === 'ArrowRight' ? 1 : -1), 1, NX - 2) : 6];
    if (code === 'ArrowUp' || code === 'ArrowDown') this.cur = ['h', k === 'h' ? TQ.clamp(i + (code === 'ArrowDown' ? 1 : -1), 1, NY - 2) : 4];
    if (code === 'Space' || code === 'Enter') this.toggle(k, i);
  },
  meters() { return [{ l:`Worst power loss (max ${LIMIT}%)`, v:this.worst.toFixed(1) + '%', ok:this.worst <= LIMIT }, { l:'Straps used', v:`${this.v.length + this.h.length} of ${MAX}`, ok:this.v.length + this.h.length <= MAX }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c; d.board(c);
    const ramp = t => { const S = [[41,29,69],[120,40,110],[214,60,80],[255,150,50],[255,240,150]], q = TQ.clamp(t, 0, 1) * 4, i = Math.min(3, q | 0), f = q - i; return `rgb(${S[i].map((a, n) => Math.round(a + (S[i + 1][n] - a) * f))})`; };
    const D = 4, s = P / D;                               // smooth the coarse grid for drawing
    for (let y = 0; y < 9 * D; y++) for (let x = 0; x < 12 * D; x++) {
      const fx = (x + .5) / D, fy = (y + .5) / D, i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, n = j * NX + i, q = this.d;
      c.fillStyle = ramp(((q[n] * (1 - a) + q[n + 1] * a) * (1 - b) + (q[n + NX] * (1 - a) + q[n + NX + 1] * a) * b) / 19);
      c.fillRect(X0 + x * s, Y0 + y * s, s + .6, s + .6);
    }
    for (let i = 1; i < NX - 1; i++) d.line(c, [[X0 + i * P, Y0 + 4], [X0 + i * P, Y0 + 464]], '#ffffff3a', 1.5, [3, 8]);
    for (let j = 1; j < NY - 1; j++) d.line(c, [[X0 + 4, Y0 + j * P], [X0 + 620, Y0 + j * P]], '#ffffff3a', 1.5, [3, 8]);
    const strap = (kind, i, ghost) => { c.globalAlpha = ghost ? .45 : 1;
      for (const o of [-5, 5]) { const col = o < 0 ? k.yellow : '#7fd0ff';
        kind === 'v' ? d.line(c, [[X0 + i * P + o, Y0], [X0 + i * P + o, Y0 + 468]], col, 6) : d.line(c, [[X0, Y0 + i * P + o], [X0 + 624, Y0 + i * P + o]], col, 6); }
      c.globalAlpha = 1; };
    this.v.forEach(i => strap('v', i)); this.h.forEach(i => strap('h', i)); if (!this.won) strap(...this.cur, true);
    HOT.forEach(h => { const x = X0 + h[1] * P, y = Y0 + h[2] * P; d.box(c, x - 38, y - 17, 76, 34, '#1d1433dd', '#fff', 5, 1.5); d.text(c, h[0], x, y + 1, '#fff', 22, 'center', 700); });
    c.strokeStyle = k.yellow; c.lineWidth = 7; c.strokeRect(X0, Y0, 624, 468);
  }
});
}
