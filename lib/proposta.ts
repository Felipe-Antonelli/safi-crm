import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

/** Uma opção de preço da cotação (uma coluna do PDF do Aggilizador). */
export type OpcaoProposta = { numero: string | null; preco: number; pagamento: string | null; franquia: number | null };

/** O que conseguimos tirar da mensagem + PDF da proposta. Fica salvo em cotacoes.detalhes. */
export type DetalhesProposta = {
  fonte: "aggilizador";
  nome: string | null;
  cpf: string | null;
  telefone: string | null;
  email: string | null;
  ramo: string | null;
  veiculo: string | null;
  valorReferencia: number | null;
  tipo: string | null;
  seguradoraAnterior: string | null;
  bonus: string | null;
  vigenciaInicio: string | null; // ISO
  vigenciaFim: string | null; // ISO
  elaboradoEm: string | null; // ISO
  opcoes: OpcaoProposta[];
};

const MAX_PDF = 8 * 1024 * 1024;

/** Primeiro link https da mensagem colada. */
export function extrairLink(texto: string): string | null {
  // WhatsApp marca itálico/negrito com _ * ~ em volta do link: "_https://...pdf_."
  const m = texto.match(/https:\/\/[^\s<>"'*~]+/i);
  return m ? m[0].replace(/[._,;:!?)\]*~]+$/, "") : null;
}

/** Só baixamos PDFs do Aggilizador (evita o servidor buscar endereços arbitrários). */
export function linkSuportado(link: string): boolean {
  try {
    const u = new URL(link);
    return u.protocol === "https:" && (u.hostname === "aggilizador.com.br" || u.hostname.endsWith(".aggilizador.com.br"));
  } catch {
    return false;
  }
}

export async function baixarPdf(link: string): Promise<{ nome: string; dados: Buffer }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const r = await fetch(link, { signal: ctrl.signal, redirect: "follow" });
    if (!r.ok) throw new Error(`O site da proposta respondeu ${r.status}. O link pode ter expirado.`);
    const dados = Buffer.from(await r.arrayBuffer());
    if (dados.length > MAX_PDF) throw new Error("O PDF da proposta passa de 8 MB.");
    if (dados.subarray(0, 5).toString() !== "%PDF-") throw new Error("O link não devolveu um PDF.");
    const nome = decodeURIComponent(new URL(link).pathname.split("/").pop() || "proposta.pdf").slice(0, 200);
    return { nome, dados };
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw new Error("O site da proposta demorou demais para responder.");
    throw e;
  } finally {
    clearTimeout(t);
  }
}

const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const iso = (d: string) => {
  const [dd, mm, aa] = d.split("/");
  return `${aa}-${mm}-${dd}`;
};
const limpo = (s: string | undefined | null) => {
  const v = (s ?? "").replace(/\s+/g, " ").trim();
  return v || null;
};
// Preço do Aggilizador vem como "R$ 2.322 ,54" (espaço antes da vírgula); parcelas vêm como "R$ 371,53".
const PRECO = /R\$\s*([\d.]+)\s+,(\d{2})/g;

function precos(trecho: string) {
  return [...trecho.matchAll(PRECO)].map((m) => ({ valor: num(`${m[1]},${m[2]}`), ini: m.index!, fim: m.index! + m[0].length }));
}
const entre = (texto: string, de: RegExp, ate: RegExp) => {
  const i = texto.search(de);
  if (i < 0) return "";
  const resto = texto.slice(i);
  const j = resto.slice(1).search(ate);
  return j < 0 ? resto : resto.slice(0, j + 1);
};

