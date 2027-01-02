import { RingGeometry, MeshBasicMaterial, Mesh } from "three";
import {
  VERSION,
  BUILD_LABEL,
  CHARACTERS,
  ITEMS,
  ITEM_ORDER,
  MINIGAMES,
  MODES,
  DIFFICULTIES,
  REWARDS,
  TILE_TYPES,
} from "./config.js";
import { sfx, isSoundOn, toggleSound } from "./audio.js";
import { createActor } from "./actors.js";
import {
  createParticles,
  createShockwaves,
  consumeShake,
  addShake,
} from "./physics.js";
import {
  V,
  scene,
  camera,
  boardGroup,
  arenaGroup,
  ceremonyGroup,
  renderer,
  initRenderer,
  resize,
  tiles,
  branches,
  starSpots,
  activeStarSpot,
  setActiveStarSpot,
  getNextOptions,
  stepsToTile,
  buildBoard,
  showDiceRoll,
  hideDice,
  launchRocket,
  updateWorld,
} from "./world.js";
import {
  botChooseBranch,
  botShouldBuyItem,
  botShouldUseItem,
} from "./bots.js";
import { createMinigameController } from "./minigames.js";
import { runCeremony } from "./ceremony.js";

const $ = (s) => document.querySelector(s);
const main = $("main");
const nav = $("nav");
const dialog = $("dialog");
const canvas = $("canvas");
const rand = (n) => Math.floor(Math.random() * n);

let players = [];
let allActors = [];
let fx = null;
let miniCtrl = null;
let choice = 0;
let modeIdx = 1; // default Fiesta (3 rounds)
let diffIdx = 1; // default Normal
let modeDef = MODES[modeIdx];
let diffDef = DIFFICULTIES[diffIdx];

let phase = "home";
let round = 1;
let active = null;
let activeMiniId = 0;
let left = 0;
let t = 0;
let lastFrame = 0;
let loopRunning = false;
let waiter = null;
let festivalUntil = 0;
let wide = false;
let focus = new V();
let boardMarker = null;
let fireworkTimer = 0;
let starMovesCount = 0;

// Input state
const keys = {};
let stick = [0, 0];
let queuedDash = false;
let queuedJump = false;

// Read-only debug/inspection hook for automated tests
function syncDebug() {
  window.__FIESTA__ = {
    version: VERSION,
    phase,
    round,
    totalRounds: modeDef.rounds,
    minigame: activeMiniId,
    minigameName: MINIGAMES[activeMiniId]?.name || "",
    starSpot: activeStarSpot,
  };
  updateNav();
}

const ICONS = {
  sound:
    "M2 9h4l6-5v16l-6-5H2zm13-2q6 5 0 10l-1-2q4-3 0-6zm3-4q10 9 0 18l-1-2q8-7 0-14z",
  mute: "M2 9h4l6-5v16l-6-5H2zm13-1 3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z",
  play: "M5 2v20l16-10z",
  pause: "M5 4h5v16H5zm9 0h5v16h-5z",
  book: "M2 4q5-2 9 1v16q-4-3-9-1zm11 1q4-3 9-1v16q-5-2-9 1z",
};
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${ICONS[k]}"/></svg>`;

function btn(text, fn, style = "", parent = main, label) {
  const b = document.createElement("button");
  b.innerHTML = text;
  b.className = style;
  if (label) b.setAttribute("aria-label", label);
  b.onclick = () => {
    sfx.click();
    fn();
  };
  parent.append(b);
  return b;
}

function updateNav() {
  nav.replaceChildren();
  btn(
    icon(isSoundOn() ? "sound" : "mute"),
    () => {
      toggleSound();
      updateNav();
    },
    "",
    nav,
    isSoundOn() ? "Silenciar" : "Activar sonido",
  );
  if (players.length && phase !== "home" && phase !== "setup") {
    btn(icon("pause"), () => showModal(true), "", nav, "Pausa");
  }
}

function showModal(isPause) {
  dialog.innerHTML =
    `<h2>${isPause ? "Pausa" : "Cómo jugar"}</h2>` +
    `<p class="modal-ver">${BUILD_LABEL}</p>` +
    `<p>En el <strong>tablero 3D vivo</strong> compites contra 3 rivales con personalidad propia. Lanza el dado, usa objetos de la tienda y elige caminos en las bifurcaciones para llegar a la <strong>Piñata Estelar ★</strong>.</p>` +
    `<p><strong>Casillas:</strong> + monedas (×2 en ronda final) · ! peligro · ? suerte · ◆ tienda · ⚔ duelo · ✿ verbena · » trampolín.</p>` +
    `<p><strong>5 Minijuegos con física:</strong> muévete con WASD, flechas o palanca táctil. Usa <strong>Espacio / ¡PUM!</strong> para embestir y <strong>Shift / Saltar</strong> para brincar.</p>` +
    `<p>Al final llega la <strong>Ceremonia de Premiación 3D</strong> con Estrellas Extra y podio nocturno con fuegos artificiales.</p>`;
  btn(
    isPause ? "Continuar" : "Entendido",
    () => dialog.close(),
    "gold",
    dialog,
  );
  if (isPause) {
    btn(
      "Salir al inicio",
      () => {
        dialog.close();
        location.reload();
      },
      "",
      dialog,
    );
  }
  dialog.showModal();
}

