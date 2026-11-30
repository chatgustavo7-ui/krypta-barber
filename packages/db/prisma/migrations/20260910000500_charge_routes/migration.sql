-- Tabela de plataforma: o webhook precisa descobrir a barbearia dona do
-- pagamento antes de conseguir abrir o contexto dela, entao esta fica fora do
-- isolamento de proposito. Guarda so o vinculo, nunca dado de cliente.
CREATE TABLE "charge_routes" (
    "providerId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charge_routes_pkey" PRIMARY KEY ("providerId")
);

CREATE INDEX "charge_routes_tenantId_idx" ON "charge_routes"("tenantId");

GRANT SELECT, INSERT, UPDATE, DELETE ON charge_routes TO krypta_app;
