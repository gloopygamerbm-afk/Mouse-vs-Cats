'use strict';
/* =========================================================
   Procedural cartoon renderer: cats, towers, mouse, base, maps.
   Everything is drawn with Canvas2D paths — no image assets.
   ========================================================= */
const TAU = Math.PI * 2;
const _shadeCache = new Map();
function shade(hex, amt) {
  const key = hex + amt;
  if (_shadeCache.has(key)) return _shadeCache.get(key);
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  let r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
  const out = `rgb(${r},${g},${b})`;
  _shadeCache.set(key, out);
  return out;
}

const R = {
  circle(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); },
  ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); },
  rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  },
  star(c, x, y, r, n) {
    n = n || 5; c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath();
  },
  cheese(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.fillStyle = '#e0a020'; c.beginPath(); c.moveTo(-6, 4); c.lineTo(6, 4); c.lineTo(6, 1); c.lineTo(-6, -4); c.closePath(); c.fill();
    c.fillStyle = '#ffd54f'; c.beginPath(); c.moveTo(-6, -4); c.lineTo(6, 1); c.lineTo(6, -1); c.lineTo(-5, -6); c.closePath(); c.fill();
    c.fillStyle = '#ffc93c'; c.beginPath(); c.moveTo(-6, 2); c.lineTo(6, 3.5); c.lineTo(6, 1); c.lineTo(-6, -4); c.closePath(); c.fill();
    c.fillStyle = '#e0a020'; R.circle(c, -1.5, 0.5, 1.1); c.fill(); R.circle(c, 2.5, 1.8, 0.8); c.fill();
    c.restore();
  },
};

/* ---------------- CATS ---------------- */
const CAT_LOOKS = {
  kitten:  { body: '#f6c99a', dark: '#e0a46e', belly: '#fff1dd', eye: '#4fc3f7', bigEyes: true },
  tabby:   { body: '#a3a3a3', dark: '#6d6d6d', belly: '#e6e6e6', eye: '#c6e85b', stripes: true },
  fat:     { body: '#f0ece4', dark: '#b8ad9c', belly: '#ffffff', eye: '#ffb300', fat: true, spots: true },
  orange:  { body: '#ff9a3c', dark: '#d9661a', belly: '#ffe0b8', eye: '#76ff03', stripes: true, angry: true },
  persian: { body: '#fdf6ff', dark: '#d9c8e0', belly: '#ffffff', eye: '#ff7043', fluffy: true, helmet: true },
  sneaky:  { body: '#2e2e3a', dark: '#15151c', belly: '#4a4a5c', eye: '#ffee58', shades: true },
  siamese: { body: '#f3e5c8', dark: '#5d4037', belly: '#fff8e8', eye: '#29b6f6', mask: true },
  ninja:   { body: '#4a4a58', dark: '#2a2a33', belly: '#6a6a7a', eye: '#ffffff', headband: true, angry: true },
  laser:   { body: '#9c6ade', dark: '#6a3fb0', belly: '#d8c2ff', eye: '#ff1744', visor: true },
  bigtom:  { body: '#7d8a96', dark: '#4f5b66', belly: '#cfd8dc', eye: '#ffca28', eyepatch: true, angry: true, fat: true },
  king:    { body: '#ffb74d', dark: '#e08a1e', belly: '#fff3e0', eye: '#d50000', crown: true, cape: true, angry: true, stripes: true },
};

