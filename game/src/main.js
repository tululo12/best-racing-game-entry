// Boot & loop utama: timestep tetap 1/60, parameter URL shot/seed/sim.
'use strict';

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = params.get('shot');
  const sim = params.get('sim');

  const g = SS.newGame(seed);
  window.__G = g;
  window.__ready = false;

  SS.initInput(canvas);

  function frame() {
    SS.render(ctx, g);
    SS.drawHud(ctx, g);
    SS.audioEngine(g.player.speed / SS.MAXV, g.boostT > 0);
  }

  if (shot) {
    // mode screenshot: staging beku, render sekali, tandai siap
    SS.applyShot(g, shot);
    frame();
    window.__ready = true;
    return;
  }

  if (sim) {
    // mode sim: autopilot balapan penuh, hasil diekspos untuk verifikasi
    const result = SS.runSim(g);
    frame();
    window.__sim = {
      pos: result ? result.pos : null,
      kind: result ? result.kind : null,
      time: result ? +result.time.toFixed(2) : null,
      bestLap: result ? +result.bestLap.toFixed(2) : null,
      overtakes: result ? result.overtakes : null,
      topKmh: result ? result.topKmh : null
    };
    window.__ready = true;
    return;
  }

  // loop permainan normal: akumulasi dt tetap agar fisika stabil
  const DT = 1 / 60;
  let last = performance.now();
  let acc = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    acc += elapsed;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      SS.step(g, DT);
      acc -= DT;
      steps++;
    }
    if (steps === 5) acc = 0;
    frame();
    window.__ready = true;
  }

  requestAnimationFrame(loop);
})();
