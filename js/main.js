/* main.js: screens, career, score, lives, the timer, saving, input and the game loop.
   Each stage object supplies: time, start(g), update(dt), draw(canvas), key(), pointer(), meters() and optional tools. */
{
const $ = id => document.getElementById(id), num = n => n.toLocaleString('en-IN');
const PACE = [{ time:1.5, speed:.72 }, { time:1.15, speed:.95 }, { time:1, speed:1.15 }];     // the three chips get harder
const EXAM = 20, PASS = 16;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const board = $('board'), pen = board.getContext('2d');
const chipOf = m => m ? ((m - 1) / 9) | 0 : 0, stepOf = m => m ? (m - 1) % 9 + 1 : 0;           // stage 0 is Chip school
const rankOf = done => TQ.ranks.reduce((r, [need], i) => done >= need ? i : r, 0);

/* ---------- saving ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let best = +load('tq2-best', 0) || 0, voice = load('tq2-voice', true);
let run = null, st = null, quiz = null, exam = null;      // run = this career, st = the mission being played

/* done = finished missions: 1 after Chip school, 28 after the last tapeout, 29 after the Master exam */
const newRun = free => ({ free, at:0, done:0, score:0, lives:3, stars:Array(28).fill(0), got:Array(28).fill(0), right:0, asked:0 });
function saveRun() { if (!run.free) save('tq2-run', { run, chip:TQ.chip }); }
function record() { if (!run.free && run.score > best) { best = run.score; save('tq2-best', best); } }

/* ---------- screens ---------- */
function show(name) {
  if (name !== 'play') { if (name !== 'film' && name !== 'rank') TQ.audio.music(''); if (st) st.live = false; }
  if (name !== 'film') hush();
  document.body.dataset.screen = name; scrollTo(0, 0);
  if (name === 'title') title(); else if (name === 'map') map();
  if (name === 'play') TQ.film.stop();
  if (/brief|result|map|exam|over|book/.test(name)) TQ.film.still(run ? Math.min(27, run.at) : 9);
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
const saved = () => { const o = load('tq2-run', null); return o && o.run && o.run.done > 0 && o.run.done < 29 ? o : null; };
function title() {
  $('best').textContent = best ? `Highest score: ${num(best)}` : '';
  const o = saved(); $('b-continue').hidden = !o; $('b-start').textContent = o ? 'Start again from zero' : 'Start your career'; $('b-start').classList.toggle('main', !o); $('b-start').dataset.sure = '';
  if (o) $('b-continue').textContent = `Continue as ${TQ.ranks[rankOf(o.run.done)][1]}`;
  TQ.film.title();
}
function map() {
  if (!run) run = newRun(true);
  const r = rankOf(run.done);
  $('map-h').textContent = run.free ? 'Choose any mission' : `Your rank: ${TQ.ranks[r][1]}`;
  $('map-p').textContent = run.free ? 'Everything is open here. Scores and ranks are not saved.' : r < 10 ? `Next rank: ${TQ.ranks[r + 1][1]}, after ${TQ.ranks[r + 1][0] - run.done} more ${TQ.ranks[r + 1][0] - run.done === 1 ? 'step' : 'steps'}.` : 'You reached the top.';
  $('ladder').hidden = run.free; $('ladder').style.display = run.free ? 'none' : ''; $('ladder').innerHTML = TQ.ranks.map((k, i) => `<div class="${i <= r ? 'got' : ''} ${i === r ? 'me' : ''}">${k[1]}</div>`).join('');
  const card = (m, t, sub) => { const open = run.free || m <= run.done, now = !run.free && m === run.done; return `<button data-mission="${m}" class="${now ? 'now' : ''}" ${open ? '' : 'disabled'}><b>${m === 28 ? '★' : m}</b><span>${t}</span>${run.stars[m] ? starSvg(run.stars[m]) : `<small>${now ? 'Play now' : open ? sub : 'Locked'}</small>`}</button>`; };
  $('chips').innerHTML = `<div class="panel"><h3>First day</h3><p>Never seen a circuit? Start here.</p><div class="missions">${card(0, TQ.school.title, 'Open')}</div></div>` +
    TQ.chips.map((c, i) => `<div class="panel"><h3>${c.name}</h3><p>${c.line}</p><div class="missions">${TQ.missions[i].map((l, s) => card(i * 9 + s + 1, l.title, TQ.steps[s].name)).join('')}</div></div>`).join('') +
    `<div class="panel"><h3>The top</h3><p>${EXAM} questions from everything you learned. ${PASS} right answers make you a Master.</p><div class="missions">${card(28, 'Master exam', 'Open')}</div></div>`;
}

/* ---------- films ---------- */
const synth = window.speechSynthesis; let talk = false;
function hush() { talk = false; try { synth?.cancel(); } catch (e) {} }
function speak(t) {
  hush(); if (!voice || TQ.audio.muted || !synth || !window.SpeechSynthesisUtterance) return;
  try { const u = new SpeechSynthesisUtterance(t), v = synth.getVoices(), pick = v.find(x => /en[-_]IN/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)); if (!v.length) return; if (pick) { u.voice = pick; u.lang = pick.lang; } u.rate = .95; u.onend = u.onerror = () => { talk = false; }; talk = true; synth.speak(u); } catch (e) { talk = false; }
}
let endFilm = null;
function film(m, name, lines, then) {
  show('film'); $('f-name').textContent = name; $('b-voice').textContent = voice ? 'Voice on' : 'Voice off'; TQ.audio.music('film'); TQ.audio.play('whoosh');
  $('f-dots').innerHTML = lines.map(() => '<b></b>').join('');
  const flat = $('flat'); flat.hidden = TQ.film.ok;
  endFilm = () => { endFilm = null; TQ.film.stop(); hush(); then(); };
  TQ.film.play(m, lines, { hold:() => talk, end:() => endFilm && endFilm(),
    caption(t, n) { const p = $('f-text'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; p.textContent = t; [...$('f-dots').children].forEach((b, i) => b.classList.toggle('on', i <= n)); speak(t);
      if (!TQ.film.ok) { const [g, w, h] = fit(flat), s = Math.min(w / 1.2, h * 1.2); TQ.drawChip(g, (w - s) / 2, (h - s * .75) / 2, s, s * .75, m === 0 || m === 99 ? 9 : stepOf(m) - 1 + (n > 1 ? 1 : 0)); } } });
}
const label = m => m === 0 ? TQ.school.title : `Mission ${m}: ${TQ.lesson(m).title}`;
function open(m) {                                       // film first, then the lesson
  run.at = m; if (m === 28) return startExam();
  film(m, m ? `${TQ.chips[chipOf(m)].name}. ${label(m)}` : 'Welcome', TQ.lesson(m).film, () => brief(m));
}
function brief(m) {
  run.at = m; const l = TQ.lesson(m);
  $('br-h').textContent = label(m); $('br-what').textContent = l.film.join(' ');
  $('br-words').innerHTML = l.words.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('br-goal').textContent = l.goal; $('br-play').textContent = m ? TQ.steps[stepOf(m) - 1].play : l.play; show('brief');
}

/* ---------- playing a mission ---------- */
function begin() {
  const m = run.at, lvl = chipOf(m), d = PACE[lvl];
  st = { live:true, paused:false, ready:1.3, stage:TQ.stages[stepOf(m)], points:0, pops:[], bits:[], flash:0, left:0, total:0, fin:null };
  st.total = st.left = (st.stage.time || 0) * d.time;
  const me = st;
  me.g = {                                               // what a stage is allowed to do to the game
    lvl, speed:d.speed, ease:d.time,
    say(t, bad) { $('say-t').textContent = t; $('say').className = bad ? 'bad' : ''; },
    sound:n => TQ.audio.play(n),
    points(n, x, y) { me.points += n; if (x !== undefined) { me.pops.push({ x, y, t:0, s:(n > 0 ? '+' : '') + n }); if (n > 0) burst(x, y, ['#ffc93c', '#fff', '#56d694'], 22, 260); } hud(); },
    spend(sec) { if (me.total) me.left = Math.max(.1, me.left - sec); },
    refresh:tools,
    mistake(why) {                                       // costs one life. Returns true if the game ended.
      if (!me.live) return true;
      run.lives--; me.flash = 1; TQ.audio.play('bad'); this.say(why + ' You lost one life.', true); burst(360, 270, ['#ff6159', '#ffb1ab'], 40, 420);
      if (!calm) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
      hud(); if (run.lives <= 0) { gameOver(why); return true; } return false;
    },
    win(q, msg) { if (me.live && !me.fin) { me.fin = { t:1.1, q:TQ.clamp(q, 0, 1), msg }; TQ.audio.play('win'); for (let i = 0; i < 5; i++) burst(100 + i * 130, 200 + (i % 2) * 90, ['#ffc93c', '#56d694', '#55a8ff', '#ff6aa0', '#fff'], 34, 380); } }
  };
  $('h-name').textContent = label(m); $('h-rank').textContent = run.free ? '' : TQ.ranks[rankOf(run.done)][1]; $('modal').hidden = true;
  show('play'); st.live = true;
  me.g.say(TQ.lesson(m).goal); st.stage.start(me.g); tools(); hud(); meters(true); fitBoard();
  board.focus({ preventScroll:true }); TQ.audio.music('play');
}
function fitBoard() { const r = board.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); board.width = Math.max(1, Math.round(r.width * k)); board.height = Math.max(1, Math.round(r.height * k)); }
function burst(x, y, cols, n, v) { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (.3 + Math.random()); st.bits.push({ x, y, vx:Math.cos(a) * s, vy:Math.sin(a) * s - 90, t:0, l:.6 + Math.random() * .6, r:3 + Math.random() * 5, c:cols[i % cols.length] }); } }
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
  if (!st || !st.live || st.paused || st.fin) return;
  modal('Paused', $('br-play').textContent, [['Resume', resume], ['Restart mission', begin], ['Career map', () => show('map')]]);
}
function timeUp() {
  run.lives--; TQ.audio.play('bad'); hud();
  if (run.lives <= 0) return gameOver('Time is over.');
  modal('Time is over', `You lost one life. ${run.lives} left. ${TQ.lesson(run.at).goal}`, [['Try again', begin], ['Read the lesson', () => brief(run.at)]]);
}
function finish({ q, msg }) {
  st.live = false;
  const m = run.at, l = TQ.lesson(m), stars = q >= .75 ? 3 : q >= .4 ? 2 : 1;
  const rows = [['Mission done', 500], ['Quality of your work', Math.round(q * 400)]];
  if (st.total) rows.push(['Time left', Math.round(st.left / st.total * 300)]);
  if (st.points) rows.push(['Bonus', st.points]);
  const sum = Math.max(0, rows.reduce((a, r) => a + r[1], 0)), gain = Math.max(0, sum - run.got[m]), first = !run.stars[m];   // playing again only adds the improvement
  run.got[m] += gain; run.score += gain; run.stars[m] = Math.max(run.stars[m], stars);
  quiz = { left:l.quiz.length, first, before:run.done }; if (!run.free) run.done = Math.max(run.done, m + 1);
  const back = run.lives < 3; if (back) run.lives++;
  record(); saveRun();
  $('r-h').textContent = `${l.title}: done!`; $('r-stars').innerHTML = starSvg(stars);
  $('r-msg').textContent = msg + (back ? ' You got one life back.' : '');
  $('r-table').innerHTML = [...rows, ['Total', sum]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  $('r-real').textContent = l.job; $('r-tools').textContent = m ? TQ.steps[stepOf(m) - 1].tools : '';
  $('quiz').innerHTML = l.quiz.map((x, n) => `<div data-q="${n}"><p>${x.q}</p>${options(x)}</div>`).join('');
  $('b-next').disabled = true; $('b-next').textContent = 'Answer both questions first'; show('result');
}
const options = x => TQ.shuffle(x.a.map((_, k) => k)).map(k => `<button data-a="${k}">${x.a[k]}</button>`).join('');
function mark(box, x, b) {                               // shows right and wrong, returns true if right
  box.dataset.done = 1; const ok = b.dataset.a === '0';  // the first answer in the list is the correct one
  box.querySelectorAll('button').forEach(o => { o.disabled = true; if (o.dataset.a === '0') o.classList.add('right'); });
  if (!ok) b.classList.add('wrong'); TQ.audio.play(ok ? 'good' : 'bad');
  const p = document.createElement('p'); p.className = 'why'; p.textContent = (ok ? 'Correct! ' : 'Not this one. ') + x.why; box.append(p); return ok;
}
function answer(b) {
  if (b.closest('#exam')) return examAnswer(b);
  const box = b.closest('[data-q]'); if (box.dataset.done) return;
  const ok = mark(box, TQ.lesson(run.at).quiz[box.dataset.q], b);
  if (quiz.first) { run.asked++; if (ok) { run.score += 100; run.right++; } }
  record(); saveRun();
  if (!--quiz.left) { $('b-next').disabled = false; $('b-next').textContent = run.free ? 'Back to missions' : 'Continue'; }
}
function next() {
  if (run.free) { run.lives = 3; run.score = 0; return show('map'); }
  const go = () => { if (run.at + 1 <= run.done) { if (run.at > 0 && run.at % 9 === 0 && run.at < 27) TQ.chip.macros = TQ.chip.straps = null; open(run.at + 1); } else show('map'); };
  rankOf(run.done) > rankOf(quiz.before) ? rankUp(go) : go();
}
let afterRank = null;
function rankUp(then) {
  const r = rankOf(run.done); afterRank = then; show('rank'); TQ.audio.music('film'); TQ.audio.play('boom');
  $('k-old').textContent = 'Promotion! Your new rank:'; $('k-name').textContent = TQ.ranks[r][1];
  $('k-msg').textContent = r === 10 ? 'You reached the top of the career.' : `Next goal: ${TQ.ranks[r + 1][1]}.`; TQ.film.medal(r); $('b-rank').focus({ preventScroll:true });
}

/* ---------- the Master exam ---------- */
function startExam() {
  const all = [...TQ.exam, ...TQ.shuffle(TQ.missions.flat().flatMap((l, i) => l.quiz.map(q => ({ ...q, m:i + 1 })))).slice(0, EXAM - TQ.exam.length)];
  exam = { list:TQ.shuffle(all), n:0, right:0, miss:[] }; show('exam'); ask();
}
function ask() { const x = exam.list[exam.n]; $('x-n').textContent = `Question ${exam.n + 1} of ${EXAM}. Right so far: ${exam.right}`; $('x-bar').style.transform = `scaleX(${exam.n / EXAM})`; $('x-q').innerHTML = `<p>${x.q}</p><div data-q="0">${options(x)}</div>`; }
function examAnswer(b) {
  const box = b.closest('[data-q]'); if (box.dataset.done) return; const x = exam.list[exam.n];
  if (mark(box, x, b)) exam.right++; else exam.miss.push(x);
  const n = document.createElement('button'); n.className = 'main'; n.id = 'x-next'; n.textContent = exam.n + 1 < EXAM ? 'Next question' : 'See the result'; n.onclick = () => { if (++exam.n < EXAM) ask(); else examEnd(); }; $('x-q').append(n); n.focus({ preventScroll:true });
}
function examEnd() {
  const ok = exam.right >= PASS; $('x-bar').style.transform = 'scaleX(1)'; $('x-n').textContent = `${exam.right} of ${EXAM}`;
  if (ok && !run.free) { const first = run.done < 29; if (first) { run.score += exam.right * 50; run.done = 29; record(); saveRun(); return rankUp(ending); } return ending(); }
  $('x-q').innerHTML = `<p>${ok ? 'You passed!' : `Not yet. You need ${PASS} right answers.`}</p>${exam.miss.length ? `<p>Read these again:</p><ul>${exam.miss.map(x => `<li><b>${x.q}</b><br>${x.a[0]}. ${x.why}</li>`).join('')}</ul>` : ''}<button id="x-again" class="main">Take the exam again</button><button data-go="map">Career map</button>`;
  $('x-again').onclick = startExam; TQ.audio.play(ok ? 'win' : 'over');
}
function ending() {
  film(99, 'Final film', ['Three chips are finished. They began as sand, and now they think.', 'From one small switch to a giant city, you planned every road.', 'You are now a Master Physical Designer in Tapeout Quest. Take this knowledge to a real design tool, and keep building.', 'A game by Swarup Kar.'], victory);
}
function victory() {
  const total = run.stars.reduce((a, b) => a + b, 0);
  $('w-msg').textContent = `You finished ${TQ.TOTAL + 1} missions, 3 chips and the Master exam.`;
  $('w-score').textContent = num(run.score); $('w-best').textContent = num(best); $('w-stars').textContent = `${total} of 84`; $('w-quiz').textContent = `${run.right} of ${run.asked}`;
  show('win'); TQ.film.title(); TQ.audio.play('win');
}
function gameOver(why) {
  st.live = false; TQ.audio.play('over');
  $('o-msg').textContent = `${why} You have no lives left. You were on ${label(run.at)}.`;
  const sum = run.score + Math.max(0, st.points); if (!run.free && sum > best) { best = sum; save('tq2-best', best); }
  $('o-score').textContent = num(sum); $('o-best').textContent = num(best);
  $('b-again').textContent = run.free ? 'Back to missions' : 'Restart the career'; $('b-retry').textContent = run.free || !run.score ? 'Try this mission again' : 'Try again (costs 20% of your score)';
  show('over');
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
  if (st.paused || st.ready || st.fin) return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;   // let a focused button work
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  held.add(e.code); st.stage.key?.(e.code, true, e.repeat);
});
addEventListener('keyup', e => { if (held.delete(e.code) && st?.live) st.stage.key?.(e.code, false); });
addEventListener('blur', () => { keysUp(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
let down = false;
function point(type, e) {
  if (!st?.live || st.paused || st.ready || st.fin) return;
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
  if (b.dataset.go) { TQ.audio.play('click'); if (b.dataset.go === 'title') { run = null; } return show(b.dataset.go); }
  if (b.dataset.mission) { TQ.audio.play('click'); if (run.free) { run.lives = 3; run.score = 0; } return open(+b.dataset.mission); }
  if (b.dataset.a !== undefined) return answer(b);
  if (b.dataset.tool !== undefined && st.live && !st.paused && !st.ready && !st.fin) { st.stage.tools[b.dataset.tool].fn.call(st.stage); if (st.live) { tools(); if (e.detail) board.focus({ preventScroll:true }); } }
});
const fresh = () => { TQ.chip.macros = TQ.chip.straps = null; run = newRun(false); saveRun(); open(0); };
$('b-start').onclick = e => { const b = e.currentTarget; if (saved() && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to erase your progress'; return; } fresh(); };
$('b-continue').onclick = () => { const o = saved(); if (!o) return title(); run = o.run; if (!(run.lives > 0)) run.lives = 3; Object.assign(TQ.chip, o.chip); run.at = Math.min(run.done, 28); show('map'); };
$('b-practice').onclick = () => { run = newRun(true); TQ.chip.macros = TQ.chip.straps = null; run.at = 9; show('map'); };
$('b-book').onclick = () => show('book'); $('b-film').onclick = () => open(run.at);
$('b-play').onclick = begin; $('b-next').onclick = next; $('b-pause').onclick = pause; $('b-mute').onclick = mute; $('b-rank').onclick = () => afterRank && afterRank();
$('b-skip').onclick = () => endFilm && endFilm();
$('b-voice').onclick = () => { voice = !voice; save('tq2-voice', voice); $('b-voice').textContent = voice ? 'Voice on' : 'Voice off'; voice ? speak($('f-text').textContent) : hush(); };
$('b-again').onclick = () => { if (run.free) { run.lives = 3; run.score = 0; show('map'); } else fresh(); };
$('b-retry').onclick = () => { run.score = run.free ? 0 : Math.floor(run.score * .8); run.lives = 3; begin(); };
$('b-replay').onclick = () => { run = null; show('title'); };
addEventListener('keydown', e => { if (document.body.dataset.screen !== 'film' || e.ctrlKey || e.metaKey) return; if (e.code === 'Escape') endFilm && endFilm(); else if ((e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') && e.target.tagName !== 'BUTTON') { e.preventDefault(); TQ.film.skip(); } });

/* ---------- lessons and word book ---------- */
{
  const all = [TQ.school, ...TQ.missions.flat()], words = [...new Map(all.flatMap(l => l.words).map(w => [w[0], w])).values()].sort((a, b) => a[0].localeCompare(b[0]));
  const list = () => { const q = $('find').value.trim().toLowerCase(), hit = words.filter(w => (w[0] + ' ' + w[1]).toLowerCase().includes(q)); $('words').innerHTML = hit.map(w => `<div><dt>${w[0]}</dt><dd>${w[1]}</dd></div>`).join('') || '<div>No word found. Try a shorter word.</div>'; };
  $('find').oninput = list; list();
  $('pages').innerHTML = all.map((l, i) => `<details><summary>${i ? `${i}. ${l.title} (${TQ.steps[(i - 1) % 9].name}, ${TQ.chips[chipOf(i)].name})` : l.title}</summary><p>${l.film.join(' ')}</p><dl>${l.words.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p><b>In a real company:</b> ${l.job}</p>${i ? `<p class="small">${TQ.steps[(i - 1) % 9].tools}</p>` : ''}</details>`).join('');
}

/* ---------- the loop ---------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!st || !st.live || document.body.dataset.screen !== 'play') return;
  if (st.fin) { if ((st.fin.t -= dt) <= 0) return finish(st.fin); }
  else if (!st.paused && st.ready) st.ready = Math.max(0, st.ready - dt);
  else if (!st.paused) {
    if (st.total) { const was = Math.ceil(st.left); st.left -= dt; if (st.left < 10 && Math.ceil(st.left) < was) TQ.audio.play('tick'); }
    st.stage.update(dt);
    if (!st.live) return;
    if (!st.fin && st.total && st.left <= 0) { st.left = 0; timeUp(); if (!st.live) return; }
    meters();
  }
  const part = st.total ? st.left / st.total : st.stage.progress();
  $('h-bar').style.transform = `scaleX(${part})`;
  $('h-bar').parentNode.classList.toggle('low', !!st.total && part < .2);
  $('h-time').textContent = st.total ? `Time left: ${Math.ceil(st.left)} s` : st.stage.progressText();
  pen.setTransform(board.width / 720, 0, 0, board.height / 540, 0, 0); st.stage.draw(pen);
  for (const b of st.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 520 * dt; pen.globalAlpha = Math.max(0, 1 - b.t / b.l); pen.fillStyle = b.c; pen.fillRect(b.x - b.r / 2, b.y - b.r / 2, b.r, b.r); } st.bits = st.bits.filter(b => b.t < b.l);
  for (const p of st.pops) { p.t += dt; pen.globalAlpha = Math.max(0, 1 - p.t); TQ.d.text(pen, p.s, p.x, p.y - 20 - p.t * 40, '#fff', 30, 'center', 800); }
  pen.globalAlpha = 1; st.pops = st.pops.filter(p => p.t < 1);
  if (st.flash > 0) { pen.fillStyle = `rgba(255,70,70,${st.flash * .45})`; pen.fillRect(0, 0, 720, 540); st.flash -= dt * 2.5; }
  const big = (t, u, col) => { pen.fillStyle = 'rgba(18,10,38,.45)'; pen.fillRect(0, 0, 720, 540); pen.save(); pen.translate(360, 270); pen.scale(u, u); pen.lineWidth = 12; pen.strokeStyle = '#120a26'; pen.font = '800 92px Saira, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.strokeText(t, 0, 0); TQ.d.text(pen, t, 0, 0, col, 92, 'center', 800); pen.restore(); };
  if (st.ready) big(st.ready > .45 ? 'Ready' : 'Go!', calm ? 1 : 1 + (st.ready > .45 ? st.ready - .45 : st.ready) * .35, '#fff'); if (st.fin) big('Done!', calm ? 1 : Math.min(1, .5 + (1.1 - st.fin.t) * 3), '#ffc93c');
}
requestAnimationFrame(frame);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (document.body.dataset.screen === 'play') fitBoard(); }, 120); });
title();
TQ.peek = () => ({ run, st, best, exam });               // used only by the automatic tests
}
