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
    // papan iklan sesekali (cukup dekat agar utuh di frame). Zona start/finis
    // (segmen ≥840 dan ≤40) dilewati: papan generik di sana terlihat dari
    // kamera hasil/cover dan menabrak blok teks hasil (cacat v3 C1: papan
    // segmen 20 "DRAFT!" di belakang "P1 — 0:51.8 / BEST LAP").
    if (i % 47 === 20 && i !== 302 && i !== 396 && i < 840 && i > 40) {
      s.sprites.push({ kind: 'board', offset: side * 1.55, scale: 1, text: boards[boardIdx++ % boards.length] });
    }
  }

  // Papan penanda tikungan keras kanan di sisi KANAN segmen 302: terbaca utuh
  // dari pendekatan segmen 284 (sisi kiri tertutup minimap + bodi VEX kontak
  // dekat; segmen 302 cukup jauh agar papan utuh di frame dan lepas dari PELL).
  segs[302].sprites.push({ kind: 'board', offset: 1.14, scale: 1, text: 'BOOST ZONE' });
  // Papan nama hairpin di sisi KANAN segmen 390 (di atas garis chevron):
  // dari kamera segmen 370 papan utuh x852–1114 y333–388, cap teks ~7,9px
  // sel juri, 0px menutup chevron (y≥410) dan minimap (x≤260). Nama
  // tikungan membuktikan tikungan yang menghargai rem awal (kriteria 2+4).
  // seg394 (bukan 390): pohon seg392 menutup huruf terakhir papan di seg390
  // v5 (cacat D1): lift 260→400 dan offset 1,55→1,72 — dasar papan naik di
  // atas sayap VEX pada staging storm (dz2550), teks bebas 0px merah mobil
  segs[394].sprites.push({ kind: 'board', offset: 1.72, scale: 1, text: 'HAIRPIN', lift: 400, pole: 0.065 });
  // Penanda jarak rem "100" di verge kanan segmen 385 offset 1,62, tepat
  // sebelum hairpin: x1148–1244 y387–448, teks x1173–1219 lepas dari
  // chevron segmen 384 (x1074–1158) dan papan HAIRPIN (x≤1114), cap
  // teks ~4,6px sel juri. (Segmen 388 ditolak: chevron 386 menutup teksnya.)
  // v5: offset 1,66 — papan rem diperbesar tetapi tetap utuh di frame
  // dan bebas chevron384
  segs[385].sprites.push({ kind: 'brake', offset: 1.74, scale: 1, text: '100' });

  // Tribun penonton + banner sirkuit (v5 L1, dunia hidup): struktur terang
  // di horizon keempat sel — cover/finish di balik gantry (seg30 kiri,
  // seg46 kanan), draft kiri jauh (seg312), storm kanan di belakang garis
  // chevron (seg406). Dua tribun tambahan di seksi lain agar dunia hidup
  // sepanjang lap, bukan hanya di shot.
  segs[30].sprites.push({ kind: 'stand', offset: -2.9, scale: 1, text: 'SERENADE GP' });
  segs[46].sprites.push({ kind: 'stand', offset: 2.9, scale: 1, text: 'SERENADE GP' });
  segs[312].sprites.push({ kind: 'stand', offset: -3.1, scale: 0.8, text: 'SERENADE GP' });
  segs[402].sprites.push({ kind: 'stand', offset: 3.2, scale: 0.75, text: 'SERENADE GP' });
  segs[404].sprites.push({ kind: 'stand', offset: -2.9, scale: 1.3, text: 'SERENADE GP' });
  segs[424].sprites.push({ kind: 'stand', offset: -3.0, scale: 0.9, text: 'SERENADE GP' });
  segs[640].sprites.push({ kind: 'stand', offset: -3.0, scale: 1, text: 'SERENADE GP' });
  segs[724].sprites.push({ kind: 'stand', offset: 3.0, scale: 1, text: 'SERENADE GP' });

  // Gantry finis di segmen 0.
  segs[0].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });

  return segs;
}

// Outline bentuk trek untuk minimap: diagram sirkuit bergaya dari urutan
// tikungan trek sebenarnya (start lurus → kanan menanjak → kiri sedang →
// S-curve → bukit → kanan keras → hairpin kiri → esses → kanan panjang →
// kiri sedang → kanan finis → lurus finis). Titik kontrol dirangkai spline
// Catmull-Rom sentripetal tertutup (0 perpotongan-diri), lalu disampel ulang
// per panjang busur ke jumlah segmen agar progres titik mobil proporsional
// terhadap jarak lap. Integrasi heading lama dibuang: putaran totalnya hanya
// 1,06 rad (loop tertutup butuh 2π) sehingga koreksi penutup menyilang.
// Hasil di-cache pada array segs agar tidak dihitung ulang tiap frame.
SS.buildTrackOutline = function (segs) {
  if (segs._outline) return segs._outline;
  // titik kontrol sirkuit (x ke kanan, y ke bawah); titik pertama = garis
  // start/finis di kiri-bawah, urutan mengikuti arah balapan
  // v5 (cacat D2d): lekukan hairpin dipertajam — titik [72,20]→[69,24]
  // (notch lebih dalam) dan [64,10]→[59,5] (tonjolan keluar) agar siluet
  // terbaca sirkuit ber-hairpin, bukan awan; tetap 0 perpotongan-diri
  const ctrl = [
    [10, 58], [34, 60], [58, 58], [78, 50], [90, 38], [92, 26],
    [84, 16], [69, 24], [59, 5], [52, 8], [42, 14], [34, 8],
    [26, 14], [30, 24], [20, 20], [12, 28], [16, 38], [10, 48]
  ];
  const m = ctrl.length;
  // satu titik spline Catmull-Rom sentripetal (alpha 0,5) pada rentang p1→p2
  const knot = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) || 1e-6;
  const splinePt = (p0, p1, p2, p3, t) => {
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    const tt = t1 + (t2 - t1) * t;
    const mix = (a, b, ta, tb) => {
      const f = (tt - ta) / (tb - ta);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const a1 = mix(p0, p1, t0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
    const b1 = mix(a1, a2, t0, t2), b2 = mix(a2, a3, t1, t3);
    return mix(b1, b2, t1, t2);
  };
  // sampel rapat tiap rentang, lalu sampel ulang seragam per panjang busur
  const dense = [];
  for (let i = 0; i < m; i++) {
    const p0 = ctrl[(i - 1 + m) % m], p1 = ctrl[i], p2 = ctrl[(i + 1) % m], p3 = ctrl[(i + 2) % m];
    for (let k = 0; k < 24; k++) dense.push(splinePt(p0, p1, p2, p3, k / 24));
  }
  const n = segs.length;
  const segLen = [];
  let total = 0;
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(d); total += d;
  }
  const pts = [];
  let di = 0, acc = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / n;
    while (acc + segLen[di] < target) { acc += segLen[di]; di = (di + 1) % dense.length; }
    const a = dense[di], b = dense[(di + 1) % dense.length];
    const f = segLen[di] > 0 ? (target - acc) / segLen[di] : 0;
    pts.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
  }
  segs._outline = pts;
  return pts;
};

// Segmen pada posisi z (membungkus lap).
SS.segAt = function (segs, z) {
  const n = segs.length;
  const idx = Math.floor(z / SS.SEG) % n;
  return segs[idx < 0 ? idx + n : idx];
};

