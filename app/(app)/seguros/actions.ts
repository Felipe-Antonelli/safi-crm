"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, inteiro, obrig, tratar, txt, valor, type EstadoAcao } from "@/lib/form";
import { FORMAS_PAGAMENTO } from "@/lib/regras";

export async function salvarSeguro(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let id = Number(fd.get("id")) || null;
  let clienteId = 0;
  const r = await tratar(async () => {
    clienteId = Number(fd.get("cliente_id"));
    if (!clienteId) throw new ErroForm("Escolha o cliente.");
    const inicio = dataISO(fd, "inicio");
    const fim = dataISO(fd, "fim");
    if (!inicio || !fim) throw new ErroForm("Informe início e fim da vigência.");
    if (fim < inicio) throw new ErroForm("O fim da vigência não pode ser antes do início.");
    const forma = txt(fd, "forma_pagamento") ?? "cartao";
    if (!(forma in FORMAS_PAGAMENTO)) throw new ErroForm("Forma de pagamento inválida.");
    const parcelas = Math.min(24, Math.max(1, inteiro(fd, "parcelas") ?? 1));
    const campos = [
      clienteId,
      Number(fd.get("parceiro_id")) || null,
      obrig(fd, "ramo", "ramo"),
      txt(fd, "apolice"),
      txt(fd, "descricao"),
      txt(fd, "placa")?.toUpperCase() ?? null,
      inicio,
      fim,
      valor(fd, "premio") ?? 0,
      valor(fd, "comissao_pct") ?? 0,
      forma,
      parcelas,
      txt(fd, "status") ?? "ativo",
      txt(fd, "observacoes"),
    ];
    if (id) {
      await q(
        `UPDATE seguros SET cliente_id=$1, parceiro_id=$2, ramo=$3, apolice=$4, descricao=$5, placa=$6, inicio=$7, fim=$8,
                premio=$9, comissao_pct=$10, forma_pagamento=$11, parcelas=$12, status=$13, observacoes=$14 WHERE id=$15`,
        [...campos, id],
      );
    } else {
      const renovadoDe = Number(fd.get("renovado_de")) || null;
      const novo = await q1<{ id: number }>(
        `INSERT INTO seguros (cliente_id, parceiro_id, ramo, apolice, descricao, placa, inicio, fim, premio, comissao_pct, forma_pagamento, parcelas, status, observacoes, renovado_de)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [...campos, renovadoDe],
      );
      id = novo!.id;
      if (renovadoDe) await q("UPDATE seguros SET status = 'renovado' WHERE id = $1", [renovadoDe]);
      const cotacao = Number(fd.get("cotacao_id")) || null;
      if (cotacao) await q("UPDATE cotacoes SET status='fechada', atualizado_em=now() WHERE id=$1", [cotacao]);
    }
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(`/clientes/${clienteId}`);
}

export async function excluirSeguro(fd: FormData) {
  await exigirSessao();
  const s = await q1<{ cliente_id: number }>("DELETE FROM seguros WHERE id = $1 RETURNING cliente_id", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect(s ? `/clientes/${s.cliente_id}` : "/seguros");
}
