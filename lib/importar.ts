import "server-only";
import * as XLSX from "xlsx";
import { q, q1 } from "./db";
import { paraNumero } from "./form";
import { FORMAS_PAGAMENTO, RAMOS } from "./regras";
import { soDigitos } from "./format";

export type Relatorio = {
  linhas: number;
  clientesCriados: number;
  clientesAtualizados: number;
  segurosCriados: number;
  ignorados: number;
  erros: string[];
  simulacao: boolean;
  colunas: Record<string, string>;
};

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const ALIASES: Record<string, string[]> = {
  nome: ["nome", "cliente", "segurado", "nome do cliente", "nome completo", "razao social", "nome segurado"],
  cpf_cnpj: ["cpf", "cnpj", "cpf cnpj", "cpf/cnpj", "documento", "cpf do cliente"],
  telefone: ["telefone", "celular", "whatsapp", "fone", "contato", "telefone celular"],
  email: ["email", "e mail"],
  nascimento: ["nascimento", "data nascimento", "data de nascimento", "dt nascimento", "dt nasc", "aniversario"],
  cidade: ["cidade", "municipio"],
  endereco: ["endereco", "rua", "logradouro"],
  origem: ["origem", "indicacao", "como chegou"],
  observacoes: ["observacoes", "observacao", "obs"],
  ramo: ["ramo", "produto", "tipo", "tipo de seguro", "seguro"],
  seguradora: ["seguradora", "cia", "companhia", "seguradora cia"],
  apolice: ["apolice", "n apolice", "numero apolice", "no apolice", "numero da apolice"],
  descricao: ["descricao", "veiculo", "veiculo bem", "modelo", "bem", "item", "bem segurado", "objeto"],
  placa: ["placa"],
  inicio: ["inicio", "inicio vigencia", "inicio da vigencia", "vigencia inicial", "vigencia inicio", "data inicio", "emissao", "data emissao"],
  fim: ["fim", "fim vigencia", "fim da vigencia", "vigencia final", "vigencia fim", "vencimento", "termino", "data fim", "renovacao", "data vencimento"],
  premio: ["premio", "premio total", "valor", "premio liquido", "valor premio", "valor do premio"],
  comissao_pct: ["comissao", "comissao %", "percentual comissao", "comissao pct", "perc comissao"],
  forma_pagamento: ["forma pagamento", "forma de pagamento", "pagamento", "meio de pagamento"],
  parcelas: ["parcelas", "n parcelas", "qtd parcelas", "numero de parcelas"],
  status: ["status", "situacao"],
  obs_seguro: ["obs seguro", "observacoes do seguro", "observacao do seguro"],
};

function mapearColunas(cabecalho: string[]) {
  const mapa: Record<string, string> = {};
  for (const col of cabecalho) {
    const n = norm(col);
    for (const [campo, nomes] of Object.entries(ALIASES)) {
      if (mapa[campo]) continue;
      if (nomes.includes(n)) mapa[campo] = col;
    }
  }
  return mapa;
}

function dataDe(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (v instanceof Date && !isNaN(v.getTime())) {
    // datas do Excel chegam à meia-noite local; usa os componentes locais
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
  }
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

const SINONIMOS_RAMO: Record<string, string> = {
  automovel: "Auto", carro: "Auto", auto: "Auto", veiculo: "Auto", moto: "Moto", motocicleta: "Moto",
  caminhao: "Caminhão", residencia: "Residencial", "responsabilidade civil": "Responsabilidade Civil", rcp: "Responsabilidade Civil", residencial: "Residencial", casa: "Residencial",
  empresarial: "Empresarial", empresa: "Empresarial", vida: "Vida", saude: "Saúde", viagem: "Viagem", pet: "Pet", rural: "Rural",
};
function ramoDe(v: unknown) {
  const n = norm(String(v ?? ""));
  if (!n) return "Auto";
  const r = RAMOS.find((x) => norm(x) === n);
  if (r) return r;
  for (const [k, val] of Object.entries(SINONIMOS_RAMO)) if (n.includes(k)) return val;
  return "Outro";
}
function formaDe(v: unknown): keyof typeof FORMAS_PAGAMENTO {
  const n = norm(String(v ?? ""));
  if (n.includes("boleto")) return "boleto";
  if (n.includes("debito")) return "debito";
  if (n.includes("vista") || n.includes("pix")) return "avista";
  return "cartao";
}
function statusDe(v: unknown) {
  const n = norm(String(v ?? ""));
  if (n.includes("cancel")) return "cancelado";
  if (n.includes("renovad")) return "renovado";
  return "ativo";
}

const texto = (v: unknown) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? null : s;
};

