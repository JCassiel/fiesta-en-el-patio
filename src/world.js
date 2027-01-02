import * as T from "three";
import { TILE_TYPES, CHARACTERS } from "./config.js";
import { getTexture, getDiceFaceTexture } from "./textures.js";
import { buildMapById } from "./maps.js";

export const V = T.Vector3;
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(44, 1, 0.1, 240);
export const boardGroup = new T.Group();
export const arenaGroup = new T.Group();
export const ceremonyGroup = new T.Group();

export const sun = new T.DirectionalLight(0xfff0d4, 2.1);
export const hemi = new T.HemisphereLight(0xfff9f2, 0xffd1e6, 1.55);
export const lanternLight = new T.PointLight(0xffb65a, 0, 75, 1.1);

export let renderer;

export const sphere = new T.SphereGeometry(1, 12, 9);
export const box = new T.BoxGeometry(1, 1, 1);
export const disc = new T.CylinderGeometry(1, 1, 1, 24);
export const cone = new T.ConeGeometry(1, 1, 12);
export const octa = new T.OctahedronGeometry(1, 0);
const mats = new Map();

export function getMat(color, opts = {}) {
  const key = `${color}_${opts.emissive || 0}_${opts.basic ? 1 : 0}_${opts.tex || ""}`;
  if (!mats.has(key)) {
    const tex = opts.tex ? getTexture(opts.tex, opts.repX || 1, opts.repY || 1) : null;
    mats.set(
      key,
      opts.basic
        ? new T.MeshBasicMaterial({
            color,
            ...(tex ? { map: tex } : {}),
            transparent: opts.opacity !== undefined,
            opacity: opts.opacity ?? 1,
          })
        : new T.MeshLambertMaterial({
            color,
            ...(tex ? { map: tex } : {}),
            ...(opts.emissive
              ? { emissive: opts.emissive, emissiveIntensity: 0.55 }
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

export function pad(r, c, x, y, z, w, h, opts) {
  return mesh(r, c, x, y, z, w, h, w, disc, opts);
}

export function clearGroup(group) {
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    if (child.traverse) {
      child.traverse((o) => {
        if (o.userData?.disposeGeo && o.geometry) o.geometry.dispose();
        if (o.userData?.disposeMat && o.material) {
          if (Array.isArray(o.material)) o.material.forEach((mm) => mm.dispose());
          else o.material.dispose();
        }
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
  scene.background = new T.Color(0x5dc8ff);
  scene.fog = new T.FogExp2(0x8cdbff, 0.0045);
  scene.add(boardGroup, arenaGroup, ceremonyGroup, hemi, sun, lanternLight);
  sun.position.set(-10, 22, 12);
  lanternLight.position.set(0, 7.5, 0);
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
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.aspect = aspect;
  camera.fov =
    aspect < 1
      ? Math.min(62, 44 / Math.pow(Math.max(0.45, aspect), 0.42))
      : 44;
  camera.updateProjectionMatrix();
}

// ============================================================
// ACTIVE MAP STATE (supports switching among 3 maps cleanly)
// ============================================================
export let currentMap = null;
export let currentMapId = "patio";
export let tiles = [];
export let starSpots = [];
export let activeStarSpot = 6;

let starOrb = null;
let starBeacon = null;
let diceCube = null;
let diceTimer = 0;
let diceValue = 1;
let rocketMesh = null;

export function getNextOptions(pos) {
  return currentMap?.nextMap?.[pos] || { outer: (pos + 1) % Math.max(1, tiles.length) };
}

export function stepsToTile(fromPos, targetPos, maxDepth = 45) {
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

export function setActiveStarSpot(spotTileIndex) {
  activeStarSpot = spotTileIndex;
  const t = tiles[spotTileIndex];
  if (starOrb && t) {
    starOrb.position.set(t.x, 2.35, t.z);
    starBeacon.position.set(t.x, 5.5, t.z);
  }
}

export function buildDiceMesh() {
  if (diceCube && diceCube.parent === boardGroup) return diceCube;
  const order = [3, 4, 1, 6, 2, 5];
  const matsDice = order.map(
    (v) => new T.MeshLambertMaterial({ map: getDiceFaceTexture(v) }),
  );
  diceCube = new T.Mesh(new T.BoxGeometry(0.98, 0.98, 0.98), matsDice);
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
  rocketMesh = new T.Group();
  const nose = mesh(rocketMesh, 0xff2b55, 0, 0, 0.45, 0.22, 0.22, 0.45, cone);
  nose.rotation.x = Math.PI / 2;
  mesh(rocketMesh, 0xffec40, 0, 0, 0, 0.18, 0.18, 0.55, box);
  const flame = mesh(rocketMesh, 0xff7700, 0, 0, -0.42, 0.16, 0.16, 0.34, cone, {
    emissive: 0xff5500,
  });
  flame.rotation.x = -Math.PI / 2;
  boardGroup.add(rocketMesh);
  rocketMesh.visible = true;
  rocketMesh.userData = {
    from: fromPos.clone(),
    to: toPos.clone(),
    prog: 0,
    onDone,
  };
}

export function loadBoardMap(mapId) {
  if (currentMap && currentMapId === mapId && tiles.length) return currentMap;
  clearGroup(boardGroup);
  currentMapId = mapId;
  currentMap = buildMapById(mapId, boardGroup);
  tiles = currentMap.tiles;
  starSpots = currentMap.starSpots;
  activeStarSpot = starSpots[0];

  // Star Piñata + vertical beacon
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
      k % 2 ? 0.25 : -0.25,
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
  diceCube = null;
  rocketMesh = null;
  buildDiceMesh();
  applyTheme(0, false);
  return currentMap;
}

export function applyTheme(ratio, festival) {
  if (!currentMap) return;
  const th = currentMap.themeByProgress(ratio, festival);
  scene.background.setHex(th.sky);
  sun.color.setHex(th.sunColor);
  sun.intensity = th.sunInt;
  hemi.intensity = th.hemiInt;
  lanternLight.intensity = th.lanternInt;
  if (scene.fog) {
    scene.fog.color.setHex(th.fogColor);
    scene.fog.density = th.fogDensity;
  }
  return th.night;
}

// ============================================================
// CEREMONY 3D STAGE (Textured talavera & wood podiums + trophy)
// ============================================================
let ceremonyBuilt = false;
let ceremonyTrophy = null;
let ceremonySpotCone = null;
let ceremonySpots = [];

export function buildCeremonyStage() {
  if (ceremonyBuilt) return ceremonySpots;
  ceremonyBuilt = true;

  pad(ceremonyGroup, 0x16244f, 0, -1.2, 0, 95, 1);
  pad(ceremonyGroup, 0x243a73, 0, -0.25, 0, 14.5, 0.5, { tex: "nightCobble", repX: 5, repY: 5 });
  pad(ceremonyGroup, 0xffffff, 0, 0.02, 0, 10.6, 0.08, { tex: "talavera", repX: 4, repY: 4 });

  // Glowing decorative festoon arch
  for (let i = 0; i < 13; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    const x = Math.cos(a) * 8.4;
    const z = Math.sin(a) * 3.8 - 2.6;
    const col = TILE_TYPES[i % 8].color;
    mesh(
      ceremonyGroup,
      col,
      x,
      3.9 + Math.sin((i / 12) * Math.PI) * 2.0,
      z,
      0.34,
      0.34,
      0.34,
      sphere,
      { basic: true },
    );
  }

  const layout = [
    { x: 0, z: 0.2, h: 2.05, c: 0xffc824, label: "1º" },
    { x: -2.4, z: 0.55, h: 1.4, c: 0xd0d9e8, label: "2º" },
    { x: 2.4, z: 0.55, h: 0.95, c: 0xe08e45, label: "3º" },
    { x: 4.5, z: 0.85, h: 0.52, c: 0x5c8ef0, label: "4º" },
  ];

  ceremonySpots = layout.map((l) => {
    pad(ceremonyGroup, l.c, l.x, l.h * 0.5, l.z, 1.08, l.h);
    pad(ceremonyGroup, 0xfff8e1, l.x, l.h + 0.04, l.z, 0.96, 0.08);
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

  ceremonyTrophy = new T.Group();
  ceremonyTrophy.position.set(0, 4.95, -0.5);
  pad(ceremonyTrophy, 0xffd22b, 0, -0.65, 0, 0.45, 0.16);
  pad(ceremonyTrophy, 0xffb800, 0, -0.35, 0, 0.14, 0.55);
  mesh(ceremonyTrophy, 0xffdf42, 0, 0.25, 0, 0.52, 0.55, 0.52, sphere, {
    emissive: 0xff9900,
  });
  mesh(ceremonyTrophy, 0xffe966, 0, 0.92, 0, 0.28, 0.42, 0.28, octa, {
    emissive: 0xffaa00,
  });
  ceremonyGroup.add(ceremonyTrophy);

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
// LIVE ANIMATION UPDATE
// ============================================================
export function updateWorld(t, dt, round = 1, totalRounds = 3, festivalUntil = 0) {
  const ratio = totalRounds <= 1 ? 0 : (round - 1) / Math.max(1, totalRounds - 1);
  if (boardGroup.visible && currentMap) {
    const night = applyTheme(ratio, festivalUntil > t);
    currentMap.updateDecor(t, dt, night);

    if (starOrb) {
      starOrb.rotation.y = t * 2.2;
      starOrb.position.y = 2.4 + Math.sin(t * 3.1) * 0.24;
      starOrb.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
    }
    if (starBeacon) {
      starBeacon.rotation.y = -t * 0.8;
      starBeacon.material.opacity = 0.16 + 0.08 * Math.sin(t * 3.5);
    }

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

    if (rocketMesh && rocketMesh.visible) {
      const u = rocketMesh.userData;
      u.prog += dt * 1.4;
      const f = Math.min(1, u.prog);
      rocketMesh.position.lerpVectors(u.from, u.to, f);
      rocketMesh.position.y += Math.sin(f * Math.PI) * 5.2 + 1.0;
      rocketMesh.lookAt(u.to.x, u.to.y + 1, u.to.z);
      if (f >= 1) {
        rocketMesh.visible = false;
        const done = u.onDone;
        boardGroup.remove(rocketMesh);
        rocketMesh = null;
        done?.();
      }
    }
  }

  if (ceremonyGroup.visible && ceremonyTrophy) {
    ceremonyTrophy.rotation.y = t * 1.3;
    ceremonyTrophy.position.y = 4.95 + Math.sin(t * 2.5) * 0.22;
  }
}

export { CHARACTERS };
