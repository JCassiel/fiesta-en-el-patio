import * as T from "three";
import { TILE_TYPES } from "./config.js";
import { getTexture, getTileLabelMaterial } from "./textures.js";

const V = T.Vector3;
const sphere = new T.SphereGeometry(1, 12, 9);
const box = new T.BoxGeometry(1, 1, 1);
const disc = new T.CylinderGeometry(1, 1, 1, 24);
const cone = new T.ConeGeometry(1, 1, 12);
const octa = new T.OctahedronGeometry(1, 0);
const pyramid = new T.ConeGeometry(1, 1, 4);
const labelPlane = new T.PlaneGeometry(1.42, 1.42);
const flagPlane = new T.PlaneGeometry(0.66, 0.72);

function makeMesh(parent, matOrColor, x, y, z, w, h = w, d = w, geo = sphere) {
  const mat =
    typeof matOrColor === "number"
      ? new T.MeshLambertMaterial({ color: matOrColor })
      : matOrColor;
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  if (typeof matOrColor === "number") m.userData.disposeMat = true;
  parent.add(m);
  return m;
}

function addTileNode(boardGroup, tiles, x, z, k, padColor = 0xf8d59f) {
  const idx = tiles.length;
  tiles.push({ x, z, k, idx });
  makeMesh(boardGroup, padColor, x, 0.03 + idx * 0.0004, z, 1.82, 0.06, 1.82, disc);
  makeMesh(boardGroup, 0xfff5de, x, 0.13, z, 1.12, 0.2, 1.12, disc);
  makeMesh(boardGroup, TILE_TYPES[k].color, x, 0.24, z, 0.96, 0.08, 0.96, disc);
  const lbl = new T.Mesh(labelPlane, getTileLabelMaterial(k));
  lbl.position.set(x, 0.295, z);
  lbl.rotation.x = -Math.PI / 2;
  boardGroup.add(lbl);
}

function addArrows(boardGroup, tiles, nextMap) {
  const arrowWhite = new T.MeshLambertMaterial({ color: 0xfff8dc });
  const arrowGold = new T.MeshLambertMaterial({ color: 0xffe042 });
  for (let i = 0; i < tiles.length; i++) {
    const a = tiles[i];
    const opts = nextMap[i];
    if (!opts) continue;
    for (const target of [opts.outer, opts.inner]) {
      if (target === undefined) continue;
      const b = tiles[target];
      const arrow = new T.Mesh(cone, target === opts.inner ? arrowGold : arrowWhite);
      arrow.position.set((a.x + b.x) * 0.5, 0.14, (a.z + b.z) * 0.5);
      arrow.scale.set(0.2, 0.42, 0.2);
      arrow.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        new V(b.x - a.x, 0, b.z - a.z).normalize(),
      );
      boardGroup.add(arrow);
    }
  }
}

function addGarland(boardGroup, garlandList, x1, y1, z1, x2, y2, z2, count = 7) {
  const tex = getTexture("papelPicado");
  for (let k = 1; k <= count; k++) {
    const f = k / (count + 1);
    const mat = new T.MeshBasicMaterial({
      color: TILE_TYPES[(k + Math.round(x1 + z1 + 100)) % 8].color,
      map: tex,
      transparent: true,
      alphaTest: 0.25,
      side: T.DoubleSide,
    });
    const flag = new T.Mesh(flagPlane, mat);
    flag.position.set(
      x1 * (1 - f) + x2 * f,
      y1 * (1 - f) + y2 * f - Math.sin(f * Math.PI) * 0.85,
      z1 * (1 - f) + z2 * f,
    );
    flag.rotation.y = Math.atan2(x2 - x1, z2 - z1) + Math.PI / 2;
    flag.userData = { phase: k * 0.45 + x1 * 0.1, disposeMat: true };
    boardGroup.add(flag);
    garlandList.push(flag);
  }
}

