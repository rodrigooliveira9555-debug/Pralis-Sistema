import { eq } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

// MER - Contagem de Estoque e o estoque por produto (entrega 13): o cadastro dos produtos da tabela, só o que o estoque usa. O saldo e os
// números dos 3 meses são o estado da loja, que continua no documento do Compras.
export const cadastroDosProdutos = (empresaId: string) =>
  banco
    .select({
      id: produtos.id,
      descricao: produtos.descricao,
      status: produtos.status,
      liberadoCompra: produtos.liberadoCompra,
      codigoInterno: produtos.codigoInterno,
      codigoBarras: produtos.codigoBarras,
      grupoId: produtos.grupoId,
      subgrupoId: produtos.subgrupoId,
      custo: produtos.custo,
      dados: produtos.dados
    })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId));
