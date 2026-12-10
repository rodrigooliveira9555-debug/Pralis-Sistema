/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/ocorrencias-regras.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Ocorrências: tipos e situações (rótulo da tela × código do servidor), dias, suspensão, justa causa e a revisão antes da formalização (bloco 08a).
 */
(function (root) {
  'use strict';
"use strict";
var regras = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // servidor/shared/src/dp/ocorrencias-regras.ts
  var ocorrencias_regras_exports = {};
  __export(ocorrencias_regras_exports, {
    AUSENCIAS_DE_DIREITO: () => AUSENCIAS_DE_DIREITO,
    COM_DADOS_MEDICOS: () => COM_DADOS_MEDICOS,
    COM_DIAS: () => COM_DIAS,
    DIAS_MAX: () => DIAS_MAX,
    DISCIPLINARES: () => DISCIPLINARES,
    FINAIS: () => FINAIS,
    FORMALIZADAS_PELO_DP: () => FORMALIZADAS_PELO_DP,
    MENSAGEM_DESFAZER_SO_DP: () => MENSAGEM_DESFAZER_SO_DP,
    MENSAGEM_SO_DP: () => MENSAGEM_SO_DP,
    ROTULO_DISCIPLINAR: () => ROTULO_DISCIPLINAR,
    ROTULO_SIMPLES: () => ROTULO_SIMPLES,
    SITUACOES: () => SITUACOES,
    SUSPENSAO_MAX: () => SUSPENSAO_MAX,
    TEXTO_MAX: () => TEXTO_MAX,
    TIPOS: () => TIPOS,
    TIPO_ROTULO: () => TIPO_ROTULO,
    ehDisciplinar: () => ehDisciplinar,
    ehFormalizacaoDoDp: () => ehFormalizacaoDoDp,
    errosDaOcorrencia: () => errosDaOcorrencia,
    errosDaSituacao: () => errosDaSituacao,
    errosDoRegistro: () => errosDoRegistro,
    foiFormalizadaPeloDp: () => foiFormalizadaPeloDp,
    recebeOcorrencia: () => recebeOcorrencia,
    rotuloDaSituacao: () => rotuloDaSituacao,
    situacaoDoRotulo: () => situacaoDoRotulo,
    situacoesDoTipo: () => situacoesDoTipo,
    temDadosMedicos: () => temDadosMedicos,
    temDias: () => temDias,
    tipoDoRotulo: () => tipoDoRotulo
  });
  var TIPOS = [
    "declaracao",
    "falta_injustificada",
    "falta_justificada",
    "advertencia",
    "suspensao",
    "justa_causa",
    "ferias",
    "afastamento",
    "retorno_afastamento",
    "licenca",
    "falta_legal",
    "reconhecimento"
  ];
  var TIPO_ROTULO = {
    declaracao: "DECLARAÇÃO",
    falta_injustificada: "FALTA INJUSTIFICADA",
    falta_justificada: "FALTA JUSTIFICADA",
    advertencia: "ADVERTÊNCIA",
    suspensao: "SUSPENSÃO",
    justa_causa: "JUSTA CAUSA",
    ferias: "FÉRIAS",
    afastamento: "AFASTAMENTO",
    retorno_afastamento: "RETORNO DE AFASTAMENTO",
    licenca: "LICENÇA",
    falta_legal: "FALTA LEGAL",
    reconhecimento: "RECONHECIMENTO"
  };
  var DISCIPLINARES = ["advertencia", "suspensao", "justa_causa"];
  var COM_DIAS = [
    "falta_injustificada",
    "falta_justificada",
    "suspensao",
    "ferias",
    "afastamento",
    "licenca",
    "falta_legal"
  ];
  var COM_DADOS_MEDICOS = ["declaracao", "falta_justificada", "afastamento"];
  var AUSENCIAS_DE_DIREITO = ["ferias", "afastamento", "licenca"];
  var ROTULO_DISCIPLINAR = {
    rascunho: "Rascunho",
    registrado: "Registrado",
    analise_dp: "Aguardando análise do DP",
    analise_juridica: "Aguardando análise jurídica",
    aprovado: "Aprovado para formalização",
    documento_emitido: "Documento emitido",
    aguardando_ciencia: "Aguardando ciência ou assinatura",
    concluido: "Concluído",
    cancelado: "Cancelado"
  };
  var ROTULO_SIMPLES = {
    pendente: "Pendente",
    em_analise: "Em análise",
    justificada: "Justificada",
    nao_justificada: "Não justificada",
    concluido: "Concluída",
    cancelado: "Cancelada"
  };
  var SITUACOES = [
    "rascunho",
    "registrado",
    "analise_dp",
    "analise_juridica",
    "aprovado",
    "documento_emitido",
    "aguardando_ciencia",
    "concluido",
    "cancelado",
    "pendente",
    "em_analise",
    "justificada",
    "nao_justificada"
  ];
  var FINAIS = ["aprovado", "documento_emitido", "aguardando_ciencia", "concluido"];
  var FORMALIZADAS_PELO_DP = ["suspensao", "justa_causa"];
  var ehFormalizacaoDoDp = (tipo, situacao) => FORMALIZADAS_PELO_DP.includes(tipo) && FINAIS.includes(situacao);
  var MENSAGEM_SO_DP = 'Suspensão e justa causa, da formalização em diante, são do DP: peça a permissão "Formalizar suspensão e justa causa" em Configurações › Usuários.';
  var foiFormalizadaPeloDp = (tipo, historico) => FORMALIZADAS_PELO_DP.includes(tipo) && historico.some((s) => FINAIS.includes(s));
  var MENSAGEM_DESFAZER_SO_DP = "Esta medida chegou a ser formalizada e foi cancelada: só o DP desfaz o cancelamento (permissão “Formalizar suspensão e justa causa”).";
  var recebeOcorrencia = (p) => p.situacao === "ativo" || p.situacao === "inativo" || p.situacao === "candidato" && !!p.periodo && !p.periodo.cancelado && p.periodo.decisao !== "reprovado";
  var DIAS_MAX = 366;
  var SUSPENSAO_MAX = 30;
  var TEXTO_MAX = 1e3;
  var tiposDoRotulo = new Map(TIPOS.map((t) => [TIPO_ROTULO[t], t]));
  var tipoDoRotulo = (rotulo) => tiposDoRotulo.get(rotulo) ?? null;
  var ehDisciplinar = (tipo) => DISCIPLINARES.includes(tipo);
  var temDias = (tipo) => COM_DIAS.includes(tipo);
  var temDadosMedicos = (tipo) => COM_DADOS_MEDICOS.includes(tipo);
  function rotuloDaSituacao(tipo, situacao) {
    const d = ROTULO_DISCIPLINAR[situacao];
    const s = ROTULO_SIMPLES[situacao];
    return (ehDisciplinar(tipo) ? d ?? s : s ?? d) ?? situacao;
  }
  var situacoesDoRotulo = new Map([
    ...Object.entries(ROTULO_DISCIPLINAR).map(([k, v]) => [v, k]),
    ...Object.entries(ROTULO_SIMPLES).map(([k, v]) => [v, k])
  ]);
  var situacaoDoRotulo = (rotulo) => situacoesDoRotulo.get(rotulo) ?? null;
  var situacoesDoTipo = (tipo) => Object.keys(ehDisciplinar(tipo) ? ROTULO_DISCIPLINAR : ROTULO_SIMPLES);
  var rotuloDoTipo = (tipo) => TIPO_ROTULO[tipo] ?? tipo;
  function errosDoRegistro(v) {
    const erros = [];
    const rotulo = rotuloDoTipo(v.tipo);
    const n = v.dias;
    if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= DIAS_MAX)) {
      erros.push(`Quantidade de dias deve ser um número inteiro de 1 a ${DIAS_MAX}.`);
    }
    if (temDias(v.tipo) && n === null) erros.push(`Informe a quantidade de dias para ${rotulo}.`);
    if (v.tipo === "suspensao" && n !== null && n > SUSPENSAO_MAX) {
      erros.push("A suspensão não pode passar de 30 dias consecutivos (limite do art. 474 da CLT, a confirmar com o jurídico).");
    }
    if (v.tipo === "justa_causa" && !(v.motivo ?? "").trim()) erros.push("Registre a fundamentação informada para a análise.");
    if (v.comDadosMedicos && !temDadosMedicos(v.tipo)) {
      erros.push("Dados médicos só na declaração, na falta justificada e no afastamento.");
    }
    return erros;
  }
  function errosDaSituacao(v, ctx = {}) {
    const erros = [];
    if (!situacoesDoTipo(v.tipo).includes(v.situacao) && v.situacao !== ctx.situacaoAtual) {
      erros.push(`A situação escolhida não vale para ${rotuloDoTipo(v.tipo)}.`);
    }
    if (ehDisciplinar(v.tipo) && FINAIS.includes(v.situacao)) {
      const visto = /* @__PURE__ */ new Set([...ctx.historico ?? [], ...ctx.situacaoAtual ? [ctx.situacaoAtual] : []]);
      const falta = [];
      const pedeDp = ctx.exigeDp || v.tipo === "justa_causa" || v.tipo === "suspensao";
      if (pedeDp && !visto.has("analise_dp") && !visto.has("aprovado")) falta.push("análise do DP");
      if ((ctx.exigeJuridico || v.tipo === "justa_causa") && !visto.has("analise_juridica")) falta.push("análise jurídica");
      if (falta.length) {
        erros.push(
          `Antes de ${rotuloDaSituacao(v.tipo, v.situacao).toLowerCase()}, registre a passagem pela ${falta.join(" e pela ")} (revisão humana obrigatória).`
        );
      }
    }
    return erros;
  }
  var errosDaOcorrencia = (v, ctx = {}) => [...errosDoRegistro(v), ...errosDaSituacao(v, ctx)];
  return __toCommonJS(ocorrencias_regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzOcorrenciasRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
