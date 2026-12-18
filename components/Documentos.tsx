"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileText, Loader2, Trash2, Upload, XCircle } from "lucide-react";
import clsx from "clsx";
import { TIPOS_DOC } from "@/lib/regras";
import { alterarDocumento, enviarDocumento, excluirDocumento, type ResultadoEnvio } from "@/app/(app)/documentos/actions";

export type OpcaoSeguro = { id: number; rotulo: string };
export type DocItem = { id: number; seguro_id: number | null; consorcio_id?: number | null; tipo: string; arquivo_id: number; nome: string; criado_em: string };

/** Envio de documentos: vários arquivos de uma vez (um por requisição), com detecção de proposta/apólice. */
export function EnviarDocumentos({ clienteId, seguros, seguroFixo, consorcioFixo }: { clienteId: number; seguros: OpcaoSeguro[]; seguroFixo?: number; consorcioFixo?: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [tipo, setTipo] = useState(consorcioFixo ? "contrato" : "auto");
  const [seguro, setSeguro] = useState(seguroFixo ? String(seguroFixo) : "");
  const [enviando, setEnviando] = useState<string | null>(null);
  const [resultados, setResultados] = useState<ResultadoEnvio[]>([]);
  const [arrastando, setArrastando] = useState(false);

  // ouvinte nativo de "change": dispara sempre, inclusive ao escolher o mesmo arquivo de novo
  const enviarRef = useRef<(a: File[]) => void>(() => {});
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const h = () => enviarRef.current(Array.from(el.files ?? []));
    el.addEventListener("change", h);
    return () => el.removeEventListener("change", h);
  }, []);

  async function enviar(arquivos: File[]) {
    if (!arquivos.length) return;
    setResultados([]);
    const out: ResultadoEnvio[] = [];
    for (const f of arquivos) {
      setEnviando(f.name);
      const fd = new FormData();
      fd.set("cliente_id", String(clienteId));
      fd.set("tipo", tipo);
      if (seguro) fd.set("seguro_id", seguro);
      if (consorcioFixo) fd.set("consorcio_id", String(consorcioFixo));
      fd.set("arquivo", f);
      try {
        out.push(await enviarDocumento(fd));
      } catch {
        out.push({ ok: false, mensagem: `${f.name}: não foi possível enviar (arquivo grande demais ou conexão).` });
      }
      setResultados([...out]);
    }
    setEnviando(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  enviarRef.current = (a) => {
    if (!enviando) enviar(a);
  };

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="label">Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="input">
            <option value="auto">Detectar sozinho (proposta / apólice)</option>
            {Object.entries(TIPOS_DOC).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        {!seguroFixo && !consorcioFixo && (
          <label className="block">
            <span className="label">Seguro</span>
            <select value={seguro} onChange={(e) => setSeguro(e.target.value)} className="input">
              <option value="">Descobrir pelo PDF</option>
              {seguros.map((s) => (
                <option key={s.id} value={s.id}>{s.rotulo}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          if (!enviando) enviar(Array.from(e.dataTransfer.files));
        }}
        className={clsx(
          "mt-3 flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm transition-colors",
          arrastando ? "border-safi-orange bg-safi-orangeLight" : "border-safi-line hover:border-safi-navy",
        )}
      >
        {enviando ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-safi-orange" />
            <span>Enviando {enviando}...</span>
          </>
        ) : (
          <>
            <Upload className="h-5 w-5 text-safi-orange" />
            <span className="font-semibold">Arraste os PDFs aqui ou clique para escolher</span>
            <span className="text-xs text-safi-muted">Pode mandar vários de uma vez · até 4 MB cada</span>
          </>
        )}
        <input
          ref={input}
          type="file"
          multiple
          accept="application/pdf,image/*"
          className="sr-only"
          disabled={!!enviando}
        />
      </label>
      {resultados.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {resultados.map((r, i) => (
            <li key={i} className={clsx("flex items-start gap-2", r.ok ? "text-emerald-700" : "text-red-700")}>
              {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              {r.mensagem}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Linha de um documento: abrir, mudar tipo/seguro, excluir. */
export function LinhaDocumento({ d, seguros }: { d: DocItem; seguros?: OpcaoSeguro[] }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const salvar = (tipo: string, seguroId: string) =>
    start(async () => {
      const fd = new FormData();
      fd.set("id", String(d.id));
      fd.set("tipo", tipo);
      fd.set("seguro_id", seguroId);
      await alterarDocumento(fd);
      router.refresh();
    });
  return (
    <li className={clsx("flex flex-wrap items-center gap-2 py-2", pend && "opacity-60")}>
      <a href={`/arquivos/${d.arquivo_id}`} target="_blank" className="flex min-w-0 flex-1 items-center gap-2 hover:text-safi-orangeDark">
        <FileText className="h-4 w-4 shrink-0 text-safi-orange" />
        <span className="truncate text-sm font-medium">{d.nome}</span>
        <span className="shrink-0 text-xs text-safi-muted">{d.criado_em}</span>
      </a>
      <a href={`/arquivos/${d.arquivo_id}?baixar=1`} className="rounded p-1 text-safi-muted hover:text-safi-navy" aria-label={`Baixar ${d.nome}`} title="Baixar">
        <Download className="h-4 w-4" />
      </a>
      <select value={d.tipo} onChange={(e) => salvar(e.target.value, String(d.seguro_id ?? ""))} className="input w-auto py-1 text-xs" aria-label="Tipo do documento">
        {Object.entries(TIPOS_DOC).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      {seguros && !d.consorcio_id && (
        <select value={d.seguro_id ?? ""} onChange={(e) => salvar(d.tipo, e.target.value)} className="input w-auto max-w-[200px] py-1 text-xs" aria-label="Seguro do documento">
          <option value="">Sem seguro</option>
          {seguros.map((s) => (
            <option key={s.id} value={s.id}>{s.rotulo}</option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={() => {
          if (!confirm(`Excluir ${d.nome}?`)) return;
          start(async () => {
            const fd = new FormData();
            fd.set("id", String(d.id));
            await excluirDocumento(fd);
            router.refresh();
          });
        }}
        className="rounded p-1 text-safi-muted hover:text-red-700"
        aria-label={`Excluir ${d.nome}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}

/** Selo: proposta ✓ / apólice ✓ */
export function SeloDocs({ proposta, apolice }: { proposta: boolean; apolice: boolean }) {
  const item = (ok: boolean, rot: string) => (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold",
        ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800",
      )}
    >
      {ok ? "✓" : "✗"} {rot}
    </span>
  );
  return (
    <span className="inline-flex gap-1">
      {item(proposta, "Proposta")}
      {item(apolice, "Apólice")}
    </span>
  );
}
