import { Specimen, TAU, mix, tinted, tube } from './terrain-mesh.js';

export function parasol(rng, blue = false) {
  const model = new Specimen(),
    { body, light } = model;
  const phase = rng() * TAU;
  const stalk = (t) => [0.13 * Math.sin(t * 2.6) - 0.055 * t, t * 0.83, 0.095 * t * t];
  let last;
  for (const [t, radius] of [
    [-0.03, 0.2],
    [0.08, 0.128],
    [0.22, 0.084],
    [0.46, 0.066],
    [0.76, 0.084],
    [0.94, 0.12],
    [1, 0.17],
  ]) {
    const center = stalk(t),
      ring = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU;
      const ridge = (0.5 + 0.5 * Math.sin(a * 7 + t * 2)) ** 3;
      const r = radius * (0.8 + 0.45 * ridge);
      ring.push(
        body.point(
          center[0] + Math.cos(a) * r,
          center[1],
          center[2] + Math.sin(a) * r,
          tinted('#583c64', '#d2a899', 0.15 + 0.7 * ridge),
        ),
      );
    }
    if (last) body.bridge(last, ring);
    last = ring;
  }
  const c = stalk(1);
  const edge = (a) => 0.59 * (1 + 0.045 * Math.sin(3 * a + phase) + 0.026 * Math.sin(7 * a + 1));
  function cap(t, a, upper) {
    const r = t * edge(a),
      x = r * Math.cos(a),
      z = r * Math.sin(a) * 0.94;
    const tilt = x * 0.115 - z * 0.095 + t * t * 0.018 * Math.sin(a * 5 + phase);
    const y = upper
      ? 0.873 + 0.19 * (1 - t ** 1.55) ** 0.75
      : 0.785 + 0.088 * Math.sin(t * 1.56) - 0.051 * (1 - t) * Math.sin(t * Math.PI);
    return [c[0] + x, y + tilt, c[2] + z];
  }
  const colors = blue
    ? ['#3b477f', '#5541a3', '#5357cb', '#7c9bf1', '#b5caff']
    : ['#65345e', '#783b82', '#9d54af', '#c175bc', '#edaae0'];
  for (const upper of [false, true]) {
    let prev;
    const steps = upper
      ? [
          [0.003, 1],
          [0.16, 2],
          [0.4, 1],
          [0.64, 2],
          [0.77, 1],
          [0.91, 3],
          [0.98, 4],
          [1, 2],
        ]
      : [
          [0.09, 0],
          [0.25, 0],
          [0.55, 1],
          [0.86, 1],
          [1, 3],
        ];
    for (const [t, col] of steps) {
      const ring = [];
      for (let k = 0; k < 72; k++) {
        const a = (TAU * (upper ? -k : k)) / 72;
        const p = cap(t, a, upper);
        const groove = 0.5 + 0.5 * Math.cos(a * 36);
        if (!upper) p[1] -= 0.024 * groove * Math.sin(t * Math.PI);
        const base = upper ? colors[col] : groove > 0.5 ? '#9865bb' : '#392f61';
        ring.push(
          body.point(
            ...p,
            tinted(
              base,
              upper ? '#bb86d9' : '#5355b1',
              0.12 + 0.2 * Math.sin(a * 11 + 3 * t + phase) ** 2,
            ),
          ),
        );
      }
      if (prev) body.bridge(prev, ring);
      prev = ring;
    }
  }
  // Thin curved lamellae split near the perimeter. A smaller inlaid filament
  // on each keel catches light even when viewed against the dark underside.
  for (let k = 0; k < 45; k++) {
    const a = (k * TAU) / 45,
      offset = rng() * 0.025;
    const start = k % 3 === 0 ? 0.38 : 0.15 + rng() * 0.07;
    let prev;
    for (const t of [start, mix(start, 1, 0.3), 0.7, 0.91, 0.982]) {
      const angle = a + 0.09 * (1 - t) + offset,
        width = 0.008 + 0.009 * Math.sin(t * Math.PI);
      const row = [-1, 0, 1].map((d, i) => {
        const p = cap(t, angle + d * width, false);
        p[1] -= 0.009 + (i === 1 ? 0.03 : 0.016) * Math.sin(t * Math.PI);
        return light.point(...p, i === 1 ? (k % 5 ? '#7db9ff' : '#a3f6ff') : '#8268cc');
      });
      if (prev) light.bridge(prev, row, false);
      prev = row;
    }
  }
  for (let i = 0; i < 29; i++) {
    const a = rng() * TAU,
      t = 0.22 + rng() * 0.69,
      radius = 0.006 + rng() ** 2 * 0.022;
    const p = cap(t, a, true),
      id = body.point(p[0], p[1] + 0.005, p[2], '#ebc4de');
    let lastEdge;
    for (let j = 0; j <= 7; j++) {
      const b = (j / 7) * TAU,
        dx = radius * Math.cos(b),
        dz = radius * Math.sin(b) * 0.7;
      const q = body.point(
        p[0] + dx,
        p[1] + 0.0035 - 0.34 * (dx * Math.cos(a) + dz * Math.sin(a)),
        p[2] + dz,
        '#e1a5ce',
      );
      if (j) body.triangle(id, q, lastEdge);
      lastEdge = q;
    }
  }
  // Small pearl-shaped sporophores sit directly on the gill tips: a broken ring
  // of phosphor, not long straight tassels below the mushroom silhouette.
  for (let i = 0; i < 28; i++) {
    const a = rng() * TAU,
      p = cap(0.62 + rng() * 0.34, a, false),
      r = 0.0035 + rng() * 0.004;
    const c = light.point(p[0], p[1] - r * 1.8, p[2], '#bcefff');
    let prev;
    for (let k = 0; k <= 5; k++) {
      const b = (k * TAU) / 5,
        v = light.point(p[0] + r * Math.cos(b), p[1] - 0.002, p[2] + r * Math.sin(b), '#868fda');
      if (k) light.triangle(c, prev, v);
      prev = v;
    }
  }
  return model;
}

