export function AuthCard({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-safi-navy px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/escudo-claro.svg" alt="" className="h-14 w-auto" />
          <p className="mt-4 font-display text-xl font-extrabold tracking-wide text-white">SAFI</p>
          <p className="text-xs uppercase tracking-[0.25em] text-white/60">Corretora de Seguros</p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
          <h1 className="font-display text-xl font-bold">{titulo}</h1>
          <p className="mt-1 text-sm text-safi-muted">{subtitulo}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
