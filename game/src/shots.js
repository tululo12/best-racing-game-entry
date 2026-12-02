// Staging screenshot deterministik (?shot=<nama>&seed=1).
// Setiap preset menempatkan state persis lalu membekukan frame.
'use strict';

function placeRival(r, playerZ, dz, x, speed) {
  r.z = playerZ + dz;
  r.x = x;
  r.speed = speed;
  r.ahead = dz > 0;
}

function rivalByNum(g, num) {
  return g.rivals.find(r => r.def.num === num);
}

// COVER: judul di atas demo hidup — P4, lap 2, 224 km/h, DRAFT 68%.
function stageCover(g) {
  g.state = 'title';
  g.player.z = SS.LAP_LEN + 42000;
  g.player.x = 0.05;
  g.player.speed = 224 * SS.KMH;
  g.lap = 2;
  g.raceTime = 33.2;
  g.overtakes = 2;
  g.meter = 0.68;
  const pz = g.player.z;
  placeRival(rivalByNum(g, 7), pz, 3600, 0.5, 9800);    // PELL — target draft
  placeRival(rivalByNum(g, 2), pz, 6200, -0.3, 10100);  // VEX
  placeRival(rivalByNum(g, 4), pz, 9000, 0.35, 9900);   // MIRA
  placeRival(rivalByNum(g, 9), pz, -3200, -0.4, 9600);
  placeRival(rivalByNum(g, 5), pz, -6100, 0.3, 9500);
  placeRival(rivalByNum(g, 11), pz, -9200, -0.15, 9400);
  placeRival(rivalByNum(g, 3), pz, -12500, 0.45, 9300);
  g.drafting = rivalByNum(g, 7);
  g.position = 4;
}

// DRAFT: boost aktif — P2, lap 2, 265 km/h, popup overtake, langit hangat.
function stageDraft(g) {
  g.state = 'race';
  g.player.z = SS.LAP_LEN + 61000;
  g.player.x = -0.05;
  g.player.speed = 265 * SS.KMH;
  g.lap = 2;
  g.raceTime = 41.5;
  g.overtakes = 5;
  g.meter = 1;
  g.boostT = 1.7;
  g.popup = { text: 'P2 — OVERTAKE!', t: 1.7 };
  const pz = g.player.z;
  placeRival(rivalByNum(g, 2), pz, 1500, -0.28, 10400); // VEX dekat di depan-kiri
  placeRival(rivalByNum(g, 4), pz, -1200, 0.3, 10000);  // MIRA baru disalip (momen popup)
  placeRival(rivalByNum(g, 7), pz, -2400, 0.35, 9900);
  placeRival(rivalByNum(g, 9), pz, -5600, -0.4, 9700);
  placeRival(rivalByNum(g, 5), pz, -8800, 0.2, 9600);
  placeRival(rivalByNum(g, 11), pz, -12100, -0.3, 9500);
  placeRival(rivalByNum(g, 3), pz, -15400, 0.4, 9400);
  g.drafting = rivalByNum(g, 2);
  g.position = 2;
}

// STORM: lap akhir hujan — P3, 219 km/h, DRAFT 84%, banner hujan.
function stageStorm(g) {
  g.state = 'race';
  g.player.z = 2 * SS.LAP_LEN + 30000;
  g.player.x = 0.02;
  g.player.speed = 219 * SS.KMH;
  g.lap = 3;
  g.raceTime = 58.4;
  g.overtakes = 6;
  g.meter = 0.84;
  g.raining = true;
  g.banner = { text: 'FINAL LAP — RAIN!', t: 3 };
  const pz = g.player.z;
  placeRival(rivalByNum(g, 2), pz, 2400, 0.08, 10200);  // VEX — target draft
  placeRival(rivalByNum(g, 4), pz, 6100, -0.35, 10100); // MIRA
  placeRival(rivalByNum(g, 7), pz, -2800, 0.4, 9900);
  placeRival(rivalByNum(g, 9), pz, -5900, -0.25, 9800);
  placeRival(rivalByNum(g, 5), pz, -9100, 0.3, 9700);
  placeRival(rivalByNum(g, 11), pz, -12400, -0.4, 9600);
  placeRival(rivalByNum(g, 3), pz, -15700, 0.2, 9500);
  g.drafting = rivalByNum(g, 2);
  g.position = 3;
}

// FINISH: hasil VICTORY P1 di depan gantry.
function stageFinish(g) {
  g.state = 'results';
  g.player.z = 3 * SS.LAP_LEN - 2400;
  g.player.x = 0;
  g.player.speed = 0;
  g.lap = 3;
  g.raceTime = 51.8;
  g.raining = false;
  g.result = {
    kind: 'VICTORY', pos: 1, time: 51.8,
    bestLap: 16.9, overtakes: 7, topKmh: 312
  };
  const pz = g.player.z;
  placeRival(rivalByNum(g, 2), pz, -3400, -0.3, 9000);
  placeRival(rivalByNum(g, 4), pz, -6200, 0.35, 8900);
  placeRival(rivalByNum(g, 7), pz, -9100, -0.2, 8800);
  placeRival(rivalByNum(g, 9), pz, -12300, 0.4, 8700);
  placeRival(rivalByNum(g, 5), pz, -15600, -0.35, 8600);
  placeRival(rivalByNum(g, 11), pz, -18900, 0.25, 8500);
  placeRival(rivalByNum(g, 3), pz, -22200, -0.45, 8400);
  g.position = 1;
}

// Terapkan preset shot dan bekukan pada frame tetap (deterministik).
SS.applyShot = function (g, name) {
  g.shotMode = true;
  g.frame = 120;
  g.time = 2;
  if (name === 'cover') stageCover(g);
  else if (name === 'draft') stageDraft(g);
  else if (name === 'storm') stageStorm(g);
  else if (name === 'finish') stageFinish(g);
  else return false;
  // posisi dihitung ulang agar HUD konsisten dengan staging
  let pos = 1;
  for (const r of g.rivals) if (r.z > g.player.z) pos++;
  if (g.state !== 'results') g.position = pos;
  return true;
};

