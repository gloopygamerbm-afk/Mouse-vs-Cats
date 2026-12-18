'use strict';
/* =========================================================
   MOUSE VS. CATS — game data (towers, cats, upgrades, maps…)
   Add new content here; the engine reads everything from these tables.
   ========================================================= */
const W = 400, H = 620;               // logical battlefield size
const BASE = { x: 200, y: 320, r: 40 }; // the mouse hideout

/* ---------------- TOWERS ---------------- */
// grow: per-level multipliers (dmg +x, rate -x (faster), range +x, …)
const TOWER_ORDER = ['toothpick', 'cannon', 'trap', 'glue', 'acorn', 'sprinkler', 'garlic', 'electric', 'sniper', 'rocket'];
const TOWERS = {
  toothpick: { name: 'Toothpick Turret', short: 'Rapid-fire basic defense', cost: 50, unlock: 0, kind: 'bullet',
    dmg: 8, rate: 0.3, range: 105, projSpeed: 470, grow: { dmg: 0.55, rate: 0.1, range: 0.06 } },
  cannon: { name: 'Cheese Cannon', short: 'Explosive cheese balls', cost: 80, unlock: 0, kind: 'splash',
    dmg: 28, rate: 1.15, range: 112, splash: 38, projSpeed: 300, grow: { dmg: 0.6, rate: 0.06, range: 0.06, splash: 0.12 } },
  trap: { name: 'Mousetrap', short: 'Snaps & immobilizes cats', cost: 65, unlock: 0, kind: 'trap',
    dmg: 36, rate: 2.3, range: 74, stun: 1.4, grow: { dmg: 0.6, rate: 0.1, range: 0.06, stun: 0.2 } },
  glue: { name: 'Glue Tower', short: 'Slows cats down', cost: 70, unlock: 0, kind: 'glue',
    dmg: 5, rate: 0.95, range: 105, splash: 34, slow: 0.45, slowDur: 2.4, projSpeed: 280, grow: { dmg: 0.6, rate: 0.08, range: 0.06, slow: 0.12, splash: 0.1 } },
  acorn: { name: 'Acorn Launcher', short: 'Lobbed area damage', cost: 110, unlock: 150, kind: 'lob',
    dmg: 42, rate: 1.9, range: 140, splash: 54, grow: { dmg: 0.6, rate: 0.06, range: 0.05, splash: 0.1 } },
  sprinkler: { name: 'Water Sprinkler', short: 'Pushes cats backward', cost: 90, unlock: 200, kind: 'pulse',
    dmg: 8, rate: 2.0, range: 82, push: 32, grow: { dmg: 0.55, rate: 0.1, range: 0.07, push: 0.25 } },
  garlic: { name: 'Garlic Tower', short: 'Stinky damage over time', cost: 100, unlock: 250, kind: 'aura',
    dmg: 14, rate: 0.5, range: 76, grow: { dmg: 0.6, range: 0.1 } },
  electric: { name: 'Electric Cheese', short: 'Chains lightning between cats', cost: 130, unlock: 400, kind: 'chain',
    dmg: 22, rate: 1.05, range: 115, chains: 3, grow: { dmg: 0.55, rate: 0.08, range: 0.06 } },
  sniper: { name: 'Sniper Mouse', short: 'Huge long-range shots', cost: 150, unlock: 500, kind: 'sniper',
    dmg: 105, rate: 2.4, range: 250, grow: { dmg: 0.65, rate: 0.08, range: 0.05 }, tmode: 'strong' },
  rocket: { name: 'Rocket Mouse', short: 'Homing explosive rockets', cost: 175, unlock: 700, kind: 'rocket',
    dmg: 56, rate: 2.0, range: 170, splash: 50, projSpeed: 220, grow: { dmg: 0.6, rate: 0.08, range: 0.05, splash: 0.1 } },
};
const MAX_TOWER_LVL = 4;
const UPGRADE_COST_MUL = [0.8, 1.3, 2.0];

