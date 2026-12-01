import * as THREE from 'three';

const TAU = Math.PI * 2;
const { clamp, lerp } = THREE.MathUtils;
const metal = (color, metalness, roughness) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });
function luminous(color, options = {}) {
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
  material.userData.weaponBloom = true;
  return material;
}

// Cross sections are ordered from the emitter to the stock. The eight corners
// give each ceramic casting broad flats and narrow highlights along the shoulders.
function casting(stations) {
  const vertices = [],
    indices = [];
  for (const [z, w, low, high, c] of stations) {
    vertices.push(
      -w + c,
      low,
      z,
      w - c,
      low,
      z,
      w,
      low + c,
      z,
      w,
      high - c,
      z,
      w - c,
      high,
      z,
      -w + c,
      high,
      z,
      -w,
      high - c,
      z,
      -w,
      low + c,
      z,
    );
  }
  for (let k = 1; k < stations.length; k++) {
    for (let i = 0; i < 8; i++) {
      const a = (k - 1) * 8 + i,
        b = (k - 1) * 8 + ((i + 1) % 8);
      indices.push(a, b, b + 8, a, b + 8, a + 8);
    }
  }
  const end = (stations.length - 1) * 8;
  for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setIndex(indices);
  const faces = geom.toNonIndexed();
  faces.computeVertexNormals();
  geom.dispose();
  return faces;
}

// Batch static detail by finish; animated components retain their own transforms.
function bake(group) {
  const batches = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh) continue;
    mesh.updateMatrix();
    const src = mesh.geometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    geo.applyMatrix4(mesh.matrix);
    let batch = batches.get(mesh.material);
    if (!batch) batches.set(mesh.material, (batch = { positions: [], normals: [] }));
    batch.positions.push(...geo.attributes.position.array);
    batch.normals.push(...geo.attributes.normal.array);
    group.remove(mesh);
    geo.dispose();
    src.dispose();
  }
  for (const [mat, b] of batches) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
    group.add(new THREE.Mesh(geo, mat));
  }
}

