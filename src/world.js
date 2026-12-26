import * as T from "three";
export const names = ["Chispa", "Lila", "Pipo", "Mimo"],
  colors = [0xff7724, 0xbc84fc, 0x73d960, 0xffce26],
  V = T.Vector3;
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.1, 180),
  board = new T.Group(),
  arena = new T.Group(),
  sun = new T.DirectionalLight(0xffedcc, 2.1);
export let renderer;
const sphere = new T.SphereGeometry(1, 12, 9),
  box = new T.BoxGeometry(),
  disc = new T.CylinderGeometry(1, 1, 1, 24),
  cone = new T.ConeGeometry(1, 1, 12),
  mats = new Map();
export function mesh(root, c, x, y, z, w, h = w, d = w, geo = sphere) {
  if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }));
  let m = new T.Mesh(geo, mats.get(c));
  root.add(m);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function pad(r, c, x, y, z, w, h) {
  return mesh(r, c, x, y, z, w, h, w, disc);
}
export function batch(root) {
  let groups = new Map();
  for (let m of root.children) {
    let k = m.geometry.id + "_" + m.material.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  root.clear();
  for (let list of groups.values()) {
    let a = new T.InstancedMesh(
      list[0].geometry,
      list[0].material,
      list.length,
    );
    list.forEach((m, i) => {
      m.updateMatrix();
      a.setMatrixAt(i, m.matrix);
    });
    root.add(a);
  }
}
export function actor(i) {
  let root = new T.Group(),
    body = new T.Group(),
    face = new T.Group(),
    arms = [],
    feet = [],
    eyes = [],
    c = colors[i],
    dark = 0x351933,
    cream = 0xfff2cd;
  root.add(body);
  body.add(face);
  face.position.y = 0.96;
  let shadow = pad(root, 0x394274, 0, 0.013, 0, 0.49, 0.012);
  shadow.material = new T.MeshBasicMaterial({
    color: 0x231043,
    transparent: true,
    opacity: 0.26,
  });
  mesh(body, c, 0, 0.47, 0, 0.4, 0.44, 0.34);
  mesh(body, cream, 0, 0.44, 0.2, 0.31, 0.33, 0.17);
  mesh(face, c, 0, 0, 0, 0.59, 0.49, 0.5);
  let scarf = [0x00baca, 0xffbb00, 0xff6717, 0xf44c68][i];
  mesh(body, scarf, 0, 0.68, 0, 0.46, 0.12, 0.4);
  mesh(body, scarf, 0.3, 0.55, 0.28, 0.105, 0.21, 0.08).rotation.z = 0.5;
  for (let s of [-1, 1]) {
    if (i === 0) {
      for (let k = 0; k < 2; k++)
        mesh(
          face,
          k ? 0xffae95 : c,
          0.37 * s,
          0.43,
          0.16 * k,
          0.235 - k * 0.105,
          0.51 - k * 0.22,
          0.18 - k * 0.11,
          cone,
        ).rotation.z = -s * 0.26;
    }
    if (i === 1)
      for (let k = 0; k < 2; k++)
        mesh(
          face,
          k ? 0xffb1ce : c,
          0.255 * s,
          0.58,
          k * 0.115,
          0.17 - k * 0.08,
          0.51 - k * 0.12,
          0.15 - k * 0.1,
        ).rotation.z = -s * 0.22;
    if (i === 2) mesh(face, c, 0.29 * s, 0.32, 0, 0.235);
    if (i === 3)
      mesh(face, c, s * 0.075, 0.48, 0, 0.067, 0.16, 0.07).rotation.z =
        -s * 0.5;
    if (i !== 2) mesh(face, cream, 0.13 * s, -0.13, 0.39, 0.245, 0.19, 0.12);
    let y = i === 2 ? 0.32 : 0.055,
      z = i === 2 ? 0.2 : 0.456;
    eyes.push(mesh(face, dark, 0.235 * s, y, z, 0.071, 0.105, 0.05));
    mesh(face, 0xffffff, 0.235 * s - 0.017, y + 0.042, z + 0.04, 0.022);
    mesh(face, 0xff8b8c, s * 0.36, -0.07, 0.397, 0.085, 0.045, 0.025);
    arms.push(mesh(body, c, 0.39 * s, 0.454, 0, 0.127, 0.207, 0.135));
    feet.push(
      mesh(
        body,
        i === 3 ? 0xff871a : c,
        s * 0.184,
        0.14,
        0.088,
        0.17,
        0.14,
        0.21,
      ),
    );
  }
  let mouth = mesh(face, dark, 0, -0.168, 0.514, 0.088, 0.077, 0.025);
  mesh(
    face,
    i === 3 ? 0xff8d00 : i === 1 ? 0xf96794 : dark,
    0,
    -0.073,
    0.513,
    i === 3 ? 0.16 : 0.07,
    0.05,
    0.05,
  );
  if (!i) mesh(body, c, 0.32, 0.58, -0.4, 0.2, 0.43, 0.2).rotation.z = -0.65;
  scene.add(root);
  return {
    root,
    body,
    pose(t, run = 0, jump = 0, mood = 0) {
      let wave = Math.sin(t * 15) * run;
      body.position.y =
        jump + 0.03 * (1 + Math.sin(t * 4 + i)) + 0.08 * Math.abs(wave);
      body.rotation.x = mood < 0 ? 0.34 : run * 0.13;
      face.rotation.x = -0.39;
      face.rotation.z = Math.sin(t * 3 + i) * 0.06;
      arms.forEach((a, k) => {
        let s = k ? 1 : -1;
        a.rotation.z = s * (mood > 0 ? 2.4 : 0.34);
        a.position.y = mood > 0 ? 0.84 : 0.45;
        a.rotation.x = wave * s;
        feet[k].position.z = 0.08 + wave * s * 0.19;
        eyes[k].scale.y = mood < 0 || t % 4 < 0.1 ? 0.018 : 0.105;
      });
      mouth.scale.y = mood < 0 ? 0.018 : mood ? 0.11 : 0.06;
    },
  };
}
export function init() {
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    antialias: true,
  });
  scene.background = new T.Color(0x68ceff);
  scene.add(board, arena, new T.HemisphereLight(0xfffaff, 0xffd6ef, 1.65), sun);
  sun.position.set(-7, 15, 8);
  resize();
}
export function resize() {
  if (!renderer) return;
  renderer.setPixelRatio(
    Math.min(
      1.6,
      devicePixelRatio,
      Math.sqrt(2100000 / (innerWidth * innerHeight)),
    ),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
export const tiles = [],
  types = [
    "Monedas",
    "Peligro",
    "Suerte",
    "Tienda",
    "Duelo",
    "Festival",
    "Estrella",
    "Atajo",
  ],
  palette = [
    0x198afe, 0xf33a55, 0x46c975, 0xff8630, 0x9c4ce5, 0xf84fa4, 0xffc000,
    0x14becb,
  ];
export const bridges = [2, 14, 26, 38];
export const prizes = [];
function label(i) {
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  let g = canvas.getContext("2d");
  g.font = "bold 78px sans-serif";
  g.textAlign = "center";
  g.fillStyle = "white";
  g.fillText(["+", "!", "?", "◆", "⚔", "✿", "★", "»"][i], 64, 91);
  let map = new T.CanvasTexture(canvas);
  return new T.MeshBasicMaterial({ map, transparent: true });
}
export function garden() {
  let labels = types.map((_, i) => label(i)),
    plane = new T.PlaneGeometry(1.45, 1.45);
  function tile(x, z, k) {
    tiles.push({ x, z, k });
    pad(board, 0xfff4db, x, 0.11, z, 1, 0.22);
    pad(board, palette[k], x, 0.24, z, 0.9, 0.08);
    let l = new T.Mesh(plane, labels[k]);
    l.position.set(x, 0.29, z);
    l.rotation.x = -Math.PI / 2;
    board.add(l);
    if (k === 6) {
      let star = mesh(
        board,
        0xffcc11,
        x,
        2.35,
        z,
        0.35,
        0.56,
        0.35,
        new T.OctahedronGeometry(),
      );
      prizes.push(star);
    }
  }
  for (let i = 0; i < 48; i++) {
    let a = (i * Math.PI) / 24;
    tile(
      20 * Math.sin(a),
      20 * Math.cos(a),
      [0, 2, 0, 1, 3, 5, 0, 6, 4, 1, 7, 2][i % 12],
    );
  }
  for (let start of bridges) {
    let a = tiles[start],
      b = tiles[start + 10];
    for (let j = 1; j < 7; j++)
      tile(
        a.x + ((b.x - a.x) * j) / 7,
        a.z + ((b.z - a.z) * j) / 7,
        [0, 3, 4, 1, 6, 5, 2][j],
      );
  }
  for (let r of [board, arena]) {
    let R = r === board ? 27 : 10;
    for (let i = 0; i < 80; i++) {
      let a = i * 2.4,
        d = R + 2 + (i % 17);
      mesh(
        r,
        0x63d9d3,
        Math.sin(a) * d,
        -1.1,
        Math.cos(a) * d,
        0.35 + (i % 3) * 0.28,
        0.04,
        0.13,
      );
    }
    pad(r, 0x25babe, 0, -1.6, 0, 85, 1);
    pad(r, 0xd67859, 0, -0.62, 0, R, 1.18);
    pad(r, r === board ? 0x8cda89 : 0xffda94, 0, -0.06, 0, R, 0.12);
    for (let j = 0; j < 48; j++) {
      let a = (j * Math.PI) / 24,
        x = Math.sin(a) * (R - 1),
        z = Math.cos(a) * (R - 1);
      mesh(r, 0x20795e, x, 0.23, z, 1, 0.55, 1);
      mesh(r, palette[j % 8], x, 0.76, z, 0.28);
      if (j % 3 === 0 && z < 4) {
        pad(r, 0xa25e41, x, 1, z, 0.27, 2);
        mesh(r, 0x269c61, x, 2.6, z, 1.27, 1.56, 1.27);
        mesh(r, 0x71d557, x - 0.32, 3.35, z, 0.92);
      }
      if (z < 0) {
        let h = 3 + (j % 5);
        mesh(
          r,
          [0xff9b74, 0xffd165, 0xea8396][j % 3],
          x * 1.42,
          h / 2,
          z * 1.45,
          5,
          h,
          4,
          box,
        );
        mesh(r, 0x406098, x * 1.42, h - 0.95, z * 1.45 + 2, 0.45, 0.76, 0.1);
        mesh(r, 0xffecc5, x * 1.42, h, z * 1.45, 5.1, 0.2, 4.2, box);
        mesh(r, 0xe66851, x * 1.42, h + 0.34, z * 1.45, 2.3, 0.78, 2.1, cone);
      }
    }
  }
  for (let [index, t] of tiles.entries())
    pad(board, 0xf8d59f, t.x, 0.025 + index * 0.0004, t.z, 1.76, 0.048);
  for (let i = 0; i < 3; i++) {
    pad(board, 0xffe6bc, 0, i * 1.3, 0, 6 - i * 2, 1);
    pad(board, 0x45ccee, 0, i * 1.3 + 0.51, 0, 5.7 - i * 2, 0.1);
  }
  for (let j = 0; j < 24; j++) {
    let a = (j * Math.PI) / 12;
    mesh(
      board,
      0x48cbbe,
      9 * Math.sin(a),
      1,
      9 * Math.cos(a),
      1.3,
      0.45 + (j % 3) * 0.33,
      1.3,
    );
  }
  for (let x = -7; x <= 7; x++)
    for (let z = -7; z <= 7; z++)
      if (x * x + z * z < 61)
        mesh(
          arena,
          (x + z) % 2 ? 0xffca83 : 0xffdf98,
          x,
          -0.052,
          z,
          0.98,
          0.11,
          0.98,
          box,
        );
  batch(arena);
  // Guirnaldas en el perímetro del patio
  for (let j = 0; j < 16; j++) {
    let a = (j * Math.PI) / 8,
      b = a + Math.PI / 8;
    let x = 25 * Math.sin(a),
      z = 25 * Math.cos(a);
    if (z > 0.01 || Math.cos(b) > 0.01) continue;
    pad(board, 0x74425b, x, 2.35, z, 0.085, 4.7);
    mesh(board, 0xffed88, x, 4.7, z, 0.22);
    for (let k = 1; k < 10; k++) {
      let f = k / 10;
      let flag = mesh(
        board,
        palette[(j + k) % 8],
        x * (1 - f) + 25 * Math.sin(b) * f,
        4.4 - Math.sin(f * Math.PI),
        z * (1 - f) + 25 * Math.cos(b) * f,
        0.44,
        0.74,
        0.12,
        cone,
      );
      flag.rotation.set(Math.PI, -a, 0);
    }
  }
  for (let i = 0; i < tiles.length; i++) {
    let a = tiles[i],
      b =
        tiles[
          i < 48
            ? (i + 1) % 48
            : (i - 48) % 6 === 5
              ? (bridges[Math.floor((i - 48) / 6)] + 10) % 48
              : i + 1
        ];
    let arrow = mesh(
      board,
      0xfff9d8,
      (a.x + b.x) / 2,
      0.12,
      (a.z + b.z) / 2,
      0.16,
      0.35,
      0.16,
      cone,
    );
    arrow.quaternion.setFromUnitVectors(
      new V(0, 1, 0),
      new V(b.x - a.x, 0, b.z - a.z).normalize(),
    );
  }
  let moving = new T.Group();
  for (let p of prizes) moving.add(p);
  batch(board);
  board.add(moving);
}
