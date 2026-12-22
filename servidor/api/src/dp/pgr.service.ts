import { Pgr as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import * as repo from "./pgr.repository.ts";
import { nomesDosCargos } from "./postos.service.ts";
import { documentoDeTipos } from "./uniformes.repository.ts";

// DES - PGR / Riscos (DP bloco 13, 0060; Marco aprovou SQL e D1–D3 em 09/12/2026). Vê quem vê ou edita pessoas; grava quem edita
// pessoas (mesma regra das etapas do setor e da Ficha de Cargos). Toda gravação vai para a auditoria e confere a versão da tela.

const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "pessoas_editar");
const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso ao PGR.", "DP_PGR_SEM_ACESSO");
}
function exigirEditar(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (!podeEditar(perfil)) throw proibido("Cadastrar riscos e componentes é de quem edita pessoas.", "DP_PGR_SEM_ACESSO");
}
const mudouAntes = (o: string) => conflito(`Outro aparelho mudou ${o} agora. Feche e abra de novo antes de gravar.`, "DP_PGR_VERSAO");
const naoAchou = (o: string) => new ErroDominio(`${o} não encontrado. Recarregue a tela.`, 404, "DP_PGR_NAO_ENCONTRADO");

export const componenteDaLinha = (l: repo.LinhaComponente): P.Componente => ({
  id: l.id,
  nome: l.nome,
  cas: l.cas,
  restrito: l.restrito,
  motivo: l.motivo ?? "",
  ativo: l.ativo,
  versao: l.versao
});
const riscoDaLinha = (l: repo.LinhaRisco): P.Risco => ({
  id: l.id,
  cargoChave: l.cargoChave,
  tipo: l.tipo as P.TipoDeRisco,
  perigo: l.perigo,
  nivel: l.nivel as P.Nivel,
  componenteId: l.componenteId,
  medidas: l.medidas ?? "",
  epiPecas: l.epiPecas,
  versao: l.versao
});

export async function listar(perfil: PerfilSessao): Promise<P.PgrResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [nomes, tipos, componentes, riscos, usos] = await Promise.all([
    nomesDosCargos(empresaId),
    documentoDeTipos(banco, empresaId),
    repo.componentesDaEmpresa(banco, empresaId),
    repo.riscosDaEmpresa(banco, empresaId),
    repo.usosDosComponentes(empresaId)
  ]);
  const cargos = [...nomes].map(([chave, nome]) => ({ chave, nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return {
    podeEditar: podeEditar(perfil),
    cargos,
    epis: P.episDoCadastro(tipos),
    componentes: componentes.map(componenteDaLinha),
    riscos: riscos.map(riscoDaLinha),
    usos
  };
}

// ---------- Componentes ----------
const repetido = (nome: string) => conflito(`Já existe o componente ${nome}.`, "DP_PGR_COMPONENTE_REPETIDO");
// Dois cadastros do mesmo nome ao mesmo tempo: o índice único barra o segundo (23505; o drizzle embrulha em `cause`) e vira o mesmo 409.
const nomeEmUso = (e: unknown) => {
  const pg = ((e as { cause?: unknown })?.cause ?? e) as { code?: string; constraint?: string };
  return pg?.code === "23505" && pg.constraint === "dp_componentes_quimicos_nome_uq";
};
export async function gravarComponente(perfil: PerfilSessao, id: string | null, corpo: unknown) {
  exigirEditar(perfil);
  const envio = P.componenteSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const campos = {
    nome: envio.nome,
    nomeChave: P.chaveDoNome(envio.nome),
    cas: envio.cas,
    restrito: envio.restrito,
    motivo: envio.motivo || null,
    ativo: envio.ativo,
    atualizadoPor: perfil.usuarioId
  };
  await banco.transaction(async (tx) => {
    const outro = await repo.mesmoNome(tx, empresaId, campos.nomeChave);
    if (outro && outro !== id) throw repetido(envio.nome);
    if (!id) {
      if (envio.versao !== null) throw mudouAntes("os componentes");
      const novo = await repo.inserirComponente(tx, empresaId, campos);
      await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "dp_componentes_quimicos", entidadeId: novo.id, acao: "criou", depois: auditavel(novo) });
      return;
    }
    const antes = await repo.componente(tx, empresaId, id, true);
    if (!antes) throw naoAchou("Componente");
    if (envio.versao !== antes.versao) throw mudouAntes("este componente");
    const depois = await repo.atualizarComponente(tx, empresaId, id, antes.versao, campos);
    if (!depois) throw mudouAntes("este componente");
    const acao = antes.ativo && !depois.ativo ? "desativou" : !antes.ativo && depois.ativo ? "reativou" : "alterou";
    await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "dp_componentes_quimicos", entidadeId: id, acao, antes: auditavel(antes), depois: auditavel(depois) });
  }).catch((e: unknown) => {
    throw nomeEmUso(e) ? repetido(envio.nome) : e;
  });
  return listar(perfil);
}
const auditavel = (l: repo.LinhaComponente) => ({ nome: l.nome, cas: l.cas, restrito: l.restrito, motivo: l.motivo, ativo: l.ativo });

