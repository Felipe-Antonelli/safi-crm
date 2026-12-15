"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, obrig, tratar, txt, type EstadoAcao } from "@/lib/form";

export async function salvarCliente(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let id = Number(fd.get("id")) || null;
  const r = await tratar(async () => {
    const campos = [
      obrig(fd, "nome", "nome"),
      txt(fd, "cpf_cnpj"),
      txt(fd, "telefone"),
      txt(fd, "email"),
      dataISO(fd, "nascimento"),
      txt(fd, "cidade"),
      txt(fd, "endereco"),
      txt(fd, "origem"),
      txt(fd, "observacoes"),
    ];
    if (id) {
      await q(
        `UPDATE clientes SET nome=$1, cpf_cnpj=$2, telefone=$3, email=$4, nascimento=$5, cidade=$6, endereco=$7, origem=$8, observacoes=$9 WHERE id=$10`,
        [...campos, id],
      );
    } else {
      const novo = await q1<{ id: number }>(
        `INSERT INTO clientes (nome, cpf_cnpj, telefone, email, nascimento, cidade, endereco, origem, observacoes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        campos,
      );
      id = novo!.id;
    }
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(`/clientes/${id}`);
}

export async function excluirCliente(fd: FormData) {
  await exigirSessao();
  await q("DELETE FROM clientes WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect("/clientes");
}

export async function adicionarNota(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const s = await exigirSessao();
  return tratar(async () => {
    const texto = obrig(fd, "texto", "anotação");
    await q("INSERT INTO notas (cliente_id, texto, autor) VALUES ($1, $2, $3)", [Number(fd.get("cliente_id")), texto, s.nome]);
    revalidatePath(`/clientes/${fd.get("cliente_id")}`);
    return "Anotação salva.";
  });
}

export async function excluirNota(fd: FormData) {
  await exigirSessao();
  await q("DELETE FROM notas WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath(`/clientes/${fd.get("cliente_id")}`);
}
