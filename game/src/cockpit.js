// The cockpit: a maroon-and-cream nose over a backlit instrument panel.
// Six flying instruments with moving needles, a compass tape, warning lamps
// and the big digital HUD readouts the checklist asks for — ALT, SPD, HDG.

import { altitudeFeet, headingDegrees, speedKnots } from './flight-model.js';

const INK = '#0d1117';
const LIT = '#aee6ff';
const AMBER = '#ffc46b';
const GREEN = '#69f0ae';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gaugeShell(ctx, x, y, r, label) {
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  face.addColorStop(0, '#1b2637');
  face.addColorStop(1, '#0a0f18');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#39424f';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(174,230,255,0.35)';
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(174,230,255,0.75)';
  ctx.font = `600 ${Math.max(9, r * 0.19)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.82);
}

function needle(ctx, x, y, angle, len, color = '#ff9046') {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * len * 0.18, y - Math.sin(angle) * len * 0.18);
  ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
  ctx.stroke();
  ctx.fillStyle = '#d7dee8';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
}

function ticks(ctx, x, y, r, from, to, count, format, color = LIT) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.font = `600 ${Math.max(8, r * 0.17)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  for (let i = 0; i < count; i++) {
    const a = from + (to - from) * (i / (count - 1));
    const x1 = x + Math.cos(a) * r * 0.82;
    const y1 = y + Math.sin(a) * r * 0.82;
    const x2 = x + Math.cos(a) * r * 0.95;
    const y2 = y + Math.sin(a) * r * 0.95;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (format) ctx.fillText(format(i), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 + 3);
  }
}

function drawAirspeed(ctx, x, y, r, knots) {
  gaugeShell(ctx, x, y, r, 'AIRSPEED');
  ticks(ctx, x, y, r, Math.PI * 0.75, Math.PI * 2.25, 9, (i) => String(i * 20));
  const a = Math.PI * 0.75 + (Math.min(knots, 160) / 160) * Math.PI * 1.5;
  needle(ctx, x, y, a, r * 0.8);
  ctx.fillStyle = GREEN;
  ctx.font = `bold ${r * 0.3}px 'Courier New', monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(knots)), x, y + r * 0.34);
}

function drawAltimeter(ctx, x, y, r, feet) {
  gaugeShell(ctx, x, y, r, 'ALTIMETER');
  ticks(ctx, x, y, r, -Math.PI / 2, Math.PI * 1.5, 10, (i) => String(i));
  const a = -Math.PI / 2 + ((feet % 1000) / 1000) * Math.PI * 2;
  needle(ctx, x, y, a, r * 0.82);
  const a2 = -Math.PI / 2 + ((feet % 10000) / 10000) * Math.PI * 2;
  needle(ctx, x, y, a2, r * 0.55, '#e8eef5');
  ctx.fillStyle = GREEN;
  ctx.font = `bold ${r * 0.28}px 'Courier New', monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(feet)).padStart(4, '0'), x, y + r * 0.36);
}

function drawArtificialHorizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3976b8';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r * 2);
  ctx.fillStyle = '#7d5a30';
  ctx.fillRect(-r, pitchPx, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (const off of [-0.5, -0.25, 0.25, 0.5]) {
    const ly = pitchPx + off * r * 1.2;
    ctx.beginPath(); ctx.moveTo(-r * 0.28, ly); ctx.lineTo(r * 0.28, ly); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#39424f';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // The fixed aeroplane symbol and the roll pointer.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x - r * 0.18, y + r * 0.14);
  ctx.moveTo(x + r * 0.55, y); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.18, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  const pa = -Math.PI / 2 - plane.roll;
  ctx.fillStyle = '#ffb054';
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(pa) * r * 0.86, y + Math.sin(pa) * r * 0.86);
  ctx.lineTo(x + Math.cos(pa + 0.16) * r * 0.68, y + Math.sin(pa + 0.16) * r * 0.68);
  ctx.lineTo(x + Math.cos(pa - 0.16) * r * 0.68, y + Math.sin(pa - 0.16) * r * 0.68);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(174,230,255,0.75)';
  ctx.font = `600 ${Math.max(9, r * 0.19)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 16);
}

function drawVsiAndRpm(ctx, x, y, r, plane) {
  gaugeShell(ctx, x, y, r, 'VERT SPEED');
  ticks(ctx, x, y, r, Math.PI * 0.8, Math.PI * 2.2, 5, (i) => String((i - 2) * 10));
  const fpm = plane.verticalSpeed * 196.85;
  const a = Math.PI * 1.5 + Math.max(-2000, Math.min(2000, fpm)) / 2000 * Math.PI * 0.7;
  needle(ctx, x, y, a, r * 0.8);
  // Throttle arc under the same glass: a lit band showing power.
  ctx.strokeStyle = 'rgba(174,230,255,0.4)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r * 0.52, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
  ctx.strokeStyle = plane.engineDead ? '#ff5040' : '#ffb054';
  ctx.beginPath(); ctx.arc(x, y, r * 0.52, Math.PI * 0.8, Math.PI * 0.8 + plane.throttle * Math.PI * 1.4); ctx.stroke();
}

function drawCompassTape(ctx, view, plane) {
  const { cx } = view;
  const y = 16;
  const w = 460;
  ctx.fillStyle = 'rgba(8,12,20,0.66)';
  roundRect(ctx, cx - w / 2, y, w, 44, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(174,230,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const hdg = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - w / 2 + 6, y, w - 12, 44); ctx.clip();
  ctx.fillStyle = LIT;
  ctx.font = `600 15px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const sx = cx + (deg - hdg > 180 ? deg - hdg - 360 : deg - hdg < -180 ? deg - hdg + 360 : deg - hdg) * 3.4;
    if (sx < cx - w / 2 || sx > cx + w / 2) continue;
    ctx.fillRect(sx - 0.75, y + 26, 1.5, d % 15 === 0 ? 10 : 5);
    if (deg % 30 === 0) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillText(names[deg] ?? String(deg / 10).padStart(2, '0'), sx, y + 20);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx, y + 46); ctx.lineTo(cx - 7, y + 58); ctx.lineTo(cx + 7, y + 58);
  ctx.closePath(); ctx.fill();
}

