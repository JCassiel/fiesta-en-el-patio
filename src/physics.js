import * as T from "three";
import { sfx } from "./audio.js";

export const GRAVITY = 28;
export const JUMP_VEL = 10.6;
export const DASH_SPEED = 14.5;
export const DASH_DURATION = 0.28;
export const DASH_COOLDOWN = 1.65;

export function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// Camera shake state
let shakeMag = 0;
export function addShake(amount = 0.35) {
  shakeMag = Math.max(shakeMag, Math.min(1.4, amount));
}
export function consumeShake(dt) {
  if (shakeMag <= 0.005) {
    shakeMag = 0;
    return { x: 0, y: 0, z: 0 };
  }
  const m = shakeMag;
  shakeMag *= Math.exp(-dt * 12);
  return {
    x: (Math.random() * 2 - 1) * m,
    y: (Math.random() * 2 - 1) * m * 0.6,
    z: (Math.random() * 2 - 1) * m,
  };
}

// Reusable 3D particle pool (confetti, sparks, water splash, smoke)
export function createParticles(scene, count = 64) {
  const geo = new T.BoxGeometry(1, 1, 1);
  const pool = [];
  for (let i = 0; i < count; i++) {
    const mat = new T.MeshBasicMaterial({ color: 0xffffff });
    const m = new T.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    pool.push({
      mesh: m,
      mat,
      vel: new T.Vector3(),
      life: 0,
      maxLife: 1,
      grav: 16,
      spin: 0,
    });
  }
  let cursor = 0;

  function emit(pos, color, opts = {}) {
    const {
      amount = 14,
      speed = 6,
      up = 5,
      size = 0.16,
      life = 0.65,
      grav = 16,
      spread = 1,
    } = opts;
    for (let i = 0; i < amount; i++) {
      const p = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      p.mesh.visible = true;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.35 * spread,
        (pos.y ?? 0.5) + Math.random() * 0.25,
        pos.z + (Math.random() - 0.5) * 0.35 * spread,
      );
      const col = Array.isArray(color)
        ? color[i % color.length]
        : color;
      p.mat.color.setHex(col);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      p.vel.set(Math.cos(a) * spd, up * (0.6 + Math.random() * 0.7), Math.sin(a) * spd);
      p.mesh.scale.setScalar(size * (0.7 + Math.random() * 0.6));
      p.life = life * (0.75 + Math.random() * 0.4);
      p.maxLife = p.life;
      p.grav = grav;
      p.spin = (Math.random() - 0.5) * 14;
    }
  }

  function update(dt) {
    for (const p of pool) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.grav * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const k = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.multiplyScalar(0.992 + k * 0.004);
    }
  }

  function clear() {
    for (const p of pool) {
      p.mesh.visible = false;
      p.life = 0;
    }
  }

  return { emit, update, clear };
}

// Expanding shockwave rings for dash / explosion feedback
export function createShockwaves(scene, count = 10) {
  const geo = new T.RingGeometry(0.45, 0.72, 28);
  const pool = [];
  for (let i = 0; i < count; i++) {
    const mat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const m = new T.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    pool.push({ mesh: m, mat, life: 0, maxLife: 0.35, targetScale: 3 });
  }
  let cursor = 0;

  function spawn(pos, color = 0xffffff, scale = 3.2, life = 0.34) {
    const s = pool[cursor];
    cursor = (cursor + 1) % pool.length;
    s.mesh.visible = true;
    s.mesh.position.set(pos.x, (pos.y ?? 0.06) + 0.05, pos.z);
    s.mesh.scale.setScalar(0.5);
    s.mat.color.setHex(color);
    s.mat.opacity = 0.9;
    s.life = life;
    s.maxLife = life;
    s.targetScale = scale;
  }

  function update(dt) {
    for (const s of pool) {
      if (!s.mesh.visible) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      const f = 1 - s.life / s.maxLife;
      const ease = 1 - (1 - f) * (1 - f);
      s.mesh.scale.setScalar(0.5 + ease * s.targetScale);
      s.mat.opacity = (1 - f) * 0.85;
    }
  }

  function clear() {
    for (const s of pool) {
      s.mesh.visible = false;
      s.life = 0;
    }
  }

  return { spawn, update, clear };
}

export function triggerJump(p, t, isHuman = false) {
  if (p.grounded && t >= p.stunUntil && t >= p.respawnUntil) {
    p.vy = JUMP_VEL;
    p.grounded = false;
    p.squash = 0.65;
    if (isHuman) sfx.boing();
    return true;
  }
  return false;
}

export function triggerDash(p, t, dirX, dirZ, fx, isHuman = false) {
  if (t < p.boostCool || t < p.stunUntil || t < p.respawnUntil) return false;
  const len = Math.hypot(dirX, dirZ);
  let nx = dirX;
  let nz = dirZ;
  if (len > 0.05) {
    nx /= len;
    nz /= len;
  } else {
    nx = Math.sin(p.root.rotation.y);
    nz = Math.cos(p.root.rotation.y);
  }
  p.vel.x = nx * DASH_SPEED;
  p.vel.z = nz * DASH_SPEED;
  p.root.rotation.y = Math.atan2(nx, nz);
  p.boostUntil = t + DASH_DURATION;
  p.boostCool = t + DASH_COOLDOWN;
  p.squash = -0.35;
  fx?.shockwaves?.spawn(p.root.position, p.color, 2.3, 0.28);
  fx?.particles?.emit(
    { x: p.root.position.x, y: p.y + 0.35, z: p.root.position.z },
    [0xffffff, p.color],
    { amount: 6, speed: 4, up: 2.5, size: 0.11, life: 0.32, grav: 8 },
  );
  if (isHuman) {
    sfx.whoosh();
    addShake(0.14);
  }
  return true;
}

