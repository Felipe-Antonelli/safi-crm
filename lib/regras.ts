import { somarMeses } from "./format";

export const RAMOS = ["Auto", "Moto", "Caminhão", "Residencial", "Empresarial", "Vida", "Saúde", "Viagem", "Pet", "Rural", "Responsabilidade Civil", "Outro"] as const;
export const TIPOS_CONSORCIO = ["Imóvel", "Veículo", "Serviços", "Outro"] as const;
export const ORIGENS = ["Indicação", "Instagram", "Google", "Site", "WhatsApp", "Renovação", "Outro"] as const;

export const FORMAS_PAGAMENTO = {
  cartao: { rotulo: "Cartão de crédito", comissaoAVista: true },
  avista: { rotulo: "À vista (Pix/boleto único)", comissaoAVista: true },
  boleto: { rotulo: "Boleto parcelado", comissaoAVista: false },
  debito: { rotulo: "Débito em conta parcelado", comissaoAVista: false },
} as const;
export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO;

export const STATUS_COTACAO = {
  nova: "Nova cotação",
  proposta: "Proposta enviada",
  followup: "Follow-up",
  fechada: "Fechada",
  perdida: "Perdida",
} as const;
export type StatusCotacao = keyof typeof STATUS_COTACAO;

/**
 * Como a comissão de um seguro entra no caixa:
 * - Cartão de crédito / à vista: 100% da comissão no mês de início da vigência.
 * - Boleto ou débito parcelado: a comissão é dividida pelas parcelas, uma por mês,
 *   conforme o cliente vai pagando (a partir do mês de início).
 * Seguros cancelados param de gerar parcelas a partir do cancelamento (não modelado: some tudo).
 */
export function cronogramaComissao(s: {
  inicio: string;
  premio: number;
  comissao_pct: number;
  comissao_valor?: number | string | null;
  forma_pagamento: string;
  parcelas: number;
}): { mes: string; valor: number }[] {
  const total = comissaoSeguro(s);
  const mes0 = s.inicio.slice(0, 7);
  // comissão em valor fixo (ex.: plano de saúde): recebida de uma vez, no mês de início
  if (temValorFixo(s.comissao_valor)) return [{ mes: mes0, valor: total }];
  const forma = (FORMAS_PAGAMENTO as Record<string, { comissaoAVista: boolean }>)[s.forma_pagamento];
  const n = Math.max(1, Number(s.parcelas) || 1);
  if (!forma || forma.comissaoAVista || n === 1) return [{ mes: mes0, valor: total }];
  const parcela = Math.floor((total / n) * 100) / 100;
  const out = Array.from({ length: n }, (_, i) => ({ mes: somarMeses(mes0, i), valor: parcela }));
  out[n - 1].valor = round2(total - parcela * (n - 1));
  return out;
}

export const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Comissão de consórcio (tabela Servopa, 3,5% da carta), paga de forma fracionada conforme
 * o consorciado paga as parcelas da cota. Chave = nº da parcela da cota; valor = % da carta.
 * Parcela 1 cai no mês da adesão, parcela N cai N-1 meses depois.
 */
export const TABELA_CONSORCIO = {
  imovel: { 1: 0.5, 2: 0.5, 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.5, 12: 0.5 },
  movel: { 1: 1, 3: 1, 5: 1, 10: 0.5 },
} as const;
export const COMISSAO_CONSORCIO_PADRAO = 3.5;

/**
 * Parcela flex (ex.: 50%): a comissão também é dividida — (100 − flex)% entra pela tabela
 * e o restante (flex%) só é pago quando o cliente for contemplado, no mês da contemplação.
 * Enquanto não houver contemplação, essa parte fica "a receber na contemplação" (sem mês).
 */
export function cronogramaConsorcio(k: {
  adesao: string;
  tipo: string;
  valor_carta: number | string;
  comissao_pct: number | string;
  flex_pct?: number | string | null;
  contemplado_em?: string | null;
}): { mes: string | null; parcela: number; pct: number; valor: number; contemplacao?: boolean }[] {
  const tabela = k.tipo === "Imóvel" ? TABELA_CONSORCIO.imovel : TABELA_CONSORCIO.movel;
  const pct = Number(k.comissao_pct) || 0;
  const carta = Number(k.valor_carta) || 0;
  const flex = Math.min(100, Math.max(0, Number(k.flex_pct) || 0)) / 100;
  const mes0 = k.adesao.slice(0, 7);
  const total = round2((carta * pct) / 100);
  const antes = round2(total * (1 - flex));
  const entradas = Object.entries(tabela).map(([n, p]) => ({ parcela: Number(n), pct: ((p * pct) / COMISSAO_CONSORCIO_PADRAO) * (1 - flex) }));
  const out: { mes: string | null; parcela: number; pct: number; valor: number; contemplacao?: boolean }[] = entradas.map((e) => ({
    mes: somarMeses(mes0, e.parcela - 1),
    parcela: e.parcela,
    pct: round2(e.pct),
    valor: round2((carta * e.pct) / 100),
  }));
  // ajusta centavos na última para fechar o total exato
  const soma = out.reduce((t, x) => t + x.valor, 0);
  if (out.length) out[out.length - 1].valor = round2(out[out.length - 1].valor + antes - soma);
  if (flex > 0) {
    out.push({ mes: k.contemplado_em ? k.contemplado_em.slice(0, 7) : null, parcela: 0, pct: round2(pct * flex), valor: round2(total - antes), contemplacao: true });
  }
  return out;
}

