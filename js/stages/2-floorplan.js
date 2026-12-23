/* Stage 2: place and rotate four macros on a 24 x 18 grid. */
{
const U = 26, GW = 24, GH = 18, NEED = [215, 200, 176];   // NEED = area the standard cells need
const { x:X0, y:Y0 } = TQ.CORE;
const M = (n, w, h, x, y, side, pad) => ({ n, w, h, x, y, side, pad });               // side: 0 top, 1 right, 2 bottom, 3 left (where the pins are)
const START = [
  () => [M('SRAM 1',7,5,8,1,0,[-1,3]), M('SRAM 2',7,5,3,8,3,[24,3]), M('ROM',5,4,13,12,2,[-1,15])],
  () => [M('SRAM 1',7,5,8,1,0,[24,15]), M('SRAM 2',7,5,3,7,3,[24,3]), M('ROM',5,4,12,8,2,[-1,3]), M('PLL',4,4,9,13,1,[-1,15])],
  () => [M('SRAM 1',7,5,9,2,0,[-1,15]), M('SRAM 2',7,5,1,7,3,[24,15]), M('CPU',5,4,14,8,2,[-1,3]), M('PLL',4,4,7,13,1,[24,3]), M('NPU',5,4,17,1,3,[12,-1])]];
const hit = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const reach = m => [m.y, GW - m.x - m.w, GH - m.y - m.h, m.x][m.side];   // free cells in front of the pins
const fly = m => Math.abs(m.x + m.w / 2 - m.pad[0]) + Math.abs(m.y + m.h / 2 - m.pad[1]);
TQ.floorStart = l => START[l]();
TQ.floorCheck = (ms, lvl = 0) => {
  let overlap = 0, tight = 0;
  ms.forEach((a, i) => ms.slice(i + 1).forEach(b => { if (hit(a, b, 0)) overlap++; else if (hit(a, b, 2)) tight++; }));
  const used = new Uint8Array(GW * GH);                 // macros and their one-cell halo
  ms.forEach(m => { for (let y = Math.max(0, m.y - 1); y < Math.min(GH, m.y + m.h + 1); y++) for (let x = Math.max(0, m.x - 1); x < Math.min(GW, m.x + m.w + 1); x++) used[y * GW + x] = 1; });
  let open = 0;                                         // size of the largest connected open area
  const seen = used.slice();
  for (let s = 0; s < seen.length; s++) if (!seen[s]) { let n = 0; const q = [s]; seen[s] = 1;
    while (q.length) { const c = q.pop(), x = c % GW; n++; for (const [d, ok] of [[-1, x > 0], [1, x < GW - 1], [-GW, 1], [GW, 1]]) { const e = c + d; if (ok && e >= 0 && e < seen.length && !seen[e]) { seen[e] = 1; q.push(e); } } }
    open = Math.max(open, n); }
  return { overlap, tight, pins:ms.filter(m => reach(m) < 4).length, util:Math.round(NEED[lvl] / Math.max(1, open) * 100), wire:Math.round(ms.reduce((a, m) => a + fly(m), 0)), used };
};
const MAXU = 75, WIRE = [20, 26, 32]; let MAXW = 26;
TQ.stages.push({
  time: 130,
  start(g) { this.g = g; this.l = g.lvl; MAXW = WIRE[g.lvl]; this.m = START[g.lvl](); this.sel = 0; this.drag = null; this.last = 0; this.age = 0; this.r = TQ.floorCheck(this.m, this.l); },
  update(dt) { this.age += dt; },
  tools: [
    { label:'Turn (R)', fn() { this.turn(); } },
    { label:'Check (Enter)', fn() { this.check(); } }],
  turn() { const m = this.m[this.sel]; [m.w, m.h] = [m.h, m.w]; m.side = (m.side + 1) % 4; this.put(m, m.x, m.y); this.g.sound('click'); this.g.say(this.problem() || 'Everything is green. Press Check.'); },
  put(m, x, y) { m.x = TQ.clamp(Math.round(x), 0, GW - m.w); m.y = TQ.clamp(Math.round(y), 0, GH - m.h); this.r = TQ.floorCheck(this.m, this.l); },
  problem() { const r = this.r;                          // the first thing that is still wrong, in plain words
    return r.overlap ? 'Two blocks are on top of each other. Move one away.' : r.tight ? 'Two blocks are too close. Leave a road of two squares between them.' :
      r.pins ? 'Some doors (orange) face the wall. Turn that block with R, so its doors face the middle.' :
      r.util > MAXU ? `The free area is ${r.util}% full, which is too much. Push the blocks into the corners and edges.` :
      r.wire > MAXW ? 'A block is far from its yellow pad. Follow its dotted line.' : ''; },
  check() {
    const r = this.r, g = this.g, bad = this.problem();
    if (bad) { g.spend(4); g.sound('bad'); return g.say(bad + ' The check took 4 seconds.', true); }
    TQ.chip.macros = this.m.map(m => [m.x, m.y, m.w, m.h]);
    g.win(1 - (r.util - 68) / 14 - (r.wire - MAXW + 6) / 40, `A clean floorplan. The free area is ${r.util}% full, and wires can reach every block.`);
  },
  key(code, down) {
    if (!down) return; const m = this.m[this.sel];
    if (code === 'KeyR') this.turn(); else if (code === 'Enter') this.check();
    else if (code === 'KeyE' || code === 'Space') this.sel = (this.sel + 1) % this.m.length;
    else if (code === 'KeyQ') this.sel = (this.sel + this.m.length - 1) % this.m.length;
    else if (code.startsWith('Arrow')) this.put(m, m.x + (code === 'ArrowRight') - (code === 'ArrowLeft'), m.y + (code === 'ArrowDown') - (code === 'ArrowUp'));
  },
  pointer(type, x, y, down) {
    const gx = (x - X0) / U, gy = (y - Y0) / U;
    if (type === 'down') {
      for (let i = this.m.length - 1; i >= 0; i--) { const m = this.m[i]; if (gx >= m.x && gx <= m.x + m.w && gy >= m.y && gy <= m.y + m.h) {
        if (this.sel === i && this.age - this.last < .35) { this.last = 0; this.turn(); return; }
        this.sel = i; this.last = this.age; this.drag = [gx - m.x, gy - m.y]; return; } }
    } else if (type === 'move' && this.drag && down) this.put(this.m[this.sel], gx - this.drag[0], gy - this.drag[1]);
    else if (type === 'up') { if (this.drag) { this.g.sound('step'); this.g.say(this.problem() || 'Everything is green. Press Check.'); } this.drag = null; }
  },
  meters() { const r = this.r; return [
    { l:'Blocks on top of each other', v:r.overlap, ok:!r.overlap }, { l:'Roads too narrow', v:r.tight, ok:!r.tight },
    { l:'Doors facing the wall', v:r.pins, ok:!r.pins }, { l:`Filling (max ${MAXU}%)`, v:r.util > 300 ? 'over 300%' : r.util + '%', ok:r.util <= MAXU },
    { l:`Distance to pads (max ${MAXW})`, v:r.wire, ok:r.wire <= MAXW }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c; d.board(c);
    c.fillStyle = '#ffffff0b'; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!this.r.used[y * GW + x]) c.fillRect(X0 + x * U + 3, Y0 + y * U + 3, U - 6, U - 6);
    this.m.forEach((m, i) => {
      const x = X0 + m.x * U, y = Y0 + m.y * U, w = m.w * U, h = m.h * U, sel = i === this.sel;
      const bad = this.m.some(o => o !== m && hit(o, m, 0));
      d.line(c, [[x + w / 2, y + h / 2], [X0 + TQ.clamp(m.pad[0] + .5, -1, 24.8) * U, m.pad[1] < 0 ? 14 : Y0 + m.pad[1] * U]], sel ? k.yellow : '#9a86c4', 2, [7, 7]);
      c.globalAlpha = .2; c.fillStyle = k.lilac; c.fillRect(Math.max(X0, x - U), Math.max(Y0, y - U), Math.min(X0 + 624, x + w + U) - Math.max(X0, x - U), Math.min(Y0 + 468, y + h + U) - Math.max(Y0, y - U)); c.globalAlpha = 1;
      d.box(c, x, y, w, h, bad ? '#8c2f43' : '#5a4391', sel ? k.yellow : k.lilac, 3, sel ? 4 : 2); d.hatch(c, x, y, w, h, bad ? k.red : k.lilac);
      c.fillStyle = reach(m) < 4 ? k.orange : k.green;
      const n = 6; for (let p = 0; p < n; p++) { const t = (p + .5) / n;
        if (m.side === 0) c.fillRect(x + w * t - 5, y, 10, 12); if (m.side === 2) c.fillRect(x + w * t - 5, y + h - 12, 10, 12);
        if (m.side === 1) c.fillRect(x + w - 12, y + h * t - 5, 12, 10); if (m.side === 3) c.fillRect(x, y + h * t - 5, 12, 10); }
      d.text(c, m.n, x + w / 2, y + h / 2, '#fff', 22, 'center', 700);
    });
    this.m.forEach(m => m.pad[1] < 0 ? d.box(c, X0 + m.pad[0] * U - 16, 2, 32, 24, k.yellow, null, 3) : d.box(c, m.pad[0] < 0 ? 6 : 690, Y0 + m.pad[1] * U - 16, 24, 32, k.yellow, null, 3));
  }
});
}