function sleep(duration) {
  return new Promise((resolve) => {
    waiter = { duration, resolve };
  });
}

function setPanel(title, html = "", cls = "veil") {
  main.className = cls;
  main.innerHTML = `<section><h2>${title}</h2>${html}</section>`;
  return $("section");
}

function renderHome() {
  phase = "home";
  syncDebug();
  canvas.style.visibility = "hidden";
  main.className = "";
  updateNav();
  main.innerHTML =
    `<div class="hero">` +
    `<div class="ver-badge">${BUILD_LABEL}</div>` +
    `<h1><span>Fiesta</span><small>EN EL</small>Patio</h1>` +
    `</div>`;
  btn(icon("play") + " Jugar", renderSetup, "gold", $(".hero"));
  btn(icon("book") + " Cómo jugar", () => showModal(false), "", $(".hero"));
}

function renderSetup() {
  phase = "setup";
  syncDebug();
  modeDef = MODES[modeIdx];
  diffDef = DIFFICULTIES[diffIdx];
  const s = setPanel(
    "Arma tu Verbena",
    `<div class="row chars"></div>` +
      `<p class="char-meta"><strong>${CHARACTERS[choice].name}</strong> · ${CHARACTERS[choice].species} (${CHARACTERS[choice].trait}) — ${CHARACTERS[choice].short}</p>` +
      `<div class="group-label">Modo de juego</div><div id="modes" class="pill-row"></div>` +
      `<div class="group-label">Dificultad de bots</div><div id="diffs" class="pill-row"></div>` +
      `<p id="about"></p>` +
      `<div id="actions" class="actions-row"></div>`,
  );

  CHARACTERS.forEach((ch, i) => {
    const b = btn(
      `<img src="${ch.avatar}" alt=""><span>${ch.name}</span>`,
      () => {
        choice = i;
        renderSetup();
      },
      "",
      $(".chars"),
    );
    b.setAttribute("aria-pressed", String(i === choice));
  });

  MODES.forEach((m, i) => {
    const b = btn(
      m.label,
      () => {
        modeIdx = i;
        renderSetup();
      },
      "",
      $("#modes"),
    );
    b.setAttribute("aria-pressed", String(i === modeIdx));
  });

  DIFFICULTIES.forEach((d, i) => {
    const b = btn(
      d.label,
      () => {
        diffIdx = i;
        renderSetup();
      },
      "",
      $("#diffs"),
    );
    b.setAttribute("aria-pressed", String(i === diffIdx));
  });

  $("#about").textContent = modeDef.rounds
    ? `${modeDef.rounds} ronda${modeDef.rounds > 1 ? "s" : ""} · Estrella cuesta ${modeDef.starCost} 🪙 · ${modeDef.bonusStars} Estrella${modeDef.bonusStars > 1 ? "s" : ""} Extra`
    : "Elige cualquiera de los 5 minijuegos con física 3D";

  if (modeDef.rounds) {
    btn("¡Empezar!", () => startGame(0), "gold", $("#actions"));
  } else {
    const list = document.createElement("div");
    list.className = "arcade-grid";
    s.insertBefore(list, $("#actions"));
    MINIGAMES.forEach((mg, i) => {
      btn(`${mg.icon} ${mg.short}`, () => startGame(i), "gold", list);
    });
  }

  btn("Volver", renderHome, "", $("#actions"));
  s.insertAdjacentHTML(
    "beforeend",
    `<p class="classic-link"><a href="clasico.html">Versión clásica · 1–4 jugadores</a></p>`,
  );
  updateNav();
}

function renderHud() {
  main.className = "";
  main.innerHTML = `<div class="hud"></div><div class="tag"></div><div class="bar"></div>`;
  updateHud();
}

