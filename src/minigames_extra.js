import * as T from "three";
import {
  arenaGroup,
  mesh,
  pad,
  sphere,
  box,
  disc,
  cone,
  octa,
} from "./world.js";
import { getTexture } from "./textures.js";
import {
  dist2D,
  triggerJump,
  triggerDash,
  stepHorizontal,
  stepVertical,
  resolvePlayerCollisions,
  applyBonk,
  addShake,
} from "./physics.js";
import { computeBotInput } from "./bots.js";
import { sfx } from "./audio.js";

function addSea(r = 55) {
  pad(arenaGroup, 0x169eb0, 0, -2.0, 0, r, 1, { tex: "water", repX: 10, repY: 10 });
}

// ============================================================
// 5: ¡CARRERA DE TRAMPOLINES! (Circular obstacle track + checkpoints)
// ============================================================
export function buildRaceArena(players, state) {
  addSea(55);

  const trackR = 6.2;
  const trackHalf = 2.05;
  // Elevated wooden ring track
  const ringGeo = new T.RingGeometry(trackR - trackHalf, trackR + trackHalf, 36);
  const ringMat = new T.MeshLambertMaterial({
    map: getTexture("wood", 8, 2),
    side: T.DoubleSide,
  });
  const trackTop = new T.Mesh(ringGeo, ringMat);
  trackTop.rotation.x = -Math.PI / 2;
  trackTop.position.y = 0.01;
  trackTop.userData = { disposeGeo: true, disposeMat: true };
  arenaGroup.add(trackTop);

  // Under-track rim cylinder
  const base = new T.Mesh(
    new T.CylinderGeometry(trackR + trackHalf, trackR + trackHalf, 0.7, 36, 1, true),
    new T.MeshLambertMaterial({ color: 0x8f5232, side: T.DoubleSide }),
  );
  base.position.y = -0.35;
  base.userData = { disposeGeo: true, disposeMat: true };
  arenaGroup.add(base);

  // Central hub with 2 spinning sweeper arms
  pad(arenaGroup, 0xffd226, 0, 0.4, 0, 1.5, 0.85);
  const spinner = new T.Group();
  const barMat = new T.MeshLambertMaterial({ color: 0xff3b5c, emissive: 0xaa0022, emissiveIntensity: 0.3 });
  for (const ang of [0, Math.PI]) {
    const arm = new T.Mesh(box, barMat);
    arm.scale.set(8.6, 0.42, 0.42);
    arm.position.set(Math.cos(ang) * 4.3, 0.52, Math.sin(ang) * 4.3);
    arm.rotation.y = -ang;
    spinner.add(arm);
  }
  arenaGroup.add(spinner);
  state.spinner = spinner;

  // 3 Checkpoint arches around the track
  const cpAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const checkpoints = cpAngles.map((a, i) => {
    const cx = Math.cos(a) * trackR;
    const cz = Math.sin(a) * trackR;
    const g = new T.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = -a + Math.PI / 2;
    mesh(g, [0x22e092, 0x3ec2ff, 0xff49a0][i], -1.75, 1.5, 0, 0.25, 3.0, 0.25, disc);
    mesh(g, [0x22e092, 0x3ec2ff, 0xff49a0][i], 1.75, 1.5, 0, 0.25, 3.0, 0.25, disc);
    mesh(g, 0xffdf38, 0, 3.0, 0, 3.8, 0.36, 0.36, box);
    arenaGroup.add(g);
    return { x: cx, z: cz, a, mesh: g };
  });
  state.checkpoints = checkpoints;
  state.trackR = trackR;
  state.trackHalf = trackHalf;

  // 3 Turbo speed pads
  const turboMat = new T.MeshBasicMaterial({ map: getTexture("turboStrip", 1, 1) });
  const turbos = [Math.PI / 3, Math.PI, (Math.PI * 5) / 3].map((a) => {
    const tx = Math.cos(a) * trackR;
    const tz = Math.sin(a) * trackR;
    const strip = new T.Mesh(new T.PlaneGeometry(2.1, 2.2), turboMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -a;
    strip.position.set(tx, 0.04, tz);
    strip.userData.disposeGeo = true;
    arenaGroup.add(strip);
    return { x: tx, z: tz, a };
  });
  state.turbos = turbos;

  // Collectible coins along track
  const coins = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const c = mesh(arenaGroup, 0xffd226, Math.cos(a) * trackR, 0.65, Math.sin(a) * trackR, 0.32, 0.32, 0.12, disc, {
      emissive: 0xffa800,
    });
    coins.push({ mesh: c, respawn: 0 });
  }
  state.coins = coins;

  players.forEach((p, i) => {
    const a = -0.35 - i * 0.18;
    const r = trackR + ((i % 2) - 0.5) * 1.4;
    p.root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    p.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    p.nextCp = 0;
  });
}

