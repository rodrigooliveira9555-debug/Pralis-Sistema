import { randomUUID } from "node:crypto";
import {
  Admissao as A,
  diaAnterior,
  diaNegocio,
  edicaoColaboradorSchema,
  mascararCpf,
  novoColaboradorSchema,
  podeMudarSituacao,
  ROTULO_SITUACAO,
  situacaoColaboradorSchema,
  vinculoPostoSchema,
  type ColaboradorResumo,
  type ColaboradoresResposta,
  type HistoricoPosto,
  type PerfilSessao,
  type SituacaoColaborador
} from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import * as admissao from "./admissao.repository.ts";
import * as repo from "./colaboradores.repository.ts";
import * as desligamentos from "./desligamento.repository.ts";
import * as experiencias from "./experiencia.repository.ts";
import { valorDoParametro } from "./parametros.service.ts";
import { postosComNomes } from "./postos.service.ts";

// DES - Simples Colaborador (DP bloco 04a). Todo login lê nome, situação e posto (as telas de escolha do site precisam); contato
// só quem vê pessoas; CPF inteiro e gravação só quem edita pessoas (ou o administrador). Dado pessoal cifrado (D-02).

export const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || tem(perfil, "pessoas_visualizar") || tem(perfil, "pessoas_editar");
export const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");
// Dado de saúde (exames, ASO e, no bloco 08, atestado e CID): só o perfil DP (plano GP §0.6, bloco 02). O administrador vê tudo.
export const podeVerSaude = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "dp_saude_visualizar");
const hoje = () => diaNegocio(new Date());

export const CTX = { cpf: "colaboradores.cpf", whatsapp: "colaboradores.whatsapp", email: "colaboradores.email" } as const;

export function exigirEditar(perfil: PerfilSessao) {
  if (!podeEditar(perfil)) throw proibido("Cadastrar pessoas é de quem tem a permissão de editar pessoas.", "COLABORADORES_SEM_ACESSO");
}
// Exames e ASO: editar pessoas e ver dado de saúde (a permissão "Ver atestados, CID e exames").
export function exigirSaude(perfil: PerfilSessao) {
  exigirEditar(perfil);
  if (!podeVerSaude(perfil)) {
    throw proibido("Exames e ASO são dado de saúde: precisam de \"Dado de saúde\" liberado na conta (Configurações › Usuários › Pessoas com Acesso).", "DP_SEM_ACESSO_SAUDE");
  }
}
export const naoEncontrado = () => new ErroDominio("Colaborador não encontrado.", 404, "COLABORADOR_NAO_ENCONTRADO");
const mudouAntes = () =>
  conflito("Outro aparelho mudou este cadastro agora. Recarregue e confira antes de gravar.", "COLABORADOR_VERSAO");
const finalTelefone = (v: string | null) => (v ? `…${v.slice(-4)}` : null);

type Linha = NonNullable<Awaited<ReturnType<typeof repo.colaborador>>>;

async function cpfRepetido(tx: TransacaoBanco, empresaId: string, cpfHash: string, outroQue?: string) {
  const ja = await repo.porCpf(tx, empresaId, cpfHash);
  if (ja && ja.id !== outroQue) {
    const situacao = ROTULO_SITUACAO[ja.situacao as SituacaoColaborador]?.toLowerCase() ?? ja.situacao;
    throw conflito(`Já existe cadastro com este CPF: ${ja.nome} (${situacao}). Abra o cadastro existente.`, "COLABORADOR_CPF_REPETIDO", {
      id: ja.id
    });
  }
}

// O acesso (colaboradores_acesso) acompanha o cadastro: nome, cargo e lugar do posto aberto, ativo só na situação "ativo".
export async function sincronizarAcesso(tx: TransacaoBanco, empresaId: string, linha: Linha) {
  const aberto = await repo.postoAberto(tx, empresaId, linha.id);
  const posto = aberto ? await repo.posto(tx, empresaId, aberto.postoId) : null;
  await repo.gravarAcesso(tx, empresaId, {
    id: linha.id,
    nome: linha.nome,
    cargoId: posto?.cargoId ?? null,
    areaIds: posto ? [posto.localId] : [],
    ativo: linha.situacao === "ativo"
  });
}