function updateHud() {
  const hud = $(".hud");
  if (!hud) return;
  const isMini = phase === "play";
  const badge = isMini
    ? `<span class="timer-pill">${Math.ceil(left)} s</span>`
    : `<span class="timer-pill">Ronda ${round}/${modeDef.rounds}</span>`;

  hud.innerHTML =
    badge +
    players
      .map((p, i) => {
        const isActive = active === p && phase === "board";
        const itemBadge =
          !isMini && p.item ? ` <em class="item-chip">${ITEMS[p.item].icon}</em>` : "";
        return (
          `<span class="p-chip${isActive ? " is-active" : ""}" style="border-bottom-color:${p.hex}">` +
          `<small>${i === 0 ? "Tú" : "IA"}</small> ` +
          `${p.name} ` +
          (isMini
            ? `<b>${p.score}</b>`
            : `<b>★${p.stars}</b> 🪙${p.cash}${itemBadge}`) +
          `</span>`
        );
      })
      .join("");
}

function say(msg) {
  const tag = $(".tag");
  if (!tag) return;
  tag.textContent = msg;
  tag.style.visibility = msg ? "visible" : "hidden";
}

function ask(title, opts) {
  return new Promise((resolve) => {
    const bar = $(".bar");
    if (!bar) return resolve(0);
    bar.innerHTML = `<span class="bar-title">${title}</span>`;
    opts.forEach((opt, i) => {
      const label = typeof opt === "string" ? opt : opt.label;
      const cls = typeof opt === "string" ? (i === 0 ? "gold" : "") : opt.cls || "";
      btn(
        label,
        () => {
          bar.replaceChildren();
          resolve(i);
        },
        cls,
        bar,
      );
    });
  });
}

function spotOnTile(p) {
  const tile = tiles[p.pos];
  const idx = players.indexOf(p);
  return new V(
    tile.x + ((idx % 2) - 0.5) * 1.15,
    0.29,
    tile.z + (idx < 2 ? 0.68 : -0.68),
  );
}

function updateBoardCrowns() {
  const top = Math.max(...players.map((p) => p.stars * 1000 + p.cash));
  players.forEach((p) => {
    p.crown.visible = top > 10 && p.stars * 1000 + p.cash === top;
  });
}

function relocateStarSpot() {
  const choices = starSpots.filter((s) => s !== activeStarSpot);
  const nextSpot = choices[(starMovesCount++) % choices.length];
  setActiveStarSpot(nextSpot);
}

async function ensure3D() {
  if (renderer) return true;
  setPanel("Preparando el patio 3D…");
  await new Promise((r) => setTimeout(r, 40));
  try {
    initRenderer();
    buildBoard();
    fx = {
      particles: createParticles(scene, 72),
      shockwaves: createShockwaves(scene, 12),
    };
    allActors = CHARACTERS.map((_, i) => createActor(i));
    boardMarker = new Mesh(
      new RingGeometry(0.56, 0.72, 32),
      new MeshBasicMaterial({ color: 0xff2064, transparent: true, opacity: 0.9 }),
    );
    boardMarker.rotation.x = -Math.PI / 2;
    scene.add(boardMarker);
    return true;
  } catch (e) {
    console.error(e);
    setPanel(
      "No se pudo iniciar 3D",
      `Activa WebGL 2 o abre <a href="clasico.html">la versión clásica</a>`,
    );
    return false;
  }
}