export function updateRaceArena(players, state, dt, t, elapsed, fx, callbacks) {
  let changed = false;
  state.spinner.rotation.y = elapsed * (1.25 + elapsed * 0.03);
  const spinAng = -state.spinner.rotation.y;

  // Turbo strips & sweeper arms
  for (const p of players) {
    if (t < p.respawnUntil) continue;
    for (const tb of state.turbos) {
      if (dist2D(p.root.position, tb) < 1.35 && p.grounded) {
        p.vel.x += -Math.sin(tb.a) * 12 * dt;
        p.vel.z += Math.cos(tb.a) * 12 * dt;
      }
    }
    // Sweeper arm collision (jump over y > 0.72)
    const r = Math.hypot(p.root.position.x, p.root.position.z);
    if (r > 1.3 && r < 8.6 && p.y < 0.72 && t >= p.invulnUntil) {
      const ang = Math.atan2(p.root.position.z, p.root.position.x);
      let d1 = Math.abs(Math.sin(ang - spinAng));
      if (d1 < 0.08 && Math.cos(ang - spinAng) > -1) {
        // Two arms aligned along axis spinAng
        const perp = Math.abs(
          (p.root.position.x * Math.sin(-spinAng) + p.root.position.z * Math.cos(-spinAng)),
        );
        if (perp < 0.65) {
          applyBonk(
            { root: { position: { x: 0, y: 0.4, z: 0 } }, y: 0.4, color: 0xff3b5c },
            p,
            Math.cos(spinAng + Math.PI / 2),
            Math.sin(spinAng + Math.PI / 2),
            9.8,
            t,
            fx,
          );
          callbacks.onBanner?.(`¡Barra golpeó a ${p.name}!`);
        }
      }
    }
    // Checkpoints
    const cp = state.checkpoints[p.nextCp];
    if (cp && dist2D(p.root.position, cp) < 2.25) {
      p.score += 5;
      p.nextCp = (p.nextCp + 1) % state.checkpoints.length;
      fx.particles.emit(p.root.position, [0x22e092, 0xffdf38], {
        amount: 12,
        speed: 5,
        up: 6,
        size: 0.14,
        life: 0.45,
      });
      if (p === players[0]) {
        sfx.star();
        callbacks.onBanner?.("¡Checkpoint! +5 pts");
      }
      changed = true;
    }
  }

  // Coins
  for (const c of state.coins) {
    if (!c.mesh.visible) {
      c.respawn -= dt;
      if (c.respawn <= 0) c.mesh.visible = true;
      continue;
    }
    c.mesh.rotation.y = t * 3.5;
    for (const p of players) {
      if (t < p.respawnUntil) continue;
      if (dist2D(p.root.position, c.mesh.position) < 0.95) {
        p.score += 1;
        c.mesh.visible = false;
        c.respawn = 4.0;
        if (p === players[0]) sfx.coin();
        changed = true;
        break;
      }
    }
  }
  return changed;
}

