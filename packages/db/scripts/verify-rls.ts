/**
 * Prova que o isolamento entre barbearias vale no banco, não só no código.
 *
 *   npm run db:verify:rls
 *
 * Se isto imprimir FALHA, uma barbearia consegue ler cliente de outra.
 *
 * A prova é feita inteiramente pela conexão da aplicação (`krypta_app`), sem
 * nenhuma conexão privilegiada: em produção o próprio dono das tabelas é
 * barrado pelo FORCE ROW LEVEL SECURITY, e um teste que precisasse de escape
 * privilegiado não estaria provando o que a aplicação de fato enxerga.
 *
 * Em vez de comparar com uma contagem "de fora", o teste planta um cliente
 * marcado em cada barbearia pelo contexto dela e verifica que nenhum dos dois
 * lados alcança o do outro. No fim, remove o que plantou.
 */
import { prisma, withTenant } from "../src/index";

let failures = 0;

function check(label: string, ok: boolean, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "OK  " : "FALHA"} ${label} — ${detail}`);
}

async function main() {
  // Sem contexto de tenant a aplicação não enxerga tenant nenhum, então a lista
  // de barbearias vem da tabela de plataforma, que fica fora do RLS de propósito.
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: "asc" }, take: 2 });
  if (tenants.length < 2) {
    throw new Error("Rode o seed antes: são necessárias duas barbearias.");
  }
  const [a, b] = tenants;

  const stamp = Date.now();
  const markerA = `__rls_a_${stamp}`;
  const markerB = `__rls_b_${stamp}`;

  const plantedA = await withTenant(a.id, (tx) =>
    tx.customer.create({
      data: { tenantId: a.id, name: markerA, phone: `55450000${stamp % 10000}` },
    }),
  );
  const plantedB = await withTenant(b.id, (tx) =>
    tx.customer.create({
      data: { tenantId: b.id, name: markerB, phone: `55460000${stamp % 10000}` },
    }),
  );

  try {
    const aSeesOwn = await withTenant(a.id, (tx) =>
      tx.customer.count({ where: { name: markerA } }),
    );
    check("a barbearia enxerga o próprio cliente", aSeesOwn === 1, `viu ${aSeesOwn}, esperado 1`);

    const aSeesOther = await withTenant(a.id, (tx) =>
      tx.customer.count({ where: { name: markerB } }),
    );
    check(
      "a barbearia não enxerga cliente da outra",
      aSeesOther === 0,
      `viu ${aSeesOther}, esperado 0`,
    );

    const bSeesOther = await withTenant(b.id, (tx) =>
      tx.customer.count({ where: { name: markerA } }),
    );
    check(
      "o mesmo vale no sentido contrário",
      bSeesOther === 0,
      `viu ${bSeesOther}, esperado 0`,
    );

    // O contexto é o que libera a leitura: sem ele, nada.
    const withoutContext = await prisma.customer.count();
    check(
      "sem contexto de tenant não há leitura",
      withoutContext === 0,
      `viu ${withoutContext}, esperado 0`,
    );

    const appointmentsWithout = await prisma.appointment.count();
    check(
      "agendamentos também exigem contexto",
      appointmentsWithout === 0,
      `viu ${appointmentsWithout}, esperado 0`,
    );

    // Saber o id de uma linha da outra barbearia não ajuda em nada.
    const leaked = await withTenant(a.id, (tx) =>
      tx.customer.findUnique({ where: { id: plantedB.id } }),
    );
    check(
      "busca direta por id de outro tenant não retorna nada",
      leaked === null,
      leaked ? `vazou ${(leaked as { name: string }).name}` : "bloqueado",
    );

    const crossWrite = await withTenant(a.id, (tx) =>
      tx.customer
        .updateMany({ where: { id: plantedB.id }, data: { name: "INVASAO" } })
        .then((r) => r.count),
    );
    check(
      "escrita cruzada não atinge outro tenant",
      crossWrite === 0,
      `alterou ${crossWrite} linhas, esperado 0`,
    );

    const crossDelete = await withTenant(a.id, (tx) =>
      tx.customer.deleteMany({ where: { id: plantedB.id } }).then((r) => r.count),
    );
    check(
      "exclusão cruzada não atinge outro tenant",
      crossDelete === 0,
      `apagou ${crossDelete} linhas, esperado 0`,
    );

    // Dinheiro é a tabela mais sensível do sistema: uma cobrança de uma
    // barbearia jamais pode aparecer para outra.
    const chargeB = await withTenant(b.id, (tx) =>
      tx.charge.create({
        data: { tenantId: b.id, kind: "FULL", amountCents: 1234, status: "PENDING" },
      }),
    );

    try {
      const aVeCobranca = await withTenant(a.id, (tx) =>
        tx.charge.count({ where: { id: chargeB.id } }),
      );
      check(
        "cobrança de uma barbearia não aparece na outra",
        aVeCobranca === 0,
        `viu ${aVeCobranca}, esperado 0`,
      );

      const cobrancasSemContexto = await prisma.charge.count();
      check(
        "cobranças exigem contexto de tenant",
        cobrancasSemContexto === 0,
        `viu ${cobrancasSemContexto}, esperado 0`,
      );

      const contasSemContexto = await prisma.paymentAccount.count();
      check(
        "credencial de recebimento exige contexto de tenant",
        contasSemContexto === 0,
        `viu ${contasSemContexto}, esperado 0`,
      );
    } finally {
      await withTenant(b.id, (tx) => tx.charge.deleteMany({ where: { id: chargeB.id } }));
    }
  } finally {
    await withTenant(a.id, (tx) => tx.customer.deleteMany({ where: { id: plantedA.id } }));
    await withTenant(b.id, (tx) => tx.customer.deleteMany({ where: { id: plantedB.id } }));
  }

  console.log(
    failures === 0 ? "\nIsolamento confirmado." : `\n${failures} verificação(ões) falharam.`,
  );
  process.exitCode = failures === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
