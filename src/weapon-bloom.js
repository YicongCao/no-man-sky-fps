import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vertex = `
varying vec2 st;
void main() {
  st = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
const blur = `
uniform sampler2D source;
uniform vec2 stepUV;
varying vec2 st;
vec3 blurredLight() {
  vec3 light = texture2D(source, st).rgb * .227027;
  light += (texture2D(source, st + stepUV * 1.384615).rgb
          + texture2D(source, st - stepUV * 1.384615).rgb) * .316216;
  light += (texture2D(source, st + stepUV * 3.230769).rgb
          + texture2D(source, st - stepUV * 3.230769).rgb) * .070270;
  return light;
}`;

// Use the viewmodel's opaque surfaces as occluders in the glow mask. The
// landscape and bright ceramic finish never enter the blur.
export function weaponBloom(renderer, weapon) {
  const mask = new THREE.WebGLRenderTarget(1, 1);
  const horizontal = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  const skip = new THREE.MeshBasicMaterial({ visible: false });
  const surfaces = [];
  weapon.scene.traverse((mesh) => {
    if (mesh.isMesh) surfaces.push({ mesh, original: null });
  });
  const blurMaterial = new THREE.ShaderMaterial({
    uniforms: { source: { value: mask.texture }, stepUV: { value: new THREE.Vector2() } },
    vertexShader: vertex,
    fragmentShader: blur + 'void main(){ gl_FragColor = vec4(blurredLight(), 1.); }',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const composite = new THREE.ShaderMaterial({
    uniforms: { source: { value: horizontal.texture }, stepUV: { value: new THREE.Vector2() } },
    vertexShader: vertex,
    fragmentShader:
      blur +
      `
    void main(){
      vec3 light = blurredLight();
      gl_FragColor = vec4(light * .96, 1.);
    }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  const quad = new FullScreenQuad(blurMaterial),
    clearColor = new THREE.Color();
  function resize(width, height) {
    const w = Math.max(1, Math.ceil(width * 0.5)),
      h = Math.max(1, Math.ceil(height * 0.5));
    mask.setSize(w, h);
    horizontal.setSize(w, h);
    blurMaterial.uniforms.stepUV.value.set(1.6 / w, 0);
    composite.uniforms.stepUV.value.set(0, 1.6 / h);
  }
  function render() {
    const previousTarget = renderer.getRenderTarget();
    const previousAlpha = renderer.getClearAlpha();
    renderer.getClearColor(clearColor);
    for (const surface of surfaces) {
      const mat = surface.mesh.material;
      surface.original = mat;
      if (!mat.userData.weaponBloom) {
        surface.mesh.material = mat.depthWrite && mat.visible ? black : skip;
      }
    }
    renderer.setRenderTarget(mask);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(weapon.scene, weapon.camera);
    for (const surface of surfaces) surface.mesh.material = surface.original;
    renderer.setClearColor(clearColor, previousAlpha);
    renderer.setRenderTarget(horizontal);
    quad.material = blurMaterial;
    quad.render(renderer);
    renderer.setRenderTarget(previousTarget);
    quad.material = composite;
    quad.render(renderer);
  }
  return { resize, render };
}