export async function importarPlanilha(arquivo: File, tipo: "clientes" | "seguros", simulacao: boolean): Promise<Relatorio> {
  const wb = XLSX.read(Buffer.from(await arquivo.arrayBuffer()), { cellDates: true, dense: true });
  const aba = wb.Sheets[wb.SheetNames[0]];
  const linhas = XLSX.utils.sheet_to_json<Record<string, unknown>>(aba, { defval: null, raw: true });
  const cab = linhas.length ? Object.keys(linhas[0]) : [];
  const col = mapearColunas(cab);
  const rel: Relatorio = { linhas: linhas.length, clientesCriados: 0, clientesAtualizados: 0, segurosCriados: 0, ignorados: 0, erros: [], simulacao, colunas: col };
  if (!col.nome) {
    rel.erros.push(`Não achei a coluna com o nome do cliente. Colunas da planilha: ${cab.join(", ") || "(vazia)"}`);
    return rel;
  }
  if (tipo === "seguros" && !col.fim) {
    rel.erros.push("Não achei a coluna de vencimento/fim da vigência.");
    return rel;
  }

  const cacheClientes = new Map<string, number>();
  const cacheParceiros = new Map<string, number>();
  let idFalso = -1;

  async function obterCliente(r: Record<string, unknown>): Promise<number> {
    const nome = texto(r[col.nome])!;
    const doc = soDigitos(texto(r[col.cpf_cnpj]) ?? "");
    const chave = doc || norm(nome);
    if (cacheClientes.has(chave)) return cacheClientes.get(chave)!;
    const existente = doc
      ? await q1<{ id: number }>("SELECT id FROM clientes WHERE regexp_replace(coalesce(cpf_cnpj,''), '\\D', '', 'g') = $1 LIMIT 1", [doc])
      : await q1<{ id: number }>("SELECT id FROM clientes WHERE lower(nome) = lower($1) LIMIT 1", [nome]);
    const dados = [
      nome,
      texto(r[col.cpf_cnpj]),
      texto(r[col.telefone]),
      texto(r[col.email]),
      dataDe(r[col.nascimento]),
      texto(r[col.cidade]),
      texto(r[col.endereco]),
      texto(r[col.origem]),
      texto(r[col.observacoes]),
    ];
    let id: number;
    if (existente) {
      id = existente.id;
      if (!simulacao) {
        // só completa campos vazios, nunca apaga o que já está no CRM
        await q(
          `UPDATE clientes SET cpf_cnpj = COALESCE(cpf_cnpj, $2), telefone = COALESCE(telefone, $3), email = COALESCE(email, $4),
                  nascimento = COALESCE(nascimento, $5), cidade = COALESCE(cidade, $6), endereco = COALESCE(endereco, $7),
                  origem = COALESCE(origem, $8), observacoes = COALESCE(observacoes, $9) WHERE id = $1`,
          [id, ...dados.slice(1)],
        );
      }
      rel.clientesAtualizados++;
    } else if (simulacao) {
      id = idFalso--;
      rel.clientesCriados++;
    } else {
      const novo = await q1<{ id: number }>(
        `INSERT INTO clientes (nome, cpf_cnpj, telefone, email, nascimento, cidade, endereco, origem, observacoes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        dados,
      );
      id = novo!.id;
      rel.clientesCriados++;
    }
    cacheClientes.set(chave, id);
    return id;
  }

  async function obterParceiro(nome: string | null): Promise<number | null> {
    if (!nome) return null;
    const k = norm(nome);
    if (cacheParceiros.has(k)) return cacheParceiros.get(k)!;
    let p = await q1<{ id: number }>("SELECT id FROM parceiros WHERE lower(nome) = lower($1) OR lower(nome) LIKE lower($1) || ' %' LIMIT 1", [nome]);
    if (!p && !simulacao) p = await q1<{ id: number }>("INSERT INTO parceiros (nome, tipo) VALUES ($1, 'seguradora') RETURNING id", [nome]);
    const id = p?.id ?? null;
    cacheParceiros.set(k, id ?? 0);
    return id;
  }

  for (let i = 0; i < linhas.length; i++) {
    const r = linhas[i];
    const linha = i + 2;
    try {
      if (!texto(r[col.nome])) {
        rel.ignorados++;
        continue;
      }
      if (tipo === "clientes") {
        await obterCliente(r);
        continue;
      }
      const fim = dataDe(r[col.fim]);
      let inicio = dataDe(r[col.inicio]);
      if (!fim) {
        rel.erros.push(`Linha ${linha}: sem data de vencimento — ignorada.`);
        rel.ignorados++;
        continue;
      }
      if (!inicio) inicio = `${Number(fim.slice(0, 4)) - 1}${fim.slice(4)}`;
      const clienteId = await obterCliente(r);
      const ramo = ramoDe(r[col.ramo]);
      const placa = texto(r[col.placa])?.toUpperCase() ?? null;
      const apolice = texto(r[col.apolice]);
      if (clienteId > 0) {
        const dup = await q1(
          `SELECT 1 FROM seguros WHERE cliente_id = $1 AND ramo = $2 AND inicio = $3 AND coalesce(placa,'') = coalesce($4,'') AND coalesce(apolice,'') = coalesce($5,'') AND coalesce(descricao,'') = coalesce($6,'')`,
          [clienteId, ramo, inicio, placa, apolice, texto(r[col.descricao])],
        );
        if (dup) {
          rel.ignorados++;
          continue;
        }
      }
      let pct = paraNumero(texto(r[col.comissao_pct]) ?? (typeof r[col.comissao_pct] === "number" ? (r[col.comissao_pct] as number) : null)) ?? 0;
      if (pct > 0 && pct < 1) pct = pct * 100;
      const premio = typeof r[col.premio] === "number" ? (r[col.premio] as number) : paraNumero(texto(r[col.premio])) ?? 0;
      const parceiroId = await obterParceiro(texto(r[col.seguradora]));
      if (!simulacao) {
        await q(
          `INSERT INTO seguros (cliente_id, parceiro_id, ramo, apolice, descricao, placa, inicio, fim, premio, comissao_pct, forma_pagamento, parcelas, status, observacoes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
          [
            clienteId,
            parceiroId,
            ramo,
            apolice,
            texto(r[col.descricao]),
            placa,
            inicio,
            fim,
            premio,
            pct,
            formaDe(r[col.forma_pagamento]),
            Math.max(1, Math.round(paraNumero(texto(r[col.parcelas])) ?? 1)),
            statusDe(r[col.status]),
            texto(r[col.obs_seguro]),
          ],
        );
      }
      rel.segurosCriados++;
    } catch (e) {
      rel.erros.push(`Linha ${linha}: ${e instanceof Error ? e.message : "erro"}`);
    }
  }
  return rel;
}

export function modelo(tipo: "clientes" | "seguros") {
  const linhas =
    tipo === "clientes"
      ? [{ Nome: "Maria da Silva", "CPF/CNPJ": "000.000.000-00", Telefone: "(41) 99999-9999", "E-mail": "maria@email.com", Nascimento: "15/03/1985", Cidade: "Curitiba", Origem: "Indicação" }]
      : [
          {
            Cliente: "Maria da Silva", "CPF/CNPJ": "000.000.000-00", Telefone: "(41) 99999-9999", Nascimento: "15/03/1985",
            Ramo: "Auto", Seguradora: "Porto Seguro", Apólice: "123456", Veículo: "Fiat Argo 2023", Placa: "ABC1D23",
            "Início vigência": "10/01/2026", "Fim vigência": "10/01/2027", Prêmio: "2.563,84", "Comissão %": "10",
            "Forma de pagamento": "Cartão", Parcelas: 1,
          },
        ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), tipo === "clientes" ? "Clientes" : "Seguros");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
