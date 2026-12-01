import * as THREE from 'three';

// Bake the sky once. Its cubemap also provides coherent highlights on the carbine.
const skyFragment = /* glsl */ `
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float s=0.,w=.53;
  for(int i=0;i<5;i++){s+=noise(p)*w;p=mat2(1.67,1.22,-1.22,1.67)*p+8.3;w*=.48;}
  return s;
}
void main() {
  vec3 d=normalize(vDir);
  float alt=max(0.,d.y);
  vec3 sky=mix(vec3(.87,.79,.73),vec3(.31,.63,.73),smoothstep(-.06,.31,d.y));
  sky=mix(sky,vec3(.085,.28,.43),smoothstep(.12,.84,alt));
  vec3 sun=normalize(vec3(-.82,.45,-.7));
  float sunDot=max(0.,dot(d,sun));
  sky+=vec3(.32,.17,.065)*pow(sunDot,8.)+vec3(.36,.26,.13)*pow(sunDot,100.);
  // An inclined orbital plane intersects the gas giant both behind and in front.
  vec3 c=normalize(vec3(.31,.335,-1.))*4.0;
  float radius=.72;
  vec3 ringN=normalize(vec3(-.24,.88,.155));
  float nd=dot(d,ringN);
  float rt=dot(c,ringN)/(abs(nd)<.0001?.0001:nd);
  float radial=length(d*rt-c)/radius;
  float rings=smoothstep(1.17,1.24,radial)*(1.-smoothstep(1.89,1.95,radial))*step(0.,rt);
  float belt=clamp(.38+.18*sin(radial*192.)+.08*sin(radial*549.)+.39*smoothstep(1.65,1.71,radial)-.33*smoothstep(1.78,1.81,radial),0.,1.);
  belt*=1.-.82*exp(-pow((radial-1.53)*45.,2.));
  vec3 ringCol=mix(vec3(.89,.76,.64),vec3(.96,.86,.77),belt);
  float proj=dot(d,c);
  float disc=radius*radius-dot(c,c)+proj*proj;
  float pt=proj-sqrt(max(disc,0.));
  bool planet=disc>0. && proj>0.;
  if(!planet || rt>pt) sky=mix(sky,ringCol,rings*belt*.74);
  if(planet) {
    vec3 n=normalize(d*pt-c);
    vec3 axis=normalize(vec3(.21,.96,.16));
    float lat=dot(n,axis);
    vec2 p=vec2(atan(n.z,n.x),lat);
    float eddy=fbm(vec2(n.x*8.+n.z*3.,lat*17.));
    float w=lat + .048*eddy+.022*sin(n.x*7.+lat*4.);
    float striations=fbm(vec2(p.x*1.8,w*33.));
    float bands=.52+.23*sin(w*17.+1.1)+.11*sin(w*49.+eddy*3.)+.07*sin(w*111.)+.18*(striations-.5);
    vec3 gas=mix(vec3(.54,.405,.49),vec3(.98,.85,.70),smoothstep(.22,.81,bands));
    gas=mix(gas,vec3(.79,.62,.58),.27*clamp(eddy*2.-.6,0.,1.));
    vec2 storm=vec2((n.x+.16)*3.2,(lat+.24)*10.3);
    float vortex=length(storm)+.10*sin(atan(storm.y,storm.x)*2.+length(storm)*4.);
    gas=mix(gas,vec3(.71,.45,.43),.35*(1.-smoothstep(.22,.89,vortex)));
    gas+=vec3(.07,.04,.025)*exp(-pow((vortex-.68)*7.,2.));
    float light=dot(n,normalize(vec3(-.82,.39,-.03)));
    gas*=mix(.31,1.13,smoothstep(-.70,.78,light));
    float limb=pow(1.-max(0.,dot(n,-d)),3.);
    gas+=limb*vec3(.11,.20,.22);
    sky=mix(sky,gas,.79+.16*max(light,0.));
    if(rt<pt)sky=mix(sky,ringCol,rings*belt*.69);
  }
  // Thin atmospheric dust drifts across the silhouette, including its limb.
  vec2 cloudUV=d.xz/max(.13,d.y+.14);
  float billow=fbm(cloudUV*vec2(1.9,3.1)+11.);
  float detail=fbm(cloudUV*vec2(4.6,8.4)+4.7);
  float cumulus=smoothstep(.53,.73,billow+detail*.12)*smoothstep(-.06,.055,d.y)*(1.-smoothstep(.24,.63,d.y));
  float cirrus=smoothstep(.55,.78,fbm(cloudUV*vec2(.85,5.)+31.));
  sky=mix(sky,vec3(.92,.88,.83),cumulus*.58+cirrus*.095);
  vec2 st=vec2(atan(d.z,d.x),asin(d.y))*740.;
  float star=step(.998,hash(floor(st)))*(1.-smoothstep(.05,.47,length(fract(st)-.5)));
  sky+=vec3(star*.32)*smoothstep(.22,.65,d.y)*(planet?0.:1.);
  gl_FragColor=vec4(pow(max(sky,0.),vec3(2.2)),1.);
}`;

export function makeSky(renderer, scene) {
  const baker = new THREE.Scene();
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader:
      'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: skyFragment,
  });
  baker.add(new THREE.Mesh(geometry, material));
  const target = new THREE.WebGLCubeRenderTarget(1024, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const camera = new THREE.CubeCamera(0.01, 5, target);
  camera.update(renderer, baker);
  scene.background = target.texture;
  scene.environment = target.texture;
  scene.environmentIntensity = 0.38;
  geometry.dispose();
  material.dispose();
}
