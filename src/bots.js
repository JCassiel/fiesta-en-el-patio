import { activeStarSpot, stepsToTile } from "./world.js";
import { ITEMS } from "./config.js";
import { dist2D } from "./physics.js";

// ============================================================
// BOARD AI (generic BFS routing across all 3 maps)
// ============================================================
export function botChooseBranch(bot, outerTile, innerTile, _rem, diff) {
  const dOuter = stepsToTile(outerTile, activeStarSpot);
  const dInner = stepsToTile(innerTile, activeStarSpot);
  const preferInner = dInner < dOuter ? true : dOuter < dInner ? false : Math.random() < 0.5;
  const smartChance = bot.botBias.routeGreedy * diff.smartShop;
  if (Math.random() < smartChance) return preferInner;
  return Math.random() < 0.5;
}

export function botShouldBuyItem(bot, offeredKeys, starCost, diff) {
  if (bot.item || !offeredKeys.length) return null;
  const dStar = stepsToTile(bot.pos, activeStarSpot);
  if (dStar <= 7 && bot.cash >= starCost) return null;
  const affordable = offeredKeys.filter((k) => bot.cash >= ITEMS[k].cost);
  if (!affordable.length) return null;
  if (Math.random() > bot.botBias.shop * diff.smartShop) return null;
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
  if (dStar <= 10 || Math.random() < 0.5) return true;
  return false;
}

// ============================================================
// MINIGAME AI (dedicated brains for ALL 9 minigames)
// ============================================================
export function computeBotInput(bot, botIdx, players, kind, state, t, diff) {
  if (!bot.ai || t >= bot.ai.thinkAt) {
    bot.ai = {
      thinkAt: t + diff.reaction * (0.7 + Math.random() * 0.55),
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
      // ¡Rey del Tablón!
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
        if (dist2D(p, prey.root.position) < 3.4 && Math.random() < bot.botBias.dash * diff.dashMul * 2.1) {
          dash = true;
        }
      }
    } else if (kind === 1) {
      // ¡Piñata Explosiva!
      const isCarrier = state.carrier === bot;
      if (isCarrier && rivals.length) {
        const target = rivals.sort(
          (a, b) => dist2D(p, a.root.position) - dist2D(p, b.root.position),
        )[0];
        tx = target.root.position.x;
        tz = target.root.position.z;
        if (dist2D(p, target.root.position) < 4.2 && Math.random() < 0.45 * diff.dashMul) dash = true;
      } else if (state.carrier) {
        const cPos = state.carrier.root.position;
        const dx = p.x - cPos.x;
        const dz = p.z - cPos.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        tx = p.x + (dx / len) * 5;
        tz = p.z + (dz / len) * 5;
        if (Math.hypot(tx, tz) > 6.5) {
          tx = -cPos.x * 0.7;
          tz = -cPos.z * 0.7;
        }
        if (len < 3.1 && Math.random() < 0.42 * diff.dashMul) dash = true;
      }
    } else if (kind === 2) {
      // ¡Baldosas Locas!
      const safe = (state.gridTiles || []).filter(
        (gt) => gt.state === 0 || (gt.state === 1 && gt.timer < 0.35),
      );
      if (safe.length) {
        let best = safe[0];
        let bestScore = -999;
        for (const gt of safe) {
          const d = dist2D(p, gt.mesh.position);
          let sc = -d * 0.9 + (gt.state === 0 ? 2.5 : 0);
          for (const c of state.coins || []) {
            if (c.visible && dist2D(gt.mesh.position, c.position) < 1.1) sc += 5;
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
      // ¡Fiebre de Piñatas!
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
          if (dist2D(p, pn.mesh.position) < 3.6 && Math.random() < 0.55 * diff.dashMul) dash = true;
        }
      }
    } else if (kind === 4) {
      // ¡Lluvia de Barriles y Corona!
      if (state.zone) {
        tx = state.zone.position.x + Math.sin(botIdx * 2.1 + t * 0.9) * 0.95;
        tz = state.zone.position.z + Math.cos(botIdx * 2.1 + t * 0.9) * 0.95;
        if (dist2D(p, state.zone.position) > 3.5 && Math.random() < 0.35 * diff.dashMul) dash = true;
      }
      for (const bar of state.barrels || []) {
        if (!bar.active) continue;
        if (dist2D(p, bar.mesh.position) < 2.2) {
          const approach =
            (p.x - bar.mesh.position.x) * bar.vel.x +
            (p.z - bar.mesh.position.z) * bar.vel.z;
          if (approach > 0) jump = true;
        }
      }
      if (rivals.some((q) => dist2D(p, q.root.position) < 2.2) && Math.random() < 0.3 * diff.dashMul) {
        dash = true;
      }
    } else if (kind === 5) {
      // ¡Carrera de Trampolines! - Run clockwise through checkpoints, jump sweepers
      const cps = state.checkpoints || [];
      const myCp = bot.nextCp ?? 0;
      const cp = cps[myCp % cps.length];
      if (cp) {
        tx = cp.x;
        tz = cp.z;
        const d = Math.hypot(cp.x - p.x, cp.z - p.z);
        if (d > 4.2 && Math.random() < 0.32 * diff.dashMul) dash = true;
      }
      if (Math.random() < 0.22) jump = true;
    } else if (kind === 6) {
      // ¡Ritmo del Patio! - Move onto target lit pad during rush phase
      const pads = state.pads || [];
      if (state.mode === "rush" && state.targetPad !== undefined) {
        const tp = pads[state.targetPad];
        if (tp) {
          const jitter = Math.random() < diff.smartShop ? 0.6 : 3.2;
          tx = tp.x + (Math.random() - 0.5) * jitter;
          tz = tp.z + (Math.random() - 0.5) * jitter;
          if (dist2D(p, tp) > 3.0 && Math.random() < 0.45 * diff.dashMul) dash = true;
        }
      } else {
        // Patrol near center between rounds
        tx = Math.cos(botIdx * 1.5 + t * 0.6) * 2.1;
        tz = Math.sin(botIdx * 1.5 + t * 0.6) * 2.1;
      }
    } else if (kind === 7) {
      // ¡Cañón de Confeti! - Handled directly in minigames_extra.js
      return { x: 0, z: 0, dash: false, jump: false };
    } else if (kind === 8) {
      // ¡Atrapaluz! - Chase queen firefly or closest firefly, or bonk leader
      const flies = state.flies || [];
      const queen = flies.find((f) => f.queen && f.mesh.visible);
      let target = queen;
      if (!target || Math.random() < 0.35) {
        const vis = flies.filter((f) => f.mesh.visible);
        if (vis.length) {
          target = vis.sort(
            (a, b) => dist2D(p, a.mesh.position) - dist2D(p, b.mesh.position),
          )[0];
        }
      }
      if (target) {
        tx = target.mesh.position.x;
        tz = target.mesh.position.z;
        if (dist2D(p, target.mesh.position) < 3.4 && Math.random() < 0.55 * diff.dashMul) dash = true;
      }
      if (rivals.some((q) => q.score >= 2 && dist2D(p, q.root.position) < 2.6) && Math.random() < 0.4 * diff.dashMul) {
        dash = true;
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
