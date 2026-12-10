import { RotinaSetor as RS, type PerfilSessao } from "@cicluz/shared";
import { gravarRotinasDeCadastro, rotinasDeCadastro } from "../agenda/rotina-cadastro.service.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { locaisDaEmpresa } from "./setor-etapas.repository.ts";
import { podeEditar, podeVer } from "./colaboradores.service.ts";

// Rotina do setor (DP 14.5, D5 de 10/12/2026): o botão "Levar para a Agenda" da ficha do cargo. A ficha vive no aparelho
// (cicluz-job-profiles-v1), então as atividades primárias chegam no pedido, como estão na tela; o servidor confere os setores na
// Estrutura e grava um modelo de rotina por setor (agenda/rotina-cadastro.service.ts). Setor que saiu da ficha tem a rotina tirada.
// Vê quem vê ou edita pessoas; leva quem edita pessoas (as regras da Ficha e das etapas do setor).

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso à rotina do setor.", "DP_ROTINA_SETOR_SEM_ACESSO");
}

export async function ler(perfil: PerfilSessao, cargoId: string): Promise<RS.RotinaDoCargoResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [rotinas, lugares] = await Promise.all([rotinasDeCadastro(empresaId, RS.prefixoDoCargo(cargoId)), locaisDaEmpresa(empresaId)]);
  const nomes = new Map(lugares.map((l) => [l.id, l.nome]));
  return {
    podeEditar: podeEditar(perfil),
    rotinas: rotinas.map((r) => ({
      localId: r.areaId,
      setor: nomes.get(r.areaId) ?? "Setor fora da Estrutura",
      compromissoId: r.id,
      atividades: r.atividades,
      pessoas: r.pessoas,
      atualizadoEm: r.atualizadoEm
    }))
  };
}

export async function levar(perfil: PerfilSessao, cargoId: string, envio: RS.Envio) {
  exigirVer(perfil);
  if (!podeEditar(perfil)) throw proibido("Levar a rotina para a Agenda é de quem edita pessoas.", "DP_ROTINA_SETOR_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  const atividades = RS.atividadesDaRotina(envio.atividades);
  if (envio.setores.length && !atividades.length) {
    throw new ErroDominio("A ficha não tem atividades primárias: preencha a ficha antes de levar para a Agenda.", 400, "DP_ROTINA_SEM_ATIVIDADES");
  }
  if (atividades.length > RS.MAX_ATIVIDADES) {
    throw new ErroDominio(`A rotina aceita até ${RS.MAX_ATIVIDADES} atividades.`, 400, "DP_ROTINA_ATIVIDADES_DEMAIS");
  }
  const lugares = await locaisDaEmpresa(empresaId);
  const nomes = new Map(lugares.map((l) => [l.id, l.nome]));
  if (envio.setores.some((id) => !nomes.has(id))) {
    throw new ErroDominio("Um dos setores da ficha não está mais na Estrutura. Confira os setores da ficha.", 404, "DP_SETOR_NAO_ENCONTRADO");
  }
  // Setor com o pai também marcado na ficha não ganha rotina própria: a do pai já chega a ele (cada pessoa recebe uma vez só).
  const pais = new Map(lugares.map((l) => [l.id, l.paiId]));
  const setores = RS.setoresDeTopo(envio.setores, (id) => pais.get(id));
  const gravar = setores.map((localId) => ({
    vinculoRef: RS.vinculoDaRotina(cargoId, localId),
    titulo: RS.tituloDaRotina(envio.cargoNome, nomes.get(localId)!),
    notas: RS.NOTAS,
    areaId: localId,
    cargoIds: [cargoId],
    atividades
  }));
  return gravarRotinasDeCadastro(perfil, { prefixo: RS.prefixoDoCargo(cargoId), gravar }, (tx, antes) =>
    registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_rotina_setor",
      entidadeId: cargoId,
      acao: "alterou",
      antes: { setores: antes.map((r) => r.areaId).join(","), atividades: (antes[0]?.atividades ?? []).join(" | ").slice(0, 4000) },
      depois: {
        cargo: envio.cargoNome,
        setores: setores.join(","),
        atividades: (setores.length ? atividades.map((a) => a.titulo) : []).join(" | ").slice(0, 4000)
      }
    })
  );
}
