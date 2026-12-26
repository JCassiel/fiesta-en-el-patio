const $ = (id) => document.getElementById(id),
  main = document.querySelector("main"),
  rand = (n) => Math.floor(Math.random() * n),
  pick = (a) => a[rand(a.length)];
const cast = [
  [
    "🌮",
    "Beto Pastor",
    "¡Con todo y hasta arriba!",
    "Este taquero aprendió a cortar piña al vuelo para que nunca se enfriara la tortilla.",
    "+2 tacos en casillas de taco",
  ],
  [
    "🩺",
    "Dr. Brinquito",
    "¡Dos cumbias cada ocho horas!",
    "Un botiquín que cobró vida cuando cayó de la bocina. Ahora receta pasos de baile.",
    "Convierte multas en 2 tacos",
  ],
  [
    "🚧",
    "Viene Vico",
    "¡Otro poquito, jefe!",
    "El viene-viene del callejón guio un camión de mudanza por la puerta de una vecindad.",
    "Avanza una casilla extra",
  ],
  [
    "🧣",
    "Fran El Rojo",
    "¡Te guardé lugar!",
    "Este franelero reservó una silla para la luna. Desde entonces le pagan en rayos de plata.",
    "+3 tacos al sacar par",
  ],
  [
    "🥖",
    "Pancho Miga",
    "¡Ya salió el sol del horno!",
    "El panadero reparte bolillos en bici y esconde una estrella en cada rosca de enero.",
    "Las estrellas cuestan 2 tacos menos",
  ],
  [
    "🧀",
    "Doña Queta",
    "¡Aquí hasta la flor se derrite!",
    "Con sus quesadillas de calabaza logró que dos barrios rivales compartieran comal.",
    "+3 tacos por carta",
  ],
  [
    "🔥",
    "Gaspar Tanque",
    "¡El gaaaaas!",
    "Su pregón se oye desde el cerro. Una vez despertó a un volcán dormido.",
    "+4 tacos al sacar 1 o 2",
  ],
  [
    "🌙",
    "Luna Cantada",
    "¡La que alumbra el callejón!",
    "Se escapó de una carta de lotería para buscar al gallo que le robaba el amanecer.",
    "+2 tacos por minijuego",
  ],
];
const maps = [
  ["🏘️ La Vecindad", "TTCTXSCTTSTXCTST", "Tendedero roto", 3],
  ["🛒 El Mercado", "TCTSCTXTCTSCTTSC", "¡Se cayó el puesto!", 5],
  ["🎡 La Feria del Pueblo", "TCSTXCSXTCSTCXSC", "Boleto de rueda", 4],
];
const modes = [
  "Clásico",
  "🪅 Piñata dorada · premios dobles de casilla",
  "🌙 Madrugada · recorrido inverso y estrellas dobles",
];
let data = {
  games: 0,
  wins: 0,
  best: 0,
  modes: [0],
  ...JSON.parse(localStorage.patio || "{}"),
};
const save = () => (localStorage.patio = JSON.stringify(data));
let audio,
  people = 1,
  rounds = 3,
  map = 0,
  mode = 0,
  team = [],
  turn,
  round,
  deck,
  playing = false,
  handler = null;
function beep(f = 540) {
  if (data.mute || !window.AudioContext) return;
  audio ??= new AudioContext();
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(f * 1.6, audio.currentTime + 0.09);
  g.gain.value = 0.07;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.13);
}
function soundIcon() {
  $("sound").textContent = data.mute ? "🔇" : "🔊";
}
$("sound").onclick = () => {
  data.mute = !data.mute;
  save();
  soundIcon();
};
soundIcon();
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) beep();
});
document.addEventListener("keydown", (e) => {
  if (
    handler &&
    ["1", "2", "3", "4", " "].includes(e.key) &&
    !e.target.closest("header")
  ) {
    e.preventDefault();
    if (!e.repeat) handler(e.key === " " ? 0 : +e.key - 1);
  }
});
function show(html) {
  handler = null;
  main.innerHTML = "<section>" + html + "</section>";
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
}
const btn = (s, action, c = "") =>
    '<button class="' + c + '" onclick="' + action + '">' + s + "</button>",
  go = (s, a) => btn(s, a, "primary");
