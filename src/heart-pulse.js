import * as THREE from 'three';

// A small P wave, a sharp QRS complex, then a rounded T wave. Both termini
// stay on the shot so even a grazing hit finishes at the actual contact point.
const trace = [
  [0, 0],
  [0.08, 0],
  [0.13, 0.05],
  [0.16, 0.13],
  [0.18, 0.14],
  [0.21, 0.05],
  [0.24, 0],
  [0.3, 0],
  [0.337, -0.19],
  [0.37, 1],
  [0.409, -0.48],
  [0.445, 0.055],
  [0.48, 0],
  [0.57, 0],
  [0.605, 0.035],
  [0.64, 0.14],
  [0.675, 0.22],
  [0.71, 0.23],
  [0.75, 0.16],
  [0.79, 0.045],
  [0.825, 0],
  [0.935, 0],
  [1, 0],
];
const count = trace.length;
const lifespan = 0.21;
const startClip = new THREE.Vector3(),
  endClip = new THREE.Vector3();
const right = new THREE.Vector3(),
  up = new THREE.Vector3(),
  axis = new THREE.Vector2();
const points = Array.from({ length: count }, () => new THREE.Vector3());

const vertex = `
attribute vec3 opposite;
attribute float endSign;
attribute float side;
attribute float along;
uniform float aspect;
varying vec2 stroke;
varying float segmentLength;
varying float travel;
void main() {
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.);
  vec4 other = projectionMatrix * modelViewMatrix * vec4(opposite,1.);
  vec2 axis = endSign * (p.xy/max(.01,p.w)-other.xy/max(.01,other.w)) * vec2(aspect,1.);
  float span = max(.00001,length(axis));
  vec2 tangent = axis / span;
  vec2 normal = vec2(-tangent.y,tangent.x);
  float width = .017;
  float cap = (along>0. && along<1.) ? endSign : 0.;
  p.xy += (normal*side + tangent*cap) * vec2(1./aspect,1.) * width * p.w;
  gl_Position = p;
  segmentLength = span / width;
  stroke = vec2((endSign>0. ? segmentLength : 0.) + cap, side);
  travel = along;
}`;
const fragment = `
uniform float age;
varying vec2 stroke;
varying float segmentLength;
varying float travel;
void main() {
  float r = length(vec2(stroke.x - clamp(stroke.x,0.,segmentLength), stroke.y));
  if(r>=1.) discard;
  float afterglow = 1. - smoothstep(.18,1.,age);
  float surge = exp(-pow((travel - age*2.6)*6.,2.));
  float core = 1. - smoothstep(.045, .17, r);
  float corona = exp(-5.2*r*r) * (1.-r);
  vec3 color = mix(vec3(.025,.75,.97),vec3(.83,1.,.96),core);
  float opacity = afterglow * (.68*corona + .48*core) * (.79+.21*surge);
  gl_FragColor = vec4(color, min(1.,opacity));
}`;

function makeRibbon(scene) {
  const geometry = new THREE.BufferGeometry(),
    sides = [],
    ends = [],
    along = [],
    indices = [];
  for (const name of ['position', 'opposite']) {
    const attr = new THREE.BufferAttribute(new Float32Array((count - 1) * 12), 3);
    geometry.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
  }
  for (let i = 0; i < count - 1; i++) {
    const n = i * 4;
    sides.push(-1, 1, -1, 1);
    ends.push(-1, -1, 1, 1);
    along.push(trace[i][0], trace[i][0], trace[i + 1][0], trace[i + 1][0]);
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  geometry.setAttribute('endSign', new THREE.Float32BufferAttribute(ends, 1));
  geometry.setIndex(indices);
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { age: { value: 0 }, aspect: { value: 1 } },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.forceSinglePass = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Electromagnetic pulse';
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, elapsed: 0, fresh: false };
}

export function heartPulses(scene) {
  // At six shots per second at most two discharges overlap.
  const pool = Array.from({ length: 3 }, () => makeRibbon(scene));
  let next = 0;
  function emit(start, end, camera) {
    const shot = pool[next];
    next = (next + 1) % pool.length;
    startClip.copy(start).applyMatrix4(camera.matrixWorldInverse);
    endClip.copy(end).applyMatrix4(camera.matrixWorldInverse);
    const nearDepth = -startClip.z,
      farDepth = -endClip.z;
    if (nearDepth <= 0 || farDepth <= 0) return;
    startClip.applyMatrix4(camera.projectionMatrix);
    endClip.applyMatrix4(camera.projectionMatrix);
    axis.set((endClip.x - startClip.x) * camera.aspect, endClip.y - startClip.y);
    const span = axis.length();
    if (span > 0.001) axis.multiplyScalar(1 / span);
    else axis.set(1, 0);
    const normal = new THREE.Vector2(-axis.y, axis.x);
    if (normal.y < 0) normal.negate();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    const lens = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2));
    const amplitude = THREE.MathUtils.clamp(span * 0.3, 0.062, 0.16);
    // At high magnification the receiver hides the near portion of the shot.
    // Place the spike in the portion visible through the optic.
    const shift = 1.0 + 1.85 * (1 - THREE.MathUtils.smoothstep(span, 0.22, 0.49));
    for (let i = 0; i < count; i++) {
      const [knot, beat] = trace[i];
      const t = 1 - (1 - knot) ** shift;
      // Perspective-correct spacing keeps the waveform readable looking down
      // its length. The resulting vertices live in the world, with normal depth tests.
      const f = (t * nearDepth) / (farDepth * (1 - t) + nearDepth * t);
      const viewScale = THREE.MathUtils.lerp(nearDepth, farDepth, f) * lens;
      const bow = Math.sin(t * Math.PI) * Math.max(0, 0.18 - span);
      points[i]
        .lerpVectors(start, end, f)
        .addScaledVector(right, (normal.x * amplitude * beat + axis.x * bow) * viewScale)
        .addScaledVector(up, (normal.y * amplitude * beat + axis.y * bow) * viewScale);
    }
    const attrs = shot.mesh.geometry.attributes;
    for (let i = 0; i < count - 1; i++) {
      for (let j = 0; j < 4; j++) {
        const p = points[j < 2 ? i : i + 1],
          other = points[j < 2 ? i + 1 : i];
        attrs.position.setXYZ(4 * i + j, p.x, p.y, p.z);
        attrs.opposite.setXYZ(4 * i + j, other.x, other.y, other.z);
      }
    }
    attrs.position.needsUpdate = attrs.opposite.needsUpdate = true;
    shot.mesh.material.uniforms.age.value = 0;
    shot.mesh.material.uniforms.aspect.value = camera.aspect;
    shot.elapsed = 0;
    shot.fresh = true;
    shot.mesh.visible = true;
  }
  function update(dt) {
    for (const shot of pool) {
      if (!shot.mesh.visible) continue;
      if (!shot.fresh) shot.elapsed += dt;
      shot.fresh = false;
      shot.mesh.material.uniforms.age.value = shot.elapsed / lifespan;
      shot.mesh.visible = shot.elapsed < lifespan;
    }
  }
  return {
    emit,
    update,
    reset() {
      for (const shot of pool) shot.mesh.visible = false;
    },
  };
}