R.cat = function (c, type, x, y, r, t, o) {
  o = o || {};
  const L = CAT_LOOKS[type] || CAT_LOOKS.tabby;
  const fl = o.flash;
  const body = fl ? '#ffffff' : L.body, dark = fl ? '#ffffff' : L.dark, belly = fl ? '#ffffff' : L.belly;
  const ph = o.phase || 0, walk = o.walk !== false;
  const spd = o.rage ? 16 : 9;
  const bob = walk ? Math.abs(Math.sin(t * spd + ph)) * r * 0.15 : 0;
  c.save(); c.translate(x, y);
  const a0 = c.globalAlpha;
  if (o.alpha != null) c.globalAlpha = a0 * o.alpha;
  c.fillStyle = 'rgba(0,0,0,0.22)'; R.ell(c, 0, r * 0.78, r * 1.05, r * 0.3); c.fill();
  if (o.elite) {
    c.strokeStyle = `rgba(255,213,64,${0.55 + 0.35 * Math.sin(t * 6)})`; c.lineWidth = 2.5;
    R.ell(c, 0, r * 0.78, r * 1.3, r * 0.45); c.stroke();
  }
  c.translate(0, -bob);
  if (o.squash) c.scale(1 + o.squash, 1 - o.squash);
  c.scale(o.face || 1, 1);
  // cape
  if (L.cape) {
    c.fillStyle = fl ? '#fff' : '#c62828';
    c.beginPath(); c.moveTo(r * 0.35, -r * 0.55);
    c.quadraticCurveTo(-r * 1.5, -r * 0.3 + Math.sin(t * 5) * r * 0.12, -r * 1.2, r * 0.75);
    c.lineTo(r * 0.2, r * 0.55); c.closePath(); c.fill();
    c.fillStyle = fl ? '#fff' : '#fff8e1'; c.fillRect(-r * 1.2, r * 0.62, r * 1.35, r * 0.12);
  }
  // tail
  const tw = Math.sin(t * 6 + ph) * r * 0.35;
  c.strokeStyle = dark; c.lineCap = 'round'; c.lineWidth = r * (L.fluffy ? 0.45 : 0.26);
  c.beginPath(); c.moveTo(-r * 0.75, r * 0.15); c.quadraticCurveTo(-r * 1.55, -r * 0.1 + tw, -r * 1.25, -r * 0.85 + tw * 0.5); c.stroke();
  // legs
  const lg = walk ? Math.sin(t * spd * 1.5 + ph) * r * 0.2 : 0;
  c.fillStyle = dark;
  R.ell(c, -r * 0.5 + lg, r * 0.62, r * 0.17, r * 0.13); c.fill();
  R.ell(c, -r * 0.18 - lg, r * 0.64, r * 0.17, r * 0.13); c.fill();
  R.ell(c, r * 0.32 - lg, r * 0.64, r * 0.17, r * 0.13); c.fill();
  R.ell(c, r * 0.6 + lg, r * 0.62, r * 0.17, r * 0.13); c.fill();
  // body
  const bw = L.fat ? r * 1.08 : r * 0.92, bh = L.fat ? r * 0.82 : r * 0.6;
  c.fillStyle = body;
  if (L.fluffy) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; R.circle(c, Math.cos(a) * bw * 0.85, r * 0.2 + Math.sin(a) * bh * 0.8, r * 0.3); c.fill(); }
  R.ell(c, 0, r * 0.2, bw, bh); c.fill();
  c.fillStyle = belly; R.ell(c, r * 0.12, r * 0.38, bw * 0.6, bh * 0.5); c.fill();
  if (L.stripes && !fl) {
    c.strokeStyle = dark; c.lineWidth = r * 0.12;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * r * 0.38 - r * 0.12, -r * 0.33); c.quadraticCurveTo(i * r * 0.38 + r * 0.02, -r * 0.05, i * r * 0.38 - r * 0.06, r * 0.18); c.stroke(); }
  }
  if (L.spots && !fl) { c.fillStyle = dark; R.circle(c, -r * 0.45, r * 0.05, r * 0.22); c.fill(); R.circle(c, r * 0.05, -r * 0.2, r * 0.14); c.fill(); }
  // head
  const hr = r * (L.bigEyes ? 0.72 : 0.62), hx = r * 0.62, hy = -r * 0.36;
  const ear = (s, col, k) => {
    c.fillStyle = col; c.beginPath();
    c.moveTo(hx + s * hr * 0.95 * k, hy - hr * 0.2); c.lineTo(hx + s * hr * 0.72, hy - hr * (0.6 + 0.62 * k)); c.lineTo(hx + s * hr * 0.12, hy - hr * 0.8 * k);
    c.closePath(); c.fill();
  };
  const earCol = L.mask && !fl ? dark : body;
  ear(-1, earCol, 1); ear(1, earCol, 1);
  if (!fl) { ear(-1, '#f48fb1', 0.75); ear(1, '#f48fb1', 0.75); }
  c.fillStyle = body; R.circle(c, hx, hy, hr); c.fill();
  if (L.fluffy) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; R.circle(c, hx + Math.cos(a) * hr * 0.85, hy + Math.sin(a) * hr * 0.85, hr * 0.28); c.fill(); } }
  if (L.mask && !fl) { c.fillStyle = dark; R.ell(c, hx, hy + hr * 0.2, hr * 0.55, hr * 0.5); c.fill(); }
  // muzzle
  c.fillStyle = belly; R.ell(c, hx, hy + hr * 0.35, hr * 0.42, hr * 0.28); c.fill();
  // eyes
  const er = hr * (L.bigEyes ? 0.27 : 0.22);
  for (const s of [-1, 1]) {
    const ex = hx + s * hr * 0.38, ey = hy - hr * 0.08;
    if (L.eyepatch && s === -1 && !fl) continue;
    c.fillStyle = '#fff'; R.ell(c, ex, ey, er, er * 1.1); c.fill();
    if (!fl) {
      c.fillStyle = L.eye; R.circle(c, ex + er * 0.15, ey + er * 0.05, er * 0.72); c.fill();
      c.fillStyle = '#111'; R.ell(c, ex + er * 0.2, ey + er * 0.05, er * 0.25, er * 0.6); c.fill();
      c.fillStyle = '#fff'; R.circle(c, ex - er * 0.15, ey - er * 0.35, er * 0.22); c.fill();
    }
    if ((L.angry || o.rage) && !fl) {
      c.strokeStyle = '#222'; c.lineWidth = Math.max(1, r * 0.09);
      c.beginPath(); c.moveTo(ex + s * er * 1.2, ey - er * 1.5); c.lineTo(ex - s * er * 0.6, ey - er * 0.9); c.stroke();
    }
  }
  if (!fl) {
    // nose & mouth
    c.fillStyle = '#f06292'; c.beginPath(); c.moveTo(hx - hr * 0.1, hy + hr * 0.2); c.lineTo(hx + hr * 0.1, hy + hr * 0.2); c.lineTo(hx, hy + hr * 0.32); c.closePath(); c.fill();
    c.strokeStyle = '#3e2723'; c.lineWidth = Math.max(0.7, r * 0.05);
    c.beginPath(); c.arc(hx - hr * 0.1, hy + hr * 0.36, hr * 0.1, 0, Math.PI); c.arc(hx + hr * 0.1, hy + hr * 0.36, hr * 0.1, Math.PI, 0, true); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = Math.max(0.6, r * 0.04);
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(hx + s * hr * 0.3, hy + hr * 0.32); c.lineTo(hx + s * hr * 1.15, hy + hr * (0.2 + i * 0.16)); c.stroke();
    }
    // accessories
    if (L.eyepatch) {
      c.fillStyle = '#111'; R.ell(c, hx - hr * 0.38, hy - hr * 0.08, er * 1.1, er * 1.0); c.fill();
      c.strokeStyle = '#111'; c.lineWidth = r * 0.06; c.beginPath(); c.moveTo(hx - hr, hy - hr * 0.5); c.lineTo(hx + hr * 0.9, hy - hr * 0.1); c.stroke();
      c.strokeStyle = '#c0392b'; c.lineWidth = r * 0.05; c.beginPath(); c.moveTo(hx + hr * 0.2, hy - hr * 0.7); c.lineTo(hx + hr * 0.55, hy + hr * 0.1); c.stroke();
    }
    if (L.shades) {
      c.fillStyle = '#0b0b0b'; R.rr(c, hx - hr * 0.7, hy - hr * 0.25, hr * 0.6, hr * 0.32, hr * 0.12); c.fill(); R.rr(c, hx + hr * 0.1, hy - hr * 0.25, hr * 0.6, hr * 0.32, hr * 0.12); c.fill();
      c.fillRect(hx - hr * 0.2, hy - hr * 0.2, hr * 0.4, hr * 0.07);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(hx - hr * 0.6, hy - hr * 0.2, hr * 0.15, hr * 0.06);
    }
    if (L.visor) {
      c.fillStyle = '#263238'; R.rr(c, hx - hr * 0.85, hy - hr * 0.3, hr * 1.7, hr * 0.42, hr * 0.15); c.fill();
      c.fillStyle = `rgba(255,23,68,${0.7 + 0.3 * Math.sin(t * 10)})`; R.rr(c, hx - hr * 0.7, hy - hr * 0.2, hr * 1.4, hr * 0.2, hr * 0.08); c.fill();
    }
    if (L.headband) {
      c.fillStyle = '#e53935'; c.fillRect(hx - hr * 0.95, hy - hr * 0.62, hr * 1.9, hr * 0.26);
      c.strokeStyle = '#e53935'; c.lineWidth = r * 0.12;
      const wv = Math.sin(t * 12 + ph) * r * 0.2;
      c.beginPath(); c.moveTo(hx - hr * 0.9, hy - hr * 0.5); c.quadraticCurveTo(hx - hr * 1.6, hy - hr * 0.6 + wv, hx - hr * 2.2, hy - hr * 0.3 - wv); c.stroke();
      c.beginPath(); c.moveTo(hx - hr * 0.9, hy - hr * 0.5); c.quadraticCurveTo(hx - hr * 1.5, hy - hr * 0.2 - wv, hx - hr * 2.0, hy + wv); c.stroke();
    }
    if (L.helmet) {
      c.fillStyle = '#90a4ae'; c.beginPath(); c.arc(hx, hy - hr * 0.35, hr * 0.85, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = '#607d8b'; c.fillRect(hx - hr * 1.0, hy - hr * 0.42, hr * 2.0, hr * 0.16);
      c.fillStyle = '#cfd8dc'; R.circle(c, hx - hr * 0.3, hy - hr * 0.8, hr * 0.12); c.fill();
      c.fillStyle = '#455a64'; c.fillRect(hx + hr * 0.9, hy - hr * 0.48, hr * 0.5, hr * 0.12);
    }
    if (L.crown) {
      c.fillStyle = '#ffd54f'; c.beginPath();
      const cy = hy - hr * 0.75;
      c.moveTo(hx - hr * 0.7, cy + hr * 0.3); c.lineTo(hx - hr * 0.75, cy - hr * 0.4); c.lineTo(hx - hr * 0.35, cy - hr * 0.05);
      c.lineTo(hx, cy - hr * 0.6); c.lineTo(hx + hr * 0.35, cy - hr * 0.05); c.lineTo(hx + hr * 0.75, cy - hr * 0.4); c.lineTo(hx + hr * 0.7, cy + hr * 0.3);
      c.closePath(); c.fill();
      c.fillStyle = '#e53935'; R.circle(c, hx, cy + hr * 0.05, hr * 0.12); c.fill();
      c.fillStyle = '#42a5f5'; R.circle(c, hx - hr * 0.45, cy + hr * 0.1, hr * 0.08); c.fill(); R.circle(c, hx + hr * 0.45, cy + hr * 0.1, hr * 0.08); c.fill();
    }
    if (o.elite && !L.crown) { c.fillStyle = '#ffd740'; R.star(c, hx, hy - hr * 1.15, hr * 0.32); c.fill(); }
  }
  // status overlays
  if (o.slow && !fl) {
    c.fillStyle = 'rgba(180,220,255,0.35)'; R.ell(c, 0, r * 0.2, bw * 1.05, bh * 1.05); c.fill();
    c.fillStyle = 'rgba(240,250,255,0.9)';
    R.ell(c, -r * 0.4, r * 0.72, r * 0.25, r * 0.1); c.fill(); R.ell(c, r * 0.45, r * 0.74, r * 0.22, r * 0.09); c.fill();
  }
  if (o.rage && !fl) {
    c.strokeStyle = '#ff1744'; c.lineWidth = Math.max(1, r * 0.08);
    const rx = hx + hr * 0.7, ry = hy - hr * 0.9;
    c.beginPath(); c.moveTo(rx - 3, ry); c.lineTo(rx + 3, ry); c.moveTo(rx, ry - 3); c.lineTo(rx, ry + 3); c.stroke();
  }
  c.restore();
  if (o.stun) {
    c.fillStyle = '#ffeb3b';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * 2.09;
      R.star(c, x + Math.cos(a) * r * 0.8, y - r * 1.3 - bob + Math.sin(a) * r * 0.25, Math.max(2, r * 0.22)); c.fill();
    }
  }
  c.globalAlpha = a0;
};

