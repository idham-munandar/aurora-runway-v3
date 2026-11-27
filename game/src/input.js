// Keyboard and mouse input: a single controls object the flight model reads.
// Arrows (or WASD) work the stick, R/F the throttle, Space the wheel brakes,
// G toggles the landing gear, Enter starts or restarts a sortie.

export function createInput(canvas) {
  const keys = new Set();
  const controls = {
    stickX: 0,      // -1..1 aileron (roll)
    stickY: 0,      // -1..1 elevator (pitch, +1 = pull back = climb)
    throttleDelta: 0,
    brake: false,
    gearToggle: false,
    confirm: false,
  };
  let mouseStick = null;

  addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.code === 'KeyG' && !keys.has('KeyG')) controls.gearToggle = true;
    if (event.code === 'Enter') controls.confirm = true;
    keys.add(event.code);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseStick = { x: clamp(nx * 1.4), y: clamp(-ny * 1.4) };
  });
  canvas.addEventListener('mouseleave', () => { mouseStick = null; });
  canvas.addEventListener('mousedown', () => { controls.confirm = true; });

  function clamp(v) { return Math.max(-1, Math.min(1, v)); }

  // Reads the live devices once per simulation step.
  function poll() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y += 1;   // pull: nose up
    if (keys.has('ArrowDown') || keys.has('KeyS')) y -= 1; // push: nose down
    if (mouseStick && (x === 0 && y === 0)) { x = mouseStick.x; y = mouseStick.y; }
    controls.stickX = x;
    controls.stickY = y;
    controls.throttleDelta = 0;
    if (keys.has('KeyR')) controls.throttleDelta += 1;
    if (keys.has('KeyF')) controls.throttleDelta -= 1;
    controls.brake = keys.has('Space');
    const out = { ...controls };
    controls.gearToggle = false;
    controls.confirm = false;
    return out;
  }

  return { poll, controls };
}