async function startGame(initialMini = 0) {
  modeDef = MODES[modeIdx];
  diffDef = DIFFICULTIES[diffIdx];
  const ok = await ensure3D();
  if (!ok) return;

  canvas.style.visibility = "visible";

  // Build players array with chosen character at index 0
  players = CHARACTERS.map((_, i) => {
    const id = (choice + i) % 4;
    const act = allActors[id];
    act.resetPhysics();
    act.root.visible = true;
    return Object.assign(act, {
      pos: 0,
      cash: 10,
      stars: 0,
      bonusStars: 0,
      score: 0,
      miniTotal: 0,
      bonks: 0,
      item: null,
      from: null,
      to: null,
      hopStart: 0,
    });
  });

  miniCtrl = createMinigameController(players, fx, {
    onBanner: (msg) => {
      if (phase === "play") say(msg);
    },
  });

  starMovesCount = 0;
  setActiveStarSpot(starSpots[0]);
  active = players[0];
  round = 1;
  wide = false;
  festivalUntil = 0;
  hideDice();
  updateNav();

  if (!loopRunning) {
    loopRunning = true;
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  // Arcade mode: jump straight into chosen minigame
  if (!modeDef.rounds) {
    await runMinigame(initialMini);
    showArcadeFinish();
    return;
  }

  // Full board party loop
  const miniOffset = rand(MINIGAMES.length);
  for (; round <= modeDef.rounds; round++) {
    phase = "board";
    syncDebug();
    boardGroup.visible = true;
    arenaGroup.visible = false;
    ceremonyGroup.visible = false;
    hideDice();

    players.forEach((p) => {
      p.resetPhysics();
      p.root.visible = true;
      p.ring.visible = false;
      p.root.position.copy(spotOnTile(p));
      p.root.rotation.y = 0;
    });
    updateBoardCrowns();
    focus.copy(spotOnTile(players[0]));
    renderHud();

    const isFinalRound = round === modeDef.rounds && modeDef.rounds > 1;
    if (isFinalRound) {
      say("¡Ronda final! Casillas + pagan ×2");
      await sleep(1.1);
    }

    for (const p of players) {
      active = p;
      updateHud();
      await runBoardTurn(p, isFinalRound);
    }

    const mgId = (miniOffset + round - 1) % MINIGAMES.length;
    await runMinigame(mgId);
  }

  // 3D Award Ceremony!
  await runCeremony({
    players,
    modeDef,
    fx,
    sleep,
    setPhase: (ph) => {
      phase = ph;
      syncDebug();
    },
    renderCard: (title, html, kind, resolve, hooks) => {
      const cls = kind === "final" ? "ceremony-ui final" : "ceremony-ui";
      const sec = setPanel(title, html, cls);
      if (kind === "final" && hooks) {
        const row = document.createElement("div");
        row.className = "actions-row";
        sec.append(row);
        btn("Jugar de nuevo", () => {
          resolve("restart");
          startGame(0);
        }, "gold", row);
        btn("Volver al inicio", () => {
          resolve("home");
          location.reload();
        }, "", row);
      }
    },
    waitForButton: (label, style = "gold") =>
      new Promise((resolve) => {
        const sec = $("section");
        if (sec) btn(label, resolve, style, sec);
        else resolve();
      }),
  });
}

async function useBoardItem(p, human) {
  const key = p.item;
  if (!key) return null;
  const item = ITEMS[key];
  p.item = null;
  updateHud();

  if (key === "turbo") {
    say(`${p.name} usa ${item.icon} Dado Turbo (+4)`);
    fx.particles.emit(p.root.position, 0xffe042, {
      amount: 14,
      speed: 5,
      up: 5,
      size: 0.14,
      life: 0.5,
    });
    sfx.whoosh();
    await sleep(0.55);
    return { bonus: 4, double: false };
  }
  if (key === "double") {
    say(`${p.name} usa ${item.icon} Dado Doble`);
    sfx.boing();
    await sleep(0.5);
    return { bonus: 0, double: true };
  }
  if (key === "magnet") {
    let stolen = 0;
    players.forEach((q) => {
      if (q === p) return;
      const take = Math.min(3, q.cash);
      q.cash -= take;
      stolen += take;
    });
    p.cash += stolen;
    fx.particles.emit(p.root.position, 0xffd226, {
      amount: 18,
      speed: 6,
      up: 6,
      size: 0.16,
      life: 0.6,
    });
    sfx.coin();
    say(`${p.name} activó el Imán: +${stolen} 🪙`);
    updateHud();
    await sleep(1.1);
    return null;
  }
  if (key === "rocket") {
    const rivals = players.filter((q) => q !== p);
    const target = rivals.sort(
      (a, b) => b.stars * 1000 + b.cash - (a.stars * 1000 + a.cash),
    )[0];
    say(`🚀 ${p.name} lanza un Cohete a ${target.name}!`);
    sfx.whoosh();
    await new Promise((resolve) => {
      launchRocket(p.root.position, target.root.position, resolve);
    });
    const steal = Math.min(6, target.cash);
    target.cash -= steal;
    p.cash += steal;
    target.stunUntil = t + 1.4;
    target.mood = -1;
    fx.particles.emit(target.root.position, [0xff3b5c, 0xffd226, 0xffffff], {
      amount: 22,
      speed: 8,
      up: 7,
      size: 0.2,
      life: 0.7,
    });
    fx.shockwaves.spawn(target.root.position, 0xff3b5c, 3.6, 0.35);
    sfx.boom();
    addShake(0.45);
    say(`¡BOOM! ${p.name} tomó ${steal} 🪙 de ${target.name}`);
    updateHud();
    await sleep(1.15);
    target.mood = 0;
    return null;
  }
  return null;
}

async function walkSteps(p, steps) {
  let remaining = steps;
  while (remaining > 0) {
    const opts = getNextOptions(p.pos);
    let dest = opts.outer;

    if (opts.inner !== undefined) {
      const dOut = stepsToTile(opts.outer, activeStarSpot);
      const dIn = stepsToTile(opts.inner, activeStarSpot);
      if (p === players[0]) {
        const pick = await ask(`Quedan ${remaining} pasos`, [
          `Exterior · ★ en ${dOut}`,
          `Atajo interior · ★ en ${dIn}`,
        ]);
        if (pick === 1) dest = opts.inner;
      } else {
        const goIn = botChooseBranch(p, opts.outer, opts.inner, remaining, diffDef);
        if (goIn) dest = opts.inner;
      }
    }

    p.from = spotOnTile(p);
    p.pos = dest;
    p.to = spotOnTile(p);
    p.hopStart = t;
    p.run = 1;
    p.root.rotation.y = Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z);
    sfx.hop(steps - remaining);
    await sleep(0.28);
    p.root.position.copy(p.to);
    p.from = null;
    p.run = 0;
    p.root.rotation.y = 0;
    remaining--;

    // Check active Star Piñata purchase when passing or landing on it
    if (p.pos === activeStarSpot) {
      if (p.cash >= modeDef.starCost) {
        let buy = true;
        if (p === players[0]) {
          const ans = await ask(`¡Piñata Estelar! (${modeDef.starCost} 🪙)`, [
            `Comprar ★ · −${modeDef.starCost} 🪙`,
            "Pasar",
          ]);
          buy = ans === 0;
        }
        if (buy) {
          p.cash -= modeDef.starCost;
          p.stars += 1;
          p.mood = 1;
          fx.particles.emit(p.to, [0xffdf42, 0xff49a0, 0x3ec2ff], {
            amount: 26,
            speed: 7,
            up: 8,
            size: 0.2,
            life: 0.9,
          });
          fx.shockwaves.spawn(p.to, 0xffdf42, 3.8, 0.45);
          sfx.star();
          updateBoardCrowns();
          updateHud();
          say(`¡${p.name} consiguió una Estrella! ★`);
          relocateStarSpot();
          await sleep(1.1);
          p.mood = 0;
        }
      } else {
        say(`Piñata Estelar · Te faltan ${modeDef.starCost - p.cash} 🪙`);
        await sleep(0.7);
      }
    }
  }
}