/* ---------------- MOUSE ---------------- */
R.mouse = function (c, x, y, t, o) {
  o = o || {};
  const fur = o.fur || '#a7abb5', dark = shade(fur, -0.25), light = shade(fur, 0.35);
  const mv = o.moving;
  const bob = mv ? Math.abs(Math.sin(t * 18)) * 2.2 : Math.sin(t * 3) * 0.6;
  c.save(); c.translate(x, y);
  const a0 = c.globalAlpha;
  if (o.alpha != null) c.globalAlpha = a0 * o.alpha;
  const s = o.scale || 1.3;
  c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.25)'; R.ell(c, 0, 8, 8, 2.8); c.fill();
  c.translate(0, -bob);
  if (o.stun) c.rotate(Math.sin(t * 20) * 0.2);
  c.scale(o.face || 1, 1);
  // tail
  c.strokeStyle = '#f4a7b9'; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-6, 4); c.bezierCurveTo(-14, 5 + Math.sin(t * 8) * 3, -17, -5, -11, -9); c.stroke();
  // feet
  const lg = mv ? Math.sin(t * 22) * 2 : 0;
  c.fillStyle = '#f4a7b9'; R.ell(c, -3 + lg, 7, 2.3, 1.4); c.fill(); R.ell(c, 3 - lg, 7, 2.3, 1.4); c.fill();
  // body
  c.fillStyle = fur; R.ell(c, 0, 2, 7.5, 6.5); c.fill();
  c.fillStyle = light; R.ell(c, 1.5, 3.5, 4.2, 3.8); c.fill();
  // ears
  c.fillStyle = fur; R.circle(c, -2.5, -12, 4.6); c.fill(); R.circle(c, 8, -11.5, 4.6); c.fill();
  c.fillStyle = '#f8bbd0'; R.circle(c, -2.5, -12, 2.9); c.fill(); R.circle(c, 8, -11.5, 2.9); c.fill();
  // head
  c.fillStyle = fur; R.circle(c, 3, -6, 6.6); c.fill();
  c.fillStyle = light; R.ell(c, 4, -3.5, 4, 2.8); c.fill();
  // eyes
  if (o.stun) {
    c.strokeStyle = '#222'; c.lineWidth = 1;
    for (const ex of [0.8, 5.8]) { c.beginPath(); c.moveTo(ex - 1.3, -8); c.lineTo(ex + 1.3, -5.5); c.moveTo(ex + 1.3, -8); c.lineTo(ex - 1.3, -5.5); c.stroke(); }
  } else {
    c.fillStyle = '#1b1b1b'; R.ell(c, 0.8, -6.8, 1.5, 1.9); c.fill(); R.ell(c, 5.8, -6.8, 1.5, 1.9); c.fill();
    c.fillStyle = '#fff'; R.circle(c, 0.3, -7.6, 0.6); c.fill(); R.circle(c, 5.3, -7.6, 0.6); c.fill();
  }
  c.fillStyle = 'rgba(255,128,160,0.5)'; R.circle(c, -1.8, -3.8, 1.3); c.fill(); R.circle(c, 8.3, -3.8, 1.3); c.fill();
  c.fillStyle = '#ff6f91'; R.circle(c, 3.4, -4, 1.3); c.fill();
  c.strokeStyle = 'rgba(60,40,40,0.6)'; c.lineWidth = 0.5;
  c.beginPath(); c.moveTo(1, -3.4); c.lineTo(-5, -4.5); c.moveTo(1, -3); c.lineTo(-5, -2.3); c.moveTo(6, -3.4); c.lineTo(12, -4.5); c.moveTo(6, -3); c.lineTo(12, -2.3); c.stroke();
  // accessories
  const acc = o.acc;
  if (acc === 'bow') { c.fillStyle = '#ff4081'; c.beginPath(); c.moveTo(6, -14); c.lineTo(2.5, -16.5); c.lineTo(2.5, -11.5); c.closePath(); c.moveTo(6, -14); c.lineTo(9.5, -16.5); c.lineTo(9.5, -11.5); c.closePath(); c.fill(); R.circle(c, 6, -14, 1.2); c.fill(); }
  if (acc === 'glasses') { c.strokeStyle = '#3e2723'; c.lineWidth = 0.9; R.circle(c, 0.8, -6.8, 2.4); c.stroke(); R.circle(c, 5.8, -6.8, 2.4); c.stroke(); c.beginPath(); c.moveTo(3.2, -7); c.lineTo(3.4, -7); c.stroke(); }
  if (acc === 'pirate') { c.fillStyle = '#212121'; c.beginPath(); c.moveTo(-5, -11); c.quadraticCurveTo(3, -20, 11, -11); c.quadraticCurveTo(3, -13, -5, -11); c.fill(); c.fillStyle = '#fff'; R.circle(c, 3, -14.5, 1.3); c.fill(); }
  if (acc === 'headband') { c.fillStyle = '#e53935'; c.fillRect(-3.5, -10.5, 13, 2.2); c.strokeStyle = '#e53935'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-3.5, -9.5); c.lineTo(-8, -11 + Math.sin(t * 12) * 1.5); c.moveTo(-3.5, -9.5); c.lineTo(-8, -8 + Math.sin(t * 12 + 1) * 1.5); c.stroke(); }
  const hat = o.hat;
  if (hat === 'party') { c.fillStyle = '#ab47bc'; c.beginPath(); c.moveTo(-1, -11.5); c.lineTo(3.5, -22); c.lineTo(8, -11.5); c.closePath(); c.fill(); c.fillStyle = '#ffeb3b'; R.circle(c, 3.5, -22, 1.6); c.fill(); c.fillRect(0.5, -15, 6, 1.2); }
  if (hat === 'crown') { c.fillStyle = '#ffd54f'; c.beginPath(); c.moveTo(-1.5, -11); c.lineTo(-2, -17); c.lineTo(1, -14); c.lineTo(3.5, -18); c.lineTo(6, -14); c.lineTo(9, -17); c.lineTo(8.5, -11); c.closePath(); c.fill(); c.fillStyle = '#e53935'; R.circle(c, 3.5, -13, 0.9); c.fill(); }
  if (hat === 'chef') { c.fillStyle = '#fafafa'; c.fillRect(-1.5, -14, 10, 3.5); R.circle(c, 0.5, -16, 3); c.fill(); R.circle(c, 3.5, -17.5, 3.4); c.fill(); R.circle(c, 6.5, -16, 3); c.fill(); }
  c.restore();
  c.globalAlpha = a0;
};