/* ---------------- CATS ---------------- */
const ENEMIES = {
  kitten:  { name: 'Kitten', hp: 16, speed: 44, reward: 3, dmg: 1, r: 9, cost: 1, desc: 'Small, fast, low health.' },
  tabby:   { name: 'Tabby Cat', hp: 38, speed: 34, reward: 5, dmg: 2, r: 12, cost: 2, desc: 'Your everyday house invader.' },
  fat:     { name: 'Fat Cat', hp: 125, speed: 19, reward: 12, dmg: 4, r: 17, cost: 5, desc: 'Slow but extremely durable.' },
  orange:  { name: 'Orange Menace', hp: 50, speed: 48, reward: 7, dmg: 3, r: 12, cost: 3, rage: true, desc: 'Gets FASTER when hit. One brain cell.' },
  persian: { name: 'Persian Cat', hp: 120, armor: 3, speed: 25, reward: 14, dmg: 4, r: 15, cost: 6, desc: 'High health, armored with a pot.' },
  sneaky:  { name: 'Sneaky Cat', hp: 62, speed: 42, reward: 9, dmg: 3, r: 11, cost: 4, sneaky: true, desc: 'Immune to traps, glue & water. Hard to spot.' },
  siamese: { name: 'Siamese Cat', hp: 85, speed: 30, reward: 11, dmg: 3, r: 12, cost: 5, ranged: { range: 95, rate: 2.4, dmg: 14, kind: 'hairball' }, desc: 'Spits hairballs at towers.' },
  ninja:   { name: 'Ninja Cat', hp: 46, speed: 90, reward: 9, dmg: 2, r: 10, cost: 3, dodge: 0.25, desc: 'Extremely fast. Dodges shots.' },
  laser:   { name: 'Laser Cat', hp: 130, armor: 2, speed: 28, reward: 15, dmg: 4, r: 13, cost: 7, ranged: { range: 125, rate: 3, dmg: 22, kind: 'laser' }, desc: 'Fires lasers from its eyes.' },
  bigtom:  { name: 'Big Tom', hp: 520, armor: 2, speed: 16, reward: 120, dmg: 10, r: 24, boss: 'mini', slam: { every: 6, range: 90, dur: 2 }, desc: 'Mini-boss. Belly-slams towers offline.' },
  king:    { name: 'King Cat', hp: 1300, armor: 4, speed: 14, reward: 300, dmg: 25, r: 30, boss: 'major', summon: { every: 5, type: 'kitten', n: 3 }, desc: 'BOSS. Summons royal kitten guards.' },
};
const ENEMY_ORDER = ['kitten', 'tabby', 'fat', 'orange', 'persian', 'sneaky', 'siamese', 'ninja', 'laser', 'bigtom', 'king'];
const WAVE_UNLOCK = { kitten: 1, tabby: 2, fat: 3, orange: 4, persian: 5, sneaky: 6, siamese: 7, ninja: 8, laser: 9 };
const SPAWN_GAP = { kitten: 0.55, tabby: 0.8, fat: 1.6, orange: 0.7, persian: 1.4, sneaky: 0.9, siamese: 1.2, ninja: 0.5, laser: 1.5 };

function hpScale(w) { return 1 + (w - 1) * 0.14 + Math.pow(Math.max(0, w - 1), 2) * 0.006; }

