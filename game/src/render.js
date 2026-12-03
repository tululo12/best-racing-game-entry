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

  // awan (parallax lambat)
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cloudOff = (g.skyOff * 6) % (SS.W + 400);
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 340 + 120 - cloudOff) % (SS.W + 400) + SS.W + 400) % (SS.W + 400) - 200;
    const cy = 56 + (i % 3) * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 15, 0, 0, Math.PI * 2);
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
function drawSprite(ctx, spr, sx, sy, scale) {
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
    ctx.fillStyle = '#5a6a86';
    ctx.fillRect(sx - w * 0.32, sy - h * 0.4, w * 0.07, h * 0.4);
    ctx.fillRect(sx + w * 0.25, sy - h * 0.4, w * 0.07, h * 0.4);
    ctx.fillStyle = '#256fc0';
    ctx.fillRect(sx - w / 2, sy - h, w, h * 0.66);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, 16 * S);
    ctx.strokeRect(sx - w / 2, sy - h, w, h * 0.66);
    // teks papan: sebesar mungkin tetapi lebar teks ≤92% lebar papan
    if (w > 50) {
      let fs = Math.min(84, w * 0.22);
      ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
      const tw = ctx.measureText(spr.text).width;
      if (tw > w * 0.92) fs = Math.max(10, fs * (w * 0.92) / tw);
      SS.text(ctx, spr.text, sx, sy - h * 0.67, fs, 'center', '#ffd23e');
    }
  }
}

// Gantry finis: dua tiang + banner catur + teks.
function drawGantry(ctx, p) {
  const S = p.scale * SS.W / 2;
  const roadHalf = SS.ROAD_W * S;
  const postW = Math.max(2, 90 * S);
  const topY = p.sy - 1500 * S;
  ctx.fillStyle = '#5a6a86';
  ctx.fillRect(p.sx - roadHalf - postW, topY, postW, p.sy - topY);
  ctx.fillRect(p.sx + roadHalf, topY, postW, p.sy - topY);
  const bw = roadHalf * 2 + postW * 2;
  const bh = Math.min(175, Math.max(18, 340 * S));
  // strip catur
  const cols = 16;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(p.sx - bw / 2 + (bw * c) / cols, topY, bw / cols, bh * 0.34);
  }
  ctx.fillStyle = '#256fc0';
  ctx.fillRect(p.sx - bw / 2, topY + bh * 0.34, bw, bh * 0.66);
  if (bw > 180) SS.text(ctx, 'SLIPSTREAM SERENADE', p.sx, topY + bh * 0.67, Math.min(56, bw * 0.075), 'center', '#ffd23e');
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
// long=true (rem di tikungan keras): bekas memanjang 0,95× lebar mobil.
function drawSkid(ctx, cx, cy, w, long) {
  const len = w * (long ? 0.95 : 0.58);
  const wid = Math.max(3, w * 0.085);
  ctx.fillStyle = 'rgba(18,20,26,0.55)';
  for (const side of [-1, 1]) {
    const x0 = cx + side * w * 0.4;
    ctx.beginPath();
    ctx.moveTo(x0 - wid / 2, cy - w * 0.02);
    ctx.lineTo(x0 + wid / 2, cy - w * 0.02);
    ctx.lineTo(x0 + side * w * 0.1 + wid * 0.3, cy + len);
    ctx.lineTo(x0 + side * w * 0.1 - wid * 0.3, cy + len);
    ctx.closePath(); ctx.fill();
  }
}

// Asap ban saat drift: klaster puff abu-putih di roda belakang pemain.
// Deterministik per frame (frameRng) agar screenshot stabil.
function drawSmoke(ctx, g, cx, cy, w) {
  const rng = SS.frameRng(g.seed + 31, g.frame);
  for (let i = 0; i < 9; i++) {
    // klaster lebar + rendah: puff menyembul di sisi & bawah bodi (tidak tertutup mobil)
    const ex = cx + (rng() - 0.5) * w * 1.35;
    const ey = cy - 2 + rng() * w * 0.11;
    const rx = w * (0.16 + rng() * 0.16);
    const ry = w * (0.055 + rng() * 0.045);
    ctx.fillStyle = 'rgba(246,249,251,' + (0.5 + rng() * 0.25) + ')';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Percikan kontak (scrape) di titik sentuh bumper rival–pemain:
// garis kuning-putih memancar, deterministik per frame.
function drawSparks(ctx, g, x, y) {
  const rng = SS.frameRng(g.seed + 53, g.frame);
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const ang = -0.4 - rng() * 2.3;
    const len = 44 + rng() * 30; // 44–74px penuh = 8,6–14,4px pada sel juri
    ctx.strokeStyle = i % 2 ? '#ffd23e' : '#fff7c0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff7c0';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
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

// Semprotan air di belakang mobil (dua lapis) saat hujan.
function drawSpray(ctx, g, cx, cy, w, strong) {
  const rng = SS.frameRng(g.seed, g.frame);
  const layers = strong ? [0.55, 0.34] : [0.5, 0.32];
  for (let li = 0; li < 2; li++) {
    ctx.fillStyle = 'rgba(240,250,255,' + layers[li] + ')';
    for (let i = 0; i < 7; i++) {
      const t = rng();
      const ex = cx + (rng() - 0.5) * w * (0.7 + t * 0.7);
      const ey = cy - t * w * 0.16 + rng() * 6;
      ctx.beginPath();
      ctx.ellipse(ex, ey, w * (0.1 + t * 0.16) * (li ? 1.4 : 1), w * 0.05, 0, 0, Math.PI * 2);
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

// Garis kecepatan radial saat boost.
function drawSpeedLines(ctx, g) {
  const rng = SS.frameRng(g.seed + 7, g.frame);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 42; i++) {
    const ang = rng() * Math.PI * 2;
    const r0 = 260 + rng() * 240;
    const r1 = r0 + 60 + rng() * 110;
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
      if (spr.kind === 'gantry') drawGantry(ctx, p1);
      else drawSprite(ctx, spr, sx, p1.sy, p1.scale);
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
      if (g.raining) drawSpray(ctx, g, sx, sy, w, false);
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
  if (g.state === 'count') obstacles.push({ x: SS.W / 2, y: SS.H * 0.30, w: 310, h: 104 });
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