const temValorFixo = (v: unknown) => v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v));

/** Comissão total do seguro: valor fixo (R$) quando informado; senão prêmio × %. */
export function comissaoSeguro(s: { premio: number | string; comissao_pct: number | string; comissao_valor?: number | string | null }) {
  if (temValorFixo(s.comissao_valor)) return round2(Number(s.comissao_valor));
  return round2((Number(s.premio) * Number(s.comissao_pct)) / 100);
}

/** SQL equivalente a comissaoSeguro (alias da tabela seguros = s). */
export const SQL_COMISSAO = "COALESCE(s.comissao_valor, s.premio * s.comissao_pct / 100)";

export type SituacaoSeguro = "ativo" | "vencendo" | "vencido" | "cancelado" | "renovado";

export function situacaoSeguro(status: string, fim: string, hoje: string): SituacaoSeguro {
  if (status === "cancelado") return "cancelado";
  if (status === "renovado") return "renovado";
  if (fim < hoje) return "vencido";
  const limite = new Date(hoje + "T12:00:00Z");
  limite.setUTCDate(limite.getUTCDate() + 30);
  if (fim <= limite.toISOString().slice(0, 10)) return "vencendo";
  return "ativo";
}

/** Campo extra do seguro, específico de cada ramo (fica em seguros.dados). */
export type CampoExtra = { chave: string; rotulo: string; placeholder?: string; opcoes?: string[]; numero?: boolean; largo?: boolean };
export type ConfigRamo = {
  bem: { rotulo: string; placeholder: string };
  placa?: boolean;
  /** rótulo do campo de prêmio */
  premio?: string;
  /** comissão normalmente é um valor fixo em R$, recebido uma vez (ex.: saúde) */
  comissaoFixa?: boolean;
  inicio?: string;
  fim?: string;
  extras: CampoExtra[];
};

const VEICULO = (tipo: string, ex: string): ConfigRamo => ({
  bem: { rotulo: `${tipo} (marca, modelo, ano)`, placeholder: ex },
  placa: true,
  extras: [
    { chave: "condutor", rotulo: "Condutor principal", placeholder: "Se não for o próprio cliente" },
    { chave: "cep_pernoite", rotulo: "CEP de pernoite" },
    { chave: "uso", rotulo: "Uso", opcoes: ["Particular", "Aplicativo / táxi", "Comercial"] },
  ],
});