/* ---------------- TOWERS ---------------- */
const TIERS = [
  { base: '#8b5a2b', rim: '#5d3a1a', trim: '#b07a43', pip: '#ffe0b2' },
  { base: '#9e9e9e', rim: '#5f5f5f', trim: '#d6d6d6', pip: '#ffffff' },
  { base: '#d4a22e', rim: '#8a6512', trim: '#fff1a8', pip: '#fff59d' },
  { base: '#7e57c2', rim: '#4527a0', trim: '#e1bee7', pip: '#f3e5f5' },
];
R.tower = function (c, type, lvl, x, y, ang, t, o) {
  o = o || {};
  const T = TIERS[lvl - 1] || TIERS[0];
  const sc = 1 + 0.06 * (lvl - 1);
  const fire = o.fire == null ? 9 : o.fire;
  const rec = Math.max(0, 1 - fire * 7);
  const metal = lvl >= 3 ? '#ffca28' : '#9e9e9e';
  c.save(); c.translate(x, y); c.scale(sc, sc);
  c.fillStyle = 'rgba(0,0,0,0.25)'; R.ell(c, 0, 6, 17, 7); c.fill();
  if (lvl >= 4) { c.fillStyle = `rgba(190,140,255,${0.25 + 0.15 * Math.sin(t * 4)})`; R.circle(c, 0, 0, 21); c.fill(); }
  c.fillStyle = T.rim; R.ell(c, 0, 3, 15, 9); c.fill();
  c.fillStyle = T.base; R.ell(c, 0, 0, 15, 9); c.fill();
  c.strokeStyle = T.trim; c.lineWidth = 1.5; R.ell(c, 0, 0, 12, 7); c.stroke();
  for (let i = 0; i < lvl; i++) { c.fillStyle = T.pip; R.circle(c, -(lvl - 1) * 3 + i * 6, 8.5, 1.7); c.fill(); }
  c.translate(0, -4);
  switch (type) {
    case 'toothpick': {
      c.save(); c.rotate(ang);
      for (let i = 0; i < lvl; i++) {
        const oy = (i - (lvl - 1) / 2) * 3.4;
        c.fillStyle = '#f3dfb4'; c.fillRect(2 - rec * 3, oy - 1, 15, 2);
        c.fillStyle = '#b8874a'; c.fillRect(15 - rec * 3, oy - 0.8, 3, 1.6);
      }
      c.fillStyle = '#d84315'; R.rr(c, -8, -7, 13, 14, 3); c.fill();
      c.fillStyle = '#ffcc80'; c.fillRect(-6, -2.5, 9, 5);
      c.fillStyle = '#5d2a0f'; c.fillRect(-8, -7, 2.5, 14);
      c.restore();
      break;
    }
    case 'cannon': {
      c.save(); c.rotate(ang);
      c.fillStyle = '#3a3a3a'; R.rr(c, -rec * 4, -4 - lvl * 0.4, 17, 8 + lvl * 0.8, 2.5); c.fill();
      c.fillStyle = metal; c.fillRect(14 - rec * 4, -5 - lvl * 0.4, 3, 10 + lvl * 0.8);
      c.fillStyle = '#ffc93c'; c.beginPath(); c.moveTo(-11, -9); c.lineTo(6, -7); c.lineTo(6, 8); c.lineTo(-11, 9); c.closePath(); c.fill();
      c.fillStyle = '#ffe082'; c.beginPath(); c.moveTo(-11, -9); c.lineTo(6, -7); c.lineTo(4, -4); c.lineTo(-9, -6); c.closePath(); c.fill();
      c.fillStyle = '#e0a020'; R.circle(c, -5, 1, 2.2); c.fill(); R.circle(c, 1, 4, 1.4); c.fill(); R.circle(c, -1, -3, 1.2); c.fill();
      c.restore();
      break;
    }
    case 'trap': {
      c.fillStyle = '#e9c58a'; R.rr(c, -13, -7, 26, 14, 2); c.fill();
      c.strokeStyle = '#b98a4a'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-11, -3); c.lineTo(11, -3); c.moveTo(-11, 2); c.lineTo(11, 2); c.stroke();
      R.cheese(c, 3, 0, 0.55, 0);
      const snapped = fire < 0.35;
      c.strokeStyle = lvl >= 3 ? '#ffca28' : '#cfd8dc'; c.lineWidth = 1.8;
      if (snapped) { c.strokeRect(-11, -6, 20, 12); }
      else { c.strokeRect(-23, -6, 12, 12); }
      c.fillStyle = '#78909c'; R.circle(c, -11, -6, 1.8); c.fill(); R.circle(c, -11, 6, 1.8); c.fill();
      if (snapped) { c.fillStyle = 'rgba(255,255,255,0.8)'; R.star(c, 6, -9, 4, 4); c.fill(); }
      break;
    }
    case 'glue': {
      c.save(); c.rotate(ang);
      c.fillStyle = '#fafafa'; R.rr(c, -9, -7, 15, 14, 4); c.fill();
      c.fillStyle = lvl >= 3 ? '#ffca28' : '#42a5f5'; c.fillRect(-7, -2.5, 11, 5);
      c.fillStyle = '#ff7043'; c.beginPath(); c.moveTo(6 - rec * 2, -3.5); c.lineTo(14 - rec * 2, 0); c.lineTo(6 - rec * 2, 3.5); c.closePath(); c.fill();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.9)'; R.ell(c, -3, 9, 3 + Math.sin(t * 2) * 0.5, 1.6); c.fill();
      break;
    }
    case 'acorn': {
      c.save(); c.rotate(ang);
      c.fillStyle = '#6d4019'; c.fillRect(-9, -6, 16, 12);
      c.fillStyle = '#4e2a0e'; c.fillRect(-9, -6, 16, 2.5); c.fillRect(-9, 3.5, 16, 2.5);
      const armA = fire < 0.25 ? -0.2 + 1.6 * (fire / 0.25) : Math.max(-0.2, 1.4 - (fire - 0.25) * 3);
      c.save(); c.translate(-5, 0); c.rotate(-armA * 0.6);
      c.fillStyle = '#a1662f'; c.fillRect(-1, -1.5, 16, 3);
      c.fillStyle = '#5d3a1a'; R.circle(c, 15, 0, 3.5); c.fill();
      if (fire > 0.6) { c.fillStyle = '#8d5524'; R.ell(c, 15, 0.5, 3, 3.5); c.fill(); c.fillStyle = '#5d3a1a'; R.ell(c, 15, -1.8, 3.4, 1.8); c.fill(); }
      c.restore();
      c.restore();
      break;
    }
    case 'sprinkler': {
      c.fillStyle = '#78909c'; c.fillRect(-3, -10, 6, 12);
      c.fillStyle = '#29b6f6'; R.ell(c, 0, -10, 8, 4.5); c.fill();
      c.strokeStyle = lvl >= 3 ? '#ffca28' : '#0277bd'; c.lineWidth = 2;
      const sp = t * (fire < 0.5 ? 14 : 3);
      for (let i = 0; i < 3; i++) { const a = sp + i * 2.09; c.beginPath(); c.moveTo(0, -12); c.lineTo(Math.cos(a) * 9, -12 + Math.sin(a) * 4.5); c.stroke(); }
      c.fillStyle = '#e1f5fe'; R.circle(c, 0, -12, 2.2); c.fill();
      if (fire < 0.5) { c.fillStyle = 'rgba(129,212,250,0.8)'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 3; R.circle(c, Math.cos(a) * (8 + fire * 30), -10 + Math.sin(a) * (4 + fire * 14), 1.5); c.fill(); } }
      break;
    }
    case 'garlic': {
      const pulse = 1 + Math.sin(t * 4) * 0.04;
      c.save(); c.scale(pulse, pulse);
      c.fillStyle = '#f5f0e6'; c.beginPath(); c.moveTo(0, -16); c.bezierCurveTo(12, -8, 12, 6, 0, 6); c.bezierCurveTo(-12, 6, -12, -8, 0, -16); c.fill();
      c.strokeStyle = '#c9b8d9'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(-5, -4, -2, 5); c.moveTo(0, -14); c.quadraticCurveTo(5, -4, 2, 5); c.stroke();
      c.strokeStyle = '#7cb342'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -15); c.quadraticCurveTo(-3, -21, -1, -24); c.moveTo(0, -15); c.quadraticCurveTo(4, -20, 4, -23); c.stroke();
      if (lvl >= 3) { c.fillStyle = '#ffca28'; c.fillRect(-7, 1, 14, 2); }
      c.restore();
      c.fillStyle = 'rgba(156,204,101,0.35)';
      for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.1; R.circle(c, Math.cos(a) * 13, -6 + Math.sin(a * 1.3) * 6, 3 + Math.sin(t * 3 + i) * 1); c.fill(); }
      break;
    }
    case 'electric': {
      c.fillStyle = '#ffc93c'; R.rr(c, -10, -6, 20, 12, 2); c.fill();
      c.fillStyle = '#e0a020'; R.circle(c, -5, -1, 1.8); c.fill(); R.circle(c, 5, 2, 1.4); c.fill();
      c.strokeStyle = lvl >= 3 ? '#ffca28' : '#d87a2c'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(0, -6);
      for (let i = 0; i < 5; i++) c.lineTo(i % 2 ? 3 : -3, -8 - i * 2.2);
      c.lineTo(0, -19); c.stroke();
      const fl = 0.6 + 0.4 * Math.sin(t * 20);
      c.fillStyle = `rgba(100,220,255,${fl})`; R.circle(c, 0, -20, 4.5); c.fill();
      c.fillStyle = '#e1f5fe'; R.circle(c, 0, -20, 2); c.fill();
      if (fire < 0.2 || Math.sin(t * 7) > 0.9) {
        c.strokeStyle = '#b3e5fc'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -20);
        const a = Math.random() * TAU; c.lineTo(Math.cos(a) * 6, -20 + Math.sin(a) * 6); c.lineTo(Math.cos(a) * 9, -20 + Math.sin(a + 0.5) * 9); c.stroke();
      }
      break;
    }
    case 'sniper': {
      c.save(); c.rotate(ang);
      c.fillStyle = '#263238'; c.fillRect(-2 - rec * 3, -1.3, 24, 2.6);
      c.fillStyle = metal === '#ffca28' ? '#ffca28' : '#455a64'; c.fillRect(3 - rec * 3, -3.5, 7, 2.4);
      c.fillStyle = '#a7abb5'; R.circle(c, -4, 0, 6.5); c.fill();
      c.fillStyle = '#a7abb5'; R.circle(c, -8, -5, 3.2); c.fill(); R.circle(c, -8, 5, 3.2); c.fill();
      c.fillStyle = '#f8bbd0'; R.circle(c, -8, -5, 1.8); c.fill(); R.circle(c, -8, 5, 1.8); c.fill();
      c.fillStyle = '#558b2f'; R.ell(c, -5, 0, 5, 5.5); c.fill();
      c.fillStyle = '#ff6f91'; R.circle(c, 2, 0, 1.2); c.fill();
      c.restore();
      break;
    }
    case 'rocket': {
      c.save(); c.rotate(ang);
      c.fillStyle = '#556b2f'; R.rr(c, -7 - rec * 3, -4.5, 19, 9, 2); c.fill();
      c.fillStyle = metal; c.fillRect(-7 - rec * 3, -4.5, 3, 9);
      if (o.ready) { c.fillStyle = '#e53935'; c.beginPath(); c.moveTo(12, -3); c.lineTo(17, 0); c.lineTo(12, 3); c.closePath(); c.fill(); }
      c.fillStyle = '#a7abb5'; R.circle(c, -8, 0, 5); c.fill();
      c.fillStyle = '#f8bbd0'; R.circle(c, -11, -4, 2.2); c.fill(); R.circle(c, -11, 4, 2.2); c.fill();
      c.fillStyle = '#4fc3f7'; R.circle(c, -5.5, -2, 1.6); c.fill(); R.circle(c, -5.5, 2, 1.6); c.fill();
      c.restore();
      break;
    }
  }
  c.restore();
  if (o.disabled) { c.fillStyle = '#ffeb3b'; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.09; R.star(c, x + Math.cos(a) * 10, y - 22 + Math.sin(a) * 3, 3); c.fill(); } }
  if (o.broken) {
    c.fillStyle = 'rgba(40,30,30,0.5)'; R.circle(c, x, y - 4, 15); c.fill();
    c.strokeStyle = '#212121'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 8, y - 12); c.lineTo(x - 2, y - 4); c.lineTo(x - 6, y + 2); c.moveTo(x + 6, y - 10); c.lineTo(x + 2, y - 2); c.stroke();
    c.fillStyle = 'rgba(120,120,120,0.6)'; for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; R.circle(c, x + Math.sin(k * 6 + i) * 4, y - 14 - k * 18, 3 + k * 4); c.fill(); }
    c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('🔧', x, y - 30 - Math.abs(Math.sin(t * 4)) * 3);
  }
};