export function leaves(rng, palette, tall = false, distant = false) {
  const m = new Specimen(),
    count = distant ? 9 : tall ? 13 : 16;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + rng() * 0.55,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const r = 0.16 + rng() * 0.71,
      h = (tall ? 1.1 : 0.83) * (0.45 + rng() * 0.65) * (1.2 - 0.4 * r);
    const width = (tall ? 0.078 : 0.051) * (0.5 + rng());
    const offset = rng() * 0.09,
      bend = (rng() - 0.5) * 0.44;
    if (distant) {
      const b = m.body.point(
        dx * offset - dz * width * 0.32,
        0,
        dz * offset + dx * width * 0.32,
        palette[0],
      );
      const c = m.body.point(
        dx * offset + dz * width * 0.32,
        0,
        dz * offset - dx * width * 0.32,
        palette[0],
      );
      const l = m.body.point(
        dx * r * 0.38 - dz * width,
        h * 0.7,
        dz * r * 0.38 + dx * width,
        palette[1],
      );
      const n = m.body.point(
        dx * r * 0.38 + dz * width,
        h * 0.69,
        dz * r * 0.38 - dx * width,
        palette[1],
      );
      const p = m.body.point(dx * r - dz * bend, h, dz * r + dx * bend, palette[2]);
      m.body.quad(b, l, n, c);
      m.body.triangle(l, p, n);
      continue;
    }
    let prev;
    for (const t of [0, 0.36, 0.71, 1]) {
      const reach = r * (0.13 * t + 0.87 * t * t) + offset,
        twist = bend * t * t;
      const x = dx * reach - dz * twist,
        z = dz * reach + dx * twist;
      const y = h * Math.sin(t * (tall ? 1.62 : 1.93)) - 0.012,
        w = width * (0.03 + Math.sin(Math.PI * t ** 0.77));
      const row = [
        m.body.point(x - dz * w, y, z + dx * w, tinted(palette[0], palette[1], t)),
        m.body.point(
          x - dx * w * 0.4,
          y + w * 0.37,
          z - dz * w * 0.4,
          tinted(palette[1], palette[2], t),
        ),
        m.body.point(x + dz * w, y, z - dx * w, tinted(palette[0], palette[2], t * 0.84)),
      ];
      if (prev) m.body.bridge(prev, row, false);
      prev = row;
    }
  }
  return m;
}

export function candelabra(rng) {
  const m = new Specimen();
  function finger(x, y, z, a, h, r, level) {
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const end = [x + dx * h * 0.46, y + h, z + dz * h * 0.46];
    const elbow = [x + dx * h * 0.43, y + h * 0.35, z + dz * h * 0.43];
    tube(
      m.body,
      [[x, y, z], elbow, [end[0], y + h * 0.83, end[2]], end],
      [r, r * 0.69, r * 0.48, r * 0.12],
      ['#7d3d76', '#a64a80', '#ea879e', '#ffc7ab'],
      6,
    );
    if (level) {
      finger(elbow[0], elbow[1], elbow[2], a + 1.1 + rng(), h * 0.52, r * 0.57, level - 1);
      finger(x + dx * h * 0.25, y + h * 0.23, z + dz * h * 0.25, a - 1.6, h * 0.48, r * 0.61, level - 1);
    }
  }
  for (let i = 0; i < 5; i++)
    finger(0, 0, 0, (i * TAU) / 5 + rng(), 0.46 + rng() * 0.68, 0.059 + rng() * 0.026, 2);
  return m;
}

export function crystalGarden(rng, aqua) {
  const m = new Specimen();
  const faces = aqua
    ? ['#326180', '#4798ae', '#9fe4e1', '#55babc', '#54799f']
    : ['#64457a', '#8b64af', '#d4a3f5', '#a87bc9', '#57688c'];
  const glint = aqua ? '#adffed' : '#eed1ff';
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996,
      r = i ? 0.17 + rng() * 0.4 : 0,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const h = i ? 0.32 + rng() * 0.68 : 1.25,
      w = 0.1 + h * 0.09,
      lean = 0.07 + r * 0.64;
    const dx = Math.cos(a) * lean,
      dz = Math.sin(a) * lean,
      spin = rng() * TAU;
    for (let k = 0; k < 5; k++) {
      const p = (n, y) => [
        x + dx * y + Math.cos(spin + (n * TAU) / 5) * w,
        y * h,
        z + dz * y + Math.sin(spin + (n * TAU) / 5) * w,
      ];
      const u = 0.7 + 0.045 * Math.sin((k * TAU) / 5),
        v = 0.7 + 0.045 * Math.sin(((k + 1) * TAU) / 5);
      const e = p(k, u),
        f = p(k + 1, v),
        color = faces[(i + k) % 5];
      const j0 = m.body.point(...p(k, -0.05), faces[0]),
        j1 = m.body.point(...p(k + 1, -0.05), faces[0]);
      const j2 = m.body.point(...e, color),
        j3 = m.body.point(...f, color);
      m.body.quad(j0, j2, j3, j1);
      const tip = [x + dx * 1.4, h, z + dz * 1.4];
      m.body.triangle(j2, m.body.point(...tip, tinted(color, glint, 0.4)), j3);
      if ((k + i) % 4 === 0) {
        const off = p(k + 0.065, u);
        m.light.triangle(
          m.light.point(...tip, glint),
          m.light.point(...off, color),
          m.light.point(...e, glint),
        );
      }
    }
  }
  return m;
}
