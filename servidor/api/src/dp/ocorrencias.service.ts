import { randomUUID } from "node:crypto";
import { Ocorrencias as O, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { violouUnico } from "../acessos/acessos.service.ts";
import { tem } from "../auth/permissoes.ts";
import { periodo } from "./admissao.repository.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { exigirEditar, naoEncontrado, podeEditar, podeVer, podeVerSaude } from "./colaboradores.service.ts";
import { exigenciasDaLinha } from "./ocorrencias-catalogo.service.ts";
import { horaDoAvisoPelaMensagem } from "./ocorrencias-whatsapp.service.ts";
import * as repo from "./ocorrencias.repository.ts";
import { valorDoParametro } from "./parametros.service.ts";

// DES - Ocorrências no servidor (DP bloco 08a, 0050). Ler é de quem vê pessoas (a ficha do colaborador e as avaliações mostram as
// ocorrências); gravar e cancelar, de quem edita pessoas. Dados médicos (clínica, CID, médico, CRM) só cifrados e só para quem edita
// pessoas e vê saúde (08b); suspensão e justa causa formalizadas, só com a permissão do DP (08b):
// quem não vê recebe só "tem dado médico" e, ao gravar, não manda o campo (o servidor mantém o que está gravado). Cada leitura de dado
// médico fica na auditoria. Não há apagar: Cancelar mantém o registro e o histórico de situação.

export const CTX_MEDICO = "colaboradores.ocorrencia_medica";
const R = O.Regras;

function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("Ocorrências são de quem vê pessoas.", "OCORRENCIAS_SEM_ACESSO");
}
// Decisões do Marco (08/12/2026): dado médico da ocorrência como nos exames (editar pessoas + saúde); suspensão e justa causa formalizadas,
// só com a permissão do DP.
const veSaude = (perfil: PerfilSessao) => podeEditar(perfil) && podeVerSaude(perfil);
const podeFormalizar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "dp_ocorrencias_confirmar");
function exigirFormalizar(perfil: PerfilSessao, ...estados: ({ tipo: string; situacao: string } | null)[]) {
  if (podeFormalizar(perfil)) return;
  if (estados.some((e) => e && R.ehFormalizacaoDoDp(e.tipo, e.situacao))) throw proibido(R.MENSAGEM_SO_DP, "OCORRENCIA_SO_DP");
}
const semSaude = () =>
  proibido(
    'Dados médicos são dado de saúde: precisam de "Dado de saúde" liberado na conta (Configurações › Usuários › Pessoas com Acesso).',
    "DP_SEM_ACESSO_SAUDE"
  );
const naoAchada = () => new ErroDominio("Ocorrência não encontrada. Recarregue a lista.", 404, "OCORRENCIA_NAO_ENCONTRADA");
const mudouAntes = () => conflito("Outro aparelho mudou esta ocorrência agora. Feche e abra de novo antes de gravar.", "OCORRENCIA_VERSAO");
const repetida = () =>
  conflito(
    "Já existe medida ativa para este colaborador, nesta data e subcategoria: não se aplica duas penalidades ao mesmo fato. Cancele a anterior se for corrigir.",
    "OCORRENCIA_REPETIDA"
  );
const invalida = (erros: string[]) => new ErroDominio(erros.join(" "), 400, "OCORRENCIA_INVALIDA");

// ---------- Resposta ----------
// Hora local sem fuso: o banco devolve "AAAA-MM-DD HH:MM:SS" e "HH:MM:SS"; a tela e a auditoria usam "AAAA-MM-DDTHH:MM" e "HH:MM".
const dataHoraCurta = (v: string | null) => (v ? v.replace(" ", "T").slice(0, 16) : null);
const horaCurta = (v: string | null) => (v ? v.slice(0, 5) : null);