function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/* Wave generator. Returns { list:[{t,type,path,elite}], boss, eff } */
function buildWave(w, opt) {
  const rnd = seededRand(w * 7919 + (opt.seed || 0) * 131 + 17);
  const np = opt.paths;
  const order = [...Array(np).keys()].sort(() => rnd() - 0.5);
  const P = i => order[i % np];
  const rp = () => Math.floor(rnd() * np);
  const groups = [];
  const g = (type, n, path, start, gap) => groups.push({ type, n, path, start, gap: gap || SPAWN_GAP[type] || 1 });
  let boss = false, eff = w;

  const procedural = (ew, budgetMul, startOff) => {
    let avail = Object.keys(WAVE_UNLOCK).filter(k => WAVE_UNLOCK[k] <= ew && (!opt.only || opt.only.includes(k)));
    if (!avail.length) avail = opt.only ? opt.only.slice() : ['kitten'];
    const themes = ['mixed', 'swarm', 'tank', 'ranged', 'rush'];
    const theme = themes[Math.floor(rnd() * themes.length)];
    const fav = { swarm: ['kitten', 'ninja', 'orange'], tank: ['fat', 'persian'], ranged: ['siamese', 'laser'], rush: ['ninja', 'orange', 'sneaky'], mixed: [] }[theme];
    const newest = avail.filter(k => WAVE_UNLOCK[k] >= ew - 2);
    const weight = k => 1 + (fav.includes(k) ? 3 : 0) + (newest.includes(k) ? 1.5 : 0);
    let budget = (8 + ew * 5 + Math.pow(ew, 1.32)) * budgetMul * (opt.budgetMul || 1);
    const ng = 2 + Math.floor(rnd() * 2) + (ew > 12 ? 1 : 0);
    for (let i = 0; i < ng; i++) {
      let tot = avail.reduce((a, k) => a + weight(k), 0), r = rnd() * tot, type = avail[0];
      for (const k of avail) { r -= weight(k); if (r <= 0) { type = k; break; } }
      const n = Math.max(1, Math.min(40, Math.round(budget / ng / ENEMIES[type].cost)));
      g(type, n, rp(), startOff + i * 2.5 + rnd() * 2, SPAWN_GAP[type] * (ew > 20 ? 0.8 : 1));
    }
  };

  if (opt.mode === 'bossrush') {
    eff = 6 + w * 4; boss = true;
    g(w % 2 ? 'bigtom' : 'king', 1, P(0), 3);
    if (w >= 5) g(w % 2 ? 'king' : 'bigtom', 1, P(1), 10);
    procedural(eff, 0.4, 0);
  } else if (w <= 5 && !opt.only) {
    if (w === 1) g('kitten', 8, P(0), 0, 0.9);
    if (w === 2) { g('kitten', 6, P(0), 0); g('tabby', 4, P(1), 4); }
    if (w === 3) { g('tabby', 7, P(0), 0); g('kitten', 8, P(1), 2); g('fat', 1, P(2), 8); }
    if (w === 4) { g('orange', 5, P(0), 0); g('tabby', 6, P(1), 3); g('fat', 2, P(0), 9); }
    if (w === 5) { g('persian', 2, P(0), 0); g('orange', 6, P(1), 2); g('kitten', 10, P(2), 5); }
  } else {
    if (w % 10 === 0) {
      boss = true;
      const bosses = w === 10 ? ['bigtom'] : ['king'].concat(w >= 30 ? ['bigtom'] : [], w >= 40 ? ['king'] : []);
      bosses.forEach((b, i) => g(b, 1, P(i), 4 + i * 8));
      procedural(w, 0.5, 0);
    } else {
      if (w % 10 === 5 && w >= 15) { g('bigtom', 1, P(0), 6); boss = true; }
      procedural(w, 1, 0);
    }
  }
  const elitePct = eff >= 15 ? Math.min(0.35, (eff - 12) * 0.02) : 0;
  const list = [];
  for (const gr of groups) for (let i = 0; i < gr.n; i++) {
    list.push({ t: gr.start + i * gr.gap, type: gr.type, path: gr.path, elite: !ENEMIES[gr.type].boss && rnd() < elitePct });
  }
  list.sort((a, b) => a.t - b.t);
  return { list, boss, eff };
}

