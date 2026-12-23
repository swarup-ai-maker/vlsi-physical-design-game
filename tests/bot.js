/* bot.js: a robot player. It reads the game state to decide, but acts only through real keyboard and mouse input. */
const at = async (p, x, y) => { const b = await p.locator('#board').boundingBox(); return [b.x + x * b.width / 720, b.y + y * b.height / 540]; };
const tap = async (p, x, y) => p.mouse.click(...await at(p, x, y));
const drag = async (p, a, b) => { await p.mouse.move(...await at(p, ...a)); await p.mouse.down(); await p.mouse.move(...await at(p, ...b), { steps:8 }); await p.mouse.up(); };
const S = (p, f, a) => p.evaluate(f, a);
const over = p => S(p, () => document.body.dataset.screen !== 'play');
const until = async (p, f, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await over(p)) return; if (await S(p, () => !!TQ.peek().st.fin)) { await p.waitForTimeout(80); continue; } await f(); } throw new Error('bot timed out'); };
const school = async p => { for (const keys of [['1'], ['1', '2'], ['1', '2'], ['1'], ['2', '3', '1']]) { const n = await S(p, () => TQ.peek().st.stage.n); for (const k of keys) { await p.keyboard.press(k); await p.waitForTimeout(60); } await until(p, async () => { if (await S(p, n => TQ.peek().st.stage.n !== n, n)) throw 0; await p.waitForTimeout(60); }, 9000).catch(e => { if (e !== 0) throw e; }); } await until(p, () => p.waitForTimeout(100), 5000); };
const play = [
  school,
  p => until(p, async () => {                                              // 1: chase good files, step away from bad ones
    const k = await S(p, () => { const s = TQ.peek().st?.stage; if (!s || !s.items) return 0; const near = s.items.filter(i => !i.gone && i.y < 415).sort((a, b) => b.y - a.y);
      const bad = near.find(i => i.bad && i.y > 240 && Math.abs(i.x - s.x) < 100), good = near.find(i => !i.bad); if (bad) return s.x < bad.x ? (s.x < 70 ? 1 : -1) : (s.x > 650 ? -1 : 1);
      if (!good) return 0; const path = near.find(i => i.bad && i.y > 240 && Math.abs(i.x - (s.x + Math.sign(good.x - s.x) * 60)) < 95); if (path) return 0; return Math.abs(good.x - s.x) < 25 ? 0 : Math.sign(good.x - s.x); });
    for (const [c, d] of [['ArrowLeft', -1], ['ArrowRight', 1]]) k === d ? await p.keyboard.down(c) : await p.keyboard.up(c); await p.waitForTimeout(25);
  }).finally(async () => { await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ArrowRight'); }),
  async p => {                                                             // 2: move blocks with the keyboard, turn until the doors face in
    const n = await S(p, () => TQ.peek().st.stage.m.length);
    for (let i = 0; i < n; i++) {
      for (let r = 0; r < 4; r++) {
        const m = await S(p, () => { const s = TQ.peek().st.stage, m = s.m[s.sel]; return { ...m }; }), gx = m.pad[0] < 0 ? 0 : m.pad[0] > 23 ? 24 - m.w : m.pad[0] - (m.w >> 1) - 1, gy = m.pad[1] < 9 ? 0 : 18 - m.h;
        for (let k = Math.abs(gx - m.x); k > 0; k--) await p.keyboard.press(gx > m.x ? 'ArrowRight' : 'ArrowLeft'); for (let k = Math.abs(gy - m.y); k > 0; k--) await p.keyboard.press(gy > m.y ? 'ArrowDown' : 'ArrowUp');
        const ok = await S(p, () => { const s = TQ.peek().st.stage, m = s.m[s.sel]; return [m.y, 24 - m.x - m.w, 18 - m.y - m.h, m.x][m.side] >= 4; }); if (ok) break; await p.keyboard.press('r');
      }
      await p.keyboard.press('e');
    }
    await p.keyboard.press('Enter'); await until(p, () => p.waitForTimeout(100), 4000);
  },
  async p => { const l = await S(p, () => TQ.peek().st.g.lvl); for (const [v, i] of [[[1, 6], [0, 4], [0, 5]], [[1, 4], [1, 5], [1, 7], [1, 9]], [[1, 3], [1, 6], [1, 9]]][l]) { v ? await tap(p, 48 + i * 52, 60) : await tap(p, 72, 36 + i * 52); await p.waitForTimeout(80); } await until(p, () => p.waitForTimeout(100), 5000); },
  p => until(p, async () => { const h = await S(p, () => { const s = TQ.peek().st?.stage; if (!s?.pos || s.won) return 0; const b = TQ.nextHint(s.pos); return [s.pos[b[1]], b[2]]; }); if (!h) return p.waitForTimeout(100); const q = s => [48 + (s % 8 + .5) * 78, 36 + ((s / 8 | 0) + .5) * 93.6]; await drag(p, q(h[0]), q(h[1])); }, 40000),
  async p => {                                                             // 5: three buffers, then slide the split points
    for (const i of [1, 2, ...(await S(p, () => TQ.peek().st.g.lvl) === 2 ? [6] : [])]) { const s = await S(p, i => TQ.peek().st.stage.sites()[i], i); await tap(p, ...s); }
    const best = await S(p, () => { const b = TQ.peek().st.stage.b; let o = [1e9]; for (let a = 0; a <= 40; a++) for (let e = 0; e <= 40; e++) for (let f = 0; f <= 40; f++) { const q = TQ.clock([a / 40, e / 40, f / 40], b); if (q.skew < o[0]) o = [q.skew, a / 40, e / 40, f / 40]; } return o; });
    const ends = [[80, 290], [430, 640]];
    for (const i of [2, 1]) { const t = await S(p, i => TQ.peek().st.stage.taps()[i], i), [a, z] = ends[i - 1]; await drag(p, t, [a + (z - a) * best[i + 1], t[1]]); }
    const r = await S(p, () => TQ.peek().st.stage.r.x), t = await S(p, () => TQ.peek().st.stage.taps()[0]); await drag(p, t, [r[1] + (r[2] - r[1]) * best[1], t[1]]);
    await until(p, () => p.waitForTimeout(100), 8000);
  },
  async p => {                                                             // 6: plan all wires first (random orders, breadth-first search), then draw them with the arrow keys
    await S(p, () => { const s = TQ.peek().st.stage, R = TQ.route, N = R.PINS.length, K = c => c.join();
      const lane = (a, b) => s.sparks.some(z => z.h ? a[1] === z.at && b[1] === z.at : a[0] === z.at && b[0] === z.at && b[1] <= z.hi);
      const find = (paths, n) => { const use = R.usage(paths, n), P = R.PINS[n], q = [[P[0], P[1]]], prev = { [K(q[0])]:null }; while (q.length) { const a = q.shift(); if (a[0] === P[2] && a[1] === P[3]) { const r = []; for (let c = a; c; c = prev[K(c)]) r.unshift(c); return r; } for (const d of [[1,0],[0,1],[-1,0],[0,-1]]) { const b = [a[0] + d[0], a[1] + d[1]]; if (K(b) in prev || lane(a, b) || R.why(use, a, b)) continue; prev[K(b)] = a; q.push(b); } } };
      for (let t = 0; t < 4000; t++) { const paths = R.PINS.map(() => []), order = TQ.shuffle([...Array(N).keys()]); if (order.every(n => paths[n] = find(paths, n))) { window.plan = paths; return; } } throw new Error('no routing plan'); });
    await until(p, async () => {
      const k = await S(p, () => { const s = TQ.peek().st?.stage; if (!s?.sparks) return 0; if (s.done[s.sel]) return 'KeyE'; const w = window.plan[s.sel], i = s.paths[s.sel].length - 1, h = w[i], to = w[i + 1]; if (!to) return 0;
        const near = s.sparks.some(z => w.slice(i + 1, i + 4).some(c => Math.hypot((z.h ? z.p : z.at) - c[0], (z.h ? z.at : z.p) - c[1]) < 2)), here = s.sparks.some(z => Math.hypot((z.h ? z.p : z.at) - h[0], (z.h ? z.at : z.p) - h[1]) < 1.6); if (near && !(here && i)) return 0;
        return to[0] > h[0] ? 'ArrowRight' : to[0] < h[0] ? 'ArrowLeft' : to[1] > h[1] ? 'ArrowDown' : 'ArrowUp'; });
      if (k) await p.keyboard.press(k); await p.waitForTimeout(12);
    }, 60000);
  },
  async p => {                                                             // 7: known cheap fixes for each chip
    const l = await S(p, () => TQ.peek().st.g.lvl), [up, lvt, late] = [[['U3'], ['U3'], [1, 3, 3]], [['U2', 'U3', 'U10'], ['U3'], [2, 4, 4]], [['U2', 'U4', 'U6', 'U7', 'U10', 'U13'], ['U2', 'U10'], [4, 4, 5, 5]]][l];
    const hit = async (g, row) => { const [x, r] = await S(p, ([g, row, l]) => { const P = TQ.staLevel(l).paths, s = TQ.peek().st.stage.r; row ??= P.findIndex(q => q.includes(g)); let t = 85; for (const q of P[row]) { if (q === g) break; t += s.delay(q); } return [36 + (t + (g ? s.delay(g) / 2 : 5)) * .53, row]; }, [g, row, l]); await tap(p, x, 40 + r * 80 + 48); };
    await p.keyboard.press('1'); for (const g of up) await hit(g); await p.keyboard.press('2'); for (const g of lvt) await hit(g); await p.keyboard.press('3'); for (const r of late) await hit(null, r); await until(p, () => p.waitForTimeout(100), 5000);
  },
  p => until(p, async () => { const h = await S(p, () => { const s = TQ.peek().st?.stage; const t = s?.tiles?.find(t => t.kind && !t.hit && !t.lost && s.spot(t)[1] > 40); return t && s.spot(t); }); if (h) await tap(p, ...h); else await p.waitForTimeout(60); }),
  p => until(p, async () => { const k = await S(p, () => { const s = TQ.peek().st?.stage; return s?.deck && !s.call && s.n < s.deck.length ? (s.deck[s.n].ok ? 'ArrowRight' : 'ArrowLeft') : 0; }); if (k) await p.keyboard.press(k); await p.waitForTimeout(80); }, 90000)
];
const quiz = async p => { await p.waitForSelector('body[data-screen=result]'); for (const n of [0, 1]) await p.click(`[data-q="${n}"] [data-a="0"]`); await p.click('#b-next'); };
const skipFilm = async p => { await p.waitForSelector('body[data-screen=film]'); await p.click('#b-skip'); };
module.exports = { at, tap, drag, S, play, quiz, until, skipFilm };