// ============================================================
// 6: ¡RITMO DEL PATIO! (Musical color pads memory & scramble)
// ============================================================
export function buildRhythmArena(players, state) {
  addSea(55);
  pad(arenaGroup, 0x26214d, 0, -0.58, 0, 9.2, 1.1);
  pad(arenaGroup, 0xffffff, 0, -0.04, 0, 8.6, 0.1, { tex: "talavera", repX: 4, repY: 4 });

  const padDefs = [
    { x: -2.9, z: -2.9, c: 0xf43f5e, dim: 0x7c1f30, name: "ROJO" },
    { x: 2.9, z: -2.9, c: 0x3b82f6, dim: 0x1d3f7a, name: "AZUL" },
    { x: -2.9, z: 2.9, c: 0x22c55e, dim: 0x126130, name: "VERDE" },
    { x: 2.9, z: 2.9, c: 0xfacc15, dim: 0x7d650c, name: "AMARILLO" },
  ];

  const pads = padDefs.map((d) => {
    const mat = new T.MeshLambertMaterial({
      color: d.dim,
      emissive: d.c,
      emissiveIntensity: 0.12,
    });
    const m = new T.Mesh(box, mat);
    m.scale.set(4.5, 0.22, 4.5);
    m.position.set(d.x, 0.04, d.z);
    m.userData = { disposeMat: true };
    arenaGroup.add(m);
    return { ...d, mesh: m, mat };
  });

  // Central beacon showing active color
  const orbMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const orb = new T.Mesh(octa, orbMat);
  orb.scale.setScalar(0.85);
  orb.position.set(0, 3.0, 0);
  orb.userData = { disposeMat: true };
  arenaGroup.add(orb);

  state.pads = pads;
  state.orb = orb;
  state.orbMat = orbMat;
  state.mode = "show"; // "show" | "rush" | "pause"
  state.phaseTimer = 1.6;
  state.targetPad = Math.floor(Math.random() * 4);
  state.roundNum = 1;
  orbMat.color.setHex(pads[state.targetPad].c);
  pads[state.targetPad].mat.color.setHex(pads[state.targetPad].c);
  pads[state.targetPad].mat.emissiveIntensity = 0.85;
  sfx.rhythmTone(state.targetPad);

  players.forEach((p, i) => {
    const a = (i / 4) * Math.PI * 2;
    p.root.position.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4);
  });
}

export function updateRhythmArena(players, state, dt, t, fx, callbacks) {
  let changed = false;
  state.orb.rotation.y = t * 3.0;
  state.orb.position.y = 3.0 + Math.sin(t * 4) * 0.22;
  state.phaseTimer -= dt;

  if (state.mode === "show" && state.phaseTimer <= 0) {
    state.mode = "rush";
    state.phaseTimer = Math.max(1.8, 2.7 - state.roundNum * 0.12);
    callbacks.onBanner?.(`¡Corre a ${state.pads[state.targetPad].name}!`);
    // Dim non-target slightly while keeping target clear
    state.pads.forEach((pd, idx) => {
      pd.mat.emissiveIntensity = idx === state.targetPad ? 0.9 : 0.08;
    });
  } else if (state.mode === "rush" && state.phaseTimer <= 0) {
    // Score everyone!
    const tp = state.pads[state.targetPad];
    let firstWinner = null;
    players.forEach((p) => {
      const onPad =
        Math.abs(p.root.position.x - tp.x) <= 2.4 &&
        Math.abs(p.root.position.z - tp.z) <= 2.4;
      if (onPad) {
        p.score += 4;
        if (!firstWinner || dist2D(p.root.position, tp) < dist2D(firstWinner.root.position, tp)) {
          firstWinner = p;
        }
        p.mood = 1;
        fx.particles.emit(p.root.position, tp.c, {
          amount: 10,
          speed: 5,
          up: 6,
          size: 0.14,
          life: 0.45,
        });
      } else {
        p.score = Math.max(0, p.score - 1);
        p.mood = -1;
      }
    });
    if (firstWinner) firstWinner.score += 2;
    sfx.countdown(true);
    addShake(0.28);
    callbacks.onBanner?.(`¡Gong! ${firstWinner ? `${firstWinner.name} lideró` : "Sin acierto"}`);
    state.mode = "pause";
    state.phaseTimer = 0.9;
    changed = true;
  } else if (state.mode === "pause" && state.phaseTimer <= 0) {
    state.roundNum++;
    const nextIdx = (state.targetPad + 1 + Math.floor(Math.random() * 3)) % 4;
    state.targetPad = nextIdx;
    state.mode = "show";
    state.phaseTimer = 1.25;
    state.pads.forEach((pd, idx) => {
      pd.mat.color.setHex(idx === nextIdx ? pd.c : pd.dim);
      pd.mat.emissiveIntensity = idx === nextIdx ? 0.95 : 0.08;
    });
    state.orbMat.color.setHex(state.pads[nextIdx].c);
    sfx.rhythmTone(nextIdx);
    callbacks.onBanner?.(`¡Nota: ${state.pads[nextIdx].name}!`);
  }

  return changed;
}

