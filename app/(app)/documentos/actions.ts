"use server";

import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { TIPOS_DOC, datasNoTexto, detectarTipo, numeroApolice, textoPdf, type TipoDoc } from "@/lib/documentos";

const MAX = 4 * 1024 * 1024; // limite de envio da Vercel por requisição (~4,5 MB)

export type ResultadoEnvio = { ok: boolean; mensagem: string };

/** Envia UM arquivo (o formulário manda um por vez). Detecta proposta/apólice e o seguro quando possível. */
export async function enviarDocumento(fd: FormData): Promise<ResultadoEnvio> {
  await exigirSessao();
  const clienteId = Number(fd.get("cliente_id"));
  const f = fd.get("arquivo");
  if (!clienteId) return { ok: false, mensagem: "Cliente não informado." };
  if (!(f instanceof File) || f.size === 0) return { ok: false, mensagem: "Escolha um arquivo." };
  if (f.size > MAX) return { ok: false, mensagem: `${f.name}: passa de 4 MB. Comprima o PDF e envie de novo.` };
  const ehPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  if (!ehPdf && !f.type.startsWith("image/")) return { ok: false, mensagem: `${f.name}: envie PDF ou imagem.` };

  const dados = new Uint8Array(await f.arrayBuffer());
  const texto = ehPdf ? await textoPdf(dados) : "";

  let tipo = String(fd.get("tipo") ?? "auto") as TipoDoc | "auto";
  if (tipo === "auto" || !(tipo in TIPOS_DOC)) tipo = detectarTipo(texto, f.name) ?? "outro";

  // seguro: o escolhido; senão, o que tem a vigência citada no PDF; senão, o único ativo do cliente
  const consorcioId: number | null = Number(fd.get("consorcio_id")) || null;
  if (consorcioId) {
    const dono = await q1<{ cliente_id: number }>("SELECT cliente_id FROM consorcios WHERE id = $1", [consorcioId]);
    if (dono?.cliente_id !== clienteId) return { ok: false, mensagem: "Consórcio não pertence a este cliente." };
    if (tipo === "proposta" || tipo === "apolice" || tipo === "outro") tipo = detectarTipo(texto, f.name) === "contrato" ? "contrato" : tipo;
  }
  let seguroId: number | null = Number(fd.get("seguro_id")) || null;
  if (consorcioId) seguroId = null;
  else if (!seguroId) {
    const seguros = await q<{ id: number; inicio: string; status: string; apolice: string | null }>(
      "SELECT id, inicio::text AS inicio, status, apolice FROM seguros WHERE cliente_id = $1 ORDER BY inicio DESC",
      [clienteId],
    );
    const datas = datasNoTexto(texto);
    const num = numeroApolice(texto);
    const porNumero = num ? seguros.find((s) => s.apolice && s.apolice.replace(/\D/g, "") === num.replace(/\D/g, "")) : undefined;
    const porData = seguros.filter((s) => datas.has(s.inicio));
    const ativos = seguros.filter((s) => s.status === "ativo");
    seguroId = porNumero?.id ?? (porData.length === 1 ? porData[0].id : null) ?? (ativos.length === 1 ? ativos[0].id : null);
  } else {
    const dono = await q1<{ cliente_id: number }>("SELECT cliente_id FROM seguros WHERE id = $1", [seguroId]);
    if (dono?.cliente_id !== clienteId) return { ok: false, mensagem: "Seguro não pertence a este cliente." };
  }

  const arq = await q1<{ id: number }>("INSERT INTO arquivos (nome, tipo, tamanho, dados) VALUES ($1,$2,$3,$4) RETURNING id", [
    f.name.slice(0, 200),
    ehPdf ? "application/pdf" : f.type,
    f.size,
    Buffer.from(dados),
  ]);
  await q("INSERT INTO documentos (cliente_id, seguro_id, consorcio_id, tipo, arquivo_id, nome) VALUES ($1,$2,$3,$4,$5,$6)", [
    clienteId,
    seguroId,
    consorcioId,
    tipo,
    arq!.id,
    f.name.slice(0, 200),
  ]);

  // apólice: preenche o número no seguro se ainda estiver vazio
  let extra = "";
  if (tipo === "apolice" && seguroId) {
    const num = numeroApolice(texto);
    if (num) {
      const r = await q("UPDATE seguros SET apolice = $1 WHERE id = $2 AND (apolice IS NULL OR apolice = '') RETURNING id", [num, seguroId]);
      if (r.length) extra = ` · nº ${num} salvo no seguro`;
    }
  }
  // seguradora em branco: tenta achar pelo nome no PDF (a que aparece primeiro no texto)
  if (seguroId && (tipo === "apolice" || tipo === "proposta") && texto) {
    const sem = await q1<{ id: number }>("SELECT id FROM seguros WHERE id = $1 AND parceiro_id IS NULL", [seguroId]);
    if (sem) {
      const up = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
      const parceiros = await q<{ id: number; nome: string }>("SELECT id, nome FROM parceiros WHERE tipo = 'seguradora'");
      let melhor: { id: number; nome: string; pos: number } | null = null;
      for (const pa of parceiros) {
        const chave = pa.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/\s+/)[0];
        if (chave.length < 4) continue;
        const pos = up.search(new RegExp(`\\b${chave.replace(/[^A-Z0-9]/g, "")}\\b`));
        if (pos >= 0 && (!melhor || pos < melhor.pos)) melhor = { ...pa, pos };
      }
      if (melhor) {
        await q("UPDATE seguros SET parceiro_id = $1 WHERE id = $2 AND parceiro_id IS NULL", [melhor.id, seguroId]);
        extra += ` · seguradora ${melhor.nome}`;
      }
    }
  }
  revalidatePath(`/clientes/${clienteId}`);
  if (seguroId) revalidatePath(`/seguros/${seguroId}`);
  if (consorcioId) revalidatePath(`/consorcios/${consorcioId}`);
  revalidatePath("/clientes");
  revalidatePath("/seguros");
  return {
    ok: true,
    mensagem: `${f.name}: ${TIPOS_DOC[tipo]}${seguroId || consorcioId ? "" : " (sem seguro vinculado: escolha o seguro na lista)"}${extra}`,
  };
}

export async function alterarDocumento(fd: FormData) {
  await exigirSessao();
  const id = Number(fd.get("id"));
  const tipo = String(fd.get("tipo"));
  const seguroId = Number(fd.get("seguro_id")) || null;
  if (!(tipo in TIPOS_DOC)) return;
  const d = await q1<{ cliente_id: number }>(
    `UPDATE documentos SET tipo = $1, seguro_id = $2 WHERE id = $3
       AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM seguros s WHERE s.id = $2 AND s.cliente_id = documentos.cliente_id))
     RETURNING cliente_id`,
    [tipo, seguroId, id],
  );
  if (d) revalidatePath(`/clientes/${d.cliente_id}`);
  revalidatePath("/seguros", "layout");
  revalidatePath("/consorcios", "layout");
}

export async function excluirDocumento(fd: FormData) {
  await exigirSessao();
  const d = await q1<{ cliente_id: number; arquivo_id: number }>("DELETE FROM documentos WHERE id = $1 RETURNING cliente_id, arquivo_id", [Number(fd.get("id"))]);
  if (d) {
    await q("DELETE FROM arquivos WHERE id = $1", [d.arquivo_id]);
    revalidatePath(`/clientes/${d.cliente_id}`);
  }
  revalidatePath("/seguros", "layout");
  revalidatePath("/consorcios", "layout");
}