function gravada(l: repo.LinhaOcorrencia, historico: repo.LinhaSituacao[], chaves: ChavesDadosPessoais | null): O.OcorrenciaGravada {
  return {
    id: l.id,
    colaboradorId: l.colaboradorId,
    tipo: l.tipo as O.Regras.Tipo,
    data: l.data,
    dias: l.dias,
    matrizLinhaId: l.matrizLinhaId,
    matrizCategoriaId: l.matrizCategoriaId,
    matrizSubcategoriaId: l.matrizSubcategoriaId,
    categoriaNome: l.categoriaNome,
    subcategoriaNome: l.subcategoriaNome,
    documentoNome: l.documentoNome,
    situacao: l.situacao as O.Regras.Situacao,
    comunicado: l.comunicado,
    motivo: l.motivo,
    observacao: l.observacao,
    avisoEm: dataHoraCurta(l.avisoEm),
    avisoCanal: l.avisoCanal as O.Aviso.Canal | null,
    avisoMensagemId: l.avisoMensagemId,
    entradaPrevista: horaCurta(l.entradaPrevista),
    excecaoGrave: l.excecaoGrave,
    excecaoJustificativa: l.excecaoJustificativa,
    atestadoCienciaEm: dataHoraCurta(l.atestadoCienciaEm),
    atestadoCienciaCanal: l.atestadoCienciaCanal as O.Aviso.Canal | null,
    atestadoPrazoEm: dataHoraCurta(l.atestadoPrazoEm),
    atestadoEntregueEm: dataHoraCurta(l.atestadoEntregueEm),
    temDadosMedicos: !!l.dadosMedicosCifrados,
    ...(chaves
      ? { dadosMedicos: l.dadosMedicosCifrados ? (JSON.parse(decifrar(chaves, l.dadosMedicosCifrados, CTX_MEDICO)) as O.DadosMedicos) : null }
      : {}),
    historico: historico.map((s) => ({ de: s.de as O.Regras.Situacao | null, para: s.para as O.Regras.Situacao, por: s.por, em: s.em.toISOString() })),
    versao: l.versao,
    criadoEm: l.criadoEm.toISOString(),
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}

export async function listar(perfil: PerfilSessao): Promise<O.OcorrenciasResposta> {
  exigirVer(perfil);
  const saude = veSaude(perfil);
  const empresaId = perfil.empresa.id;
  const { linhas, historico } = await repo.tudo(banco, empresaId);
  const comMedicos = linhas.filter((l) => l.dadosMedicosCifrados);
  const chaves = saude && comMedicos.length ? chavesDadosPessoais() : null;
  const ocorrencias = linhas.map((l) => gravada(l, historico.get(l.id) ?? [], chaves));
  // Log de cada acesso a dado de saúde (plano GP §0.6): quem leu, quando e de quais pessoas.
  if (chaves) {
    const colaboradores = [...new Set(comMedicos.map((l) => l.colaboradorId))];
    await registrarAuditoria(banco, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencias",
      entidadeId: "dados-medicos",
      acao: "visualizou",
      depois: { ocorrencias: comMedicos.length, colaboradores }
    });
  }
  return { ocorrencias, podeEditar: podeEditar(perfil), podeVerSaude: saude, podeFormalizar: podeEditar(perfil) && podeFormalizar(perfil) };
}

// ---------- Gravar ----------
// Dado médico: ausente = mantém; null ou vazio = apaga; preenchido = cifra. Quem não vê saúde não manda e não muda o tipo de uma
// ocorrência que tem dado médico para um tipo sem ele (apagaria o que não pode ver).
function dadosMedicos(envio: O.OcorrenciaEnvio, antes: repo.LinhaOcorrencia | null, saude: boolean, chaves: () => ChavesDadosPessoais) {
  if (envio.dadosMedicos === undefined) {
    const mantido = antes?.dadosMedicosCifrados ?? null;
    // Trocar a pessoa levaria o atestado de um colaborador para a ficha de outro sem que quem troca veja o conteúdo.
    if (mantido && !saude && antes?.colaboradorId !== envio.colaboradorId) {
      throw proibido("Esta ocorrência tem dados médicos: só quem vê dado de saúde troca o colaborador dela.", "DP_SEM_ACESSO_SAUDE");
    }
    if (mantido && !R.temDadosMedicos(envio.tipo)) {
      if (!saude) throw proibido("Esta ocorrência tem dados médicos: só quem vê dado de saúde muda o tipo dela.", "DP_SEM_ACESSO_SAUDE");
      return null;
    }
    return mantido;
  }
  if (!saude) throw semSaude();
  return O.dadosMedicosVazios(envio.dadosMedicos) ? null : cifrar(chaves(), JSON.stringify(envio.dadosMedicos), CTX_MEDICO);
}

