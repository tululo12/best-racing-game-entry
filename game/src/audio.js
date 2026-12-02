// Audio synth WebAudio: dengung mesin, boost, salip, kontak, fanfare.
// Semua dibungkus aman — tanpa interaksi pengguna audio tetap diam.
'use strict';

let AC = null;
let engineOsc = null;
let engineGain = null;

SS.audioInit = function () {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = AC.createGain();
    engineGain.gain.value = 0.0;
    const filt = AC.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 900;
    engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(AC.destination);
    engineOsc.start();
  } catch (e) { AC = null; }
};

// Dengung mesin mengikuti kecepatan (dipanggil tiap frame).
SS.audioEngine = function (speedRatio, boosting) {
  if (!AC || !engineOsc) return;
  const t = AC.currentTime;
  engineOsc.frequency.setTargetAtTime(60 + speedRatio * 190 + (boosting ? 40 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.03, t, 0.1);
};

function blip(freqA, freqB, dur, type, vol) {
  if (!AC) return;
  try {
    const o = AC.createOscillator();
    const gn = AC.createGain();
    o.type = type || 'square';
    const t = AC.currentTime;
    o.frequency.setValueAtTime(freqA, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
    gn.gain.setValueAtTime(vol || 0.08, t);
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(gn); gn.connect(AC.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* diam */ }
}

SS.audioBoost = function () { blip(220, 880, 0.45, 'sawtooth', 0.1); };
SS.audioPass = function () { blip(660, 990, 0.16, 'square', 0.07); };
SS.audioThud = function () { blip(140, 55, 0.22, 'triangle', 0.14); };
SS.audioGo = function () { blip(880, 880, 0.3, 'square', 0.1); };

SS.audioFanfare = function (win) {
  if (!AC) return;
  const notes = win ? [523, 659, 784, 1047] : [392, 330, 262];
  notes.forEach((f, i) => {
    setTimeout(() => blip(f, f, 0.24, 'triangle', 0.1), i * 130);
  });
};

