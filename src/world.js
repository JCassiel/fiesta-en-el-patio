import * as T from "three";
import { TILE_TYPES, CHARACTERS } from "./config.js";

export const V = T.Vector3;
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(44, 1, 0.1, 220);
export const boardGroup = new T.Group();
export const arenaGroup = new T.Group();
export const ceremonyGroup = new T.Group();

export const sun = new T.DirectionalLight(0xfff0d4, 2.1);
export const hemi = new T.HemisphereLight(0xfff9f2, 0xffd1e6, 1.55);
export const lanternLight = new T.PointLight(0xffb65a, 0, 55, 1.2);

export let renderer;

const sphere = new T.SphereGeometry(1, 12, 9);
const box = new T.BoxGeometry(1, 1, 1);
const disc = new T.CylinderGeometry(1, 1, 1, 24);
const cone = new T.ConeGeometry(1, 1, 12);
const octa = new T.OctahedronGeometry(1, 0);
const mats = new Map();

export function getMat(color, opts = {}) {
  const key = `${color}_${opts.emissive || 0}_${opts.basic ? 1 : 0}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      opts.basic
        ? new T.MeshBasicMaterial({
            color,
            transparent: opts.opacity !== undefined,
            opacity: opts.opacity ?? 1,
          })
        : new T.MeshLambertMaterial({
            color,
            ...(opts.emissive
              ? { emissive: opts.emissive, emissiveIntensity: 0.6 }
              : {}),
          }),
    );
  }
  return mats.get(key);
}

export function mesh(root, c, x, y, z, w, h = w, d = w, geo = sphere, opts) {
  const m = new T.Mesh(geo, getMat(c, opts));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  root.add(m);
  return m;
}

export function pad(r, c, x, y, z, w, h) {
  return mesh(r, c, x, y, z, w, h, w, disc);
}

export function batch(root) {
  const groups = new Map();
  for (const m of root.children) {
    if (!m.isMesh || !m.geometry || !m.material || m.userData.keep) continue;
    const k = m.geometry.id + "_" + m.material.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  const batchedMeshes = new Set();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const inst = new T.InstancedMesh(
      list[0].geometry,
      list[0].material,
      list.length,
    );
    list.forEach((m, i) => {
      m.updateMatrix();
      inst.setMatrixAt(i, m.matrix);
      batchedMeshes.add(m);
    });
    root.add(inst);
  }
  for (const m of batchedMeshes) root.remove(m);
}

export function clearGroup(group) {
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    if (child.traverse) {
      child.traverse((o) => {
        if (o.userData?.disposeGeo && o.geometry) o.geometry.dispose();
        if (o.userData?.disposeMat && o.material) o.material.dispose();
      });
    }
  }
}

export function initRenderer() {
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    antialias: true,
    powerPreference: "high-performance",
  });
  scene.background = new T.Color(0x66cdff);
  scene.add(boardGroup, arenaGroup, ceremonyGroup, hemi, sun, lanternLight);
  sun.position.set(-10, 22, 12);
  lanternLight.position.set(0, 6.5, 0);
  arenaGroup.visible = false;
  ceremonyGroup.visible = false;
  resize();
}

export function resize() {
  if (!renderer) return;
  const maxPx = 2000000;
  renderer.setPixelRatio(
    Math.min(
      1.6,
      window.devicePixelRatio || 1,
      Math.sqrt(maxPx / Math.max(1, window.innerWidth * window.innerHeight)),
    ),
  );
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
}

// ============================================================
// BOARD GRAPH: 36 outer tiles + 3 inner branches (4 tiles each = 12) = 48 tiles
// ============================================================
export const tiles = [];
export const branches = [
  { entry: 3, exit: 11, first: 36, len: 4 },
  { entry: 15, exit: 23, first: 40, len: 4 },
  { entry: 27, exit: 35, first: 44, len: 4 },
];
export const starSpots = [7, 19, 31, 38, 42, 46];
export let activeStarSpot = 7;

export function getNextOptions(pos) {
  const br = branches.find((b) => b.entry === pos);
  if (br) {
    return {
      outer: (pos + 1) % 36,
      inner: br.first,
    };
  }
  if (pos < 36) return { outer: (pos + 1) % 36 };
  const idx = pos - 36;
  const bIdx = Math.floor(idx / 4);
  const local = idx % 4;
  if (local === 3) return { outer: branches[bIdx].exit };
  return { outer: pos + 1 };
}

export function getSimpleNext(pos) {
  return getNextOptions(pos).outer;
}

export function stepsToTile(fromPos, targetPos, maxDepth = 40) {
  if (fromPos === targetPos) return 0;
  const queue = [[fromPos, 0]];
  const seen = new Set([fromPos]);
  while (queue.length) {
    const [cur, d] = queue.shift();
    if (d >= maxDepth) continue;
    const opts = getNextOptions(cur);
    for (const nxt of [opts.outer, opts.inner]) {
      if (nxt === undefined) continue;
      if (nxt === targetPos) return d + 1;
      if (!seen.has(nxt)) {
        seen.add(nxt);
        queue.push([nxt, d + 1]);
      }
    }
  }
  return 99;
}

// Live animated board refs
const garlandMeshes = [];
const fountainDrops = [];
const floatingPetals = [];
const lanternBulbs = [];
const sparkleRipples = [];
let starBeacon = null;
let starOrb = null;
let diceCube = null;
let diceTimer = 0;
let diceValue = 1;
let rocketMesh = null;

function createTileLabel(i) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  g.font = "bold 76px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "white";
  g.fillText(TILE_TYPES[i].sym, 64, 68);
  const tex = new T.CanvasTexture(canvas);
  return new T.MeshBasicMaterial({ map: tex, transparent: true });
}

function createDiceFaceTexture(val) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fffaf0";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#183971";
  g.lineWidth = 10;
  g.strokeRect(5, 5, 118, 118);
  g.fillStyle = val === 6 ? "#e0245e" : "#183971";
  const pips = {
    1: [[64, 64]],
    2: [
      [34, 34],
      [94, 94],
    ],
    3: [
      [32, 32],
      [64, 64],
      [96, 96],
    ],
    4: [
      [34, 34],
      [94, 34],
      [34, 94],
      [94, 94],
    ],
    5: [
      [32, 32],
      [96, 32],
      [64, 64],
      [32, 96],
      [96, 96],
    ],
    6: [
      [34, 30],
      [94, 30],
      [34, 64],
      [94, 64],
      [34, 98],
      [94, 98],
    ],
  }[val];
  for (const [x, y] of pips) {
    g.beginPath();
    g.arc(x, y, 12, 0, Math.PI * 2);
    g.fill();
  }
  return new T.CanvasTexture(canvas);
}

export function buildDiceMesh() {
  if (diceCube) return diceCube;
  // Standard BoxGeometry face order: +x, -x, +y, -y, +z, -z
  const order = [3, 4, 1, 6, 2, 5];
  const matsDice = order.map(
    (v) => new T.MeshLambertMaterial({ map: createDiceFaceTexture(v) }),
  );
  diceCube = new T.Mesh(new T.BoxGeometry(0.95, 0.95, 0.95), matsDice);
  diceCube.visible = false;
  boardGroup.add(diceCube);
  return diceCube;
}

const diceFaceRotations = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
};

export function showDiceRoll(pos, val, duration = 0.65) {
  buildDiceMesh();
  diceValue = Math.max(1, Math.min(6, val));
  diceTimer = duration;
  diceCube.visible = true;
  diceCube.position.set(pos.x, pos.y + 3.2, pos.z);
}

export function hideDice() {
  if (diceCube) diceCube.visible = false;
  diceTimer = 0;
}

export function launchRocket(fromPos, toPos, onDone) {
  if (!rocketMesh) {
    rocketMesh = new T.Group();
    const nose = mesh(rocketMesh, 0xff2b55, 0, 0, 0.45, 0.22, 0.22, 0.45, cone);
    nose.rotation.x = Math.PI / 2;
    mesh(rocketMesh, 0xffec40, 0, 0, 0, 0.18, 0.18, 0.55, box);
    const flame = mesh(
      rocketMesh,
      0xff7700,
      0,
      0,
      -0.42,
      0.16,
      0.16,
      0.34,
      cone,
      { emissive: 0xff5500 },
    );
    flame.rotation.x = -Math.PI / 2;
    boardGroup.add(rocketMesh);
  }
  rocketMesh.visible = true;
  rocketMesh.userData = {
    from: fromPos.clone(),
    to: toPos.clone(),
    prog: 0,
    onDone,
  };
}

export function setActiveStarSpot(spotTileIndex) {
  activeStarSpot = spotTileIndex;
  const t = tiles[spotTileIndex];
  if (starOrb && t) {
    starOrb.position.set(t.x, 2.35, t.z);
    starBeacon.position.set(t.x, 5.5, t.z);
  }
}

export function buildBoard() {
  if (tiles.length) return;
  const staticGroup = new T.Group();
  boardGroup.add(staticGroup);

  const labels = TILE_TYPES.map((_, i) => createTileLabel(i));
  const labelPlane = new T.PlaneGeometry(1.4, 1.4);

  function addTile(x, z, k) {
    const idx = tiles.length;
    tiles.push({ x, z, k, idx });
    pad(staticGroup, 0xf8d59f, x, 0.03 + idx * 0.0005, z, 1.85, 0.055);
    pad(staticGroup, 0xfff5de, x, 0.13, z, 1.12, 0.2);
    pad(staticGroup, TILE_TYPES[k].color, x, 0.24, z, 0.96, 0.08);
    const lbl = new T.Mesh(labelPlane, labels[k]);
    lbl.position.set(x, 0.295, z);
    lbl.rotation.x = -Math.PI / 2;
    lbl.userData.keep = true;
    boardGroup.add(lbl);
  }

  // Outer ring: 36 spacious tiles at radius 19.5
  const outerPattern = [
    0, 2, 0, 0, 3, 1, 0, 0, 4, 5, 7, 2,
  ];
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    const isStarSpot = starSpots.includes(i);
    addTile(
      19.5 * Math.sin(a),
      19.5 * Math.cos(a),
      isStarSpot ? 6 : outerPattern[i % outerPattern.length],
    );
  }

  // 3 inner shortcut branches
  const branchPattern = [0, 3, 6, 4];
  branches.forEach((br) => {
    const a = tiles[br.entry];
    const b = tiles[br.exit];
    for (let j = 1; j <= br.len; j++) {
      const f = j / (br.len + 1);
      // Slight inward curve toward patio fountain
      const mx = a.x + (b.x - a.x) * f;
      const mz = a.z + (b.z - a.z) * f;
      const pull = 0.72 + Math.sin(f * Math.PI) * -0.18;
      addTile(mx * pull, mz * pull, branchPattern[j - 1]);
    }
  });

  // Directional stepping arrows
  for (let i = 0; i < tiles.length; i++) {
    const a = tiles[i];
    const opts = getNextOptions(i);
    for (const target of [opts.outer, opts.inner]) {
      if (target === undefined) continue;
      const b = tiles[target];
      const arrow = mesh(
        staticGroup,
        target === opts.inner ? 0xffe44d : 0xfff8dc,
        (a.x + b.x) * 0.5,
        0.13,
        (a.z + b.z) * 0.5,
        0.19,
        0.4,
        0.19,
        cone,
      );
      arrow.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        new V(b.x - a.x, 0, b.z - a.z).normalize(),
      );
    }
  }

  // Sea & island terrace
  const R = 27.5;
  pad(staticGroup, 0x20b7be, 0, -1.65, 0, 105, 1);
  pad(staticGroup, 0xd47656, 0, -0.64, 0, R, 1.18);
  pad(staticGroup, 0x89d986, 0, -0.05, 0, R, 0.12);

  // Subtle decorative patio stones inside outer ring
  pad(staticGroup, 0xf2d19b, 0, -0.02, 0, 12.2, 0.08);
  pad(staticGroup, 0xe8bc7a, 0, 0.01, 0, 9.5, 0.08);

  // Central animated 3-tier fountain
  for (let i = 0; i < 3; i++) {
    pad(staticGroup, 0xffe9c2, 0, i * 1.25 + 0.4, 0, 5.4 - i * 1.65, 0.9);
    pad(staticGroup, 0x3ecbf0, 0, i * 1.25 + 0.87, 0, 5.0 - i * 1.65, 0.12);
  }
  mesh(staticGroup, 0xffe29c, 0, 4.1, 0, 0.65, 0.8, 0.65, octa);

  // Turquoise fountain drops (animated)
  for (let i = 0; i < 18; i++) {
    const drop = mesh(boardGroup, 0xbef5ff, 0, 2, 0, 0.16);
    drop.userData = {
      angle: (i / 18) * Math.PI * 2,
      phase: Math.random(),
      tier: i % 2,
    };
    fountainDrops.push(drop);
  }

  const pyramidRoof = new T.ConeGeometry(1, 1, 4);

  // Shrubs, flowers, trees, and colonial houses around perimeter
  for (let j = 0; j < 44; j++) {
    const a = (j * Math.PI * 2) / 44;
    const x = Math.sin(a) * (R - 1.2);
    const z = Math.cos(a) * (R - 1.2);
    mesh(staticGroup, 0x20795e, x, 0.28, z, 1.05, 0.58, 1.05);
    mesh(
      staticGroup,
      TILE_TYPES[j % 8].color,
      x + Math.sin(a) * 0.2,
      0.78,
      z + Math.cos(a) * 0.2,
      0.28,
    );
    if (j % 4 === 0 && z < 10) {
      pad(staticGroup, 0x9b5a3e, x * 1.06, 1.15, z * 1.06, 0.28, 2.3);
      mesh(staticGroup, 0x239a5d, x * 1.06, 2.9, z * 1.06, 1.35, 1.65, 1.35);
      mesh(staticGroup, 0x72db57, x * 1.06 - 0.35, 3.65, z * 1.06, 0.96);
    }
    if (z < 2 && j % 2 === 0) {
      const h = 3.2 + (j % 4) * 0.9;
      const bx = x * 1.38;
      const bz = z * 1.38;
      // Grounded stone & grass pier under each coastal house
      pad(staticGroup, 0xd47656, bx, -0.75, bz, 4.4, 1.3);
      pad(staticGroup, 0x89d986, bx, -0.08, bz, 4.2, 0.14);
      mesh(
        staticGroup,
        [0xff9e74, 0xffd166, 0xeb8497, 0x9be2dc][j % 4],
        bx,
        h * 0.5,
        bz,
        5.2,
        h,
        4.2,
        box,
      );
      mesh(staticGroup, 0xfff0cc, bx, h + 0.08, bz, 5.5, 0.2, 4.5, box);
      const roof = mesh(
        staticGroup,
        0xd9553b,
        bx,
        h + 1.05,
        bz,
        4.1,
        1.75,
        3.4,
        pyramidRoof,
      );
      roof.rotation.y = Math.PI / 4;
      mesh(staticGroup, 0x3b5998, bx - 1.05, h - 1.05, bz + 2.12, 0.48, 0.78, 0.08, box);
      mesh(staticGroup, 0x3b5998, bx + 1.05, h - 1.05, bz + 2.12, 0.48, 0.78, 0.08, box);
    }
  }

  // Animated water sparkles
  for (let i = 0; i < 48; i++) {
    const a = i * 2.399;
    const d = R + 3 + (i % 18) * 1.25;
    const sp = mesh(
      boardGroup,
      0x9bf5f2,
      Math.sin(a) * d,
      -1.08,
      Math.cos(a) * d,
      0.55 + (i % 3) * 0.3,
      0.04,
      0.16,
      sphere,
      { basic: true },
    );
    sp.userData = { baseX: sp.position.x, phase: i * 0.7 };
    sparkleRipples.push(sp);
  }

  // Swaying papel picado garlands & glowing evening lanterns
  for (let j = 0; j < 14; j++) {
    const a = (j * Math.PI * 2) / 14;
    const b = a + (Math.PI * 2) / 14;
    const x1 = 24.5 * Math.sin(a);
    const z1 = 24.5 * Math.cos(a);
    const x2 = 24.5 * Math.sin(b);
    const z2 = 24.5 * Math.cos(b);
    if (z1 > 6 && z2 > 6) continue;

    pad(staticGroup, 0x6f3e56, x1, 2.5, z1, 0.1, 5.0);
    const bulbMat = new T.MeshBasicMaterial({ color: 0xffe993 });
    const bulb = new T.Mesh(sphere, bulbMat);
    bulb.position.set(x1, 5.1, z1);
    bulb.scale.setScalar(0.26);
    boardGroup.add(bulb);
    lanternBulbs.push(bulb);

    for (let k = 1; k < 8; k++) {
      const f = k / 8;
      const flag = new T.Mesh(
        box,
        getMat(TILE_TYPES[(j + k) % 8].color),
      );
      flag.position.set(
        x1 * (1 - f) + x2 * f,
        4.8 - Math.sin(f * Math.PI) * 0.85,
        z1 * (1 - f) + z2 * f,
      );
      flag.scale.set(0.55, 0.65, 0.06);
      flag.rotation.y = -a;
      flag.userData = { baseRotZ: 0, phase: j + k * 0.4 };
      boardGroup.add(flag);
      garlandMeshes.push(flag);
    }
  }

  // Floating petals / confetti motes drifting through the patio
  for (let i = 0; i < 24; i++) {
    const petal = mesh(
      boardGroup,
      [0xff69b4, 0xffe042, 0x80f0ff, 0xff9e74][i % 4],
      0,
      2,
      0,
      0.16,
      0.04,
      0.12,
      sphere,
      { basic: true },
    );
    petal.userData = {
      ang: (i / 24) * Math.PI * 2,
      rad: 6 + (i % 7) * 2.8,
      h: 1.8 + (i % 5) * 0.9,
      spd: 0.14 + (i % 4) * 0.04,
    };
    floatingPetals.push(petal);
  }

  batch(staticGroup);

  // Active Star Piñata + glowing beacon column
  starOrb = new T.Group();
  const core = mesh(starOrb, 0xffcc11, 0, 0, 0, 0.65, 0.85, 0.65, octa, {
    emissive: 0xff8800,
  });
  core.rotation.y = 0.4;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const spike = mesh(
      starOrb,
      [0xff3377, 0x22e092, 0x3ec2ff][k % 3],
      Math.cos(a) * 0.55,
      (k % 2 ? 0.25 : -0.25),
      Math.sin(a) * 0.55,
      0.18,
      0.42,
      0.18,
      cone,
    );
    spike.rotation.z = Math.cos(a) * -1.2;
    spike.rotation.x = Math.sin(a) * 1.2;
  }
  boardGroup.add(starOrb);

  starBeacon = new T.Mesh(
    new T.CylinderGeometry(0.42, 0.95, 11, 16, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffdf42,
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  boardGroup.add(starBeacon);

  setActiveStarSpot(activeStarSpot);
  buildDiceMesh();
}

// ============================================================
// CEREMONY 3D STAGE (Podiums + Spotlight + Giant Trophy)
// ============================================================
let ceremonyBuilt = false;
let ceremonyTrophy = null;
let ceremonySpotCone = null;
let ceremonySpots = [];

export function buildCeremonyStage() {
  if (ceremonyBuilt) return ceremonySpots;
  ceremonyBuilt = true;

  // Festive nighttime patio base
  pad(ceremonyGroup, 0x16244f, 0, -1.2, 0, 90, 1);
  pad(ceremonyGroup, 0x243a73, 0, -0.25, 0, 14, 0.5);
  pad(ceremonyGroup, 0xf2c97a, 0, 0.02, 0, 10.5, 0.08);

  // Decorative arches behind podium
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const x = Math.cos(a) * 8.2;
    const z = Math.sin(a) * 3.8 - 2.6;
    const col = TILE_TYPES[i % 8].color;
    mesh(ceremonyGroup, col, x, 3.8 + Math.sin((i / 10) * Math.PI) * 1.8, z, 0.36, 0.36, 0.36, sphere, {
      basic: true,
    });
  }

  // 4 stepped podiums: [1st center, 2nd left, 3rd right, 4th far right]
  const layout = [
    { x: 0, z: 0.2, h: 2.05, c: 0xffc824, label: "1º" },
    { x: -2.4, z: 0.55, h: 1.4, c: 0xd0d9e8, label: "2º" },
    { x: 2.4, z: 0.55, h: 0.95, c: 0xe08e45, label: "3º" },
    { x: 4.5, z: 0.85, h: 0.52, c: 0x5c8ef0, label: "4º" },
  ];

  ceremonySpots = layout.map((l) => {
    pad(ceremonyGroup, l.c, l.x, l.h * 0.5, l.z, 1.08, l.h);
    pad(ceremonyGroup, 0xfff8e1, l.x, l.h + 0.04, l.z, 0.96, 0.08);
    // Label painted on front of podium
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d");
    g.font = "bold 74px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#183971";
    g.fillText(l.label, 64, 68);
    const tex = new T.CanvasTexture(cv);
    const sign = new T.Mesh(
      new T.PlaneGeometry(0.95, 0.95),
      new T.MeshBasicMaterial({ map: tex, transparent: true }),
    );
    sign.position.set(l.x, Math.max(0.4, l.h * 0.52), l.z + 1.09);
    ceremonyGroup.add(sign);
    return { x: l.x, y: l.h + 0.08, z: l.z };
  });

  // Giant golden trophy floating beside/behind 1st place
  ceremonyTrophy = new T.Group();
  ceremonyTrophy.position.set(0, 4.9, -0.5);
  pad(ceremonyTrophy, 0xffd22b, 0, -0.65, 0, 0.45, 0.16);
  pad(ceremonyTrophy, 0xffb800, 0, -0.35, 0, 0.14, 0.55);
  mesh(ceremonyTrophy, 0xffdf42, 0, 0.25, 0, 0.52, 0.55, 0.52, sphere, {
    emissive: 0xff9900,
  });
  mesh(ceremonyTrophy, 0xffe966, 0, 0.92, 0, 0.28, 0.42, 0.28, octa, {
    emissive: 0xffaa00,
  });
  ceremonyGroup.add(ceremonyTrophy);

  // Spotlight cone
  ceremonySpotCone = new T.Mesh(
    new T.ConeGeometry(2.6, 12, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0xfff3a8,
      transparent: true,
      opacity: 0.16,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  ceremonySpotCone.position.set(0, 6, 0.2);
  ceremonyGroup.add(ceremonySpotCone);

  return ceremonySpots;
}

export function setCeremonySpotlight(x, color = 0xfff3a8) {
  if (!ceremonySpotCone) return;
  ceremonySpotCone.position.x = x;
  ceremonySpotCone.material.color.setHex(color);
}

// ============================================================
// TIME-OF-DAY & LIVE ANIMATION UPDATE
// ============================================================
export function updateWorld(t, dt, round = 1, totalRounds = 3, festivalUntil = 0) {
  // Day -> Sunset -> Festive Verbena Night
  const ratio = totalRounds <= 1 ? 0 : (round - 1) / Math.max(1, totalRounds - 1);
  if (boardGroup.visible) {
    if (ratio < 0.45) {
      scene.background.setHex(0x64ccff);
      sun.color.setHex(0xfff1d6);
      sun.intensity = festivalUntil > t ? 3.1 + Math.sin(t * 7) : 2.1;
      hemi.intensity = 1.55;
      lanternLight.intensity = 0;
    } else if (ratio < 0.85) {
      scene.background.setHex(0xff9c6e);
      sun.color.setHex(0xffbe88);
      sun.intensity = festivalUntil > t ? 2.8 + Math.sin(t * 7) : 1.75;
      hemi.intensity = 1.3;
      lanternLight.intensity = 22;
    } else {
      scene.background.setHex(0x283675);
      sun.color.setHex(0xb8c7ff);
      sun.intensity = festivalUntil > t ? 2.6 + Math.sin(t * 7) : 1.15;
      hemi.intensity = 1.05;
      lanternLight.intensity = 45 + Math.sin(t * 3) * 6;
    }

    // Animate garlands
    for (const f of garlandMeshes) {
      f.rotation.z = Math.sin(t * 2.8 + f.userData.phase) * 0.16;
    }

    // Animate fountain drops
    for (const d of fountainDrops) {
      const p = (t * 0.8 + d.userData.phase) % 1;
      const rad = (d.userData.tier ? 1.4 : 0.65) + p * (d.userData.tier ? 2.3 : 1.9);
      const y = (d.userData.tier ? 2.6 : 3.9) - p * p * 2.6 + Math.sin(p * Math.PI) * 0.7;
      d.position.set(
        Math.cos(d.userData.angle) * rad,
        y,
        Math.sin(d.userData.angle) * rad,
      );
      d.scale.setScalar(0.14 * (1 - p * 0.45));
    }

    // Animate water sparkles
    for (const s of sparkleRipples) {
      s.position.x = s.userData.baseX + Math.sin(t * 1.4 + s.userData.phase) * 0.5;
    }

    // Animate floating petals
    for (const pt of floatingPetals) {
      const a = pt.userData.ang + t * pt.userData.spd;
      pt.position.set(
        Math.cos(a) * pt.userData.rad,
        pt.userData.h + Math.sin(t * 2 + pt.userData.ang) * 0.55,
        Math.sin(a) * pt.userData.rad,
      );
      pt.rotation.set(t * 1.8, t * 2.3, 0);
    }

    // Star piñata pulse & spin
    if (starOrb) {
      starOrb.rotation.y = t * 2.2;
      starOrb.position.y = 2.4 + Math.sin(t * 3.1) * 0.24;
      const s = 1 + Math.sin(t * 4) * 0.08;
      starOrb.scale.setScalar(s);
    }
    if (starBeacon) {
      starBeacon.rotation.y = -t * 0.8;
      starBeacon.material.opacity = 0.16 + 0.08 * Math.sin(t * 3.5);
    }

    // Evening lantern glow
    const night = ratio >= 0.45;
    for (const b of lanternBulbs) {
      b.material.color.setHex(night ? 0xffe870 : 0xfff5cb);
      const sc = night ? 0.3 + Math.sin(t * 4 + b.position.x) * 0.04 : 0.22;
      b.scale.setScalar(sc);
    }

    // Dice animation
    if (diceCube && diceCube.visible) {
      if (diceTimer > 0) {
        diceTimer -= dt;
        diceCube.rotation.x += dt * 13;
        diceCube.rotation.y += dt * 15;
        diceCube.position.y = 3.3 + Math.abs(Math.sin(diceTimer * 10)) * 0.85;
        if (diceTimer <= 0) {
          const r = diceFaceRotations[diceValue] || [0, 0, 0];
          diceCube.rotation.set(r[0], r[1], r[2]);
          diceCube.position.y = 3.1;
        }
      } else {
        diceCube.position.y = 3.05 + Math.sin(t * 4) * 0.1;
      }
    }

    // Rocket animation
    if (rocketMesh && rocketMesh.visible) {
      const u = rocketMesh.userData;
      u.prog += dt * 1.45;
      const f = Math.min(1, u.prog);
      rocketMesh.position.lerpVectors(u.from, u.to, f);
      rocketMesh.position.y += Math.sin(f * Math.PI) * 5.2 + 1.0;
      rocketMesh.lookAt(u.to.x, u.to.y + 1, u.to.z);
      if (f >= 1) {
        rocketMesh.visible = false;
        u.onDone?.();
      }
    }
  }

  if (ceremonyGroup.visible && ceremonyTrophy) {
    ceremonyTrophy.rotation.y = t * 1.3;
    ceremonyTrophy.position.y = 4.9 + Math.sin(t * 2.5) * 0.22;
  }
}

// Utility exports for building minigame arenas
export { sphere, box, disc, cone, octa, CHARACTERS };
