import { empresas } from "@cicluz/db/schema";
import { banco, pool } from "../banco/conexao.ts";
import { recalcularOrigem } from "../produtos/produtos.service.ts";

// Migração dos fabricados (Ficha do Produto, passo 3; P-72 resposta 4, aprovada): depois da migration 0025, cada produto recebe a
// origem pelo grupo dele (FAB. PRÓPRIA PROD FINAL → fabricado final; FAB. PRÓPRIA PROD BASE → fabricado base; todos com a ficha
// PENDENTE). Roda uma vez no deploy, depois das migrations. Rodar de novo não muda nada (só grava o que difere).
// Uso: npm run produtos:origem --workspace @cicluz/api
try {
  for (const e of await banco.select({ id: empresas.id, nome: empresas.nome }).from(empresas)) {
    const r = await recalcularOrigem(e.id);
    console.info(`[produtos:origem] ${e.nome}: ${r.fabricados} passaram a fabricado, ${r.comprados} a comprado`);
  }
  console.info("[produtos:origem] concluído");
} catch (error) {
  console.error("[produtos:origem] falhou:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
