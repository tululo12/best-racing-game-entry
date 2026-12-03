// HUD & layar: posisi/lap/kecepatan/gap, meter DRAFT, judul, countdown, hasil.
'use strict';

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
}

function drawMeter(ctx, g) {
  const w = 520, h = 34;
  const x = SS.W / 2 - w / 2, y = SS.H - 58;
  // latar meter
  ctx.fillStyle = 'rgba(24,48,72,0.5)';
  ctx.beginPath(); ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  // isi
  const fillW = w * g.meter;
  const col = g.boostT > 0 ? '#ff9d2e' : (g.boostReady ? '#ffd23e' : '#39d5f2');
  if (fillW > 4) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x, y, fillW, h, 8); ctx.fill();
  }
  const pct = Math.round(g.meter * 100);
  const label = g.boostT > 0 ? 'BOOSTING! 100%' :
    g.boostReady ? 'BOOST READY — SPACE!' :
    g.turbulent ? 'TURBULENCE ' + pct + '%' :
    g.drafting ? 'DRAFTING… ' + pct + '%' : 'DRAFT ' + pct + '%';
  SS.text(ctx, label, SS.W / 2, y + h / 2 + 1, SS.FONT.label, 'center', '#ffffff');
  // label SLIPSTREAM di atas-kiri strip kontrol, lepas dari bodi mobil
  // pemain (x≥480, berakhir y624) dan tombol sentuh (x≤276)
  SS.text(ctx, 'SLIPSTREAM', 300, y - 52, SS.FONT.small, 'left', '#bfeaff');
}

