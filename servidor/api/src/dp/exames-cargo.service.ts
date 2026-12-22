import type { Admissao as A} from "@cicluz/shared";
import { diaNegocio, ExamesCargo as X, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { decifrar } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import * as repo from "./exames-cargo.repository.ts";
import { postoDaPessoa } from "./vaga.repository.ts";
import { valorDoParametro } from "./parametros.service.ts";
import { nomesDosCargos } from "./postos.service.ts";

// Exames por cargo (DP bloco 06): periodicidade do periódico e sugestão de complementares. Ler e gravar é de quem edita pessoas (mesma
// regra de DES - Exames Ocupacionais, onde fica a seção). Mudar a periodicidade recalcula o vencimento dos exames APTO de quem está hoje
// no cargo e não tem data no ASO.

const CTX_EXAME = "colaboradores.exame";
const mudouAntes = () =>
  conflito("Outro aparelho mudou os exames deste cargo agora. Feche e abra de novo antes de gravar.", "EXAMES_CARGO_VERSAO");
const semCargo = () => new ErroDominio("Cargo não encontrado. Recarregue a lista de cargos.", 404, "EXAMES_CARGO_NAO_ENCONTRADO");

export const resposta = (l: repo.LinhaExamesCargo): X.ExamesDoCargo => ({
  cargoChave: l.cargoChave,
  periodicidadeMeses: l.periodicidadeMeses,
  complementares: l.complementares,
  observacao: l.observacao ?? "",
  versao: l.versao,
  atualizadoEm: l.atualizadoEm.toISOString()
});

export async function listar(perfil: PerfilSessao): Promise<X.ExamesCargoResposta> {
  exigirEditar(perfil);
  const hoje = diaNegocio(new Date());
  const [linhas, vagas, avisoDias] = await Promise.all([
    repo.doEmpresa(perfil.empresa.id),
    repo.postosDaEmpresa(perfil.empresa.id),
    valorDoParametro(perfil.empresa.id, "aviso_periodico_dias", hoje)
  ]);
  return { hoje, avisoDias, cargos: linhas.map(resposta), postos: vagas.map((v) => ({ ...resposta(v), postoId: v.postoId })) };
}

// Data do ASO escrita pelo médico (vazio se não há ASO ou se não foi informada).
export const proximoDoAso = (dados: A.DadosExame) => dados.aso?.proximoPeriodico ?? "";

// Vencimento de um exame na hora de gravá-lo: a periodicidade é a da vaga em que a pessoa está hoje, quando a vaga tem exame próprio
// (0071, P-81), ou a do cargo dela.
export async function vencimentoDoExame(
  tx: TransacaoBanco,
  empresaId: string,
  envio: { colaboradorId: string; tipo: string; resultado: string; data: string | null; dados: A.DadosExame }
) {
  const base = { tipo: envio.tipo, resultado: envio.resultado, data: envio.data, proximoPeriodico: proximoDoAso(envio.dados) };
  if (X.venceEm(base, null) !== null || X.venceEm(base, 1) === null) return X.venceEm(base, null);
  const posto = await postoDaPessoa(tx, empresaId, envio.colaboradorId);
  const [doCargo, daVaga] = posto
    ? await Promise.all([repo.doCargo(tx, empresaId, posto.cargoId), repo.doPosto(tx, empresaId, posto.postoId)])
    : [null, null];
  const config = X.examesQueValem(doCargo, daVaga, posto?.cargoId);
  return X.venceEm(base, config?.periodicidadeMeses ?? null);
}

async function gravarUm(tx: TransacaoBanco, perfil: PerfilSessao, cargoChave: string, envio: X.Gravacao) {
  const empresaId = perfil.empresa.id;
  const antes = await repo.doCargo(tx, empresaId, cargoChave, true);
  if ((antes?.versao ?? null) !== envio.versao) throw mudouAntes();
  const campos = {
    periodicidadeMeses: envio.periodicidadeMeses,
    complementares: envio.complementares,
    observacao: envio.observacao || null,
    atualizadoPor: perfil.usuarioId
  };
  const ok = antes ? !!(await repo.atualizar(tx, empresaId, cargoChave, antes.versao, campos)) : await repo.inserir(tx, empresaId, cargoChave, campos);
  if (!ok) throw mudouAntes();
  if ((antes?.periodicidadeMeses ?? null) !== envio.periodicidadeMeses) {
    const chaves = chavesDadosPessoais();
    for (const e of await repo.aptosDoCargo(tx, empresaId, cargoChave)) {
      const dados = JSON.parse(decifrar(chaves, e.dadosCifrados, CTX_EXAME)) as A.DadosExame;
      const novo = X.venceEm({ tipo: e.tipo, resultado: e.resultado, data: e.data, proximoPeriodico: proximoDoAso(dados) }, envio.periodicidadeMeses);
      if (novo !== e.venceEm) await repo.gravarVencimento(tx, empresaId, e.id, novo);
    }
  }
  await registrarAuditoria(tx, {
    empresaId,
    atorId: perfil.usuarioId,
    entidade: "cargo_exames",
    entidadeId: cargoChave,
    acao: antes ? "alterou" : "criou",
    antes: antes ? { periodicidadeMeses: antes.periodicidadeMeses, complementares: antes.complementares } : null,
    depois: { periodicidadeMeses: envio.periodicidadeMeses, complementares: envio.complementares }
  });
}

export async function gravar(perfil: PerfilSessao, cargoChave: string, corpo: unknown): Promise<X.ExamesCargoResposta> {
  exigirEditar(perfil);
  const envio = X.gravacaoSchema.parse(corpo);
  if (!(await nomesDosCargos(perfil.empresa.id)).has(cargoChave)) throw semCargo();
  await banco.transaction((tx) => gravarUm(tx, perfil, cargoChave, envio));
  return listar(perfil);
}

// DES - Vinculação Rápida (22/12/2026): os exames de vários cargos numa transação só. Um cargo que outro aparelho mudou desfaz tudo.
export async function gravarLote(perfil: PerfilSessao, corpo: unknown): Promise<X.ExamesCargoResposta> {
  exigirEditar(perfil);
  const envio = X.loteSchema.parse(corpo);
  const cadastrados = await nomesDosCargos(perfil.empresa.id);
  if (envio.cargos.some((c) => !cadastrados.has(c.cargoChave))) throw semCargo();
  await banco.transaction(async (tx) => {
    for (const { cargoChave, ...c } of envio.cargos) await gravarUm(tx, perfil, cargoChave, c);
  });
  return listar(perfil);
}
