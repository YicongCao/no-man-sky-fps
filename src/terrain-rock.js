import * as THREE from 'three';
import { Specimen, TAU, clamp, mix, noise, tinted, tube } from './terrain-mesh.js';

// Draw sediment beds, mica chips and chipped vertical joints in world space.
// The broad masses remain legible at distance; the fine marks resolve up close.
export function basaltMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 stoneXYZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n stoneXYZ=position;\n#ifdef USE_INSTANCING\n stoneXYZ=(instanceMatrix*vec4(stoneXYZ,1.)).xyz;\n#endif',
      );
    shader.fragmentShader =
      `varying vec3 stoneXYZ;
      float stoneHash(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
      float striation(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(stoneHash(i),stoneHash(i+vec2(1,0)),f.x),mix(stoneHash(i+vec2(0,1)),stoneHash(i+1.),f.x),f.y);}
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 p=stoneXYZ;vec2 q=vec2(p.x+p.z*.63,p.y+.09*p.z);
      float fold=striation(q*vec2(.45,.24))+.35*striation(q*vec2(1.4,.83));
      float bed=q.y+fold*.69+.19*sin(q.x*.79);
      float broad=striation(vec2(q.x*.24,bed*2.3));
      float lamina=striation(vec2(q.x*2.6,bed*10.));
      float fiss=smoothstep(.90,1.,sin(bed*15.6+fold))*(.3+.70*lamina);
      float joint=1.-smoothstep(.045,.11,abs(sin(q.x*1.38+p.z*.55+fold*1.48+striation(q*1.1)*.68)));
      float chip=stoneHash(floor(q*vec2(3.8,7.5)+striation(q*3.)*.82));
      diffuseColor.rgb*=.77+.35*broad+.14*lamina-.23*fiss-.17*joint*smoothstep(.33,.59,broad)+.11*chip;
      diffuseColor.rgb+=vec3(.022,.012,.019)*smoothstep(.68,.90,lamina);`,
      );
  };
  return mat;
}

const strata = [
  [0, '#423c53'],
  [0.1, '#51415b'],
  [0.16, '#654c66'],
  [0.19, '#5a485b'],
  [0.22, '#987171'],
  [0.25, '#624856'],
  [0.42, '#785767'],
  [0.48, '#aa797d'],
  [0.5, '#614b60'],
  [0.57, '#7e606b'],
  [0.64, '#987474'],
  [0.67, '#705363'],
  [0.78, '#937177'],
  [0.81, '#be9087'],
  [0.83, '#7d6168'],
  [0.93, '#ab8581'],
  [0.96, '#776668'],
  [1, '#ad9987'],
];

export function boulder(rng) {
  const m = new Specimen(),
    n = 11,
    phase = rng() * TAU;
  const radii = Array.from({ length: n }, () => 0.77 + rng() * 0.3);
  let prev;
  for (const [h, r, col] of [
    [-0.16, 0.68, '#4e4656'],
    [0.1, 1, '#674f62'],
    [0.27, 0.96, '#79616c'],
    [0.32, 0.93, '#9b7777'],
    [0.36, 0.94, '#6f5863'],
    [0.56, 0.82, '#987977'],
    [0.71, 0.66, '#ae8d81'],
    [0.78, 0.3, '#bba591'],
  ]) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        grain = noise(i + 0.3, h * 2.5 + phase);
      ring.push(
        m.body.point(
          Math.cos(a) * r * radii[i] + 0.18 * h,
          h + 0.075 * Math.sin(a * 2 + phase) + 0.08 * Math.sin(a + phase) * r,
          Math.sin(a) * r * radii[i],
          tinted(col, '#a18d94', grain * 0.25),
        ),
      );
    }
    if (prev) m.body.bridge(prev, ring);
    prev = ring;
  }
  const top = m.body.point(0.14, 0.81, 0, '#b6a294');
  for (let i = 0; i < n; i++) m.body.triangle(prev[i], top, prev[(i + 1) % n]);
  return m;
}

// Angular blocks with an irregular but consistent footprint through successive
// strata. Overhanging lips and fluting run around the full structure.
export function mesa(body, x, y, z, rx, height, rz, phase, floating = false) {
  const sides = 27,
    rings = [];
  for (let j = 0; j < strata.length; j++) {
    const [t, col] = strata[j],
      ring = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU,
        c = Math.cos(a),
        s = Math.sin(a);
      const shape =
        1 +
        0.1 * Math.sin(a * 3 + phase) +
        0.065 * Math.cos(a * 7 - phase) +
        0.055 * Math.sin(a * 11 + phase);
      const ledge = 0.032 * Math.sin(t * 31 + phase) + (j === 13 || j === 4 ? 0.052 : 0);
      const r = floating ? 0.14 + 0.9 * t ** 0.57 + ledge : 1.04 - 0.2 * t + ledge;
      const vertical =
        (0.025 * Math.sin(a * 3 + phase) + 0.019 * Math.cos(a * 9 + phase)) * (0.2 + 0.8 * t);
      const sx = Math.sign(c) * Math.abs(c) ** 0.76,
        sz = Math.sign(s) * Math.abs(s) ** 0.76;
      const grain = noise(i * 0.43 + phase, t * 2.7);
      ring.push(
        body.point(
          x + rx * (sx * shape * r + 0.12 * t),
          y + height * (t + vertical + 0.038 * c * t),
          z + rz * sz * r * shape,
          tinted(col, '#423b59', grain * 0.37),
        ),
      );
    }
    if (j) body.bridge(rings[j - 1], ring);
    rings.push(ring);
  }
  const crown = body.point(x + rx * 0.12, y + height * 1.025, z, '#a89988');
  for (let k = 0; k < sides; k++) body.triangle(rings.at(-1)[k], crown, rings.at(-1)[(k + 1) % sides]);
}

