/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/produto/regras.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-produto.mjs
 * Regras puras do cadastro de produtos (descrição, como se compra, preço, promoções, duplicidade, estoque, balança).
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

  // servidor/shared/src/produto/regras.ts
  var regras_exports = {};
  __export(regras_exports, {
    DIAS_PROMO: () => DIAS_PROMO,
    ORDENACOES: () => ORDENACOES,
    SEMELHANCA_MINIMA: () => SEMELHANCA_MINIMA,
    TECLA_BALANCA_FIXA: () => TECLA_BALANCA_FIXA,
    TIPOS_REPETICAO: () => TIPOS_REPETICAO,
    arredondar: () => arredondar,
    arredondarPrecoParaCima: () => arredondarPrecoParaCima,
    calcularPrecoVenda: () => calcularPrecoVenda,
    calcularPrecoVendaComPromocao: () => calcularPrecoVendaComPromocao,
    checarDuplicidade: () => checarDuplicidade,
    compromissosDaPromocao: () => compromissosDaPromocao,
    csvPrecosPorCanal: () => csvPrecosPorCanal,
    fraseInativacao: () => fraseInativacao,
    indicadoresDoCanal: () => indicadoresDoCanal,
    montarComoSeCompra: () => montarComoSeCompra,
    montarDescricao: () => montarDescricao,
    montarNomeFinal: () => montarNomeFinal,
    montarValidacaoQtd: () => montarValidacaoQtd,
    normalizarTextosProduto: () => normalizarTextosProduto,
    ordenarProdutos: () => ordenarProdutos,
    pendenciasDeCompra: () => pendenciasDeCompra,
    precoNoCanal: () => precoNoCanal,
    promocaoDentroDaValidade: () => promocaoDentroDaValidade,
    promocaoOcorreNoDia: () => promocaoOcorreNoDia,
    promocoesSeSobrepoem: () => promocoesSeSobrepoem,
    resumoRepeticaoPromocao: () => resumoRepeticaoPromocao,
    semelhanca: () => semelhanca,
    topoDoRanking: () => topoDoRanking,
    validarBalanca: () => validarBalanca,
    validarEstoquePorEmbalagem: () => validarEstoquePorEmbalagem,
    validarPrecosCanal: () => validarPrecosCanal,
    validarPromocoesDoProduto: () => validarPromocoesDoProduto
  });
  var arredondar = (valor, casas = 2) => {
    const f = 10 ** casas;
    return Math.round((Number(valor) || 0) * f) / f;
  };
  var maiusculo = (t) => String(t ?? "").trim().toUpperCase();
  function montarDescricao(nome, quantidade, medida) {
    const n = Number.parseFloat(String(quantidade ?? "").replace(",", ".")) || 0;
    const q = n > 0 ? n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }) : "";
    return [maiusculo(nome), q, maiusculo(medida)].filter(Boolean).join(" ");
  }
  function montarNomeFinal(nome, marca, quantidade, medida) {
    const n = Number.parseFloat(String(quantidade ?? "").replace(",", ".")) || 0;
    const q = n > 0 ? n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }) + " " + maiusculo(medida) : "";
    const nm = maiusculo(nome);
    const m = maiusculo(marca);
    return [nm, m && !nm.split(" ").includes(m) ? m : "", q.trim()].filter(Boolean).join(" ");
  }
  function montarValidacaoQtd(descricao, precisao, qtd, unidade) {
    const desc = String(descricao ?? "");
    if (!desc) return "";
    return "DENTRO DA EMB (" + desc + ") TEM " + maiusculo(precisao) + " " + String(qtd ?? "") + " " + maiusculo(unidade);
  }
  var ROTULO_DA_EMBALAGEM = {
    SACO: "Saco",
    PCT: "Pacote",
    CX: "Caixa",
    UN: "Unidade",
    FD: "Fardo",
    POTE: "Pote",
    BAND: "Bandeja",
    EMB: "Embalagem",
    MIL: "Milheiro",
    KG: "Kg",
    LT: "Litro"
  };
  function montarComoSeCompra({ embalagem, cDe, quantidadeCaixa, medidaCompra, descricao, aproximado }) {
    const sigla = maiusculo(embalagem);
    if (!sigla) return "";
    const rotulo = (ROTULO_DA_EMBALAGEM[sigla] ?? sigla).toUpperCase();
    const preposicao = cDe === "C/" ? "COM" : "DE";
    const medida = maiusculo(medidaCompra);
    const desc = String(descricao ?? "").trim();
    const quantidadeTexto = [aproximado ? "APROXIMADAMENTE" : "", String(quantidadeCaixa ?? "") + medida].filter(Boolean).join(" ");
    return [desc, "-", rotulo, preposicao, desc, quantidadeTexto].filter(Boolean).join(" ");
  }
  var CAMPOS_DESCRITIVOS = ["descricao", "nomeCatalogo", "marca", "setorEstoque", "setorVenda1", "setorVenda2", "localVenda1", "localVenda2"];
  function normalizarTextosProduto(p) {
    const r = { ...p };
    for (const c of CAMPOS_DESCRITIVOS) {
      const v = r[c];
      if (typeof v === "string") r[c] = v.toLocaleUpperCase("pt-BR");
    }
    const t = r["transformacao"];
    if (t && typeof t.produtoReceituario === "string" && t.produtoReceituario) r["transformacao"] = { ...t, produtoReceituario: t.produtoReceituario.toLocaleUpperCase("pt-BR") };
    const f = r["fiscal"];
    if (f && typeof f.categoriaFiscal === "string" && f.categoriaFiscal) r["fiscal"] = { ...f, categoriaFiscal: f.categoriaFiscal.toLocaleUpperCase("pt-BR") };
    return r;
  }
  function semelhanca(a, b) {
    const norm = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
    const x = norm(a);
    const y = norm(b);
    if (!x || !y) return 0;
    if (x === y) return 100;
    const bigramas = (s) => {
      const m = /* @__PURE__ */ new Map();
      for (let i = 0; i < s.length - 1; i++) {
        const p = s.slice(i, i + 2);
        m.set(p, (m.get(p) || 0) + 1);
      }
      return m;
    };
    const ba = bigramas(x);
    const bb = bigramas(y);
    if (!ba.size || !bb.size) return 0;
    let comuns = 0;
    for (const [p, n] of ba) comuns += Math.min(n, bb.get(p) || 0);
    const total = [...ba.values()].reduce((s, n) => s + n, 0) + [...bb.values()].reduce((s, n) => s + n, 0);
    return Math.round(2 * comuns * 100 / total);
  }
  var SEMELHANCA_MINIMA = 55;
  var MAX_SUGESTOES = 5;
  function checarDuplicidade(novo, produtos, ignorarId) {
    const outros = produtos.filter((p) => p.id !== ignorarId);
    const nome = String(novo.nomeCatalogo || novo.descricao || "").trim();
    const ean = String(novo.codigoBarras || "").trim();
    const porBarras = ean ? outros.find((p) => String(p.codigoBarras || "") === ean) : null;
    const chave = nome.toLocaleUpperCase("pt-BR");
    const porNome = nome ? outros.find((p) => String(p.nomeCatalogo || p.descricao || "").trim().toLocaleUpperCase("pt-BR") === chave) : null;
    const parecidos = nome ? outros.filter((p) => p !== porNome).map((p) => ({ produto: p, semelhanca: semelhanca(nome, p.nomeCatalogo || p.descricao) })).filter((x) => x.semelhanca >= SEMELHANCA_MINIMA).sort((a, b) => b.semelhanca - a.semelhanca).slice(0, MAX_SUGESTOES) : [];
    const mensagens = [];
    if (porBarras) mensagens.push('Já existe o produto "' + String(porBarras.descricao) + '" nesta loja com este código de barras.');
    if (porNome) mensagens.push('Já existe o produto "' + String(porNome.descricao) + '" nesta loja.');
    return { porBarras, porNome, parecidos, bloqueia: Boolean(porBarras || porNome), mensagens };
  }
  function arredondarPrecoParaCima(valor, passoCentavos = 1) {
    const passo = Math.min(100, Math.max(1, Math.round(Number(passoCentavos) || 1)));
    const centavos = Math.round((Number(valor) || 0) * 1e6) / 1e4;
    if (!(centavos > 0)) return 0;
    return Math.ceil(centavos / passo - 1e-9) * passo / 100;
  }
  function calcularPrecoVenda({ auto, custo = 0, quantidadeCaixa = 1, margem, margemGrupo = 0, precoManual = 0, temProduto = true, passoCentavos = 1 }) {
    if (!auto) return arredondar(precoManual);
    if (!temProduto) return 0;
    const unit = (Number(custo) || 0) / (Number(quantidadeCaixa) || 1);
    const m = margem != null ? Number(margem) : Number(margemGrupo) || 0;
    return arredondarPrecoParaCima(unit * (1 + m), passoCentavos);
  }
  function indicadoresDoCanal({ custoUnitario, preco }) {
    const c = Number(custoUnitario);
    const p = Number(preco);
    return { cmv: c > 0 && p > 0 ? c / p : null, margem: c > 0 && p > 0 ? p / c - 1 : null };
  }
  var precoNoCanal = (produto, canalId) => {
    const v = produto && produto.precosCanal ? Number(produto.precosCanal[canalId]) : NaN;
    return v > 0 ? v : Number(produto && produto.precoVenda) || 0;
  };
  function csvPrecosPorCanal(produtos, canais) {
    const n = (v) => v == null || v === "" || !Number.isFinite(Number(v)) ? "" : Number(v).toFixed(2).replace(".", ",");
    const t = (v) => {
      let s = String(v == null ? "" : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const cab = ["Código interno", "Código de barras", "Descrição", "Custo unitário", "V. Venda", ...canais.map((c) => "Preço " + c.nome)];
    const linhas = (produtos || []).map((p) => {
      const custoUn = p.custo == null || p.custo === "" ? null : (Number(p.custo) || 0) / (Number(p.qtdEmbalagem) || 1);
      return [
        t(p.codigoInterno),
        t(p.codigoBarras),
        t(p.descricao || p.nomeCatalogo),
        n(custoUn),
        n(p.precoVenda),
        ...canais.map((c) => {
          const v = precoNoCanal(p, c.id);
          return n(v > 0 ? v : null);
        })
      ].join(";");
    });
    return "\uFEFF" + [cab.map(t).join(";"), ...linhas].join("\r\n") + "\r\n";
  }
  function validarPrecosCanal(precos) {
    for (const [k, v] of Object.entries(precos || {})) if (v != null && !(Number(v) > 0)) return "O preço do canal precisa ser maior que zero (ou deixe em branco para usar o V. Venda): " + k + ".";
    return "";
  }
  var DIAS_PROMO = [["seg", "Seg"], ["ter", "Ter"], ["qua", "Qua"], ["qui", "Qui"], ["sex", "Sex"], ["sab", "Sáb"], ["dom", "Dom"]];
  var minutos = (hhmm) => {
    if (!hhmm) return null;
    const [h, m] = String(hhmm).split(":");
    const t = (parseInt(h || "", 10) || 0) * 60 + (parseInt(m || "", 10) || 0);
    return Number.isFinite(t) ? t : null;
  };
  var TODOS_OS_DIAS = [true, true, true, true, true, true, true];
  var diasDe = (p) => p.dias && p.dias.length === 7 ? p.dias : TODOS_OS_DIAS;
  var janelaDe = (p) => ({ inicio: minutos(p.horaInicio) ?? 0, fim: minutos(p.horaFim) ?? 24 * 60 - 1 });
  function promocaoDentroDaValidade(validaAte, agora) {
    if (!validaAte) return true;
    const hoje = agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0") + "-" + String(agora.getDate()).padStart(2, "0");
    return validaAte >= hoje;
  }
  var TIPOS_REPETICAO = ["nunca", "diaria", "semanal", "mensal", "anual"];
  var dataLocal = (iso) => {
    const [a, m, d] = String(iso || "").split("-").map(Number);
    return a && m && d ? new Date(a, m - 1, d) : null;
  };
  var diaCorrido = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
  var intervaloDe = (r) => Math.max(1, Math.trunc(Number(r && r.intervalo) || 1));
  function promocaoOcorreNoDia(promo, dia) {
    if (!promocaoDentroDaValidade(promo.validaAte, dia)) return false;
    const ini = dataLocal(promo.dataInicio);
    if (ini && diaCorrido(dia) < diaCorrido(ini)) return false;
    const diaSemana = (dia.getDay() + 6) % 7;
    const r = promo.repeticao;
    if (!r) return !(promo.dias && promo.dias[diaSemana] !== true);
    const n = intervaloDe(r);
    if (r.tipo === "nunca") return Boolean(ini) && diaCorrido(dia) === diaCorrido(ini);
    if (r.tipo === "diaria") return n === 1 || Boolean(ini) && (diaCorrido(dia) - diaCorrido(ini)) % n === 0;
    if (r.tipo === "semanal") {
      if (diasDe(promo)[diaSemana] !== true) return false;
      if (n === 1) return true;
      if (!ini) return false;
      const domingo = (d) => diaCorrido(d) - d.getDay();
      return (domingo(dia) - domingo(ini)) / 7 % n === 0;
    }
    if (r.tipo === "mensal") {
      const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? r.diasMes : ini ? [ini.getDate()] : [];
      if (!diasMes.includes(dia.getDate())) return false;
      if (n === 1) return true;
      if (!ini) return false;
      return ((dia.getFullYear() - ini.getFullYear()) * 12 + dia.getMonth() - ini.getMonth()) % n === 0;
    }
    if (r.tipo === "anual") {
      if (!ini) return false;
      const meses = Array.isArray(r.meses) && r.meses.length ? r.meses : [ini.getMonth() + 1];
      if (!meses.includes(dia.getMonth() + 1) || dia.getDate() !== ini.getDate()) return false;
      return (dia.getFullYear() - ini.getFullYear()) % n === 0;
    }
    return false;
  }
  var NOMES_DIAS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
  var NOMES_MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  var dataCurta = (iso) => {
    const d = dataLocal(iso);
    return d ? String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getFullYear()).slice(2) : "";
  };
  function resumoRepeticaoPromocao(promo) {
    const r = promo.repeticao || { tipo: "semanal", intervalo: 1 };
    const n = intervaloDe(r);
    const ini = dataLocal(promo.dataInicio);
    const desde = promo.dataInicio && r.tipo !== "nunca" ? (n > 1 ? ", contando de " : ", a partir de ") + dataCurta(promo.dataInicio) : "";
    const ate = promo.validaAte ? ", até " + dataCurta(promo.validaAte) : "";
    let base;
    if (r.tipo === "nunca") base = ini ? "Vale só no dia " + dataCurta(promo.dataInicio) : "Vale em um dia só: informe a data de início";
    else if (r.tipo === "diaria") base = n === 1 ? "Vale todos os dias" : "Vale a cada " + n + " dias";
    else if (r.tipo === "semanal") {
      const marcados = [6, 0, 1, 2, 3, 4, 5].filter((i) => diasDe(promo)[i]).map((i) => NOMES_DIAS[i]);
      base = (n === 1 ? "Vale toda semana" : "Vale a cada " + n + " semanas") + (marcados.length === 7 ? ", todos os dias" : marcados.length ? ": " + marcados.join(", ") : ": nenhum dia marcado");
    } else if (r.tipo === "mensal") {
      const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? [...r.diasMes].sort((a, b) => a - b) : ini ? [ini.getDate()] : [];
      base = (n === 1 ? "Vale todo mês" : "Vale a cada " + n + " meses") + (diasMes.length ? (diasMes.length === 1 ? ", no dia " : ", nos dias ") + diasMes.join(", ") : ": nenhum dia marcado");
    } else if (r.tipo === "anual") {
      const meses = Array.isArray(r.meses) && r.meses.length ? [...r.meses].sort((a, b) => a - b) : ini ? [ini.getMonth() + 1] : [];
      base = (n === 1 ? "Vale todo ano" : "Vale a cada " + n + " anos") + (ini ? ", no dia " + ini.getDate() + " de " + meses.map((m) => NOMES_MESES[m - 1]).join(", ") : ": informe a data de início");
    } else base = "Repetição não reconhecida";
    return base + desde + ate + ".";
  }
  function compromissosDaPromocao(promo, hoje = /* @__PURE__ */ new Date()) {
    const ini = dataLocal(promo.dataInicio);
    if (!promo.agendada || !ini) return [];
    const r = promo.repeticao || { tipo: "semanal", intervalo: 1 };
    const n = intervaloDe(r);
    const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const hora = promo.horaInicio || "";
    const horaFim = hora && promo.horaFim && promo.horaFim > hora ? promo.horaFim : "";
    const fim = promo.validaAte ? { tipo: "data", data: promo.validaAte, vezes: 0 } : { tipo: "nunca", data: "", vezes: 0 };
    const de = diaCorrido(hoje) > diaCorrido(ini) ? new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) : ini;
    const primeira = (filtro) => {
      const d = new Date(de);
      for (let i = 0; i < 1500; i++) {
        if (promocaoOcorreNoDia(promo, d) && (!filtro || filtro(d))) return iso(d);
        d.setDate(d.getDate() + 1);
      }
      return "";
    };
    const um = (data, repeticao) => data ? [{ data, hora, horaFim, repeticao: { ...repeticao, fim } }] : [];
    const pers = (unidade, extra = {}) => ({ tipo: "personalizada", unidade, intervalo: n, ...extra });
    if (r.tipo === "nunca") return [{ data: promo.dataInicio || "", hora, horaFim, repeticao: null }];
    if (r.tipo === "diaria") return um(primeira(), n === 1 ? { tipo: "dia" } : pers("dia"));
    if (r.tipo === "semanal") {
      const dias = diasDe(promo);
      const so = (lista) => dias.every((m, i) => Boolean(m) === lista.includes(i));
      const diasSemana = [0, 1, 2, 3, 4, 5, 6].filter((i) => dias[i]).map((i) => (i + 1) % 7).sort((a, b) => a - b);
      return um(primeira(), n === 1 && so([0, 1, 2, 3, 4]) ? { tipo: "dias-uteis" } : n === 1 && so([5, 6]) ? { tipo: "fins-de-semana" } : pers("semana", { diasSemana }));
    }
    if (r.tipo === "mensal") {
      const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? [...r.diasMes].sort((a, b) => a - b) : [ini.getDate()];
      const repete = n === 1 ? { tipo: "mes" } : n === 3 ? { tipo: "trimestre" } : n === 6 ? { tipo: "semestre" } : pers("mes");
      return diasMes.flatMap((dm) => um(primeira((d) => d.getDate() === dm), repete));
    }
    if (r.tipo === "anual") {
      const meses = Array.isArray(r.meses) && r.meses.length ? [...r.meses].sort((a, b) => a - b) : [ini.getMonth() + 1];
      return meses.flatMap((m) => um(primeira((d) => d.getMonth() + 1 === m), n === 1 ? { tipo: "ano" } : pers("ano")));
    }
    return [];
  }
  function promocaoAtiva(promo, agora) {
    if (!promocaoOcorreNoDia(promo, agora)) return false;
    const agoraMin = agora.getHours() * 60 + agora.getMinutes();
    const ini = minutos(promo.horaInicio);
    const fim = minutos(promo.horaFim);
    if (ini == null && fim == null) return true;
    return agoraMin >= (ini ?? -Infinity) && agoraMin <= (fim ?? Infinity);
  }
  function precoDaPromocao(promo, precoVenda) {
    if (promo.tipo === "desconto" && promo.descontoFracao != null) return arredondar(precoVenda * (1 - Number(promo.descontoFracao)));
    if (promo.tipo === "valor" && promo.valor != null) return arredondar(Number(promo.valor));
    return null;
  }
  function calcularPrecoVendaComPromocao({ precoVenda, promocoes = [], agora = /* @__PURE__ */ new Date() }) {
    const pv = Number(precoVenda) || 0;
    const precos = promocoes.filter((p) => promocaoAtiva(p, agora)).map((p) => precoDaPromocao(p, pv)).filter((x) => x != null);
    return precos.length ? Math.min(...precos) : arredondar(pv);
  }
  function promocoesSeSobrepoem(a, b, agora = /* @__PURE__ */ new Date()) {
    const ja = janelaDe(a);
    const jb = janelaDe(b);
    const horarioCruza = ja.inicio <= jb.fim && jb.inicio <= ja.fim;
    if (!a.repeticao && !b.repeticao && !a.dataInicio && !b.dataInicio) {
      const da = diasDe(a);
      const db = diasDe(b);
      return da.some((m, i) => m && db[i]) && horarioCruza;
    }
    if (!horarioCruza) return false;
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    for (let i = 0; i < 732; i++) {
      if (promocaoOcorreNoDia(a, dia) && promocaoOcorreNoDia(b, dia)) return true;
      dia.setDate(dia.getDate() + 1);
    }
    return false;
  }
  function validarPromocoesDoProduto(promocoes) {
    const erros = [];
    promocoes.forEach((p, i) => {
      const pos = "Promoção " + (i + 1);
      if (p.tipo === "valor" && (p.valor == null || p.valor <= 0)) erros.push(pos + ": informe o valor promocional.");
      if (p.tipo === "desconto") {
        if (p.descontoFracao == null) erros.push(pos + ": informe o percentual de desconto.");
        else if (p.descontoFracao <= 0 || p.descontoFracao > 1) erros.push(pos + ": o desconto precisa ficar entre 0% e 100%.");
      }
      const ini = minutos(p.horaInicio);
      const fim = minutos(p.horaFim);
      if (ini != null && fim != null && fim < ini) erros.push(pos + ": o término é anterior ao início. Promoção que vira o dia precisa ser dividida em duas.");
      const r = p.repeticao;
      if ((!r || r.tipo === "semanal") && !diasDe(p).some(Boolean)) erros.push(pos + ": marque ao menos um dia da semana.");
      if (r) {
        const n = Number(r.intervalo == null ? 1 : r.intervalo);
        if (!TIPOS_REPETICAO.includes(r.tipo)) erros.push(pos + ": escolha a repetição.");
        else if (!Number.isInteger(n) || n < 1 || n > 99) erros.push(pos + ': "A cada" precisa ser um número inteiro de 1 a 99.');
        else if (r.tipo === "nunca" && !p.dataInicio) erros.push(pos + ": informe a data de início (sem repetição, a promoção vale só nesse dia).");
        else if (r.tipo === "anual" && !p.dataInicio) erros.push(pos + ": informe a data de início (ela define o dia do ano).");
        else if (r.tipo === "mensal" && !(Array.isArray(r.diasMes) && r.diasMes.length) && !p.dataInicio) erros.push(pos + ": marque ao menos um dia do mês.");
        else if (n > 1 && !p.dataInicio) erros.push(pos + ": informe a data de início, para contar o intervalo da repetição.");
      }
      if (p.dataInicio && p.validaAte && p.validaAte < p.dataInicio) erros.push(pos + ": o fim da repetição é anterior à data de início.");
    });
    for (let a = 0; a < promocoes.length; a++)
      for (let b = a + 1; b < promocoes.length; b++) {
        if (promocoesSeSobrepoem(promocoes[a], promocoes[b])) erros.push("Promoções " + (a + 1) + " e " + (b + 1) + " se sobrepõem no mesmo dia e horário.");
      }
    return erros;
  }
  function validarEstoquePorEmbalagem({ quantidadeCaixa, estoqueMin, estoqueMax }) {
    const erros = [];
    const q = quantidadeCaixa ?? null;
    const min = estoqueMin ?? null;
    const max = estoqueMax ?? null;
    const multiplo = (v, b) => Number.isInteger(+(v / b).toFixed(9));
    if (q != null && q > 0) {
      if (min != null && min > 0) {
        if (min < q) erros.push({ campo: "estoqueMin", mensagem: "Estoque mínimo não pode ser menor que a Qt. embalagem (" + q + "). Use " + q + " ou mais." });
        else if (!multiplo(min, q)) erros.push({ campo: "estoqueMin", mensagem: "Estoque mínimo deve ser múltiplo da Qt. embalagem (" + q + "). Ex.: " + q + ", " + q * 2 + ", " + q * 3 + "." });
      }
      if (max != null && max > 0 && !multiplo(max, q)) erros.push({ campo: "estoqueMax", mensagem: "Estoque máximo deve ser múltiplo da Qt. embalagem (" + q + "). Ex.: " + q * 2 + ", " + q * 3 + ", " + q * 4 + "." });
    }
    if (min != null && max != null && min > 0 && max > 0 && max <= min) erros.push({ campo: "estoqueMax", mensagem: "Estoque máximo deve ser maior que o mínimo (" + min + ")." });
    return erros;
  }
  var TECLA_BALANCA_FIXA = 0;
  function validarBalanca({ pesavel, validadeBalanca }) {
    if (pesavel !== true) return [];
    const d = validadeBalanca;
    if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 999) return ["Informe a validade da balança em dias (0 a 999)."];
    return [];
  }
  function pendenciasDeCompra(p, temFornecedorAprovado) {
    if (!p.liberadoCompra) return [];
    const faltas = [];
    if (!p.embalagem || !p.medidaCompra || !(Number(p.qtdEmbalagem) >= 1)) faltas.push("como se compra");
    if (p.estoqueMin == null || p.estoqueMin === "" || p.estoqueMax == null || p.estoqueMax === "") faltas.push("mínimo e máximo");
    if (!temFornecedorAprovado) faltas.push("fornecedor aprovado");
    return faltas;
  }
  var ORDENACOES = [
    ["recentes", "Mais recentes"],
    ["antigos", "Mais antigos"],
    ["az", "Nome (A–Z)"],
    ["za", "Nome (Z–A)"],
    ["codigo_asc", "Código (crescente)"],
    ["codigo_desc", "Código (decrescente)"],
    ["estoque", "Menor estoque"]
  ];
  function ordenarProdutos(lista, chave) {
    const nome = (p) => String(p.descricao || "");
    const cod = (p) => String(p.codigoInterno || "");
    const quando = (p) => String(p.criadoEm || "");
    const comparadores = {
      recentes: (a, b) => quando(b).localeCompare(quando(a)) || nome(a).localeCompare(nome(b), "pt-BR"),
      antigos: (a, b) => quando(a).localeCompare(quando(b)) || nome(a).localeCompare(nome(b), "pt-BR"),
      az: (a, b) => nome(a).localeCompare(nome(b), "pt-BR"),
      za: (a, b) => nome(b).localeCompare(nome(a), "pt-BR"),
      codigo_asc: (a, b) => cod(a).localeCompare(cod(b), "pt-BR", { numeric: true }),
      codigo_desc: (a, b) => cod(b).localeCompare(cod(a), "pt-BR", { numeric: true }),
      estoque: (a, b) => (Number(a.saldo) || 0) - (Number(b.saldo) || 0)
    };
    const cmp = comparadores[chave] || (() => 0);
    return lista.slice().sort(cmp);
  }
  function topoDoRanking(itens) {
    const positivos = itens.filter((i) => Number(i.valor) > 0).sort((a, b) => Number(b.valor) - Number(a.valor));
    if (!positivos.length) return /* @__PURE__ */ new Set();
    const k = Math.ceil(positivos.length * 0.2);
    const corte = Number(positivos[k - 1].valor);
    return new Set(positivos.filter((i) => Number(i.valor) >= corte).map((i) => i.id));
  }
  var fraseInativacao = (n) => "INATIVAR " + n + " PRODUTOS";
  return __toCommonJS(regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzProdutoRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
