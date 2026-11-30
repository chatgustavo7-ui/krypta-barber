import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Assinatura do `state` que vai e volta do Mercado Pago no OAuth.
 *
 * Sem isso, um terceiro poderia induzir o barbeiro a autorizar a conta dele
 * para outra barbearia — e o dinheiro dos cortes passaria a cair no lugar
 * errado. O prazo curto limita a janela de reuso de um link vazado.
 */
const TTL_MINUTES = 15;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET não configurado.");
  return value;
}

export function signOAuthState(tenantId: string) {
  const expiresAt = Date.now() + TTL_MINUTES * 60 * 1000;
  const payload = `${tenantId}.${expiresAt}`;
  const mac = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

/** Devolve o id da barbearia, ou `null` se a assinatura não bater ou vencer. */
export function readOAuthState(state: string): string | null {
  const [tenantId, expiresAt, mac] = state.split(".");
  if (!tenantId || !expiresAt || !mac) return null;

  const expected = createHmac("sha256", secret())
    .update(`${tenantId}.${expiresAt}`)
    .digest("base64url");

  const a = Buffer.from(expected);
  const b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expiresAt) < Date.now()) return null;

  return tenantId;
}
