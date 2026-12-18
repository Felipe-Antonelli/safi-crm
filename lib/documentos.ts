import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { q } from "./db";

import { TIPOS_DOC, type TipoDoc } from "./regras";
export { TIPOS_DOC, type TipoDoc };

export type Documento = { id: number; seguro_id: number | null; consorcio_id: number | null; tipo: TipoDoc; arquivo_id: number; nome: string; criado_em: string };

export async function documentosDoCliente(clienteId: number) {
  return q<Documento>(
    `SELECT id, seguro_id, consorcio_id, tipo, arquivo_id, nome, to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS criado_em
       FROM documentos WHERE cliente_id = $1 ORDER BY criado_em DESC`,
    [clienteId],
  );
}

/** Situação da documentação de um seguro: precisa ter proposta e apólice. */
export function situacaoDocs(docs: { tipo: string }[]) {
  const proposta = docs.some((d) => d.tipo === "proposta");
  const apolice = docs.some((d) => d.tipo === "apolice");
  return { proposta, apolice, completo: proposta && apolice };
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Lê o texto do PDF (primeiras páginas). Devolve "" se não for PDF legível. */
export async function textoPdf(dados: Uint8Array): Promise<string> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(dados));
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text).slice(0, 20000);
  } catch {
    return "";
  }
}

/** Descobre se o PDF é proposta ou apólice pelo conteúdo (e pelo nome do arquivo). */
export function detectarTipo(texto: string, nomeArquivo: string): TipoDoc | null {
  const nome = semAcento(nomeArquivo).toLowerCase();
  const t = semAcento(texto);
  const inicio = t.slice(0, 1500);
  if (/endosso/.test(nome)) return "endosso";
  if (/PARTICIPA[CÇ][AÃ]O A GRUPO\s*DE CONS[OÓ]RCIO|GRUPO DE CONS[OÓ]RCIO, POR ADES[AÃ]O/i.test(t.slice(0, 3000))) return "contrato";
  if (/boleto|fatura/.test(nome)) return "boleto";
  if (/DADOS DO\(?A?\)? PROPONENTE|PROPOSTA DE (SEGURO|ADESAO)|^\s*PROPOSTA\b/i.test(inicio)) return "proposta";
  if (/^\s*AP[OÓ]LICE\b|DADOS DA AP[OÓ]LICE|emite a presente ap[oó]lice|CERTIFICADO N/i.test(t.slice(0, 4000))) return "apolice";
  if (/proposta/.test(nome)) return "proposta";
  if (/apolice|certificado/.test(nome)) return "apolice";
  if (/proponente/i.test(t)) return "proposta";
  if (/ap[oó]lice/i.test(t)) return "apolice";
  return null;
}

/** Tenta achar o número da apólice no texto. */
export function numeroApolice(texto: string): string | null {
  const t = semAcento(texto);
  const m =
    t.match(/Apolice\s+Endosso[^\n]*\n\s*([\d][\d.\-/]{5,})/i) ||
    t.match(/N(?:o|º|°|umero)\.?\s*(?:da\s+)?Apolice\s*[:\-]?\s*([\d][\d.\-/]{5,})/i) ||
    t.match(/Apolice\s*(?:N(?:o|º|°)\.?)?\s*[:\-]\s*([\d][\d.\-/]{5,})/i);
  return m ? m[1].replace(/[.\-/]+$/, "") : null;
}

/** Datas dd/mm/aaaa que aparecem no texto, em ISO. */
export function datasNoTexto(texto: string): Set<string> {
  const out = new Set<string>();
  for (const m of texto.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g)) out.add(`${m[3]}-${m[2]}-${m[1]}`);
  return out;
}
