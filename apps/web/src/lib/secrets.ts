import "server-only";

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Cifragem dos segredos de terceiros guardados no banco.
 *
 * O caso concreto é o token do Mercado Pago do barbeiro: com ele em mãos dá
 * para cobrar em nome dele. Um dump do banco — backup vazado, acesso indevido —
 * não pode ser suficiente para isso, então o token só existe cifrado em repouso
 * e a chave mora fora do banco, no ambiente do servidor.
 */

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

function key() {
  // Chave própria, separada da de sessão: girar uma não deve invalidar a outra.
  const raw = process.env.PAYMENTS_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      "PAYMENTS_ENCRYPTION_KEY não configurada — sem ela não dá para guardar credencial de pagamento.",
    );
  }
  // HKDF normaliza qualquer tamanho de entrada para os 32 bytes do AES-256.
  return Buffer.from(hkdfSync("sha256", raw, "krypta-barber", "payment-credentials", 32));
}

export function canEncryptSecrets() {
  return Boolean(process.env.PAYMENTS_ENCRYPTION_KEY);
}

/** Devolve `iv.tag.dados`, tudo em base64url, pronto para uma coluna de texto. */
export function encryptSecret(plain: string) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(payload: string) {
  const [ivPart, tagPart, dataPart] = payload.split(".");
  if (!ivPart || !tagPart || !dataPart) {
    throw new Error("Credencial cifrada em formato inesperado.");
  }
  const decipher = createDecipheriv(ALGO, key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
