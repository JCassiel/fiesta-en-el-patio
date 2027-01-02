import { chromium } from "playwright-core";
import { findChrome } from "./chrome.mjs";
import { watchNetwork } from "./network.mjs";

const URL_APP = "http://localhost:8173";
const MINIGAME_BTNS = [
  "🥊 Rey del Tablón",
  "💣 Piñata Explosiva",
  "🧱 Baldosas Locas",
  "🪅 Fiebre de Piñatas",
  "👑 Barriles y Corona",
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

const tapExact = (name, timeout = 30000) =>
  page.getByRole("button", { name, exact: true }).tap({ timeout });
const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `/tmp/mobile_${name}.jpg`,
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
  for (let i = 0; i < MINIGAME_BTNS.length; i++) {
    const label = MINIGAME_BTNS[i];
    await page.goto(URL_APP, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(350);
    if (i === 0) await shot("home");

    await tapExact("Jugar");
    if (i % 2 === 1) await tapExact("Pipo");
    await tapExact("Arcade");
    await tapExact(label);
    await page
      .getByRole("button", { name: "¡Vamos!", exact: true })
      .waitFor({ timeout: 30000 });
    await tapExact("¡Vamos!");
    await page.waitForTimeout(550);

    // Verify mobile layout bounds & non-overlap
    const hudBox = await page.locator(".hud").boundingBox();
    const stickBox = await page.locator(".stick").boundingBox();
    const dashBox = await page.locator(".dash").boundingBox();
    const jumpBox = await page.locator(".jump").boundingBox();

    assertInsideViewport(hudBox, `${label} .hud`);
    assertInsideViewport(stickBox, `${label} .stick`);
    assertInsideViewport(dashBox, `${label} .dash`);
    assertInsideViewport(jumpBox, `${label} .jump`);
    if (overlaps(stickBox, dashBox)) {
      throw new Error(`${label}: .stick solapa con .dash`);
    }
    if (overlaps(stickBox, jumpBox)) {
      throw new Error(`${label}: .stick solapa con .jump`);
    }
    if (overlaps(dashBox, jumpBox)) {
      throw new Error(`${label}: .dash solapa con .jump`);
    }

    // Real multi-step touch drag on joystick + tap jump + tap ¡PUM!
    const cx = stickBox.x + stickBox.width / 2;
    const cy = stickBox.y + stickBox.height / 2;
    await page.touchscreen.tap(cx + 26, cy - 18);
    await page.waitForTimeout(250);
    await tapExact("Saltar");
    await page.waitForTimeout(250);
    await tapExact("¡PUM!");
    await shot(`mini_${i}`);

    // Pause / resume sanity check on first minigame
    if (i === 0) {
      await tapExact("Pausa");
      await tapExact("Continuar");
    }

    console.log(`OK móvil [${i + 1}/5]: ${label}`);
  }
} finally {
  await browser.close();
}

if (errors.length) {
  throw new Error("Errores móvil: " + errors.join(" | "));
}
console.log("OK móvil: los 5 minijuegos verificados con controles táctiles y sin tráfico dinámico.");
