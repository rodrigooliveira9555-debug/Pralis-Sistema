import { asc, eq } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

// MER - Catálogo e Preço-Base (entrega 12): os produtos da tabela, só o que a tela usa (o resto do catálogo mora no documento do Compras).
export const produtosDoCatalogo = (empresaId: string) =>
  banco
    .select({
      id: produtos.id,
      descricao: produtos.descricao,
      codigoInterno: produtos.codigoInterno,
      status: produtos.status,
      liberadoCompra: produtos.liberadoCompra,
      dados: produtos.dados,
    })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId))
    .orderBy(asc(produtos.descricao));
