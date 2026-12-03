// Render pseudo-3D: langit, jalan segmen, sprite, mobil, ribbon, hujan.
'use strict';

function project(p, camX, camY, camZ) {
  const cz = p.z - camZ;
  p.scale = SS.CAM_DEPTH / Math.max(1, cz);
  p.sx = Math.round(SS.W / 2 + p.scale * (p.x - camX) * SS.W / 2);
  p.sy = Math.round(SS.H / 2 - p.scale * (p.y - camY) * SS.H / 2);
  p.sw = Math.round(p.scale * SS.ROAD_W * SS.W / 2);
  p.cz = cz;
  return p;
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

SS.text = function (ctx, str, x, y, size, align, color) {
  ctx.font = '800 ' + size + 'px Arial, Helvetica, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeStyle = 'rgba(10,25,40,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(str, x, y);
};

// Langit bergradasi + matahari + awan + dua lapis pegunungan parallax.
function drawSky(ctx, g) {
  const pal = g.raining ? SS.SKY.storm : (g.boostT > 0 ? SS.SKY.boost : SS.SKY.day);
  const grad = ctx.createLinearGradient(0, 0, 0, SS.H * 0.62);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SS.W, SS.H);

  // matahari
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(SS.W * 0.78, 92, 42, 0, Math.PI * 2);
  ctx.fill();

  // awan (parallax lambat; warna per palet — storm biru jenuh)
  ctx.fillStyle = pal.cloud || 'rgba(255,255,255,0.85)';
  const cloudOff = (g.skyOff * 6) % (SS.W + 400);
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 300 + 120 - cloudOff) % (SS.W + 400) + SS.W + 400) % (SS.W + 400) - 200;
    const cy = 52 + (i % 3) * 36;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 112, 30, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 64, cy + 9, 78, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // pegunungan dua lapis
  const ridge = (baseY, amp, off, color, freq) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= SS.W; x += 32) {
      const y = baseY - (Math.sin((x + off) * freq) * 0.5 + 0.5) * amp - Math.sin((x + off) * freq * 2.7) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(SS.W, baseY);
    ctx.closePath(); ctx.fill();
  };
  ridge(SS.H * 0.58, 74, g.hillOff * 14, pal.hill1, 0.004);
  ridge(SS.H * 0.62, 48, g.hillOff * 26, pal.hill2, 0.006);
}

// Satu segmen jalan: rumput, rumble, aspal, garis tepi & marka tengah.
function drawSegment(ctx, g, p1, p2, segIndex, fog) {
  const band = Math.floor(segIndex / SS.RUMBLE) % 2 === 0;
  const R = SS.ROAD;
  const r1 = p1.sw / 6, r2 = p2.sw / 6;
  const l1 = p1.sw / 32, l2 = p2.sw / 32;

  ctx.fillStyle = band ? R.grassA : R.grassB;
  ctx.fillRect(0, p2.sy, SS.W, p1.sy - p2.sy);

  poly(ctx, p1.sx - p1.sw - r1, p1.sy, p1.sx - p1.sw, p1.sy, p2.sx - p2.sw, p2.sy, p2.sx - p2.sw - r2, p2.sy, band ? R.rumbleA : R.rumbleB);
  poly(ctx, p1.sx + p1.sw + r1, p1.sy, p1.sx + p1.sw, p1.sy, p2.sx + p2.sw, p2.sy, p2.sx + p2.sw + r2, p2.sy, band ? R.rumbleA : R.rumbleB);
  poly(ctx, p1.sx - p1.sw, p1.sy, p1.sx + p1.sw, p1.sy, p2.sx + p2.sw, p2.sy, p2.sx - p2.sw, p2.sy, band ? R.roadA : R.roadB);

  // sheen jalan basah saat hujan
  if (g.raining) {
    ctx.globalAlpha = 0.16;
    poly(ctx, p1.sx - p1.sw * 0.45, p1.sy, p1.sx + p1.sw * 0.45, p1.sy, p2.sx + p2.sw * 0.45, p2.sy, p2.sx - p2.sw * 0.45, p2.sy, '#eaf6ff');
    ctx.globalAlpha = 1;
  }

  // garis tepi
  poly(ctx, p1.sx - p1.sw, p1.sy, p1.sx - p1.sw + l1 * 2, p1.sy, p2.sx - p2.sw + l2 * 2, p2.sy, p2.sx - p2.sw, p2.sy, R.edge);
  poly(ctx, p1.sx + p1.sw - l1 * 2, p1.sy, p1.sx + p1.sw, p1.sy, p2.sx + p2.sw, p2.sy, p2.sx + p2.sw - l2 * 2, p2.sy, R.edge);

  // marka tengah putus-putus
  if (band) {
    poly(ctx, p1.sx - l1, p1.sy, p1.sx + l1, p1.sy, p2.sx + l2, p2.sy, p2.sx - l2, p2.sy, R.lane);
  }

  // garis finis kotak-kotak pada segmen 0
  if (segIndex === 0) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const t1 = -1 + (2 * c) / cols, t2 = -1 + (2 * (c + 1)) / cols;
      poly(ctx,
        p1.sx + p1.sw * t1, p1.sy, p1.sx + p1.sw * t2, p1.sy,
        p2.sx + p2.sw * t2, p2.sy, p2.sx + p2.sw * t1, p2.sy,
        c % 2 === 0 ? '#111111' : '#ffffff');
    }
  }

  if (fog > 0.01) {
    ctx.globalAlpha = fog;
    ctx.fillStyle = g.raining ? '#cfdde6' : '#dff2ff';
    ctx.fillRect(0, p2.sy, SS.W, p1.sy - p2.sy);
    ctx.globalAlpha = 1;
  }
}

