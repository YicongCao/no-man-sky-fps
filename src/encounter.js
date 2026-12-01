import * as THREE from 'three';

export const magazine = 12,
  reloadTime = 1.25,
  channelTime = 1.2;
const shotGeom = new THREE.IcosahedronGeometry(0.16, 1);
const shotMat = new THREE.MeshBasicMaterial({ color: '#ffac62' });
const temp = new THREE.Vector3(),
  previous = new THREE.Vector3();
const ray = new THREE.Raycaster();
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function encounter({
  scene,
  world,
  height,
  guards,
  terminals,
  camera,
  weapon,
  fx,
  audio,
  hud,
  finish,
}) {
  const projectiles = [];
  const muzzle = new THREE.Vector3();
  const state = {};
  const active = () => guards.units.filter((g) => g.stage === state.stage && g.hp > 0);
  function reset() {
    Object.assign(state, {
      stage: 0,
      ammo: magazine,
      hp: 100,
      shield: 50,
      heat: 0,
      overheated: false,
      reloadLeft: 0,
      cooldown: 0,
      lastShot: -20,
      lastDamage: -20,
      elapsed: 0,
      stabilize: 0,
      kills: 0,
      recoil: 0,
    });
    for (const p of projectiles) scene.remove(p.mesh);
    projectiles.length = 0;
    guards.reset();
    fx.reset();
  }
  function reload() {
    if (state.reloadLeft > 0 || state.ammo === magazine) return;
    state.reloadLeft = reloadTime;
    audio.load();
  }
  // Terrain and solid scenery stop both plasma and the player's sight ray.
  function occludedPoint(p) {
    return p.y < height(p.x, p.z) + 0.09 || (world.blocksRay?.(p.x, p.y, p.z) ?? false);
  }
  function rangeToCover(origin, dir, maxRange) {
    for (let d = 0.5; d < maxRange; d += 0.45)
      if (occludedPoint(temp.copy(origin).addScaledVector(dir, d))) return d;
    return maxRange;
  }
  function shoot() {
    if (state.reloadLeft > 0 || state.cooldown > 0) return;
    if (state.ammo === 0) {
      reload();
      return;
    }
    if (state.overheated) return;
    state.ammo--;
    state.heat = Math.min(100, state.heat + 17);
    if (state.heat >= 100) state.overheated = true;
    state.cooldown = 1 / 6;
    state.lastShot = state.elapsed;
    state.recoil = Math.min(1, state.recoil + 0.5);
    camera.updateMatrixWorld();
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const origin = camera.position,
      max = rangeToCover(origin, dir, 105);
    let stop = max,
      hit;
    ray.set(origin, dir);
    ray.far = max;
    for (const guard of active()) {
      guard.root.updateWorldMatrix(true, true);
      const collision = ray.intersectObject(guard.root, true)[0];
      if (collision && collision.distance <= stop) {
        hit = guard;
        stop = collision.distance;
      }
    }
    const target = origin.clone().addScaledVector(dir, stop);
    // The carbine has a separate projection from the world. Lift its emitter's
    // screen position onto the world camera ray before drawing the discharge.
    weapon.muzzleNDC(muzzle);
    const depth = Math.min(1.1, stop * 0.65);
    const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2));
    muzzle
      .set(muzzle.x * halfHeight * camera.aspect, muzzle.y * halfHeight, -depth)
      .applyMatrix4(camera.matrixWorld);
    fx.pulse(muzzle, target, camera);
    weapon.fire();
    audio.shot();
    if (hit) {
      hit.hp -= 25;
      hit.flash = 0.15;
      const dead = hit.hp <= 0;
      fx.burst(target, dead ? 36 : 11, true);
      audio.hit(dead);
      hud.hit(dead);
      if (dead) {
        hit.root.visible = false;
        hit.shadow.visible = false;
        state.kills++;
        if (!active().length) hud.message('Sector clear · Approach terminal');
      }
    } else if (stop < 105) fx.burst(target, 7);
  }
  function damage() {
    const lostShield = Math.min(20, state.shield);
    state.shield -= lostShield;
    state.hp = Math.max(0, state.hp - 20 + lostShield);
    state.lastDamage = state.elapsed;
    hud.damage();
    audio.hurt();
    if (state.hp === 0) {
      audio.down();
      finish('lost');
      return true;
    }
    return false;
  }
  function pose(g, t) {
    const x = g.x + Math.sin(t * 0.59 + g.seed) * 1.15,
      z = g.z + 0.65 * Math.cos(t * 0.43 + g.seed);
    g.root.position.set(x, height(x, z) + 1.43 + 0.18 * Math.sin(t * 2.3 + g.seed), z);
    g.shadow.visible = g.root.visible;
    g.shadow.position.set(x, height(x, z) + 0.04, z);
    g.root.rotation.set(
      0.045 * Math.sin(t * 1.9 + g.seed),
      Math.atan2(camera.position.x - x, camera.position.z - z),
      0.075 * Math.cos(t * 1.5 + g.seed),
    );
    const charge = g.windup > 0 ? 1 - g.windup / 0.7 : 0;
    g.eye.scale.set(0.26 + charge * 0.21, 0.12 + charge * 0.12, 0.075 + charge * 0.05);
    g.core.visible = charge < 0.6 || Math.sin(t * 50) > 0;
    g.root.scale.setScalar(1 + (g.flash > 0 ? (0.08 * g.flash) / 0.15 : 0));
  }
  function preview(t) {
    for (const g of active()) pose(g, t);
  }
  function tick(dt, inputs) {
    state.elapsed += dt;
    state.cooldown = Math.max(0, state.cooldown - dt);
    state.recoil *= Math.exp(-11 * dt);
    if (state.elapsed - state.lastDamage > 4) state.shield = Math.min(50, state.shield + dt * 15);
    if (state.elapsed - state.lastShot > 0.25) state.heat = Math.max(0, state.heat - dt * 45);
    if (state.overheated && state.heat <= 35) state.overheated = false;
    if (state.reloadLeft > 0) {
      state.reloadLeft = Math.max(0, state.reloadLeft - dt);
      if (!state.reloadLeft) {
        state.ammo = magazine;
        audio.latch();
      }
    }
    if (inputs.firing) shoot();
    for (const g of active()) {
      g.root.visible = true;
      g.flash = Math.max(0, g.flash - dt);
      pose(g, state.elapsed);
      const point = g.root.position;
      if (g.windup > 0) {
        g.windup -= dt;
        if (g.windup <= 0) {
          const mesh = new THREE.Mesh(shotGeom, shotMat);
          const vec = camera.position.clone().sub(point).normalize().multiplyScalar(10.5);
          mesh.position.copy(point).addScaledVector(vec, 0.11);
          scene.add(mesh);
          projectiles.push({ mesh, vec, life: 5 });
          g.cooldown = 1.8 + 0.27 * (1 + Math.sin(g.seed + state.elapsed));
          audio.hostile();
        }
      } else if ((g.cooldown -= dt) <= 0 && point.distanceTo(camera.position) < 32) {
        const delta = camera.position.clone().sub(point),
          len = delta.length();
        if (rangeToCover(point, delta.normalize(), len) >= len) {
          g.windup = 0.7;
          audio.warn();
        } else g.cooldown = 0.35;
      }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i],
        pos = p.mesh.position;
      previous.copy(pos);
      pos.addScaledVector(p.vec, dt);
      p.life -= dt;
      const contact =
        dist(pos, camera.position) < 0.47 &&
        pos.y > camera.position.y - 1.65 &&
        pos.y < camera.position.y + 0.32;
      if (!contact) fx.tracer(previous, pos, '#ff8056', 0.055, 0.095);
      if (contact || occludedPoint(pos) || p.life <= 0) {
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
        // The suit HUD and audio handle player hits. World-space debris at that
        // position would intersect the first-person camera's near plane.
        if (contact) {
          if (damage()) return;
        } else {
          fx.burst(pos, 5, true);
        }
      }
    }
    const near = dist(camera.position, terminals.relays[state.stage].root.position) <= 3;
    if (near && !active().length && inputs.channel) {
      state.stabilize = Math.min(1, state.stabilize + dt / channelTime);
      if (state.stabilize >= 1) {
        const relay = terminals.relays[state.stage].root;
        fx.burst(temp.copy(relay.position).add(new THREE.Vector3(0, 2, 0)), 30);
        audio.chime();
        state.stage++;
        state.stabilize = 0;
        if (state.stage === 3) {
          finish('won');
          return;
        }
        hud.message('Terminal stable · Next sector open');
      }
    } else state.stabilize = 0;
  }
  reset();
  return { state, reset, preview, tick, reload, active };
}
