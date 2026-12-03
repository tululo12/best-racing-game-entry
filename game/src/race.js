// Simulasi balapan: state machine, fisika pemain, draft/boost, lap, posisi.
'use strict';

SS.newGame = function (seed) {
  const g = {
    seed: seed,
    segs: SS.buildTrack(seed),
    state: 'title',          // title | count | race | results
    time: 0,                 // waktu simulasi global (untuk animasi)
    frame: 0,
    countT: 0,
    goT: 0,                  // sisa lampu hijau gantry sesudah GO!
    raceTime: 0,
    player: { z: 0, x: 0, speed: 0, steerVis: 0, braking: false },
    rivals: SS.makeRivals(seed),
    meter: 0,                // meter DRAFT 0..1
    boostReady: false,
    graceT: 0,
    boostT: 0,               // sisa boost aktif
    drafting: null,          // rival yang sedang di-draft
    turbulent: false,
    lap: 1,
    lapStart: 0,
    lastLap: 0,              // waktu lap terakhir selesai (chip split HUD)
    bestLap: Infinity,
    overtakes: 0,
    topKmh: 0,
    position: 8,
    popup: null,             // {text, t}
    banner: null,            // {text, t}
    raining: false,
    contactCd: 0,
    shake: 0,
    result: null,            // {kind, pos, time, bestLap, overtakes, topKmh}
    autopilot: true,         // demo di title / mode sim
    skyOff: 0, hillOff: 0,
    finished: false
  };
  SS.placeGrid(g.rivals, 0);
  return g;
};

SS.startRace = function (g) {
  g.state = 'count';
  g.countT = 3.2;
  g.goT = 0;
  g.raceTime = 0;
  g.player = { z: 0, x: 0, speed: 0, steerVis: 0, braking: false };
  g.meter = 0; g.boostReady = false; g.boostT = 0; g.graceT = 0;
  g.lap = 1; g.lapStart = 0; g.lastLap = 0; g.bestLap = Infinity;
  g.overtakes = 0; g.topKmh = 0; g.position = 8;
  g.popup = null; g.banner = null; g.raining = false;
  g.contactCd = 0; g.shake = 0; g.result = null; g.finished = false;
  SS.placeGrid(g.rivals, 0);
};

function setPopup(g, text) { g.popup = { text: text, t: 1.7 }; }
function setBanner(g, text, dur) { g.banner = { text: text, t: dur || 3 }; }

// Autopilot: kejar rival terdekat untuk draft, hindari kontak, boost saat siap.
SS.autopilotInput = function (g) {
  const p = g.player;
  const ahead = SS.nearestAhead(g.rivals, p);
  let steer = 0;
  if (ahead) {
    const r = ahead.rival;
    let targetX = r.x;
    if (ahead.dz < 1200) targetX = r.x + (p.x >= r.x ? 0.75 : -0.75); // menyalip lebar
    const diff = targetX - p.x;
    steer = SS.clamp(diff * 3.0, -1, 1);
  } else {
    steer = SS.clamp(-p.x * 1.5, -1, 1);
  }
  // jaga agar tidak keluar jalan di tikungan
  const seg = SS.segAt(g.segs, p.z + SS.PLAYER_Z);
  steer -= seg.curve * 0.11;
  // boost hanya bila jalur cukup bersih; bila terlalu dekat, menyingkir dulu
  let boost = false;
  if (g.boostReady) {
    if (!ahead || ahead.dz > 1700 || Math.abs(ahead.rival.x - p.x) > 0.5) boost = true;
    else steer = SS.clamp(steer + (p.x >= ahead.rival.x ? 0.8 : -0.8), -1, 1);
  }
  return { steer: SS.clamp(steer, -1, 1), brake: false, boost: boost };
};

