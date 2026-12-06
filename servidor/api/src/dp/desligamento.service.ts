import { Desligamento as D, type ColaboradoresResposta, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirEditar, listar, naoEncontrado, sincronizarAcesso } from "./colaboradores.service.ts";
import * as repo from "./desligamento.repository.ts";

// DES - Demissão / Desligamento (DP bloco 05c). Iniciar deixa a pessoa ativa com o desligamento em andamento; concluir a inativa na
// mesma transação; cancelar mantém ativa. O sistema não decide nada trabalhista: sem exame demissional APTO, o DP precisa marcar que
// analisou (ciente). Os itens do checklist da demissão não travam (decisão do Marco, 06/12/2026).

const mudouAntes = () =>
  conflito("Outro aparelho mudou este desligamento agora. Recarregue e confira antes de gravar.", "DESLIGAMENTO_VERSAO");

async function emAndamento(tx: TransacaoBanco, empresaId: string, id: string, versao: number) {
  const d = await repo.ultimo(tx, empresaId, id, true);
  if (!d || d.situacao !== "andamento") {
    throw new ErroDominio("Este colaborador não tem desligamento em andamento.", 400, "DESLIGAMENTO_SEM_ANDAMENTO");
  }
  if (d.versao !== versao) throw mudouAntes();
  return d;
}

export async function iniciar(perfil: PerfilSessao, id: string): Promise<ColaboradoresResposta> {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
    if (!pessoa) throw naoEncontrado();
    if (pessoa.situacao !== "ativo") {
      throw new ErroDominio("Somente colaboradores ativos podem iniciar o desligamento.", 400, "DESLIGAMENTO_SO_ATIVO");
    }
    if (!(await repo.iniciar(tx, empresaId, id, perfil.usuarioId))) {
      throw conflito("O desligamento deste colaborador já está em andamento.", "DESLIGAMENTO_EM_ANDAMENTO");
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_desligamentos",
      entidadeId: id,
      acao: "criou",
      antes: null,
      depois: { situacao: "andamento" }
    });
  });
  return listar(perfil);
}

export async function concluir(perfil: PerfilSessao, id: string, corpo: unknown): Promise<ColaboradoresResposta> {
  exigirEditar(perfil);
  const envio = D.conclusaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
    if (!pessoa) throw naoEncontrado();
    const d = await emAndamento(tx, empresaId, id, envio.versao);
    if (pessoa.situacao !== "ativo") {
      throw new ErroDominio("O colaborador precisa estar ativo para concluir o desligamento.", 400, "DESLIGAMENTO_SO_ATIVO");
    }
    if (envio.dataDesligamento < d.iniciadoEm.toISOString().slice(0, 10)) {
      throw new ErroDominio("A data do desligamento não pode ser anterior ao início do desligamento.", 400, "DESLIGAMENTO_DATA");
    }
    const exame = await repo.exameDemissional(tx, empresaId, id, d.iniciadoEm);
    if (exame?.resultado !== "apto" && !envio.ciente) {
      throw new ErroDominio(
        "Sem exame demissional APTO: marque que o DP analisou a situação antes de concluir.",
        400,
        "DESLIGAMENTO_CIENCIA"
      );
    }
    const agora = new Date();
    const ok = await repo.atualizar(tx, empresaId, d.id, d.versao, {
      situacao: "concluido",
      dataDesligamento: envio.dataDesligamento,
      observacoes: envio.observacoes || null,
      exameId: exame?.id ?? null,
      concluidoPor: perfil.usuarioId,
      concluidoEm: agora
    });
    if (!ok) throw mudouAntes();
    const nova = await pessoas.atualizar(tx, empresaId, id, pessoa.versao, { situacao: "inativo" });
    if (!nova) throw mudouAntes();
    await sincronizarAcesso(tx, empresaId, nova);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_desligamentos",
      entidadeId: id,
      acao: "alterou",
      antes: { situacao: "andamento" },
      depois: { situacao: "concluido", dataDesligamento: envio.dataDesligamento, exame: exame?.resultado ?? "sem exame" },
      motivo: envio.ciente ? "DP ciente das pendências" : null
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaboradores",
      entidadeId: id,
      acao: "desativou",
      antes: { situacao: "ativo" },
      depois: { situacao: "inativo" },
      motivo: "Desligamento concluído"
    });
  });
  return listar(perfil);
}

export async function cancelar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<ColaboradoresResposta> {
  exigirEditar(perfil);
  const envio = D.cancelamentoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    if (!(await pessoas.colaborador(tx, empresaId, id, true))) throw naoEncontrado();
    const d = await emAndamento(tx, empresaId, id, envio.versao);
    if (!(await repo.atualizar(tx, empresaId, d.id, d.versao, { situacao: "cancelado", canceladoPor: perfil.usuarioId, canceladoEm: new Date() }))) {
      throw mudouAntes();
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_desligamentos",
      entidadeId: id,
      acao: "alterou",
      antes: { situacao: "andamento" },
      depois: { situacao: "cancelado" },
      motivo: "Desligamento cancelado; colaborador segue ativo"
    });
  });
  return listar(perfil);
}
