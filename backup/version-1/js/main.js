/* main.js: screens, score, respins (lives), the timer, saving, input and the game loop.
   Each stage object supplies: time, start(g), update(dt), draw(canvas), key(), pointer(), meters() and optional tools. */
{
const $ = id => document.getElementById(id);
const DIFF = { intern:{ time:1.5, speed:.72 }, engineer:{ time:1, speed:1 }, lead:{ time:.75, speed:1.25 } };
const RANKS = [[24,'Principal engineer'],[19,'Senior engineer'],[14,'Physical design engineer'],[0,'Junior engineer']];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const board = $('board'), pen = board.getContext('2d');

/* ---------- saving ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let best = +load('tq-best', 0) || 0;
let run = null, st = null, quiz = null;     // run = this game, st = the stage being played

const newRun = (practice, diff) => ({ practice, diff, at:0, done:0, score:0, lives:3, stars:Array(9).fill(0), got:Array(9).fill(0), right:0, asked:0 });
function saveRun() { if (!run.practice) save('tq-run', { run, chip:TQ.chip }); }
function record() { if (!run.practice && run.score > best) { best = run.score; save('tq-best', best); } }

/* ---------- screens ---------- */
function show(name) {
  if (name !== 'play') { TQ.audio.music(false); if (st) st.live = false; }
  document.body.dataset.screen = name; scrollTo(0, 0);
  if (name === 'title') title(); if (name === 'map') map();
  const h = document.querySelector(`#${name} h1, #${name} h2`);
  if (h && name !== 'title') { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll:true }); }
}
const starSvg = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">` + [0,1,2].map(i =>
  `<svg viewBox="0 0 24 24"><path d="M12 2l3 7 7 .6-5.3 4.8 1.7 7.200L12 17.8 5.6 21.600l1.7-7.200L2 9.6 9 9z" fill="${i < n ? '#c9252f' : 'none'}" stroke="currentColor" stroke-width="1.5"/></svg>`).join('') + '</span>';
function fit(cv) {                          // match the canvas pixels to its size on screen
  const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.max(1, Math.round(r.width * k)); cv.height = Math.max(1, Math.round(r.height * k));
  const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return [g, r.width, r.height];
}
function title() {
  $('best').textContent = best ? `Highest score: ${best.toLocaleString('en-IN')}` : '';
  const old = load('tq-run', null);
  $('b-continue').hidden = !(old && old.run && old.run.done > 0 && old.run.done < 9);
  if (old && old.run) $('b-continue').textContent = `Continue at stage ${old.run.done + 1}`;
  poster();
}
function map() {
  if (!run) run = newRun(true, 'intern');
  $('map-h').textContent = run.practice ? 'Practice any stage' : 'Your chip';
  $('stages').innerHTML = TQ.lessons.map((l, i) => {
    const open = run.practice || i <= run.done, now = !run.practice && i === run.done;
    return `<li><button data-stage="${i}" class="${now ? 'now' : ''}" ${open ? '' : 'disabled'}><b>${i + 1}</b><span>${l.name}</span>${run.stars[i] ? starSvg(run.stars[i]) : `<small>${now ? 'Next' : open ? 'Open' : 'Locked'}</small>`}</button></li>`;
  }).join('');
  const [g, w, h] = fit($('chip')); const done = run.practice ? 9 : run.done;
  TQ.drawChip(g, w * .06, h * .07, w * .88, h * .86, done);
  $('chip-cap').textContent = run.practice ? 'A finished chip. Practice scores are not saved.' :
    done ? `Finished so far: ${TQ.lessons.slice(0, done).map(l => l.name.toLowerCase()).join(', ')}.` : 'An empty die. Every stage you finish adds a layer.';
}
function brief(i) {
  run.at = i; const l = TQ.lessons[i];
  $('br-h').textContent = `Stage ${i + 1}: ${l.name}`; $('br-what').textContent = l.what;
  $('br-ideas').innerHTML = l.ideas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('br-goal').textContent = l.goal; $('br-play').textContent = l.play; show('brief');
}

