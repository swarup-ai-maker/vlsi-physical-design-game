/* Chip school: five small experiments for a player who has never seen a circuit. */
{
const TEXT = [
  'This is a transistor, a tiny switch. Tap the button to send it a signal. Turn on the lamp!',
  'This is an AND gate, made from a few switches. The lamp is on only when BOTH inputs are 1. Try it.',
  'This is a flip-flop, a tiny memory. Tap Data to make it 1. Then tap Clock to save it.',
  'Two signals start together. One wire is short, one is long. Which one arrives first? Tap your answer.',
  'Now build a chip, from the bottom to the top: silicon first, then gates, then metal wires. Tap in the right order.'];
const GOOD = ['Yes! Signal on, electricity flows. Billions of these switches make a chip.', 'Right! Gates like this make every decision inside a computer.', 'Saved! The flop keeps this 1 until the next clock tick.', 'Correct! A longer wire means more delay. That is why we place friends close together.', 'Well done! Silicon, gates, metal. This is how every chip is built.'];
TQ.stages.unshift({
  time: 0,
  start(g) { this.g = g; this.n = 0; this.age = 0; this.wait = 0; this.open(); },
  open() { this.a = 0; this.b = 0; this.q = 0; this.built = 0; this.race = -1; this.g.say(TEXT[this.n]); },
  progress() { return 1 - this.n / 5; }, progressText() { return `Experiment ${Math.min(5, this.n + 1)} of 5`; },
  spots() { return [[['Signal', 180, 400]], [['Input A', 150, 200], ['Input B', 150, 360]], [['Data', 150, 210], ['Clock', 150, 390]], [['Short wire', 200, 440], ['Long wire', 520, 440]], [['Metal wires', 130, 440], ['Silicon', 360, 440], ['Gates', 590, 440]]][this.n] || []; },
  good() { this.wait = 2.6; this.g.sound('good'); this.g.points(50, 360, 120); this.g.say(GOOD[this.n]); },
  press(i) {
    if (this.wait || this.race > 0 || i >= this.spots().length) return; this.g.sound('click');
    if (this.n === 0) { this.a ^= 1; if (this.a) this.good(); }
    else if (this.n === 1) { if (i) this.b ^= 1; else this.a ^= 1; if (this.a && this.b) this.good(); else if (this.a || this.b) this.g.say('Only one input is 1, so the answer is still 0. AND needs both.'); }
    else if (this.n === 2) { if (!i) { this.a ^= 1; this.g.say(this.a ? 'Data is 1, but the flop has not saved it. It waits for the clock.' : 'Data is 0 now.'); } else { this.q = this.a; this.tick = .5; if (this.q) this.good(); else this.g.say('Tick! The flop saved a 0. Make Data 1 first, then tap Clock.'); } }
    else if (this.n === 3) { this.pick = i; this.race = .001; this.g.say('Let us see...'); }
    else { const order = [1, 2, 0]; if (i === order[this.built]) { this.built++; if (this.built === 3) this.good(); else this.g.say(this.built === 1 ? 'Good. Silicon is the ground. What comes next?' : 'Good. The gates are ready. Now they need roads.'); } else { this.g.sound('bad'); this.g.say(this.built ? 'Not yet. The gates must come before the metal.' : 'Not yet. We need the ground first.', true); } }
  },
  update(dt) {
    this.age += dt; if (this.tick) this.tick = Math.max(0, this.tick - dt);
    if (this.race > 0 && !this.wait) { this.race += dt; if (this.race > 2.1) { if (this.pick === 0) this.good(); else { this.race = -1; this.g.sound('bad'); this.g.say('Look again: the short wire won. Try once more.', true); } } }
    if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; if (++this.n === 5) return this.g.win(1, 'You now know switches, gates, flops, delay and layers. That is the base of everything.'); this.open(); }
  },
  key(code, down, repeat) { if (!down || repeat) return; const m = /^(Digit|Numpad)([123])$/.exec(code); if (m) this.press(+m[2] - 1); if (code === 'Space' || code === 'Enter') this.press(0); },
  pointer(type, x, y) { if (type !== 'down') return; const i = this.spots().findIndex(s => Math.abs(s[1] - x) < 95 && Math.abs(s[2] - y) < 45); if (i >= 0) this.press(i); },
  meters() { return ['Switch', 'Gate', 'Memory', 'Delay', 'Layers'].map((l, i) => ({ l, v:i < this.n ? 'learnt' : i === this.n ? 'now' : 'next', ok:i < this.n ? true : undefined })); },
  draw(c) {
    const d = TQ.d, k = TQ.c, on = '#ffe27a', off = '#6a57a0', n = this.n; d.floor(c);
    const wire = (p, v) => { d.line(c, p, v ? on : off, 8); if (v) { let L = 0; const s = p.slice(1).map((e, i) => { const l = Math.hypot(e[0] - p[i][0], e[1] - p[i][1]); L += l; return l; }); for (let o = (this.age * 120) % 40; o < L; o += 40) { let g = o; for (let i = 0; i < s.length; i++) { if (g <= s[i]) { const u = g / s[i]; d.dot(c, p[i][0] + (p[i + 1][0] - p[i][0]) * u, p[i][1] + (p[i + 1][1] - p[i][1]) * u, 5, '#fff'); break; } g -= s[i]; } } } };
    const lamp = (x, y, v) => { if (v) { const g = c.createRadialGradient(x, y, 10, x, y, 130); g.addColorStop(0, '#ffe27acc'); g.addColorStop(1, '#ffe27a00'); c.fillStyle = g; c.fillRect(x - 130, y - 130, 260, 260); } d.dot(c, x, y, 38, v ? on : '#3b2c60', '#fff', 4); d.box(c, x - 18, y + 34, 36, 24, '#a99bc9', null, 5); d.text(c, v ? '1' : '0', x, y + 2, v ? k.ink : '#fff', 34, 'center', 800); };
    if (n === 0) { const v = this.a; wire([[60, 200], [270, 200]], 1); wire([[450, 200], [600, 200]], v); wire([[180, 360], [180, 300], [360, 300], [360, 262]], v); d.box(c, 270, 170, 70, 60, '#3f78c0', '#fff', 6); d.box(c, 380, 170, 70, 60, '#3f78c0', '#fff', 6); d.box(c, 335, 180, 50, 40, v ? on : '#2a1d47', off, 3); d.box(c, 310, 236, 100, 24, k.red, '#fff', 6); d.text(c, 'gate', 440, 252, '#fff', 20); d.text(c, 'power in', 90, 170, '#fff', 20); lamp(630, 200, v); }
    if (n === 1) { const v = this.a && this.b; wire([[240, 200], [330, 200], [330, 250]], this.a); wire([[240, 360], [330, 360], [330, 310]], this.b); wire([[500, 280], [590, 280]], v); c.beginPath(); c.moveTo(320, 220); c.lineTo(410, 220); c.arc(410, 280, 60, -Math.PI / 2, Math.PI / 2); c.lineTo(320, 340); c.closePath(); c.fillStyle = '#8d6be0'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); d.text(c, 'AND', 390, 281, '#fff', 34, 'center', 800); lamp(630, 280, v); }
    if (n === 2) { wire([[240, 210], [340, 210]], this.a); wire([[240, 390], [340, 390]], this.tick > 0); wire([[500, 260], [590, 260]], this.q); d.box(c, 330, 160, 170, 270, '#8d6be0', '#fff', 10, 3); d.text(c, 'Flop', 415, 210, '#fff', 30, 'center', 800); d.text(c, `keeps ${this.q}`, 415, 300, '#fff', 28); c.beginPath(); c.moveTo(332, 374); c.lineTo(356, 390); c.lineTo(332, 406); c.strokeStyle = '#fff'; c.stroke(); lamp(630, 260, this.q); }
    if (n === 3) { const a = [[60, 130], [660, 130]], b = [[60, 210], [420, 210], [420, 260], [160, 260], [160, 330], [660, 330]], r = this.race > 0 ? this.race : 0; d.line(c, a, off, 8); d.line(c, b, off, 8); const run = (p, dist) => { for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (dist <= l || i === p.length - 1) { const u = Math.min(1, dist / l); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u]; } dist -= l; } }; d.dot(c, ...run(a, r * 600), 15, on, '#fff', 4); d.dot(c, ...run(b, r * 600), 15, '#7fd0ff', '#fff', 4); d.text(c, 'Start', 60, 90, '#fff', 22); d.text(c, 'Finish', 655, 90, '#fff', 22); }
    if (n === 4) { const slab = (y, col, txt) => { c.fillStyle = col; c.beginPath(); c.moveTo(200, y); c.lineTo(360, y - 46); c.lineTo(520, y); c.lineTo(360, y + 46); c.closePath(); c.fill(); c.fillStyle = '#00000044'; c.beginPath(); c.moveTo(200, y); c.lineTo(360, y + 46); c.lineTo(520, y); c.lineTo(520, y + 26); c.lineTo(360, y + 72); c.lineTo(200, y + 26); c.fill(); c.strokeStyle = '#ffffff88'; c.lineWidth = 2; c.stroke(); d.text(c, txt, 360, y + 1, '#fff', 26, 'center', 800); }; const f = Math.sin(this.age * 2) * 4; if (this.built > 0) slab(320 + f, '#5a4391', 'Silicon'); if (this.built > 1) slab(230 + f, '#c25f97', 'Gates'); if (this.built > 2) slab(140 + f, '#3f86c9', 'Metal'); if (!this.built) d.text(c, 'Tap what comes first', 360, 220, '#fff', 28); }
    if (!(n === 3 && this.race > 0)) this.spots().forEach(([t, x, y], i) => { const v = n < 3 && (i ? this.b : this.a); d.box(c, x - 88, y - 34, 176, 70, v ? '#c98f00' : k.yellow, '#fff', 14, 3); d.text(c, t, x, y - 4, k.ink, 25, 'center', 800); d.text(c, `key ${i + 1}`, x, y + 20, '#1f1530', 16); });
  }
});
}
