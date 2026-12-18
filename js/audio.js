'use strict';
/* Procedural audio: all SFX and music are synthesized with WebAudio (no asset files). */
const Sfx = (() => {
  let ctx = null, master, sfxG, musG, noiseBuf;
  const last = {};
  const GAP = { shoot: 45, meow: 140, pop: 40, cannon: 60, zap: 70, pickup: 35, boom: 70, snap: 60, splash: 80, hit: 50, sniper: 80, rocket: 80, bonk: 300 };
  const S = () => (window.Save && Save.data ? Save.data.settings : { sfx: true, music: true });

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    sfxG = ctx.createGain(); sfxG.connect(master);
    musG = ctx.createGain(); musG.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
    if (!timer) timer = setInterval(sched, 25);
  }
  function apply() {
    if (!ctx) return;
    sfxG.gain.value = S().sfx ? 0.9 : 0;
    musG.gain.value = S().music ? 0.16 : 0;
  }
  function tone(type, f0, f1, dur, vol, delay, dest) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG);
    o.start(t); o.stop(t + dur + 0.03);
    return o;
  }
  function noise(dur, vol, ftype, freq, delay, dest, f1) {
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype || 'lowpass'; f.frequency.setValueAtTime(freq || 1000, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function meowAt(p, vol, delay) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(420 * p, t);
    o.frequency.linearRampToValueAtTime(720 * p, t + 0.12);
    o.frequency.linearRampToValueAtTime(380 * p, t + 0.38);
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(900 * p, t); f.frequency.linearRampToValueAtTime(1800 * p, t + 0.12); f.frequency.linearRampToValueAtTime(700 * p, t + 0.38);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(f); f.connect(g); g.connect(sfxG); o.start(t); o.stop(t + 0.45);
  }
  const arp = (notes, step, type, vol, dur) => notes.forEach((f, i) => tone(type || 'triangle', f, 0, dur || 0.16, vol || 0.12, i * step));

  const LIB = {
    click() { tone('sine', 900, 0, 0.04, 0.08); },
    squeak() { tone('sine', 1700, 2700, 0.07, 0.12); tone('sine', 2500, 1500, 0.09, 0.1, 0.07); },
    meow(p) { meowAt(p || 1, 0.13); },
    roar() { meowAt(0.35, 0.3); noise(0.9, 0.25, 'lowpass', 400, 0, null, 120); tone('sawtooth', 90, 45, 0.9, 0.18); },
    shoot() { tone('square', 760, 320, 0.05, 0.035); },
    cannon() { tone('sine', 240, 70, 0.16, 0.2); noise(0.08, 0.08, 'lowpass', 900); },
    pop() { noise(0.05, 0.08, 'highpass', 2500); },
    hit() { tone('triangle', 300, 150, 0.05, 0.06); },
    boom() { noise(0.5, 0.35, 'lowpass', 900, 0, null, 100); tone('sine', 150, 35, 0.45, 0.3); },
    zap() { for (let i = 0; i < 3; i++) tone('sawtooth', 600 + Math.random() * 1400, 200 + Math.random() * 300, 0.06, 0.05, i * 0.04); },
    snap() { noise(0.05, 0.3, 'highpass', 2200); tone('square', 320, 90, 0.07, 0.12); },
    splash() { noise(0.3, 0.14, 'bandpass', 1600, 0, null, 500); },
    sniper() { noise(0.14, 0.3, 'highpass', 900); tone('sawtooth', 1000, 90, 0.18, 0.07); },
    rocket() { noise(0.35, 0.12, 'bandpass', 500, 0, null, 2000); },
    stink() { noise(0.25, 0.05, 'lowpass', 300); },
    pickup() { tone('triangle', 880, 0, 0.06, 0.13); tone('triangle', 1320, 0, 0.1, 0.13, 0.05); },
    gold() { arp([988, 1319, 1568, 1976], 0.05, 'triangle', 0.12, 0.12); },
    coin() { tone('square', 1200, 0, 0.05, 0.06); tone('square', 1800, 0, 0.14, 0.06, 0.05); },
    build() { tone('square', 180, 90, 0.08, 0.13); noise(0.07, 0.15, 'bandpass', 900); tone('triangle', 600, 900, 0.1, 0.1, 0.08); },
    upgrade() { arp([523, 659, 784, 1047], 0.06, 'triangle', 0.12, 0.14); },
    sell() { tone('triangle', 900, 400, 0.18, 0.12); LIB.coin(); },
    hurt() { tone('sine', 130, 45, 0.3, 0.35); noise(0.18, 0.2, 'lowpass', 500); tone('sine', 1500, 900, 0.12, 0.08, 0.05); },
    bonk() { tone('square', 420, 140, 0.12, 0.1); LIB.squeak(); },
    towerHit() { tone('square', 200, 100, 0.08, 0.07); },
    broken() { noise(0.3, 0.2, 'lowpass', 1200, 0, null, 200); tone('triangle', 300, 80, 0.3, 0.1); },
    laser() { tone('sawtooth', 1800, 300, 0.25, 0.06); tone('sine', 2400, 600, 0.25, 0.05); },
    hairball() { noise(0.12, 0.1, 'lowpass', 600); tone('sine', 200, 90, 0.1, 0.06); },
    waveStart() { tone('sawtooth', 392, 0, 0.18, 0.08); tone('sawtooth', 523, 0, 0.32, 0.08, 0.18); tone('square', 196, 0, 0.5, 0.05); },
    waveClear() { arp([523, 659, 784, 1047, 1319], 0.08, 'triangle', 0.13, 0.2); },
    victory() { arp([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.12, 'square', 0.07, 0.25); arp([262, 330, 392, 523], 0.24, 'triangle', 0.1, 0.4); },
    defeat() { arp([523, 494, 466, 440, 330], 0.2, 'triangle', 0.13, 0.3); meowAt(0.8, 0.15, 1.0); },
    ability() { tone('sine', 400, 1300, 0.22, 0.13); tone('triangle', 800, 1600, 0.2, 0.06, 0.05); },
    heal() { arp([660, 880, 1100, 1320], 0.06, 'sine', 0.12, 0.2); },
    dash() { noise(0.3, 0.15, 'bandpass', 800, 0, null, 3000); LIB.squeak(); },
    reward() { arp([784, 988, 1175, 1568], 0.07, 'square', 0.06, 0.12); },
    card() { tone('triangle', 500, 900, 0.1, 0.1); },
  };
  function play(name, a) {
    if (!ctx || !S().sfx || !LIB[name]) return;
    const now = performance.now(), gap = GAP[name] || 25;
    if (last[name] && now - last[name] < gap) return;
    last[name] = now;
    try { LIB[name](a); } catch (e) { /* ignore */ }
  }

  /* ---------- tiny sequencer for music ---------- */
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const TRACKS = {
    menu:   { bpm: 92,  roots: [48, 45, 41, 43], minor: [0, 1, 0, 0], lead: [0, -1, 2, -1, 1, -1, 2, 3, 4, -1, 2, -1, 1, -1, 0, -1], drums: 'k.......s.......' },
    battle: { bpm: 112, roots: [48, 45, 41, 43], minor: [0, 1, 0, 0], lead: [0, 2, 1, 2, 3, 2, 1, -1, 4, 3, 2, 1, 2, -1, 0, -1], drums: 'k...s...k.k.s...' },
    boss:   { bpm: 148, roots: [45, 45, 41, 40], minor: [1, 1, 0, 0], lead: [4, -1, 3, 4, -1, 2, 3, -1, 0, -1, 1, 2, -1, 3, 2, 1], drums: 'k.k.s.k.k.k.s.ks' },
  };
  let track = null, step = 0, nextT = 0, timer = null;
  function chordNotes(root, minor) { return [root, root + (minor ? 3 : 4), root + 7, root + 12, root + (minor ? 15 : 16)]; }
  function playStep(tr, s, t) {
    const bar = Math.floor(s / 16) % 4, st = s % 16;
    const root = tr.roots[bar], cn = chordNotes(root, tr.minor[bar]);
    const sixteenth = 60 / tr.bpm / 4;
    const note = (m, type, vol, dur) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = mtof(m);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musG); o.start(t); o.stop(t + dur + 0.02);
    };
    // bass
    const bassHit = track === 'boss' ? st % 2 === 0 : (st === 0 || st === 6 || st === 8 || st === 12);
    if (bassHit) note(root - 12 + (st === 8 && track !== 'boss' ? 7 : 0), track === 'boss' ? 'sawtooth' : 'triangle', 0.5, sixteenth * 1.8);
    // lead
    const li = tr.lead[st];
    if (li >= 0 && (track !== 'menu' || st % 2 === 0)) note(cn[li] + 12, track === 'boss' ? 'square' : 'triangle', track === 'boss' ? 0.12 : 0.22, sixteenth * 1.6);
    // drums
    const d = tr.drums[st];
    if (d === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); o.connect(g); g.connect(musG); o.start(t); o.stop(t + 0.15); }
    if (d === 's') { const sN = ctx.createBufferSource(); sN.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500; const g = ctx.createGain(); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); sN.connect(f); f.connect(g); g.connect(musG); sN.start(t, Math.random() * 0.5); sN.stop(t + 0.13); }
    if (st % 4 === 2 && track !== 'menu') { const sN = ctx.createBufferSource(); sN.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); sN.connect(f); f.connect(g); g.connect(musG); sN.start(t, Math.random() * 0.5); sN.stop(t + 0.05); }
  }
  function sched() {
    if (!ctx || !track || !S().music) return;
    const tr = TRACKS[track], dt = 60 / tr.bpm / 4;
    if (nextT < ctx.currentTime - 0.2) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.12) { playStep(tr, step, nextT); nextT += dt; step = (step + 1) % 64; }
  }
  function music(name) {
    if (track === name) return;
    track = name; step = 0;
    if (ctx) nextT = ctx.currentTime + 0.08;
  }
  return { init, play, music, apply, get track() { return track; } };
})();

function vibe(ms) {
  try { if (Save.data.settings.vibe && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
}