export function stepHorizontal(p, ix, iz, maxSpeed, dt, t, friction = 7.5) {
  const stunned = t < p.stunUntil;
  const boosting = t < p.boostUntil;
  const len = Math.hypot(ix, iz);
  const nx = len > 1 ? ix / len : ix;
  const nz = len > 1 ? iz / len : iz;

  if (!stunned && !boosting) {
    const accel = p.grounded ? 36 : 18;
    p.vel.x += nx * accel * dt;
    p.vel.z += nz * accel * dt;
    const damp = Math.exp(-friction * dt * (len > 0.08 ? 0.55 : 1));
    p.vel.x *= damp;
    p.vel.z *= damp;
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (sp > maxSpeed) {
      p.vel.x *= maxSpeed / sp;
      p.vel.z *= maxSpeed / sp;
    }
    if (len > 0.12) {
      const targetAngle = Math.atan2(nx, nz);
      let diff = targetAngle - p.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.root.rotation.y += diff * Math.min(1, dt * 14);
    }
  } else if (stunned) {
    const damp = Math.exp(-3.1 * dt);
    p.vel.x *= damp;
    p.vel.z *= damp;
  } else if (boosting) {
    const damp = Math.exp(-2.2 * dt);
    p.vel.x *= damp;
    p.vel.z *= damp;
  }

  p.root.position.x += p.vel.x * dt;
  p.root.position.z += p.vel.z * dt;
  const speed = Math.hypot(p.vel.x, p.vel.z);
  p.run = Math.min(1, speed / Math.max(2, maxSpeed));
}

export function stepVertical(p, dt, floorY = 0) {
  p.vy -= GRAVITY * dt;
  p.y += p.vy * dt;
  if (floorY !== null && p.y <= floorY && p.vy <= 0 && p.y >= floorY - 0.8) {
    if (!p.grounded && p.vy < -5) {
      p.squash = -0.42;
    }
    p.y = floorY;
    p.vy = 0;
    p.grounded = true;
  } else if (floorY === null || p.y > floorY + 0.02) {
    p.grounded = false;
  }
  p.root.position.y = p.y;
}

// Elastic Party-Animals style player-to-player collision & bonk
export function resolvePlayerCollisions(players, t, fx, onBonk) {
  const minDist = 1.06;
  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    if (t < a.respawnUntil) continue;
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      if (t < b.respawnUntil) continue;
      if (Math.abs(a.y - b.y) > 1.35) continue;

      const dx = b.root.position.x - a.root.position.x;
      const dz = b.root.position.z - a.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d >= minDist) continue;

      const nx = d > 0.001 ? dx / d : Math.cos(i + j);
      const nz = d > 0.001 ? dz / d : Math.sin(i + j);
      const overlap = (minDist - d) * 0.52;
      a.root.position.x -= nx * overlap;
      a.root.position.z -= nz * overlap;
      b.root.position.x += nx * overlap;
      b.root.position.z += nz * overlap;

      const aDash = t < a.boostUntil;
      const bDash = t < b.boostUntil;

      if (aDash && !bDash && t >= b.invulnUntil) {
        applyBonk(a, b, nx, nz, 12.8, t, fx, onBonk);
      } else if (bDash && !aDash && t >= a.invulnUntil) {
        applyBonk(b, a, -nx, -nz, 12.8, t, fx, onBonk);
      } else {
        const impulse = aDash && bDash ? 7.5 : 2.6;
        a.vel.x -= nx * impulse;
        a.vel.z -= nz * impulse;
        b.vel.x += nx * impulse;
        b.vel.z += nz * impulse;
        if (aDash && bDash) {
          fx?.particles?.emit(
            {
              x: (a.root.position.x + b.root.position.x) * 0.5,
              y: Math.max(a.y, b.y) + 0.6,
              z: (a.root.position.z + b.root.position.z) * 0.5,
            },
            [0xffffff, 0xffdf38],
            { amount: 10, speed: 6, up: 4.5, size: 0.14, life: 0.4 },
          );
          sfx.bonk();
          addShake(0.28);
        }
      }
    }
  }
}

export function applyBonk(attacker, victim, nx, nz, force, t, fx, onBonk) {
  victim.vel.x = nx * force;
  victim.vel.z = nz * force;
  victim.vy = Math.max(victim.vy, 5.8);
  victim.grounded = false;
  victim.stunUntil = t + 0.85;
  victim.invulnUntil = t + 1.05;
  victim.squash = -0.5;
  victim.tumble = 0.2;
  victim.lastAttacker = attacker;
  victim.lastHitTime = t;
  attacker.bonks = (attacker.bonks || 0) + 1;

  const mid = {
    x: (attacker.root.position.x + victim.root.position.x) * 0.5,
    y: Math.max(attacker.y, victim.y) + 0.7,
    z: (attacker.root.position.z + victim.root.position.z) * 0.5,
  };
  fx?.particles?.emit(mid, [0xffe042, 0xffffff, attacker.color], {
    amount: 14,
    speed: 7,
    up: 5.5,
    size: 0.16,
    life: 0.48,
  });
  fx?.shockwaves?.spawn(mid, 0xffe042, 2.6, 0.3);
  sfx.bonk();
  addShake(0.38);
  if (onBonk) onBonk(attacker, victim);
}
