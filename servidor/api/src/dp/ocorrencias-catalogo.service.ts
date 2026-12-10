import { randomUUID } from "node:crypto";
import { diaNegocio, Ocorrencias as O, type ChaveParametroDp, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { violouUnico } from "../acessos/acessos.service.ts";
import { tem } from "../auth/permissoes.ts";
import { exigirEditar, podeEditar, podeVer } from "./colaboradores.service.ts";
import * as repo from "./ocorrencias-catalogo.repository.ts";
import { valorDoParametro } from "./parametros.service.ts";

// Catálogo DES - Tipos de Ocorrência e escada por reincidência no servidor (DP bloco 08c, 0053). Antes só no aparelho
// (cicluz-ocorrencias-catalogo-v1). Ler: quem vê pessoas. Catálogo: quem edita pessoas. Escada: quem edita os Parâmetros do DP (é
// política da empresa, como o período da reincidência). Sem apagar: a linha se desativa. A escada só SUGERE.
const C = O.Catalogo;

const podeEditarEscala = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "dp_parametros_editar");
const invalida = (erros: string[]) => new ErroDominio(erros.join(" "), 400, "CATALOGO_INVALIDO");
const mudouAntes = () => conflito("Outro aparelho mudou este cadastro agora. Feche e abra de novo antes de gravar.", "CATALOGO_VERSAO");
const repetida = () =>
  conflito("Já existe um cadastro ativo com este tipo, categoria e subcategoria. Edite o existente.", "CATALOGO_REPETIDO");

