/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/ocorrencias-aviso.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Ocorrências: aviso de ausência da falta (hora, canal, entrada prevista), prazo dos Parâmetros do DP, exceção grave e o texto da confirmação pelo WhatsApp (bloco 09a).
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

  // servidor/shared/src/dp/ocorrencias-aviso.ts
  var ocorrencias_aviso_exports = {};
  __export(ocorrencias_aviso_exports, {
    CANAIS: () => CANAIS,
    CANAL_ROTULO: () => CANAL_ROTULO,
    JUSTIFICATIVA_MAX: () => JUSTIFICATIVA_MAX,
    PARAMETRO_ATESTADO_PRAZO: () => PARAMETRO_ATESTADO_PRAZO,
    PARAMETRO_AVISO_FALTA: () => PARAMETRO_AVISO_FALTA,
    ROTULO_ATESTADO: () => ROTULO_ATESTADO,
    TIPOS_COM_AVISO: () => TIPOS_COM_AVISO,
    dataHoraValida: () => dataHoraValida,
    duracaoTexto: () => duracaoTexto,
    errosDoAtestado: () => errosDoAtestado,
    errosDoAviso: () => errosDoAviso,
    horaValida: () => horaValida,
    limiteDoAviso: () => limiteDoAviso,
    motivoDaMedida: () => motivoDaMedida,
    prazoDoAtestado: () => prazoDoAtestado,
    quandoTexto: () => quandoTexto,
    situacaoDoAtestado: () => situacaoDoAtestado,
    situacaoDoAviso: () => situacaoDoAviso,
    temAviso: () => temAviso,
    textoDaConfirmacao: () => textoDaConfirmacao,
    textoDoAtestado: () => textoDoAtestado,
    textoDoAviso: () => textoDoAviso,
    textoDoLembrete: () => textoDoLembrete
  });
  var TIPOS_COM_AVISO = ["falta_injustificada", "falta_justificada"];
  var CANAIS = ["whatsapp", "ligacao", "pessoalmente", "outro"];
  var CANAL_ROTULO = {
    whatsapp: "WhatsApp",
    ligacao: "Ligação",
    pessoalmente: "Pessoalmente",
    outro: "Outro"
  };
  var PARAMETRO_AVISO_FALTA = "aviso_falta_min";
  var JUSTIFICATIVA_MAX = 1e3;
  var temAviso = (tipo) => TIPOS_COM_AVISO.includes(tipo);
  var HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(([01]\d|2[0-3]):[0-5]\d)$/;
  var horaValida = (v) => HORA.test(v);
  function dataHoraValida(v) {
    const m = DATA_HORA.exec(v);
    if (!m) return false;
    const [a, ms, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const dt = new Date(Date.UTC(a, ms - 1, d));
    return dt.getUTCFullYear() === a && dt.getUTCMonth() === ms - 1 && dt.getUTCDate() === d;
  }
  function errosDoAviso(v) {
    const erros = [];
    const algum = v.avisoEm !== null || v.avisoCanal !== null || v.entradaPrevista !== null || v.excecaoGrave;
    if (algum && !temAviso(v.tipo)) return ["Aviso de ausência e exceção grave só na falta (justificada ou injustificada)."];
    if (v.avisoEm === null !== (v.avisoCanal === null)) erros.push("Informe quando a pessoa avisou e por onde (os dois juntos).");
    if (v.avisoEm !== null && !v.comunicado) erros.push("A hora do aviso só vale quando a falta foi comunicada.");
    if (v.avisoEm !== null && !dataHoraValida(v.avisoEm)) erros.push("Data e hora do aviso inválidas.");
    if (v.avisoCanal !== null && !CANAIS.includes(v.avisoCanal)) erros.push("Canal do aviso fora da lista.");
    if (v.entradaPrevista !== null && !horaValida(v.entradaPrevista)) erros.push("Hora da entrada prevista inválida.");
    if (v.excecaoGrave && !(v.excecaoJustificativa ?? "").trim()) erros.push("A exceção grave exige a justificativa do gestor.");
    if ((v.excecaoJustificativa ?? "").length > JUSTIFICATIVA_MAX) erros.push(`Justificativa da exceção até ${JUSTIFICATIVA_MAX} caracteres.`);
    return erros;
  }
  var emMinutos = (data, hora) => Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10))) / 6e4 + Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
  var dois = (n) => String(n).padStart(2, "0");
  function deMinutos(min) {
    const d = new Date(min * 6e4);
    return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}T${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}`;
  }
  var limiteDoAviso = (data, entrada, antecedenciaMin) => deMinutos(emMinutos(data, entrada) - antecedenciaMin);
  function situacaoDoAviso(v, antecedenciaMin) {
    if (!temAviso(v.tipo)) return null;
    if (!v.comunicado) return { estado: "nao_comunicado", antecedenciaMin: null, limite: null, cabeMedida: !v.excecaoGrave };
    if (!v.avisoEm || !v.entradaPrevista || !dataHoraValida(v.avisoEm) || !horaValida(v.entradaPrevista)) {
      return { estado: "sem_dados", antecedenciaMin: null, limite: null, cabeMedida: false };
    }
    const limite = limiteDoAviso(v.data, v.entradaPrevista, antecedenciaMin);
    const antes = emMinutos(v.data, v.entradaPrevista) - emMinutos(v.avisoEm.slice(0, 10), v.avisoEm.slice(11));
    const noPrazo = v.avisoEm <= limite;
    return { estado: noPrazo ? "no_prazo" : "fora_do_prazo", antecedenciaMin: antes, limite, cabeMedida: !noPrazo && !v.excecaoGrave };
  }
  var diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  var horaTexto = (hhmm) => `${hhmm.slice(0, 2)}h${hhmm.slice(3, 5)}`;
  var quandoTexto = (dataHora) => `${diaMes(dataHora)} às ${horaTexto(dataHora.slice(11, 16))}`;
  function duracaoTexto(min) {
    const m = Math.abs(min);
    if (m < 60) return `${m} min`;
    return `${Math.floor(m / 60)}h${m % 60 ? dois(m % 60) : ""}`;
  }
  function textoDoAviso(s, excecaoGrave, antecedenciaMin) {
    const excecao = excecaoGrave ? " Exceção grave registrada: não cabe medida pela falta de aviso." : "";
    const medida = s.cabeMedida ? " Cabe medida pela falta de aviso: só sugere, a decisão é do DP." : "";
    const parametro = `${antecedenciaMin} min antes da entrada, Parâmetros de DES - Tipos de Ocorrência`;
    if (s.estado === "nao_comunicado") return `Falta sem aviso.${excecao}${medida}`;
    if (s.estado === "sem_dados") return "Informe quando a pessoa avisou, por onde e a entrada prevista para conferir o prazo do aviso.";
    const veio = s.antecedenciaMin < 0 ? `O aviso veio ${duracaoTexto(s.antecedenciaMin)} depois da entrada.` : `Veio ${duracaoTexto(s.antecedenciaMin)} antes da entrada.`;
    if (s.estado === "no_prazo") return `Aviso no prazo (mínimo de ${parametro}). ${veio}`;
    return `Aviso fora do prazo: precisava ser até ${quandoTexto(s.limite)} (${parametro}). ${veio}${excecao}${medida}`;
  }
  var textoDaConfirmacao = (data, avisoEm) => `Olá! Recebemos seu aviso de ausência para o dia ${diaMes(data)}, enviado em ${quandoTexto(avisoEm)}. Registro feito pelo DP.`;
  var motivoDaMedida = (data) => `Falta de ${diaMes(data)}/${data.slice(0, 4)} sem aviso no prazo da empresa.`;
  var PARAMETRO_ATESTADO_PRAZO = "atestado_prazo_h";
  function errosDoAtestado(v) {
    const algum = v.atestadoCienciaEm !== null || v.atestadoCienciaCanal !== null || v.atestadoEntregueEm !== null;
    if (algum && !temAviso(v.tipo)) return ["Atestado pendente só na falta (justificada ou injustificada)."];
    const erros = [];
    if (v.atestadoCienciaEm === null !== (v.atestadoCienciaCanal === null)) {
      erros.push("Informe quando a pessoa foi avisada do prazo do atestado e por onde (os dois juntos).");
    }
    if (v.atestadoCienciaEm !== null && !dataHoraValida(v.atestadoCienciaEm)) erros.push("Data e hora da ciência do prazo inválidas.");
    else if (v.atestadoCienciaEm !== null && v.data && v.atestadoCienciaEm.slice(0, 10) < v.data) {
      erros.push("A ciência do prazo do atestado não pode ser antes do dia da falta.");
    }
    if (v.atestadoCienciaCanal !== null && !CANAIS.includes(v.atestadoCienciaCanal)) {
      erros.push("Canal da ciência fora da lista.");
    }
    if (v.atestadoEntregueEm !== null && v.atestadoCienciaEm === null) erros.push("Registre a ciência do prazo antes da entrega do atestado.");
    if (v.atestadoEntregueEm !== null && !dataHoraValida(v.atestadoEntregueEm)) erros.push("Data e hora da entrega do atestado inválidas.");
    else if (v.atestadoEntregueEm !== null && v.atestadoCienciaEm !== null && v.atestadoEntregueEm < v.atestadoCienciaEm) {
      erros.push("A entrega do atestado não pode ser antes da ciência do prazo.");
    }
    return erros;
  }
  var prazoDoAtestado = (cienciaEm, horas) => deMinutos(emMinutos(cienciaEm.slice(0, 10), cienciaEm.slice(11, 16)) + horas * 60);
  function situacaoDoAtestado(v, agora) {
    if (!v.atestadoPrazoEm) return null;
    if (v.atestadoEntregueEm) return v.atestadoEntregueEm <= v.atestadoPrazoEm ? "entregue_no_prazo" : "entregue_fora";
    return agora <= v.atestadoPrazoEm ? "pendente" : "vencido";
  }
  function textoDoAtestado(estado, prazo) {
    if (estado === "pendente") return `Atestado pendente: prazo até ${quandoTexto(prazo)}.`;
    if (estado === "vencido") {
      return `Prazo do atestado vencido em ${quandoTexto(prazo)} sem entrega: a falta segue sem justificativa (só sugere; a decisão é do DP).`;
    }
    if (estado === "entregue_no_prazo") return `Atestado entregue no prazo (até ${quandoTexto(prazo)}).`;
    return `Atestado entregue fora do prazo (era até ${quandoTexto(prazo)}): a decisão de aceitar é do DP.`;
  }
  var ROTULO_ATESTADO = {
    pendente: "atestado pendente",
    vencido: "atestado vencido",
    entregue_no_prazo: "atestado entregue",
    entregue_fora: "atestado entregue fora do prazo"
  };
  var textoDoLembrete = (data, prazo) => `Olá! Lembrete do DP: o prazo para entregar o atestado referente a ${diaMes(data)} vai até ${quandoTexto(prazo)}.`;
  return __toCommonJS(ocorrencias_aviso_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzOcorrenciasAviso = regras;
})(typeof window !== 'undefined' ? window : globalThis);