const RAMO_PDF: Record<string, string> = {
  automovel: "Auto", auto: "Auto", moto: "Moto", motocicleta: "Moto", caminhao: "Caminhão",
  residencial: "Residencial", residencia: "Residencial", empresarial: "Empresarial", vida: "Vida",
};
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Lê o texto do PDF de cotação do Aggilizador (Agger). */
export async function lerPdfAggilizador(dados: Buffer): Promise<DetalhesProposta> {
  const pdf = await getDocumentProxy(new Uint8Array(dados));
  const { text } = await extractText(pdf, { mergePages: false });
  const paginas = (text as string[]).map((p) => p.replace(/\s+/g, " "));
  const p1 = paginas[0] ?? "";
  const g = (re: RegExp) => limpo(p1.match(re)?.[1]);

  const vig = p1.match(/VIG[EÊ]NCIA:\s*(\d{2}\/\d{2}\/\d{4})\s*a\s*(\d{2}\/\d{2}\/\d{4})/i);
  const elab = p1.match(/Elaborado em (\d{2}\/\d{2}\/\d{4})/i);
  const ramoTxt = g(/Cota[cç][aã]o de Seguro\s+([A-Za-zÀ-ú]+)/i);
  const refer = p1.match(/VALOR DE REFER[EÊ]NCIA:\s*R\$\s*([\d.]+,\d{2})/i);

  const opcoes: OpcaoProposta[] = [];
  for (const pg of paginas) {
    const blocoNum = entre(pg, /SEGURADORA\s+N[ºo°]/i, /PRE[CÇ]O/i);
    const numeros = [...blocoNum.matchAll(/N[ºo°]\s*([\w.-]+)/g)].map((m) => m[1]);
    const blocoPreco = entre(pg, /PRE[CÇ]O/i, /FRANQUIA/i);
    const ps = precos(blocoPreco);
    const franquias = precos(entre(pg, /FRANQUIA/i, /COBERTURA/i)).map((p) => p.valor);
    ps.forEach((p, i) => {
      const prox = ps[i + 1]?.ini ?? blocoPreco.length;
      opcoes.push({
        numero: numeros[i] ?? null,
        preco: p.valor,
        pagamento: limpo(blocoPreco.slice(p.fim, prox).replace(/^PRE[CÇ]O\s*/i, "")),
        franquia: franquias[i] ?? null,
      });
    });
  }
  opcoes.sort((a, b) => a.preco - b.preco);

  return {
    fonte: "aggilizador",
    nome: g(/SEGURADO\/CONDUTOR:\s*(.+?)\s+(?:CPF\/CNPJ|VE[IÍ]CULO|TELEFONE):/i),
    cpf: g(/CPF\/CNPJ:\s*([\d./-]{11,18})/i),
    telefone: g(/TELEFONE:\s*(\(?\d{2}\)?\s*\d{4,5}-?\d{4})/i),
    email: g(/E-MAIL:\s*([^\s@]+@[^\s@]+\.[a-z.]+)/i)?.toLowerCase() ?? null,
    ramo: ramoTxt ? RAMO_PDF[semAcento(ramoTxt)] ?? ramoTxt : null,
    veiculo: g(/VE[IÍ]CULO:\s*(.+?)\s+(?:VALOR DE REFER|TIPO SEGURO|CPF\/CNPJ|TELEFONE|E-MAIL)/i)?.replace(/\s*\(\d{6}-\d\)$/, "") ?? null,
    valorReferencia: refer ? num(refer[1]) : null,
    tipo: g(/TIPO SEGURO:\s*(.+?)\s+(?:SEGURADORA ANTERIOR|B[OÔ]NUS|VIG[EÊ]NCIA)/i),
    seguradoraAnterior: g(/SEGURADORA ANTERIOR:\s*(.+?)\s+(?:B[OÔ]NUS|VIG[EÊ]NCIA)/i),
    bonus: g(/B[OÔ]NUS:\s*(\d+)/i),
    vigenciaInicio: vig ? iso(vig[1]) : null,
    vigenciaFim: vig ? iso(vig[2]) : null,
    elaboradoEm: elab ? iso(elab[1]) : null,
    opcoes,
  };
}

/** Dados que vêm só da mensagem do WhatsApp ("Olá, Mateus... referente ao item X."). */
export function lerMensagem(texto: string) {
  texto = texto.replace(/[*_~]/g, "");
  return {
    primeiroNome: limpo(texto.match(/Ol[aá],?\s+([^.,!\n]+)[.,!]/i)?.[1]),
    item: limpo(texto.match(/referente ao item\s+(.+?)\.\s*(?:Para abrir|$)/is)?.[1]),
  };
}
