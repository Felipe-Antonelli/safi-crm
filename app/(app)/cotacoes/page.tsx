import Link from "next/link";
import { CalendarClock, FileText, Link2, Plus, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { q, q1 } from "@/lib/db";
import { data, dinheiro, diaMes, hojeISO, linkWhats } from "@/lib/format";
import { ORIGENS, RAMOS, STATUS_COTACAO, TIPOS_CONSORCIO, type StatusCotacao } from "@/lib/regras";
import { listarClientesOpcoes } from "@/lib/opcoes";
import { Campo, Filtro, PageHeader, Vazio } from "@/components/ui";
import { FormAcao } from "@/components/FormAcao";
import { SubmitButton } from "@/components/SubmitButton";
import { WhatsIcon } from "@/components/WhatsIcon";
import { atualizarCotacao, criarCotacao, excluirCotacao, importarProposta, mudarStatus, registrarFollowup } from "./actions";
import type { DetalhesProposta } from "@/lib/proposta";

export const metadata = { title: "Cotações" };

type Card = {
  id: number;
  cliente_id: number | null;
  nome: string;
  telefone: string | null;
  produto: string;
  ramo: string | null;
  descricao: string | null;
  seguradora: string | null;
  valor: string | null;
  link: string | null;
  arquivo_id: number | null;
  status: StatusCotacao;
  proximo_contato: string | null;
  motivo_perda: string | null;
  criado_em: string;
  atualizado_em: string;
  detalhes: DetalhesProposta | null;
};

const SELECT = `
  SELECT ct.id, ct.cliente_id, COALESCE(c.nome, ct.contato_nome, 'Sem nome') AS nome, COALESCE(c.telefone, ct.contato_telefone) AS telefone,
         ct.produto, ct.ramo, ct.descricao, ct.seguradora, ct.valor::text AS valor, ct.link, ct.arquivo_id, ct.status,
         ct.proximo_contato::text AS proximo_contato, ct.motivo_perda, ct.criado_em::date::text AS criado_em, ct.atualizado_em::date::text AS atualizado_em, ct.detalhes
    FROM cotacoes ct LEFT JOIN clientes c ON c.id = ct.cliente_id`;

const ABERTAS: StatusCotacao[] = ["nova", "proposta", "followup"];

export default async function Cotacoes({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; abrir?: string; nova?: string; cliente?: string }>;
}) {
  const sp = await searchParams;
  const encerradas = sp.v === "encerradas";
  const hoje = hojeISO();

  const cards = await q<Card>(
    `${SELECT} WHERE ct.status ${encerradas ? "IN ('fechada','perdida')" : "IN ('nova','proposta','followup')"}
     ORDER BY ${encerradas ? "ct.atualizado_em DESC" : "ct.proximo_contato ASC NULLS LAST, ct.criado_em DESC"} LIMIT 300`,
  );
  const aberta = sp.abrir ? await q1<Card>(`${SELECT} WHERE ct.id = $1`, [Number(sp.abrir)]) : null;
  const historico = aberta
    ? await q<{ id: number; texto: string; autor: string | null; quando: string }>(
        `SELECT id, texto, autor, to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') AS quando
           FROM cotacao_historico WHERE cotacao_id = $1 ORDER BY id DESC`,
        [aberta.id],
      )
    : [];
  const clientes = sp.nova ? await listarClientesOpcoes() : [];

  return (
    <>
      <PageHeader titulo="Cotações" sub="Do primeiro contato até fechar. Anexe o PDF ou o link da proposta e acompanhe o retorno.">
        <Filtro href="/cotacoes" ativo={!encerradas}>Em andamento</Filtro>
        <Filtro href="/cotacoes?v=encerradas" ativo={encerradas}>Encerradas</Filtro>
        <Link href="/cotacoes?nova=1" className="btn-primary"><Plus className="h-4 w-4" /> Nova cotação</Link>
      </PageHeader>

      {encerradas ? (
        <div className="card overflow-x-auto">
          {cards.length === 0 ? (
            <Vazio>Nenhuma cotação encerrada ainda.</Vazio>
          ) : (
            <table className="w-full min-w-[720px]">
              <thead className="bg-safi-gray">
                <tr>
                  <th className="th">Cliente</th>
                  <th className="th">Produto</th>
                  <th className="th">Resultado</th>
                  <th className="th">Encerrada em</th>
                  <th className="th text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => (
                  <tr key={c.id} className="tr">
                    <td className="td"><Link href={`/cotacoes?v=encerradas&abrir=${c.id}`} className="font-semibold hover:text-safi-orangeDark">{c.nome}</Link></td>
                    <td className="td">{c.ramo ?? (c.produto === "consorcio" ? "Consórcio" : "Seguro")}</td>
                    <td className="td">
                      <span className={clsx("chip", c.status === "fechada" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700")}>
                        {STATUS_COTACAO[c.status]}
                      </span>
                      {c.motivo_perda && <span className="mt-1 block text-xs text-safi-muted">{c.motivo_perda}</span>}
                    </td>
                    <td className="td text-safi-muted">{data(c.atualizado_em)}</td>
                    <td className="td text-right">{c.valor ? dinheiro(c.valor) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {ABERTAS.map((st) => {
            const lista = cards.filter((c) => c.status === st);
            return (
              <section key={st} className="rounded-xl border border-safi-line bg-[#ECEEF2] p-3">
                <header className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-safi-muted">{STATUS_COTACAO[st]}</h2>
                  <span className="text-xs font-semibold text-safi-muted">{lista.length}</span>
                </header>
                <div className="space-y-2.5">
                  {lista.length === 0 && <p className="py-6 text-center text-xs text-slate-400">vazio</p>}
                  {lista.map((c) => {
                    const atrasado = c.proximo_contato && c.proximo_contato <= hoje;
                    return (
                      <Link
                        key={c.id}
                        href={`/cotacoes?abrir=${c.id}`}
                        scroll={false}
                        className="block rounded-lg border border-safi-line bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-safi-orange hover:shadow"
                      >
                        <p className="font-semibold leading-snug">{c.nome}</p>
                        <p className="mt-0.5 text-xs text-safi-muted">
                          {c.ramo ?? (c.produto === "consorcio" ? "Consórcio" : "Seguro")}
                          {c.descricao ? ` · ${c.descricao}` : ""}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                          {c.valor && <span className="font-semibold">{dinheiro(c.valor)}</span>}
                          {(c.arquivo_id || c.link) && (
                            <span className="inline-flex items-center gap-1 text-safi-muted"><FileText className="h-3.5 w-3.5" /> proposta</span>
                          )}
                          {c.proximo_contato && (
                            <span className={clsx("inline-flex items-center gap-1 rounded px-1.5 py-0.5", atrasado ? "bg-red-50 font-semibold text-red-700" : "bg-safi-gray text-safi-muted")}>
                              <CalendarClock className="h-3.5 w-3.5" /> {c.proximo_contato < hoje ? "atrasado " : c.proximo_contato === hoje ? "hoje " : ""}
                              {diaMes(c.proximo_contato)}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {sp.nova && <NovaCotacao clientes={clientes} clienteId={Number(sp.cliente) || undefined} />}
      {aberta && <Detalhe c={aberta} historico={historico} hoje={hoje} voltar={encerradas ? "/cotacoes?v=encerradas" : "/cotacoes"} />}
    </>
  );
}

function Painel({ titulo, voltar, children }: { titulo: string; voltar: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <Link href={voltar} scroll={false} className="absolute inset-0 bg-black/40" aria-label="Fechar" />
      <aside className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-safi-line bg-white px-5 py-4">
          <h2 className="font-display text-lg font-bold">{titulo}</h2>
          <Link href={voltar} scroll={false} className="rounded-lg p-2 hover:bg-safi-gray" aria-label="Fechar"><X className="h-5 w-5" /></Link>
        </header>
        <div className="p-5">{children}</div>
      </aside>
    </div>
  );
}

function CamposProduto({ c }: { c?: Partial<Card> }) {
  return (
    <>
      <Campo rotulo="Ramo / tipo">
        <input name="ramo" list="ramos" defaultValue={c?.ramo ?? ""} className="input" placeholder="Auto, Residencial, Imóvel..." />
        <datalist id="ramos">
          {[...RAMOS, ...TIPOS_CONSORCIO].map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </Campo>
      <Campo rotulo="Seguradora / administradora">
        <input name="seguradora" defaultValue={c?.seguradora ?? ""} className="input" />
      </Campo>
      <Campo rotulo="O que está sendo cotado" className="sm:col-span-2">
        <input name="descricao" defaultValue={c?.descricao ?? ""} placeholder="Ex.: Honda Civic 2022, placa ABC1D23" className="input" />
      </Campo>
      <Campo rotulo="Valor da proposta (R$)">
        <input name="valor" inputMode="decimal" defaultValue={c?.valor?.replace(".", ",") ?? ""} className="input" />
      </Campo>
      <Campo rotulo="Próximo contato (follow-up)">
        <input name="proximo_contato" type="date" defaultValue={c?.proximo_contato ?? ""} className="input" />
      </Campo>
      <Campo rotulo="Link da proposta (Aggilizador, seguradora...)" className="sm:col-span-2">
        <input name="link" type="url" defaultValue={c?.link ?? ""} placeholder="https://..." className="input" />
      </Campo>
      <Campo rotulo="PDF da proposta" className="sm:col-span-2">
        <input name="arquivo" type="file" accept="application/pdf,image/*" className="input file:mr-3 file:rounded-md file:border-0 file:bg-safi-navy file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" />
      </Campo>
    </>
  );
}

function NovaCotacao({ clientes, clienteId }: { clientes: { id: number; nome: string }[]; clienteId?: number }) {
  return (
    <Painel titulo="Nova cotação" voltar="/cotacoes">
      <FormAcao acao={importarProposta} className="mb-6 rounded-xl border border-safi-orange/40 bg-orange-50/60 p-4">
        <p className="flex items-center gap-2 font-display text-sm font-bold"><Sparkles className="h-4 w-4 text-safi-orange" /> Colar proposta do Aggilizador</p>
        <p className="mt-1 text-xs text-safi-muted">
          Cole a mensagem que vai para o cliente (ou só o link do PDF). O CRM lê o PDF e cria a cotação com cliente, veículo, vigência e todos os preços.
        </p>
        <textarea
          name="mensagem"
          required
          rows={4}
          className="input mt-3"
          placeholder="Olá, Fulano. Conforme solicitado, segue cotação referente ao item... https://report-files.aggilizador.com.br/files/..."
        />
        <div className="mt-3"><SubmitButton>Ler proposta e criar cotação</SubmitButton></div>
      </FormAcao>
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-safi-muted">Ou preencha à mão</p>
      <FormAcao acao={criarCotacao}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Cliente já cadastrado" className="sm:col-span-2">
            <select name="cliente_id" defaultValue={clienteId ?? ""} className="input">
              <option value="">— Cliente novo (preencha abaixo) —</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Nome do contato novo">
            <input name="contato_nome" className="input" />
          </Campo>
          <Campo rotulo="WhatsApp do contato">
            <input name="contato_telefone" inputMode="tel" className="input" />
          </Campo>
          <Campo rotulo="Produto">
            <select name="produto" className="input">
              <option value="seguro">Seguro</option>
              <option value="consorcio">Consórcio</option>
            </select>
          </Campo>
          <Campo rotulo="Origem do contato">
            <select name="origem" className="input">
              <option value="">—</option>
              {ORIGENS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Campo>
          <CamposProduto />
        </div>
        <p className="mt-3 text-xs text-safi-muted">Se você já anexar o PDF ou o link, a cotação entra direto em “Proposta enviada”.</p>
        <div className="mt-5"><SubmitButton>Criar cotação</SubmitButton></div>
      </FormAcao>
    </Painel>
  );
}

function Detalhe({ c, historico, hoje, voltar }: { c: Card; historico: { id: number; texto: string; autor: string | null; quando: string }[]; hoje: string; voltar: string }) {
  const proposta = c.link;
  const msg = `Olá, ${c.nome.split(" ")[0]}! Segue a sua cotação de ${c.ramo ?? (c.produto === "consorcio" ? "consórcio" : "seguro")} da SAFI Corretora.${proposta ? `\n\n${proposta}` : ""}\n\nQualquer dúvida, estou à disposição!`;
  const whats = linkWhats(c.telefone, msg);
  const fechar = c.produto === "consorcio" ? `/consorcios/novo?cotacao=${c.id}` : `/seguros/novo?cotacao=${c.id}`;
  const aberta = ABERTAS.includes(c.status);

  return (
    <Painel titulo={c.nome} voltar={voltar}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip chip-on">{STATUS_COTACAO[c.status]}</span>
        <span className="text-xs text-safi-muted">aberta em {data(c.criado_em)}</span>
        {c.cliente_id && <Link href={`/clientes/${c.cliente_id}`} className="text-xs font-semibold underline">ficha do cliente</Link>}
      </div>

      {/* Ações rápidas */}
      <div className="mt-4 flex flex-wrap gap-2">
        {whats && (
          <a href={whats} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700">
            <WhatsIcon className="h-4 w-4" /> Enviar no WhatsApp
          </a>
        )}
        {c.arquivo_id && (
          <a href={`/arquivos/${c.arquivo_id}`} target="_blank" className="btn-ghost btn-sm"><FileText className="h-4 w-4" /> Ver PDF</a>
        )}
        {c.link && (
          <a href={c.link} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm"><Link2 className="h-4 w-4" /> Abrir link</a>
        )}
      </div>
      {c.arquivo_id && !c.link && (
        <p className="mt-2 text-xs text-safi-muted">Dica: o WhatsApp não anexa o PDF sozinho. Abra o PDF, salve e anexe na conversa — ou cole o link da proposta aqui.</p>
      )}

      {lerDetalhes(c.detalhes) && <ResumoProposta d={lerDetalhes(c.detalhes)!} />}

      {aberta && (
        <div className="mt-5 rounded-xl border border-safi-line p-4">
          <p className="label">Mover para</p>
          <div className="flex flex-wrap gap-2">
            {ABERTAS.filter((s) => s !== c.status).map((s) => (
              <form key={s} action={mudarStatus}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="status" value={s} />
                <button className="btn-ghost btn-sm">{STATUS_COTACAO[s]}</button>
              </form>
            ))}
            <Link href={fechar} className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700">Fechou! Cadastrar {c.produto === "consorcio" ? "consórcio" : "seguro"}</Link>
          </div>
          <form action={mudarStatus} className="mt-3 flex gap-2">
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="status" value="perdida" />
            <input name="motivo_perda" placeholder="Motivo (preço, desistiu, fechou com outro...)" className="input py-1.5 text-xs" />
            <button className="btn-danger btn-sm shrink-0">Perdida</button>
          </form>
        </div>
      )}
      {!aberta && (
        <form action={mudarStatus} className="mt-4">
          <input type="hidden" name="id" value={c.id} />
          <input type="hidden" name="status" value="followup" />
          <button className="btn-ghost btn-sm">Reabrir cotação</button>
        </form>
      )}

      {/* Follow-up */}
      {aberta && (
        <div className="mt-5">
          <h3 className="font-display text-sm font-bold">Registrar contato / follow-up</h3>
          <FormAcao acao={registrarFollowup} className="mt-2">
            <input type="hidden" name="id" value={c.id} />
            <textarea name="texto" rows={2} placeholder="Ex.: Cliente pediu para comparar com a Porto" className="input" />
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="label">Próximo contato</span>
                <input type="date" name="proximo_contato" defaultValue={c.proximo_contato && c.proximo_contato > hoje ? c.proximo_contato : ""} className="input py-2" />
              </label>
              <SubmitButton className="btn-primary">Salvar</SubmitButton>
            </div>
          </FormAcao>
        </div>
      )}

      <div className="mt-6">
        <h3 className="font-display text-sm font-bold">Histórico</h3>
        <ol className="mt-2 space-y-2 border-l-2 border-safi-line pl-4">
          {historico.map((h) => (
            <li key={h.id} className="text-sm">
              <p className="whitespace-pre-line">{h.texto}</p>
              <p className="text-xs text-safi-muted">{h.quando}{h.autor ? ` · ${h.autor}` : ""}</p>
            </li>
          ))}
        </ol>
      </div>

      <details className="mt-6 rounded-xl border border-safi-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">Editar dados da cotação / anexar proposta</summary>
        <FormAcao acao={atualizarCotacao} className="mt-4">
          <input type="hidden" name="id" value={c.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <CamposProduto c={c} />
          </div>
          <div className="mt-4"><SubmitButton>Salvar alterações</SubmitButton></div>
        </FormAcao>
      </details>

      <form action={excluirCotacao} className="mt-4">
        <input type="hidden" name="id" value={c.id} />
        <button className="text-xs font-semibold text-red-700 hover:underline">Excluir cotação</button>
      </form>
    </Painel>
  );
}

function ResumoProposta({ d }: { d: DetalhesProposta }) {
  const info = [
    d.veiculo && ["Veículo", d.veiculo],
    d.valorReferencia && ["Valor de referência", dinheiro(d.valorReferencia)],
    d.vigenciaInicio && ["Vigência", `${data(d.vigenciaInicio)} a ${d.vigenciaFim ? data(d.vigenciaFim) : "—"}`],
    d.tipo && ["Tipo", d.tipo],
    d.seguradoraAnterior && ["Seguradora anterior", d.seguradoraAnterior],
    d.bonus && ["Bônus", d.bonus],
    d.elaboradoEm && ["Cotado em", data(d.elaboradoEm)],
  ].filter(Boolean) as [string, string][];
  return (
    <div className="mt-5 rounded-xl border border-safi-line">
      <p className="border-b border-safi-line px-4 py-3 font-display text-sm font-bold">Proposta do Aggilizador</p>
      <dl className="grid gap-x-4 gap-y-2 px-4 py-3 text-sm sm:grid-cols-2">
        {info.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-safi-muted">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {d.opcoes.length > 0 && (
        <div className="overflow-x-auto border-t border-safi-line">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="th">#</th>
                <th className="th text-right">Preço</th>
                <th className="th">Pagamento</th>
                <th className="th text-right">Franquia</th>
              </tr>
            </thead>
            <tbody>
              {d.opcoes.map((o, i) => (
                <tr key={`${o.numero}-${i}`} className={clsx("tr", i === 0 && "bg-emerald-50/70")}>
                  <td className="td text-safi-muted">{i + 1}</td>
                  <td className="td whitespace-nowrap text-right font-semibold">{dinheiro(o.preco)}</td>
                  <td className="td text-xs text-safi-muted">{o.pagamento ?? "—"}</td>
                  <td className="td whitespace-nowrap text-right">{o.franquia != null ? dinheiro(o.franquia) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-2 text-[11px] text-safi-muted">
            Os nomes das seguradoras ficam nos logos do PDF — confira em “Ver PDF”. Ao fechar, informe a seguradora escolhida.
          </p>
        </div>
      )}
    </div>
  );
}

/** Aceita detalhes salvos como objeto ou como texto JSON; devolve null se não for uma proposta válida. */
function lerDetalhes(v: unknown): DetalhesProposta | null {
  let d = v;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch {
      return null;
    }
  }
  if (!d || typeof d !== "object") return null;
  const p = d as DetalhesProposta;
  return { ...p, opcoes: Array.isArray(p.opcoes) ? p.opcoes : [] };
}
