'use strict';
/* =========================================================
   MOUSE VS. CATS — core engine
   Prepare → Build → Start wave → Fight → Collect → Upgrade → Repeat
   ========================================================= */

class PathLine {
  constructor(pts) {
    this.pts = pts.map(p => ({ x: p[0], y: p[1] }));
    this.seg = []; this.total = 0;
    for (let i = 0; i < this.pts.length - 1; i++) {
      const a = this.pts[i], b = this.pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y);
      this.seg.push({ a, b, l, start: this.total }); this.total += l;
    }
    // first visible point (for spawn warning markers)
    this.entry = this.at(0);
    for (let d = 0; d < this.total; d += 4) { const q = this.at(d); if (q.x > 14 && q.x < W - 14 && q.y > 14 && q.y < H - 14) { this.entry = q; break; } }
  }
  at(d) {
    const segs = this.seg;
    let s = segs[0];
    if (d > 0) { s = segs[segs.length - 1]; for (const sg of segs) { if (d <= sg.start + sg.l) { s = sg; break; } } }
    const k = Math.max(0, Math.min(1, (d - s.start) / s.l));
    return { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k, dx: (s.b.x - s.a.x) / s.l, dy: (s.b.y - s.a.y) / s.l };
  }
}

/* Auto-generate tower pads alongside each path */
function genSlots(paths) {
  const slots = [];
  const ok = (x, y) => {
    if (x < 22 || x > W - 22 || y < 26 || y > H - 22) return false;
    if (Math.hypot(x - BASE.x, y - BASE.y) < 66) return false;
    for (const p of paths) for (const s of p.seg) if (distToSeg(x, y, s.a, s.b) < 31) return false;
    for (const s of slots) if (Math.hypot(s.x - x, s.y - y) < 46) return false;
    return true;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (const p of paths) {
      for (let d = p.total - 50; d > 10; d -= 34) {
        const q = p.at(d);
        for (const side of [1, -1]) {
          const off = 40 + pass * 10;
          const x = q.x - q.dy * off * side, y = q.y + q.dx * off * side;
          if (ok(x, y)) slots.push({ x: Math.round(x), y: Math.round(y), tower: null });
        }
      }
    }
  }
  return slots.slice(0, 24);
}

function baseMods() {
  return {
    dmg: 1, rate: 1, range: 1, tdmg: {}, trate: {}, tsplash: {}, tstun: {}, tpush: {}, trange: {},
    stun: 0, crit: 0.03, critMul: 2, killBonus: 0, chain: 0, slowBonus: 0, slowDur: 1, slowVuln: 0, stunVuln: 0,
    burn: 0, explodeOnKill: 0, interest: 0, baseRegen: 0, mouseDmg: 1, mouseRate: 1, mouseSpeed: 1, magnet: 1,
    cdr: 1, execute: 0, golden: 1, costMul: 1, towerHp: 1, selfRepair: 0, giant: 0, cheese: 1, trapMulti: 1,
    acornSplit: 0, sprinkChill: 0, pierce: 0, sniperCrit: 0, cluster: 0, espeed: 1, ehp: 1, dashCd: 1,
  };
}

