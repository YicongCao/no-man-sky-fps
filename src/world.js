import * as THREE from 'three';
import {
  Surface,
  TAU,
  addSurface,
  clamp,
  materials,
  mix,
  noise,
  randomStream,
  smoothstep,
  tinted,
} from './terrain-mesh.js';
import { basaltMaterial, boulder, distantPeaks, hangingRoots, mesa, rockArch } from './terrain-rock.js';
import { candelabra, crystalGarden, leaves, parasol } from './biome-flora.js';
import { falls, makeStream, riverWidth, riverX, stoneWake, waterLevel } from './terrain-water.js';
import { floodplainDetail } from './terrain-floor.js';

const route = [
  [0, 16],
  [-3, -10],
  [8, -34],
  [0, -60],
];
function trailDistance(x, z) {
  let nearest = Infinity;
  for (let j = 1; j < route.length; j++) {
    const [a, b] = route[j - 1],
      [c, d] = route[j],
      vx = c - a,
      vz = d - b;
    const t = clamp(((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz));
    nearest = Math.min(nearest, Math.hypot(x - a - vx * t, z - b - vz * t));
  }
  return nearest;
}
export function groundHeight(x, z) {
  const distance = Math.abs(x - riverX(z)),
    w = riverWidth(z);
  const lo = noise(x * 0.087 + 14, z * 0.071 + 3),
    mid = noise(x * 0.34, z * 0.29 + 5);
  const bank = smoothstep(w * 0.82, w + 1.15, distance);
  const hills = smoothstep(6, 28, Math.abs(x)) * (1.35 + 2.6 * noise(x * 0.054, z * 0.067));
  const bankTop = 0.16 + 0.71 * lo + 0.21 * mid + 0.18 * Math.sin(z * 0.19 + x * 0.12) + hills;
  return mix(waterLevel - 0.41 + 0.28 * Math.min(1, distance / w) ** 2, bankTop, bank);
}

function ground(group) {
  const land = new Surface();
  const axes = (lo, start, end, hi) => {
    const coords = [];
    for (let x = lo; x < start; x += 2.4) coords.push(x);
    for (let x = start; x < end; x += 0.55) coords.push(x);
    for (let x = end; x <= hi; x += 2.4) coords.push(x);
    return coords;
  };
  const xs = axes(-140, -15, 17, 140),
    zs = axes(-150, -77, 24, 100);
  for (let j = 0; j < zs.length; j++) {
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i],
        z = zs[j],
        h = groundHeight(x, z);
      const lo = noise(x * 0.12 + 16, z * 0.13),
        grain = noise(x * 0.97 + 3, z * 1.04);
      const bed = clamp((Math.abs(x - riverX(z)) - riverWidth(z)) * 0.85 + 0.52);
      const dust = smoothstep(0.28, 0.81, lo + 0.17 * (grain - 0.5));
      const c = tinted('#765767', '#bd9989', dust).lerp(
        tinted('#7c736e', '#92917e', grain),
        0.25 * noise(x * 0.29, z * 0.22 + 4),
      );
      c.lerp(tinted('#586269', '#a29b87', grain), 1 - bed);
      c.lerp(
        tinted('#a88879', '#ba9985', grain),
        0.32 * (1 - smoothstep(1, 4, trailDistance(x, z))) * bed,
      );
      land.point(x, h, z, c);
      if (i && j) {
        const id = j * xs.length + i;
        land.quad(id - xs.length - 1, id - 1, id, id - xs.length);
      }
    }
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 groundUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n groundUV=position.xz;',
      );
    shader.fragmentShader =
      `varying vec2 groundUV;
      float soilHash(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
      float soil(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(soilHash(i),soilHash(i+vec2(1,0)),f.x),mix(soilHash(i+vec2(0,1)),soilHash(i+1.),f.x),f.y);}
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 p=groundUV;float a=soil(p*.85),b=soil(p*3.7),c=soil(p*11.7),d=soil(p*38.0);
      float grit=a*.44+b*.29+c*.18+d*.09;
      float lichen=smoothstep(.38,.64,grit+.085*soil(p*.36));
      float moss=smoothstep(.46,.58,soil(p*.32+12.)+.11*b);
      vec3 crust=mix(vec3(.185,.084,.12),vec3(.15,.17,.119),moss);
      diffuseColor.rgb=mix(diffuseColor.rgb,crust,lichen*.75);
      float grain=soilHash(floor(p*vec2(42.,32.)));
      float bedding=sin(p.y*4.0+p.x*1.3+4.*b+1.3*sin(p.y*.76));
      float seam=smoothstep(.87,.997,bedding)*smoothstep(.60,.85,b);
      float fade=1.-smoothstep(.03,.30,max(fwidth(p.x),fwidth(p.y)));
      diffuseColor.rgb*=.86+.24*a+fade*(.28*(c-.5)+.16*(grain-.5)-.24*seam);
      diffuseColor.rgb+=vec3(.14,.105,.079)*fade*smoothstep(.76,.86,.62*d+.38*c);`,
      );
  };
  addSurface(group, land, mat, 'Mineral floodplain');
}

