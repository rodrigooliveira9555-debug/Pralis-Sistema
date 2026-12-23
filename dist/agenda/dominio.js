/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/agenda/exibicao.ts
 * Gerar de novo: node servidor/scripts/gerar-dominio-agenda.mjs
 * Agenda — regras de exibição (listas automáticas, ordem, grupos, calendário, alertas, frases); a regra de negócio vem de regras.js.
 */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' && module.exports ? require('./regras.js') : root.CicluzAgendaRegras;
"use strict";
var exibicao = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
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
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // regra-do-site:regras
  var require_regras = __commonJS({
    "regra-do-site:regras"(exports, module) {
      module.exports = R;
    }
  });

  // servidor/shared/src/agenda/exibicao.ts
  var exibicao_exports = {};
  __export(exibicao_exports, {
    ALERTAS: () => ALERTAS,
    DIAS_CURTOS: () => DIAS_CURTOS,
    DIAS_LONGOS: () => DIAS_LONGOS,
    HORA_ALERTA_DIA_TODO: () => HORA_ALERTA_DIA_TODO,
    LISTAS_AUTOMATICAS: () => LISTAS_AUTOMATICAS,
    MESES: () => MESES,
    NIVEIS: () => NIVEIS,
    RAIOS: () => RAIOS,
    agrupar: () => agrupar,
    atrasado: () => atrasado,
    blocosDoDia: () => blocosDoDia,
    combinaBusca: () => combinaBusca,
    comparador: () => comparador,
    comparar: () => comparar,
    contagens: () => contagens,
    cruzouLugar: () => cruzouLugar,
    dataCurta: () => dataCurta,
    diasEntre: () => diasEntre,
    distancia: () => distancia,
    doDia: () => doDia,
    filtrar: () => filtrar,
    gradeDoMes: () => gradeDoMes,
    horaAgora: () => horaAgora,
    interpretar: () => interpretar,
    minutos: () => minutos,
    momentoAlerta: () => momentoAlerta,
    naLista: () => naLista,
    ocorrencias: () => ocorrencias,
    paraHora: () => paraHora,
    porDia: () => porDia,
    progresso: () => progresso,
    quando: () => quando,
    resumoRepeticao: () => resumoRepeticao,
    rotuloData: () => rotuloData,
    semana: () => semana,
    textoNota: () => textoNota,
    tituloDia: () => tituloDia,
    tituloMes: () => tituloMes,
    tituloSemana: () => tituloSemana
  });
  var import_regras = __toESM(require_regras(), 1);
  var PESO_PRIORIDADE = Object.fromEntries(import_regras.PRIORIDADES.map(([id], i) => [id, i]));
  var LISTAS_AUTOMATICAS = [
    ["hoje", "Para hoje"],
    ["programados", "Programados"],
    ["todos", "Todos"],
    ["sinalizados", "Sinalizados"],
    ["atrasados", "Atrasados"],
    ["atribuidos", "Atribuídos a mim"],
    ["concluidos", "Concluídos"]
  ];
  var ALERTAS = [
    ["", "Nenhum"],
    ["0", "Na hora"],
    ["5", "5 minutos antes"],
    ["15", "15 minutos antes"],
    ["30", "30 minutos antes"],
    ["60", "1 hora antes"],
    ["120", "2 horas antes"],
    ["1440", "1 dia antes"],
    ["2880", "2 dias antes"],
    ["10080", "1 semana antes"]
  ];
  var HORA_ALERTA_DIA_TODO = "09:00";
  var RAIOS = [
    ["100", "100 m"],
    ["200", "200 m"],
    ["500", "500 m"],
    ["1000", "1 km"],
    ["2000", "2 km"],
    ["5000", "5 km"]
  ];
  var DIAS_CURTOS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  var DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  var MESES = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro"
  ];
  var doisDigitos = (n) => String(n).padStart(2, "0");
  var horaAgora = (d) => doisDigitos(d.getHours()) + ":" + doisDigitos(d.getMinutes());
  var paraData = (iso) => {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
  };
  var minutos = (h) => h ? +h.slice(0, 2) * 60 + +h.slice(3, 5) : 0;
  var paraHora = (m) => doisDigitos(Math.floor(m / 60)) + ":" + doisDigitos(m % 60);
  var diasEntre = (a, b) => Math.round((paraData(b).getTime() - paraData(a).getTime()) / 864e5);
  function atrasado(item, agora) {
    if (item.concluida || !item.data) return false;
    const hoje = (0, import_regras.isoData)(agora);
    if (item.data < hoje) return true;
    return item.data === hoje && Boolean(item.hora) && (item.hora ?? "") < horaAgora(agora);
  }
  function naLista(item, chave, agora, usuarioId = "") {
    const hoje = (0, import_regras.isoData)(agora);
    switch (chave) {
      case "hoje":
        return !item.concluida && Boolean(item.data) && (item.data ?? "") <= hoje;
      case "programados":
        return !item.concluida && Boolean(item.data);
      case "todos":
        return !item.concluida;
      case "sinalizados":
        return !item.concluida && Boolean(item.sinalizado);
      case "atrasados":
        return atrasado(item, agora);
      case "atribuidos":
        return !item.concluida && Boolean(usuarioId) && (0, import_regras.responsaveis)(item).includes(usuarioId);
      case "concluidos":
        return Boolean(item.concluida);
      default:
        return false;
    }
  }
  function combinaBusca(item, termo) {
    const t = (0, import_regras.dobrar)(termo).trim();
    if (!t) return true;
    const texto = [item.titulo, item.notas, item.local, ...item.etiquetas || [], ...(item.subtarefas || []).map((s) => s.titulo)].map(import_regras.dobrar).join(" ");
    return t.split(/\s+/).every((parte) => texto.includes(parte.replace(/^#/, "")));
  }
  var porData = (a, b) => {
    if (Boolean(a.data) !== Boolean(b.data)) return a.data ? -1 : 1;
    if (a.data !== b.data) return (a.data ?? "") < (b.data ?? "") ? -1 : 1;
    if ((a.hora || "") !== (b.hora || "")) return (a.hora || "") < (b.hora || "") ? -1 : 1;
    return 0;
  };
  var porPrioridade = (a, b) => (PESO_PRIORIDADE[b.prioridade ?? ""] ?? 2) - (PESO_PRIORIDADE[a.prioridade ?? ""] ?? 2);
  var porCriacao = (a, b) => String(a.criadoEm || "").localeCompare(String(b.criadoEm || ""));
  var porManual = (a, b) => (a.ordem ?? Infinity) - (b.ordem ?? Infinity) || porCriacao(a, b);
  var porTitulo = (a, b) => String(a.titulo).localeCompare(String(b.titulo), "pt-BR", { sensitivity: "base" });
  function comparador(ordenacao = "data") {
    const tabela = {
      manual: [porManual],
      data: [porData, porPrioridade, porCriacao],
      criacao: [porCriacao],
      prioridade: [porPrioridade, porData, porCriacao],
      titulo: [porTitulo, porCriacao]
    };
    const base = tabela[ordenacao] || [porData, porPrioridade, porCriacao];
    return (a, b) => {
      if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
      if (a.concluida && b.concluida) return String(b.concluidaEm || "").localeCompare(String(a.concluidaEm || ""));
      for (const f of base) {
        const r = f(a, b);
        if (r) return r;
      }
      return 0;
    };
  }
  var comparar = comparador("data");
  function filtrar(itens, v = {}, agora = /* @__PURE__ */ new Date()) {
    const { automatica = "", listaId = "", busca = "", mostrarConcluidos = false, ordenacao = "data", usuarioId = "" } = v;
    const naVisao = (i) => {
      if (listaId) return i.listaId === listaId && (mostrarConcluidos || !i.concluida);
      if (automatica === "concluidos") return Boolean(i.concluida);
      return naLista(i, automatica || "todos", agora, usuarioId) || mostrarConcluidos && Boolean(i.concluida) && automatica === "todos";
    };
    return itens.filter((i) => naVisao(i) && combinaBusca(i, busca)).sort(comparador(listaId ? ordenacao : "data"));
  }
  function contagens(itens, agora = /* @__PURE__ */ new Date(), usuarioId = "") {
    return Object.fromEntries(LISTAS_AUTOMATICAS.map(([chave]) => [chave, itens.filter((i) => naLista(i, chave, agora, usuarioId)).length]));
  }
  function progresso(item) {
    const subs = item.subtarefas || [];
    return { feitas: subs.filter((s) => s.concluida).length, total: subs.length };
  }
  function agrupar(itens, chave, agora = /* @__PURE__ */ new Date()) {
    const hoje = (0, import_regras.isoData)(agora);
    const grupos = /* @__PURE__ */ new Map();
    const por = (t, i) => {
      const g = grupos.get(t);
      if (g) g.push(i);
      else grupos.set(t, [i]);
    };
    if (chave === "hoje") {
      for (const i of itens) {
        if ((i.data ?? "") < hoje) por("Atrasados", i);
        else if (!i.hora) por("Dia todo", i);
        else {
          const m = minutos(i.hora);
          por(m < 720 ? "Manhã" : m < 1080 ? "Tarde" : "Noite", i);
        }
      }
      return ["Atrasados", "Dia todo", "Manhã", "Tarde", "Noite"].filter((t) => grupos.has(t)).map((t) => ({ titulo: t, itens: grupos.get(t) ?? [] }));
    }
    if (chave === "programados") {
      const ordem = [];
      for (const i of itens) {
        const data = i.data ?? "";
        const dif = diasEntre(hoje, data);
        let t;
        if (dif < 0) t = "Atrasados";
        else if (dif === 0) t = "Hoje";
        else if (dif === 1) t = "Amanhã";
        else if (dif < 7) t = rotuloData(data, agora);
        else if (data.slice(0, 7) === hoje.slice(0, 7)) t = "Restante de " + MESES[+hoje.slice(5, 7) - 1];
        else t = tituloMes(data);
        if (!grupos.has(t)) ordem.push(t);
        por(t, i);
      }
      return ordem.map((t) => ({ titulo: t, itens: grupos.get(t) ?? [] }));
    }
    return [{ titulo: "", itens }];
  }
  function ocorrencias(item, ini, fim, limite = 500) {
    if (!item.data) return [];
    const saida = [];
    let atual = { data: item.data, hora: item.hora ?? "" };
    const copia = (0, import_regras.temRepeticao)(item) ? { ...item, repeticao: { ...item.repeticao } } : null;
    for (let n = 0; atual && atual.data <= fim && n < limite; n++) {
      if (atual.data >= ini) saida.push({ data: atual.data, hora: atual.hora, original: n === 0 });
      if (!copia || item.concluida) break;
      if (copia.repeticao.tipo === "hora") break;
      const p = (0, import_regras.proxima)(copia, atual);
      copia.repeticao.feitas = (copia.repeticao.feitas || 0) + 1;
      atual = p ? { data: p.data, hora: p.hora ?? "" } : null;
    }
    return saida;
  }
  function resumoRepeticao(r) {
    if (!r || !r.tipo || r.tipo === "nunca") return "";
    let t = (import_regras.REPETICOES.find(([k]) => k === r.tipo) || ["", ""])[1];
    if (r.tipo === "personalizada") {
      const n = Math.max(1, +(r.intervalo ?? 1) || 1);
      const tabela = {
        dia: ["dia", "dias"],
        semana: ["semana", "semanas"],
        mes: ["mês", "meses"],
        ano: ["ano", "anos"]
      };
      const nomes = tabela[r.unidade || "semana"] ?? ["semana", "semanas"];
      t = n === 1 ? "Todo " + (r.unidade === "semana" || !r.unidade ? "semana" : nomes[0]) : "A cada " + n + " " + nomes[1];
      if (t === "Todo semana") t = "Toda semana";
      if ((r.unidade || "semana") === "semana" && r.diasSemana && r.diasSemana.length)
        t += ": " + r.diasSemana.slice().sort().map((d) => (DIAS_CURTOS[d] ?? "").toLowerCase()).join(", ");
    }
    const f = r.fim || {};
    if (f.tipo === "data" && f.data) t += ", até " + dataCurta(f.data);
    if (f.tipo === "vezes" && f.vezes) t += ", " + f.vezes + " vez(es)";
    return t;
  }
  function momentoAlerta(item) {
    if (item.concluida || !item.data) return null;
    if (item.adiadoPara) return new Date(item.adiadoPara);
    if (item.alerta === null || item.alerta === void 0 || item.alerta === "") return null;
    const [a, m, d] = item.data.split("-").map(Number);
    const h = item.hora || HORA_ALERTA_DIA_TODO;
    return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1, +h.slice(0, 2), +h.slice(3, 5) - Number(item.alerta));
  }
  function distancia(a, b) {
    const r = 6371e3;
    const rad = (g) => g * Math.PI / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * r * Math.asin(Math.sqrt(h));
  }
  function cruzouLugar(item, posicao, antes) {
    const loc = item.localizacao;
    if (item.concluida || !(0, import_regras.temPonto)(loc) || !loc.aviso) return { dentro: antes, disparar: false };
    const dentro = distancia(loc, posicao) <= (Number(loc.raio) || 200);
    const disparar = antes !== void 0 && antes !== dentro && (loc.aviso === "entrar" ? dentro : !dentro);
    return { dentro, disparar };
  }
  var NIVEIS = ["Muito abaixo do esperado", "Abaixo do esperado", "Como esperado", "Acima do esperado", "Muito acima do esperado"];
  function textoNota(tipo, v) {
    if (tipo === "estrelas") return "★".repeat(v) + "☆".repeat(5 - v) + " (" + v + "/5)";
    if (tipo === "niveis") return NIVEIS[v - 1] || "";
    if (tipo === "nps") return v + "/10";
    if (tipo === "feito") return v ? "Feito" : "Não feito";
    return "";
  }
  var DIAS_FALADOS = [
    ["domingo", 0],
    ["segunda", 1],
    ["terca", 2],
    ["quarta", 3],
    ["quinta", 4],
    ["sexta", 5],
    ["sabado", 6]
  ];
  function interpretar(texto, agora = /* @__PURE__ */ new Date()) {
    let t = " " + String(texto || "") + " ";
    const hoje = (0, import_regras.isoData)(agora);
    const saida = { titulo: "", data: "", hora: "", etiquetas: [], prioridade: "" };
    const tirar = (re, f) => {
      t = t.replace(re, (...m) => {
        f(m.filter((x) => typeof x === "string" || x === void 0).map((x) => x ?? ""));
        return " ";
      });
    };
    tirar(/\s#([\p{L}\p{N}_-]+)/gu, (m) => saida.etiquetas.push(m[1] ?? ""));
    tirar(/\s(!{1,3})(?=\s)/g, (m) => {
      saida.prioridade = (m[1] ?? "").length > 1 ? "muito-alta" : "alta";
    });
    tirar(/\s(?:(?:[àa]s?|ao)\s+)?(meio[- ]dia|meia[- ]noite)(?=\s)/giu, (m) => {
      saida.hora = /dia/i.test(m[1] ?? "") ? "12:00" : "00:00";
    });
    tirar(/\s(?:[àa]s?\s+)?([01]?\d|2[0-3])(?::|h)([0-5]\d)?(?:min)?(?=\s)/giu, (m) => {
      saida.hora = doisDigitos(+(m[1] ?? 0)) + ":" + (m[2] || "00");
    });
    tirar(/\s[àa]s?\s+([01]?\d|2[0-3])(?=\s)/giu, (m) => {
      saida.hora = doisDigitos(+(m[1] ?? 0)) + ":00";
    });
    tirar(/\s(?:de|pela|à|a)\s+(manh[ãa]|tarde|noite)(?=\s)/giu, (m) => {
      const tabela = { manha: "09:00", tarde: "15:00", noite: "19:00" };
      if (!saida.hora) saida.hora = tabela[(0, import_regras.dobrar)(m[1])] ?? "";
    });
    tirar(/\s(?:depois\s+de\s+amanh[ãa])(?=\s)/giu, () => {
      saida.data = (0, import_regras.somarDias)(hoje, 2);
    });
    tirar(/\s(?:amanh[ãa])(?=\s)/giu, () => {
      saida.data = (0, import_regras.somarDias)(hoje, 1);
    });
    tirar(/\s(?:hoje)(?=\s)/giu, () => {
      saida.data = hoje;
    });
    tirar(/\s(?:semana\s+que\s+vem|pr[óo]xima\s+semana)(?=\s)/giu, () => {
      saida.data = (0, import_regras.somarDias)(hoje, 7);
    });
    tirar(/\s(?:m[êe]s\s+que\s+vem|pr[óo]ximo\s+m[êe]s)(?=\s)/giu, () => {
      saida.data = (0, import_regras.somarMeses)(hoje, 1);
    });
    tirar(/\s(?:(?:no|na|n[ao]\s+pr[óo]xim[ao])\s+)?(domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?(?=\s)/giu, (m) => {
      const alvo = (DIAS_FALADOS.find(([n]) => n === (0, import_regras.dobrar)(m[1])) ?? ["", 0])[1];
      let dif = (alvo - (0, import_regras.diaDaSemana)(hoje) + 7) % 7;
      if (dif === 0) dif = 7;
      saida.data = (0, import_regras.somarDias)(hoje, dif);
    });
    tirar(/\s(?:(?:no\s+)?dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/gu, (m) => {
      const ano = m[3] ? m[3].length === 2 ? 2e3 + +m[3] : +m[3] : +hoje.slice(0, 4);
      let iso = ano + "-" + doisDigitos(+(m[2] ?? 0)) + "-" + doisDigitos(+(m[1] ?? 0));
      if (!m[3] && (0, import_regras.dataValida)(iso) && iso < hoje) iso = ano + 1 + iso.slice(4);
      if ((0, import_regras.dataValida)(iso)) saida.data = iso;
    });
    tirar(/\s(?:no\s+)?dia\s+(\d{1,2})(?=\s)/giu, (m) => {
      const d = +(m[1] ?? 0);
      let iso = hoje.slice(0, 8) + doisDigitos(d);
      if (!(0, import_regras.dataValida)(iso) || iso < hoje) iso = (0, import_regras.somarMeses)(hoje.slice(0, 8) + "01", 1).slice(0, 8) + doisDigitos(d);
      if ((0, import_regras.dataValida)(iso)) saida.data = iso;
    });
    if (saida.hora && !saida.data) saida.data = saida.hora > horaAgora(agora) ? hoje : (0, import_regras.somarDias)(hoje, 1);
    saida.titulo = t.replace(/\s+/g, " ").replace(/\s+(?:de|às|as|à|a|no|na|para|em|,)$/i, "").trim();
    if (!saida.titulo) saida.titulo = String(texto || "").trim();
    return saida;
  }
  var semana = (iso) => {
    const ini = (0, import_regras.inicioDaSemana)(iso);
    return [0, 1, 2, 3, 4, 5, 6].map((n) => (0, import_regras.somarDias)(ini, n));
  };
  function gradeDoMes(iso) {
    const primeiro = iso.slice(0, 8) + "01";
    const ini = (0, import_regras.inicioDaSemana)(primeiro);
    return Array.from({ length: 42 }, (_, n) => (0, import_regras.somarDias)(ini, n));
  }
  function porDia(itens, ini, fim) {
    const mapa = /* @__PURE__ */ new Map();
    for (const item of itens) {
      for (const o of ocorrencias(item, ini, fim)) {
        const lista = mapa.get(o.data) ?? [];
        if (!mapa.has(o.data)) mapa.set(o.data, lista);
        const dur = item.hora && item.horaFim ? minutos(item.horaFim) - minutos(item.hora) : 0;
        lista.push({
          item,
          data: o.data,
          hora: o.hora,
          horaFim: o.hora && dur ? paraHora(Math.min(1439, minutos(o.hora) + dur)) : "",
          original: o.original
        });
      }
    }
    mapa.forEach(
      (l) => l.sort(
        (a, b) => Number(Boolean(a.item.concluida)) - Number(Boolean(b.item.concluida)) || ((a.hora || "") < (b.hora || "") ? -1 : (a.hora || "") > (b.hora || "") ? 1 : porPrioridade(a.item, b.item))
      )
    );
    return mapa;
  }
  var doDia = (itens, iso) => (porDia(itens, iso, iso).get(iso) || []).map((o) => o.item);
  function blocosDoDia(ocorrenciasDoDia) {
    const blocos = ocorrenciasDoDia.filter((o) => o.hora).map((o) => {
      const ini = minutos(o.hora);
      return { ...o, ini, fim: Math.max(ini + 30, o.horaFim ? minutos(o.horaFim) : ini + 30), coluna: 0, colunas: 1 };
    }).sort((a, b) => a.ini - b.ini || b.fim - a.fim);
    let grupo = [];
    let fimGrupo = -1;
    const fechar = () => {
      const n = Math.max(1, ...grupo.map((b) => b.coluna + 1));
      for (const b of grupo) b.colunas = n;
      grupo = [];
    };
    for (const b of blocos) {
      if (b.ini >= fimGrupo && grupo.length) fechar();
      const usadas = grupo.filter((g) => g.fim > b.ini).map((g) => g.coluna);
      let c = 0;
      while (usadas.includes(c)) c++;
      b.coluna = c;
      grupo.push(b);
      fimGrupo = Math.max(fimGrupo, b.fim);
    }
    if (grupo.length) fechar();
    return blocos;
  }
  var dataCurta = (iso) => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4) : "";
  function rotuloData(iso, agora = /* @__PURE__ */ new Date()) {
    if (!iso) return "";
    const hoje = (0, import_regras.isoData)(agora);
    if (iso === hoje) return "Hoje";
    if (iso === (0, import_regras.somarDias)(hoje, 1)) return "Amanhã";
    if (iso === (0, import_regras.somarDias)(hoje, -1)) return "Ontem";
    if (iso > hoje && iso <= (0, import_regras.somarDias)(hoje, 6)) {
      const n = DIAS_LONGOS[(0, import_regras.diaDaSemana)(iso)] ?? "";
      return (n[0] ?? "").toUpperCase() + n.slice(1);
    }
    return dataCurta(iso);
  }
  var quando = (item, agora) => item.data ? rotuloData(item.data, agora) + (item.hora ? " · " + item.hora + (item.horaFim ? "–" + item.horaFim : "") : "") : "";
  var nomeMes = (iso) => MESES[+iso.slice(5, 7) - 1] ?? "";
  var tituloMes = (iso) => {
    const m = nomeMes(iso);
    return (m[0] ?? "").toUpperCase() + m.slice(1) + " de " + iso.slice(0, 4);
  };
  function tituloDia(iso) {
    const d = DIAS_LONGOS[(0, import_regras.diaDaSemana)(iso)] ?? "";
    return (d[0] ?? "").toUpperCase() + d.slice(1) + ", " + +iso.slice(8, 10) + " de " + nomeMes(iso);
  }
  function tituloSemana(iso) {
    const s = semana(iso);
    const a = s[0] ?? iso;
    const b = s[6] ?? iso;
    if (a.slice(0, 7) === b.slice(0, 7)) return +a.slice(8, 10) + " a " + +b.slice(8, 10) + " de " + nomeMes(b);
    return +a.slice(8, 10) + " de " + nomeMes(a) + " a " + +b.slice(8, 10) + " de " + nomeMes(b);
  }
  return __toCommonJS(exibicao_exports);
})();
  // A regra única (mesmo objeto de função do servidor) e, por cima, as regras de exibição.
  const api = { ...R };
  for (const [k, v] of Object.entries(exibicao)) if (k !== 'default') api[k] = v;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CicluzAgendaDominio = api;
})(typeof window !== 'undefined' ? window : globalThis);