/* ---------------- ROGUELITE UPGRADES ---------------- */
const RARITY = { common: { w: 10, color: '#8bc34a', label: 'Common' }, rare: { w: 5, color: '#42a5f5', label: 'Rare' }, epic: { w: 2, color: '#ab47bc', label: 'Epic' } };
const mulKey = (m, key, type, v) => { m[key][type] = (m[key][type] || 1) * v; };
const UPGRADES = [
  { id: 'atkspd', icon: '☕', name: 'Caffeinated Crumbs', desc: '+20% attack speed for all towers.', rar: 'common', max: 5, apply: m => { m.rate *= 1.2; } },
  { id: 'dmg', icon: '🦷', name: 'Sharper Teeth', desc: '+15% damage for all towers.', rar: 'common', max: 6, apply: m => { m.dmg *= 1.15; } },
  { id: 'range', icon: '🔭', name: 'Binoculars', desc: '+12% range for all towers.', rar: 'common', max: 4, apply: m => { m.range *= 1.12; } },
  { id: 'cannon', icon: '🧀', tower: 'cannon', name: 'Extra Sharp Cheddar', desc: 'Cheese Cannon: +35% damage and +25% blast radius.', rar: 'common', max: 4, apply: m => { mulKey(m, 'tdmg', 'cannon', 1.35); mulKey(m, 'tsplash', 'cannon', 1.25); } },
  { id: 'toothpick', icon: '🪥', tower: 'toothpick', name: 'Splinter Storm', desc: 'Toothpick Turret: +40% attack speed, +20% damage.', rar: 'common', max: 4, apply: m => { mulKey(m, 'trate', 'toothpick', 1.4); mulKey(m, 'tdmg', 'toothpick', 1.2); } },
  { id: 'trap', icon: '🪤', tower: 'trap', name: 'Double Snap', desc: 'Mousetraps snap +1 extra cat and stun 40% longer.', rar: 'rare', max: 2, apply: m => { m.trapMulti += 1; mulKey(m, 'tstun', 'trap', 1.4); } },
  { id: 'acorn', icon: '🌰', tower: 'acorn', name: 'Acorn Splitter', desc: 'Acorns burst into 3 bonus mini-acorns.', rar: 'rare', max: 2, apply: m => { m.acornSplit += 3; } },
  { id: 'glue', icon: '🫙', tower: 'glue', name: 'Super Glue', desc: 'Glue slows 15% more and lasts 50% longer.', rar: 'common', max: 3, apply: m => { m.slowBonus += 0.15; m.slowDur *= 1.5; } },
  { id: 'sprinkler', icon: '🧊', tower: 'sprinkler', name: 'Ice Water', desc: 'Sprinklers push 50% further and chill (slow) cats.', rar: 'rare', max: 2, apply: m => { mulKey(m, 'tpush', 'sprinkler', 1.5); m.sprinkChill += 0.3; } },
  { id: 'garlic', icon: '🧄', tower: 'garlic', name: 'Extra Stinky', desc: 'Garlic: +25% radius and +40% damage.', rar: 'common', max: 3, apply: m => { mulKey(m, 'trange', 'garlic', 1.25); mulKey(m, 'tdmg', 'garlic', 1.4); } },
  { id: 'electric', icon: '🔌', tower: 'electric', name: 'Overcharged', desc: 'Electric Cheese chains to 2 more cats.', rar: 'rare', max: 3, apply: m => { m.chain += 2; } },
  { id: 'sniper', icon: '🎯', tower: 'sniper', name: 'Hollow-Point Peas', desc: 'Sniper shots pierce a 2nd cat, +25% crit chance.', rar: 'rare', max: 2, apply: m => { m.pierce += 1; m.sniperCrit += 0.25; } },
  { id: 'rocket', icon: '🎆', tower: 'rocket', name: 'Cluster Rockets', desc: 'Rockets burst into 4 bomblets on impact.', rar: 'epic', max: 1, apply: m => { m.cluster += 4; } },
  { id: 'stun', icon: '⚡', name: 'Static Whiskers', desc: 'All towers gain a 6% chance to stun cats.', rar: 'rare', max: 3, syn: ['trap', 'electric'], apply: m => { m.stun += 0.06; } },
  { id: 'crit', icon: '🍀', name: 'Lucky Paw', desc: '+10% critical hit chance.', rar: 'common', max: 4, apply: m => { m.crit += 0.1; } },
  { id: 'critdmg', icon: '💥', name: 'Big Squeak Energy', desc: 'Critical hits deal 3x damage (instead of 2x).', rar: 'rare', max: 1, apply: m => { m.critMul = 3; } },
  { id: 'sticky', icon: '🍯', name: 'Sticky Situation', desc: 'Slowed cats take +30% damage.', rar: 'rare', max: 2, syn: ['glue', 'sprinkler'], apply: m => { m.slowVuln += 0.3; } },
  { id: 'shock', icon: '😵', name: 'Shock & Awe', desc: 'Stunned cats take +60% damage.', rar: 'rare', max: 2, syn: ['trap', 'electric'], apply: m => { m.stunVuln += 0.6; } },
  { id: 'burn', icon: '🔥', name: 'Melted Cheese', desc: 'Explosions leave burning cheese (damage over time).', rar: 'rare', max: 2, syn: ['cannon', 'acorn', 'rocket'], apply: m => { m.burn += 1; } },
  { id: 'chainreact', icon: '💣', name: 'Chain Reaction', desc: 'Defeated cats have a 15% chance to explode.', rar: 'epic', max: 2, apply: m => { m.explodeOnKill += 0.15; } },
  { id: 'bounty', icon: '💰', name: 'Cat Bounty', desc: '+1 cheese for every cat defeated.', rar: 'common', max: 4, apply: m => { m.killBonus += 1; } },
  { id: 'interest', icon: '🏦', name: 'Cheese Savings', desc: 'Earn 10% of your cheese (max 60) after each wave.', rar: 'rare', max: 2, apply: m => { m.interest += 0.1; } },
  { id: 'fortify', icon: '🚪', name: 'Reinforced Door', desc: '+8 max base HP and heal 8.', rar: 'common', max: 5, apply: (m, g) => { g.base.max += 8; g.base.hp += 8; } },
  { id: 'regen', icon: '💗', name: 'Mouse Nurses', desc: 'Base regenerates 1 HP every 4s during waves.', rar: 'rare', max: 2, apply: m => { m.baseRegen += 0.25; } },
  { id: 'mousepower', icon: '🐭', name: 'Mighty Mouse', desc: 'Your mouse deals 2x damage and attacks 30% faster.', rar: 'common', max: 3, apply: m => { m.mouseDmg *= 2; m.mouseRate *= 1.3; } },
  { id: 'magnet', icon: '🧲', name: 'Cheese Magnet', desc: '2x pickup radius and +20% mouse speed.', rar: 'common', max: 2, apply: m => { m.magnet *= 2; m.mouseSpeed *= 1.2; } },
  { id: 'cdr', icon: '⏱️', name: 'Quick Paws', desc: 'Ability cooldowns -20%.', rar: 'rare', max: 2, apply: m => { m.cdr *= 0.8; } },
  { id: 'execute', icon: '🦶', name: 'Squish!', desc: 'Non-boss cats below 12% HP are instantly squished.', rar: 'epic', max: 1, apply: m => { m.execute = 0.12; } },
  { id: 'goldrush', icon: '✨', name: 'Gold Rush', desc: 'Golden cheese drops 3x more often.', rar: 'common', max: 2, apply: m => { m.golden *= 3; } },
  { id: 'discount', icon: '🏷️', name: 'Mouse Union Deal', desc: 'Towers and upgrades cost 15% less.', rar: 'rare', max: 2, apply: m => { m.costMul *= 0.85; } },
  { id: 'sturdy', icon: '🪵', name: 'Sturdy Planks', desc: 'Towers get +60% HP and slowly self-repair.', rar: 'common', max: 2, apply: m => { m.towerHp *= 1.6; m.selfRepair += 3; } },
  { id: 'giantslayer', icon: '🗡️', name: 'Giant Slayer', desc: '+40% damage vs bosses and elite cats.', rar: 'rare', max: 3, apply: m => { m.giant += 0.4; } },
  { id: 'cheesy', icon: '🧀', name: 'Cheese Fountain', desc: 'Gain 80 cheese right now!', rar: 'common', max: 99, apply: (m, g) => { g.addCheese(80, true); } },
];