// Fisika pemain satu tick.
function stepPlayer(g, dt, ctl) {
  const p = g.player;
  const seg = SS.segAt(g.segs, p.z + SS.PLAYER_Z);
  const grip = g.raining ? SS.RAIN_GRIP : 1;
  let curMax = g.boostT > 0 ? SS.MAXV * SS.BOOST_MULT : SS.MAXV;
  if (g.drafting && g.boostT <= 0) curMax *= 1.04; // tarikan slipstream
  const ratio = p.speed / SS.MAXV;

  // gas otomatis dengan tapering menuju top speed (tidak berlaku di luar jalan)
  const offroad = Math.abs(p.x) > 1;
  p.braking = !!ctl.brake;
  if (ctl.brake) {
    p.speed -= SS.BRAKE * dt;
  } else if (!offroad) {
    const tow = g.drafting ? 1.18 : 1;
    p.speed += SS.MAXV * SS.ACCEL * (1 - p.speed / curMax) * dt * (g.boostT > 0 ? 2.4 : tow);
  }
  // di luar jalan: seret keras menuju cap
  if (offroad && p.speed > SS.OFFROAD_CAP) {
    p.speed -= SS.OFFROAD_DECEL * dt;
  }
  p.speed = SS.clamp(p.speed, 0, SS.MAXV * SS.BOOST_MULT * 1.02);

  // kemudi + dorongan sentrifugal tikungan
  const steerRate = SS.STEER * (0.35 + 0.65 * ratio) * grip;
  p.x += ctl.steer * steerRate * dt;
  p.x -= seg.curve * SS.CENTRIFUGAL * ratio * dt * (g.raining ? SS.RAIN_CENTRIFUGAL : 1);
  p.x = SS.clamp(p.x, -2.2, 2.2);
  p.steerVis = SS.lerp(p.steerVis, ctl.steer, 0.2);

  p.z += p.speed * dt;
  g.topKmh = Math.max(g.topKmh, SS.kmh(p.speed));

  // parallax latar mengikuti kurva
  g.skyOff += seg.curve * ratio * dt * 0.4;
  g.hillOff += seg.curve * ratio * dt * 1.1;
}

// Draft, turbulensi, boost, kontak.
function stepDraft(g, dt, ctl) {
  const p = g.player;
  const ahead = SS.nearestAhead(g.rivals, p);
  g.drafting = null;
  g.turbulent = false;

  if (ahead && ahead.dz < SS.DRAFT_RANGE && Math.abs(ahead.rival.x - p.x) < SS.DRAFT_DX) {
    g.drafting = ahead.rival;
    if (ahead.dz < SS.DRAFT_NEAR) {
      g.turbulent = true;
      g.meter += SS.DRAFT_FILL_TURB * dt;
      g.shake = Math.max(g.shake, 3);
    } else {
      g.meter += SS.DRAFT_FILL * dt;
    }
  }

  if (g.boostT > 0) {
    g.boostT -= dt;
    g.meter = 1;
    if (g.boostT <= 0) { g.boostT = 0; g.meter = 0; g.boostReady = false; }
  } else if (g.meter >= 1) {
    g.meter = 1;
    if (!g.boostReady) { g.boostReady = true; g.graceT = SS.BOOST_GRACE; }
    else {
      g.graceT -= dt;
      if (g.graceT <= 0) g.meter -= 0.25 * dt;
    }
    if (g.meter < 1) g.boostReady = false;
  } else if (!g.drafting) {
    g.meter = Math.max(0, g.meter - SS.DRAFT_DECAY * dt);
  }
  g.meter = SS.clamp(g.meter, 0, 1);

  if (ctl.boost && g.boostReady && g.boostT <= 0) {
    g.boostT = SS.BOOST_TIME;
    g.boostReady = false;
    p.speed += 1600; // lonjakan awal boost terasa
    SS.audioBoost && SS.audioBoost();
  }

  // kontak dengan rival mana pun yang sejajar dekat
  g.contactCd = Math.max(0, g.contactCd - dt);
  for (const r of g.rivals) {
    const dz = r.z - p.z;
    if (Math.abs(dz) < SS.CONTACT_DZ && Math.abs(r.x - p.x) < SS.CONTACT_DX) {
      if (g.contactCd <= 0 && p.speed > r.speed) {
        // grace start: 1,2 dtk pertama hanya dorong samping, tanpa potong
        if (g.raceTime > 1.2) {
          p.speed = Math.min(p.speed, r.speed * SS.CONTACT_CUT + 400);
          setPopup(g, 'CONTACT!');
          SS.audioThud && SS.audioThud();
        }
        p.x += (p.x >= r.x ? 0.12 : -0.12);
        g.contactCd = 0.8;
        g.shake = Math.max(g.shake, 6);
      }
    }
  }
}

