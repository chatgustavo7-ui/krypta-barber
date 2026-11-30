/**
 * Percorre o produto num navegador de verdade: agendamento pelo link público e
 * o mesmo horário aparecendo no painel do barbeiro.
 *
 *   node scripts/e2e-smoke.mjs
 *
 * Precisa do servidor de desenvolvimento e do banco semeado.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOP = "barbearia-vertice";
const OWNER = {
  email: process.env.OWNER_EMAIL ?? "marcos@vertice.com.br",
  password: process.env.OWNER_PASSWORD ?? "barbeiro123",
};
const SHOTS = "scripts/.screenshots";

const customer = {
  name: "Cliente Teste Playwright",
  phone: `4599${String(Date.now()).slice(-7)}`,
};

mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(label, ok, detail = "") {
  results.push({ label, ok, detail });
  console.log(`${ok ? "OK   " : "FALHA"} ${label}${detail ? ` — ${detail}` : ""}`);
}

const browser = await chromium.launch();

try {
  // ---------------------------------------------------------------- landing
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto(BASE, { waitUntil: "networkidle" });
  check(
    "landing carrega com a proposta principal",
    await page.getByRole("heading", { level: 1 }).isVisible(),
  );
  await page.screenshot({ path: `${SHOTS}/01-landing.png`, fullPage: true });

  // ------------------------------------------------------- agendamento público
  await page.goto(`${BASE}/b/${SHOP}`, { waitUntil: "networkidle" });
  check("página da barbearia abre", await page.getByText("Barbearia Vértice").first().isVisible());

  await page.getByRole("button", { name: /Corte masculino/ }).click();
  await page.waitForTimeout(1200);

  const slots = page.locator("button").filter({ hasText: /^\d{2}:\d{2}$/ });

  // A barbearia fecha em alguns dias da semana, então o teste anda pela tira de
  // datas até achar um dia aberto — como um cliente faria.
  const dayButtons = page.locator('button:has(span:text-matches("^\\\\d{2}$"))');
  let slotCount = await slots.count();
  let dayOffset = 0;
  for (let i = 1; slotCount === 0 && i < (await dayButtons.count()); i++) {
    await dayButtons.nth(i).click();
    await page.waitForTimeout(1200);
    slotCount = await slots.count();
    dayOffset = i;
  }

  const bookedDay = new Date();
  bookedDay.setDate(bookedDay.getDate() + dayOffset);
  const bookedDayISO = `${bookedDay.getFullYear()}-${String(bookedDay.getMonth() + 1).padStart(2, "0")}-${String(bookedDay.getDate()).padStart(2, "0")}`;

  check("motor de disponibilidade devolve horários", slotCount > 0, `${slotCount} horário(s)`);
  await page.screenshot({ path: `${SHOTS}/02-agendamento-horarios.png`, fullPage: true });

  if (slotCount === 0) throw new Error("sem horários para seguir o teste");

  const chosenTime = (await slots.first().innerText()).trim();
  await slots.first().click();

  await page.getByLabel("Nome").fill(customer.name);
  await page.getByLabel("WhatsApp").fill(customer.phone);
  await page.screenshot({ path: `${SHOTS}/03-agendamento-dados.png`, fullPage: true });

  await page.getByRole("button", { name: /Confirmar/ }).click();
  await page.waitForTimeout(2500);

  const confirmed = await page.getByText("Horário confirmado!").isVisible().catch(() => false);
  check("agendamento é confirmado para o cliente", confirmed, `horário ${chosenTime}`);
  await page.screenshot({ path: `${SHOTS}/04-agendamento-confirmado.png`, fullPage: true });

  // ------------------------------------------------------------------ painel
  const panel = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  panel.on("pageerror", (e) => errors.push(String(e)));

  await panel.goto(`${BASE}/entrar`, { waitUntil: "networkidle" });
  await panel.getByLabel("E-mail").fill(OWNER.email);
  await panel.getByLabel("Senha").fill(OWNER.password);
  await panel.getByRole("button", { name: "Entrar" }).click();
  await panel.waitForURL("**/painel**", { timeout: 15000 });
  check("login do barbeiro leva ao painel", panel.url().includes("/painel"));
  await panel.screenshot({ path: `${SHOTS}/05-painel.png`, fullPage: true });

  await panel.goto(`${BASE}/painel/agenda?dia=${bookedDayISO}`, {
    waitUntil: "networkidle",
  });
  const appeared = await panel.getByText(customer.name).first().isVisible().catch(() => false);
  check(
    "agendamento do cliente aparece na agenda do barbeiro",
    appeared,
    `dia ${bookedDayISO} às ${chosenTime}`,
  );
  await panel.screenshot({ path: `${SHOTS}/06-agenda.png`, fullPage: true });

  for (const [name, path] of [
    ["clientes", "/painel/clientes"],
    ["servicos", "/painel/servicos"],
    ["equipe", "/painel/equipe"],
    ["relatorios", "/painel/relatorios"],
    ["configuracoes", "/painel/configuracoes"],
    ["assinatura", "/painel/assinatura"],
  ]) {
    await panel.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    const heading = await panel.getByRole("heading", { level: 1 }).isVisible();
    check(`painel: ${name}`, heading);
    await panel.screenshot({ path: `${SHOTS}/07-${name}.png`, fullPage: true });
  }

  // o cliente novo precisa ter entrado no CRM sozinho
  await panel.goto(`${BASE}/painel/clientes?q=Playwright`, { waitUntil: "networkidle" });
  check(
    "cliente do agendamento online entrou no CRM",
    await panel.getByText(customer.name).first().isVisible().catch(() => false),
  );

  // ------------------------------------------------------------------ mobile
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mobile.goto(`${BASE}/b/${SHOP}`, { waitUntil: "networkidle" });
  const scrollWidth = await mobile.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  check("página de agendamento não rola na horizontal no celular", !scrollWidth);
  await mobile.screenshot({ path: `${SHOTS}/08-mobile-agendamento.png`, fullPage: true });

  // ---------------------------------------------------------------- manifesto
  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  const iconsOk = manifest.icons?.length >= 2;
  const maskable = manifest.icons?.some((i) => i.purpose === "maskable");
  check(
    "manifest do PWA está completo",
    Boolean(manifest.name && manifest.start_url && iconsOk && maskable && manifest.display === "standalone"),
    `${manifest.icons?.length ?? 0} ícones`,
  );

  check("nenhum erro de JavaScript nas telas visitadas", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(
  failed.length === 0
    ? `\nTudo passou (${results.length} verificações). Telas em ${SHOTS}/`
    : `\n${failed.length} de ${results.length} falharam.`,
);
process.exit(failed.length === 0 ? 0 : 1);
