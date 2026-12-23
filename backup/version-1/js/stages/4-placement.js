/* Stage 4: swap standard cells to shorten the wiring (HPWL). */
{
const COLS = 8, ROWS = 5, CW = 78, RH = 93.6;
const { x:X0, y:Y0 } = TQ.CORE;
const CELL = [['DFF','A'],['INV','A'],['NAND','A'],['XOR','A'],['MUX','B'],['DFF','B'],['BUF','B'],['NOR','B'],['AOI','C'],['DFF','C'],['OAI','C'],['INV','C']];
const PADS = [[-.55, .5], [-.55, 3.5], [7.55, 2], [3.5, 4.75]];                   // fixed pins, in slot units
/* nets: list of cells, then pads as 100 + index. w = weight. */
const NETS = [[[0,100]],[[4,101]],[[11,102]],[[6,103]],[[0,1]],[[1,2]],[[0,2]],[[2,3]],[[4,5]],[[5,6]],[[6,7]],[[4,7]],[[8,9]],[[9,10]],[[10,11]],[[8,11]],[[7,9]],[[3,8],3]];
const START = [30, 7, 24, 38, 14, 3, 0, 23, 33, 17, 28, 10];                        // a deliberately bad placement
const at = s => [s % COLS, (s / COLS) | 0];
TQ.hpwl = pos => NETS.reduce((sum, [pins, w = 1]) => { const p = pins.map(i => i >= 100 ? PADS[i - 100] : at(pos[i])), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  return sum + w * ((Math.max(...xs) - Math.min(...xs)) * CW + (Math.max(...ys) - Math.min(...ys)) * RH) / 10; }, 0);
/* A known good placement. A hint moves one cell to its place in it. Hints first used the best single swap,
   but that got stuck at 344 units, far above the target, so following every hint could not win. */
const GOOD = [8, 9, 10, 18, 26, 34, 35, 27, 19, 20, 21, 22];
TQ.nextHint = pos => { const base = TQ.hpwl(pos); let best = [-1e9];
  GOOD.forEach((s, i) => { if (pos[i] === s) return; const p = pos.slice(), j = p.indexOf(s); if (j >= 0) p[j] = p[i]; p[i] = s; const g = base - TQ.hpwl(p); if (g > best[0]) best = [g, i, s]; });
  return best; };
const TARGET = { intern:330, engineer:285, lead:260 };
const xy = s => { const [q, r] = at(s); return [X0 + (q + .5) * CW, Y0 + (r + .5) * RH]; };
TQ.stages.push({
  time: 140,
  start(g) { this.g = g; this.pos = START.slice(); this.cur = 0; this.pick = -1; this.drag = null; this.hint = null; this.len = TQ.hpwl(this.pos); this.first = this.len; this.target = TARGET[g.diff]; this.moves = 0; this.won = 0; this.age = 0; this.hints = 0; },
  update(dt) { this.age += dt; if (this.won && (this.won -= dt) <= 0) { this.won = 0; this.g.win(1 - this.hints * .12, `Wire length fell from ${Math.round(this.first)} to ${Math.round(this.len)} units in ${this.moves} moves, and every cell sits in a legal row position.`); } },
  tools: [{ label:'Hint, 30 points (H)', fn() { this.help(); } }],
  help() { if (this.won) return; const b = TQ.nextHint(this.pos); if (b.length < 2) return; this.hint = b; this.hints++; this.g.points(-30); this.g.say(`Move the flashing ${CELL[b[1]][0]} to the flashing spot.`); },
  move(i, s) {
    if (this.won || this.pos[i] === s) return; const j = this.pos.indexOf(s), was = this.len;
    if (j >= 0) this.pos[j] = this.pos[i]; this.pos[i] = s; this.len = TQ.hpwl(this.pos); this.moves++; this.hint = null;
    const gain = Math.round(was - this.len); this.g.sound(gain > 0 ? 'good' : 'step');
    this.g.say(gain > 0 ? `Shorter by ${gain}.` : gain < 0 ? `Longer by ${-gain}. Keep connected cells together.` : 'No change in wire length.');
    if (this.len <= this.target) { this.won = .8; this.g.say('Target reached. Placement is legal and short.'); }
  },
  slot(x, y) { return TQ.clamp(Math.floor((y - Y0) / RH), 0, ROWS - 1) * COLS + TQ.clamp(Math.floor((x - X0) / CW), 0, COLS - 1); },
  pointer(type, x, y, down) {
    if (this.won) return; const s = this.slot(x, y), i = this.pos.indexOf(s);
    if (type === 'down') { if (this.pick >= 0) { this.move(this.pick, s); this.pick = -1; } else if (i >= 0) this.drag = { i, x, y, s }; }
    else if (type === 'move' && this.drag && down) { this.drag.x = x; this.drag.y = y; }
    else if (type === 'up' && this.drag) { const g = this.drag; this.drag = null; if (g.s === s) this.pick = g.i; else this.move(g.i, s); }   // a tap picks up, a drag moves
    this.cur = s;
  },
  key(code, down) {
    if (!down) return; const [q, r] = at(this.cur);
    const nq = TQ.clamp(q + (code === 'ArrowRight') - (code === 'ArrowLeft'), 0, COLS - 1), nr = TQ.clamp(r + (code === 'ArrowDown') - (code === 'ArrowUp'), 0, ROWS - 1);
    this.cur = nr * COLS + nq; if (code === 'KeyH') this.help();
    if (code === 'Space' || code === 'Enter') { if (this.pick >= 0) { this.move(this.pick, this.cur); this.pick = -1; } else this.pick = this.pos.indexOf(this.cur); }
  },
  meters() { return [{ l:`Wire length (max ${this.target})`, v:Math.round(this.len), ok:this.len <= this.target }, { l:'At the start', v:Math.round(this.first) }, { l:'Moves', v:this.moves }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c; d.board(c);
    for (let r = 0; r < ROWS; r++) { c.fillStyle = r % 2 ? '#33245a' : '#2d2050'; c.fillRect(X0 + 2, Y0 + r * RH + 6, 620, RH - 12); c.fillStyle = '#f8bd1366'; c.fillRect(X0 + 2, Y0 + r * RH + 4, 620, 3); c.fillStyle = '#7fd0ff66'; c.fillRect(X0 + 2, Y0 + (r + 1) * RH - 7, 620, 3); }
    const g = this.drag, where = i => g && g.i === i ? [g.x, g.y] : xy(this.pos[i]);
    const pad = i => [i === 3 ? X0 + 4 * CW : i === 2 ? 700 : 20, i === 3 ? 522 : Y0 + (PADS[i][1] + .5) * RH];
    PADS.forEach((_, i) => { const p = pad(i); d.box(c, p[0] - 16, p[1] - 16, 32, 32, k.yellow, null, 3); });
    NETS.forEach(([pins, w]) => { const p = pins.map(i => i >= 100 ? pad(i - 100) : where(i)); d.line(c, p, w ? k.red : '#cbbcf0', w ? 6 : 2.5); });
    const blink = Math.sin(this.age * 9) > 0;
    if (this.hint && blink) { const [x, y] = xy(this.hint[2]); d.box(c, x - 36, y - 38, 72, 76, null, k.green, 6, 5); }
    { const [x, y] = xy(this.cur); d.box(c, x - 37, y - 41, 74, 82, null, '#ffffff66', 6, 2); }
    CELL.forEach(([n, m], i) => { if (g && g.i === i) return; this.cell(c, i, ...where(i), n, m, this.hint && this.hint[1] === i && blink); });
    if (g) this.cell(c, g.i, g.x, g.y, ...CELL[g.i], true);
  },
  cell(c, i, x, y, n, m, hot) {
    const col = { A:'#8d6be0', B:'#3f86c9', C:'#c25f97' }[m], on = hot || this.pick === i;
    TQ.d.box(c, x - 32, y - 29, 64, 58, col, on ? TQ.c.yellow : '#ffffff88', 4, on ? 5 : 2);
    TQ.d.text(c, n, x, y - 5, '#fff', 20, 'center', 700); TQ.d.text(c, m, x, y + 17, '#ffffffcc', 16);
  }
});
}