// ---------- Riscos ----------
type Referencias = { cargos: Map<string, string>; epis: Set<string> };
/** Os cargos e as peças de EPI de hoje: lidos uma vez por gravação, mesmo com muitos riscos. */
async function referencias(tx: TransacaoBanco, empresaId: string): Promise<Referencias> {
  return {
    cargos: await nomesDosCargos(empresaId),
    epis: new Set(P.episDoCadastro(await documentoDeTipos(tx, empresaId)).map((e) => e.id))
  };
}
async function conferirRisco(tx: TransacaoBanco, empresaId: string, ref: Referencias, envio: P.RiscoEnvio, antes: repo.LinhaRisco | null) {
  if (!ref.cargos.has(envio.cargoChave)) {
    throw new ErroDominio("Cargo não encontrado. Recarregue a lista de cargos.", 404, "DP_PGR_CARGO_NAO_ENCONTRADO");
  }
  if (envio.componenteId && envio.componenteId !== antes?.componenteId) {
    const c = await repo.componente(tx, empresaId, envio.componenteId);
    if (!c || !c.ativo) throw new ErroDominio("Componente inativo ou não encontrado. Recarregue a tela.", 422, "DP_PGR_COMPONENTE_INVALIDO");
  }
  // EPI: só peças de categoria EPI hoje (a que já estava no risco pode ficar, mesmo se mudou de categoria depois).
  const fora = envio.epiPecas.filter((p) => !ref.epis.has(p) && !antes?.epiPecas.includes(p));
  if (fora.length) throw new ErroDominio("Escolha o EPI entre as peças de categoria EPI de DES - Tipos de Uniforme.", 422, "DP_PGR_EPI_INVALIDO");
}
const riscoAuditavel = (l: repo.LinhaRisco) => ({
  cargoChave: l.cargoChave,
  tipo: l.tipo,
  perigo: l.perigo,
  nivel: l.nivel,
  componenteId: l.componenteId,
  medidas: l.medidas,
  epiPecas: l.epiPecas.join(",")
});