// ============================================================
// 7: ¡CAÑÓN DE CONFETI! (3D carnival shooting gallery)
// ============================================================
export function buildCannonArena(players, state) {
  pad(arenaGroup, 0x2b3675, 0, -2.0, 0, 55, 1);
  pad(arenaGroup, 0xd47656, 0, -0.55, 3.8, 9.5, 1.0);
  mesh(arenaGroup, 0xffe4b3, 0, -0.02, 4.0, 12.6, 0.16, 4.8, box);
  // Subtle shooting gallery floor apron
  mesh(arenaGroup, 0x452c6e, 0, -0.35, -1.0, 12.8, 0.4, 8.2, box);

  // Taller back carnival booth wall + side pillars + marquee lights + striped awning
  mesh(arenaGroup, 0x3b2861, 0, 3.7, -5.8, 13.6, 7.6, 0.55, box);
  mesh(arenaGroup, 0x2b1d47, 0, 0.7, -5.4, 13.4, 1.4, 0.65, box);
  const sideAwningMat = new T.MeshLambertMaterial({ map: getTexture("awningFair", 1, 3) });
  mesh(arenaGroup, 0x7c3aed, -6.5, 3.6, -5.2, 0.9, 7.4, 0.9, box).material = sideAwningMat;
  mesh(arenaGroup, 0x7c3aed, 6.5, 3.6, -5.2, 0.9, 7.4, 0.9, box).material = sideAwningMat;

  // Golden top marquee header with glowing bulbs
  mesh(arenaGroup, 0xffd226, 0, 7.05, -5.0, 13.9, 1.05, 1.0, box);
  for (let i = 0; i < 9; i++) {
    const bx = -5.6 + i * 1.4;
    mesh(
      arenaGroup,
      i % 2 ? 0xfff5a8 : 0xff49a0,
      bx,
      7.05,
      -4.42,
      0.24,
      0.24,
      0.24,
      sphere,
      { basic: true },
    );
  }

  const awning = new T.Mesh(box, new T.MeshLambertMaterial({ map: getTexture("awning", 4, 1) }));
  awning.scale.set(14.0, 0.75, 2.3);
  awning.position.set(0, 6.2, -4.65);
  awning.rotation.x = 0.28;
  arenaGroup.add(awning);

  // Decorative side pennants
  for (let i = 0; i < 7; i++) {
    const px = -4.8 + i * 1.6;
    const pen = mesh(
      arenaGroup,
      [0xff3b5c, 0xffd226, 0x22e092, 0x3ec2ff][i % 4],
      px,
      5.55,
      -4.3,
      0.38,
      0.62,
      0.12,
      cone,
    );
    pen.rotation.x = Math.PI;
  }

  // 4 compact cannons & player reticles
  const cannons = [];
  const reticles = [];
  players.forEach((p, i) => {
    const cx = -3.6 + i * 2.4;
    p.root.position.set(cx, 0, 4.4);
    p.root.rotation.y = Math.PI;
    const cn = new T.Group();
    cn.position.set(cx, 0.65, 3.25);
    const barrel = mesh(cn, p.color, 0, 0, -0.5, 0.36, 1.25, 0.36, disc);
    barrel.rotation.x = Math.PI / 2;
    arenaGroup.add(cn);
    cannons.push(cn);

    const ret = new T.Mesh(
      new T.RingGeometry(0.45, 0.64, 24),
      new T.MeshBasicMaterial({
        color: p.color,
        side: T.DoubleSide,
        transparent: true,
        opacity: i === 0 ? 0.95 : 0.65,
      }),
    );
    ret.position.set(cx, 2.8, -4.9);
    ret.userData = { disposeGeo: true, disposeMat: true };
    arenaGroup.add(ret);
    reticles.push(ret);
    p.aim = { x: cx, y: 2.8, cool: 0 };
  });

  // Carnival moving targets (bullseyes + gold balloons + smoke bombs)
  const bullMat = new T.MeshBasicMaterial({
    map: getTexture("bullseye"),
    transparent: true,
  });
  const targets = [];
  for (let i = 0; i < 8; i++) {
    const kind = i < 4 ? "bullseye" : i < 6 ? "gold" : "bomb";
    let m;
    if (kind === "bullseye") {
      m = new T.Mesh(new T.PlaneGeometry(1.55, 1.55), bullMat);
    } else if (kind === "gold") {
      m = mesh(arenaGroup, 0xffd226, 0, 2.6, -5.2, 0.68, 0.85, 0.68, sphere, {
        emissive: 0xffa800,
      });
    } else {
      m = mesh(arenaGroup, 0x262138, 0, 2.6, -5.2, 0.62, 0.62, 0.62, sphere);
    }
    arenaGroup.add(m);
    const dir = i % 2 ? 1 : -1;
    targets.push({
      mesh: m,
      kind,
      x: -4.8 + Math.random() * 9.6,
      y: 1.55 + (i % 3) * 1.4,
      vx: dir * (2.2 + Math.random() * 2.1),
      respawn: 0,
    });
    m.position.set(targets[i].x, targets[i].y, -5.22);
  }

  // Projectile pool
  const shots = [];
  for (let i = 0; i < 16; i++) {
    const m = mesh(arenaGroup, 0xffffff, 0, -10, 0, 0.24);
    m.visible = false;
    shots.push({ mesh: m, owner: null, target: new T.Vector3(), start: new T.Vector3(), prog: 0, active: false });
  }

  state.cannons = cannons;
  state.reticles = reticles;
  state.targets = targets;
  state.shots = shots;
}

