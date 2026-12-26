import { RingGeometry, MeshBasicMaterial, Mesh } from "three";
import {
  scene,
  camera,
  board,
  arena,
  sun,
  renderer,
  init,
  resize,
  actor,
  mesh,
  pad,
  V,
  names,
  colors,
  tiles,
  types,
  bridges,
  garden,
  prizes,
} from "./world";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  nav = $("nav"),
  dialog = $("dialog"),
  canvas = $("canvas"),
  random = (n) => Math.floor(Math.random() * n),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let players = [],
  actors = [],
  sounds = true,
  audio,
  mode = 3,
  choice = 0,
  round,
  active,
  phase = "home",
  t = 0,
  frame,
  waiter,
  focus = new V(),
  wide = false,
  kind = 0,
  left = 0,
  items = [],
  bits = [],
  keys = {},
  stick = [0, 0],
  marker,
  festival = 0;
function beep(hz = 640) {
  if (!sounds || !window.AudioContext) return;
  audio ??= new AudioContext();
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(hz * 1.6, audio.currentTime + 0.1);
  o.connect(g).connect(audio.destination);
  g.gain.value = 0.055;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.15);
  o.start();
  o.stop(audio.currentTime + 0.16);
}
const path = {
  sound:
    "M2 9h4l6-5v16l-6-5H2zm13-2q6 5 0 10l-1-2q4-3 0-6zm3-4q10 9 0 18l-1-2q8-7 0-14z",
  mute: "M2 9h4l6-5v16l-6-5H2zm13-1 3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z",
  play: "M5 2v20l16-10z",
  pause: "M5 4h5v16H5zm9 0h5v16h-5z",
  book: "M2 4q5-2 9 1v16q-4-3-9-1zm11 1q4-3 9-1v16q-5-2-9 1z",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  path[k] +
  '"/></svg>';
function button(text, fn, style = "", parent = main, label) {
  let b = document.createElement("button");
  b.innerHTML = text;
  b.className = style;
  if (label) b.setAttribute("aria-label", label);
  b.onclick = () => {
    beep();
    fn();
  };
  parent.append(b);
  return b;
}
function menu() {
  nav.replaceChildren();
  button(
    icon(sounds ? "sound" : "mute"),
    () => {
      sounds = !sounds;
      menu();
    },
    "",
    nav,
    sounds ? "Silenciar" : "Activar sonido",
  );
  if (players.length)
    button(icon("pause"), () => rules(true), "", nav, "Pausa");
}
function rules(pause) {
  dialog.innerHTML =
    "<h2>" +
    (pause ? "Pausa" : "Cómo jugar") +
    "</h2><p>Juegas contra tres rivales. Lanza el dado y elige camino cuando se divida la ruta. Al pasar por ★ compras una estrella si tienes 10 monedas. Gana quien reúna más estrellas. Las monedas desempatan.</p><p>+ suma 3 · ! resta 4 · ? da suerte · ◆ vende botas para avanzar 3 pasos extra · ⚔ disputa 4 monedas · ✿ reparte monedas · » avanza 3.</p><p>Cada ronda termina en una arena. Muévete con WASD, flechas o palanca táctil. Usa espacio o Impulso para acelerar. Premios de 10, 7, 4 y 2 monedas.</p>";
  button(
    pause ? "Continuar" : "Entendido",
    () => dialog.close(),
    "gold",
    dialog,
  );
  if (pause) button("Salir al inicio", () => location.reload(), "", dialog);
  dialog.showModal();
}
function home() {
  menu();
  main.innerHTML =
    '<div class="hero"><h1><span>Fiesta</span><small>EN EL</small>Patio</h1></div>';
  button(icon("play") + " Jugar", setup, "gold", $(".hero"));
  button(icon("book") + " Cómo jugar", () => rules(false), "", $(".hero"));
}
function panel(title, html = "") {
  main.className = "veil";
  main.innerHTML = "<section><h2>" + title + "</h2>" + html + "</section>";
  return $("section");
}
function setup() {
  let s = panel(
    "Elige personaje",
    '<div class="row"></div><p>1 jugador + 3 rivales IA</p><div id=modes></div><p id=about></p>',
  );
  function select(parent, list, index, set) {
    list.forEach((v, i) => {
      let b = button(
        v,
        () => {
          set(i);
          setup();
        },
        "",
        parent,
      );
      b.setAttribute("aria-pressed", i === index);
    });
  }
  select(
    $(".row"),
    names.map((n, i) => '<img src="avatar' + i + '.webp" alt="">' + n),
    choice,
    (i) => (choice = i),
  );
  select(
    $("#modes"),
    ["Exprés", "Fiesta", "Maratón", "Arcade"],
    [1, 3, 8, 0].indexOf(mode),
    (i) => (mode = [1, 3, 8, 0][i]),
  );
  $("#about").textContent = mode
    ? mode + " ronda" + (mode > 1 ? "s" : "") + " · Tablero y minijuegos"
    : "Elige una arena para practicar";
  if (mode) button("¡Empezar!", start, "gold", s);
  else games.forEach(([n], i) => button(n, () => start(i), "gold", s));
  button(
    "Volver",
    () => {
      main.className = "";
      home();
    },
    "",
    s,
  );
  s.insertAdjacentHTML(
    "beforeend",
    '<p><a href="clasico.html">Versión clásica · 1–4 jugadores</a></p>',
  );
}
const sleep = (duration) =>
  new Promise((resolve) => (waiter = { duration, resolve }));
function ask(title, opts) {
  return new Promise((resolve) => {
    let bar = $(".bar");
    bar.innerHTML = "<span>" + title + "</span>";
    opts.forEach((o, i) =>
      button(
        o,
        () => {
          bar.replaceChildren();
          resolve(i);
        },
        i ? "" : "gold",
        bar,
      ),
    );
  });
}
function hud() {
  main.className = "";
  main.innerHTML =
    "<div class=hud></div><div class=tag></div><div class=bar></div>";
  scores();
}
function scores() {
  $(".hud").innerHTML =
    "<span>" +
    (phase === "play" ? Math.ceil(left) + " s" : round + " / " + mode) +
    "</span>" +
    players
      .map(
        (p, i) =>
          '<span style="border-bottom:4px solid #' +
          colors[p.id].toString(16).padStart(6, "0") +
          '">' +
          (i ? "" : "Tú · ") +
          p.name +
          " " +
          (phase === "play" ? p.score : "★" + p.stars + " 🪙" + p.cash) +
          "</span>",
      )
      .join("");
}
function say(msg) {
  $(".tag").textContent = msg;
}
function spot(p) {
  let a = tiles[p.pos],
    i = players.indexOf(p);
  return new V(
    a.x + ((i % 2) - 0.5) * 1.32,
    0.31,
    a.z + (i < 2 ? 0.74 : -0.74),
  );
}
function burst(p) {
  for (let m of bits) {
    m.visible = true;
    m.position.copy(p);
    m.v = new V(
      Math.random() * 6 - 3,
      3 + Math.random() * 5,
      Math.random() * 6 - 3,
    );
  }
  beep(870);
}
async function start(game = 0) {
  panel("Preparando el patio…");
  await new Promise((r) => setTimeout(r, 60));
  try {
    init();
    garden();
  } catch (e) {
    console.error(e);
    panel(
      "No se pudo iniciar 3D",
      'Activa WebGL 2 o abre <a href="clasico.html">la versión clásica</a>',
    );
    return;
  }
  canvas.style.visibility = "visible";
  actors = names.map((_, i) => actor(i));
  players = actors.map((_, i) => {
    let id = (choice + i) % 4;
    return {
      ...actors[id],
      id,
      name: names[id],
      pos: 0,
      cash: 10,
      stars: 0,
      score: 0,
    };
  });
  marker = new Mesh(
    new RingGeometry(0.51, 0.63, 32),
    new MeshBasicMaterial({ color: 0xff2064 }),
  );
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);
  for (let i = 0; i < 28; i++)
    bits.push(mesh(scene, colors[i % 4], 0, -10, 0, 0.067));
  for (let i = 0; i < 12; i++)
    items.push(mesh(scene, 0xffb400, 0, 0, 0, 0.36, 0.36, 0.12));
  menu();
  active = players[0];
  round = 1;
  frame = performance.now();
  requestAnimationFrame(loop);
  if (!mode) {
    await mini(game);
    finish();
    return;
  }
  for (; round <= mode; round++) {
    scene.background.set(0x68ceff);
    phase = "board";
    arena.visible = false;
    board.visible = true;
    items.forEach((m) => (m.visible = false));
    players.forEach((p) => {
      p.root.position.copy(spot(p));
      p.root.rotation.y = 0;
      p.mood = 0;
      p.run = 0;
      p.boost = 0;
    });
    focus.copy(spot(players[0]));
    hud();
    for (let p of players) {
      active = p;
      await turn(p);
    }
    await mini((game + round - 1) % 3);
  }
  finish();
}
function next(pos) {
  if (pos < 48) return (pos + 1) % 48;
  let j = pos - 48;
  return j % 6 === 5 ? (bridges[Math.floor(j / 6)] + 10) % 48 : pos + 1;
}
async function walk(p, n) {
  while (n-- > 0) {
    let fork = bridges.indexOf(p.pos),
      dest = next(p.pos);
    if (fork >= 0) {
      let inner =
        p !== players[0]
          ? random(2)
          : await ask("Quedan " + (n + 1) + " pasos", [
              "Exterior · ★ en 5",
              "Interior · ★ en 4",
            ]);
      if (inner) dest = 48 + fork * 6;
    }
    p.from = spot(p);
    p.pos = dest;
    p.to = spot(p);
    p.start = t;
    p.run = 1;
    p.root.rotation.y = Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z);
    beep(300 + n * 28);
    await sleep(0.29);
    p.root.position.copy(p.to);
    p.from = null;
    p.run = 0;
    p.root.rotation.y = 0;
    if (tiles[dest].k === 6) {
      if (p.cash >= 10) {
        p.cash -= 10;
        p.stars++;
        scores();
        burst(p.to);
        say(p.name + " · ¡Estrella! −10 🪙");
        await sleep(0.8);
      } else {
        say("Estrella · Faltan " + (10 - p.cash) + " monedas");
        await sleep(0.55);
      }
    }
  }
}
async function turn(p) {
  let human = p === players[0],
    name = human ? "Tu turno" : p.name + " · IA";
  say(name + (round % 2 ? "" : " · Noche ×2 en +"));
  scores();
  $(".tag").style.visibility = "visible";
  if (human) {
    let action;
    do {
      action = await ask(p.name, [
        "Lanzar dado",
        wide ? "Acercar" : "Ver mapa",
        ...(p.boot ? ["Usar botas"] : []),
      ]);
      if (action === 1) {
        wide = !wide;
        $(".tag").style.visibility = wide ? "hidden" : "visible";
      }
    } while (action === 1);
    p.use = action === 2;
  } else {
    p.use = p.boot;
    await sleep(0.62);
  }
  wide = false;
  $(".tag").style.visibility = "visible";
  let n = random(6) + 1;
  if (p.use) {
    p.boot = false;
    p.mood = 1;
    burst(p.root.position);
    say("¡Botas! +3");
    n += 3;
    await sleep(0.55);
    p.mood = 0;
  }
  say(name + " · 🎲 " + n);
  await sleep(0.58);
  await walk(p, n);
  let k = tiles[p.pos].k,
    msg = types[k],
    delta = [round % 2 ? 3 : 6, -4, random(6) + 4, 0, 0, 0, 0, 0][k];
  if (k === 3 && !p.boot && p.cash >= 4) {
    if (
      !human ||
      !(await ask("Tienda · Botas +3", ["Comprar · 4 🪙", "Pasar"]))
    ) {
      p.boot = true;
      delta = -4;
      msg = "Botas equipadas";
    }
  } else if (k === 3) msg = p.boot ? "Ya tienes botas" : "Necesitas 4 🪙";
  if (k === 4) {
    let q = players.filter((a) => a !== p)[random(3)],
      a = random(6) + 1,
      b = random(6) + 1;
    delta = a > b ? Math.min(4, q.cash) : a < b ? -Math.min(4, p.cash) : 0;
    q.cash -= delta;
    msg = "Duelo · " + p.name + " " + a + " – " + b + " " + q.name;
  }
  if (k === 5) {
    festival = t + 2;
    players.forEach((a) => (a.cash += 3));
    msg = "¡Lluvia de luz! Todos +3";
  }
  if (k === 7) {
    await walk(p, 3);
    msg = "Atajo +3 pasos";
  }
  delta = Math.max(-p.cash, delta);
  p.cash += delta;
  p.mood = delta < 0 ? -1 : 1;
  if (delta >= 0) burst(p.root.position);
  else beep(120);
  say(msg + (delta ? " " + (delta > 0 ? "+" : "") + delta + " 🪙" : ""));
  scores();
  await sleep(1.08);
  p.mood = 0;
}
const games = [
  [
    "Fiebre dorada",
    "Recoge discos dorados antes que los demás. Cada disco vale un punto.",
  ],
  [
    "Lluvia de fuego",
    "Esquiva los meteoritos rojos. Cada segundo suma un punto y cada golpe resta tres.",
  ],
  [
    "Corona viajera",
    "Quédate dentro del círculo verde para sumar puntos. Cambia de lugar cada cuatro segundos. Usa el impulso para empujar a tus rivales.",
  ],
];
function scatter(m) {
  let a = Math.random() * 6.28,
    r = Math.sqrt(Math.random()) * 6.6;
  m.position.set(Math.sin(a) * r, 0.59, Math.cos(a) * r);
}
function results(title, list, final = false) {
  let s = panel(
    title,
    "<table>" +
      list
        .map(
          (p, i) =>
            "<tr><td>" +
            (i + 1) +
            "º</td><td>" +
            p.name +
            (p === players[0] ? " (tú)" : "") +
            "</td><td>" +
            (final && mode
              ? p.stars + " ★ · " + p.cash + " 🪙"
              : p.score + " pts" + (mode ? " · +" + p.reward + " 🪙" : "")) +
            "</td></tr>",
        )
        .join("") +
      "</table>",
  );
  return new Promise((resolve) =>
    button(
      final ? "Volver al inicio" : "Continuar",
      final ? () => location.reload() : resolve,
      "gold",
      s,
    ),
  );
}
function finish() {
  let val = (p) => (mode ? p.stars * 1000 + p.cash : p.score),
    list = [...players].sort((a, b) => val(b) - val(a)),
    wins = list.filter((p) => val(p) === val(list[0]));
  phase = "end";
  burst(list[0].root.position);
  results(
    wins.length > 1
      ? "¡Empate!"
      : list[0] === players[0]
        ? "¡Ganaste!"
        : "¡Gana " + list[0].name + "!",
    list,
    true,
  );
}
let zone;
async function mini(id) {
  kind = id;
  active = players[0];
  phase = "intro";
  board.visible = false;
  arena.visible = true;
  left = 20;
  festival = 0;
  players.forEach((p, i) => {
    p.root.position.set(((i % 2) - 0.5) * 6, 0.04, i < 2 ? 3 : -3);
    p.score = p.run = p.mood = p.cool = p.boost = p.hit = 0;
    p.target = null;
    p.root.rotation.y = 0;
  });
  zone ??= pad(arena, 0x22e092, 0, 0.04, 0, 2, 0.06);
  zone.visible = id === 2;
  zone.position.set(0, 0.04, 0);
  items.forEach((m, i) => {
    m.visible = id === 0 || (id === 1 && i < 7);
    if (!m.own) {
      m.material = m.material.clone();
      m.own = true;
    }
    m.material.color.set(id ? 0xff243c : 0xffbd00);
    m.scale.setScalar(id ? 0.54 : 0.37);
    m.scale.z = id ? 0.54 : 0.11;
    scatter(m);
    m.vel = new V(Math.cos(i * 2), 0, Math.sin(i * 2)).multiplyScalar(
      3 + i * 0.55,
    );
  });
  scene.background.set([0x7fcfff, 0xfa8470, 0x6873ec][id]);
  let s = panel(
    games[id][0],
    "<p>" +
      games[id][1] +
      "</p><p>20 segundos · WASD, flechas o palanca táctil<br>Espacio o Impulso para acelerar</p>",
  );
  await new Promise((resolve) => button("¡Vamos!", resolve, "gold", s));
  phase = "play";
  hud();
  $(".bar").remove();
  say(games[id][0]);
  main.insertAdjacentHTML("beforeend", "<div class=stick><i></i></div>");
  let joy = $(".stick");
  joy.onpointermove = (e) => {
    if (!joy.hasPointerCapture(e.pointerId)) return;
    let a = joy.getBoundingClientRect(),
      x = e.clientX - a.left - a.width / 2,
      y = e.clientY - a.top - a.height / 2,
      l = Math.max(28, Math.hypot(x, y));
    stick = [x / l, y / l];
    joy.firstChild.style.transform =
      "translate(" + stick[0] * 28 + "px," + stick[1] * 28 + "px)";
  };
  joy.onpointerdown = (e) => {
    joy.setPointerCapture(e.pointerId);
    joy.onpointermove(e);
  };
  joy.onlostpointercapture = () => {
    stick = [0, 0];
    joy.firstChild.style.transform = "";
  };
  button("Impulso", () => boost(active), "dash");
  await sleep(20);
  phase = "result";
  stick = [0, 0];
  let list = [...players].sort((a, b) => b.score - a.score);
  list.forEach((p) => {
    p.reward = [10, 7, 4, 2][list.findIndex((q) => q.score === p.score)];
    p.cash += p.reward;
    p.run = 0;
    p.root.rotation.y = 0;
    p.mood = p.score === list[0].score ? 1 : -1;
  });
  burst(list[0].root.position);
  if (mode) await results("Fin del reto", list);
}
function boost(p) {
  if (p.cool <= t) {
    p.boost = t + 0.32;
    p.cool = t + 2;
    if (p === active) beep(480);
  }
}
function play(dt) {
  let before = Math.ceil(left);
  left = Math.max(0, left - dt);
  let tick = before !== Math.ceil(left);
  if (tick && before <= 4) beep();
  if (kind === 2 && tick && before % 4 === 1 && left > 0) {
    scatter(zone);
    zone.position.y = 0.04;
    burst(zone.position);
  }
  if (kind === 1)
    for (let m of items.filter((m) => m.visible)) {
      m.position.addScaledVector(m.vel, dt);
      let normal = m.position.clone();
      normal.y = 0;
      if (normal.length() > 7 && normal.dot(m.vel) > 0)
        m.vel.reflect(normal.normalize());
    }
  let changed = tick;
  players.forEach((p, i) => {
    let v = p.root.position,
      x =
        stick[0] +
        (keys.KeyD || keys.ArrowRight || 0) -
        (keys.KeyA || keys.ArrowLeft || 0),
      z =
        stick[1] +
        (keys.KeyS || keys.ArrowDown || 0) -
        (keys.KeyW || keys.ArrowUp || 0);
    if (i) {
      if (!p.target || p.think < t) {
        p.think = t + 0.22 + Math.random() * 0.27;
        if (kind === 0)
          p.target = items
            .map((m) => m.position)
            .sort((a, b) => dist(v, a) - dist(v, b))[0]
            .clone();
        if (kind === 1) {
          p.target = v.clone().multiplyScalar(0.78);
          for (let m of items)
            if (m.visible && dist(m.position, v) < 2.8)
              p.target.add(v.clone().sub(m.position).multiplyScalar(1.25));
        }
        if (kind === 2)
          p.target = zone.position
            .clone()
            .add(
              new V(Math.sin(i * 2 + t) * 1.5, 0, Math.cos(i * 2 + t) * 1.5),
            );
        if (Math.random() < 0.08) boost(p);
      }
      x = p.target.x - v.x;
      z = p.target.z - v.z;
    }
    let len = Math.hypot(x, z),
      speed =
        ((p.boost > t ? 12 : i ? 3.2 + i * 0.35 : 5.6) * dt) / Math.max(1, len);
    p.run = Math.min(1, len * 2);
    v.x += speed * x;
    v.z += speed * z;
    if (len > 0.1) p.root.rotation.y = Math.atan2(x, z);
    let r = Math.hypot(v.x, v.z);
    if (r > 7) {
      v.x *= 7 / r;
      v.z *= 7 / r;
    }
    if (kind === 2) {
      for (let q of players)
        if (q !== p && dist(v, q.root.position) < 1.05) {
          let away = v.clone().sub(q.root.position).normalize();
          v.addScaledVector(away, dt * (q.boost > t ? 14 : 2));
        }
      if (tick && dist(zone.position, v) < 2) p.score++;
    }
    if (kind === 1 && tick) p.score++;
    p.mood = p.hit > t ? -1 : 0;
    for (let m of items)
      if (m.visible && dist(v, m.position) < 0.88) {
        if (!kind) {
          p.score++;
          scatter(m);
          if (!i) burst(v);
          changed = true;
        } else if (t > p.hit) {
          p.hit = t + 1;
          p.score -= 3;
          changed = true;
          if (!i) beep(100);
        }
      }
  });
  if (changed) scores();
  let b = $(".dash");
  b.disabled = active.cool > t;
  b.textContent = b.disabled ? Math.ceil(active.cool - t) + " s" : "Impulso";
}
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.25, (now - frame) / 1000);
  frame = now;
  if (dialog.open || document.hidden) return;
  t += dt;
  if (phase === "play") {
    let steps = Math.ceil(dt / 0.035);
    for (let j = 0; j < steps; j++) play(dt / steps);
  }
  let map = phase === "board",
    pos = active.root.position;
  for (let p of players) {
    let jump = p.mood > 0 ? 0.34 * Math.abs(Math.sin(t * 6)) : 0;
    if (p.from) {
      let f = Math.min(1, (t - p.start) / 0.29);
      p.root.position.lerpVectors(p.from, p.to, f);
      jump = Math.sin(f * Math.PI) * 0.84;
    }
    p.pose(t, p.run, jump, p.mood);
    p.body.scale.setScalar(p.boost > t ? 1.18 : 1);
  }
  marker.visible = !wide;
  marker.position.copy(pos);
  marker.position.y += 0.045;
  marker.scale.setScalar(1 + 0.07 * Math.sin(t * 5));
  if (map) {
    focus.lerp(
      wide ? new V() : pos.clone().add(new V(0, 0.75, 0)),
      1 - Math.exp(-dt * 6),
    );
    let d = (wide ? 68 : 10) / Math.min(camera.aspect, 1);
    camera.position
      .copy(focus)
      .add(
        new V(
          wide ? 0 : Math.sin(t * 0.38) * 1.35,
          d * (wide ? 0.81 : 0.66),
          d * (wide ? 0.67 : 0.84),
        ),
      );
    camera.lookAt(focus);
  } else {
    let d = 24 / Math.min(camera.aspect, 1);
    camera.position.set(0, d * 0.86, d * 0.55);
    camera.lookAt(0, 0, 0);
  }
  sun.intensity = festival > t ? 3 + Math.sin(t * 6) : round % 2 ? 1.95 : 1.22;
  sun.color.set(round % 2 ? 0xfff0d8 : 0xffad84);
  for (let p of prizes) {
    p.rotation.y = t * 2;
    p.position.y = 2.36 + 0.15 * Math.sin(t * 3);
  }
  for (let m of items)
    if (m.visible) {
      m.rotation.y = t * 3;
      if (!kind) m.position.y = 0.64 + 0.13 * Math.sin(t * 5 + m.id);
    }
  for (let m of bits)
    if (m.visible && m.v) {
      if (festival > t && m.position.y < 0.35) {
        m.position
          .copy(pos)
          .add(new V(Math.random() * 9 - 4.5, 5, Math.random() * 6 - 3));
        m.v.y = 0;
      }
      m.v.y -= 14 * dt;
      m.position.addScaledVector(m.v, dt);
      if (m.position.y < 0) m.visible = false;
    }
  if (dt > 0.08 && renderer.getPixelRatio() > 0.68 && t > 1 && t < 6)
    renderer.setPixelRatio(renderer.getPixelRatio() * 0.88);
  renderer.render(scene, camera);
  if (waiter && (waiter.duration -= dt) <= 0) {
    let r = waiter.resolve;
    waiter = null;
    r();
  }
}
window.onkeydown = (e) => {
  if (dialog.open) return;
  keys[e.code] = 1;
  if (phase === "play" && e.code === "Space") {
    e.preventDefault();
    boost(active);
  }
  if (e.code === "Escape" && players.length) rules(true);
};
window.onkeyup = (e) => (keys[e.code] = 0);
window.onblur = () => (keys = {});
window.onresize = resize;
home();
