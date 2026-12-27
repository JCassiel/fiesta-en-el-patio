import { watchNetwork } from "./network.mjs";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
let p = await browser.newPage({
  viewport: { width: 760, height: 460 },
  hasTouch: true,
});
let errors = [];
watchNetwork(p, errors);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() == "error") errors.push(m.text());
});
let finished = false;
let click = async (text) =>
    p
      .getByRole("button", { name: text, exact: true })
      .click({ timeout: 40000 }),
  shot = async (n) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/" + n + ".jpg" });
  };
await p.goto("http://localhost:8173");
await shot("home");
await click("Jugar");
await shot("setup");
await click("Exprés");
await click("¡Empezar!");
await click("Ver mapa");
await shot("map");
await click("Acercar");
await shot("turn");
await click("Lanzar dado");
for (let i = 0; i < 260; i++) {
  let body = await p.locator("main").innerText();
  if (i % 10 === 0) console.log(body.slice(-85));
  if (body.includes("Exterior")) await click("Interior · ★ en 4");
  if (body.includes("Comprar")) await click("Pasar");
  if (body.includes("¡Vamos!")) {
    await click("¡Vamos!");
    await p.keyboard.down("ArrowUp");
    await p.keyboard.press("Space");
    await shot("arena");
    await p.keyboard.up("ArrowUp");
  }
  if (body.includes("Fin del reto")) {
    await shot("scores");
    await click("Continuar");
    finished = true;
    await shot("win");
    console.log(await p.locator("main").innerText());
    break;
  }
  await p.waitForTimeout(700);
}
await browser.close();
if (!finished || errors.length) throw Error("Recorrido incompleto " + errors);