function towerStats(type, lvl, m, mastery) {
  const d = TOWERS[type], gr = d.grow || {}, L = lvl - 1;
  const mm = 1 + 0.1 * (mastery || 0), mr = 1 + 0.04 * (mastery || 0);
  return {
    dmg: d.dmg * (1 + (gr.dmg || 0) * L) * mm * m.dmg * (m.tdmg[type] || 1),
    rate: d.rate * Math.pow(1 - (gr.rate || 0), L) / (m.rate * (m.trate[type] || 1) * mr),
    range: d.range * (1 + (gr.range || 0) * L) * m.range * (m.trange[type] || 1),
    splash: (d.splash || 0) * (1 + (gr.splash || 0) * L) * (m.tsplash[type] || 1),
    stun: (d.stun || 0) * (1 + (gr.stun || 0) * L) * (m.tstun[type] || 1),
    slow: d.slow ? Math.min(0.8, d.slow * (1 + (gr.slow || 0) * L) + m.slowBonus) : 0,
    slowDur: (d.slowDur || 0) * m.slowDur,
    push: (d.push || 0) * (1 + (gr.push || 0) * L) * (m.tpush[type] || 1),
    chains: d.chains ? d.chains + (lvl >= 3 ? 1 : 0) + (lvl >= 4 ? 1 : 0) + m.chain : 0,
    projSpeed: d.projSpeed || 300,
    hp: 100 * (1 + 0.3 * L) * m.towerHp,
  };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Game {
  constructor(cfg, canvas, ui) {
    this.cfg = cfg;
    this.ui = ui || { banner() {}, toast() {}, showUpgrades() {}, showResult() {}, closeSheet() {}, refreshSheet() {}, damageFlash() {}, tutorial() {} };
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    const S = Save.data;
    this.S = S;
    // ---- mode setup ----
    let mapId = cfg.map || 'meadow';
    this.targetWaves = 0; this.stageHp = 1; this.challenge = null;
    if (cfg.mode === 'campaign') { const st = STAGES[cfg.stage]; mapId = st.map; this.targetWaves = st.waves; this.stageHp = st.hp; }
    if (cfg.mode === 'challenge') { this.challenge = CHALLENGES.find(c => c.id === cfg.challenge); this.targetWaves = this.challenge.waves; }
    this.mapId = mapId;
    this.mapDef = MAPS[mapId];
    this.paths = this.mapDef.paths.map(p => new PathLine(p));
    this.slots = genSlots(this.paths);
    // ---- modifiers (meta + character + challenge) ----
    const m = this.mods = baseMods();
    const rooms = S.rooms;
    m.costMul *= 1 - 0.04 * rooms.workshop;
    const mouseId = S.mouse;
    if (mouseId === 'brie') { m.mouseSpeed *= 1.25; m.magnet *= 1.5; }
    if (mouseId === 'prof') m.cdr *= 0.75;
    if (mouseId === 'cheddar') m.mouseDmg *= 2.5;
    if (mouseId === 'shadow') { m.crit += 0.08; m.dashCd = 0.5; }
    const ch = this.challenge ? this.challenge.mods : {};
    if (ch.espeed) m.espeed = ch.espeed;
    if (ch.cheese) m.cheese = ch.cheese;
    if (ch.ehp) m.ehp = ch.ehp;
    if (ch.dmg) m.dmg *= ch.dmg;
    this.maxTowers = ch.maxTowers || 99;
    // ---- state ----
    const baseHp = ch.baseHp || (20 + rooms.walls * 4 + (mouseId === 'cheddar' ? 5 : 0));
    this.base = { hp: baseHp, max: baseHp, hitT: 0 };
    this.cheese = 150 + rooms.storage * 25 + (cfg.mode === 'bossrush' ? 300 : 0);
    this.wave = 0; this.effWave = 1; this.phase = 'prep'; this.prepT = null;
    this.queue = []; this.waveT = 0; this.pending = null;
    this.towers = []; this.enemies = []; this.projs = []; this.parts = []; this.pickups = []; this.fx = []; this.texts = []; this.blockers = [];
    this.time = 0; this.speed = 1; this.paused = false; this.over = false; this.destroyed = false; this.choosing = false;
    this.offerT = 0; this.delayed = [];
    this.frenzyT = 0; this.shake = 0; this.placing = null; this.selected = null;
    this.perks = {}; this.rerolls = rooms.lab;
    this.stats = { kills: 0, bosses: 0, coins: 0, gears: 0, whiskers: 0, trophies: [], leaks: 0 };
    this.bossAlive = 0;
    const mouseDef = MICE[mouseId] || MICE.squeak, skin = SKINS[S.skin] || SKINS.none;
    this.mouse = {
      x: BASE.x, y: BASE.y + 50, tx: BASE.x, ty: BASE.y + 50, r: 9, speed: 125, dmg: 8, rate: 0.42, range: 86,
      atkT: 0, stunT: 0, invT: 0, dashT: 0, face: 1, moving: false,
      fur: skin.fur || mouseDef.fur, alpha: skin.alpha, acc: mouseDef.acc, hat: skin.hat,
    };
    this.abilities = ABILITY_ORDER.filter(id => S.abilities.includes(id)).map(id => ({ id, cd: 0, max: 1 }));
    this.mastery = S.mastery;
    this.bg = canvas ? R.buildBackground(this.mapDef, this.paths, this.slots) : null;
    this.preparePending();
    if (canvas) this.resize();
  }

  /* ---------- layout ---------- */
  resize() {
    const cv = this.canvas, rect = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(rect.width * dpr)); cv.height = Math.max(1, Math.round(rect.height * dpr));
    const k = Math.min(rect.width / W, rect.height / H);
    this.view = { k: k * dpr, ox: (rect.width - W * k) / 2 * dpr, oy: (rect.height - H * k) / 2 * dpr, scale: k, offX: (rect.width - W * k) / 2, offY: (rect.height - H * k) / 2, rect };
  }
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect(), v = this.view;
    return { x: (clientX - rect.left - v.offX) / v.scale, y: (clientY - rect.top - v.offY) / v.scale };
  }

  /* ---------- economy ---------- */
  addCheese(n, show) { this.cheese += n; if (show) this.text(this.mouse.x, this.mouse.y - 22, `+${n}🧀`, '#ffd54f', 1.3); }
  costOf(type) { return Math.round(TOWERS[type].cost * this.mods.costMul); }
  upCost(t) { return t.lvl >= MAX_TOWER_LVL ? 0 : Math.round(TOWERS[t.type].cost * UPGRADE_COST_MUL[t.lvl - 1] * this.mods.costMul); }
  sellValue(t) { return Math.round(t.spent * 0.6); }

  build(slot, type) {
    if (slot.tower) return false;
    const cost = this.costOf(type);
    if (this.towers.length >= this.maxTowers) { this.ui.toast(`Tower limit reached (${this.maxTowers})!`); return false; }
    if (this.cheese < cost) { this.ui.toast('Not enough cheese! 🧀'); Sfx.play('hit'); return false; }
    this.cheese -= cost;
    const t = { type, lvl: 1, slot, x: slot.x, y: slot.y, ang: -Math.PI / 2, cd: 0.3, fireT: 9, spent: cost, target: null, broken: false, disT: 0, tmode: TOWERS[type].tmode || 'first', kills: 0, auraT: 0, popT: 0.35 };
    t.s = towerStats(type, 1, this.mods, this.mastery[type] || 0); t.hp = t.s.hp;
    slot.tower = t; this.towers.push(t);
    this.burst(slot.x, slot.y + 4, 14, '#c8a165', 70, 3, 0.5, 120);
    this.fx.push({ kind: 'ring', x: slot.x, y: slot.y, r0: 8, r1: 30, life: 0.35, max: 0.35, color: '255,255,255', w: 3 });
    Sfx.play('build'); vibe(15);
    this.placing = null;
    this.ui.tutorial('built');
    return true;
  }
  upgrade(t) {
    const cost = this.upCost(t);
    if (!cost) return false;
    if (this.cheese < cost) { this.ui.toast('Not enough cheese! 🧀'); return false; }
    this.cheese -= cost; t.spent += cost; t.lvl++;
    const ratio = t.hp / t.s.hp;
    t.s = towerStats(t.type, t.lvl, this.mods, this.mastery[t.type] || 0); t.hp = Math.max(t.hp, t.s.hp * ratio); t.broken = false;
    t.popT = 0.35;
    this.burst(t.x, t.y - 6, 20, '#ffe082', 110, 3, 0.7, -40, 'star');
    this.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: 10, r1: 40, life: 0.45, max: 0.45, color: '255,224,130', w: 4 });
    this.text(t.x, t.y - 26, `LEVEL ${t.lvl}!`, '#fff59d', 1.2);
    Sfx.play('upgrade'); vibe(20);
    return true;
  }
  sell(t) {
    const v = this.sellValue(t);
    this.cheese += v;
    t.slot.tower = null; this.towers = this.towers.filter(x => x !== t);
    if (this.selected === t) this.selected = null;
    this.burst(t.x, t.y, 16, '#a1887f', 90, 3, 0.5, 100);
    this.text(t.x, t.y - 20, `+${v}🧀`, '#ffd54f');
    Sfx.play('sell');
  }
  recalcTowers() {
    for (const t of this.towers) {
      const ratio = t.hp / t.s.hp;
      t.s = towerStats(t.type, t.lvl, this.mods, this.mastery[t.type] || 0);
      t.hp = t.s.hp * ratio;
    }
  }

  /* ---------- waves ---------- */
  preparePending() {
    const ch = this.challenge ? this.challenge.mods : {};
    this.pending = buildWave(this.wave + 1, { paths: this.paths.length, mode: this.cfg.mode, only: ch.only, budgetMul: ch.budgetMul, seed: (this.cfg.seed || 0) + this.mapId.length });
    const counts = {};
    for (const it of this.pending.list) { const k = it.path; counts[k] = counts[k] || {}; counts[k][it.type] = (counts[k][it.type] || 0) + 1; }
    this.pendingInfo = counts;
  }
  startWave(early) {
    if (this.phase !== 'prep' || this.over) return;
    if (early && this.prepT > 1) { const b = Math.floor(this.prepT); this.addCheese(b, true); }
    this.wave++;
    const wv = this.pending;
    this.effWave = wv.eff;
    this.queue = wv.list.slice();
    this.waveCount = this.queue.length;
    this.waveT = 0; this.phase = 'wave'; this.prepT = null;
    this.ui.banner(wv.boss ? `WAVE ${this.wave}` : `WAVE ${this.wave}`, wv.boss ? '⚠️ BOSS INCOMING ⚠️' : this.waveFlavor(), wv.boss ? 'boss' : '');
    Sfx.play('waveStart'); vibe(25);
    if (!this.bossAlive) Sfx.music('battle');
    this.ui.tutorial('waveStarted');
  }
  waveFlavor() {
    const types = [...new Set(this.queue.map(q => q.type))];
    const newT = types.find(ty => WAVE_UNLOCK[ty] === this.wave);
    if (newT) return `New cat: ${ENEMIES[newT].name}!`;
    const lines = ['Here they come!', 'Hold the burrow!', 'Cats incoming!', 'Defend the cheese!', 'Whiskers up!', 'Meow-ssive wave!'];
    return lines[this.wave % lines.length];
  }
  spawn(it) {
    const d = ENEMIES[it.type], w = this.effWave;
    const bossHpDamp = this.cfg.mode === 'bossrush' ? 0.75 : 1;
    const hpm = hpScale(w) * this.stageHp * this.mods.ehp * (it.elite ? 2.2 : 1) * (it.hpMul || 1) * (d.boss ? bossHpDamp : 1);
    const path = this.paths[it.path % this.paths.length];
    const e = {
      type: it.type, def: d, path, d: it.d || 0, x: 0, y: 0, hp: d.hp * hpm, maxHp: d.hp * hpm,
      armor: (d.armor || 0) * (1 + w * 0.04) * (it.elite ? 1.5 : 1),
      speed: d.speed * Math.min(1.45, 1 + w * 0.012) * this.mods.espeed * (it.elite ? 1.15 : 1),
      r: d.r * (it.elite ? 1.15 : 1), reward: Math.round(d.reward * (1 + w * 0.03) * (it.elite ? 2.5 : 1)),
      dmg: d.dmg * (it.elite ? 2 : 1), elite: it.elite, boss: !!d.boss,
      slowT: 0, slowAmt: 0, stunT: 0, burnT: 0, burnDps: 0, rageT: 0, atkT: 1 + Math.random() * 1.5, pauseT: 0,
      face: 1, phase: Math.random() * 6, flash: 0, abilT: 3, off: false, dead: false, noReward: it.noReward,
    };
    const p = path.at(e.d); e.x = p.x; e.y = p.y; e.face = p.dx >= 0 ? 1 : -1;
    this.enemies.push(e);
    if (e.boss) {
      this.bossAlive++;
      this.ui.banner(d.name.toUpperCase(), d.boss === 'major' ? 'The ruler of all cats!' : 'Mini-boss approaches!', 'boss');
      Sfx.play('roar'); Sfx.music('boss'); this.shake = 10; vibe([60, 40, 60]);
    } else if (Math.random() < 0.15) Sfx.play('meow', d.r < 10 ? 1.5 : d.r > 15 ? 0.7 : 1);
  }
  waveComplete() {
    const w = this.wave;
    const clear = Math.round((20 + w * 4) * this.mods.cheese);
    this.cheese += clear;
    let msg = `+${clear} 🧀`;
    if (this.mods.interest > 0) { const i = Math.min(60, Math.floor(this.cheese * this.mods.interest)); this.cheese += i; msg += `  +${i} interest`; }
    if (this.S.rooms.bedroom > 0) this.base.hp = Math.min(this.base.max, this.base.hp + this.S.rooms.bedroom);
    for (const p of this.pickups) p.vac = true;
    this.stats.coins += 2 + Math.floor(w / 3);
    Sfx.play('waveClear'); vibe(30);
    if (this.targetWaves && w >= this.targetWaves) { this.end(true); return; }
    this.ui.banner(`WAVE ${w} CLEARED!`, msg, 'good');
    this.phase = 'prep'; this.prepT = 20;
    this.preparePending();
    if (!this.bossAlive) Sfx.music('battle');
    if (this.cfg.mode === 'endless') { const b = this.S.best.endless; if (!b[this.mapId] || w > b[this.mapId]) { b[this.mapId] = w; Save.save(); } }
    if (this.cfg.mode === 'bossrush' && w > (this.S.best.bossrush || 0)) { this.S.best.bossrush = w; Save.save(); }
    if (w === 1 || w % 2 === 1 || w % 10 === 0) this.offerT = 0.9;
  }
  offerUpgrades() {
    const items = this.rollUpgrades();
    if (!items.length) return;
    this.choosing = true;
    this.ui.showUpgrades(items, this.rerolls);
  }
  rollUpgrades() {
    const built = new Set(this.towers.map(t => t.type));
    const pool = UPGRADES.filter(u => (this.perks[u.id] || 0) < u.max && (!u.tower || this.S.towers.includes(u.tower)));
    const out = [];
    while (out.length < 3 && pool.length) {
      const wt = u => RARITY[u.rar].w * (u.tower && built.has(u.tower) ? 2.5 : 1) * (u.syn && u.syn.some(s => built.has(s)) ? 2 : 1) * (u.id === 'cheesy' ? 0.5 : 1);
      let tot = pool.reduce((a, u) => a + wt(u), 0), r = Math.random() * tot, pick = pool[0];
      for (const u of pool) { r -= wt(u); if (r <= 0) { pick = u; break; } }
      out.push(pick); pool.splice(pool.indexOf(pick), 1);
    }
    return out.map(u => ({ u, synergy: (u.syn && u.syn.some(s => built.has(s))) || (u.tower && built.has(u.tower)) }));
  }
  reroll() { if (this.rerolls <= 0) return null; this.rerolls--; return this.rollUpgrades(); }
  choosePerk(u) {
    this.perks[u.id] = (this.perks[u.id] || 0) + 1;
    u.apply(this.mods, this);
    this.recalcTowers();
    this.choosing = false;
    Sfx.play('reward');
    this.burst(this.mouse.x, this.mouse.y - 10, 24, '#ffd54f', 120, 3, 0.8, -30, 'star');
  }

  /* ---------- end of run ---------- */
  end(win) {
    if (this.over) return;
    this.over = true;
    const S = this.S, w = this.wave;
    const survived = win ? w : Math.max(0, w - 1);
    let coins = this.stats.coins + survived * 6 + Math.floor(this.stats.kills * 0.25) + this.stats.bosses * 40;
    let firstClear = false, unlocks = [];
    if (win && this.cfg.mode === 'campaign') {
      const i = this.cfg.stage;
      if (!S.cleared.includes(i)) {
        firstClear = true; S.cleared.push(i); coins += 150 * (i + 1); this.stats.gears += i + 1;
        S.stage = Math.max(S.stage, i + 1);
        for (const id of MAP_ORDER) { const md = MAPS[id]; if (md.stage === i && !S.maps.includes(id)) { S.maps.push(id); unlocks.push(md.name); } }
      } else coins += 30 * (i + 1);
    }
    if (win && this.cfg.mode === 'challenge') {
      const c = this.challenge.id;
      if (!S.best.challenge[c]) { firstClear = true; coins += 400; this.stats.gears += 3; }
      S.best.challenge[c] = true;
    }
    if (this.challenge) coins = Math.round(coins * this.challenge.reward);
    coins = Math.round(coins * (1 + 0.08 * S.rooms.trophy));
    S.coins += coins; S.gears += this.stats.gears; S.whiskers += this.stats.whiskers;
    for (const tr of this.stats.trophies) if (!S.trophies.includes(tr)) S.trophies.push(tr);
    S.stats.runs++; S.stats.kills += this.stats.kills; S.stats.bosses += this.stats.bosses;
    Save.save();
    Sfx.music(null);
    Sfx.play(win ? 'victory' : 'defeat');
    const res = { win, wave: w, survived, kills: this.stats.kills, coins, gears: this.stats.gears, whiskers: this.stats.whiskers, trophies: this.stats.trophies, firstClear, unlocks, mode: this.cfg.mode, cfg: this.cfg };
    setTimeout(() => { if (!this.destroyed) this.ui.showResult(res); }, win ? 700 : 1100);
  }

  /* ---------- input ---------- */
  tap(wx, wy) {
    if (this.over || this.choosing) return;
    const slot = this.slots.find(s => Math.hypot(s.x - wx, s.y - wy) < 22);
    if (slot) {
      if (slot.tower) { this.selected = slot.tower; this.placing = null; this.ui.openTowerSheet(slot.tower); Sfx.play('click'); return; }
      if (this.placing) { this.build(slot, this.placing); this.ui.closeSheet(); return; }
      this.selected = null; this.ui.openBuildSheet(slot); Sfx.play('click'); return;
    }
    if (this.placing) { this.placing = null; this.ui.toast('Placement cancelled'); }
    this.selected = null; this.ui.closeSheet();
    const m = this.mouse;
    m.tx = clamp(wx, 10, W - 10); m.ty = clamp(wy, 14, H - 10);
    this.fx.push({ kind: 'marker', x: m.tx, y: m.ty, life: 0.5, max: 0.5 });
    if (Math.random() < 0.3) Sfx.play('squeak');
    this.ui.tutorial('moved');
  }

  useAbility(i) {
    const a = this.abilities[i];
    if (!a || a.cd > 0 || this.over || this.choosing) return;
    const m = this.mouse, pw = 1 + this.wave * 0.18;
    switch (a.id) {
      case 'bomb':
        this.explode(m.x, m.y, 85, 60 * pw, { aoe: true });
        this.burst(m.x, m.y, 40, '#ffc93c', 220, 4, 0.8, 60);
        this.burst(m.x, m.y, 16, '#fff3c4', 140, 6, 0.5, 0);
        this.shake = 12; Sfx.play('boom'); vibe(60);
        break;
      case 'repair':
        this.base.hp = Math.min(this.base.max, this.base.hp + Math.ceil(this.base.max * 0.3));
        for (const t of this.towers) { t.hp = t.s.hp; t.broken = false; t.disT = 0; this.burst(t.x, t.y - 8, 6, '#76ff03', 60, 3, 0.6, -60, 'plus'); }
        this.burst(BASE.x, BASE.y - 10, 24, '#76ff03', 100, 4, 0.9, -60, 'plus');
        Sfx.play('heal');
        break;
      case 'dash':
        m.dashT = 2.5; m.stunT = 0; Sfx.play('dash');
        break;
      case 'frenzy':
        this.frenzyT = 6; Sfx.play('ability');
        for (const t of this.towers) this.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: 6, r1: 26, life: 0.4, max: 0.4, color: '255,213,79', w: 3 });
        this.ui.banner('CHEESE FRENZY!', 'Towers attack 2x faster', 'good');
        break;
      case 'decoy':
        this.blockers.push({ kind: 'decoy', x: m.x, y: m.y, r: 10, hp: 150 * pw, maxHp: 150 * pw, life: 7, lure: 110, t: 0 });
        Sfx.play('squeak');
        break;
      case 'giant':
        this.blockers.push({ kind: 'giant', x: m.x, y: m.y, r: 22, hp: 400 * pw, maxHp: 400 * pw, life: 12, lure: 0, t: 0, auraT: 0, dps: 25 * pw });
        this.burst(m.x, m.y, 20, '#ffd54f', 120, 4, 0.6, 100); this.shake = 6; Sfx.play('build');
        break;
    }
    a.cd = a.max = ABILITIES[a.id].cd * this.mods.cdr * (a.id === 'dash' ? this.mods.dashCd : 1);
    if (a.id !== 'frenzy') this.fx.push({ kind: 'ring', x: m.x, y: m.y, r0: 6, r1: 40, life: 0.35, max: 0.35, color: '255,255,255', w: 3 });
  }

  /* ---------- simulation ---------- */
  update(dt) {
    if (this.over && !this.parts.length) return;
    if (this.choosing) return;
    this.time += dt;
    for (const a of this.abilities) if (a.cd > 0) a.cd = Math.max(0, a.cd - dt);
    if (this.frenzyT > 0) this.frenzyT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.base.hitT > 0) this.base.hitT -= dt;
    if (this.offerT > 0 && !this.over) {
      this.offerT -= dt;
      if (this.offerT <= 0) { this.offerT = 0; this.offerUpgrades(); return; }
    }
    if (this.delayed.length && !this.over) {
      for (const b of this.delayed) {
        b.t -= dt;
        if (b.t <= 0) { this.explode(b.x, b.y, 45, b.dmg, { aoe: true }); this.burst(b.x, b.y, 14, '#ff7043', 140, 3, 0.4, 0); }
      }
      this.delayed = this.delayed.filter(b => b.t > 0);
    }
    if (!this.over) {
      if (this.phase === 'prep') {
        if (this.prepT != null) { this.prepT -= dt; if (this.prepT <= 0) this.startWave(false); }
      } else {
        this.waveT += dt;
        while (this.queue.length && this.queue[0].t <= this.waveT) this.spawn(this.queue.shift());
        if (this.mods.baseRegen > 0) this.base.hp = Math.min(this.base.max, this.base.hp + this.mods.baseRegen * dt);
      }
      for (const e of this.enemies) if (!e.dead) this.updEnemy(e, dt);
      if (this.enemies.some(e => e.dead)) this.enemies = this.enemies.filter(e => !e.dead);
      for (const t of this.towers) this.updTower(t, dt);
      this.updProjs(dt);
      this.updMouse(dt);
      this.updPickups(dt);
      this.updBlockers(dt);
      if (this.phase === 'wave' && !this.queue.length && !this.enemies.length && !this.over) this.waveComplete();
    }
    this.updFx(dt);
  }

  updEnemy(e, dt) {
    if (e.flash > 0) e.flash -= dt;
    if (e.burnT > 0) {
      e.burnT -= dt; this.damage(e, e.burnDps * dt, { dot: true });
      if (Math.random() < dt * 8) this.parts.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y - e.r * 0.5, vx: 0, vy: -30, life: 0.4, max: 0.4, size: 2.5, color: '#ff9800', g: 0 });
      if (e.dead) return;
    }
    if (e.slowT > 0) e.slowT -= dt;
    if (e.rageT > 0) e.rageT -= dt;
    if (e.stunT > 0) { e.stunT -= dt; return; }
    const d = e.def;
    // boss abilities
    if (d.slam) {
      e.abilT -= dt;
      if (e.abilT <= 0) {
        e.abilT = d.slam.every;
        this.fx.push({ kind: 'ring', x: e.x, y: e.y, r0: 10, r1: d.slam.range, life: 0.5, max: 0.5, color: '255,120,80', w: 6 });
        for (const t of this.towers) if (dist(t, e) < d.slam.range) { t.disT = d.slam.dur; this.damageTower(t, 15); }
        this.burst(e.x, e.y + e.r * 0.6, 20, '#a1887f', 150, 4, 0.6, 200);
        this.shake = 8; Sfx.play('boom'); vibe(40);
        this.text(e.x, e.y - e.r - 10, 'BELLY SLAM!', '#ff7043', 1.1);
      }
    }
    if (d.summon) {
      e.abilT -= dt;
      if (e.abilT <= 0) {
        e.abilT = d.summon.every;
        const idx = this.paths.indexOf(e.path);
        for (let i = 0; i < d.summon.n; i++) this.spawn({ type: d.summon.type, path: idx, d: Math.max(0, e.d - 20 - i * 14), elite: false, hpMul: 0.8, noReward: false });
        this.text(e.x, e.y - e.r - 10, 'GUARDS!', '#ffd54f', 1.1);
        Sfx.play('meow', 0.6);
      }
    }
    if (d.ranged) {
      e.atkT -= dt;
      if (e.atkT <= 0) {
        const tgt = this.rangedTarget(e, d.ranged.range);
        if (tgt) {
          e.atkT = d.ranged.rate; e.pauseT = 0.45;
          const dmg = d.ranged.dmg * (1 + this.effWave * 0.04) * (e.elite ? 1.5 : 1);
          if (d.ranged.kind === 'laser') {
            this.fx.push({ kind: 'beam', x1: e.x, y1: e.y - e.r * 0.6, x2: tgt.x, y2: tgt.y - 6, life: 0.25, max: 0.25, color: '255,23,68', w: 3 });
            this.hostileHit(tgt, dmg); Sfx.play('laser');
          } else {
            this.projs.push({ kind: 'hairball', hostile: true, x: e.x, y: e.y - e.r * 0.5, tgt, tx: tgt.x, ty: tgt.y, sp: 190, dmg });
            Sfx.play('hairball');
          }
        } else e.atkT = 0.3;
      }
    }
    if (e.pauseT > 0) { e.pauseT -= dt; return; }
    const sp = e.speed * (e.slowT > 0 ? 1 - e.slowAmt : 1) * (e.rageT > 0 ? 1.6 : 1);
    // blockers (decoy lures / giant cheese walls)
    let blk = null;
    for (const b of this.blockers) {
      if (b.hp <= 0) continue;
      const dd = Math.hypot(b.x - e.x, b.y - e.y);
      if (b.kind === 'decoy' && dd < b.lure && !e.boss) { blk = b; break; }
      if (b.kind === 'giant' && dd < b.r + e.r + 2) { blk = b; break; }
    }
    if (blk) {
      const dx = blk.x - e.x, dy = blk.y - e.y, dd = Math.hypot(dx, dy);
      if (dd > blk.r + e.r) { e.off = true; e.x += dx / dd * sp * dt; e.y += dy / dd * sp * dt; if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1; }
      else { blk.hp -= e.dmg * 4 * dt; e.chew = (e.chew || 0) + dt; }
      return;
    }
    if (e.off) {
      const p = e.path.at(e.d), dx = p.x - e.x, dy = p.y - e.y, dd = Math.hypot(dx, dy);
      if (dd < 3) e.off = false;
      else { e.x += dx / dd * sp * dt; e.y += dy / dd * sp * dt; if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1; return; }
    }
    e.d += sp * dt;
    const p = e.path.at(e.d);
    if (Math.abs(p.dx) > 0.2) e.face = p.dx > 0 ? 1 : -1;
    e.x = p.x; e.y = p.y;
    if (e.d >= e.path.total) this.hitBase(e);
  }
  rangedTarget(e, range) {
    let best = null, bd = range;
    for (const t of this.towers) { if (t.broken) continue; const dd = dist(t, e); if (dd < bd) { bd = dd; best = t; } }
    if (!best) { const m = this.mouse; if (m.invT <= 0 && m.dashT <= 0 && dist(m, e) < range) best = m; }
    return best;
  }
  hostileHit(tgt, dmg) {
    if (tgt === this.mouse) {
      const m = this.mouse;
      if (m.invT > 0 || m.dashT > 0) return;
      m.stunT = 0.8; m.invT = 1.6; this.text(m.x, m.y - 20, 'OUCH!', '#ff8a80'); Sfx.play('bonk'); vibe(30);
    } else this.damageTower(tgt, dmg);
  }
  damageTower(t, dmg) {
    if (t.broken) return;
    t.hp -= dmg; t.hitT = 0.15;
    this.burst(t.x, t.y - 6, 5, '#bcaaa4', 60, 2.5, 0.4, 100);
    Sfx.play('towerHit');
    if (t.hp <= 0) {
      t.hp = 0; t.broken = true;
      this.text(t.x, t.y - 24, 'BROKEN! Move mouse here', '#ff8a80', 1);
      Sfx.play('broken'); vibe(40);
    }
  }
  hitBase(e) {
    e.dead = true;
    if (e.boss) { this.bossAlive = Math.max(0, this.bossAlive - 1); if (!this.bossAlive && !this.over) Sfx.music('battle'); }
    const dmg = Math.ceil(e.dmg);
    this.base.hp -= dmg; this.base.hitT = 0.4; this.stats.leaks++;
    this.shake = Math.max(this.shake, 6 + Math.min(10, dmg));
    this.text(BASE.x, BASE.y - 50, `-${dmg}❤️`, '#ff5252', 1.3);
    this.burst(BASE.x, BASE.y, 14, '#8b5e34', 120, 3, 0.6, 150);
    Sfx.play('hurt'); vibe(50); this.ui.damageFlash();
    if (this.base.hp <= 0) { this.base.hp = 0; this.end(false); }
  }

  /* ---------- towers ---------- */
  findTarget(t, range, mode, exclude) {
    let best = null, bv = -Infinity;
    const kind = TOWERS[t.type].kind;
    for (const e of this.enemies) {
      if (e.dead || (exclude && exclude.has(e))) continue;
      const dd = Math.hypot(e.x - t.x, e.y - t.y);
      if (dd > range + e.r * 0.5) continue;
      if (e.def.sneaky && kind !== 'sniper' && kind !== 'aura' && dd > range * 0.6) continue; // camouflage
      if (e.d < 2 && !e.off) continue; // not yet on screen
      let v;
      if (mode === 'strong') v = e.hp;
      else if (mode === 'close') v = -dd;
      else v = -(e.path.total - e.d);
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }
  updTower(t, dt) {
    const s = t.s;
    if (t.fireT < 9) t.fireT += dt;
    if (t.popT > 0) t.popT -= dt;
    if (t.hitT > 0) t.hitT -= dt;
    if (this.mods.selfRepair && t.hp < s.hp) t.hp = Math.min(s.hp, t.hp + this.mods.selfRepair * dt);
    if (t.broken) { if (t.hp >= s.hp * 0.6) { t.broken = false; this.text(t.x, t.y - 22, 'REPAIRED!', '#b9f6ca'); Sfx.play('heal'); } else return; }
    if (t.disT > 0) { t.disT -= dt; return; }
    t.cd -= dt * (this.frenzyT > 0 ? 2 : 1);
    const kind = TOWERS[t.type].kind;
    if (t.target && (t.target.dead || Math.hypot(t.target.x - t.x, t.target.y - t.y) > s.range + 10)) t.target = null;
    if (t.target) { const want = Math.atan2(t.target.y - t.y, t.target.x - t.x); let da = want - t.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; t.ang += da * Math.min(1, dt * 14); }
    if (kind === 'aura') {
      t.auraT -= dt;
      if (t.auraT <= 0) {
        t.auraT = s.rate; let any = false;
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) < s.range + e.r * 0.5) { this.damage(e, s.dmg * s.rate * (this.frenzyT > 0 ? 2 : 1), { tower: t, dot: true }); any = true; }
        if (any) { t.fireT = 0; this.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: s.range * 0.4, r1: s.range, life: 0.5, max: 0.5, color: '156,204,101', w: 5 }); Sfx.play('stink'); }
      }
      return;
    }
    if (t.cd > 0) return;
    const e = this.findTarget(t, s.range, t.tmode);
    if (!e) return;
    t.target = e; t.ang = Math.atan2(e.y - t.y, e.x - t.x);
    t.cd = s.rate; t.fireT = 0;
    const mx = t.x + Math.cos(t.ang) * 14, my = t.y - 6 + Math.sin(t.ang) * 14;
    switch (kind) {
      case 'bullet':
        this.projs.push({ kind: 'pick', x: mx, y: my, tgt: e, tx: e.x, ty: e.y, sp: s.projSpeed, dmg: s.dmg, tower: t });
        Sfx.play('shoot'); break;
      case 'splash':
        this.projs.push({ kind: 'cheese', x: mx, y: my, tgt: e, tx: e.x, ty: e.y, sp: s.projSpeed, dmg: s.dmg, splash: s.splash, tower: t });
        Sfx.play('cannon'); break;
      case 'glue':
        this.projs.push({ kind: 'glue', x: mx, y: my, tgt: e, tx: e.x, ty: e.y, sp: s.projSpeed, dmg: s.dmg, splash: s.splash, slow: s.slow, slowDur: s.slowDur, tower: t });
        Sfx.play('pop'); break;
      case 'lob': {
        const T = 0.75, sf = e.slowT > 0 ? 1 - e.slowAmt : 1;
        const p = e.off ? e : e.path.at(e.d + e.speed * sf * T * 0.9);
        this.projs.push({ kind: 'acorn', x: t.x, y: t.y - 10, sx: t.x, sy: t.y - 10, tx: p.x, ty: p.y, T, t: 0, dmg: s.dmg, splash: s.splash, tower: t, arc: 70 });
        Sfx.play('pop'); break;
      }
      case 'rocket':
        this.projs.push({ kind: 'rocket', x: mx, y: my, tgt: e, tx: e.x, ty: e.y, sp: 90, ang: t.ang, dmg: s.dmg, splash: s.splash, tower: t, life: 4 });
        Sfx.play('rocket'); break;
      case 'trap': {
        const hit = new Set();
        for (let i = 0; i < this.mods.trapMulti; i++) {
          const tg = i === 0 ? e : this.findTarget(t, s.range, 'close', hit);
          if (!tg) break;
          hit.add(tg);
          if (tg.def.sneaky) { this.text(tg.x, tg.y - tg.r - 6, 'dodged!', '#bdbdbd'); continue; }
          this.damage(tg, s.dmg, { tower: t });
          if (!tg.dead) tg.stunT = Math.max(tg.stunT, tg.boss ? s.stun * 0.25 : s.stun);
          this.fx.push({ kind: 'snap', x: tg.x, y: tg.y, life: 0.3, max: 0.3 });
          this.burst(tg.x, tg.y, 6, '#eeeeee', 80, 2, 0.3, 0, 'star');
        }
        Sfx.play('snap'); break;
      }
      case 'pulse': {
        const chill = this.mods.sprinkChill;
        for (const en of this.enemies) {
          if (en.dead || Math.hypot(en.x - t.x, en.y - t.y) > s.range + en.r * 0.5) continue;
          this.damage(en, s.dmg, { tower: t, aoe: true });
          if (en.def.sneaky || en.dead) continue;
          if (!en.off) en.d = Math.max(0, en.d - s.push * (en.boss ? 0.15 : 1));
          if (chill > 0) { const wasSlow = en.slowT > 0; en.slowT = Math.max(en.slowT, 1.5); en.slowAmt = Math.max(wasSlow ? en.slowAmt : 0, en.boss ? chill * 0.5 : chill); }
        }
        this.fx.push({ kind: 'ring', x: t.x, y: t.y, r0: 8, r1: s.range, life: 0.45, max: 0.45, color: '129,212,250', w: 6 });
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; this.parts.push({ x: t.x, y: t.y - 8, vx: Math.cos(a) * s.range * 2, vy: Math.sin(a) * s.range * 2, life: 0.4, max: 0.4, size: 2.5, color: '#81d4fa', g: 0 }); }
        Sfx.play('splash'); break;
      }
      case 'chain': {
        const hit = new Set([e]); const pts = [{ x: t.x, y: t.y - 22 }, { x: e.x, y: e.y }];
        let cur = e, dmg = s.dmg;
        this.damage(e, dmg, { tower: t });
        for (let i = 0; i < s.chains; i++) {
          let nx = null, nd = 80;
          for (const en of this.enemies) { if (en.dead || hit.has(en)) continue; const dd = Math.hypot(en.x - cur.x, en.y - cur.y); if (dd < nd) { nd = dd; nx = en; } }
          if (!nx) break;
          hit.add(nx); dmg *= 0.88; pts.push({ x: nx.x, y: nx.y }); this.damage(nx, dmg, { tower: t }); cur = nx;
        }
        this.fx.push({ kind: 'bolt', pts, life: 0.22, max: 0.22 });
        Sfx.play('zap'); break;
      }
      case 'sniper': {
        this.fx.push({ kind: 'beam', x1: mx, y1: my, x2: e.x, y2: e.y, life: 0.18, max: 0.18, color: '255,255,200', w: 2 });
        this.damage(e, s.dmg, { tower: t, sniper: true });
        this.burst(e.x, e.y, 8, '#fff59d', 100, 2.5, 0.3, 0);
        if (this.mods.pierce) {
          const hit = new Set([e]); let prev = e;
          for (let i = 0; i < this.mods.pierce; i++) {
            let nx = null, nd = 70;
            for (const en of this.enemies) { if (en.dead || hit.has(en)) continue; const dd = Math.hypot(en.x - prev.x, en.y - prev.y); if (dd < nd) { nd = dd; nx = en; } }
            if (!nx) break; hit.add(nx);
            this.fx.push({ kind: 'beam', x1: prev.x, y1: prev.y, x2: nx.x, y2: nx.y, life: 0.18, max: 0.18, color: '255,255,200', w: 1.5 });
            this.damage(nx, s.dmg * 0.6, { tower: t, sniper: true }); prev = nx;
          }
        }
        Sfx.play('sniper'); break;
      }
    }
  }

  /* ---------- projectiles ---------- */
  updProjs(dt) {
    for (const p of this.projs) {
      if (p.done) continue;
      if (p.kind === 'acorn' || p.kind === 'bomblet') {
        p.t += dt; const k = Math.min(1, p.t / p.T);
        p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k - Math.sin(k * Math.PI) * p.arc;
        if (k >= 1) { p.done = true; this.onImpact(p, p.tx, p.ty); }
        continue;
      }
      if (p.kind === 'rocket') {
        p.life -= dt;
        if (!p.tgt || p.tgt.dead) p.tgt = this.findTarget({ x: p.x, y: p.y, type: 'rocket' }, 220, 'close');
        if (p.tgt) { p.tx = p.tgt.x; p.ty = p.tgt.y; }
        const want = Math.atan2(p.ty - p.y, p.tx - p.x); let da = want - p.ang;
        while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        p.ang += clamp(da, -dt * 7, dt * 7); p.sp = Math.min(380, p.sp + dt * 500);
        p.x += Math.cos(p.ang) * p.sp * dt; p.y += Math.sin(p.ang) * p.sp * dt;
        if (Math.random() < 0.7) this.parts.push({ x: p.x - Math.cos(p.ang) * 6, y: p.y - Math.sin(p.ang) * 6, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.4, max: 0.4, size: 3, color: Math.random() < 0.5 ? '#ffab40' : '#bdbdbd', g: 0 });
        if ((p.tgt && Math.hypot(p.tx - p.x, p.ty - p.y) < p.tgt.r + 4) || p.life <= 0 || (!p.tgt && Math.hypot(p.tx - p.x, p.ty - p.y) < 6)) { p.done = true; this.onImpact(p, p.x, p.y); }
        continue;
      }
      // straight homing shots
      const tg = p.tgt;
      if (tg && !tg.dead && !(tg.broken && p.hostile)) { p.tx = tg.x; p.ty = tg.y - (p.hostile ? 6 : 0); }
      const dx = p.tx - p.x, dy = p.ty - p.y, dd = Math.hypot(dx, dy), step = p.sp * dt;
      p.ang = Math.atan2(dy, dx);
      const hitR = tg && !tg.dead ? (tg.r || 10) : 4;
      if (dd <= step + hitR * 0.6) { p.done = true; this.onImpact(p, p.tx, p.ty); }
      else { p.x += dx / dd * step; p.y += dy / dd * step; }
    }
    if (this.projs.some(p => p.done)) this.projs = this.projs.filter(p => !p.done);
  }
  onImpact(p, x, y) {
    const tg = p.tgt;
    switch (p.kind) {
      case 'pick': case 'crumb':
        if (tg && !tg.dead) this.damage(tg, p.dmg, { tower: p.tower, mouse: p.kind === 'crumb' });
        this.burst(x, y, 3, p.kind === 'crumb' ? '#ffe082' : '#f3dfb4', 50, 1.8, 0.25, 0);
        break;
      case 'cheese':
        this.explode(x, y, p.splash, p.dmg, { tower: p.tower, aoe: true });
        this.burst(x, y, 12, '#ffc93c', 110, 3, 0.45, 80);
        break;
      case 'glue':
        for (const e of this.enemies) {
          if (e.dead || Math.hypot(e.x - x, e.y - y) > p.splash + e.r) continue;
          this.damage(e, p.dmg, { tower: p.tower, aoe: true });
          if (!e.def.sneaky && !e.dead) { const wasSlow = e.slowT > 0; e.slowT = Math.max(e.slowT, p.slowDur); e.slowAmt = Math.max(wasSlow ? e.slowAmt : 0, e.boss ? p.slow * 0.5 : p.slow); }
        }
        this.fx.push({ kind: 'splat', x, y, r: p.splash * 0.7, life: 1.2, max: 1.2 });
        break;
      case 'acorn':
        this.explode(x, y, p.splash, p.dmg, { tower: p.tower, aoe: true });
        this.burst(x, y, 12, '#8d5524', 120, 3, 0.5, 150);
        if (!p.mini && this.mods.acornSplit) for (let i = 0; i < this.mods.acornSplit; i++) {
          const a = Math.random() * TAU, r = 25 + Math.random() * 30;
          this.projs.push({ kind: 'acorn', mini: true, x, y, sx: x, sy: y, tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, T: 0.45, t: 0, dmg: p.dmg * 0.4, splash: p.splash * 0.55, tower: p.tower, arc: 30 });
        }
        break;
      case 'rocket':
        this.explode(x, y, p.splash, p.dmg, { tower: p.tower, aoe: true });
        this.burst(x, y, 18, '#ff7043', 160, 3.5, 0.5, 60);
        if (this.mods.cluster) for (let i = 0; i < this.mods.cluster; i++) {
          const a = i / this.mods.cluster * TAU + Math.random(), r = 30 + Math.random() * 20;
          this.projs.push({ kind: 'bomblet', mini: true, x, y, sx: x, sy: y, tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, T: 0.4, t: 0, dmg: p.dmg * 0.35, splash: 26, tower: p.tower, arc: 25 });
        }
        break;
      case 'bomblet':
        this.explode(x, y, p.splash, p.dmg, { tower: p.tower, aoe: true });
        this.burst(x, y, 6, '#ffab40', 90, 2.5, 0.35, 60);
        break;
      case 'hairball':
        if (tg && (tg === this.mouse || !tg.broken)) this.hostileHit(tg, p.dmg);
        this.burst(x, y, 6, '#8d6e63', 60, 2.5, 0.35, 100);
        break;
    }
  }
  explode(x, y, r, dmg, src) {
    let big = r > 40;
    for (const e of this.enemies) {
      if (e.dead || Math.hypot(e.x - x, e.y - y) > r + e.r) continue;
      this.damage(e, dmg, src);
      if (this.mods.burn && src.tower && !e.dead) { e.burnT = 2.5; e.burnDps = Math.max(e.burnDps, dmg * 0.18 * this.mods.burn); }
    }
    this.fx.push({ kind: 'ring', x, y, r0: r * 0.3, r1: r, life: 0.3, max: 0.3, color: '255,200,80', w: 4 });
    this.fx.push({ kind: 'flash', x, y, r: r * 0.8, life: 0.15, max: 0.15 });
    if (big) { this.shake = Math.max(this.shake, 4); Sfx.play('boom'); } else Sfx.play('pop');
  }

  /* ---------- damage & death ---------- */
  damage(e, amt, src) {
    if (e.dead) return 0;
    src = src || {};
    if (e.def.dodge && !src.dot && !src.aoe && Math.random() < e.def.dodge) { this.text(e.x, e.y - e.r - 6, 'miss', '#e0e0e0', 0.8); return 0; }
    const m = this.mods;
    let mul = 1;
    if (e.slowT > 0) mul += m.slowVuln;
    if (e.stunT > 0) mul += m.stunVuln;
    if (e.boss || e.elite) mul += m.giant;
    let crit = false;
    if (!src.dot) { const cc = m.crit + (src.sniper ? m.sniperCrit : 0); if (Math.random() < cc) { crit = true; mul *= m.critMul; } }
    let d = amt * mul;
    d = Math.max(d * 0.3, d - e.armor * (src.dot ? 0.2 : 1));
    if (src.mouse) d *= 1;
    e.hp -= d;
    if (!src.dot) e.flash = 0.07;
    if (crit) this.text(e.x + (Math.random() - 0.5) * 10, e.y - e.r - 8, Math.round(d) + '!', '#ffeb3b', 1.15);
    if (e.def.rage && !src.dot) e.rageT = 2;
    if (src.tower && m.stun > 0 && !src.dot && Math.random() < m.stun) e.stunT = Math.max(e.stunT, e.boss ? 0.25 : 0.8);
    if (m.execute && !e.boss && e.hp > 0 && e.hp < e.maxHp * m.execute) { e.hp = 0; this.text(e.x, e.y - e.r - 12, 'SQUISH!', '#ff80ab', 1.1); }
    if (src.tower && !src.dot && Math.random() < 0.3) Sfx.play('hit');
    if (e.hp <= 0) { if (src.tower) src.tower.kills++; this.kill(e); }
    return d;
  }
  kill(e) {
    if (e.dead) return;
    e.dead = true; this.stats.kills++;
    const cm = this.mods.cheese;
    const direct = Math.max(1, Math.round(e.reward * 0.6 * cm)) + this.mods.killBonus;
    this.cheese += direct;
    this.text(e.x, e.y - e.r, `+${direct}`, '#ffd54f', 0.9);
    const drop = (kind, v, spread) => this.pickups.push({ kind, v, x: e.x + (Math.random() - 0.5) * (spread || 8), y: e.y + (Math.random() - 0.5) * (spread || 8), z: 0, vz: 80 + Math.random() * 60, life: 12, age: 0 });
    if (Math.random() < 0.45 || e.boss || e.elite) drop('cheese', Math.max(1, Math.round(e.reward * 0.5 * cm)));
    if (Math.random() < 0.02 * this.mods.golden) drop('gold', Math.round(e.reward * 3 + 10), 14);
    if (e.elite) { drop('coin', 2 + Math.floor(Math.random() * 3), 14); if (Math.random() < 0.12) drop('gear', 1, 14); if (Math.random() < 0.015) drop('whisker', 1, 14); }
    else if (Math.random() < 0.03) drop('coin', 1);
    if (e.boss) {
      this.bossAlive = Math.max(0, this.bossAlive - 1);
      this.stats.bosses++;
      for (let i = 0; i < 6; i++) drop('coin', 5, 40);
      for (let i = 0; i < 3; i++) drop('gear', 1, 40);
      drop('whisker', 1, 30);
      for (let i = 0; i < 4; i++) drop('gold', Math.round(e.reward * 0.4), 40);
      const tr = e.type + '_' + this.mapId;
      if (!this.S.trophies.includes(tr) && !this.stats.trophies.includes(tr)) { this.stats.trophies.push(tr); this.ui.toast(`🏆 Trophy found: ${TROPHY_NAMES[e.type]}!`); }
      this.ui.banner('BOSS DEFEATED!', `${e.def.name} has been squished!`, 'good');
      this.shake = 14; Sfx.play('boom'); Sfx.play('victory'); vibe([80, 50, 80]);
      this.burst(e.x, e.y, 50, '#ffd54f', 260, 4, 1.2, 80, 'star');
      if (!this.bossAlive) Sfx.music('battle');
    }
    this.fx.push({ kind: 'ko', type: e.type, x: e.x, y: e.y, r: e.r, vx: (Math.random() - 0.5) * 80, vy: -150 - Math.random() * 60, rot: 0, vr: (Math.random() - 0.5) * 14, life: 0.7, max: 0.7, face: e.face, elite: e.elite });
    this.burst(e.x, e.y, 10, CAT_LOOKS[e.type].body, 90, 3, 0.5, 60);
    Sfx.play('meow', e.r < 10 ? 1.5 : e.r > 15 ? 0.6 : 1 + (Math.random() - 0.5) * 0.3);
    if (this.mods.explodeOnKill && Math.random() < this.mods.explodeOnKill) {
      this.delayed.push({ t: 0.12, x: e.x, y: e.y, dmg: 20 + this.wave * 5 });
    }
  }

  /* ---------- mouse ---------- */
  updMouse(dt) {
    const m = this.mouse, mods = this.mods;
    m.atkT -= dt;
    if (m.invT > 0) m.invT -= dt;
    if (m.dashT > 0) { m.dashT -= dt; if (Math.random() < 0.8) this.parts.push({ x: m.x, y: m.y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: 6, color: 'rgba(255,255,255,0.5)', g: 0, ghost: true }); }
    if (m.stunT > 0) { m.stunT -= dt; m.moving = false; }
    else {
      const sp = m.speed * mods.mouseSpeed * (m.dashT > 0 ? 3 : 1);
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      if (d > 2) { const st = Math.min(d, sp * dt); m.x += dx / d * st; m.y += dy / d * st; m.moving = true; if (Math.abs(dx) > 1) m.face = dx > 0 ? 1 : -1; }
      else m.moving = false;
    }
    // auto-attack
    if (m.atkT <= 0 && m.stunT <= 0) {
      let best = null, bd = m.range;
      for (const e of this.enemies) { if (e.dead) continue; const dd = Math.hypot(e.x - m.x, e.y - m.y); if (dd < bd) { bd = dd; best = e; } }
      if (best) {
        m.atkT = m.rate / mods.mouseRate;
        this.projs.push({ kind: 'crumb', x: m.x, y: m.y - 10, tgt: best, tx: best.x, ty: best.y, sp: 380, dmg: m.dmg * mods.mouseDmg * (1 + this.wave * 0.08) });
        if (best.x !== m.x && !m.moving) m.face = best.x > m.x ? 1 : -1;
      }
    }
    // bonk by cats
    if (m.invT <= 0 && m.dashT <= 0 && m.stunT <= 0) {
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - m.x, e.y - m.y) < e.r + m.r * 0.7) {
          m.stunT = 1; m.invT = 2.2;
          const dx = m.x - e.x, dy = m.y - e.y, dd = Math.hypot(dx, dy) || 1;
          m.x = clamp(m.x + dx / dd * 18, 10, W - 10); m.y = clamp(m.y + dy / dd * 18, 14, H - 10); m.tx = m.x; m.ty = m.y;
          this.text(m.x, m.y - 22, 'BONK!', '#ff8a80', 1.1);
          this.burst(m.x, m.y - 8, 6, '#ffeb3b', 80, 2.5, 0.4, 0, 'star');
          Sfx.play('bonk'); vibe(30);
          break;
        }
      }
    }
    // repair towers in reach
    m.repairing = false;
    for (const t of this.towers) {
      if (t.hp < t.s.hp && Math.hypot(t.x - m.x, t.y - m.y) < 36) {
        t.hp = Math.min(t.s.hp, t.hp + 40 * dt); m.repairing = true;
        if (Math.random() < dt * 10) this.parts.push({ x: t.x + (Math.random() - 0.5) * 16, y: t.y - 8, vx: 0, vy: -40, life: 0.5, max: 0.5, size: 3, color: '#76ff03', g: 0, kind: 'plus' });
      }
    }
    // relax at home
    if (Math.hypot(m.x - BASE.x, m.y - BASE.y) < BASE.r + 14 && this.base.hp < this.base.max) this.base.hp = Math.min(this.base.max, this.base.hp + 0.15 * dt);
  }

  updPickups(dt) {
    const m = this.mouse;
    const mag = 55 * this.mods.magnet * (m.dashT > 0 ? 2.5 : 1);
    for (const p of this.pickups) {
      p.age += dt;
      if (p.vz || p.z > 0) { p.z += p.vz * dt; p.vz -= 400 * dt; if (p.z <= 0) { p.z = 0; p.vz = Math.abs(p.vz) > 40 ? -p.vz * 0.4 : 0; } }
      if (!p.vac) p.life -= dt;
      const dx = m.x - p.x, dy = (m.y - 4) - p.y, d = Math.hypot(dx, dy);
      if ((p.vac || d < mag) && p.age > 0.25) { const sp = (p.vac ? 320 : 200) + (mag - Math.min(d, mag)) * 4; p.x += dx / (d || 1) * Math.min(d, sp * dt); p.y += dy / (d || 1) * Math.min(d, sp * dt); }
      if (d < 12 && p.age > 0.25) { p.got = true; this.collect(p); }
      if (p.life <= 0) p.got = true;
    }
    if (this.pickups.some(p => p.got)) this.pickups = this.pickups.filter(p => !p.got);
  }
  collect(p) {
    const m = this.mouse;
    switch (p.kind) {
      case 'cheese': this.cheese += p.v; this.text(m.x, m.y - 22, `+${p.v}🧀`, '#ffd54f', 0.9); Sfx.play('pickup'); break;
      case 'gold': this.cheese += p.v; this.text(m.x, m.y - 24, `+${p.v} GOLDEN!`, '#ffeb3b', 1.25); Sfx.play('gold'); this.burst(m.x, m.y - 8, 12, '#ffeb3b', 100, 3, 0.6, 0, 'star'); break;
      case 'coin': this.stats.coins += p.v; this.text(m.x, m.y - 22, `+${p.v}🪙`, '#ffe57f'); Sfx.play('coin'); break;
      case 'gear': this.stats.gears += p.v; this.text(m.x, m.y - 22, '+1 ⚙️', '#cfd8dc'); Sfx.play('coin'); break;
      case 'whisker': this.stats.whiskers += p.v; this.text(m.x, m.y - 24, 'GOLDEN WHISKER! ✨', '#fff59d', 1.2); Sfx.play('gold'); break;
    }
  }
  updBlockers(dt) {
    for (const b of this.blockers) {
      b.life -= dt; b.t += dt;
      if (b.kind === 'giant') {
        b.auraT -= dt;
        if (b.auraT <= 0) { b.auraT = 0.5; for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 55) this.damage(e, b.dps * 0.5, { dot: true }); }
      }
      if (b.kind === 'decoy' && Math.random() < dt * 0.8) Sfx.play('squeak');
      if (b.life <= 0 || b.hp <= 0) { b.gone = true; this.burst(b.x, b.y, 16, b.kind === 'giant' ? '#ffc93c' : '#ef9a9a', 100, 3, 0.5, 100); Sfx.play('pop'); }
    }
    if (this.blockers.some(b => b.gone)) this.blockers = this.blockers.filter(b => !b.gone);
  }

  /* ---------- effects ---------- */
  burst(x, y, n, color, speed, size, life, g, kind) {
    if (this.parts.length > 420) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (g > 0 ? speed * 0.4 : 0), life: life * (0.6 + Math.random() * 0.4), max: life, size: size * (0.6 + Math.random() * 0.6), color, g: g || 0, kind });
    }
  }
  text(x, y, txt, color, size) {
    if (this.texts.length > 40) this.texts.shift();
    this.texts.push({ x, y, txt, color, size: size || 1, life: 0.9, max: 0.9 });
  }
  updFx(dt) {
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.98; }
    if (this.parts.length) this.parts = this.parts.filter(p => p.life > 0);
    for (const f of this.fx) {
      f.life -= dt;
      if (f.kind === 'ko') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; f.rot += f.vr * dt; }
    }
    if (this.fx.length) this.fx = this.fx.filter(f => f.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 28 * dt; }
    if (this.texts.length) this.texts = this.texts.filter(t => t.life > 0);
  }

  /* ---------- rendering ---------- */
  render() {
    const c = this.ctx, v = this.view, t = this.time;
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = THEMES[this.mapDef.theme].edge; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0, sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    c.setTransform(v.k, 0, 0, v.k, v.ox + sx * v.k, v.oy + sy * v.k);
    const M = this.bg.M;
    c.drawImage(this.bg.canvas, -M, -M, W + M * 2, H + M * 2);

    // spawn warnings during prep
    if (this.phase === 'prep' && this.pendingInfo) {
      for (const k in this.pendingInfo) {
        const p = this.paths[k], e = p.entry, info = this.pendingInfo[k];
        const pulse = 1 + Math.sin(t * 6) * 0.1;
        c.save(); c.translate(e.x, e.y); c.scale(pulse, pulse);
        c.fillStyle = 'rgba(229,57,53,0.85)'; R.circle(c, 0, 0, 13); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1);
        c.restore();
        const types = Object.keys(info);
        types.slice(0, 3).forEach((ty, i) => {
          const ix = clamp(e.x + (e.x < W / 2 ? 22 : -22) * (e.y < 30 || e.y > H - 30 ? 0 : 1) + (e.y < 30 || e.y > H - 30 ? (i - (types.length - 1) / 2) * 24 : 0), 14, W - 14);
          const iy = clamp(e.y + (e.y < 30 ? 26 : e.y > H - 30 ? -26 : (i - (Math.min(3, types.length) - 1) / 2) * 22), 14, H - 14);
          R.cat(c, ty, ix, iy, 6, t, { walk: false, phase: i });
          c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2.5; c.font = 'bold 9px sans-serif'; c.textAlign = 'center';
          c.strokeText('x' + info[ty], ix + 8, iy + 8); c.fillText('x' + info[ty], ix + 8, iy + 8);
        });
      }
    }
    // slots
    for (const s of this.slots) {
      if (s.tower) continue;
      if (this.placing) {
        const a = 0.5 + 0.4 * Math.sin(t * 6);
        c.strokeStyle = `rgba(255,235,59,${a})`; c.lineWidth = 2.5; R.ell(c, s.x, s.y, 17, 11); c.stroke();
        c.fillStyle = `rgba(255,235,59,${a * 0.25})`; c.fill();
      } else if (this.wave === 0 && this.towers.length === 0) {
        const a = 0.25 + 0.25 * Math.sin(t * 4);
        c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2; R.ell(c, s.x, s.y, 17, 11); c.stroke();
      }
    }
    // selected range
    if (this.selected && this.towers.includes(this.selected)) {
      const st = this.selected;
      c.fillStyle = 'rgba(255,255,255,0.1)'; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5;
      R.circle(c, st.x, st.y, st.s.range); c.fill(); c.stroke();
    }
    // glue splats on ground
    for (const f of this.fx) if (f.kind === 'splat') { c.fillStyle = `rgba(240,248,255,${0.6 * f.life / f.max})`; R.ell(c, f.x, f.y, f.r, f.r * 0.6); c.fill(); }
    // base
    R.base(c, BASE.x, BASE.y, t, this.S.rooms, this.base.hp / this.base.max, this.base.hitT);
    // pickups
    for (const p of this.pickups) {
      if (p.life < 3 && !p.vac && Math.floor(t * 8) % 2) continue;
      const by = p.y - p.z - Math.abs(Math.sin(t * 4 + p.x)) * 2;
      c.fillStyle = 'rgba(0,0,0,0.2)'; R.ell(c, p.x, p.y + 3, 5, 2); c.fill();
      if (p.kind === 'cheese') R.cheese(c, p.x, by, 0.9, Math.sin(t * 3 + p.x) * 0.2);
      else if (p.kind === 'gold') { c.fillStyle = `rgba(255,235,59,${0.3 + 0.2 * Math.sin(t * 8)})`; R.circle(c, p.x, by, 10); c.fill(); R.cheese(c, p.x, by, 1.2, 0); }
      else if (p.kind === 'coin') { c.fillStyle = '#ffca28'; R.ell(c, p.x, by, 5 * Math.abs(Math.cos(t * 4 + p.x)) + 1, 5); c.fill(); c.strokeStyle = '#ff8f00'; c.lineWidth = 1; c.stroke(); }
      else if (p.kind === 'gear') { c.fillStyle = '#b0bec5'; R.star(c, p.x, by, 6, 8); c.fill(); c.fillStyle = '#546e7a'; R.circle(c, p.x, by, 2); c.fill(); }
      else if (p.kind === 'whisker') { c.strokeStyle = '#ffeb3b'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - 7, by + 2); c.quadraticCurveTo(p.x, by - 6, p.x + 7, by + 1); c.stroke(); c.fillStyle = 'rgba(255,255,150,0.5)'; R.star(c, p.x, by - 2, 7); c.fill(); }
    }
    // blockers
    for (const b of this.blockers) {
      const fade = b.life < 1.5 && Math.floor(t * 8) % 2 ? 0.5 : 1;
      c.globalAlpha = fade;
      if (b.kind === 'decoy') {
        R.mouse(c, b.x, b.y, t, { fur: '#ef9a9a', moving: true, face: Math.sin(t * 3) > 0 ? 1 : -1, scale: 1.2 });
        c.strokeStyle = '#e53935'; c.lineWidth = 1; c.beginPath(); c.moveTo(b.x, b.y - 14); c.lineTo(b.x + 4, b.y - 30); c.stroke();
        c.fillStyle = '#e53935'; R.ell(c, b.x + 4, b.y - 36, 6, 7); c.fill();
        c.strokeStyle = 'rgba(239,154,154,0.35)'; c.setLineDash([4, 4]); R.circle(c, b.x, b.y, b.lure); c.stroke(); c.setLineDash([]);
      } else {
        c.fillStyle = 'rgba(0,0,0,0.25)'; R.ell(c, b.x, b.y + 12, 26, 8); c.fill();
        R.cheese(c, b.x, b.y - 4, 3.2, 0);
        c.strokeStyle = `rgba(255,213,79,${0.3 + 0.2 * Math.sin(t * 5)})`; c.lineWidth = 2; R.circle(c, b.x, b.y, 55); c.stroke();
      }
      c.globalAlpha = 1;
      this.hpBar(c, b.x, b.y - (b.kind === 'giant' ? 30 : 24), 26, b.hp / b.maxHp, '#ffd54f');
    }
    // y-sorted actors
    const actors = [];
    for (const tw of this.towers) actors.push(tw);
    for (const e of this.enemies) actors.push(e);
    actors.push(this.mouse);
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) {
      if (a === this.mouse) this.drawMouse(c, t);
      else if (a.def) this.drawEnemy(c, a, t);
      else this.drawTower(c, a, t);
    }
    // projectiles
    for (const p of this.projs) this.drawProj(c, p, t);
    // fx
    for (const f of this.fx) this.drawFx(c, f, t);
    // particles
    for (const p of this.parts) {
      const a = Math.max(0, p.life / p.max);
      c.globalAlpha = a;
      c.fillStyle = p.color;
      if (p.kind === 'star') { R.star(c, p.x, p.y, p.size * 1.3); c.fill(); }
      else if (p.kind === 'plus') { c.fillRect(p.x - p.size, p.y - p.size * 0.3, p.size * 2, p.size * 0.6); c.fillRect(p.x - p.size * 0.3, p.y - p.size, p.size * 0.6, p.size * 2); }
      else if (p.ghost) { c.globalAlpha = a * 0.5; R.mouse(c, p.x, p.y, t, { fur: '#ffffff', alpha: 0.4 }); }
      else { R.circle(c, p.x, p.y, p.size * (0.5 + a * 0.5)); c.fill(); }
    }
    c.globalAlpha = 1;
    // floating texts
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const tx of this.texts) {
      const a = Math.min(1, tx.life / tx.max * 2), pop = 1 + Math.max(0, (tx.life - tx.max + 0.15)) * 3;
      c.globalAlpha = a;
      c.font = `900 ${Math.round(11 * tx.size * pop)}px "Trebuchet MS", sans-serif`;
      c.lineWidth = 3; c.strokeStyle = 'rgba(40,20,0,0.85)'; c.strokeText(tx.txt, tx.x, tx.y); c.fillStyle = tx.color; c.fillText(tx.txt, tx.x, tx.y);
    }
    c.globalAlpha = 1;
    // boss health bar
    const boss = this.enemies.find(e => e.boss && !e.dead);
    if (boss) {
      const bw = 260, bx = (W - bw) / 2, by = 10;
      c.fillStyle = 'rgba(0,0,0,0.6)'; R.rr(c, bx - 4, by - 4, bw + 8, 22, 8); c.fill();
      c.fillStyle = '#4a0f0f'; R.rr(c, bx, by + 6, bw, 9, 4); c.fill();
      c.fillStyle = '#e53935'; R.rr(c, bx, by + 6, Math.max(4, bw * boss.hp / boss.maxHp), 9, 4); c.fill();
      c.fillStyle = '#fff'; c.font = '900 9px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(`👑 ${boss.def.name.toUpperCase()}${boss.elite ? ' (ELITE)' : ''}`, W / 2, by + 1);
    }
    // frenzy tint
    if (this.frenzyT > 0) { c.fillStyle = `rgba(255,200,0,${0.06 + 0.04 * Math.sin(t * 10)})`; c.fillRect(-60, -60, W + 120, H + 120); }
  }
  hpBar(c, x, y, w, pct, col) {
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
    c.fillStyle = col || (pct > 0.5 ? '#76ff03' : pct > 0.25 ? '#ffd600' : '#ff1744'); c.fillRect(x - w / 2, y, w * clamp(pct, 0, 1), 3);
  }
  drawEnemy(c, e, t) {
    const alpha = e.def.sneaky ? 0.55 + 0.15 * Math.sin(t * 4 + e.phase) : 1;
    const squash = e.chew ? Math.abs(Math.sin(t * 12)) * 0.08 : 0;
    R.cat(c, e.type, e.x, e.y, e.r, t, {
      face: e.face, phase: e.phase, flash: e.flash > 0, elite: e.elite, slow: e.slowT > 0, stun: e.stunT > 0,
      rage: e.rageT > 0, alpha, walk: e.stunT <= 0 && e.pauseT <= 0, squash,
    });
    e.chew = 0;
    if (e.hp < e.maxHp && !e.boss) this.hpBar(c, e.x, e.y - e.r * 1.45 - 4, Math.max(16, e.r * 2), e.hp / e.maxHp);
  }
  drawTower(c, tw, t) {
    const pop = tw.popT > 0 ? 1 + Math.sin(tw.popT / 0.35 * Math.PI) * 0.18 : 1;
    c.save();
    if (pop !== 1) { c.translate(tw.x, tw.y); c.scale(pop, pop); c.translate(-tw.x, -tw.y); }
    R.tower(c, tw.type, tw.lvl, tw.x, tw.y, tw.ang, t, { fire: tw.fireT, broken: tw.broken, disabled: tw.disT > 0, ready: tw.cd <= tw.s.rate * 0.5 });
    c.restore();
    if (this.frenzyT > 0 && !tw.broken) { c.strokeStyle = `rgba(255,213,79,${0.5 + 0.3 * Math.sin(t * 12)})`; c.lineWidth = 2; R.ell(c, tw.x, tw.y + 2, 18, 11); c.stroke(); }
    if (tw.hp < tw.s.hp) this.hpBar(c, tw.x, tw.y + 12, 24, tw.hp / tw.s.hp, tw.broken ? '#ff1744' : '#4fc3f7');
  }
  drawMouse(c, t) {
    const m = this.mouse;
    const blink = m.invT > 0 && m.stunT <= 0 && Math.floor(t * 12) % 2;
    if (m.dashT > 0) { c.fillStyle = 'rgba(255,255,255,0.25)'; R.circle(c, m.x, m.y, 16); c.fill(); }
    // magnet ring hint
    c.strokeStyle = 'rgba(255,213,79,0.18)'; c.lineWidth = 1; R.circle(c, m.x, m.y, 55 * this.mods.magnet); c.stroke();
    R.mouse(c, m.x, m.y, t, { fur: m.fur, alpha: blink ? 0.4 : (m.alpha || 1), moving: m.moving, face: m.face, acc: m.acc, hat: m.hat, stun: m.stunT > 0 });
    if (m.stunT > 0) { c.fillStyle = '#ffeb3b'; for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.09; R.star(c, m.x + Math.cos(a) * 9, m.y - 24 + Math.sin(a) * 3, 3); c.fill(); } }
    if (m.repairing) { c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('🔧', m.x + 12, m.y - 20 + Math.sin(t * 10) * 2); }
  }
  drawProj(c, p, t) {
    switch (p.kind) {
      case 'pick': c.save(); c.translate(p.x, p.y); c.rotate(p.ang); c.fillStyle = '#f3dfb4'; c.fillRect(-5, -1, 10, 2); c.fillStyle = '#8d6e63'; c.fillRect(4, -0.7, 2, 1.4); c.restore(); break;
      case 'crumb': c.fillStyle = '#ffe082'; R.circle(c, p.x, p.y, 2.5); c.fill(); c.strokeStyle = '#c79100'; c.lineWidth = 0.8; c.stroke(); break;
      case 'cheese': c.fillStyle = '#ffc93c'; R.circle(c, p.x, p.y, 5); c.fill(); c.fillStyle = '#e0a020'; R.circle(c, p.x - 1.5, p.y - 1, 1.3); c.fill(); R.circle(c, p.x + 1.5, p.y + 1.5, 1); c.fill(); break;
      case 'glue': c.fillStyle = '#ffffff'; R.ell(c, p.x, p.y, 4.5, 3.5); c.fill(); c.fillStyle = 'rgba(200,230,255,0.8)'; R.circle(c, p.x - 1, p.y - 1, 1.5); c.fill(); break;
      case 'acorn': case 'bomblet': {
        const k = p.t / p.T, sh = Math.sin(k * Math.PI);
        c.fillStyle = 'rgba(0,0,0,0.2)'; R.ell(c, p.sx + (p.tx - p.sx) * k, p.sy + (p.ty - p.sy) * k, 4 - sh * 1.5, 2); c.fill();
        c.save(); c.translate(p.x, p.y); c.rotate(t * 10);
        if (p.kind === 'acorn') { const s = p.mini ? 0.6 : 1; c.scale(s, s); c.fillStyle = '#8d5524'; R.ell(c, 0, 1, 4.5, 5); c.fill(); c.fillStyle = '#5d3a1a'; R.ell(c, 0, -2.5, 5, 2.6); c.fill(); }
        else { c.fillStyle = '#ff7043'; R.circle(c, 0, 0, 3); c.fill(); }
        c.restore(); break;
      }
      case 'rocket': c.save(); c.translate(p.x, p.y); c.rotate(p.ang); c.fillStyle = '#eeeeee'; c.fillRect(-6, -2.5, 9, 5); c.fillStyle = '#e53935'; c.beginPath(); c.moveTo(3, -2.5); c.lineTo(8, 0); c.lineTo(3, 2.5); c.closePath(); c.fill(); c.fillStyle = '#e53935'; c.fillRect(-7, -4, 3, 8); c.fillStyle = '#ffab40'; R.circle(c, -8, 0, 2 + Math.random() * 1.5); c.fill(); c.restore(); break;
      case 'hairball': c.fillStyle = '#8d6e63'; R.circle(c, p.x, p.y, 4); c.fill(); c.strokeStyle = '#5d4037'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(p.x - 4, p.y); c.lineTo(p.x + 3, p.y - 2); c.moveTo(p.x - 2, p.y + 3); c.lineTo(p.x + 3, p.y + 1); c.stroke(); break;
    }
  }
  drawFx(c, f, t) {
    const k = f.life / f.max;
    switch (f.kind) {
      case 'ring': c.strokeStyle = `rgba(${f.color},${k})`; c.lineWidth = f.w * k + 0.5; R.circle(c, f.x, f.y, f.r0 + (f.r1 - f.r0) * (1 - k)); c.stroke(); break;
      case 'flash': c.fillStyle = `rgba(255,250,220,${k * 0.7})`; R.circle(c, f.x, f.y, f.r * (1.2 - k * 0.4)); c.fill(); break;
      case 'beam': c.strokeStyle = `rgba(${f.color},${k})`; c.lineWidth = f.w * (0.5 + k); c.beginPath(); c.moveTo(f.x1, f.y1); c.lineTo(f.x2, f.y2); c.stroke(); break;
      case 'bolt': {
        c.strokeStyle = `rgba(130,220,255,${k})`; c.lineWidth = 3 * k + 1; c.beginPath();
        for (let i = 0; i < f.pts.length - 1; i++) {
          const a = f.pts[i], b = f.pts[i + 1];
          c.moveTo(a.x, a.y);
          for (let j = 1; j <= 4; j++) { const q = j / 4; c.lineTo(a.x + (b.x - a.x) * q + (j < 4 ? (Math.random() - 0.5) * 10 : 0), a.y + (b.y - a.y) * q + (j < 4 ? (Math.random() - 0.5) * 10 : 0)); }
        }
        c.stroke(); c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = 1; c.stroke();
        break;
      }
      case 'snap': c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x - 12, f.y - 4 + (1 - k) * 4); c.lineTo(f.x + 12, f.y - 4 + (1 - k) * 4); c.stroke(); break;
      case 'marker': c.strokeStyle = `rgba(255,255,255,${k * 0.8})`; c.lineWidth = 2; R.ell(c, f.x, f.y, 10 * (1.5 - k * 0.5), 6 * (1.5 - k * 0.5)); c.stroke(); break;
      case 'ko': c.save(); c.globalAlpha = k; c.translate(f.x, f.y); c.rotate(f.rot); R.cat(c, f.type, 0, 0, f.r, t, { face: f.face, walk: false, stun: false }); c.restore(); c.globalAlpha = 1; break;
    }
  }
}
