import { activeStarSpot, stepsToTile } from "./world.js";
import { ITEMS } from "./config.js";
import { dist2D } from "./physics.js";

// ============================================================
// BOARD AI (uses BFS distance to the active Star Piñata)
// ============================================================
export function botChooseBranch(bot, outerTile, innerTile, remainingSteps, diff) {
  const dOuter = stepsToTile(outerTile, activeStarSpot);
  const dInner = stepsToTile(innerTile, activeStarSpot);
  const preferInner = dInner < dOuter ? true : dOuter < dInner ? false : Math.random() < 0.5;
  const smartChance = bot.botBias.routeGreedy * diff.smartShop;
  if (Math.random() < smartChance) return preferInner;
  return Math.random() < 0.5;
}

export function botShouldBuyItem(bot, offeredKeys, starCost, diff) {
  if (bot.item || !offeredKeys.length) return null;
  // Save coins if very close to a star!
  const dStar = stepsToTile(bot.pos, activeStarSpot);
  if (dStar <= 7 && bot.cash >= starCost) return null;
  const affordable = offeredKeys.filter((k) => bot.cash >= ITEMS[k].cost);
  if (!affordable.length) return null;
  if (Math.random() > bot.botBias.shop * diff.smartShop) return null;
  // Prefer rocket when behind, turbo/double when hunting star
  if (affordable.includes("double") && dStar > 6 && bot.cash >= 7) return "double";
  if (affordable.includes("rocket") && Math.random() < bot.botBias.aggressive) return "rocket";
  if (affordable.includes("turbo")) return "turbo";
  return affordable[0];
}

export function botShouldUseItem(bot, players, diff) {
  if (!bot.item) return false;
  const dStar = stepsToTile(bot.pos, activeStarSpot);
  if (bot.item === "rocket") {
    const leader = [...players].sort(
      (a, b) => b.stars * 1000 + b.cash - (a.stars * 1000 + a.cash),
    )[0];
    return leader !== bot && leader.cash >= 3 && Math.random() < 0.7 * diff.smartShop;
  }
  if (bot.item === "magnet") {
    return players.some((p) => p !== bot && p.cash >= 2) && Math.random() < 0.65;
  }
  // turbo or double: use aggressively to reach the star
  if (dStar <= 10 || Math.random() < 0.5) return true;
  return false;
}