/* ---------------- ABILITIES ---------------- */
const ABILITY_ORDER = ['bomb', 'dash', 'frenzy', 'repair', 'decoy', 'giant'];
const ABILITIES = {
  bomb:   { name: 'Cheese Bomb', icon: '💣', cd: 16, unlock: 0, desc: 'Big cheesy explosion around your mouse.' },
  dash:   { name: 'Mouse Dash', icon: '💨', cd: 10, unlock: 0, desc: '3x speed, immune to bonks, vacuums cheese.' },
  frenzy: { name: 'Cheese Frenzy', icon: '⚡', cd: 35, unlock: 0, desc: 'All towers attack 2x faster for 6s.' },
  repair: { name: 'Emergency Repair', icon: '🔧', cd: 45, unlock: 0, desc: 'Heal base 30% and fully repair all towers.' },
  decoy:  { name: 'Decoy Mouse', icon: '🎈', cd: 28, unlock: 250, desc: 'Lures nearby cats off the path.' },
  giant:  { name: 'Giant Cheese', icon: '🧀', cd: 50, unlock: 600, desc: 'A giant cheese wall that blocks & damages cats.' },
};

/* ---------------- MICE & SKINS ---------------- */
const MICE = {
  squeak:  { name: 'Squeak', cost: 0, fur: '#a7abb5', acc: null, desc: 'Balanced hero. Small, brave, squeaky.' },
  brie:    { name: 'Brie', cost: 300, fur: '#f3e9e2', acc: 'bow', desc: '+25% speed, 1.5x cheese magnet.' },
  prof:    { name: 'Prof. Whiskers', cost: 600, fur: '#c9b8a0', acc: 'glasses', desc: '-25% ability cooldowns.' },
  cheddar: { name: 'Captain Cheddar', cost: 900, fur: '#d9a066', acc: 'pirate', desc: '2.5x mouse damage, +5 base HP.' },
  shadow:  { name: 'Shadow', cost: 1500, gears: 10, fur: '#4b4b57', acc: 'headband', desc: '+8% crit chance, Dash cooldown halved.' },
};
const SKINS = {
  none:   { name: 'Natural', cost: 0 },
  party:  { name: 'Party Hat', cost: 200, hat: 'party' },
  ghost:  { name: 'Ghostly', cost: 350, fur: '#e8f4ff', alpha: 0.75 },
  chef:   { name: 'Chef Hat', cost: 400, hat: 'chef' },
  golden: { name: 'Golden Fur', cost: 500, fur: '#f2c14e' },
  crown:  { name: 'Royal Crown', cost: 0, whiskers: 3, hat: 'crown' },
};