async function runBoardTurn(p, isFinalRound) {
  const human = p === players[0];
  let rollBonus = 0;
  let rollDouble = false;

  say(
    (human ? "Tu turno" : `${p.name} · IA`) +
      (isFinalRound ? " · ¡×2 en +!" : ""),
  );

  if (human) {
    let action;
    do {
      const options = [
        "Lanzar dado",
        wide ? "Acercar" : "Ver mapa",
      ];
      if (p.item) {
        options.push(`Usar ${ITEMS[p.item].icon} ${ITEMS[p.item].short}`);
      }
      action = await ask(p.name, options);
      if (action === 1) {
        wide = !wide;
        say(wide ? "Mapa del patio" : `Tu turno`);
      } else if (action === 2 && p.item) {
        const res = await useBoardItem(p, true);
        if (res) {
          rollBonus += res.bonus;
          rollDouble = rollDouble || res.double;
        }
      }
    } while (action === 1 || action === 2);
  } else {
    await sleep(0.48);
    if (botShouldUseItem(p, players, diffDef)) {
      const res = await useBoardItem(p, false);
      if (res) {
        rollBonus += res.bonus;
        rollDouble = rollDouble || res.double;
      }
    }
  }

  wide = false;

  // Roll 3D dice
  const d1 = rand(6) + 1;
  const d2 = rollDouble ? rand(6) + 1 : 0;
  const total = d1 + d2 + rollBonus;
  showDiceRoll(p.root.position, d1, 0.55);
  sfx.diceTick();
  await sleep(0.28);
  sfx.diceTick();
  await sleep(0.32);
  sfx.diceLand();
  say(
    `${p.name} · 🎲 ${rollDouble ? `${d1}+${d2}` : d1}${rollBonus ? ` +${rollBonus}` : ""} = ${total}`,
  );
  await sleep(0.45);
  hideDice();

  await walkSteps(p, total);

  // Tile event resolution
  const k = tiles[p.pos].k;
  let delta = 0;
  let msg = TILE_TYPES[k].name;

  if (k === 0) {
    delta = isFinalRound ? 6 : 3;
    msg = isFinalRound ? "Monedas ×2" : "Monedas";
  } else if (k === 1) {
    delta = -4;
    msg = "¡Trampa!";
  } else if (k === 2) {
    const pick = rand(3);
    if (pick === 0) {
      delta = 5 + rand(4);
      msg = "¡Cofre de suerte!";
    } else if (pick === 1) {
      const gift = ITEM_ORDER[rand(ITEM_ORDER.length)];
      if (!p.item) {
        p.item = gift;
        msg = `¡Regalo! ${ITEMS[gift].icon} ${ITEMS[gift].short}`;
      } else {
        delta = 4;
        msg = "¡Premio de suerte!";
      }
    } else {
      delta = 3;
      msg = "Brisa de fortuna";
    }
  } else if (k === 3) {
    // Item shop
    const offered = ITEM_ORDER.slice(0, 3);
    if (p.item) {
      msg = "Ya llevas un objeto";
    } else if (human) {
      const opts = offered.map((id) => ({
        label: `${ITEMS[id].icon} ${ITEMS[id].short} · ${ITEMS[id].cost} 🪙`,
        cls: p.cash >= ITEMS[id].cost ? "gold" : "",
      }));
      opts.push({ label: "Pasar", cls: "" });
      const ans = await ask("Tienda del Patio", opts);
      if (ans < offered.length) {
        const chosen = ITEMS[offered[ans]];
        if (p.cash >= chosen.cost) {
          p.item = chosen.id;
          delta = -chosen.cost;
          msg = `Compraste ${chosen.icon} ${chosen.short}`;
        } else {
          msg = "No te alcanzan monedas";
        }
      } else {
        msg = "Tienda visitada";
      }
    } else {
      const buyId = botShouldBuyItem(p, offered, modeDef.starCost, diffDef);
      if (buyId) {
        p.item = buyId;
        delta = -ITEMS[buyId].cost;
        msg = `Compró ${ITEMS[buyId].icon} ${ITEMS[buyId].short}`;
      } else {
        msg = "Ahorra monedas";
      }
    }
  } else if (k === 4) {
    const rival = players.filter((q) => q !== p)[rand(3)];
    const a = rand(6) + 1;
    const b = rand(6) + 1;
    delta = a > b ? Math.min(4, rival.cash) : a < b ? -Math.min(4, p.cash) : 0;
    rival.cash -= delta;
    msg = `Duelo: ${p.name} ${a}–${b} ${rival.name}`;
  } else if (k === 5) {
    festivalUntil = t + 2.5;
    players.forEach((q) => (q.cash += 3));
    fx.particles.emit(p.root.position, [0xff49a0, 0xffe042, 0x3ec2ff], {
      amount: 24,
      speed: 7,
      up: 8,
      size: 0.18,
      life: 0.85,
    });
    sfx.star();
    msg = "¡Verbena! Todos +3 🪙";
  } else if (k === 6) {
    // Inactive star pedestal gives bonus coins
    delta = p.pos === activeStarSpot ? 0 : 2;
    msg = "Pedestal estelar";
  } else if (k === 7) {
    say("¡Trampolín! +3 pasos");
    sfx.boing();
    await sleep(0.35);
    await walkSteps(p, 3);
    msg = "¡Gran salto!";
  }

  delta = Math.max(-p.cash, delta);
  p.cash += delta;
  p.mood = delta < 0 ? -1 : delta > 0 ? 1 : 0;
  if (delta > 0) {
    fx.particles.emit(p.root.position, 0xffd226, {
      amount: 10,
      speed: 4,
      up: 5,
      size: 0.13,
      life: 0.45,
    });
    sfx.coin();
  } else if (delta < 0 && k !== 3) {
    sfx.sad();
  }

  updateBoardCrowns();
  updateHud();
  say(`${msg}${delta ? ` ${delta > 0 ? "+" : ""}${delta} 🪙` : ""}`);
  await sleep(0.95);
  p.mood = 0;
}

