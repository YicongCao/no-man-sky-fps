import * as THREE from 'three';
import './game.css';
import { makeSky } from './sky.js';
import { bioluminescence } from './atmosphere.js';
import { createWorld, groundHeight } from './world.js';
import { createHUD } from './hud.js';
import { createWeapon } from './weapon.js';
import { weaponBloom } from './weapon-bloom.js';
import { createGuardians, createRelays, dressHorizon } from './entities.js';
import { particles, spores } from './particles.js';
import { soundscape } from './sound.js';
import { encounter, magazine, reloadTime } from './encounter.js';
import { touchControls } from './touch.js';

const canvas = document.getElementById('world'),
  boot = document.getElementById('boot');
const clamp = THREE.MathUtils.clamp;
const gateDepths = [-22, -46];
const seedParam = new URLSearchParams(location.search).get('seed');
const seed = seedParam !== null && Number.isSafeInteger(Number(seedParam)) ? Number(seedParam) : 71;

function createGates(scene) {
  return gateDepths.map((z) => {
    const root = new THREE.Group();
    scene.add(root);
    const anchors = new THREE.MeshStandardMaterial({ color: '#46505c', roughness: 0.6 });
    const light = new THREE.MeshBasicMaterial({ color: '#ffc082' });
    for (const x of [-5, 5]) {
      const y = groundHeight(x, z);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.25, 2.2, 5), anchors);
      peg.position.set(x, y + 1, z);
      root.add(peg);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.21), light);
      tip.position.set(x, y + 2.2, z);
      root.add(tip);
    }
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 3.2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { clock: { value: 0 } },
        vertexShader:
          'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;uniform float clock;void main(){float stripe=pow(.5+.5*cos(v.y*65.-clock*1.3),11.);float edge=smoothstep(.02,.25,v.y)*(1.-smoothstep(.75,1.,v.y));float taper=1.-smoothstep(.06,.25,abs(v.x-.5));gl_FragColor=vec4(1.,.57,.29,edge*taper*(.025+.15*stripe));}',
      }),
    );
    field.position.set(0, groundHeight(0, z) + 1.4, z);
    root.add(field);
    return field;
  });
}

