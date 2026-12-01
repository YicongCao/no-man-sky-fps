import { TAU, tinted } from './terrain-mesh.js';
import { waterLevel, riverWidth, riverX } from './terrain-water.js';

// Small crushed basalt and glass aggregate, laid in drifts instead of a uniform
// scatter. Individual chips have a dark vertical edge and a lighter upper plane.
export function floodplainDetail(surface, height, rng) {
  const stones = [
    ['#634d61', '#99818a'],
    ['#80646a', '#c49c83'],
    ['#706373', '#b1a1a0'],
    ['#7a755f', '#a8a58c'],
  ];
  const sprouts = [
    ['#833f67', '#e197ae'],
    ['#6e435d', '#c77994'],
    ['#776747', '#c8ac7d'],
  ];
  function chip(x, z, size, palette) {
    const y = height(x, z);
    if (y < waterLevel - 0.02) return;
    const a = rng() * TAU,
      h = size * (0.23 + rng() * 0.18),
      stretch = 0.48 + rng() * 0.52;
    const base = [],
      top = [];
    const n = 5 + (rng() > 0.57 ? 1 : 0);
    for (let j = 0; j < n; j++) {
      const t = (TAU * j) / n,
        r = size * (0.75 + rng() * 0.3),
        dx = r * Math.cos(t),
        dz = r * Math.sin(t) * stretch;
      const vx = dx * Math.cos(a) - dz * Math.sin(a),
        vz = dz * Math.cos(a) + dx * Math.sin(a);
      base.push(surface.point(x + vx, y - 0.022, z + vz, palette[0]));
      top.push(
        surface.point(
          x + vx * 0.82,
          y + h * (0.7 + rng() * 0.3),
          z + vz * 0.82,
          tinted(palette[0], palette[1], 0.42 + rng() * 0.51),
        ),
      );
    }
    surface.bridge(base, top);
    const c = surface.point(x + 0.08 * size, y + h * 1.13, z, palette[1]);
    for (let j = 0; j < n; j++) surface.triangle(top[j], c, top[(j + 1) % n]);
  }
  function tuft(x, z, r, pal) {
    const y = height(x, z);
    if (y < waterLevel + 0.05) return;
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6 + rng() * 0.45,
        c = Math.cos(a),
        s = Math.sin(a),
        len = r * (0.5 + 0.66 * rng()),
        width = len * 0.2;
      surface.triangle(
        surface.point(x - s * width, y - 0.005, z + c * width, pal[0]),
        surface.point(x + c * len, y + len * (0.6 + rng() * 0.7), z + s * len, pal[1]),
        surface.point(x + s * width, y, z - c * width, pal[0]),
      );
    }
  }
  for (let i = 0; i < 490; i++) {
    const z = i < 170 ? -6 + rng() * 23 : -74 + rng() * 101;
    const x =
      i % 3 === 0
        ? riverX(z) + (rng() < 0.5 ? -1 : 1) * (riverWidth(z) + rng() * 1.5)
        : (rng() - 0.5) * (i < 170 ? 21 : 57);
    const span = 0.26 + rng() * 1.3,
      scale = 0.035 + rng() ** 2 * 0.15;
    const rocks = stones[Math.floor(rng() * stones.length)],
      leaves = sprouts[Math.floor(rng() * sprouts.length)];
    for (let j = 0; j < 11; j++) {
      const a = rng() * TAU,
        d = Math.sqrt(rng()) * span,
        px = x + d * Math.cos(a),
        pz = z + 0.42 * d * Math.sin(a);
      if (i % 3) chip(px, pz, scale * (0.22 + rng() * 0.95), rocks);
      else tuft(px, pz, 0.035 + rng() * 0.14, leaves);
    }
  }
}