function resumo(
  linha: Linha,
  vinculo: { postoId: string; inicio: string } | undefined,
  mapas: Awaited<ReturnType<typeof postosComNomes>>,
  chaves: ChavesDadosPessoais | null,
  comCpf: boolean,
  etapas: A.AdmissaoResumo | null
): ColaboradorResumo {
  const posto = vinculo ? (mapas.postos.find((p) => p.id === vinculo.postoId) ?? null) : null;
  const local = posto ? mapas.lugares.find((l) => l.id === posto.localId) : undefined;
  const cpf = chaves ? decifrar(chaves, linha.cpfCifrado, CTX.cpf) : null;
  return {
    id: linha.id,
    nome: linha.nome,
    situacao: linha.situacao as SituacaoColaborador,
    turno: linha.turno,
    versao: linha.versao,
    criadoEm: linha.criadoEm.toISOString(),
    posto: vinculo ? { postoId: vinculo.postoId, inicio: vinculo.inicio, posto, localNome: local?.nome ?? null } : null,
    contato:
      chaves && cpf
        ? {
            cpfMascarado: mascararCpf(cpf),
            whatsapp: linha.whatsappCifrado ? decifrar(chaves, linha.whatsappCifrado, CTX.whatsapp) : null,
            email: linha.emailCifrado ? decifrar(chaves, linha.emailCifrado, CTX.email) : null,
            nascimento: linha.nascimento
          }
        : null,
    cpf: comCpf ? cpf : null,
    admissao: etapas
  };
}

export async function listar(perfil: PerfilSessao): Promise<ColaboradoresResposta> {
  const empresaId = perfil.empresa.id;
  const ver = podeVer(perfil);
  const editar = podeEditar(perfil);
  const chaves = ver ? chavesDadosPessoais() : null;
  const dia = hoje();
  const [linhas, abertos, mapas, periodos, completos, saidas, contratos, avisoExperienciaDias] = await Promise.all([
    repo.colaboradoresDaEmpresa(empresaId),
    repo.postosAbertosDaEmpresa(empresaId),
    postosComNomes(empresaId),
    ver ? admissao.periodosDaEmpresa(empresaId) : [],
    ver ? admissao.completosDaEmpresa(empresaId) : [],
    ver ? desligamentos.desligamentosDaEmpresa(empresaId) : [],
    ver ? experiencias.daEmpresa(empresaId) : [],
    valorDoParametro(empresaId, "aviso_experiencia_dias", dia)
  ]);
  const porColaborador = new Map(abertos.map((a) => [a.colaboradorId, a]));
  const periodoDe = new Map(periodos.map((p) => [p.colaboradorId, admissao.periodoDaLinha(p)]));
  const completoDe = new Map(completos.map((c) => [c.colaboradorId, c.concluidoEm.toISOString()]));
  const experienciaDe = new Map(contratos.map((c) => [c.colaboradorId, experiencias.daLinha(c)]));
  // Desligamento (bloco 05c): o mais recente de cada pessoa (a lista já vem do mais novo para o mais velho).
  const saidaDe = new Map<string, ReturnType<typeof desligamentos.resumo>>();
  for (const s of saidas) if (!saidaDe.has(s.colaboradorId)) saidaDe.set(s.colaboradorId, desligamentos.resumo(s));
  // Etapas da admissão (bloco 05a) só para quem vê pessoas; os exames vêm de GET /api/dp/exames (só quem edita).
  const etapas = (l: Linha): A.AdmissaoResumo | null =>
    ver
      ? {
          periodoTeste: periodoDe.get(l.id) ?? null,
          completoEm: completoDe.get(l.id) ?? null,
          ativadoEm: l.ativadoEm?.toISOString() ?? null,
          desligamento: saidaDe.get(l.id) ?? null,
          experiencia: experienciaDe.get(l.id) ?? null
        }
      : null;
  return {
    hoje: dia,
    podeVer: ver,
    podeEditar: editar,
    podeVerSaude: editar && podeVerSaude(perfil),
    avisoExperienciaDias,
    colaboradores: linhas.map((l) => resumo(l, porColaborador.get(l.id), mapas, chaves, editar, etapas(l)))
  };
}

