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
  SS.text(ctx, 'SLIPSTREAM', x, y - 24, SS.FONT.small, 'left', '#bfeaff');
}

function drawRaceHud(ctx, g) {
  const F = SS.FONT;
  // kiri atas: posisi + lap
  SS.text(ctx, 'P' + g.position + '/8', 34, 52, F.big, 'left', '#ffffff');
  SS.text(ctx, 'LAP ' + Math.min(g.lap, SS.LAPS) + '/' + SS.LAPS, 36, 112, F.lap, 'left', '#ffe9a8');
  // tengah atas: waktu + sisa
  SS.text(ctx, SS.fmtTime(g.raceTime), SS.W / 2, 40, 44, 'center', '#ffffff');
  const left = Math.max(0, Math.ceil(SS.TIME_LIMIT - g.raceTime));
  SS.text(ctx, left + 's LEFT', SS.W / 2, 76, F.small, 'center', left <= 10 ? '#ff8a8a' : '#bfeaff');
  // kanan atas: kecepatan + gap
  SS.text(ctx, String(SS.kmh(g.player.speed)), SS.W - 150, 52, F.big, 'right', '#ffffff');
  SS.text(ctx, 'km/h', SS.W - 34, 66, F.small, 'right', '#bfeaff');
  const ahead = SS.nearestAhead(g.rivals, g.player);
  if (ahead) {
    const gapM = Math.round(ahead.dz / 50);
    SS.text(ctx, 'GAP #' + ahead.rival.def.num + ' ' + ahead.rival.def.name + ' +' + gapM + 'm',
      SS.W - 34, 112, F.small, 'right', '#ffe9a8');
  } else {
    SS.text(ctx, 'LEADING!', SS.W - 34, 112, F.small, 'right', '#9dff9d');
  }
  drawMeter(ctx, g);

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
  // judul terbaca dari banner gantry; label besar di tengah grid start
  SS.text(ctx, label, SS.W / 2, SS.H * 0.36, 150, 'center', '#ffd23e');
  const sub = label === 'GO!' ? 'DRAFT. BOOST. FLY!' : 'GET READY…';
  SS.text(ctx, sub, SS.W / 2, SS.H * 0.36 + 104, 36, 'center', '#ffffff');
}

function drawResults(ctx, g) {
  const F = SS.FONT;
  const r = g.result;
  if (!r) return;
  ctx.fillStyle = 'rgba(8,20,38,0.12)';
  ctx.fillRect(0, 0, SS.W, SS.H);

  const title = r.kind === 'VICTORY' ? 'VICTORY!' : (r.kind === 'FINISHED' ? 'FINISHED' : 'OUT OF TIME');
  const col = r.kind === 'VICTORY' ? '#ffd23e' : '#ffffff';
  SS.text(ctx, title, SS.W / 2, 250, F.victory, 'center', col);
  SS.text(ctx, 'P' + r.pos + ' — ' + SS.fmtTime(r.time), SS.W / 2, 335, F.resultMain, 'center', '#ffffff');
  const bl = r.bestLap > 0 ? SS.fmtTime(r.bestLap) : '—';
  SS.text(ctx, 'BEST LAP ' + bl + '  ·  OVERTAKES ' + r.overtakes, SS.W / 2, 405, F.resultStat, 'center', '#bfeaff');
  SS.text(ctx, 'TOP SPEED ' + r.topKmh + ' km/h', SS.W / 2, 450, F.resultTop, 'center', '#ffe9a8');

  const z = SS.TOUCH.again;
  pill(ctx, z.x, z.y, z.w, z.h, '#ffd23e');
  SS.text(ctx, 'RACE AGAIN  (R)', SS.W / 2, z.y + z.h / 2 + 1, 32, 'center', '#14202e');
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