async function runMinigame(id) {
  activeMiniId = id;
  phase = "intro";
  syncDebug();
  boardGroup.visible = false;
  arenaGroup.visible = true;
  ceremonyGroup.visible = false;
  festivalUntil = 0;
  hideDice();

  const def = MINIGAMES[id];
  left = def.duration;
  miniCtrl.setup(id);

  const sec = setPanel(
    `${def.icon} ${def.name}`,
    `<p>${def.summary}</p>` +
      `<p class="mini-goal">${def.goal}</p>` +
      `<p class="controls-hint">${def.duration} s · WASD / Flechas / Palanca · <strong>Espacio / ¡PUM!</strong> embestir · <strong>Shift / Saltar</strong> brincar</p>`,
  );
  await new Promise((resolve) => btn("¡Vamos!", resolve, "gold", sec));

  phase = "play";
  syncDebug();
  stick = [0, 0];
  queuedDash = false;
  queuedJump = false;

  renderHud();
  $(".bar")?.remove();
  say(def.name);

  // Touch joystick (left)
  main.insertAdjacentHTML(
    "beforeend",
    `<div class="stick" aria-label="Palanca de movimiento"><i></i></div>`,
  );
  const joy = $(".stick");
  const knob = joy.firstChild;
  const updateStick = (e) => {
    const r = joy.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    const max = Math.max(24, r.width * 0.3);
    const len = Math.max(max, Math.hypot(x, y));
    stick = [x / len, y / len];
    knob.style.transform = `translate(${stick[0] * max}px,${stick[1] * max}px)`;
  };
  joy.onpointerdown = (e) => {
    joy.setPointerCapture(e.pointerId);
    updateStick(e);
  };
  joy.onpointermove = (e) => {
    if (joy.hasPointerCapture(e.pointerId)) updateStick(e);
  };
  const resetStick = () => {
    stick = [0, 0];
    knob.style.transform = "";
  };
  joy.onpointerup = resetStick;
  joy.onpointercancel = resetStick;
  joy.onlostpointercapture = resetStick;

  // Action buttons (right): ¡PUM! & Saltar
  const actionWrap = document.createElement("div");
  actionWrap.className = "touch-actions";
  main.append(actionWrap);
  const jumpBtn = btn(
    "Saltar",
    () => {
      queuedJump = true;
    },
    "jump",
    actionWrap,
  );
  const dashBtn = btn(
    "¡PUM!",
    () => {
      queuedDash = true;
    },
    "dash",
    actionWrap,
  );
  jumpBtn.onpointerdown = (e) => {
    e.preventDefault();
    queuedJump = true;
  };
  dashBtn.onpointerdown = (e) => {
    e.preventDefault();
    queuedDash = true;
  };

  sfx.countdown(true);

  await new Promise((resolve) => {
    waiter = { isMini: true, resolve };
  });

  // Minigame finished
  phase = "result";
  syncDebug();
  stick = [0, 0];

  const ranking = [...players].sort((a, b) => b.score - a.score);
  ranking.forEach((p) => {
    const rankIdx = ranking.findIndex((q) => q.score === p.score);
    p.reward = modeDef.rounds ? REWARDS[rankIdx] : 0;
    p.cash += p.reward;
    p.miniTotal = (p.miniTotal || 0) + p.score;
    p.run = 0;
    p.root.rotation.y = 0;
    p.mood = p.score === ranking[0].score ? 1 : -1;
  });
  fx.particles.emit(ranking[0].root.position, [0xffdf42, 0xff49a0, 0x3ec2ff], {
    amount: 24,
    speed: 7,
    up: 8,
    size: 0.2,
    life: 0.85,
  });
  sfx.fanfare();

  if (modeDef.rounds) {
    const rows = ranking
      .map(
        (p, i) =>
          `<tr><td>${["🥇", "🥈", "🥉", "4º"][i]}</td>` +
          `<td><span class="dot" style="background:${p.hex}"></span>${p.name}${p === players[0] ? " (tú)" : ""}</td>` +
          `<td><strong>${p.score} pts</strong> · +${p.reward} 🪙</td></tr>`,
      )
      .join("");
    const resSec = setPanel(
      "Fin del reto",
      `<table>${rows}</table>`,
    );
    await new Promise((resolve) => btn("Continuar", resolve, "gold", resSec));
  }
}

