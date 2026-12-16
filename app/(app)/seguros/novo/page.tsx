import { q1 } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { SeguroForm, type SeguroDados } from "@/components/SeguroForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { hojeISO } from "@/lib/format";

export const metadata = { title: "Novo seguro" };

export default async function NovoSeguro({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; renovar?: string; cotacao?: string }>;
}) {
  const sp = await searchParams;
  const [clientes, parceiros] = await Promise.all([listarClientesOpcoes(), listarParceiros("seguradora")]);

  let inicial: SeguroDados = { cliente_id: Number(sp.cliente) || undefined };
  let titulo = "Novo seguro";
  if (sp.renovar) {
    const ant = await q1<SeguroDados & { fim: string }>(
      `SELECT cliente_id, parceiro_id, ramo, descricao, placa, fim::text AS fim, premio::text AS premio,
              comissao_pct::text AS comissao_pct, comissao_valor::text AS comissao_valor, forma_pagamento, parcelas, dados FROM seguros WHERE id = $1`,
      [Number(sp.renovar)],
    );
    if (ant) {
      const [a, m, d] = ant.fim.split("-");
      inicial = { ...ant, id: undefined, inicio: ant.fim, fim: `${Number(a) + 1}-${m}-${d}`, renovado_de: Number(sp.renovar) };
      titulo = "Renovar seguro";
    }
  }
  if (sp.cotacao) {
    const ct = await q1<{ cliente_id: number | null; ramo: string | null; descricao: string | null; valor: string | null }>(
      "SELECT cliente_id, ramo, descricao, valor::text AS valor FROM cotacoes WHERE id = $1",
      [Number(sp.cotacao)],
    );
    if (ct) {
      const hoje = hojeISO();
      const [a, m, d] = hoje.split("-");
      inicial = {
        cliente_id: ct.cliente_id ?? undefined,
        ramo: ct.ramo ?? undefined,
        descricao: ct.descricao,
        premio: ct.valor ?? undefined,
        inicio: hoje,
        fim: `${Number(a) + 1}-${m}-${d}`,
        cotacao_id: Number(sp.cotacao),
      };
      titulo = "Fechar cotação: cadastrar seguro";
    }
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        titulo={titulo}
        sub={inicial.renovado_de ? "Os dados do seguro anterior já vieram preenchidos. Confira prêmio, seguradora e comissão." : undefined}
      />
      <SeguroForm s={inicial} clientes={clientes} parceiros={parceiros} />
    </div>
  );
}
