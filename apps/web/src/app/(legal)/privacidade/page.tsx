import type { Metadata } from "next";
import { SUPPLIER } from "@/lib/supplier";

export const metadata: Metadata = {
  title: "Privacidade",
  description:
    "Como o Krypta Barber trata os dados da sua barbearia e dos seus clientes, em linguagem direta.",
};

export default function PrivacyPage() {
  return (
    <article className="space-y-8">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Privacidade
        </h1>
        <p className="mt-3 font-mono text-xs text-white/40">
          Atualizado em 7 de outubro de 2026
        </p>
        <p className="mt-5 leading-relaxed text-white/70">
          Aqui está, sem juridiquês, o que o Krypta Barber guarda, por quê, e o que você
          pode exigir da gente a qualquer momento.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Quem é o responsável</h2>
        <p className="leading-relaxed text-white/70">
          O Krypta Barber é um produto da Krypta, de Cascavel/PR. Para os dados dos seus
          clientes, quem decide o que fazer com eles é <strong>você</strong>, dono da
          barbearia — a Krypta apenas opera o sistema que os armazena, seguindo o que
          você determina. Na linguagem da LGPD: você é o controlador, a Krypta é a
          operadora.
          {SUPPLIER.legalName && ` Responsável pelo fornecimento: ${SUPPLIER.legalName}.`}
          {SUPPLIER.registration && ` Identificação cadastral: ${SUPPLIER.registration}.`}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">O que é guardado</h2>
        <ul className="space-y-2 leading-relaxed text-white/70">
          <li>
            <strong>Da sua barbearia:</strong> nome, endereço, telefone, e-mail, serviços,
            preços, horários e quem trabalha com você.
          </li>
          <li>
            <strong>Dos seus clientes:</strong> nome, telefone, e opcionalmente e-mail,
            aniversário e as observações que você mesmo anota. Mais o histórico de
            atendimentos e pagamentos.
          </li>
          <li>
            <strong>De pagamento:</strong> quando você conecta sua conta do Mercado Pago,
            guardamos o identificador da conta e a autorização de cobrança, sempre
            cifrada. <strong>Nenhum dado de cartão passa pelos nossos servidores</strong> —
            isso fica inteiramente com o Mercado Pago.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Uma barbearia não vê a outra</h2>
        <p className="leading-relaxed text-white/70">
          Isso não é só promessa de código. Cada registro carrega a qual barbearia
          pertence e o próprio banco de dados recusa leitura fora do contexto certo, por
          uma trava do PostgreSQL. Uma consulta que esquecesse o filtro devolveria zero
          linhas em vez de dados de outra loja.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">O que não fazemos</h2>
        <p className="leading-relaxed text-white/70">
          Não vendemos, alugamos nem cedemos a base de clientes de ninguém. Não usamos os
          dados dos seus clientes para anunciar nada. Não mandamos mensagem para eles por
          conta própria — quem dispara é você, do seu número.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Seus direitos</h2>
        <p className="leading-relaxed text-white/70">
          Você e seus clientes podem pedir, a qualquer momento, acesso aos dados,
          correção, exportação ou exclusão. Basta escrever para{" "}
          <a href="mailto:contato@krypta.online" className="text-[#00E5FF] hover:underline">
            contato@krypta.online
          </a>
          . O responsável autenticado pode exportar a base pelo painel de assinatura. Depois do fim do acesso, a exportação fica disponível por 60 dias. A exclusão é solicitada ao suporte: confirmamos a identidade e revisamos retenções necessárias antes de executá-la. Não há apagamento automático prometido ao fim dos 60 dias. O suporte informa o andamento e a conclusão do pedido.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Onde os dados ficam</h2>
        <p className="leading-relaxed text-white/70">
          A operação usa hospedagem contratada, acesso restrito e conexão cifrada. A localização de um servidor não determina todos os fluxos de dados: provedores envolvidos podem processar dados em outros locais. Consulte o suporte para conhecer os provedores e os fluxos utilizados nesta instalação.
          Cobranças passam pelo Mercado Pago, que tem sua própria política de privacidade. Os dados dos clientes da barbearia não são enviados a perfis internos de IA para executar ordens da KRYPTA.
        </p>
      </section>
    </article>
  );
}
