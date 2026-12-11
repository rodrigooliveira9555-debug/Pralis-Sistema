import { Experiencia as E, type ColaboradoresResposta, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirEditar, listar, naoEncontrado } from "./colaboradores.service.ts";
import * as repo from "./experiencia.repository.ts";

// Contrato de experiência (0073, 11/12/2026, P-85). Registrado em DES - Contrato de Trabalho por quem edita colaboradores; acompanhado
// em DES - Período de Teste. Começa na admissão; 1ª etapa e uma prorrogação só, até 90 dias somados (o banco também confere). Vale
// para o candidato (o contrato é preparado antes da ativação) e o colaborador ativo; o inativo já saiu. O sistema não decide nada:
// os prazos só avisam o DP.

const mudouAntes = () =>
  conflito("Outro aparelho mudou este contrato de experiência agora. Recarregue e confira antes de gravar.", "EXPERIENCIA_VERSAO");

export async function gravar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<ColaboradoresResposta> {
  exigirEditar(perfil);
  const envio = E.gravacaoExperienciaSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
    if (!pessoa) throw naoEncontrado();
    if (pessoa.situacao === "inativo") {
      throw new ErroDominio("Colaborador inativo não recebe contrato de experiência.", 400, "EXPERIENCIA_INATIVO");
    }
    const antes = await repo.daPessoa(tx, empresaId, id, true);
    if (antes ? envio.versao !== antes.versao : envio.versao !== null) throw mudouAntes();
    const campos = {
      inicio: envio.inicio,
      primeiraEtapaDias: envio.primeiraEtapaDias,
      prorrogacaoDias: envio.prorrogacaoDias,
      observacoes: envio.observacoes || null,
      atualizadoPor: perfil.usuarioId
    };
    if (antes) {
      if (!(await repo.atualizar(tx, empresaId, id, antes.versao, campos))) throw mudouAntes();
    } else if (!(await repo.inserir(tx, { empresaId, colaboradorId: id, criadoPor: perfil.usuarioId, ...campos }))) {
      throw mudouAntes();
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaborador_contrato_experiencia",
      entidadeId: id,
      acao: antes ? "alterou" : "criou",
      antes: antes
        ? { inicio: antes.inicio, primeiraEtapaDias: antes.primeiraEtapaDias, prorrogacaoDias: antes.prorrogacaoDias }
        : null,
      depois: { inicio: envio.inicio, primeiraEtapaDias: envio.primeiraEtapaDias, prorrogacaoDias: envio.prorrogacaoDias }
    });
  });
  return listar(perfil);
}
