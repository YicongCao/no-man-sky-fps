import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mix = (a, b, t) => a + (b - a) * t;
export function smoothstep(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
export function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(x, z) {
  let v = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  v = Math.imul(v ^ (v >>> 15), 0x85ebca6b);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const ax = smoothstep(0, 1, x - ix),
    az = smoothstep(0, 1, z - iz);
  return mix(
    mix(hash(ix, iz), hash(ix + 1, iz), ax),
    mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), ax),
    az,
  );
}
const swatches = new Map();
export function ink(hex) {
  if (!swatches.has(hex)) swatches.set(hex, new THREE.Color(hex));
  return swatches.get(hex);
}
export const tinted = (a, b, t) => ink(a).clone().lerp(ink(b), t);

// Indexing the rings keeps the curved silhouettes smooth. Separate rings at a lip or
// ledge give it a sharp rock edge without outlining the underlying triangles.
export class Surface {
  constructor() {
    this.xyz = [];
    this.rgb = [];
    this.indices = [];
  }
  point(x, y, z, color) {
    const i = this.xyz.length / 3;
    this.xyz.push(x, y, z);
    const c = typeof color === 'string' ? ink(color) : color;
    this.rgb.push(c.r, c.g, c.b);
    return i;
  }
  triangle(a, b, c) {
    this.indices.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d);
  }
  bridge(a, b, loop = true) {
    for (let i = 0; i < (loop ? a.length : a.length - 1); i++) {
      const j = (i + 1) % a.length;
      this.quad(a[i], b[i], b[j], a[j]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}
export function tube(surface, path, radii, colors, sides = 6) {
  let prev;
  for (let j = 0; j < path.length; j++) {
    const p = path[j];
    const next = path[Math.min(j + 1, path.length - 1)],
      last = path[Math.max(j - 1, 0)];
    const tangent = new THREE.Vector3(
      next[0] - last[0],
      next[1] - last[1],
      next[2] - last[2],
    ).normalize();
    const ref = Math.abs(tangent.z) < 0.92 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const u = tangent.clone().cross(ref).normalize(),
      v = u.clone().cross(tangent);
    const ring = [];
    for (let k = 0; k < sides; k++) {
      const a = (TAU * k) / sides;
      const du = Math.cos(a) * radii[j],
        dv = Math.sin(a) * radii[j];
      ring.push(
        surface.point(
          p[0] + u.x * du + v.x * dv,
          p[1] + u.y * du + v.y * dv,
          p[2] + u.z * du + v.z * dv,
          colors[j],
        ),
      );
    }
    if (prev) surface.bridge(prev, ring);
    prev = ring;
  }
}
export function materials() {
  return {
    body: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  };
}
export function addSurface(group, surface, material, name) {
  if (!surface.indices.length) return;
  const mesh = new THREE.Mesh(surface.geometry(), material);
  mesh.name = name;
  group.add(mesh);
  return mesh;
}
export class Specimen {
  constructor() {
    this.body = new Surface();
    this.light = new Surface();
    this.instances = [];
  }
  place(x, y, z, sx, sy = sx, sz = sx, angle = 0) {
    const m = new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(sx, sy, sz));
    this.instances.push(m.setPosition(x, y, z));
  }
  plant(group, material, name) {
    if (!this.instances.length) return;
    for (const part of ['body', 'light']) {
      if (!this[part].indices.length) continue;
      const mesh = new THREE.InstancedMesh(this[part].geometry(), material[part], this.instances.length);
      this.instances.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = `${name} · ${part}`;
      group.add(mesh);
    }
  }
}
