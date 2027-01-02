import { chromium } from "playwright-core";
import { findChrome } from "./chrome.mjs";
import { watchNetwork } from "./network.mjs";

const URL_APP = process.env.BASE_URL || "http://localhost:8173";
const SHOT_PREFIX = process.env.SHOT_PREFIX || "v301_mobile";

const MINIGAME_LABELS = [
  "Rey del Tablón",
  "Piñata Explosiva",
  "Baldosas Locas",
  "Fiebre de Piñatas",
  "Barriles y Corona",
  "Carrera Trampolín",
  "Ritmo del Patio",
  "Cañón de Confeti",
  "Atrapaluz",
];

const browser = await chromium.launch({
  executablePath: findChrome(),
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});

const errors = [];
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

watchNetwork(page, errors);
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("CONSOLE: " + m.text());
});

const tapContains = (text, timeout = 30000) =>
  page.locator("button", { hasText: text }).first().tap({ timeout });
const tapExact = (name, timeout = 30000) =>
  page.getByRole("button", { name, exact: true }).tap({ timeout });
const shot = async (name) => {
  await page.waitForTimeout(420);
  await page.screenshot({
    path: `/tmp/${SHOT_PREFIX}_${name}.jpg`,
    type: "jpeg",
    quality: 80,
  });
};

function assertInsideViewport(box, label, w = 390, h = 844) {
  if (!box) throw new Error(`Falta elemento ${label} en móvil`);
  if (box.x < -1 || box.y < -1 || box.x + box.width > w + 1 || box.y + box.height > h + 1) {
    throw new Error(`${label} fuera del viewport móvil: ${JSON.stringify(box)}`);
  }
}

function overlaps(a, b) {
  return (
    a.x < b.x + b.width - 2 &&
    a.x + a.width > b.x + 2 &&
    a.y < b.y + b.height - 2 &&
    a.y + a.height > b.y + 2
  );
}

try {
  // Capture mobile home, board & map framing first
  await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const title = await page.title();
  if (!title.includes("v3.0.1")) {
    throw new Error("Título móvil inesperado: " + title);
  }
  const meta = await page.evaluate(() => window.__FIESTA__);
  if (!meta || meta.version !== "3.0.1") {
    throw new Error("Versión móvil inesperada: " + JSON.stringify(meta));
  }
  await shot("home");

  await tapExact("Jugar");
  await shot("setup");
  await tapExact("Exprés");
  await tapExact("¡Empezar!");
  await page.getByRole("button", { name: "Lanzar dado", exact: true }).waitFor({ timeout: 30000 });
  await shot("board");
  await tapExact("Ver mapa");
  await shot("map");

  for (let i = 0; i < MINIGAME_LABELS.length; i++) {
    const label = MINIGAME_LABELS[i];
    await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);

    await tapExact("Jugar");
    if (i % 2 === 1) await tapExact("Pipo");
    await tapExact("Arcade");
    if (i === 0) await shot("arcade");
    await tapContains(label);
    await page.getByRole("button", { name: "¡Vamos!", exact: true }).waitFor({ timeout: 30000 });
    await tapExact("¡Vamos!");
    await page.waitForTimeout(600);

    const hudBox = await page.locator(".hud").boundingBox();
    const stickBox = await page.locator(".stick").boundingBox();
    const dashBox = await page.locator(".dash").boundingBox();
    const jumpBox = await page.locator(".jump").boundingBox();

    assertInsideViewport(hudBox, `${label} .hud`);
    assertInsideViewport(stickBox, `${label} .stick`);
    assertInsideViewport(dashBox, `${label} .dash`);
    assertInsideViewport(jumpBox, `${label} .jump`);
    if (overlaps(stickBox, dashBox) || overlaps(stickBox, jumpBox) || overlaps(dashBox, jumpBox)) {
      throw new Error(`${label}: controles táctiles solapados`);
    }

    const cx = stickBox.x + stickBox.width / 2;
    const cy = stickBox.y + stickBox.height / 2;
    await page.touchscreen.tap(cx + 24, cy - 16);
    await page.waitForTimeout(250);
    await page.locator(".jump").tap();
    await page.waitForTimeout(250);
    await page.locator(".dash").tap();
    await shot(`mini_${i}`);

    if (i === 0 || i === 7) {
      await tapExact("Pausa");
      await tapExact("Continuar");
    }

    console.log(`OK móvil [${i + 1}/9]: ${label}`);
  }
} finally {
  await browser.close();
}

if (errors.length) {
  throw new Error("Errores móvil: " + errors.join(" | "));
}
console.log(`OK móvil (${URL_APP}): TODOS los 9 minijuegos verificados con controles táctiles y sin tráfico dinámico.`);
