import type { PerfilSessao } from "@cicluz/shared";
import type { TransacaoBanco } from "../banco/conexao.ts";
import { atualizarDocumento, registrarHistorico, travarDocumentos } from "../documentos/documentos.repository.ts";
import { conflito } from "../erros.ts";

// O servidor mexendo no estoque do documento do Compras (cicluz-compras-v1; decisão do Zé de 16/12/2026), DENTRO da transação de quem
// chama: o Abastecimento (o pedido) e a ordem pronta do Mapa. Trava o documento, aplica a mudança, grava a versão nova e o histórico.
// Os outros aparelhos veem o Compras novo como "dados salvos em outro aparelho".
export const CHAVE_COMPRAS = "cicluz-compras-v1";

let contador = 0;
export const novoIdMovimento = (prefixo: string) =>
  `${prefixo}-${Date.now().toString(36)}-${(++contador).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** O documento do Compras dentro da transação, travado (a mesma trava de gravarNoCompras: a gravação espera a outra terminar). */
export async function lerComprasTravado(tx: TransacaoBanco, empresaId: string): Promise<Record<string, unknown> | null> {
  const [linha] = await travarDocumentos(tx, empresaId, [CHAVE_COMPRAS]);
  if (!linha) return null;
  try {
    return JSON.parse(linha.valor) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Aplica `mudar` ao documento do Compras e grava, se algo entrou. Sem o documento (Compras nunca aberto), recusa: nada é gravado. */
export async function gravarNoCompras(
  tx: TransacaoBanco,
  // Só a empresa e a conta: a página pública do fornecedor grava em nome de quem enviou a cotação (sem sessão).
  perfil: Pick<PerfilSessao, "usuarioId"> & { empresa: { id: string } },
  mudar: (doc: Record<string, unknown>) => { doc: Record<string, unknown>; entraram: number }
): Promise<void> {
  const empresaId = perfil.empresa.id;
  const [doc] = await travarDocumentos(tx, empresaId, [CHAVE_COMPRAS]);
  if (!doc) throw conflito("O estoque do Compras ainda não existe nesta empresa: abra o Compras uma vez antes.", "COMPRAS_SEM_DOCUMENTO");
  let atual: Record<string, unknown>;
  try {
    atual = JSON.parse(doc.valor) as Record<string, unknown>;
  } catch {
    throw conflito("O documento do Compras está ilegível: o estoque não foi mexido.", "COMPRAS_ILEGIVEL");
  }
  const r = mudar(atual);
  if (!r.entraram) return;
  const valor = JSON.stringify(r.doc);
  const gravado = await atualizarDocumento(tx, { empresaId, chave: CHAVE_COMPRAS, valor, usuarioId: perfil.usuarioId, versaoBase: doc.versao });
  if (!gravado) throw conflito("O Compras mudou neste instante: tente de novo.", "COMPRAS_MUDOU");
  await registrarHistorico(tx, [{ empresaId, chave: CHAVE_COMPRAS, valor, versao: gravado.versao, tipo: "gravada", usuarioId: perfil.usuarioId }]);
}
