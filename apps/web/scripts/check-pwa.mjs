/**
 * Confere o que faz o site virar "app" instalável — service worker registrado,
 * manifesto válido e a tela offline respondendo do cache.
 *
 *   npm run build && PORT=3001 npx next start
 *   node scripts/check-pwa.mjs
 *
 * Precisa do build de produção: em desenvolvimento o service worker não é
 * registrado de propósito, para não atrapalhar o hot reload.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3001";

const results = [];
function check(label, ok, detail = "") {
  results.push(ok);
  console.log(`${ok ? "OK   " : "FALHA"} ${label}${detail ? ` — ${detail}` : ""}`);
}

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

try {
  await page.goto(BASE, { waitUntil: "load", timeout: 60000 });

  const registered = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) return true;
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 8000);
      navigator.serviceWorker.ready.then(() => {
        clearTimeout(timer);
        resolve(true);
      });
    });
  });
  check("service worker registra em produção", registered);

  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  check(
    "manifesto tem nome, ícones e display standalone",
    Boolean(
      manifest.name &&
        manifest.short_name &&
        manifest.display === "standalone" &&
        manifest.icons?.some((i) => i.sizes === "512x512") &&
        manifest.icons?.some((i) => i.purpose === "maskable"),
    ),
  );

  const iconResponse = await fetch(`${BASE}/icons/icon-512.png`);
  check(
    "ícone de 512 é servido",
    iconResponse.ok && iconResponse.headers.get("content-type")?.includes("png"),
  );

  const appleTitle = await page
    .locator('meta[name="apple-mobile-web-app-title"]')
    .getAttribute("content");
  check("iOS reconhece o app (meta apple)", appleTitle === "Krypta Barber", appleTitle ?? "");

  // Com a rede derrubada, a navegação precisa cair na tela offline do cache.
  await page.goto(`${BASE}/offline`, { waitUntil: "load", timeout: 60000 });
  await context.setOffline(true);
  await page.goto(`${BASE}/painel/agenda`, { waitUntil: "domcontentloaded" }).catch(() => {});
  const offlineVisible = await page
    .getByText("Você está sem internet")
    .isVisible()
    .catch(() => false);
  check("sem internet o app mostra a tela offline em vez de erro do navegador", offlineVisible);
  await context.setOffline(false);
} finally {
  await browser.close();
}

const failed = results.filter((ok) => !ok).length;
console.log(failed === 0 ? "\nPWA pronto para instalar." : `\n${failed} verificação(ões) falharam.`);
process.exit(failed === 0 ? 0 : 1);
