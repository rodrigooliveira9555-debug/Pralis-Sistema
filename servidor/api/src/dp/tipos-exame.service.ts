import { TiposExame as T, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import * as repo from "./tipos-exame.repository.ts";

// DES - Tipos de Exame (0093; Marco, 21/12/2026). Ler e gravar é de quem edita pessoas, a mesma regra da guia e dos exames por cargo.
// Toda gravação vai para a auditoria e confere a versão da tela. O histórico dos exames guarda o nome da época (cifrado) e não muda.

const ENTIDADE = "dp_tipos_exame";
const mudouAntes = () => conflito("Outro aparelho mudou este tipo de exame agora. Feche e abra de novo antes de gravar.", "TIPO_EXAME_VERSAO");

const auditavel = (l: repo.LinhaTipoExame) => ({
  nome: l.nome,
  codigoEsocial: l.codigoEsocial,
  preparatorio: l.preparatorio,
  prestadorId: l.prestadorId,
  ativo: l.ativo
});

// Primeira leitura da empresa: os cinco tipos clínicos e os complementares da lista antiga, mais os que cargos e vagas já sugerem.
async function garantirImportacao(perfil: PerfilSessao) {
  const empresaId = perfil.empresa.id;
  if ((await repo.daEmpresa(banco, empresaId)).length) return;
  await banco.transaction(async (tx) => {
    await repo.travar(tx, empresaId);
    if ((await repo.daEmpresa(tx, empresaId)).length) return;
    const antiga = T.nomesDaListaAntiga(await repo.listaAntiga(tx, empresaId));
    const cargos = await repo.dosCargos(tx, empresaId);
    const vagas = await repo.dasVagas(tx, empresaId);
    const complementares = T.complementaresParaImportar(antiga, ...cargos.map((c) => c.complementares), ...vagas.map((v) => v.complementares));
    const linha = (grupo: T.GrupoTipoExame) => (nome: string) => ({ nome, nomeChave: T.chaveDoTipo(nome), grupo });
    await repo.importar(tx, empresaId, perfil.usuarioId, [...T.CLINICOS.map(linha("clinico")), ...complementares.map(linha("complementar"))]);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: ENTIDADE,
      entidadeId: "importacao",
      acao: "criou",
      depois: { complementares: complementares.join(", ") }
    });
  });
}

export async function listar(perfil: PerfilSessao): Promise<T.TiposExameResposta> {
  exigirEditar(perfil);
  await garantirImportacao(perfil);
  const empresaId = perfil.empresa.id;
  const [linhas, cargos, vagas] = await Promise.all([
    repo.daEmpresa(banco, empresaId),
    repo.dosCargos(banco, empresaId),
    repo.dasVagas(banco, empresaId)
  ]);
  const contar = (listas: { complementares: string[] }[], chave: string) =>
    listas.filter((l) => l.complementares.some((n) => T.chaveDoTipo(n) === chave)).length;
  return {
    tipos: linhas.map((l) => ({
      id: l.id,
      nome: l.nome,
      grupo: l.grupo as T.GrupoTipoExame,
      codigoEsocial: l.codigoEsocial,
      preparatorio: l.preparatorio ?? "",
      prestadorId: l.prestadorId,
      ativo: l.ativo,
      versao: l.versao,
      cargos: contar(cargos, l.nomeChave),
      vagas: contar(vagas, l.nomeChave)
    }))
  };
}

const repetido = (nome: string, desativado = false) =>
  conflito(desativado ? `${nome} já existe e está desativado: reative em vez de cadastrar outro.` : `Já existe o exame ${nome}.`, "TIPO_EXAME_REPETIDO");
// Dois cadastros do mesmo nome ao mesmo tempo: o índice único barra o segundo (23505; o drizzle embrulha em `cause`).
const nomeEmUso = (e: unknown) => {
  const pg = ((e as { cause?: unknown })?.cause ?? e) as { code?: string; constraint?: string };
  return pg?.code === "23505" && pg.constraint === "dp_tipos_exame_nome_uq";
};

/** O nome novo vai para os exames por cargo e por vaga, que guardam o nome. */
async function renomearNasSugestoes(tx: TransacaoBanco, perfil: PerfilSessao, antigo: string, novo: string) {
  const empresaId = perfil.empresa.id;
  for (const c of await repo.dosCargos(tx, empresaId, true)) {
    const lista = T.trocarNome(c.complementares, antigo, novo);
    if (lista) await repo.gravarDoCargo(tx, empresaId, c.chave, lista, perfil.usuarioId);
  }
  for (const v of await repo.dasVagas(tx, empresaId, true)) {
    const lista = T.trocarNome(v.complementares, antigo, novo);
    if (lista) await repo.gravarDaVaga(tx, empresaId, v.chave, lista, perfil.usuarioId);
  }
}

export async function gravar(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<T.TiposExameResposta> {
  exigirEditar(perfil);
  const { versao, ...envio } = T.tipoExameSchema.parse(corpo);
  // Quem cadastra antes de qualquer leitura não pode deixar a lista antiga de fora.
  await garantirImportacao(perfil);
  const empresaId = perfil.empresa.id;
  const campos = { ...envio, nomeChave: T.chaveDoTipo(envio.nome), atualizadoPor: perfil.usuarioId };
  const registro = { empresaId, atorId: perfil.usuarioId, entidade: ENTIDADE };
  await banco
    .transaction(async (tx) => {
      const outro = await repo.mesmoNome(tx, empresaId, campos.nomeChave);
      if (outro && outro.id !== id) throw repetido(envio.nome, !outro.ativo);
      if (!id) {
        if (versao !== null) throw mudouAntes();
        const novo = await repo.inserir(tx, empresaId, campos);
        await registrarAuditoria(tx, { ...registro, entidadeId: novo.id, acao: "criou", depois: auditavel(novo) });
        return;
      }
      const antes = await repo.tipo(tx, empresaId, id);
      if (!antes) throw new ErroDominio("Tipo de exame não encontrado. Recarregue a tela.", 404, "TIPO_EXAME_NAO_ENCONTRADO");
      if (versao !== antes.versao) throw mudouAntes();
      if (antes.grupo === "clinico" && (envio.nome !== antes.nome || !envio.ativo)) {
        throw new ErroDominio("Os tipos da guia são fixos: não mudam de nome nem são desativados.", 422, "TIPO_EXAME_FIXO");
      }
      const depois = await repo.atualizar(tx, empresaId, id, antes.versao, campos);
      if (!depois) throw mudouAntes();
      if (depois.nome !== antes.nome) await renomearNasSugestoes(tx, perfil, antes.nome, depois.nome);
      const acao = antes.ativo && !depois.ativo ? "desativou" : !antes.ativo && depois.ativo ? "reativou" : "alterou";
      await registrarAuditoria(tx, { ...registro, entidadeId: id, acao, antes: auditavel(antes), depois: auditavel(depois) });
    })
    .catch((e: unknown) => {
      throw nomeEmUso(e) ? repetido(envio.nome) : e;
    });
  return listar(perfil);
}