// Na auditoria, só o que identifica a ocorrência e a decisão; nada de dado médico, motivo, observação ou justificativa da exceção.
type Auditavel = Pick<
  repo.LinhaOcorrencia,
  | "colaboradorId"
  | "tipo"
  | "data"
  | "dias"
  | "situacao"
  | "comunicado"
  | "matrizSubcategoriaId"
  | "dadosMedicosCifrados"
  | "avisoEm"
  | "avisoCanal"
  | "avisoMensagemId"
  | "entradaPrevista"
  | "excecaoGrave"
  | "atestadoCienciaEm"
  | "atestadoCienciaCanal"
  | "atestadoPrazoEm"
  | "atestadoEntregueEm"
>;
const auditado = (o: Auditavel) => ({
  colaboradorId: o.colaboradorId,
  tipo: o.tipo,
  data: o.data,
  dias: o.dias,
  situacao: o.situacao,
  comunicado: o.comunicado,
  matrizSubcategoriaId: o.matrizSubcategoriaId,
  temDadosMedicos: !!o.dadosMedicosCifrados,
  // No mesmo formato dos dois lados (banco × envio): editar só o motivo não vira "mudou a hora do aviso".
  avisoEm: dataHoraCurta(o.avisoEm),
  avisoCanal: o.avisoCanal,
  avisoMensagemId: o.avisoMensagemId,
  entradaPrevista: horaCurta(o.entradaPrevista),
  excecaoGrave: o.excecaoGrave,
  atestadoCienciaEm: dataHoraCurta(o.atestadoCienciaEm),
  atestadoCienciaCanal: o.atestadoCienciaCanal,
  atestadoPrazoEm: dataHoraCurta(o.atestadoPrazoEm),
  atestadoEntregueEm: dataHoraCurta(o.atestadoEntregueEm)
});

async function anotarSituacao(tx: TransacaoBanco, empresaId: string, id: string, ordem: number, de: string | null, para: string, perfil: PerfilSessao) {
  await repo.registrarSituacao(tx, empresaId, id, ordem, { de, para, por: perfil.nome, porId: perfil.usuarioId });
}

