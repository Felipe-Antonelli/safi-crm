"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, inteiro, obrig, tratar, txt, valor, type EstadoAcao } from "@/lib/form";
import { FORMAS_PAGAMENTO, configRamo } from "@/lib/regras";
import { guardarPdf, resolverCliente } from "@/lib/vendaPdf";

/** Recebe a apólice (ou proposta) em PDF, guarda e abre o cadastro do seguro já preenchido. */
export async function importarApolice(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let arquivoId = 0;
  const r = await tratar(async () => {
    arquivoId = await guardarPdf(fd, "a apólice");
  });
  if (r?.erro) return r;
  redirect(`/seguros/novo?apolice=${arquivoId}`);
}

export async function salvarSeguro(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let id = Number(fd.get("id")) || null;
  let clienteId = 0;
  const r = await tratar(async () => {
    const inicio = dataISO(fd, "inicio");
    const fim = dataISO(fd, "fim");
    if (!inicio || !fim) throw new ErroForm("Informe início e fim da vigência.");
    if (fim < inicio) throw new ErroForm("O fim da vigência não pode ser antes do início.");
    const forma = txt(fd, "forma_pagamento") ?? "cartao";
    if (!(forma in FORMAS_PAGAMENTO)) throw new ErroForm("Forma de pagamento inválida.");
    const parcelas = Math.min(24, Math.max(1, inteiro(fd, "parcelas") ?? 1));
    const ramo = obrig(fd, "ramo", "ramo");
    const cfg = configRamo(ramo);
    const dados: Record<string, string> = {};
    for (const c of cfg.extras) {
      const v = txt(fd, `extra_${c.chave}`);
      if (v) dados[c.chave] = v.slice(0, 500);
    }
    const porValor = txt(fd, "comissao_modo") === "valor";
    clienteId = await resolverCliente(fd);
    const comissaoValor = porValor ? valor(fd, "comissao_valor") : null;
    if (porValor && comissaoValor == null) throw new ErroForm("Informe o valor da comissão recebida.");
    const campos = [
      clienteId,
      Number(fd.get("parceiro_id")) || null,
      ramo,
      txt(fd, "apolice"),
      txt(fd, "descricao"),
      cfg.placa ? (txt(fd, "placa")?.toUpperCase() ?? null) : null,
      inicio,
      fim,
      valor(fd, "premio") ?? 0,
      porValor ? 0 : (valor(fd, "comissao_pct") ?? 0),
      forma,
      parcelas,
      txt(fd, "status") ?? "ativo",
      txt(fd, "observacoes"),
      Object.keys(dados).length ? JSON.stringify(dados) : null,
      comissaoValor,
    ];
    if (id) {
      await q(
        `UPDATE seguros SET cliente_id=$1, parceiro_id=$2, ramo=$3, apolice=$4, descricao=$5, placa=$6, inicio=$7, fim=$8,
                premio=$9, comissao_pct=$10, forma_pagamento=$11, parcelas=$12, status=$13, observacoes=$14, dados=$15::text::jsonb, comissao_valor=$16 WHERE id=$17`,
        [...campos, id],
      );
    } else {
      const renovadoDe = Number(fd.get("renovado_de")) || null;
      const novo = await q1<{ id: number }>(
        `INSERT INTO seguros (cliente_id, parceiro_id, ramo, apolice, descricao, placa, inicio, fim, premio, comissao_pct, forma_pagamento, parcelas, status, observacoes, dados, comissao_valor, renovado_de)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::text::jsonb,$16,$17) RETURNING id`,
        [...campos, renovadoDe],
      );
      id = novo!.id;
      if (renovadoDe) await q("UPDATE seguros SET status = 'renovado' WHERE id = $1", [renovadoDe]);
      const cotacao = Number(fd.get("cotacao_id")) || null;
      if (cotacao) await q("UPDATE cotacoes SET status='fechada', atualizado_em=now() WHERE id=$1", [cotacao]);
      // apólice/proposta lida do PDF: fica guardada nos documentos do seguro
      const arquivoId = Number(fd.get("arquivo_id")) || null;
      if (arquivoId) {
        const tipoDoc = txt(fd, "tipo_doc") === "proposta" ? "proposta" : "apolice";
        await q(
          `INSERT INTO documentos (cliente_id, seguro_id, tipo, arquivo_id, nome)
           SELECT $1, $2, $3, a.id, a.nome FROM arquivos a
            WHERE a.id = $4 AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.arquivo_id = a.id)`,
          [clienteId, id, tipoDoc, arquivoId],
        );
      }
    }
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(fd.get("arquivo_id") ? `/seguros/${id}` : `/clientes/${clienteId}`);
}

/** PDF lido que pertence a um seguro já cadastrado (ex.: chegou a apólice depois da proposta): só guarda nele. */
export async function anexarAoSeguro(fd: FormData) {
  await exigirSessao();
  const seguroId = Number(fd.get("seguro_id"));
  const arquivoId = Number(fd.get("arquivo_id"));
  const tipo = txt(fd, "tipo_doc") === "proposta" ? "proposta" : "apolice";
  const s = await q1<{ cliente_id: number }>("SELECT cliente_id FROM seguros WHERE id = $1", [seguroId]);
  if (!s || !arquivoId) redirect("/seguros");
  await q(
    `INSERT INTO documentos (cliente_id, seguro_id, tipo, arquivo_id, nome)
     SELECT $1, $2, $3, a.id, a.nome FROM arquivos a
      WHERE a.id = $4 AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.arquivo_id = a.id)`,
    [s.cliente_id, seguroId, tipo, arquivoId],
  );
  const apolice = txt(fd, "apolice");
  if (tipo === "apolice" && apolice) await q("UPDATE seguros SET apolice = $1 WHERE id = $2 AND (apolice IS NULL OR apolice = '')", [apolice, seguroId]);
  const parceiro = Number(fd.get("parceiro_id")) || null;
  if (parceiro) await q("UPDATE seguros SET parceiro_id = $1 WHERE id = $2 AND parceiro_id IS NULL", [parceiro, seguroId]);
  revalidatePath("/", "layout");
  redirect(`/seguros/${seguroId}`);
}

export async function excluirSeguro(fd: FormData) {
  await exigirSessao();
  const s = await q1<{ cliente_id: number }>("DELETE FROM seguros WHERE id = $1 RETURNING cliente_id", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect(s ? `/clientes/${s.cliente_id}` : "/seguros");
}