function leave() {
  if (!playing || confirm("¿Salir y perder la partida actual?"))
    location.reload();
}
function home() {
  playing = false;
  show(
    '<div class="home"><div class="hero"><img src="patio.webp" alt="Piñata de burrito en el patio iluminado"></div><div class="menu"><h1>¡FIESTA<span>EN EL PATIO!</span></h1><small>1–4 PERSONAS · PASA Y JUEGA</small>' +
      go("▶  Jugar", "setup()") +
      '<div class="row">' +
      btn("📖 El barrio", "album()") +
      btn("🏆 Logros", "prizes()") +
      "</div>" +
      btn("¿Cómo se juega?", "rules()") +
      "</div></div>",
  );
}
const back = () => go("Volver", "home()");
function rules() {
  show(
    "<h2>La estrella del barrio</h2><article>La piñata soltó sus estrellas por el barrio. Gana quien reúna más. Los tacos desempatan y si siguen iguales comparten puesto.</article><article>🎲 Avanza en sentido horario desde la esquina superior izquierda. 🌮 Suma tacos, 🃏 saca una carta, 🌶️ paga 3 y ⭐ gana una estrella. Al dar la vuelta recibes 4 tacos.</article><article>Antes de tirar puedes comprar una estrella por 10 tacos. Tras cada ronda, pásense el dispositivo para competir por hasta 8 tacos. Los bots juegan solos.</article><p>Usa toque o clic, Tab y Enter. En los retos usa espacio para la primera acción o 1–4 según el orden de los botones.</p>" +
      back(),
  );
}
function album() {
  show(
    "<h2>Gente del barrio</h2>" +
      cast
        .map(
          ([icon, n, q, b, a], i) =>
            '<article><span class="avatar">' +
            icon +
            "</span><h3>" +
            n +
            "</h3>«" +
            q +
            "»<p>" +
            b +
            "</p>✨ " +
            a +
            (i === 7 && !data.games ? "<p>🔒 Termina una partida</p>" : "") +
            "</article>",
        )
        .join("") +
      back(),
  );
}
function prizes(msg = "") {
  show(
    "<h2>Álbum del patio</h2>" +
      [
        "Termina una fiesta · Luna jugable",
        "Gana una partida · aura de oro",
        "Saca 10 en un reto · relato extra",
      ]
        .map(
          (s, i) =>
            "<article>" +
            ([data.games, data.wins, data.best >= 10][i] ? "🏅 " : "🔒 ") +
            s +
            "</article>",
        )
        .join("") +
      (data.games
        ? "<article>💌 La silla vacía<p>Fran dejó una silla junto al comal. Al amanecer había una carta de lotería en el asiento y huellas de luz hasta el puesto de Queta.</p></article>"
        : "") +
      (data.best >= 10
        ? "<article>💌 El trato<p>Luna encontró al gallo en la panadería. Acordaron turnarse el cielo a cambio de una concha cada mañana.</p></article>"
        : "") +
      '<h3>Contraseñas del patio</h3><p>El metal de la piñata más cara (3 letras) o la hora del gallo (4, con número y dos letras).</p><input id=code aria-label="Código" size=9 maxlength=12>' +
      btn("Probar", "unlock()") +
      "<p role=status>" +
      msg +
      "</p>" +
      back(),
  );
}
function unlock() {
  let m = ["", "ORO", "05AM"].indexOf($("code").value.trim().toUpperCase());
  if (m > 0) {
    mode = m;
    if (!data.modes.includes(m)) data.modes.push(m);
    save();
  }
  prizes(m > 0 ? modes[m] : "Intenta otra vez");
}
function choice(label, values, current, variable) {
  return (
    "<label>" +
    label +
    '<select onchange="' +
    variable +
    '=+this.value;setup()">' +
    values
      .map(
        ([v, s]) =>
          '<option value="' +
          v +
          '" ' +
          (v === current ? "selected" : "") +
          ">" +
          s +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function setup() {
  team = [];
  show(
    '<h2>Arma la fiesta</h2><div class="box">' +
      choice(
        "Tablero",
        maps.map((a, i) => [i, a[0]]),
        map,
        "map",
      ) +
      "<p>" +
      maps[map][3] +
      " tacos por puesto · " +
      [3, 3, 4][map] +
      ' estrellas en el camino</p><div class="row">' +
      choice(
        "Personas",
        [1, 2, 3, 4].map((i) => [i, i + " + " + (4 - i) + " bots"]),
        people,
        "people",
      ) +
      choice(
        "Rondas",
        [1, 3, 5, 6, 10].map((i) => [i, i]),
        rounds,
        "rounds",
      ) +
      "</div><p></p>" +
      choice(
        "Modo",
        data.modes.map((i) => [i, modes[i]]),
        mode,
        "mode",
      ) +
      "</div>" +
      go("Elegir personajes →", "choose()") +
      btn("Volver", "home()"),
  );
}
function available() {
  return cast
    .map((_, i) => i)
    .filter((i) => (i < 7 || data.games) && !team.some((p) => p.id === i));
}
function choose() {
  show(
    "<h2>Persona " +
      (team.length + 1) +
      '</h2><p>Elige a tu representante</p><div class="grid">' +
      available()
        .map((i) =>
          btn(
            '<span class="avatar">' +
              cast[i][0] +
              "</span><br>" +
              cast[i][1] +
              "<br><small>" +
              cast[i][4] +
              "</small>",
            "add(" + i + ")",
          ),
        )
        .join("") +
      "</div>" +
      go("Volver", "setup()"),
  );
}
function add(id) {
  team.push({
    id,
    icon: cast[id][0],
    name: cast[id][1],
    bot: team.length >= people,
    pos: 0,
    tacos: 5,
    stars: 0,
  });
  if (team.length < people) return choose();
  if (team.length < 4) return add(pick(available()));
  turn = 0;
  round = 1;
  deck = [];
  playing = true;
  board();
}
const positions = [0, 1, 2, 3, 4, 9, 14, 19, 24, 23, 22, 21, 20, 15, 10, 5];
const score = (p) =>
  p.icon +
  " " +
  (p.bot ? "Bot" : "J" + (team.indexOf(p) + 1)) +
  "<br>⭐" +
  p.stars +
  " 🌮" +
  p.tacos;
const price = (p) => (p.id === 4 ? 8 : 10);
function board(message = "", done = false) {
  main.dataset.map = map;
  const p = team[turn],
    buy = p.tacos >= price(p);
  main.innerHTML =
    "<h3>" +
    maps[map][0] +
    " · " +
    round +
    "/" +
    rounds +
    '</h3><div class="row">' +
    team
      .map(
        (x) =>
          '<div class="score ' +
          (x === p ? "active" : "") +
          '">' +
          score(x) +
          "</div>",
      )
      .join("") +
    '</div><div class="board" style="box-shadow:0 0 0 4px ' +
    ["#ffd54b", "#44dfbe", "#ff679f"][map] +
    '">' +
    positions
      .map((v, i) => {
        let t = maps[map][1][i];
        return (
          '<div class="tile ' +
          t +
          '" style="grid-area:' +
          (1 + Math.floor(v / 5)) +
          "/" +
          (1 + (v % 5)) +
          '">' +
          { T: "🌮", S: "⭐", X: "🌶️", C: "🃏" }[t] +
          team
            .map((x, j) =>
              x.pos === i
                ? '<span class="token ' +
                  (x === p ? "active " : "") +
                  (!x.bot && data.wins ? "gold" : "") +
                  '" style="left:' +
                  (j % 2) * 46 +
                  "%;top:" +
                  Math.floor(j / 2) * 44 +
                  '%">' +
                  x.icon +
                  "</span>"
                : "",
            )
            .join("") +
          "</div>"
        );
      })
      .join("") +
    '<div class="center"><b>' +
    p.icon +
    " " +
    p.name +
    "</b><div role=status id=info>" +
    (message || cast[p.id][2]) +
    "</div></div></div>" +
    (message
      ? done && !p.bot
        ? go("Continuar →", "next()")
        : ""
      : p.bot
        ? "<p>Turno automático…</p>"
        : go("🎲 Tirar dado · J" + (turn + 1), "roll()") +
          (buy
            ? btn("Comprar ⭐ por " + price(p) + " 🌮", "purchase()")
            : "⭐ Cuesta " + price(p) + " tacos"));
  if (!message && p.bot)
    setTimeout(() => {
      if (buy) purchase(true);
      roll();
    }, 650);
}
function purchase(auto = false) {
  let p = team[turn];
  if (p.tacos >= price(p)) {
    p.tacos -= price(p);
    p.stars++;
    beep(810);
  }
  if (!auto) board();
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function roll() {
  let p = team[turn],
    d = 1 + rand(6),
    steps = d + (p.id === 2 ? 1 : 0),
    old = p.tacos;
  board("🎲");
  for (let i = 0; i < 6; i++) {
    $("info").textContent = "🎲 " + (i === 5 ? d : 1 + rand(6));
    await wait(80);
  }
  if (p.id === 3 && d % 2 === 0) p.tacos += 3;
  if (p.id === 6 && d <= 2) p.tacos += 4;
  for (let i = 0; i < steps; i++) {
    p.pos = (p.pos + (mode === 2 ? 15 : 1)) % 16;
    if (!p.pos) p.tacos += 4;
    board("🎲 " + d + " · " + (i + 1) + "/" + steps);
    beep(270 + i * 40);
    await wait(155);
  }
  let tile = maps[map][1][p.pos],
    gain = 0,
    msg = "",
    stars = 0;
  if (tile === "T") {
    gain = maps[map][3] + (p.id === 0 ? 2 : 0);
    msg = ["Taquiza", "Oferta del día", "Kermés"][map];
  }
  if (tile === "S") {
    stars = mode === 2 ? 2 : 1;
    msg = "¡Estrella!";
  }
  if (tile === "X") {
    gain = p.id === 1 ? 2 : -3;
    msg = p.id === 1 ? "Baile curativo" : maps[map][2];
  }
  if (tile === "C") {
    [msg, gain, stars] = pick([
      ["¡Quinceaños!", 5, 0],
      ["Cooperacha", -2, 0],
      ["¡Lotería!", 0, 1],
      ["Tanda", 7, 0],
    ]);
    if (p.id === 5) gain += 3;
  }
  p.stars += stars;
  p.tacos = Math.max(0, p.tacos + gain * (mode === 1 && gain > 0 ? 2 : 1));
  board(
    "🎲 " +
      d +
      " · " +
      msg +
      "<br>" +
      (stars ? "+" + stars + "⭐ " : "") +
      (p.tacos >= old ? "+" : "") +
      (p.tacos - old) +
      "🌮",
    true,
  );
  if (p.bot) {
    await wait(950);
    next();
  } else navigator.vibrate?.(25);
}
function next() {
  if (++turn < 4) return board();
  turn = 0;
  if (!deck.length) deck = [0, 1, 2, 3, 4, 5];
  game = deck.splice(rand(deck.length), 1)[0];
  intro();
}
let game;
const games = [
  ["Tortillas al vuelo", "Palmea 24 veces en 6 segundos."],
  [
    "¡Ya llegó el gas!",
    "Espera la llama y toca enseguida. Si te adelantas pierdes.",
  ],
  ["La comanda", "Memoriza los seis antojos y repite el pedido en orden."],
  [
    "Lluvia de dulces",
    "Atrapa los diez dulces antes de que caigan. Usa el número del carril o toca cada dulce.",
  ],
  ["El martillazo", "Detén la barra justo en el centro verde."],
  [
    "Pregón mexicano",
    "Contesta tres preguntas antes de que cierre el mercado.",
  ],
];
const questions = [
  [
    "¿En qué estado se encuentra Guadalajara, sede del Encuentro Internacional del Mariachi?",
    "Jalisco",
    "Sonora",
    "Yucatán",
  ],
  [
    "¿Qué flor guía a las ánimas en el Día de Muertos?",
    "Cempasúchil",
    "Dalia",
    "Nochebuena",
  ],
  [
    "¿Qué lleva un taco al pastor tradicional además de carne?",
    "Piña",
    "Manzana",
    "Uva",
  ],
  ["¿De qué planta sale el tequila?", "Agave azul", "Nopal", "Maguey pulquero"],
  [
    "¿Qué animal sostiene el águila del escudo mexicano?",
    "Serpiente",
    "Jaguar",
    "Ajolote",
  ],
  [
    "¿Qué estado es famoso por el mole negro?",
    "Oaxaca",
    "Nuevo León",
    "Sinaloa",
  ],
  ["¿Qué es un huapango?", "Un son y baile", "Un guiso", "Una fruta"],
  [
    "¿En qué mes se celebra la Independencia?",
    "Septiembre",
    "Mayo",
    "Noviembre",
  ],
];
function intro() {
  let p = team[turn];
  show(
    "<h3>Reto de la ronda " +
      round +
      "</h3><h2>" +
      games[game][0] +
      '</h2><article><span class="avatar">' +
      p.icon +
      "</span><h3>J" +
      (turn + 1) +
      " · " +
      p.name +
      "</h3>" +
      games[game][1] +
      "</article>" +
      go("Estoy listo", "countdown()"),
  );
}
async function countdown() {
  for (let i = 3; i; i--) {
    show("<h2>" + games[game][0] + '</h2><div class="big">' + i + "</div>");
    beep(300);
    await wait(750);
  }
  beep(760);
  play();
}
function play() {
  show(
    "<h2>" +
      games[game][0] +
      "</h2><p>" +
      games[game][1] +
      "</p><h3 id=clock></h3><div id=field class=box></div>",
  );
  const field = $("field"),
    choices = (arr) =>
      arr.map((s, i) => btn(s, "handler(" + i + ")", "big")).join("");
  let start = performance.now(),
    limit = [6000, 5000, 14000, 8300, 9000, 24000][game],
    points = 0,
    ended = false,
    tick = () => {},
    delay = 1000 + rand(2300);
  function finish(value = points) {
    if (ended) return;
    ended = true;
    handler = null;
    let p = team[turn];
    p.points = Math.max(0, Math.min(10, Math.round(value)));
    data.best = Math.max(p.points, data.best);
    save();
    if (++turn < people) return intro();
    team.filter((x) => x.bot).forEach((x) => (x.points = 3 + rand(6)));
    let high = Math.max(...team.map((x) => x.points));
    show(
      "<h2>" +
        games[game][0] +
        "</h2><p>Resultados · ronda " +
        round +
        "</p>" +
        team
          .map((x) => {
            let reward =
              Math.floor(x.points / 2) +
              (x.points === high && high ? 3 : 0) +
              (x.id === 7 ? 2 : 0);
            x.tacos += reward;
            return (
              "<article>" +
              x.icon +
              " " +
              x.name +
              " · " +
              x.points +
              "/10 · +" +
              reward +
              " 🌮</article>"
            );
          })
          .join("") +
        go(round === rounds ? "Ver podio" : "Siguiente ronda", "advance()"),
    );
  }
  if (game === 0) {
    field.innerHTML = choices(["🫓 0"]);
    let n = 0;
    handler = (i) => {
      if (i) return;
      field.firstChild.textContent = "🫓 " + ++n;
      points = (n * 10) / 24;
      if (n === 24) finish();
    };
  }
  if (game === 1) {
    field.innerHTML = choices(["⏳ Espera"]);
    let ready = 0;
    tick = (t) => {
      if (!ready && t >= delay) {
        ready = performance.now();
        field.firstChild.textContent = "🔥 ¡Ahora!";
        field.firstChild.classList.add("on");
        beep(880);
      }
    };
    handler = (i) => {
      if (!i) finish(ready ? 13 - (performance.now() - ready) / 70 : 0);
    };
  }
  if (game === 2) {
    let icons = ["🌮", "🥑", "🌽", "🍞"],
      order = Array.from({ length: 6 }, () => rand(4)),
      n = 0,
      ready = false;
    field.innerHTML = "<h3>" + order.map((i) => icons[i]).join(" ") + "</h3>";
    tick = (t) => {
      if (t >= 3500 && !ready) {
        ready = true;
        field.innerHTML =
          "<p id=progress>1 / 6</p><div class=grid>" +
          choices(icons) +
          "</div>";
      }
    };
    handler = (i) => {
      if (!ready) return;
      if (order[n] === i) points += 10 / 6;
      if (++n === 6) finish();
      else $("progress").textContent = n + 1 + " / 6";
    };
  }
  if (game === 3) {
    field.innerHTML = "<div id=arena></div>";
    let drops = Array.from({ length: 10 }, (_, i) => ({
      lane: (i + rand(2) * 2) % 4,
      at: i * 700,
    }));
    tick = (t) =>
      drops.forEach((d) => {
        if (t < d.at || d.done) return;
        if (!d.el) {
          d.el = document.createElement("button");
          d.el.textContent = "🍬" + (d.lane + 1);
          d.el.style.left = d.lane * 25 + "%";
          d.el.style.width = "25%";
          d.el.onclick = () => catchIt(d);
          $("arena").append(d.el);
        }
        d.el.style.top = (t - d.at) * 0.14 + "px";
        if (t - d.at > 1800) {
          d.done = true;
          d.el.remove();
        }
      });
    function catchIt(d) {
      if (!d || d.done) return;
      d.done = true;
      d.el.remove();
      if (++points === 10) finish();
    }
    handler = (i) =>
      catchIt(drops.find((d) => d.lane === i && d.el && !d.done));
  }
  if (game === 4) {
    field.innerHTML =
      "<div class=track><div id=needle></div></div>" + choices(["¡Alto!"]);
    let x = 0;
    tick = (t) => {
      x = Math.abs((t % 1800) - 900) / 9;
      $("needle").style.left = "calc(" + x + "% - 4px)";
    };
    handler = (i) => {
      if (!i) finish(10 - Math.abs(x - 50) / 4);
    };
  }
  if (game === 5) {
    let pool = questions.slice(),
      q,
      opts,
      n = 0;
    function ask() {
      q = pool.splice(rand(pool.length), 1)[0];
      opts = q.slice(1);
      opts.push(...opts.splice(0, rand(3)));
      field.innerHTML =
        "<p>" +
        (n + 1) +
        "/3 · " +
        q[0] +
        "</p>" +
        opts.map((s, i) => go(s, "handler(" + i + ")")).join("");
    }
    ask();
    handler = (i) => {
      if (i > 2) return;
      if (opts[i] === q[1]) points += 10 / 3;
      if (++n === 3) finish();
      else ask();
    };
  }
  function frame() {
    if (ended) return;
    let t = performance.now() - start;
    if (t >= limit) return finish();
    $("clock").textContent = Math.ceil((limit - t) / 1000) + " s";
    tick(t);
    requestAnimationFrame(frame);
  }
  frame();
}
function advance() {
  turn = 0;
  if (++round <= rounds) return board();
  playing = false;
  const sorted = team
    .slice()
    .sort((a, b) => b.stars - a.stars || b.tacos - a.tacos);
  const rank = (p) =>
    sorted.findIndex((x) => x.stars === p.stars && x.tacos === p.tacos);
  data.games++;
  if (team.some((p) => !p.bot && !rank(p))) data.wins++;
  save();
  beep(900);
  show(
    "<h2>¡Se armó el podio!</h2>" +
      sorted
        .map(
          (p) =>
            "<article><h3>" +
            ["🥇", "🥈", "🥉", "4º"][rank(p)] +
            " " +
            p.name +
            "</h3>" +
            score(p) +
            "</article>",
        )
        .join("") +
      (data.games === 1 ? "🌙 ¡Luna Cantada y una carta desbloqueadas!" : "") +
      go("Otra fiesta", "setup()") +
      btn("Álbum y logros", "prizes()") +
      btn("Inicio", "home()"),
  );
}
home();
