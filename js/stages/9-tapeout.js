/* Stage 9: the signoff review. Decide on each report while the time per report shrinks. */
{
let COUNT = 8;
TQ.stages.push({
  start(g) { this.g = g; COUNT = [8, 10, 12][g.lvl]; const part = ok => { const a = TQ.shuffle(TQ.cards.filter(c => c.ok === ok && c.lv <= g.lvl)).sort((x, y) => (y.lv === g.lvl) - (x.lv === g.lvl)); return a; };
    const good = part(true).slice(0, [3, 4, 5][g.lvl]), bad = part(false).slice(0, COUNT - good.length);     // new kinds of report come first
    this.deck = TQ.shuffle([...good, ...bad]); this.n = 0; this.right = 0; this.shown = 0; this.call = null; this.wait = 0; this.age = 0; this.drag = null; this.dx = 0; this.deal(); },
  deal() { this.call = null; this.dx = 0; this.shown = 0; this.max = this.left = (17 - this.n * .6) * this.g.ease; },
  progress() { return 1 - this.n / COUNT; }, progressText() { return `Report ${Math.min(COUNT, this.n + 1)} of ${COUNT}`; },
  tools: [{ label:'← Send back', fn() { this.judge(false); } }, { label:'Sign off →', fn() { this.judge(true); } }],
  judge(ok) {
    if (this.call) return; const c = this.deck[this.n], right = ok === c.ok; this.call = { ok, right }; this.wait = right ? 1.7 : 3.6; this.drag = null;
    if (right) { this.right++; this.g.points(40, 360, 130); this.g.sound('good'); this.g.say(c.w); }
    else this.g.mistake(ok === null ? 'Too slow. ' + c.w : c.w);
  },
  update(dt) {
    this.age += dt; this.shown = Math.min(1, this.shown + dt * 4);
    if (this.call) { const to = this.call.ok ? 1 : -1; if (this.wait < .5) this.dx += to * dt * 1700; if ((this.wait -= dt) <= 0) { this.n++; if (this.n >= COUNT) return this.g.win(this.right / COUNT * 1.6 - .6, `${this.right} of your ${COUNT} choices were right. The GDSII file is on its way to the factory.`); this.deal(); } }
    else if ((this.left -= dt) <= 0) this.judge(null);
  },
  key(code, down, repeat) { if (!down || repeat) return; if (code === 'ArrowRight') this.judge(true); if (code === 'ArrowLeft') this.judge(false); },
  pointer(type, x, y, down) {
    if (this.call) return;
    if (type === 'down') this.drag = x; else if (type === 'move' && this.drag !== null && down) this.dx = x - this.drag;
    else if (type === 'up' && this.drag !== null) { const m = this.dx, at = this.drag; this.drag = null; this.dx = 0; if (Math.abs(m) > 90) this.judge(m > 0); else if (Math.abs(m) < 12 && (at < 130 || at > 590)) this.judge(at > 590); }
  },
  meters() { return [{ l:'Reports left', v:COUNT - this.n }, { l:'Right choices', v:this.right }, { l:'Wrong choices', v:this.n + (this.call ? 1 : 0) - this.right, ok:this.n + (this.call ? 1 : 0) === this.right }]; },
  draw(c) {
    const d = TQ.d, k = TQ.c, q = this.deck[Math.min(this.n, COUNT - 1)]; d.floor(c);
    d.box(c, -10, 40, 128, 400, '#7d2632', null, 10); d.box(c, 602, 40, 128, 400, '#1f6b4a', null, 10);
    d.text(c, '←', 56, 200, '#fff', 60); d.text(c, 'Send', 56, 254, '#fff', 23, 'center', 700); d.text(c, 'back', 56, 280, '#fff', 23, 'center', 700);
    d.text(c, '→', 664, 200, '#fff', 60); d.text(c, 'Sign', 664, 254, '#fff', 23, 'center', 700); d.text(c, 'off', 664, 280, '#fff', 23, 'center', 700);
    c.fillStyle = '#3d2d63'; c.fillRect(0, 440, 720, 100);
    for (let i = 0; i < COUNT; i++) d.box(c, 360 - COUNT * 18.5 + i * 37, 505, 31, 14, i < this.n ? k.yellow : '#1d1433', null, 4);
    c.save(); c.translate(360 + this.dx, 240 + (1 - this.shown) * -330); c.rotate(this.dx / 2600);
    d.box(c, -206, -172, 420, 350, '#120b2266', null, 8); d.box(c, -212, -180, 424, 350, k.cream, null, 8);
    d.box(c, -212, -180, 424, 62, k.yellow, null, 8); d.text(c, q.t, 0, -148, k.ink, 30, 'center', 800);
    q.l.forEach((s, i) => d.text(c, s, 0, -72 + i * 54, k.ink, 26, 'center', 600));
    if (!this.call) { const f = this.left / this.max; d.box(c, -180, 132, 360, 16, '#d8c99a', null, 8); d.box(c, -180, 132, Math.max(8, 360 * f), 16, f < .3 ? '#c9252f' : k.ink, null, 8); }
    else { c.rotate(-.12); const col = this.call.right ? '#17704a' : '#c9252f'; d.box(c, -165, 62, 330, 66, k.cream, col, 8, 6); d.text(c, this.call.right ? 'Right!' : 'Wrong', 0, 97, col, 38, 'center', 800); }
    c.restore();
  }
});
}
