import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0);
const metals = new Map();
function finish(color, glow = false) {
  const key = color + glow;
  if (!metals.has(key))
    metals.set(
      key,
      glow
        ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({
            color,
            roughness: 0.66,
            metalness: 0.21,
            flatShading: true,
            side: THREE.DoubleSide,
          }),
    );
  return metals.get(key);
}
function piece(parent, geo, col, pos = [0, 0, 0], scale = [1, 1, 1], glow = false) {
  const m = new THREE.Mesh(geo, finish(col, glow));
  m.position.set(...pos);
  m.scale.set(...scale);
  parent.add(m);
  return m;
}
function oval(g, col, pos, scale, glow = false) {
  return piece(g, new THREE.SphereGeometry(1, 12, 8), col, pos, scale, glow);
}
function rod(g, from, to, r0, r1, col, sides = 6, glow = false) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    v = b.clone().sub(a);
  const m = piece(
    g,
    new THREE.CylinderGeometry(r1, r0, v.length(), sides),
    col,
    a.add(b).multiplyScalar(0.5).toArray(),
    [1, 1, 1],
    glow,
  );
  m.quaternion.setFromUnitVectors(UP, v.normalize());
  return m;
}
function ring(g, x, y, z, r, w, col, glow = false) {
  const m = piece(g, new THREE.TorusGeometry(r, w, 5, 48), col, [x, y, z], [1, 1, 1], glow);
  m.rotation.x = PI * 0.5;
  return m;
}
function batch(g) {
  const mats = new Map();
  for (const m of [...g.children]) {
    if (!m.isMesh) continue;
    m.updateMatrix();
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    geo.applyMatrix4(m.matrix);
    if (!mats.has(m.material)) mats.set(m.material, []);
    mats.get(m.material).push(geo);
    g.remove(m);
    if (geo !== m.geometry) m.geometry.dispose();
  }
  for (const [mat, geos] of mats) {
    const part = new THREE.Mesh(mergeGeometries(geos), mat);
    g.add(part);
    geos.forEach((a) => a.dispose());
  }
}
function crystal(g, x, y, z, r, h, col) {
  const geo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r * 0.85, h * 0.15),
      new THREE.Vector2(r, h * 0.7),
      new THREE.Vector2(0, h),
    ],
    6,
  );
  return piece(g, geo, col, [x, y, z]);
}

export const locations = [
  [-3, -10],
  [8, -34],
  [0, -60],
];
export function createRelays(scene, height) {
  const relays = locations.map(([x, z], idx) => {
    const root = new THREE.Group(),
      gem = new THREE.Group(),
      lights = new THREE.Group();
    root.position.set(x, height(x, z), z);
    scene.add(root);
    root.add(gem, lights);
    for (const [y, r, h, col] of [
      [0.07, 1.6, 0.15, '#494250'],
      [0.22, 1.21, 0.2, '#766f73'],
      [0.39, 0.99, 0.17, '#263744'],
    ]) {
      piece(root, new THREE.CylinderGeometry(r * 0.93, r, h, 8), col, [0, y, 0]);
    }
    ring(lights, 0, 0.48, 0, 0.82, 0.025, '#ffc583', true);
    for (let i = 0; i < 3; i++) {
      const a = (i * PI * 2) / 3,
        dx = Math.cos(a),
        dz = Math.sin(a);
      rod(root, [dx * 0.83, 0.37, dz * 0.83], [dx * 0.71, 1.62, dz * 0.71], 0.17, 0.13, '#263443', 5);
      rod(root, [dx * 0.71, 1.62, dz * 0.71], [dx * 0.49, 2, dz * 0.49], 0.14, 0.015, '#b59b83', 5);
      rod(
        lights,
        [dx * 0.88, 0.7, dz * 0.88],
        [dx * 0.77, 1.45, dz * 0.77],
        0.025,
        0.018,
        '#ffb65d',
        5,
        true,
      );
    }
    crystal(gem, 0, 0, 0, 0.35, 1.31, '#f9b864');
    crystal(lights, 0.0, 1.54, 0, 0.13, 0.64, '#fff0a7');
    batch(root);
    batch(lights);
    return { root, gem, lights, idx };
  });
  return {
    relays,
    update(t, stage) {
      for (const a of relays) {
        a.gem.position.y = 1.09 + 0.1 * Math.sin(t * 1.56 + a.idx);
        a.gem.rotation.y = t * 0.52 + a.idx;
        a.lights.visible = stage >= a.idx;
        a.gem.visible = stage <= a.idx;
      }
    },
  };
}

