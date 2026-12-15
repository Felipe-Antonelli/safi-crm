import { lerSessao } from "@/lib/auth";
import { modelo } from "@/lib/importar";

export async function GET(req: Request) {
  if (!(await lerSessao())) return new Response("Não autorizado", { status: 401 });
  const tipo = new URL(req.url).searchParams.get("tipo") === "clientes" ? "clientes" : "seguros";
  return new Response(new Uint8Array(modelo(tipo)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="modelo-${tipo}-safi.xlsx"`,
    },
  });
}