/* ---------- playing a stage ---------- */
function begin() {
  const i = run.at, d = DIFF[run.diff];
  st = { live:true, paused:false, stage:TQ.stages[i], points:0, pops:[], flash:0, left:0, total:0 };
  st.total = st.left = (st.stage.time || 0) * d.time;
  const me = st;
  me.g = {                                  // what a stage is allowed to do to the game
    diff:run.diff, speed:d.speed, ease:d.time,
    say(t, bad) { $('say-t').textContent = t; $('say').className = bad ? 'bad' : ''; },
    sound:n => TQ.audio.play(n),
    points(n, x, y) { me.points += n; if (x !== undefined) me.pops.push({ x, y, t:0, s:(n > 0 ? '+' : '') + n }); hud(); },
    spend(sec) { if (me.total) me.left = Math.max(.1, me.left - sec); },
    refresh:tools,
    mistake(why) {                          // costs one respin. Returns true if the game ended.
      if (!me.live) return true;
      run.lives--; me.flash = 1; TQ.audio.play('bad'); this.say(why + ' One respin lost.', true);
      if (!calm) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
      hud(); if (run.lives <= 0) { gameOver(why); return true; } return false;
    },
    win(q, msg) { if (me.live) finish(TQ.clamp(q, 0, 1), msg); }
  };
  $('h-name').textContent = `${i + 1}. ${TQ.lessons[i].name}`; $('modal').hidden = true;
  show('play'); st.live = true;
  me.g.say(TQ.lessons[i].goal); st.stage.start(me.g); tools(); hud(); meters(true);
  const r = board.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
  board.width = Math.round(r.width * k); board.height = Math.round(r.height * k);
  board.focus({ preventScroll:true }); TQ.audio.music(true);
}
function hud() {
  $('h-score').textContent = (run.score + st.points).toLocaleString('en-IN');
  $('h-lives').textContent = '●'.repeat(Math.max(0, run.lives)) + '○'.repeat(3 - Math.max(0, run.lives));
  $('h-lives').setAttribute('aria-label', `${run.lives} of 3`);
}
function tools() {
  $('tools').innerHTML = (st.stage.tools || []).map((t, n) => `<button data-tool="${n}" class="${t.on && t.on.call(st.stage) ? 'on' : ''}">${t.label}</button>`).join('');
}
let lastMeters = '';
function meters(force) {
  const s = JSON.stringify(st.stage.meters()); if (s === lastMeters && !force) return; lastMeters = s;
  $('meters').innerHTML = JSON.parse(s).map(m => `<li class="${m.ok === undefined ? '' : m.ok ? 'ok' : 'no'}"><span>${m.l}</span><b>${m.v}</b></li>`).join('');
}
function modal(h, p, buttons) {
  st.paused = true; $('m-h').textContent = h; $('m-p').textContent = p; $('m-b').innerHTML = '';
  buttons.forEach(([label, fn], n) => { const b = document.createElement('button'); b.textContent = label; if (!n) b.className = 'main';
    b.onclick = () => { $('modal').hidden = true; fn(); }; $('m-b').append(b); });
  $('modal').hidden = false; $('m-b').firstChild.focus({ preventScroll:true });
}
const resume = () => { st.paused = false; keysUp(); board.focus({ preventScroll:true }); };
function pause() {
  if (!st || !st.live || st.paused) return;
  modal('Paused', TQ.lessons[run.at].play, [['Resume', resume], ['Restart stage', begin], ['Stage map', () => show('map')]]);
}
function timeUp() {
  run.lives--; TQ.audio.play('bad'); hud();
  if (run.lives <= 0) return gameOver('The schedule ran out.');
  modal('The schedule slipped', `Time ran out, so one respin is gone. You have ${run.lives} left. ${TQ.lessons[run.at].goal}`, [['Try again', begin], ['Read the lesson', () => brief(run.at)]]);
}
function finish(q, msg) {
  st.live = false; TQ.audio.play('win');
  const l = TQ.lessons[run.at], stars = q >= .75 ? 3 : q >= .4 ? 2 : 1;
  const rows = [['Stage complete', 500], ['Quality of result', Math.round(q * 400)]];
  if (st.total) rows.push(['Time left', Math.round(st.left / st.total * 300)]);
  if (st.points) rows.push(['Bonus and penalties', st.points]);
  const sum = Math.max(0, rows.reduce((a, r) => a + r[1], 0));
  const gain = Math.max(0, sum - run.got[run.at]), first = !run.stars[run.at];   // replaying a stage only adds the improvement
  run.got[run.at] += gain; run.score += gain; run.stars[run.at] = Math.max(run.stars[run.at], stars); run.done = Math.max(run.done, run.at + 1);
  const back = run.lives < 3; if (back) run.lives++;
  record(); saveRun();
  $('r-h').textContent = `${l.name} complete`; $('r-stars').innerHTML = starSvg(stars);
  $('r-msg').textContent = msg + (back ? ' You earned one respin back.' : '');
  $('r-table').innerHTML = [...rows, ['Total', sum]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  $('r-real').textContent = l.real; $('r-tools').textContent = 'Tool commands: ' + l.tools;
  quiz = { left:l.quiz.length, first };
  $('quiz').innerHTML = l.quiz.map((x, n) => `<div data-q="${n}"><p>${x.q}</p>${TQ.shuffle(x.a.map((_, k) => k)).map(k => `<button data-a="${k}">${x.a[k]}</button>`).join('')}</div>`).join('');
  $('b-next').disabled = true; $('b-next').textContent = 'Answer both questions to continue'; show('result');
}
function answer(b) {
  const box = b.closest('[data-q]'), x = TQ.lessons[run.at].quiz[box.dataset.q]; if (box.dataset.done) return;
  box.dataset.done = 1; const ok = b.dataset.a === '0'; if (quiz.first) run.asked++;   // the first answer in the list is the correct one
  box.querySelectorAll('button').forEach(o => { o.disabled = true; if (o.dataset.a === '0') o.classList.add('right'); });
  if (ok) { if (quiz.first) { run.score += 100; run.right++; } } else b.classList.add('wrong');
  TQ.audio.play(ok ? 'good' : 'bad');
  const p = document.createElement('p'); p.className = 'why'; p.textContent = (ok ? quiz.first ? 'Correct, 100 points. ' : 'Correct. ' : 'Not quite. ') + x.why; box.append(p);
  record(); saveRun();
  if (!--quiz.left) { $('b-next').disabled = false; $('b-next').textContent = run.practice ? 'Back to stages' : run.at === 8 ? 'Send to the factory' : 'Next stage'; }
}
function next() {
  if (run.practice) { run.lives = 3; run.score = 0; return show('map'); }
  if (run.at === 8) return victory();
  if (run.at + 1 <= run.done) brief(run.at + 1);
}
function gameOver(why) {
  st.live = false; record(); TQ.audio.play('over');
  run.score = Math.max(0, run.score + Math.max(0, st.points)); record();
  $('o-msg').textContent = `${why} No respins are left. You reached stage ${run.at + 1}, ${TQ.lessons[run.at].name.toLowerCase()}.`;
  $('o-score').textContent = run.score.toLocaleString('en-IN'); $('o-best').textContent = best.toLocaleString('en-IN');
  $('b-again').textContent = run.practice ? 'Back to stages' : 'Restart from stage 1';
  $('b-retry').textContent = run.practice ? 'Retry this stage' : 'Retry this stage for half your score';
  show('over');
}
function victory() {
  const total = run.stars.reduce((a, b) => a + b, 0), rank = RANKS.find(r => total >= r[0])[1];
  try { localStorage.removeItem('tq-run'); } catch (e) {}
  $('w-msg').textContent = `Your chip passed every signoff check and has gone to the factory. Your rank is ${rank}.`;
  $('w-score').textContent = run.score.toLocaleString('en-IN'); $('w-best').textContent = best.toLocaleString('en-IN');
  $('w-stars').textContent = `${total} of 27`; $('w-quiz').textContent = `${run.right} of ${run.asked}`;
  show('win'); wafer(...fit($('wafer'))); TQ.audio.play('win');
}

/* ---------- pictures ---------- */
function wafer(g, w, h, cx = w / 2, cy = h / 2, r = Math.min(w, h) * .47, chip = true) {
  g.save(); g.beginPath(); g.arc(cx + r * .03, cy + r * .05, r, 0, 7); g.fillStyle = '#b87f0066'; g.fill();
  g.beginPath(); g.arc(cx, cy, r, 0, 7);
  const f = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  [['#5b4aa8',0],['#3f7fc4',.25],['#7d4fa3',.5],['#c65f8e',.72],['#4d3b86',1]].forEach(([c, p]) => f.addColorStop(p, c));
  g.fillStyle = f; g.fill(); g.lineWidth = r * .025; g.strokeStyle = '#e8e2f5'; g.stroke();
  g.beginPath(); g.arc(cx, cy, r * .97, 0, 7); g.clip();
  const n = 7, s = r * 2 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n + 2; j++) {
    const a = cx - r + i * s, b = cy - r + j * s * .78, far = Math.max(...[[a,b],[a+s,b],[a,b+s*.78],[a+s,b+s*.78]].map(p => Math.hypot(p[0]-cx, p[1]-cy)));
    g.globalAlpha = far > r * .97 ? .25 : .9;
    if (chip && far <= r * .97) TQ.drawChip(g, a + s * .08, b + s * .06, s * .84, s * .64, 9);
    else { g.strokeStyle = '#ffffff55'; g.lineWidth = 1; g.strokeRect(a + 2, b + 2, s - 4, s * .78 - 4); }
  }
  g.globalAlpha = .16; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - r, cy - r * .2); g.lineTo(cx - r * .1, cy - r); g.lineTo(cx + r * .3, cy - r); g.lineTo(cx - r, cy + r * .35); g.fill();
  g.restore();
}
function poster() {
  const [g, w, h] = fit($('poster')), d = TQ.d; if (w < 10) return;
  g.fillStyle = '#ffd04a'; g.fillRect(0, 0, w, h);                                   // far wall
  g.fillStyle = '#ffdf80'; for (let x = -20; x < w; x += 130) g.fillRect(x, h * .1, 118, h * .62);
  for (let i = 0; i < 3; i++) d.box(g, w * (.06 + i * .33), h * .035, w * .26, 14, '#fffbe8', null, 7);
  g.fillStyle = '#e9ac08'; d.box(g, w * .66, h * .28, w * .4, h * .47, '#eeb216', null, 14); d.box(g, w * .7, h * .33, w * .24, h * .12, '#8a5a00', null, 8); // scanner
  g.fillStyle = '#d99a00'; g.fillRect(0, h * .72, w, h * .28);
  g.fillStyle = '#c48700'; for (let r = 0; r < 5; r++) for (let q = 0; q < 14; q++) { g.beginPath(); g.ellipse(q * w / 13 + (r % 2) * 18, h * (.77 + r * .055), 9, 3, 0, 0, 7); g.fill(); }
  const r = Math.min(w * .43, h * .4);
  wafer(g, w, h, w * .57, h * .47, r);
  const s = Math.min(h / 270, w / 210);
  g.fillStyle = '#a87200'; g.beginPath(); g.ellipse(w * .24, h * .945, 62 * s * .7, 9 * s * .7, 0, 0, 7); g.fill();
  d.line(g, [[w * .24 + 16 * s, h * .94 - 56 * s], [w * .24 + 44 * s, h * .94 - 66 * s]], '#cfd4e6', 11 * s);
  d.dot(g, w * .24 + 46 * s, h * .94 - 67 * s, 7 * s, '#8fc7e8');
  d.engineer(g, w * .24, h * .94, s);
  d.line(g, [[w * .24 - 17 * s, h * .94 - 55 * s], [w * .24 - 28 * s, h * .94 - 30 * s]], '#fff', 11 * s); d.dot(g, w * .24 - 29 * s, h * .94 - 27 * s, 6.5 * s, '#8fc7e8');
}
{ const f = $('face').getContext('2d'); TQ.d.engineer(f, 56, 205, 1.75); }