function launch() {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.01;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#95aabb', 0.0075);
  const camera = new THREE.PerspectiveCamera(59, 1, 0.075, 430);
  camera.rotation.order = 'YXZ';
  makeSky(renderer, scene);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(new THREE.HemisphereLight('#e3f7ff', '#886a90', 1.09));
  const sun = new THREE.DirectionalLight('#ffe1af', 2.6);
  sun.position.set(-34, 49, -40);
  sun.target.position.set(1, 0, -20);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -59, right: 59, top: 56, bottom: -56, near: 0.5, far: 160 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00023;
  sun.shadow.normalBias = 0.045;
  sun.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight('#91deeb', 0.71);
  rim.position.set(15, 17, -28);
  scene.add(rim);
  const world = createWorld(scene, seed);
  const skyLife = dressHorizon(scene, groundHeight),
    glow = bioluminescence(scene, groundHeight);
  const terminals = createRelays(scene, groundHeight),
    guards = createGuardians(scene),
    gates = createGates(scene);
  scene.traverse((obj) => {
    if (!obj.isMesh || (!obj.material?.isMeshLambertMaterial && !obj.material?.isMeshStandardMaterial))
      return;
    obj.receiveShadow = true;
    obj.castShadow = obj.name !== 'Mineral floodplain' && !obj.name.startsWith('Meadow');
  });
  // The static landscape supplies a single shadow atlas for the whole expedition.
  // Moving guardians remain legible through their own ground-contact shadows.
  guards.units.forEach((g) =>
    g.root.traverse((o) => {
      o.castShadow = false;
    }),
  );
  renderer.shadowMap.needsUpdate = true;
  const weapon = createWeapon();
  const bloom = weaponBloom(renderer, weapon);
  weapon.scene.environment = scene.environment;
  weapon.scene.environmentIntensity = 0.25;
  const fx = particles(scene),
    drift = spores(scene),
    audio = soundscape();
  const keys = new Set(),
    projected = new THREE.Vector3();
  let phase = 'ready',
    muted = false,
    yaw = 0,
    pitch = 0.044,
    jumping = 0,
    lift = 0,
    velocityY = 0,
    trigger = false,
    shotPressed = false,
    aiming = false,
    walking = 0,
    sprint = false,
    touchMode = false,
    pendingLock = false,
    sceneryTime = 0,
    stepClock = 0,
    kick = 0,
    ads = 0,
    gateNotice = 0;
  const hud = createHUD({
    onStart: start,
    onPause: pause,
    onRestart: restart,
    onMute() {
      muted = !muted;
      audio.mute(muted);
      paintHUD();
    },
  });
  const mission = encounter({
    scene,
    world,
    height: groundHeight,
    guards,
    terminals,
    camera,
    weapon,
    fx,
    audio,
    hud,
    finish,
  });
  const state = mission.state;
  const touch = touchControls(canvas, {
    look,
    playing: () => phase === 'play',
    reload: () => mission.reload(),
    pressFire: () => {
      shotPressed = true;
    },
    setAim: (active) => {
      aiming = active;
    },
  });
  function resetView() {
    weapon.reset();
    yaw = 0;
    pitch = 0.044;
    jumping = lift = velocityY = walking = stepClock = kick = ads = gateNotice = 0;
    sprint = false;
    sceneryTime = 0;
    camera.position.set(0, groundHeight(0, 16) + 2.1, 16);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.fov = 59;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function resetInputs() {
    keys.clear();
    shotPressed = trigger = aiming = sprint = false;
    walking = 0;
    state.stabilize = 0;
    touch.show(false);
  }
  function look(dx, dy, sensitivity = 0.00205) {
    if (phase !== 'play') return;
    const scale = sensitivity * (aiming ? 0.58 : 1);
    yaw -= dx * scale;
    pitch = clamp(pitch - dy * scale, -1.43, 1.43);
  }
  function activate() {
    if (!['ready', 'paused'].includes(phase)) return;
    pendingLock = false;
    phase = 'play';
    touch.show(touchMode);
    audio.start();
    paintHUD();
  }
  function start(e) {
    if (!['ready', 'paused'].includes(phase) || pendingLock) return;
    touchMode = e?.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches;
    audio.start();
    if (touchMode) {
      activate();
      return;
    }
    if (document.pointerLockElement === canvas) {
      activate();
      return;
    }
    pendingLock = true;
    try {
      if (!canvas.requestPointerLock) throw new Error('unavailable');
      const res = canvas.requestPointerLock();
      res?.catch(() => {
        pendingLock = false;
        hud.message('Click Deploy or Resume to capture the mouse');
      });
    } catch {
      pendingLock = false;
      hud.message('Mouse capture is unavailable in this browser');
    }
  }
  function release() {
    pendingLock = false;
    resetInputs();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  function pause() {
    if (phase !== 'play') return;
    phase = 'paused';
    release();
    paintHUD();
  }
  function finish(result) {
    if (phase !== 'play') return;
    phase = result;
    if (result === 'lost') fx.reset();
    release();
    paintHUD();
  }
  function restart(e) {
    release();
    mission.reset();
    resetView();
    phase = 'ready';
    mission.preview(0);
    paintHUD();
    start(e);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (phase === 'ready' || phase === 'paused') start(e);
  });
  // Mouse button events report each transition even when the other button is
  // held. Pointerdown/up alone report only the first press and last release.
  canvas.addEventListener('mousedown', (e) => {
    if (phase !== 'play' || document.pointerLockElement !== canvas) return;
    if (e.button === 0) shotPressed = trigger = true;
    if (e.button === 2) aiming = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) trigger = false;
    if (e.button === 2) aiming = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      if (pendingLock) activate();
      else if (phase !== 'play') document.exitPointerLock();
    } else {
      pendingLock = false;
      if (!touchMode) pause();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    pendingLock = false;
    hud.message('Click again to capture the mouse');
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      pause();
      return;
    }
    if (phase !== 'play') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code))
      e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && e.code === 'KeyR') mission.reload();
    if (!e.repeat && e.code === 'Space' && !jumping) {
      jumping = 1;
      velocityY = 5.6;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  function allowed(x, z) {
    if (z < (gateDepths[state.stage] ?? -83) + 0.2) {
      if (state.elapsed > gateNotice) {
        hud.message('Stabilize the current terminal to proceed');
        gateNotice = state.elapsed + 3;
      }
      return false;
    }
    return world.moveAllowed(x, z);
  }
  function move(dt) {
    let forward =
      Number(keys.has('KeyW') || keys.has('ArrowUp')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown')) +
      touch.input.y;
    let strafe =
      Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft')) +
      touch.input.x;
    const mag = Math.hypot(forward, strafe),
      normal = Math.max(1, mag);
    forward /= normal;
    strafe /= normal;
    walking = Math.min(1, mag);
    sprint = forward > 0.1 && !aiming && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    const velocity = (sprint ? 8.8 : aiming ? 3.2 : 5.8) * dt;
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      p = camera.position;
    const x = p.x + (strafe * cos - forward * sin) * velocity,
      z = p.z + (-forward * cos - strafe * sin) * velocity;
    if (allowed(x, p.z)) p.x = x;
    if (allowed(p.x, z)) p.z = z;
    if (jumping) {
      velocityY -= 15 * dt;
      lift += velocityY * dt;
      if (lift <= 0) {
        lift = velocityY = jumping = 0;
      }
    }
    stepClock += dt * (sprint ? 12 : 8.5) * walking;
    const bob = Math.sin(stepClock * 2) * 0.025 * walking;
    p.y = THREE.MathUtils.damp(p.y, groundHeight(p.x, p.z) + 2.1 + lift + bob, 20, dt);
    if (
      walking > 0.3 &&
      !jumping &&
      Math.floor(stepClock / Math.PI) !==
        Math.floor((stepClock - dt * (sprint ? 12 : 8.5) * walking) / Math.PI)
    )
      audio.step();
    kick = THREE.MathUtils.damp(kick, state.recoil * 0.026, 22, dt);
    camera.rotation.set(pitch + kick, yaw, 0, 'YXZ');
    ads = THREE.MathUtils.damp(ads, aiming && state.reloadLeft === 0 ? 1 : 0, 13, dt);
    camera.fov = 59 - ads * 13 + (sprint ? 2 : 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function paintHUD() {
    const pos = camera.position,
      relay = terminals.relays[Math.min(state.stage, 2)].root.position;
    projected.copy(relay);
    projected.y += 3.12;
    projected.project(camera);
    const distance = Math.hypot(relay.x - pos.x, relay.z - pos.z);
    function dot(target, kind) {
      const x = target.x - pos.x,
        z = target.z - pos.z,
        cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      return { x: (x * cos - z * sin) / 37, y: (x * sin + z * cos) / 37, kind };
    }
    const dots = mission.active().map((g) => dot(g.root.position, 'enemy'));
    dots.push(dot(relay, 'relay'));
    hud.update({
      phase,
      hp: Math.ceil(state.hp),
      shield: Math.ceil(state.shield),
      reload: state.reloadLeft ? 1 - state.reloadLeft / reloadTime : 0,
      heat: state.heat,
      overheated: state.overheated,
      stabilize: state.stabilize,
      stage: state.stage,
      heading: ((((-yaw * 180) / Math.PI) % 360) + 360) % 360,
      elapsed: state.elapsed,
      muted,
      marker: {
        x: projected.x * 0.5 + 0.5,
        y: 0.5 - projected.y * 0.5,
        visible:
          state.stage < 3 &&
          Math.abs(projected.x) < 0.95 &&
          Math.abs(projected.y) < 0.86 &&
          projected.z > 0 &&
          projected.z < 1,
        distance,
      },
      dots,
      kills: state.kills,
      near: distance <= 3,
      spread: state.recoil * 6 + walking * 2,
      enemiesLeft: mission.active().length,
    });
  }
  const viewport = () => {
    const w = innerWidth,
      h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.55));
    renderer.setSize(w, h, false);
    bloom.resize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', viewport);
  viewport();
  resetView();
  mission.preview(0);
  let last = performance.now(),
    lastHUD = -1;
  renderer.autoClear = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    const delta = (now - last) / 1000;
    if (phase !== 'play' && delta < 1 / 30) return;
    last = now;
    const dt = clamp(delta, 0, 0.085);
    if (phase === 'play') {
      // Small integration steps keep shots, collisions and channel timing consistent on slower GPUs.
      const steps = Math.ceil(dt / 0.018);
      for (let i = 0; i < steps && phase === 'play'; i++) {
        move(dt / steps);
        mission.tick(dt / steps, {
          firing: shotPressed || trigger || touch.input.fire,
          channel: keys.has('KeyE') || touch.input.channel,
        });
        shotPressed = false;
      }
    } else if (phase === 'ready') mission.preview(sceneryTime);
    const animated = phase === 'play' || phase === 'ready',
      visualDt = animated ? dt : 0;
    sceneryTime += visualDt;
    skyLife(sceneryTime);
    glow(sceneryTime);
    world.update(visualDt, sceneryTime, camera.position);
    drift(sceneryTime);
    terminals.update(sceneryTime, state.stage);
    gates.forEach((g, i) => {
      g.visible = i >= state.stage;
      g.material.uniforms.clock.value = sceneryTime;
    });
    fx.update(visualDt);
    weapon.update(visualDt, {
      time: sceneryTime,
      aspect: camera.aspect,
      moving: walking,
      sprint,
      ads,
      reload: state.reloadLeft ? 1 - state.reloadLeft / reloadTime : 0,
      ammo: state.ammo,
      capacity: magazine,
    });
    hud.setSightActive(weapon.sightActive);
    if (now - lastHUD > 33) {
      paintHUD();
      lastHUD = now;
    }
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(weapon.scene, weapon.camera);
    bloom.render();
    if (!boot.hidden) boot.hidden = true;
  }
  requestAnimationFrame(frame);
}
try {
  launch();
} catch (error) {
  console.error(error);
  boot.querySelector('small').textContent = 'Could not start the expedition. Enable WebGL 2 and reload.';
}
