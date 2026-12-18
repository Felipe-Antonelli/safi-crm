import Link from "next/link";
import { notFound } from "next/navigation";
import { Cake, ClipboardList, FolderOpen, KeyRound, Mail, MapPin, Pencil, Phone, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { data, dinheiro, diasEntre, hojeISO, linkWhats } from "@/lib/format";
import { FORMAS_PAGAMENTO, STATUS_COTACAO, comissaoSeguro, resumoExtras, situacaoSeguro, type StatusCotacao } from "@/lib/regras";
import { BadgeSituacao, PageHeader, Vazio } from "@/components/ui";
import { FormAcao } from "@/components/FormAcao";
import { SubmitButton } from "@/components/SubmitButton";
import { WhatsIcon } from "@/components/WhatsIcon";
import { adicionarNota, excluirNota } from "../actions";
import { documentosDoCliente, situacaoDocs } from "@/lib/documentos";
import { EnviarDocumentos, LinhaDocumento, SeloDocs } from "@/components/Documentos";

type Cliente = {
  id: number;
  nome: string;
  cpf_cnpj: string | null;
  telefone: string | null;
  email: string | null;
  nascimento: string | null;
  cidade: string | null;
  endereco: string | null;
  origem: string | null;
  observacoes: string | null;
  criado_em: string;
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await q1<{ nome: string }>("SELECT nome FROM clientes WHERE id = $1", [Number(id)]);
  return { title: c?.nome ?? "Cliente" };
}

export default async function ClienteDetalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id: idTxt } = await params;
  const id = Number(idTxt);
  const c = await q1<Cliente>(
    `SELECT id, nome, cpf_cnpj, telefone, email, nascimento::text AS nascimento, cidade, endereco, origem, observacoes, criado_em::date::text AS criado_em
       FROM clientes WHERE id = $1`,
    [id],
  );
  if (!c) notFound();
  const hoje = hojeISO();

  const [seguros, consorcios, cotacoes, notas, docs] = await Promise.all([
    q<{
      id: number; ramo: string; descricao: string | null; placa: string | null; apolice: string | null; parceiro: string | null;
      inicio: string; fim: string; premio: string; comissao_pct: string; comissao_valor: string | null; forma_pagamento: string; parcelas: number; status: string; dados: Record<string, string> | null;
    }>(
      `SELECT s.id, s.ramo, s.descricao, s.placa, s.apolice, p.nome AS parceiro, s.inicio::text AS inicio, s.fim::text AS fim,
              s.premio::text AS premio, s.comissao_pct::text AS comissao_pct, s.comissao_valor::text AS comissao_valor, s.forma_pagamento, s.parcelas, s.status, s.dados
         FROM seguros s LEFT JOIN parceiros p ON p.id = s.parceiro_id
        WHERE s.cliente_id = $1
        ORDER BY (s.status = 'ativo') DESC, s.fim DESC`,
      [id],
    ),
    q<{ id: number; tipo: string; parceiro: string | null; grupo: string | null; cota: string | null; valor_carta: string; status: string; adesao: string }>(
      `SELECT k.id, k.tipo, p.nome AS parceiro, k.grupo, k.cota, k.valor_carta::text AS valor_carta, k.status, k.adesao::text AS adesao
         FROM consorcios k LEFT JOIN parceiros p ON p.id = k.parceiro_id WHERE k.cliente_id = $1 ORDER BY k.adesao DESC`,
      [id],
    ),
    q<{ id: number; ramo: string | null; produto: string; status: StatusCotacao; valor: string | null; criado_em: string }>(
      `SELECT id, ramo, produto, status, valor::text AS valor, criado_em::date::text AS criado_em FROM cotacoes WHERE cliente_id = $1 ORDER BY criado_em DESC`,
      [id],
    ),
    q<{ id: number; texto: string; autor: string | null; criado_em: string }>(
      `SELECT id, texto, autor, to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS criado_em FROM notas WHERE cliente_id = $1 ORDER BY id DESC`,
      [id],
    ),
    documentosDoCliente(id),
  ]);

  const docsDe = (seguroId: number) => docs.filter((d) => d.seguro_id === seguroId);
  const opcoesSeguro = seguros.map((s) => ({
    id: s.id,
    rotulo: [s.ramo, s.parceiro, s.descricao, `${data(s.inicio)}`].filter(Boolean).join(" · ") + (s.status === "ativo" ? "" : ` (${s.status})`),
  }));
  const pendencias = seguros
    .filter((s) => s.status === "ativo" && s.fim >= hoje)
    .map((s) => ({ s, sit: situacaoDocs(docsDe(s.id)) }))
    .filter((x) => !x.sit.completo);
  const temAtivo = seguros.some((s) => s.status === "ativo" && s.fim >= hoje);

  const ativos = seguros.filter((s) => s.status === "ativo");
  const premioAtivo = ativos.reduce((t, s) => t + Number(s.premio), 0);
  const whats = linkWhats(c.telefone, `Olá, ${c.nome.split(" ")[0]}! Aqui é da SAFI Corretora de Seguros.`);
  let idade: number | null = null;
  if (c.nascimento) idade = Math.floor(diasEntre(c.nascimento, hoje) / 365.25);

  return (
    <>
      <PageHeader
        titulo={c.nome}
        sub={`Cliente desde ${data(c.criado_em)}${c.origem ? ` · veio por ${c.origem}` : ""}`}
      >
        {whats && (
          <a href={whats} target="_blank" rel="noopener noreferrer" className="btn border border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700">
            <WhatsIcon className="h-4 w-4" /> WhatsApp
          </a>
        )}
        <Link href={`/clientes/${id}/editar`} className="btn-ghost">
          <Pencil className="h-4 w-4" /> Editar
        </Link>
      </PageHeader>

      {temAtivo &&
        (pendencias.length ? (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>Documentação pendente:</strong>{" "}
            {pendencias
              .map(({ s, sit }) => `${s.ramo}${s.parceiro ? ` (${s.parceiro})` : ""}: falta ${[!sit.proposta && "proposta", !sit.apolice && "apólice"].filter(Boolean).join(" e ")}`)
              .join(" · ")}
            . <a href="#documentos" className="font-semibold underline">Enviar documentos</a>
          </div>
        ) : (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            ✓ Documentação em dia: todos os seguros ativos têm proposta e apólice.
          </div>
        ))}

      <div className="grid gap-5 xl:grid-cols-[320px_1fr] [&>*]:min-w-0">
        {/* Coluna de dados */}
        <div className="space-y-5">
          <div className="card p-5">
            <dl className="space-y-3 text-sm">
              <Info icone={<ShieldCheck className="h-4 w-4" />} rotulo="CPF / CNPJ" valor={c.cpf_cnpj} />
              <Info icone={<Phone className="h-4 w-4" />} rotulo="Telefone" valor={c.telefone} />
              <Info icone={<Mail className="h-4 w-4" />} rotulo="E-mail" valor={c.email && <a className="underline" href={`mailto:${c.email}`}>{c.email}</a>} />
              <Info
                icone={<Cake className="h-4 w-4" />}
                rotulo="Nascimento"
                valor={c.nascimento && `${data(c.nascimento)}${idade != null ? ` (${idade} anos)` : ""}`}
              />
              <Info icone={<MapPin className="h-4 w-4" />} rotulo="Endereço" valor={[c.endereco, c.cidade].filter(Boolean).join(" · ") || null} />
            </dl>
            {c.observacoes && <p className="mt-4 whitespace-pre-line rounded-lg bg-safi-gray p-3 text-sm">{c.observacoes}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <p className="kpi-label">Seguros ativos</p>
              <p className="mt-1 font-display text-2xl font-bold">{ativos.length}</p>
            </div>
            <div className="card p-4">
              <p className="kpi-label">Prêmio ativo</p>
              <p className="mt-1 font-display text-lg font-bold">{dinheiro(premioAtivo)}</p>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2 className="card-title">Anotações e follow-up</h2>
            </div>
            <div className="p-4">
              <FormAcao acao={adicionarNota}>
                <input type="hidden" name="cliente_id" value={id} />
                <textarea name="texto" rows={2} required placeholder="Ex.: Ligou pedindo cotação do carro da esposa" className="input" />
                <div className="mt-2">
                  <SubmitButton className="btn-primary btn-sm">Salvar anotação</SubmitButton>
                </div>
              </FormAcao>
              <ul className="mt-4 space-y-3">
                {notas.map((n) => (
                  <li key={n.id} className="group rounded-lg border border-safi-line p-3">
                    <p className="whitespace-pre-line text-sm">{n.texto}</p>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-safi-muted">
                      <span>{n.criado_em}{n.autor ? ` · ${n.autor}` : ""}</span>
                      <form action={excluirNota}>
                        <input type="hidden" name="id" value={n.id} />
                        <input type="hidden" name="cliente_id" value={id} />
                        <button className="opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100" aria-label="Excluir anotação">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Coluna de produtos */}
        <div className="min-w-0 space-y-5">
          <section className="card">
            <div className="card-head">
              <h2 className="card-title"><ShieldCheck className="h-4 w-4 text-safi-orange" /> Seguros</h2>
              <Link href={`/seguros/novo?cliente=${id}`} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> Novo seguro</Link>
            </div>
            {seguros.length === 0 ? (
              <Vazio>Nenhum seguro cadastrado para este cliente.</Vazio>
            ) : (
              <ul>
                {seguros.map((s) => {
                  const sit = situacaoSeguro(s.status, s.fim, hoje);
                  const dias = diasEntre(hoje, s.fim);
                  const comissao = comissaoSeguro(s);
                  return (
                    <li key={s.id} className="border-t border-safi-line first:border-t-0">
                      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                        <Link href={`/seguros/${s.id}`} className="min-w-0 flex-1 hover:opacity-80">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{s.ramo}</span>
                            <BadgeSituacao s={sit} />
                            <span className="text-sm text-safi-muted">{s.parceiro ?? "Seguradora não informada"}</span>
                          </div>
                          <p className="mt-1 truncate text-sm text-safi-muted">
                            {[s.descricao, s.placa, ...resumoExtras(s.ramo, s.dados), s.apolice && `${s.ramo === "Saúde" ? "Contrato" : "Apólice"} ${s.apolice}`].filter(Boolean).join(" · ") || "—"}
                          </p>
                          {((s.status === "ativo" && s.fim >= hoje) || docsDe(s.id).length > 0) && (
                            <div className="mt-1.5">
                              <SeloDocs {...situacaoDocs(docsDe(s.id))} />
                            </div>
                          )}
                          <p className="mt-1 text-xs text-safi-muted">
                            Vigência {data(s.inicio)} a <strong className="text-safi-navy">{data(s.fim)}</strong>
                            {sit === "vencendo" && <span className="text-amber-700"> · renova em {dias} dias</span>}
                            {sit === "vencido" && <span className="text-red-700"> · venceu há {-dias} dias</span>}
                          </p>
                        </Link>
                        <div className="flex items-center gap-4 sm:text-right">
                          <div>
                            <p className="font-semibold">{dinheiro(s.premio)}</p>
                            <p className="text-xs text-safi-muted">
                              comissão {dinheiro(comissao)}{s.comissao_valor != null ? " (valor único)" : ""} · {FORMAS_PAGAMENTO[s.forma_pagamento as keyof typeof FORMAS_PAGAMENTO]?.rotulo ?? s.forma_pagamento}
                              {s.parcelas > 1 && !["cartao", "avista"].includes(s.forma_pagamento) ? ` ${s.parcelas}x` : ""}
                            </p>
                          </div>
                          {(sit === "vencendo" || sit === "vencido") && (
                            <Link href={`/seguros/novo?renovar=${s.id}`} className="btn-orange btn-sm shrink-0">
                              <RefreshCw className="h-3.5 w-3.5" /> Renovar
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card scroll-mt-6" id="documentos">
            <div className="card-head">
              <h2 className="card-title"><FolderOpen className="h-4 w-4 text-safi-orange" /> Documentos</h2>
              <span className="text-xs text-safi-muted">{docs.length} arquivo(s)</span>
            </div>
            <div className="p-5">
              <EnviarDocumentos clienteId={id} seguros={opcoesSeguro} />
              {docs.length > 0 && (
                <div className="mt-5 space-y-4">
                  {[
                    ...opcoesSeguro.filter((o) => docsDe(o.id).length).map((o) => ({ chave: `s${o.id}`, rotulo: o.rotulo, f: (d: (typeof docs)[number]) => d.seguro_id === o.id })),
                    ...consorcios
                      .filter((k) => docs.some((d) => d.consorcio_id === k.id))
                      .map((k) => ({ chave: `k${k.id}`, rotulo: `Consórcio ${k.tipo} · ${k.parceiro ?? ""} · grupo ${k.grupo ?? "—"} cota ${k.cota ?? "—"}`, f: (d: (typeof docs)[number]) => d.consorcio_id === k.id })),
                    ...(docs.some((d) => !d.seguro_id && !d.consorcio_id)
                      ? [{ chave: "sem", rotulo: "Sem seguro vinculado", f: (d: (typeof docs)[number]) => !d.seguro_id && !d.consorcio_id }]
                      : []),
                  ].map((o) => (
                    <div key={o.chave}>
                      <p className="text-xs font-semibold uppercase tracking-wide text-safi-muted">{o.rotulo}</p>
                      <ul className="divide-y divide-safi-line">
                        {docs
                          .filter(o.f)
                          .map((d) => (
                            <LinhaDocumento key={d.id} d={d} seguros={opcoesSeguro} />
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title"><KeyRound className="h-4 w-4 text-safi-orange" /> Consórcios</h2>
              <Link href={`/consorcios/novo?cliente=${id}`} className="btn-ghost btn-sm"><Plus className="h-3.5 w-3.5" /> Novo consórcio</Link>
            </div>
            {consorcios.length === 0 ? (
              <Vazio>Nenhum consórcio.</Vazio>
            ) : (
              <ul>
                {consorcios.map((k) => (
                  <li key={k.id} className="border-t border-safi-line first:border-t-0">
                    <Link href={`/consorcios/${k.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-safi-gray/60">
                      <div>
                        <p className="font-semibold">{k.tipo} · {k.parceiro ?? "—"}</p>
                        <p className="text-xs text-safi-muted">Grupo {k.grupo ?? "—"} · Cota {k.cota ?? "—"} · adesão {data(k.adesao)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{dinheiro(k.valor_carta)}</p>
                        <p className="text-xs capitalize text-safi-muted">{k.status}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title"><ClipboardList className="h-4 w-4 text-safi-orange" /> Cotações</h2>
              <Link href={`/cotacoes?nova=1&cliente=${id}`} className="btn-ghost btn-sm"><Plus className="h-3.5 w-3.5" /> Nova cotação</Link>
            </div>
            {cotacoes.length === 0 ? (
              <Vazio>Nenhuma cotação.</Vazio>
            ) : (
              <ul>
                {cotacoes.map((ct) => (
                  <li key={ct.id} className="border-t border-safi-line first:border-t-0">
                    <Link href={`/cotacoes?abrir=${ct.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-safi-gray/60">
                      <div>
                        <p className="font-semibold">{ct.ramo ?? (ct.produto === "consorcio" ? "Consórcio" : "Seguro")}</p>
                        <p className="text-xs text-safi-muted">aberta em {data(ct.criado_em)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold">{STATUS_COTACAO[ct.status]}</p>
                        {ct.valor && <p className="text-xs text-safi-muted">{dinheiro(ct.valor)}</p>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function Info({ icone, rotulo, valor }: { icone: React.ReactNode; rotulo: string; valor: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-safi-muted">{icone}</span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-safi-muted">{rotulo}</dt>
        <dd className="break-words">{valor || <span className="text-safi-muted">—</span>}</dd>
      </div>
    </div>
  );
}
