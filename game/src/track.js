// Trek pseudo-3D: 876 segmen ber-seed dengan kurva + bukit.
// Segmen: { index, curve, y1, y2, sprites: [{kind, offset, scale, text}] }
'use strict';

SS.buildTrack = function (seed) {
  const rng = SS.makeRng(seed * 7919 + 13);
  const segs = [];
  let lastY = 0;

  const easeIn = (a, b, t) => a + (b - a) * t * t;
  const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

  function addSeg(curve, y) {
    segs.push({
      index: segs.length,
      curve: curve,
      y1: lastY,
      y2: y,
      sprites: []
    });
    lastY = y;
  }

  // Satu seksi jalan: masuk (curve/y naik), tahan, keluar.
  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SS.SEG;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSeg(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSeg(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSeg(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  }

  const straight = n => addRoad(n, n, n, 0, 0);
  const hill = (n, dy) => addRoad(n, n, n, 0, dy);
  const curve = (n, c, dy) => addRoad(n, n, n, c, dy || 0);

  // Susunan trek: start lurus, campuran tikungan/bukit/esses, finis lurus.
  straight(9);                       // grid start
  curve(14, 2, 6);                   // kanan mudah menanjak
  straight(10);
  curve(18, -3.5, -4);               // kiri sedang menurun
  curve(12, 3, 0); curve(12, -3, 0); // S-curve
  hill(16, 14);                      // punggung bukit
  curve(17, 5, -8);                  // kanan keras
  straight(12);
  curve(18, -5.5, 4);                // hairpin kiri
  curve(12, 2.5, 0); curve(12, -2.5, 0); curve(12, 2.5, 0); // esses
  curve(20, 3, -6);                  // kanan panjang
  straight(14);
  hill(15, -12);                     // turunan
  curve(17, -4, 6);                  // kiri sedang
  curve(14, 4.5, 0);                 // kanan menuju finis
  straight(20);                      // lurus finis

  // Pad/trim ke tepat TRACK_SEGS lalu tutup ketinggian ke nol (loop mulus).
  while (segs.length < SS.TRACK_SEGS) addSeg(0, lastY);
  segs.length = SS.TRACK_SEGS;
  const drift = segs[segs.length - 1].y2;
  for (let i = 0; i < segs.length; i++) {
    const t = i / segs.length;
    segs[i].y1 -= drift * t;
    segs[i].y2 -= drift * ((i + 1) / segs.length);
  }
  segs[segs.length - 1].y2 = segs[0].y1;

  return finishTrack(segs, rng);
};

// Dekorasi trek: pohon, rambu chevron di tikungan, lampu, papan iklan.
function finishTrack(segs, rng) {
  const boards = ['DRAFT!', 'BOOST ZONE', 'SLIPSTREAM', 'GO GO GO', 'SERENADE GP', 'RAIN LAP 3'];
  let boardIdx = 0;

  for (let i = 4; i < segs.length; i++) {
    const s = segs[i];
    const side = (i % 2 === 0) ? -1 : 1;

    // pohon rapat bergantian sisi
    if (i % 3 !== 0) {
      s.sprites.push({ kind: 'tree', offset: side * SS.rngRange(rng, 1.7, 3.4), scale: SS.rngRange(rng, 0.8, 1.5) });
    }
    if (i % 5 === 0) {
      s.sprites.push({ kind: 'tree', offset: -side * SS.rngRange(rng, 2.0, 3.8), scale: SS.rngRange(rng, 0.7, 1.3) });
    }
    // lampu trek berkala
    if (i % 9 === 0) {
      s.sprites.push({ kind: 'lamp', offset: side * 1.35, scale: 1 });
    }
    // chevron pada tikungan keras, di sisi luar
    if (Math.abs(s.curve) > 3.4 && i % 2 === 0) {
      s.sprites.push({ kind: 'chevron', offset: (s.curve > 0 ? -1.3 : 1.3), scale: 1, dir: s.curve > 0 ? 1 : -1 });
    }
    // papan iklan sesekali (cukup dekat agar utuh di frame)
    if (i % 47 === 20 && i !== 302 && i !== 396) {
      s.sprites.push({ kind: 'board', offset: side * 1.55, scale: 1, text: boards[boardIdx++ % boards.length] });
    }
  }

  // Papan penanda tikungan keras kanan di sisi KANAN segmen 302: terbaca utuh
  // dari pendekatan segmen 284 (sisi kiri tertutup minimap + bodi VEX kontak
  // dekat; segmen 302 cukup jauh agar papan utuh di frame dan lepas dari PELL).
  segs[302].sprites.push({ kind: 'board', offset: 1.14, scale: 1, text: 'BOOST ZONE' });
  // Tanpa papan di pandangan hairpin hujan: area kiri ditempati minimap (L2),
  // papan setengah tertutup lebih buruk daripada tidak ada; chevron tetap ada.

  // Gantry finis di segmen 0.
  segs[0].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });

  return segs;
}

// Outline bentuk trek untuk minimap: integrasikan heading dari kurva segmen,
// lalu koreksi penutup loop (distribusikan selisih akhir agar ujung bertemu).
// Hasil di-cache pada array segs agar tidak dihitung ulang tiap frame.
SS.buildTrackOutline = function (segs) {
  if (segs._outline) return segs._outline;
  const n = segs.length;
  // haluskan kurva (rata-rata bergerak ±6 segmen) agar outline tidak kusut
  const sm = segs.map((s, i) => {
    let sum = 0, cnt = 0;
    for (let k = -6; k <= 6; k++) { sum += segs[(i + k + n) % n].curve; cnt++; }
    return sum / cnt;
  });
  const raw = [];
  let heading = 0, x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    raw.push({ x: x, y: y });
    heading += sm[i] * 0.016;
    x += Math.sin(heading);
    y -= Math.cos(heading);
  }
  // koreksi penutup: geser titik sebanding indeks agar titik akhir = titik awal
  const pts = raw.map((p, i) => ({
    x: p.x - (x * i) / n,
    y: p.y - (y * i) / n
  }));
  segs._outline = pts;
  return pts;
};

// Segmen pada posisi z (membungkus lap).
SS.segAt = function (segs, z) {
  const n = segs.length;
  const idx = Math.floor(z / SS.SEG) % n;
  return segs[idx < 0 ? idx + n : idx];
};

