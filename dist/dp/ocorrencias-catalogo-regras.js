/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/ocorrencias-catalogo.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Ocorrências: grupos A–E, níveis, escada por reincidência (só sugere) e os avisos de abono, INSS, exame de retorno e imediatidade (bloco 08c).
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

  // servidor/shared/src/dp/ocorrencias-catalogo.ts
  var ocorrencias_catalogo_exports = {};
  __export(ocorrencias_catalogo_exports, {
    ESCALA_PADRAO: () => ESCALA_PADRAO,
    GRUPOS: () => GRUPOS,
    GRUPO_ROTULO: () => GRUPO_ROTULO,
    INSS_DIAS: () => INSS_DIAS,
    INSS_JANELA: () => INSS_JANELA,
    MEDIDAS: () => MEDIDAS,
    MEDIDA_ROTULO: () => MEDIDA_ROTULO,
    NIVEIS: () => NIVEIS,
    NIVEIS_COM_PUNICAO: () => NIVEIS_COM_PUNICAO,
    NIVEIS_SEM_PUNICAO: () => NIVEIS_SEM_PUNICAO,
    NIVEL_ROTULO: () => NIVEL_ROTULO,
    ORIENTACAO_MAX: () => ORIENTACAO_MAX,
    PARAMETRO_IMEDIATIDADE: () => PARAMETRO_IMEDIATIDADE,
    PARAMETRO_PERIODO: () => PARAMETRO_PERIODO,
    PASSOS_MAX: () => PASSOS_MAX,
    RETORNO_DIAS: () => RETORNO_DIAS,
    TIPOS_GRUPO_E: () => TIPOS_GRUPO_E,
    TIPOS_SO_GRUPO_E: () => TIPOS_SO_GRUPO_E,
    avisoAbono: () => avisoAbono,
    avisoAusenciaDeDireito: () => avisoAusenciaDeDireito,
    avisoImediatidade: () => avisoImediatidade,
    avisoInss: () => avisoInss,
    avisoRetorno: () => avisoRetorno,
    avisos: () => avisos,
    diasEntre: () => diasEntre,
    ehNivelComPunicao: () => ehNivelComPunicao,
    errosDaEscala: () => errosDaEscala,
    errosDaLinha: () => errosDaLinha,
    grupoSugerido: () => grupoSugerido,
    menosMeses: () => menosMeses,
    nivelDoAparelho: () => nivelDoAparelho,
    somarDias: () => somarDias,
    sugestaoDaEscala: () => sugestaoDaEscala,
    textoDoPasso: () => textoDoPasso
  });

  // servidor/shared/src/dp/ocorrencias-regras.ts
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
  var tiposDoRotulo = new Map(TIPOS.map((t) => [TIPO_ROTULO[t], t]));
  var ehDisciplinar = (tipo) => DISCIPLINARES.includes(tipo);
  var situacoesDoRotulo = new Map([
    ...Object.entries(ROTULO_DISCIPLINAR).map(([k, v]) => [v, k]),
    ...Object.entries(ROTULO_SIMPLES).map(([k, v]) => [v, k])
  ]);

  // servidor/shared/src/dp/ocorrencias-catalogo.ts
  var GRUPOS = ["A", "B", "C", "D", "E"];
  var GRUPO_ROTULO = {
    A: "A · Disciplina e pontualidade",
    B: "B · Atividades e rotinas",
    C: "C · Apresentação e higiene",
    D: "D · Respeito e relacionamento",
    E: "E · Registros sem punição"
  };
  var NIVEIS = ["leve", "medio", "grave", "registro", "positiva"];
  var NIVEL_ROTULO = {
    leve: "Leve",
    medio: "Médio",
    grave: "Grave",
    registro: "Registro",
    positiva: "Positiva"
  };
  var NIVEIS_COM_PUNICAO = ["leve", "medio", "grave"];
  var NIVEIS_SEM_PUNICAO = ["registro", "positiva"];
  var TIPOS_SO_GRUPO_E = [
    "ferias",
    "afastamento",
    "retorno_afastamento",
    "licenca",
    "falta_legal",
    "reconhecimento"
  ];
  var TIPOS_GRUPO_E = ["declaracao", "falta_justificada", ...TIPOS_SO_GRUPO_E];
  var nomesDosTipos = (tipos) => tipos.map((t) => TIPO_ROTULO[t].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1");
  var ehNivelComPunicao = (n) => !!n && NIVEIS_COM_PUNICAO.includes(n);
  var MEDIDAS = ["comunicado", "advertencia", "suspensao", "suspensao_ou_justa_causa", "justa_causa"];
  var MEDIDA_ROTULO = {
    comunicado: "Comunicado formal",
    advertencia: "Advertência escrita",
    suspensao: "Suspensão",
    suspensao_ou_justa_causa: "Suspensão ou justa causa",
    justa_causa: "Justa causa"
  };
  var COM_DIAS_NA_ESCALA = ["suspensao", "suspensao_ou_justa_causa"];
  var PASSOS_MAX = 10;
  var ORIENTACAO_MAX = 1e3;
  var p = (passo, medida, diasMin = null, diasMax = null) => ({
    passo,
    medida,
    diasMin,
    diasMax
  });
  var ESCALA_PADRAO = {
    leve: [p(1, "comunicado"), p(2, "advertencia"), p(3, "suspensao", 1, 2), p(4, "suspensao", 2, 3), p(5, "justa_causa")],
    medio: [p(1, "advertencia"), p(2, "suspensao", 1, 2), p(3, "suspensao", 2, 3), p(4, "justa_causa")],
    grave: [p(1, "suspensao_ou_justa_causa", 1, 2), p(2, "justa_causa")]
  };
  var PARAMETRO_PERIODO = {
    leve: "reincidencia_leve_meses",
    medio: "reincidencia_media_meses",
    grave: "reincidencia_grave_meses"
  };
  var PARAMETRO_IMEDIATIDADE = "imediatidade_dias";
  var fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  var GRUPO_DA_CATEGORIA = [
    ["cumprimento de horarios e disciplina", "A"],
    ["cumprimento de atividades e rotinas", "B"],
    ["apresentacao e higiene pessoal", "C"],
    ["respeito, comunicacao e relacionamento", "D"]
  ];
  function grupoSugerido(tipo, categoriaNome) {
    if (TIPOS_GRUPO_E.includes(tipo)) return "E";
    const nome = fold(categoriaNome ?? "");
    return GRUPO_DA_CATEGORIA.find(([n]) => n === nome)?.[1] ?? null;
  }
  function nivelDoAparelho(severidade) {
    const s = fold(severidade ?? "");
    if (s === "leve") return "leve";
    if (s === "moderado" || s === "medio") return "medio";
    if (s === "grave") return "grave";
    return null;
  }
  function errosDaLinha(l) {
    const erros = [];
    if (!GRUPOS.includes(l.grupo)) erros.push("Escolha o grupo (A a E).");
    if (!l.categoriaId || !(l.categoriaNome ?? "").trim()) erros.push("Escolha a categoria.");
    if (l.nivel !== null && !NIVEIS.includes(l.nivel)) erros.push("Nível desconhecido.");
    if (l.grupo === "E") {
      if (!TIPOS_GRUPO_E.includes(l.tipo)) {
        erros.push(`O grupo E é de registros sem punição: só ${nomesDosTipos(TIPOS_GRUPO_E)}.`);
      }
      if (l.nivel !== null && !NIVEIS_SEM_PUNICAO.includes(l.nivel)) erros.push("No grupo E o nível é Registro ou Positiva.");
    } else {
      if (TIPOS_SO_GRUPO_E.includes(l.tipo)) {
        erros.push(`${nomesDosTipos(TIPOS_SO_GRUPO_E).replace(/^./, (c) => c.toUpperCase())} ficam só no grupo E.`);
      }
      if (l.nivel !== null && !ehNivelComPunicao(l.nivel)) erros.push("Nos grupos A a D o nível é Leve, Médio ou Grave.");
    }
    if ((l.orientacao ?? "").length > ORIENTACAO_MAX) erros.push(`Orientação até ${ORIENTACAO_MAX} caracteres.`);
    return erros;
  }
  function errosDaEscala(passos) {
    const erros = [];
    if (!passos.length) erros.push("A escada precisa de pelo menos um passo.");
    if (passos.length > PASSOS_MAX) erros.push(`No máximo ${PASSOS_MAX} passos.`);
    passos.forEach((x, i) => {
      const n = i + 1;
      if (x.passo !== n) erros.push(`Os passos seguem 1, 2, 3… (o ${n}º está como ${x.passo}).`);
      if (!MEDIDAS.includes(x.medida)) erros.push(`${n}º passo: medida desconhecida.`);
      const comDias = COM_DIAS_NA_ESCALA.includes(x.medida);
      if (comDias && (x.diasMin === null || x.diasMax === null)) erros.push(`${n}º passo: informe os dias da suspensão.`);
      if (!comDias && (x.diasMin !== null || x.diasMax !== null)) erros.push(`${n}º passo: dias só na suspensão.`);
      if (x.diasMin !== null && x.diasMax !== null) {
        const ok = [x.diasMin, x.diasMax].every((d) => Number.isInteger(d) && d >= 1 && d <= 30) && x.diasMin <= x.diasMax;
        if (!ok) erros.push(`${n}º passo: dias de 1 a 30, o primeiro até o segundo.`);
      }
    });
    return erros;
  }
  var textoDoPasso = (x) => MEDIDA_ROTULO[x.medida] + (x.diasMin !== null && x.diasMax !== null ? ` de ${x.diasMin}${x.diasMax !== x.diasMin ? ` a ${x.diasMax}` : ""} ${x.diasMax === 1 ? "dia" : "dias"}` : "");
  var dia = (iso2) => Date.UTC(Number(iso2.slice(0, 4)), Number(iso2.slice(5, 7)) - 1, Number(iso2.slice(8, 10)));
  var iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  var somarDias = (data, n) => iso(dia(data) + n * 864e5);
  var diasEntre = (de, ate) => Math.round((dia(ate) - dia(de)) / 864e5);
  function menosMeses(data, meses) {
    const d = new Date(dia(data));
    const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - meses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo));
    return iso(alvo.getTime());
  }
  function sugestaoDaEscala(a) {
    if (!ehNivelComPunicao(a.nivel) || !a.categoriaId || !a.escala.length) return null;
    const desde = menosMeses(a.data, a.periodoMeses);
    const contadas = a.anteriores.filter(
      (x) => x.id !== a.ignorarId && ehDisciplinar(x.tipo) && x.situacao !== "cancelado" && x.categoriaId === a.categoriaId && x.nivel === a.nivel && x.data >= desde && x.data <= a.data
    ).length;
    const i = Math.min(contadas, a.escala.length - 1);
    return { passo: a.escala[i], contadas, desde, ultimoPasso: i === a.escala.length - 1 };
  }
  var atestados = (lista, ignorarId) => lista.filter((x) => x.id !== ignorarId && x.tipo === "falta_justificada" && x.situacao !== "cancelado" && x.dias);
  var cobre = (x, data) => data >= x.data && data <= somarDias(x.data, (x.dias ?? 1) - 1);
  var INSS_DIAS = 15;
  var INSS_JANELA = 60;
  function avisoInss(lista, atual) {
    if (atual.tipo !== "falta_justificada" || !atual.dias) return null;
    const fim = somarDias(atual.data, atual.dias - 1);
    const inicio = somarDias(fim, -(INSS_JANELA - 1));
    let total = 0;
    for (const x of [...atestados(lista, atual.id), atual]) {
      for (let k = 0; k < (x.dias ?? 0); k++) {
        const d = somarDias(x.data, k);
        if (d >= inicio && d <= fim) total++;
      }
    }
    if (total <= INSS_DIAS) return null;
    return `${total} dias de atestado em ${INSS_JANELA} dias. Se for a mesma doença, do 16º dia em diante o afastamento é com o INSS: avise o DP para o encaminhamento à perícia.`;
  }
  var RETORNO_DIAS = 30;
  function avisoRetorno(atual) {
    if (atual.tipo === "retorno_afastamento") {
      return `Retorno de afastamento: se o afastamento foi de ${RETORNO_DIAS} dias ou mais, o exame de retorno é obrigatório no primeiro dia de volta ao trabalho (NR-7). Lance em DES - Exames Ocupacionais.`;
    }
    if (!["falta_justificada", "afastamento"].includes(atual.tipo) || !atual.dias || atual.dias < RETORNO_DIAS) return null;
    return `Afastamento de ${atual.dias} dias: o exame de retorno é obrigatório no primeiro dia de volta ao trabalho (NR-7). Lance em DES - Exames Ocupacionais.`;
  }
  var AUSENCIA_LANCADA = { ferias: "férias lançadas", licenca: "licença lançada", afastamento: "afastamento lançado" };
  function avisoAusenciaDeDireito(lista, atual) {
    if (atual.tipo !== "falta_injustificada" && !ehDisciplinar(atual.tipo)) return null;
    const fimAtual = somarDias(atual.data, (atual.dias ?? 1) - 1);
    const ausencia = lista.find(
      (x) => x.id !== atual.id && AUSENCIAS_DE_DIREITO.includes(x.tipo) && x.situacao !== "cancelado" && !!x.dias && x.data <= fimAtual && somarDias(x.data, (x.dias ?? 1) - 1) >= atual.data
    );
    if (!ausencia) return null;
    const qual = AUSENCIA_LANCADA[ausencia.tipo] ?? "afastamento lançado";
    const n = ausencia.dias ?? 1;
    return `Neste dia a pessoa tem ${qual} (${n} ${n === 1 ? "dia" : "dias"} desde ${ausencia.data.split("-").reverse().join("/")}): confira antes de lançar falta ou medida.`;
  }
  function avisoAbono(lista, atual) {
    const coberto = atestados(lista, atual.id).some((x) => cobre(x, atual.data));
    if (!coberto) return null;
    if (atual.tipo === "falta_injustificada") return "Há atestado cobrindo este dia: a falta fica abonada (lance como falta justificada).";
    if (ehDisciplinar(atual.tipo)) {
      return atual.comunicado ? "Há atestado cobrindo este dia e a ausência foi comunicada: o atestado abona a falta e não cabe medida por ela." : "Há atestado cobrindo este dia: o atestado abona a falta; a medida só cabe pela falta de aviso.";
    }
    return null;
  }
  function avisoImediatidade(atual, hoje, limiteDias) {
    if (!ehDisciplinar(atual.tipo)) return null;
    const n = diasEntre(atual.data, hoje);
    if (n <= limiteDias) return null;
    return `A medida está sendo lançada ${n} dias depois do fato (limite configurado: ${limiteDias}). Sem imediatidade, a punição pode ser vista como perdão tácito: confira com o DP.`;
  }
  var avisos = (lista, atual, hoje, limiteImediatidade) => [
    avisoAbono(lista, atual),
    avisoAusenciaDeDireito(lista, atual),
    avisoInss(lista, atual),
    avisoRetorno(atual),
    avisoImediatidade(atual, hoje, limiteImediatidade)
  ].filter((x) => !!x);
  return __toCommonJS(ocorrencias_catalogo_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzOcorrenciasCatalogo = regras;
})(typeof window !== 'undefined' ? window : globalThis);