/* ---------------- BASE (the hideout) ---------------- */
R.base = function (c, x, y, t, rooms, hpPct, hitT) {
  rooms = rooms || {};
  c.save(); c.translate(x, y);
  if (hitT > 0) c.translate(Math.sin(t * 80) * hitT * 6, 0);
  // defensive walls ring
  if (rooms.walls > 0) {
    const n = 12 + rooms.walls * 2;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU; const rx = Math.cos(a) * 50, ry = Math.sin(a) * 40 + 6;
      c.fillStyle = i % 2 ? '#9e9e9e' : '#8d8d8d'; R.rr(c, rx - 5, ry - 4, 10, 8, 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(rx - 4, ry - 3, 7, 1.5);
    }
  }
  c.fillStyle = 'rgba(0,0,0,0.25)'; R.ell(c, 0, 14, 44, 18); c.fill();
  // mound
  c.fillStyle = '#8b5e34'; c.beginPath(); c.ellipse(0, 10, 40, 34, 0, Math.PI, 0); c.lineTo(40, 14); c.quadraticCurveTo(0, 26, -40, 14); c.closePath(); c.fill();
  c.fillStyle = '#6ab04c'; c.beginPath(); c.ellipse(0, 6, 36, 30, 0, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(0, -10, -34, -4); c.fill();
  c.fillStyle = '#7cc35a'; for (let i = 0; i < 7; i++) { const gx = -24 + i * 8; R.ell(c, gx, -18 + Math.abs(gx) * 0.35, 3, 2); c.fill(); }
  // windows
  const lit = rooms.bedroom > 0;
  c.fillStyle = '#4e342e'; R.circle(c, -22, -2, 5); c.fill(); R.circle(c, 22, -2, 5); c.fill();
  c.fillStyle = lit ? `rgba(255,213,79,${0.8 + 0.2 * Math.sin(t * 2)})` : '#263238'; R.circle(c, -22, -2, 3.6); c.fill();
  c.fillStyle = rooms.lab > 0 ? `rgba(118,255,3,${0.6 + 0.3 * Math.sin(t * 5)})` : (lit ? 'rgba(255,213,79,0.85)' : '#263238'); R.circle(c, 22, -2, 3.6); c.fill();
  if (lit) { c.fillStyle = '#fff'; c.font = 'bold 7px sans-serif'; c.fillText('z', -26 + Math.sin(t) * 2, -10 - (t * 6 % 8)); }
  // door
  c.fillStyle = '#4e2a0e'; c.beginPath(); c.arc(0, 8, 12, Math.PI, 0); c.lineTo(12, 22); c.lineTo(-12, 22); c.closePath(); c.fill();
  c.fillStyle = '#8d5524'; c.beginPath(); c.arc(0, 8, 10, Math.PI, 0); c.lineTo(10, 22); c.lineTo(-10, 22); c.closePath(); c.fill();
  c.strokeStyle = '#5d3a1a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, 0); c.lineTo(-4, 22); c.moveTo(4, 0); c.lineTo(4, 22); c.stroke();
  R.cheese(c, 0, 4, 0.55, 0);
  c.fillStyle = '#ffca28'; R.circle(c, 6, 14, 1.3); c.fill();
  // workshop chimney + smoke
  if (rooms.workshop > 0) {
    c.fillStyle = '#795548'; c.fillRect(14, -30, 7, 14); c.fillStyle = '#5d4037'; c.fillRect(13, -32, 9, 3);
    c.fillStyle = 'rgba(200,200,200,0.5)'; for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; R.circle(c, 17 + Math.sin(k * 5) * 3, -34 - k * 20, 2 + k * 4); c.fill(); }
  }
  // cheese storage pile
  for (let i = 0; i < (rooms.storage || 0); i++) R.cheese(c, -44 + (i % 3) * 7, 18 - Math.floor(i / 3) * 6, 0.8, -0.2);
  // trophy flag
  if (rooms.trophy > 0) {
    c.strokeStyle = '#5d4037'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-6, -24); c.lineTo(-6, -46); c.stroke();
    c.fillStyle = rooms.trophy >= 3 ? '#ffd54f' : '#e53935';
    const wv = Math.sin(t * 5) * 2;
    c.beginPath(); c.moveTo(-6, -46); c.quadraticCurveTo(4, -44 + wv, 12, -42); c.lineTo(-6, -36); c.closePath(); c.fill();
  }
  // cracks when damaged
  if (hpPct < 0.5) {
    c.strokeStyle = 'rgba(40,20,10,0.8)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-30, -6); c.lineTo(-22, 4); c.lineTo(-26, 12); c.stroke();
    if (hpPct < 0.25) { c.beginPath(); c.moveTo(28, -10); c.lineTo(20, 0); c.lineTo(26, 8); c.stroke(); }
  }
  c.restore();
};