// Posisi, overtake, lap, finis.
function stepProgress(g) {
  const p = g.player;
  let pos = 1;
  for (const r of g.rivals) {
    const isAhead = r.z > p.z;
    if (isAhead) pos++;
    if (r.ahead && !isAhead && g.state === 'race') {
      g.overtakes++;
      setPopup(g, 'P' + pos + ' — OVERTAKE!');
      SS.audioPass && SS.audioPass();
    }
    r.ahead = isAhead;
  }
  g.position = pos;

  const newLap = Math.floor(p.z / SS.LAP_LEN) + 1;
  if (newLap > g.lap && g.state === 'race') {
    const lapTime = g.raceTime - g.lapStart;
    if (lapTime > 5) { g.bestLap = Math.min(g.bestLap, lapTime); g.lastLap = lapTime; }
    g.lapStart = g.raceTime;
    g.lap = newLap;
    if (g.lap === SS.LAPS) {
      g.raining = true;
      setBanner(g, 'FINAL LAP — RAIN!', 3.2);
    } else if (g.lap < SS.LAPS) {
      setBanner(g, 'LAP ' + g.lap, 2);
    }
  }

  if (g.state === 'race' && p.z >= SS.LAPS * SS.LAP_LEN && !g.finished) {
    g.finished = true;
    const lapTime = g.raceTime - g.lapStart;
    if (lapTime > 5) g.bestLap = Math.min(g.bestLap, lapTime);
    g.result = {
      kind: g.position <= 3 ? 'VICTORY' : 'FINISHED',
      pos: g.position,
      time: g.raceTime,
      bestLap: g.bestLap === Infinity ? lapTime : g.bestLap,
      overtakes: g.overtakes,
      topKmh: g.topKmh
    };
    g.state = 'results';
    SS.audioFanfare && SS.audioFanfare(g.position <= 3);
  }
}

function stepTimeout(g) {
  if (g.state === 'race' && g.raceTime > SS.TIME_LIMIT && !g.finished) {
    g.result = {
      kind: 'OUT OF TIME',
      pos: g.position,
      time: g.raceTime,
      bestLap: g.bestLap === Infinity ? 0 : g.bestLap,
      overtakes: g.overtakes,
      topKmh: g.topKmh
    };
    g.state = 'results';
  }
}

// Langkah simulasi utama (dt tetap 1/60 dari loop).
SS.step = function (g, dt) {
  g.time += dt;
  g.frame++;
  if (g.popup) { g.popup.t -= dt; if (g.popup.t <= 0) g.popup = null; }
  if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
  g.shake = Math.max(0, g.shake - dt * 14);

  const press = SS.consumePresses();

  if (g.state === 'title') {
    // demo hidup di belakang judul
    const ctl = SS.autopilotInput(g);
    stepPlayer(g, dt, ctl);
    for (const r of g.rivals) SS.stepRival(r, dt, g.segs, g.raining, g.player);
    stepDraft(g, dt, ctl);
    stepProgress(g);
    if (press.start) { SS.audioInit && SS.audioInit(); SS.startRace(g); }
    return;
  }

  if (g.state === 'count') {
    g.countT -= dt;
    if (g.countT <= 0) {
      g.state = 'race';
      g.goT = SS.GO_LIGHT_TIME; // lampu gantry hijau sesaat sesudah GO!
      setBanner(g, 'GO!', 1);
      SS.audioGo && SS.audioGo();
    }
    return;
  }

  if (g.state === 'race') {
    g.raceTime += dt;
    g.goT = Math.max(0, g.goT - dt);
    let ctl;
    if (g.autopilot && g.simMode) {
      ctl = SS.autopilotInput(g);
    } else {
      ctl = { steer: SS.steerDir(), brake: SS.input.brake, boost: press.boost };
    }
    stepPlayer(g, dt, ctl);
    for (const r of g.rivals) SS.stepRival(r, dt, g.segs, g.raining, g.player);
    stepDraft(g, dt, ctl);
    stepProgress(g);
    stepTimeout(g);
    if (press.restart) SS.startRace(g);
    return;
  }

  if (g.state === 'results') {
    // mobil meluncur pelan melewati garis
    g.player.speed = Math.max(0, g.player.speed - 3000 * dt);
    g.player.z += g.player.speed * dt;
    for (const r of g.rivals) SS.stepRival(r, dt, g.segs, g.raining, g.player);
    if (press.restart || press.start) SS.startRace(g);
  }
};

// Mode sim: jalankan autopilot secepatnya sampai hasil (untuk verifikasi).
SS.runSim = function (g) {
  SS.startRace(g);
  g.state = 'race';
  g.simMode = true;
  const dt = 1 / 60;
  let guard = 0;
  while (g.state === 'race' && guard++ < 60 * 130) {
    SS.step(g, dt);
  }
  g.simMode = false;
  return g.result;
};

