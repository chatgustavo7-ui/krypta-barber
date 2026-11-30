/**
 * Tira foto de telas específicas para revisão visual.
 *
 *   node scripts/shot.mjs /privacidade /termos
 *   BASE_URL=https://barber.krypta.online node scripts/shot.mjs /
 *
 * Com LOGIN=1 entra no painel antes, para alcançar as telas autenticadas.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "scripts/.screenshots";
const paths = process.argv.slice(2);
const width = Number(process.env.WIDTH ?? 1280);

if (paths.length === 0) {
  console.error("uso: node scripts/shot.mjs <caminho> [caminho...]");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width, height: 900 },
  isMobile: width < 600,
  hasTouch: width < 600,
});
const page = await context.newPage();

const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

if (process.env.LOGIN === "1") {
  await page.goto(`${BASE}/entrar`, { waitUntil: "load" });
  await page.getByLabel("E-mail").fill(process.env.OWNER_EMAIL ?? "marcos@vertice.com.br");
  await page.getByLabel("Senha").fill(process.env.OWNER_PASSWORD ?? "barbeiro123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/painel**", { timeout: 20000 });
}

for (const path of paths) {
  const nome = path.replace(/[^a-z0-9]/gi, "-").replace(/^-|-$/g, "") || "home";
  await page.goto(`${BASE}${path}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1200);
  const file = `${OUT}/shot-${nome}-${width}.png`;
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
}

if (errors.length) {
  console.log("\nErros no console:");
  for (const e of errors.slice(0, 5)) console.log("  " + e.slice(0, 200));
}

await browser.close();
