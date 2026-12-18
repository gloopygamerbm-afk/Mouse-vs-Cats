'use strict';
/* =========================================================
   MOUSE VS. CATS — app bootstrap, main loop & input binding
   ========================================================= */
const App = (() => {
  let game = null;
  let lastT = 0;
  let hudAccum = 0;
  let dragging = false, dragMoved = false, downPos = null;

  function init() {
    Save.load();
    // Unlock audio on first user gesture
    const wake = () => { Sfx.init(); if (UI.screen === 'menu' && !Sfx.track) Sfx.music('menu'); };
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });

    bindGameControls();
    window.addEventListener('resize', () => { if (game) game.resize(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game && !game.paused && !game.over && !game.choosing) UI.openPause();
    });

    UI.show('menu');
    lastT = performance.now();
    requestAnimationFrame(loop);
  }

  function start(cfg) {
    quit();
    Sfx.init();
    UI.show('game');
    const cv = $('#cv');
    game = new Game(cfg, cv, UI);
    // Ensure layout has settled before sizing canvas
    game.resize();
    UI.buildAbilities(game);
    UI.updateHUD(game);
    Sfx.music('battle');
    UI.tutorial('start');
  }

  function quit() {
    if (game) {
      game.over = true;
      game.destroyed = true;
      game = null;
    }
    UI.closeSheet();
    $('#tip').classList.remove('show');
  }

  function bindGameControls() {
    const cv = $('#cv');

    cv.addEventListener('pointerdown', e => {
      if (!game || game.paused || game.over || game.choosing) return;
      cv.setPointerCapture(e.pointerId);
      dragging = true; dragMoved = false;
      downPos = { x: e.clientX, y: e.clientY };
    });

    cv.addEventListener('pointermove', e => {
      if (!dragging || !game || game.paused || game.over || game.choosing) return;
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) {
        if (!dragMoved) UI.closeSheet();
        dragMoved = true;
      }
      if (dragMoved && !game.placing) {
        const w = game.toWorld(e.clientX, e.clientY);
        game.mouse.tx = clamp(w.x, 10, W - 10);
        game.mouse.ty = clamp(w.y, 14, H - 10);
        UI.tutorial('moved');
      }
    });

    const endPtr = e => {
      if (!dragging) return;
      dragging = false;
      if (!game || game.paused || game.over || game.choosing) return;
      if (!dragMoved) {
        const w = game.toWorld(e.clientX, e.clientY);
        game.tap(w.x, w.y);
        UI.updateHUD(game);
      }
    };
    cv.addEventListener('pointerup', endPtr);
    cv.addEventListener('pointercancel', () => { dragging = false; });

    $('#btn-pause').onclick = () => { Sfx.play('click'); UI.openPause(); };
    $('#hud-perks').onclick = () => { Sfx.play('click'); UI.openPerksSheet(); };

    $('#btn-build').onclick = () => {
      if (!game || game.over) return;
      Sfx.play('click');
      if (game.placing) { game.placing = null; UI.toast('Placement cancelled'); return; }
      game.selected = null;
      UI.openBuildSheet(null);
    };
    $('#btn-upg').onclick = () => {
      if (!game || game.over) return;
      Sfx.play('click');
      game.placing = null;
      if (game.selected && game.towers.includes(game.selected)) UI.openTowerSheet(game.selected);
      else UI.openQuickUpgradeSheet();
    };
    $('#btn-wave').onclick = () => {
      if (!game || game.over) return;
      if (game.phase === 'prep') { game.startWave(true); UI.updateHUD(game); }
    };
    $('#btn-speed').onclick = () => {
      if (!game || game.over) return;
      Sfx.play('click');
      game.speed = game.speed === 1 ? 2 : game.speed === 2 ? 3 : 1;
      UI.updateHUD(game);
    };

    // Handy keyboard shortcuts for desktop playtesting
    window.addEventListener('keydown', e => {
      if (!game || UI.screen !== 'game') return;
      if (e.key === 'Escape') {
        if ($('#sheet').classList.contains('open')) UI.closeSheet();
        else if (game.paused) { $('#modal').classList.remove('open'); game.paused = false; }
        else UI.openPause();
      } else if (e.key === ' ' && !game.paused && !game.choosing) {
        e.preventDefault();
        if (game.phase === 'prep') game.startWave(true);
      } else if (e.key >= '1' && e.key <= '6' && !game.paused && !game.choosing) {
        game.useAbility(parseInt(e.key, 10) - 1);
      }
    });
  }

  function loop(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;

    if (game && UI.screen === 'game') {
      if (!game.paused && !game.choosing) {
        // Sub-step high speeds so projectiles and fast cats never tunnel
        const steps = game.speed;
        const dt = rawDt;
        for (let i = 0; i < steps; i++) game.update(dt);
      }
      game.render();
      hudAccum += rawDt;
      if (hudAccum >= 0.08) {
        hudAccum = 0;
        UI.updateHUD(game);
      }
    } else {
      UI.tickVisuals(rawDt);
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', init);
  return { start, quit, get game() { return game; } };
})();