export function createWorld(scene, seed = 71) {
  const group = new THREE.Group();
  group.name = 'Vesper basin';
  scene.add(group);
  const rng = randomStream(seed),
    mat = materials(),
    time = { value: 0 };
  const rock = new Surface(),
    glint = new Surface(),
    peaks = new Surface(),
    contact = new Surface();
  const blockers = new Map();
  const cell = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  function cover(x, z, rx, rz, base, top, walk = true) {
    const bounds = { x, z, rx, rz, base, top, walk };
    for (let i = Math.floor((x - rx) / 8); i <= Math.floor((x + rx) / 8); i++)
      for (let k = Math.floor((z - rz) / 8); k <= Math.floor((z + rz) / 8); k++) {
        const key = `${i},${k}`;
        if (!blockers.has(key)) blockers.set(key, []);
        blockers.get(key).push(bounds);
      }
  }
  function inside(x, y, z, walking) {
    return (
      blockers
        .get(cell(x, z))
        ?.some(
          (b) =>
            (walking ? b.walk : y >= b.base && y <= b.top) &&
            ((x - b.x) / b.rx) ** 2 + ((z - b.z) / b.rz) ** 2 < 1,
        ) ?? false
    );
  }
  ground(group);
  distantPeaks(peaks, rng);
  addSurface(group, peaks, mat.light, 'Distant indigo ranges');
  makeStream(group, time);
  const poses = [
    [-26, -35, 11, 13, 8],
    [-39, -23, 10, 15, 9],
    [-49, -49, 14, 18, 13],
    [-22, -66, 8, 8, 6],
    [-33, -79, 14, 12, 9],
    [38, -48, 13, 12, 10],
    [48, -63, 10, 17, 10],
    [28, -72, 11, 7, 7],
    [37, -88, 13, 13, 10],
    [-34, 1, 9, 8, 9],
    [33, 8, 8, 7, 9],
    [-12, 38, 8, 6, 7],
    [20, 40, 10, 10, 9],
    [-55, 27, 10, 13, 8],
  ];
  for (const [x, z, rx, h, rz] of poses) {
    const base = groundHeight(x, z) - 1.3;
    mesa(rock, x, base, z, rx, h, rz, rng() * TAU);
    cover(x, z, rx * 0.94, rz * 0.94, base, base + h);
  }
  const rightCrest = rockArch(rock, glint, 23, 0.15, -29, 25, 12.8, 5, 1.4);
  const leftCrest = rockArch(rock, glint, -24, 0.25, -52, 29, 12, 5.2, 4.2);
  for (const [x, z, rx, h, rz] of [
    [11.4, -29, 2.6, 10.3, 3.6],
    [33.7, -29, 3.8, 11.4, 4.2],
    [-36.8, -52, 3.5, 10.8, 3.3],
    [-11, -52, 2.6, 9.1, 3.5],
  ]) {
    const base = groundHeight(x, z) - 0.75;
    mesa(rock, x, base, z, rx, h, rz, rng() * TAU);
    mesa(rock, x + 0.62 * rx, base, z + 0.36 * rz, rx * 0.7, h * 0.46, rz * 0.86, rng() * TAU);
    cover(x, z, rx, rz, base, base + h);
  }
  for (const [cx, cz, span, h] of [
    [23, -29, 25, 12.8],
    [-24, -52, 29, 12],
  ]) {
    for (let j = 0; j <= 13; j++) {
      const s = j / 13,
        arch = Math.sin(Math.PI * clamp((s - 0.095) / 0.81));
      cover(
        cx + (s - 0.5) * span,
        cz,
        span * 0.06,
        2.1,
        h * (-0.13 + 0.83 * arch ** 0.56),
        h * 0.93,
        false,
      );
    }
  }
  const islands = [
    [-21, 13.6, -29, 5.3, 4.1, 3.4],
    [-33, 17, -43, 4.1, 4.8, 2.5],
    [29, 13.7, -71, 3.4, 3.1, 2.8],
    [-9, 13.6, -67, 1.7, 2.7, 1.5],
  ];
  for (const [x, y, z, rx, h, rz] of islands) {
    mesa(rock, x, y, z, rx, h, rz, rng() * TAU, true);
    cover(x, z, rx * 0.77, rz * 0.77, y + h * 0.19, y + h, false);
    hangingRoots(rock, rng, x, y + h * 0.5, z, rx * 1.3, 17);
  }
  falls(group, time, [
    [-21.7, 17.7, -25.7, 0.92, 1.0],
    [-20.85, 17.5, -25.6, 0.24, 3.2],
    [-24.5, 14.5, -27.7, 1.05, 1.0],
    [-30.1, 16.6, -16.9, 0.54, 2.5],
  ]);

  const stones = [boulder(rng), boulder(rng), boulder(rng)];
  const caps = [parasol(rng, false), parasol(rng, true)];
  const meadowColors = [
    ['#642f56', '#b44c80', '#efa4b1'],
    ['#884558', '#cf6f72', '#f6b08a'],
    ['#57354f', '#985787', '#ce8fb9'],
  ];
  const grasses = meadowColors.map((colors) => leaves(rng, colors));
  const reeds = meadowColors.map((colors) => leaves(rng, colors, false, true));
  const agaves = [
    leaves(rng, ['#71484c', '#c9794f', '#fbc77b'], true),
    leaves(rng, ['#435263', '#709092', '#b7c5a4'], true),
  ];
  const coral = candelabra(rng),
    crystals = [crystalGarden(rng, true), crystalGarden(rng, false)];
  function shadow(x, z, rx, rz) {
    if (groundHeight(x, z) < waterLevel + 0.05) return;
    let prev;
    for (const r of [0.04, 0.57, 1]) {
      const row = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          px = x + rx * r * Math.cos(a),
          pz = z + rz * r * Math.sin(a);
        row.push(contact.point(px, groundHeight(px, pz) + 0.019, pz, new THREE.Color(r, r, r)));
      }
      if (prev) contact.bridge(row, prev);
      prev = row;
    }
  }
  function put(model, x, z, size, aspect = 1) {
    model.place(x, groundHeight(x, z) - 0.022, z, size, size * aspect, size, rng() * TAU);
  }
  function stone(x, z, s, sy, sz, y = groundHeight(x, z) - 0.14 * s) {
    stones[Math.floor(rng() * 3)].place(x, y, z, s, sy, sz, rng() * TAU);
    if (s > 0.57) {
      shadow(x, z, s * 1.4, Math.max(s, sz) * 1.18);
      cover(
        x,
        z,
        Math.min(s, sz) * 0.86,
        Math.min(s, sz) * 0.86,
        y,
        y + sy * 0.75,
        sy > 0.84 && trailDistance(x, z) > s + 1.7,
      );
    }
  }
  function cap(x, z, h, family = 0) {
    put(caps[family], x, z, h, 0.94 + rng() * 0.18);
    shadow(x, z, 0.49 * h, 0.42 * h);
    if (h > 1.6)
      cover(
        x,
        z,
        h * 0.11 + 0.09,
        h * 0.11 + 0.09,
        groundHeight(x, z) - 0.1,
        groundHeight(x, z) + h * 0.84,
      );
  }
  // Broad near silhouettes overlap smaller colonies at three different depths.
  for (const [x, z, h, f] of [
    [-6.15, 5.9, 4.85, 0],
    [-6.55, 8.7, 2.05, 1],
    [-4.35, 6.35, 1.46, 0],
    [-7.7, 2.9, 3.15, 0],
    [-8.5, 9.8, 0.74, 1],
    [-3.75, 9.1, 0.72, 1],
    [8.7, 2.1, 3.5, 1],
    [6.9, 0.0, 1.45, 0],
    [9.8, 3.6, 2.15, 0],
    [-13, -12, 3.35, 1],
    [-14.8, -13.5, 4.55, 0],
    [14, -16, 2.7, 0],
    [-12.4, -34, 3.8, 1],
    [19, -47, 4.1, 0],
    [-8, -61, 2.4, 0],
  ])
    cap(x, z, h, f);
  for (const [x, z, s] of [
    [-4.8, 8.7, 1.42],
    [-5.5, 6.9, 1.48],
    [-6.9, 4, 2.15],
    [-7.6, 1.1, 1.74],
    [7.4, 4, 1.31],
    [8.8, 1.3, 1.42],
    [-12, -7, 2.0],
    [14, -10, 1.95],
  ])
    stone(x, z, s, s * 0.94, s * 0.8);
  for (const crest of [rightCrest, leftCrest])
    for (let i = 0; i < 53; i++) {
      const [x, y, z] = crest(rng(), rng() * 1.4 - 0.7),
        s = 0.23 + rng() * 0.48;
      grasses[i % 3].place(x, y + 0.1, z, s, s, s, rng() * TAU);
    }
  for (const [x, y, z, rx, h, rz] of islands)
    for (let i = 0; i < 27; i++) {
      const a = rng() * TAU,
        r = Math.sqrt(rng()) * 0.77,
        s = 0.21 + rng() * 0.54;
      grasses[i % 3].place(
        x + rx * (r * Math.cos(a) + 0.12),
        y + h * 1.025,
        z + rz * r * Math.sin(a),
        s,
        s,
        s,
        rng() * TAU,
      );
    }
  // Seed groups grow around shared centres, with clearings along the trail.
  const beds = [
    [-4.2, 11.3],
    [-3.1, 8.1],
    [-5.7, 4.1],
    [4.3, 10.2],
    [5.7, 6.3],
    [6.9, 0.2],
    [-6.3, -1.2],
    [2, -5],
    [-8.8, -9],
    [10, -7],
  ];
  for (let i = 0; i < 190; i++) {
    const z = mix(-78, 26, rng()),
      side = rng() < 0.5 ? -1 : 1;
    const x = i % 3 ? (rng() - 0.5) * 63 : riverX(z) + side * (riverWidth(z) + 0.7 + rng() * 3.2);
    beds.push([x, z]);
  }
  beds.forEach(([bx, bz], i) => {
    const spread = 1.3 + rng() * 2.65,
      family = Math.floor(rng() * 3),
      size = 0.35 + 0.49 * rng();
    for (let j = 0; j < 17; j++) {
      const a = rng() * TAU,
        r = Math.sqrt(rng()) * spread;
      const x = bx + r * Math.cos(a) * 1.28,
        z = bz + r * Math.sin(a) * 0.76;
      const corridor = trailDistance(x, z),
        h = groundHeight(x, z);
      if (h < waterLevel + 0.14 || (corridor < 1.1 && rng() > 0.28)) continue;
      const s = size * (0.44 + rng() * 0.77) * (0.49 + 0.51 * smoothstep(0.65, 2.1, corridor));
      const meadow = j % 4 === 0 && Math.hypot(x, z - 3) < 24 ? grasses : reeds;
      put(
        j % 7 === 0 && j % 2 === 0 ? agaves[i % 2] : meadow[j % 5 ? family : (family + 1) % 3],
        x,
        z,
        s,
        j % 7 === 0 ? 1.18 : 1,
      );
    }
    if (groundHeight(bx, bz) > waterLevel + 0.15 && trailDistance(bx, bz) > 2.4) {
      if (i % 4 === 0) put(coral, bx, bz, 0.5 + rng() * 0.66);
      if (i % 8 === 0) put(crystals[i % 3 ? 0 : 1], bx + 0.3, bz, 0.55 + rng() * 0.7);
      if (i % 17 === 0)
        for (let j = 0; j < 4; j++) cap(bx + rng() * 1.5, bz + rng(), 0.27 + rng() * 0.56, i % 2);
    }
  });
  for (const [x, z, s, f] of [
    [-3.2, 10.3, 0.81, 0],
    [-4.1, 7.6, 1.04, 1],
    [4.1, 8.6, 0.72, 0],
    [7.2, 4.1, 1.21, 1],
    [-7, -3, 1.62, 0],
    [11, -9, 1.71, 1],
    [-8.6, -16, 1.37, 1],
  ]) {
    put(crystals[f], x, z, s);
    shadow(x, z, s * 0.72, s * 0.69);
  }
  for (const [x, z, s] of [
    [-3.7, 9.55, 0.85],
    [-5.0, 7, 1.27],
    [4.8, 9.4, 0.83],
    [6.5, 3.8, 1.02],
    [-6, -1.5, 1.2],
  ])
    put(agaves[0], x, z, s);
  for (let i = 0; i < 230; i++) {
    const x = mix(-38, 38, rng()),
      z = mix(-86, 35, rng()),
      s = 0.1 + 1.32 * rng() ** 2;
    if (trailDistance(x, z) < 1.75 + s || Math.abs(x - riverX(z)) < riverWidth(z) + 0.4) continue;
    stone(x, z, s, s * (0.38 + rng() * 0.67), s * (0.7 + rng() * 0.75));
  }
  for (let i = 0; i < 66; i++) {
    const z = mix(-78, 20, rng()),
      x = riverX(z) + (rng() - 0.5) * riverWidth(z) * 1.69,
      s = 0.13 + rng() ** 2 * 0.78;
    const base = waterLevel - 0.28 * s,
      sz = s * (0.76 + rng() * 0.25);
    stone(x, z, s, s * 0.66, sz, base);
    if (s > 0.23) stoneWake(glint, x, z, s * 0.89, sz * 0.91, rng() * TAU);
  }
  const iris = addSurface(
    group,
    contact,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true,
      vertexShader: `varying float shade; void main(){shade=color.r;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float shade;void main(){gl_FragColor=vec4(.11,.068,.12,.29*(1.-smoothstep(.10,1.,shade)));\n#include <colorspace_fragment>\n}`,
    }),
    'Soft contact shadows',
  );
  if (iris) iris.renderOrder = 1;
  const floor = new Surface();
  floodplainDetail(floor, groundHeight, rng);
  addSurface(group, floor, mat.body, 'Shingle drifts and pioneer moss');
  const basalt = basaltMaterial();
  addSurface(group, rock, basalt, 'Weathered basalt');
  addSurface(group, glint, mat.light, 'Mineral seams and water lines');
  for (const [name, set] of [
    ['Basalt', stones],
    ['Parasol', caps],
    ['Meadow', grasses],
    ['Reeds', reeds],
    ['Rosette', agaves],
    ['Coral', [coral]],
    ['Quartz', crystals],
  ]) {
    set.forEach((p, i) =>
      p.plant(group, name === 'Basalt' ? { body: basalt, light: mat.light } : mat, `${name} ${i + 1}`),
    );
  }
  return {
    update(dt, elapsed, playerPosition) {
      time.value = elapsed;
    },
    moveAllowed(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 50 || z < -89 || z > 40)
        return false;
      return !inside(x, 0, z, true);
    },
    blocksRay(x, y, z) {
      return inside(x, y, z, false);
    },
  };
}