/* ---------- input ---------- */
const held = new Set();
function keysUp() { for (const k of held) if (st) st.stage.key?.(k, false); held.clear(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM') return mute();
  if (document.body.dataset.screen !== 'play' || !st?.live) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (!st.paused) pause(); else if ($('m-h').textContent === 'Paused') { $('modal').hidden = true; resume(); } return; }
  if (st.paused) return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;   // let a focused button work
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  held.add(e.code); st.stage.key?.(e.code, true, e.repeat);
});
addEventListener('keyup', e => { if (held.delete(e.code) && st?.live) st.stage.key?.(e.code, false); });
addEventListener('blur', () => { keysUp(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
let down = false;
function point(type, e) {
  if (!st?.live || st.paused) return;
  const r = board.getBoundingClientRect();
  st.stage.pointer?.(type, (e.clientX - r.left) * 720 / r.width, (e.clientY - r.top) * 540 / r.height, down);
}
board.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); board.focus({ preventScroll:true }); down = true; try { board.setPointerCapture(e.pointerId); } catch (x) {} point('down', e); });
board.addEventListener('pointermove', e => point('move', e));
for (const t of ['pointerup', 'pointercancel']) board.addEventListener(t, e => { if (down) { down = false; point('up', e); } });
function mute() { const m = TQ.audio.toggle(); $('b-mute').textContent = m ? 'Sound off' : 'Sound on'; $('b-mute').setAttribute('aria-pressed', m); }
if (TQ.audio.muted) { $('b-mute').textContent = 'Sound off'; $('b-mute').setAttribute('aria-pressed', true); }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; TQ.audio.wake();
  if (b.dataset.go) { TQ.audio.play('click'); return show(b.dataset.go); }
  if (b.dataset.stage) { TQ.audio.play('click'); if (run.practice) { run.lives = 3; run.score = 0; } return brief(+b.dataset.stage); }
  if (b.dataset.a !== undefined) return answer(b);
  if (b.dataset.tool !== undefined && st.live && !st.paused) { st.stage.tools[b.dataset.tool].fn.call(st.stage); if (st.live) { tools(); if (e.detail) board.focus({ preventScroll:true }); } }
});
const diff = () => document.querySelector('input[name=diff]:checked').value;
const fresh = d => { TQ.chip.macros = TQ.chip.straps = null; run = newRun(false, d); saveRun(); brief(0); };
$('b-start').onclick = () => fresh(diff());
$('b-continue').onclick = () => { const o = load('tq-run', null); if (!o) return title(); run = o.run; if (!(run.lives > 0)) run.lives = 1; Object.assign(TQ.chip, o.chip); show('map'); };
$('b-practice').onclick = () => { run = newRun(true, diff()); TQ.chip.macros = TQ.chip.straps = null; show('map'); };
$('b-book').onclick = () => show('book');
$('b-play').onclick = begin; $('b-next').onclick = next; $('b-pause').onclick = pause; $('b-mute').onclick = mute;
$('b-again').onclick = () => { if (run.practice) { run.lives = 3; run.score = 0; show('map'); } else fresh(run.diff); };
$('b-retry').onclick = () => { run.score = run.practice ? 0 : Math.floor(run.score / 2); run.lives = 3; begin(); };
$('b-replay').onclick = () => show('title');
$('pages').innerHTML = TQ.lessons.map((l, i) => `<details ${i ? '' : 'open'}><summary>${i + 1}. ${l.name}</summary><p>${l.what}</p><dl>${l.ideas.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p><b>On a real project:</b> ${l.real}</p><p class="small">${l.tools}</p></details>`).join('');