export function createWeapon() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.035, 16);
  const rig = new THREE.Group();
  scene.add(rig);
  const group = (parent) => {
    const g = new THREE.Group();
    parent.add(g);
    return g;
  };
  const body = group(rig),
    shuttle = group(rig),
    cell = group(rig),
    support = group(rig);
  const ivory = metal(0xe0d7c0, 0.21, 0.36),
    pearl = metal(0xf3e8ce, 0.17, 0.31);
  const orange = metal(0xfa6021, 0.25, 0.34),
    darkOrange = metal(0xa83a17, 0.26, 0.42);
  const graphite = metal(0x292f34, 0.54, 0.4),
    inset = metal(0x10191f, 0.33, 0.52);
  const steel = metal(0x657079, 0.67, 0.31),
    cloth = metal(0x252c32, 0.03, 0.9);
  const rubber = metal(0x383f44, 0.09, 0.72),
    cuff = metal(0x414b55, 0.24, 0.55);
  const teal = luminous(0x31e8f8),
    pale = luminous(0xb6ffff),
    ink = metal(0x384044, 0.06, 0.62);
  function part(parent, geo, mat, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const box = (p, m, x, y, z, w, h, d) => part(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const shell = (p, m, stations) => part(p, casting(stations), m);
  function drum(p, m, x, y, z, radius, depth, n = 12) {
    const mesh = part(p, new THREE.CylinderGeometry(radius, radius, depth, n), m, x, y, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function bolt(p, x, y, z) {
    const bolt = drum(p, steel, x, y, z, 0.022, 0.012, 6);
    bolt.rotation.set(0, 0, Math.PI / 2);
    box(p, inset, x - 0.007, y, z, 0.003, 0.006, 0.025).rotation.x = -0.4;
  }
  function pad(p, m, x, y, z, w, h, d, tilt = 0) {
    const mesh = part(p, new THREE.SphereGeometry(1, 10, 7), m, x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.x = tilt;
    return mesh;
  }

  shell(body, inset, [
    [-1.66, 0.15, -0.19, 0.13, 0.04],
    [-1.44, 0.18, -0.24, 0.17, 0.045],
    [0.86, 0.23, -0.27, 0.17, 0.055],
    [1.29, 0.2, -0.2, 0.12, 0.05],
  ]);
  shell(body, ivory, [
    [-1.38, 0.185, -0.18, 0.16, 0.055],
    [-1.25, 0.217, -0.22, 0.19, 0.054],
    [-0.81, 0.217, -0.21, 0.19, 0.05],
    [-0.72, 0.19, -0.16, 0.16, 0.04],
  ]);
  shell(body, pearl, [
    [-0.72, 0.191, -0.15, 0.151, 0.04],
    [-0.62, 0.215, -0.18, 0.185, 0.045],
    [-0.23, 0.222, -0.18, 0.18, 0.045],
    [-0.15, 0.203, -0.14, 0.15, 0.04],
  ]);
  shell(body, ivory, [
    [-0.13, 0.209, -0.135, 0.112, 0.03],
    [0.02, 0.235, -0.19, 0.145, 0.04],
    [0.76, 0.246, -0.205, 0.14, 0.04],
    [0.85, 0.23, -0.17, 0.125, 0.04],
  ]);
  shell(body, orange, [
    [0.865, 0.232, -0.17, 0.126, 0.043],
    [0.95, 0.255, -0.22, 0.153, 0.05],
    [1.23, 0.258, -0.24, 0.14, 0.052],
    [1.31, 0.223, -0.22, 0.105, 0.045],
  ]);
  shell(body, graphite, [
    [1.25, 0.213, -0.21, 0.105, 0.04],
    [1.33, 0.224, -0.21, 0.119, 0.04],
    [1.44, 0.2, -0.18, 0.09, 0.038],
  ]);
  shell(body, orange, [
    [-1.84, 0.142, -0.12, 0.14, 0.045],
    [-1.75, 0.198, -0.18, 0.19, 0.061],
    [-1.46, 0.208, -0.205, 0.19, 0.055],
    [-1.39, 0.189, -0.18, 0.16, 0.05],
  ]);
  drum(body, graphite, 0, 0.011, -1.837, 0.122, 0.17);
  drum(body, steel, 0, 0.011, -1.921, 0.103, 0.025);
  drum(body, inset, 0, 0.011, -1.94, 0.082, 0.018);
  const emitter = drum(body, teal, 0, 0.011, -1.953, 0.05, 0.009);
  // bake() merges the emitter into the body. Keep its forward face as the flash origin.
  const muzzleFace = emitter.position.clone();
  muzzleFace.z -= emitter.geometry.parameters.height / 2;
  shell(body, graphite, [
    [-1.57, 0.092, 0.145, 0.2, 0.018],
    [-1.46, 0.106, 0.145, 0.22, 0.023],
    [-0.19, 0.106, 0.125, 0.216, 0.018],
    [-0.13, 0.093, 0.12, 0.197, 0.015],
  ]);
  for (let i = 0; i < 13; i++) box(body, steel, 0, 0.217, -1.44 + i * 0.09, 0.178, 0.015, 0.035);
  for (let i = 0; i < 4; i++) {
    box(body, inset, -0.218, -0.034, -1.22 + i * 0.092, 0.012, 0.111, 0.043).rotation.x = -0.27;
    box(body, darkOrange, -0.2, -0.016, -1.72 + i * 0.069, 0.018, 0.124, 0.022).rotation.x = -0.25;
  }
  shell(body, steel, [
    [-0.11, 0.148, 0.13, 0.178, 0.018],
    [-0.07, 0.17, 0.13, 0.199, 0.02],
    [0.65, 0.17, 0.13, 0.199, 0.02],
    [0.7, 0.14, 0.13, 0.17, 0.018],
  ]);
  box(body, graphite, -0.238, -0.026, 0.37, 0.021, 0.116, 0.756);
  box(body, teal, -0.251, -0.024, 0.35, 0.008, 0.025, 0.58);
  box(body, pale, -0.257, -0.02, 0.15, 0.002, 0.009, 0.11);
  for (let i = 0; i < 3; i++)
    box(body, steel, -0.256, -0.024, 0.55 + i * 0.031, 0.012, 0.052, 0.013).rotation.x = -0.32;
  box(body, orange, -0.222, -0.097, -0.49, 0.015, 0.085, 0.32);
  for (const [x, y, z] of [
    [-0.218, 0.085, -1.18],
    [-0.218, -0.125, -0.93],
    [-0.221, 0.075, -0.37],
    [-0.242, 0.069, 0.12],
    [-0.246, -0.128, 0.68],
    [-0.256, 0.063, 1.04],
  ])
    bolt(body, x, y, z);
  // The return shuttle runs in an exposed graphite channel above the light guide.
  shell(shuttle, graphite, [
    [0.25, 0.112, 0.183, 0.235, 0.017],
    [0.3, 0.127, 0.18, 0.261, 0.022],
    [0.62, 0.127, 0.18, 0.261, 0.022],
    [0.66, 0.11, 0.18, 0.235, 0.018],
  ]);
  for (let i = 0; i < 4; i++) box(shuttle, steel, 0, 0.26, 0.35 + i * 0.065, 0.14, 0.013, 0.018);

  // The optic is physically open through both ends, including the inner trim.
  function rim(mat, z, w, h, wall, depth, bevel) {
    const loop = (path, a, b, reverse) => {
      const cut = 0.038;
      const pts = [
        [-a + cut, -b],
        [a - cut, -b],
        [a, -b + cut],
        [a, b - cut],
        [a - cut, b],
        [-a + cut, b],
        [-a, b - cut],
        [-a, -b + cut],
      ];
      if (reverse) pts.reverse();
      path.moveTo(...pts[0]);
      for (const point of pts.slice(1)) path.lineTo(...point);
      path.closePath();
    };
    const shape = new THREE.Shape(),
      hole = new THREE.Path();
    loop(shape, w, h, false);
    loop(hole, w - wall, h - wall, true);
    shape.holes.push(hole);
    part(
      body,
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 1,
      }),
      mat,
      0,
      0.413,
      z,
    );
  }
  shell(body, graphite, [
    [-0.36, 0.121, 0.178, 0.233, 0.015],
    [-0.32, 0.164, 0.175, 0.276, 0.021],
    [0.12, 0.164, 0.179, 0.277, 0.022],
    [0.2, 0.123, 0.18, 0.231, 0.014],
  ]);
  rim(graphite, -0.223, 0.188, 0.151, 0.037, 0.171, 0.008);
  rim(steel, -0.232, 0.181, 0.145, 0.018, 0.015, 0.003);
  rim(inset, -0.055, 0.186, 0.149, 0.029, 0.016, 0.004);
  rim(luminous(0x317983), -0.05, 0.151, 0.114, 0.005, 0.01, 0.001);
  for (const x of [-0.161, 0.161]) {
    box(body, graphite, x, 0.26, -0.097, 0.061, 0.152, 0.223).rotation.x = -0.2;
    box(body, orange, x, 0.248, 0.032, 0.031, 0.024, 0.009);
  }

  const reticle = group(rig);
  const reticleLight = luminous(0xff433e, { transparent: true, depthWrite: false });
  part(reticle, new THREE.CircleGeometry(0.0055, 24), reticleLight);
  for (const start of [-Math.PI / 4, (3 * Math.PI) / 4]) {
    part(reticle, new THREE.RingGeometry(0.029, 0.035, 24, 1, start, Math.PI / 2), reticleLight);
  }
  bake(reticle);
  const lensPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.13);
  const sightRay = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2();
  const inverseRig = new THREE.Matrix4();

  // Face the readout up and back towards the player. The digits use geometry
  // so their edges stay crisp at any pixel ratio and require no font assets.
  const display = group(rig);
  display.position.set(0, 0.23, 0.7);
  display.rotation.x = -0.49;
  box(display, graphite, 0, 0, 0, 0.52, 0.222, 0.09);
  box(display, steel, 0, 0, 0.048, 0.499, 0.202, 0.014);
  box(display, inset, 0, 0, 0.061, 0.481, 0.184, 0.017);
  const digitBits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
  const segments = [
    [0, 1, 1],
    [1, 0.5, 0],
    [1, -0.5, 0],
    [0, -1, 1],
    [-1, -0.5, 0],
    [-1, 0.5, 0],
    [0, 0, 1],
  ];
  function digit(parent, mat, x, y, z, scale) {
    return segments.map(([dx, dy, horiz]) =>
      box(
        parent,
        mat,
        x + dx * 0.48 * scale,
        y + dy * scale,
        z,
        (horiz ? 0.81 : 0.14) * scale,
        (horiz ? 0.14 : 0.78) * scale,
        0.002,
      ),
    );
  }
  const ammoLight = luminous(0x66f1ff);
  const glyphs = digitBits.map((bits) => {
    const glyph = new THREE.Group();
    digit(glyph, ammoLight, 0, 0, 0, 1).forEach((segment, i) => {
      if (!(bits & (1 << i))) {
        glyph.remove(segment);
        segment.geometry.dispose();
      }
    });
    bake(glyph);
    return glyph.children[0].geometry;
  });
  const currentFigures = group(display),
    capacityFigures = group(display);
  currentFigures.position.set(0.013, 0, 0.073);
  capacityFigures.position.set(0.088, -0.017, 0.073);
  box(display, pale, 0.054, -0.012, 0.073, 0.009, 0.113, 0.003).rotation.z = -0.34;

  function writeNumber(row, value, material, heightScale, width, rightAligned) {
    const text = String(value);
    const advance = 1.41,
      span = 1.1 + (text.length - 1) * advance;
    const scale = Math.min(heightScale, width / span);
    row.scale.set(scale, scale, 1);
    while (row.children.length < text.length) part(row, glyphs[0], material);
    row.children.forEach((figure, i) => {
      figure.visible = i < text.length;
      if (figure.visible) {
        figure.geometry = glyphs[Number(text[i])];
        figure.position.x = (rightAligned ? -span : 0) + 0.55 + i * advance;
      }
    });
  }
  const marking = group(rig);
  marking.position.set(-0.246, 0.068, 0.41);
  marking.rotation.y = -Math.PI / 2;
  for (const [x, n] of [
    [-0.041, 0],
    [0.039, 7],
  ]) {
    digit(marking, ink, x, 0, 0.002, 0.041).forEach((s, i) => {
      if (!(digitBits[n] & (1 << i))) {
        marking.remove(s);
        s.geometry.dispose();
      }
    });
  }
  for (let i = 0; i < 8; i++)
    box(marking, ink, 0.128 + i * 0.014, 0.002, 0.003, i % 3 === 0 ? 0.008 : 0.003, 0.05, 0.002);
  for (let i = 0; i < 3; i++)
    box(body, ink, -0.225, 0.026, -0.61 + i * 0.061, 0.004, 0.052, 0.013).rotation.x = -0.47;
  shell(cell, graphite, [
    [-0.48, 0.095, -0.52, -0.17, 0.03],
    [-0.43, 0.124, -0.58, -0.16, 0.037],
    [-0.12, 0.13, -0.65, -0.16, 0.042],
    [-0.07, 0.103, -0.61, -0.16, 0.03],
  ]);
  shell(cell, orange, [
    [-0.47, 0.094, -0.533, -0.478, 0.018],
    [-0.43, 0.128, -0.596, -0.526, 0.016],
    [-0.12, 0.134, -0.666, -0.597, 0.02],
    [-0.08, 0.106, -0.624, -0.563, 0.02],
  ]);
  for (let i = 0; i < 3; i++)
    box(cell, steel, -0.125, -0.35, -0.38 + i * 0.082, 0.01, 0.222, 0.016).rotation.x = -0.15;
  box(cell, teal, -0.134, -0.456, -0.184, 0.004, 0.043, 0.043);

  // Palms and thumbs overlap the grips, while the gauntlets extend towards the near plane.
  function limb(p, m, a, b, ra, rb) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      axis = end.clone().sub(start);
    const mesh = part(p, new THREE.CylinderGeometry(rb, ra, axis.length(), 10), m);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  }
  limb(support, cloth, [-0.151, -0.26, -0.84], [-0.44, -0.66, 0.13], 0.117, 0.17);
  limb(support, cuff, [-0.299, -0.468, -0.34], [-0.49, -0.72, 0.28], 0.153, 0.19);
  limb(support, graphite, [-0.298, -0.464, -0.35], [-0.323, -0.497, -0.268], 0.157, 0.167);
  limb(support, darkOrange, [-0.332, -0.516, -0.22], [-0.341, -0.526, -0.195], 0.162, 0.164);
  pad(support, cloth, -0.104, -0.253, -0.924, 0.186, 0.158, 0.254, -0.25);
  for (let i = 0; i < 4; i++) {
    const z = -1.11 + i * 0.094;
    pad(support, cloth, 0.111, -0.214, z, 0.095, 0.118, 0.061);
    pad(support, rubber, -0.15, -0.292, z, 0.083, 0.076, 0.068);
  }
  pad(support, rubber, -0.206, -0.175, -0.823, 0.077, 0.071, 0.204, 0.38);
  pad(support, cuff, -0.25, -0.381, -0.62, 0.134, 0.092, 0.181, 0.36);
  const rearHand = group(rig);
  rearHand.position.set(-0.06, 0.074, -0.66);
  limb(rearHand, graphite, [0.006, -0.17, 0.78], [0.032, -0.54, 1.01], 0.112, 0.098);
  limb(rearHand, cloth, [0.077, -0.42, 0.99], [0.28, -0.75, 1.49], 0.128, 0.178);
  limb(rearHand, cuff, [0.174, -0.581, 1.24], [0.27, -0.738, 1.48], 0.162, 0.188);
  pad(rearHand, cloth, 0.019, -0.357, 0.9, 0.166, 0.173, 0.205, -0.41);
  for (let i = 0; i < 3; i++)
    pad(rearHand, rubber, -0.109, -0.286 - i * 0.067, 0.837 + i * 0.057, 0.066, 0.047, 0.122, -0.23);
  pad(rearHand, rubber, -0.042, -0.253, 0.988, 0.159, 0.062, 0.096, 0.16);
  for (let i = 0; i < 3; i++)
    pad(rearHand, rubber, -0.157, -0.311 - i * 0.062, 0.72 + i * 0.052, 0.104, 0.046, 0.136, -0.22);
  // A recessed pulse-cell inspection port, flared service cover and ceramic heel.
  shell(body, pearl, [
    [0.7, 0.176, 0.135, 0.164, 0.014],
    [0.758, 0.2, 0.127, 0.186, 0.025],
    [0.81, 0.194, 0.129, 0.18, 0.022],
    [0.856, 0.16, 0.127, 0.157, 0.013],
  ]);
  shell(body, ivory, [
    [0.958, 0.145, 0.15, 0.171, 0.018],
    [1.004, 0.165, 0.15, 0.195, 0.021],
    [1.16, 0.165, 0.14, 0.19, 0.021],
    [1.204, 0.145, 0.135, 0.16, 0.012],
  ]);
  box(body, graphite, -0.201, -0.159, -0.642, 0.054, 0.132, 0.2).rotation.x = -0.16;
  const sideDisc = (m, x, y, z, r, d) => {
    const disc = drum(body, m, x, y, z, r, d, 16);
    disc.rotation.set(0, 0, Math.PI / 2);
  };
  sideDisc(steel, -0.235, -0.145, -0.636, 0.071, 0.022);
  sideDisc(inset, -0.251, -0.145, -0.636, 0.054, 0.012);
  sideDisc(teal, -0.259, -0.145, -0.636, 0.034, 0.008);
  sideDisc(pale, -0.264, -0.145, -0.636, 0.017, 0.004);
  box(body, orange, -0.222, -0.073, -0.47, 0.026, 0.122, 0.285).rotation.x = 0.07;
  for (let i = 0; i < 3; i++)
    box(body, ivory, -0.237, -0.075, -0.565 + i * 0.045, 0.004, 0.064, 0.016).rotation.x = -0.42;
  for (let i = 0; i < 3; i++) box(body, graphite, -0.201, 0.14, -1.62 + i * 0.067, 0.018, 0.045, 0.033);
  for (const z of [-1.12, -0.87, -0.51]) {
    box(body, steel, -0.169, 0.176, z, 0.058, 0.009, 0.068).rotation.z = 0.6;
    box(body, inset, -0.173, 0.183, z, 0.024, 0.004, 0.025).rotation.z = 0.6;
  }
  // Articulated backs of the gloves and a wrist seal visible behind the cell.
  limb(support, cuff, [-0.39, -0.587, -0.04], [-0.7, -0.78, 0.32], 0.162, 0.19);
  limb(support, graphite, [-0.39, -0.59, -0.04], [-0.438, -0.62, 0.016], 0.168, 0.177);
  for (const object of [body, shuttle, cell, support, rearHand, display, marking]) bake(object);

  // Object-space finish follows each casting as it moves. Isolated nicks are
  // elongated along the shell; the broader signal breaks up uniform paint.
  for (const material of [ivory, pearl, orange, darkOrange, graphite, steel, cuff, rubber]) {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vFinish;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n vFinish = position;',
        );
      shader.fragmentShader =
        `varying vec3 vFinish;
        float finishHash(vec3 p) {
          p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z);
        }
        float finishNoise(vec3 p) {
          vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(finishHash(i),finishHash(i+vec3(1,0,0)),f.x),mix(finishHash(i+vec3(0,1,0)),finishHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(finishHash(i+vec3(0,0,1)),finishHash(i+vec3(1,0,1)),f.x),mix(finishHash(i+vec3(0,1,1)),finishHash(i+vec3(1,1,1)),f.x),f.y),f.z);
        }\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float grain=finishNoise(vFinish*41.);
          float nick=finishNoise(vFinish*vec3(152.,139.,28.));
          diffuseColor.rgb*=.87+.16*grain+.07*finishNoise(vFinish*7.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.092,.09),smoothstep(.82,.95,nick)*.66);
        `,
        );
    };
  }

  scene.add(new THREE.HemisphereLight(0xe2efff, 0x8b7369, 1.82));
  function sun(color, intensity, x, y, z) {
    const lamp = new THREE.DirectionalLight(color, intensity);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  sun(0xffe5bc, 2.05, -3, 5, 2);
  sun(0x91bdff, 1.55, 3, 2, -4);
  const flash = group(rig);
  flash.position.copy(muzzleFace);
  const plasma = luminous(0x43cfff, {
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const core = luminous(0xedffff);
  pad(flash, core, 0, 0, -0.116, 0.052, 0.052, 0.18);
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6;
    const plume = part(
      flash,
      new THREE.ConeGeometry(0.052, 0.45, 5),
      plasma,
      0.054 * Math.cos(angle),
      0.054 * Math.sin(angle),
      -0.19,
    );
    plume.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.39 * Math.cos(angle), 0.39 * Math.sin(angle), -1).normalize(),
    );
  }
  bake(flash);
  const pulse = new THREE.PointLight(0x51ddff, 0, 2.6);
  pulse.position.set(-0.19, 0.17, -1.78);
  rig.add(pulse);
  flash.visible = false;
  let kick = 0,
    velocity = 0,
    flare = 0,
    stride = 0,
    clock = 0;
  let aiming = 0,
    running = 0,
    walking = 0,
    reloadClock = 0,
    reloadPose = 0,
    previousAmmo = -1,
    previousCapacity = -1;
  function fire() {
    velocity = Math.min(velocity + 11.2, 16);
    flare = 0.073;
    flash.rotation.z = (flash.rotation.z + 2.4) % TAU;
    flash.visible = true;
    flash.scale.setScalar(1);
    pulse.intensity = 2.2;
  }
  const defaultCapacity = 12;
  function update(dt = 0, state = {}) {
    const elapsed = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const {
      aspect = camera.aspect,
      time,
      moving = false,
      sprint = false,
      ads = false,
      reload = false,
      capacity = defaultCapacity,
      ammo = capacity,
    } = state;
    if (Number.isFinite(aspect) && aspect > 0 && aspect !== camera.aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    clock += elapsed;
    const t = Number.isFinite(time) ? time : clock;
    const smooth = 1 - Math.exp(-13 * elapsed);
    walking = lerp(walking, clamp(Number(moving), 0, 1), smooth);
    running = lerp(running, clamp(Number(sprint), 0, 1), smooth);
    aiming = lerp(aiming, reload ? 0 : clamp(Number(ads), 0, 1), smooth);
    stride += elapsed * (8.8 + 3.8 * running) * walking;
    // A numeric reload is normalized cycle progress. Boolean callers can hold
    // the flag for their own duration; the cell seats when the flag clears.
    let reloadTarget = 0;
    if (typeof reload === 'number') {
      reloadTarget = Math.sin(Math.PI * clamp(reload, 0, 1));
    } else if (reload) {
      reloadClock += elapsed;
      reloadTarget = Math.min(1, reloadClock * 4);
    } else reloadClock = 0;
    reloadPose = lerp(reloadPose, reloadTarget, 1 - Math.exp(-16 * elapsed));
    // Exact critically damped spring, including low-frame-rate updates.
    const decay = Math.exp(-19 * elapsed),
      slope = velocity + 19 * kick;
    kick = (kick + slope * elapsed) * decay;
    velocity = (velocity - 19 * slope * elapsed) * decay;
    flare = Math.max(0, flare - elapsed);
    flash.visible = flare > 0;
    flash.scale.setScalar(0.42 + (0.8 * flare) / 0.073);
    plasma.opacity = (0.77 * flare) / 0.073;
    pulse.intensity = (2.2 * flare) / 0.073;
    const sway = (1 - aiming) * (1 - reloadPose);
    // Reserve a fixed model-space margin for the panel and its motion on narrow screens.
    const hipX = Math.max(0, 0.84 * camera.aspect - 0.38);
    const breath = Math.sin(t * 1.62) * 0.008;
    rig.position.set(
      lerp(hipX, 0, aiming) +
        sway * (0.024 * Math.sin(stride) * walking + 0.006 * Math.sin(t * 0.84)) -
        0.1 * reloadPose,
      lerp(-0.852, -0.413, aiming) +
        (breath + 0.019 * walking * Math.cos(stride * 2)) * sway -
        0.037 * running +
        0.1 * reloadPose,
      lerp(-3.02, -2.62, aiming) + kick * 0.31,
    );
    rig.rotation.set(
      lerp(0.047, 0, aiming) + kick * 0.21 - 0.105 * running + 0.13 * reloadPose,
      lerp(0.15, 0, aiming) - 0.105 * running + 0.003 * walking * Math.cos(stride) * sway,
      lerp(-0.034, 0, aiming) -
        0.11 * running -
        0.55 * reloadPose +
        0.006 * walking * Math.sin(stride) * sway,
    );
    cell.position.set(-0.13 * reloadPose, -0.48 * reloadPose, 0.07 * reloadPose);
    cell.rotation.z = -0.18 * reloadPose;
    support.position.set(0.068 * reloadPose, -0.22 * reloadPose, 0.53 * reloadPose);
    shuttle.position.z = kick * 0.7;
    reticle.visible = aiming > 0.6;
    if (reticle.visible) {
      // Intersect the center ray with the moving lens in rig space. Recoil moves
      // the housing around this point, while solid rim geometry still occludes it.
      camera.updateWorldMatrix(true, false);
      rig.updateWorldMatrix(true, false);
      sightRay.setFromCamera(screenCenter, camera);
      sightRay.ray.applyMatrix4(inverseRig.copy(rig.matrixWorld).invert());
      const hit = sightRay.ray.intersectPlane(lensPlane, reticle.position);
      const clearance = hit ? Math.min(0.15 - Math.abs(hit.x), 0.11 - Math.abs(hit.y - 0.413)) : 0;
      reticleLight.opacity =
        THREE.MathUtils.smoothstep(clearance, 0.035, 0.075) *
        THREE.MathUtils.smoothstep(aiming, 0.6, 0.98);
      reticle.visible = reticleLight.opacity > 0;
    }
    const total = clamp(
      Math.floor(Number.isFinite(capacity) ? capacity : defaultCapacity),
      0,
      Number.MAX_SAFE_INTEGER,
    );
    const count = clamp(Math.floor(Number.isFinite(ammo) ? ammo : 0), 0, Number.MAX_SAFE_INTEGER);
    if (count !== previousAmmo || total !== previousCapacity) {
      writeNumber(currentFigures, count, ammoLight, 0.076, 0.233, true);
      writeNumber(capacityFigures, total, pale, 0.053, 0.14, false);
      ammoLight.color.setHex(count <= total * 0.25 ? 0xffba77 : 0x66f1ff);
      previousAmmo = count;
      previousCapacity = total;
    }
  }
  function reset() {
    kick = velocity = flare = stride = clock = 0;
    aiming = running = walking = reloadClock = reloadPose = 0;
    flash.rotation.z = 0;
    previousAmmo = previousCapacity = -1;
    update(0);
  }
  function muzzleNDC(target) {
    camera.updateWorldMatrix(true, false);
    return flash.getWorldPosition(target).project(camera);
  }
  reset();
  return {
    scene,
    camera,
    update,
    fire,
    reset,
    muzzleNDC,
    get sightActive() {
      return reticle.visible;
    },
  };
}
