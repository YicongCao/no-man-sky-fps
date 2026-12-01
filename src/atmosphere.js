import * as THREE from 'three';

// A small procedural light sprite supplies the haze around bioluminescent plants.
// Depth testing lets nearer stems, animals and rocks cut into the halo.
export function bioluminescence(scene, height) {
  const n = 80,
    data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const r = 2 * Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5),
        k = (j * n + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = 255;
      data[k + 3] = Math.round(255 * Math.exp(-3.6 * r * r) * Math.max(0, 1 - r * r) ** 2);
    }
  const map = new THREE.DataTexture(data, n, n);
  map.needsUpdate = true;
  map.magFilter = THREE.LinearFilter;
  const glows = [];
  function light(x, y, z, w, h, color, opacity) {
    const m = new THREE.SpriteMaterial({
      color,
      map,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(m);
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    scene.add(sprite);
    glows.push({ sprite, opacity });
  }
  const fungi = [
    [-6.15, 5.9, 4.85],
    [-6.55, 8.7, 2.05],
    [-7.7, 2.9, 3.15],
    [8.7, 2.1, 3.5],
    [9.8, 3.6, 2.15],
    [-14.8, -13.5, 4.55],
    [19, -47, 4.1],
  ];
  fungi.forEach(([x, z, s], i) =>
    light(x, height(x, z) + s * 0.84, z + 0.18, s * 1.8, s * 0.64, i % 2 ? '#6461f1' : '#a85eee', 0.14),
  );
  light(-9.8, 12.8, -36, 5.0, 8.1, '#cc79fc', 0.15);
  light(16.8, 17.7, -49, 4.4, 6.8, '#7bf9ff', 0.14);
  light(3, 21, -117, 9, 26, '#77fdff', 0.21);
  light(-21, 9, -25, 4.2, 13, '#a9fffe', 0.14);
  return (t) => {
    glows.forEach(({ sprite, opacity }, i) => {
      sprite.material.opacity = opacity * (0.91 + 0.09 * Math.sin(t * 1.4 + i));
    });
  };
}