export function updateCannonArena(players, state, dt, t, humanInput, diff, fx, callbacks) {
  let changed = false;

  // Move targets across gallery
  for (const tg of state.targets) {
    if (!tg.mesh.visible) {
      tg.respawn -= dt;
      if (tg.respawn <= 0) {
        tg.mesh.visible = true;
        tg.x = -5.0 + Math.random() * 10.0;
        tg.y = 1.45 + Math.random() * 3.1;
      }
      continue;
    }
    tg.x += tg.vx * dt;
    if (tg.x > 5.2 || tg.x < -5.2) tg.vx *= -1;
    tg.mesh.position.set(tg.x, tg.y + Math.sin(t * 3 + tg.mesh.id) * 0.2, -5.2);
  }

  function fireShot(p, pIdx, tx, ty) {
    const s = state.shots.find((sh) => !sh.active);
    if (!s) return;
    s.active = true;
    s.prog = 0;
    s.owner = p;
    s.start.copy(state.cannons[pIdx].position);
    s.target.set(tx, ty, -5.2);
    s.mesh.visible = true;
    s.mesh.material.color.setHex(p.color);
    s.mesh.position.copy(s.start);
    p.squash = -0.35;
    if (pIdx === 0) {
      sfx.cannon();
      addShake(0.18);
    }
  }

  // Player aim & shooting
  players.forEach((p, i) => {
    p.aim.cool = Math.max(0, p.aim.cool - dt);
    if (i === 0) {
      p.aim.x = Math.max(-5.3, Math.min(5.3, p.aim.x + humanInput.x * dt * 9.0));
      p.aim.y = Math.max(1.15, Math.min(5.05, p.aim.y - humanInput.z * dt * 7.5));
      if ((humanInput.dash || humanInput.jump) && p.aim.cool <= 0) {
        fireShot(p, i, p.aim.x, p.aim.y);
        p.aim.cool = humanInput.dash ? 0.34 : 0.45;
        p.boostCool = t + p.aim.cool;
      }
    } else {
      // Bot smoothly tracks best visible target (avoids bombs!)
      const good = state.targets.filter((tg) => tg.mesh.visible && tg.kind !== "bomb");
      if (good.length) {
        const pick = good.sort(
          (a, b) => (b.kind === "gold" ? 4 : 1) - (a.kind === "gold" ? 4 : 1) ||
            Math.hypot(a.x - p.aim.x, a.y - p.aim.y) - Math.hypot(b.x - p.aim.x, b.y - p.aim.y),
        )[0];
        const aimSpeed = 5.5 * diff.speedMul;
        p.aim.x += Math.sign(pick.x - p.aim.x) * Math.min(Math.abs(pick.x - p.aim.x), aimSpeed * dt);
        p.aim.y += Math.sign(pick.y - p.aim.y) * Math.min(Math.abs(pick.y - p.aim.y), aimSpeed * dt);
        if (Math.hypot(pick.x - p.aim.x, pick.y - p.aim.y) < 1.1 && p.aim.cool <= 0) {
          const jit = diff.aimJitter || 0.8;
          fireShot(p, i, p.aim.x + (Math.random() - 0.5) * jit, p.aim.y + (Math.random() - 0.5) * jit);
          p.aim.cool = 0.85 + Math.random() * 0.65;
        }
      }
    }
    state.reticles[i].position.set(p.aim.x, p.aim.y, -4.85);
    state.cannons[i].lookAt(p.aim.x, p.aim.y, -5.2);
    p.pose(t, dt);
  });

  // Update flying confetti cannonballs
  for (const s of state.shots) {
    if (!s.active) continue;
    s.prog += dt * 3.8;
    if (s.prog < 1) {
      s.mesh.position.lerpVectors(s.start, s.target, s.prog);
      s.mesh.position.y += Math.sin(s.prog * Math.PI) * 1.1;
      continue;
    }
    s.active = false;
    s.mesh.visible = false;
    // Check hit against gallery targets
    for (const tg of state.targets) {
      if (!tg.mesh.visible) continue;
      if (Math.hypot(tg.mesh.position.x - s.target.x, tg.mesh.position.y - s.target.y) < 1.15) {
        tg.mesh.visible = false;
        tg.respawn = 1.6;
        if (tg.kind === "bullseye") {
          s.owner.score += 2;
          fx.particles.emit(tg.mesh.position, [0xff3b5c, 0xffffff, 0xffd226], {
            amount: 12,
            speed: 5,
            up: 4,
            size: 0.14,
            life: 0.45,
          });
          if (s.owner === players[0]) sfx.coin();
        } else if (tg.kind === "gold") {
          s.owner.score += 5;
          fx.particles.emit(tg.mesh.position, [0xffdf38, 0xff49a0], {
            amount: 18,
            speed: 7,
            up: 6,
            size: 0.18,
            life: 0.6,
          });
          if (s.owner === players[0]) {
            sfx.star();
            callbacks.onBanner?.("¡Globo dorado! +5 pts");
          }
        } else {
          s.owner.score = Math.max(0, s.owner.score - 3);
          fx.particles.emit(tg.mesh.position, [0x444444, 0xff3b5c], {
            amount: 16,
            speed: 6,
            up: 4,
            size: 0.2,
            life: 0.5,
          });
          if (s.owner === players[0]) {
            sfx.boom();
            callbacks.onBanner?.("¡Bomba de humo! −3 pts");
          }
        }
        changed = true;
        break;
      }
    }
  }
  return changed;
}

