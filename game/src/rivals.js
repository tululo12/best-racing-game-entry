// Rival AI: 7 pembalap bernama dengan skill, jalur, dan rubber-band ringan.
'use strict';

SS.makeRivals = function (seed) {
  const rng = SS.makeRng(seed * 104729 + 7);
  return SS.RIVALS.map((def, i) => ({
    def: def,
    z: 0,                    // posisi total (unit), diisi saat grid
    x: 0,                    // lateral -1..1
    speed: 0,
    phase: rng() * Math.PI * 2,
    wobble: SS.rngRange(rng, 0.5, 0.9),
    ahead: true              // status relatif terhadap pemain (untuk hitung overtake)
  }));
};

// Grid start: rival di depan pemain, terstagger jarak & lateral.
SS.placeGrid = function (rivals, playerZ) {
  const lanes = [-0.45, 0.4, -0.2, 0.55, -0.55, 0.15, -0.35];
  rivals.forEach((r, i) => {
    r.z = playerZ + 900 + i * 780;
    r.x = lanes[i % lanes.length];
    r.speed = 0;
    r.ahead = true;
  });
};

// Kecepatan target rival pada segmen tertentu.
SS.rivalTargetSpeed = function (r, seg, raining, playerZ) {
  let v = SS.MAXV * (0.78 + r.def.skill * 0.15);
  // melambat di tikungan sesuai skill (lebih berat saat hujan)
  let bend = Math.min(0.38, Math.abs(seg.curve) * 0.05 * (1.15 - r.def.skill * 0.5));
  if (raining) bend = Math.min(0.45, bend * 1.25);
  v *= (1 - bend);
  if (raining) v *= SS.RAIN_RIVAL_BONUS;
  // rubber-band ringan agar field tetap rapat
  const gap = r.z - playerZ;
  if (gap > 11000) v *= 0.97;
  else if (gap < -11000) v *= 1.015;
  return v;
};

// Langkah rival satu tick: kecepatan menuju target, jalur melengkung halus,
// menghindar tipis dari pemain agar tidak menabrak dari samping.
SS.stepRival = function (r, dt, segs, raining, player) {
  const seg = SS.segAt(segs, r.z);
  const target = SS.rivalTargetSpeed(r, seg, raining, player.z);
  const rate = target > r.speed ? (r.speed < 4500 ? 3200 : 1500) : 2600;
  r.speed += SS.clamp(target - r.speed, -rate * dt, rate * dt);
  r.z += r.speed * dt;

  // jalur: sinus lambat + condong ke dalam tikungan
  let wantX = Math.sin(r.z * 0.00012 * r.wobble + r.phase) * 0.55;
  wantX += SS.clamp(seg.curve * 0.06, -0.3, 0.3);
  // hindari pemain bila sangat dekat sejajar
  const dz = r.z - player.z;
  if (Math.abs(dz) < 500 && Math.abs(r.x - player.x) < 0.5) {
    wantX += (r.x >= player.x ? 0.35 : -0.35);
  }
  r.x += SS.clamp(wantX - r.x, -0.8 * dt, 0.8 * dt);
  r.x = SS.clamp(r.x, -0.85, 0.85);
};

// Rival terdekat di depan pemain (untuk draft & GAP), atau null.
SS.nearestAhead = function (rivals, player) {
  let best = null, bestDz = Infinity;
  for (const r of rivals) {
    const dz = r.z - player.z;
    if (dz > 0 && dz < bestDz) { best = r; bestDz = dz; }
  }
  return best ? { rival: best, dz: bestDz } : null;
};