function linhaResposta(l: repo.LinhaCatalogo): O.CatalogoLinha {
  return {
    id: l.id,
    tipo: l.tipo as O.Regras.Tipo,
    grupo: l.grupo as O.Catalogo.Grupo,
    nivel: l.nivel as O.Catalogo.Nivel | null,
    categoriaId: l.categoriaId,
    categoriaNome: l.categoriaNome,
    subcategoriaId: l.subcategoriaId,
    subcategoriaNome: l.subcategoriaNome,
    documentoId: l.documentoId,
    exigeDp: l.exigeDp,
    exigeJuridico: l.exigeJuridico,
    orientacao: l.orientacao,
    ativo: l.ativo,
    versao: l.versao,
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}

// Escada da empresa por nível; o nível que ela ainda não gravou usa o padrão da especificação (versão 0).
function escalaResposta(linhas: repo.LinhaEscala[]): O.CatalogoResposta["escala"] {
  const porNivel = (nivel: O.Catalogo.NivelPunicao): O.EscalaDoNivel => {
    const minhas = linhas.filter((l) => l.nivel === nivel);
    if (!minhas.length) return { passos: C.ESCALA_PADRAO[nivel], versao: 0, padrao: true };
    return {
      passos: minhas.map((l) => ({ passo: l.passo, medida: l.medida as O.Catalogo.Medida, diasMin: l.diasMin, diasMax: l.diasMax })),
      versao: Math.max(...minhas.map((l) => l.versao)),
      padrao: false
    };
  };
  return { leve: porNivel("leve"), medio: porNivel("medio"), grave: porNivel("grave") };
}

export async function ler(perfil: PerfilSessao): Promise<O.CatalogoResposta> {
  if (!podeVer(perfil)) throw proibido("O catálogo de ocorrências é de quem vê pessoas.", "OCORRENCIAS_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  const hoje = diaNegocio(new Date());
  const valor = (chave: string) => valorDoParametro(empresaId, chave as ChaveParametroDp, hoje);
  const [linhas, escala, leve, medio, grave, imediatidadeDias, avisoFaltaMin, atestadoPrazoH] = await Promise.all([
    repo.catalogo(banco, empresaId),
    repo.escala(banco, empresaId),
    valor(C.PARAMETRO_PERIODO.leve),
    valor(C.PARAMETRO_PERIODO.medio),
    valor(C.PARAMETRO_PERIODO.grave),
    valor(C.PARAMETRO_IMEDIATIDADE),
    valor(O.Aviso.PARAMETRO_AVISO_FALTA),
    valor(O.Aviso.PARAMETRO_ATESTADO_PRAZO)
  ]);
  return {
    linhas: linhas.map(linhaResposta),
    escala: escalaResposta(escala),
    periodos: { leve, medio, grave },
    imediatidadeDias,
    avisoFaltaMin,
    atestadoPrazoH,
    hoje,
    podeEditar: podeEditar(perfil),
    podeEditarEscala: podeEditarEscala(perfil)
  };
}

const campos = (e: Omit<O.CatalogoLinhaEnvio, "versao">, por: string): repo.CamposCatalogo => ({
  tipo: e.tipo,
  grupo: e.grupo,
  nivel: e.nivel,
  categoriaId: e.categoriaId,
  categoriaNome: e.categoriaNome,
  subcategoriaId: e.subcategoriaId,
  subcategoriaNome: e.subcategoriaNome,
  documentoId: e.documentoId,
  exigeDp: e.exigeDp,
  exigeJuridico: e.exigeJuridico,
  orientacao: e.orientacao,
  ativo: e.ativo,
  atualizadoPor: por
});
const auditado = (l: Omit<repo.CamposCatalogo, "atualizadoPor" | "orientacao">) => ({
  tipo: l.tipo,
  grupo: l.grupo,
  nivel: l.nivel,
  categoriaId: l.categoriaId,
  subcategoriaId: l.subcategoriaId,
  documentoId: l.documentoId,
  exigeDp: l.exigeDp,
  exigeJuridico: l.exigeJuridico,
  ativo: l.ativo
});

export async function gravarLinha(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<{ id: string } & O.CatalogoResposta> {
  exigirEditar(perfil);
  const envio = O.catalogoLinhaSchema.parse(corpo);
  const erros = C.errosDaLinha(envio);
  if (erros.length) throw invalida(erros);
  const empresaId = perfil.empresa.id;
  const novoId = id ?? randomUUID();
  await banco.transaction(async (tx) => {
    const antes = id ? await repo.linha(tx, empresaId, id, true) : null;
    if (id && !antes) throw new ErroDominio("Cadastro não encontrado. Recarregue a lista.", 404, "CATALOGO_NAO_ENCONTRADO");
    if (id ? envio.versao === null || antes!.versao !== envio.versao : envio.versao !== null) throw mudouAntes();
    const novos = campos(envio, perfil.usuarioId);
    if (antes) {
      try {
        if (!(await repo.atualizar(tx, empresaId, novoId, antes.versao, novos))) throw mudouAntes();
      } catch (e) {
        if (violouUnico(e, "ocorrencia_catalogo_uq")) throw repetida();
        throw e;
      }
    } else if (!(await repo.inserir(tx, empresaId, novoId, novos, perfil.usuarioId))) {
      throw repetida();
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencia_catalogo",
      entidadeId: novoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? auditado(antes) : null,
      depois: auditado(novos),
      ...(antes && antes.ativo && !novos.ativo ? { motivo: "Cadastro desativado" } : {})
    });
  });
  return { id: novoId, ...(await ler(perfil)) };
}

export async function gravarEscala(perfil: PerfilSessao, nivel: string, corpo: unknown): Promise<O.CatalogoResposta> {
  // Quem grava também precisa ler a resposta (o catálogo é de quem vê pessoas): confere antes de gravar.
  if (!podeEditarEscala(perfil) || !podeVer(perfil)) {
    throw proibido("A escada por reincidência é de quem edita os Parâmetros do DP.", "OCORRENCIAS_SEM_ACESSO");
  }
  if (!C.ehNivelComPunicao(nivel)) throw new ErroDominio("Nível sem escada: só Leve, Médio e Grave.", 400, "CATALOGO_INVALIDO");
  const envio = O.escalaSchema.parse(corpo);
  const erros = C.errosDaEscala(envio.passos);
  if (erros.length) throw invalida(erros);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await repo.travarEscala(tx, empresaId);
    const atual = escalaResposta(await repo.escala(tx, empresaId))[nivel];
    if (atual.versao !== envio.versao) throw mudouAntes();
    await repo.trocarEscala(tx, empresaId, nivel, atual.versao + 1, envio.passos, perfil.usuarioId);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencia_escala",
      entidadeId: nivel,
      acao: atual.padrao ? "criou" : "alterou",
      antes: { passos: atual.passos, padrao: atual.padrao },
      depois: { passos: envio.passos }
    });
  });
  return ler(perfil);
}