export async function historico(perfil: PerfilSessao, id: string): Promise<HistoricoPosto[]> {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso ao cadastro de pessoas.", "COLABORADORES_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  if (!(await repo.colaborador(banco, empresaId, id))) throw naoEncontrado();
  const [linhas, mapas] = await Promise.all([repo.historicoDePostos(empresaId, id), postosComNomes(empresaId)]);
  return linhas.map((h) => {
    const posto = mapas.postos.find((p) => p.id === h.postoId);
    return {
      ...h,
      cargoNome: posto?.cargoNome ?? null,
      localNome: posto ? (mapas.lugares.find((l) => l.id === posto.localId)?.nome ?? null) : null
    };
  });
}

async function exigirPosto(tx: TransacaoBanco, empresaId: string, postoId: string) {
  const posto = await repo.posto(tx, empresaId, postoId);
  if (!posto) throw new ErroDominio("Este posto não está no Organograma. Recarregue e escolha outro.", 400, "POSTO_NAO_ENCONTRADO");
  return posto;
}

// Candidato novo (Simples, ou o Completo sem cadastro antes, bloco 04b). O CPF repetido é barrado antes e pelo índice único.
export async function inserirCandidato(
  tx: TransacaoBanco,
  perfil: PerfilSessao,
  chaves: ChavesDadosPessoais,
  dados: { nome: string; cpf: string; whatsapp: string; email: string | null; nascimento: string; turno: string | null; postoId: string | null },
  origem: string
) {
  const empresaId = perfil.empresa.id;
  const cpfHash = hashBusca(chaves, "cpf", dados.cpf);
  const id = randomUUID();
  await cpfRepetido(tx, empresaId, cpfHash);
  if (dados.postoId) await exigirPosto(tx, empresaId, dados.postoId);
  const gravou = await repo.inserir(tx, {
    empresaId,
    id,
    nome: dados.nome,
    cpfCifrado: cifrar(chaves, dados.cpf, CTX.cpf),
    cpfHash,
    whatsappCifrado: cifrar(chaves, dados.whatsapp, CTX.whatsapp),
    emailCifrado: dados.email ? cifrar(chaves, dados.email, CTX.email) : null,
    nascimento: dados.nascimento,
    turno: dados.turno
  });
  // Dois envios ao mesmo tempo com o mesmo CPF: o índice único barra o segundo.
  if (!gravou) await cpfRepetido(tx, empresaId, cpfHash);
  if (dados.postoId) await repo.abrirPosto(tx, { empresaId, colaboradorId: id, postoId: dados.postoId, inicio: hoje(), criadoPor: perfil.usuarioId });
  const linha = await repo.colaborador(tx, empresaId, id);
  if (linha) await sincronizarAcesso(tx, empresaId, linha);
  await registrarAuditoria(tx, {
    empresaId,
    atorId: perfil.usuarioId,
    entidade: "colaboradores",
    entidadeId: id,
    acao: "criou",
    depois: { nome: dados.nome, cpf: mascararCpf(dados.cpf), situacao: "candidato", turno: dados.turno, postoId: dados.postoId },
    motivo: origem
  });
  return id;
}

export async function criar(perfil: PerfilSessao, corpo: unknown) {
  exigirEditar(perfil);
  const envio = novoColaboradorSchema.parse(corpo);
  const chaves = chavesDadosPessoais();
  const id = await banco.transaction((tx) => inserirCandidato(tx, perfil, chaves, envio, "Cadastro Simples"));
  return { id, ...(await listar(perfil)) };
}

