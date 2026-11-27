// Boot and frame loop for Daybreak Circuit: owns the canvas, the fixed-step
// clock and the resize behaviour, and hands every frame to the game module.

import { createGame } from './game.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');

const game = createGame(canvas, ctx);

// Fixed-step simulation (120 steps a second) so the flight model behaves the
// same on every machine; rendering happens once per animation frame.
const STEP = 1 / 120;
let accumulator = 0;
let lastStamp = performance.now();

function frame(now) {
  let elapsed = (now - lastStamp) / 1000;
  lastStamp = now;
  if (elapsed > 0.25) elapsed = 0.25; // a stalled tab must not teleport the plane
  accumulator += elapsed;
  while (accumulator >= STEP) {
    game.step(STEP);
    accumulator -= STEP;
  }
  game.draw();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Test and screenshot hooks: the page's own harness drives these from the URL.
window.__daybreak = game;