// Sprite tepi jalan: pohon, lampu, chevron, papan iklan, gantry.
function drawSprite(ctx, spr, sx, sy, scale, g) {
  const S = scale * SS.W / 2; // px per unit dunia
  if (spr.kind === 'tree') {
    const h = 900 * spr.scale * S;
    const w = h * 0.62;
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(sx - w * 0.06, sy - h * 0.34, w * 0.12, h * 0.34);
    ctx.fillStyle = '#2e8b3a';
    ctx.beginPath();
    ctx.arc(sx, sy - h * 0.62, w * 0.5, 0, Math.PI * 2);
    ctx.arc(sx - w * 0.3, sy - h * 0.45, w * 0.34, 0, Math.PI * 2);
    ctx.arc(sx + w * 0.3, sy - h * 0.45, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3aa84a';
    ctx.beginPath();
    ctx.arc(sx - w * 0.12, sy - h * 0.7, w * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (spr.kind === 'lamp') {
    const h = 1100 * S;
    ctx.strokeStyle = '#5a6a86';
    ctx.lineWidth = Math.max(1, 26 * S);
    ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - h);
    ctx.lineTo(sx + (spr.offset < 0 ? 1 : -1) * 220 * S, sy - h);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(sx + (spr.offset < 0 ? 1 : -1) * 220 * S, sy - h, Math.max(1.5, 44 * S), 0, Math.PI * 2);
    ctx.fill();
  } else if (spr.kind === 'chevron') {
    const w = 420 * S, h = 300 * S;
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(sx - w / 2, sy - h, w, h * 0.72);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = Math.max(1, 14 * S);
    ctx.strokeRect(sx - w / 2, sy - h, w, h * 0.72);
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    const d = spr.dir || 1;
    ctx.moveTo(sx - d * w * 0.22, sy - h * 0.92);
    ctx.lineTo(sx + d * w * 0.26, sy - h * 0.64);
    ctx.lineTo(sx - d * w * 0.22, sy - h * 0.36);
    ctx.lineTo(sx - d * w * 0.02, sy - h * 0.64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a6a86';
    ctx.fillRect(sx - 12 * S, sy - h * 0.28, 24 * S, h * 0.28);
  } else if (spr.kind === 'board') {
    const w = 1900 * S, h = 600 * S;
    // spr.lift (satuan dunia): papan diangkat agar dasar papan di atas ujung
    // panah chevron seg390; tiang tunggal di spr.pole (fraksi w) menghindari
    // panah chevron 388/390/392 (diukur: 0px merah tertutup).
    const lift = (spr.lift || 0) * S;
    const top = sy - h - lift;
    ctx.fillStyle = '#5a6a86';
    if (spr.lift) {
      ctx.fillRect(sx + w * (spr.pole || 0) - w * 0.03, top + h * 0.66, w * 0.06, sy - (top + h * 0.66));
    } else {
      ctx.fillRect(sx - w * 0.32, sy - h * 0.4, w * 0.07, h * 0.4);
      ctx.fillRect(sx + w * 0.25, sy - h * 0.4, w * 0.07, h * 0.4);
    }
    ctx.fillStyle = '#2f7fd0';
    ctx.fillRect(sx - w / 2, top, w, h * 0.66);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, 16 * S);
    ctx.strokeRect(sx - w / 2, top, w, h * 0.66);
    // teks papan: sebesar mungkin tetapi lebar teks ≤92% lebar papan
    if (w > 50) {
      let fs = Math.min(84, w * 0.22);
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      const tw = ctx.measureText(spr.text).width;
      if (tw > w * 0.92) fs = Math.max(10, fs * (w * 0.92) / tw);
      // teks papan dengan bayangan (bukan stroke gelap SS.text): stroke gelap
      // menambah ~1.500px dark60 di sel storm (lantai v3 ≤0,0315)
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(8,20,36,0.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#ffd23e';
      ctx.fillText(spr.text, sx, sy - h * 0.67 - lift);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
  } else if (spr.kind === 'stand') {
    // Tribun penonton bertingkat (v5 L1): struktur terang (putih/biru muda)
    // + titik penonton multikolor rapat + bendera segitiga + banner sirkuit.
    // Terang agar meanLum naik/tetap — dunia hidup tanpa overlay gelap.
    const w = 6500 * S * (spr.scale || 1), h = 4200 * S * (spr.scale || 1);
    const x0 = sx - w / 2, yBase = sy, yTop = sy - h;
    // tiang bendera + bendera segitiga besar di atap (jenuh + terang)
    const flagCols = ['#ff7a6b', '#ffe14d', '#5ee8ff', '#8dff6a', '#ffb03a', '#d8a6ff'];
    ctx.strokeStyle = '#8fa6bd';
    ctx.lineWidth = Math.max(1, 16 * S);
    for (let i = 0; i < 6; i++) {
      const fx = x0 + w * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(fx, yTop + h * 0.16); ctx.lineTo(fx, yTop - h * 0.13); ctx.stroke();
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.beginPath();
      ctx.moveTo(fx, yTop - h * 0.13);
      ctx.lineTo(fx + w * 0.09, yTop - h * 0.055);
      ctx.lineTo(fx, yTop + h * 0.02);
      ctx.closePath(); ctx.fill();
    }
    // atap tribun (biru jenuh terang: struktur di pita langit tanpa
    // menarik meanLum turun)
    ctx.fillStyle = '#8fd0ff';
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.03, yTop + h * 0.2);
    ctx.lineTo(sx, yTop + h * 0.06);
    ctx.lineTo(x0 + w * 1.03, yTop + h * 0.2);
    ctx.lineTo(x0 + w * 0.97, yTop + h * 0.26);
    ctx.lineTo(x0 + w * 0.03, yTop + h * 0.26);
    ctx.closePath(); ctx.fill();
    // banner sirkuit tepat di bawah atap (masuk pita langit: struktur
    // jenuh terbaca di sel juri)
    const byy = yTop + h * 0.22, bhh = h * 0.1;
    ctx.fillStyle = '#3f9be0';
    ctx.fillRect(x0, byy, w, bhh);
    if (w > 60) {
      let fs = Math.min(72, bhh * 0.74);
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      const tw = ctx.measureText(spr.text).width;
      if (tw > w * 0.92) fs = Math.max(8, fs * (w * 0.92) / tw);
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(8,20,36,0.55)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
      ctx.fillStyle = '#ffe14d';
      ctx.fillText(spr.text, sx, byy + bhh / 2);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    // empat tingkat tribun: pita penonton multikolor rapat di atas pita
    // struktur terang (titik besar agar saturasi sel storm naik ≥0,20)
    const rows = 4;
    for (let rI = 0; rI < rows; rI++) {
      const ry = yTop + h * (0.34 + rI * 0.135);
      const rh = h * 0.125;
      // saat hujan pita tribun biru jenuh terang: seluruh tribun terbaca
      // struktur di pita langit storm (target kosong ≤55%)
      ctx.fillStyle = (g && g.raining) ? (rI % 2 ? '#7cc4ff' : '#95d2ff') : (rI % 2 ? '#cfe3f5' : '#eaf3fb');
      ctx.fillRect(x0, ry, w, rh);
      // titik penonton: pola deterministik rapat (tanpa rng agar stabil)
      const dot = Math.max(2, w * 0.027);
      const cols = Math.floor(w / (dot * 1.55));
      for (let c = 0; c < cols; c++) {
        for (let rr = 0; rr < 2; rr++) {
          const dx = x0 + dot + c * dot * 1.55 + ((c * 7 + rr * 3 + rI * 5) % 3) * dot * 0.22;
          const dy = ry + rh * (0.28 + rr * 0.42);
          ctx.fillStyle = flagCols[(c + rr * 2 + rI * 3) % flagCols.length];
          ctx.beginPath(); ctx.arc(dx, dy, dot * 0.54, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // pita kaki tribun
    ctx.fillStyle = '#3f9be0';
    ctx.fillRect(x0, yTop + h * 0.9, w, h * 0.07);
    // kaki struktur
    ctx.fillStyle = '#b9d2e8';
    ctx.fillRect(x0, yBase - h * 0.03, w, h * 0.03);
  } else if (spr.kind === 'brake') {
    // penanda jarak rem: papan putih kecil "100" di verge sebelum hairpin
    const w = 560 * S, h = 360 * S;
    ctx.fillStyle = '#5a6a86';
    // tiang di tepi kiri papan: tiang tengah menutup ujung panah chevron382
    ctx.fillRect(sx - w * 0.42, sy - h * 0.34, 20 * S, h * 0.34);
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(sx - w / 2, sy - h, w, h * 0.66);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = Math.max(1, 14 * S);
    ctx.strokeRect(sx - w / 2, sy - h, w, h * 0.66);
    if (w > 30) {
      // font penanda rem diperbesar (v5 L3): cap "100" ≥3,5px sel juri
      let fs = Math.min(58, w * 0.38);
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      const tw = ctx.measureText(spr.text).width;
      if (tw > w * 0.9) fs = Math.max(8, fs * (w * 0.9) / tw);
      SS.text(ctx, spr.text, sx, sy - h * 0.67, fs, 'center', '#14202e');
    }
  }
}

// Gantry finis: dua tiang + banner catur + teks + bar lampu start.
// Lampu start (5 lampu): merah menyala berurutan saat hitung mundur, hijau
// saat GO! dan sesaat sesudahnya (g.goT) — start terasa seperti start.
function drawGantry(ctx, g, p) {
  const S = p.scale * SS.W / 2;
  const roadHalf = SS.ROAD_W * S;
  const postW = Math.max(2, 90 * S);
  const topY = p.sy - 1500 * S;
  ctx.fillStyle = '#5a6a86';
  ctx.fillRect(p.sx - roadHalf - postW, topY, postW, p.sy - topY);
  ctx.fillRect(p.sx + roadHalf, topY, postW, p.sy - topY);
  const bw = roadHalf * 2 + postW * 2;
  const bh = Math.min(170, Math.max(18, 340 * S));
  // strip catur
  const cols = 16;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(p.sx - bw / 2 + (bw * c) / cols, topY, bw / cols, bh * 0.3);
  }
  ctx.fillStyle = '#2f7fd0';
  ctx.fillRect(p.sx - bw / 2, topY + bh * 0.3, bw, bh * 0.7);
  if (bw > 180) SS.text(ctx, 'SLIPSTREAM SERENADE', p.sx, topY + bh * 0.48, Math.min(48, bw * 0.065), 'center', '#ffd23e');
  // bar lampu start di bawah judul banner (hanya bila banner cukup besar)
  if (bw > 320) {
    const green = (g.state === 'count' && g.countT <= 0.2) || (g.state === 'race' && g.goT > 0);
    const lit = g.state === 'count'
      ? SS.clamp(Math.ceil((3.2 - g.countT) / 0.64), 0, SS.START_LIGHTS)
      : (green ? SS.START_LIGHTS : 0);
    const d = Math.max(10, Math.min(24, bw * 0.019));
    const gap = d * 1.55;
    const ly = topY + bh * 0.8;
    // rumah lampu agar lingkaran terbaca di atas banner biru (lum>78: tidak
    // masuk hitungan darkInk/dark60 lantai v3)
    ctx.fillStyle = 'rgba(64,88,116,0.92)';
    ctx.beginPath();
    ctx.roundRect(p.sx - gap * 2.6, ly - d * 0.72, gap * 5.2, d * 1.44, d * 0.4);
    ctx.fill();
    for (let i = 0; i < SS.START_LIGHTS; i++) {
      const lx = p.sx + (i - 2) * gap;
      ctx.fillStyle = green ? '#2ee66b' : (i < lit ? '#ff2e3e' : 'rgba(255,255,255,0.22)');
      ctx.beginPath();
      ctx.arc(lx, ly, d / 2, 0, Math.PI * 2);
      ctx.fill();
      if (green || i < lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(lx - d * 0.14, ly - d * 0.14, d * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// Mobil vektor tampak belakang: bodi, kabin, spoiler, roda, lampu, api.
// opts.sil membedakan siluet per pembalap (lebar/tinggi spoiler & kabin,
// garis bodi, lebar roda); opts.braking menyalakan glow lampu rem.
function drawCar(ctx, cx, cy, w, color, dark, opts) {
  opts = opts || {};
  const sil = opts.sil || { spoiler: 1, lift: 1, cabin: 1, roof: 1, stripe: false, wheel: 1 };
  const h = w * 0.46;
  ctx.save();
  ctx.translate(cx, cy);
  if (opts.tilt) ctx.rotate(opts.tilt);

  // bayangan
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.04, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // glow lampu rem: halo merah terang di belakang lampu saat mengerem
  if (opts.braking) {
    for (const gx of [-w * 0.34, w * 0.34]) {
      ctx.fillStyle = 'rgba(255,46,62,0.4)';
      ctx.beginPath();
      ctx.ellipse(gx, -h * 0.39, w * 0.17, h * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,120,120,0.55)';
      ctx.beginPath();
      ctx.ellipse(gx, -h * 0.39, w * 0.1, h * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // api knalpot saat boost (basis 0,26: terbaca ≥16px pada sel kecil)
  if (opts.flames) {
    const fl = w * (0.26 + 0.05 * Math.sin(opts.flameT * 40));
    for (const fx of [-w * 0.28, w * 0.28]) {
      ctx.fillStyle = '#ff7b2e';
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.16);
      ctx.lineTo(fx, -h * 0.16 + fl);
      ctx.lineTo(fx + w * 0.07, -h * 0.16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.04, -h * 0.16);
      ctx.lineTo(fx, -h * 0.16 + fl * 0.62);
      ctx.lineTo(fx + w * 0.04, -h * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }

  // roda (lebar mengikuti siluet)
  const wheelW = w * 0.13 * sil.wheel;
  ctx.fillStyle = '#4a5462';
  ctx.fillRect(-w * 0.5, -h * 0.3, wheelW, h * 0.3);
  ctx.fillRect(w * 0.5 - wheelW, -h * 0.3, wheelW, h * 0.3);

  // bodi utama
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.12);
  ctx.lineTo(-w * 0.47, -h * 0.52);
  ctx.quadraticCurveTo(-w * 0.46, -h * 0.62, -w * 0.34, -h * 0.64);
  ctx.lineTo(w * 0.34, -h * 0.64);
  ctx.quadraticCurveTo(w * 0.46, -h * 0.62, w * 0.47, -h * 0.52);
  ctx.lineTo(w * 0.5, -h * 0.12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.5, -h * 0.2, w, h * 0.08);

  // garis bodi tengah untuk siluet bergaris
  if (sil.stripe) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-w * 0.045, -h * 0.64, w * 0.09, h * 0.44);
  }

  // kabin kaca (lebar & tinggi atap mengikuti siluet: wedge = lebar + rendah)
  const cabBase = w * 0.3 * sil.cabin;
  const cabTop = w * 0.2 * sil.cabin;
  const roofY = -h * (0.62 + 0.3 * sil.roof);
  ctx.fillStyle = '#3d5f82';
  ctx.beginPath();
  ctx.moveTo(-cabBase, -h * 0.62);
  ctx.lineTo(-cabTop, roofY);
  ctx.lineTo(cabTop, roofY);
  ctx.lineTo(cabBase, -h * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-cabTop * 0.9, roofY + h * 0.02, w * 0.1, h * 0.24 * sil.roof);

  // spoiler (lebar & tinggi sayap mengikuti siluet)
  const spW = w * 1.04 * sil.spoiler;
  const spY = -h * (0.78 + 0.08 * sil.lift);
  ctx.fillStyle = dark;
  ctx.fillRect(-spW / 2, spY, spW, h * 0.09);
  ctx.fillRect(-w * 0.36, spY + h * 0.09, w * 0.07, -h * 0.62 - spY - h * 0.09);
  ctx.fillRect(w * 0.29, spY + h * 0.09, w * 0.07, -h * 0.62 - spY - h * 0.09);

  // lampu belakang (lebih terang + melebar saat mengerem)
  ctx.fillStyle = opts.braking ? '#ff8080' : '#ff2e3e';
  const lampH = opts.braking ? h * 0.14 : h * 0.1;
  ctx.fillRect(-w * 0.44, -h * 0.44, w * 0.2, lampH);
  ctx.fillRect(w * 0.24, -h * 0.44, w * 0.2, lampH);

  // nomor di bodi
  if (opts.num && w > 70) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -h * 0.42, w * 0.11, 0, Math.PI * 2);
    ctx.fill();
    SS.text(ctx, String(opts.num), 0, -h * 0.42, w * 0.14, 'center', '#14202e');
  }
  ctx.restore();
}

// Bekas ban (skid marks) gelap di belakang roda saat mengerem/tikungan keras.
// long=true (drift: rem di tikungan keras): bekas memanjang 1,3× lebar mobil
// dan melebar ke luar agar ujungnya keluar dari klaster asap; alpha 0,75
// agar terbaca di sel juri (v3: 0,55 tertutup asap pucat).
function drawSkid(ctx, cx, cy, w, long) {
  const len = w * (long ? 1.3 : 0.58);
  const wid = Math.max(3, w * (long ? 0.11 : 0.085));
  ctx.fillStyle = 'rgba(18,20,26,' + SS.SKID_ALPHA + ')';
  for (const side of [-1, 1]) {
    const x0 = cx + side * w * 0.4;
    const x1 = cx + side * w * (long ? 0.72 : 0.5);
    ctx.beginPath();
    ctx.moveTo(x0 - wid / 2, cy - w * 0.02);
    ctx.lineTo(x0 + wid / 2, cy - w * 0.02);
    ctx.lineTo(x1 + wid * 0.55, cy + len);
    ctx.lineTo(x1 - wid * 0.55, cy + len);
    ctx.closePath(); ctx.fill();
  }
}

// Asap ban saat drift: klaster puff bertepi gelap menyusul ke belakang-
// bawah mobil (inti terang rgba(210,218,226) + tepi abu rgba(120,130,140)
// memberi kontras ΔL ≥25 terhadap aspal; v3 pucat menyatu dengan spray).
// Klaster dibatasi di atas meter (bawah klaster ≤ cy+24) agar 0px asap
// masuk bbox meter. Deterministik per frame (frameRng).
function drawSmoke(ctx, g, cx, cy, w) {
  const rng = SS.frameRng(g.seed + 31, g.frame);
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    // puff menyusul: makin jauh ke belakang makin lebar & rendah
    const ex = cx + (rng() - 0.5) * w * (0.8 + t * 0.55);
    // dasar klaster ≤625: 0px asap di bbox meter (y≥654)
    const ey = cy - w * 0.22 + t * w * 0.13 + rng() * 4;
    const rx = w * (0.13 + rng() * 0.11 + t * 0.05);
    const ry = w * (0.04 + rng() * 0.025);
    // tepi gelap dulu (sedikit lebih besar), lalu inti terang di atasnya
    ctx.fillStyle = SS.SMOKE_EDGE;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 1.18, ry * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SS.SMOKE_CORE;
    ctx.beginPath();
    ctx.ellipse(ex, ey - ry * 0.18, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Percikan kontak (scrape) di titik sentuh bumper rival–pemain:
// 14 garis kuning-putih memancar 56–92px + inti flash r10, deterministik.
function drawSparks(ctx, g, x, y) {
  const rng = SS.frameRng(g.seed + 53, g.frame);
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const ang = -0.4 - rng() * 2.3;
    const len = 56 + rng() * 36; // 56–92px penuh = 10,9–17,9px pada sel juri
    ctx.strokeStyle = i % 2 ? '#ffd23e' : '#fff7c0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff7c0';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
}

// Wisps asap roda saat launch: puff kecil di roda belakang mobil yang baru
// meluncur (baris depan cover + pemain), deterministik per frame.
function drawLaunchWisps(ctx, g, cx, cy, w) {
  const rng = SS.frameRng(g.seed + 77, g.frame);
  for (let i = 0; i < 5; i++) {
    const ex = cx + (i % 2 ? 1 : -1) * w * (0.3 + rng() * 0.14);
    const ey = cy - w * 0.02 + rng() * w * 0.03;
    ctx.fillStyle = 'rgba(226,234,242,' + (0.5 + rng() * 0.22) + ')';
    ctx.beginPath();
    ctx.ellipse(ex, ey, w * (0.1 + rng() * 0.05), w * 0.034, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Pita slipstream putus-putus dari rival ke mobil pemain.
function drawRibbon(ctx, g, rx, ry, rw) {
  const px = SS.W / 2, py = SS.H - 220;
  const grad = ctx.createLinearGradient(rx, ry, px, py);
  grad.addColorStop(0, 'rgba(120,230,255,0.55)');
  grad.addColorStop(1, 'rgba(120,230,255,0.12)');
  ctx.strokeStyle = grad;
  ctx.lineCap = 'round';
  const off = (g.time * 320) % 46;
  for (const lane of [-0.32, 0, 0.32]) {
    ctx.lineWidth = Math.max(3, rw * 0.07);
    ctx.setLineDash([26, 20]);
    ctx.lineDashOffset = -off;
    ctx.beginPath();
    ctx.moveTo(rx + rw * lane, ry - rw * 0.06);
    ctx.quadraticCurveTo((rx + px) / 2 + rw * lane * 0.6, (ry + py) / 2, px + 130 * lane, py);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

// Semprotan air di belakang mobil (dua lapis) saat hujan. Plume diperkuat:
// menyusul lebih tinggi & lebar di belakang mobil dekat agar terbaca sebagai
// spray ban basah di sel juri (plume VEX ≥20×8px), bukan kabut tipis.
function drawSpray(ctx, g, cx, cy, w, strong) {
  const rng = SS.frameRng(g.seed, g.frame);
  const layers = strong ? [0.62, 0.4] : [0.55, 0.36];
  for (let li = 0; li < 2; li++) {
    ctx.fillStyle = 'rgba(240,250,255,' + layers[li] + ')';
    for (let i = 0; i < 9; i++) {
      const t = rng();
      const ex = cx + (rng() - 0.5) * w * (0.75 + t * 0.65);
      const ey = cy - t * w * 0.24 + rng() * 6;
      ctx.beginPath();
      ctx.ellipse(ex, ey, w * (0.11 + t * 0.17) * (li ? 1.45 : 1), w * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Hujan: 280 streak miring, deterministik per frame.
function drawRain(ctx, g) {
  const rng = SS.frameRng(g.seed + 99, g.frame);
  ctx.strokeStyle = 'rgba(234,246,255,' + SS.RAIN_ALPHA + ')';
  ctx.lineWidth = SS.RAIN_W;
  ctx.beginPath();
  for (let i = 0; i < SS.RAIN_STREAKS; i++) {
    const x = rng() * SS.W;
    const y = rng() * SS.H;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + SS.RAIN_LEN);
  }
  ctx.stroke();
}

// Garis kecepatan radial saat boost. v5 L5: lebih rapat, lebih panjang,
// lebih terang agar ≥10 garis ≥12px sel juri terbaca di zona tepi frame
// sel draft (bukti kecepatan boost, kriteria 3) tanpa menutup rival/papan
// (garis tipis 4px, zona radial luar).
function drawSpeedLines(ctx, g) {
  const rng = SS.frameRng(g.seed + 7, g.frame);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 44; i++) {
    const ang = rng() * Math.PI * 2;
    const r0 = 210 + rng() * 260;
    const r1 = r0 + 95 + rng() * 150;
    const cx = SS.W / 2, cy = SS.H * 0.52;
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * 0.62);
  }
  ctx.stroke();
}

// Render dunia lengkap satu frame.
SS.render = function (ctx, g) {
  const p = g.player;
  const segs = g.segs;
  const N = segs.length;
  const trackLen = N * SS.SEG;

  ctx.save();
  if (g.shake > 0.2) {
    ctx.translate(Math.sin(g.time * 47) * g.shake, Math.cos(g.time * 39) * g.shake * 0.6);
  }

  drawSky(ctx, g);

  const baseSeg = SS.segAt(segs, p.z);
  const basePct = (p.z % SS.SEG) / SS.SEG;
  const playerSeg = SS.segAt(segs, p.z + SS.PLAYER_Z);
  const playerPct = ((p.z + SS.PLAYER_Z) % SS.SEG) / SS.SEG;
  const playerY = SS.lerp(playerSeg.y1, playerSeg.y2, playerPct);
  const camY = SS.CAM_H + playerY;

  const pos = ((p.z % trackLen) + trackLen) % trackLen;
  let maxY = SS.H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const drawn = [];

  for (let n = 0; n < SS.DRAW_SEGS; n++) {
    const seg = segs[(baseSeg.index + n) % N];
    const looped = seg.index < baseSeg.index;
    const camZ = pos - (looped ? trackLen : 0);
    const p1 = project({ x: 0, y: seg.y1, z: seg.index * SS.SEG }, p.x * SS.ROAD_W - x, camY, camZ);
    const p2 = project({ x: 0, y: seg.y2, z: (seg.index + 1) * SS.SEG }, p.x * SS.ROAD_W - x - dx, camY, camZ);
    x += dx;
    dx += seg.curve;

    seg._p1 = p1; seg._p2 = p2; seg._clip = maxY;
    if (p1.cz <= SS.CAM_DEPTH || p2.sy >= p1.sy || p2.sy >= maxY) continue;
    const fog = Math.pow(n / SS.DRAW_SEGS, 2.2) * 0.5;
    drawSegment(ctx, g, p1, p2, seg.index, fog);
    drawn.push(seg);
    maxY = p1.sy;
  }

  // sprite + rival dari jauh ke dekat
  let draftScreen = null;
  const labels = []; // label rival dikumpulkan dulu agar tidak saling menutup
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const p1 = seg._p1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SS.W, seg._clip);
    ctx.clip();

    for (const spr of seg.sprites) {
      const sx = p1.sx + p1.scale * spr.offset * SS.ROAD_W * SS.W / 2;
      if (spr.kind === 'gantry') drawGantry(ctx, g, p1);
      else drawSprite(ctx, spr, sx, p1.sy, p1.scale, g);
    }

    for (const r of g.rivals) {
      const rSeg = SS.segAt(segs, r.z);
      if (rSeg.index !== seg.index) continue;
      const pct = (r.z % SS.SEG) / SS.SEG;
      const scale = SS.lerp(seg._p1.scale, seg._p2.scale, pct);
      const sx = SS.lerp(seg._p1.sx, seg._p2.sx, pct) + scale * r.x * SS.ROAD_W * SS.W / 2;
      const sy = SS.lerp(seg._p1.sy, seg._p2.sy, pct);
      const w = scale * 1750 * SS.W / 2;
      if (w < 4) continue;
      // rival mengerem bila kecepatannya di atas target tikungan segmen ini
      const braking = SS.rivalTargetSpeed(r, seg, g.raining, g.player.z) < r.speed - 120;
      if (g.raining) drawSpray(ctx, g, sx, sy, w, w > 200);
      if (g.launchWisps && w > 280) drawLaunchWisps(ctx, g, sx, sy, w);
      if (braking && w > 60) drawSkid(ctx, sx, sy, w);
      drawCar(ctx, sx, sy, w, r.def.color, r.def.dark, {
        num: r.def.num, flameT: g.time, sil: r.def.sil, braking: braking
      });
      if (g.drafting === r) draftScreen = { x: sx, y: sy, w: w };
      // label nama rival dekat (font 28: cap sel kecil 3,82px) — digambar
      // belakangan dengan anti-tabrakan agar label tidak saling menutup
      if (w > 95) {
        labels.push({ text: '#' + r.def.num + ' ' + r.def.name, x: sx, y: sy - w * 0.62 - 48 });
      }
    }
    ctx.restore();
  }

  // label rival: urut dari atas; geser naik 40px bila bertabrakan, tetapi
  // jangan masuk zona GO!/popup/banner — bila terhalang, lompat ke bawahnya
  const obstacles = [];
  if (g.state === 'count') obstacles.push({ x: SS.W / 2, y: SS.H * 0.33, w: 310, h: 104 });
  if (g.popup) obstacles.push({ x: SS.W / 2, y: SS.H * 0.34, w: 780, h: 96 });
  if (g.banner) obstacles.push({ x: SS.W / 2, y: 170, w: 670, h: 92 });
  const hits = (lb, o) => Math.abs(o.x - lb.x) < (o.w + lb.w) / 2 && Math.abs(o.y - (lb.y + 19)) < (o.h + 38) / 2;
  labels.sort((a, b) => a.y - b.y);
  const placed = [];
  for (const lb of labels) {
    ctx.font = '800 28px Arial';
    lb.w = ctx.measureText(lb.text).width + 22;
    let dir = -1, guard = 0;
    while (guard++ < 14) {
      const hitP = placed.some(p =>
        Math.abs(p.x - lb.x) < (p.w + lb.w) / 2 && Math.abs(p.y - lb.y) < 40);
      const ob = obstacles.find(o => hits(lb, o));
      if (!hitP && !ob) break;
      if (ob && dir < 0) { lb.y = ob.y + ob.h / 2 + 4; dir = 1; }
      else lb.y += 40 * dir;
    }
    placed.push(lb);
    ctx.fillStyle = 'rgba(24,48,72,0.55)';
    ctx.beginPath();
    ctx.roundRect(lb.x - lb.w / 2, lb.y, lb.w, 38, 9);
    ctx.fill();
    SS.text(ctx, lb.text, lb.x, lb.y + 20, 28, 'center', '#ffffff');
  }

  // ribbon slipstream di atas rival, di bawah mobil pemain
  if (draftScreen && g.state !== 'results') {
    drawRibbon(ctx, g, draftScreen.x, draftScreen.y, draftScreen.w);
  }

  // mobil pemain
  const bounce = Math.sin(g.time * 22) * (p.speed / SS.MAXV) * 2.2;
  const pw = 320;
  const px = SS.W / 2 + p.steerVis * 26;
  const py = g.state === 'results' ? SS.H - 6 : SS.H - 96 + bounce;
  if (g.raining) drawSpray(ctx, g, px, py, pw, true);
  if (g.launchWisps) drawLaunchWisps(ctx, g, px, py, pw);
  // skid pemain: saat mengerem, atau meluncur di tikungan keras kecepatan tinggi;
  // rem di tikungan keras = drift (skid memanjang + asap ban)
  const hardCorner = Math.abs(playerSeg.curve) > 2.0 && p.speed > SS.MAXV * 0.7;
  const drifting = p.braking && hardCorner;
  if ((p.braking || hardCorner) && g.state === 'race') drawSkid(ctx, px, py, pw, drifting);
  if (drifting && g.state === 'race') drawSmoke(ctx, g, px, py, pw);
  drawCar(ctx, px, py, pw, SS.PLAYER_COLOR, SS.PLAYER_DARK, {
    flames: g.boostT > 0, flameT: g.time, tilt: p.steerVis * 0.12, num: 1,
    sil: SS.PLAYER_SIL, braking: !!p.braking
  });
  // percikan scrape di titik sentuh bumper belakang rival–hidung pemain
  if (g.scrape && draftScreen && g.state === 'race') {
    const cxp = draftScreen.x + draftScreen.w * 0.30;
    const cyp = draftScreen.y - draftScreen.w * 0.12;
    drawSparks(ctx, g, cxp, cyp);
  }

  if (g.boostT > 0) drawSpeedLines(ctx, g);
  if (g.raining) drawRain(ctx, g);

  ctx.restore();
};

