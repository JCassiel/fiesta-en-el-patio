import * as T from "three";
import { TILE_TYPES } from "./config.js";

const cache = new Map();

function makeCanvas(size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
}

function finalize(canvas, repeatX = 1, repeatY = 1, transparent = false) {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else if (!transparent) {
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function getTexture(kind, repeatX = 1, repeatY = 1) {
  const key = `${kind}_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  let tex;
  if (kind === "talavera") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#fff8e8";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#19489a";
    g.lineWidth = 4;
    g.strokeRect(4, 4, 120, 120);
    // Corner petals
    g.fillStyle = "#1d5ec4";
    for (const [cx, cy] of [
      [0, 0],
      [128, 0],
      [0, 128],
      [128, 128],
    ]) {
      g.beginPath();
      g.arc(cx, cy, 26, 0, Math.PI * 2);
      g.fill();
    }
    // Central rosette
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.save();
      g.translate(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26);
      g.rotate(a);
      g.fillStyle = i % 2 ? "#e46a34" : "#1c5ec4";
      g.beginPath();
      g.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#f7be2c";
    g.beginPath();
    g.arc(64, 64, 12, 0, Math.PI * 2);
    g.fill();
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "cobble") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#c99f74";
    g.fillRect(0, 0, 128, 128);
    const rows = 4;
    const cols = 4;
    const rh = 128 / rows;
    const cw = 128 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const shade = Math.floor((hash(col + 10, r + 5) - 0.5) * 28);
        g.fillStyle = `rgb(${232 + shade},${194 + shade},${145 + shade})`;
        const x = col * cw + off + 3;
        const y = r * rh + 3;
        g.beginPath();
        g.roundRect(x, y, cw - 6, rh - 6, 7);
        g.fill();
      }
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "nightCobble") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#22294a";
    g.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 16;
      for (let col = -1; col <= 4; col++) {
        const shade = Math.floor((hash(col + 3, r + 9) - 0.5) * 24);
        g.fillStyle = `rgb(${68 + shade},${74 + shade},${112 + shade})`;
        g.beginPath();
        g.roundRect(col * 32 + off + 2, r * 32 + 2, 28, 28, 6);
        g.fill();
      }
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "wood") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#c98546";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4; i++) {
      const y = i * 32;
      g.fillStyle = i % 2 ? "#d69452" : "#bc7a3e";
      g.fillRect(0, y, 128, 30);
      g.fillStyle = "#7a4620";
      g.fillRect(0, y + 30, 128, 2);
      g.strokeStyle = "rgba(92,48,18,0.28)";
      g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(0, y + 6 + k * 6);
        g.bezierCurveTo(42, y + 4 + k * 6, 84, y + 10 + k * 6, 128, y + 6 + k * 6);
        g.stroke();
      }
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "grass") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#72cb6e";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      const x = hash(i, 1) * 128;
      const y = hash(i, 2) * 128;
      g.fillStyle = i % 3 === 0 ? "#8ce07f" : i % 3 === 1 ? "#59b55c" : "#64c261";
      g.beginPath();
      g.ellipse(x, y, 6, 3, hash(i, 3) * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Tiny flowers
    for (let i = 0; i < 8; i++) {
      const x = hash(i + 40, 4) * 128;
      const y = hash(i + 40, 5) * 128;
      g.fillStyle = ["#fff3a1", "#ffffff", "#ffb3d1"][i % 3];
      g.beginPath();
      g.arc(x, y, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "water") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#19b2c4";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(186,252,255,0.22)";
    g.lineWidth = 4;
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const y = 14 + i * 21;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(32, y - 8, 96, y + 8, 128, y);
      g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,0.16)";
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.arc(hash(i + 20, 3) * 128, hash(i + 20, 9) * 128, 2.0, 0, Math.PI * 2);
      g.fill();
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "stucco") {
    const [c, g] = makeCanvas(64);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 120; i++) {
      const a = 0.04 + hash(i, 5) * 0.07;
      g.fillStyle = i % 2 ? `rgba(255,240,210,${a})` : `rgba(120,80,60,${a})`;
      g.fillRect(hash(i, 1) * 64, hash(i, 2) * 64, 4, 4);
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "plush") {
    const [c, g] = makeCanvas(64);
    g.fillStyle = "#f7f7f7";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 180; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.05)";
      g.fillRect(hash(i, 11) * 64, hash(i, 12) * 64, 2, 2);
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "awning" || kind === "awningFair") {
    const [c, g] = makeCanvas(128);
    const colA = kind === "awning" ? "#e53e56" : "#7c3aed";
    const colB = kind === "awning" ? "#fff7e0" : "#ffde59";
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? colA : colB;
      g.fillRect(i * 16, 0, 16, 128);
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "bullseye") {
    const [c, g] = makeCanvas(128);
    const rings = [
      [62, "#ff3b5c"],
      [48, "#ffffff"],
      [34, "#ff3b5c"],
      [20, "#ffffff"],
      [10, "#ffce26"],
    ];
    g.clearRect(0, 0, 128, 128);
    for (const [r, col] of rings) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(64, 64, r, 0, Math.PI * 2);
      g.fill();
    }
    tex = finalize(c, 1, 1, true);
  } else if (kind === "turboStrip") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#16b879";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#e8ff64";
    g.lineWidth = 14;
    g.lineCap = "round";
    for (let y = 24; y <= 104; y += 40) {
      g.beginPath();
      g.moveTo(20, y + 16);
      g.lineTo(64, y - 10);
      g.lineTo(108, y + 16);
      g.stroke();
    }
    tex = finalize(c, repeatX, repeatY);
  } else if (kind === "papelPicado") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 128, 108);
    // Scalloped bottom
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(16 + i * 32, 108, 14, 0, Math.PI * 2);
      g.fill();
    }
    // Cut-out floral diamond
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.moveTo(64, 28);
    g.lineTo(90, 56);
    g.lineTo(64, 84);
    g.lineTo(38, 56);
    g.closePath();
    g.fill();
    for (const [cx, cy] of [
      [22, 24],
      [106, 24],
      [22, 86],
      [106, 86],
    ]) {
      g.beginPath();
      g.arc(cx, cy, 8, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
    tex = finalize(c, 1, 1, true);
  } else if (kind === "checker") {
    const [c, g] = makeCanvas(128);
    g.fillStyle = "#ffdca0";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#f2b866";
    g.fillRect(0, 0, 64, 64);
    g.fillRect(64, 64, 64, 64);
    tex = finalize(c, repeatX, repeatY);
  } else {
    const [c, g] = makeCanvas(64);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    tex = finalize(c, repeatX, repeatY);
  }

  cache.set(key, tex);
  return tex;
}

export function getTileLabelMaterial(typeIdx) {
  const key = `tileLabel_${typeIdx}`;
  if (cache.has(key)) return cache.get(key);
  const [c, g] = makeCanvas(128);
  g.clearRect(0, 0, 128, 128);
  // Subtle inner decorative ring
  g.strokeStyle = "rgba(255,255,255,0.6)";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.stroke();
  g.font = "bold 66px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(18,32,68,0.28)";
  g.fillText(TILE_TYPES[typeIdx].sym, 64, 71);
  g.fillStyle = "#ffffff";
  g.fillText(TILE_TYPES[typeIdx].sym, 64, 66);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true });
  cache.set(key, mat);
  return mat;
}

export function getDiceFaceTexture(val) {
  const key = `dice_${val}`;
  if (cache.has(key)) return cache.get(key);
  const [c, g] = makeCanvas(128);
  g.fillStyle = "#fffaf0";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#183971";
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(6, 6, 116, 116, 20);
  g.stroke();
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
    g.arc(x, y, 12.5, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}
