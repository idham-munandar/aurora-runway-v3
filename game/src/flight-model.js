// The flight model: one small aeroplane, arcade-true physics. Speed, pitch,
// roll, heading, altitude and fuel advance here and nowhere else, so the
// renderer, the autopilot and the play-test all fly the same aeroplane.

export const ROTATE_SPEED = 26;      // m/s, pull back past this on the roll
export const STALL_SPEED = 21;       // m/s, below this the wing stops helping
export const TOUCHDOWN_MAX_SINK = 3.6;
export const TOUCHDOWN_MAX_SPEED = 44;

export function createAeroplane() {
  return {
    x: 0, z: -330, alt: 0,            // metres; the course runs toward +z
    heading: 0,                       // radians, 0 = +z (north), + = turning right
    pitch: 0, roll: 0,                // radians
    speed: 0,                         // m/s forward
    verticalSpeed: 0,                 // m/s, + = climbing
    throttle: 0,                      // 0..1
    fuel: 100,                        // percent
    gearDown: true,
    onGround: true,
    stalled: false,
    engineDead: false,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepAeroplane(plane, controls, dt) {
  // Throttle and fuel: an empty tank means a gliding aeroplane.
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) { plane.fuel = 0; plane.engineDead = true; }
  const power = plane.engineDead ? 0 : plane.throttle;
  if (!plane.engineDead && !plane.onGround) plane.fuel = Math.max(0, plane.fuel - power * dt * 0.17);
  if (!plane.engineDead && plane.onGround) plane.fuel = Math.max(0, plane.fuel - power * dt * 0.05);

  // Stick to attitude: the aeroplane answers at every speed, a touch slower slow.
  const authority = clamp(plane.speed / 30, 0.25, 1);
  const targetPitch = controls.stickY * 0.42;
  const targetRoll = controls.stickX * 1.05;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * (plane.onGround ? 1.2 : 2.6) * authority + dt * 0.4);
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2 * authority + dt * 0.4);
  if (plane.onGround) plane.roll *= Math.max(0, 1 - dt * 6);

  // Heading follows the bank: a coordinated turn, faster when steep and slow.
  if (!plane.onGround) {
    const turnRate = (9.81 * Math.tan(plane.roll)) / Math.max(plane.speed, 12);
    plane.heading += clamp(turnRate, -0.55, 0.55) * dt;
  }

  // Along-track speed: thrust against drag, gravity helping or hindering.
  const thrust = power * 7.2;
  const drag = 0.0016 * plane.speed * plane.speed + (plane.gearDown ? 0.35 : 0.05);
  let accel = thrust - drag - 5.4 * Math.sin(plane.pitch);
  if (plane.onGround) {
    accel = thrust - 0.25 - (controls.brake ? 4.5 : 0) - 0.004 * plane.speed * plane.speed;
    if (plane.speed < ROTATE_SPEED) plane.pitch = Math.min(plane.pitch, 0.03);
  }
  plane.speed = Math.max(0, plane.speed + accel * dt);

  // Vertical: the flight path follows pitch while the wing holds; below the
  // stall the nose-heavy sink grows until speed returns.
  plane.stalled = !plane.onGround && plane.speed < STALL_SPEED;
  let climb = plane.speed * Math.sin(plane.pitch);
  if (plane.stalled) climb -= (STALL_SPEED - plane.speed) * 0.55;
  if (plane.onGround) climb = plane.speed > ROTATE_SPEED && plane.pitch > 0.05 ? climb : 0;
  plane.verticalSpeed = climb;
  plane.alt += climb * dt;

  // Liftoff and touchdown are decided by the caller through alt and onGround.
  if (plane.onGround && plane.alt > 0.4) plane.onGround = false;
  if (plane.alt <= 0) { plane.alt = 0; }

  // Travel in the heading frame.
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  return plane;
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function speedKnots(plane) { return plane.speed * 1.944; }
export function altitudeFeet(plane) { return plane.alt * 3.281; }
