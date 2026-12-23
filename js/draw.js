/* draw.js: colours and drawing helpers shared by the stages. */
TQ.c = { board:'#1d1433', core:'#291d45', line:'#46356e', ink:'#1f1530', cream:'#fff6dc', yellow:'#f8bd13',
  blue:'#55a8ff', red:'#ff6159', green:'#56d694', lilac:'#b79cff', orange:'#ff9a3d', dim:'#a99bc9' };
TQ.CORE = { x:48, y:36, w:624, h:468 };          // the chip core, inside the 720 x 540 board
TQ.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
TQ.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

TQ.d = {
  box(g, x, y, w, h, fill, stroke, r = 4, lw = 2) {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (fill && h > 22 && w > 22) { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(255,255,255,.2)'); s.addColorStop(.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = s; g.fill(); }   // soft light from above
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  },
  floor(g) {                                       // dark cleanroom background with a soft light in the middle
    const s = g.createRadialGradient(360, 220, 40, 360, 270, 520); s.addColorStop(0, '#3a2a63'); s.addColorStop(1, '#130b24'); g.fillStyle = s; g.fillRect(0, 0, TQ.W, TQ.H);
  },
  line(g, pts, col, w = 3, dash) {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
    g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash || []);
    if (w >= 5) { const a = g.globalAlpha; g.globalAlpha = a * .2; g.lineWidth = w * 2.6; g.stroke(); g.globalAlpha = a; }   // glow
    g.lineWidth = w; g.stroke(); g.setLineDash([]);
  },
  text(g, s, x, y, col = TQ.c.cream, size = 20, align = 'center', weight = 600) {
    g.font = `${weight} ${size}px Saira, "Trebuchet MS", sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = col; g.fillText(s, x, y);
  },
  dot(g, x, y, r, fill, stroke, lw = 2) {
    g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  },
  /* diagonal hatching, the way layout editors show metal layers */
  hatch(g, x, y, w, h, col, gap = 10) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.beginPath();
    for (let i = -h; i < w; i += gap) { g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); }
    g.strokeStyle = col; g.lineWidth = 1.5; g.globalAlpha *= 0.45; g.stroke(); g.restore();
  },
  board(g, pads = true) {
    const { x, y, w, h } = TQ.CORE;
    this.floor(g);
    if (pads) {                                    // the ring of IO pads
      g.fillStyle = '#c99a2e';
      for (let i = 0; i < 12; i++) { g.fillRect(x + 14 + i * 52, 6, 24, 16); g.fillRect(x + 14 + i * 52, TQ.H - 22, 24, 16); }
      for (let i = 0; i < 9; i++) { g.fillRect(10, y + 14 + i * 52, 18, 24); g.fillRect(TQ.W - 28, y + 14 + i * 52, 18, 24); }
    }
    this.box(g, x, y, w, h, TQ.c.core, TQ.c.line, 2);
  },
  /* the cleanroom engineer. (x, y) is the point between the feet. */
  engineer(g, x, y, s = 1, lean = 0, step = 0) {
    g.save(); g.translate(x, y); g.scale(s, s); g.rotate(lean);
    const W = '#ffffff', S = '#cfd4e6', K = '#1f1530';
    const leg = Math.sin(step) * 5;
    this.box(g, -17, -26 + Math.max(0, leg), 14, 26 - Math.max(0, leg), S, null, 5);
    this.box(g, 3, -26 + Math.max(0, -leg), 14, 26 - Math.max(0, -leg), W, null, 5);
    this.box(g, -22, -66, 44, 46, W, null, 14); this.box(g, 8, -66, 14, 46, S, null, 10);
    this.line(g, [[0, -60], [0, -26]], '#aab1cc', 2);
    this.box(g, -21, -104, 42, 42, W, null, 18); this.box(g, 9, -100, 12, 34, S, null, 8);
    this.box(g, -15, -95, 30, 15, K, null, 7); this.box(g, -12, -92, 24, 9, '#7fd0ff', null, 4);
    this.box(g, -12, -92, 9, 9, '#d6f1ff', null, 4);
    this.box(g, -13, -79, 26, 13, '#8fc7e8', null, 5);
    g.restore();
  }
};

/* The player's own chip so far. Each finished stage adds its layer. */
TQ.chip = { macros:null, straps:null };
TQ.drawChip = (g, x, y, w, h, done) => {
  const c = TQ.c, d = TQ.d, sx = w / 624, sy = h / 468;
  g.save(); g.translate(x, y);
  d.box(g, -w * .05, -h * .06, w * 1.1, h * 1.12, '#3a2a5e', null, 6);
  g.fillStyle = '#c99a2e';
  for (let i = 0; i < 12; i++) { g.fillRect(w * (i + .3) / 12, -h * .045, w * .035, h * .03); g.fillRect(w * (i + .3) / 12, h * 1.015, w * .035, h * .03); }
  d.box(g, 0, 0, w, h, c.core, c.line, 1, 1);
  const macros = TQ.chip.macros || [[0,0,7,5],[17,0,7,5],[0,14,5,4],[20,14,4,4]];
  const free = (px, py) => !macros.some(m => px > m[0]*26-10 && px < (m[0]+m[2])*26+10 && py > m[1]*26-10 && py < (m[1]+m[3])*26+10);
  if (done >= 4) for (let r = 0; r < 23; r++) for (let q = 0; q < 34; q++) {
    const px = 8 + q * 18, py = 8 + r * 20, n = (q * 7 + r * 13) % 11;
    if (n < 8 && free(px + 6, py + 6)) { g.fillStyle = ['#7a5cc0','#5b7fc9','#a5689e'][n % 3]; g.fillRect(px * sx, py * sy, 13 * sx, 13 * sy); }
  }
  if (done >= 2) macros.forEach(m => { d.box(g, m[0]*26*sx, m[1]*26*sy, m[2]*26*sx, m[3]*26*sy, '#5a4391', c.lilac, 1, 1.5); d.hatch(g, m[0]*26*sx, m[1]*26*sy, m[2]*26*sx, m[3]*26*sy, c.lilac, 6); });
  if (done >= 6) { g.globalAlpha = .75;
    for (let i = 0; i < 46; i++) { const a = (i * 97) % 600, b = (i * 61) % 440, l = 50 + (i * 37) % 150;
      g.fillStyle = i % 2 ? c.blue : c.red; i % 2 ? g.fillRect(a*sx, b*sy, Math.min(l, 620-a)*sx, 3*sy) : g.fillRect(a*sx, b*sy, 3*sx, Math.min(l, 464-b)*sy); }
    g.globalAlpha = 1; }
  if (done >= 3) { const s = TQ.chip.straps || { v:[3,6,9], h:[3,6] }; g.fillStyle = c.yellow;
    s.v.forEach(i => g.fillRect(i*52*sx - 1.5, 0, 3, h)); s.h.forEach(i => g.fillRect(0, i*52*sy - 1.5, w, 3)); }
  if (done >= 5) { const L = (...p) => d.line(g, p.map(q => [q[0]*w, q[1]*h]), c.green, 2);
    L([.5,0],[.5,.5]); L([.27,.5],[.73,.5]); [.27,.73].forEach(a => { L([a,.28],[a,.72]); [.28,.72].forEach(b => L([a-.1,b],[a+.1,b])); }); }
  g.restore();
};
