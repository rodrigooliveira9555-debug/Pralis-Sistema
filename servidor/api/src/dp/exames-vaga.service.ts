import type { Admissao as A } from "@cicluz/shared";
import { ExamesCargo as X, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { decifrar } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import { proximoDoAso, resposta } from "./exames-cargo.service.ts";
import * as repo from "./exames-cargo.repository.ts";
import { postoPorId } from "./vaga.repository.ts";

// Exames da vaga (ficha da vaga, 0071; P-81 D3/D5, Marco 10/12/2026): a periodicidade e a sugestão de complementares de um posto
// substituem as do cargo para quem está nele, enquanto o posto for do cargo para o qual foram gravadas. Mesma permissão dos exames
// por cargo (quem edita pessoas). Gravar ou apagar recalcula o vencimento dos exames APTO de quem está no posto e não tem data no ASO.

const CTX_EXAME = "colaboradores.exame";
const mudouAntes = () =>
  conflito("Outro aparelho mudou os exames desta vaga agora. Feche e abra de novo antes de gravar.", "EXAMES_VAGA_VERSAO");

async function postoOuErro(empresaId: string, postoId: string) {
  const posto = await postoPorId(banco, empresaId, postoId);
  if (!posto) throw new ErroDominio("Esta vaga não está mais em DES - Área / Setor / Local.", 404, "EXAMES_VAGA_NAO_ENCONTRADA");
  return posto;
}

export async function ler(perfil: PerfilSessao, postoId: string): Promise<X.ExamesDaVagaResposta> {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  const posto = await postoOuErro(empresaId, postoId);
  const [daVaga, doCargo, aptos] = await Promise.all([
    repo.doPosto(banco, empresaId, postoId),
    repo.doCargo(banco, empresaId, posto.cargoId),
    repo.aptosDoPosto(banco, empresaId, postoId)
  ]);
  const vale = !!daVaga && daVaga.cargoChave === posto.cargoId;
  return {
    postoId,
    cargoChave: posto.cargoId,
    propria: vale ? { ...resposta(daVaga), postoId } : null,
    deOutroCargo: !!daVaga && !vale,
    doCargo: doCargo ? resposta(doCargo) : null,
    aptos: aptos.length
  };
}

// Recalcula o vencimento dos APTO do posto quando a periodicidade que vale para ele mudou.
async function recalcular(tx: TransacaoBanco, empresaId: string, postoId: string, antes: number | null, depois: number | null) {
  if (antes === depois) return;
  const chaves = chavesDadosPessoais();
  for (const e of await repo.aptosDoPosto(tx, empresaId, postoId, true)) {
    const dados = JSON.parse(decifrar(chaves, e.dadosCifrados, CTX_EXAME)) as A.DadosExame;
    const novo = X.venceEm({ tipo: e.tipo, resultado: e.resultado, data: e.data, proximoPeriodico: proximoDoAso(dados) }, depois);
    if (novo !== e.venceEm) await repo.gravarVencimento(tx, empresaId, e.id, novo);
  }
}

// A periodicidade que valia para o posto antes da mudança (a da vaga, se era do mesmo cargo, ou a do cargo).
const periodicidadeQueValia = (doCargo: repo.LinhaExamesCargo | null, cargoId: string, antes: repo.LinhaExamesPosto | null) =>
  X.examesQueValem(doCargo, antes, cargoId)?.periodicidadeMeses ?? null;

// A linha do cargo é travada ANTES da da vaga (a mesma ordem do gravar do cargo): gravar o cargo e a vaga ao mesmo tempo espera um ao
// outro, e o recálculo de um não sobrescreve o vencimento que o outro acabou de gravar.
const travarCargo = (tx: TransacaoBanco, empresaId: string, cargoId: string) => repo.doCargo(tx, empresaId, cargoId, true);

export async function gravar(perfil: PerfilSessao, postoId: string, corpo: unknown): Promise<X.ExamesDaVagaResposta> {
  exigirEditar(perfil);
  const envio = X.gravacaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const posto = await postoOuErro(empresaId, postoId);
  await banco.transaction(async (tx) => {
    const doCargo = await travarCargo(tx, empresaId, posto.cargoId);
    const antes = await repo.doPosto(tx, empresaId, postoId, true);
    // A versão é a da linha que vale; a guardada de outro cargo é substituída (vai para a auditoria).
    const valeAntes = antes && antes.cargoChave === posto.cargoId ? antes : null;
    if ((valeAntes?.versao ?? null) !== envio.versao) throw mudouAntes();
    const campos = {
      cargoChave: posto.cargoId,
      periodicidadeMeses: envio.periodicidadeMeses,
      complementares: envio.complementares,
      observacao: envio.observacao || null,
      atualizadoPor: perfil.usuarioId
    };
    const valia = periodicidadeQueValia(doCargo, posto.cargoId, antes);
    const ok = antes ? !!(await repo.atualizarPosto(tx, empresaId, postoId, antes.versao, campos)) : await repo.inserirPosto(tx, empresaId, postoId, campos);
    if (!ok) throw mudouAntes();
    await recalcular(tx, empresaId, postoId, valia, envio.periodicidadeMeses);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "posto_exames",
      entidadeId: postoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? { cargo: antes.cargoChave, periodicidadeMeses: antes.periodicidadeMeses, complementares: antes.complementares } : null,
      depois: { cargo: posto.cargoId, periodicidadeMeses: envio.periodicidadeMeses, complementares: envio.complementares }
    });
  });
  return ler(perfil, postoId);
}

/** "Usar os do cargo": apaga o exame próprio da vaga; o vencimento dos APTO do posto volta a seguir o cargo. */
export async function apagar(perfil: PerfilSessao, postoId: string, query: unknown): Promise<X.ExamesDaVagaResposta> {
  exigirEditar(perfil);
  const { versao } = X.exclusaoSchema.parse(query);
  const empresaId = perfil.empresa.id;
  const posto = await postoOuErro(empresaId, postoId);
  await banco.transaction(async (tx) => {
    const doCargo = await travarCargo(tx, empresaId, posto.cargoId);
    const antes = await repo.doPosto(tx, empresaId, postoId, true);
    if (!antes || antes.versao !== versao) throw mudouAntes();
    const valia = periodicidadeQueValia(doCargo, posto.cargoId, antes);
    if (!(await repo.apagarPosto(tx, empresaId, postoId, versao))) throw mudouAntes();
    await recalcular(tx, empresaId, postoId, valia, doCargo?.periodicidadeMeses ?? null);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "posto_exames",
      entidadeId: postoId,
      acao: "desativou",
      antes: { cargo: antes.cargoChave, periodicidadeMeses: antes.periodicidadeMeses, complementares: antes.complementares },
      depois: null
    });
  });
  return ler(perfil, postoId);
}