// ============================================================
// 8: ¡ATRAPALUZ! (Night firefly chase + queen + bonk-steal)
// ============================================================
export function buildFireflyArena(players, state) {
  pad(arenaGroup, 0x0c1438, 0, -2.0, 0, 55, 1);
  pad(arenaGroup, 0x26386e, 0, -0.58, 0, 9.2, 1.1);
  pad(arenaGroup, 0xffffff, 0, -0.02, 0, 8.6, 0.1, { tex: "nightCobble", repX: 5, repY: 5 });

  // 4 low jumpable garden hedges
  const hedges = [
    { x: -3.2, z: -2.2 },
    { x: 3.2, z: -2.2 },
    { x: -3.2, z: 2.2 },
    { x: 3.2, z: 2.2 },
  ];
  hedges.forEach((h) => {
    mesh(arenaGroup, 0x1d7052, h.x, 0.42, h.z, 1.75, 0.85, 0.72, box);
    mesh(arenaGroup, 0x45c479, h.x, 0.85, h.z, 1.65, 0.2, 0.68, box);
  });

  // 8 gold fireflies + 1 huge Queen Firefly
  const flies = [];
  for (let i = 0; i < 9; i++) {
    const queen = i === 0;
    const g = new T.Group();
    const core = mesh(
      g,
      queen ? 0xff4df0 : 0xffe45c,
      0,
      0.85,
      0,
      queen ? 0.36 : 0.24,
      queen ? 0.36 : 0.24,
      queen ? 0.36 : 0.24,
      octa,
      { basic: true },
    );
    const halo = mesh(
      g,
      queen ? 0xff9ef9 : 0xfff3a8,
      0,
      0.85,
      0,
      queen ? 0.56 : 0.38,
      queen ? 0.56 : 0.38,
      queen ? 0.56 : 0.38,
      sphere,
      { basic: true, opacity: 0.35 },
    );
    const a = (i / 9) * Math.PI * 2;
    const r = queen ? 0.5 : 3.2 + (i % 3) * 1.4;
    g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    arenaGroup.add(g);
    flies.push({
      mesh: g,
      core,
      halo,
      queen,
      vx: (Math.random() - 0.5) * 4,
      vz: (Math.random() - 0.5) * 4,
      respawn: 0,
    });
  }
  state.flies = flies;
  state.hedges = hedges;

  players.forEach((p, i) => {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    p.root.position.set(Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2);
  });
}

