import "server-only";

/**
 * Acesso ao banco.
 * - Com DATABASE_URL (produção): Postgres de verdade (Neon, Supabase...).
 * - Sem DATABASE_URL (testes locais): PGlite, um Postgres embutido salvo em .data/.
 * As consultas são SQL puro com parâmetros ($1, $2...), iguais nos dois casos.
 */

type Linha = Record<string, unknown>;
type Executor = {
  query: <T = Linha>(sql: string, params?: unknown[]) => Promise<T[]>;
  exec: (sql: string) => Promise<void>;
  schema?: (sql: string) => Promise<void>;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parceiros (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL DEFAULT 'seguradora',
  comissao_padrao NUMERIC(6,2),
  contato TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clientes (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  cpf_cnpj TEXT,
  telefone TEXT,
  email TEXT,
  nascimento DATE,
  cidade TEXT,
  endereco TEXT,
  origem TEXT,
  observacoes TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clientes_nome_idx ON clientes (lower(nome));

CREATE TABLE IF NOT EXISTS seguros (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  parceiro_id INTEGER REFERENCES parceiros(id) ON DELETE SET NULL,
  ramo TEXT NOT NULL DEFAULT 'Auto',
  apolice TEXT,
  descricao TEXT,
  placa TEXT,
  inicio DATE NOT NULL,
  fim DATE NOT NULL,
  premio NUMERIC(12,2) NOT NULL DEFAULT 0,
  comissao_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  forma_pagamento TEXT NOT NULL DEFAULT 'cartao',
  parcelas INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ativo',
  renovado_de INTEGER REFERENCES seguros(id) ON DELETE SET NULL,
  observacoes TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS seguros_cliente_idx ON seguros (cliente_id);
CREATE INDEX IF NOT EXISTS seguros_fim_idx ON seguros (fim);

CREATE TABLE IF NOT EXISTS consorcios (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  parceiro_id INTEGER REFERENCES parceiros(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL DEFAULT 'Imóvel',
  grupo TEXT,
  cota TEXT,
  valor_carta NUMERIC(14,2) NOT NULL DEFAULT 0,
  prazo_meses INTEGER,
  parcela NUMERIC(12,2),
  comissao_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  adesao DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ativo',
  contemplado_em DATE,
  observacoes TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS arquivos (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  tamanho INTEGER NOT NULL,
  dados BYTEA NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cotacoes (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
  contato_nome TEXT,
  contato_telefone TEXT,
  produto TEXT NOT NULL DEFAULT 'seguro',
  ramo TEXT,
  descricao TEXT,
  seguradora TEXT,
  valor NUMERIC(12,2),
  link TEXT,
  arquivo_id INTEGER REFERENCES arquivos(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'nova',
  proximo_contato DATE,
  motivo_perda TEXT,
  origem TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE cotacoes ADD COLUMN IF NOT EXISTS detalhes JSONB;
ALTER TABLE seguros ADD COLUMN IF NOT EXISTS dados JSONB;
ALTER TABLE seguros ADD COLUMN IF NOT EXISTS comissao_valor NUMERIC(12,2);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS ramos TEXT[];
CREATE TABLE IF NOT EXISTS recebimentos (
  id SERIAL PRIMARY KEY,
  tipo TEXT NOT NULL,
  ref_id INTEGER NOT NULL,
  mes TEXT NOT NULL,
  previsto NUMERIC(12,2) NOT NULL DEFAULT 0,
  valor NUMERIC(12,2) NOT NULL DEFAULT 0,
  recebido_em DATE NOT NULL DEFAULT CURRENT_DATE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tipo, ref_id, mes)
);
CREATE INDEX IF NOT EXISTS recebimentos_mes_idx ON recebimentos (mes);
CREATE TABLE IF NOT EXISTS documentos (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  seguro_id INTEGER REFERENCES seguros(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL DEFAULT 'outro',
  arquivo_id INTEGER NOT NULL REFERENCES arquivos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documentos_cliente_idx ON documentos (cliente_id);
CREATE INDEX IF NOT EXISTS documentos_seguro_idx ON documentos (seguro_id);
ALTER TABLE consorcios ADD COLUMN IF NOT EXISTS flex_pct NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE documentos ADD COLUMN IF NOT EXISTS consorcio_id INTEGER REFERENCES consorcios(id) ON DELETE CASCADE;
CREATE TABLE IF NOT EXISTS migracoes (nome TEXT PRIMARY KEY, feita_em TIMESTAMPTZ NOT NULL DEFAULT now());
UPDATE cotacoes SET status = 'nova' WHERE status = 'cotando';
UPDATE parceiros SET comissao_padrao = 3.5 WHERE nome ILIKE '%servopa%' AND comissao_padrao IS NULL;
UPDATE cotacoes SET detalhes = (detalhes #>> '{}')::jsonb WHERE jsonb_typeof(detalhes) = 'string';

CREATE TABLE IF NOT EXISTS cotacao_historico (
  id SERIAL PRIMARY KEY,
  cotacao_id INTEGER NOT NULL REFERENCES cotacoes(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  autor TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tarefas (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  cliente_id INTEGER REFERENCES clientes(id) ON DELETE CASCADE,
  cotacao_id INTEGER REFERENCES cotacoes(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'tarefa',
  feita BOOLEAN NOT NULL DEFAULT false,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notas (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  autor TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

const PARCEIROS_INICIAIS: [string, string][] = [
  ["Allianz", "seguradora"],
  ["Azul Seguros", "seguradora"],
  ["Bradesco Seguros", "seguradora"],
  ["HDI Seguros", "seguradora"],
  ["Itaú Seguros", "seguradora"],
  ["Mapfre Seguros", "seguradora"],
  ["Porto Seguro", "seguradora"],
  ["Tokio Marine Seguradora", "seguradora"],
  ["Yelum Seguros", "seguradora"],
  ["Zurich Seguros", "seguradora"],
  ["Suhai Seguradora", "seguradora"],
  ["Ezze Seguros", "seguradora"],
  ["Aliro Seguro", "seguradora"],
  ["Porto Seguro Consórcio", "administradora"],
  ["Consórcio Servopa", "administradora"],
];

declare global {
  // eslint-disable-next-line no-var
  var __safiDb: Promise<Executor> | undefined;
}

async function criarExecutor(): Promise<Executor> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { max: 5, prepare: false, idle_timeout: 20, onnotice: () => {} });
    return {
      // o schema roda com trava: duas instâncias subindo juntas não brigam (evita "deadlock detected")
      schema: async (q: string) => {
        await sql.begin(async (tx) => {
          await tx.unsafe("SELECT pg_advisory_xact_lock(724501)");
          await tx.unsafe(q);
        });
      },
      query: async <T,>(q: string, params: unknown[] = []) =>
        (await sql.unsafe(q, params as never[])) as unknown as T[],
      exec: async (q: string) => {
        await sql.unsafe(q);
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.env.PGLITE_DIR ?? "./.data/pglite");
  return {
    query: async <T,>(q: string, params: unknown[] = []) => (await db.query<T>(q, params)).rows,
    exec: async (q: string) => {
      await db.exec(q);
    },
  };
}

async function iniciar(): Promise<Executor> {
  const ex = await criarExecutor();
  await (ex.schema ?? ex.exec)(SCHEMA);
  const [{ total }] = await ex.query<{ total: number }>("SELECT count(*)::int AS total FROM parceiros");
  if (total === 0) {
    for (const [nome, tipo] of PARCEIROS_INICIAIS) {
      await ex.query("INSERT INTO parceiros (nome, tipo) VALUES ($1, $2) ON CONFLICT DO NOTHING", [nome, tipo]);
    }
  }
  // operadoras de saúde com que a SAFI trabalha (roda uma vez só; se apagar, não volta)
  const feita = await ex.query("INSERT INTO migracoes (nome) VALUES ('saude-2026-12') ON CONFLICT DO NOTHING RETURNING nome");
  if (feita.length) {
    for (const nome of ["Unimed", "Hapvida"]) {
      await ex.query(
        "INSERT INTO parceiros (nome, tipo, ramos) VALUES ($1, 'seguradora', ARRAY['Saúde']) ON CONFLICT (nome) DO UPDATE SET ramos = ARRAY['Saúde']",
        [nome],
      );
    }
  }
  return ex;
}

function db(): Promise<Executor> {
  if (!globalThis.__safiDb) {
    globalThis.__safiDb = iniciar().catch((e) => {
      globalThis.__safiDb = undefined;
      throw e;
    });
  }
  return globalThis.__safiDb;
}

/** Executa uma consulta e devolve as linhas. */
export async function q<T = Linha>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(sql, params);
}

/** Executa uma consulta e devolve só a primeira linha (ou null). */
export async function q1<T = Linha>(sql: string, params: unknown[] = []): Promise<T | null> {
  const linhas = await q<T>(sql, params);
  return linhas[0] ?? null;
}
