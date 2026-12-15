"use server";

import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, obrig, tratar, txt, type EstadoAcao } from "@/lib/form";

export async function criarTarefa(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  return tratar(async () => {
    const titulo = obrig(fd, "titulo", "o que precisa lembrar");
    const d = dataISO(fd, "data");
    if (!d) throw new ErroForm("Escolha a data.");
    await q("INSERT INTO tarefas (titulo, cliente_id, data, tipo) VALUES ($1,$2,$3,$4)", [titulo, Number(fd.get("cliente_id")) || null, d, txt(fd, "tipo") ?? "tarefa"]);
    revalidatePath("/", "layout");
    return "Lembrete criado.";
  });
}

export async function alternarTarefa(fd: FormData) {
  await exigirSessao();
  await q("UPDATE tarefas SET feita = NOT feita WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
}

export async function excluirTarefa(fd: FormData) {
  await exigirSessao();
  await q("DELETE FROM tarefas WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
}
