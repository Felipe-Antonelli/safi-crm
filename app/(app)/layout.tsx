import { exigirSessao } from "@/lib/auth";
import { buscarAlertas } from "@/lib/alertas";
import { Sidebar } from "@/components/Sidebar";
import { Notificacoes } from "@/components/Notificacoes";
import { BuscaGlobal } from "@/components/BuscaGlobal";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao();
  const alertas = await buscarAlertas();
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar usuario={sessao.nome} />
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-end gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
          <BuscaGlobal />
          <Notificacoes alertas={alertas} />
        </header>
        <main className="px-4 pb-16 pt-2 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
