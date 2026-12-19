import "server-only";
import { q, q1 } from "./db";
import { dataISO, ErroForm, txt } from "./form";

const MAX_PDF = 4 * 1024 * 1024;

/** Guarda o PDF enviado no campo "arquivo" e devolve o id em `arquivos`. */
export async function guardarPdf(fd: FormData, oque: string): Promise<number> {
  const f = fd.get("arquivo");
  if (!(f instanceof File) || f.size === 0) throw new ErroForm(`Escolha o PDF d${oque}.`);
  if (f.size > MAX_PDF) throw new ErroForm("O PDF passa de 4 MB. Comprima e envie de novo.");
  if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) throw new ErroForm(`Envie ${oque} em PDF.`);
  const a = await q1<{ id: number }>("INSERT INTO arquivos (nome, tipo, tamanho, dados) VALUES ($1,'application/pdf',$2,$3) RETURNING id", [
    f.name.slice(0, 200),
    f.size,
    Buffer.from(await f.arrayBuffer()),
  ]);
  return a!.id;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Cliente vindo do contrato: usa o escolhido (completando dados vazios) ou cadastra um novo. */
export async function resolverCliente(fd: FormData): Promise<number> {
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

