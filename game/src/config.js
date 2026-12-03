// SLIPSTREAM SERENADE — konfigurasi pusat.
// Semua angka gameplay & tampilan tinggal di sini agar mudah diseimbangkan.
'use strict';

const SS = window.SS = {};

// ---- kanvas & kamera pseudo-3D ----
SS.W = 1280;
SS.H = 720;
SS.SEG = 200;              // panjang satu segmen trek (unit dunia)
SS.RUMBLE = 3;             // segmen per pita rumble
SS.TRACK_SEGS = 876;       // total segmen per lap
SS.ROAD_W = 2100;          // setengah lebar jalan (unit dunia)
SS.CAM_H = 1050;           // tinggi kamera
SS.CAM_DEPTH = 0.839;      // 1/tan(fov/2), fov ~100 derajat
SS.DRAW_SEGS = 96;         // segmen digambar ke depan
SS.PLAYER_Z = SS.CAM_H * SS.CAM_DEPTH;
SS.LAP_LEN = SS.TRACK_SEGS * SS.SEG;

// ---- kecepatan & fisika pemain ----
SS.MAXV = 12000;           // top speed normal (unit/dtk) ~272 km/h
SS.BOOST_MULT = 1.42;      // pengali top speed saat boost
SS.ACCEL = 0.4;            // laju akselerasi relatif (per dtk, tapering)
SS.BRAKE = 9500;           // deselerasi rem (unit/dtk^2)
SS.OFFROAD_CAP = 2000;     // batas kecepatan di luar jalan
SS.OFFROAD_DECEL = 7000;   // deselerasi di luar jalan
SS.STEER = 2.1;            // laju kemudi dasar (unit x per dtk)
SS.CENTRIFUGAL = 0.26;     // dorongan keluar tikungan
SS.KMH = 44.1;             // pembagi unit -> km/h tampilan

// ---- slipstream / draft / boost ----
SS.DRAFT_RANGE = 5200;     // jarak maksimum draft aktif
SS.DRAFT_NEAR = 1200;      // di bawah ini: turbulensi
SS.DRAFT_DX = 0.75;        // toleransi lateral draft
SS.DRAFT_FILL = 0.5;       // isi meter per dtk (zona aman)
SS.DRAFT_FILL_TURB = 0.22; // isi meter per dtk (turbulensi)
SS.DRAFT_DECAY = 0.06;     // susut meter saat tidak draft
SS.BOOST_TIME = 2.3;       // durasi boost (dtk)
SS.BOOST_GRACE = 0.4;      // jendela meter penuh sebelum susut
SS.CONTACT_DZ = 280;       // jarak kontak longitudinal
SS.CONTACT_DX = 0.44;      // jarak kontak lateral
SS.CONTACT_CUT = 0.78;     // kecepatan pemain dipotong ke rasio ini x rival

// ---- balapan ----
SS.LAPS = 3;
SS.TIME_LIMIT = 90;        // batas waktu balapan (dtk)
SS.RIVAL_COUNT = 7;
SS.RAIN_RIVAL_BONUS = 1.045; // rival melonjak +4,5% saat hujan
SS.RAIN_GRIP = 0.88;          // grip pemain saat hujan
SS.RAIN_CENTRIFUGAL = 1.18;   // dorongan tikungan saat hujan