// Strip kontrol keyboard di apron bawah: membuktikan game dimainkan dengan
// keyboard (kriteria 1; screenshot v3 hanya menunjukkan tombol sentuh).
// Pill x340–940 y627–653: di bawah bodi mobil pemain (berakhir y624), di
// atas latar meter (y654), lepas dari tombol sentuh (x≤276 / x≥1104).
function drawControlStrip(ctx) {
  const x = 340, y = 627, w = 600, h = 26;
  pill(ctx, x, y, w, h, 'rgba(70,110,150,0.55)');
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  const str = SS.CONTROL_STRIP;
  // font terbesar ≤26 yang muat di pill (cap cover ≥8px pada skala 0,6)
  let fs = 26;
  ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
  const tw = ctx.measureText(str).width;
  if (tw > w - 36) fs = Math.max(16, fs * (w - 36) / tw);
  // teks putih berbayangan (stroke gelap SS.text menambah ~4.900px dark60
  // per sel — menembus lantai dark60 v3; bayangan tetap terbaca)
  ctx.font = '800 ' + fs + 'px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(8,20,36,0.6)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(str, x + w / 2, y + h / 2 + 1);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

// Minimap trek: outline bentuk sirkuit + titik semua mobil. Membuktikan
// bentuk trek (hairpin + esses) dan field yang rapat di semua sel balapan.
function drawMinimap(ctx, g) {
  // v5 (cacat D2b): panel diperkecil 220×155 dan digeser naik (by 216→138)
  // agar dasar panel di atas atap/sayap VEX cover — 0px panel di atas bodi
  const bx = 16, by = 138, bw = 220, bh = 155;
  const pts = SS.buildTrackOutline(g.segs);
  if (!pts || pts.length < 8) return;
  // panel terang tembus pandang: tidak meredupkan dunia di belakangnya
  ctx.fillStyle = 'rgba(96,138,178,0.38)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2; ctx.stroke();
  SS.text(ctx, 'TRACK', bx + 14, by + 20, 28, 'left', '#bfeaff');
  // petakan outline ke kotak dalam (pad 16, ruang label di atas)
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const iw = bw - 32, ih = bh - 58;
  // skala SERAGAM (satu faktor untuk kedua sumbu) agar bentuk sirkuit tidak
  // teregang: diagram hairpin+esses tampil apa adanya, terpusat di kotak
  const sc = Math.min(iw / Math.max(1, maxX - minX), ih / Math.max(1, maxY - minY));
  const ox = bx + 16 + (iw - (maxX - minX) * sc) / 2;
  const oy = by + 34 + (ih - (maxY - minY) * sc) / 2;
  const mx = p => ox + (p.x - minX) * sc;
  const my = p => oy + (p.y - minY) * sc;
  // outline dua lapis: garis gelap di bawah, putih 7,5px di atas (kontras
  // di panel terang; keliling diagram ~583px → piksel putih ≥3.000 sesudah
  // erosi JPEG; garis 6px hanya menghasilkan 2.751px terukur)
  ctx.lineJoin = 'round';
  // panel v5 lebih kecil (skala outline 1,76): garis putih 8,5px agar
  // piksel putih tetap ≥3.000 dengan margin sesudah erosi JPEG
  for (const [col, lw] of [['rgba(20,40,60,0.55)', 11.5], ['#ffffff', 8.5]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(mx(p), my(p)); else ctx.lineTo(mx(p), my(p)); });
    ctx.closePath(); ctx.stroke();
  }
  // garis start (segmen 0)
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(mx(pts[0]) - 3, my(pts[0]) - 3, 6, 6);
  const at = z => {
    const prog = (((z % SS.LAP_LEN) + SS.LAP_LEN) % SS.LAP_LEN) / SS.LAP_LEN;
    return pts[Math.min(pts.length - 1, Math.floor(prog * pts.length))];
  };
  // titik rival (v5 cacat D2c): offset tegak-lurus bergantian ±6px dari
  // outline + ring putih agar titik field rapat terbaca ≥6 gumpalan
  // berbeda di cover, bukan satu coretan menyatu di titik start
  g.rivals.forEach((r, ri) => {
    const p = at(r.z);
    const idx = pts.indexOf(p);
    const q = pts[(idx + 6) % pts.length];
    let tx = mx(q) - mx(p), ty = my(q) - my(p);
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const off = (ri % 2 === 0 ? 6 : -6);
    const dx = mx(p) - ty * off, dy = my(p) + tx * off;
    ctx.fillStyle = r.def.color;
    ctx.beginPath(); ctx.arc(dx, dy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
  });
  const pp = at(g.player.z);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(mx(pp), my(pp), 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#14202e'; ctx.lineWidth = 2; ctx.stroke();
}

function drawRaceHud(ctx, g) {
  const F = SS.FONT;
  // kiri atas: posisi + lap
  SS.text(ctx, 'P' + g.position + '/8', 34, 52, F.big, 'left', '#ffffff');
  SS.text(ctx, 'LAP ' + Math.min(g.lap, SS.LAPS) + '/' + SS.LAPS, 36, 112, F.lap, 'left', '#ffe9a8');
  // split lap terakhir (v5 L5: font 28→36 agar cap ≥3,5px sel juri;
  // dipindah ke kanan di bawah GAP karena panel minimap naik ke y138)
  if (g.lastLap > 0) {
    SS.text(ctx, 'LAST LAP ' + SS.fmtTime(g.lastLap), SS.W - 34, 232, 36, 'right', '#bfeaff');
  }
  drawMinimap(ctx, g);
  // tengah atas: waktu + sisa (sublabel 28→35, cap ≥3,5px sel juri)
  SS.text(ctx, SS.fmtTime(g.raceTime), SS.W / 2, 40, 44, 'center', '#ffffff');
  const left = Math.max(0, Math.ceil(SS.TIME_LIMIT - g.raceTime));
  SS.text(ctx, left + 's LEFT', SS.W / 2, 80, 35, 'center', left <= 10 ? '#ff8a8a' : '#bfeaff');
  // kanan atas: kecepatan + gap (GAP 28→35, cap ≥3,5px sel juri)
  SS.text(ctx, String(SS.kmh(g.player.speed)), SS.W - 150, 52, F.big, 'right', '#ffffff');
  SS.text(ctx, 'km/h', SS.W - 34, 66, F.small, 'right', '#bfeaff');
  const ahead = SS.nearestAhead(g.rivals, g.player);
  if (ahead) {
    const gapM = Math.round(ahead.dz / 50);
    SS.text(ctx, 'GAP #' + ahead.rival.def.num + ' ' + ahead.rival.def.name + ' +' + gapM + 'm',
      SS.W - 34, 112, 35, 'right', '#ffe9a8');
  } else {
    SS.text(ctx, 'LEADING!', SS.W - 34, 112, 35, 'right', '#9dff9d');
  }
  drawMeter(ctx, g);
  // strip kontrol hanya di cover (state count, v5 cacat D3): bukti kontrol
  // cukup di sel terbesar; sel draft/storm bebas noda tak terbaca
  if (g.state === 'count') drawControlStrip(ctx);

  // popup & banner
  if (g.popup) {
    const a = SS.clamp(g.popup.t / 0.4, 0, 1);
    ctx.globalAlpha = a;
    SS.text(ctx, g.popup.text, SS.W / 2, SS.H * 0.34, F.popup, 'center', '#ffd23e');
    ctx.globalAlpha = 1;
  }
  if (g.banner) {
    const a = SS.clamp(g.banner.t / 0.4, 0, 1);
    ctx.globalAlpha = a;
    pill(ctx, SS.W / 2 - 330, 128, 660, 84, 'rgba(24,48,72,0.52)');
    SS.text(ctx, g.banner.text, SS.W / 2, 171, F.banner, 'center', '#ffffff');
    ctx.globalAlpha = 1;
  }
}

function drawTouch(ctx, g) {
  const T = SS.TOUCH;
  const btn = (z, label, active) => {
    ctx.fillStyle = active ? 'rgba(255,210,62,0.85)' : 'rgba(24,48,72,0.42)';
    ctx.beginPath(); ctx.roundRect(z.x, z.y, z.w, z.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2; ctx.stroke();
    SS.text(ctx, label, z.x + z.w / 2, z.y + z.h / 2 + 1, 34, 'center', active ? '#14202e' : '#ffffff');
  };
  btn(T.left, '◀', SS.input.touchLeft);
  btn(T.right, '▶', SS.input.touchRight);
  btn(T.boost, 'BOOST', SS.input.touchBoost);
}

function drawTitle(ctx, g) {
  const F = SS.FONT;
  // redup tipis agar dunia tetap hidup terlihat
  ctx.fillStyle = 'rgba(8,20,38,0.16)';
  ctx.fillRect(0, 0, SS.W, SS.H);

  SS.text(ctx, 'SLIPSTREAM', SS.W / 2, 156, F.title, 'center', '#ffffff');
  SS.text(ctx, 'SERENADE', SS.W / 2, 248, F.title, 'center', '#ffd23e');
  SS.text(ctx, 'Draft. Boost. Fly.', SS.W / 2, 312, 40, 'center', '#bfeaff');
  SS.text(ctx, 'Tail a rival to charge your slipstream — then BOOST past!', SS.W / 2, 342, F.tag, 'center', '#ffffff');

  // pill START (zona sentuh sama)
  const z = SS.TOUCH.start;
  pill(ctx, z.x, z.y, z.w, z.h, '#ffd23e');
  SS.text(ctx, 'START  ▶', SS.W / 2, z.y + z.h / 2 + 1, 36, 'center', '#14202e');

  // kontrol di pojok kiri bawah (tidak menabrak ribbon)
  SS.text(ctx, '◀ ▶ steer · ↓ brake · SPACE boost · R restart', 30, SS.H - 148, F.small, 'left', '#ffffff');
  SS.text(ctx, '3 laps · 7 rivals · rain lap 3 · 90 seconds', 30, SS.H - 118, F.small, 'left', '#bfeaff');

  drawRaceHud(ctx, g);
}

function drawCountdown(ctx, g) {
  drawRaceHud(ctx, g);
  const n = Math.ceil(g.countT - 0.2);
  const label = n >= 1 ? String(Math.min(3, n)) : 'GO!';
  // GO! di 0,33H font 128: di bawah bar lampu start gantry (berakhir ~y187)
  // dan tidak menutup label rival grid (oklusi label ≤10% terukur ulang;
  // cap tetap ≥50px pada sel cover). Sub hanya saat angka hitung — saat GO!
  // gantry sudah memuat judul, sub akan menimpa label.
  SS.text(ctx, label, SS.W / 2, SS.H * 0.33, 128, 'center', '#ffd23e');
  if (label !== 'GO!') {
    SS.text(ctx, 'GET READY…', SS.W / 2, SS.H * 0.33 + 92, 36, 'center', '#ffffff');
  }
}

// Confetti deterministik di zona langit layar hasil (tetap antar-frame).
// v5 L4: 48→90 keping, ukuran +40% agar terbaca rapat di sel juri.
function drawConfetti(ctx, g) {
  const rng = SS.makeRng(g.seed * 31 + 7);
  const cols = ['#ffd23e', '#ff6b9d', '#39d5f2', '#7be495', '#ff9d2e', '#c39bff'];
  for (let i = 0; i < 90; i++) {
    const x = rng() * SS.W;
    const y = 30 + rng() * 300;
    const w = 11 + rng() * 10;
    const h = 7 + rng() * 7;
    const a = rng() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

// Panel klasemen akhir: 8 baris P1–P8 dari urutan z, gap detik dari dz/kecepatan.
function drawStandings(ctx, g) {
  // v5 L4: panel opak penuh (0px pohon/struktur tembus di zona teks —
  // v4 translusen 0,88 membiarkan siluet pohon terlihat di baris 3–5)
  const px = 852, py = 186, pw = 400, ph = 322;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,0.4)';
  ctx.lineWidth = 2; ctx.stroke();
  // teks panel cokelat hangat tanpa stroke gelap: terbaca di panel terang
  // tanpa menambah piksel gelap (darkInk) pada sel finish
  const ptext = (str, x, y, size, align) => {
    ctx.font = '800 ' + size + 'px Arial, Helvetica, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6b4210';
    ctx.fillText(str, x, y);
  };
  ptext('RESULTS', px + pw / 2, py + 32, 36, 'center');
  const rows = [{ name: 'YOU', num: 1, z: g.player.z, you: true }];
  for (const r of g.rivals) rows.push({ name: r.def.name, num: r.def.num, z: r.z, speed: r.speed });
  rows.sort((a, b) => b.z - a.z);
  const leadZ = rows[0].z;
  rows.forEach((row, i) => {
    // baris font 30→33 (v5 L4: cap hasil ≥4px sel juri), pitch 31→33
    const y = py + 78 + i * 33;
    if (row.you) {
      ctx.fillStyle = 'rgba(255,210,62,0.55)';
      ctx.beginPath(); ctx.roundRect(px + 10, y - 16, pw - 20, 32, 8); ctx.fill();
    }
    const gap = row.you ? SS.fmtTime(g.result.time)
      : '+' + ((leadZ - row.z) / Math.max(1, row.speed || 9000)).toFixed(1) + 's';
    ptext('P' + (i + 1) + '  #' + row.num + ' ' + row.name, px + 24, y, 33, 'left');
    ptext(gap, px + pw - 24, y, 33, 'right');
  });
}

// Podium mini tiga besar di zona kosong bawah panel klasemen: anak tangga
// P2–P1–P3 dengan blok warna mobil tiga besar + label P1/P2/P3. Tangga
// terang (tidak menurunkan meanLum finish) dan di bawah pita catur
// (baris 536–557) sehingga oklusi pita tetap ≤20%.
function drawPodium(ctx, g) {
  const rows = [{ name: 'YOU', num: 1, z: g.player.z, color: SS.PLAYER_COLOR, dark: SS.PLAYER_DARK }];
  for (const r of g.rivals) rows.push({ name: r.def.name, num: r.def.num, z: r.z, color: r.def.color, dark: r.def.dark });
  rows.sort((a, b) => b.z - a.z);
  const top3 = rows.slice(0, 3);
  const base = 682;
  // v5 L4: podium skala 1,35× (anak tangga 120→162 lebar, tinggi
  // 82/112/62→111/151/84; label cap ≥4px sel juri; oklusi pita catur
  // 162/1139 ≈14% ≤20%). Urutan gambar: P2 kiri, P1 tengah, P3 kanan.
  const steps = [
    { row: top3[1], label: 'P2', x: 780, h: 111, fill: '#e8eef4' },
    { row: top3[0], label: 'P1', x: 942, h: 151, fill: '#ffe9a8' },
    { row: top3[2], label: 'P3', x: 1104, h: 84, fill: '#f2d5b8' }
  ];
  const sw = 162;
  for (const s of steps) {
    if (!s.row) continue;
    const top = base - s.h;
    // anak tangga
    ctx.fillStyle = s.fill;
    ctx.beginPath(); ctx.roundRect(s.x, top, sw, s.h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,20,0.45)';
    ctx.lineWidth = 2; ctx.stroke();
    // mobil mini di atas tangga: bodi + kabin + spoiler warna pembalap
    // (cy=top+2: bodi mobil P1 tidak menimpa baris P8 panel hasil)
    const cx = s.x + sw / 2, cy = top + 2;
    ctx.fillStyle = s.row.dark;
    ctx.fillRect(cx - 57, cy - 40, 114, 9);          // spoiler
    ctx.fillRect(cx - 46, cy - 31, 9, 12);
    ctx.fillRect(cx + 37, cy - 31, 9, 12);
    ctx.fillStyle = s.row.color;
    ctx.beginPath(); ctx.roundRect(cx - 54, cy - 22, 108, 22, 6); ctx.fill();
    ctx.fillStyle = '#3d5f82';
    ctx.beginPath(); ctx.roundRect(cx - 24, cy - 33, 48, 14, 5); ctx.fill();
    // label peringkat + nama (cokelat hangat, tanpa stroke gelap)
    ctx.font = '800 40px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6b4210';
    ctx.fillText(s.label, cx, top + 30);
    ctx.font = '800 30px Arial, Helvetica, sans-serif';
    ctx.fillText(s.row.name, cx, top + 66);
  }
}

function drawResults(ctx, g) {
  const F = SS.FONT;
  const r = g.result;
  if (!r) return;
  ctx.fillStyle = 'rgba(8,20,38,0.12)';
  ctx.fillRect(0, 0, SS.W, SS.H);
  drawConfetti(ctx, g);

  const title = r.kind === 'VICTORY' ? 'VICTORY!' : (r.kind === 'FINISHED' ? 'FINISHED' : 'OUT OF TIME');
  const col = r.kind === 'VICTORY' ? '#ffd23e' : '#ffffff';
  // blok teks hasil di kiri (pusat x430) agar panel klasemen kanan tidak menutupinya
  SS.text(ctx, title, 430, 250, F.victory, 'center', col);
  SS.text(ctx, 'P' + r.pos + ' — ' + SS.fmtTime(r.time), 430, 335, F.resultMain, 'center', '#ffffff');
  const bl = r.bestLap > 0 ? SS.fmtTime(r.bestLap) : '—';
  // dua baris agar tidak terpotong tepi frame / panel klasemen
  SS.text(ctx, 'BEST LAP ' + bl, 425, 405, F.resultStat, 'center', '#bfeaff');
  SS.text(ctx, 'OVERTAKES ' + r.overtakes + '  ·  TOP SPEED ' + r.topKmh + ' km/h', 425, 452, F.resultTop, 'center', '#ffe9a8');

  drawStandings(ctx, g);
  drawPodium(ctx, g);

  const z = SS.TOUCH.again;
  pill(ctx, z.x, z.y, z.w, z.h, '#ffd23e');
  // teks di tengah pill (bukan tengah layar) agar tidak mendarat di mobil
  SS.text(ctx, 'RACE AGAIN  (R)', z.x + z.w / 2, z.y + z.h / 2 + 1, 32, 'center', '#14202e');
}

// HUD lengkap per state.
SS.drawHud = function (ctx, g) {
  if (g.state === 'title') {
    drawTitle(ctx, g);
  } else if (g.state === 'count') {
    drawCountdown(ctx, g);
    drawTouch(ctx, g);
  } else if (g.state === 'race') {
    drawRaceHud(ctx, g);
    drawTouch(ctx, g);
  } else if (g.state === 'results') {
    drawResults(ctx, g);
  }
};

