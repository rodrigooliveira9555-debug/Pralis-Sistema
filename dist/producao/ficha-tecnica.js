/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/ficha-tecnica-regras.ts
 * Gerar de novo: node servidor/scripts/gerar-ficha-tecnica.mjs
 * Ficha Técnica: regras puras (etapas automáticas, peso bruto, perda, a ficha no formato do motor da Produção).
 */
(function (root) {
  'use strict';
"use strict";
var fichaTecnica = (() => {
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

  // servidor/shared/src/producao/ficha-tecnica-regras.ts
  var ficha_tecnica_regras_exports = {};
  __export(ficha_tecnica_regras_exports, {
    ACOMPANHAMENTOS_ETAPA: () => ACOMPANHAMENTOS_ETAPA,
    AUTOMATICAS: () => AUTOMATICAS,
    COMPONENTES_INICIAIS: () => COMPONENTES_INICIAIS,
    COMPONENTES_SO_BASE: () => COMPONENTES_SO_BASE,
    COMPONENTE_COBERTURA: () => COMPONENTE_COBERTURA,
    COMPONENTE_EMBALAGEM: () => COMPONENTE_EMBALAGEM,
    COMPONENTE_INGREDIENTE: () => COMPONENTE_INGREDIENTE,
    COMPONENTE_MASSA: () => COMPONENTE_MASSA,
    COMPONENTE_RECHEIO: () => COMPONENTE_RECHEIO,
    ESCOPOS_APOIO: () => ESCOPOS_APOIO,
    MODOS_TEMPO: () => MODOS_TEMPO,
    MODOS_TEMPO_5S: () => MODOS_TEMPO_5S,
    NIVEIS_ETAPA: () => NIVEIS_ETAPA,
    NOMES_ACOMPANHAMENTO: () => NOMES_ACOMPANHAMENTO,
    NOMES_ESCOPO_5S: () => NOMES_ESCOPO_5S,
    NOMES_MODO_TEMPO: () => NOMES_MODO_TEMPO,
    NOMES_NIVEL: () => NOMES_NIVEL,
    NOMES_SENSO: () => NOMES_SENSO,
    PROCESSO_DA_AUTOMATICA: () => PROCESSO_DA_AUTOMATICA,
    SENSOS_5S: () => SENSOS_5S,
    UNIDADES_CAPACIDADE: () => UNIDADES_CAPACIDADE,
    acompanhamentoDeAntes: () => acompanhamentoDeAntes,
    bensComTempo: () => bensComTempo,
    cicloDeBases: () => cicloDeBases,
    comMarcas: () => comMarcas,
    etapaVazia: () => etapaVazia,
    fichaDeAntes: () => fichaDeAntes,
    fichaParaMotor: () => fichaParaMotor,
    fracaoPresa: () => fracaoPresa,
    gramasDoItem: () => gramasDoItem,
    itensPorTipo: () => itensPorTipo,
    marcaDaLinha: () => marcaDaLinha,
    minutosDo5S: () => minutosDo5S,
    nomeDo5S: () => nomeDo5S,
    perdaDeCoccao: () => perdaDeCoccao,
    pesoBruto: () => pesoBruto,
    sincronizarAutomaticas: () => sincronizarAutomaticas,
    temTempoPorCiclo: () => temTempoPorCiclo,
    usosDaEtapa: () => usosDaEtapa,
    validarFichaTecnica: () => validarFichaTecnica,
    vezesDoTempo: () => vezesDoTempo
  });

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

  // servidor/shared/src/producao/quem-executa.ts
  var NIVEIS_PROFISSIONAIS = ["ajudante", "iniciante", "intermediario", "avancado", "especialista"];
  var NOMES_NIVEL_PROFISSIONAL = {
    ajudante: "Ajudante",
    iniciante: "Profissional iniciante",
    intermediario: "Profissional intermediário",
    avancado: "Profissional avançado",
    especialista: "Especialista"
  };
  var posicao = (nivel) => nivel === null ? -1 : NIVEIS_PROFISSIONAIS.indexOf(nivel);
  function nivelProfissional(valor) {
    if (typeof valor !== "string") return null;
    const v = valor.trim().toLowerCase();
    return NIVEIS_PROFISSIONAIS.includes(v) ? v : null;
  }
  function atendeAoNivel(nivelDoCargo, nivelMinimo) {
    if (nivelMinimo === null) return true;
    const n = posicao(nivelProfissional(nivelDoCargo));
    return n >= 0 && n >= posicao(nivelMinimo);
  }
  var ordem = (a, b) => {
    const pa = posicao(a.nivel);
    const pb = posicao(b.nivel);
    if (pa !== pb) return pa < 0 ? 1 : pb < 0 ? -1 : pa - pb;
    return a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
  };
  function quemPodeExecutar(cargos, nivelMinimo) {
    const vistos = /* @__PURE__ */ new Set();
    const ativos = [];
    for (const c of cargos) {
      if (c.inativo || vistos.has(c.id)) continue;
      vistos.add(c.id);
      ativos.push({ ...c, nivel: nivelProfissional(c.nivel) });
    }
    const r = { aptos: [], abaixoDoNivel: [], semNivel: [] };
    for (const c of ativos) {
      if (atendeAoNivel(c.nivel, nivelMinimo)) r.aptos.push(c);
      else if (c.nivel === null) r.semNivel.push(c);
      else r.abaixoDoNivel.push(c);
    }
    r.aptos.sort(ordem);
    r.abaixoDoNivel.sort(ordem);
    r.semNivel.sort(ordem);
    return r;
  }

  // servidor/shared/src/producao/ficha-tecnica-regras.ts
  var COMPONENTE_INGREDIENTE = "comp-ingrediente";
  var COMPONENTE_MASSA = "comp-massa";
  var COMPONENTE_RECHEIO = "comp-recheio";
  var COMPONENTE_COBERTURA = "comp-cobertura";
  var COMPONENTE_EMBALAGEM = "comp-embalagem";
  var COMPONENTES_INICIAIS = [
    [COMPONENTE_INGREDIENTE, "Ingrediente"],
    [COMPONENTE_MASSA, "Massa"],
    [COMPONENTE_RECHEIO, "Recheio"],
    [COMPONENTE_COBERTURA, "Cobertura"],
    [COMPONENTE_EMBALAGEM, "Embalagem"]
  ];
  var COMPONENTES_SO_BASE = [COMPONENTE_MASSA, COMPONENTE_RECHEIO, COMPONENTE_COBERTURA];
  var ACOMPANHAMENTOS_ETAPA = ["com", "sem", "parcial"];
  var NOMES_ACOMPANHAMENTO = {
    com: "Com acompanhamento (a pessoa fica a etapa toda)",
    sem: "Sem acompanhamento (o equipamento trabalha sozinho)",
    parcial: "Parcial (a pessoa atua no início ou no fim)"
  };
  var NIVEIS_ETAPA = NIVEIS_PROFISSIONAIS;
  var NOMES_NIVEL = NOMES_NIVEL_PROFISSIONAL;
  var SENSOS_5S = ["utilizacao", "organizacao", "higiene", "padronizacao", "disciplina"];
  var NOMES_SENSO = {
    utilizacao: "Utilização",
    organizacao: "Organização",
    higiene: "Higiene",
    padronizacao: "Padronização",
    disciplina: "Disciplina"
  };
  var ESCOPOS_APOIO = ["ambiente", "equipamento", "utensilio", "ingrediente"];
  var NOMES_ESCOPO_5S = { ambiente: "Ambiente", equipamento: "Equipamentos", utensilio: "Utensílios", ingrediente: "Ingredientes" };
  var MODOS_TEMPO_5S = ["fixo", "por_ciclo"];
  var minutosDo5S = (a, ciclos) => a.tempoModo === "por_ciclo" ? a.tempoMin * Math.max(1, ciclos) : a.tempoMin;
  var nomeDo5S = (a) => `${NOMES_SENSO[a.senso]} · ${NOMES_ESCOPO_5S[a.escopo]}${a.tipo ? ` (${a.tipo})` : ""}`;
  var UNIDADES_CAPACIDADE = ["KG", "LT", "UN", "UTS"];
  var AUTOMATICAS = ["pre_pesagem", "separar_bases"];
  var PROCESSO_DA_AUTOMATICA = { pre_pesagem: "proc-pre-pesar", separar_bases: "proc-separar-bases" };
  var MODOS_TEMPO = ["fixo", "por_unidade", "por_ciclo"];
  var NOMES_MODO_TEMPO = {
    fixo: { titulo: "Fixo", detalhe: "Independente da quantidade pedida" },
    por_unidade: { titulo: "Por unidade", detalhe: "Multiplica pela quantidade pedida" },
    por_ciclo: { titulo: "Por ciclo", detalhe: "A cada tantas unidades (de X até Y)" }
  };
  function vezesDoTempo(modo, ciclos, quantidade) {
    if (modo === "fixo") return 1;
    if (modo === "por_unidade") return Math.max(0, Number(quantidade) || 0);
    return Math.max(1, ciclos);
  }
  var bensComTempo = (e) => e.bens.filter((b) => b.tempoMin != null && b.acompanhamento != null);
  function temTempoPorCiclo(e) {
    const bens = bensComTempo(e);
    const doTempo = bens.length ? bens.some((b) => (b.tempoModo ?? "por_ciclo") === "por_ciclo") : e.tempoModo === "por_ciclo";
    return doTempo || e.apoio.some((a) => a.tempoModo === "por_ciclo");
  }
  function itensPorTipo(estrutura, produto) {
    const bases = estrutura.filter((x) => produto(x.produtoId)?.base);
    const insumos = estrutura.filter((x) => !produto(x.produtoId)?.base && x.componenteId !== COMPONENTE_EMBALAGEM);
    return { insumos, bases };
  }
  function etapaVazia(id) {
    return {
      id,
      automatica: null,
      processoId: null,
      processoAntigo: null,
      alvoComponenteId: null,
      localId: null,
      instrucao: "",
      faixaDe: null,
      faixaAte: null,
      gargalo: false,
      capacidadeMin: null,
      capacidadeMax: null,
      capacidadeUnidade: null,
      tempoMin: 0,
      tempoModo: "por_ciclo",
      acompanhamento: "com",
      minutosPresos: null,
      nivelMinimo: null,
      cargoKey: null,
      cargoNome: null,
      cargosAlternativos: [],
      itens: [],
      bens: [],
      apoio: []
    };
  }
  function sincronizarAutomaticas(etapas, estrutura, produto, novoId) {
    const { insumos, bases } = itensPorTipo(estrutura, produto);
    let manuais = etapas.filter((e) => !e.automatica);
    const auto = (tipo, itens) => {
      if (!itens.length) return [];
      let antes = etapas.find((e) => e.automatica === tipo);
      if (!antes && manuais[0]?.processoId === PROCESSO_DA_AUTOMATICA[tipo]) {
        antes = manuais[0];
        manuais = manuais.slice(1);
      }
      const base = antes ?? etapaVazia(novoId(tipo));
      return [{ ...base, automatica: tipo, processoId: PROCESSO_DA_AUTOMATICA[tipo], processoAntigo: null, alvoComponenteId: null, itens: itens.map((x) => x.id) }];
    };
    return [...auto("pre_pesagem", insumos), ...auto("separar_bases", bases), ...manuais];
  }
  var arred = (n, casas = 3) => {
    const f = 10 ** casas;
    return Math.round((n + Number.EPSILON) * f) / f;
  };
  function gramasDoItem(x, p) {
    const u = String(x.unidade || "").toUpperCase();
    if (u === "KG") return x.quantidade * 1e3;
    if (u === "G") return x.quantidade;
    const densidade = p && Number(p.densidade) > 0 ? Number(p.densidade) : 1;
    if (u === "LT" || u === "L") return x.quantidade * 1e3 * densidade;
    if (u === "ML") return x.quantidade * densidade;
    if (u === "UN" && p && Number(p.quantidadeIndividual) > 0) {
      const ui = String(p.unidadeIndividual || "").toUpperCase();
      if (ui === "G") return x.quantidade * Number(p.quantidadeIndividual);
      if (ui === "KG") return x.quantidade * Number(p.quantidadeIndividual) * 1e3;
    }
    if (u === "UN" && p && Number(p.pesoUnidadeG) > 0) return x.quantidade * Number(p.pesoUnidadeG);
    return null;
  }
  function pesoBruto(estrutura, produto) {
    let g = 0;
    const faltam = [];
    for (const x of estrutura) {
      if (x.componenteId === COMPONENTE_EMBALAGEM) continue;
      const p = produto(x.produtoId);
      const v = gramasDoItem(x, p);
      if (v == null) faltam.push(p?.nome ?? x.produtoId);
      else g += v;
    }
    return { kg: arred(g / 1e3), faltam };
  }
  function perdaDeCoccao(brutoKg, finalKg) {
    if (!(Number(brutoKg) > 0) || finalKg == null || !(Number(finalKg) >= 0)) return null;
    const b = Number(brutoKg);
    const kg = arred(b - Number(finalKg));
    return { kg, pct: arred(kg / b, 4) };
  }
  function cicloDeBases(produtoId, produtosDaEstrutura, estruturaDe) {
    const visitados = /* @__PURE__ */ new Set();
    const busca = (id, caminho) => {
      if (id === produtoId) return [...caminho, id];
      if (visitados.has(id)) return null;
      visitados.add(id);
      for (const filho of estruturaDe(id)) {
        const r = busca(filho, [...caminho, id]);
        if (r) return r;
      }
      return null;
    };
    for (const id of new Set(produtosDaEstrutura)) {
      const r = busca(id, [produtoId]);
      if (r) return r;
    }
    return null;
  }
  var positivo = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
  var naoNegativo = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
  function validarFichaTecnica(f, ctx) {
    const prod = ctx.produto(f.produtoId);
    if (!prod) return "Escolha o produto da ficha.";
    if (!ctx.fabricado(f.produtoId)) return "Ficha técnica é de produto de fabricação própria.";
    if (!f.nome.trim()) return 'Dê um nome à ficha (ex.: "Do zero", "Com kit").';
    if (!positivo(f.rende)) return "Informe quantas unidades a ficha rende.";
    if (f.producaoDe != null && !naoNegativo(f.producaoDe)) return "A produção mínima não pode ser negativa.";
    if (f.producaoAte != null && !naoNegativo(f.producaoAte)) return "A produção máxima não pode ser negativa.";
    if (f.producaoDe != null && f.producaoAte != null && f.producaoDe > f.producaoAte) return 'A produção "de" não pode ser maior que "até".';
    if (f.pesoFinalKg != null && !naoNegativo(f.pesoFinalKg)) return "O peso final não pode ser negativo.";
    if (f.pesoUnitarioG != null && !positivo(f.pesoUnitarioG)) return "O peso por unidade deve ser maior que zero (ou deixe em branco).";
    if (f.porcaoG != null && !positivo(f.porcaoG)) return "A porção da tabela nutricional deve ser maior que zero (ou deixe em branco).";
    if (f.padrao && !f.ativa) return "A ficha padrão precisa estar ativa.";
    if (!f.estrutura.length) return "A ficha precisa de ao menos um ingrediente na estrutura.";
    const ids = /* @__PURE__ */ new Set();
    for (const [i, x] of f.estrutura.entries()) {
      const n = "Estrutura, linha " + (i + 1) + ": ";
      if (ids.has(x.id)) return n + "linha repetida.";
      ids.add(x.id);
      const c = ctx.componentes.find((k) => k.id === x.componenteId);
      if (!c) return n + "escolha o componente.";
      const p = ctx.produto(x.produtoId);
      if (!p) return n + "escolha o item (insumo ou produto base).";
      if (x.produtoId === f.produtoId) return n + "o produto não pode entrar na própria ficha.";
      if (COMPONENTES_SO_BASE.includes(x.componenteId) && !p.base) return n + c.nome.toLowerCase() + " é sempre um produto base (com ficha própria).";
      if (x.ingredienteId && ctx.ingrediente) {
        const ing = ctx.ingrediente(x.ingredienteId);
        if (!ing) return n + "o ingrediente (nome comum) não existe mais.";
        if (p.base) return n + "produto base entra pelo próprio produto, não pelo nome comum.";
        const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
        const jaEstava = antes && antes.ingredienteId === x.ingredienteId && antes.produtoId === x.produtoId;
        if (!jaEstava && !ing.produtoIds.includes(x.produtoId)) return n + `a marca escolhida não está no nome comum "${ing.nome}".`;
      }
      if (!positivo(x.quantidade)) return n + "a quantidade deve ser maior que zero.";
      const unidadeP = String(p.unidade ?? "").trim().toUpperCase();
      const doCadastro = unidadeP === "L" ? "LT" : unidadeP;
      if (["UN", "KG", "LT"].includes(doCadastro) && String(x.unidade || "").toUpperCase() !== doCadastro) {
        const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
        const jaEstava = antes && antes.produtoId === x.produtoId && String(antes.unidade).toUpperCase() === String(x.unidade).toUpperCase();
        if (!jaEstava) return n + `a unidade vem do cadastro do produto (${doCadastro}).`;
      }
    }
    const ciclo = cicloDeBases(f.produtoId, f.estrutura.map((x) => x.produtoId), ctx.estruturaDe);
    if (ciclo) return "Base dentro de si mesma: " + ciclo.map((id) => ctx.produto(id)?.nome ?? id).join(" › ") + ". Tire o item que fecha o ciclo.";
    if (!f.etapas.length) return "A ficha precisa de ao menos uma etapa.";
    const idsEtapa = /* @__PURE__ */ new Set();
    let gargalos = 0;
    for (const [i, e] of f.etapas.entries()) {
      const n = "Etapa " + (i + 1) + ": ";
      if (idsEtapa.has(e.id)) return n + "etapa repetida.";
      idsEtapa.add(e.id);
      if (!e.automatica && !e.processoId && !e.processoAntigo) return n + "escolha o processo.";
      if (e.processoId && !ctx.catalogo.some((p) => p.id === e.processoId)) return n + "o processo não está no catálogo.";
      if (e.alvoComponenteId && !ctx.componentes.some((k) => k.id === e.alvoComponenteId)) return n + "o componente da etapa não existe.";
      if (e.localId && !ctx.localExiste(e.localId)) return n + "o local não existe mais.";
      if (e.faixaDe != null && !naoNegativo(e.faixaDe)) return n + 'a faixa "de" não pode ser negativa.';
      if (e.faixaAte != null && !naoNegativo(e.faixaAte)) return n + 'a faixa "até" não pode ser negativa.';
      if (e.faixaDe != null && e.faixaAte != null && e.faixaDe > e.faixaAte) return n + 'a faixa "de" não pode ser maior que "até".';
      if (!naoNegativo(e.tempoMin)) return n + "o tempo não pode ser negativo.";
      if (!MODOS_TEMPO.includes(e.tempoModo)) return n + "diga se o tempo é fixo, por unidade ou por ciclo.";
      if (e.acompanhamento === "parcial") {
        if (e.minutosPresos == null || !naoNegativo(e.minutosPresos)) return n + "no acompanhamento parcial, informe quantos minutos a pessoa fica presa.";
        if (e.minutosPresos > e.tempoMin) return n + "os minutos presos não podem passar do tempo da etapa.";
      }
      if (e.capacidadeMin != null && !naoNegativo(e.capacidadeMin)) return n + "a capacidade mínima não pode ser negativa.";
      if (e.capacidadeMax != null && !positivo(e.capacidadeMax)) return n + "a capacidade máxima deve ser maior que zero.";
      if (e.capacidadeMin != null && e.capacidadeMax != null && e.capacidadeMin > e.capacidadeMax) return n + "a capacidade mínima passa da máxima.";
      if ((e.capacidadeMin != null || e.capacidadeMax != null) && !e.capacidadeUnidade) return n + "diga em que a capacidade é medida.";
      for (const it of e.itens) if (!ids.has(it)) return n + "um dos ingredientes da etapa não está na estrutura.";
      if (new Set(e.itens).size !== e.itens.length) return n + "ingrediente repetido na etapa.";
      if (e.bens.filter((b) => b.principal).length > 1) return n + "marque um só equipamento principal.";
      if (new Set(e.bens.map((b) => b.bemId)).size !== e.bens.length) return n + "equipamento repetido.";
      const etapaAntes = ctx.antes?.etapas.find((x) => x.id === e.id);
      for (const b of e.bens) {
        if (!ctx.bemExiste(b.bemId)) return n + "um dos equipamentos não existe mais no Patrimônio.";
        const jaEstava = etapaAntes && etapaAntes.processoId === e.processoId && etapaAntes.bens.some((x) => x.bemId === b.bemId);
        if (b.papel === "equipamento" && e.processoId && !jaEstava && !ctx.processosDoBem(b.bemId).includes(e.processoId)) {
          const nome = ctx.catalogo.find((p) => p.id === e.processoId)?.nome ?? "";
          return n + "o equipamento escolhido não faz " + nome.toLowerCase() + " (Patrimônio › Quais processos este equipamento faz?).";
        }
        if (b.tempoMin != null) {
          if (!naoNegativo(b.tempoMin)) return n + "o tempo de um equipamento não pode ser negativo.";
          if (!b.acompanhamento || !b.tempoModo || !MODOS_TEMPO.includes(b.tempoModo))
            return n + "diga o acompanhamento e se o tempo é fixo, por unidade ou por ciclo.";
          if (b.acompanhamento === "parcial") {
            if (b.minutosPresos == null || !naoNegativo(b.minutosPresos)) return n + "no acompanhamento parcial, informe quanto tempo a pessoa fica presa.";
            if (b.minutosPresos > b.tempoMin) return n + "o tempo preso não pode passar do tempo do equipamento.";
          }
        }
      }
      if (e.gargalo) gargalos++;
      for (const [k, a] of e.apoio.entries()) {
        const q = "5S " + (k + 1) + ": ";
        if (!SENSOS_5S.includes(a.senso)) return n + q + "escolha o senso (utilização, organização, higiene, padronização ou disciplina).";
        if (!naoNegativo(a.tempoMin)) return n + q + "o tempo não pode ser negativo.";
        if (a.escopo === "ambiente" && a.tempoModo !== "fixo") return n + q + "no ambiente o tempo é fixo (não cresce com os ciclos).";
        if (a.escopo === "ambiente" || a.escopo === "ingrediente") {
          if (a.bemIds.length) return n + q + "equipamentos e utensílios só no 5S de equipamentos ou de utensílios.";
        } else {
          const daFicha = new Set(f.etapas.flatMap((x) => x.bens.filter((b) => b.papel === a.escopo).map((b) => b.bemId)));
          if (a.bemIds.some((id) => !daFicha.has(id))) return n + q + "marque só " + (a.escopo === "equipamento" ? "equipamentos" : "utensílios") + " das etapas desta ficha.";
          if (new Set(a.bemIds).size !== a.bemIds.length) return n + q + "bem repetido.";
        }
      }
    }
    if (gargalos > 1) return "Marque um só equipamento principal (gargalo) na ficha.";
    return "";
  }
  var txt2 = (v) => typeof v === "string" ? v.trim() : "";
  var num = (v) => v === null || v === void 0 || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
  var PARTE_PARA_COMPONENTE = { massa: COMPONENTE_MASSA, recheio: COMPONENTE_RECHEIO, cobertura: COMPONENTE_COBERTURA, ingrediente: COMPONENTE_INGREDIENTE };
  function acompanhamentoDeAntes(valor, tempoMin) {
    const v = num(valor) ?? 1;
    if (v >= 1) return { acompanhamento: "com", minutosPresos: null };
    if (v <= 0) return { acompanhamento: "sem", minutosPresos: null };
    return { acompanhamento: "parcial", minutosPresos: arred(tempoMin * v, 2) };
  }
  var maior = (a, b) => a == null ? b : b == null ? a : Math.max(a, b);
  var menor = (a, b) => a == null ? b : b == null ? a : Math.min(a, b);
  function fichaDeAntes(a, ctx) {
    const id = txt2(a.id);
    const produtoId = txt2(a.produtoId);
    const rende = num(a.quantidadeBase);
    if (!id || !produtoId || !ctx.produtoExiste(produtoId) || !(rende != null && rende > 0)) return null;
    const massaBaseId = txt2(a.massaBaseId);
    const pesoUnitarioG = num(a.pesoUnitarioG);
    const estrutura = [];
    const etapas = [];
    const etapasAntigas = Array.isArray(a.etapas) ? a.etapas : [];
    let gargaloUsado = false;
    const reservar = ctx.reservarId ?? ((x) => x);
    etapasAntigas.forEach((e, i) => {
      const idEtapa = reservar(txt2(e.id) || id + "-e" + (i + 1));
      const proc = processoDaEtapa(txt2(e.processo), ctx.catalogo);
      const noCatalogo = ctx.catalogo.some((p) => p.id === proc);
      const itens = [];
      (Array.isArray(e.ingredientes) ? e.ingredientes : []).forEach((x, k) => {
        const pid = txt2(x.produtoId);
        const q = num(x.quantidade);
        if (!pid || !ctx.produtoExiste(pid) || pid === produtoId || !(q != null && q > 0)) return;
        const linha = { id: reservar(idEtapa + "-i" + (k + 1)), componenteId: pid === massaBaseId ? COMPONENTE_MASSA : COMPONENTE_INGREDIENTE, produtoId: pid, quantidade: q, unidade: (txt2(x.unidade) || "KG").slice(0, 10) };
        estrutura.push(linha);
        itens.push(linha.id);
      });
      const recursos = Array.isArray(e.recursos) ? e.recursos : [];
      const linhas = recursos.length ? recursos : [null];
      linhas.forEach((r, k) => {
        const tempoMin = Math.max(0, num(r?.tempoMin) ?? 0);
        const bem = txt2(r?.patrimonioId);
        const nivel = txt2(r?.nivel);
        const gargalo = Boolean(r?.principal) && Boolean(bem) && ctx.bemExiste(bem) && !gargaloUsado;
        if (gargalo) gargaloUsado = true;
        const alternativos = Array.isArray(r?.cargosAlternativos) ? r.cargosAlternativos.map((c) => ({ cargoKey: txt2(c.cargoKey), cargoNome: txt2(c.cargoNome) })).filter((c) => c.cargoKey || c.cargoNome).slice(0, 10) : [];
        const de = maior(num(e.faixaDe), num(r?.faixaDe));
        const ate = menor(num(e.faixaAte), num(r?.faixaAte));
        etapas.push({
          ...etapaVazia(k === 0 ? idEtapa : reservar(idEtapa + "-" + (k + 1))),
          processoId: noCatalogo ? proc : null,
          processoAntigo: noCatalogo ? null : txt2(e.processo) || "sem-processo",
          alvoComponenteId: PARTE_PARA_COMPONENTE[txt2(e.parte)] ?? null,
          localId: txt2(e.localId) && ctx.localExiste(txt2(e.localId)) ? txt2(e.localId) : null,
          instrucao: k === 0 ? txt2(e.instrucao).slice(0, 500) : "",
          // Faixa da etapa cruzada com a da linha; se ficar invertida (nunca valia junto), a linha fica sem faixa própria.
          faixaDe: de != null && ate != null && de > ate ? num(e.faixaDe) : de,
          faixaAte: de != null && ate != null && de > ate ? num(e.faixaAte) : ate,
          gargalo,
          tempoMin,
          ...acompanhamentoDeAntes(r?.acompanhamento, tempoMin),
          nivelMinimo: NIVEIS_ETAPA.includes(nivel) ? nivel : null,
          cargoKey: txt2(r?.cargoKey) || null,
          cargoNome: txt2(r?.cargoNome) || null,
          cargosAlternativos: alternativos,
          itens: k === 0 ? itens : [],
          bens: bem && ctx.bemExiste(bem) ? [{ bemId: bem, papel: "equipamento", principal: true }] : []
        });
      });
    });
    if (massaBaseId && ctx.produtoExiste(massaBaseId) && massaBaseId !== produtoId && !estrutura.some((x) => x.produtoId === massaBaseId) && pesoUnitarioG != null && pesoUnitarioG > 0) {
      estrutura.push({ id: reservar(id + "-massa"), componenteId: COMPONENTE_MASSA, produtoId: massaBaseId, quantidade: arred(rende * pesoUnitarioG / 1e3, 4), unidade: "KG" });
    }
    const pesoFinal = num(a.rendimentoLiquido);
    const porcao = num(a.porcaoG);
    return {
      id,
      produtoId,
      nome: (txt2(a.nome) || "Ficha").slice(0, 60),
      padrao: Boolean(a.padrao) && a.ativa !== false,
      ativa: a.ativa !== false,
      rende,
      producaoDe: num(a.producaoDe),
      producaoAte: num(a.producaoAte),
      pesoFinalKg: pesoFinal != null && pesoFinal >= 0 ? pesoFinal : null,
      pesoUnitarioG: pesoUnitarioG != null && pesoUnitarioG > 0 ? pesoUnitarioG : null,
      porcaoG: porcao != null && porcao > 0 ? porcao : null,
      estrutura,
      etapas
    };
  }
  function comMarcas(f, marcaDe) {
    return {
      ...f,
      estrutura: f.estrutura.map((x) => {
        const marca = x.ingredienteId ? marcaDe(x) : null;
        return marca && marca !== x.produtoId ? { ...x, produtoId: marca } : x;
      })
    };
  }
  function marcaDaLinha(marcas) {
    return (x) => {
      const m = x.ingredienteId ? marcas?.[x.ingredienteId] : void 0;
      if (!m || !m.produtoId || m.origem === "sem_custo") return null;
      if (m.origem === "compra_recente" || m.origem === "compra_antiga") return m.produtoId;
      return m.marcasComCadastro.includes(x.produtoId) ? x.produtoId : m.produtoId;
    };
  }
  var PARTE_DO_COMPONENTE = { [COMPONENTE_MASSA]: "massa", [COMPONENTE_RECHEIO]: "recheio", [COMPONENTE_COBERTURA]: "cobertura", [COMPONENTE_INGREDIENTE]: "ingrediente" };
  function fracaoPresa(e) {
    if (e.acompanhamento === "com") return 1;
    if (e.acompanhamento === "sem" || !e.acompanhamento) return 0;
    return Number(e.tempoMin) > 0 && e.minutosPresos != null ? Math.min(1, e.minutosPresos / Number(e.tempoMin)) : 0;
  }
  function usosDaEtapa(e, ciclos, quantidade) {
    const comTempo = bensComTempo(e);
    const usos = comTempo.length ? comTempo.map((b) => {
      const minutos = Number(b.tempoMin) * vezesDoTempo(b.tempoModo, ciclos, quantidade);
      return { bemId: b.bemId, juntoAnterior: Boolean(b.juntoAnterior), acompanhamento: b.acompanhamento, minutos, presaMin: minutos * fracaoPresa(b) };
    }) : [(() => {
      const minutos = e.tempoMin * vezesDoTempo(e.tempoModo, ciclos, quantidade);
      return { bemId: null, juntoAnterior: false, acompanhamento: e.acompanhamento, minutos, presaMin: minutos * fracaoPresa(e) };
    })()];
    let producaoMin = 0;
    let grupo = 0;
    usos.forEach((u, i) => {
      if (i > 0 && u.juntoAnterior) grupo = Math.max(grupo, u.minutos);
      else {
        producaoMin += grupo;
        grupo = u.minutos;
      }
    });
    producaoMin += grupo;
    return { usos, producaoMin, presaMin: usos.reduce((s, u) => s + u.presaMin, 0) };
  }
  var capacidadeDoMotor = (e) => e.capacidadeMax != null && e.capacidadeMax > 0 && (e.capacidadeUnidade === "KG" || e.capacidadeUnidade === "UN") ? { valor: e.capacidadeMax, unidade: e.capacidadeUnidade } : null;
  var modoNoMotor = (modo, e, doBem) => modo === "fixo" ? { capacidade: null, porCiclo: false } : modo === "por_unidade" ? { capacidade: null, porCiclo: false, porUnidade: true } : { capacidade: capacidadeDoMotor(e), ...doBem ? { porCiclo: true } : {} };
  function fichaParaMotor(ficha, extras = {}) {
    const f = extras.marcaDe ? comMarcas(ficha, extras.marcaDe) : ficha;
    const dono = /* @__PURE__ */ new Map();
    for (const e of f.etapas.filter((x) => !x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
    for (const e of f.etapas.filter((x) => x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
    const massa = f.estrutura.find((x) => x.componenteId === COMPONENTE_MASSA);
    return {
      id: f.id,
      produtoId: f.produtoId,
      nome: f.nome,
      padrao: f.padrao,
      ativa: f.ativa,
      quantidadeBase: f.rende,
      producaoDe: f.producaoDe,
      producaoAte: f.producaoAte,
      rendimentoBruto: extras.pesoBrutoKg ?? null,
      rendimentoLiquido: f.pesoFinalKg,
      pesoUnitarioG: f.pesoUnitarioG,
      porcaoG: f.porcaoG,
      massaBaseId: massa ? massa.produtoId : "",
      etapas: f.etapas.map((e) => {
        const principal = e.bens.find((b) => b.principal) ?? e.bens.find((b) => b.papel === "equipamento") ?? e.bens[0] ?? null;
        const aptos = quemPodeExecutar(extras.cargosLigados ?? [], e.nivelMinimo).aptos;
        const pessoa = { nivel: e.nivelMinimo ?? "", cargosAptos: aptos.map((c) => ({ cargoId: c.id, cargoNome: c.nome })) };
        return {
          id: e.id,
          processo: e.processoId ?? e.processoAntigo ?? "",
          parte: e.alvoComponenteId ? PARTE_DO_COMPONENTE[e.alvoComponenteId] ?? "" : "",
          faixaDe: e.faixaDe,
          faixaAte: e.faixaAte,
          localId: e.localId ?? "",
          instrucao: e.instrucao,
          automatica: e.automatica,
          ingredientes: f.estrutura.filter((x) => dono.get(x.id) === e.id).map((x) => ({ produtoId: x.produtoId, quantidade: x.quantidade, unidade: x.unidade, componenteId: x.componenteId })),
          recursos: [
            // P-97, entrega 4: um recurso por bem com tempo ("junto" roda com o anterior); sem bem com tempo, a etapa vira um recurso (o
            // equipamento principal, ou só mão de obra), como antes. Demanda de 21/12, entrega 3: o modo do tempo vai ao motor (modoNoMotor).
            ...bensComTempo(e).length ? bensComTempo(e).map((b, i) => ({
              patrimonioId: b.bemId,
              tempoMin: Number(b.tempoMin),
              acompanhamento: fracaoPresa(b),
              ...pessoa,
              principal: e.gargalo && b.bemId === principal?.bemId,
              faixaDe: null,
              faixaAte: null,
              ...modoNoMotor(b.tempoModo ?? "por_ciclo", e, true),
              junto: i > 0 && Boolean(b.juntoAnterior)
            })) : [{ patrimonioId: principal ? principal.bemId : "", tempoMin: e.tempoMin, acompanhamento: fracaoPresa(e), ...pessoa, principal: e.gargalo, faixaDe: null, faixaAte: null, ...modoNoMotor(e.tempoModo, e, false) }],
            // P-97, entrega 3: o 5S por ciclo repete como a etapa (a mesma capacidade dá os mesmos lotes no motor); o fixo conta uma vez.
            ...e.apoio.map((a) => ({
              patrimonioId: "",
              tempoMin: a.tempoMin,
              acompanhamento: 1,
              ...pessoa,
              principal: false,
              faixaDe: null,
              faixaAte: null,
              apoio: nomeDo5S(a),
              capacidade: a.tempoModo === "por_ciclo" ? capacidadeDoMotor(e) : null
            }))
          ]
        };
      })
    };
  }
  return __toCommonJS(ficha_tecnica_regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = fichaTecnica;
  root.CicluzFichaTecnica = fichaTecnica;
})(typeof window !== 'undefined' ? window : globalThis);