function makeGuardian() {
  const root = new THREE.Group(),
    shell = new THREE.Group();
  root.add(shell);
  const obsidian = '#293644',
    trim = '#c5a496',
    mask = '#795768',
    red = '#ff593c';
  oval(shell, obsidian, [0, 0.03, 0], [0.66, 0.46, 0.87]);
  oval(shell, mask, [0, 0.23, -0.08], [0.73, 0.31, 0.8]);
  oval(shell, '#a77d77', [0, 0.38, -0.17], [0.44, 0.2, 0.62]);
  for (const side of [-1, 1]) {
    const armor = oval(shell, '#5f5666', [side * 0.58, 0.12, -0.05], [0.29, 0.3, 0.79]);
    armor.rotation.z = side * 0.27;
    for (let i = 0; i < 3; i++) {
      const z = 0.46 - i * 0.47,
        x = 0.45 + i * 0.04;
      rod(shell, [side * x, -0.05, z], [side * (0.95 + i * 0.08), -0.3, z - 0.19], 0.13, 0.09, trim);
      rod(
        shell,
        [side * (0.95 + i * 0.08), -0.3, z - 0.19],
        [side * (0.92 + i * 0.12), -0.7, z + 0.1],
        0.1,
        0.028,
        obsidian,
      );
      rod(
        shell,
        [side * (0.92 + i * 0.12), -0.7, z + 0.1],
        [side * (0.79 + i * 0.14), -0.76, z + 0.17],
        0.046,
        0.006,
        trim,
      );
      rod(shell, [side * 0.61, 0.23, z], [side * 0.78, 0.2, z - 0.13], 0.035, 0.024, red, 6, true);
    }
    rod(shell, [side * 0.31, -0.04, 0.65], [side * 0.52, -0.19, 1.08], 0.12, 0.07, obsidian);
    rod(shell, [side * 0.52, -0.19, 1.08], [side * 0.35, -0.08, 1.28], 0.073, 0.006, trim);
    rod(shell, [side * 0.28, 0.28, -0.56], [side * 0.65, 0.58, -1.14], 0.13, 0.016, trim);
  }
  oval(shell, '#1c222e', [0, 0.08, 0.69], [0.46, 0.29, 0.24]);
  batch(shell);
  const eye = oval(root, red, [0, 0.12, 0.89], [0.26, 0.12, 0.075], true);
  const core = oval(root, '#ffdf9b', [0, 0.12, 0.953], [0.085, 0.061, 0.024], true);
  return { root, eye, core };
}
const spawnOffsets = [
  [[1.2, 4.8]],
  [
    [-3.3, 3.6],
    [3.3, 0.2],
  ],
  [
    [2.9, 3.7],
    [-3.2, 0.5],
  ],
];
export function createGuardians(scene) {
  const units = [];
  locations.forEach(([x, z], stage) =>
    spawnOffsets[stage].forEach(([dx, dz], i) => {
      const unit = makeGuardian();
      scene.add(unit.root);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 2.1),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader:
            'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:
            'varying vec2 st;void main(){gl_FragColor=vec4(.085,.063,.12,.37*(1.-smoothstep(.02,.5,length(st-.5))));}',
        }),
      );
      shadow.rotation.x = -PI / 2;
      shadow.renderOrder = 1;
      scene.add(shadow);
      unit.shadow = shadow;
      units.push({ ...unit, x: x + dx, z: z + dz, stage, seed: stage * 3.7 + i * 2.6 });
    }),
  );
  function reset() {
    units.forEach((u) => {
      u.hp = 100;
      u.root.visible = u.stage === 0;
      u.shadow.visible = u.stage === 0;
      u.windup = 0;
      u.cooldown = 1.6 + u.seed * 0.12;
      u.flash = 0;
    });
  }
  reset();
  return { units, reset };
}

