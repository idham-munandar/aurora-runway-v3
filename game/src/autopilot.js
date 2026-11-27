// The autopilot: a steady club pilot who flies the whole sortie — departure,
// every ring, the approach and the flare — through the same controls a
// player uses. The game flies it in its demo, and the play-test asks it to
// prove the course can actually be completed.

import { FAR_RUNWAY, RINGS } from './world-course.js';
import { ROTATE_SPEED } from './flight-model.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createAutopilot() {
  let gearAsked = false;
  let approachStage = 'final'; // final | climb | downwind | base

  function steerTo(plane, tx, tz, tAlt, cruiseThrottle) {
    const dx = tx - plane.x;
    const dz = tz - plane.z;
    const dist = Math.hypot(dx, dz);
    const desiredHeading = Math.atan2(dx, dz);
    const headingError = wrapAngle(desiredHeading - plane.heading);
    const stickX = clamp(headingError * 1.5, -1, 1);
    // Aim the nose at a point a little above or below the target altitude.
    const altError = tAlt - plane.alt;
    const desiredPitch = clamp(altError * 0.0035 - (plane.verticalSpeed * 0.012), -0.22, 0.26);
    const stickY = clamp((desiredPitch - plane.pitch) * 3.4, -1, 1);
    const throttle = clamp(cruiseThrottle + (30 - plane.speed) * 0.01, 0.15, 1);
    return { stickX, stickY, throttle, dist };
  }

  // mission: { phase: 'takeoff' | 'circuit' | 'approach', nextRing: number }
  function fly(plane, mission) {
    const controls = { stickX: 0, stickY: 0, throttleDelta: 0, brake: false, gearToggle: false, confirm: false };
    let desiredThrottle = plane.throttle;

    if (mission.phase === 'takeoff') {
      desiredThrottle = 1;
      controls.stickY = plane.speed > ROTATE_SPEED - 2 ? clamp((0.17 - plane.pitch) * 3.4, -1, 1) : 0;
      controls.stickX = clamp((0 - plane.x) * 0.02, -0.3, 0.3);
      if (!plane.onGround && plane.alt > 22 && !gearAsked) { controls.gearToggle = true; gearAsked = true; }
    } else if (mission.phase === 'circuit') {
      const ring = RINGS[mission.nextRing];
      const s = steerTo(plane, ring.x, ring.z, ring.alt, 0.86);
      controls.stickX = s.stickX;
      controls.stickY = s.stickY;
      desiredThrottle = clamp(0.5 + (46 - plane.speed) * 0.045, 0.1, 1); // ring pace: tight turns beat raw speed
    } else {
      // Approach, flown as a proper circuit: ride the glidepath in, and if
      // the strip is missed, climb away, fly downwind and come back — the
      // heading always chases a far point, never a near one, so no orbiting.
      const rw = FAR_RUNWAY;
      const distT = rw.zFrom - plane.z;
      if (approachStage === 'final' && ((distT < -30 && plane.alt > 25) || (plane.z > rw.zTo + 60 && plane.alt > 3))) approachStage = 'climb';
      if (approachStage === 'climb' && plane.alt > 165) approachStage = 'downwind';
      if (approachStage === 'downwind' && plane.z < rw.zFrom - 800) approachStage = 'base';
      if (approachStage === 'base' && Math.abs(plane.x - rw.x) < 260 && distT > 600) approachStage = 'final';

      if (approachStage === 'climb') {
        const s = steerTo(plane, rw.x + 550, rw.zTo + 500, 185, 1);
        controls.stickX = s.stickX; controls.stickY = s.stickY; desiredThrottle = 1;
      } else if (approachStage === 'downwind') {
        const s = steerTo(plane, rw.x - 550, rw.zFrom - 1100, 175, 0.9);
        controls.stickX = s.stickX; controls.stickY = s.stickY; desiredThrottle = s.throttle;
      } else if (approachStage === 'base') {
        const s = steerTo(plane, rw.x, rw.zFrom - 800, 110, 0.7);
        controls.stickX = s.stickX; controls.stickY = s.stickY; desiredThrottle = s.throttle;
      } else {
        // Final: heading chases the threshold itself; pitch rides the glide.
        const desiredHeading = Math.atan2(rw.x - plane.x, Math.max(300, distT));
        const headingError = wrapAngle(desiredHeading - plane.heading);
        controls.stickX = clamp(headingError * 1.5, -1, 1);
        const glideAlt = Math.max(0, distT * 0.079);
        const targetAlt = distT > 2400 ? 190 : glideAlt;
        // Aim a touch under the glidepath: the pitch loop settles into a
        // parallel descent, and the bias is what closes the last metres.
        const aimAlt = distT > 0 ? targetAlt - 9 : targetAlt;
        const flaring = plane.alt < 12 && distT > -900;
        const desiredPitch = flaring
          ? clamp(-0.9 / Math.max(plane.speed, 15), -0.06, 0.02) + 0.01 // settle, don't float
          : clamp((aimAlt - plane.alt) * 0.006 - plane.verticalSpeed * 0.009, -0.22, 0.24);
        controls.stickY = clamp((desiredPitch - plane.pitch) * 3.4, -1, 1);
        const targetSpeed = distT < 1500 ? 30 : 44;
        desiredThrottle = flaring ? 0 : clamp(0.3 + (targetSpeed - plane.speed) * 0.035, 0, 0.85);
        if (plane.alt < 130 && !plane.gearDown) controls.gearToggle = true;
        controls.brake = plane.onGround;
      }
    }
    controls.throttleDelta = clamp((desiredThrottle - plane.throttle) * 5, -1, 1);
    return controls;
  }

  function reset() { gearAsked = false; approachStage = 'final'; }
  return { fly, reset };
}
