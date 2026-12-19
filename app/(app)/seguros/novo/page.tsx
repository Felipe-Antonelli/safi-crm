import Link from "next/link";
import { q, q1 } from "@/lib/db";
import { ImportarApolice } from "@/components/ImportarApolice";
import type { ClienteLido } from "@/components/ClienteLidoCampos";
import { acharParceiroNoTexto, lerApolicePdf } from "@/lib/apolicePdf";
import { PageHeader } from "@/components/ui";
import { SeguroForm, type SeguroDados } from "@/components/SeguroForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { data, hojeISO } from "@/lib/format";
import { anexarAoSeguro } from "../actions";

export const metadata = { title: "Novo seguro" };

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export default async function NovoSeguro({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; renovar?: string; cotacao?: string; apolice?: string }>;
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

  let clienteLido: ClienteLido | undefined;
  let aviso: React.ReactNode = null;
  if (sp.apolice) {
    const arq = await q1<{ id: number; nome: string; dados: Uint8Array }>(
      "SELECT id, nome, dados FROM arquivos WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.arquivo_id = arquivos.id)",
      [Number(sp.apolice)],
    );
    if (arq) {
      const a = await lerApolicePdf(new Uint8Array(arq.dados), arq.nome);
      const seg = acharParceiroNoTexto(a.texto, parceiros);
      const cpf = (a.cliente.cpfCnpj ?? "").replace(/\D/g, "");
      const todos = await q<{ id: number; nome: string; cpf: string }>("SELECT id, nome, regexp_replace(coalesce(cpf_cnpj,''), '\\D', '', 'g') AS cpf FROM clientes");
      const achado = (cpf && todos.find((x) => x.cpf === cpf)) || (a.cliente.nome && todos.find((x) => semAcento(x.nome) === semAcento(a.cliente.nome!)));
      // o mesmo seguro já cadastrado? pelo nº da apólice, ou mesmo cliente com a mesma vigência/placa
      const existente = await q1<{ id: number; ramo: string; descricao: string | null; placa: string | null; inicio: string; fim: string; tem: boolean }>(
        `SELECT s.id, s.ramo, s.descricao, s.placa, s.inicio::text AS inicio, s.fim::text AS fim,
                EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = $5) AS tem
           FROM seguros s
          WHERE ($1 <> '' AND regexp_replace(coalesce(s.apolice,''), '\\D', '', 'g') = $1)
             OR (s.cliente_id = $2 AND s.status <> 'cancelado' AND (s.inicio = $3::date OR ($4 <> '' AND upper(s.placa) = $4)) AND s.fim > now() - interval '60 days')
          ORDER BY s.inicio DESC LIMIT 1`,
        [(a.apolice ?? "").replace(/\D/g, ""), achado ? achado.id : 0, a.inicio ?? "1900-01-01", (a.placa ?? "").toUpperCase(), a.tipoDoc],
      );
      const hoje = hojeISO();
      const [y, m, d] = hoje.split("-");
      const parcelas = a.parcelas ?? 1;
      inicial = {
        cliente_id: achado ? achado.id : undefined,
        parceiro_id: seg?.id ?? null,
        ramo: a.ramo ?? "Auto",
        apolice: a.apolice,
        descricao: a.descricao,
        placa: a.placa,
        inicio: a.inicio ?? hoje,
        fim: a.fim ?? `${Number(y) + 1}-${m}-${d}`,
        premio: a.premio ?? undefined,
        comissao_pct: seg?.comissao_padrao ?? undefined,
        forma_pagamento: a.forma === "cartao" || a.forma === "avista" ? a.forma : a.forma ? (parcelas > 1 ? a.forma : "avista") : "cartao",
        parcelas,
        arquivo_id: arq.id,
        tipo_doc: a.tipoDoc,
      };
      clienteLido = a.cliente;
      titulo = "Novo seguro pela apólice";
      const doc = a.tipoDoc === "proposta" ? "Proposta" : "Apólice";
      const faltam = [!a.cliente.nome && "cliente", !seg && "seguradora", !a.inicio && "vigência", !a.premio && "prêmio"].filter(Boolean);
      aviso = (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <strong>{doc} lida:</strong> {arq.nome}.{" "}
          {achado ? <>Cliente já cadastrado: <strong>{achado.nome}</strong>.</> : a.cliente.nome ? <>Cliente novo: <strong>{a.cliente.nome}</strong>.</> : null}{" "}
          {seg && <>Seguradora: <strong>{seg.nome}</strong>. </>}
          {faltam.length > 0 && <>Não achei no PDF: {faltam.join(", ")}. Complete à mão{!a.cliente.nome && !achado ? " (o cliente novo é criado junto ao salvar)" : ""}. </>}
          {!existente && <>Confira e clique em <strong>Salvar seguro</strong>: {achado ? "o seguro é criado" : "o cliente e o seguro são criados"} e o PDF fica guardado nos documentos.{" "}</>}
          <a href={`/arquivos/${arq.id}`} target="_blank" className="font-semibold underline">Abrir PDF</a>
          {!existente && !seg?.comissao_padrao && <span className="mt-1 block">A comissão não vem no PDF: informe a % ou o valor.</span>}
        </div>
      );
      if (existente)
        aviso = (
          <>
            {aviso}
            <div className="card mb-5 border-safi-orange p-5">
              <p className="font-semibold text-safi-navy">Esse seguro já está cadastrado</p>
              <p className="mt-1 text-sm text-safi-muted">
                <Link href={`/seguros/${existente.id}`} className="font-semibold text-safi-navy underline">
                  {existente.ramo}
                  {existente.descricao ? ` · ${existente.descricao}` : ""}
                  {existente.placa ? ` · ${existente.placa}` : ""}
                </Link>{" "}
                · vigência {data(existente.inicio)} a {data(existente.fim)}
                {existente.tem ? ` · já tem ${a.tipoDoc === "proposta" ? "proposta" : "apólice"} guardada` : ""}.
              </p>
              <form action={anexarAoSeguro} className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="seguro_id" value={existente.id} />
                <input type="hidden" name="arquivo_id" value={arq.id} />
                <input type="hidden" name="tipo_doc" value={a.tipoDoc} />
                {a.apolice && <input type="hidden" name="apolice" value={a.apolice} />}
                {seg && <input type="hidden" name="parceiro_id" value={seg.id} />}
                <button className="btn-orange">Guardar {a.tipoDoc === "proposta" ? "a proposta" : "a apólice"} nesse seguro</button>
              </form>
              <p className="mt-2 text-xs text-safi-muted">Se for outro seguro (renovação, outro veículo), confira o formulário abaixo e salve como novo.</p>
            </div>
          </>
        );
    }
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        titulo={titulo}
        sub={inicial.renovado_de ? "Os dados do seguro anterior já vieram preenchidos. Confira prêmio, seguradora e comissão." : undefined}
      />
      {aviso ?? (!sp.renovar && !sp.cotacao && <ImportarApolice />)}
      <SeguroForm key={inicial.arquivo_id ?? "novo"} s={inicial} clientes={clientes} parceiros={parceiros} clienteLido={clienteLido} />
    </div>
  );
}