/* ---------------- HIDEOUT ROOMS ---------------- */
const ROOM_ORDER = ['storage', 'walls', 'bedroom', 'workshop', 'lab', 'trophy'];
const ROOMS = {
  storage:  { name: 'Cheese Storage', icon: '🧀', max: 5, base: 80, desc: l => `+${l * 25} starting cheese` },
  walls:    { name: 'Defensive Walls', icon: '🧱', max: 5, base: 100, desc: l => `+${l * 4} base HP` },
  bedroom:  { name: 'Mouse Bedroom', icon: '🛏️', max: 3, base: 150, desc: l => `Base heals ${l} HP after each wave` },
  workshop: { name: 'Workshop', icon: '🔨', max: 5, base: 140, desc: l => `Towers cost ${l * 4}% less` },
  lab:      { name: 'Laboratory', icon: '🧪', max: 3, base: 250, desc: l => `${l} upgrade reroll${l === 1 ? '' : 's'} per run` },
  trophy:   { name: 'Trophy Room', icon: '🏆', max: 5, base: 200, desc: l => `+${l * 8}% coins earned` },
};
function roomCost(id, lvl) { return { c: Math.round(ROOMS[id].base * Math.pow(lvl + 1, 1.5)), g: lvl >= 2 ? lvl : 0 }; }
function masteryCost(lvl) { return { c: 120 * (lvl + 1), g: lvl >= 2 ? lvl - 1 : 0 }; }
const MAX_MASTERY = 5;

