"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { dataISO, ErroForm, inteiro, obrig, tratar, txt, valor, type EstadoAcao } from "@/lib/form";

const MAX_PDF = 4 * 1024 * 1024;

/** Recebe o PDF do contrato, guarda o arquivo e abre o cadastro já preenchido para conferência. */
export async function importarContrato(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let arquivoId = 0;
  const r = await tratar(async () => {
    const f = fd.get("arquivo");
    if (!(f instanceof File) || f.size === 0) throw new ErroForm("Escolha o PDF do contrato.");
    if (f.size > MAX_PDF) throw new ErroForm("O PDF passa de 4 MB. Comprima e envie de novo.");
    if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) throw new ErroForm("Envie o contrato em PDF.");
    const a = await q1<{ id: number }>("INSERT INTO arquivos (nome, tipo, tamanho, dados) VALUES ($1,'application/pdf',$2,$3) RETURNING id", [
      f.name.slice(0, 200),
      f.size,
      Buffer.from(await f.arrayBuffer()),
    ]);
    arquivoId = a!.id;
  });
  if (r?.erro) return r;
  redirect(`/consorcios/novo?contrato=${arquivoId}`);
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Cliente vindo do contrato: usa o escolhido (completando dados vazios) ou cadastra um novo. */
async function resolverCliente(fd: FormData): Promise<number> {
  const escolhido = String(fd.get("cliente_id") ?? "");
  const dados = {
    nome: txt(fd, "cliente_nome"),
    cpf: txt(fd, "cliente_cpf"),
    nascimento: dataISO(fd, "cliente_nascimento"),
    email: txt(fd, "cliente_email"),
    telefone: txt(fd, "cliente_telefone"),
    endereco: txt(fd, "cliente_endereco"),
    cidade: txt(fd, "cliente_cidade"),
  };
  let id = escolhido === "novo" ? 0 : Number(escolhido);
  if (escolhido === "novo") {
    if (!dados.nome) throw new ErroForm("Informe o nome do cliente.");
    const cpf = (dados.cpf ?? "").replace(/\D/g, "");
    const todos = await q<{ id: number; nome: string; cpf: string }>("SELECT id, nome, regexp_replace(coalesce(cpf_cnpj,''), '\\D', '', 'g') AS cpf FROM clientes");
    const achado = (cpf && todos.find((c) => c.cpf === cpf)) || todos.find((c) => semAcento(c.nome) === semAcento(dados.nome!));
    if (achado) id = achado.id;
    else {
      const c = await q1<{ id: number }>(
        "INSERT INTO clientes (nome, cpf_cnpj, nascimento, email, telefone, endereco, cidade, origem) VALUES ($1,$2,$3,$4,$5,$6,$7,'Outro') RETURNING id",
        [dados.nome, dados.cpf, dados.nascimento, dados.email, dados.telefone, dados.endereco, dados.cidade],
      );
      return c!.id;
    }
  }
  if (!id) throw new ErroForm("Escolha o cliente.");
  if (Object.values(dados).some(Boolean)) {
    await q(
      `UPDATE clientes SET cpf_cnpj = COALESCE(cpf_cnpj, $2), nascimento = COALESCE(nascimento, $3), email = COALESCE(email, $4),
              telefone = COALESCE(telefone, $5), endereco = COALESCE(endereco, $6), cidade = COALESCE(cidade, $7) WHERE id = $1`,
      [id, dados.cpf, dados.nascimento, dados.email, dados.telefone, dados.endereco, dados.cidade],
    );
  }
  return id;
}

export async function salvarConsorcio(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  let id = Number(fd.get("id")) || null;
  let clienteId = 0;
  const r = await tratar(async () => {
    clienteId = await resolverCliente(fd);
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
      Math.min(100, Math.max(0, valor(fd, "flex_pct") ?? 0)),
    ];
    if (id) {
      await q(
        `UPDATE consorcios SET cliente_id=$1, parceiro_id=$2, tipo=$3, grupo=$4, cota=$5, valor_carta=$6, prazo_meses=$7, parcela=$8,
                comissao_pct=$9, adesao=$10, status=$11, contemplado_em=$12, observacoes=$13, flex_pct=$14 WHERE id=$15`,
        [...campos, id],
      );
    } else {
      const novo = await q1<{ id: number }>(
        `INSERT INTO consorcios (cliente_id, parceiro_id, tipo, grupo, cota, valor_carta, prazo_meses, parcela, comissao_pct, adesao, status, contemplado_em, observacoes, flex_pct)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        campos,
      );
      id = novo!.id;
      const cotacao = Number(fd.get("cotacao_id")) || null;
      if (cotacao) await q("UPDATE cotacoes SET status='fechada', atualizado_em=now() WHERE id=$1", [cotacao]);
    }
    // contrato em PDF lido na importação: fica guardado nos documentos do consórcio
    const arquivoId = Number(fd.get("arquivo_id")) || null;
    if (arquivoId) {
      await q(
        `INSERT INTO documentos (cliente_id, consorcio_id, tipo, arquivo_id, nome)
         SELECT $1, $2, 'contrato', a.id, a.nome FROM arquivos a
          WHERE a.id = $3 AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.arquivo_id = a.id)`,
        [clienteId, id, arquivoId],
      );
    }
  });
  if (r?.erro) return r;
  revalidatePath("/", "layout");
  redirect(fd.get("arquivo_id") ? `/consorcios/${id}` : `/clientes/${clienteId}`);
}

export async function excluirConsorcio(fd: FormData) {
  await exigirSessao();
  const k = await q1<{ cliente_id: number }>("DELETE FROM consorcios WHERE id = $1 RETURNING cliente_id", [Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect(k ? `/clientes/${k.cliente_id}` : "/consorcios");
}
