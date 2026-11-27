// The dawn sky: a graded dome, the low sun with its glare, and two mountain
// ridges that slide past as the aeroplane turns. Drawn inside the rolled
// world frame, so the whole sky leans with the wings.

const SUN_AZIMUTH = 0.62; // radians east of north: the sun sits up the valley

function ridgeHeight(x, seed) {
  return 26 + 18 * Math.sin(x * 0.011 + seed) + 12 * Math.sin(x * 0.023 + seed * 2.7) + 6 * Math.sin(x * 0.052 + seed * 5.1);
}

export function drawSky(ctx, view) {
  const { W, horizonY, focal, plane } = view;
  const grad = ctx.createLinearGradient(0, horizonY - 620, 0, horizonY + 30);
  grad.addColorStop(0, '#274069');
  grad.addColorStop(0.45, '#5f87b4');
  grad.addColorStop(0.78, '#d99a5b');
  grad.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = grad;
  ctx.fillRect(-W * 0.6, horizonY - 700, W * 2.2, 760);

  // The sun: bearing relative to the nose decides where it hangs.
  let rel = SUN_AZIMUTH - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const sunX = view.cx + Math.tan(rel) * focal;
  const sunY = horizonY - focal * 0.115;
  if (Math.abs(rel) < 1.35) {
    const glare = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 340);
    glare.addColorStop(0, 'rgba(255,236,190,0.85)');
    glare.addColorStop(0.25, 'rgba(255,196,110,0.38)');
    glare.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glare;
    ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(sunX, sunY, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,0.5)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();
  }

  // Mountain ridges, far then near, scrolling with heading.
  for (const [seed, color, base, amp] of [[1.7, 'rgba(84,102,140,0.75)', 26, 1], [4.3, 'rgba(58,72,105,0.9)', 6, 1.35]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    const shift = -plane.heading * 260 * amp;
    ctx.moveTo(-W * 0.6, horizonY + 2);
    for (let sx = -W * 0.6; sx <= W * 1.6; sx += 14) {
      ctx.lineTo(sx, horizonY - ridgeHeight(sx - shift, seed) * amp + base);
    }
    ctx.lineTo(W * 1.6, horizonY + 2);
    ctx.closePath();
    ctx.fill();
  }
  return { sunX, sunY };
}
