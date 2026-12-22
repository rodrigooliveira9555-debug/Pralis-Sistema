/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/parametros-definicoes.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Parâmetros do DP: grupos, definições (rótulo, ajuda, unidade, limites) e os textos da tela.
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

  // servidor/shared/src/dp/parametros-definicoes.ts
  var parametros_definicoes_exports = {};
  __export(parametros_definicoes_exports, {
    GRUPOS_PARAMETRO_DP: () => GRUPOS_PARAMETRO_DP,
    ONDE_VALE_GRUPO: () => ONDE_VALE_GRUPO,
    PARAMETROS_DP: () => PARAMETROS_DP,
    TELA_DO_GRUPO: () => TELA_DO_GRUPO,
    comUnidade: () => comUnidade,
    dataBr: () => dataBr,
    definicaoParametroDp: () => definicaoParametroDp,
    ehChaveParametroDp: () => ehChaveParametroDp,
    ondeMudaParametro: () => ondeMudaParametro,
    pedeConfirmacao: () => pedeConfirmacao,
    situacaoVigencia: () => situacaoVigencia
  });
  var GRUPOS_PARAMETRO_DP = [
    ["ponto", "Ponto"],
    ["aviso", "Aviso de ausência"],
    ["reincidencia", "Reincidência de ocorrências"],
    ["uniforme", "Uniformes"],
    ["exames", "Exames ocupacionais"],
    ["experiencia", "Contrato de experiência"]
  ];
  var PARAMETROS_DP = [
    {
      chave: "tolerancia_marcacao_min",
      grupo: "ponto",
      rotulo: "Tolerância por marcação",
      ajuda: "Variação de cada batida que não conta como atraso ou hora extra.",
      unidade: "min",
      padrao: 5,
      minimo: 0,
      maximo: 5,
      fonte: "CLT art. 58 §1º"
    },
    {
      chave: "tolerancia_dia_min",
      grupo: "ponto",
      rotulo: "Tolerância por dia",
      ajuda: "Soma das variações do dia que ainda não conta.",
      unidade: "min",
      padrao: 10,
      minimo: 0,
      maximo: 10,
      fonte: "CLT art. 58 §1º"
    },
    {
      chave: "aviso_atraso_min",
      grupo: "aviso",
      rotulo: "Aviso de atraso",
      ajuda: "Até quantos minutos depois do horário de entrada o colaborador pode avisar que vai atrasar.",
      unidade: "min",
      padrao: 10,
      minimo: 0,
      maximo: 120,
      fonte: "Regimento interno"
    },
    {
      chave: "aviso_falta_min",
      grupo: "aviso",
      rotulo: "Aviso de falta",
      ajuda: "Até quantos minutos antes do horário de entrada o colaborador precisa avisar que vai faltar.",
      unidade: "min",
      padrao: 30,
      minimo: 0,
      maximo: 720,
      fonte: "Regimento interno"
    },
    {
      chave: "atestado_prazo_h",
      grupo: "aviso",
      rotulo: "Prazo para entregar atestado",
      ajuda: "Quantas horas o colaborador tem, a partir de quando é avisado, para entregar o atestado da falta.",
      unidade: "h",
      padrao: 48,
      minimo: 1,
      maximo: 168,
      fonte: "D-06: recomendado 48 h, a definir pelo Rodrigo"
    },
    {
      chave: "reincidencia_leve_meses",
      grupo: "reincidencia",
      rotulo: "Reincidência de falta leve",
      ajuda: "Período em que uma nova falta leve conta como reincidência.",
      unidade: "meses",
      padrao: 6,
      minimo: 1,
      maximo: 60,
      fonte: "Regimento interno"
    },
    {
      chave: "reincidencia_media_meses",
      grupo: "reincidencia",
      rotulo: "Reincidência de falta média",
      ajuda: "Período em que uma nova falta média conta como reincidência.",
      unidade: "meses",
      padrao: 12,
      minimo: 1,
      maximo: 60,
      fonte: "Regimento interno"
    },
    {
      chave: "reincidencia_grave_meses",
      grupo: "reincidencia",
      rotulo: "Reincidência de falta grave",
      ajuda: "Período em que uma nova falta grave conta como reincidência.",
      unidade: "meses",
      padrao: 12,
      minimo: 1,
      maximo: 60,
      fonte: "Regimento interno"
    },
    {
      // DP bloco 08c (Marco, 08/12/2026): nem a especificação nem a lei dão o número; 30 dias até o Rodrigo/jurídico confirmarem.
      chave: "imediatidade_dias",
      grupo: "reincidencia",
      rotulo: "Imediatidade da medida",
      ajuda: "Depois de quantos dias do fato a medida disciplinar lançada mostra o aviso de imediatidade (só avisa).",
      unidade: "dias",
      padrao: 30,
      minimo: 1,
      maximo: 180,
      fonte: "A confirmar com o Rodrigo e o jurídico"
    },
    {
      chave: "desconto_uniforme_danificado_pct",
      grupo: "uniforme",
      rotulo: "Desconto de uniforme danificado",
      ajuda: "Percentual do valor de venda da peça sugerido para desconto. Só com termo assinado.",
      unidade: "%",
      padrao: 50,
      minimo: 0,
      maximo: 100,
      fonte: "Termo de responsabilidade",
      contador: true
    },
    {
      chave: "desconto_uniforme_nao_devolvido_pct",
      grupo: "uniforme",
      rotulo: "Desconto de uniforme não devolvido",
      ajuda: "Percentual do valor de venda da peça sugerido para desconto. Só com termo assinado.",
      unidade: "%",
      padrao: 100,
      minimo: 0,
      maximo: 100,
      fonte: "Termo de responsabilidade",
      contador: true
    },
    {
      chave: "aviso_periodico_dias",
      grupo: "exames",
      rotulo: "Aviso do exame periódico",
      ajuda: "Quantos dias antes do vencimento o exame periódico aparece como a vencer em DES - Resultado de Exames.",
      unidade: "dias",
      padrao: 30,
      minimo: 1,
      maximo: 180,
      fonte: "Configuração da Gestão de Pessoas (antes só no aparelho)"
    },
    {
      chave: "aviso_experiencia_dias",
      grupo: "experiencia",
      rotulo: "Aviso do fim da experiência",
      ajuda: "Quantos dias antes do fim da etapa (1ª etapa ou prorrogação) o contrato de experiência aparece como vencendo em DES - Período de Teste.",
      unidade: "dias",
      padrao: 10,
      minimo: 1,
      maximo: 45,
      fonte: "Configuração da Gestão de Pessoas (antes só no aparelho, em DES - Contrato de Trabalho)"
    }
  ];
  var porChave = new Map(PARAMETROS_DP.map((item) => [item.chave, item]));
  var ehChaveParametroDp = (valor) => porChave.has(valor);
  var definicaoParametroDp = (chave) => porChave.get(chave);
  function comUnidade(valor, unidade) {
    if (unidade === "%") return `${valor}%`;
    if (unidade === "meses") return `${valor} ${valor === 1 ? "mês" : "meses"}`;
    if (unidade === "dias") return `${valor} ${valor === 1 ? "dia" : "dias"}`;
    if (unidade === "h") return `${valor} h`;
    return `${valor} min`;
  }
  function dataBr(iso) {
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  }
  function situacaoVigencia(vigenteDesde, hoje, valendoDesde) {
    if (vigenteDesde > hoje) return `agendada para ${dataBr(vigenteDesde)}`;
    if (vigenteDesde === valendoDesde) return `valendo desde ${dataBr(vigenteDesde)}`;
    return `valeu desde ${dataBr(vigenteDesde)}`;
  }
  var TELA_DO_GRUPO = {
    ponto: "DES - Ponto Eletrônico Importação",
    aviso: "DES - Tipos de Ocorrência",
    reincidencia: "DES - Tipos de Ocorrência",
    uniforme: "DES - Tipos de Uniforme",
    exames: "DES - Resultado de Exames",
    experiencia: "DES - Período de Teste"
  };
  var ONDE_VALE_GRUPO = {
    ponto: "Contam nas marcações de cada dia desta tela: o que passa da tolerância aparece em destaque.",
    aviso: "Valem no lançamento de DES - Ocorrências: quando o atraso ou a falta viram aviso, e o prazo do atestado.",
    reincidencia: "A escada por reincidência desta tela conta só as medidas dentro destes prazos.",
    uniforme: "Valem em DES - Uniformes Entrega (-) Recebimento (+), no desconto sugerido na devolução.",
    exames: "Com quantos dias de antecedência o exame periódico aparece como a vencer nesta tela e no relatório.",
    experiencia: "Com quantos dias de antecedência o contrato de experiência aparece como vencendo nesta tela."
  };
  var ondeMudaParametro = (grupo) => `Parâmetros de ${TELA_DO_GRUPO[grupo]}`;
  function pedeConfirmacao(chave, vigenteDesde) {
    if (vigenteDesde) return false;
    const def = definicaoParametroDp(chave);
    return !!def.contador || /a definir|a confirmar/i.test(def.fonte);
  }
  return __toCommonJS(parametros_definicoes_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzParametrosDpRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
