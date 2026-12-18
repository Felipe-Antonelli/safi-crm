import { q, q1 } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ConsorcioForm, type ClienteLido, type ConsorcioDados } from "@/components/ConsorcioForm";
import { ImportarContrato } from "@/components/ImportarContrato";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { hojeISO } from "@/lib/format";
import { COMISSAO_CONSORCIO_PADRAO } from "@/lib/regras";
import { lerContratoPdf } from "@/lib/contratoConsorcio";

export const metadata = { title: "Novo consórcio" };

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export default async function NovoConsorcio({ searchParams }: { searchParams: Promise<{ cliente?: string; cotacao?: string; contrato?: string }> }) {
  const sp = await searchParams;
  const [clientes, parceiros] = await Promise.all([listarClientesOpcoes(), listarParceiros("administradora")]);
  let k: ConsorcioDados = { cliente_id: Number(sp.cliente) || undefined, adesao: hojeISO() };
  let clienteLido: ClienteLido | undefined;
  let aviso: React.ReactNode = null;
  if (sp.cotacao) {
    const ct = await q1<{ cliente_id: number | null; ramo: string | null; valor: string | null }>(
      "SELECT cliente_id, ramo, valor::text AS valor FROM cotacoes WHERE id = $1",
      [Number(sp.cotacao)],
    );
    if (ct) k = { ...k, cliente_id: ct.cliente_id ?? undefined, tipo: ct.ramo ?? undefined, valor_carta: ct.valor ?? undefined, cotacao_id: Number(sp.cotacao) };
  }
  if (sp.contrato) {
    const arq = await q1<{ id: number; nome: string; dados: Uint8Array }>(
      "SELECT id, nome, dados FROM arquivos WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.arquivo_id = arquivos.id)",
      [Number(sp.contrato)],
    );
    if (arq) {
      const c = await lerContratoPdf(new Uint8Array(arq.dados));
      const adm = c.administradora ? parceiros.find((p) => semAcento(p.nome).includes(semAcento(c.administradora!))) : undefined;
      // cliente já cadastrado? pelo CPF, depois pelo nome
      const cpf = (c.cliente.cpfCnpj ?? "").replace(/\D/g, "");
      const todos = await q<{ id: number; nome: string; cpf: string }>("SELECT id, nome, regexp_replace(coalesce(cpf_cnpj,''), '\\D', '', 'g') AS cpf FROM clientes");
      const achado = (cpf && todos.find((x) => x.cpf === cpf)) || (c.cliente.nome && todos.find((x) => semAcento(x.nome) === semAcento(c.cliente.nome!)));
      k = {
        ...k,
        cliente_id: achado ? achado.id : undefined,
        parceiro_id: adm?.id ?? null,
        tipo: c.tipo,
        grupo: c.grupo,
        cota: c.cota,
        valor_carta: c.valorCarta ?? undefined,
        prazo_meses: c.prazoMeses,
        parcela: c.parcela,
        comissao_pct: adm?.comissao_padrao ?? COMISSAO_CONSORCIO_PADRAO,
        flex_pct: c.flexPct,
        adesao: c.adesao ?? hojeISO(),
        observacoes: c.observacoes,
        arquivo_id: arq.id,
      };
      clienteLido = c.cliente;
      const lidos = [c.valorCarta, c.grupo, c.cota, c.adesao, c.cliente.nome].filter(Boolean).length;
      aviso = (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <strong>Contrato lido:</strong> {arq.nome}.{" "}
          {achado ? <>Cliente já cadastrado: <strong>{achado.nome}</strong>.</> : c.cliente.nome ? <>Cliente novo: <strong>{c.cliente.nome}</strong>.</> : "Não achei o nome do cliente, escolha abaixo."}{" "}
          {lidos < 5 && "Alguns campos não foram encontrados no PDF, complete à mão. "}
          Confira os dados e clique em <strong>Salvar consórcio</strong>: o PDF fica guardado nos documentos do consórcio.{" "}
          <a href={`/arquivos/${arq.id}`} target="_blank" className="font-semibold underline">Abrir PDF</a>
        </div>
      );
    }
  }
  return (
    <div className="max-w-4xl">
      <PageHeader titulo="Novo consórcio" />
      {aviso ?? <ImportarContrato />}
      <ConsorcioForm key={k.arquivo_id ?? "novo"} k={k} clientes={clientes} parceiros={parceiros} clienteLido={clienteLido} />
    </div>
  );
}
