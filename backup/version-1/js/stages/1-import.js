/* Stage 1: move the engineer, catch good files, avoid corrupt ones. */
{
const GOOD = [
  ['netlist.v','The netlist: every gate and every connection.'],
  ['cells.lib','Liberty: delay, power, setup and hold for each cell.'],
  ['cells.lef','Cell LEF: outline and pin positions of each cell.'],
  ['tech.lef','Tech LEF: the metal layers, vias and basic rules.'],
  ['timing.sdc','SDC: the clock period and other timing goals.'],
  ['power.upf','UPF: supplies and voltage domains.']];
const BAD = [
  ['float.v','Floating input: a gate pin with no driver.'],
  ['2drive.v','Multiple drivers: two gates fighting over one net.'],
  ['noclk.sdc','No clock defined: the tool has no timing goal.'],
  ['old.lib','Wrong library version: its delays do not match the cells.'],
  ['loop.v','Combinational loop: timing cannot be worked out.']];
TQ.stages.push({
  time: 75,
  start(g) { this.g = g; this.x = 360; this.v = 0; this.items = []; this.got = new Set(); this.wait = .4; this.n = 0; this.hits = 0; this.keys = {}; this.age = 0; this.goalX = null; },
  spawn() {
    const need = GOOD.filter(f => !this.got.has(f[0]) && !this.items.some(i => i.f === f));
    const bad = this.n % 5 >= 3 || (!need.length);         // fixed mix, so luck cannot starve the player
    const pool = bad ? BAD : need;
    const f = pool[Math.floor(Math.random() * pool.length)];
    let x; do { x = 75 + Math.random() * 570; } while (this.lastX !== undefined && Math.abs(x - this.lastX) < 130);
    this.lastX = x; this.n++;
    this.items.push({ f, bad, x, y: -40, s: (95 + Math.min(95, this.age * 2)) * this.g.speed, r: Math.random() * 6 });
  },
  update(dt) {
    this.age += dt;
    const dir = (this.keys.ArrowRight || this.keys.KeyD ? 1 : 0) - (this.keys.ArrowLeft || this.keys.KeyA ? 1 : 0);
    let want = dir * 470;
    if (dir) this.goalX = null;
    else if (this.goalX !== null) want = TQ.clamp((this.goalX - this.x) * 12, -760, 760);
    this.v += (want - this.v) * Math.min(1, dt * 14);
    this.x = TQ.clamp(this.x + this.v * dt, 55, 665);
    if ((this.wait -= dt) < 0) { this.spawn(); this.wait = Math.max(.75, 1.25 - this.age * .008) / this.g.speed; }
    for (const i of this.items) {
      i.y += i.s * dt;
      if (!i.gone && i.y > 352 && i.y < 400 && Math.abs(i.x - this.x) < 82) {
        i.gone = true;
        if (i.bad) { this.hits++; if (this.g.mistake('Corrupt file. ' + i.f[1])) return; }
        else { this.got.add(i.f[0]); this.g.points(50, i.x, i.y); this.g.say(i.f[1]); this.g.sound('good'); }
      }
    }
    this.items = this.items.filter(i => !i.gone && i.y < 580);
    if (this.got.size === GOOD.length) this.g.win(this.hits ? .5 / this.hits : 1, 'All six inputs are loaded and the sanity check is clean.');
  },
  key(code, down) { this.keys[code] = down; },
  pointer(type, x) { if (type !== 'up') this.goalX = x; },
  meters() { return [{ l:'Files loaded', v:`${this.got.size} of 6`, ok:this.got.size === 6 }, ...GOOD.map(f => ({ l:f[0], v:this.got.has(f[0]) ? 'loaded' : 'needed', ok:this.got.has(f[0]) }))]; },
  draw(c) {
    const d = TQ.d, k = TQ.c;
    c.fillStyle = k.core; c.fillRect(0, 0, 720, 540);
    for (let i = 0; i < 6; i++) d.box(c, 20 + i * 118, 60, 100, 330, '#30224f', null, 6);
    for (let i = 0; i < 3; i++) d.box(c, 60 + i * 220, 14, 160, 14, '#ffd968', null, 7);
    c.fillStyle = '#3d2d63'; c.fillRect(0, 494, 720, 46);
    c.fillStyle = '#54407f'; for (let i = 0; i < 24; i++) c.fillRect(8 + i * 30, 506, 14, 5);
    for (const i of this.items) {
      const wob = Math.sin(this.age * 3 + i.r) * .05, show = i.bad && this.g.diff !== 'lead';
      c.save(); c.translate(i.x, i.y); c.rotate(wob);
      d.box(c, -64, -24, 128, 50, '#120b22', null, 6);
      d.box(c, -66, -28, 132, 50, show ? k.red : k.cream, null, 6);
      c.beginPath(); c.moveTo(46, -28); c.lineTo(66, -8); c.lineTo(46, -8); c.fillStyle = show ? '#a92f35' : '#e0cf9c'; c.fill();
      if (show) d.line(c, [[-66, 2], [-52, -6], [-56, 8], [-44, 22]], '#7a1c26', 3);
      d.text(c, i.f[0], 0, 0, k.ink, 22, 'center', 700); c.restore();
    }
    const x = this.x;
    d.engineer(c, x, 505, 1.05, this.v / 6000, Math.abs(this.v) > 30 ? this.age * 16 : 0);
    d.line(c, [[x - 20, 452], [x - 50, 392]], '#fff', 11); d.line(c, [[x + 20, 452], [x + 50, 392]], '#cfd4e6', 11);
    d.box(c, x - 76, 376, 152, 16, k.yellow, '#b57f00', 6);
  }
});
}
