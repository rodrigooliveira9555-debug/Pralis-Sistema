import { Admissao as A, type ColaboradoresResposta, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as repo from "./admissao.repository.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirEditar, listar, naoEncontrado } from "./colaboradores.service.ts";

// DES - Período de Teste (DP bloco 05a). Um por candidato, depois do exame admissional APTO; a decisão (aprovar ou não a
// continuidade) é sempre do DP e libera o Cadastro Completo. O prazo encerrado não aprova ninguém.

const mudouAntes = () =>
  conflito("Outro aparelho mudou este período de teste agora. Recarregue e confira antes de gravar.", "PERIODO_VERSAO");

async function candidato(tx: TransacaoBanco, empresaId: string, id: string) {
  const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
  if (!pessoa) throw naoEncontrado();
  if (pessoa.situacao !== "candidato") {
    throw new ErroDominio("O Período de Teste é do candidato em admissão.", 400, "PERIODO_SO_CANDIDATO");
  }
  return pessoa;
}

export async function gravar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<ColaboradoresResposta & { primeiro: boolean }> {
  exigirEditar(perfil);
  const envio = A.gravacaoPeriodoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const primeiro = await banco.transaction(async (tx) => {
    await candidato(tx, empresaId, id);
    const antes = await repo.periodo(tx, empresaId, id, true);
    if (antes ? envio.versao !== antes.versao : envio.versao !== null) throw mudouAntes();
    if (!antes && !(await repo.aptoAdmissional(tx, empresaId, id))) {
      throw new ErroDominio("Somente candidatos com exame admissional APTO podem iniciar o Período de Teste.", 400, "PERIODO_SEM_APTO");
    }
    if (antes?.decisao && envio.cancelado) {
      throw new ErroDominio("Este período já tem a decisão do DP: não dá para cancelar.", 400, "PERIODO_DECIDIDO");
    }
    const campos = { inicio: envio.inicio, fim: envio.fim, cancelado: envio.cancelado, observacoes: envio.observacoes || null };
    if (antes) {
      if (!(await repo.atualizarPeriodo(tx, empresaId, id, antes.versao, campos))) throw mudouAntes();
    } else if (!(await repo.inserirPeriodo(tx, { empresaId, colaboradorId: id, criadoPor: perfil.usuarioId, ...campos }))) {
      throw mudouAntes();
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_periodo_teste",
      entidadeId: id,
      acao: antes ? "alterou" : "criou",
      antes: antes ? { inicio: antes.inicio, fim: antes.fim, cancelado: antes.cancelado } : null,
      depois: { inicio: envio.inicio, fim: envio.fim, cancelado: envio.cancelado }
    });
    return !antes;
  });
  return { primeiro, ...(await listar(perfil)) };
}

export async function decidir(perfil: PerfilSessao, id: string, corpo: unknown): Promise<ColaboradoresResposta> {
  exigirEditar(perfil);
  const envio = A.decisaoPeriodoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await candidato(tx, empresaId, id);
    const antes = await repo.periodo(tx, empresaId, id, true);
    if (!antes) throw new ErroDominio("Registre o Período de Teste antes da decisão.", 400, "PERIODO_NAO_REGISTRADO");
    if (antes.versao !== envio.versao) throw mudouAntes();
    if (antes.decisao) throw conflito("O DP já registrou a decisão deste período.", "PERIODO_DECIDIDO");
    if (antes.cancelado) throw new ErroDominio("Período de teste cancelado não recebe decisão.", 400, "PERIODO_CANCELADO");
    const campos = { decisao: envio.decisao, decididoPor: perfil.usuarioId, decididoEm: new Date() };
    if (!(await repo.atualizarPeriodo(tx, empresaId, id, antes.versao, campos))) throw mudouAntes();
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_periodo_teste",
      entidadeId: id,
      acao: "alterou",
      antes: { decisao: null },
      depois: { decisao: envio.decisao },
      motivo: envio.decisao === "aprovado" ? "Aprovado para continuidade" : "Não aprovado"
    });
  });
  return listar(perfil);
}
