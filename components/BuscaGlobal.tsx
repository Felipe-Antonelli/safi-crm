"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function BuscaGlobal() {
  const router = useRouter();
  return (
    <form
      className="relative w-full max-w-xs"
      onSubmit={(e) => {
        e.preventDefault();
        const t = new FormData(e.currentTarget).get("q");
        router.push(`/clientes?q=${encodeURIComponent(String(t ?? ""))}`);
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input name="q" placeholder="Buscar cliente, CPF, placa..." className="input pl-9" aria-label="Buscar cliente" />
    </form>
  );
}