// ============================================================
// MAP 1: PATIO COLONIAL (Ring + 3 inner branches + fountain)
// ============================================================
export function buildPatioMap(group) {
  const tiles = [];
  const nextMap = {};
  const starSpots = [6, 17, 29, 37, 40, 43];
  const branches = [
    { entry: 3, exit: 10, first: 32, len: 4 },
    { entry: 14, exit: 21, first: 36, len: 4 },
    { entry: 24, exit: 31, first: 40, len: 4 },
  ];

  // 32 outer ring tiles + 12 inner branch tiles = 44 spacious tiles
  const outerPattern = [0, 2, 0, 0, 3, 1, 0, 5, 4, 7, 0, 2];
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    const isStar = starSpots.includes(i);
    addTileNode(
      group,
      tiles,
      19.2 * Math.sin(a),
      19.2 * Math.cos(a),
      isStar ? 6 : outerPattern[i % outerPattern.length],
    );
    nextMap[i] = { outer: (i + 1) % 32 };
  }

  const brPat = [0, 3, 6, 4];
  branches.forEach((br) => {
    const a = tiles[br.entry];
    const b = tiles[br.exit];
    nextMap[br.entry].inner = br.first;
    for (let j = 1; j <= br.len; j++) {
      const f = j / (br.len + 1);
      const mx = a.x + (b.x - a.x) * f;
      const mz = a.z + (b.z - a.z) * f;
      const pull = 0.72 + Math.sin(f * Math.PI) * -0.16;
      const idx = tiles.length;
      addTileNode(group, tiles, mx * pull, mz * pull, brPat[j - 1], 0xffe4b0);
      nextMap[idx] = { outer: j === br.len ? br.exit : idx + 1 };
    }
  });
  addArrows(group, tiles, nextMap);

  // Textured sea with scrolling caustics
  const waterTex = getTexture("water", 10, 10);
  const seaMat = new T.MeshBasicMaterial({ map: waterTex });
  seaMat.userData = { disposeMat: true };
  makeMesh(group, seaMat, 0, -1.65, 0, 115, 1, 115, disc);

  // Grass & cobble patio island
  const grassMat = new T.MeshLambertMaterial({ map: getTexture("grass", 6, 6) });
  const cobbleMat = new T.MeshLambertMaterial({ map: getTexture("cobble", 4, 4) });
  const talaveraMat = new T.MeshLambertMaterial({ map: getTexture("talavera", 3, 3) });
  const stuccoMat = (col) =>
    new T.MeshLambertMaterial({ color: col, map: getTexture("stucco", 2, 2) });

  makeMesh(group, 0xd47656, 0, -0.64, 0, 27.5, 1.18, 27.5, disc);
  makeMesh(group, grassMat, 0, -0.05, 0, 27.5, 0.12, 27.5, disc);
  makeMesh(group, cobbleMat, 0, -0.01, 0, 12.6, 0.08, 12.6, disc);
  makeMesh(group, talaveraMat, 0, 0.02, 0, 9.6, 0.08, 9.6, disc);

  // Central 3-tier fountain (talavera plaza floor + crisp cream stucco walls)
  for (let i = 0; i < 3; i++) {
    makeMesh(group, 0xfff0cc, 0, i * 1.25 + 0.4, 0, 5.4 - i * 1.65, 0.9, 5.4 - i * 1.65, disc);
    makeMesh(group, 0x3ecbf0, 0, i * 1.25 + 0.87, 0, 5.0 - i * 1.65, 0.12, 5.0 - i * 1.65, disc);
  }
  makeMesh(group, 0xffe29c, 0, 4.1, 0, 0.65, 0.85, 0.65, octa);

  const fountainDrops = [];
  const dropMat = new T.MeshBasicMaterial({ color: 0xc8f7ff });
  for (let i = 0; i < 18; i++) {
    const drop = makeMesh(group, dropMat, 0, 2, 0, 0.16);
    drop.userData = { angle: (i / 18) * Math.PI * 2, phase: Math.random(), tier: i % 2 };
    fountainDrops.push(drop);
  }

  // Trees, flowers & colonial houses on coastal piers
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI * 2) / 36;
    const x = Math.sin(a) * 26.2;
    const z = Math.cos(a) * 26.2;
    makeMesh(group, 0x20795e, x, 0.28, z, 1.05, 0.58, 1.05);
    makeMesh(group, TILE_TYPES[j % 8].color, x, 0.78, z, 0.28);
    if (j % 3 === 0 && z < 10) {
      makeMesh(group, 0x9b5a3e, x * 1.05, 1.15, z * 1.05, 0.28, 2.3, 0.28, disc);
      makeMesh(group, 0x239a5d, x * 1.05, 2.9, z * 1.05, 1.4, 1.65, 1.4);
      makeMesh(group, 0x72db57, x * 1.05 - 0.35, 3.65, z * 1.05, 0.96);
    }
    if (z < 2 && j % 2 === 0) {
      const h = 3.2 + (j % 3) * 1.0;
      const bx = x * 1.38;
      const bz = z * 1.38;
      makeMesh(group, 0xd47656, bx, -0.75, bz, 4.4, 1.3, 4.4, disc);
      makeMesh(group, grassMat, bx, -0.08, bz, 4.2, 0.14, 4.2, disc);
      makeMesh(
        group,
        stuccoMat([0xff9e74, 0xffd166, 0xeb8497, 0x9be2dc][j % 4]),
        bx,
        h * 0.5,
        bz,
        5.2,
        h,
        4.2,
        box,
      );
      makeMesh(group, 0xfff0cc, bx, h + 0.08, bz, 5.5, 0.2, 4.5, box);
      const roof = makeMesh(group, 0xd9553b, bx, h + 1.05, bz, 4.1, 1.75, 3.4, pyramid);
      roof.rotation.y = Math.PI / 4;
      makeMesh(group, 0x3b5998, bx - 1.05, h - 1.05, bz + 2.12, 0.48, 0.78, 0.08, box);
      makeMesh(group, 0x3b5998, bx + 1.05, h - 1.05, bz + 2.12, 0.48, 0.78, 0.08, box);
    }
  }

  // Papel picado garlands & evening lanterns
  const garlands = [];
  const lanternBulbs = [];
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI * 2) / 12;
    const b = a + (Math.PI * 2) / 12;
    const x1 = 24.5 * Math.sin(a);
    const z1 = 24.5 * Math.cos(a);
    const x2 = 24.5 * Math.sin(b);
    const z2 = 24.5 * Math.cos(b);
    if (z1 > 6 && z2 > 6) continue;
    makeMesh(group, 0x6f3e56, x1, 2.5, z1, 0.1, 5.0, 0.1, disc);
    const bulb = makeMesh(
      group,
      new T.MeshBasicMaterial({ color: 0xffe993 }),
      x1,
      5.1,
      z1,
      0.28,
    );
    lanternBulbs.push(bulb);
    addGarland(group, garlands, x1, 4.8, z1, x2, 4.8, z2, 6);
  }

  // Floating petals
  const petals = [];
  for (let i = 0; i < 20; i++) {
    const pt = makeMesh(
      group,
      new T.MeshBasicMaterial({ color: [0xff69b4, 0xffe042, 0x80f0ff, 0xff9e74][i % 4] }),
      0,
      2,
      0,
      0.16,
      0.04,
      0.12,
    );
    pt.userData = {
      ang: (i / 20) * Math.PI * 2,
      rad: 6 + (i % 6) * 2.8,
      h: 1.8 + (i % 5) * 0.9,
      spd: 0.14 + (i % 4) * 0.04,
    };
    petals.push(pt);
  }

  return {
    id: "patio",
    tiles,
    nextMap,
    starSpots,
    mapEventName: "Fuente Generosa",
    themeByProgress(ratio, festival) {
      if (ratio < 0.45) {
        return {
          sky: 0x5dc8ff,
          sunColor: 0xfff1d6,
          sunInt: festival ? 3.1 : 2.1,
          hemiInt: 1.55,
          lanternInt: 0,
          fogColor: 0x8cdbff,
          fogDensity: 0.0045,
          night: false,
        };
      }
      if (ratio < 0.85) {
        return {
          sky: 0xff9c6e,
          sunColor: 0xffbe88,
          sunInt: festival ? 2.8 : 1.75,
          hemiInt: 1.3,
          lanternInt: 24,
          fogColor: 0xffb38d,
          fogDensity: 0.0055,
          night: true,
        };
      }
      return {
        sky: 0x243370,
        sunColor: 0xb8c7ff,
        sunInt: festival ? 2.6 : 1.15,
        hemiInt: 1.05,
        lanternInt: 48,
        fogColor: 0x283878,
        fogDensity: 0.0065,
        night: true,
      };
    },
    updateDecor(t, dt, night) {
      waterTex.offset.x += dt * 0.04;
      waterTex.offset.y += dt * 0.025;
      for (const f of garlands) {
        f.rotation.x = Math.sin(t * 2.8 + f.userData.phase) * 0.22;
      }
      for (const d of fountainDrops) {
        const p = (t * 0.8 + d.userData.phase) % 1;
        const rad = (d.userData.tier ? 1.4 : 0.65) + p * (d.userData.tier ? 2.3 : 1.9);
        const y = (d.userData.tier ? 2.6 : 3.9) - p * p * 2.6 + Math.sin(p * Math.PI) * 0.7;
        d.position.set(Math.cos(d.userData.angle) * rad, y, Math.sin(d.userData.angle) * rad);
      }
      for (const pt of petals) {
        const a = pt.userData.ang + t * pt.userData.spd;
        pt.position.set(
          Math.cos(a) * pt.userData.rad,
          pt.userData.h + Math.sin(t * 2 + pt.userData.ang) * 0.5,
          Math.sin(a) * pt.userData.rad,
        );
        pt.rotation.set(t * 1.8, t * 2.3, 0);
      }
      for (const b of lanternBulbs) {
        b.material.color.setHex(night ? 0xffe870 : 0xfff5cb);
        b.scale.setScalar(night ? 0.34 + Math.sin(t * 4 + b.position.x) * 0.04 : 0.24);
      }
    },
  };
}

