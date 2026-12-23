/* audio.js: all sounds are made in the browser with Web Audio, so there are no sound files. */
TQ.audio = (() => {
  let ctx, master, musicGain, timer, step = 0;
  let muted = false;
  try { muted = localStorage.getItem('tq-muted') === '1'; } catch (e) {}
  function wake() {                       // browsers only allow sound after a click or key press
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  function tone(freq, at, len, type = 'triangle', vol = 0.3, to = master, slide = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  function swell(freq, at, len, vol) {     // a slow, soft note for the films
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at;
    o.type = 'sawtooth'; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.setValueAtTime(200, t); f.frequency.linearRampToValueAtTime(1100, t + len * .5); f.frequency.linearRampToValueAtTime(200, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .35); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(f).connect(g).connect(musicGain); o.start(t); o.stop(t + len + .05);
  }
  const fx = {
    click: () => tone(520, 0, 0.06, 'square', 0.08),
    step:  () => tone(340, 0, 0.04, 'square', 0.05),
    good:  () => { tone(660, 0, 0.1); tone(990, 0.07, 0.16); },
    bad:   () => tone(220, 0, 0.32, 'sawtooth', 0.22, master, 70),
    win:   () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.28)),
    over:  () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.34, 'sawtooth', 0.16)),
    whoosh:() => { const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / a.length) ** 2; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(200, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + .8); g.gain.value = .3; n.buffer = b; n.connect(f).connect(g).connect(master); n.start(); },
    boom:  () => { tone(70, 0, 1.4, 'sine', .9, master, 28); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .1 + i * .09, .9, 'triangle', .2)); },
    tick:  () => tone(880, 0, 0.05, 'square', 0.06)
  };
  const tune = [0, 7, 12, 7, 3, 10, 15, 10, 5, 12, 17, 12, 3, 10, 14, 10];
  const chords = [[0, 7, 12, 16], [-4, 3, 8, 12], [-7, 0, 5, 12], [-2, 5, 10, 14]];
  function music(kind) {                  // kind: '' (stop), 'play' or 'film'
    clearInterval(timer); timer = 0;
    if (!kind || !wake()) return;
    if (kind === 'film') {
      const pad = () => { if (muted || document.hidden) return; chords[step++ % 4].forEach((n, i) => { swell(98 * 2 ** (n / 12), i * .12, 5.4, .34); swell(98.6 * 2 ** (n / 12), i * .12, 5.4, .2); }); tone(49, 0, 2.6, 'sine', .9, musicGain); };
      pad(); timer = setInterval(pad, 4600); return;
    }
    timer = setInterval(() => {
      if (muted || document.hidden) return;
      const n = tune[step % 16];
      tone(196 * 2 ** (n / 12), 0, 0.22, 'triangle', 0.5, musicGain);
      if (step % 8 === 0) tone(98 * 2 ** ((step % 16 ? 5 : 0) / 12), 0, 0.7, 'sine', 0.8, musicGain);
      step++;
    }, 230);
  }
  return {
    wake, music,
    play(name) { if (!muted && wake()) fx[name](); },
    get muted() { return muted; },
    toggle() {
      muted = !muted; wake();
      if (master) master.gain.value = muted ? 0 : 0.5;
      try { localStorage.setItem('tq-muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    }
  };
})();