export async function editar(perfil: PerfilSessao, id: string, corpo: unknown) {
  exigirEditar(perfil);
  const envio = edicaoColaboradorSchema.parse(corpo);
  const chaves = chavesDadosPessoais();
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const atual = await repo.colaborador(tx, empresaId, id, true);
    if (!atual) throw naoEncontrado();
    if (atual.versao !== envio.versao) throw mudouAntes();
    const cpfAtual = decifrar(chaves, atual.cpfCifrado, CTX.cpf);
    const mudouCpf = cpfAtual !== envio.cpf;
    // O CPF só muda enquanto a pessoa é candidata (correção de digitação); depois de ativa, ele é a chave da pessoa.
    if (mudouCpf && atual.situacao !== "candidato") {
      throw new ErroDominio("O CPF só pode ser corrigido enquanto a pessoa é candidata.", 400, "COLABORADOR_CPF_TRAVADO");
    }
    const cpfHash = mudouCpf ? hashBusca(chaves, "cpf", envio.cpf) : atual.cpfHash;
    if (mudouCpf) await cpfRepetido(tx, empresaId, cpfHash, id);
    const whatsAntes = atual.whatsappCifrado ? decifrar(chaves, atual.whatsappCifrado, CTX.whatsapp) : null;
    const emailAntes = atual.emailCifrado ? decifrar(chaves, atual.emailCifrado, CTX.email) : null;
    const nova = await repo.atualizar(tx, empresaId, id, envio.versao, {
      nome: envio.nome,
      ...(mudouCpf ? { cpfCifrado: cifrar(chaves, envio.cpf, CTX.cpf), cpfHash } : {}),
      ...(whatsAntes !== envio.whatsapp ? { whatsappCifrado: cifrar(chaves, envio.whatsapp, CTX.whatsapp) } : {}),
      ...(emailAntes !== envio.email ? { emailCifrado: envio.email ? cifrar(chaves, envio.email, CTX.email) : null } : {}),
      nascimento: envio.nascimento,
      turno: envio.turno
    });
    if (!nova) throw mudouAntes();
    await sincronizarAcesso(tx, empresaId, nova);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaboradores",
      entidadeId: id,
      acao: "alterou",
      antes: { nome: atual.nome, cpf: mascararCpf(cpfAtual), whatsapp: finalTelefone(whatsAntes), email: emailAntes ? "informado" : null, nascimento: atual.nascimento, turno: atual.turno },
      depois: { nome: envio.nome, cpf: mascararCpf(envio.cpf), whatsapp: finalTelefone(envio.whatsapp), email: envio.email ? (envio.email === emailAntes ? "informado" : "trocado") : null, nascimento: envio.nascimento, turno: envio.turno }
    });
  });
  return listar(perfil);
}

export async function mudarSituacao(perfil: PerfilSessao, id: string, corpo: unknown) {
  exigirEditar(perfil);
  const envio = situacaoColaboradorSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const atual = await repo.colaborador(tx, empresaId, id, true);
    if (!atual) throw naoEncontrado();
    if (atual.versao !== envio.versao) throw mudouAntes();
    const de = atual.situacao as SituacaoColaborador;
    // Com desligamento em andamento, inativar é concluir o desligamento (bloco 05c): nada de segundo caminho.
    if (envio.situacao !== "ativo" && (await desligamentos.ultimo(tx, empresaId, id))?.situacao === "andamento") {
      throw new ErroDominio(
        "Este colaborador tem desligamento em andamento: conclua ou cancele em DES - Demissão / Desligamento.",
        400,
        "COLABORADOR_EM_DESLIGAMENTO"
      );
    }
    if (!podeMudarSituacao(de, envio.situacao)) {
      throw new ErroDominio(`Não dá para passar de ${ROTULO_SITUACAO[de]} para ${ROTULO_SITUACAO[envio.situacao]}.`, 400, "COLABORADOR_SITUACAO");
    }
    // Candidato só vira colaborador com exame admissional APTO, período de teste aprovado e Cadastro Completo (bloco 05a).
    const ativando = de === "candidato" && envio.situacao === "ativo";
    if (ativando) {
      const periodo = await admissao.periodo(tx, empresaId, id);
      const falta = A.faltaParaAtivar({
        exameApto: !!(await admissao.aptoAdmissional(tx, empresaId, id)),
        periodoAprovado: periodo?.decisao === "aprovado",
        completo: await admissao.temCompleto(tx, empresaId, id)
      });
      if (falta.length) {
        throw new ErroDominio(
          `Para ativar ${atual.nome}, falta: ${falta.map((f) => A.FALTA_PARA_ATIVAR[f]).join(", ")}.`,
          400,
          "COLABORADOR_ADMISSAO_INCOMPLETA",
          { falta }
        );
      }
    }
    const nova = await repo.atualizar(tx, empresaId, id, envio.versao, {
      situacao: envio.situacao,
      ...(ativando && !atual.ativadoEm ? { ativadoEm: new Date(), ativadoPor: perfil.usuarioId } : {})
    });
    if (!nova) throw mudouAntes();
    // Candidatura cancelada libera a vaga: o posto aberto termina hoje (o histórico fica).
    if (envio.situacao === "cancelado") {
      const aberto = await repo.postoAberto(tx, empresaId, id);
      if (aberto) await repo.encerrarPosto(tx, aberto.id, hoje() < aberto.inicio ? aberto.inicio : hoje());
    }
    await sincronizarAcesso(tx, empresaId, nova);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaboradores",
      entidadeId: id,
      acao: envio.situacao === "ativo" && de === "inativo" ? "reativou" : envio.situacao === "ativo" ? "alterou" : "desativou",
      antes: { situacao: de },
      depois: { situacao: envio.situacao }
    });
  });
  return listar(perfil);
}

