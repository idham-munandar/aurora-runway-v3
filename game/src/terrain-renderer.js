// The valley floor and everything standing on it: patchwork ground strips
// sampled from the terrain function, the two runways with their lights, the
// towns, the pines, the lighthouse, the rings and the clouds — all projected
// from the aeroplane's own position, far to near.

import { FEATURES, HOME_RUNWAY, FAR_RUNWAY, RINGS, coastEdgeX, runwayLights, terrainColorAt } from './world-course.js';

const HAZE = '242,196,141';

export function createProjector(view) {
  const { plane, focal, cx, horizonY } = view;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  // The eye never sits below 2.2 m: on the ground roll the world must still
  // spread out below the horizon, exactly as drawGround assumes.
  const camAlt = Math.max(plane.alt, 2.2);
  // forward vector (sinH, cosH), right vector (cosH, -sinH) in (x, z)
  return function project(x, z, alt = 0) {
    const rx = x - plane.x;
    const rz = z - plane.z;
    const forward = rx * sinH + rz * cosH;
    const right = rx * cosH - rz * sinH;
    if (forward < 6) return null;
    const s = focal / forward;
    return {
      x: cx + right * s,
      y: horizonY + (camAlt - alt) * s,
      scale: s,
      forward,
    };
  };
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Ground: horizontal strips, each a row of lateral cells coloured by the
// terrain function, growing coarser with distance so the far valley is cheap.
export function drawGround(ctx, view) {
  const { plane, focal, cx, horizonY, H } = view;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const camAlt = Math.max(plane.alt, 2.2);
  let y = horizonY + 1;
  let step = 2;
  while (y < H + 40) {
    const d = (camAlt * focal) / Math.max(1, y - horizonY); // distance of this row
    const latStep = Math.max(14, d * 0.06);
    const maxLat = d * 1.15 + 60;
    ctx.beginPath();
    let current = null;
    for (let lat = -maxLat; lat < maxLat; lat += latStep) {
      const wx = plane.x + sinH * d + cosH * lat;
      const wz = plane.z + cosH * d - sinH * lat;
      const color = terrainColorAt(wx, wz);
      if (color !== current) {
        if (current !== null) ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        current = color;
      }
      const sx = cx + (lat * focal) / d;
      const sw = (latStep * focal) / d + 1.5;
      ctx.rect(sx, y, sw, step + 1);
    }
    if (current !== null) ctx.fill();
    y += step;
    step *= 1.055;
  }
  // Distance haze: a warm veil thickest at the horizon.
  const haze = ctx.createLinearGradient(0, horizonY, 0, horizonY + (H - horizonY) * 0.62);
  haze.addColorStop(0, `rgba(${HAZE},0.5)`);
  haze.addColorStop(1, `rgba(${HAZE},0)`);
  ctx.fillStyle = haze;
  ctx.fillRect(-view.W * 0.6, horizonY, view.W * 2.2, (H - horizonY) * 0.62);
}

function drawRunway(ctx, view, project, runway) {
  const { plane } = view;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  // A corner behind the eye projects to nothing; clip it to a point on the
  // same strip edge a few metres ahead, so the strip still draws when the
  // aeroplane is sitting on it.
  const edge = (xe, z) => {
    const p = project(xe, z);
    if (p) return p;
    if (Math.abs(cosH) < 0.05) return null;
    return project(xe, plane.z + (10 - (xe - plane.x) * sinH) / cosH);
  };
  const c0 = edge(runway.x - runway.width / 2, runway.zFrom);
  const c1 = edge(runway.x + runway.width / 2, runway.zFrom);
  const c2 = edge(runway.x + runway.width / 2, runway.zTo);
  const c3 = edge(runway.x - runway.width / 2, runway.zTo);
  if (!c2 && !c3) return;
  const near = [c0, c1].filter(Boolean);
  const far = [c2, c3].filter(Boolean);
  if (near.length && far.length) {
    ctx.fillStyle = '#3a3f46';
    ctx.beginPath();
    ctx.moveTo(near[0].x, near[0].y);
    for (const p of near.slice(1)) ctx.lineTo(p.x, p.y);
    for (const p of far.reverse()) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();
  }
  // Threshold bars and centreline dashes.
  ctx.fillStyle = 'rgba(245,245,240,0.92)';
  const t0 = project(runway.x - runway.width / 2 + 3, runway.zFrom + 14);
  const t1 = project(runway.x + runway.width / 2 - 3, runway.zFrom + 14);
  if (t0 && t1) {
    const bars = 6;
    for (let i = 0; i < bars; i++) {
      const bx = t0.x + (t1.x - t0.x) * (i / bars);
      const bw = (t1.x - t0.x) / bars * 0.45;
      ctx.fillRect(bx, t0.y - 2 * t0.scale * 0.14, bw, Math.max(1.5, 9 * t0.scale * 0.14));
    }
  }
  for (let z = runway.zFrom + 60; z < runway.zTo - 30; z += 55) {
    const a = project(runway.x - 1.1, z);
    const b = project(runway.x + 1.1, z + 22);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x) + 1, Math.abs(b.y - a.y) + 1);
  }
  // Edge lights: warm dots that bloom as you near.
  for (const light of runwayLights(runway)) {
    const p = project(light.x, light.z);
    if (!p || p.forward > 1500) continue;
    const r = Math.max(1.1, 2.6 * p.scale * 0.14);
    ctx.fillStyle = 'rgba(255,190,90,0.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98f';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  // PAPI lights beside the far threshold: two white, two red when on slope.
  const papiBase = project(runway.x - runway.width / 2 - 12, runway.zFrom + 30);
  if (papiBase && papiBase.forward < 1600) {
    const cols = ['#ffffff', '#ffffff', '#ff4b3e', '#ff4b3e'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(papiBase.x + i * 7 * papiBase.scale * 0.2 + i * 4, papiBase.y, Math.max(1.4, 2 * papiBase.scale * 0.2), 0, Math.PI * 2); ctx.fill();
    });
  }
}

