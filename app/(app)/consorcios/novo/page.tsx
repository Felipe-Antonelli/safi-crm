import { q1 } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ConsorcioForm, type ConsorcioDados } from "@/components/ConsorcioForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { hojeISO } from "@/lib/format";

export const metadata = { title: "Novo consórcio" };

export default async function NovoConsorcio({ searchParams }: { searchParams: Promise<{ cliente?: string; cotacao?: string }> }) {
  const sp = await searchParams;
  const [clientes, parceiros] = await Promise.all([listarClientesOpcoes(), listarParceiros("administradora")]);
  let k: ConsorcioDados = { cliente_id: Number(sp.cliente) || undefined, adesao: hojeISO() };
  if (sp.cotacao) {
    const ct = await q1<{ cliente_id: number | null; ramo: string | null; valor: string | null }>(
      "SELECT cliente_id, ramo, valor::text AS valor FROM cotacoes WHERE id = $1",
      [Number(sp.cotacao)],
    );
    if (ct) k = { ...k, cliente_id: ct.cliente_id ?? undefined, tipo: ct.ramo ?? undefined, valor_carta: ct.valor ?? undefined, cotacao_id: Number(sp.cotacao) };
  }
  return (
    <div className="max-w-4xl">
      <PageHeader titulo="Novo consórcio" />
      <ConsorcioForm k={k} clientes={clientes} parceiros={parceiros} />
    </div>
  );
}
