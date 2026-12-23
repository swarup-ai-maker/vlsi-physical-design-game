/* Stage 8: the finished layout scrolls past. Flag each DRC or LVS error before it leaves the screen. */
{
const TW = 240, TH = 180, WY = [34, 90, 146], W = 20;
const KIND = {
  spacing:['Too close', 'Too close (spacing error): these two wires may join.'],
  open:['Broken', 'Broken wire (open): the signal cannot pass.'],
  short:['Joined', 'Joined by mistake (short): two different wires touch.'],
  width:['Too thin', 'Too thin (width error): this wire may break.'],
  via:['Bad cover', 'Bad cover (enclosure error): metal must cover the whole via.'],
  novia:['No via', 'Missing via: red and blue should join here, but nothing connects them.']};
const USE = [['spacing','open','short'], ['spacing','open','short','width','via'], Object.keys(KIND)];
const PLANS = [[1,1,0,1,1,1,1,0,1,1], [1,1,1,0,1,2,1,1,0,2,1,2], [1,1,2,1,1,2,1,0,2,1,2,2]];      // mistakes in each row of tiles
TQ.stages.push({
  start(g) {
    this.g = g; this.age = 0; this.keys = {}; this.cross = [360, 270]; this.found = 0; this.miss = 0; this.wrong = 0; this.combo = 0; this.marks = [];
    const PLAN = PLANS[g.lvl], total = PLAN.reduce((a, b) => a + b, 0), names = USE[g.lvl]; let bag = [];
    while (bag.length < total) bag.push(...TQ.shuffle(names));
    this.total = total; this.tiles = [];
    PLAN.forEach((n, r) => { const cols = TQ.shuffle([0, 1, 2]); cols.forEach((q, i) => this.tiles.push({ q, y:-TH * (r + 1) + 60, kind:i < n ? bag.pop() : null, via:Math.random() < .6, vx:40 + Math.random() * 40, wire:(Math.random() * 3) | 0, x:120 + Math.random() * 60, top:Math.random() < .5 })); });
  },
  progress() { return 1 - (this.found + this.miss) / this.total; }, progressText() { return `Drawing left to check: ${Math.round(this.progress() * 100)}%`; },
  spot(t) { const w = /via/.test(t.kind) ? [t.vx, WY[t.wire]] : t.kind === 'spacing' || t.kind === 'short' ? [t.x, t.top ? 62 : 118] : [t.x, 90]; return [t.q * TW + w[0], t.y + w[1]]; },
  update(dt) {
    this.age += dt; const v = (52 + Math.min(34, this.age * .9)) * this.g.speed, k = this.keys, s = dt * 430;
    this.cross[0] = TQ.clamp(this.cross[0] + ((k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0)) * s, 0, 720); this.cross[1] = TQ.clamp(this.cross[1] + ((k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0)) * s, 0, 540);
    for (const t of this.tiles) { t.y += v * dt; if (t.kind && !t.hit && !t.lost && this.spot(t)[1] > 545) { t.lost = true; this.miss++; this.combo = 0; if (this.g.mistake(`You missed one. ${KIND[t.kind][1]}`)) return; } }
    this.marks = this.marks.filter(m => (m.t += dt) < .5);
    if (this.found + this.miss === this.total) this.g.win(1 - this.miss * .25 - this.wrong * .06, `You found ${this.found} of ${this.total} mistakes, with ${this.wrong} wrong tap${this.wrong === 1 ? '' : 's'}.`);
  },
  flag(x, y) {
    this.cross = [x, y]; let hit, near = 52;
    for (const t of this.tiles) if (t.kind && !t.hit && !t.lost) { const p = this.spot(t), q = Math.hypot(p[0] - x, p[1] - y); if (q < near) { near = q; hit = t; } }
    if (hit) { hit.hit = true; this.found++; this.combo++; this.g.points(20 + Math.min(4, this.combo) * 5, x, y); this.g.sound('good'); this.g.say(KIND[hit.kind][1]); }
    else { this.combo = 0; this.wrong++; this.marks.push({ x, y, t:0 }); this.g.points(-10);
      if (this.wrong % 5 === 0) this.g.mistake('Five wrong taps.'); else { this.g.sound('bad'); this.g.say('That place is fine. Look for broken, joined or very close wires.', true); } }
  },
  pointer(type, x, y) { if (type === 'down') this.flag(x, y); else if (type === 'move') this.cross = [x, y]; },
  key(code, down, repeat) { this.keys[code] = down; if (down && !repeat && (code === 'Space' || code === 'Enter')) this.flag(...this.cross); },
  meters() { return [{ l:'Mistakes found', v:this.found }, { l:'Missed', v:this.miss, ok:!this.miss }, { l:'Wrong taps', v:this.wrong, ok:!this.wrong }, { l:'In a row', v:this.combo }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, B = '#4d9cf0'; d.floor(c);
    for (const t of this.tiles) {
      if (t.y > 540 || t.y < -TH) continue; const x = t.q * TW, y = t.y, f = t.kind;
      c.save(); c.beginPath(); c.rect(x - 1.5, y, TW + 3, TH + 1); c.clip();
      WY.forEach((w, i) => { c.fillStyle = B; const n = i === 1;
        if (n && f === 'open') { c.fillRect(x, y + w - 10, t.x - 14, W); c.fillRect(x + t.x + 14, y + w - 10, TW, W); }
        else if (n && f === 'width') { c.fillRect(x, y + w - 10, t.x - 24, W); c.fillRect(x + t.x + 24, y + w - 10, TW, W); c.fillRect(x + t.x - 26, y + w - 2.5, 52, 5); }
        else c.fillRect(x - 2, y + w - 10, TW + 4, W); });
      c.fillStyle = B; const up = t.top;
      if (f === 'spacing') c.fillRect(x + t.x - 28, y + (up ? 49 : 98), 56, 32);          // leaves a 5 px gap
      else if (f === 'short') c.fillRect(x + t.x - 12, y + (up ? 40 : 96), 24, 44);
      else if (!f) c.fillRect(x + t.x - 26, y + (up ? 71 : 98), 52, 11);                 // a legal jog: the gap is still wide
      if (t.via || /via/.test(f)) { const p = y + WY[t.wire]; c.fillStyle = '#e4554e'; c.fillRect(x + t.vx - 9, p - (f === 'via' ? 22 : 9), 18, f === 'via' ? 55 : 42); d.box(c, x + t.vx - 11, p + 16, 22, 18, k.lilac, null, 2); const oy = f === 'via' ? -13 : 0, vy = y + WY[t.wire] + oy; if (f !== 'novia') d.box(c, x + t.vx - 7, vy - 7, 14, 14, '#fff', k.ink, 1, 2); }
      c.restore();
      if (t.hit) { const p = this.spot(t); d.dot(c, ...p, 40, '#17704a55', k.green, 5); const w = 150; d.box(c, TQ.clamp(p[0] - w / 2, 4, 716 - w), p[1] - 72, w, 30, k.green, null, 5); d.text(c, KIND[f][0], TQ.clamp(p[0], 4 + w / 2, 716 - w / 2), p[1] - 56, k.ink, 20, 'center', 700); }
    }
    this.marks.forEach(m => { d.line(c, [[m.x - 16, m.y - 16], [m.x + 16, m.y + 16]], k.red, 6); d.line(c, [[m.x + 16, m.y - 16], [m.x - 16, m.y + 16]], k.red, 6); });
    c.fillStyle = '#ff615933'; c.fillRect(0, 500, 720, 40); d.line(c, [[0, 500], [720, 500]], k.red, 3, [12, 8]);
    const [x, y] = this.cross; d.dot(c, x, y, 30, null, '#fff', 3); for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) d.line(c, [[x + a * 20, y + b * 20], [x + a * 42, y + b * 42]], '#fff', 3);
  }
});
}
