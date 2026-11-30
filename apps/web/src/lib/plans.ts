/**
 * Planos vendidos aos barbeiros. Preço em centavos, como tudo no sistema.
 * Os IDs batem com o enum `Plan` do banco.
 */
export const PLANS = [
  {
    id: "ESSENCIAL" as const,
    name: "Essencial",
    priceCents: 4900,
    tagline: "Para quem corta sozinho.",
    highlight: false,
    features: [
      "Agenda online 24h com link próprio",
      "1 profissional",
      "Ficha e histórico de clientes ilimitados",
      "Relatório de faturamento e ticket médio",
      "Sinal e Pix na sua conta do Mercado Pago",
      "App no celular e no computador",
    ],
  },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];

export const TRIAL_DAYS = 14;

export function planById(id: PlanId) {
  const plan = PLANS.find((p) => p.id === id);
  if (!plan) throw new Error("Plano indisponível para contratação.");
  return plan;
}