function drawHouse(ctx, p, f) {
  const w = f.w * p.scale;
  const h = f.h * p.scale;
  if (w < 2.5) { ctx.fillStyle = f.wall; ctx.fillRect(p.x - 1, p.y - 2, 2, 2); return; }
  const side = w * 0.34;
  ctx.fillStyle = shade(f.wall, 0.82); // side wall
  ctx.beginPath();
  ctx.moveTo(p.x + w / 2, p.y - h * 0.62);
  ctx.lineTo(p.x + w / 2 + side, p.y - h * 0.62 - side * 0.3);
  ctx.lineTo(p.x + w / 2 + side, p.y - side * 0.3);
  ctx.lineTo(p.x + w / 2, p.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = f.wall; // front wall
  ctx.fillRect(p.x - w / 2, p.y - h * 0.62, w, h * 0.62);
  ctx.fillStyle = f.roof; // roof: a lit slope and its ridge
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2 - w * 0.08, p.y - h * 0.62);
  ctx.lineTo(p.x, p.y - h);
  ctx.lineTo(p.x + w / 2 + side, p.y - h * 0.62 - side * 0.3);
  ctx.lineTo(p.x + w / 2 + w * 0.08, p.y - h * 0.62);
  ctx.closePath(); ctx.fill();
  if (w > 9) { // one lit window: the town is waking up
    ctx.fillStyle = '#ffca7a';
    ctx.fillRect(p.x - w * 0.22, p.y - h * 0.42, Math.max(1, w * 0.13), Math.max(1, h * 0.16));
  }
}

function drawTree(ctx, p, f) {
  const h = f.h * p.scale;
  if (h < 3) { ctx.fillStyle = '#2c4f24'; ctx.fillRect(p.x - 1, p.y - 3, 2, 3); return; }
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(p.x - Math.max(0.6, h * 0.03), p.y - h * 0.3, Math.max(1.2, h * 0.06), h * 0.3);
  ctx.fillStyle = '#2f5527';
  for (const [dy, rw] of [[0.28, 0.30], [0.52, 0.22], [0.74, 0.13]]) {
    ctx.beginPath();
    ctx.moveTo(p.x - h * rw, p.y - h * dy);
    ctx.lineTo(p.x + h * rw, p.y - h * dy);
    ctx.lineTo(p.x, p.y - h * (dy + 0.3));
    ctx.closePath(); ctx.fill();
  }
}

function drawLighthouse(ctx, p, f, time) {
  const h = f.h * p.scale;
  const w = Math.max(2, h * 0.16);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#c33d31' : '#f2ede2';
    ctx.fillRect(p.x - w / 2, p.y - h + (h / 4) * i, w, h / 4);
  }
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
  ctx.fillStyle = `rgba(255,224,150,${0.35 * pulse})`;
  ctx.beginPath(); ctx.arc(p.x, p.y - h - w * 0.2, w * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9ad';
  ctx.beginPath(); ctx.arc(p.x, p.y - h - w * 0.2, Math.max(1.2, w * 0.42), 0, Math.PI * 2); ctx.fill();
}