// Um posto por vez (P-62): trocar encerra o anterior no dia antes do novo; no mesmo dia em que começou, é correção. Sem data no
// futuro (o posto de hoje precisa ser o aberto) e nunca antes do início do posto atual (o histórico não se reescreve).
export async function vincularPosto(perfil: PerfilSessao, id: string, corpo: unknown) {
  exigirEditar(perfil);
  const envio = vinculoPostoSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const dia = hoje();
  if (envio.inicio > dia) throw new ErroDominio("A data do posto não pode ser no futuro.", 400, "POSTO_DATA_FUTURA");
  await banco.transaction(async (tx) => {
    const atual = await repo.colaborador(tx, empresaId, id, true);
    if (!atual) throw naoEncontrado();
    if (atual.versao !== envio.versao) throw mudouAntes();
    if (atual.situacao === "cancelado" || atual.situacao === "inativo") {
      throw new ErroDominio("Só candidato ou colaborador ativo ocupa posto.", 400, "COLABORADOR_SITUACAO");
    }
    const aberto = await repo.postoAberto(tx, empresaId, id);
    if (envio.postoId) await exigirPosto(tx, empresaId, envio.postoId);
    if (aberto && envio.postoId === aberto.postoId) return;
    if (!aberto && !envio.postoId) return;
    if (aberto && envio.inicio < aberto.inicio) {
      throw new ErroDominio("A troca não pode ser antes do início do posto atual.", 400, "POSTO_DATA_ANTERIOR");
    }
    if (aberto && envio.postoId && envio.inicio === aberto.inicio) await repo.corrigirPosto(tx, aberto.id, envio.postoId);
    else {
      if (aberto) await repo.encerrarPosto(tx, aberto.id, envio.inicio === aberto.inicio ? aberto.inicio : diaAnterior(envio.inicio));
      if (envio.postoId) {
        await repo.abrirPosto(tx, { empresaId, colaboradorId: id, postoId: envio.postoId, inicio: envio.inicio, criadoPor: perfil.usuarioId });
      }
    }
    const nova = await repo.atualizar(tx, empresaId, id, envio.versao, {});
    if (!nova) throw mudouAntes();
    await sincronizarAcesso(tx, empresaId, nova);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "colaboradores",
      entidadeId: id,
      acao: "alterou",
      antes: { postoId: aberto?.postoId ?? null },
      depois: { postoId: envio.postoId, inicio: envio.inicio },
      motivo: aberto && envio.postoId && envio.inicio === aberto.inicio ? "Correção do posto no dia em que começou" : null
    });
  });
  return listar(perfil);
}
