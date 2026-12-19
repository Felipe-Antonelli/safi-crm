import "server-only";
import { detectarTipo, numeroApolice, textoPdf } from "./documentos";
import { capitalizar } from "./contratoConsorcio";
import type { FormaPagamento } from "./regras";

/** O que dá para tirar de uma apólice (ou proposta) em PDF, de qualquer seguradora. */
export type ApoliceLida = {
  tipoDoc: "apolice" | "proposta";
  ramo: string | null;
  apolice: string | null;
  inicio: string | null;
  fim: string | null;
  premio: number | null;
  forma: FormaPagamento | null;
  parcelas: number | null;
  descricao: string | null;
  placa: string | null;
  cliente: {
    nome: string | null;
    cpfCnpj: string | null;
    nascimento: string | null;
    email: string | null;
    telefone: string | null;
    endereco: string | null;
    cidade: string | null;
  };
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const iso = (d: string) => {
  const m = d.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const dias = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
const limpo = (s: string | null | undefined) => {
  const v = (s ?? "").replace(/\s+/g, " ").replace(/\s+,/g, ",").trim();
  return v || null;
};
const DOC = /\b(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\b/;

const RAMOS_TEXTO: [string, RegExp][] = [
  ["Responsabilidade Civil", /responsabilidade civil(?! facultativa)/i],
  ["Moto", /motocicleta/i],
  ["Caminhão", /caminh[aã]o|transporte de carga/i],
  ["Auto", /autom[oó]vel|seguro auto\b|\bauto\b|ve[ií]culo/i],
  ["Residencial", /residencia/i],
  ["Empresarial", /empresarial/i],
  ["Saúde", /sa[uú]de/i],
  ["Vida", /\bvida\b/i],
  ["Viagem", /viagem/i],
  ["Pet", /\bpet\b/i],
  ["Rural", /\brural\b|agr[ií]cola/i],
];

export function lerApoliceTexto(texto: string, nomeArquivo = ""): ApoliceLida {
  const t = texto.replace(/\r/g, "");
  const linhas = t.split("\n").map((l) => l.trim());
  const linhaApos = (re: RegExp, em = linhas) => {
    const i = em.findIndex((l) => re.test(semAcento(l)));
    return i >= 0 ? (em[i + 1] ?? null) : null;
  };

  // formato "Rótulo: valor" (Mapfre e outras): pega o valor até o próximo "Rótulo:" na mesma linha
  const rot = (rotulos: string, em = t) => {
    const m = em.match(new RegExp(`(?:^|\\n|\\s)(?:${rotulos})\\s*:[ \\t]*([^\\n]*)`, "i"));
    if (!m) return null;
    const v = m[1].split(/\s{3,}|\s+(?=(?:CPF|CNPJ|RG|Bairro|CEP|Cidade|UF|Estado|Telefone|Celular|Fone|E-?mail|Data|Ano|Placa|Chassi|N[uú]mero|Complemento|Sexo|Profiss\w*|Endere\w*|Cor|Combust\w*|Fabrica\w*|Renavam)\b[^:\n]{0,24}:)/i)[0];
    return limpo(v.replace(/[;,|]+$/, ""));
  };

  // ramo: o que aparece primeiro no começo do documento
  const topo = t.slice(0, 2500);
  let ramo: string | null = null;
  let pos = Infinity;
  for (const [r, re] of RAMOS_TEXTO) {
    const p = topo.search(re);
    if (p >= 0 && p < pos) [ramo, pos] = [r, p];
  }

  // vigência: primeiro par de datas seguidas com ~1 ano de diferença (aceita de 1 mês a 3 anos)
  const datas = [...t.matchAll(/\b\d{2}\/\d{2}\/\d{4}\b/g)].map((m) => iso(m[0])!).filter(Boolean);
  let inicio: string | null = null;
  let fim: string | null = null;
  for (let i = 0; i + 1 < datas.length && !inicio; i++) {
    const d = dias(datas[i], datas[i + 1]);
    if (d >= 360 && d <= 370) [inicio, fim] = [datas[i], datas[i + 1]];
  }
  for (let i = 0; i + 1 < datas.length && !inicio; i++) {
    const d = dias(datas[i], datas[i + 1]);
    if (d >= 28 && d <= 1100) [inicio, fim] = [datas[i], datas[i + 1]];
  }

  // prêmio total: valor na mesma linha ou o maior valor da linha seguinte (tabela de demonstrativo)
  let premio: number | null = null;
  const iP = linhas.findIndex((l) => /pr[eê]mio total/i.test(l));
  if (iP >= 0) {
    const mesma = linhas[iP].match(/pr[eê]mio total[^\d]{0,12}([\d.]+,\d{2})/i);
    const valores = (mesma ? [mesma[1]] : [...(linhas[iP + 1] ?? "").matchAll(/\d{1,3}(?:\.\d{3})*,\d{2}/g)].map((m) => m[0])).map(num);
    if (valores.length) premio = Math.max(...valores);
  }

  // pagamento
  const sa = semAcento(t).toLowerCase();
  const forma: FormaPagamento | null = /cartao de credito|cartao credito/.test(sa)
    ? "cartao"
    : /debito (em|automatico)|debito em conta/.test(sa)
      ? "debito"
      : /boleto|carne/.test(sa)
        ? "boleto"
        : /\bpix\b|a vista/.test(sa)
          ? "avista"
          : null;
  let parcelas: number | null = null;
  const soma = t.match(/\b(\d{1,2})\s*\+\s*(\d{1,2})\s*\(/);
  if (soma) parcelas = Number(soma[1]) + Number(soma[2]);
  else {
    const p = linhaApos(/^(N[ºo°]\.?\s*(de\s+)?Parcelas|PARCELAMENTO|Quantidade de parcelas)\b/i);
    if (p && /^\d{1,2}\b/.test(p)) parcelas = Number(p.match(/^\d{1,2}/)![0]);
  }
  if (!parcelas) {
    const pp = t.match(/\b(\d{1,2})\s*(?:x\s|parcelas\b|vezes\b)/i);
    if (pp && Number(pp[1]) >= 1 && Number(pp[1]) <= 24) parcelas = Number(pp[1]);
  }

  // segurado: bloco "DADOS DO SEGURADO / PROPONENTE" até o próximo "DADOS ..."
  const iS = t.search(/DADOS D[OA]\s*(\(A\)\s*)?(SEGURAD|PROPONENTE)/i);
  const iniBloco = iS >= 0 ? iS : Math.max(0, t.search(/segurad/i));
  const resto = t.slice(iniBloco + 20);
  const fimRel = resto.search(/\n\s*DADOS D|\nCORRETOR PRINCIPAL|\nLIMITE M[AÁ]XIMO|\nDEMONSTRATIVO/i);
  const bloco = t.slice(iniBloco, iniBloco + 20 + (fimRel > 0 ? fimRel : 1200));
  const linhasBloco = bloco.split("\n").map((l) => l.trim());
  const doc = bloco.match(DOC);
  let nome: string | null = null;
  if (doc) {
    const antes = bloco.slice(0, doc.index).split("\n").slice(1); // tira a linha do título
    const partes = antes.filter((l) => l.trim() && !/(nome|raz[aã]o social|cpf|cnpj)\b/i.test(semAcento(l)) && !/^DADOS/i.test(l.trim()));
    nome = limpo(partes.join(" "));
    if (nome && nome.length > 3) nome = capitalizar(nome);
  }
  if (!nome) {
    const n = rot("Nome do\\s*\\(?a?\\)?\\s*Segurado\\(?a?\\)?|Segurado\\(?a?\\)?|Nome do Proponente|Proponente|Estipulante|Raz[aã]o Social");
    if (n && !/\d{3}/.test(n) && n.length > 3) nome = capitalizar(n.replace(DOC, "").replace(/\s+(CPF|CNPJ).*$/i, ""));
  }
  const docRot = rot("CPF\\s*/\\s*CNPJ|CNPJ\\s*/\\s*CPF|CPF|CNPJ");
  const cpfRot = docRot?.match(/[\d.\-/]{11,18}/)?.[0] ?? null;
  const fones = [...bloco.matchAll(/\(?\b(\d{2})\)?\s*(9?\d{4})[-\s]?(\d{4})\b/g)].filter((m) => !DOC.test(m[0]));
  const fone = fones.find((m) => m[2].length === 5) ?? fones[0];
  const email = (bloco.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? rot("E-?mail", bloco)?.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0])?.toLowerCase() ?? null;
  const foneRot = !fones.length ? rot("Celular|Telefone(?: Celular)?|Fone", bloco)?.match(/\(?(\d{2})\)?\s*(9?\d{4})[-\s]?(\d{4})/) : null;
  const nasc = t.match(/Data de Nascimento[\s\S]{0,160}?(\d{2}\/\d{2}\/\d{4})/i);
  const nascimento = nasc
    ? ([...t.slice(nasc.index!, nasc.index! + 200).matchAll(/\d{2}\/\d{2}\/\d{4}/g)]
        .map((m) => iso(m[0])!)
        .filter((d) => Number(d.slice(0, 4)) < new Date().getFullYear() - 16)
        .sort()[0] ?? null)
    : null;

  let endereco = limpo(linhaApos(/^Endereco de correspondencia/i, linhasBloco));
  if (!endereco) {
    const e = linhaApos(/^Endereco$/i, linhasBloco);
    const cep = linhaApos(/^Bairro\s+Cidade\s+UF\s+CEP/i, linhasBloco);
    endereco = e && e.length > 6 ? limpo([e, cep].filter(Boolean).join(" - ")) : null;
  }
  if (!endereco) {
    const e = rot("Endere[cç]o(?: do Segurado| Residencial)?|Logradouro");
    const comp = [rot("N[uú]mero|N[ºo°]"), rot("Complemento"), rot("Bairro"), rot("CEP")].filter(Boolean);
    endereco = e && e.length > 4 ? limpo([e, ...comp].join(" - ")) : null;
  }
  let cidade: string | null = null;
  const cRot = rot("Cidade|Munic[ií]pio");
  if (cRot) cidade = capitalizar(cRot.replace(/\s*[-/]\s*[A-Z]{2}$/, "").replace(/\s+UF.*$/i, ""));
  const lc = linhaApos(/^Cidade\s+UF\b/i, linhasBloco);
  const mc = lc?.match(/^(.+?)\s+([A-Z]{2})\b/);
  if (cidade) {
    /* já veio do rótulo */
  } else if (mc) cidade = capitalizar(mc[1]);
  else {
    const m = endereco?.match(/-\s*([A-ZÀ-Ú ]{3,})\s*-\s*[A-Z]{2}\s+\d{5}-?\d{3}/);
    if (m) cidade = capitalizar(m[1].trim());
  }

  // veículo
  const placa = t.match(/Placa[\s\S]{0,120}?\b([A-Z]{3}-?\d[A-Z0-9]\d{2})\b/)?.[1]?.replace("-", "") ?? null;
  let descricao: string | null = null;
  const v = linhaApos(/Marca\s*\/\s*(Tipo|Modelo)|Modelo do Ve[ií]culo|Ve[ií]culo\s*\(Marca/i);
  const modeloRot = rot("Marca\\s*/\\s*Modelo|Modelo do Ve[ií]culo|Modelo|Ve[ií]culo");
  if (modeloRot && !/^(ano|placa)\b/i.test(modeloRot)) {
    const ano = rot("Ano(?: do)? Modelo|Ano Fab\\w*\\s*/\\s*Mod\\w*|Ano")?.match(/(\d{4})(?:\s*\/\s*(\d{4}))?/);
    descricao = limpo(`${modeloRot.replace(/\s*\(FLEX\)/i, "")}${ano ? ` ${ano[2] ?? ano[1]}` : ""}`);
  } else if (v && !/placa\s*:|ano do modelo/i.test(v)) {
    const sem = v.replace(/^\d{6}-\d\s+/, "").replace(/\s+\d{4}\s*\/\s*\d{4}\s*$/, "");
    const ano = v.match(/(\d{4})\s*\/\s*(\d{4})\s*$/)?.[2];
    descricao = limpo(`${sem.replace(/\s*\(FLEX\)|\s+\d\.\d\s.*$/i, "")}${ano ? ` ${ano}` : ""}`);
  }

  const tipoDoc = detectarTipo(texto, nomeArquivo) === "proposta" ? "proposta" : "apolice";
  let apolice = tipoDoc === "apolice" ? numeroApolice(texto) : null;
  if (!apolice && tipoDoc === "apolice") apolice = t.match(/CERTIFICADO\s+N[ºo°]?[\s\S]{0,160}?\b(\d{12,})\b/i)?.[1] ?? null;

  return {
    tipoDoc,
    ramo: placa && (!ramo || ramo === "Responsabilidade Civil") ? "Auto" : ramo,
    apolice,
    inicio,
    fim,
    premio,
    forma,
    parcelas,
    descricao,
    placa,
    cliente: {
      nome,
      cpfCnpj: doc?.[1] ?? cpfRot,
      nascimento,
      email,
      telefone: fone ? `(${fone[1]}) ${fone[2]}-${fone[3]}` : foneRot ? `(${foneRot[1]}) ${foneRot[2]}-${foneRot[3]}` : null,
      endereco,
      cidade,
    },
  };
}

export async function lerApolicePdf(dados: Uint8Array, nomeArquivo = "") {
  const texto = await textoPdf(dados);
  return { ...lerApoliceTexto(texto, nomeArquivo), texto };
}

/** Seguradora cadastrada cujo nome aparece primeiro no texto do PDF. */
export function acharParceiroNoTexto<T extends { nome: string }>(texto: string, parceiros: T[]): T | undefined {
  const up = semAcento(texto).toUpperCase();
  let melhor: { p: T; pos: number } | undefined;
  for (const p of parceiros) {
    const chave = semAcento(p.nome).toUpperCase().split(/\s+/)[0].replace(/[^A-Z0-9]/g, "");
    if (chave.length < 3) continue;
    const pos = up.search(new RegExp(`\\b${chave}\\b`));
    if (pos >= 0 && (!melhor || pos < melhor.pos)) melhor = { p, pos };
  }
  return melhor?.p;
}
