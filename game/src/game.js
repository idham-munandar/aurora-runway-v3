// Daybreak Circuit, the game itself: a dawn sortie in three acts — depart
// Home Field, thread eight glowing rings down the valley, and put her back
// on the Harbour Strip before the fuel runs dry. This module owns the state
// machine, the scoring and the drawing order; the model, the world and the
// cockpit each own their own craft.

import { createAeroplane, stepAeroplane, altitudeFeet, TOUCHDOWN_MAX_SINK, TOUCHDOWN_MAX_SPEED } from './flight-model.js';
import { FAR_RUNWAY, HOME_RUNWAY, RINGS } from './world-course.js';
import { drawSky } from './sky-renderer.js';
import { drawWorld } from './terrain-renderer.js';
import { drawCockpit } from './cockpit.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createAutopilot } from './autopilot.js';

const W = 1280;
const H = 800;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createGame(canvas, ctx) {
  const input = createInput(canvas);
  const audio = createAudio();
  const params = new URLSearchParams(location.search);
  const shotName = params.get('shot');
  const testMode = params.get('test') === '1';

  const game = {
    state: 'title', // title | fly | done
    plane: createAeroplane(),
    phase: 'takeoff',
    ringState: RINGS.map(() => 'pending'),
    prev: { x: 0, z: 0, alt: 0 },
    wasAirborne: false,
    time: 0,
    sortieSeconds: 0,
    score: 0,
    flash: '',
    flashUntil: 0,
    result: null,
    best: 0,
    step,
    draw,
    snapshot,
  };

  function ringsPassed() { return game.ringState.filter((s) => s === 'passed').length; }
  function nextRing() { return game.ringState.indexOf('pending'); }

  function snapshot() {
    return { phase: game.phase, nextRing: nextRing() === -1 ? RINGS.length - 1 : nextRing() };
  }

  function startSortie() {
    game.plane = createAeroplane();
    game.phase = 'takeoff';
    game.ringState = RINGS.map(() => 'pending');
    game.wasAirborne = false;
    game.sortieSeconds = 0;
    game.score = 0;
    game.result = null;
    game.state = 'fly';
    game.prev = { x: game.plane.x, z: game.plane.z, alt: game.plane.alt };
  }

  function flash(text, seconds = 2.2) {
    game.flash = text;
    game.flashUntil = game.time + seconds;
  }

  function checkRingCrossing() {
    const i = nextRing();
    if (i === -1) return;
    const ring = RINGS[i];
    const p = game.plane;
    if (game.prev.z < ring.z && p.z >= ring.z) {
      const f = (ring.z - game.prev.z) / Math.max(0.001, p.z - game.prev.z);
      const crossX = game.prev.x + (p.x - game.prev.x) * f;
      const crossAlt = game.prev.alt + (p.alt - game.prev.alt) * f;
      const miss = Math.hypot(crossX - ring.x, crossAlt - ring.alt);
      if (miss <= ring.radius) {
        game.ringState[i] = 'passed';
        game.score += 150;
        flash(`RING ${i + 1} — CLEAN! +150`);
        audio.ringChime();
      } else {
        game.ringState[i] = 'missed';
        flash(`RING ${i + 1} MISSED`);
      }
      if (nextRing() === -1) {
        game.phase = 'approach';
        flash('ALL RINGS FLOWN — LAND AT HARBOUR STRIP', 3.2);
      }
    }
  }

  function evaluateTouchdown() {
    const p = game.plane;
    const sink = -p.verticalSpeed;
    let runway = null;
    for (const rw of [HOME_RUNWAY, FAR_RUNWAY]) {
      if (Math.abs(p.x - rw.x) <= rw.width / 2 + 8 && p.z >= rw.zFrom - 20 && p.z <= rw.zTo + 20) runway = rw;
    }
    const aligned = Math.cos(p.heading) > 0.86;
    let landed = false;
    let reason = '';
    if (!p.gearDown) reason = 'THE GEAR WAS STILL UP';
    else if (!runway) reason = 'SHE CAME DOWN OFF THE STRIP';
    else if (!aligned) reason = 'SHE TOUCHED DOWN SIDEWAYS';
    else if (sink > TOUCHDOWN_MAX_SINK) reason = 'A HARD IMPACT — THE STRUTS GAVE WAY';
    else if (p.speed > TOUCHDOWN_MAX_SPEED) reason = 'TOO FAST — SHE RAN OUT OF RUNWAY';
    else if (Math.abs(p.roll) > 0.2) reason = 'A WING DROPPED AT THE LAST MOMENT';
    else landed = true;

    if (landed) {
      const quality = clamp(400 - sink * 55 - Math.max(0, p.speed - 30) * 4 - Math.abs(p.x - runway.x) * 4, 40, 400);
      const timeBonus = Math.max(0, 360 - Math.round(game.sortieSeconds));
      const fuelBonus = Math.round(p.fuel) * 2;
      game.score += Math.round(quality) + timeBonus + fuelBonus;
      game.result = {
        landed: true,
        title: `DOWN SAFE AT ${runway.name}`,
        lines: [
          `Rings threaded: ${ringsPassed()} of ${RINGS.length}  (+${ringsPassed() * 150})`,
          `Landing quality: +${Math.round(quality)}  ·  time bonus: +${timeBonus}  ·  fuel bonus: +${fuelBonus}`,
          `Flight time ${Math.floor(game.sortieSeconds / 60)}:${String(Math.floor(game.sortieSeconds % 60)).padStart(2, '0')}  ·  fuel left ${Math.round(p.fuel)}%`,
        ],
      };
      audio.fanfare();
    } else {
      game.result = { landed: false, title: 'THE SORTIE ENDS IN THE VALLEY', lines: [reason, `Rings threaded: ${ringsPassed()} of ${RINGS.length}  ·  score stands at ${game.score}`] };
    }
    game.state = 'done';
    game.best = Math.max(game.best, game.score);
    audio.thud();
  }

  function step(dt, controlsOverride) {
    game.time += dt;
    if (testMode && game.testDone) return;
    const controls = controlsOverride ?? input.poll();
    if (controls.confirm) audio.wake();

    if (game.state === 'title') {
      if (controls.confirm && !shotName) startSortie();
      return;
    }
    if (game.state === 'done') {
      // A landed aeroplane rolls to a stop; a crashed one just sits there.
      if (game.result?.landed && game.plane.speed > 0) {
        stepAeroplane(game.plane, { ...controls, throttleDelta: -1, brake: true, stickX: 0, stickY: 0 }, dt);
      }
      if (controls.confirm && !shotName) startSortie();
      return;
    }
    if (shotName) return; // a composed scene: only the clock and the prop move

    const p = game.plane;
    game.prev = { x: p.x, z: p.z, alt: p.alt };
    if (controls.gearToggle) p.gearDown = !p.gearDown;
    stepAeroplane(p, controls, dt);
    audio.update(p, dt);

    if (!p.onGround) {
      game.wasAirborne = true;
      game.sortieSeconds += dt;
      if (game.phase === 'takeoff') game.phase = 'circuit';
    }
    checkRingCrossing();
    if (game.wasAirborne && p.alt <= 0 && p.verticalSpeed <= 0.01 && !p.onGround) {
      p.onGround = true;
      evaluateTouchdown();
    } else if (game.wasAirborne && p.alt <= 0 && p.onGround) {
      evaluateTouchdown();
    }
  }

  function hudInfo() {
    const p = game.plane;
    if (game.state === 'title') return { message: '', sub: '' };
    if (game.time < game.flashUntil) return { message: game.flash, sub: '' };
    if (game.state === 'done') return { message: '', sub: '' };
    if (game.phase === 'takeoff') {
      return { message: 'DEPARTURE — HOME FIELD', sub: p.speed < 24 ? 'R TO FULL POWER — PULL BACK AT 50 KT' : 'PULL BACK — CLIMB AWAY' };
    }
    if (game.phase === 'circuit') {
      const i = nextRing();
      if (i === -1) return { message: 'TURN FOR HOME', sub: '' };
      const ring = RINGS[i];
      const dist = Math.max(0, Math.round(ring.z - p.z));
      const altHint = p.alt < ring.alt - 12 ? 'CLIMB' : p.alt > ring.alt + 12 ? 'DESCEND' : 'LEVEL — HOLD HER THERE';
      return { message: `RING ${i + 1} OF ${RINGS.length}`, sub: `${dist} M AHEAD · RING AT ${Math.round(ring.alt * 3.281)} FT · ${altHint}` };
    }
    const glideAlt = Math.max(0, (FAR_RUNWAY.zFrom - p.z) * 0.079);
    let sub = 'ON THE GLIDE — HOLD HER STEADY';
    if (!p.gearDown && p.alt < 220) sub = 'LOWER THE GEAR — PRESS G';
    else if (p.alt > glideAlt + 14) sub = 'TOO HIGH — EASE THE POWER OFF';
    else if (p.alt < glideAlt - 14 && p.z < FAR_RUNWAY.zFrom) sub = 'TOO LOW — ADD POWER';
    return { message: 'FINAL — HARBOUR STRIP', sub };
  }

  function panel(x, y, w, h, title, lines, accent) {
    ctx.fillStyle = 'rgba(7,10,16,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe1a8';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(title, W / 2, y + 62);
    ctx.font = '17px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(238,244,252,0.94)';
    lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 108 + i * 27));
  }

  function draw() {
    const p = game.plane;
    const view = {
      W, H, cx: W / 2,
      horizonY: 348 + p.pitch * 560,
      focal: 660,
      plane: p,
      time: game.time,
      nextRing: Math.max(0, nextRing()),
      ringsPassed: ringsPassed(),
    };
    ctx.save();
    ctx.translate(view.cx, view.horizonY);
    ctx.rotate(-p.roll * 0.8);
    ctx.translate(-view.cx, -view.horizonY);
    drawSky(ctx, view);
    drawWorld(ctx, view);
    ctx.restore();

    drawCockpit(ctx, view, p, hudInfo());

    if (game.state === 'title') {
      panel(240, 120, 800, 300, 'DAYBREAK CIRCUIT', [
        'A dawn rally down the valley: depart Home Field, thread eight glowing',
        'rings over the fields and the river, and land on the Harbour Strip.',
        '',
        'R / F — throttle      ARROWS or MOUSE — stick      G — gear      SPACE — brakes',
        'Mind your fuel, mind your speed, and put her down gently.',
        '',
        'PRESS ENTER TO FLY',
      ], 'rgba(255,196,107,0.65)');
    }
    if (game.state === 'done' && game.result) {
      panel(240, 120, 800, 250, game.result.title, [
        ...game.result.lines,
        '',
        `SCORE ${game.score}${game.best > game.score ? `  ·  BEST ${game.best}` : ''}`,
        'PRESS ENTER TO FLY AGAIN',
      ], game.result.landed ? 'rgba(105,240,174,0.6)' : 'rgba(255,80,64,0.6)');
    }
    // Score chip, bottom right, always visible in flight.
    if (game.state === 'fly') {
      ctx.fillStyle = 'rgba(8,12,20,0.66)';
      ctx.beginPath(); ctx.roundRect(W - 226, H - 44, 196, 34, 8); ctx.fill();
      ctx.fillStyle = '#ffe1a8';
      ctx.font = 'bold 17px Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`SCORE ${game.score}`, W - 210, H - 21);
    }
  }

  // --- Composed scenes for the screenshots (the game's own states) ---
  function setupScene(name) {
    const p = game.plane;
    game.state = 'fly';
    if (name === 'takeoff') {
      Object.assign(p, { x: 0, z: -40, alt: 6, speed: 29, throttle: 0.95, pitch: 0.13, roll: 0, heading: 0, fuel: 93, gearDown: true, onGround: false, verticalSpeed: 3.5 });
      game.phase = 'takeoff';
    } else if (name === 'rings') {
      Object.assign(p, { x: 150, z: 2560, alt: 118, speed: 47, throttle: 0.8, pitch: -0.01, roll: -0.16, heading: 0.24, fuel: 74, gearDown: false, onGround: false, verticalSpeed: -0.5 });
      game.ringState = ['passed', 'passed', 'passed', 'pending', 'pending', 'pending', 'pending', 'pending'];
      game.phase = 'circuit';
      game.score = 450;
    } else if (name === 'coast') {
      Object.assign(p, { x: -350, z: 3950, alt: 210, speed: 52, throttle: 0.75, pitch: -0.03, roll: 0.3, heading: -0.05, fuel: 58, gearDown: false, onGround: false, verticalSpeed: -0.4 });
      game.ringState = ['passed', 'passed', 'passed', 'passed', 'passed', 'pending', 'pending', 'pending'];
      game.phase = 'circuit';
      game.score = 750;
    } else if (name === 'approach') {
      Object.assign(p, { x: 48, z: 6400, alt: 44, speed: 30, throttle: 0.28, pitch: -0.06, roll: 0.03, heading: -0.01, fuel: 31, gearDown: true, onGround: false, verticalSpeed: -2.2 });
      game.ringState = RINGS.map(() => 'passed');
      game.phase = 'approach';
      game.score = 1200;
    }
  }

  if (shotName) setupScene(shotName);

  // --- The play-test: the autopilot flies the whole sortie, fast, headless ---
  game.runPlaytest = function runPlaytest() {
    const pilot = createAutopilot();
    startSortie();
    const dt = 1 / 60;
    let steps = 0;
    const maxSteps = 60 * 560;
    const trace = [];
    while (game.state !== 'done' && steps < maxSteps) {
      const controls = pilot.fly(game.plane, snapshot());
      step(dt, controls);
      steps++;
      if (steps % 300 === 0) {
        const p = game.plane;
        trace.push(`t=${Math.round(steps * dt)} ${game.phase} z=${Math.round(p.z)} x=${Math.round(p.x)} alt=${Math.round(p.alt)} spd=${Math.round(p.speed)} fuel=${Math.round(p.fuel)} rings=${ringsPassed()}/${game.ringState.filter((s) => s !== 'pending').length}`);
      }
    }
    game.testDone = true;
    const outcome = {
      finished: game.state === 'done',
      landed: Boolean(game.result?.landed),
      title: game.result?.title ?? 'DID NOT FINISH',
      rings: ringsPassed(),
      score: game.score,
      simSeconds: Math.round(steps * dt),
      fuelLeft: Math.round(game.plane.fuel),
      trace: trace.filter((_, i) => i % 2 === 0 || i > trace.length - 8),
    };
    const el = document.getElementById('test-result');
    if (el) el.textContent = `PLAYTEST ${JSON.stringify(outcome)}`;
    document.title = `PLAYTEST landed=${outcome.landed} rings=${outcome.rings} score=${outcome.score}`;
    return outcome;
  };

  if (testMode) game.runPlaytest();

  return game;
}
