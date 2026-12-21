/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/producao-dominio.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-producao.mjs
 * Produção: regras puras (situações, janela, plano da ficha, motor de ciclo, cronograma, estoque, reposição, relatório), escritas uma vez.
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

  // servidor/shared/src/producao/producao-dominio.ts
  var producao_dominio_exports = {};
  __export(producao_dominio_exports, {
    AVISO_MANUTENCAO_DIAS: () => AVISO_MANUTENCAO_DIAS2,
    CATEGORIAS: () => CATEGORIAS,
    CONFERENCIAS: () => CONFERENCIAS,
    ENERGIAS: () => ENERGIAS,
    MODELOS_LOCAL: () => MODELOS_LOCAL,
    PARTES: () => PARTES,
    REGRAS_VINCULO_PADRAO: () => REGRAS_VINCULO_PADRAO,
    SITUACOES_ORDEM: () => SITUACOES_ORDEM,
    SITUACOES_PEDIDO: () => SITUACOES_PEDIDO,
    TRATAMENTOS_VINCULO: () => TRATAMENTOS_VINCULO,
    UNIDADE_CONSUMO: () => UNIDADE_CONSUMO,
    VISOES: () => VISOES,
    aProduzir: () => aProduzir,
    agrupar: () => agrupar,
    arred: () => arred,
    capacidadeDoBem: () => capacidadeDoBem,
    comEstoqueDaRegra: () => comEstoqueDaRegra,
    converter: () => converter,
    cozinhaAtende: () => cozinhaAtende,
    cronograma: () => cronograma,
    emKg: () => emKg,
    fichaRegras: () => fichaRegras,
    formatoDaRegra: () => formatoDaRegra,
    fornada: () => fornada,
    horaDosMinutos: () => horaDosMinutos,
    ingredientesPara: () => ingredientesPara,
    janelaSugerida: () => janelaSugerida,
    lotes: () => lotes,
    minutos: () => minutos,
    minutosDaHora: () => minutosDaHora,
    modeloDaUnidade: () => modeloDaUnidade,
    motivoSemPedido: () => motivoSemPedido2,
    motorDeCiclo: () => motorDeCiclo,
    naFaixa: () => naFaixa,
    nomeDe: () => nomeDe,
    nomeTratamento: () => nomeTratamento,
    pct: () => pct,
    planoDaFicha: () => planoDaFicha,
    proximaData: () => proximaData2,
    regraDaLoja: () => regraDaLoja2,
    regrasVinculo: () => regrasVinculo,
    relatorio: () => relatorio,
    reposicaoDoModo: () => reposicaoDoModo,
    situacaoManutencao: () => situacaoManutencao2,
    situacaoOrdem: () => situacaoOrdem,
    sugestaoReposicao: () => sugestaoReposicao,
    tempoEfetivo: () => tempoEfetivo,
    textoGrupoMassa: () => textoGrupoMassa,
    tratamentoEntre: () => tratamentoEntre,
    turnoDe: () => turnoDe,
    unidadesAtendidas: () => unidadesAtendidas,
    utensilios: () => utensilios,
    validarFechamento: () => validarFechamento,
    validarLocalProducao: () => validarLocalProducao,
    validarQuantidade: () => validarQuantidade
  });

  // servidor/shared/src/ficha-regras.ts
  var ficha_regras_exports = {};
  __export(ficha_regras_exports, {
    GRUPO_LOCAIS_DE_VENDA: () => GRUPO_LOCAIS_DE_VENDA,
    MAX_LOCAIS_VENDA: () => MAX_LOCAIS_VENDA,
    SITUACOES_FICHA: () => SITUACOES_FICHA,
    aceitaPromocao: () => aceitaPromocao,
    arredondarAoPedido: () => arredondarAoPedido,
    avisoDoPrazo: () => avisoDoPrazo,
    avisoFichaIncompleta: () => avisoFichaIncompleta,
    capacidadeDaBatida: () => capacidadeDaBatida,
    ciclosDoPedido: () => ciclosDoPedido,
    conferirQuantidade: () => conferirQuantidade,
    ehFabricado: () => ehFabricado,
    ehLocalDeVenda: () => ehLocalDeVenda,
    ehVendido: () => ehVendido,
    horarioLimite: () => horarioLimite,
    horasDoPedido: () => horasDoPedido,
    modoDoEquipamento: () => modoDoEquipamento,
    motivoSemOrdemAutomatica: () => motivoSemOrdemAutomatica,
    motivoSemPedido: () => motivoSemPedido,
    nomeDaOrdem: () => nomeDaOrdem,
    opcoesDeMinimo: () => opcoesDeMinimo,
    passoDaRegra: () => passoDaRegra,
    regraDaLoja: () => regraDaLoja,
    rotuloDaSituacao: () => rotuloDaSituacao,
    sugestaoDeHorarioLimite: () => sugestaoDeHorarioLimite,
    textoCiclos: () => textoCiclos,
    utensiliosPorCiclo: () => utensiliosPorCiclo
  });
  function opcoesDeMinimo(utensilios2, unidade) {
    return utensilios2.filter((u) => u.quantidade > 0).map((u) => ({ utensilioId: u.utensilioId, quantidade: u.quantidade, rotulo: `1 ${u.nome} = ${numero(u.quantidade)} ${unidade}` }));
  }
  function conferirQuantidade(quantidade, regra) {
    if (quantidade == null) return "";
    if (!(quantidade > 0)) return "A quantidade deve ser maior que zero.";
    if (regra.minimo != null && quantidade < regra.minimo - 1e-9) return `A quantidade não pode ser menor que o mínimo (${numero(regra.minimo)}).`;
    if (regra.minimo != null && regra.multiplo) {
      const vezes = quantidade / regra.minimo;
      if (Math.abs(vezes - Math.round(vezes)) > 1e-6) return `A quantidade sai em múltiplos de ${numero(regra.minimo)} (${numero(regra.minimo)}, ${numero(regra.minimo * 2)}, ${numero(regra.minimo * 3)}…).`;
    }
    if (regra.maximo != null && quantidade > regra.maximo + 1e-9) return `A quantidade não pode passar do máximo (${numero(regra.maximo)}).`;
    return "";
  }
  function ciclosDoPedido(quantidade, porUtensilio, utensiliosPorCiclo2) {
    if (!(quantidade > 0) || !(porUtensilio > 0) || !(utensiliosPorCiclo2 > 0)) return null;
    return quantidade / (porUtensilio * utensiliosPorCiclo2);
  }
  function horasDoPedido(quantidade, capacidadeHora) {
    if (!(quantidade > 0) || !(capacidadeHora > 0)) return null;
    return quantidade / capacidadeHora;
  }
  function textoCiclos(ciclos) {
    if (ciclos == null) return "";
    const n = Math.round(ciclos * 100) / 100;
    return `Isso equivale a ${numero(n)} ${n === 1 ? "ciclo" : "ciclos"}.`;
  }
  function horarioLimite(janelaFim, tempoTotalMin) {
    if (tempoTotalMin == null || !(tempoTotalMin > 0) || !/^\d{2}:\d{2}$/.test(janelaFim)) return null;
    const [h, m] = janelaFim.split(":").map(Number);
    let total = h * 60 + m - Math.ceil(tempoTotalMin);
    const diaAnterior = total < 0;
    total = (total % 1440 + 1440) % 1440;
    return { hora: `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`, diaAnterior };
  }
  var duracao = (min) => {
    const t = Math.ceil(min);
    return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${String(t % 60).padStart(2, "0")} min` : ""}`;
  };
  function sugestaoDeHorarioLimite(janelaFim, tempoTotalMin, quantidade, unidade) {
    const h = horarioLimite(janelaFim, tempoTotalMin);
    if (!h || tempoTotalMin == null) return null;
    const q = numero(Math.round(quantidade * 1e3) / 1e3);
    const quando = h.diaAnterior ? `${h.hora} do dia anterior` : h.hora;
    return { hora: h.hora, texto: `Pela ficha técnica, ${q} ${unidade} levam ${duracao(tempoTotalMin)}: pedir até ${quando}.` };
  }
  var lista = (v) => Array.isArray(v) ? v : [];
  function modoDoEquipamento(bem) {
    const ciclos = lista(bem.dados["ciclos"]);
    if (ciclos.length > 0 && ciclos.every((c) => c.tipo === "continuo")) return "continuo";
    return ciclos.some((c) => c.tipo === "discreto" && c.unidade === "UTS") ? "ciclo" : "batida";
  }
  function capacidadeDaBatida(bem) {
    const c = lista(bem.dados["ciclos"]).find((x) => x.tipo === "discreto" && Number(x.maximo) > 0);
    return c ? { maximo: Number(c.maximo), unidade: String(c.unidade ?? "") } : null;
  }
  function fatorUtensilio(deId, paraId, bens) {
    if (deId === paraId) return 1;
    const por = (x) => bens.find((b) => b.id === x);
    const direto = lista(por(deId)?.dados["equivalencias"]).find((e) => e.utensilioId === paraId);
    if (direto && Number(direto.quantidade) > 0) return Number(direto.quantidade);
    const inverso = lista(por(paraId)?.dados["equivalencias"]).find((e) => e.utensilioId === deId);
    if (inverso && Number(inverso.quantidade) > 0) return 1 / Number(inverso.quantidade);
    return null;
  }
  function utensiliosPorCiclo(equipamento, utensilioId, bens) {
    for (const c of lista(equipamento.dados["ciclos"])) {
      if (c.tipo !== "discreto" || c.unidade !== "UTS" || typeof c.utensilioId !== "string" || !(Number(c.maximo) > 0)) continue;
      const f = fatorUtensilio(c.utensilioId, utensilioId, bens);
      if (f != null) return Math.round(Number(c.maximo) * f * 1e3) / 1e3;
    }
    return null;
  }
  var numero = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  function passoDaRegra(r) {
    return r && r.multiplo && r.minimo != null && r.minimo > 0 ? r.minimo : 0;
  }
  function arredondarAoPedido(quantidade, r) {
    if (!(quantidade > 0)) return 0;
    if (!r) return quantidade;
    let q = Math.max(quantidade, r.minimo ?? 0);
    const p = passoDaRegra(r);
    if (p) q = Math.ceil(q / p - 1e-9) * p;
    if (r.maximo != null && q > r.maximo + 1e-9) q = p ? Math.floor(r.maximo / p + 1e-9) * p : r.maximo;
    return Math.round(q * 1e3) / 1e3;
  }
  function regraDaLoja(r) {
    if (r.modelo !== "estoque") return r;
    return { ...r, minimo: r.pedidoLoja != null && r.pedidoLoja > 0 ? r.pedidoLoja : 1, multiplo: true, maximo: null, utensilioPadraoId: null };
  }
  var ehFabricado = (p) => p.origem === "fabricado";
  var ehVendido = (p) => !(p.origem === "fabricado" && p.papelProducao === "base");
  var aceitaPromocao = (p) => p.origem === "fabricado" ? p.papelProducao === "final" : p.tipo === "revenda";
  var SITUACOES_FICHA = ["pendente", "basica", "completa"];
  var palavraDaSituacao = (s) => s === "completa" ? "completa" : s === "basica" ? "básica" : "pendente";
  var rotuloDaSituacao = (s) => "Ficha " + palavraDaSituacao(s);
  function avisoDoPrazo(prazo, situacao, hoje) {
    if (!prazo || situacao === "completa" || !/^\d{4}-\d{2}-\d{2}/.test(prazo)) return { texto: "", vencido: false };
    const [a, m, d] = prazo.slice(0, 10).split("-");
    const data = `${d}/${m}/${a.slice(2)}`;
    const vencido = prazo.slice(0, 10) < hoje.slice(0, 10);
    return { texto: vencido ? `O prazo para completar a ficha venceu em ${data}.` : `Completar a ficha até ${data}.`, vencido };
  }
  function motivoSemPedido(nome, r) {
    if (!r) return `Falta o Como se pede de ${nome} (MER - Produtos, cadastro do produto) para pedir à produção.`;
    return "";
  }
  function motivoSemOrdemAutomatica(nome, r) {
    const m = motivoSemPedido(nome, r);
    if (m) return m;
    if (r.situacaoFicha !== "completa") return `A ficha de ${nome} está ${palavraDaSituacao(r.situacaoFicha)}: a ordem automática só sai com a ficha completa. O pedido manual continua.`;
    return "";
  }
  function avisoFichaIncompleta(nome, r) {
    if (!r || r.situacaoFicha === "completa") return "";
    return `A ficha de ${nome} está ${palavraDaSituacao(r.situacaoFicha)}: o pedido manual segue, mas a ordem automática só sai com a ficha completa.`;
  }
  var GRUPO_LOCAIS_DE_VENDA = "ret-g0s8";
  var MAX_LOCAIS_VENDA = 10;
  function ehLocalDeVenda(situacao, subgrupoRetId) {
    return subgrupoRetId === GRUPO_LOCAIS_DE_VENDA && situacao !== "inativo" && situacao !== "baixado";
  }
  function nomeDaOrdem(i) {
    return ["Primário", "Secundário", "Terciário"][i] ?? `${i + 1}º`;
  }

  // servidor/shared/src/patrimonio-dominio.ts
  var CATEGORIAS_PATRIMONIO = [["CIS", "CIS - Estrutura Física"], ["UTS", "UTS - Utensílios e Ferramentas"], ["MAC", "MAC - Máquinas e Equipamentos"], ["MOB", "MOB - Mobiliários / Balcões"], ["VE", "VE - Veículos"]];
  var CATEGORIAS_NOVAS = [
    ["informatica", "Equipamentos de informática"],
    ["veiculo", "Veículos"],
    ["imovel", "Imóveis"],
    ["instalacao", "Instalações"],
    ["ferramenta", "Ferramentas"],
    ["industrial", "Equipamentos industriais"],
    ["cozinha", "Equipamentos de cozinha"],
    ["seguranca", "Equipamentos de segurança"],
    ["refrigeracao", "Equipamentos de refrigeração"],
    ["eletrico", "Equipamentos elétricos"],
    ["eletronico", "Equipamentos eletrônicos"],
    ["outros", "Outros"]
  ];
  var TIPOS_ARQUIVO_IMAGEM = ["image/jpeg", "image/png", "image/webp"];
  var TIPOS_ARQUIVO_DOCUMENTO = ["application/pdf", ...TIPOS_ARQUIVO_IMAGEM];
  var LIMITES = { imagens: 20, documentos: 30, tamanhoArquivo: 10 * 1024 * 1024 };
  var txt = (v) => String(v == null ? "" : v).trim();
  var naLista = (opcoes, v) => opcoes.some(([id]) => id === v);
  var pos = (v) => v > 0;
  var lista2 = (v) => Array.isArray(v) ? v : [];
  var TIPOS_CICLO = [["discreto", "Batida/fornada"], ["continuo", "Contínuo"]];
  var UNIDADES_CICLO = [["KG", "kg"], ["G", "g"], ["LT", "litro"], ["UN", "unidade"], ["UTS", "utensílio"]];
  var TEMPO_POR = [["ciclo", "por ciclo"], ["unidade", "por unidade"]];
  var numOuNulo = (v) => v == null || txt(v) === "" ? null : Number(v);
  function normalizarCiclo(c) {
    const o = c && typeof c === "object" ? c : {};
    const unidade = naLista(UNIDADES_CICLO, o.unidade) ? o.unidade : "";
    return {
      id: txt(o.id),
      tipo: naLista(TIPOS_CICLO, o.tipo) ? o.tipo : "discreto",
      unidade,
      utensilioId: unidade === "UTS" ? txt(o.utensilioId) : "",
      minimo: numOuNulo(o.minimo),
      maximo: numOuNulo(o.maximo),
      tempoMin: numOuNulo(o.tempoMin),
      tempoPor: naLista(TEMPO_POR, o.tempoPor) ? o.tempoPor : "ciclo",
      pesoPecaMinG: unidade === "UN" ? numOuNulo(o.pesoPecaMinG) : null,
      pesoPecaMaxG: unidade === "UN" ? numOuNulo(o.pesoPecaMaxG) : null
    };
  }
  function ciclosDoBem(b) {
    if (!b) return [];
    const proprios = lista2(b.ciclos).map(normalizarCiclo);
    if (proprios.length) return proprios;
    const cap = b.capacidade;
    if (cap && Number(cap.valor) > 0 && naLista(UNIDADES_CICLO, cap.unidade)) return [normalizarCiclo({ id: "capacidade", tipo: "discreto", unidade: cap.unidade, maximo: cap.valor })];
    return [];
  }
  function fatorUtensilio2(deId, paraId, bens = []) {
    if (!deId || !paraId) return null;
    if (deId === paraId) return 1;
    const por = (id) => bens.find((x) => x.id === id);
    const de = por(deId);
    const direto = lista2(de && de.equivalencias).find((e) => e.utensilioId === paraId);
    if (direto && pos(direto.quantidade)) return direto.quantidade;
    const para = por(paraId);
    const inverso = lista2(para && para.equivalencias).find((e) => e.utensilioId === deId);
    if (inverso && pos(inverso.quantidade)) return 1 / inverso.quantidade;
    return null;
  }
  var AVISO_MANUTENCAO_DIAS = 30;
  var doisDigitos = (n) => String(n).padStart(2, "0");
  function proximaData(ultimaIso, meses) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof ultimaIso === "string" ? ultimaIso : "");
    const n = Number(meses);
    if (!m || !Number.isInteger(n) || n < 1) return "";
    const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
    const ano = Math.floor(total / 12);
    const mes = total % 12;
    const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    return ano + "-" + doisDigitos(mes + 1) + "-" + doisDigitos(Math.min(Number(m[3]), ultimoDia));
  }
  function situacaoManutencao(iso, hojeIso, dias = AVISO_MANUTENCAO_DIAS) {
    if (!iso || !hojeIso) return "";
    const data = String(iso);
    const hoje = String(hojeIso);
    if (data < hoje) return "vencida";
    const limite = /* @__PURE__ */ new Date(hoje + "T12:00:00Z");
    limite.setUTCDate(limite.getUTCDate() + dias);
    return data <= limite.toISOString().slice(0, 10) ? "proxima" : "";
  }
  var CATEGORIAS_TODAS = [...CATEGORIAS_PATRIMONIO, ["utensilio", "Utensílio"], ["maquina", "Máquina"], ["equipamento", "Equipamento"], ["mobiliario", "Mobiliário"], ...CATEGORIAS_NOVAS];
  var PROCESSOS_INICIAIS = [
    ["proc-pre-pesar", "Pré-pesar"],
    ["proc-separar-bases", "Separar bases"],
    ["proc-picar", "Picar"],
    ["proc-temperar", "Temperar"],
    ["proc-misturar", "Misturar"],
    ["proc-dividir", "Dividir"],
    ["proc-modelar", "Modelar"],
    ["proc-fermentar", "Fermentar"],
    ["proc-refogar", "Refogar"],
    ["proc-cozinhar", "Cozinhar"],
    ["proc-assar", "Assar"],
    ["proc-fritar", "Fritar"],
    ["proc-aquecer", "Aquecer"],
    ["proc-resfriar", "Resfriar"],
    ["proc-porcionar", "Porcionar"],
    ["proc-montar", "Montar"],
    ["proc-decorar", "Decorar"],
    ["proc-embalar", "Embalar"],
    ["proc-armazenar", "Armazenar"]
  ];
  var PROCESSOS_ANTIGOS = [
    ["receber", "Receber / conferir / garantir", null],
    ["pre-pesar", "Pré-pesar / separar / adiantar", "proc-pre-pesar"],
    ["higienizar", "Higienizar / preparar / organizar", null],
    ["picar", "Picar / cortar / descascar / temperar", "proc-picar"],
    ["misturar", "Misturar / montar / juntar / modelar", "proc-misturar"],
    ["assar", "Assar / fritar / cozinhar / refogar", "proc-assar"],
    ["finalizar", "Finalizar / decorar / acabar", "proc-decorar"],
    ["armazenar", "Armazenar / resfriar / aquecer", "proc-armazenar"],
    ["embalar", "Embalar / empacotar / etiquetar", "proc-embalar"]
  ];
  var chaveDoNome = (s) => txt(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function processoDaEtapa(valor, catalogo = []) {
    const v = txt(valor);
    const antigo = PROCESSOS_ANTIGOS.find(([k]) => k === v);
    const par = antigo ? antigo[2] : null;
    if (!par) return v;
    if (!catalogo.length || catalogo.some((p) => p.id === par)) return par;
    const nome = chaveDoNome((PROCESSOS_INICIAIS.find(([k]) => k === par) || ["", ""])[1]);
    const daEmpresa = catalogo.find((p) => chaveDoNome(p.nome) === nome);
    return daEmpresa ? daEmpresa.id : par;
  }
  function nomeDoProcesso(valor, catalogo = []) {
    const id = processoDaEtapa(valor, catalogo);
    if (!id) return "";
    const p = catalogo.find((x) => x.id === id);
    if (p) return p.nome + (p.ativo === false ? " (inativo)" : "");
    const antigo = PROCESSOS_ANTIGOS.find(([k]) => k === id);
    if (antigo) return antigo[1] + " (lista antiga)";
    const inicial = PROCESSOS_INICIAIS.find(([k]) => k === id);
    return inicial ? inicial[1] : "Processo não encontrado";
  }
  function ordenarProcessos(lista3) {
    const ordem = (id) => {
      const i = PROCESSOS_INICIAIS.findIndex(([k]) => k === id);
      return i < 0 ? PROCESSOS_INICIAIS.length : i;
    };
    return [...lista3].sort((a, b) => ordem(a.id) - ordem(b.id) || a.nome.localeCompare(b.nome, "pt-BR"));
  }

  // servidor/shared/src/producao/producao-dominio.ts
  var PARTES = [["massa", "Massa"], ["recheio", "Recheio"], ["cobertura", "Cobertura"], ["ingrediente", "Ingrediente"]];
  var CATEGORIAS = CATEGORIAS_TODAS;
  var ENERGIAS = [["nenhuma", "Não consome"], ["eletrica", "Energia elétrica"], ["gas", "Gás"], ["solar", "Energia solar"]];
  var UNIDADE_CONSUMO = { eletrica: "kWh por hora", gas: "kg de gás por hora" };
  var CONFERENCIAS = [["nenhuma", "Sem conferência"], ["1", "Conferência em 1 etapa (saída da produção)"], ["2", "Conferência em 2 etapas (saída e chegada na loja)"]];
  var VISOES = [["horario", "Por horário"], ["turno", "Por turno"], ["processo", "Por processo"], ["setor", "Por setor"], ["cargo", "Por cargo"], ["produto", "Por produto"]];
  var turnoDe = (janelaDe) => !janelaDe ? "" : janelaDe >= "05:00" && janelaDe < "14:00" ? "Manhã" : janelaDe >= "14:00" && janelaDe < "22:00" ? "Tarde" : "Fora do turno";
  var SITUACOES_PEDIDO = {
    rascunho: ["Para fazer", "atencao"],
    enviado: ["Na produção", "info"],
    pronto: ["Pronto para abastecer", "marca"],
    conferencia_loja: ["Conferir na loja", "atencao"],
    abastecido: ["Abastecido", "positivo"],
    cancelado: ["Cancelado", "negativo"]
  };
  var nomeDe = (lista3, id) => (lista3.find((x) => x[0] === id) ?? [null, ""])[1];
  var EPS = 1e-9;
  var arred = (n, casas = 3) => {
    const f = 10 ** casas;
    return Math.round((Number(n) + Number.EPSILON) * f) / f;
  };
  var numero2 = (v) => Number(v) || 0;
  var AVISO_MANUTENCAO_DIAS2 = AVISO_MANUTENCAO_DIAS;
  var proximaData2 = proximaData;
  var situacaoManutencao2 = situacaoManutencao;
  var fichaRegras = () => ficha_regras_exports;
  var fornada = (f) => f && f.colunas > 0 && f.linhas > 0 ? f.colunas * f.linhas : 0;
  var formatoDaRegra = (r) => r && r.utensilioPadraoId && numero2(r.porUtensilio) > 0 ? { utensilioId: r.utensilioPadraoId, colunas: numero2(r.porUtensilio), linhas: 1, aceitaMeia: false } : null;
  var utensilios = (qtd, f) => fornada(f) ? arred(qtd / fornada(f), 2) : 0;
  function validarQuantidade(qtd, regra) {
    if (!(qtd > 0)) return "Informe uma quantidade maior que zero.";
    return regra ? conferirQuantidade(qtd, regra) : "";
  }
  var motivoSemPedido2 = (nome, regra) => motivoSemPedido(nome, regra ?? null);
  var comEstoqueDaRegra = (r) => Boolean(r && (r.papel === "base" || r.modelo === "estoque"));
  var regraDaLoja2 = (r) => r ? regraDaLoja(r) : r;
  var reposicaoDoModo = (r) => r && r.modoEstoque === "manual" ? "" : r && r.modoEstoque === "automatico" ? "automatica" : "aval";
  function janelaSugerida(agora, horas) {
    const inicio = Math.min(agora.getHours() + 1, 22);
    const fim = Math.min(inicio + horas, 23);
    const hh = (h) => String(h).padStart(2, "0") + ":00";
    return { de: hh(inicio), ate: hh(fim) };
  }
  var MODELOS_LOCAL = [["unificada", "Unificada (atende várias unidades)"], ["individual", "Individual (só a própria unidade)"]];
  var TRATAMENTOS_VINCULO = [["transferencia", "Transferência interna"], ["compra_venda", "Compra e venda (com nota fiscal)"]];
  var REGRAS_VINCULO_PADRAO = { matriz: "transferencia", filial: "transferencia", franquia: "compra_venda", parceira: "compra_venda" };
  var regrasVinculo = (salvas) => ({ ...REGRAS_VINCULO_PADRAO, ...salvas && typeof salvas === "object" ? salvas : {} });
  var chaveTexto = (s) => String(s || "").replace(/\s+/g, " ").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
  function validarLocalProducao(l, { existentes = [], empresas = [] } = {}) {
    const nome = String(l.nome || "").trim();
    if (nome.length < 2) return "Informe o nome do local de produção (ex.: Cozinha Central).";
    if (existentes.some((x) => x.id !== l.id && chaveTexto(x.nome) === chaveTexto(nome))) return 'Já existe um local de produção com o nome "' + nome + '".';
    if (!l.localId) return "Escolha onde fica (área ou setor da árvore de locais).";
    if (!MODELOS_LOCAL.some(([k]) => k === l.modelo)) return "Escolha o modelo: unificada ou individual.";
    if (empresas.length) {
      if (!l.empresaId) return "Escolha a unidade (empresa) dona da cozinha.";
      if (!empresas.some((e) => e.id === l.empresaId)) return "A unidade escolhida não existe mais em Configurações › Empresa.";
      if (l.modelo === "unificada") {
        if (!(l.atende || []).length) return "Marque as unidades que esta cozinha atende.";
        if ((l.atende || []).some((id) => !empresas.some((e) => e.id === id))) return "Uma unidade marcada não existe mais em Configurações › Empresa.";
      }
    }
    return "";
  }
  var unidadesAtendidas = (l) => !l ? [] : l.modelo === "individual" ? l.empresaId ? [l.empresaId] : [] : [...new Set(l.atende || [])];
  var tempoEfetivo = (tempoMin, acompanhamento) => arred(numero2(tempoMin) * numero2(acompanhamento), 2);
  var naFaixa = (x, qtd) => (x.faixaDe == null || qtd >= x.faixaDe - EPS) && (x.faixaAte == null || qtd <= x.faixaAte + EPS);
  var emKg = (quantidade, unidade) => unidade === "KG" ? quantidade : unidade === "G" ? quantidade / 1e3 : 0;
  function ingredientesPara(etapa, ficha, qtd) {
    const fator = numero2(ficha.quantidadeBase) > 0 ? qtd / numero2(ficha.quantidadeBase) : 1;
    return (etapa.ingredientes || []).map((i) => ({ ...i, quantidade: arred(i.quantidade * fator) }));
  }
  function lotes(capacidade, { kg, quantidade }) {
    if (!capacidade || !(capacidade.valor > 0)) return 1;
    const cap = capacidade.unidade === "G" ? capacidade.valor / 1e3 : capacidade.valor;
    const carga = capacidade.unidade === "KG" || capacidade.unidade === "G" ? kg : capacidade.unidade === "UN" ? quantidade : 0;
    if (!(carga > 0)) return 1;
    return Math.max(1, Math.ceil(carga / cap - 1e-9));
  }
  function capacidadeDoBem(bem, { formato = null, bens = [] } = {}) {
    if (!bem) return null;
    const ciclos = ciclosDoBem(bem);
    const c = ciclos.find((x) => x.tipo === "discreto" && ["KG", "G", "UN"].includes(String(x.unidade)) && numero2(x.maximo) > 0);
    if (c) return { valor: numero2(c.maximo), unidade: String(c.unidade) };
    const u = formato && fornada(formato) ? ciclos.find((x) => x.tipo === "discreto" && x.unidade === "UTS" && numero2(x.maximo) > 0) : null;
    const fator = u && formato ? fatorUtensilio2(u.utensilioId, formato.utensilioId, bens) : null;
    return u && fator && formato ? { valor: Math.floor(numero2(u.maximo) * fator * fornada(formato) + 1e-9), unidade: "UN" } : null;
  }
  function planoDaFicha(ficha, qtd, patrimonio = () => null, ctx = {}) {
    const etapas = (ficha.etapas || []).filter((e) => naFaixa(e, qtd)).map((e, i) => {
      const ingredientes = ingredientesPara(e, ficha, qtd);
      const kg = arred(ingredientes.reduce((s, x) => s + emKg(x.quantidade, x.unidade), 0));
      const recursos = (e.recursos || []).filter((r) => naFaixa(r, qtd)).map((r) => {
        const bem = r.patrimonioId ? patrimonio(r.patrimonioId) ?? null : null;
        const n = r.porUnidade || r.porCiclo === false ? 1 : lotes(r.capacidade || capacidadeDoBem(bem, ctx), { kg, quantidade: qtd });
        const tempo2 = arred(numero2(r.tempoMin) * (r.porUnidade ? Math.max(0, qtd) : n), 2);
        return { ...r, bem, lotes: n, tempo: tempo2, tempoEquipe: tempoEfetivo(tempo2, r.acompanhamento) };
      });
      let grupo = 0;
      const tempo = arred(
        recursos.reduce((s, r, j) => {
          if (j > 0 && r.junto) {
            grupo = Math.max(grupo, r.tempo);
            return s;
          }
          const total = s + grupo;
          grupo = r.tempo;
          return total;
        }, 0) + grupo,
        2
      );
      const tempoEquipe = arred(recursos.reduce((s, r) => s + r.tempoEquipe, 0), 2);
      return { ...e, numero: i + 1, ingredientes, kg, recursos, tempo, tempoEquipe, lotes: recursos.reduce((m, r) => Math.max(m, r.lotes), 1) };
    });
    return { etapas, tempo: arred(etapas.reduce((s, e) => s + e.tempo, 0), 2), tempoEquipe: arred(etapas.reduce((s, e) => s + e.tempoEquipe, 0), 2) };
  }
  function modeloDaUnidade(c, unidadeId, comEstoquePadrao) {
    const u = c && c.porUnidade && unidadeId && c.porUnidade[unidadeId] || {};
    const propria = CONFERENCIAS.some(([k]) => k === u.conferencia);
    return { comEstoque: Boolean(comEstoquePadrao), conferencia: propria ? String(u.conferencia) : c && c.conferencia || "nenhuma", proprio: propria };
  }
  function tratamentoEntre(empresaCozinha, empresaPedido, regras = {}) {
    if (!empresaCozinha || !empresaPedido || empresaCozinha.id === empresaPedido.id) return "";
    const outra = empresaPedido.vinculo === "matriz" ? empresaCozinha : empresaPedido;
    return regras[String(outra.vinculo)] || "a_definir";
  }
  var nomeTratamento = (t) => t === "a_definir" ? "Regra a definir" : nomeDe(TRATAMENTOS_VINCULO, t);
  var cozinhaAtende = (local, unidadeId) => !local || !unidadeId || !local.empresaId && !(local.atende || []).length || unidadesAtendidas(local).includes(unidadeId);
  function masseiraDe(fichas, bem, processos = []) {
    const misturar = processoDaEtapa("misturar", processos);
    const ehMisturar = (e) => processoDaEtapa(e.processo, processos) === misturar;
    const ordenados = (f) => [...(f.etapas || []).filter(ehMisturar), ...(f.etapas || []).filter((e) => !ehMisturar(e))].flatMap((e) => e.recursos || []);
    for (const f of fichas) {
      if (!f) continue;
      for (const r of ordenados(f)) {
        const b = r.patrimonioId ? bem(r.patrimonioId) : null;
        const c = b ? ciclosDoBem(b).find((x) => x.tipo === "discreto" && (x.unidade === "KG" || x.unidade === "G") && numero2(x.maximo) > 0) : null;
        if (b && c) {
          const k = (v) => v == null ? null : c.unidade === "G" ? v / 1e3 : v;
          return { nome: String(b.nome ?? ""), minimo: k(c.minimo), maximo: k(c.maximo) ?? 0 };
        }
      }
    }
    return null;
  }
  function motorDeCiclo(itens, { ficha = () => null, regra = () => null, bem = () => null, nome = (id) => id, processos = [] } = {}) {
    const grupos = /* @__PURE__ */ new Map();
    const equipamentos = /* @__PURE__ */ new Map();
    for (const i of itens || []) {
      if (!(i.quantidade > 0)) continue;
      const r = regra(i.produtoId);
      const ciclos = r && r.equipamentoId ? ciclosDoPedido(i.quantidade, numero2(r.porUtensilio), numero2(r.utensiliosPorCiclo)) : null;
      if (r && r.equipamentoId && ciclos != null) {
        const e = equipamentos.get(r.equipamentoId) || { equipamentoId: r.equipamentoId, equipamento: (bem(r.equipamentoId) || {}).nome || "Equipamento", ciclos: 0, produtos: [] };
        e.ciclos += ciclos;
        e.produtos.push(i.produtoId);
        equipamentos.set(r.equipamentoId, e);
      }
      const f = ficha(i.produtoId);
      if (!f) continue;
      const formato = formatoDaRegra(r);
      const chave = f.massaBaseId || i.produtoId;
      const g = grupos.get(chave) || { chave, massaBaseId: f.massaBaseId || "", nome: f.massaBaseId ? nome(f.massaBaseId) : nome(i.produtoId), kg: 0, kgConhecido: true, produtos: [], masseira: null };
      const kg = numero2(f.pesoUnitarioG) > 0 ? arred(i.quantidade * numero2(f.pesoUnitarioG) / 1e3, 3) : null;
      if (kg == null) g.kgConhecido = false;
      else g.kg += kg;
      if (!g.masseira) g.masseira = masseiraDe([f.massaBaseId ? ficha(f.massaBaseId) : null, f], bem, processos);
      g.produtos.push({ produtoId: i.produtoId, quantidade: i.quantidade, kg, utensilios: formato ? utensilios(i.quantidade, formato) : null });
      grupos.set(chave, g);
    }
    const lista3 = [...grupos.values()].map((g) => {
      const kg = arred(g.kg, 3);
      const m = g.masseira;
      const batidas = m && m.maximo > 0 && g.kgConhecido && kg > 0 ? Math.max(1, Math.ceil(kg / m.maximo - 1e-9)) : null;
      const kgPorBatida = batidas ? arred(kg / batidas, 3) : null;
      return { ...g, kg, batidas, kgPorBatida, abaixoDoMinimo: Boolean(m && m.minimo != null && g.kgConhecido && (kgPorBatida != null ? kgPorBatida : kg) < m.minimo) };
    });
    return { grupos: lista3, ciclos: [...equipamentos.values()].map((e) => ({ ...e, ciclos: arred(e.ciclos, 3) })) };
  }
  function textoGrupoMassa(g, numeroTxt = (v) => String(v)) {
    if (!g.kgConhecido) return g.nome + ": falta o peso por unidade em alguma ficha.";
    const m = g.masseira;
    return g.nome + ": " + numeroTxt(g.kg) + " kg" + (g.batidas && m ? " em " + g.batidas + (g.batidas > 1 ? " batidas de " + numeroTxt(g.kgPorBatida) + " kg" : " batida") + " (" + m.nome + (m.minimo != null ? " " + numeroTxt(m.minimo) + " a " : " até ") + numeroTxt(m.maximo) + " kg)" : "");
  }
  var chaveCargo = (s) => String(s || "").trim().toLocaleUpperCase("pt-BR");
  var cargosDoRecurso = (r) => (Array.isArray(r.cargosAptos) ? r.cargosAptos.map((c) => c.cargoNome) : [r.cargoNome, ...(r.cargosAlternativos || []).map((x) => x.cargoNome)]).filter((x) => Boolean(x));
  function cronograma(ordens, { inicioMin = 0, equipe = {} } = {}) {
    const livre = /* @__PURE__ */ new Map();
    const linhas = [];
    let fim = inicioMin;
    const pessoas = new Map(
      Object.entries(equipe || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => [chaveCargo(k), Array.from({ length: Math.floor(Number(n)) }, () => inicioMin)])
    );
    const vagas = (r) => cargosDoRecurso(r).map(chaveCargo).filter((k) => pessoas.has(k));
    const ehMassa = (o) => o.origem === "massa_base" ? 0 : 1;
    const fila = [...ordens || []].sort((a, b) => String(a.janelaDe || "").localeCompare(String(b.janelaDe || "")) || ehMassa(a) - ehMassa(b) || (a.numero || 0) - (b.numero || 0));
    const fimMassa = {};
    for (const o of fila) {
      const daMassa = o.pedidoId ? fimMassa[o.pedidoId] : void 0;
      let t = o.origem !== "massa_base" && o.pedidoId && daMassa != null ? Math.max(inicioMin, daMassa) : inicioMin;
      for (const e of o.etapas || []) {
        if (e.fim) continue;
        const equip = [...new Set((e.recursos || []).map((r) => r.patrimonioId).filter((x) => Boolean(x)))];
        let ini = Math.max(t, ...equip.map((id) => livre.get(id) ?? inicioMin));
        const escolhas = (e.recursos || []).filter((r) => Number(r.acompanhamento ?? 1) > 0 && vagas(r).length).map((r) => {
          let melhor = null;
          vagas(r).forEach(
            (k) => (pessoas.get(k) ?? []).forEach((livreEm, i) => {
              if (!melhor || livreEm < melhor.livreEm) melhor = { k, i, livreEm };
            })
          );
          return melhor;
        }).filter((x) => x != null);
        escolhas.forEach((x) => {
          ini = Math.max(ini, x.livreEm);
        });
        const fimEtapa = ini + numero2(e.tempo);
        equip.forEach((id) => livre.set(id, fimEtapa));
        escolhas.forEach((x) => {
          const lista3 = pessoas.get(x.k);
          if (lista3) lista3[x.i] = fimEtapa;
        });
        linhas.push({ ordemId: o.id, numero: o.numero, produtoId: o.produtoId, janelaDe: o.janelaDe || "", etapa: e.numero, processo: e.processo, inicioMin: ini, fimMin: fimEtapa, equipamentos: equip, cargos: [...new Set((e.recursos || []).flatMap(cargosDoRecurso).filter(Boolean))] });
        t = fimEtapa;
        fim = Math.max(fim, fimEtapa);
      }
      if (o.origem === "massa_base" && o.pedidoId) fimMassa[o.pedidoId] = Math.max(fimMassa[o.pedidoId] || 0, t);
    }
    const fimPorOrdem = {};
    linhas.forEach((l) => {
      fimPorOrdem[l.ordemId] = Math.max(fimPorOrdem[l.ordemId] || 0, l.fimMin);
    });
    return { linhas: linhas.sort((a, b) => a.inicioMin - b.inicioMin || (a.numero ?? 0) - (b.numero ?? 0)), fimMin: fim, fimPorOrdem };
  }
  var horaDosMinutos = (m) => {
    const d = Math.floor(m / 1440);
    const r = Math.round(m - d * 1440);
    return String(Math.floor(r / 60)).padStart(2, "0") + ":" + String(r % 60).padStart(2, "0") + (d > 0 ? " (+" + d + "d)" : "");
  };
  var minutosDaHora = (h) => {
    const m = /^(\d{2}):(\d{2})/.exec(String(h || ""));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  var FATOR = { G: ["KG", 1e-3], KG: ["KG", 1], ML: ["LT", 1e-3], LT: ["LT", 1], L: ["LT", 1] };
  var base = (qtd, un) => {
    const f = FATOR[un];
    return f ? [qtd * f[1], f[0]] : [qtd, un];
  };
  function converter(qtd, unidade, produto) {
    if (!produto || !(qtd >= 0)) return null;
    if (unidade === produto.unidade) return arred(qtd, 4);
    const [q, b] = base(qtd, unidade);
    const fp = produto.unidade ? FATOR[produto.unidade] : void 0;
    if (fp && fp[0] === b) return arred(q / fp[1], 4);
    const conteudos = [];
    if (numero2(produto.quantidadeIndividual) > 0 && produto.unidadeIndividual) conteudos.push(base(numero2(produto.quantidadeIndividual), produto.unidadeIndividual));
    if (produto.transformacao && numero2(produto.transformacao.quantidade) > 0) conteudos.push(base(numero2(produto.transformacao.quantidade), String(produto.transformacao.unidade)));
    const c = conteudos.find(([v, u]) => u === b && v > 0);
    return c ? arred(q / c[0], 4) : null;
  }
  function aProduzir(qtd, livre, regra) {
    const doEstoque = arred(Math.max(0, Math.min(qtd, livre || 0)));
    const falta = arred(qtd - doEstoque);
    const produzir = falta > 0 ? arred(arredondarAoPedido(falta, regra || null)) : 0;
    return { doEstoque, produzir };
  }
  function sugestaoReposicao(livre, regra, estoque) {
    const min = estoque && estoque.estoqueMin != null && estoque.estoqueMin !== "" ? Number(estoque.estoqueMin) : null;
    const max = estoque && estoque.estoqueMax != null && estoque.estoqueMax !== "" ? Number(estoque.estoqueMax) : null;
    if (!regra || min == null || !(min > 0) || livre >= min) return 0;
    const alvo = max != null && max > 0 ? max : min;
    const q = arredondarAoPedido(alvo - livre, regra);
    return q > 0 ? arred(q) : 0;
  }
  function agrupar(tarefas, visao, processos = []) {
    const catalogo = ordenarProcessos(processos);
    const posicao = (id) => {
      const i = catalogo.findIndex((p) => p.id === id);
      const j = i >= 0 ? i : PROCESSOS_INICIAIS.findIndex(([k]) => k === id);
      return String(j >= 0 ? j : 999).padStart(3, "0");
    };
    const chaves = {
      horario: (t) => [t.janela || "Sem horário", t.janela || null],
      processo: (t) => t.processo ? [nomeDoProcesso(t.processo, processos), posicao(processoDaEtapa(t.processo, processos))] : ["Sem processo", null],
      setor: (t) => [t.setor || "Sem local", t.setor || null],
      turno: (t) => {
        const x = turnoDe(t.janelaDe);
        return [x || "Sem horário", x === "Manhã" ? "1" : x === "Tarde" ? "2" : x === "Fora do turno" ? "3" : null];
      },
      cargo: (t) => [t.cargo || "Sem cargo definido", t.cargo || null],
      produto: (t) => [String(t.produto) + " · " + String(t.quantidadeTexto), (t.janela || "") + String(t.ordemId)]
    };
    const chave = chaves[visao] || ((t) => [t.janela || "", t.janela || ""]);
    const grupos = /* @__PURE__ */ new Map();
    for (const t of tarefas) {
      const [titulo, ordem] = chave(t);
      const g = grupos.get(titulo) || { titulo, ordem, tarefas: [] };
      g.tarefas.push(t);
      grupos.set(titulo, g);
    }
    return [...grupos.values()].sort((a, b) => Number(a.ordem == null) - Number(b.ordem == null) || String(a.ordem).localeCompare(String(b.ordem), "pt-BR"));
  }
  function situacaoOrdem(o) {
    if (o.status === "cancelada") return "cancelada";
    const e = o.etapas || [];
    if (e.length && e.every((x) => x.fim)) return "pronta";
    if (e.some((x) => x.inicio)) return "em_producao";
    return "aguardando";
  }
  var SITUACOES_ORDEM = { aguardando: ["Aguardando", "neutro"], em_producao: ["Em produção", "info"], pronta: ["Pronta", "positivo"], cancelada: ["Cancelada", "negativo"] };
  function relatorio(pedidos, ordens, de, ate) {
    const dentro = (dia) => (!de || dia >= de) && (!ate || dia <= ate);
    const r = /* @__PURE__ */ new Map();
    const linha = (id) => {
      const l = r.get(id) || { produtoId: id, pedido: 0, produzido: 0, real: 0, sobra: 0, descarte: 0 };
      r.set(id, l);
      return l;
    };
    pedidos.filter((p) => p.status !== "cancelado" && p.status !== "rascunho" && dentro(p.dataEntrega)).forEach(
      (p) => p.itens.forEach((i) => {
        const l = linha(i.produtoId);
        l.pedido += i.quantidade || 0;
        l.real += i.recebido ?? i.real ?? 0;
        l.sobra += i.sobra || 0;
        l.descarte += i.descarte || 0;
      })
    );
    ordens.filter((o) => o.status !== "cancelada" && situacaoOrdem(o) === "pronta" && dentro(o.dataEntrega)).forEach((o) => {
      linha(o.produtoId).produzido += o.quantidade;
    });
    return [...r.values()].map((l) => ({ ...l, pedido: arred(l.pedido), produzido: arred(l.produzido), real: arred(l.real), sobra: arred(l.sobra), descarte: arred(l.descarte), desperdicio: l.real > 0 ? arred(l.descarte / l.real, 4) : 0 }));
  }
  function validarFechamento(itens) {
    for (const i of itens) {
      for (const k of ["real", "sobra", "descarte"]) {
        const v = i[k];
        if (v != null && !(v >= 0)) return "Os valores não podem ser negativos.";
      }
      if ((i.sobra || 0) + (i.descarte || 0) > (i.real || 0) + EPS) return "Sobra + descarte não podem passar do que foi produzido (" + String(i.nome) + ").";
    }
    return "";
  }
  var minutos = (m) => {
    const t = Math.round(numero2(m));
    if (t < 60) return t + " min";
    return Math.floor(t / 60) + " h" + (t % 60 ? " " + String(t % 60).padStart(2, "0") + " min" : "");
  };
  var pct = (f) => Math.round(numero2(f) * 100) + "%";
  return __toCommonJS(producao_dominio_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzProducaoDominio = regras;
})(typeof window !== 'undefined' ? window : globalThis);
