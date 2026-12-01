import * as THREE from 'three';
import { heartPulses } from './heart-pulse.js';
const v = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  size = new THREE.Vector3(),
  matrix = new THREE.Matrix4();
const up = new THREE.Vector3(0, 1, 0);
export function particles(scene) {
  const discharge = heartPulses(scene);
  const particles = [],
    beams = [];
  const lamp = new THREE.PointLight('#83ffeb', 0, 8, 2),
    impactLamp = new THREE.PointLight('#ffad76', 0, 7, 2);
  scene.add(lamp, impactLamp);
  const motes = [];
  const glowSize = 64,
    pixels = new Uint8Array(glowSize * glowSize * 4);
  for (let y = 0; y < glowSize; y++)
    for (let x = 0; x < glowSize; x++) {
      const r = Math.hypot((x + 0.5) / glowSize - 0.5, (y + 0.5) / glowSize - 0.5) * 2;
      const idx = (y * glowSize + x) * 4;
      pixels[idx] = pixels[idx + 1] = pixels[idx + 2] = 255;
      pixels[idx + 3] = Math.round(255 * Math.exp(-5.5 * r * r) * Math.max(0, 1 - r * r));
    }
  const glow = new THREE.DataTexture(pixels, glowSize, glowSize);
  glow.needsUpdate = true;
  glow.magFilter = THREE.LinearFilter;
  const glintMaterial = new THREE.SpriteMaterial({
    map: glow,
    color: '#ffe2ab',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const glints = Array.from({ length: 8 }, () => {
    const s = new THREE.Sprite(glintMaterial.clone());
    s.visible = false;
    scene.add(s);
    return s;
  });
  const sparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    200,
  );
  sparks.count = 0;
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(sparks);
  const lines = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 5),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    30,
  );
  lines.count = 0;
  lines.frustumCulled = false;
  scene.add(lines);
  function burst(p, amount = 8, hot = false) {
    impactLamp.position.copy(p);
    impactLamp.intensity = amount > 15 ? 14 : 3.4;
    const sprite = glints.find((s) => !s.visible);
    if (sprite) {
      sprite.visible = true;
      sprite.position.copy(p);
      sprite.material.color.set(hot ? '#ffbb71' : '#9affef');
      motes.push({ sprite, life: 0.21, scale: amount > 15 ? 3 : 0.95 });
    }
    const shades = hot ? ['#ffd889', '#ff7048', '#fffad9'] : ['#c5fff3', '#8fe6d0', '#ffe6a5'];
    for (let i = 0; i < amount && particles.length < 195; i++) {
      const life = 0.12 + Math.random() * (hot ? 0.53 : 0.35);
      particles.push({
        p: p.clone(),
        v: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.26) * 9,
          (Math.random() - 0.5) * 9,
        ),
        life,
        max: life,
        width: (0.025 + Math.random() * 0.065) * (hot ? 1.5 : 1),
        color: new THREE.Color(shades[i % 3]),
      });
    }
  }
  function pulse(a, b, camera) {
    lamp.position.copy(a);
    lamp.intensity = 10;
    discharge.emit(a, b, camera);
  }
  function tracer(a, b, col, width, life) {
    if (beams.length < 28)
      beams.push({ a: a.clone(), b: b.clone(), w: width, c: new THREE.Color(col), life, max: life });
  }
  function update(dt) {
    discharge.update(dt);
    lamp.intensity *= Math.exp(-31 * dt);
    impactLamp.intensity *= Math.exp(-22 * dt);
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life -= dt;
      if (m.life <= 0) {
        m.sprite.visible = false;
        motes.splice(i, 1);
        continue;
      }
      const f = m.life / 0.21;
      m.sprite.scale.setScalar(m.scale * (1.36 - 0.64 * f));
      m.sprite.material.opacity = f * 0.8;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.p.addScaledVector(p.v, dt);
      p.v.y -= 7 * dt;
    }
    sparks.count = particles.length;
    particles.forEach((p, i) => {
      size.set(p.width, p.width * 2.9, p.width).multiplyScalar(p.life / p.max);
      q.setFromUnitVectors(up, v.copy(p.v).normalize());
      sparks.setMatrixAt(i, matrix.compose(p.p, q, size));
      sparks.setColorAt(i, p.color);
    });
    for (let i = beams.length - 1; i >= 0; i--) {
      if ((beams[i].life -= dt) <= 0) beams.splice(i, 1);
    }
    lines.count = beams.length;
    beams.forEach((b, i) => {
      v.subVectors(b.b, b.a);
      size.set((b.w * b.life) / b.max, v.length(), (b.w * b.life) / b.max);
      q.setFromUnitVectors(up, v.normalize());
      lines.setMatrixAt(i, matrix.compose(v.addVectors(b.a, b.b).multiplyScalar(0.5), q, size));
      lines.setColorAt(i, b.c);
    });
    sparks.instanceMatrix.needsUpdate = true;
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    lines.instanceMatrix.needsUpdate = true;
    if (lines.instanceColor) lines.instanceColor.needsUpdate = true;
  }
  return {
    burst,
    pulse,
    tracer,
    update,
    reset() {
      discharge.reset();
      particles.length = beams.length = motes.length = 0;
      glints.forEach((s) => {
        s.visible = false;
      });
      lamp.intensity = impactLamp.intensity = 0;
      update(0);
    },
  };
}

export function spores(scene) {
  const count = 100,
    data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data[i * 3] = (Math.random() - 0.5) * 55;
    data[i * 3 + 1] = Math.random() * 9;
    data[i * 3 + 2] = Math.random() * 90 - 67;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t;varying float a;void main(){vec3 p=position;p.x+=.9*sin(t*.22+p.z);p.y+=.55*sin(t*.53+p.x);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(28./max(1.,-mv.z),1.,4.);a=.25+.55*pow(.5+.5*sin(t*1.2+p.z),2.);}`,
    fragmentShader: `varying float a;void main(){float l=length(gl_PointCoord-.5);gl_FragColor=vec4(.74,1.,.82,(1.-smoothstep(.1,.5,l))*a);}`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return (t) => {
    mat.uniforms.t.value = t;
  };
}
