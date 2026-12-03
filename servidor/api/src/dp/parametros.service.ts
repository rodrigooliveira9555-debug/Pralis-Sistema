import {
  diaNegocio,
  ehChaveParametroDp,
  PARAMETROS_DP,
  valorNaData,
  type ChaveParametroDp,
  type NovaVigenciaParametro,
  type ParametroDpResposta,
  type ParametrosDpResposta,
  type PerfilSessao,
  type VigenciaParametroDp
} from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import * as repo from "./parametros.repository.ts";

// Parâmetros do DP com vigência (bloco 02). Vê quem cuida de pessoas; muda o administrador ou quem tem
// dp_parametros_editar. Mudar é sempre uma vigência nova, de hoje em diante; só a que ainda não começou pode ser cancelada.

const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "dp_parametros_editar");
const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "dp_parametros_editar");

const hoje = () => diaNegocio(new Date());

function exigirEditar(perfil: PerfilSessao) {
  if (!podeEditar(perfil))
    throw proibido("Mudar parâmetros do DP é do administrador ou de quem tem essa permissão.", "DP_PARAMETROS_SEM_ACESSO");
}

export async function listar(perfil: PerfilSessao): Promise<ParametrosDpResposta> {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso aos parâmetros do DP.", "DP_PARAMETROS_SEM_ACESSO");
  const dia = hoje();
  const linhas = await repo.vigenciasDaEmpresa(perfil.empresa.id);
  const parametros: ParametroDpResposta[] = PARAMETROS_DP.map(({ chave, padrao }) => {
    const historico: VigenciaParametroDp[] = linhas
      .filter((linha) => linha.chave === chave)
      .map((linha) => ({
        valor: linha.valor,
        vigenteDesde: linha.vigenteDesde,
        motivo: linha.motivo,
        criadoPor: linha.criadoPor,
        criadoEm: linha.criadoEm.toISOString()
      }));
    const futuras = historico.filter((v) => v.vigenteDesde > dia);
    return { chave, padrao, atual: valorNaData(chave, historico, dia), proxima: futuras.at(-1) ?? null, historico };
  });
  return { hoje: dia, podeEditar: podeEditar(perfil), parametros };
}

// Para os outros blocos (ponto, ocorrências, uniformes): o valor que valia num dia.
export async function valorDoParametro(empresaId: string, chave: ChaveParametroDp, data: string) {
  return valorNaData(chave, await repo.vigenciasDoParametro(empresaId, chave), data).valor;
}

export async function criarVigencia(perfil: PerfilSessao, envio: NovaVigenciaParametro) {
  exigirEditar(perfil);
  if (envio.vigenteDesde < hoje()) {
    throw new ErroDominio("A nova vigência começa hoje ou depois: o passado não muda.", 400, "DP_PARAMETRO_RETROATIVO");
  }
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const gravou = await repo.inserirVigencia(tx, {
      empresaId,
      chave: envio.chave,
      valor: envio.valor,
      vigenteDesde: envio.vigenteDesde,
      motivo: envio.motivo,
      criadoPor: perfil.usuarioId
    });
    if (!gravou) throw conflito("Já existe uma vigência deste parâmetro nesta data.", "DP_PARAMETRO_DATA_REPETIDA");
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_parametros",
      entidadeId: envio.chave,
      acao: "criou",
      depois: { valor: envio.valor, vigenteDesde: envio.vigenteDesde },
      motivo: envio.motivo
    });
  });
  return listar(perfil);
}

export async function cancelarVigencia(perfil: PerfilSessao, chave: string, vigenteDesde: string) {
  exigirEditar(perfil);
  if (!ehChaveParametroDp(chave)) throw new ErroDominio("Parâmetro desconhecido.", 404, "DP_PARAMETRO_NAO_ENCONTRADO");
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const atual = await repo.vigencia(tx, empresaId, chave, vigenteDesde);
    if (!atual) throw new ErroDominio("Vigência não encontrada.", 404, "DP_PARAMETRO_NAO_ENCONTRADO");
    if (atual.vigenteDesde <= hoje()) {
      throw conflito("Esta vigência já começou e não pode ser cancelada. Crie uma nova.", "DP_PARAMETRO_JA_VIGENTE");
    }
    await repo.apagarVigencia(tx, empresaId, chave, vigenteDesde);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_parametros",
      entidadeId: chave,
      acao: "desativou",
      antes: { valor: atual.valor, vigenteDesde: atual.vigenteDesde },
      motivo: "Vigência agendada cancelada antes de começar"
    });
  });
  return listar(perfil);
}