/* ---------------- BACKGROUND (pre-rendered) ---------------- */
const THEMES = {
  meadow:   { ground: '#7cc35a', speck: ['#6db04c', '#8fd16a', '#5fa040', '#94d872'], path: '#d3a26a', pathEdge: '#9b6b3a', pathIn: '#e0b47e', pad: '#a8885e', edge: '#4e7d36' },
  pantry:   { ground: '#c4955a', speck: ['#b5874f', '#d1a46b', '#a97c45'], path: '#efe0c4', pathEdge: '#b9935f', pathIn: '#f7ecd6', pad: '#8d6a43', edge: '#7a5a33', planks: true },
  junkyard: { ground: '#56624b', speck: ['#4b5641', '#626f55', '#3f4937', '#6b775c'], path: '#9a8a72', pathEdge: '#5a4d3e', pathIn: '#ab9b82', pad: '#6d6d6d', edge: '#2f3729' },
};
R.buildBackground = function (mapDef, paths, slots) {
  const M = 60, S = 2;
  const cv = document.createElement('canvas');
  cv.width = (W + M * 2) * S; cv.height = (H + M * 2) * S;
  const c = cv.getContext('2d');
  c.scale(S, S); c.translate(M, M);
  const th = THEMES[mapDef.theme] || THEMES.meadow;
  const rnd = seededRand(mapDef.name.length * 999 + 7);
  c.fillStyle = th.ground; c.fillRect(-M, -M, W + M * 2, H + M * 2);
  if (th.planks) {
    for (let y = -M; y < H + M; y += 36) {
      c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(-M, y, W + M * 2, 2);
      for (let x = -M + (y % 72 ? 0 : 60); x < W + M; x += 120) { c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(x, y, 2, 36); }
    }
  }
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = th.speck[Math.floor(rnd() * th.speck.length)];
    c.fillRect(-M + rnd() * (W + M * 2), -M + rnd() * (H + M * 2), 1 + rnd() * 2.5, 1 + rnd() * 2.5);
  }
  const nearPath = (x, y, d) => paths.some(p => p.seg.some(s => distToSeg(x, y, s.a, s.b) < d));
  const nearSlot = (x, y, d) => slots.some(s => Math.hypot(s.x - x, s.y - y) < d);
  const free = (x, y, d) => !nearPath(x, y, d + 16) && !nearSlot(x, y, d + 18) && Math.hypot(x - BASE.x, y - BASE.y) > 62;
  // paths
  const stroke = (w, col) => {
    c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round';
    for (const p of paths) { c.beginPath(); p.pts.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke(); }
  };
  stroke(36, 'rgba(0,0,0,0.12)');
  stroke(33, th.pathEdge);
  stroke(27, th.path);
  stroke(12, th.pathIn);
  for (const p of paths) {
    for (let d = 0; d < p.total; d += 7) {
      const q = p.at(d); const off = (rnd() - 0.5) * 22;
      c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.15)';
      R.circle(c, q.x - q.dy * off, q.y + q.dx * off, 0.8 + rnd() * 1.6); c.fill();
    }
  }
  // decor
  for (let i = 0; i < 140; i++) {
    const x = -M + rnd() * (W + M * 2), y = -M + rnd() * (H + M * 2);
    if (!free(x, y, 6)) continue;
    const k = rnd();
    if (mapDef.theme === 'meadow') {
      if (k < 0.45) { c.strokeStyle = '#4f8f35'; c.lineWidth = 1.3; c.beginPath(); for (let j = -1; j <= 1; j++) { c.moveTo(x + j * 2, y); c.lineTo(x + j * 3.5, y - 5 - rnd() * 3); } c.stroke(); }
      else if (k < 0.7) { const col = ['#ff8a80', '#fff176', '#ffffff', '#ce93d8', '#80d8ff'][Math.floor(rnd() * 5)]; c.fillStyle = col; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; R.circle(c, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 1.8); c.fill(); } c.fillStyle = '#ffb300'; R.circle(c, x, y, 1.5); c.fill(); }
      else if (k < 0.82) { c.fillStyle = '#f5f5f5'; c.fillRect(x - 1.3, y - 4, 2.6, 5); c.fillStyle = '#e53935'; c.beginPath(); c.arc(x, y - 4, 5, Math.PI, 0); c.fill(); c.fillStyle = '#fff'; R.circle(c, x - 2, y - 6, 1); c.fill(); R.circle(c, x + 2, y - 5.5, 0.8); c.fill(); }
      else if (k < 0.93) { c.fillStyle = '#9e9e9e'; R.ell(c, x, y, 5 + rnd() * 3, 3.5); c.fill(); c.fillStyle = '#bdbdbd'; R.ell(c, x - 1, y - 1, 3, 1.8); c.fill(); }
      else R.cheese(c, x, y, 0.6, rnd() * 2);
    } else if (mapDef.theme === 'pantry') {
      if (k < 0.4) { c.fillStyle = '#e8c48a'; R.circle(c, x, y, 1 + rnd() * 1.5); c.fill(); }
      else if (k < 0.6) { c.fillStyle = '#8d4b2a'; R.ell(c, x, y, 3, 2, rnd() * 3); c.fill(); }
      else if (k < 0.75) R.cheese(c, x, y, 0.8, rnd() * 2);
      else if (k < 0.85) { c.fillStyle = '#fafafa'; R.ell(c, x, y, 6, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,0.08)'; R.ell(c, x + 1, y + 1, 4, 2.5); c.fill(); }
      else if (k < 0.93) { c.fillStyle = '#bdbdbd'; R.ell(c, x, y, 7, 3); c.fill(); c.fillRect(x + 4, y - 1, 14, 2); }
      else { c.fillStyle = '#6d4c41'; R.ell(c, x, y, 2.5, 1.5); c.fill(); R.ell(c, x + 4, y + 2, 2.5, 1.5); c.fill(); }
    } else {
      if (k < 0.35) { c.strokeStyle = '#3d4a32'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y - 6); c.moveTo(x, y); c.lineTo(x + 2, y - 5); c.stroke(); }
      else if (k < 0.55) { c.fillStyle = '#90a4ae'; R.circle(c, x, y, 2.5); c.fill(); c.fillStyle = '#607d8b'; R.circle(c, x, y, 1); c.fill(); }
      else if (k < 0.68) { c.fillStyle = '#b0bec5'; R.rr(c, x - 4, y - 6, 8, 11, 1.5); c.fill(); c.fillStyle = '#e53935'; c.fillRect(x - 4, y - 2, 8, 3); }
      else if (k < 0.78) { c.strokeStyle = '#212121'; c.lineWidth = 4; R.circle(c, x, y, 7); c.stroke(); c.strokeStyle = '#424242'; c.lineWidth = 1; R.circle(c, x, y, 4.5); c.stroke(); }
      else if (k < 0.9) { c.fillStyle = 'rgba(120,160,200,0.35)'; R.ell(c, x, y, 9, 4); c.fill(); }
      else { c.fillStyle = '#8d6e63'; c.fillRect(x - 6, y - 1, 12, 2); c.fillRect(x - 1, y - 5, 2, 10); }
    }
  }
  // stone pads for tower slots
  for (const s of slots) {
    c.fillStyle = 'rgba(0,0,0,0.2)'; R.ell(c, s.x, s.y + 3, 17, 10); c.fill();
    c.fillStyle = th.pad; R.ell(c, s.x, s.y, 16, 10); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.15)'; R.ell(c, s.x - 2, s.y - 2, 11, 6); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 1; c.setLineDash([3, 3]); R.ell(c, s.x, s.y, 12, 7); c.stroke(); c.setLineDash([]);
  }
  // soft lighting vignette
  const g = c.createRadialGradient(BASE.x, BASE.y, 80, BASE.x, BASE.y, 520);
  g.addColorStop(0, 'rgba(255,240,200,0.08)'); g.addColorStop(1, mapDef.theme === 'junkyard' ? 'rgba(10,20,40,0.45)' : 'rgba(40,20,0,0.3)');
  c.fillStyle = g; c.fillRect(-M, -M, W + M * 2, H + M * 2);
  return { canvas: cv, M };
};

function distToSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let k = l2 ? ((px - a.x) * dx + (py - a.y) * dy) / l2 : 0;
  k = Math.max(0, Math.min(1, k));
  return Math.hypot(px - (a.x + dx * k), py - (a.y + dy * k));
}

/* Preview helpers used by menus */
R.preview = function (canvas, fn, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  fn(c);
};