function showArcadeFinish() {
  phase = "end";
  syncDebug();
  const ranking = [...players].sort((a, b) => b.score - a.score);
  const rows = ranking
    .map(
      (p, i) =>
        `<tr><td>${["🥇", "🥈", "🥉", "4º"][i]}</td>` +
        `<td><span class="dot" style="background:${p.hex}"></span>${p.name}${p === players[0] ? " (tú)" : ""}</td>` +
        `<td><strong>${p.score} pts</strong></td></tr>`,
    )
    .join("");
  const sec = setPanel(
    ranking[0] === players[0] ? "¡Ganaste el reto!" : `¡Gana ${ranking[0].name}!`,
    `<table>${rows}</table>`,
  );
  const row = document.createElement("div");
  row.className = "actions-row";
  sec.append(row);
  btn("Repetir reto", () => startGame(activeMiniId), "gold", row);
  btn("Elegir otro", renderSetup, "", row);
}

// ============================================================
// MAIN RENDER & SIMULATION LOOP
// ============================================================
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (dialog.open || document.hidden) return;
  t += dt;

  // Run minigame physics with fixed-ish substepping
  if (phase === "play" && miniCtrl) {
    const humanInput = {
      x:
        stick[0] +
        (keys.KeyD || keys.ArrowRight ? 1 : 0) -
        (keys.KeyA || keys.ArrowLeft ? 1 : 0),
      z:
        stick[1] +
        (keys.KeyS || keys.ArrowDown ? 1 : 0) -
        (keys.KeyW || keys.ArrowUp ? 1 : 0),
      dash: queuedDash,
      jump: queuedJump,
    };
    queuedDash = false;
    queuedJump = false;

    const steps = Math.max(1, Math.ceil(dt / 0.025));
    let res = null;
    for (let j = 0; j < steps; j++) {
      res = miniCtrl.update(
        dt / steps,
        t - dt + ((j + 1) * dt) / steps,
        j === 0 ? humanInput : { x: humanInput.x, z: humanInput.z, dash: false, jump: false },
        diffDef,
      );
    }
    if (res) {
      left = res.left;
      if (res.scoreChanged) updateHud();
      const dashBtn = $(".dash");
      if (dashBtn && players[0]) {
        const rem = players[0].boostCool - t;
        dashBtn.disabled = rem > 0;
        dashBtn.textContent = rem > 0 ? `${Math.ceil(rem)} s` : "¡PUM!";
      }
      if (res.done && waiter?.isMini) {
        const doneFn = waiter.resolve;
        waiter = null;
        doneFn();
      }
    }
  } else if (phase === "board") {
    for (const p of players) {
      let jump = 0;
      if (p.from) {
        const f = Math.min(1, (t - p.hopStart) / 0.28);
        p.root.position.lerpVectors(p.from, p.to, f);
        jump = Math.sin(f * Math.PI) * 0.9;
      }
      p.pose(t, dt, jump);
    }
  } else if (phase === "ceremony") {
    for (const p of players) {
      p.pose(t, dt);
    }
    fireworkTimer -= dt;
    if (fireworkTimer <= 0) {
      fireworkTimer = 1.45;
      fx.particles.emit(
        { x: (Math.random() - 0.5) * 9, y: 5.5 + Math.random() * 2, z: -2.2 },
        [0xffe042, 0xff49a0, 0x3ec2ff, 0x5be86b],
        { amount: 22, speed: 7, up: 4.5, size: 0.18, life: 0.95, grav: 7 },
      );
    }
  }

  // Board marker under active turn player
  if (boardMarker) {
    boardMarker.visible = phase === "board" && !wide && !!active;
    if (boardMarker.visible) {
      boardMarker.position.set(
        active.root.position.x,
        active.root.position.y + 0.05,
        active.root.position.z,
      );
      boardMarker.scale.setScalar(1 + Math.sin(t * 5.5) * 0.08);
    }
  }

  // Update world animations, particles & shockwaves
  updateWorld(t, dt, round, modeDef.rounds || 1, festivalUntil);
  fx?.particles.update(dt);
  fx?.shockwaves.update(dt);

  // Camera control with micro-shake
  const shake = consumeShake(dt);
  if (phase === "board") {
    const target = wide
      ? new V(0, 0, 0)
      : active
        ? active.root.position.clone().add(new V(0, 0.9, 0))
        : new V();
    focus.lerp(target, 1 - Math.exp(-dt * 5.5));
    const aspectPad = Math.min(camera.aspect, 1);
    const d = (wide ? 62 : 14.5) / Math.max(0.45, aspectPad);
    camera.position.set(
      focus.x + (wide ? 0 : Math.sin(t * 0.35) * 1.4) + shake.x,
      focus.y + d * (wide ? 0.84 : 0.56) + shake.y,
      focus.z + d * (wide ? 0.62 : 0.88) + shake.z,
    );
    camera.lookAt(focus);
  } else if (phase === "ceremony") {
    const aspectPad = Math.min(camera.aspect, 1);
    const dist = 12.5 / Math.max(0.55, aspectPad);
    camera.position.set(
      Math.sin(t * 0.35) * 1.8 + shake.x,
      3.8 + shake.y,
      dist + shake.z,
    );
    camera.lookAt(0.4, 2.2, 0.2);
  } else {
    const aspectPad = Math.min(camera.aspect, 1);
    const d = 22.0 / Math.max(0.52, aspectPad);
    camera.position.set(shake.x, d * 0.56 + shake.y, d * 0.78 + shake.z);
    camera.lookAt(0, 0.3, 0);
  }

  // Adaptive pixel ratio fallback for slow software WebGL
  if (dt > 0.085 && renderer.getPixelRatio() > 0.7 && t > 1.5 && t < 8) {
    renderer.setPixelRatio(Math.max(0.65, renderer.getPixelRatio() * 0.88));
  }

  renderer.render(scene, camera);

  if (waiter && !waiter.isMini) {
    waiter.duration -= dt;
    if (waiter.duration <= 0) {
      const done = waiter.resolve;
      waiter = null;
      done();
    }
  }
}

window.onkeydown = (e) => {
  if (dialog.open) return;
  keys[e.code] = 1;
  if (phase === "play") {
    if (e.code === "Space") {
      e.preventDefault();
      queuedDash = true;
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyE") {
      e.preventDefault();
      queuedJump = true;
    }
  }
  if (e.code === "Escape" && players.length && phase !== "home" && phase !== "setup") {
    showModal(true);
  }
};
window.onkeyup = (e) => {
  keys[e.code] = 0;
};
window.onblur = () => {
  for (const k in keys) keys[k] = 0;
  stick = [0, 0];
};
window.onresize = resize;

renderHome();
