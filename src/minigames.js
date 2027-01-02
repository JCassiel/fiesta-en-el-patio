import * as T from "three";
import { MINIGAMES } from "./config.js";
import {
  arenaGroup,
  scene,
  clearGroup,
  mesh,
  pad,
  sphere,
  box,
  disc,
  cone,
  octa,
} from "./world.js";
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

function addSea(group, r = 45) {
  pad(group, 0x169eb0, 0, -2.0, 0, r, 1);
  // Decorative foam ring
  const foam = new T.Mesh(
    new T.RingGeometry(8.5, 9.1, 32),
    new T.MeshBasicMaterial({
      color: 0xbaf6ff,
      transparent: true,
      opacity: 0.45,
      side: T.DoubleSide,
    }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -1.46;
  foam.userData.disposeGeo = true;
  foam.userData.disposeMat = true;
  group.add(foam);
}

function addPatioDecor(group, radius = 11.5) {
  // Subtle perimeter flowers / lanterns so every arena feels alive in the courtyard
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.sin(a) * radius;
    const z = Math.cos(a) * radius;
    pad(group, 0x7c4855, x, 0.3, z, 0.12, 3.0);
    mesh(
      group,
      [0xffdf42, 0xff5a8a, 0x3ec2ff, 0x4de68d][i % 4],
      x,
      1.9,
      z,
      0.26,
      0.26,
      0.26,
      sphere,
      { basic: true },
    );
  }
}

export function createMinigameController(players, fx, callbacks) {
  let kind = 0;
  let state = {};
  let elapsed = 0;
  let lastSec = 22;

  function setup(id) {
    kind = id;
    elapsed = 0;
    const def = MINIGAMES[id];
    lastSec = def.duration;
    clearGroup(arenaGroup);
    fx.particles.clear();
    fx.shockwaves.clear();
    scene.background.setHex(def.sky);

    state = {
      id,
      duration: def.duration,
      radius: 7.4,
      wave: 0,
      surviveTick: 0,
      note: "",
    };

    players.forEach((p, i) => {
      p.resetPhysics();
      p.score = 0;
      p.ring.visible = i === 0;
      p.crown.visible = false;
      p.lastAttacker = null;
      p.lastHitTime = -99;
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const r = id === 2 ? 2.6 : 3.6;
      p.root.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      p.root.rotation.y = Math.atan2(-p.root.position.x, -p.root.position.z);
    });

    if (id === 0) buildSumoArena();
    if (id === 1) buildBombArena();
    if (id === 2) buildTileArena();
    if (id === 3) buildPinataArena();
    if (id === 4) buildBarrelArena();
  }

  // ----------------------------------------------------------
  // 0: ¡Rey del Tablón! (Shrinking knockout sumo platform)
  // ----------------------------------------------------------
  function buildSumoArena() {
    addSea(arenaGroup, 50);
    // Core wooden deck (safe all match)
    pad(arenaGroup, 0xd99b52, 0, -0.35, 0, 3.6, 0.7);
    pad(arenaGroup, 0xf2be74, 0, -0.02, 0, 3.3, 0.08);
    // Center emblem
    const emblem = new T.Mesh(
      new T.RingGeometry(1.1, 1.45, 28),
      new T.MeshBasicMaterial({ color: 0xff5a5f, side: T.DoubleSide }),
    );
    emblem.rotation.x = -Math.PI / 2;
    emblem.position.y = 0.03;
    emblem.userData.disposeGeo = true;
    emblem.userData.disposeMat = true;
    arenaGroup.add(emblem);

    // Outer shrinking ring 1 (falls at 7.5s)
    const ring1Mat = new T.MeshLambertMaterial({ color: 0xff9f4a });
    const ring1 = new T.Mesh(
      new T.CylinderGeometry(7.6, 7.6, 0.55, 28),
      ring1Mat,
    );
    ring1.position.y = -0.34;
    ring1.userData.disposeGeo = true;
    ring1.userData.disposeMat = true;
    arenaGroup.add(ring1);

    // Mid shrinking ring 2 (falls at 14.5s)
    const ring2Mat = new T.MeshLambertMaterial({ color: 0xf7b863 });
    const ring2 = new T.Mesh(
      new T.CylinderGeometry(5.5, 5.5, 0.62, 28),
      ring2Mat,
    );
    ring2.position.y = -0.33;
    ring2.userData.disposeGeo = true;
    ring2.userData.disposeMat = true;
    arenaGroup.add(ring2);

    // Corner warning posts
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pad(arenaGroup, 0x8f5232, Math.cos(a) * 10.6, 0.4, Math.sin(a) * 10.6, 0.25, 3.2);
      mesh(
        arenaGroup,
        i % 2 ? 0xffe042 : 0xff5a8a,
        Math.cos(a) * 10.6,
        2.15,
        Math.sin(a) * 10.6,
        0.34,
        0.34,
        0.34,
        sphere,
        { basic: true },
      );
    }

    state.ring1 = ring1;
    state.ring1Mat = ring1Mat;
    state.ring2 = ring2;
    state.ring2Mat = ring2Mat;
    state.radius = 7.6;
  }

  // ----------------------------------------------------------
  // 1: ¡Piñata Explosiva! (Hot-potato bomb piñata)
  // ----------------------------------------------------------
  function buildBombArena() {
    addSea(arenaGroup, 50);
    pad(arenaGroup, 0xd47656, 0, -0.55, 0, 8.8, 1.0);
    pad(arenaGroup, 0xffe09c, 0, -0.02, 0, 8.1, 0.1);
    pad(arenaGroup, 0xf2b578, 0, 0.01, 0, 5.2, 0.06);
    addPatioDecor(arenaGroup, 9.6);

    // 4 bouncy bumper pillars
    const pillars = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * 3.8;
      const z = Math.sin(a) * 3.8;
      pad(arenaGroup, 0xff5e78, x, 0.75, z, 0.68, 1.5);
      pad(arenaGroup, 0xfff3a8, x, 1.52, z, 0.72, 0.18);
      pillars.push({ x, z, r: 0.75 });
    }
    state.pillars = pillars;

    // Bomb Piñata hovering above carrier
    const bomb = new T.Group();
    const body = new T.Mesh(
      sphere,
      new T.MeshLambertMaterial({ color: 0x2c2142 }),
    );
    body.scale.set(0.58, 0.58, 0.58);
    body.userData.disposeMat = true;
    bomb.add(body);
    mesh(bomb, 0xff3b5c, 0, 0.55, 0, 0.14, 0.3, 0.14, cone);
    const spark = mesh(bomb, 0xffe042, 0, 0.82, 0, 0.2, 0.2, 0.2, octa, {
      basic: true,
    });
    arenaGroup.add(bomb);

    state.bomb = bomb;
    state.bombBody = body;
    state.bombSpark = spark;
    state.carrier = players[Math.floor(Math.random() * players.length)];
    state.fuse = 5.5;
    state.fuseBeep = 1;
    state.passCool = 0;
  }

  // ----------------------------------------------------------
  // 2: ¡Baldosas Locas! (7x7 collapsing talavera grid)
  // ----------------------------------------------------------
  function buildTileArena() {
    addSea(arenaGroup, 50);
    addPatioDecor(arenaGroup, 10.6);

    const gridTiles = [];
    const spacing = 1.92;
    const tileGeo = new T.BoxGeometry(1.76, 0.34, 1.76);
    for (let gx = -3; gx <= 3; gx++) {
      for (let gz = -3; gz <= 3; gz++) {
        const checker = (gx + gz) % 2 === 0;
        const baseColor = checker ? 0x1cb5d4 : 0x57d4b3;
        const mat = new T.MeshLambertMaterial({ color: baseColor });
        const m = new T.Mesh(tileGeo, mat);
        m.position.set(gx * spacing, -0.17, gz * spacing);
        m.userData.disposeMat = true;
        arenaGroup.add(m);
        gridTiles.push({
          gx,
          gz,
          mesh: m,
          mat,
          baseColor,
          state: 0, // 0=solid, 1=cracking, 2=fallen
          timer: 0,
        });
      }
    }
    state.tileGeo = tileGeo;
    state.gridTiles = gridTiles;
    state.spacing = spacing;

    // Golden floating coins
    const coins = [];
    for (let i = 0; i < 6; i++) {
      const c = mesh(arenaGroup, 0xffd226, 0, 0.72, 0, 0.36, 0.36, 0.14, disc, {
        emissive: 0xffa800,
      });
      coins.push(c);
    }
    state.coins = coins;
    coins.forEach((c) => relocateTileCoin(c));
  }

  function relocateTileCoin(c) {
    const alive = state.gridTiles.filter((t) => t.state === 0);
    if (!alive.length) {
      c.visible = false;
      return;
    }
    const pick = alive[Math.floor(Math.random() * alive.length)];
    c.visible = true;
    c.position.set(pick.mesh.position.x, 0.72, pick.mesh.position.z);
  }

  function restoreTileGrid() {
    for (const gt of state.gridTiles) {
      gt.state = 0;
      gt.timer = 0;
      gt.mesh.visible = true;
      gt.mesh.position.y = -0.17;
      gt.mat.color.setHex(gt.baseColor);
    }
    state.coins.forEach((c) => {
      if (!c.visible) relocateTileCoin(c);
    });
  }

  // ----------------------------------------------------------
  // 3: ¡Fiebre de Piñatas! (Break bouncing piñatas for loot)
  // ----------------------------------------------------------
  function buildPinataArena() {
    addSea(arenaGroup, 50);
    pad(arenaGroup, 0xd47656, 0, -0.58, 0, 9.2, 1.05);
    pad(arenaGroup, 0xffe3a6, 0, -0.02, 0, 8.6, 0.1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      pad(arenaGroup, 0xf2c179, Math.cos(a) * 4.5, 0.01, Math.sin(a) * 4.5, 1.6, 0.05);
    }
    addPatioDecor(arenaGroup, 10.2);

    const pinatas = [];
    const pinColors = [0xff4596, 0x2cd4ff, 0x5be86b];
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      const core = mesh(g, pinColors[i], 0, 0.95, 0, 0.78, 0.85, 0.78, octa, {
        emissive: pinColors[i],
      });
      core.rotation.y = i;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const coneSpike = mesh(
          g,
          [0xffde3b, 0xffffff, 0xff6e40][k % 3],
          Math.cos(a) * 0.65,
          0.95,
          Math.sin(a) * 0.65,
          0.22,
          0.48,
          0.22,
          cone,
        );
        coneSpike.rotation.z = -Math.cos(a) * 1.4;
        coneSpike.rotation.x = Math.sin(a) * 1.4;
      }
      arenaGroup.add(g);
      pinatas.push({
        mesh: g,
        hp: 3,
        respawn: 0,
        sway: 0,
        hitCool: 0,
      });
    }
    state.pinatas = pinatas;
    placePinatas();

    // Reusable coin/gem loot drops
    const drops = [];
    for (let i = 0; i < 24; i++) {
      const gem = i % 4 === 0;
      const m = mesh(
        arenaGroup,
        gem ? 0xff49c6 : 0xffcb1c,
        0,
        -10,
        0,
        gem ? 0.34 : 0.28,
        gem ? 0.42 : 0.28,
        gem ? 0.34 : 0.11,
        gem ? octa : disc,
        { emissive: gem ? 0xff22a0 : 0xff9900 },
      );
      m.visible = false;
      drops.push({
        mesh: m,
        vel: new T.Vector3(),
        value: gem ? 3 : 1,
        life: 0,
      });
    }
    state.drops = drops;
    state.dropCursor = 0;
  }

  function placePinatas() {
    state.pinatas.forEach((pn, i) => {
      const a = (i / 3) * Math.PI * 2 + Math.random() * 0.8;
      const r = 3.2 + Math.random() * 2.1;
      pn.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      pn.mesh.visible = true;
      pn.hp = 3;
      pn.respawn = 0;
    });
  }

  function spawnLoot(pos, count = 6, includeGem = true) {
    for (let i = 0; i < count; i++) {
      const d = state.drops[state.dropCursor];
      state.dropCursor = (state.dropCursor + 1) % state.drops.length;
      if (includeGem && i === 0 && d.value < 3) {
        // Fine to use whatever gem slots come up naturally
      }
      d.mesh.visible = true;
      d.mesh.position.set(pos.x, 1.0, pos.z);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.4;
      d.vel.set(Math.cos(a) * spd, 5.2 + Math.random() * 3.2, Math.sin(a) * spd);
      d.life = 10;
    }
  }

  // ----------------------------------------------------------
  // 4: ¡Lluvia de Barriles y Corona! (Moving crown + rolling barrels)
  // ----------------------------------------------------------
  function buildBarrelArena() {
    addSea(arenaGroup, 50);
    pad(arenaGroup, 0xd47656, 0, -0.58, 0, 9.0, 1.05);
    pad(arenaGroup, 0xffe0a1, 0, -0.02, 0, 8.4, 0.1);
    for (let x = -5; x <= 5; x += 2) {
      for (let z = -5; z <= 5; z += 2) {
        if (x * x + z * z < 44) {
          mesh(
            arenaGroup,
            (x + z) % 4 === 0 ? 0xf7c377 : 0xffe6b3,
            x,
            0.036,
            z,
            1.7,
            0.04,
            1.7,
            box,
          );
        }
      }
    }
    addPatioDecor(arenaGroup, 10.0);

    // Moving crown zone
    const zone = new T.Group();
    const discZ = pad(zone, 0x22e894, 0, 0.04, 0, 2.25, 0.06);
    discZ.material = new T.MeshBasicMaterial({
      color: 0x22e894,
      transparent: true,
      opacity: 0.65,
    });
    discZ.userData.disposeMat = true;
    const crownBeacon = new T.Mesh(
      new T.CylinderGeometry(2.2, 2.2, 4.5, 24, 1, true),
      new T.MeshBasicMaterial({
        color: 0x22e894,
        transparent: true,
        opacity: 0.16,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    crownBeacon.position.y = 2.25;
    crownBeacon.userData.disposeGeo = true;
    crownBeacon.userData.disposeMat = true;
    zone.add(crownBeacon);
    mesh(zone, 0xffd730, 0, 2.6, 0, 0.42, 0.42, 0.42, octa, {
      emissive: 0xffa800,
    });
    arenaGroup.add(zone);
    state.zone = zone;
    state.zoneTimer = 5.0;

    // Rolling wooden barrels
    const barrels = [];
    for (let i = 0; i < 6; i++) {
      const b = new T.Group();
      const cyl = mesh(b, 0x9b572c, 0, 0.56, 0, 0.52, 1.35, 0.52, disc);
      cyl.rotation.z = Math.PI / 2;
      mesh(b, 0x453545, -0.35, 0.56, 0, 0.54, 0.12, 0.54, disc).rotation.z =
        Math.PI / 2;
      mesh(b, 0x453545, 0.35, 0.56, 0, 0.54, 0.12, 0.54, disc).rotation.z =
        Math.PI / 2;
      b.visible = false;
      arenaGroup.add(b);
      barrels.push({
        mesh: b,
        vel: new T.Vector3(),
        active: false,
      });
    }
    state.barrels = barrels;
    state.spawnTimer = 1.2;
  }

  function spawnBarrel() {
    const bar = state.barrels.find((b) => !b.active);
    if (!bar) return;
    const a = Math.random() * Math.PI * 2;
    const sx = Math.cos(a) * 8.2;
    const sz = Math.sin(a) * 8.2;
    const targetAng = a + Math.PI + (Math.random() - 0.5) * 0.55;
    const speed = 5.2 + Math.random() * 2.2;
    bar.mesh.visible = true;
    bar.mesh.position.set(sx, 0, sz);
    bar.vel.set(Math.cos(targetAng) * speed, 0, Math.sin(targetAng) * speed);
    bar.mesh.rotation.y = Math.atan2(bar.vel.x, bar.vel.z) + Math.PI / 2;
    bar.active = true;
  }

  // ----------------------------------------------------------
  // UPDATE LOOP
  // ----------------------------------------------------------
  function update(dt, t, humanInput, diff) {
    elapsed += dt;
    const left = Math.max(0, state.duration - elapsed);
    const secNow = Math.ceil(left);
    const tick = secNow !== lastSec;
    if (tick) {
      lastSec = secNow;
      if (secNow > 0 && secNow <= 3) sfx.countdown(secNow === 1);
    }

    let scoreChanged = tick;

    // Move & act all players
    players.forEach((p, idx) => {
      if (t < p.respawnUntil) {
        p.root.visible = Math.floor(t * 14) % 2 === 0;
        return;
      }
      p.root.visible = true;

      let ix = 0;
      let iz = 0;
      let wantsDash = false;
      let wantsJump = false;

      if (idx === 0) {
        ix = humanInput.x;
        iz = humanInput.z;
        wantsDash = humanInput.dash;
        wantsJump = humanInput.jump;
      } else {
        const ai = computeBotInput(p, idx, players, kind, state, t, diff);
        ix = ai.x;
        iz = ai.z;
        wantsDash = ai.dash;
        wantsJump = ai.jump;
      }

      const maxSpeed = idx === 0 ? 6.5 : 6.1 * diff.speedMul;
      stepHorizontal(p, ix, iz, maxSpeed, dt, t);
      if (wantsDash) triggerDash(p, t, ix, iz, fx, idx === 0);
      if (wantsJump) triggerJump(p, t, idx === 0);

      // Compute floor height per minigame
      let floorY = 0;
      if (kind === 0) {
        const r = Math.hypot(p.root.position.x, p.root.position.z);
        if (r > state.radius) floorY = null;
      } else if (kind === 2) {
        const gt = findGridTile(p.root.position.x, p.root.position.z);
        if (!gt || gt.state === 2) {
          floorY = null;
        } else if (p.grounded || (p.y >= 0 && p.vy <= 0 && p.y < 0.25)) {
          if (gt.state === 0) {
            gt.state = 1;
            gt.timer = 0.85;
            gt.mat.color.setHex(0xffb536);
          }
        }
      } else {
        // Soft arena wall for bomb / piñata / barrel arenas
        const maxR = kind === 1 ? 7.6 : 8.0;
        const r = Math.hypot(p.root.position.x, p.root.position.z);
        if (r > maxR) {
          p.root.position.x *= maxR / r;
          p.root.position.z *= maxR / r;
          const dot = p.vel.x * p.root.position.x + p.vel.z * p.root.position.z;
          if (dot > 0) {
            p.vel.x *= -0.25;
            p.vel.z *= -0.25;
          }
        }
      }

      stepVertical(p, dt, floorY);

      // Water fall & respawn for Sumo (0) and Falling Tiles (2)
      if ((kind === 0 || kind === 2) && p.y < -1.8) {
        fx.particles.emit(
          { x: p.root.position.x, y: -1.35, z: p.root.position.z },
          [0xffffff, 0x80f0ff, 0x20c8d8],
          { amount: 18, speed: 6, up: 7, size: 0.19, life: 0.65 },
        );
        sfx.splash();
        addShake(0.32);

        if (kind === 0) {
          p.score = Math.max(0, p.score - 2);
          if (p.lastAttacker && t - p.lastHitTime < 3.6 && p.lastAttacker !== p) {
            p.lastAttacker.score += 4;
            callbacks.onBanner?.(
              `¡${p.lastAttacker.name} derribó a ${p.name}! +4`,
            );
          } else {
            callbacks.onBanner?.(`¡${p.name} cayó al agua! −2`);
          }
          p.root.position.set(
            (Math.random() - 0.5) * 2.4,
            0.5,
            (Math.random() - 0.5) * 2.4,
          );
        } else {
          p.score = Math.max(0, p.score - 3);
          callbacks.onBanner?.(`¡${p.name} se hundió! −3`);
          const safe = state.gridTiles.filter((gt) => gt.state === 0);
          const pick = safe.length
            ? safe[Math.floor(Math.random() * safe.length)]
            : state.gridTiles[24];
          p.root.position.set(pick.mesh.position.x, 0.8, pick.mesh.position.z);
        }
        p.vel.set(0, 0, 0);
        p.y = 0.6;
        p.vy = 0;
        p.grounded = false;
        p.stunUntil = 0;
        p.invulnUntil = t + 1.5;
        p.respawnUntil = t + 0.55;
        scoreChanged = true;
      }

      p.mood = t < p.stunUntil ? -1 : t < p.boostUntil ? 1 : 0;
      p.pose(t, dt);
    });

    // Clear human jump/dash single-frame triggers
    humanInput.dash = false;
    humanInput.jump = false;

    // Elastic player-to-player collisions
    resolvePlayerCollisions(players, t, fx, (attacker, victim) => {
      if (kind === 1 && state.passCool <= 0) {
        if (state.carrier === attacker) {
          passBomb(victim);
        } else if (state.carrier === victim) {
          passBomb(attacker);
        }
      }
      if (kind === 3 && victim.score > 0) {
        const dropCount = Math.min(2, victim.score);
        victim.score -= dropCount;
        spawnLoot(victim.root.position, dropCount, false);
        scoreChanged = true;
      }
    });

    // Minigame-specific simulation
    if (kind === 0) scoreChanged = updateSumo(dt, t, tick) || scoreChanged;
    if (kind === 1) scoreChanged = updateBomb(dt, t) || scoreChanged;
    if (kind === 2) scoreChanged = updateTiles(dt, t, tick) || scoreChanged;
    if (kind === 3) scoreChanged = updatePinatas(dt, t) || scoreChanged;
    if (kind === 4) scoreChanged = updateBarrels(dt, t, tick) || scoreChanged;

    // Leader crown indicator inside minigame
    const topScore = Math.max(...players.map((p) => p.score));
    players.forEach((p) => {
      p.crown.visible = topScore > 0 && p.score === topScore;
    });

    return { left, tick, scoreChanged, done: left <= 0 };
  }

  function updateSumo(dt, t, tick) {
    let changed = false;
    if (elapsed > 5.0 && elapsed < 7.5) {
      state.ring1Mat.color.setHex(Math.sin(t * 18) > 0 ? 0xff2b4f : 0xff9f4a);
    } else if (elapsed >= 7.5 && state.wave === 0) {
      state.wave = 1;
      state.radius = 5.5;
      callbacks.onBanner?.("¡Se cae el anillo exterior!");
      sfx.boom();
      addShake(0.45);
    }
    if (state.wave >= 1 && state.ring1.position.y > -8) {
      state.ring1.position.y -= dt * 7;
    }

    if (elapsed > 12.0 && elapsed < 14.5) {
      state.ring2Mat.color.setHex(Math.sin(t * 18) > 0 ? 0xff2b4f : 0xf7b863);
    } else if (elapsed >= 14.5 && state.wave === 1) {
      state.wave = 2;
      state.radius = 3.6;
      callbacks.onBanner?.("¡Último círculo! ¡Embiste!");
      sfx.boom();
      addShake(0.5);
    }
    if (state.wave >= 2 && state.ring2.position.y > -8) {
      state.ring2.position.y -= dt * 7;
    }

    if (tick && lastSec % 2 === 0 && lastSec < state.duration) {
      players.forEach((p) => {
        if (t >= p.respawnUntil && Math.hypot(p.root.position.x, p.root.position.z) <= state.radius) {
          p.score += 1;
          changed = true;
        }
      });
    }
    return changed;
  }

  function passBomb(newCarrier) {
    state.carrier = newCarrier;
    state.passCool = 0.65;
    fx.shockwaves.spawn(newCarrier.root.position, 0xff2b55, 2.2, 0.25);
    sfx.diceLand();
    callbacks.onBanner?.(`¡${newCarrier.name} tiene la Piñata-Bomba!`);
  }

  function updateBomb(dt, t) {
    let changed = false;
    state.passCool = Math.max(0, state.passCool - dt);

    // Bounce off the 4 bumper pillars
    for (const p of players) {
      for (const pil of state.pillars) {
        const dx = p.root.position.x - pil.x;
        const dz = p.root.position.z - pil.z;
        const d = Math.hypot(dx, dz);
        const minD = pil.r + 0.52;
        if (d < minD) {
          const nx = dx / Math.max(0.01, d);
          const nz = dz / Math.max(0.01, d);
          p.root.position.x = pil.x + nx * minD;
          p.root.position.z = pil.z + nz * minD;
          p.vel.x = nx * Math.max(7.5, Math.hypot(p.vel.x, p.vel.z));
          p.vel.z = nz * Math.max(7.5, Math.hypot(p.vel.x, p.vel.z));
          sfx.boing();
        }
      }
    }

    // Touch-to-pass bomb
    if (state.passCool <= 0 && state.carrier) {
      for (const q of players) {
        if (q === state.carrier) continue;
        if (dist2D(state.carrier.root.position, q.root.position) < 1.25) {
          passBomb(q);
          break;
        }
      }
    }

    // Fuse countdown
    state.fuse -= dt;
    state.fuseBeep -= dt;
    if (state.fuseBeep <= 0) {
      state.fuseBeep = state.fuse < 1.8 ? 0.22 : state.fuse < 3.4 ? 0.4 : 0.7;
      sfx.fuseTick(state.fuse < 1.8);
    }

    // Position bomb over carrier
    if (state.carrier) {
      const cp = state.carrier.root.position;
      state.bomb.position.set(
        cp.x,
        state.carrier.y + 1.9 + Math.sin(t * 14) * 0.14,
        cp.z,
      );
      const urgent = state.fuse < 1.8;
      state.bombBody.material.color.setHex(
        urgent && Math.sin(t * 28) > 0 ? 0xff2442 : 0x2c2142,
      );
      state.bomb.scale.setScalar(urgent ? 1.18 + Math.sin(t * 24) * 0.14 : 1);
      state.bombSpark.rotation.y = t * 9;
    }

    if (state.fuse <= 0 && state.carrier) {
      const victim = state.carrier;
      fx.particles.emit(
        { x: victim.root.position.x, y: 1.2, z: victim.root.position.z },
        [0xff2442, 0xffd226, 0xffffff, 0xff7724],
        { amount: 28, speed: 9.5, up: 8, size: 0.24, life: 0.85 },
      );
      fx.shockwaves.spawn(victim.root.position, 0xff3b5c, 4.8, 0.42);
      sfx.boom();
      addShake(0.8);

      victim.score = Math.max(0, victim.score - 4);
      victim.vy = 8.5;
      victim.grounded = false;
      victim.stunUntil = t + 1.15;
      players.forEach((p) => {
        if (p !== victim) p.score += 3;
      });
      callbacks.onBanner?.(`¡BOOM! ${victim.name} −4 · Demás +3`);

      const others = players.filter((p) => p !== victim);
      state.carrier = others[Math.floor(Math.random() * others.length)];
      state.fuse = 5.2;
      state.passCool = 0.8;
      changed = true;
    }

    return changed;
  }

  function findGridTile(x, z) {
    const sp = state.spacing;
    const gx = Math.round(x / sp);
    const gz = Math.round(z / sp);
    if (gx < -3 || gx > 3 || gz < -3 || gz > 3) return null;
    return state.gridTiles.find((gt) => gt.gx === gx && gt.gz === gz) || null;
  }

  function updateTiles(dt, t, tick) {
    let changed = false;
    let aliveCount = 0;

    for (const gt of state.gridTiles) {
      if (gt.state === 0) aliveCount++;
      if (gt.state === 1) {
        gt.timer -= dt;
        gt.mesh.position.y = -0.17 + Math.sin(t * 45) * 0.04;
        if (gt.timer < 0.35) gt.mat.color.setHex(0xff385c);
        if (gt.timer <= 0) {
          gt.state = 2;
          gt.timer = 1.0;
        }
      } else if (gt.state === 2 && gt.mesh.visible) {
        gt.mesh.position.y -= dt * 8.5;
        if (gt.mesh.position.y < -4.2) gt.mesh.visible = false;
      }
    }

    if (aliveCount < 10) {
      restoreTileGrid();
      callbacks.onBanner?.("¡Piso de talavera regenerado!");
      sfx.boing();
    }

    // Coins
    for (const c of state.coins) {
      if (!c.visible) continue;
      c.rotation.y = t * 3.5;
      c.position.y = 0.72 + Math.sin(t * 4.5 + c.id) * 0.14;
      for (const p of players) {
        if (t < p.respawnUntil) continue;
        if (dist2D(p.root.position, c.position) < 0.95 && p.y < 1.35) {
          p.score += 2;
          fx.particles.emit(c.position, 0xffd226, {
            amount: 8,
            speed: 4,
            up: 4,
            size: 0.13,
            life: 0.4,
          });
          sfx.coin();
          relocateTileCoin(c);
          changed = true;
          break;
        }
      }
    }

    if (tick && lastSec < state.duration) {
      players.forEach((p) => {
        if (t >= p.respawnUntil && p.y > -0.5) {
          p.score += 1;
          changed = true;
        }
      });
    }

    return changed;
  }

  function updatePinatas(dt, t) {
    let changed = false;

    for (const pn of state.pinatas) {
      if (!pn.mesh.visible) {
        pn.respawn -= dt;
        if (pn.respawn <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = 2.6 + Math.random() * 3.6;
          pn.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          pn.mesh.visible = true;
          pn.hp = 3;
          pn.sway = 0.8;
          fx.shockwaves.spawn(pn.mesh.position, 0xffdf42, 2.5, 0.3);
        }
        continue;
      }

      pn.hitCool = Math.max(0, pn.hitCool - dt);
      pn.sway *= Math.exp(-dt * 6);
      pn.mesh.rotation.y += dt * 1.4;
      pn.mesh.rotation.z = Math.sin(t * 14) * pn.sway * 0.45;
      pn.mesh.position.y = Math.sin(t * 3 + pn.mesh.id) * 0.16;

      for (const p of players) {
        const d = dist2D(p.root.position, pn.mesh.position);
        if (d < 1.28) {
          const dashing = t < p.boostUntil;
          if (pn.hitCool <= 0) {
            pn.hp -= dashing ? 2 : 1;
            pn.hitCool = 0.28;
            pn.sway = 1.0;
            sfx.bonk();
            fx.particles.emit(
              { x: pn.mesh.position.x, y: 1.0, z: pn.mesh.position.z },
              [0xff4596, 0xffe042, 0x2cd4ff, 0x5be86b],
              { amount: dashing ? 14 : 7, speed: 6, up: 5, size: 0.16, life: 0.45 },
            );
            spawnLoot(pn.mesh.position, dashing ? 3 : 2, false);
            if (pn.hp <= 0) {
              pn.mesh.visible = false;
              pn.respawn = 3.2;
              spawnLoot(pn.mesh.position, 7, true);
              fx.shockwaves.spawn(pn.mesh.position, 0xffdf42, 3.6, 0.36);
              sfx.star();
              addShake(0.32);
              callbacks.onBanner?.(`¡${p.name} rompió una piñata!`);
            }
          }
          // Gentle bounce back
          const dx = p.root.position.x - pn.mesh.position.x;
          const dz = p.root.position.z - pn.mesh.position.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          p.vel.x = (dx / len) * 6.5;
          p.vel.z = (dz / len) * 6.5;
        }
      }
    }

    // Loose coin/gem drops with bouncing gravity
    for (const d of state.drops) {
      if (!d.mesh.visible) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
        continue;
      }
      d.vel.y -= 18 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      if (d.mesh.position.y < 0.35) {
        d.mesh.position.y = 0.35;
        d.vel.y = Math.abs(d.vel.y) * 0.42;
        d.vel.x *= 0.78;
        d.vel.z *= 0.78;
      }
      const r = Math.hypot(d.mesh.position.x, d.mesh.position.z);
      if (r > 7.8) {
        d.mesh.position.x *= 7.8 / r;
        d.mesh.position.z *= 7.8 / r;
        d.vel.x *= -0.5;
        d.vel.z *= -0.5;
      }
      d.mesh.rotation.y += dt * 4;

      for (const p of players) {
        if (dist2D(p.root.position, d.mesh.position) < 0.92 && p.y < 1.3) {
          p.score += d.value;
          d.mesh.visible = false;
          sfx.coin();
          if (d.value >= 3) {
            fx.particles.emit(d.mesh.position, 0xff49c6, {
              amount: 10,
              speed: 5,
              up: 4,
              size: 0.14,
              life: 0.42,
            });
          }
          changed = true;
          break;
        }
      }
    }

    return changed;
  }

  function updateBarrels(dt, t, tick) {
    let changed = false;

    // Move crown zone every 5s
    state.zoneTimer -= dt;
    if (state.zoneTimer <= 0) {
      state.zoneTimer = 5.0;
      const a = Math.random() * Math.PI * 2;
      const r = 1.6 + Math.random() * 4.2;
      state.zone.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      fx.shockwaves.spawn(state.zone.position, 0x22e894, 3.6, 0.35);
      sfx.diceLand();
      callbacks.onBanner?.("¡La Corona se movió!");
    }
    state.zone.children[2].rotation.y = t * 2.5;

    // Spawn & roll barrels
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnBarrel();
      state.spawnTimer = Math.max(0.85, 1.85 - elapsed * 0.045);
    }

    for (const bar of state.barrels) {
      if (!bar.active) continue;
      bar.mesh.position.addScaledVector(bar.vel, dt);
      bar.mesh.children[0].rotation.x += dt * 7;
      if (Math.hypot(bar.mesh.position.x, bar.mesh.position.z) > 9.4) {
        bar.active = false;
        bar.mesh.visible = false;
        continue;
      }
      for (const p of players) {
        if (t < p.invulnUntil) continue;
        // Players can jump cleanly over barrels!
        if (p.y > 0.72) continue;
        if (dist2D(p.root.position, bar.mesh.position) < 0.98) {
          const len = Math.max(0.1, Math.hypot(bar.vel.x, bar.vel.z));
          applyBonk(
            { root: { position: bar.mesh.position }, y: 0.4, color: 0x9b572c },
            p,
            bar.vel.x / len,
            bar.vel.z / len,
            10.5,
            t,
            fx,
          );
          callbacks.onBanner?.(`¡Barril golpeó a ${p.name}!`);
        }
      }
    }

    // Score inside the crown zone
    if (tick && lastSec < state.duration) {
      players.forEach((p) => {
        if (dist2D(p.root.position, state.zone.position) <= 2.35) {
          p.score += 2;
          changed = true;
        }
      });
    }

    return changed;
  }

  return {
    setup,
    update,
    get state() {
      return state;
    },
  };
}