// The sky herd uses articulated kite-shaped membranes with a contrasting ventral edge.
function driftCrystal(scale, variant) {
  const root = new THREE.Group();
  const ringShape = [
    [0.02, -1.19, -0.12],
    [0.47, -0.42, -0.035],
    [0.51, 0.18, 0],
    [0.34, 0.63, 0.05],
    [0.02, 1.22, 0.17],
  ];
  const colors = ['#3e476f', '#9279aa', '#5d74aa', '#a892bb', '#d4a6c6', '#624d82', '#b67bad'];
  const verts = [],
    rgb = [],
    luminous = [];
  const corner = (band, k) => {
    const [r, h, shift] = ringShape[band],
      a = (k * Math.PI * 2) / 7 + 0.12 * band;
    const n = 1 + 0.09 * Math.sin(k * 11 + variant + band * 0.3);
    return [shift + r * Math.cos(a) * n, h + 0.05 * Math.sin(k * 3 + band), r * Math.sin(a) * n * 0.82];
  };
  function tri(a, b, c, color) {
    verts.push(...a, ...b, ...c);
    const shade = new THREE.Color(color);
    for (let j = 0; j < 3; j++) rgb.push(shade.r, shade.g, shade.b);
  }
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 7; k++) {
      const a = corner(i, k),
        b = corner(i, k + 1),
        c = corner(i + 1, k + 1),
        d = corner(i + 1, k);
      tri(a, b, c, colors[(k + i * 2 + variant) % 7]);
      tri(a, c, d, colors[(k + 1 + i * 2 + variant) % 7]);
      if ((k + i) % 3 === 0 && i < 3) luminous.push([a, c]);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.computeVertexNormals();
  root.add(
    new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.26,
        roughness: 0.3,
        side: THREE.DoubleSide,
      }),
    ),
  );
  for (const [a, b] of luminous)
    rod(root, a, b, 0.009, 0.014, variant % 2 ? '#c8fcff' : '#ffccce', 4, true);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.99 + variant,
      r = 0.68 + 0.07 * Math.sin(k),
      f = new THREE.Group();
    crystal(f, 0, 0, 0, 0.08 + 0.04 * (k % 2), 0.38 + k * 0.06, colors[(k + variant) % 7]);
    f.position.set(Math.cos(a) * r, -0.5 + 0.19 * k, Math.sin(a) * r);
    f.rotation.z = 0.27 * Math.cos(a);
    root.add(f);
  }
  root.scale.setScalar(scale);
  return root;
}
function glider() {
  const body = new THREE.Group(),
    wings = [];
  oval(body, '#383953', [0, 0, 0], [0.35, 0.22, 1.17]);
  rod(body, [0, 0.025, 0.25], [0, -0.12, 1.68], 0.19, 0.04, '#444057');
  rod(body, [0, -0.12, 1.68], [0, -0.05, 2.46], 0.048, 0.001, '#39354b');
  oval(body, '#796376', [0, 0.035, -0.81], [0.25, 0.154, 0.48]);
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    body.add(wing);
    wings.push(wing);
    const sections = [
      [0.13, -0.86, 0.65, 0.04],
      [0.7, -0.7, 0.97, 0.17],
      [1.52, -0.48, 1.07, 0.29],
      [2.37, -0.15, 0.8, 0.32],
      [3.2, 0.27, 0.5, 0.19],
      [3.68, 0.46, 0.47, 0.05],
    ];
    for (let i = 0; i < sections.length - 1; i++) {
      const row = sections[i],
        next = sections[i + 1];
      function point(row, f) {
        return [side * row[0], row[3] + 0.13 * Math.sin(f * PI), row[1] + (row[2] - row[1]) * f];
      }
      for (const [lo, hi, col] of [
        [0, 0.11, '#473e53'],
        [0.11, 0.43, '#74627c'],
        [0.43, 0.55, '#c1a597'],
        [0.55, 1, '#68576b'],
      ]) {
        const a = point(row, lo),
          b = point(next, lo),
          c = point(next, hi),
          d = point(row, hi);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3),
        );
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, finish(col));
        wing.add(mesh);
      }
    }
    batch(wing);
  }
  return { body, wings };
}