async function gravarUmRisco(tx: TransacaoBanco, perfil: PerfilSessao, ref: Referencias, id: string | null, envio: P.RiscoEnvio) {
  const empresaId = perfil.empresa.id;
  const campos = {
    cargoChave: envio.cargoChave,
    tipo: envio.tipo,
    perigo: envio.perigo,
    nivel: envio.nivel,
    componenteId: envio.componenteId,
    medidas: envio.medidas || null,
    epiPecas: envio.epiPecas,
    atualizadoPor: perfil.usuarioId
  };
  if (!id) {
    if (envio.versao !== null) throw mudouAntes("os riscos");
    await conferirRisco(tx, empresaId, ref, envio, null);
    const novo = await repo.inserirRisco(tx, empresaId, campos);
    await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "dp_cargo_riscos", entidadeId: novo.id, acao: "criou", depois: riscoAuditavel(novo) });
    return;
  }
  const antes = await repo.risco(tx, empresaId, id, true);
  if (!antes) throw naoAchou("Risco");
  if (envio.versao !== antes.versao) throw mudouAntes("este risco");
  await conferirRisco(tx, empresaId, ref, envio, antes);
  const depois = await repo.atualizarRisco(tx, empresaId, id, antes.versao, campos);
  if (!depois) throw mudouAntes("este risco");
  await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "dp_cargo_riscos", entidadeId: id, acao: "alterou", antes: riscoAuditavel(antes), depois: riscoAuditavel(depois) });
}

export async function gravarRisco(perfil: PerfilSessao, id: string | null, corpo: unknown) {
  exigirEditar(perfil);
  const envio = P.riscoSchema.parse(corpo);
  await banco.transaction(async (tx) => gravarUmRisco(tx, perfil, await referencias(tx, perfil.empresa.id), id, envio));
  return listar(perfil);
}

// Tirar um risco do cargo apaga a linha; a auditoria guarda o que era (ação "desativou", com o antes inteiro).
async function excluirUmRisco(tx: TransacaoBanco, perfil: PerfilSessao, id: string, versao: number) {
  const empresaId = perfil.empresa.id;
  const antes = await repo.risco(tx, empresaId, id, true);
  if (!antes) throw naoAchou("Risco");
  if (versao !== antes.versao || !(await repo.apagarRisco(tx, empresaId, id, versao))) throw mudouAntes("este risco");
  await registrarAuditoria(tx, { empresaId, atorId: perfil.usuarioId, entidade: "dp_cargo_riscos", entidadeId: id, acao: "desativou", antes: riscoAuditavel(antes), depois: null });
}

export async function excluirRisco(perfil: PerfilSessao, id: string, versao: number) {
  exigirEditar(perfil);
  await banco.transaction((tx) => excluirUmRisco(tx, perfil, id, versao));
  return listar(perfil);
}

// DES - Vinculação Rápida (22/12/2026): os riscos de vários cargos numa transação só, com as mesmas conferências e a mesma auditoria
// de cada risco. Um que não possa ser gravado desfaz tudo, e a tela continua com o que foi marcado. Risco novo que o cargo já tem dá 409:
// é o Salvar repetido (a resposta do primeiro se perdeu) ou outro aparelho que marcou a mesma célula.
export async function gravarRiscos(perfil: PerfilSessao, corpo: unknown) {
  exigirEditar(perfil);
  const envio = P.riscosLoteSchema.parse(corpo);
  await banco.transaction(async (tx) => {
    await repo.travarRiscos(tx, perfil.empresa.id);
    const ref = await referencias(tx, perfil.empresa.id);
    for (const r of envio.excluir) await excluirUmRisco(tx, perfil, r.id, r.versao);
    const chave = (r: { cargoChave: string; tipo: string; perigo: string; componenteId: string | null }) =>
      JSON.stringify([r.cargoChave, P.chaveDoPerigo({ ...r, tipo: r.tipo as P.TipoDeRisco })]);
    const existentes = new Set((await repo.riscosDaEmpresa(tx, perfil.empresa.id)).map(chave));
    for (const { id, ...r } of envio.gravar) {
      if (!id && existentes.has(chave(r))) {
        throw conflito(`O cargo ${ref.cargos.get(r.cargoChave) ?? ""} já tem o risco ${r.perigo}.`, "DP_PGR_RISCO_REPETIDO");
      }
      existentes.add(chave(r));
      await gravarUmRisco(tx, perfil, ref, id, r);
    }
  });
  return listar(perfil);
}
