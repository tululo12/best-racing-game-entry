// Keyboard and touch input. Held keys give steering and braking; one-shot
// presses (start, boost, restart) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted
// twice. Both event.key and event.code are honoured: a real keyboard sends
// both, an automated one may send only the key name.
//
// Touch: the on-canvas buttons are the controls. The left and right pads at
// the bottom corners steer while held, the BOOST pad fires the boost, and
// the START pill on the title screen (and anywhere on the results screen)
// confirms. The pads sit low so they never cover the HUD along the top.

export const ACTION_CONFIRM = 1;
export const ACTION_BOOST = 2;
export const ACTION_RESTART = 4;

const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D']);
const BRAKE_KEYS = new Set(['ArrowDown', 's', 'S']);
const LEFT_CODES = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_CODES = new Set(['ArrowRight', 'KeyD']);
const BRAKE_CODES = new Set(['ArrowDown', 'KeyS']);

/** Touch pad geometry in logical pixels, shared with the HUD that draws them. */
export const TOUCH = {
  left: { x: 92, y: 648, r: 54 },
  right: { x: 232, y: 648, r: 54 },
  boost: { x: 1176, y: 648, r: 58 },
  startPill: { x: 640, y: 340, w: 420, h: 76 },
};

function inPad(pad, x, y) {
  const dx = x - pad.x;
  const dy = y - pad.y;
  return dx * dx + dy * dy <= pad.r * pad.r;
}

function inPill(x, y) {
  const p = TOUCH.startPill;
  return Math.abs(x - p.x) <= p.w / 2 && Math.abs(y - p.y) <= p.h / 2;
}

export function createInput(canvas, view) {
  let left = false;
  let right = false;
  let brake = false;
  let actions = 0;
  const touchHeld = { left: false, right: false };
  const pointers = new Map();

  function pressConfirm() {
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key ?? '';
    const code = event.code ?? '';
    if (LEFT_KEYS.has(key) || LEFT_CODES.has(code)) left = true;
    else if (RIGHT_KEYS.has(key) || RIGHT_CODES.has(code)) right = true;
    else if (BRAKE_KEYS.has(key) || BRAKE_CODES.has(code)) brake = true;
    else if (key === 'Enter' || code === 'Enter' || code === 'NumpadEnter') {
      if (!event.repeat) pressConfirm();
    } else if (key === ' ' || key === 'Spacebar' || code === 'Space') {
      if (!event.repeat) actions |= ACTION_BOOST | ACTION_CONFIRM;
    } else if (key === 'r' || key === 'R' || code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key ?? '';
    const code = event.code ?? '';
    if (LEFT_KEYS.has(key) || LEFT_CODES.has(code)) left = false;
    else if (RIGHT_KEYS.has(key) || RIGHT_CODES.has(code)) right = false;
    else if (BRAKE_KEYS.has(key) || BRAKE_CODES.has(code)) brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    brake = false;
    touchHeld.left = false;
    touchHeld.right = false;
    pointers.clear();
  });

  function logical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  }

  function refreshTouch() {
    touchHeld.left = false;
    touchHeld.right = false;
    for (const p of pointers.values()) {
      if (inPad(TOUCH.left, p.x, p.y)) touchHeld.left = true;
      if (inPad(TOUCH.right, p.x, p.y)) touchHeld.right = true;
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = logical(event);
    pointers.set(event.pointerId, p);
    if (inPad(TOUCH.boost, p.x, p.y)) actions |= ACTION_BOOST;
    else if (inPill(p.x, p.y)) pressConfirm();
    else if (!inPad(TOUCH.left, p.x, p.y) && !inPad(TOUCH.right, p.x, p.y)) pressConfirm();
    refreshTouch();
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, logical(event));
    refreshTouch();
  });
  const release = (event) => {
    pointers.delete(event.pointerId);
    refreshTouch();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    steer() {
      return ((right || touchHeld.right) ? 1 : 0) - ((left || touchHeld.left) ? 1 : 0);
    },
    /** True while the brake is held. */
    braking() {
      return brake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True while a touch pad is held, so the HUD can light it. */
    padHeld(name) {
      return name === 'left' ? touchHeld.left : name === 'right' ? touchHeld.right : false;
    },
  };
}

/** A neutral input frame, for the title demo and the screenshot staging. */
export function idleInput() {
  return { steer: 0, brake: false, boost: false };
}