// Small grazing hexapods share the bony crests and blue markings of the aerial fauna.
function grazer() {
  const g = new THREE.Group(),
    hide = '#6e6195',
    belly = '#c8afa6',
    tips = '#72ebdc';
  oval(g, hide, [0, 0.93, 0], [0.34, 0.38, 0.67]);
  oval(g, belly, [0, 0.87, 0.22], [0.31, 0.3, 0.4]);
  rod(g, [0, 0.97, 0.35], [0, 1.47, 0.62], 0.24, 0.16, hide, 9);
  oval(g, hide, [0, 1.53, 0.7], [0.23, 0.22, 0.33]);
  oval(g, belly, [0, 1.45, 0.89], [0.18, 0.13, 0.19]);
  for (const s of [-1, 1]) {
    oval(g, '#1f3344', [s * 0.19, 1.57, 0.82], [0.071, 0.078, 0.081]);
    oval(g, tips, [s * 0.23, 1.59, 0.84], [0.033, 0.037, 0.026], true);
    rod(g, [s * 0.1, 1.7, 0.7], [s * 0.27, 2.08, 0.42], 0.078, 0.028, '#d7aa94');
    rod(g, [s * 0.27, 2.08, 0.42], [s * 0.36, 2.16, 0.28], 0.03, 0.005, tips, 5, true);
    for (let i = 0; i < 3; i++) {
      const z = 0.36 - i * 0.4;
      rod(g, [s * 0.21, 0.93, z], [s * 0.33, 0.49, z + 0.04], 0.1, 0.064, hide);
      rod(g, [s * 0.33, 0.49, z + 0.04], [s * 0.31, 0.13, z - 0.08], 0.064, 0.032, belly);
      oval(g, '#484058', [s * 0.31, 0.08, z - 0.04], [0.065, 0.055, 0.12]);
    }
    for (let i = 0; i < 6; i++)
      oval(
        g,
        tips,
        [s * (0.3 - 0.025 * Math.abs(2 - i)), 1.04, 0.4 - i * 0.14],
        [0.034, 0.041, 0.035],
        true,
      );
  }
  rod(g, [0, 0.97, -0.47], [0, 1.16, -1.09], 0.14, 0.062, hide);
  rod(g, [0, 1.16, -1.09], [0.12, 1.44, -1.59], 0.064, 0.019, '#a78fb2');
  for (let i = 0; i < 6; i++)
    rod(
      g,
      [0, 1.24, 0.29 - i * 0.15],
      [0, 1.55 - i * 0.043, 0.1 - i * 0.14],
      0.083,
      0.003,
      '#d899aa',
      5,
    );
  batch(g);
  return g;
}
export function dressHorizon(scene, height) {
  const spire = new THREE.Group();
  spire.position.set(3, -1, -118);
  scene.add(spire);
  const shafts = [
    [0, 0, 37, 2.5],
    [-2.7, -0.4, 26, 1.55],
    [3.0, -1, 29, 1.45],
    [-4.5, 1, 18, 1.4],
    [5.1, 1, 16, 1.4],
    [1.3, 3, 21, 1.12],
  ];
  shafts.forEach(([x, z, h, w], i) => {
    rod(spire, [x, 0, z], [x, h * 0.7, z], w * 1.4, w * 0.49, '#526479', 5);
    rod(spire, [x, h * 0.7, z], [x, h, z], w * 0.49, 0.015, '#748799', 5);
    rod(
      spire,
      [x - 0.12, h * 0.32, z + w * 0.8],
      [x, h * 0.78, z + w * 0.26],
      w * 0.1,
      0.05,
      i % 2 ? '#9bd8cc' : '#bae5d8',
      4,
      true,
    );
  });
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      r = 4.5 + 3.4 * Math.sin(i * 2.1) ** 2,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const h = 4.4 + 6.3 * Math.sin(i * 1.7) ** 2;
    rod(spire, [x, 0, z], [x, h, z], 1.05, 0.42, '#65748a', 5);
    rod(spire, [x, h, z], [x, h + 3.3, z], 0.64, 0.005, '#8997a1', 5);
  }
  const outer = ring(spire, 0, 15.9, 0, 9.4, 0.13, '#8797a1');
  outer.rotation.x = PI * 0.46;
  const halo = ring(spire, 0, 16.4, 0, 7.9, 0.14, '#7e8997');
  halo.rotation.set(PI * 0.47, 0, 0.12);
  batch(spire);
  const herd = [
    [-27, 13, -42, 1.0],
    [-17, 14, -54, 0.76],
    [-33, 16, -58, 0.61],
    [30, 12, -82, 0.9],
  ].map(([x, y, z, size], i) => {
    const a = glider();
    a.body.scale.setScalar(size);
    scene.add(a.body);
    return { ...a, x, y, z, i };
  });
  const diamonds = [
    [-9.8, 12.8, -36, 2.65, 0.14],
    [16.8, 17.7, -49, 2.02, -0.24],
    [-18, 10, -61, 1.35, -0.27],
    [8, 16, -96, 1.1, 0.14],
  ].map(([x, y, z, scale, tilt], i) => {
    const shard = driftCrystal(scale, i);
    shard.position.set(x, y, z);
    shard.rotation.z = tilt;
    scene.add(shard);
    return { shard, y, i };
  });
  const herdGround = [
    [-4.72, 8.57, 1.45, 0.86, 0.8],
    [-5.95, 4.5, 1.35, 0.76, 0],
    [13, -13, 1.5, 0.98, 0],
    [-12, -39, -0.5, 0.77, 0],
  ].map(([x, z, r, size, perch]) => {
    const g = grazer();
    g.position.set(x, height(x, z) + perch - 0.02, z);
    g.scale.setScalar(size);
    g.rotation.y = r;
    scene.add(g);
    return g;
  });
  return function update(t) {
    herd.forEach(({ body, wings, x, y, z, i }) => {
      const a = t * 0.09 + i * 0.61;
      body.position.set(x + 11 * Math.sin(a), y + 1.1 * Math.sin(a * 2.4), z + 4 * Math.cos(a));
      body.rotation.set(0.035 * Math.sin(a), -1.4 - a, 0.15 * Math.sin(a));
      wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * (0.09 + 0.16 * Math.sin(t * 1.45 + i))));
    });
    diamonds.forEach(({ shard, y, i }) => {
      shard.rotation.y = t * 0.11 + i;
      shard.position.y = y + 0.29 * Math.sin(t * 0.68 + i);
    });
    herdGround.forEach((g, i) => (g.rotation.z = 0.018 * Math.sin(t * 1.7 + i)));
  };
}