export const CONFIG_RAMO: Record<string, ConfigRamo> = {
  Auto: VEICULO("Veículo", "Ex.: Fiat Toro Ranch 2024"),
  Moto: VEICULO("Moto", "Ex.: Honda CG 160 2023"),
  "Caminhão": {
    bem: { rotulo: "Caminhão (marca, modelo, ano)", placeholder: "Ex.: Mercedes Atego 2425 2020" },
    placa: true,
    extras: [
      { chave: "implemento", rotulo: "Implemento / carroceria", placeholder: "Baú, graneleiro, sider..." },
      { chave: "carga", rotulo: "Tipo de carga", placeholder: "Ex.: alimentos, mudanças" },
      { chave: "condutor", rotulo: "Condutor principal" },
    ],
  },
  Residencial: {
    bem: { rotulo: "Endereço do imóvel", placeholder: "Rua, número, bairro, cidade" },
    extras: [
      { chave: "tipo_imovel", rotulo: "Tipo de imóvel", opcoes: ["Casa", "Apartamento", "Sobrado", "Chácara", "Casa em condomínio"] },
      { chave: "ocupacao", rotulo: "Ocupação", opcoes: ["Moradia habitual", "Veraneio", "Alugado para terceiros", "Desocupado"] },
      { chave: "cobertura_incendio", rotulo: "Cobertura de incêndio (R$)", numero: true },
    ],
  },
  Empresarial: {
    bem: { rotulo: "Empresa / atividade", placeholder: "Ex.: Lanchonete, lavanderia, escritório" },
    extras: [
      { chave: "cnpj", rotulo: "CNPJ" },
      { chave: "endereco_risco", rotulo: "Endereço do risco", largo: true },
      { chave: "cobertura_basica", rotulo: "Cobertura básica (R$)", numero: true },
    ],
  },
  Vida: {
    bem: { rotulo: "Segurado(s)", placeholder: "Quem está coberto" },
    extras: [
      { chave: "modalidade", rotulo: "Modalidade", opcoes: ["Individual", "Em grupo / empresarial"] },
      { chave: "capital", rotulo: "Capital segurado (R$)", numero: true },
      { chave: "beneficiarios", rotulo: "Beneficiários", largo: true },
    ],
  },
  "Saúde": {
    bem: { rotulo: "Plano", placeholder: "Ex.: Unimed Estilo, Hapvida Mix" },
    premio: "Mensalidade do plano (R$)",
    comissaoFixa: true,
    inicio: "Início do contrato",
    fim: "Aniversário do contrato (reajuste)",
    extras: [
      { chave: "contratacao", rotulo: "Contratação", opcoes: ["Individual", "Familiar", "Empresarial (PME)", "Coletivo por adesão"] },
      { chave: "vidas", rotulo: "Nº de vidas", numero: true },
      { chave: "acomodacao", rotulo: "Acomodação", opcoes: ["Enfermaria", "Apartamento"] },
      { chave: "coparticipacao", rotulo: "Coparticipação", opcoes: ["Sem coparticipação", "Com coparticipação"] },
      { chave: "abrangencia", rotulo: "Abrangência", opcoes: ["Municipal", "Regional", "Estadual", "Nacional"] },
      { chave: "carteirinha", rotulo: "Nº da carteirinha" },
      { chave: "beneficiarios", rotulo: "Beneficiários (nomes)", largo: true },
    ],
  },
  Viagem: {
    bem: { rotulo: "Destino", placeholder: "Ex.: Europa, Estados Unidos" },
    inicio: "Data de ida",
    fim: "Data de volta",
    extras: [
      { chave: "viajantes", rotulo: "Viajantes", largo: true },
      { chave: "motivo", rotulo: "Motivo", opcoes: ["Lazer", "Negócios", "Estudos"] },
    ],
  },
  Pet: {
    bem: { rotulo: "Nome do pet", placeholder: "Ex.: Thor" },
    extras: [
      { chave: "especie", rotulo: "Espécie", opcoes: ["Cachorro", "Gato"] },
      { chave: "raca", rotulo: "Raça" },
      { chave: "idade", rotulo: "Idade" },
    ],
  },
  Rural: {
    bem: { rotulo: "Propriedade / bem rural", placeholder: "Ex.: Sítio São José, trator" },
    extras: [
      { chave: "area", rotulo: "Área (ha)", numero: true },
      { chave: "cultura", rotulo: "Cultura / atividade", placeholder: "Soja, gado, maquinário..." },
    ],
  },
  "Responsabilidade Civil": {
    bem: { rotulo: "Profissão / atividade", placeholder: "Ex.: Médico, engenheiro, síndico" },
    extras: [
      { chave: "registro", rotulo: "Registro profissional", placeholder: "CRM, CREA..." },
      { chave: "limite", rotulo: "Limite de cobertura (R$)", numero: true },
    ],
  },
  Outro: { bem: { rotulo: "Bem segurado", placeholder: "O que está segurado" }, extras: [] },
};
export const configRamo = (ramo: string | null | undefined): ConfigRamo => CONFIG_RAMO[ramo ?? ""] ?? CONFIG_RAMO.Outro;

/** Seguradora aparece no ramo? Sem ramos marcados = todos os ramos, menos Saúde (operadoras de saúde são à parte). */
export const parceiroAtendeRamo = (ramos: string[] | null | undefined, ramo: string) =>
  ramos && ramos.length ? ramos.includes(ramo) : ramo !== "Saúde";

/** Resumo legível dos campos extras de um seguro. */
export function resumoExtras(ramo: string, dados: Record<string, string> | null | undefined): string[] {
  if (!dados) return [];
  return configRamo(ramo).extras.filter((c) => dados[c.chave]).map((c) => (c.opcoes ? dados[c.chave] : `${c.rotulo}: ${dados[c.chave]}`));
}

/** Documentos do seguro. Um seguro está "em dia" quando tem proposta e apólice. */
export const TIPOS_DOC = { proposta: "Proposta", apolice: "Apólice", contrato: "Contrato de consórcio", endosso: "Endosso", boleto: "Boleto / fatura", outro: "Outro" } as const;
export type TipoDoc = keyof typeof TIPOS_DOC;
