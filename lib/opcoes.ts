import "server-only";
import { q } from "./db";

export const listarClientesOpcoes = () =>
  q<{ id: number; nome: string }>("SELECT id, nome FROM clientes ORDER BY lower(nome)");

export const listarParceiros = (tipo: "seguradora" | "administradora") =>
  q<{ id: number; nome: string; comissao_padrao: string | null; ramos: string[] | null }>(
    "SELECT id, nome, comissao_padrao::text AS comissao_padrao, ramos FROM parceiros WHERE tipo = $1 ORDER BY lower(nome)",
    [tipo],
  );