function hudBox(ctx, x, y, label, value, color = GREEN) {
  ctx.fillStyle = 'rgba(8,12,20,0.66)';
  roundRect(ctx, x, y, 196, 74, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(174,230,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(174,230,255,0.8)';
  ctx.font = '600 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y + 22);
  ctx.fillStyle = color;
  ctx.font = `bold 34px 'Courier New', monospace`;
  ctx.fillText(value, x + 14, y + 60);
}

function drawLamp(ctx, x, y, text, on, color) {
  ctx.fillStyle = on ? color : 'rgba(120,130,145,0.25)';
  roundRect(ctx, x, y, 86, 24, 5);
  ctx.fill();
  ctx.fillStyle = on ? '#10131a' : 'rgba(200,210,220,0.5)';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 43, y + 16);
}

export function drawCockpit(ctx, view, plane, hud) {
  const { W, H } = view;
  // Windshield pillars and the top frame.
  ctx.fillStyle = '#171a20';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.lineTo(58, 470); ctx.lineTo(0, 520);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W - 120, 0); ctx.lineTo(W - 58, 470); ctx.lineTo(W, 520);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 20);

  // The nose cowl and its spinning propeller, centre-low in the windshield.
  const propSpeed = plane.engineDead ? 0 : plane.throttle;
  ctx.save();
  ctx.translate(W / 2, 545);
  ctx.fillStyle = 'rgba(30,34,44,0.12)';
  ctx.beginPath(); ctx.ellipse(0, -60, 74, 74, 0, 0, Math.PI * 2); ctx.fill();
  if (propSpeed > 0.03) {
    ctx.strokeStyle = `rgba(25,25,30,${0.25 + propSpeed * 0.3})`;
    ctx.lineWidth = 10;
    const a = view.time * (6 + propSpeed * 46);
    for (const off of [0, Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a + off) * 14, -60 + Math.sin(a + off) * 14);
      ctx.lineTo(Math.cos(a + off) * 70, -60 + Math.sin(a + off) * 70);
      ctx.stroke();
    }
  }
  const cowl = ctx.createLinearGradient(0, -30, 0, 70);
  cowl.addColorStop(0, '#8c3a48');
  cowl.addColorStop(0.5, '#6e2434');
  cowl.addColorStop(1, '#471624');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(-190, 78);
  ctx.quadraticCurveTo(-150, -28, 0, -34);
  ctx.quadraticCurveTo(150, -28, 190, 78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9c9a8';
  ctx.fillRect(-190, 30, 380, 7);
  ctx.fillStyle = '#2c2f36';
  ctx.beginPath(); ctx.ellipse(0, -60, 17, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // The panel: a deep slab with a gently arched top edge.
  const panel = ctx.createLinearGradient(0, 520, 0, H);
  panel.addColorStop(0, '#232833');
  panel.addColorStop(0.12, '#171c26');
  panel.addColorStop(1, '#0b0e14');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 566);
  ctx.quadraticCurveTo(W * 0.28, 516, W * 0.5, 528);
  ctx.quadraticCurveTo(W * 0.72, 516, W, 566);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,107,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 566);
  ctx.quadraticCurveTo(W * 0.28, 516, W * 0.5, 528);
  ctx.quadraticCurveTo(W * 0.72, 516, W, 566);
  ctx.stroke();

  // Instruments, left to right: airspeed, attitude, altimeter, vert speed.
  drawAirspeed(ctx, 168, 668, 86, speedKnots(plane));
  drawArtificialHorizon(ctx, 472, 664, 92, plane);
  drawAltimeter(ctx, 776, 668, 86, altitudeFeet(plane));
  drawVsiAndRpm(ctx, 1080, 668, 86, plane);

  // Warning lamps and the fuel state, bottom left of the panel.
  drawLamp(ctx, 36, 762, 'STALL', plane.stalled, '#ff5040');
  drawLamp(ctx, 132, 762, 'GEAR DN', plane.gearDown, '#69f0ae');
  drawLamp(ctx, 228, 762, 'FUEL LOW', plane.fuel < 25, '#ffc46b');
  ctx.fillStyle = 'rgba(174,230,255,0.75)';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 330, 770);
  ctx.fillStyle = 'rgba(174,230,255,0.25)';
  roundRect(ctx, 330, 774, 150, 10, 5); ctx.fill();
  ctx.fillStyle = plane.fuel < 25 ? '#ff5040' : '#69f0ae';
  if (plane.fuel > 1) { roundRect(ctx, 330, 774, 150 * plane.fuel / 100, 10, 5); ctx.fill(); }

  // The yoke, tilting with the stick.
  ctx.save();
  ctx.translate(640, 806);
  ctx.rotate(plane.roll * 0.4);
  ctx.strokeStyle = '#05070a';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(-74, -26); ctx.lineTo(-26, -8); ctx.lineTo(0, -2); ctx.lineTo(26, -8); ctx.lineTo(74, -26);
  ctx.stroke();
  ctx.restore();

  // HUD: big digital altitude, speed and heading, and the compass tape.
  drawCompassTape(ctx, view, plane);
  hudBox(ctx, 30, 84, 'ALTITUDE', `${Math.round(altitudeFeet(plane))} FT`);
  hudBox(ctx, W - 226, 84, 'AIRSPEED', `${Math.round(speedKnots(plane))} KT`);
  hudBox(ctx, W - 226, 170, 'HEADING', `${String(Math.round(headingDegrees(plane))).padStart(3, '0')}°`, AMBER);

  // Mission line, centre screen.
  if (hud.message) {
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,20,0.55)';
    const tw = ctx.measureText(hud.message).width + 44;
    roundRect(ctx, view.cx - tw / 2, 96, tw, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe1a8';
    ctx.fillText(hud.message, view.cx, 129);
  }
  if (hud.sub) {
    ctx.font = '600 16px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(240,246,255,0.92)';
    ctx.fillText(hud.sub, view.cx, 168);
  }
}
