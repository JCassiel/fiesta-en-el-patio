import { chromium } from "playwright-core";
import { findChrome } from "./chrome.mjs";
import { watchNetwork } from "./network.mjs";

const browser = await chromium.launch({
  executablePath: findChrome(),
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  watchNetwork(p, errors);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.clock.install();
  await p.goto("http://localhost:8173/clasico.html");
  await p.getByRole("button", { name: /Jugar/ }).click();
  await p.getByLabel(/Personas/).selectOption("2");
  await p.getByRole("button", { name: /Elegir personajes/ }).click();
  for (let i = 0; i < 2; i++)
    await p.locator("button:has(.avatar)").first().click();
  await p.getByRole("button", { name: /Tirar dado/ }).click();
  await p.clock.runFor(60000);
  if (errors.length) throw Error(errors.join());
  console.log("Clásico, dos jugadores, 60 s simulados sin tráfico dinámico");
} finally {
  await browser.close();
}
