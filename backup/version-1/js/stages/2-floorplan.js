/* Stage 2: place and rotate four macros on a 24 x 18 grid. */
{
const U = 26, GW = 24, GH = 18, CELLS = 200;           // CELLS = area the standard cells need
const { x:X0, y:Y0 } = TQ.CORE;
const START = () => [                                   // side: 0 top, 1 right, 2 bottom, 3 left (where the pins are)
  { n:'SRAM 0', w:7, h:5, x:8,  y:1,  side:0, pad:[-1, 3] },
  { n:'SRAM 1', w:7, h:5, x:3,  y:7,  side:3, pad:[24, 3] },
  { n:'ROM',    w:5, h:4, x:12, y:8,  side:2, pad:[-1, 15] },
  { n:'PLL',    w:4, h:4, x:9,  y:13, side:1, pad:[24, 15] }];
const hit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const reach = m => [m.y, GW - m.x - m.w, GH - m.y - m.h, m.x][m.side];   // free cells in front of the pins
const fly = m => Math.abs(m.x + m.w / 2 - m.pad[0]) + Math.abs(m.y + m.h / 2 - m.pad[1]);
TQ.floorCheck = ms => {
  let overlap = 0, tight = 0;
  ms.forEach((a, i) => ms.slice(i + 1).forEach(b => { if (hit(a, b, 0)) overlap++; else if (hit(a, b, 2)) tight++; }));
  const used = new Uint8Array(GW * GH);                 // macros and their one-cell halo
  ms.forEach(m => { for (let y = Math.max(0, m.y - 1); y < Math.min(GH, m.y + m.h + 1); y++) for (let x = Math.max(0, m.x - 1); x < Math.min(GW, m.x + m.w + 1); x++) used[y * GW + x] = 1; });
  let open = 0;                                         // size of the largest connected open area
  const seen = used.slice();
  for (let s = 0; s < seen.length; s++) if (!seen[s]) { let n = 0; const q = [s]; seen[s] = 1;
    while (q.length) { const c = q.pop(), x = c % GW; n++; for (const [d, ok] of [[-1, x > 0], [1, x < GW - 1], [-GW, 1], [GW, 1]]) { const e = c + d; if (ok && e >= 0 && e < seen.length && !seen[e]) { seen[e] = 1; q.push(e); } } }
    open = Math.max(open, n); }
  return { overlap, tight, pins:ms.filter(m => reach(m) < 4).length, util:Math.round(CELLS / Math.max(1, open) * 100), wire:Math.round(ms.reduce((a, m) => a + fly(m), 0)), used };
};
const MAXU = 75, MAXW = 26;
TQ.stages.push({
  time: 130,
  start(g) { this.g = g; this.m = START(); this.sel = 0; this.drag = null; this.last = 0; this.age = 0; this.r = TQ.floorCheck(this.m); },
  update(dt) { this.age += dt; },
  tools: [
    { label:'Rotate (R)', fn() { this.turn(); } },
    { label:'Run checks (Enter)', fn() { this.check(); } }],
  turn() { const m = this.m[this.sel]; [m.w, m.h] = [m.h, m.w]; m.side = (m.side + 1) % 4; this.put(m, m.x, m.y); this.g.sound('click'); },
  put(m, x, y) { m.x = TQ.clamp(Math.round(x), 0, GW - m.w); m.y = TQ.clamp(Math.round(y), 0, GH - m.h); this.r = TQ.floorCheck(this.m); },
  check() {
    const r = this.r, g = this.g;
    const bad = r.overlap ? 'Two macros overlap. They cannot share the same silicon.' : r.tight ? 'Leave at least two cells between macros, so wires can pass through the channel.' :
      r.pins ? 'Some pins (the orange edge) face the chip boundary. Rotate that macro so they face the open core.' :
      r.util > MAXU ? `Utilisation is ${r.util}%. Push the macros into the corners to free one large area.` :
      r.wire > MAXW ? 'The macros are far from their pads. Follow the dotted lines.' : '';
    if (bad) { g.spend(4); g.sound('bad'); return g.say(bad + ' That check run cost 4 seconds.', true); }
    TQ.chip.macros = this.m.map(m => [m.x, m.y, m.w, m.h]);
    g.win(1 - (r.util - 68) / 14 - (r.wire - 20) / 40, `The floorplan is clean: ${r.util}% utilisation, and every macro pin can be reached.`);
  },
  key(code, down) {
    if (!down) return; const m = this.m[this.sel];
    if (code === 'KeyR') this.turn(); else if (code === 'Enter') this.check();
    else if (code === 'KeyE' || code === 'Space') this.sel = (this.sel + 1) % 4;
    else if (code === 'KeyQ') this.sel = (this.sel + 3) % 4;
    else if (code.startsWith('Arrow')) this.put(m, m.x + (code === 'ArrowRight') - (code === 'ArrowLeft'), m.y + (code === 'ArrowDown') - (code === 'ArrowUp'));
  },
  pointer(type, x, y, down) {
    const gx = (x - X0) / U, gy = (y - Y0) / U;
    if (type === 'down') {
      for (let i = 3; i >= 0; i--) { const m = this.m[i]; if (gx >= m.x && gx <= m.x + m.w && gy >= m.y && gy <= m.y + m.h) {
        if (this.sel === i && this.age - this.last < .35) { this.last = 0; this.turn(); return; }
        this.sel = i; this.last = this.age; this.drag = [gx - m.x, gy - m.y]; return; } }
    } else if (type === 'move' && this.drag && down) this.put(this.m[this.sel], gx - this.drag[0], gy - this.drag[1]);
    else if (type === 'up') { if (this.drag) this.g.sound('step'); this.drag = null; }
  },
  meters() { const r = this.r; return [
    { l:'Overlaps', v:r.overlap, ok:!r.overlap }, { l:'Narrow channels', v:r.tight, ok:!r.tight },
    { l:'Macros with blocked pins', v:r.pins, ok:!r.pins }, { l:`Utilisation (max ${MAXU}%)`, v:r.util > 300 ? 'over 300%' : r.util + '%', ok:r.util <= MAXU },
    { l:`Wire to pads (max ${MAXW})`, v:r.wire, ok:r.wire <= MAXW }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c; d.board(c);
    c.fillStyle = '#ffffff0b'; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!this.r.used[y * GW + x]) c.fillRect(X0 + x * U + 3, Y0 + y * U + 3, U - 6, U - 6);
    this.m.forEach((m, i) => {
      const x = X0 + m.x * U, y = Y0 + m.y * U, w = m.w * U, h = m.h * U, sel = i === this.sel;
      const bad = this.m.some(o => o !== m && hit(o, m, 0));
      d.line(c, [[x + w / 2, y + h / 2], [X0 + TQ.clamp(m.pad[0] + .5, -1, 24.8) * U, Y0 + m.pad[1] * U]], sel ? k.yellow : '#9a86c4', 2, [7, 7]);
      c.globalAlpha = .2; c.fillStyle = k.lilac; c.fillRect(Math.max(X0, x - U), Math.max(Y0, y - U), Math.min(X0 + 624, x + w + U) - Math.max(X0, x - U), Math.min(Y0 + 468, y + h + U) - Math.max(Y0, y - U)); c.globalAlpha = 1;
      d.box(c, x, y, w, h, bad ? '#8c2f43' : '#5a4391', sel ? k.yellow : k.lilac, 3, sel ? 4 : 2); d.hatch(c, x, y, w, h, bad ? k.red : k.lilac);
      c.fillStyle = reach(m) < 4 ? k.orange : k.green;
      const n = 6; for (let p = 0; p < n; p++) { const t = (p + .5) / n;
        if (m.side === 0) c.fillRect(x + w * t - 5, y, 10, 12); if (m.side === 2) c.fillRect(x + w * t - 5, y + h - 12, 10, 12);
        if (m.side === 1) c.fillRect(x + w - 12, y + h * t - 5, 12, 10); if (m.side === 3) c.fillRect(x, y + h * t - 5, 12, 10); }
      d.text(c, m.n, x + w / 2, y + h / 2, '#fff', 22, 'center', 700);
    });
    this.m.forEach(m => d.box(c, m.pad[0] < 0 ? 6 : 690, Y0 + m.pad[1] * U - 16, 24, 32, k.yellow, null, 3));
  }
});
}