// ============================================================
// MAP 2: MERCADO NOCTURNO (Figure-8 twin plazas + Lantern Bridge)
// ============================================================
export function buildMercadoMap(group) {
  const tiles = [];
  const nextMap = {};
  const starSpots = [4, 12, 22, 30, 37, 40];

  // West plaza (0..15) + East plaza (16..31) connected as figure-8 via center bridge
  const wPattern = [0, 3, 2, 0, 6, 4, 0, 1, 5, 0, 7, 2];
  const ePattern = [0, 2, 0, 3, 1, 0, 6, 5, 0, 4, 7, 0];

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    addTileNode(
      group,
      tiles,
      -12.5 + Math.cos(a) * 10.2,
      Math.sin(a) * 11.4,
      starSpots.includes(i) ? 6 : wPattern[i % wPattern.length],
      0xffd27a,
    );
    nextMap[i] = { outer: (i + 1) % 16 };
  }

  for (let i = 0; i < 16; i++) {
    const a = Math.PI - (i / 16) * Math.PI * 2;
    const idx = 16 + i;
    addTileNode(
      group,
      tiles,
      12.5 + Math.cos(a) * 10.2,
      Math.sin(a) * 11.4,
      starSpots.includes(idx) ? 6 : ePattern[i % ePattern.length],
      0xffd27a,
    );
    nextMap[idx] = { outer: i === 15 ? 16 : idx + 1 };
  }

  // Lantern Bridge (32..36): crosses between West tile 0 and East tile 16
  nextMap[0].inner = 32;
  for (let j = 0; j < 5; j++) {
    const idx = tiles.length;
    addTileNode(group, tiles, -2.2 + j * 1.1, j === 2 ? -1.4 : 0, [0, 3, 5, 4, 0][j], 0xff9d4d);
    nextMap[idx] = { outer: j === 4 ? 16 : idx + 1 };
  }
  // Return Alley (37..40): East tile 24 back toward West tile 8
  nextMap[24].inner = 37;
  for (let j = 0; j < 4; j++) {
    const idx = tiles.length;
    addTileNode(group, tiles, 10.5 - j * 7.0, 12.2 + (j % 2 ? 1.8 : 0), [6, 2, 0, 6][j], 0xff9d4d);
    nextMap[idx] = { outer: j === 3 ? 8 : idx + 1 };
  }
  // Make bridge two-way exit shortcuts
  nextMap[16].inner = 32;

  addArrows(group, tiles, nextMap);

  // Dark moonlit night cobble & water moat
  const nightTex = getTexture("nightCobble", 8, 8);
  const cobbleMat = new T.MeshLambertMaterial({ map: nightTex });
  const woodMat = new T.MeshLambertMaterial({ map: getTexture("wood", 3, 2) });
  const awningMat = new T.MeshLambertMaterial({ map: getTexture("awning", 2, 1) });
  const awningAlt = new T.MeshLambertMaterial({ map: getTexture("awningFair", 2, 1) });

  makeMesh(group, 0x0f1a3d, 0, -1.65, 0, 115, 1, 115, disc);
  makeMesh(group, 0x453054, -12.5, -0.65, 0, 14.5, 1.15, 14.5, disc);
  makeMesh(group, 0x453054, 12.5, -0.65, 0, 14.5, 1.15, 14.5, disc);
  makeMesh(group, cobbleMat, -12.5, -0.05, 0, 14.2, 0.14, 14.2, disc);
  makeMesh(group, cobbleMat, 12.5, -0.05, 0, 14.2, 0.14, 14.2, disc);

  // Central wooden lantern bridge deck
  makeMesh(group, woodMat, 0, -0.1, 0, 11.5, 0.35, 5.2, box);
  makeMesh(group, woodMat, 0, -0.1, 12.4, 24.5, 0.32, 4.4, box);

  // Market stalls with striped awnings around both plazas
  const stalls = [
    [-12.5, 0],
    [12.5, 0],
  ];
  stalls.forEach(([ox, oz], pIdx) => {
    // Glowing central brazier / lantern sculpture
    makeMesh(group, 0x6b3a2c, ox, 0.65, oz, 1.8, 1.3, 1.8, disc);
    makeMesh(
      group,
      new T.MeshBasicMaterial({ color: 0xffa836 }),
      ox,
      1.75,
      oz,
      1.05,
      1.1,
      1.05,
      octa,
    );
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.3;
      const sx = ox + Math.cos(a) * 14.8;
      const sz = oz + Math.sin(a) * 14.8;
      if (Math.abs(sx) < 6.5 || (sz > 9 && Math.abs(sx) < 16)) continue;
      makeMesh(group, 0x5c3624, sx, 1.0, sz, 3.2, 2.0, 2.2, box);
      const roof = makeMesh(group, (s + pIdx) % 2 ? awningMat : awningAlt, sx, 2.6, sz, 3.8, 0.9, 2.8, pyramid);
      roof.rotation.y = Math.PI / 4;
      makeMesh(
        group,
        new T.MeshBasicMaterial({ color: 0xffe46b }),
        sx,
        1.65,
        sz + (sz > 0 ? -1.2 : 1.2),
        0.35,
      );
    }
  });

  // Hanging night lanterns & garlands
  const garlands = [];
  const lanternBulbs = [];
  for (let i = -3; i <= 3; i++) {
    const x = i * 4.2;
    makeMesh(group, 0x59374b, x, 2.5, -2.5, 0.1, 5.0, 0.1, disc);
    const bulb = makeMesh(
      group,
      new T.MeshBasicMaterial({ color: 0xffd14d }),
      x,
      5.1,
      -2.5,
      0.42,
    );
    lanternBulbs.push(bulb);
    if (i < 3) addGarland(group, garlands, x, 4.9, -2.5, x + 4.2, 4.9, -2.5, 4);
  }

  // Warm floating fireflies / lantern sparks
  const fireflies = [];
  for (let i = 0; i < 28; i++) {
    const ff = makeMesh(
      group,
      new T.MeshBasicMaterial({ color: i % 3 === 0 ? 0xff9f40 : 0xffe86e }),
      0,
      2,
      0,
      0.13,
    );
    ff.userData = {
      ox: (Math.random() - 0.5) * 32,
      oz: (Math.random() - 0.5) * 18,
      oy: 1.4 + Math.random() * 2.8,
      ph: Math.random() * Math.PI * 2,
    };
    fireflies.push(ff);
  }

  return {
    id: "mercado",
    tiles,
    nextMap,
    starSpots,
    mapEventName: "Regateo del Mercado",
    themeByProgress(_ratio, festival) {
      return {
        sky: 0x161c46,
        sunColor: 0xffcb88,
        sunInt: festival ? 2.6 : 1.15,
        hemiInt: 1.1,
        lanternInt: 65,
        fogColor: 0x1a2052,
        fogDensity: 0.0085,
        night: true,
      };
    },
    updateDecor(t) {
      for (const f of garlands) {
        f.rotation.x = Math.sin(t * 2.5 + f.userData.phase) * 0.2;
      }
      for (const ff of fireflies) {
        ff.position.set(
          ff.userData.ox + Math.sin(t * 1.1 + ff.userData.ph) * 1.4,
          ff.userData.oy + Math.sin(t * 2.2 + ff.userData.ph) * 0.55,
          ff.userData.oz + Math.cos(t * 0.9 + ff.userData.ph) * 1.2,
        );
        const s = 0.09 + 0.06 * Math.sin(t * 5 + ff.userData.ph);
        ff.scale.setScalar(s);
      }
      for (const b of lanternBulbs) {
        b.scale.setScalar(0.38 + Math.sin(t * 3.8 + b.position.x) * 0.05);
      }
    },
  };
}

