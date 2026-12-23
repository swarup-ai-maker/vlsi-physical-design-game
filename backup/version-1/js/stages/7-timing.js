/* Stage 7: fix setup and hold violations with ECO moves. All numbers are in picoseconds. */
{
const GATES = { U1:220, U2:260, U3:240, U4:250, U5:200, U6:310, U7:190, U8:30, U9:150, U10:330, U11:230, U12:280, U13:270, U14:240 };
const PATHS = [['U1','U2','U3','U4'], ['U5','U3','U6','U7'], ['U8'], ['U9','U10','U2','U11'], [], ['U12','U13','U14']];
const NOTE = ['Path 1', 'Path 2', 'Path 3', 'Path 4', 'Path 5, flop to flop', 'Path 6'];
const CQ = 85, SETUP = 950, HOLD = 150, BUF = 40, BUDGET = { intern:20, engineer:16, lead:14 };
/* up / lvt: sets of changed gates. bufs: hold buffers per path. */
TQ.sta = (up, lvt, bufs) => {
  const delay = g => GATES[g] * (up.has(g) ? .8 : 1) * (lvt.has(g) ? .78 : 1);
  const arr = PATHS.map((p, i) => CQ + p.reduce((s, g) => s + delay(g), 0) + bufs[i] * BUF);
  return { delay, arr, setup:arr.map(a => SETUP - a), hold:arr.map(a => a - HOLD), power:up.size * 2 + lvt.size * 3 + bufs.reduce((a, b) => a + b, 0) };
};
const S = .53, AX = 36, ROW = 80, TOP = 40, X = t => AX + t * S;
const TOOLS = ['Upsize (1)', 'Low-Vt (2)', 'Hold buffer (3)'];
TQ.stages.push({
  time: 140,
  start(g) { this.g = g; this.up = new Set(); this.lvt = new Set(); this.b = Array(6).fill(0); this.mode = 0; this.cur = [0, 0]; this.budget = BUDGET[g.diff]; this.won = 0; this.age = 0; this.go(); },
  go() { this.r = TQ.sta(this.up, this.lvt, this.b); },
  tools: TOOLS.map((label, i) => ({ label, on() { return this.mode === i; }, fn() { this.set(i); } })),
  set(i) { this.mode = i; this.g.sound('click'); this.g.refresh(); this.g.say(['Upsize: 20% faster for 2 units of power. Tap a gate.', 'Low-Vt: 22% faster for 3 units of leakage power. Tap a gate.', 'Hold buffer: adds 40 ps to a path for 1 unit of power. Tap a path. After four, it goes back to none.'][i]); },
  apply(row, gate) {
    if (this.won) return;
    if (this.mode === 2) { this.b[row] = (this.b[row] + 1) % 5; this.g.say(this.b[row] ? `${NOTE[row]} now has ${this.b[row]} hold buffer${this.b[row] > 1 ? 's' : ''}.` : 'Buffers removed.'); }
    else { const g = PATHS[row][gate]; if (!g) return this.g.say('This path has no gates to speed up. It needs delay instead.', true); const s = this.mode ? this.lvt : this.up, had = s.delete(g); if (!had) s.add(g);
      const n = PATHS.filter(p => p.includes(g)).length; this.g.say(`${g} ${had ? 'is back to normal' : this.mode ? 'is now a low-Vt cell' : 'is now a bigger gate'}.${n > 1 ? ' It is shared, so two paths changed.' : ''}`); }
    this.go(); this.g.sound('click'); const r = this.r;
    if (r.setup.every(s => s >= 0) && r.hold.every(h => h >= 0)) { if (r.power <= this.budget) { this.won = .9; this.g.say('All paths meet setup and hold.'); } else this.g.say(`Timing is met, but power is ${r.power} and the budget is ${this.budget}. Look for gates shared by two paths.`, true); }
  },
  update(dt) { this.age += dt; if (this.won && (this.won -= dt) <= 0) { this.won = 0; const p = this.r.power; this.g.win(1 - Math.max(0, p - 14) * .1, `Timing is closed. Worst setup slack is +${Math.round(Math.min(...this.r.setup))} ps and worst hold slack is +${Math.round(Math.min(...this.r.hold))} ps, for ${p} units of extra power.`); } },
  pointer(type, x, y) {
    if (type === 'up') return; const row = TQ.clamp(Math.floor((y - TOP) / ROW), 0, 5); let t = CQ, gate = 0;
    PATHS[row].forEach((g, i) => { if (x > X(t)) gate = i; t += this.r.delay(g); }); this.cur = [row, gate]; if (type === 'down') this.apply(row, gate);
  },
  key(code, down) { if (!down) return; let [r, g] = this.cur; if (/^Digit[123]$/.test(code)) return this.set(+code[5] - 1);
    if (code === 'ArrowDown') r = Math.min(5, r + 1); if (code === 'ArrowUp') r = Math.max(0, r - 1); if (code === 'ArrowRight') g++; if (code === 'ArrowLeft') g--;
    this.cur = [r, TQ.clamp(g, 0, Math.max(0, PATHS[r].length - 1))]; if (code === 'Space' || code === 'Enter') this.apply(...this.cur); },
  meters() { const r = this.r, f = v => (v >= 0 ? '+' : '') + Math.round(v) + ' ps', s = Math.min(...r.setup), h = Math.min(...r.hold);
    return [{ l:'Worst setup slack', v:f(s), ok:s >= 0 }, { l:'Worst hold slack', v:f(h), ok:h >= 0 }, { l:'Paths failing', v:r.setup.filter((v, i) => v < 0 || r.hold[i] < 0).length, ok:s >= 0 && h >= 0 }, { l:`Extra power (max ${this.budget})`, v:r.power, ok:r.power <= this.budget }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, r = this.r; c.fillStyle = k.core; c.fillRect(0, 0, 720, 540);
    c.fillStyle = '#ff615922'; c.fillRect(X(0), TOP, HOLD * S, 484); c.fillRect(X(SETUP), TOP, 720, 484);
    d.text(c, 'Too early', X(75), 20, '#ffc0bb', 19); d.text(c, 'Data may arrive here', X(550), 20, '#a8f0c6', 19); d.text(c, 'Too late', X(1110), 20, '#ffc0bb', 19);
    const words = [];                                        // text goes on top of the limit lines
    PATHS.forEach((p, i) => {
      const y = TOP + i * ROW, by = y + 28, bad = r.setup[i] < 0 || r.hold[i] < 0, here = this.cur[0] === i;
      if (here) d.box(c, 6, y + 3, 708, ROW - 6, '#ffffff10', null, 6);
      words.push(() => d.text(c, NOTE[i], X(0), y + 15, '#fff', 19, 'left', 700));
      d.text(c, r.setup[i] < 0 ? `setup ${Math.round(r.setup[i])} ps` : r.hold[i] < 0 ? `hold ${Math.round(r.hold[i])} ps` : 'meets timing', 704, y + 15, bad ? '#ffb1ab' : '#a8f0c6', 19, 'right', 700);
      d.box(c, X(0), by, CQ * S - 2, 40, '#4a3780', '#cbbcf0', 4); d.text(c, 'FF', X(CQ / 2), by + 21, '#fff', 19);
      let t = CQ;
      p.forEach((g, n) => { const w = r.delay(g), sel = here && this.cur[1] === n && this.mode < 2, at = t, two = PATHS.filter(q => q.includes(g)).length > 1;
        d.box(c, X(t), by, w * S - 2, 40, two ? '#a3478a' : '#3f78c0', sel ? k.yellow : '#ffffff99', 4, sel ? 5 : 1.5);
        if (w > 60) words.push(() => { d.text(c, g, X(at + w / 2), by + 13, '#fff', 19, 'center', 700); d.text(c, [this.up.has(g) && 'big', this.lvt.has(g) && 'low-Vt'].filter(Boolean).join(' + ') || Math.round(w) + ' ps', X(at + w / 2), by + 30, '#fff', 16); }); t += w; });
      for (let n = 0; n < this.b[i]; n++) { d.box(c, X(t), by, BUF * S - 2, 40, k.orange, '#fff', 4, 1.5); d.text(c, '+', X(t + BUF / 2), by + 21, k.ink, 22, 'center', 800); t += BUF; }
      d.dot(c, X(t), by + 20, 8, bad ? k.red : k.green, '#fff', 2);
    });
    d.line(c, [[X(HOLD), TOP], [X(HOLD), 524]], k.orange, 4); d.line(c, [[X(SETUP), TOP], [X(SETUP), 524]], k.yellow, 4);
    words.forEach(f => f());
  }
});
}