// Transferência do aparelho (cicluz-ocorrencias-catalogo-v1), uma vez, pelo administrador. Só grava o id que ainda não existe; o que
// o banco recusaria fica de fora e é contado (fica na cópia de segurança do navegador).
export async function importar(perfil: PerfilSessao, corpo: unknown): Promise<O.CatalogoImportacaoResposta> {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador transfere o catálogo do aparelho.", "OCORRENCIAS_SEM_ACESSO");
  const envio = O.catalogoImportacaoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  let recebidos = 0;
  let jaExistiam = 0;
  let recusados = 0;
  const gravados: string[] = [];
  await banco.transaction(async (tx) => {
    await repo.travarEscala(tx, empresaId);
    const existentes = await repo.idsExistentes(tx, empresaId, envio.linhas.map((l) => l.id));
    for (const { id, ...l } of envio.linhas) {
      if (existentes.has(id)) {
        jaExistiam++;
        continue;
      }
      if (C.errosDaLinha(l).length || !(await repo.inserir(tx, empresaId, id, campos(l, perfil.usuarioId), perfil.usuarioId))) {
        recusados++;
        continue;
      }
      existentes.add(id);
      gravados.push(id);
      recebidos++;
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencia_catalogo",
      entidadeId: "transferencia-do-aparelho",
      acao: "criou",
      depois: { recebidos, jaExistiam, recusados, ids: gravados }
    });
  });
  return { ...(await ler(perfil)), recebidos, jaExistiam, recusados };
}

// Exigências de revisão da linha do catálogo, para a gravação da ocorrência: o servidor decide pelo que está gravado.
// - Empresa ainda sem catálogo no servidor (antes da transferência): vale o que a tela mandou, como no 08a.
// - Com catálogo, a medida (advertência, suspensão, justa causa) precisa de uma linha do servidor do MESMO tipo, ativa (ou a mesma que a
//   ocorrência já tinha): sem isso, mandar a linha vazia ou inventada pularia a revisão do DP e a jurídica.
// - Exceção: corrigir uma ocorrência antiga sem trocar a linha que ela já tinha e que não está no servidor (ficou fora da transferência)
//   continua com o que a tela mandou.
const linhaInvalida = () =>
  new ErroDominio(
    "Escolha a categoria e a subcategoria cadastradas para este tipo em DES - Tipos de Ocorrência.",
    400,
    "OCORRENCIA_INVALIDA"
  );
export async function exigenciasDaLinha(
  executor: Parameters<typeof repo.linha>[0],
  empresaId: string,
  envio: { tipo: string; matrizLinhaId: string | null },
  linhaAntes: string | null | undefined
): Promise<{ exigeDp: boolean; exigeJuridico: boolean } | null> {
  const mesmaDeAntes = linhaAntes !== undefined && envio.matrizLinhaId === linhaAntes;
  const l = envio.matrizLinhaId ? await repo.linha(executor, empresaId, envio.matrizLinhaId) : null;
  if (!O.Regras.ehDisciplinar(envio.tipo)) return l ? { exigeDp: l.exigeDp, exigeJuridico: l.exigeJuridico } : null;
  if (l) {
    if (l.tipo !== envio.tipo || (!l.ativo && !mesmaDeAntes)) throw linhaInvalida();
    return { exigeDp: l.exigeDp, exigeJuridico: l.exigeJuridico };
  }
  if (mesmaDeAntes || !(await repo.temCatalogo(executor, empresaId))) return null;
  throw linhaInvalida();
}