export function updateFireflyArena(players, state, dt, t, fx, callbacks) {
  let changed = false;

  for (const f of state.flies) {
    if (!f.mesh.visible) {
      f.respawn -= dt;
      if (f.respawn <= 0) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.8 + Math.random() * 5.2;
        f.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        f.mesh.visible = true;
      }
      continue;
    }

    // Evade closest player
    let near = null;
    let nd = 99;
    for (const p of players) {
      const d = dist2D(p.root.position, f.mesh.position);
      if (d < nd) {
        nd = d;
        near = p;
      }
    }
    if (near && nd < 3.4) {
      const dx = f.mesh.position.x - near.root.position.x;
      const dz = f.mesh.position.z - near.root.position.z;
      const l = Math.max(0.1, Math.hypot(dx, dz));
      f.vx += (dx / l) * (f.queen ? 14 : 9) * dt;
      f.vz += (dz / l) * (f.queen ? 14 : 9) * dt;
    }
    f.vx *= Math.exp(-2.2 * dt);
    f.vz *= Math.exp(-2.2 * dt);
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.z += f.vz * dt;
    const rad = Math.hypot(f.mesh.position.x, f.mesh.position.z);
    if (rad > 7.4) {
      f.mesh.position.x *= 7.4 / rad;
      f.mesh.position.z *= 7.4 / rad;
      f.vx *= -0.7;
      f.vz *= -0.7;
    }
    f.core.rotation.y = t * 4;
    f.mesh.position.y = Math.sin(t * 4.5 + f.mesh.id) * 0.25;

    for (const p of players) {
      if (dist2D(p.root.position, f.mesh.position) < 1.05) {
        f.mesh.visible = false;
        f.respawn = f.queen ? 3.5 : 2.0;
        const pts = f.queen ? 5 : 2;
        p.score += pts;
        fx.particles.emit(f.mesh.position, f.queen ? 0xff4df0 : 0xffe45c, {
          amount: f.queen ? 18 : 10,
          speed: 6,
          up: 5,
          size: 0.15,
          life: 0.5,
        });
        if (f.queen) {
          sfx.star();
          callbacks.onBanner?.(`¡${p.name} atrapó la Luciérnaga Reina! +5`);
        } else if (p === players[0]) {
          sfx.coin();
        }
        changed = true;
        break;
      }
    }
  }

  return changed;
}

// Helper exported for dispatch in minigames.js
export {
  triggerJump,
  triggerDash,
  stepHorizontal,
  stepVertical,
  resolvePlayerCollisions,
  computeBotInput,
};
