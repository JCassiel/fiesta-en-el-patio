import { chromium } from "playwright-core";
import { findChrome } from "./chrome.mjs";
import { watchNetwork } from "./network.mjs";

const URL_APP = process.env.BASE_URL || "http://localhost:8173";
const SHOT_PREFIX = process.env.SHOT_PREFIX || "v301_desktop";
const QUICK = process.env.QUICK === "1";

const browser = await chromium.launch({
  executablePath: findChrome(),
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});

const errors = [];
const page = await browser.newPage({
  viewport: { width: 1280, height: 720 },
  hasTouch: false,
});

watchNetwork(page, errors);
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("CONSOLE: " + m.text());
});

const clickExact = async (text, timeout = 30000) => {
  await page.getByRole("button", { name: text, exact: true }).click({ timeout });
};
const clickContains = async (text, timeout = 30000) => {
  await page.locator("button", { hasText: text }).first().click({ timeout });
};
const shot = async (name) => {
  await page.waitForTimeout(450);
  await page.screenshot({
    path: `/tmp/${SHOT_PREFIX}_${name}.jpg`,
    type: "jpeg",
    quality: 82,
  });
};

let sawBoard = false;
let sawMini = false;
let sawCeremony = false;
let finished = false;

try {
  await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  const title = await page.title();
  if (!title.includes("v3.0.1")) {
    throw new Error("Título inesperado: " + title);
  }
  const meta = await page.evaluate(() => window.__FIESTA__);
  if (!meta || meta.version !== "3.0.1") {
    throw new Error("Versión inesperada: " + JSON.stringify(meta));
  }
  await shot("home");

  await clickExact("Jugar");
  await shot("setup");

  // Preview all 3 maps and desktop Cañón de Confeti
  if (!QUICK) {
    await clickExact("Arcade");
    await clickContains("Cañón de Confeti");
    await page.getByRole("button", { name: "¡Vamos!", exact: true }).waitFor({ timeout: 30000 });
    await clickExact("¡Vamos!");
    await page.waitForTimeout(550);
    await page.keyboard.press("Space");
    await shot("cannon");

    await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    await clickExact("Jugar");
    await clickContains("Patio");
    await page.waitForTimeout(350);
    await clickExact("Exprés");
    await clickExact("¡Empezar!");
    await page.getByRole("button", { name: "Lanzar dado", exact: true }).waitFor({ timeout: 45000 });
    await shot("patio");
    await clickExact("Ver mapa");
    await shot("patio_map");

    // Test Azotea de la Feria board
    await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    await clickExact("Jugar");
    await clickContains("Azotea");
    await clickExact("Exprés");
    await clickExact("¡Empezar!");
    await page.getByRole("button", { name: "Lanzar dado", exact: true }).waitFor({ timeout: 45000 });
    await shot("azotea");
    await clickExact("Ver mapa");
    await shot("azotea_map");

    // Full Express playthrough on Mercado Nocturno
    await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    await clickExact("Jugar");
  }

  await clickContains("Mercado");
  await clickExact("Exprés");
  await clickExact("¡Empezar!");

  await page.getByRole("button", { name: "Lanzar dado", exact: true }).waitFor({ timeout: 45000 });
  sawBoard = true;
  await shot("mercado");
  await clickExact("Ver mapa");
  await shot("map");
  await clickExact("Acercar");
  await clickExact("Lanzar dado");

  for (let i = 0; i < 420; i++) {
    const state = await page.evaluate(() => ({
      phase: window.__FIESTA__?.phase,
      mini: window.__FIESTA__?.minigameName,
      text: document.querySelector("main")?.innerText || "",
      buttons: Array.from(document.querySelectorAll("main button"))
        .filter((b) => !b.disabled)
        .map((b) => b.innerText.trim()),
    }));

    if (i % 20 === 0) {
      console.log(`[desktop i=${i} phase=${state.phase}] btns=${state.buttons.join(" | ")}`);
    }

    const branchBtn = state.buttons.find((b) => b.includes("Atajo"));
    if (branchBtn) {
      await clickExact(branchBtn);
      continue;
    }

    const starBtn = state.buttons.find((b) => b.startsWith("Comprar ★"));
    if (starBtn) {
      await clickExact(starBtn);
      continue;
    }

    if ((state.text.includes("Tienda") || state.text.includes("Puesto")) && state.buttons.includes("Pasar")) {
      await clickExact("Pasar");
      continue;
    }

    if (state.buttons.includes("¡Vamos!")) {
      await clickExact("¡Vamos!");
      sawMini = true;
      await page.keyboard.down("KeyW");
      await page.keyboard.down("KeyD");
      await page.waitForTimeout(800);
      await page.keyboard.press("Space");
      await page.waitForTimeout(550);
      await page.keyboard.press("ShiftLeft");
      await shot("mini");
      await page.keyboard.up("KeyW");
      await page.keyboard.up("KeyD");
      await page.keyboard.down("KeyA");
      await page.waitForTimeout(800);
      await page.keyboard.press("Space");
      await page.keyboard.up("KeyA");
      continue;
    }

    if (state.phase === "play") {
      if (i % 4 === 0) {
        await page.keyboard.down("KeyS");
        await page.waitForTimeout(300);
        await page.keyboard.press("Space");
        await page.keyboard.up("KeyS");
      } else if (i % 4 === 2) {
        await page.keyboard.down("KeyD");
        await page.waitForTimeout(300);
        await page.keyboard.press("ShiftLeft");
        await page.keyboard.up("KeyD");
      }
      await page.waitForTimeout(550);
      continue;
    }

    if (state.text.includes("Fin del reto") && state.buttons.includes("Continuar")) {
      await clickExact("Continuar");
      continue;
    }

    if (state.phase === "ceremony") {
      sawCeremony = true;
      if (state.buttons.includes("Revelar premios")) {
        await clickExact("Revelar premios");
        continue;
      }
      if (state.buttons.includes("Siguiente")) {
        await clickExact("Siguiente");
        continue;
      }
      if (state.buttons.includes("Jugar de nuevo")) {
        await shot("ceremony");
        finished = true;
        console.log("CEREMONY FINAL:", state.text.replace(/\s+/g, " ").trim());
        break;
      }
    }

    await page.waitForTimeout(500);
  }
} finally {
  await browser.close();
}

if (!sawBoard || !sawMini || !sawCeremony || !finished) {
  throw new Error(
    `Recorrido desktop incompleto: board=${sawBoard} mini=${sawMini} ceremony=${sawCeremony} finished=${finished}`,
  );
}
if (errors.length) {
  throw new Error("Errores desktop: " + errors.join(" | "));
}
console.log(`OK escritorio (${URL_APP}): 3 mapas + partida Exprés + ceremonia 3D sin errores ni tráfico dinámico.`);
