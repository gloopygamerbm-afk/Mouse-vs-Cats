'use strict';
/* =========================================================
   MOUSE VS. CATS — UI, menus, sheets, modals & meta progression
   ========================================================= */
const $ = (s, p) => (p || document).querySelector(s);
const $$ = (s, p) => [...(p || document).querySelectorAll(s)];
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

const UI = (() => {
  let screen = 'menu';
  let shopTab = 'towers';
  let selectedMap = 'meadow';
  let toastT = null, bannerT = null, tipT = null;
  let sheetKind = null, sheetData = null;
  let menuAnimT = 0;

  /* ---------- helpers ---------- */
  function curBarHTML() {
    const S = Save.data;
    return `<div class="curbar">
      <div class="cur">🪙 <b>${S.coins}</b></div>
      <div class="cur">⚙️ <b>${S.gears}</b></div>
      <div class="cur">✨ <b>${S.whiskers}</b></div>
      <div class="cur">🏆 <b>${S.trophies.length}</b></div>
    </div>`;
  }
  function pipsHTML(cur, max) {
    let s = '<div class="lvlpips">';
    for (let i = 0; i < max; i++) s += `<i class="${i < cur ? 'on' : ''}"></i>`;
    return s + '</div>';
  }
  function priceHTML(c, g, w) {
    const parts = [];
    if (c) parts.push(`${c}🪙`);
    if (g) parts.push(`${g}⚙️`);
    if (w) parts.push(`${w}✨`);
    return parts.length ? parts.join(' + ') : 'FREE';
  }
  function canAfford(c, g, w) {
    const S = Save.data;
    return S.coins >= (c || 0) && S.gears >= (g || 0) && S.whiskers >= (w || 0);
  }
  function spendAll(c, g, w) {
    const S = Save.data;
    if (!canAfford(c, g, w)) return false;
    S.coins -= (c || 0); S.gears -= (g || 0); S.whiskers -= (w || 0);
    Save.save();
    return true;
  }

  /* ---------- navigation ---------- */
  function show(name) {
    screen = name;
    closeModal();
    closeSheet();
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + name));
    if (name === 'menu') { renderMenu(); Sfx.music('menu'); }
    else if (name === 'campaign') renderCampaign();
    else if (name === 'modes') renderModes();
    else if (name === 'shop') renderShop();
    else if (name === 'base') renderBase();
    else if (name === 'settings') renderSettings();
  }

  /* ---------- toast, banner, vignette, tip ---------- */
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2000);
  }
  function banner(title, sub, cls) {
    const b = $('#banner');
    b.className = cls || '';
    $('.b-title', b).textContent = title;
    $('.b-sub', b).textContent = sub || '';
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => b.classList.remove('show'), 2300);
  }
  function damageFlash() {
    const v = $('#vignette');
    v.classList.add('hit');
    setTimeout(() => v.classList.remove('hit'), 260);
  }
  function showTip(msg, ms) {
    const t = $('#tip');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(tipT);
    if (ms) tipT = setTimeout(() => t.classList.remove('show'), ms);
  }
  function hideTip() { $('#tip').classList.remove('show'); }
  function tutorial(ev) {
    const S = Save.data;
    if (S.tut.done) return;
    if (ev === 'start') {
      showTip('👆 Tap a dirt pad (or Build) to place your first tower!');
    } else if (ev === 'built' && !S.tut.built) {
      S.tut.built = true; Save.save();
      showTip('⚔️ Great! Tap START WAVE when ready. Tap the ground to steer your mouse!');
    } else if (ev === 'waveStarted' && !S.tut.wave) {
      S.tut.wave = true; Save.save();
      showTip('🧀 Move your mouse near dropped cheese to collect it & help shoot cats!', 5000);
    } else if (ev === 'moved' && S.tut.wave) {
      S.tut.done = true; Save.save();
      hideTip();
    }
  }

  /* ---------- animated menu & hideout canvases ---------- */
  function tickVisuals(dt) {
    menuAnimT += dt;
    if (screen === 'menu') drawMenuCanvas(menuAnimT);
    else if (screen === 'base') drawBaseCanvas(menuAnimT);
  }
  function drawMenuCanvas(t) {
    const cv = $('#menuCv');
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(rect.width * dpr), ch = Math.round(rect.height * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const c = cv.getContext('2d');
    const w = rect.width, h = rect.height;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    // cozy ground hill
    const cx = w / 2, cy = h * 0.62;
    c.fillStyle = '#5fa040';
    R.ell(c, cx, cy + 44, w * 0.56, 54); c.fill();
    c.fillStyle = '#7cc35a';
    R.ell(c, cx, cy + 38, w * 0.5, 44); c.fill();
    // dirt path curves
    c.strokeStyle = '#d3a26a'; c.lineWidth = 18; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-10, cy + 28); c.quadraticCurveTo(cx - 50, cy + 16, cx, cy + 16); c.quadraticCurveTo(cx + 50, cy + 16, w + 10, cy + 28); c.stroke();
    // base
    R.base(c, cx, cy - 4, t, Save.data.rooms, 1, 0);
    // peeking cats on left & right
    const lx = cx - Math.min(130, w * 0.36) + Math.sin(t * 1.4) * 14;
    const rx = cx + Math.min(130, w * 0.36) - Math.sin(t * 1.1 + 1) * 14;
    R.cat(c, 'orange', lx, cy + 26, 13, t, { face: 1, phase: 0.2 });
    R.cat(c, 'kitten', lx - 28, cy + 34, 9, t, { face: 1, phase: 1.5 });
    R.cat(c, 'fat', rx, cy + 24, 16, t, { face: -1, phase: 2.1 });
    R.cat(c, 'ninja', rx + 26, cy + 34, 10, t, { face: -1, phase: 3.4 });
    // player mouse patrolling front
    const S = Save.data;
    const mDef = MICE[S.mouse] || MICE.squeak, sk = SKINS[S.skin] || SKINS.none;
    const mx = cx + Math.sin(t * 1.2) * 34;
    const mFace = Math.cos(t * 1.2) >= 0 ? 1 : -1;
    R.mouse(c, mx, cy + 32, t, { fur: sk.fur || mDef.fur, alpha: sk.alpha, acc: mDef.acc, hat: sk.hat, moving: true, face: mFace, scale: 1.5 });
    // floating cheese sparkles
    R.cheese(c, cx - 72, cy - 34 + Math.sin(t * 2.5) * 4, 1.1, Math.sin(t) * 0.2);
    R.cheese(c, cx + 72, cy - 28 + Math.cos(t * 2.2) * 4, 1.0, -Math.sin(t) * 0.2);
  }
  function drawBaseCanvas(t) {
    const cv = $('#baseCv');
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(rect.width * dpr), ch = Math.round(rect.height * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const c = cv.getContext('2d');
    const w = rect.width, h = rect.height;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // warm sky / underground cutaway
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4f88c6'); g.addColorStop(0.55, '#8ac46c'); g.addColorStop(0.56, '#5c3c20'); g.addColorStop(1, '#3b2412');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // clouds
    c.fillStyle = 'rgba(255,255,255,0.45)';
    const c1 = ((t * 10) % (w + 80)) - 40;
    R.ell(c, c1, 28, 28, 11); c.fill(); R.ell(c, c1 + 14, 24, 18, 9); c.fill();
    // grass strip
    c.fillStyle = '#6ab04c'; c.fillRect(0, h * 0.52, w, 16);
    // underground room chambers glowing underneath
    const rooms = Save.data.rooms;
    const rList = [
      { id: 'storage', x: w * 0.2, y: h * 0.78, col: '#ffca28', ic: '🧀' },
      { id: 'bedroom', x: w * 0.5, y: h * 0.80, col: '#ff8a65', ic: '🛏️' },
      { id: 'lab', x: w * 0.8, y: h * 0.78, col: '#76ff03', ic: '🧪' },
    ];
    for (const rm of rList) {
      const lv = rooms[rm.id] || 0;
      c.fillStyle = lv > 0 ? '#2b180b' : 'rgba(20,10,5,0.4)';
      R.rr(c, rm.x - 34, rm.y - 20, 68, 40, 12); c.fill();
      c.strokeStyle = lv > 0 ? rm.col : 'rgba(255,255,255,0.12)'; c.lineWidth = 2; c.stroke();
      c.font = '18px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.globalAlpha = lv > 0 ? 1 : 0.25;
      c.fillText(rm.ic, rm.x, rm.y - 2);
      c.fillStyle = '#fff6e0'; c.font = 'bold 10px sans-serif';
      c.fillText(lv > 0 ? `Lv.${lv}` : 'Locked', rm.x, rm.y + 13);
      c.globalAlpha = 1;
    }
    // central hideout mound on surface
    R.base(c, w / 2, h * 0.48, t, rooms, 1, 0);
    // mouse hero
    const S = Save.data, mDef = MICE[S.mouse] || MICE.squeak, sk = SKINS[S.skin] || SKINS.none;
    const mx = w / 2 + Math.sin(t * 1.4) * 58;
    R.mouse(c, mx, h * 0.57, t, { fur: sk.fur || mDef.fur, alpha: sk.alpha, acc: mDef.acc, hat: sk.hat, moving: true, face: Math.cos(t * 1.4) >= 0 ? 1 : -1, scale: 1.4 });
  }

  /* ---------- MAIN MENU ---------- */
  function renderMenu() {
    const S = Save.data;
    const nextIdx = Math.min(S.stage, STAGES.length - 1);
    const nextStage = STAGES[nextIdx];
    const scr = $('#scr-menu');
    scr.innerHTML = `
      ${curBarHTML()}
      <canvas id="menuCv"></canvas>
      <div class="logo">
        <span class="l1">MOUSE</span>
        <span class="l2">VS.</span>
        <span class="l3">CATS</span>
      </div>
      <div class="menu-btns">
        <button class="btn green play" id="m-play">▶ CAMPAIGN <span style="font-size:13px;opacity:.9">(${nextStage.name})</span></button>
        <div class="grid2">
          <button class="btn blue" id="m-modes">🔥 MODES</button>
          <button class="btn" id="m-shop">🛒 SHOP</button>
        </div>
        <div class="grid3">
          <button class="btn dark tile" id="m-base"><i>🏠</i><span>Hideout</span></button>
          <button class="btn dark tile" id="m-heroes"><i>🐭</i><span>Heroes</span></button>
          <button class="btn dark tile" id="m-set"><i>⚙️</i><span>Settings</span></button>
        </div>
      </div>
      <div class="ver">Mouse vs. Cats • Mobile Tower Defense</div>
    `;
    $('#m-play', scr).onclick = () => { Sfx.play('click'); show('campaign'); };
    $('#m-modes', scr).onclick = () => { Sfx.play('click'); show('modes'); };
    $('#m-shop', scr).onclick = () => { Sfx.play('click'); shopTab = 'towers'; show('shop'); };
    $('#m-base', scr).onclick = () => { Sfx.play('click'); show('base'); };
    $('#m-heroes', scr).onclick = () => { Sfx.play('click'); shopTab = 'mice'; show('shop'); };
    $('#m-set', scr).onclick = () => { Sfx.play('click'); show('settings'); };
  }

  /* ---------- CAMPAIGN ---------- */
  function renderCampaign() {
    const S = Save.data;
    const scr = $('#scr-campaign');
    scr.className = 'screen sub active';
    scr.innerHTML = `
      <div class="subhead">
        <button class="back">◀</button>
        <h2>🗺️ Campaign</h2>
        <div class="cur">🪙 <b>${S.coins}</b></div>
      </div>
      <div class="scroll" id="camp-list"></div>
    `;
    $('.back', scr).onclick = () => { Sfx.play('click'); show('menu'); };
    const list = $('#camp-list', scr);
    STAGES.forEach((st, i) => {
      const done = S.cleared.includes(i);
      const locked = i > S.stage;
      const card = el('div', 'card' + (locked ? ' locked' : ''));
      card.innerHTML = `
        <div class="row">
          <div class="stage-num ${done ? 'done' : ''}">${done ? '✓' : locked ? '🔒' : i + 1}</div>
          <div class="grow">
            <h3>${st.name}</h3>
            <p>${MAPS[st.map].name} • ${st.waves} Waves${st.hp > 1 ? ` • ${Math.round(st.hp * 100)}% Cat HP` : ''}</p>
            ${!done && !locked ? `<span class="badge">First Clear: +${150 * (i + 1)}🪙 +${i + 1}⚙️</span>` : ''}
          </div>
          ${locked ? '' : `<button class="btn ${done ? 'dark' : 'green'} small">PLAY</button>`}
        </div>
      `;
      if (!locked) $('button', card).onclick = () => { Sfx.play('click'); App.start({ mode: 'campaign', stage: i }); };
      list.appendChild(card);
    });
  }

  /* ---------- GAME MODES ---------- */
  function renderModes() {
    const S = Save.data;
    if (!S.maps.includes(selectedMap)) selectedMap = 'meadow';
    const scr = $('#scr-modes');
    scr.className = 'screen sub active';
    scr.innerHTML = `
      <div class="subhead">
        <button class="back">◀</button>
        <h2>🔥 Game Modes</h2>
        <div class="cur">🪙 <b>${S.coins}</b></div>
      </div>
      <div class="scroll" id="modes-body"></div>
    `;
    $('.back', scr).onclick = () => { Sfx.play('click'); show('menu'); };
    const body = $('#modes-body', scr);

    // Map selector card
    const mapCard = el('div', 'card');
    mapCard.innerHTML = `<h3>🗺️ Select Battlefield</h3><p style="margin:4px 0 8px">${MAPS[selectedMap].desc}</p><div class="chips" id="map-chips"></div>`;
    const chips = $('#map-chips', mapCard);
    for (const id of MAP_ORDER) {
      const md = MAPS[id], owned = S.maps.includes(id);
      const ch = el('button', 'chip' + (selectedMap === id ? ' on' : '') + (owned ? '' : ' lock'));
      ch.textContent = owned ? md.name : `🔒 ${md.name} (${md.cost}🪙)`;
      ch.onclick = () => {
        if (owned) { selectedMap = id; Sfx.play('click'); renderModes(); }
        else if (canAfford(md.cost)) {
          openConfirm(`Unlock ${md.name}?`, `Buy early for ${md.cost}🪙 (or clear Campaign Stage ${md.stage + 1}).`, () => {
            if (spendAll(md.cost)) { S.maps.push(id); Save.save(); selectedMap = id; Sfx.play('upgrade'); toast(`${md.name} unlocked!`); renderModes(); }
          });
        } else toast(`Need ${md.cost}🪙 or clear Stage ${md.stage + 1}`);
      };
      chips.appendChild(ch);
    }
    body.appendChild(mapCard);

    // Endless
    const endBest = S.best.endless[selectedMap] || 0;
    const endCard = el('div', 'card');
    endCard.innerHTML = `
      <div class="row">
        <div class="grow">
          <h3>♾️ Endless Mode</h3>
          <p>Survive endless waves of increasingly ridiculous cats!</p>
          <span class="badge">Best on ${MAPS[selectedMap].name}: Wave ${endBest}</span>
        </div>
        <button class="btn green small">PLAY</button>
      </div>
    `;
    $('button', endCard).onclick = () => { Sfx.play('click'); App.start({ mode: 'endless', map: selectedMap }); };
    body.appendChild(endCard);

    // Boss Rush
    const brCard = el('div', 'card');
    brCard.innerHTML = `
      <div class="row">
        <div class="grow">
          <h3>👑 Boss Rush</h3>
          <p>Every wave brings Big Tom or King Cat! +300 bonus starting cheese.</p>
          <span class="badge">Best Wave: ${S.best.bossrush || 0}</span>
        </div>
        <button class="btn red small">FIGHT</button>
      </div>
    `;
    $('button', brCard).onclick = () => { Sfx.play('click'); App.start({ mode: 'bossrush', map: selectedMap }); };
    body.appendChild(brCard);

    // Challenges
    body.appendChild(el('h3', '', '<div style="margin:12px 4px 8px;color:var(--cheese)">⚡ Challenge Modes</div>'));
    for (const c of CHALLENGES) {
      const done = !!S.best.challenge[c.id];
      const card = el('div', 'card');
      card.innerHTML = `
        <div class="row">
          <div style="font-size:30px;width:40px;text-align:center">${c.icon}</div>
          <div class="grow">
            <h3>${c.name} ${done ? '<span class="badge ok">CLEARED</span>' : ''}</h3>
            <p>${c.desc}</p>
            <span class="badge">${c.waves} Waves • ${c.reward}x 🪙</span>
          </div>
          <button class="btn purple small">GO</button>
        </div>
      `;
      $('button', card).onclick = () => { Sfx.play('click'); App.start({ mode: 'challenge', challenge: c.id, map: selectedMap }); };
      body.appendChild(card);
    }
  }

  /* ---------- SHOP ---------- */
  function renderShop() {
    const S = Save.data;
    const scr = $('#scr-shop');
    scr.className = 'screen sub active';
    scr.innerHTML = `
      <div class="subhead">
        <button class="back">◀</button>
        <h2>🛒 Shop</h2>
      </div>
      <div style="padding:8px 12px 0">${curBarHTML()}</div>
      <div class="tabs">
        <button class="tab ${shopTab === 'towers' ? 'on' : ''}" data-t="towers">🏰 Towers</button>
        <button class="tab ${shopTab === 'abilities' ? 'on' : ''}" data-t="abilities">⚡ Skills</button>
        <button class="tab ${shopTab === 'mice' ? 'on' : ''}" data-t="mice">🐭 Mice</button>
        <button class="tab ${shopTab === 'skins' ? 'on' : ''}" data-t="skins">🎩 Skins</button>
        <button class="tab ${shopTab === 'cats' ? 'on' : ''}" data-t="cats">🐱 Cats</button>
      </div>
      <div class="scroll" id="shop-body"></div>
    `;
    $('.back', scr).onclick = () => { Sfx.play('click'); show('menu'); };
    $$('.tab', scr).forEach(b => {
      b.onclick = () => { Sfx.play('click'); shopTab = b.dataset.t; renderShop(); };
    });
    const body = $('#shop-body', scr);

    if (shopTab === 'towers') {
      for (const id of TOWER_ORDER) {
        const d = TOWERS[id], owned = S.towers.includes(id), lv = S.mastery[id] || 0;
        const card = el('div', 'card');
        const cv = el('canvas', 'prev');
        R.preview(cv, c => R.tower(c, id, Math.min(4, lv + 1), 26, 32, -0.4, 0, { ready: true }), 52, 52);
        const row = el('div', 'row');
        row.appendChild(cv);
        const info = el('div', 'grow');
        if (!owned) {
          info.innerHTML = `<h3>${d.name}</h3><p>${d.short} • ${d.cost}🧀 in battle</p>`;
          row.appendChild(info);
          const btn = el('button', 'btn small' + (canAfford(d.unlock) ? '' : ' dis'), `🔓 ${d.unlock}🪙`);
          btn.onclick = () => {
            if (spendAll(d.unlock)) { S.towers.push(id); Save.save(); Sfx.play('upgrade'); toast(`${d.name} unlocked!`); renderShop(); }
          };
          row.appendChild(btn);
        } else {
          info.innerHTML = `<h3>${d.name}</h3><p>${d.short}</p><p class="badge">Mastery +${lv * 10}% DMG / +${lv * 4}% SPD</p>${pipsHTML(lv, MAX_MASTERY)}`;
          row.appendChild(info);
          if (lv < MAX_MASTERY) {
            const mc = masteryCost(lv);
            const btn = el('button', 'btn green small' + (canAfford(mc.c, mc.g) ? '' : ' dis'), `⬆️ ${priceHTML(mc.c, mc.g)}`);
            btn.onclick = () => {
              if (spendAll(mc.c, mc.g)) { S.mastery[id] = lv + 1; Save.save(); Sfx.play('upgrade'); toast(`${d.name} Mastery Lv.${lv + 1}!`); renderShop(); }
            };
            row.appendChild(btn);
          } else row.appendChild(el('span', 'badge ok', 'MAX'));
        }
        card.appendChild(row);
        body.appendChild(card);
      }
    } else if (shopTab === 'abilities') {
      for (const id of ABILITY_ORDER) {
        const d = ABILITIES[id], owned = S.abilities.includes(id);
        const card = el('div', 'card');
        card.innerHTML = `
          <div class="row">
            <div style="font-size:34px;width:48px;text-align:center">${d.icon}</div>
            <div class="grow">
              <h3>${d.name}</h3>
              <p>${d.desc}</p>
              <span class="badge">Cooldown: ${d.cd}s</span>
            </div>
            ${owned ? '<span class="badge ok">UNLOCKED</span>' : `<button class="btn small ${canAfford(d.unlock) ? '' : 'dis'}">🔓 ${d.unlock}🪙</button>`}
          </div>
        `;
        if (!owned) $('button', card).onclick = () => {
          if (spendAll(d.unlock)) { S.abilities.push(id); Save.save(); Sfx.play('upgrade'); toast(`${d.name} unlocked!`); renderShop(); }
        };
        body.appendChild(card);
      }
    } else if (shopTab === 'mice') {
      for (const id of Object.keys(MICE)) {
        const d = MICE[id], owned = S.mice.includes(id), eq = S.mouse === id;
        const card = el('div', 'card');
        const cv = el('canvas', 'prev');
        R.preview(cv, c => R.mouse(c, 26, 36, 0, { fur: d.fur, acc: d.acc, scale: 1.5 }), 52, 52);
        const row = el('div', 'row');
        row.appendChild(cv);
        row.appendChild(el('div', 'grow', `<h3>${d.name}</h3><p>${d.desc}</p>`));
        if (eq) row.appendChild(el('span', 'badge ok', 'ACTIVE'));
        else if (owned) {
          const btn = el('button', 'btn blue small', 'SELECT');
          btn.onclick = () => { S.mouse = id; Save.save(); Sfx.play('squeak'); renderShop(); };
          row.appendChild(btn);
        } else {
          const btn = el('button', 'btn small' + (canAfford(d.cost, d.gears) ? '' : ' dis'), `🔓 ${priceHTML(d.cost, d.gears)}`);
          btn.onclick = () => {
            if (spendAll(d.cost, d.gears)) { S.mice.push(id); S.mouse = id; Save.save(); Sfx.play('reward'); toast(`${d.name} joined your burrow!`); renderShop(); }
          };
          row.appendChild(btn);
        }
        card.appendChild(row);
        body.appendChild(card);
      }
    } else if (shopTab === 'skins') {
      const mDef = MICE[S.mouse] || MICE.squeak;
      for (const id of Object.keys(SKINS)) {
        const d = SKINS[id], owned = S.skins.includes(id), eq = S.skin === id;
        const card = el('div', 'card');
        const cv = el('canvas', 'prev');
        R.preview(cv, c => R.mouse(c, 26, 38, 0, { fur: d.fur || mDef.fur, alpha: d.alpha, acc: mDef.acc, hat: d.hat, scale: 1.5 }), 52, 52);
        const row = el('div', 'row');
        row.appendChild(cv);
        row.appendChild(el('div', 'grow', `<h3>${d.name}</h3><p>${d.whiskers ? 'Rare boss collectible cosmetic!' : 'Cosmetic mouse style.'}</p>`));
        if (eq) row.appendChild(el('span', 'badge ok', 'WORN'));
        else if (owned) {
          const btn = el('button', 'btn blue small', 'WEAR');
          btn.onclick = () => { S.skin = id; Save.save(); Sfx.play('squeak'); renderShop(); };
          row.appendChild(btn);
        } else {
          const btn = el('button', 'btn small' + (canAfford(d.cost, 0, d.whiskers) ? '' : ' dis'), `🔓 ${priceHTML(d.cost, 0, d.whiskers)}`);
          btn.onclick = () => {
            if (spendAll(d.cost, 0, d.whiskers)) { S.skins.push(id); S.skin = id; Save.save(); Sfx.play('reward'); toast(`${d.name} equipped!`); renderShop(); }
          };
          row.appendChild(btn);
        }
        card.appendChild(row);
        body.appendChild(card);
      }
    } else if (shopTab === 'cats') {
      for (const id of ENEMY_ORDER) {
        const d = ENEMIES[id];
        const card = el('div', 'card');
        const cv = el('canvas', 'prev');
        const rad = Math.min(18, d.r);
        R.preview(cv, c => R.cat(c, id, 26, 30, rad, 0, { walk: false, face: 1 }), 56, 52);
        const row = el('div', 'row');
        row.appendChild(cv);
        const tags = [`❤️ ${d.hp}`, `💨 ${d.speed}`, d.armor ? `🛡️ ${d.armor}` : '', d.boss ? '👑 BOSS' : (WAVE_UNLOCK[id] ? `Wave ${WAVE_UNLOCK[id]}+` : '')].filter(Boolean).join(' • ');
        row.appendChild(el('div', 'grow', `<h3>${d.name}</h3><p>${d.desc}</p><span class="badge">${tags}</span>`));
        card.appendChild(row);
        body.appendChild(card);
      }
    }
  }

  /* ---------- HIDEOUT (BASE CUSTOMIZATION) ---------- */
  function renderBase() {
    const S = Save.data;
    const scr = $('#scr-base');
    scr.className = 'screen sub active';
    scr.innerHTML = `
      <div class="subhead">
        <button class="back">◀</button>
        <h2>🏠 Mouse Hideout</h2>
      </div>
      <div style="padding:8px 12px 6px">${curBarHTML()}</div>
      <div class="scroll" id="base-body">
        <canvas id="baseCv"></canvas>
      </div>
    `;
    $('.back', scr).onclick = () => { Sfx.play('click'); show('menu'); };
    const body = $('#base-body', scr);
    for (const id of ROOM_ORDER) {
      const rm = ROOMS[id], lv = S.rooms[id] || 0;
      const card = el('div', 'card');
      const nextText = lv < rm.max ? `Next: ${rm.desc(lv + 1)}` : 'Fully Upgraded!';
      const rc = lv < rm.max ? roomCost(id, lv) : null;
      card.innerHTML = `
        <div class="row">
          <div style="font-size:32px;width:44px;text-align:center">${rm.icon}</div>
          <div class="grow">
            <h3>${rm.name} <span class="badge">Lv.${lv}/${rm.max}</span></h3>
            <p>${lv > 0 ? rm.desc(lv) : 'Not built yet.'}</p>
            <p style="color:#8be36b;font-size:12px">${nextText}</p>
            ${pipsHTML(lv, rm.max)}
          </div>
          ${rc ? `<button class="btn green small ${canAfford(rc.c, rc.g) ? '' : 'dis'}">${lv ? '⬆️' : '🔨'} ${priceHTML(rc.c, rc.g)}</button>` : '<span class="badge ok">MAX</span>'}
        </div>
      `;
      if (rc) $('button', card).onclick = () => {
        if (spendAll(rc.c, rc.g)) { S.rooms[id] = lv + 1; Save.save(); Sfx.play('upgrade'); toast(`${rm.name} upgraded to Lv.${lv + 1}!`); renderBase(); }
      };
      body.appendChild(card);
    }
    // Trophy Room Showcase & Stats
    const tCard = el('div', 'card');
    const trHTML = S.trophies.length
      ? S.trophies.map(t => {
          const [boss, map] = t.split('_');
          return `<span class="badge" style="padding:5px 10px;font-size:12px">${TROPHY_ICONS[boss] || '🏆'} ${TROPHY_NAMES[boss] || boss} (${MAPS[map] ? MAPS[map].name : map})</span>`;
        }).join(' ')
      : '<p>Defeat Big Tom and King Cat to collect rare trophies!</p>';
    tCard.innerHTML = `
      <h3>🏆 Trophy Shelf & Stats</h3>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${trHTML}</div>
      <p>Runs: <b>${S.stats.runs}</b> • Cats Squished: <b>${S.stats.kills}</b> • Bosses Defeated: <b>${S.stats.bosses}</b></p>
    `;
    body.appendChild(tCard);
  }

  /* ---------- SETTINGS ---------- */
  function renderSettings() {
    const S = Save.data;
    const scr = $('#scr-settings');
    scr.className = 'screen sub active';
    scr.innerHTML = `
      <div class="subhead">
        <button class="back">◀</button>
        <h2>⚙️ Settings & Guide</h2>
      </div>
      <div class="scroll">
        <div class="card">
          <h3>🔊 Audio & Touch</h3>
          <div class="toggle"><span>Sound Effects</span><button class="sw ${S.settings.sfx ? 'on' : ''}" data-k="sfx"></button></div>
          <div class="toggle"><span>Music</span><button class="sw ${S.settings.music ? 'on' : ''}" data-k="music"></button></div>
          <div class="toggle" style="border:none"><span>Vibration</span><button class="sw ${S.settings.vibe ? 'on' : ''}" data-k="vibe"></button></div>
        </div>
        <div class="card">
          <h3>📖 How to Play</h3>
          <ul class="howto" style="margin-top:8px">
            <li><b>Build Towers:</b> Tap any stone pad on the map (or tap <b>Build</b>) to place defensive mouse towers.</li>
            <li><b>Control Your Mouse:</b> Tap or drag anywhere on the battlefield to move! Your mouse automatically shoots nearby cats, vacuums dropped cheese 🧀, and repairs damaged towers 🔧 when standing close.</li>
            <li><b>Upgrade & Adapt:</b> Tap a tower to upgrade it up to Level 4 or change its targeting. After waves, pick 1 of 3 random roguelite upgrades to build wild synergies!</li>
            <li><b>Use Abilities:</b> Tap the ability icons above the bottom bar for Cheese Bombs, Dash, Frenzy, Repairs, Decoys, and Giant Cheese walls.</li>
            <li><b>Grow Your Hideout:</b> Spend earned Coins 🪙, Gears ⚙️, and Golden Whiskers ✨ in the Shop and Hideout between runs.</li>
          </ul>
        </div>
        <div class="card">
          <h3>💾 Save Data</h3>
          <p style="margin:6px 0 10px">Progress is saved automatically to your device.</p>
          <button class="btn red small" id="btn-reset">🗑️ Reset All Progress</button>
        </div>
      </div>
    `;
    $('.back', scr).onclick = () => { Sfx.play('click'); show('menu'); };
    $$('.sw', scr).forEach(b => {
      b.onclick = () => {
        const k = b.dataset.k;
        S.settings[k] = !S.settings[k];
        Save.save();
        Sfx.apply();
        b.classList.toggle('on', S.settings[k]);
        if (k === 'sfx' && S.settings.sfx) Sfx.play('click');
        if (k === 'vibe' && S.settings.vibe) vibe(25);
      };
    });
    $('#btn-reset', scr).onclick = () => {
      openConfirm('Reset Save Data?', 'This will erase all coins, unlocked towers, hideout rooms, and records.', () => {
        Save.reset();
        Sfx.apply();
        toast('Save data reset.');
        show('menu');
      });
    };
  }

  /* ---------- IN-GAME HUD & ABILITIES ---------- */
  function buildAbilities(game) {
    const wrap = $('#abilities');
    wrap.innerHTML = '';
    game.abilities.forEach((a, i) => {
      const d = ABILITIES[a.id];
      const b = el('button', 'ab ready');
      b.title = `${d.name}: ${d.desc}`;
      b.innerHTML = `<span>${d.icon}</span><div class="cdov"></div><span class="cdt"></span>`;
      b.onclick = () => {
        if (a.cd > 0) { toast(`${d.name}: ${Math.ceil(a.cd)}s cooldown`); return; }
        game.useAbility(i);
      };
      wrap.appendChild(b);
    });
  }

  function updateHUD(g) {
    if (!g) return;
    const wStr = g.targetWaves ? `${g.wave}/${g.targetWaves}` : `${g.wave}`;
    $('#hud-wave').textContent = wStr;
    const hp = Math.ceil(g.base.hp);
    $('#hud-hp').textContent = `${hp}/${g.base.max}`;
    $('#hud-hpfill').style.width = `${Math.max(0, Math.min(100, (g.base.hp / g.base.max) * 100))}%`;
    $('#hud-cheese').textContent = Math.floor(g.cheese);
    const left = g.phase === 'wave' ? g.queue.length + g.enemies.length : (g.pending ? g.pending.list.length : 0);
    $('#hud-enemies').textContent = left;
    $('#hud-coins').textContent = g.stats.coins;
    const perkCount = Object.values(g.perks).reduce((a, b) => a + b, 0);
    $('#hud-perks b').textContent = perkCount;

    // Ability cooldown overlays
    const abBtns = $$('#abilities .ab');
    g.abilities.forEach((a, i) => {
      const b = abBtns[i];
      if (!b) return;
      const ready = a.cd <= 0;
      b.classList.toggle('ready', ready);
      const pct = ready ? 0 : Math.min(1, a.cd / a.max);
      $('.cdov', b).style.setProperty('--p', pct.toFixed(3));
      $('.cdt', b).textContent = ready ? '' : Math.ceil(a.cd);
    });

    // Bottom buttons
    $('#btn-build').classList.toggle('on', !!g.placing || sheetKind === 'build');
    $('#btn-build span').textContent = g.placing ? 'Cancel' : 'Build';
    $('#btn-upg').classList.toggle('on', sheetKind === 'tower' || sheetKind === 'quick');
    // Live affordability refresh on open bottom sheet
    if (sheetKind === 'build') {
      $$('#sh-tgrid .tcard[data-cost]').forEach(c => c.classList.toggle('dis', g.cheese < Number(c.dataset.cost)));
    } else if (sheetKind === 'tower' && sheetData) {
      const upBtn = $('#sh-up');
      if (upBtn) upBtn.classList.toggle('dis', g.cheese < g.upCost(sheetData));
    } else if (sheetKind === 'quick') {
      $$('#sh-qlist button[data-cost]').forEach(b => b.classList.toggle('dis', g.cheese < Number(b.dataset.cost)));
    }
    const wb = $('#btn-wave');
    if (g.phase === 'prep') {
      wb.classList.remove('busy');
      wb.classList.add('pulse');
      $('b', wb).textContent = g.wave === 0 ? 'START WAVE 1' : `WAVE ${g.wave + 1}`;
      $('small', wb).textContent = g.prepT != null ? `Auto in ${Math.ceil(g.prepT)}s (+${Math.floor(g.prepT)}🧀)` : 'Tap when ready!';
    } else {
      wb.classList.remove('pulse');
      wb.classList.add('busy');
      $('b', wb).textContent = `WAVE ${g.wave}`;
      $('small', wb).textContent = `${left} cat${left === 1 ? '' : 's'} left`;
    }
    const sb = $('#btn-speed');
    sb.classList.toggle('on', g.speed > 1);
    $('span', sb).textContent = `${g.speed}x`;
  }

  /* ---------- BOTTOM SHEETS ---------- */
  function openSheet(kind, data, html) {
    sheetKind = kind; sheetData = data;
    const sh = $('#sheet');
    sh.innerHTML = `<div class="grab"></div>${html}`;
    sh.classList.add('open');
  }
  function closeSheet() {
    sheetKind = null; sheetData = null;
    $('#sheet').classList.remove('open');
  }
  function refreshSheet() {
    const g = App.game;
    if (!g || !sheetKind) return;
    if (sheetKind === 'tower') {
      if (g.towers.includes(sheetData)) openTowerSheet(sheetData);
      else closeSheet();
    } else if (sheetKind === 'build') openBuildSheet(sheetData);
    else if (sheetKind === 'quick') openQuickUpgradeSheet();
  }

  function openBuildSheet(slot) {
    const g = App.game;
    if (!g) return;
    const title = slot ? 'Build Tower Here' : 'Choose a Tower to Place';
    openSheet('build', slot || null, `
      <div class="sheet-head"><h3>🏗️ ${title}</h3><button class="x">✕</button></div>
      <div class="tgrid" id="sh-tgrid"></div>
    `);
    $('#sheet .x').onclick = () => { Sfx.play('click'); closeSheet(); };
    const grid = $('#sh-tgrid');
    for (const id of TOWER_ORDER) {
      const d = TOWERS[id], unlocked = Save.data.towers.includes(id), cost = g.costOf(id), ok = unlocked && g.cheese >= cost;
      const btn = el('button', 'tcard' + (!unlocked ? ' lock' : ok ? '' : ' dis'));
      if (unlocked) btn.dataset.cost = cost;
      const cv = el('canvas', 'prev');
      R.preview(cv, c => R.tower(c, id, 1, 20, 26, -0.4, 0, { ready: true }), 40, 40);
      btn.appendChild(cv);
      btn.appendChild(el('div', 'grow', `
        <div class="nm">${d.name}</div>
        <div class="ds">${unlocked ? d.short : 'Unlock in Shop'}</div>
        <div class="cost">${unlocked ? `${cost}🧀` : '🔒'}</div>
      `));
      btn.onclick = () => {
        if (!unlocked) { toast('Unlock this tower in the Shop!'); return; }
        if (g.cheese < cost) { toast(`Need ${cost}🧀!`); Sfx.play('hit'); return; }
        if (slot) {
          if (g.build(slot, id)) closeSheet();
        } else {
          g.placing = id;
          closeSheet();
          Sfx.play('click');
          toast(`Tap a glowing pad to build ${d.name}`);
        }
      };
      grid.appendChild(btn);
    }
  }

  function openTowerSheet(t) {
    const g = App.game;
    if (!g || !t) return;
    const d = TOWERS[t.type], upC = g.upCost(t), sellV = g.sellValue(t);
    const cur = t.s;
    const nxt = t.lvl < MAX_TOWER_LVL ? towerStats(t.type, t.lvl + 1, g.mods, g.mastery[t.type] || 0) : null;
    const f1 = v => Math.round(v * 10) / 10;
    const statRow = (k, a, b, unit) => `<div class="k">${k}</div><div><b>${a}${unit || ''}</b>${b != null && b !== a ? ` <span class="up">→ ${b}${unit || ''}</span>` : ''}</div>`;
    let statsHTML = '';
    statsHTML += statRow('Damage', Math.round(cur.dmg), nxt ? Math.round(nxt.dmg) : null);
    statsHTML += statRow('Fire Rate', f1(1 / cur.rate), nxt ? f1(1 / nxt.rate) : null, '/s');
    statsHTML += statRow('Range', Math.round(cur.range), nxt ? Math.round(nxt.range) : null);
    if (cur.splash) statsHTML += statRow('Splash', Math.round(cur.splash), nxt ? Math.round(nxt.splash) : null);
    if (cur.stun) statsHTML += statRow('Stun', f1(cur.stun), nxt ? f1(nxt.stun) : null, 's');
    if (cur.slow) statsHTML += statRow('Slow', Math.round(cur.slow * 100), nxt ? Math.round(nxt.slow * 100) : null, '%');
    if (cur.push) statsHTML += statRow('Pushback', Math.round(cur.push), nxt ? Math.round(nxt.push) : null);
    if (cur.chains) statsHTML += statRow('Chains', cur.chains, nxt ? nxt.chains : null);
    statsHTML += `<div class="k">Status</div><div>${t.broken ? '<b style="color:#ff5252">BROKEN (move mouse near!)</b>' : `HP ${Math.ceil(t.hp)}/${Math.ceil(cur.hp)} • ${t.kills} kills`}</div>`;

    const showTargetModes = !['aura', 'pulse'].includes(d.kind);
    openSheet('tower', t, `
      <div class="sheet-head">
        <canvas id="sh-tprev" class="prev"></canvas>
        <div class="grow"><h3>${d.name}</h3><span class="badge">Level ${t.lvl} / ${MAX_TOWER_LVL}</span></div>
        <button class="x">✕</button>
      </div>
      <div class="stats">${statsHTML}</div>
      ${showTargetModes ? `<div class="tmodes">
        <button class="chip ${t.tmode === 'first' ? 'on' : ''}" data-m="first">First</button>
        <button class="chip ${t.tmode === 'strong' ? 'on' : ''}" data-m="strong">Strong</button>
        <button class="chip ${t.tmode === 'close' ? 'on' : ''}" data-m="close">Close</button>
      </div>` : ''}
      <div class="tbtns">
        ${nxt
          ? `<button class="btn green small ${g.cheese >= upC ? '' : 'dis'}" id="sh-up">⬆️ UPGRADE (${upC}🧀)</button>`
          : `<button class="btn dark small dis">★ MAX LEVEL</button>`}
        <button class="btn red small" id="sh-sell">💰 SELL (+${sellV}🧀)</button>
      </div>
    `);
    R.preview($('#sh-tprev'), c => R.tower(c, t.type, t.lvl, 22, 28, -0.4, 0, { ready: true }), 44, 44);
    $('#sheet .x').onclick = () => { g.selected = null; closeSheet(); Sfx.play('click'); };
    $$('#sheet .tmodes .chip').forEach(b => {
      b.onclick = () => { t.tmode = b.dataset.m; Sfx.play('click'); openTowerSheet(t); };
    });
    const upBtn = $('#sh-up');
    if (upBtn) upBtn.onclick = () => { if (g.upgrade(t)) openTowerSheet(t); };
    $('#sh-sell').onclick = () => { g.sell(t); closeSheet(); };
  }

  function openQuickUpgradeSheet() {
    const g = App.game;
    if (!g) return;
    if (!g.towers.length) { toast('No towers placed yet! Tap Build first.'); openBuildSheet(null); return; }
    openSheet('quick', null, `
      <div class="sheet-head"><h3>⬆️ Upgrade Towers (${g.towers.length})</h3><button class="x">✕</button></div>
      <div id="sh-qlist"></div>
    `);
    $('#sheet .x').onclick = () => { Sfx.play('click'); closeSheet(); };
    const list = $('#sh-qlist');
    for (const t of g.towers) {
      const d = TOWERS[t.type], upC = g.upCost(t);
      const row = el('div', 'qrow');
      const cv = el('canvas', 'prev');
      R.preview(cv, c => R.tower(c, t.type, t.lvl, 18, 24, -0.4, 0, { ready: true, broken: t.broken }), 36, 36);
      row.appendChild(cv);
      row.appendChild(el('div', 'grow', `<div>${d.name} <span class="badge">Lv.${t.lvl}</span></div><div class="muted">${t.broken ? '🔧 Broken' : `${t.kills} kills`}</div>`));
      const inspect = el('button', 'btn dark small', '👁️');
      inspect.onclick = () => { g.selected = t; Sfx.play('click'); openTowerSheet(t); };
      row.appendChild(inspect);
      if (upC) {
        const up = el('button', 'btn green small' + (g.cheese >= upC ? '' : ' dis'), `⬆️ ${upC}🧀`);
        up.dataset.cost = upC;
        up.onclick = () => { if (g.upgrade(t)) openQuickUpgradeSheet(); };
        row.appendChild(up);
      } else row.appendChild(el('span', 'badge ok', 'MAX'));
      list.appendChild(row);
    }
  }

  function openPerksSheet() {
    const g = App.game;
    if (!g) return;
    const entries = Object.entries(g.perks);
    const listHTML = entries.length
      ? `<div class="perkrow">${entries.map(([id, cnt]) => {
          const u = UPGRADES.find(x => x.id === id);
          return `<div class="perk">${u ? `${u.icon} <b>${u.name}</b>` : id}${cnt > 1 ? ` ×${cnt}` : ''}</div>`;
        }).join('')}</div>`
      : '<p class="muted" style="margin-bottom:10px">No run upgrades yet — clear waves to choose roguelite perks!</p>';
    openSheet('perks', null, `
      <div class="sheet-head"><h3>✨ Run Upgrades</h3><button class="x">✕</button></div>
      ${listHTML}
      <p class="muted">Tower DMG: ${Math.round(g.mods.dmg * 100)}% • Speed: ${Math.round(g.mods.rate * 100)}% • Crit: ${Math.round(g.mods.crit * 100)}%</p>
    `);
    $('#sheet .x').onclick = () => { Sfx.play('click'); closeSheet(); };
  }

  /* ---------- MODALS ---------- */
  function openModal(html) {
    const m = $('#modal');
    m.innerHTML = `<div class="mbox">${html}</div>`;
    m.classList.add('open');
  }
  function closeModal() { $('#modal').classList.remove('open'); }

  function openConfirm(title, desc, onYes) {
    openModal(`
      <h2>${title}</h2>
      <p class="muted" style="margin:8px 0">${desc}</p>
      <div class="btns">
        <button class="btn green" id="cf-yes">CONFIRM</button>
        <button class="btn dark" id="cf-no">CANCEL</button>
      </div>
    `);
    $('#cf-yes').onclick = () => { closeModal(); onYes(); };
    $('#cf-no').onclick = () => { Sfx.play('click'); closeModal(); };
  }

  function showUpgrades(items, rerolls) {
    const g = App.game;
    if (!g || g.over) return;
    closeSheet();
    Sfx.play('card');
    openModal(`
      <h2>✨ CHOOSE AN UPGRADE</h2>
      <p class="muted">Pick 1 power-up for this run!</p>
      <div id="up-cards"></div>
      <div class="btns" id="up-foot"></div>
    `);
    const wrap = $('#up-cards');
    items.forEach(({ u, synergy }, idx) => {
      const r = RARITY[u.rar];
      const b = el('button', 'ucard');
      b.style.setProperty('--rc', r.color);
      b.style.animationDelay = `${idx * 0.08}s`;
      b.innerHTML = `
        ${synergy ? '<span class="syn">SYNERGY!</span>' : ''}
        <div class="ic">${u.icon}</div>
        <div class="grow">
          <div class="rr">${r.label}</div>
          <div class="nm">${u.name}</div>
          <div class="ds">${u.desc}</div>
        </div>
      `;
      b.onclick = () => { closeModal(); g.choosePerk(u); };
      wrap.appendChild(b);
    });
    if (rerolls > 0) {
      const rb = el('button', 'btn purple small', `🧪 Reroll (${rerolls} left)`);
      rb.onclick = () => {
        const next = g.reroll();
        if (next) { Sfx.play('card'); showUpgrades(next, g.rerolls); }
      };
      $('#up-foot').appendChild(rb);
    }
  }

  function openPause() {
    const g = App.game;
    if (!g || g.over || g.choosing) return;
    g.paused = true;
    const S = Save.data;
    openModal(`
      <h2>⏸ PAUSED</h2>
      <p class="muted">${g.mapDef.name} • Wave ${g.wave}</p>
      <div class="btns">
        <button class="btn green" id="p-res">▶ RESUME</button>
        <div class="grid2">
          <button class="btn dark small" id="p-sfx">SFX: ${S.settings.sfx ? 'ON' : 'OFF'}</button>
          <button class="btn dark small" id="p-mus">Music: ${S.settings.music ? 'ON' : 'OFF'}</button>
        </div>
        <button class="btn blue" id="p-rst">🔄 RESTART</button>
        <button class="btn red" id="p-quit">🏠 MAIN MENU</button>
      </div>
    `);
    $('#p-res').onclick = () => { Sfx.play('click'); closeModal(); g.paused = false; };
    $('#p-sfx').onclick = () => { S.settings.sfx = !S.settings.sfx; Save.save(); Sfx.apply(); openPause(); };
    $('#p-mus').onclick = () => { S.settings.music = !S.settings.music; Save.save(); Sfx.apply(); openPause(); };
    $('#p-rst').onclick = () => { Sfx.play('click'); const cfg = g.cfg; App.quit(); App.start(cfg); };
    $('#p-quit').onclick = () => { Sfx.play('click'); App.quit(); show('menu'); };
  }

  function showResult(res) {
    if (!App.game || App.game.destroyed || App.game.cfg !== res.cfg) return;
    closeSheet();
    const hasNext = res.win && res.mode === 'campaign' && res.cfg.stage + 1 < STAGES.length;
    const extra = [];
    if (res.firstClear) extra.push('<span class="badge ok">FIRST CLEAR BONUS!</span>');
    if (res.unlocks.length) extra.push(`<span class="badge">🗺️ Unlocked: ${res.unlocks.join(', ')}</span>`);
    if (res.trophies.length) extra.push(`<span class="badge">🏆 New Trophy Earned!</span>`);
    openModal(`
      <div class="big-emoji">${res.win ? '🏆' : '😿'}</div>
      <h2>${res.win ? 'VICTORY!' : 'HIDEOUT OVERRUN!'}</h2>
      <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:6px">${extra.join('')}</div>
      <div class="reslist">
        <div class="resitem"><div class="v">${res.wave}</div><div class="k">Wave Reached</div></div>
        <div class="resitem"><div class="v">${res.kills}</div><div class="k">Cats Squished</div></div>
        <div class="resitem"><div class="v">+${res.coins}🪙</div><div class="k">Coins Earned</div></div>
        <div class="resitem"><div class="v">+${res.gears}⚙️ ${res.whiskers ? `+${res.whiskers}✨` : ''}</div><div class="k">Materials</div></div>
      </div>
      <div class="btns">
        ${hasNext ? `<button class="btn green" id="r-next">▶ NEXT STAGE</button>` : ''}
        <button class="btn ${hasNext ? 'blue' : 'green'}" id="r-again">🔄 PLAY AGAIN</button>
        <div class="grid2">
          <button class="btn" id="r-shop">🛒 SHOP</button>
          <button class="btn dark" id="r-menu">🏠 MENU</button>
        </div>
      </div>
    `);
    if (hasNext) $('#r-next').onclick = () => { Sfx.play('click'); App.quit(); App.start({ mode: 'campaign', stage: res.cfg.stage + 1 }); };
    $('#r-again').onclick = () => { Sfx.play('click'); const cfg = res.cfg; App.quit(); App.start(cfg); };
    $('#r-shop').onclick = () => { Sfx.play('click'); App.quit(); shopTab = 'towers'; show('shop'); };
    $('#r-menu').onclick = () => { Sfx.play('click'); App.quit(); show('menu'); };
  }

  return {
    show, toast, banner, damageFlash, tutorial, tickVisuals,
    buildAbilities, updateHUD,
    openBuildSheet, openTowerSheet, openQuickUpgradeSheet, openPerksSheet, closeSheet, refreshSheet,
    showUpgrades, openPause, showResult,
    get screen() { return screen; },
  };
})();
