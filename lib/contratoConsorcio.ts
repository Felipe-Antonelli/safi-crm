import "server-only";
import { textoPdf } from "./documentos";

/** Dados lidos do contrato/proposta de adesão de consórcio (modelo Servopa). */
export type ContratoConsorcio = {
  administradora: string | null;
  tipo: "Imóvel" | "Veículo" | "Serviços" | "Outro";
  valorCarta: number | null;
  prazoMeses: number | null;
  parcela: number | null;
  flexPct: number;
  grupo: string | null;
  cota: string | null;
  contrato: string | null;
  adesao: string | null;
  observacoes: string;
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

const num = (s: string | null | undefined) => (s ? Number(s.replace(/\./g, "").replace(",", ".")) : null);
const iso = (d: string | null | undefined) => {
  const m = d?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const limpo = (s: string | null | undefined) => {
  const v = (s ?? "").replace(/\s+/g, " ").trim();
  return v || null;
};
const PREP = new Set(["de", "da", "do", "das", "dos", "e"]);
export const capitalizar = (s: string) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i) => (i > 0 && PREP.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");

export function lerContratoConsorcio(texto: string): ContratoConsorcio {
  const t = texto.replace(/\r/g, "");
  const um = (re: RegExp) => limpo(t.match(re)?.[1]);
  // campo da ficha cadastral: "Rótulo (*)\nvalor"
  const campo = (rotulo: string) => {
    const m = t.match(new RegExp(`${rotulo}\\s*(?:\\(\\*\\))?[ \\t]*\\n([^\\n]+)`, "i"));
    const v = limpo(m?.[1]);
    return v && !/\(\*\)$/.test(v) ? v : null;
  };

  const credito = (um(/CR[EÉ]DITO\s+P\/?\s*([A-ZÁÉÍÓÚÇÃÕ ]+)/i) ?? "").toUpperCase();
  const tipo: ContratoConsorcio["tipo"] = /IM[OÓ]V/.test(credito)
    ? "Imóvel"
    : /VE[IÍ]C|AUTO|MOTO|CAMINH|PESAD|LEVE/.test(credito)
      ? "Veículo"
      : /SERVI/.test(credito)
        ? "Serviços"
        : /im[oó]vel/i.test(t.slice(0, 600))
          ? "Imóvel"
          : "Veículo";

  const cpf = um(/CPF\s*\(\*\)\s*\n\s*([\d.\-]{11,14})/) ?? um(/CNPJ\s*\(\*\)\s*\n\s*([\d./\-]{14,18})/);
  const nome = campo("Nome Completo") ?? campo("Raz[aã]o Social");
  const rua = campo("Rua");
  const numero = campo("N[uú]mero");
  const compl = campo("Complemento");
  const bairro = campo("Bairro");
  const cep = um(/CEP\s*\(\*\)\s*\n\s*([\d.\-]{8,10})/);
  const cidade = um(/Cidade\s*\(\*\)\s*\n([^\n]+)/);
  const uf = um(/Ficha Cadastral\s*([A-Za-zÀ-ú ]+)$/m);

  const taxa = um(/Taxa de Administra[cç][aã]o:\s*([\d,]+\s*%)/i);
  const flex = um(/Flex:\s*(\d+\s*%)/i);
  const contrato = um(/Contrato:\s*(\S+)/i);
  const forma = campo("Forma de Pagamento");
  const parcelaCheia = um(/Valor\s+Valor\s*\n\s*1\s+[\s\S]*?R\$\s*([\d.]+,\d{2})\s+R\$\s*[\d.]+,\d{2}\s*\n/);

  const obs = [
    contrato && `Contrato ${contrato}`,
    taxa && `taxa de adm. ${taxa}`,
    flex && `parcela reduzida (flex) ${flex} até a contemplação`,
    parcelaCheia && `parcela cheia R$ ${parcelaCheia}`,
    forma && `pagamento: ${forma}`,
  ].filter(Boolean);

  return {
    administradora: /SERVOPA/i.test(t) ? "Servopa" : /PORTO SEGURO/i.test(t) ? "Porto" : null,
    tipo,
    valorCarta: num(um(/Valor do Cr[eé]dito:\s*R\$\s*([\d.]+,\d{2})/i)),
    prazoMeses: Number(um(/Prazo de pagamento\s*contratado:\s*(\d+)/i) ?? um(/Prazo total de dura[cç][aã]o do\s*grupo:\s*(\d+)/i)) || null,
    flexPct: Number(flex?.replace(/\D/g, "") ?? 0) || 0,
    parcela: num(um(/Sem Seguro:\s*R\$\s*([\d.]+,\d{2})/i)) ?? num(parcelaCheia),
    grupo: um(/(?:^|\n|\s)Grupo:\s*(\S+)/),
    cota: um(/(?:^|\n|\s)Cota:\s*(\S+)/),
    contrato,
    adesao: iso(um(/Data de Ades[aã]o:\s*(\d{2}\/\d{2}\/\d{4})/i)),
    observacoes: obs.length ? `Lido do contrato: ${obs.join(" · ")}.` : "",
    cliente: {
      nome: nome ? capitalizar(nome) : null,
      cpfCnpj: cpf,
      nascimento: iso(campo("Data de Nascimento")),
      email: campo("E-mail")?.toLowerCase() ?? null,
      telefone: campo("Celular") ?? campo("Telefone"),
      endereco: limpo([rua && capitalizar(rua), numero, compl && capitalizar(compl), bairro && capitalizar(bairro), cep && `CEP ${cep}`].filter(Boolean).join(", ")),
      cidade: cidade ? capitalizar(cidade) + (uf ? `/${uf.trim() === "Paraná" ? "PR" : uf.trim()}` : "") : null,
    },
  };
}

export async function lerContratoPdf(dados: Uint8Array) {
  return lerContratoConsorcio(await textoPdf(dados));
}
