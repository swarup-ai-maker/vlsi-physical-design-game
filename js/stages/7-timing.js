/* Stage 7: fix setup and hold violations with ECO moves. All numbers are in picoseconds. */
{
const SETS = [
  { gates:{ U1:300, U2:320, U3:310, U4:200, U5:30, U6:280, U7:290 }, paths:[['U1','U2','U3'], ['U5'], ['U4','U6','U7'], []], budget:12 },
  { gates:{ U1:220, U2:260, U3:240, U4:250, U5:200, U6:310, U7:190, U8:30, U9:150, U10:330, U11:230, U12:280, U13:270, U14:240 }, paths:[['U1','U2','U3','U4'], ['U5','U3','U6','U7'], ['U8'], ['U9','U10','U2','U11'], [], ['U12','U13','U14']], budget:17 },
  { gates:{ U1:240, U2:300, U3:250, U4:230, U5:210, U6:280, U7:250, U8:20, U9:190, U10:260, U11:260, U12:250, U13:310, U14:180 }, paths:[['U1','U2','U3','U4'], ['U5','U2','U6','U7'], ['U9','U10','U6','U11'], ['U12','U10','U13','U14'], ['U8'], []], budget:25 }];
let GATES, PATHS, BUD; const NOTE = i => `Path ${i + 1}`;
TQ.staLevel = l => { ({ gates:GATES, paths:PATHS, budget:BUD } = SETS[l]); return SETS[l]; }; TQ.staLevel(1);
const CQ = 85, SETUP = 950, HOLD = 150, BUF = 40;
/* up / lvt: sets of changed gates. bufs: hold buffers per path. */
TQ.sta = (up, lvt, bufs) => {
  const delay = g => GATES[g] * (up.has(g) ? .8 : 1) * (lvt.has(g) ? .78 : 1);
  const arr = PATHS.map((p, i) => CQ + p.reduce((s, g) => s + delay(g), 0) + bufs[i] * BUF);
  return { delay, arr, setup:arr.map(a => SETUP - a), hold:arr.map(a => a - HOLD), power:up.size * 2 + lvt.size * 3 + bufs.reduce((a, b) => a + b, 0) };
};
const S = .53, AX = 36, ROW = 80, TOP = 40, X = t => AX + t * S;
const TOOLS = ['Bigger gate (1)', 'Quick gate, Low-Vt (2)', 'Add delay (3)'];
TQ.stages.push({
  time: 140,
  start(g) { this.g = g; TQ.staLevel(g.lvl); this.up = new Set(); this.lvt = new Set(); this.b = Array(PATHS.length).fill(0); this.mode = 0; this.cur = [0, 0]; this.budget = BUD; this.won = 0; this.age = 0; this.go(); },
  go() { this.r = TQ.sta(this.up, this.lvt, this.b); },
  tools: TOOLS.map((label, i) => ({ label, on() { return this.mode === i; }, fn() { this.set(i); } })),
  set(i) { this.mode = i; this.g.sound('click'); this.g.refresh(); this.g.say(['Bigger gate: 20% faster, costs 2 power. Tap a block in a late row.', 'Quick gate (Low-Vt): 22% faster, costs 3 power. Tap a block in a late row.', 'Add delay: 40 ps more, costs 1 power. Tap a row that comes too early. After 4 it starts again from none.'][i]); },
  apply(row, gate) {
    if (this.won) return;
    if (this.mode === 2) { this.b[row] = (this.b[row] + 1) % 5; this.g.say(this.b[row] ? `${NOTE(row)} now has ${this.b[row]} delay cell${this.b[row] > 1 ? 's' : ''}.` : 'Delay cells removed.'); }
    else { const g = PATHS[row][gate]; if (!g) return this.g.say('This row has no gate. It is too early, so choose Add delay.', true); const s = this.mode ? this.lvt : this.up, had = s.delete(g); if (!had) s.add(g);
      const n = PATHS.filter(p => p.includes(g)).length; this.g.say(`${g} ${had ? 'is normal again' : this.mode ? 'is now a quick gate' : 'is now bigger'}.${n > 1 ? ' Two rows became faster, because they share it!' : ''}`); }
    this.go(); this.g.sound('click'); const r = this.r;
    if (r.setup.every(s => s >= 0) && r.hold.every(h => h >= 0)) { if (r.power <= this.budget) { this.won = .9; this.g.say('All rows are in time!'); } else this.g.say(`Time is fine, but you used ${r.power} power. The limit is ${this.budget}. Undo some, and use the pink shared blocks.`, true); }
  },
  update(dt) { this.age += dt; if (this.won && (this.won -= dt) <= 0) { this.won = 0; const p = this.r.power; this.g.win(1 - Math.max(0, p - this.budget + 4) * .1, `Every path is in time. Worst setup slack is +${Math.round(Math.min(...this.r.setup))} ps, worst hold slack is +${Math.round(Math.min(...this.r.hold))} ps, and you used ${p} power.`); } },
  pointer(type, x, y) {
    if (type === 'up') return; const row = TQ.clamp(Math.floor((y - TOP) / ROW), 0, PATHS.length - 1); let t = CQ, gate = 0;
    PATHS[row].forEach((g, i) => { if (x > X(t)) gate = i; t += this.r.delay(g); }); this.cur = [row, gate]; if (type === 'down') this.apply(row, gate);
  },
  key(code, down) { if (!down) return; let [r, g] = this.cur; if (/^Digit[123]$/.test(code)) return this.set(+code[5] - 1);
    if (code === 'ArrowDown') r = Math.min(PATHS.length - 1, r + 1); if (code === 'ArrowUp') r = Math.max(0, r - 1); if (code === 'ArrowRight') g++; if (code === 'ArrowLeft') g--;
    this.cur = [r, TQ.clamp(g, 0, Math.max(0, PATHS[r].length - 1))]; if (code === 'Space' || code === 'Enter') this.apply(...this.cur); },
  meters() { const r = this.r, f = v => (v >= 0 ? '+' : '') + Math.round(v) + ' ps', s = Math.min(...r.setup), h = Math.min(...r.hold);
    return [{ l:'Worst setup slack', v:f(s), ok:s >= 0 }, { l:'Worst hold slack', v:f(h), ok:h >= 0 }, { l:'Rows with a problem', v:r.setup.filter((v, i) => v < 0 || r.hold[i] < 0).length, ok:s >= 0 && h >= 0 }, { l:`Power used (max ${this.budget})`, v:r.power, ok:r.power <= this.budget }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, r = this.r; d.floor(c);
    c.fillStyle = '#ff615922'; c.fillRect(X(0), TOP, HOLD * S, 484); c.fillRect(X(SETUP), TOP, 720, 484);
    d.text(c, 'Too early', X(75), 20, '#ffc0bb', 19); d.text(c, 'Data may arrive here', X(550), 20, '#a8f0c6', 19); d.text(c, 'Too late', X(1110), 20, '#ffc0bb', 19);
    const words = [];                                        // text goes on top of the limit lines
    PATHS.forEach((p, i) => {
      const y = TOP + i * ROW, by = y + 28, bad = r.setup[i] < 0 || r.hold[i] < 0, here = this.cur[0] === i;
      if (here) d.box(c, 6, y + 3, 708, ROW - 6, '#ffffff10', null, 6);
      words.push(() => d.text(c, NOTE(i), X(0), y + 15, '#fff', 19, 'left', 700));
      d.text(c, r.setup[i] < 0 ? `${Math.ceil(-r.setup[i])} ps late` : r.hold[i] < 0 ? `${Math.ceil(-r.hold[i])} ps early` : 'in time', 704, y + 15, bad ? '#ffb1ab' : '#a8f0c6', 19, 'right', 700);
      d.box(c, X(0), by, CQ * S - 2, 40, '#4a3780', '#cbbcf0', 4); d.text(c, 'FF', X(CQ / 2), by + 21, '#fff', 19);
      let t = CQ;
      p.forEach((g, n) => { const w = r.delay(g), sel = here && this.cur[1] === n && this.mode < 2, at = t, two = PATHS.filter(q => q.includes(g)).length > 1;
        d.box(c, X(t), by, w * S - 2, 40, two ? '#a3478a' : '#3f78c0', sel ? k.yellow : '#ffffff99', 4, sel ? 5 : 1.5);
        if (w > 60) words.push(() => { d.text(c, g, X(at + w / 2), by + 13, '#fff', 19, 'center', 700); d.text(c, [this.up.has(g) && 'bigger', this.lvt.has(g) && 'quick'].filter(Boolean).join(' + ') || Math.round(w) + ' ps', X(at + w / 2), by + 30, '#fff', 16); }); t += w; });
      for (let n = 0; n < this.b[i]; n++) { d.box(c, X(t), by, BUF * S - 2, 40, k.orange, '#fff', 4, 1.5); d.text(c, '+', X(t + BUF / 2), by + 21, k.ink, 22, 'center', 800); t += BUF; }
      d.dot(c, X(t), by + 20, 8, bad ? k.red : k.green, '#fff', 2);
    });
    d.line(c, [[X(HOLD), TOP], [X(HOLD), 524]], k.orange, 4); d.line(c, [[X(SETUP), TOP], [X(SETUP), 524]], k.yellow, 4);
    words.forEach(f => f());
  }
});
}
