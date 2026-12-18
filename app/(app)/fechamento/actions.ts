"use server";

import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, paraNumero } from "@/lib/form";
import { itensPeriodo } from "@/lib/fechamento";
import { hojeISO } from "@/lib/format";

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function chave(fd: FormData) {
  const tipo = String(fd.get("tipo"));
  const refId = Number(fd.get("ref_id"));
  const mes = String(fd.get("mes"));
  if (!["seguro", "consorcio", "consorcio_flex"].includes(tipo) || !refId || !MES.test(mes)) throw new Error("Item inválido.");
  return { tipo, refId, mes };
}

/** Marca (ou atualiza) uma comissão como recebida. */
export async function marcarRecebido(fd: FormData) {
  await exigirSessao();
  const { tipo, refId, mes } = chave(fd);
  const previsto = paraNumero(String(fd.get("previsto") ?? "")) ?? 0;
  const valor = paraNumero(String(fd.get("valor") ?? "")) ?? previsto;
  const em = dataISO(fd, "recebido_em") ?? hojeISO();
  await q(
    `INSERT INTO recebimentos (tipo, ref_id, mes, previsto, valor, recebido_em) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (tipo, ref_id, mes) DO UPDATE SET valor = EXCLUDED.valor, previsto = EXCLUDED.previsto, recebido_em = EXCLUDED.recebido_em`,
    [tipo, refId, mes, previsto, valor, em],
  );
  revalidatePath("/fechamento");
}

export async function desmarcarRecebido(fd: FormData) {
  await exigirSessao();
  const { tipo, refId, mes } = chave(fd);
  await q("DELETE FROM recebimentos WHERE tipo = $1 AND ref_id = $2 AND mes = $3", [tipo, refId, mes]);
  revalidatePath("/fechamento");
}

/** Marca como recebidas, pelo valor previsto, todas as comissões pendentes do mês. */
export async function marcarTodos(fd: FormData) {
  await exigirSessao();
  const mes = String(fd.get("mes"));
  if (!MES.test(mes)) return;
  const pendentes = (await itensPeriodo(mes, mes)).filter((i) => !i.recebido);
  const hoje = hojeISO();
  for (const i of pendentes) {
    await q(
      `INSERT INTO recebimentos (tipo, ref_id, mes, previsto, valor, recebido_em) VALUES ($1,$2,$3,$4,$4,$5) ON CONFLICT DO NOTHING`,
      [i.recTipo, i.refId, i.mes, i.previsto, hoje],
    );
  }
  revalidatePath("/fechamento");
}