// ---- rival: nomor, nama, warna, skill (0..1), siluet bodi ----
// sil: spoiler = lebar sayap relatif, lift = tinggi sayap, cabin = lebar kabin,
// roof = tinggi atap kabin, stripe = garis bodi tengah, wheel = lebar roda.
SS.RIVALS = [
  { num: 2,  name: 'VEX',   color: '#f0563f', dark: '#c23a28', skill: 0.97,
    sil: { spoiler: 1.24, lift: 1.3, cabin: 0.9, roof: 1.02, stripe: false, wheel: 1.05 } },
  { num: 7,  name: 'PELL',  color: '#f59a23', dark: '#9c5c0e', skill: 0.94,
    sil: { spoiler: 1.0, lift: 1.0, cabin: 1.0, roof: 0.98, stripe: true, wheel: 1.0 } },
  { num: 4,  name: 'MIRA',  color: '#17b6a6', dark: '#0b6e64', skill: 0.92,
    sil: { spoiler: 0.8, lift: 0.68, cabin: 1.14, roof: 0.8, stripe: false, wheel: 0.92 } },
  { num: 9,  name: 'JUNO',  color: '#8b5cf6', dark: '#6a44b8', skill: 0.90,
    sil: { spoiler: 1.12, lift: 1.12, cabin: 0.94, roof: 1.0, stripe: false, wheel: 1.0 } },
  { num: 5,  name: 'OTTO',  color: '#57b83e', dark: '#2f6e1e', skill: 0.88,
    sil: { spoiler: 0.9, lift: 0.9, cabin: 1.06, roof: 0.94, stripe: true, wheel: 1.08 } },
  { num: 11, name: 'SABLE', color: '#3b6fe0', dark: '#2a55a8', skill: 0.86,
    sil: { spoiler: 1.16, lift: 1.18, cabin: 0.92, roof: 1.04, stripe: false, wheel: 0.98 } },
  { num: 3,  name: 'RUE',   color: '#ef6fb0', dark: '#9c3568', skill: 0.84,
    sil: { spoiler: 0.96, lift: 0.96, cabin: 1.02, roof: 0.96, stripe: true, wheel: 0.95 } }
];
SS.PLAYER_COLOR = '#ffd23e';
SS.PLAYER_DARK = '#a87e10';
SS.PLAYER_SIL = { spoiler: 1.06, lift: 1.05, cabin: 1.0, roof: 1.0, stripe: true, wheel: 1.02 };

// ---- palet langit per fase ----
SS.SKY = {
  // day/boost dicerahkan tipis (v5): tribun horizon menggantikan langit
  // terang; langit lebih cerah menjaga lantai meanLum cover/draft
  day:   { top: '#6dbcf6', mid: '#aee0fc', bot: '#eef9ff', sun: '#fff3b0', cloud: 'rgba(255,255,255,0.85)', hill1: '#7dbb6a', hill2: '#5da34e' },
  boost: { top: '#ffbb8a', mid: '#ffd9a3', bot: '#fff8e6', sun: '#fff3b0', cloud: '#ffd2a0', hill1: '#d8a06a', hill2: '#bc8450' },
  // storm dicerahkan satu langkah (v5): tribun horizon menggantikan langit
  // terang; langit lebih cerah menjaga lantai meanLum sel storm. Awan biru
  // jenuh + matahari hangat: struktur terbaca di pita langit sel storm.
  storm: { top: '#b5d2e4', mid: '#e0eef6', bot: '#f2f8fb', sun: '#ffe9a8', cloud: '#7dbdf0', hill1: '#86ac8c', hill2: '#6f9474' }
};

// ---- warna jalan & rumput (dua pita bergantian) ----
SS.ROAD = {
  grassA: '#69c24a', grassB: '#5fb544',
  roadA: '#8d99ae', roadB: '#8593a8',
  rumbleA: '#e63b2e', rumbleB: '#f7f7f7',
  lane: '#ffffff', edge: '#ffffff'
};

// ---- hujan ----
SS.RAIN_STREAKS = 280;
SS.RAIN_LEN = 34;
SS.RAIN_W = 3;
SS.RAIN_ALPHA = 0.8;

// ---- lampu start gantry & asap drift ----
// Lima lampu start di banner gantry: merah berurutan saat hitung, hijau
// saat GO! (ritual start terbaca di screenshot cover).
SS.START_LIGHTS = 5;
SS.GO_LIGHT_TIME = 1.2;    // lampu hijau bertahan sesaat sesudah GO!
// Asap ban drift bertepi gelap: inti terang + tepi abu agar klaster terbaca
// sebagai asap (bukan kabut pucat) terhadap aspal.
SS.SMOKE_CORE = 'rgba(210,218,226,0.85)';
SS.SMOKE_EDGE = 'rgba(120,130,140,0.5)';
SS.SKID_ALPHA = 0.75;      // bekas ban drift: gelap + panjang 1,3x lebar mobil

// ---- tipografi (px pada 1280x720) ----
SS.FONT = {
  title: 96, big: 72, lap: 46, popup: 76, banner: 62,
  victory: 96, resultMain: 76, resultStat: 54, resultTop: 40,
  label: 30, small: 28, tag: 30
};

// Teks strip kontrol keyboard pada apron HUD (bukti kontrol di screenshot).
SS.CONTROL_STRIP = '◀ ▶ / A D steer · ↓ brake · SPACE boost · R restart';

// util kecil bersama
SS.clamp = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
SS.lerp = (a, b, t) => a + (b - a) * t;
SS.kmh = v => Math.round(v / SS.KMH);
SS.fmtTime = t => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};