export function rockArch(body, light, x, y, z, span, height, depth, phase) {
  const n = 39;
  function sample(s, t, face) {
    const crown =
      0.83 +
      0.13 * Math.sin(s * Math.PI) +
      0.055 * Math.sin(s * 8.0 + phase) +
      0.022 * Math.sin(s * 41 + phase);
    const q = clamp((s - 0.095) / 0.81),
      arch = Math.sin(q * Math.PI);
    const base =
      -0.16 +
      0.83 * arch ** 0.56 +
      0.05 * Math.sin(12 * s + phase) * arch +
      0.024 * Math.sin(s * 44) * arch;
    const wrinkle =
      0.048 * Math.sin(s * 35 + phase) + 0.045 * Math.cos(s * 17) + 0.018 * Math.sin(s * 73 + phase);
    const cut = 0.044 * Math.cos(t * 26 + phase) + 0.018 * Math.sin(t * 72);
    const zCurve = 0.17 * Math.sin(s * 7 + phase) + 0.13 * Math.sin(s * 12);
    return [
      x + (s - 0.5) * span + 0.19 * depth * Math.sin(s * 6 + phase) * (1 - t),
      y + height * mix(base, crown, t),
      z + depth * (zCurve + face * (0.51 + wrinkle + cut)),
    ];
  }
  for (const face of [-1, 1]) {
    let prev;
    for (const [t, col] of strata) {
      const row = [];
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        row.push(
          body.point(
            ...sample(s, t, face),
            tinted(col, '#50475e', 0.1 + 0.32 * noise(s * 13 + phase, t * 1.8 + face)),
          ),
        );
      }
      if (prev) face === 1 ? body.bridge(row, prev, false) : body.bridge(prev, row, false);
      prev = row;
    }
  }
  for (const t of [0, 1]) {
    let prev;
    for (let k = 0; k <= 6; k++) {
      const f = k / 3 - 1,
        row = [];
      for (let i = 0; i <= n; i++) {
        const s = i / n,
          p = sample(s, t, f),
          grain = noise(s * 11 + phase, k * 0.63);
        p[1] += (1 - Math.abs(f)) * (t ? 0.07 : -0.045) * height * (0.4 + grain);
        row.push(
          body.point(
            ...p,
            t ? tinted('#8a7883', '#b5a68b', grain) : tinted('#594156', '#9f698a', grain * 0.72),
          ),
        );
      }
      if (prev) t ? body.bridge(prev, row, false) : body.bridge(row, prev, false);
      prev = row;
    }
  }
  for (const s of [0, 1]) {
    let prev;
    for (const [t, col] of strata) {
      const row = [-1, 1].map((f) => body.point(...sample(s, t, f), col));
      if (prev) body.bridge(prev, row, false);
      prev = row;
    }
  }
  // Exposed mineral seams follow fractured joints in the abutments.
  for (const s of [0.1, 0.15, 0.82, 0.865]) {
    let prev;
    for (let j = 0; j < 8; j++) {
      const t = 0.09 + j * 0.088,
        ss = s + 0.027 * Math.sin(t * 8 + phase) + 0.007 * Math.sin(j * 2.2);
      const p = sample(ss, t, 1);
      p[2] += 0.2;
      const w = 0.035 + 0.08 * Math.sin((j / 7) * Math.PI);
      const row = [
        light.point(p[0] - w, p[1], p[2], '#9d68bd'),
        light.point(p[0] + w, p[1], p[2], '#dca1e9'),
      ];
      if (prev) light.bridge(prev, row, false);
      prev = row;
    }
  }
  return (s, f = 0) => sample(s, 1, f);
}

export function distantPeaks(groupSurface, rng) {
  for (const [radius, count, scale, near, far] of [
    [182, 185, 30, '#878db2', '#a2aec6'],
    [127, 156, 21, '#756f9a', '#a295b2'],
  ]) {
    let prev;
    const peaks = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * TAU;
      const mass = noise(Math.cos(a) * 6 + 11, Math.sin(a) * 6 + 2);
      const top = scale * (0.21 + 0.72 * mass + 0.26 * rng() ** 2);
      return { a, top, r: radius * (0.96 + 0.06 * rng()) };
    });
    for (const t of [0, 0.5, 0.75, 1]) {
      const row = peaks.map(({ a, top, r }) => {
        const slant = (0.07 * Math.sin(a * 9) + 0.04 * Math.cos(a * 7)) * (1 - t);
        const d = r - (1 - t) * 18;
        return groupSurface.point(
          Math.cos(a + slant) * d,
          mix(-6, top, t),
          Math.sin(a + slant) * d,
          tinted(near, far, 0.1 + 0.4 * t + 0.32 * rng()),
        );
      });
      if (prev) groupSurface.bridge(row, prev);
      prev = row;
    }
  }
}

export function hangingRoots(body, rng, x, y, z, span, count) {
  for (let i = 0; i < count; i++) {
    const dx = (rng() - 0.5) * span,
      dz = (rng() - 0.5) * span * 0.4,
      len = 0.6 + rng() ** 2 * span * 0.55;
    tube(
      body,
      [
        [x + dx, y, z + dz],
        [x + dx + 0.13, y - len * 0.46, z + dz],
        [x + dx + 0.09, y - len, z + dz + 0.1],
      ],
      [0.09 + len * 0.03, 0.04 + len * 0.015, 0.008],
      ['#685362', '#655969', '#857381'],
      5,
    );
  }
}
