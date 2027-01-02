import * as T from "three";
import { CHARACTERS } from "./config.js";
import { getTexture } from "./textures.js";

const sphere = new T.SphereGeometry(1, 14, 10);
const disc = new T.CylinderGeometry(1, 1, 1, 20);
const cone = new T.ConeGeometry(1, 1, 10);
const octa = new T.OctahedronGeometry(1, 0);
const box = new T.BoxGeometry(1, 1, 1);
const mats = new Map();

function getMat(color, opts = {}) {
  const texKey = opts.plush ? "plush" : "";
  const key = `${color}_${opts.emissive || 0}_${texKey}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new T.MeshLambertMaterial({
        color,
        ...(opts.plush ? { map: getTexture("plush", 2, 2) } : {}),
        ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: 0.45 } : {}),
      }),
    );
  }
  return mats.get(key);
}

function addPart(parent, color, x, y, z, w, h = w, d = w, geo = sphere, opts) {
  const m = new T.Mesh(geo, getMat(color, opts));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}

export function createActor(charIndex, targetScene) {
  const ch = CHARACTERS[charIndex];
  const root = new T.Group();
  const body = new T.Group();
  const face = new T.Group();
  const ears = [];
  const arms = [];
  const feet = [];
  const eyes = [];
  const brows = [];
  const dark = 0x351933;
  const cream = 0xfff2cd;
  const c = ch.color;

  root.add(body);
  body.add(face);
  face.position.y = 0.96;

  // Ground contact shadow
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x1d1140,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadow = new T.Mesh(disc, shadowMat);
  shadow.position.set(0, 0.015, 0);
  shadow.scale.set(0.54, 0.01, 0.54);
  root.add(shadow);

  // Torso & plush belly
  addPart(body, c, 0, 0.47, 0, 0.42, 0.45, 0.36, sphere, { plush: true });
  addPart(body, cream, 0, 0.44, 0.2, 0.31, 0.33, 0.17, sphere, { plush: true });

  // Scarf with animated tail
  addPart(body, ch.scarf, 0, 0.69, 0, 0.47, 0.125, 0.41);
  const scarfTail = addPart(body, ch.scarf, 0.3, 0.56, -0.22, 0.11, 0.26, 0.08);
  scarfTail.rotation.set(0.4, 0, 0.5);
  addPart(body, ch.scarf, 0.28, 0.55, 0.28, 0.11, 0.2, 0.08).rotation.z = 0.5;

  // Head with plush texture
  addPart(face, c, 0, 0, 0, 0.6, 0.49, 0.51, sphere, { plush: true });

  for (const s of [-1, 1]) {
    if (charIndex === 0) {
      const ear = new T.Group();
      ear.position.set(0.37 * s, 0.32, 0);
      addPart(ear, c, 0, 0.14, 0, 0.23, 0.48, 0.18, cone, { plush: true }).rotation.z = -s * 0.24;
      addPart(ear, 0xffb39a, 0, 0.12, 0.09, 0.13, 0.28, 0.08, cone).rotation.z = -s * 0.24;
      face.add(ear);
      ears.push(ear);
    }
    if (charIndex === 1) {
      const ear = new T.Group();
      ear.position.set(0.24 * s, 0.38, 0);
      addPart(ear, c, 0, 0.22, 0, 0.17, 0.52, 0.15, sphere, { plush: true }).rotation.z = -s * 0.2;
      addPart(ear, 0xffb1ce, 0, 0.22, 0.08, 0.09, 0.38, 0.06).rotation.z = -s * 0.2;
      face.add(ear);
      ears.push(ear);
    }
    if (charIndex === 2) {
      const bump = addPart(face, c, 0.29 * s, 0.32, 0, 0.24, 0.24, 0.24, sphere, { plush: true });
      ears.push(bump);
    }
    if (charIndex === 3) {
      const tuft = addPart(face, c, s * 0.075, 0.48, 0, 0.075, 0.18, 0.075, sphere, { plush: true });
      tuft.rotation.z = -s * 0.48;
      ears.push(tuft);
    }

    if (charIndex !== 2) {
      addPart(face, cream, 0.13 * s, -0.13, 0.39, 0.25, 0.19, 0.12, sphere, { plush: true });
    }

    const ey = charIndex === 2 ? 0.32 : 0.055;
    const ez = charIndex === 2 ? 0.2 : 0.46;
    const eye = addPart(face, dark, 0.235 * s, ey, ez, 0.074, 0.108, 0.05);
    addPart(face, 0xffffff, 0.235 * s - 0.017, ey + 0.044, ez + 0.044, 0.025);
    eyes.push(eye);

    // Expressive eyebrows
    const brow = addPart(face, dark, 0.235 * s, ey + 0.16, ez + 0.02, 0.13, 0.028, 0.03, box);
    brows.push(brow);

    // Blush cheeks
    addPart(face, 0xff858c, s * 0.36, -0.07, 0.4, 0.09, 0.048, 0.026);

    // Arms & feet
    arms.push(addPart(body, c, 0.41 * s, 0.46, 0, 0.135, 0.22, 0.14, sphere, { plush: true }));
    feet.push(
      addPart(
        body,
        charIndex === 3 ? 0xff871a : c,
        s * 0.185,
        0.14,
        0.09,
        0.175,
        0.14,
        0.22,
        sphere,
        { plush: true },
      ),
    );
  }

  // Mouth & nose/beak
  const mouth = addPart(face, dark, 0, -0.168, 0.52, 0.092, 0.078, 0.026);
  addPart(
    face,
    charIndex === 3 ? 0xff8d00 : charIndex === 1 ? 0xf96794 : dark,
    0,
    -0.073,
    0.52,
    charIndex === 3 ? 0.165 : 0.074,
    0.052,
    0.052,
  );

  // Fox fluffy tail or bunny puff tail
  if (charIndex === 0) {
    const tail = new T.Group();
    tail.position.set(0.18, 0.42, -0.35);
    addPart(tail, c, 0, 0.16, -0.12, 0.2, 0.42, 0.2, sphere, { plush: true }).rotation.x = -0.6;
    addPart(tail, cream, 0, 0.34, -0.28, 0.14, 0.18, 0.14, sphere, { plush: true });
    body.add(tail);
  } else if (charIndex === 1) {
    addPart(body, cream, 0, 0.32, -0.36, 0.18, 0.18, 0.18, sphere, { plush: true });
  }

  // Stun stars halo
  const stunGroup = new T.Group();
  stunGroup.position.y = 1.76;
  stunGroup.visible = false;
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3;
    const star = addPart(
      stunGroup,
      0xffe042,
      Math.cos(ang) * 0.49,
      0,
      Math.sin(ang) * 0.49,
      0.11,
      0.11,
      0.11,
      octa,
      { emissive: 0xffaa00 },
    );
    star.rotation.z = 0.5;
  }
  root.add(stunGroup);

  // Leader 3D Golden Crown
  const crown = new T.Group();
  crown.position.y = 1.68;
  crown.visible = false;
  addPart(crown, 0xffcc1a, 0, 0, 0, 0.28, 0.08, 0.28, disc, {
    emissive: 0xff9900,
  });
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 2;
    addPart(
      crown,
      0xffdf40,
      Math.cos(ang) * 0.2,
      0.13,
      Math.sin(ang) * 0.2,
      0.08,
      0.19,
      0.08,
      cone,
      { emissive: 0xffaa00 },
    );
  }
  addPart(crown, 0xff2b68, 0, 0.06, 0.26, 0.055, 0.055, 0.055, octa);
  root.add(crown);

  // Human player ground ring
  const ring = new T.Mesh(
    new T.RingGeometry(0.56, 0.72, 28),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: T.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  root.add(ring);

  if (targetScene) targetScene.add(root);

  return {
    charIndex,
    id: charIndex,
    name: ch.name,
    color: ch.color,
    hex: ch.hex,
    trait: ch.trait,
    botBias: ch.botBias,
    root,
    body,
    shadow,
    stunGroup,
    crown,
    ring,
    vel: new T.Vector3(),
    y: 0,
    vy: 0,
    grounded: true,
    tiltX: 0,
    tiltZ: 0,
    squash: 0,
    tumble: 0,
    run: 0,
    mood: 0,
    stunUntil: 0,
    boostUntil: 0,
    boostCool: 0,
    invulnUntil: 0,
    respawnUntil: 0,
    hitFlash: 0,
    resetPhysics() {
      this.vel.set(0, 0, 0);
      this.y = 0;
      this.vy = 0;
      this.grounded = true;
      this.tiltX = 0;
      this.tiltZ = 0;
      this.squash = 0;
      this.tumble = 0;
      this.run = 0;
      this.mood = 0;
      this.stunUntil = 0;
      this.boostUntil = 0;
      this.boostCool = 0;
      this.invulnUntil = 0;
      this.respawnUntil = 0;
      this.hitFlash = 0;
      body.scale.set(1, 1, 1);
      body.rotation.set(0, 0, 0);
      body.position.set(0, 0, 0);
      stunGroup.visible = false;
    },
    pose(t, dt = 0.016, jumpExtra = 0) {
      const stunned = t < this.stunUntil;
      const boosting = t < this.boostUntil;
      const wave = Math.sin(t * 16) * this.run;

      this.squash *= Math.exp(-dt * 12);
      if (!stunned) {
        this.tumble *= Math.exp(-dt * 10);
      } else {
        this.tumble += dt * 11;
      }

      const stretch = 1 + this.squash * 0.4 + (boosting ? 0.16 : 0);
      const wide = 1 / Math.sqrt(Math.max(0.55, stretch));
      body.scale.set(wide, stretch, wide);

      const bounce = this.mood > 0 ? 0.36 * Math.abs(Math.sin(t * 7.8)) : 0;
      const idleBob = 0.032 * (1 + Math.sin(t * 4.2 + charIndex));
      const runBob = 0.098 * Math.abs(wave) * (this.grounded ? 1 : 0.25);

      body.position.y = jumpExtra + bounce + idleBob + runBob;

      const targetTiltX = stunned
        ? Math.sin(this.tumble) * 0.58
        : boosting
          ? 0.44
          : this.mood < 0
            ? 0.3
            : this.run * 0.22;
      const targetTiltZ = stunned
        ? Math.cos(this.tumble * 0.85) * 0.58
        : Math.sin(t * 11) * this.run * 0.11;

      this.tiltX += (targetTiltX - this.tiltX) * Math.min(1, dt * 12);
      this.tiltZ += (targetTiltZ - this.tiltZ) * Math.min(1, dt * 12);
      body.rotation.x = this.tiltX;
      body.rotation.z = this.tiltZ;

      face.rotation.x = -0.28;
      face.rotation.z = Math.sin(t * 3 + charIndex) * 0.07;

      ears.forEach((e, idx) => {
        if (charIndex === 0 || charIndex === 1) {
          e.rotation.x = -Math.abs(this.vy) * 0.035 + wave * 0.16 * (idx ? 1 : -1);
        }
      });

      scarfTail.rotation.x = 0.4 + this.run * 0.65 + Math.sin(t * 13 + charIndex) * 0.2;

      const blink = this.mood < 0 || stunned || (t + charIndex * 1.1) % 4.1 < 0.11;
      arms.forEach((a, k) => {
        const s = k ? 1 : -1;
        a.rotation.z = s * (this.mood > 0 ? 2.4 : boosting ? 1.2 : stunned ? 1.6 : 0.35);
        a.position.y = this.mood > 0 ? 0.84 : stunned ? 0.68 : 0.46;
        a.rotation.x = stunned ? Math.sin(t * 22 + k * 2) * 0.75 : wave * s * 1.15;
        feet[k].position.z = 0.09 + wave * s * 0.22;
        feet[k].position.y = 0.14 + Math.max(0, wave * s) * 0.08;
        eyes[k].scale.y = blink ? 0.02 : boosting ? 0.13 : 0.108;
        // Show expressive eyebrows only during intense emotions (dash / dizzy / sad)
        brows[k].visible = boosting || stunned || this.mood < 0;
        brows[k].rotation.z = boosting ? -s * 0.36 : s * 0.32;
        brows[k].position.y = (charIndex === 2 ? 0.47 : 0.22);
      });
      mouth.scale.y = this.mood < 0 || stunned ? 0.025 : this.mood > 0 || boosting ? 0.13 : 0.068;

      stunGroup.visible = stunned;
      if (stunned) stunGroup.rotation.y = t * 5.2;

      if (crown.visible) {
        crown.rotation.y = t * 1.8;
        crown.position.y = 1.68 + bounce + 0.05 * Math.sin(t * 5);
      }

      if (this.y >= 0) {
        shadow.position.y = 0.018 - this.y;
        const sc = Math.max(0.28, 1 - this.y * 0.14);
        shadow.scale.set(0.54 * sc, 0.01, 0.54 * sc);
        shadow.visible = true;
      } else {
        shadow.visible = false;
      }
      shadowMat.opacity = Math.max(0.08, 0.28 - this.y * 0.04);

      if (ring.visible) {
        ring.position.y = Math.max(0.03, 0.03 - this.y);
        const s = 1 + 0.07 * Math.sin(t * 6);
        ring.scale.set(s, s, 1);
      }
    },
  };
}