// ============================================================
// MAP 3: AZOTEA DE LA FERIA (Rectangular terrace + Ferris Wheel)
// ============================================================
export function buildAzoteaMap(group) {
  const tiles = [];
  const nextMap = {};
  const starSpots = [5, 13, 21, 29, 34, 38];

  // Rectangular rooftop perimeter (0..31) — 8 per side
  const sidePts = [];
  for (let i = 0; i < 8; i++) sidePts.push([-16 + i * 4.5, 12]); // south
  for (let i = 0; i < 8; i++) sidePts.push([20, 12 - i * 3.4]); // east
  for (let i = 0; i < 8; i++) sidePts.push([16 - i * 4.5, -15]); // north
  for (let i = 0; i < 8; i++) sidePts.push([-20, -12 + i * 3.4]); // west

  const pat = [0, 7, 2, 0, 3, 5, 1, 4, 0, 6];
  sidePts.forEach(([x, z], i) => {
    addTileNode(
      group,
      tiles,
      x,
      z,
      starSpots.includes(i) ? 6 : pat[i % pat.length],
      0xffd6e7,
    );
    nextMap[i] = { outer: (i + 1) % 32 };
  });

  // Two high fairground sky-bridges crossing the rooftop
  // Bridge A: south tile 3 -> north tile 20
  nextMap[3].inner = 32;
  for (let j = 0; j < 4; j++) {
    const idx = tiles.length;
    addTileNode(group, tiles, -2.5, 6.2 - j * 4.6, [0, 6, 3, 5][j], 0x99f0ff);
    nextMap[idx] = { outer: j === 3 ? 20 : idx + 1 };
  }
  // Bridge B: east tile 11 -> west tile 28
  nextMap[11].inner = 36;
  for (let j = 0; j < 4; j++) {
    const idx = tiles.length;
    addTileNode(group, tiles, 11.5 - j * 7.8, 0.5, [0, 4, 6, 7][j], 0x99f0ff);
    nextMap[idx] = { outer: j === 3 ? 28 : idx + 1 };
  }

  addArrows(group, tiles, nextMap);

  // Rooftop sky sea & sunset clouds
  const waterTex = getTexture("water", 8, 8);
  makeMesh(group, 0x3b3578, 0, -4.5, 0, 120, 1, 120, disc);
  const deckTex = getTexture("checker", 10, 8);
  const deckMat = new T.MeshLambertMaterial({ map: deckTex });
  const awningFair = new T.MeshLambertMaterial({ map: getTexture("awningFair", 2, 1) });
  const awningRed = new T.MeshLambertMaterial({ map: getTexture("awning", 2, 1) });

  makeMesh(group, 0xd86b82, 0, -0.75, 0, 48, 1.4, 36, box);
  makeMesh(group, deckMat, 0, -0.05, 0, 46, 0.14, 34, box);
  // Decorative rooftop parapet wall
  makeMesh(group, 0xfff0d4, 0, 0.25, -17.2, 47, 0.8, 0.6, box);
  makeMesh(group, 0xfff0d4, -23.2, 0.25, 0, 0.6, 0.8, 35, box);
  makeMesh(group, 0xfff0d4, 23.2, 0.25, 0, 0.6, 0.8, 35, box);

  // Carnival tents in corners
  [
    [-19, -15, awningFair],
    [19, -15, awningRed],
  ].forEach(([tx, tz, mat]) => {
    makeMesh(group, 0xfff3d6, tx, 1.4, tz, 4.2, 2.8, 4.2, disc);
    const roof = makeMesh(group, mat, tx, 3.8, tz, 5.2, 2.4, 5.2, cone);
    makeMesh(group, 0xffdf38, tx, 5.1, tz, 0.42);
    roof.rotation.y = 0.2;
  });

  // Giant rotating 3D Ferris Wheel behind north edge
  const wheelRoot = new T.Group();
  wheelRoot.position.set(0, 9.2, -20.5);
  const rim = new T.Mesh(
    new T.TorusGeometry(8.5, 0.36, 10, 28),
    new T.MeshLambertMaterial({ color: 0xffdf38, emissive: 0xff8800, emissiveIntensity: 0.35 }),
  );
  wheelRoot.add(rim);
  const spokes = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new T.Mesh(box, new T.MeshLambertMaterial({ color: 0xffffff }));
    spoke.scale.set(0.2, 17, 0.2);
    spoke.rotation.z = a;
    wheelRoot.add(spoke);
    const cabin = new T.Mesh(
      box,
      new T.MeshLambertMaterial({ color: TILE_TYPES[i % 8].color }),
    );
    cabin.scale.set(1.6, 1.6, 1.4);
    cabin.position.set(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 0);
    wheelRoot.add(cabin);
    spokes.push(cabin);
  }
  group.add(wheelRoot);
  // Wheel support legs
  makeMesh(group, 0x1e3a73, -3.5, 4.5, -20.5, 0.6, 10.5, 0.6, box).rotation.z = -0.32;
  makeMesh(group, 0x1e3a73, 3.5, 4.5, -20.5, 0.6, 10.5, 0.6, box).rotation.z = 0.32;

  // Garlands across the terrace
  const garlands = [];
  addGarland(group, garlands, -19, 5.2, -12, 19, 5.2, -12, 10);
  addGarland(group, garlands, -20, 4.8, 0, -2, 4.8, 0, 6);
  addGarland(group, garlands, 2, 4.8, 0, 20, 4.8, 0, 6);

  // Floating pastel clouds & balloons
  const floaters = [];
  for (let i = 0; i < 10; i++) {
    const c = makeMesh(
      group,
      new T.MeshBasicMaterial({ color: i % 2 ? 0xffd2b8 : 0xffe4ec }),
      -30 + i * 7,
      6 + (i % 3) * 2.5,
      -28 - (i % 4) * 5,
      2.6,
      1.2,
      1.8,
    );
    c.userData = { baseX: c.position.x, spd: 0.4 + (i % 3) * 0.2, ph: i };
    floaters.push(c);
  }

  return {
    id: "azotea",
    tiles,
    nextMap,
    starSpots,
    mapEventName: "Boleto de la Rueda",
    themeByProgress(ratio, festival) {
      return {
        sky: ratio > 0.65 ? 0x5c3e8f : 0xff8c66,
        sunColor: ratio > 0.65 ? 0xffb38a : 0xffe0a3,
        sunInt: festival ? 3.0 : 1.9,
        hemiInt: 1.35,
        lanternInt: ratio > 0.5 ? 38 : 14,
        fogColor: ratio > 0.65 ? 0x6b4b9c : 0xffab8a,
        fogDensity: 0.0055,
        night: ratio > 0.65,
      };
    },
    updateDecor(t, dt) {
      waterTex.offset.x += dt * 0.02;
      wheelRoot.rotation.z = t * 0.34;
      for (const cabin of spokes) {
        cabin.rotation.z = -wheelRoot.rotation.z;
      }
      for (const f of garlands) {
        f.rotation.x = Math.sin(t * 3.0 + f.userData.phase) * 0.2;
      }
      for (const fl of floaters) {
        fl.position.x = fl.userData.baseX + Math.sin(t * 0.22 * fl.userData.spd + fl.userData.ph) * 4;
      }
    },
  };
}

export function buildMapById(mapId, group) {
  if (mapId === "mercado") return buildMercadoMap(group);
  if (mapId === "azotea") return buildAzoteaMap(group);
  return buildPatioMap(group);
}