export async function gravar(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<{ id: string } & O.OcorrenciasResposta> {
  exigirEditar(perfil);
  const envio = O.ocorrenciaSchema.parse(corpo);
  const saude = veSaude(perfil);
  const empresaId = perfil.empresa.id;
  const ocorrenciaId = await banco.transaction(async (tx) => {
    const antes = id ? await repo.ocorrencia(tx, empresaId, id) : null;
    if (id && !antes) throw naoAchada();
    if (id ? envio.versao === null || antes!.versao !== envio.versao : envio.versao !== null) throw mudouAntes();
    exigirFormalizar(perfil, antes, envio);
    const passou = antes ? (await repo.situacoes(tx, empresaId, antes.id)).map((s) => s.para) : [];
    // Desfazer o cancelamento pela edição é permitido (decisão do Marco, 08/12/2026), menos o da medida que já foi formalizada: só o DP.
    if (antes?.situacao === "cancelado" && envio.situacao !== "cancelado" && !podeFormalizar(perfil) && R.foiFormalizadaPeloDp(antes.tipo, passou)) {
      throw proibido(R.MENSAGEM_DESFAZER_SO_DP, "OCORRENCIA_SO_DP");
    }
    const pessoa = await pessoas.colaborador(tx, empresaId, envio.colaboradorId);
    if (!pessoa) throw naoEncontrado();
    // Ocorrência nova (ou trocada de pessoa) só para quem a recebe; corrigir a de antes não confere (a pessoa pode ter mudado depois).
    if (!antes || antes.colaboradorId !== envio.colaboradorId) {
      const pt = await periodo(tx, empresaId, envio.colaboradorId);
      if (!R.recebeOcorrencia({ situacao: pessoa.situacao, periodo: pt ? { cancelado: pt.cancelado, decisao: pt.decisao } : null })) {
        throw new ErroDominio(
          `${pessoa.nome} ainda não recebe ocorrência: o candidato passa a receber quando o Período de Teste é registrado.`,
          400,
          "OCORRENCIA_SEM_PERIODO"
        );
      }
    }
    const cifrados = dadosMedicos(envio, antes, saude, chavesDadosPessoais);
    // 08c: a revisão pedida pela linha do catálogo vem do servidor; a tela só vale antes da transferência do catálogo (ou na correção
    // da ocorrência antiga cuja linha ficou fora dela). Medida com linha vazia, inventada ou de outro tipo é recusada.
    const exige = (await exigenciasDaLinha(tx, empresaId, envio, antes ? antes.matrizLinhaId : undefined)) ?? {
      exigeDp: envio.exigeDp,
      exigeJuridico: envio.exigeJuridico
    };
    const erros = R.errosDaOcorrencia(
      { tipo: envio.tipo, dias: envio.dias, situacao: envio.situacao, motivo: envio.motivo, comDadosMedicos: !!cifrados },
      { historico: passou, situacaoAtual: antes?.situacao ?? null, ...exige }
    );
    // 09a: aviso de ausência só na falta; a justificativa só fica com a exceção marcada. Tela de antes (sem os campos do aviso) mantém
    // o que está gravado, como o dado médico.
    const veioAviso = envio.excecaoGrave !== undefined;
    const excecao = veioAviso ? envio.excecaoGrave! : (antes?.excecaoGrave ?? false);
    // WhatsApp (Evolution, TESTE): com a mensagem recebida escolhida, a hora do aviso é a da chegada e o canal é o WhatsApp.
    const mensagemId = !veioAviso || envio.avisoMensagemId === undefined ? (antes?.avisoMensagemId ?? null) : envio.avisoMensagemId;
    const pelaMensagem =
      mensagemId && envio.comunicado && O.Aviso.temAviso(envio.tipo)
        ? await horaDoAvisoPelaMensagem(tx, empresaId, envio.colaboradorId, mensagemId)
        : null;
    const aviso = {
      avisoEm: pelaMensagem ?? (veioAviso ? (envio.avisoEm ?? null) : dataHoraCurta(antes?.avisoEm ?? null)),
      avisoCanal: pelaMensagem ? ("whatsapp" as const) : veioAviso ? (envio.avisoCanal ?? null) : (antes?.avisoCanal ?? null),
      avisoMensagemId: pelaMensagem ? mensagemId : null,
      entradaPrevista: veioAviso ? (envio.entradaPrevista ?? null) : horaCurta(antes?.entradaPrevista ?? null),
      excecaoGrave: excecao,
      excecaoJustificativa: !excecao ? null : veioAviso ? (envio.excecaoJustificativa ?? null) : (antes?.excecaoJustificativa ?? null)
    };
    erros.push(...O.Aviso.errosDoAviso({ tipo: envio.tipo, comunicado: envio.comunicado, ...aviso }));
    // 09b: atestado pendente. Tela de antes (sem os campos) mantém o gravado.
    // Tela de antes trocando a falta por outro tipo: o atestado sai junto (como a tela nova faz), em vez de travar o salvar.
    const veioAtestado = envio.atestadoCienciaEm !== undefined || !O.Aviso.temAviso(envio.tipo);
    const atestado = {
      atestadoCienciaEm: veioAtestado ? (envio.atestadoCienciaEm ?? null) : dataHoraCurta(antes?.atestadoCienciaEm ?? null),
      atestadoCienciaCanal: veioAtestado ? (envio.atestadoCienciaCanal ?? null) : (antes?.atestadoCienciaCanal ?? null),
      atestadoEntregueEm: veioAtestado ? (envio.atestadoEntregueEm ?? null) : dataHoraCurta(antes?.atestadoEntregueEm ?? null)
    };
    erros.push(...O.Aviso.errosDoAtestado({ tipo: envio.tipo, data: envio.data, ...atestado }));
    if (erros.length) throw invalida(erros);
    // O prazo é do servidor: o da ciência já gravada continua; ciência nova ou mudada → parâmetro vigente no dia da ciência.
    const ciencia = atestado.atestadoCienciaEm;
    const atestadoPrazoEm = !ciencia
      ? null
      : antes?.atestadoPrazoEm && dataHoraCurta(antes.atestadoCienciaEm) === ciencia
        ? dataHoraCurta(antes.atestadoPrazoEm)
        : O.Aviso.prazoDoAtestado(ciencia, await valorDoParametro(empresaId, O.Aviso.PARAMETRO_ATESTADO_PRAZO, ciencia.slice(0, 10)));
    const campos: repo.CamposOcorrencia = {
      colaboradorId: envio.colaboradorId,
      tipo: envio.tipo,
      data: envio.data,
      dias: envio.dias,
      matrizLinhaId: envio.matrizLinhaId,
      matrizCategoriaId: envio.matrizCategoriaId,
      matrizSubcategoriaId: envio.matrizSubcategoriaId,
      categoriaNome: envio.categoriaNome,
      subcategoriaNome: envio.subcategoriaNome,
      documentoNome: envio.documentoNome,
      situacao: envio.situacao,
      comunicado: envio.comunicado,
      motivo: envio.motivo,
      observacao: envio.observacao,
      dadosMedicosCifrados: cifrados,
      ...aviso,
      ...atestado,
      atestadoPrazoEm,
      atualizadoPor: perfil.usuarioId
    };
    const novoId = id ?? randomUUID();
    if (antes) {
      try {
        if (!(await repo.atualizar(tx, empresaId, novoId, antes.versao, campos))) throw mudouAntes();
      } catch (e) {
        if (violouUnico(e, "ocorrencias_uma_medida_uq")) throw repetida();
        throw e;
      }
    } else if (!(await repo.inserir(tx, empresaId, novoId, campos, perfil.usuarioId))) {
      throw repetida();
    }
    if (!antes || antes.situacao !== envio.situacao) {
      await anotarSituacao(tx, empresaId, novoId, passou.length + 1, antes?.situacao ?? null, envio.situacao, perfil);
    }
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencias",
      entidadeId: novoId,
      acao: antes ? "alterou" : "criou",
      antes: antes ? auditado(antes) : null,
      depois: auditado(campos)
    });
    return novoId;
  });
  return { id: ocorrenciaId, ...(await listar(perfil)) };
}

export async function cancelar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<O.OcorrenciasResposta> {
  exigirEditar(perfil);
  const { versao } = O.cancelarSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const antes = await repo.ocorrencia(tx, empresaId, id);
    if (!antes) throw naoAchada();
    if (antes.versao !== versao) throw mudouAntes();
    if (antes.situacao === "cancelado") return;
    exigirFormalizar(perfil, antes);
    if (!(await repo.atualizar(tx, empresaId, id, versao, { situacao: "cancelado", atualizadoPor: perfil.usuarioId }))) throw mudouAntes();
    const passou = await repo.situacoes(tx, empresaId, id);
    await anotarSituacao(tx, empresaId, id, passou.length + 1, antes.situacao, "cancelado", perfil);
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "ocorrencias",
      entidadeId: id,
      acao: "alterou",
      antes: { situacao: antes.situacao },
      depois: { situacao: "cancelado" },
      motivo: "Ocorrência cancelada"
    });
  });
  return listar(perfil);
}
