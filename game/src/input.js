// Input: keyboard (panah/AD, rem, Space boost, R restart, Enter mulai)
// dan sentuh (tombol kanvas kiri/kanan/boost + pill START/RACE AGAIN).
'use strict';

SS.input = {
  left: false, right: false, brake: false,
  boostPressed: false, startPressed: false, restartPressed: false,
  touchLeft: false, touchRight: false, touchBoost: false
};

// Zona tombol sentuh pada koordinat kanvas 1280x720.
SS.TOUCH = {
  left:  { x: 36,   y: 596, w: 110, h: 92 },
  right: { x: 166,  y: 596, w: 110, h: 92 },
  boost: { x: 1104, y: 596, w: 140, h: 92 },
  start: { x: 490,  y: 360, w: 300, h: 64 },
  again: { x: 490,  y: 528, w: 300, h: 64 }
};

function inZone(z, x, y) {
  return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
}

SS.initInput = function (canvas) {
  const inp = SS.input;

  window.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') inp.left = true;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') inp.right = true;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') inp.brake = true;
    else if (k === ' ') { inp.boostPressed = true; e.preventDefault(); }
    else if (k === 'Enter') inp.startPressed = true;
    else if (k === 'r' || k === 'R') inp.restartPressed = true;
    if (k.startsWith('Arrow')) e.preventDefault();
  });

  window.addEventListener('keyup', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') inp.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') inp.right = false;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') inp.brake = false;
  });

  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * (SS.W / r.width);
    const cy = (e.clientY - r.top) * (SS.H / r.height);
    return { x: cx, y: cy };
  };

  const setTouch = (x, y, down) => {
    if (inZone(SS.TOUCH.left, x, y)) inp.touchLeft = down;
    if (inZone(SS.TOUCH.right, x, y)) inp.touchRight = down;
    if (inZone(SS.TOUCH.boost, x, y)) {
      inp.touchBoost = down;
      if (down) inp.boostPressed = true;
    }
    if (down && inZone(SS.TOUCH.start, x, y)) inp.startPressed = true;
    if (down && inZone(SS.TOUCH.again, x, y)) inp.restartPressed = true;
  };

  canvas.addEventListener('pointerdown', e => {
    const p = toCanvas(e); setTouch(p.x, p.y, true);
  });
  canvas.addEventListener('pointerup', e => {
    const p = toCanvas(e); setTouch(p.x, p.y, false);
  });
  canvas.addEventListener('pointercancel', () => {
    inp.touchLeft = inp.touchRight = inp.touchBoost = false;
  });
};

// Arah kemudi gabungan: -1 kiri, +1 kanan, 0 netral.
SS.steerDir = function () {
  const i = SS.input;
  const l = i.left || i.touchLeft;
  const r = i.right || i.touchRight;
  return (r ? 1 : 0) - (l ? 1 : 0);
};

// Konsumsi flag sekali-tekan (dipanggil tiap langkah simulasi).
SS.consumePresses = function () {
  const i = SS.input;
  const out = {
    boost: i.boostPressed,
    start: i.startPressed,
    restart: i.restartPressed
  };
  i.boostPressed = i.startPressed = i.restartPressed = false;
  return out;
};
