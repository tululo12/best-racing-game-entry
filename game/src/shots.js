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

// COVER: momen launch 0,4 dtk sesudah "GO!" — lampu gantry hijau, pemain
// P8 meluncur 45 km/h di bawah gantry, tujuh rival meluncur dengan stagger
// baris depan (+0…+400), LAP 1/3. Start terasa seperti start (kriteria 3).
function stageCover(g) {
  g.state = 'count';
  g.countT = 0.1;                 // label countdown terbaca "GO!", lampu hijau
  g.goT = SS.GO_LIGHT_TIME;
  g.player.z = SS.LAP_LEN - 1600; // segmen 868: gantry 8 segmen di depan
  g.player.x = 0;
  g.player.speed = 45 * SS.KMH;   // readout 45 km/h (target 30–60)
  g.lap = 1;
  g.raceTime = 0.4;
  g.overtakes = 0;
  g.meter = 0;
  g.boostT = 0;
  g.boostReady = false;
  g.drafting = null;
  g.popup = null;
  g.banner = null;
  g.raining = false;
  const pz = g.player.z;
  // grid launch: stagger launch menurut baris (baris depan meluncur lebih
  // dulu: RUE +400 … VEX +0); kecepatan launch 1900–2600 agar momen terasa
  // bergerak, bukan parkir. v5 (cacat D2): baris depan ditarik ke dalam
  // (VEX x−0,62 dz2350, PELL x0,68) agar 0px bodi keluar frame kiri/kanan,
  // dan rentang dz diperlebar (2350…9650) agar titik minimap terpisah.
  placeRival(rivalByNum(g, 2), pz, 2350, -0.62, 1900);   // VEX — baris depan kiri, utuh di frame
  placeRival(rivalByNum(g, 7), pz, 3150, 0.68, 2000);    // PELL — baris depan kanan (+60)
  placeRival(rivalByNum(g, 4), pz, 4850, -0.66, 2150);   // MIRA (+120)
  placeRival(rivalByNum(g, 9), pz, 6000, 0.8, 2280);     // JUNO (+180)
  placeRival(rivalByNum(g, 5), pz, 7150, -0.1, 2400);    // OTTO (+240)
  placeRival(rivalByNum(g, 11), pz, 8450, 0.72, 2520);   // SABLE (+320) — label lepas dari OTTO/JUNO
  placeRival(rivalByNum(g, 3), pz, 9650, -0.52, 2650);   // RUE (+400) — pole position, label lepas
  g.launchWisps = true;           // wisps asap roda baris depan + pemain
  g.position = 8;
}

// DRAFT: boost keluar tikungan kanan keras — kamera segmen 284 (pendekatan
// curve +5), chevron segmen 296 terbaca, tiga rival di depan, P4, 265 km/h.
function stageDraft(g) {
  g.state = 'race';
  g.player.z = SS.LAP_LEN + 56900; // segmen 284
  g.player.x = -0.05;
  g.player.speed = 265 * SS.KMH;
  g.lap = 2;
  g.raceTime = 41.5;
  g.overtakes = 5;
  g.meter = 1;
  g.boostT = 1.7;
  g.popup = { text: 'P4 — OVERTAKE!', t: 1.7 };
  const pz = g.player.z;
  // VEX dz2100 x-0,35: kontak dekat (scrape) — bumper bersentuhan, percikan
  // terbaca, bodi ±87px judge (≥ target audit 75px)
  placeRival(rivalByNum(g, 2), pz, 2100, -0.35, 9900);
  placeRival(rivalByNum(g, 4), pz, 5600, -0.1, 9600);   // MIRA di apex dalam
  placeRival(rivalByNum(g, 7), pz, 9800, 0.6, 9900);    // PELL keluar tikungan (lepas dari MIRA + papan)
  placeRival(rivalByNum(g, 9), pz, -2600, -0.4, 9700);  // JUNO baru disalip (momen popup)
  placeRival(rivalByNum(g, 5), pz, -5900, 0.25, 9600);
  placeRival(rivalByNum(g, 11), pz, -9200, -0.3, 9500);
  placeRival(rivalByNum(g, 3), pz, -12500, 0.4, 9400);
  g.drafting = rivalByNum(g, 2);
  g.scrape = true;
  g.lastLap = 17.4;
  g.position = 4;
}

// STORM: lap akhir hujan di pendekatan hairpin kiri — kamera segmen 370,
// chevron segmen 382 terbaca, tiga rival terpisah visual, P4, DRAFT 84%.
function stageStorm(g) {
  g.state = 'race';
  g.player.z = 2 * SS.LAP_LEN + 74100; // segmen 370
  g.player.x = 0.02;
  g.player.speed = 219 * SS.KMH;
  g.lap = 3;
  g.raceTime = 58.4;
  g.overtakes = 6;
  g.meter = 0.84;
  g.raining = true;
  g.banner = { text: 'FINAL LAP — RAIN!', t: 3 };
  const pz = g.player.z;
  // VEX lebih dekat + lebih ke tengah (v5 cacat D1): bodinya turun ke
  // bawah papan HAIRPIN yang diangkat, sayap tidak lagi menimpa teks papan
  placeRival(rivalByNum(g, 2), pz, 2550, 0.38, 9600);   // VEX — target draft, mengerem
  placeRival(rivalByNum(g, 4), pz, 6800, 0.15, 9300);   // MIRA — jalur dalam hairpin
  // PELL dz7400 x-0,52 (v5): lebih dekat+besar dan lepas dari tepi tribun
  // tengah seg404 agar oranye PELL terbukti piksel ≥1.000 di sel storm
  placeRival(rivalByNum(g, 7), pz, 7400, -0.52, 9700);
  placeRival(rivalByNum(g, 9), pz, -3000, 0.4, 9800);
  placeRival(rivalByNum(g, 5), pz, -6200, -0.25, 9700);
  placeRival(rivalByNum(g, 11), pz, -9400, 0.3, 9600);
  placeRival(rivalByNum(g, 3), pz, -12600, -0.4, 9500);
  g.drafting = rivalByNum(g, 2);
  // pemain mengerem masuk hairpin: drift (tilt + skid memanjang + asap)
  g.player.braking = true;
  g.player.steerVis = 0.9;
  g.lastLap = 16.9;
  g.position = 4;
}

// FINISH: hasil VICTORY P1 tepat melintasi garis catur di bawah gantry —
// pita catur segmen 0 terbaca melintasi aspal di belakang mobil pemain.
function stageFinish(g) {
  g.state = 'results';
  g.player.z = 3 * SS.LAP_LEN - 1600;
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

