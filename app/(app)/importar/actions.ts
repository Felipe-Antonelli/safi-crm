"use server";

import { revalidatePath } from "next/cache";
import { exigirSessao } from "@/lib/auth";
import { importarPlanilha, type Relatorio } from "@/lib/importar";

export type EstadoImport = { erro?: string; rel?: Relatorio } | undefined;

export async function importar(_: EstadoImport, fd: FormData): Promise<EstadoImport> {
  await exigirSessao();
  const f = fd.get("arquivo");
  if (!(f instanceof File) || f.size === 0) return { erro: "Escolha a planilha." };
  if (f.size > 8 * 1024 * 1024) return { erro: "Planilha muito grande (máx. 8 MB)." };
  const tipo = fd.get("tipo") === "clientes" ? "clientes" : "seguros";
  const simulacao = fd.get("simulacao") === "on";
  try {
    const rel = await importarPlanilha(f, tipo, simulacao);
    if (!simulacao) revalidatePath("/", "layout");
    return { rel };
  } catch (e) {
    console.error(e);
    return { erro: "Não consegui ler a planilha. Salve como .xlsx ou .csv e tente de novo." };
  }
}
