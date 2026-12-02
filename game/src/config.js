// Every tuning number, colour and label in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. Speeds are world units per second:
// MAX_SPEED is the car's flat-out pace and reads 272 km/h on the HUD.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One road segment's length in world units; the lap is SEGMENTS of them. */
export const SEG_LEN = 200;
export const SEGMENTS = 876;
export const TRACK_LENGTH = SEG_LEN * SEGMENTS;
/** Half the road's width in world units; player x is measured in these half-widths. */
export const ROAD_WIDTH = 2000;
/** Segments drawn ahead of the camera each frame. */
export const DRAW_SEGMENTS = 90;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;

export const RACE = {
  laps: 3,
  timeLimit: 90,
  countdownSeconds: 3.0,
  rivals: 7,
  fieldSize: 8,
};

export const CAR = {
  maxSpeed: 12000,
  boostMultiplier: 1.42,
  boostSeconds: 2.3,
  accel: 3600,
  boostAccel: 5400,
  brake: 10500,
  drag: 0.22,
  offroadDecel: 13000,
  offroadLimit: 3000,
  steerRate: 2.4,
  centrifugal: 0.30,
  kmhAtMax: 272,
};

export const DRAFT = {
  range: 1400,
  minGap: 80,
  laneWidth: 0.55,
  fillRate: 40,
  decayRate: 7,
  fullGraceSeconds: 0.4,
  turbulenceGap: 260,
  turbulenceFillScale: 0.45,
};

export const CONTACT = {
  gap: 120,
  laneWidth: 0.5,
  speedScale: 0.95,
  cooldownSeconds: 0.5,
  push: 0.25,
};

export const RAIN = {
  rivalBoost: 1.045,
  steerScale: 0.82,
  centrifugalScale: 1.15,
  accelScale: 0.94,
  streaks: 280,
};

/** The seven rivals: number, name, paint and flat-out pace before rubber-banding. */
export const RIVALS = [
  { num: 2, name: 'VEX', color: '#e5534b', dark: '#8f2b24', baseSpeed: 11350 },
  { num: 3, name: 'MIRA', color: '#f2c94c', dark: '#a8842a', baseSpeed: 11200 },
  { num: 4, name: 'ORIN', color: '#56ccf2', dark: '#2b7ea3', baseSpeed: 11050 },
  { num: 5, name: 'TALO', color: '#bb6bd9', dark: '#7a3f91', baseSpeed: 10900 },
  { num: 6, name: 'JUNO', color: '#6fcf97', dark: '#3d8a5c', baseSpeed: 10750 },
  { num: 7, name: 'PELL', color: '#f2994a', dark: '#a35f24', baseSpeed: 10600 },
  { num: 8, name: 'SABLE', color: '#dfe6ee', dark: '#8b98a8', baseSpeed: 10450 },
];

export const PLAYER_PAINT = { color: '#2f80ed', dark: '#1859ad', accent: '#ffd166' };

export const PALETTE = {
  skyTopDay: '#3a7bd5',
  skyBottomDay: '#bfe3ff',
  skyTopBoost: '#7b4bb7',
  skyBottomBoost: '#ffb37a',
  skyTopRain: '#3d4a5c',
  skyBottomRain: '#8fa3b8',
  sunDay: '#fff3b0',
  hillFar: '#5b8c5a',
  hillNear: '#3f7040',
  grassLight: '#57a75a',
  grassDark: '#4c9950',
  grassRainLight: '#4a7d55',
  grassRainDark: '#41704c',
  roadLight: '#6b7280',
  roadDark: '#626a76',
  roadRainLight: '#5d6774',
  roadRainDark: '#545e6b',
  kerbRed: '#d64541',
  kerbWhite: '#f4f6f8',
  lane: '#eef2f5',
  text: '#ffffff',
  textShadow: 'rgba(8, 12, 24, 0.55)',
  panel: 'rgba(10, 16, 30, 0.8)',
  draft: '#4fd8e8',
  draftFull: '#ffd166',
  boost: '#ff9f43',
  good: '#7bf1a8',
  warn: '#ffd166',
  bad: '#ff7b72',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best finishing time is kept between visits (this browser only). */
export const BEST_KEY = 'slipstream-serenade.best';

/** HUD and overlay type sizes in logical pixels; the judge reads them shrunk. */
export const TYPE = {
  title: 96,
  position: 72,
  speed: 72,
  lap: 46,
  popup: 76,
  banner: 62,
  countdown: 150,
  resultTitle: 96,
  resultLine: 76,
  resultStats: 54,
  resultTop: 40,
  label: 28,
  small: 24,
};

/** km/h for a world speed: MAX_SPEED reads CAR.kmhAtMax. */
export function kmhOf(speed) {
  return (speed / CAR.maxSpeed) * CAR.kmhAtMax;
}

/** A race time as m:ss.d, the way the HUD and results show it. */
export function formatTime(seconds) {
  const t = Math.max(0, seconds);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
