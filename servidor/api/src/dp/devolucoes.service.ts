import { Devolucoes as D, type PerfilSessao } from "@cicluz/shared";
import { z } from "zod";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { listar } from "./checklist.service.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirEditar, naoEncontrado } from "./colaboradores.service.ts";
import * as desligamentos from "./desligamento.repository.ts";
import * as repo from "./devolucoes.repository.ts";

// Devolução no desligamento (0076, 11/12/2026, P-91): o DP lança o crachá, a chave e o EPI fora do Uniformes que a pessoa tem e registra
// a devolução, em DES - Demissão / Desligamento. Mesma regra do checklist da demissão: quem edita colaboradores, só com desligamento em
// andamento ou concluído (a rescisão pode fechar depois). Item lançado por engano é retirado, nunca apagado. Devolve o checklist da
// demissão inteiro, que já traz a lista.

const idItem = z.string().uuid();
const mudouAntes = () =>
  conflito("Outro aparelho mudou este item agora. Recarregue e confira antes de gravar.", "DEVOLUCAO_VERSAO");
const naoAchou = () => new ErroDominio("Item de devolução não encontrado. Recarregue a lista.", 404, "DEVOLUCAO_NAO_ENCONTRADA");
const resumo = (x: Pick<repo.LinhaDevolucao, "tipo" | "descricao" | "situacao" | "devolvidoEm">) => ({
  tipo: x.tipo,
  descricao: x.descricao,
  situacao: x.situacao,
  devolvidoEm: x.devolvidoEm
});

async function exigirDesligamento(tx: TransacaoBanco, empresaId: string, id: string) {
  const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
  if (!pessoa) throw naoEncontrado();
  const d = await desligamentos.ultimo(tx, empresaId, id);
  if (!d || d.situacao === "cancelado") {
    throw new ErroDominio("Inicie o desligamento antes de lançar o que a pessoa tem a devolver.", 400, "DEVOLUCAO_SEM_DESLIGAMENTO");
  }
}

export async function lancar(perfil: PerfilSessao, id: string, corpo: unknown) {
  exigirEditar(perfil);
  const envio = D.novoItemDevolucaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await exigirDesligamento(tx, empresaId, id);
    const campos = { tipo: envio.tipo, descricao: envio.descricao, identificacao: envio.identificacao || null, situacao: "pendente" };
    const itemId = await repo.inserir(tx, {
      empresaId,
      colaboradorId: id,
      ...campos,
      criadoPor: perfil.usuarioId,
      atualizadoPor: perfil.usuarioId
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_devolucoes",
      entidadeId: itemId,
      acao: "criou",
      antes: null,
      depois: resumo({ ...campos, devolvidoEm: null })
    });
  });
  return listar(perfil, "demissao");
}

export async function gravar(perfil: PerfilSessao, id: string, item: string, corpo: unknown) {
  exigirEditar(perfil);
  const itemId = idItem.parse(item);
  const envio = D.gravacaoDevolucaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await exigirDesligamento(tx, empresaId, id);
    const antes = await repo.item(tx, empresaId, id, itemId);
    if (!antes) throw naoAchou();
    if (antes.versao !== envio.versao) throw mudouAntes();
    const campos = {
      tipo: envio.tipo,
      descricao: envio.descricao,
      identificacao: envio.identificacao || null,
      situacao: envio.situacao,
      devolvidoEm: envio.devolvidoEm,
      observacao: envio.observacao || null
    };
    if (!(await repo.atualizar(tx, empresaId, itemId, antes.versao, { ...campos, atualizadoPor: perfil.usuarioId }))) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_devolucoes",
      entidadeId: itemId,
      acao: "alterou",
      antes: resumo(antes),
      depois: resumo(campos)
    });
  });
  return listar(perfil, "demissao");
}

export async function retirar(perfil: PerfilSessao, id: string, item: string, corpo: unknown) {
  exigirEditar(perfil);
  const itemId = idItem.parse(item);
  const { versao } = D.retiradaDevolucaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await exigirDesligamento(tx, empresaId, id);
    const antes = await repo.item(tx, empresaId, id, itemId);
    if (!antes) throw naoAchou();
    if (antes.versao !== versao) throw mudouAntes();
    if (antes.situacao !== "pendente") {
      throw new ErroDominio("Item com devolução registrada não sai da lista: corrija a devolução.", 400, "DEVOLUCAO_REGISTRADA");
    }
    const removidoEm = new Date();
    const ok = await repo.atualizar(tx, empresaId, itemId, antes.versao, {
      removidoPor: perfil.usuarioId,
      removidoEm,
      atualizadoPor: perfil.usuarioId
    });
    if (!ok) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_devolucoes",
      entidadeId: itemId,
      acao: "desativou",
      antes: resumo(antes),
      depois: null,
      motivo: "Lançado por engano"
    });
  });
  return listar(perfil, "demissao");
}
