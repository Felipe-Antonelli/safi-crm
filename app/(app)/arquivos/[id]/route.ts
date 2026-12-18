import { q1 } from "@/lib/db";
import { lerSessao } from "@/lib/auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await lerSessao())) return new Response("Não autorizado", { status: 401 });
  const { id } = await params;
  const a = await q1<{ nome: string; tipo: string; dados: Uint8Array }>("SELECT nome, tipo, dados FROM arquivos WHERE id = $1", [Number(id)]);
  if (!a) return new Response("Arquivo não encontrado", { status: 404 });
  return new Response(new Uint8Array(a.dados), {
    headers: {
      "Content-Type": a.tipo,
      "Content-Disposition": `${new URL(req.url).searchParams.has("baixar") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
