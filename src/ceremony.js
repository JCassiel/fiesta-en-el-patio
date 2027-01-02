import {
  scene,
  boardGroup,
  arenaGroup,
  ceremonyGroup,
  buildCeremonyStage,
  setCeremonySpotlight,
  sun,
  hemi,
  lanternLight,
} from "./world.js";
import { sfx } from "./audio.js";

export async function runCeremony({
  players,
  modeDef,
  fx,
  sleep,
  setPhase,
  renderCard,
  waitForButton,
  onRestart,
  onHome,
}) {
  setPhase("ceremony");
  boardGroup.visible = false;
  arenaGroup.visible = false;
  ceremonyGroup.visible = true;
  scene.background.setHex(0x13224c);
  sun.color.setHex(0xd6e0ff);
  sun.intensity = 1.4;
  hemi.intensity = 1.25;
  lanternLight.intensity = 35;

  const spots = buildCeremonyStage();

  // Line players on stage in current provisional order
  const orderPre = [...players].sort(
    (a, b) => b.stars * 1000 + b.cash - (a.stars * 1000 + a.cash),
  );
  orderPre.forEach((p, i) => {
    const s = spots[i];
    p.resetPhysics();
    p.root.visible = true;
    p.root.position.set(s.x, s.y, s.z);
    p.root.rotation.y = 0;
    p.ring.visible = false;
    p.crown.visible = false;
    p.mood = 0;
  });

  // Helper fireworks burst
  const fireworkColors = [0xffe042, 0xff49a0, 0x3ec2ff, 0x5be86b, 0xff8a3d];
  function launchFirework(x = (Math.random() - 0.5) * 9, y = 5.5 + Math.random() * 2) {
    fx.particles.emit(
      { x, y, z: -2.2 + Math.random() * 2 },
      fireworkColors,
      { amount: 24, speed: 7.5, up: 4.5, size: 0.2, life: 1.0, grav: 7 },
    );
  }

  // Intro card
  launchFirework(0, 6.2);
  sfx.drumroll();
  renderCard(
    "🎆 Ceremonia de Premiación",
    `<p>¡La verbena llega a su final! Veamos quién se lleva la <strong>Estrella Extra</strong> y el trofeo del patio.</p>`,
    "Reveal",
  );
  await sleep(0.5);
  await waitForButton("Revelar premios", "gold");

  // Compute Bonus Stars
  const bonusAwards = [];
  if (modeDef.bonusStars >= 1) {
    const maxMini = Math.max(...players.map((p) => p.miniTotal || 0));
    const miniWinners = players.filter((p) => (p.miniTotal || 0) === maxMini);
    bonusAwards.push({
      title: "Estrella de Minijuegos",
      icon: "🎮",
      reason: `Mayor puntaje en arenas (${maxMini} pts)`,
      winners: miniWinners,
    });
  }
  if (modeDef.bonusStars >= 2) {
    const maxBonks = Math.max(...players.map((p) => p.bonks || 0));
    if (maxBonks > 0) {
      bonusAwards.push({
        title: "Estrella Traviesa",
        icon: "💥",
        reason: `Más embestidas y derribos (${maxBonks})`,
        winners: players.filter((p) => (p.bonks || 0) === maxBonks),
      });
    } else {
      const maxCash = Math.max(...players.map((p) => p.cash));
      bonusAwards.push({
        title: "Estrella Fortuna",
        icon: "🪙",
        reason: `Mayor botín de monedas (${maxCash} 🪙)`,
        winners: players.filter((p) => p.cash === maxCash),
      });
    }
  }

  // Reveal each bonus star with drumroll & spotlight
  for (const award of bonusAwards) {
    sfx.drumroll();
    renderCard(
      `${award.icon} ${award.title}`,
      `<p>${award.reason}</p><p class="reveal-names">🥁 ¡Y la gana…</p>`,
    );
    await sleep(0.85);
    award.winners.forEach((w) => {
      w.bonusStars = (w.bonusStars || 0) + 1;
      w.stars += 1;
      w.mood = 1;
      setCeremonySpotlight(w.root.position.x, 0xffdf42);
      launchFirework(w.root.position.x, 5.4);
    });
    sfx.star();
    const namesHtml = award.winners
      .map(
        (w) =>
          `<strong style="color:${w.hex}">${w.name}${w === players[0] ? " (tú)" : ""}</strong>`,
      )
      .join(" y ");
    renderCard(
      `${award.icon} ${award.title}`,
      `<p>${award.reason}</p><p class="reveal-win">★ +1 Estrella para ${namesHtml}!</p>`,
    );
    await waitForButton("Siguiente", "gold");
    award.winners.forEach((w) => (w.mood = 0));
  }

  // Final podium ranking
  const finalRank = [...players].sort(
    (a, b) =>
      b.stars * 10000 + b.cash * 10 + (b.miniTotal || 0) -
      (a.stars * 10000 + a.cash * 10 + (a.miniTotal || 0)),
  );
  const topVal = (p) => p.stars * 10000 + p.cash * 10 + (p.miniTotal || 0);
  const champs = finalRank.filter((p) => topVal(p) === topVal(finalRank[0]));

  finalRank.forEach((p, i) => {
    const s = spots[i];
    p.root.position.set(s.x, s.y, s.z);
    p.root.rotation.y = 0;
    p.mood = i === 0 || champs.includes(p) ? 1 : -1;
    p.crown.visible = champs.includes(p);
  });

  setCeremonySpotlight(0, 0xffe46b);
  sfx.fanfare();
  launchFirework(0, 6.4);
  launchFirework(-2.8, 5.6);
  launchFirework(2.8, 5.6);

  const headline =
    champs.length > 1
      ? "¡Empate de Campeones!"
      : finalRank[0] === players[0]
        ? "🏆 ¡Ganaste la Gran Verbena!"
        : `🏆 ¡Gana ${finalRank[0].name}!`;

  const rowsHtml = finalRank
    .map(
      (p, i) =>
        `<tr class="${i === 0 ? "champ" : ""}">` +
        `<td>${["🥇", "🥈", "🥉", "4º"][i]}</td>` +
        `<td><span class="dot" style="background:${p.hex}"></span>${p.name}${p === players[0] ? " <small>(tú)</small>" : ""}</td>` +
        `<td>${p.stars} ★${p.bonusStars ? ` <small>(+${p.bonusStars})</small>` : ""}</td>` +
        `<td>${p.cash} 🪙</td>` +
        `<td>${p.miniTotal || 0} pts</td>` +
        `</tr>`,
    )
    .join("");

  const action = await new Promise((resolve) => {
    renderCard(
      headline,
      `<table class="podium-table"><thead><tr><th></th><th>Vecino</th><th>Estrellas</th><th>Monedas</th><th>Arenas</th></tr></thead><tbody>${rowsHtml}</tbody></table>`,
      "final",
      resolve,
      { onRestart, onHome },
    );
  });

  return action;
}
