"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, inteiro, obrig, tratar, txt, valor, type EstadoAcao } from "@/lib/form";

export async function salvarConsorcio(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let id = Number(fd.get("id")) || null;
  let clienteId = 0;
  const r = await tratar(async () => {
    clienteId = Number(fd.get("cliente_id"));
    if (!clienteId) throw new ErroForm("Escolha o cliente.");
    const adesao = dataISO(fd, "adesao");
    if (!adesao) throw new ErroForm("Informe a data de adesão.");
    const status = txt(fd, "status") ?? "ativo";
    const campos = [
      clienteId,
      Number(fd.get("parceiro_id")) || null,
      obrig(fd, "tipo", "tipo"),
      txt(fd, "grupo"),
      txt(fd, "cota"),
      valor(fd, "valor_carta") ?? 0,
      inteiro(fd, "prazo_meses"),
      valor(fd, "parcela"),
      valor(fd, "comissao_pct") ?? 0,
      adesao,
      status,
      status === "contemplado" ? dataISO(fd, "contemplado_em") : null,
      txt(fd, "observacoes"),
    ];
    if (id) {
      await q(
        `UPDATE consorcios SET cliente_id=$1, parceiro_id=$2, tipo=$3, grupo=$4, cota=$5, valor_carta=$6, prazo_meses=$7, parcela=$8,
                comissao_pct=$9, adesao=$10, status=$11, contemplado_em=$12, observacoes=$13 WHERE id=$14`,
        [...campos, id],
      );
    } else {
      const novo = await q1<{ id: number }>(
        `INSERT INTO consorcios (cliente_id, parceiro_id, tipo, grupo, cota, valor_carta, prazo_meses, parcela, comissao_pct, adesao, status, contemplado_em, observacoes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        campos,
      );
      id = novo!.id;
      const cotacao = Number(fd.get("cotacao_id")) || null;
      if (cotacao) await q("UPDATE cotacoes SET status='fechada', atualizado_em=now() WHERE id=$1", [cotacao]);
    }
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(`/clientes/${clienteId}`);
}

export async function excluirConsorcio(fd: FormData) {
  await exigirSessao();
  const k = await q1<{ cliente_id: number }>("DELETE FROM consorcios WHERE id = $1 RETURNING cliente_id", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect(k ? `/clientes/${k.cliente_id}` : "/consorcios");
}
