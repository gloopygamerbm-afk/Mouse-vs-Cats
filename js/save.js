'use strict';
/* Persistent save data (localStorage) */
const Save = {
  key: 'mouse_vs_cats_save_v1',
  data: null,
  defaults() {
    return {
      v: 1, coins: 0, gears: 0, whiskers: 0, trophies: [],
      towers: ['toothpick', 'cannon', 'trap', 'glue'], mastery: {},
      abilities: ['bomb', 'dash', 'frenzy', 'repair'],
      mice: ['squeak'], mouse: 'squeak', skins: ['none'], skin: 'none',
      maps: ['meadow'],
      rooms: { storage: 0, walls: 0, bedroom: 0, workshop: 0, lab: 0, trophy: 0 },
      stage: 0, cleared: [],
      best: { endless: {}, bossrush: 0, challenge: {} },
      settings: { sfx: true, music: true, vibe: true },
      tut: {}, stats: { runs: 0, kills: 0, bosses: 0 },
    };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) { d = null; }
    const def = this.defaults();
    if (!d || typeof d !== 'object') d = def;
    // shallow-merge to support older saves gaining new fields
    for (const k in def) if (d[k] === undefined) d[k] = def[k];
    for (const k of ['rooms', 'best', 'settings', 'stats']) d[k] = Object.assign({}, def[k], d[k]);
    this.data = d;
    return d;
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* storage full / private mode */ } },
  reset() { this.data = this.defaults(); this.save(); },
  spend(c, g) {
    const d = this.data; c = c || 0; g = g || 0;
    if (d.coins < c || d.gears < g) return false;
    d.coins -= c; d.gears -= g; this.save(); return true;
  },
};