/* ---------- the loop ---------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!st || !st.live || document.body.dataset.screen !== 'play') return;
  if (!st.paused) {
    if (st.total) { const was = Math.ceil(st.left); st.left -= dt; if (st.left < 10 && Math.ceil(st.left) < was) TQ.audio.play('tick'); }
    st.stage.update(dt);
    if (!st.live) return;
    if (st.total && st.left <= 0) { st.left = 0; timeUp(); if (!st.live) return; }
    meters();
  }
  const part = st.total ? st.left / st.total : st.stage.progress();
  $('h-bar').style.transform = `scaleX(${part})`;
  $('h-bar').parentNode.classList.toggle('low', !!st.total && part < .2);
  $('h-time').textContent = st.total ? `Schedule: ${Math.ceil(st.left)} s left` : st.stage.progressText();
  pen.setTransform(board.width / 720, 0, 0, board.height / 540, 0, 0); st.stage.draw(pen);
  for (const p of st.pops) { p.t += dt; pen.globalAlpha = Math.max(0, 1 - p.t); TQ.d.text(pen, p.s, p.x, p.y - 20 - p.t * 40, '#fff', 28, 'center', 800); }
  pen.globalAlpha = 1; st.pops = st.pops.filter(p => p.t < 1);
  if (st.flash > 0) { pen.fillStyle = `rgba(255,70,70,${st.flash * .45})`; pen.fillRect(0, 0, 720, 540); st.flash -= dt * 2.5; }
}
requestAnimationFrame(frame);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => {
  const s = document.body.dataset.screen;
  if (s === 'title') poster(); if (s === 'map') map(); if (s === 'win') wafer(...fit($('wafer')));
  if (s === 'play') { const r = board.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); board.width = Math.round(r.width * k); board.height = Math.round(r.height * k); }
}, 120); });
title(); document.fonts?.ready.then(() => { if (document.body.dataset.screen === 'title') poster(); });
TQ.peek = () => ({ run, st, best });         // read-only view used by the tests
}
