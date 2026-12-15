"use server";

import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { ErroForm, obrig, tratar, txt, valor, type EstadoAcao } from "@/lib/form";

export async function salvarParceiro(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  return tratar(async () => {
    const id = Number(fd.get("id")) || null;
    const nome = obrig(fd, "nome", "nome");
    const tipo = txt(fd, "tipo") === "administradora" ? "administradora" : "seguradora";
    const campos = [nome, tipo, valor(fd, "comissao_padrao"), txt(fd, "contato")];
    try {
      if (id) await q("UPDATE parceiros SET nome=$1, tipo=$2, comissao_padrao=$3, contato=$4 WHERE id=$5", [...campos, id]);
      else await q("INSERT INTO parceiros (nome, tipo, comissao_padrao, contato) VALUES ($1,$2,$3,$4)", campos);
    } catch (e) {
      if (String(e).includes("unique") || String(e).includes("duplicate")) throw new ErroForm("Já existe uma parceira com esse nome.");
      throw e;
    }
    revalidatePath("/seguradoras");
    return id ? "Salvo." : "Parceira adicionada.";
  });
}

export async function removerParceiro(fd: FormData) {
  await exigirSessao();
  await q("DELETE FROM parceiros WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/seguradoras");
}