export function drawFeatures(ctx, view, project) {
  const { plane } = view;
  const drawn = [];
  for (const f of FEATURES) {
    const dz = f.z - plane.z;
    if (dz < -40 || dz > 4200) continue;
    const p = project(f.x, f.z);
    if (!p) continue;
    if (p.x < -120 || p.x > view.W + 120) continue;
    drawn.push([p, f]);
  }
  drawn.sort((a, b) => b[0].forward - a[0].forward);
  for (const [p, f] of drawn) {
    if (f.kind === 'house') drawHouse(ctx, p, f);
    else if (f.kind === 'tree') drawTree(ctx, p, f);
    else if (f.kind === 'lighthouse') drawLighthouse(ctx, p, f, view.time);
  }
}

export function drawRings(ctx, view, project, nextRing, passedCount) {
  RINGS.forEach((ring, i) => {
    const p = project(ring.x, ring.z, ring.alt);
    if (!p || p.forward > 4200) return;
    const r = ring.radius * p.scale;
    if (r < 3) return;
    const isNext = i === nextRing;
    const done = i < passedCount;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(view.time * 5) : 1;
    if (isNext) { // a translucent portal fill so the target reads instantly
      ctx.fillStyle = `rgba(255,190,60,${0.13 * pulse})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = Math.max(2, r * 0.11);
    ctx.strokeStyle = done ? 'rgba(90,220,120,0.5)' : isNext ? `rgba(255,190,60,${0.35 * pulse})` : 'rgba(70,200,215,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.28, r * 1.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.6, r * 0.075);
    ctx.strokeStyle = done ? '#5adc78' : isNext ? '#ffc23e' : 'rgba(120,225,235,0.75)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r, 0, 0, Math.PI * 2); ctx.stroke();
    // Checker marks around the rim make the ring read at a glance.
    ctx.fillStyle = isNext ? '#fff0c0' : 'rgba(200,240,245,0.8)';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.4;
      ctx.fillRect(p.x + Math.cos(a) * r - r * 0.035, p.y + Math.sin(a) * r - r * 0.035, r * 0.07, r * 0.07);
    }
  });
}

const CLOUDS = [];
for (let i = 0; i < 30; i++) {
  const h = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1;
  const h2 = Math.abs(Math.sin(i * 311.7) * 12543.8) % 1;
  CLOUDS.push({ x: (h - 0.5) * 3200, z: h2 * 8600 - 300, alt: 300 + (h * 160), size: 90 + h2 * 130 });
}

export function drawClouds(ctx, view, project) {
  ctx.fillStyle = 'rgba(255,244,230,0.55)';
  for (const c of CLOUDS) {
    const p = project(c.x, c.z, c.alt);
    if (!p || p.forward > 5200) continue;
    const s = c.size * p.scale;
    if (s < 6) continue;
    for (const [ox, oy, os] of [[0, 0, 1], [-0.5, 0.08, 0.62], [0.5, 0.1, 0.7], [0.1, -0.14, 0.55]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, s * os, s * os * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Sun glitter on the sea: short warm streaks that keep the water alive.
function drawGlitter(ctx, view, project) {
  const { plane } = view;
  ctx.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const h1 = Math.abs(Math.sin(i * 39.7) * 24634.3) % 1;
    const h2 = Math.abs(Math.sin(i * 91.3) * 9871.7) % 1;
    const gz = plane.z + 200 + h1 * 4200;
    const gx = coastEdgeX(gz) + 150 + h2 * 700;
    const p = project(gx, gz);
    if (!p) continue;
    const len = 4 + h2 * 13 * p.scale;
    ctx.strokeStyle = `rgba(255,216,150,${0.05 + h1 * 0.12})`;
    ctx.lineWidth = Math.max(1, 1.5 * p.scale);
    ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
  }
}

export function drawWorld(ctx, view) {
  const project = createProjector(view);
  drawGround(ctx, view);
  drawGlitter(ctx, view, project);
  drawRunway(ctx, view, project, HOME_RUNWAY);
  drawRunway(ctx, view, project, FAR_RUNWAY);
  drawFeatures(ctx, view, project);
  drawClouds(ctx, view, project);
  drawRings(ctx, view, project, view.nextRing, view.ringsPassed);
}
