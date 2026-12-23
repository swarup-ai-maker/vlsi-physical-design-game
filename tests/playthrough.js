/* Plays the whole career with real input: school, 27 missions, the ranks, the exam and the last film.
   usage: node playthrough.js <url> [first mission] [last mission]    (parts can run at the same time) */
const pw = require(process.env.PLAYWRIGHT || 'playwright'), B = require('./bot.js');
(async () => {
  const [, , url, from = 0, to = 28] = process.argv, br = await pw.chromium.launch({ args:process.env.GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu', '--disable-webgl'] }), p = await br.newPage({ viewport:{ width:1280, height:800 } }), errs = [];
  const scr = () => p.evaluate(() => document.body.dataset.screen);
  p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(9000);
  if (+from) await p.addInitScript(n => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('tq2-run', JSON.stringify({ run:{ free:false, at:0, done:n, score:0, lives:3, stars:Array(28).fill(0), got:Array(28).fill(0), right:0, asked:0 }, chip:{} })); } }, +from);
  await p.goto(url); if (+from) { await p.click('#b-continue'); await p.click('.missions .now'); } else await p.click('#b-start');
  for (let m = +from; m <= +to && m < 28; m++) {
    await B.skipFilm(p); let tries = 0; await p.click('#b-play');
    for (;;) { await p.waitForTimeout(1500); const t = Date.now(); await B.play[m ? (m - 1) % 9 + 1 : 0](p); const s = await scr(), run = await p.evaluate(() => TQ.peek().run); console.log('mission', m, s, 'stars', run.stars[m], 'lives', run.lives, 'score', run.score, ((Date.now() - t) / 1000).toFixed(1) + 's');
      if (process.env.SHOTS) await p.screenshot({ path:`${process.env.SHOTS}/r${m}.png` }); if (s === 'result') break; if (++tries > 2) throw new Error('could not win mission ' + m); await p.click('#b-retry'); }
    await B.quiz(p); if (await scr() === 'rank') { console.log('   new rank:', await p.locator('#k-name').textContent()); await p.click('#b-rank'); }
  }
  if (+to === 28) {
    await p.waitForSelector('body[data-screen=exam]'); for (let i = 0; i < 20; i++) { await p.click('#x-q [data-a="0"]'); await p.click('#x-next'); }
    await p.waitForSelector('body[data-screen=rank]'); console.log('   new rank:', await p.locator('#k-name').textContent()); await p.click('#b-rank'); await B.skipFilm(p); await p.waitForSelector('body[data-screen=win]');
    console.log('END:', await p.locator('#w-msg').textContent(), 'score', await p.locator('#w-score').textContent());
  }
  console.log(`part ${from}-${to} finished, page errors: ${errs.length}`, errs[0] || ''); await br.close();
})().catch(e => { console.error('FAIL', process.argv.slice(3).join('-'), e.message.split('\n')[0]); process.exit(1); });
