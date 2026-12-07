import { type PerfilSessao, Uniformes as U } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { proibido } from "../erros.ts";
import * as repo from "./uniformes.repository.ts";
import { listar } from "./uniformes.service.ts";

// Transferência do aparelho (DP bloco 07a): o que estava só no navegador (cicluz-uniformes-v1) vai uma vez ao servidor, pelo
// administrador. O servidor só grava o que ainda não existe (mesmo id); pessoa que não existe no servidor fica pelo nome; devolução cuja
// retirada de origem não veio fica sem origem. Não confere saldo: é o histórico como estava no aparelho.
export async function importar(perfil: PerfilSessao, corpo: unknown): Promise<U.ImportacaoResposta> {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador transfere os uniformes do aparelho.", "UNIFORMES_SEM_ACESSO");
  const envio = U.importacaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const recebidos = { movimentos: 0, compras: 0, pecas: 0, cargos: 0 };
  let jaExistiam = 0;
  let semColaborador = 0;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const pecas = new Set(t.pecas.map((p) => p.pecaId));
    for (const p of envio.pecas) {
      if (pecas.has(p.pecaId)) {
        jaExistiam++;
        continue;
      }
      pecas.add(p.pecaId);
      await repo.inserirPeca(tx, empresaId, p.pecaId, { estoqueInicial: p.estoqueInicial, custoCentavos: null, vendaCentavos: p.vendaCentavos, atualizadoPor: perfil.usuarioId });
      recebidos.pecas++;
    }
    const cargos = new Set(t.cargos.map((c) => c.cargoChave));
    for (const c of envio.cargos) {
      if (cargos.has(c.cargoChave)) {
        jaExistiam++;
        continue;
      }
      cargos.add(c.cargoChave);
      await repo.inserirCargo(tx, empresaId, c.cargoChave, c.cargoNome, perfil.usuarioId, c.itens);
      recebidos.cargos++;
    }
    const compras = new Set(t.compras.map((c) => c.id));
    for (const c of envio.compras) {
      if (compras.has(c.id)) {
        jaExistiam++;
        continue;
      }
      compras.add(c.id);
      const campos = { data: c.data, fornecedorId: c.fornecedorId, fornecedorNome: c.fornecedorNome || null, whatsapp: c.whatsapp, situacao: c.situacao };
      await repo.inserirCompra(tx, empresaId, c.id, campos, perfil.usuarioId, c.itens);
      recebidos.compras++;
    }
    const movimentos = new Set(t.movimentos.map((m) => m.id));
    const pessoas = await repo.colaboradoresExistentes(
      tx,
      empresaId,
      [...new Set(envio.movimentos.map((m) => m.colaboradorId).filter((x): x is string => !!x))]
    );
    // Retiradas antes das devoluções: a devolução aponta para a retirada de origem.
    const ordem = [...envio.movimentos.filter((m) => m.tipo !== "devolvido"), ...envio.movimentos.filter((m) => m.tipo === "devolvido")];
    for (const m of ordem) {
      if (movimentos.has(m.id)) {
        jaExistiam++;
        continue;
      }
      const colaboradorId = m.colaboradorId && pessoas.has(m.colaboradorId) ? m.colaboradorId : null;
      if (!colaboradorId) semColaborador++;
      const devolucaoDe = m.devolucaoDe && movimentos.has(m.devolucaoDe) ? m.devolucaoDe : null;
      movimentos.add(m.id);
      const campos = { tipo: m.tipo, data: m.data, colaboradorId, colaboradorNome: m.colaboradorNome, cargoNome: m.cargoNome || null, devolucaoDe, situacao: m.situacao };
      await repo.inserirMovimento(tx, empresaId, m.id, campos, perfil.usuarioId, m.itens);
      recebidos.movimentos++;
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniformes",
      entidadeId: "transferencia-do-aparelho",
      acao: "criou",
      depois: { ...recebidos, jaExistiam, semColaborador }
    });
  });
  return { ...(await listar(perfil)), recebidos, jaExistiam, semColaborador };
}
