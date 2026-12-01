import * as THREE from 'three';
import { TAU, mix } from './terrain-mesh.js';

export const waterLevel = -0.35;
export const riverX = (z) => -3.15 + 3.1 * Math.sin(z * 0.118) + 4.7 * Math.sin(z * 0.049 + 0.78);
export const riverWidth = (z) => 1.68 + 0.37 * Math.sin(z * 0.186 + 0.4) + 0.32 * Math.cos(z * 0.082);
const noiseGLSL = `
float hash21(vec2 p) {
  vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z);
}
float valueNoise(vec2 p) {
  vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(a),hash21(a+vec2(1,0)),f.x),mix(hash21(a+vec2(0,1)),hash21(a+1.),f.x),f.y);
}`;
const commonVertex = `
#include <common>
#include <fog_pars_vertex>
varying vec2 coord;
varying vec3 world;
void main(){ coord=uv; world=(modelMatrix*vec4(position,1.)).xyz;
 vec4 mvPosition=viewMatrix*vec4(world,1.); gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const finish = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`;
function flowingMaterial(fragment, time) {
  const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  uniforms.clockTime = time;
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: commonVertex,
    fragmentShader: `
    #include <common>
    #include <fog_pars_fragment>
    varying vec2 coord; varying vec3 world; uniform float clockTime;
    ${noiseGLSL}\n${fragment}\n${finish}`,
    side: THREE.DoubleSide,
    fog: true,
  });
}
function sheet(group, name, positions, uv, indices, material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const mesh = new THREE.Mesh(g, material);
  mesh.name = name;
  group.add(mesh);
}
export function makeStream(group, time) {
  const positions = [],
    uv = [],
    indices = [];
  for (let i = 0; i <= 360; i++) {
    const z = mix(-97, 48, i / 360),
      center = riverX(z),
      w = riverWidth(z);
    for (const side of [-1, 1]) {
      positions.push(center + side * w, waterLevel, z);
      uv.push(side, z);
    }
    if (i) {
      const k = i * 2;
      indices.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
    }
  }
  const material = flowingMaterial(
    `void main(){
    vec2 p=world.xz; float t=clockTime;
    float bank=abs(coord.x);
    float longWave=1.35*p.y+1.1*p.x+.85*sin(.7*p.x+.33*p.y)+t*.92;
    float shortWave=5.4*p.y-2.4*p.x+2.7*valueNoise(p*.65)+1.92*t;
    float fineWave=12.8*p.y+3.6*p.x+3.4*sin(.82*p.x+.7*p.y)-3.4*t;
    float fineFade=1.-smoothstep(.12,.65,fwidth(fineWave));
    vec3 n=normalize(vec3(.041*cos(longWave)-.043*cos(shortWave)+.023*fineFade*cos(fineWave),1.,.068*cos(longWave)+.084*cos(shortWave)+.059*fineFade*cos(fineWave)));
    vec3 viewDir=normalize(cameraPosition-world);
    float fresnel=pow(1.-clamp(dot(n,viewDir),0.,1.),3.4);
    float gravel=valueNoise(p*5.7)+.48*valueNoise(p*14.);
    vec3 bed=mix(vec3(.011,.17,.21),vec3(.052,.51,.46),smoothstep(.18,.99,bank)*(.58+.31*gravel));
    float caustic=abs(sin(5.*p.x+2.3*sin(p.y*2.4+t*.6))+sin(p.y*4.2+.5*t+sin(p.x*3.)));
    bed+=vec3(.04,.15,.115)*(1.-smoothstep(.012,.115,caustic))*smoothstep(.32,.86,bank);
    vec3 reflected=mix(vec3(.17,.30,.45),vec3(.37,.72,.73),smoothstep(-.07,.21,n.z+.08*sin(longWave)));
    vec3 rgb=mix(bed,reflected,.13+.72*fresnel);
    vec3 halfVec=normalize(viewDir+normalize(vec3(-.46,.33,-.81)));
    rgb+=vec3(.72,.83,.74)*pow(max(0.,dot(n,halfVec)),90.);
    float crest=smoothstep(.82,.98,sin(shortWave+.30*sin(fineWave)))*smoothstep(.54,.84,valueNoise(p*vec2(1.5,.7)+vec2(0,t*.17)));
    rgb+=vec3(.11,.27,.28)*crest;
    float edge=.94-.065*valueNoise(vec2(coord.y*3.6,t*.5));
    float foam=(1.-smoothstep(.0,.033,abs(bank-edge)))*smoothstep(.18,.57,valueNoise(p*4.+vec2(t*.32,0.)));
    rgb=mix(rgb,vec3(.61,.90,.79),foam*.84);
    gl_FragColor=vec4(rgb,1.);`,
    time,
  );
  sheet(group, 'Opaline stream', positions, uv, indices, material);
}

export function falls(group, time, curtains) {
  const positions = [],
    uv = [],
    indices = [];
  for (const [x, top, z, w, bottom] of curtains) {
    const start = positions.length / 3;
    for (let k = 0; k <= 6; k++) {
      const s = k / 6,
        y = mix(top, bottom, s),
        curl = Math.sin(s * TAU * 0.6) * w * 0.12 + s * s * 0.35;
      for (let j = 0; j <= 7; j++) {
        const u = j / 7;
        positions.push(
          x + (u - 0.5) * w * (1 + s * 0.23),
          y + 0.09 * Math.sin(u * 9) * (1 - s),
          z + curl + 0.12 * Math.sin(u * 13) * s,
        );
        uv.push(u, y);
        if (k && j) {
          const n = start + k * 8 + j;
          indices.push(n - 9, n - 1, n, n - 9, n, n - 8);
        }
      }
    }
  }
  const mat = flowingMaterial(
    `void main(){
    float x=coord.x, y=coord.y+clockTime*2.7;
    float filament=valueNoise(vec2(x*27.,y*.43))+ .38*valueNoise(vec2(x*51.,y*1.43));
    if(filament<.20 || min(x,1.-x)<.037*valueNoise(vec2(y*.9,x*3.))) discard;
    vec3 water=mix(vec3(.10,.38,.49),vec3(.68,.94,.88),smoothstep(.30,.96,filament));
    gl_FragColor=vec4(water,1.);`,
    time,
  );
  sheet(group, 'Hanging springs', positions, uv, indices, mat);
}

export function stoneWake(surface, x, z, rx, rz, phase) {
  for (let arc = 0; arc < 3; arc++) {
    const start = phase + arc * 1.94,
      span = arc === 2 ? 1.68 : 2.46;
    let previous;
    for (let j = 0; j <= 16; j++) {
      const t = j / 16,
        a = start + t * span,
        r = 1 + arc * 0.17 + 0.025 * Math.sin(a * 5 + phase),
        w = 0.014 + 0.042 * Math.sin(t * Math.PI);
      const row = [r, r + w].map((d, i) =>
        surface.point(
          x + rx * d * Math.cos(a),
          waterLevel + 0.013 + arc * 0.001,
          z + rz * d * Math.sin(a),
          i ? '#68c6c4' : '#c1f1d9',
        ),
      );
      if (previous) surface.bridge(previous, row, false);
      previous = row;
    }
  }
}
