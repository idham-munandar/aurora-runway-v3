// The world of Daybreak Circuit: a dawn valley running north. One procedural
// terrain function paints patchwork fields, a winding river, a coastal town
// and the sea; the course data places two runways and eight glowing rings.

export const HOME_RUNWAY = { x: 0, zFrom: -480, zTo: 360, width: 30, name: 'HOME FIELD' };
export const FAR_RUNWAY = { x: 40, zFrom: 6860, zTo: 7700, width: 30, name: 'HARBOUR STRIP' };

// Eight rings on a gentle S-curve north: fly them in order, then land far.
export const RINGS = [];
for (let i = 0; i < 8; i++) {
  RINGS.push({
    x: 430 * Math.sin(i * 0.85),
    z: 980 + i * 660,
    alt: 150 + 65 * Math.sin(i * 1.25 + 0.6),
    radius: 30,
  });
}
export const COURSE_END_Z = 7700;

// Deterministic hash noise: the valley looks the same on every visit.
function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const FIELD_PALETTE = [
  '#5d8f3e', '#6fa34a', '#7fae4e', '#4e7d35',
  '#8aa653', '#a9a05a', '#b5a468', '#679a44',
  '#59853c', '#93a24f', '#c2b280', '#71a047',
];

export function riverCenterX(z) { return 300 * Math.sin(z * 0.0011) - 140; }
export function coastEdgeX(z) { return 1180 - z * 0.075; } // sea eats in from the east

function runwayAt(x, z) {
  for (const rw of [HOME_RUNWAY, FAR_RUNWAY]) {
    if (Math.abs(x - rw.x) < rw.width / 2 + 26 && z > rw.zFrom - 60 && z < rw.zTo + 60) return rw;
  }
  return null;
}

// The colour of the ground at a world point, before lighting and haze.
export function terrainColorAt(x, z) {
  const rw = runwayAt(x, z);
  if (rw) {
    if (Math.abs(x - rw.x) < rw.width / 2 && z > rw.zFrom && z < rw.zTo) return '#3c4148'; // asphalt
    return '#557f36'; // mown apron grass
  }
  const coast = coastEdgeX(z);
  if (x > coast + 130) return '#1d5f73';            // open sea
  if (x > coast) return '#d9c08a';                  // beach sand
  const river = Math.abs(x - riverCenterX(z));
  if (river < 46) return '#2e6f8e';                 // the river
  if (river < 62) return '#c9b078';                 // its banks
  if (isTownGround(x, z)) return '#968d7a';         // town streets
  const cell = 130;
  const ix = Math.floor(x / cell);
  const iz = Math.floor(z / cell);
  const h = hash2(ix, iz);
  let color = FIELD_PALETTE[Math.floor(h * FIELD_PALETTE.length)];
  // A hedgerow line darkens the seams of the patchwork.
  const fx = Math.abs(((x % cell) + cell) % cell);
  const fz = Math.abs(((z % cell) + cell) % cell);
  if (fx < 4 || fz < 4) color = '#3f6128';
  return color;
}

export function isTownGround(x, z) {
  return (x > -560 && x < -190 && z > 2350 && z < 3350) || (x > 210 && x < 430 && z > 6050 && z < 6650);
}

// Scenery features, placed once with the seeded hash: houses with rooftops in
// two towns, pine trees in clusters, and a lighthouse where the coast bends.
export const FEATURES = [];
(function scatterFeatures() {
  let n = 0;
  const rand = () => hash2(n++, 7919);
  // Town houses: rows along streets.
  for (const town of [{ x0: -540, x1: -210, z0: 2400, z1: 3300 }, { x0: 230, x1: 410, z0: 6100, z1: 6600 }]) {
    for (let z = town.z0; z < town.z1; z += 46) {
      for (let x = town.x0; x < town.x1; x += 42) {
        if (rand() < 0.24) continue;
        FEATURES.push({
          kind: 'house', x: x + rand() * 10 - 5, z: z + rand() * 10 - 5,
          w: 13 + rand() * 7, h: 7 + rand() * 5,
          wall: ['#e8dcc3', '#dfc9a8', '#e3e0d5', '#d8b48f'][Math.floor(rand() * 4)],
          roof: ['#a34d38', '#8c4433', '#b05a3c', '#74584a'][Math.floor(rand() * 4)],
        });
      }
    }
  }
  // Pines: clusters away from the river, the runways and the towns.
  for (let i = 0; i < 900; i++) {
    const x = (rand() - 0.5) * 2100;
    const z = rand() * 8200 - 500;
    if (Math.abs(x - riverCenterX(z)) < 90) continue;
    if (runwayAt(x, z)) continue;
    if (isTownGround(x, z)) continue;
    if (x > coastEdgeX(z) - 30) continue;
    FEATURES.push({ kind: 'tree', x, z, h: 10 + rand() * 9 });
  }
  FEATURES.push({ kind: 'lighthouse', x: coastEdgeX(7050) + 60, z: 7050, h: 34 });
})();

// Runway furniture: edge lights every 60 m, threshold bars and centreline.
export function runwayLights(runway) {
  const lights = [];
  for (let z = runway.zFrom; z <= runway.zTo; z += 60) {
    lights.push({ x: runway.x - runway.width / 2 - 3, z });
    lights.push({ x: runway.x + runway.width / 2 + 3, z });
  }
  return lights;
}

export function ringIndexAt(plane) {
  // The next ring the aeroplane has not yet crossed.
  for (let i = 0; i < RINGS.length; i++) {
    if (plane.z < RINGS[i].z + 4) return i;
  }
  return RINGS.length;
}
