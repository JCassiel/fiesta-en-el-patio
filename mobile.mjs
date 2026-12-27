import { watchNetwork } from "./network.mjs";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
let errors = [];
watchNetwork(p, errors);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const tap = (name) => p.getByRole("button", { name, exact: true }).tap(),
  shot = (name) => p.screenshot({ path: "/tmp/" + name + ".jpg" });
for (let [i, game] of ["Lluvia de fuego", "Corona viajera"].entries()) {
  await p.goto("http://localhost:8173");
  await shot("movil");
  await tap("Jugar");
  await tap("Pipo");
  await tap("Arcade");
  await tap(game);
  await tap("¡Vamos!");
  let box = await p.locator(".stick").boundingBox();
  await p.touchscreen.tap(box.x + 80, box.y + 40);
  await tap("Impulso");
  await shot("reto" + i);
  await tap("Pausa");
  await tap("Continuar");
  console.log(game, errors);
}
await browser.close();
if (errors.length) throw Error(errors.join());