// ============================================================
// MINIGAME AI (dedicated brains for each of the 5 minigames)
// ============================================================
export function computeBotInput(bot, botIdx, players, kind, state, t, diff) {
  if (!bot.ai || t >= bot.ai.thinkAt) {
    bot.ai = {
      thinkAt: t + diff.reaction * (0.7 + Math.random() * 0.6),
      tx: 0,
      tz: 0,
      dash: false,
      jump: false,
    };

    const p = bot.root.position;
    let tx = 0;
    let tz = 0;
    let dash = false;
    let jump = false;

    const rivals = players.filter((q) => q !== bot && t >= q.respawnUntil);

    if (kind === 0) {
      // ¡Rey del Tablón! - Stay inside safe radius, knock closest rival near edge
      const safeR = Math.max(2.2, state.radius - 1.35);
      const myR = Math.hypot(p.x, p.z);
      if (myR > safeR * 0.88) {
        tx = 0;
        tz = 0;
        if (myR > state.radius - 0.6) dash = true;
      } else if (rivals.length) {
        const prey = rivals.sort(
          (a, b) =>
            Math.hypot(b.root.position.x, b.root.position.z) -
              Math.hypot(a.root.position.x, a.root.position.z) ||
            dist2D(p, a.root.position) - dist2D(p, b.root.position),
        )[0];
        tx = prey.root.position.x;
        tz = prey.root.position.z;
        const d = dist2D(p, prey.root.position);
        if (d < 3.4 && Math.random() < bot.botBias.dash * diff.dashMul * 2.1) {
          dash = true;
        }
      }
    } else if (kind === 1) {
      // ¡Piñata Explosiva! - Chase nearest rival if carrier, flee carrier otherwise
      const isCarrier = state.carrier === bot;
      if (isCarrier && rivals.length) {
        const target = rivals.sort(
          (a, b) => dist2D(p, a.root.position) - dist2D(p, b.root.position),
        )[0];
        tx = target.root.position.x;
        tz = target.root.position.z;
        if (dist2D(p, target.root.position) < 4.2 && Math.random() < 0.45 * diff.dashMul) {
          dash = true;
        }
      } else if (state.carrier) {
        const cPos = state.carrier.root.position;
        const dx = p.x - cPos.x;
        const dz = p.z - cPos.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        tx = p.x + (dx / len) * 5;
        tz = p.z + (dz / len) * 5;
        // Keep away from outer boundary
        const r = Math.hypot(tx, tz);
        if (r > 6.5) {
          tx = -cPos.x * 0.7;
          tz = -cPos.z * 0.7;
        }
        if (len < 3.1 && Math.random() < 0.42 * diff.dashMul) dash = true;
      }
    } else if (kind === 2) {
      // ¡Baldosas Locas! - Pick nearest safe tile (preferring one with coin)
      const tiles = state.gridTiles || [];
      const safe = tiles.filter((gt) => gt.state === 0 || (gt.state === 1 && gt.timer < 0.35));
      if (safe.length) {
        let best = safe[0];
        let bestScore = -999;
        for (const gt of safe) {
          const d = dist2D(p, gt.mesh.position);
          let sc = -d * 0.9 + (gt.state === 0 ? 2.5 : 0);
          if (state.coins?.length) {
            for (const c of state.coins) {
              if (c.visible && dist2D(gt.mesh.position, c.position) < 1.1) sc += 5;
            }
          }
          sc += Math.random() * 1.1;
          if (sc > bestScore) {
            bestScore = sc;
            best = gt;
          }
        }
        tx = best.mesh.position.x;
        tz = best.mesh.position.z;
        if (dist2D(p, best.mesh.position) > 2.1 && Math.random() < 0.48) jump = true;
      }
    } else if (kind === 3) {
      // ¡Fiebre de Piñatas! - Prioritize nearby loose gems/coins, else charge nearest piñata
      const drops = (state.drops || []).filter((d) => d.mesh.visible);
      if (drops.length) {
        const best = drops.sort(
          (a, b) =>
            dist2D(p, a.mesh.position) - a.value * 0.7 -
            (dist2D(p, b.mesh.position) - b.value * 0.7),
        )[0];
        if (dist2D(p, best.mesh.position) < 5.5) {
          tx = best.mesh.position.x;
          tz = best.mesh.position.z;
        }
      }
      if (tx === 0 && tz === 0 && state.pinatas?.length) {
        const alive = state.pinatas.filter((pn) => pn.mesh.visible);
        if (alive.length) {
          const pn = alive.sort(
            (a, b) => dist2D(p, a.mesh.position) - dist2D(p, b.mesh.position),
          )[0];
          tx = pn.mesh.position.x;
          tz = pn.mesh.position.z;
          if (dist2D(p, pn.mesh.position) < 3.6 && Math.random() < 0.55 * diff.dashMul) {
            dash = true;
          }
        }
      }
    } else if (kind === 4) {
      // ¡Lluvia de Barriles y Corona! - Stay in crown zone and jump approaching barrels
      const zone = state.zone;
      if (zone) {
        tx = zone.position.x + Math.sin(botIdx * 2.1 + t * 0.9) * 0.95;
        tz = zone.position.z + Math.cos(botIdx * 2.1 + t * 0.9) * 0.95;
        if (dist2D(p, zone.position) > 3.5 && Math.random() < 0.35 * diff.dashMul) dash = true;
      }
      for (const bar of state.barrels || []) {
        if (!bar.mesh.visible) continue;
        const d = dist2D(p, bar.mesh.position);
        if (d < 2.2) {
          const approach =
            (p.x - bar.mesh.position.x) * bar.vel.x +
            (p.z - bar.mesh.position.z) * bar.vel.z;
          if (approach > 0) jump = true;
        }
      }
      if (rivals.length && Math.random() < bot.botBias.dash * diff.dashMul * 0.8) {
        const close = rivals.find((q) => dist2D(p, q.root.position) < 2.2);
        if (close) dash = true;
      }
    }

    bot.ai.tx = tx;
    bot.ai.tz = tz;
    bot.ai.dash = dash;
    bot.ai.jump = jump;
  }

  const dx = bot.ai.tx - bot.root.position.x;
  const dz = bot.ai.tz - bot.root.position.z;
  const len = Math.hypot(dx, dz);
  const out = {
    x: len > 0.25 ? dx / Math.max(1, len) : 0,
    z: len > 0.25 ? dz / Math.max(1, len) : 0,
    dash: bot.ai.dash,
    jump: bot.ai.jump,
  };
  bot.ai.dash = false;
  bot.ai.jump = false;
  return out;
}
