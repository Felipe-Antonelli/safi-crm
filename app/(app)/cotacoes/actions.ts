"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, tratar, txt, valor, type EstadoAcao } from "@/lib/form";
import { STATUS_COTACAO } from "@/lib/regras";

const MAX_PDF = 8 * 1024 * 1024;

async function salvarArquivo(fd: FormData): Promise<number | null> {
  const f = fd.get("arquivo");
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > MAX_PDF) throw new ErroForm("O arquivo passa de 8 MB. Envie um PDF menor ou cole o link.");
  const okTipo = f.type === "application/pdf" || f.type.startsWith("image/");
  if (!okTipo) throw new ErroForm("Envie um PDF ou imagem.");
  const dados = Buffer.from(await f.arrayBuffer());
  const a = await q1<{ id: number }>("INSERT INTO arquivos (nome, tipo, tamanho, dados) VALUES ($1,$2,$3,$4) RETURNING id", [
    f.name.slice(0, 200),
    f.type,
    f.size,
    dados,
  ]);
  return a!.id;
}

export async function criarCotacao(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const s = await exigirSessao();
  let novoId = 0;
  const r = await tratar(async () => {
    let clienteId = Number(fd.get("cliente_id")) || null;
    const nome = txt(fd, "contato_nome");
    const tel = txt(fd, "contato_telefone");
    const origem = txt(fd, "origem");
    if (!clienteId && !nome) throw new ErroForm("Escolha um cliente ou digite o nome do contato.");
    if (!clienteId && nome) {
      const c = await q1<{ id: number }>("INSERT INTO clientes (nome, telefone, origem) VALUES ($1,$2,$3) RETURNING id", [nome, tel, origem]);
      clienteId = c!.id;
    }
    const arquivoId = await salvarArquivo(fd);
    const produto = txt(fd, "produto") === "consorcio" ? "consorcio" : "seguro";
    const ct = await q1<{ id: number }>(
      `INSERT INTO cotacoes (cliente_id, contato_nome, contato_telefone, produto, ramo, descricao, seguradora, valor, link, arquivo_id, status, proximo_contato, origem)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [
        clienteId,
        nome,
        tel,
        produto,
        txt(fd, "ramo"),
        txt(fd, "descricao"),
        txt(fd, "seguradora"),
        valor(fd, "valor"),
        txt(fd, "link"),
        arquivoId,
        arquivoId || txt(fd, "link") ? "proposta" : "nova",
        dataISO(fd, "proximo_contato"),
        origem,
      ],
    );
    novoId = ct!.id;
    await q("INSERT INTO cotacao_historico (cotacao_id, texto, autor) VALUES ($1,$2,$3)", [novoId, "Cotação criada.", s.nome]);
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(`/cotacoes?abrir=${novoId}`);
}

export async function atualizarCotacao(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const s = await exigirSessao();
  const id = Number(fd.get("id"));
  return tratar(async () => {
    const atual = await q1<{ status: string; arquivo_id: number | null }>("SELECT status, arquivo_id FROM cotacoes WHERE id=$1", [id]);
    if (!atual) throw new ErroForm("Cotação não encontrada.");
    const arquivoId = (await salvarArquivo(fd)) ?? atual.arquivo_id;
    await q(
      `UPDATE cotacoes SET ramo=$1, descricao=$2, seguradora=$3, valor=$4, link=$5, arquivo_id=$6, proximo_contato=$7, atualizado_em=now() WHERE id=$8`,
      [txt(fd, "ramo"), txt(fd, "descricao"), txt(fd, "seguradora"), valor(fd, "valor"), txt(fd, "link"), arquivoId, dataISO(fd, "proximo_contato"), id],
    );
    if (arquivoId && arquivoId !== atual.arquivo_id) {
      await q("INSERT INTO cotacao_historico (cotacao_id, texto, autor) VALUES ($1,$2,$3)", [id, "Proposta (arquivo) anexada.", s.nome]);
    }
    revalidatePath("/", "layout");
    return "Cotação atualizada.";
  });
}

export async function registrarFollowup(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const s = await exigirSessao();
  const id = Number(fd.get("id"));
  return tratar(async () => {
    const texto = txt(fd, "texto");
    const prox = dataISO(fd, "proximo_contato");
    if (!texto && !prox) throw new ErroForm("Escreva o que aconteceu ou escolha a data do próximo contato.");
    if (texto) await q("INSERT INTO cotacao_historico (cotacao_id, texto, autor) VALUES ($1,$2,$3)", [id, texto, s.nome]);
    await q("UPDATE cotacoes SET proximo_contato=$1, atualizado_em=now() WHERE id=$2", [prox, id]);
    revalidatePath("/", "layout");
    return "Follow-up registrado.";
  });
}

export async function mudarStatus(fd: FormData) {
  const s = await exigirSessao();
  const id = Number(fd.get("id"));
  const status = String(fd.get("status"));
  if (!(status in STATUS_COTACAO)) return;
  const motivo = txt(fd, "motivo_perda");
  await q("UPDATE cotacoes SET status=$1, motivo_perda=$2, atualizado_em=now() WHERE id=$3", [status, status === "perdida" ? motivo : null, id]);
  await q("INSERT INTO cotacao_historico (cotacao_id, texto, autor) VALUES ($1,$2,$3)", [
    id,
    `Status: ${STATUS_COTACAO[status as keyof typeof STATUS_COTACAO]}${status === "perdida" && motivo ? ` — ${motivo}` : ""}`,
    s.nome,
  ]);
  revalidatePath("/", "layout");
}

export async function excluirCotacao(fd: FormData) {
  await exigirSessao();
  const id = Number(fd.get("id"));
  const a = await q1<{ arquivo_id: number | null }>("DELETE FROM cotacoes WHERE id=$1 RETURNING arquivo_id", [id]);
  if (a?.arquivo_id) await q("DELETE FROM arquivos WHERE id=$1", [a.arquivo_id]);
  revalidatePath("/", "layout");
  redirect("/cotacoes");
}
