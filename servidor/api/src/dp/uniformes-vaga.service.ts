import { Uniformes as U, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import { listar } from "./uniformes.service.ts";
import * as repo from "./uniformes.repository.ts";
import { postoPorId } from "./vaga.repository.ts";

// Kit de uniforme da vaga (ficha da vaga, 0071; P-81 D3/D5, Marco 10/12/2026): as peças e o máximo de cada uma de um posto
// substituem o vínculo cargo × peça para quem está nele, enquanto o posto for do cargo para o qual o kit foi gravado (a trava da
// entrega usa vinculoDaPessoa). Edita quem edita os uniformes. Apagar volta ao kit do cargo.

const mudouAntes = () => conflito("Outro aparelho mudou o uniforme desta vaga agora. Feche e abra de novo antes de gravar.", "UNIFORMES_VERSAO");

async function postoOuErro(empresaId: string, postoId: string) {
  const posto = await postoPorId(banco, empresaId, postoId);
  if (!posto) throw new ErroDominio("Esta vaga não está mais em DES - Área / Setor / Local.", 404, "UNIFORMES_VAGA_NAO_ENCONTRADA");
  return posto;
}

export async function gravar(perfil: PerfilSessao, postoId: string, corpo: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const envio = U.vagaSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const posto = await postoOuErro(empresaId, postoId);
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.postos.find((v) => v.postoId === postoId) ?? null;
    // A versão é a do kit que vale; o guardado de outro cargo é substituído (fica na auditoria).
    const vale = antes && antes.cargoChave === posto.cargoId ? antes : null;
    if ((vale?.versao ?? null) !== envio.versao) throw mudouAntes();
    if (!(await repo.gravarVaga(tx, empresaId, postoId, antes, posto.cargoId, perfil.usuarioId, envio.itens))) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_posto",
      entidadeId: postoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? { cargo: antes.cargoChave, itens: antes.itens } : null,
      depois: { cargo: posto.cargoId, itens: envio.itens }
    });
  });
  return listar(perfil);
}

export async function apagar(perfil: PerfilSessao, postoId: string, query: unknown): Promise<U.GravacaoResposta> {
  exigirEditar(perfil);
  const { versao } = U.exclusaoVagaSchema.parse(query);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    const t = await repo.tudo(tx, empresaId);
    const antes = t.postos.find((v) => v.postoId === postoId) ?? null;
    if (!antes || antes.versao !== versao || !(await repo.apagarVaga(tx, empresaId, postoId, versao))) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "uniforme_posto",
      entidadeId: postoId,
      acao: "desativou",
      antes: { cargo: antes.cargoChave, itens: antes.itens },
      depois: null
    });
  });
  return listar(perfil);
}