/* ---------------- MAPS ---------------- */
const MAPS = {
  meadow: { name: 'Sunny Meadow', theme: 'meadow', cost: 0, stage: -1, desc: 'A grassy garden with 3 paths.',
    paths: [
      [[200, -20], [200, 50], [80, 70], [70, 170], [200, 190], [200, 278]],
      [[-20, 540], [90, 540], [110, 440], [170, 410], [178, 358]],
      [[420, 500], [320, 500], [330, 400], [300, 340], [240, 332]],
    ] },
  pantry: { name: 'Pantry Cellar', theme: 'pantry', cost: 500, stage: 2, desc: 'A crumb-covered cellar. 4 paths.',
    paths: [
      [[120, -20], [120, 80], [300, 80], [300, 170], [200, 190], [200, 278]],
      [[280, 640], [280, 550], [100, 550], [100, 460], [200, 440], [200, 362]],
      [[-20, 330], [50, 330], [50, 250], [130, 250], [160, 318]],
      [[420, 300], [350, 300], [350, 400], [270, 400], [238, 340]],
    ] },
  junkyard: { name: 'Moonlit Junkyard', theme: 'junkyard', cost: 1200, stage: 5, desc: 'Long winding paths. 4 entrances.',
    paths: [
      [[-20, 40], [340, 40], [340, 130], [60, 130], [60, 220], [200, 230], [200, 278]],
      [[420, 600], [60, 600], [60, 510], [340, 510], [340, 420], [200, 410], [200, 362]],
      [[-20, 420], [30, 420], [30, 320], [158, 320]],
      [[420, 240], [370, 240], [370, 320], [242, 320]],
    ] },
};
const MAP_ORDER = ['meadow', 'pantry', 'junkyard'];

/* ---------------- GAME MODES ---------------- */
const STAGES = [
  { name: 'First Whiskers', map: 'meadow', waves: 8, hp: 1 },
  { name: 'Kitten Caboodle', map: 'meadow', waves: 12, hp: 1 },
  { name: 'Big Tom Arrives', map: 'meadow', waves: 15, hp: 1 },
  { name: 'Pantry Raid', map: 'pantry', waves: 12, hp: 1.1 },
  { name: 'Crumbs of Doom', map: 'pantry', waves: 16, hp: 1.15 },
  { name: 'The King Awakens', map: 'pantry', waves: 20, hp: 1.2 },
  { name: 'Junkyard Jamboree', map: 'junkyard', waves: 15, hp: 1.3 },
  { name: 'Rust & Fur', map: 'junkyard', waves: 20, hp: 1.35 },
  { name: 'Cat-astrophe', map: 'junkyard', waves: 30, hp: 1.4 },
];
const CHALLENGES = [
  { id: 'zoomies', icon: '💨', name: 'Zoomies', desc: 'All cats are 40% faster.', mods: { espeed: 1.4 }, waves: 15, reward: 1.5 },
  { id: 'broke', icon: '🪙', name: 'Broke Mouse', desc: 'Earn 50% less cheese.', mods: { cheese: 0.5 }, waves: 15, reward: 1.6 },
  { id: 'glass', icon: '🥛', name: 'Glass Hideout', desc: 'Your base has only 5 HP.', mods: { baseHp: 5 }, waves: 15, reward: 1.8 },
  { id: 'ninja', icon: '🥷', name: 'Ninja Night', desc: 'Only ninjas, sneaky cats & kittens. Lots of them.', mods: { only: ['ninja', 'sneaky', 'kitten'], budgetMul: 1.3 }, waves: 15, reward: 1.7 },
  { id: 'tiny', icon: '🏰', name: 'Tiny Army', desc: 'Max 5 towers, but towers deal +50% damage.', mods: { maxTowers: 5, dmg: 1.5 }, waves: 15, reward: 1.7 },
  { id: 'chonk', icon: '🍔', name: 'Chonky Bois', desc: 'Cats have 2x HP but drop 60% more cheese.', mods: { ehp: 2, cheese: 1.6 }, waves: 15, reward: 1.6 },
];
const TROPHY_NAMES = { bigtom: "Big Tom's Eyepatch", king: "King Cat's Crown" };
const TROPHY_ICONS = { bigtom: '🏴‍☠️', king: '👑' };
