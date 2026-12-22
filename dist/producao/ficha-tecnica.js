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
    MODOS_TEMPO: () => MODOS_TEMPO,
    NIVEIS_ETAPA: () => NIVEIS_ETAPA,
    NOMES_ACOMPANHAMENTO: () => NOMES_ACOMPANHAMENTO,
    NOMES_MODO_TEMPO: () => NOMES_MODO_TEMPO,
    NOMES_NIVEL: () => NOMES_NIVEL,
    NOMES_TAREFA: () => NOMES_TAREFA,
    NOMES_TIPO_SUBETAPA: () => NOMES_TIPO_SUBETAPA,
    PROCESSO_DA_AUTOMATICA: () => PROCESSO_DA_AUTOMATICA,
    TAREFAS_SUBETAPA: () => TAREFAS_SUBETAPA,
    TIPOS_SUBETAPA: () => TIPOS_SUBETAPA,
    UNIDADES_CAPACIDADE: () => UNIDADES_CAPACIDADE,
    acompanhamentoDeAntes: () => acompanhamentoDeAntes,
    bensDaEtapa: () => bensDaEtapa,
    cicloDeBases: () => cicloDeBases,
    comIngredientes: () => comIngredientes,
    comMarcas: () => comMarcas,
    donosDaEstrutura: () => donosDaEstrutura,
    duracaoPorExtenso: () => duracaoPorExtenso,
    etapaVazia: () => etapaVazia,
    fichaDeAntes: () => fichaDeAntes,
    fichaParaMotor: () => fichaParaMotor,
    fracaoPresa: () => fracaoPresa,
    gramasDoItem: () => gramasDoItem,
    itemVazio: () => itemVazio,
    itensDaEtapa: () => itensDaEtapa,
    itensPorTipo: () => itensPorTipo,
    marcaDaLinha: () => marcaDaLinha,
    mesmoRendimento: () => mesmoRendimento,
    naOrdemDoDesenho: () => naOrdemDoDesenho,
    nomeDaEtapaNoPasso: () => nomeDaEtapaNoPasso,
    nomeDasTarefas: () => nomeDasTarefas,
    passoAPasso: () => passoAPasso,
    perdaDeCoccao: () => perdaDeCoccao,
    pesoBruto: () => pesoBruto,
    sincronizarAutomaticas: () => sincronizarAutomaticas,
    subetapaVazia: () => subetapaVazia,
    temTempoPorCiclo: () => temTempoPorCiclo,
    unidadeDaReceita: () => unidadeDaReceita,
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
  var COMPONENTES_SO_BASE = [
    COMPONENTE_MASSA,
    COMPONENTE_RECHEIO,
    COMPONENTE_COBERTURA
  ];
  var ACOMPANHAMENTOS_ETAPA = ["com", "sem", "parcial"];
  var NOMES_ACOMPANHAMENTO = {
    com: "Com acompanhamento (a pessoa fica a etapa toda)",
    sem: "Sem acompanhamento (o equipamento trabalha sozinho)",
    parcial: "Parcial (a pessoa atua no início ou no fim)"
  };
  var NIVEIS_ETAPA = NIVEIS_PROFISSIONAIS;
  var NOMES_NIVEL = NOMES_NIVEL_PROFISSIONAL;
  var TIPOS_SUBETAPA = [
    "patrimonio",
    "embalagem",
    "limpeza",
    "ingredientes"
  ];
  var NOMES_TIPO_SUBETAPA = {
    patrimonio: "Patrimônio",
    embalagem: "Embalagem",
    limpeza: "Material de limpeza",
    ingredientes: "Ingredientes"
  };
  var TAREFAS_SUBETAPA = [
    "organizar",
    "higienizar",
    "deslocar",
    "conferir"
  ];
  var NOMES_TAREFA = {
    organizar: "Organizar",
    higienizar: "Higienizar",
    deslocar: "Deslocar",
    conferir: "Conferir"
  };
  var UNIDADES_CAPACIDADE = ["KG", "LT", "UN", "UTS"];
  var AUTOMATICAS = ["pre_pesagem", "separar_bases"];
  var PROCESSO_DA_AUTOMATICA = {
    pre_pesagem: "proc-pre-pesar",
    separar_bases: "proc-separar-bases"
  };
  var MODOS_TEMPO = ["fixo", "por_unidade", "por_ciclo"];
  var NOMES_MODO_TEMPO = {
    fixo: { titulo: "Fixo", detalhe: "Independente da quantidade pedida" },
    por_unidade: {
      titulo: "Por unidade",
      detalhe: "Multiplica pela quantidade pedida"
    },
    por_ciclo: {
      titulo: "Por ciclo",
      detalhe: "A cada tantas unidades (de X até Y)"
    }
  };
  function vezesDoTempo(modo, ciclos, quantidade) {
    if (modo === "fixo") return 1;
    if (modo === "por_unidade") return Math.max(0, Number(quantidade) || 0);
    return Math.max(1, ciclos);
  }
  var subetapaVazia = (id, tipo) => ({
    id,
    tipo,
    nivel: null,
    tarefas: [],
    tempoMin: 0,
    tempoModo: "fixo",
    acompanhamento: "com",
    minutosPresos: null,
    juntoAnterior: false,
    observacao: null,
    itens: []
  });
  var itemVazio = () => ({
    bemId: null,
    produtoId: null,
    estruturaId: null,
    quantidade: null,
    unidade: null,
    principal: false
  });
  var naOrdemDoDesenho = (lista) => lista.map((s, i) => [s, i]).sort(
    (a, b) => TIPOS_SUBETAPA.indexOf(a[0].tipo) - TIPOS_SUBETAPA.indexOf(b[0].tipo) || a[1] - b[1]
  ).map(([s]) => s);
  var itensDaEtapa = (e) => [
    ...new Set(
      e.subetapas.filter((s) => s.tipo === "ingredientes").flatMap(
        (s) => s.itens.map((i) => i.estruturaId).filter((x) => Boolean(x))
      )
    )
  ];
  function bensDaEtapa(e) {
    const m = /* @__PURE__ */ new Map();
    for (const s of e.subetapas)
      for (const i of s.itens)
        if (i.bemId) m.set(i.bemId, Boolean(m.get(i.bemId)) || i.principal);
    return [...m].map(([bemId, principal]) => ({ bemId, principal }));
  }
  var temTempoPorCiclo = (e) => e.subetapas.some(
    (s) => s.tempoModo === "por_ciclo" && (s.tempoMin > 0 || s.itens.some((i) => i.produtoId && Number(i.quantidade) > 0))
  );
  var mesmoRendimento = (a, b) => Math.abs(a - b) < 5e-4;
  function unidadeDaReceita(p) {
    const est = String(p?.unidade ?? "").trim().toUpperCase();
    if (est === "KG" || est === "LT") return est;
    if (est === "L") return "LT";
    if (est !== "UN") return null;
    const conteudos = [
      Number(p?.quantidadeIndividual) > 0 ? p?.unidadeIndividual : null,
      p?.transformacao && Number(p.transformacao.quantidade) > 0 ? p.transformacao.unidade : null
    ].map(
      (u) => String(u ?? "").trim().toUpperCase()
    );
    for (const u of conteudos) {
      if (u === "KG" || u === "G") return "KG";
      if (u === "LT" || u === "L" || u === "ML") return "LT";
    }
    return "UN";
  }
  function itensPorTipo(estrutura, produto) {
    const bases = estrutura.filter((x) => produto(x.produtoId)?.base);
    const insumos = estrutura.filter(
      (x) => !produto(x.produtoId)?.base && x.componenteId !== COMPONENTE_EMBALAGEM
    );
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
      cargoKey: null,
      cargoNome: null,
      cargosAlternativos: [],
      subetapas: []
    };
  }
  function comIngredientes(e, estruturaIds, novoId) {
    const itens = estruturaIds.map((estruturaId) => ({
      ...itemVazio(),
      estruturaId
    }));
    const i = e.subetapas.findIndex((s2) => s2.tipo === "ingredientes");
    if (i < 0)
      return itens.length ? {
        ...e,
        subetapas: [
          ...e.subetapas,
          { ...subetapaVazia(novoId(), "ingredientes"), itens }
        ]
      } : e;
    const s = e.subetapas[i];
    const vazia = !itens.length && !(s.tempoMin > 0) && !s.tarefas.length && !s.observacao;
    const subetapas = vazia ? e.subetapas.filter((_, k) => k !== i) : e.subetapas.map((x, k) => k === i ? { ...x, itens } : x);
    return { ...e, subetapas };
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
      const etapa = {
        ...base,
        automatica: tipo,
        processoId: PROCESSO_DA_AUTOMATICA[tipo],
        processoAntigo: null,
        alvoComponenteId: null
      };
      return [
        comIngredientes(
          etapa,
          itens.map((x) => x.id),
          () => etapa.id + "-ing"
        )
      ];
    };
    return [
      ...auto("pre_pesagem", insumos),
      ...auto("separar_bases", bases),
      ...manuais
    ];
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
      if (ui === "KG")
        return x.quantidade * Number(p.quantidadeIndividual) * 1e3;
    }
    if (u === "UN" && p && Number(p.pesoUnidadeG) > 0)
      return x.quantidade * Number(p.pesoUnidadeG);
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
    if (!(Number(brutoKg) > 0) || finalKg == null || !(Number(finalKg) >= 0))
      return null;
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
    if (!ctx.fabricado(f.produtoId))
      return "Ficha técnica é de produto de fabricação própria.";
    if (!f.nome.trim()) return 'Dê um nome à ficha (ex.: "Do zero", "Com kit").';
    if (!positivo(f.rende)) return "Informe quantas unidades a ficha rende.";
    if (ctx.rendimento && !mesmoRendimento(f.rende, ctx.rendimento.quantidade) && !(ctx.antes && mesmoRendimento(f.rende, ctx.antes.rende)))
      return `O rendimento da ficha é o pedido mínimo do Como se pede (${ctx.rendimento.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} ${ctx.rendimento.unidade}).`;
    if (f.producaoDe != null && !naoNegativo(f.producaoDe))
      return "A produção mínima não pode ser negativa.";
    if (f.producaoAte != null && !naoNegativo(f.producaoAte))
      return "A produção máxima não pode ser negativa.";
    if (f.producaoDe != null && f.producaoAte != null && f.producaoDe > f.producaoAte)
      return 'A produção "de" não pode ser maior que "até".';
    if (f.pesoFinalKg != null && !naoNegativo(f.pesoFinalKg))
      return "O peso final não pode ser negativo.";
    if (f.pesoUnitarioG != null && !positivo(f.pesoUnitarioG))
      return "O peso por unidade deve ser maior que zero (ou deixe em branco).";
    if (f.porcaoG != null && !positivo(f.porcaoG))
      return "A porção da tabela nutricional deve ser maior que zero (ou deixe em branco).";
    if (f.padrao && !f.ativa) return "A ficha padrão precisa estar ativa.";
    if (!f.estrutura.length)
      return "A ficha precisa de ao menos um ingrediente na estrutura.";
    const ids = /* @__PURE__ */ new Set();
    for (const [i, x] of f.estrutura.entries()) {
      const n = "Estrutura, linha " + (i + 1) + ": ";
      if (ids.has(x.id)) return n + "linha repetida.";
      ids.add(x.id);
      const c = ctx.componentes.find((k) => k.id === x.componenteId);
      if (!c) return n + "escolha o componente.";
      const p = ctx.produto(x.produtoId);
      if (!p) return n + "escolha o item (insumo ou produto base).";
      if (x.produtoId === f.produtoId)
        return n + "o produto não pode entrar na própria ficha.";
      if (COMPONENTES_SO_BASE.includes(x.componenteId) && !p.base)
        return n + c.nome.toLowerCase() + " é sempre um produto base (com ficha própria).";
      if (x.ingredienteId && ctx.ingrediente) {
        const ing = ctx.ingrediente(x.ingredienteId);
        if (!ing) return n + "o ingrediente (nome comum) não existe mais.";
        if (p.base)
          return n + "produto base entra pelo próprio produto, não pelo nome comum.";
        const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
        const jaEstava = antes && antes.ingredienteId === x.ingredienteId && antes.produtoId === x.produtoId;
        if (!jaEstava && !ing.produtoIds.includes(x.produtoId))
          return n + `a marca escolhida não está no nome comum "${ing.nome}".`;
      }
      if (!positivo(x.quantidade))
        return n + "a quantidade deve ser maior que zero.";
      const doCadastro = unidadeDaReceita(p);
      if (doCadastro && String(x.unidade || "").toUpperCase() !== doCadastro) {
        const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
        const jaEstava = antes && antes.produtoId === x.produtoId && String(antes.unidade).toUpperCase() === String(x.unidade).toUpperCase();
        if (!jaEstava)
          return n + `a unidade vem do cadastro do produto (${doCadastro}).`;
      }
    }
    const ciclo = cicloDeBases(
      f.produtoId,
      f.estrutura.map((x) => x.produtoId),
      ctx.estruturaDe
    );
    if (ciclo)
      return "Base dentro de si mesma: " + ciclo.map((id) => ctx.produto(id)?.nome ?? id).join(" › ") + ". Tire o item que fecha o ciclo.";
    if (!f.etapas.length) return "A ficha precisa de ao menos uma etapa.";
    const idsEtapa = /* @__PURE__ */ new Set();
    let gargalos = 0;
    for (const [i, e] of f.etapas.entries()) {
      const n = "Etapa " + (i + 1) + ": ";
      if (idsEtapa.has(e.id)) return n + "etapa repetida.";
      idsEtapa.add(e.id);
      if (!e.automatica && !e.processoId && !e.processoAntigo)
        return n + "escolha o processo.";
      if (e.processoId && !ctx.catalogo.some((p) => p.id === e.processoId))
        return n + "o processo não está no catálogo.";
      if (e.alvoComponenteId && !ctx.componentes.some((k) => k.id === e.alvoComponenteId))
        return n + "o componente da etapa não existe.";
      if (e.localId && !ctx.localExiste(e.localId))
        return n + "o local não existe mais.";
      if (e.faixaDe != null && !naoNegativo(e.faixaDe))
        return n + 'a faixa "de" não pode ser negativa.';
      if (e.faixaAte != null && !naoNegativo(e.faixaAte))
        return n + 'a faixa "até" não pode ser negativa.';
      if (e.faixaDe != null && e.faixaAte != null && e.faixaDe > e.faixaAte)
        return n + 'a faixa "de" não pode ser maior que "até".';
      if (e.capacidadeMin != null && !naoNegativo(e.capacidadeMin))
        return n + "a capacidade mínima não pode ser negativa.";
      if (e.capacidadeMax != null && !positivo(e.capacidadeMax))
        return n + "a capacidade máxima deve ser maior que zero.";
      if (e.capacidadeMin != null && e.capacidadeMax != null && e.capacidadeMin > e.capacidadeMax)
        return n + "a capacidade mínima passa da máxima.";
      if ((e.capacidadeMin != null || e.capacidadeMax != null) && !e.capacidadeUnidade)
        return n + "diga em que a capacidade é medida.";
      if (e.gargalo) gargalos++;
      const msg = validarSubetapas(e, n, ids, ctx);
      if (msg) return msg;
    }
    if (gargalos > 1)
      return "Marque um só equipamento principal (gargalo) na ficha.";
    return "";
  }
  function validarSubetapas(e, n, estruturaIds, ctx) {
    const idsSub = /* @__PURE__ */ new Set();
    const etapaAntes = ctx.antes?.etapas.find((x) => x.id === e.id);
    const bensAntes = new Set(
      etapaAntes && etapaAntes.processoId === e.processoId ? bensDaEtapa(etapaAntes).map((b) => b.bemId) : []
    );
    const ingredientes = /* @__PURE__ */ new Set();
    let principais = 0;
    for (const [k, s] of e.subetapas.entries()) {
      const q = `${n}sub-etapa ${k + 1} (${NOMES_TIPO_SUBETAPA[s.tipo] ?? s.tipo}): `;
      if (idsSub.has(s.id)) return q + "repetida.";
      idsSub.add(s.id);
      if (!TIPOS_SUBETAPA.includes(s.tipo))
        return q + "escolha Patrimônio, Embalagem, Material de limpeza ou Ingredientes.";
      if (s.nivel != null && !NIVEIS_ETAPA.includes(s.nivel))
        return q + "escolha o nível profissional.";
      if (new Set(s.tarefas).size !== s.tarefas.length || s.tarefas.some((t) => !TAREFAS_SUBETAPA.includes(t)))
        return q + "escolha as tarefas (organizar, higienizar, deslocar, conferir).";
      if (!naoNegativo(s.tempoMin)) return q + "o tempo não pode ser negativo.";
      if (!MODOS_TEMPO.includes(s.tempoModo))
        return q + "diga se o tempo é fixo, por unidade ou por ciclo.";
      if (!ACOMPANHAMENTOS_ETAPA.includes(s.acompanhamento))
        return q + "escolha o acompanhamento.";
      if (s.acompanhamento === "parcial") {
        if (s.minutosPresos == null || !naoNegativo(s.minutosPresos))
          return q + "no acompanhamento parcial, informe quanto tempo a pessoa fica presa.";
        if (s.minutosPresos > s.tempoMin)
          return q + "o tempo preso não pode passar do tempo da sub-etapa.";
      }
      if (s.observacao != null && s.observacao.length > 500)
        return q + "a observação tem no máximo 500 caracteres.";
      const chaves = /* @__PURE__ */ new Set();
      for (const it of s.itens) {
        const quantos = [it.bemId, it.produtoId, it.estruturaId].filter(
          Boolean
        ).length;
        if (quantos !== 1)
          return q + "cada item é um bem, um produto ou um ingrediente.";
        if (it.quantidade != null && !positivo(it.quantidade))
          return q + "a quantidade deve ser maior que zero (ou deixe em branco).";
        if (it.principal && !it.bemId)
          return q + "só um equipamento pode ser o principal.";
        if (it.principal) principais++;
        const chave = it.bemId ?? it.produtoId ?? it.estruturaId ?? "";
        if (chaves.has(chave)) return q + "item repetido.";
        chaves.add(chave);
        if (s.tipo === "patrimonio") {
          if (!it.bemId)
            return q + "no Patrimônio, escolha equipamentos, utensílios ou mobiliário.";
          if (!ctx.bemExiste(it.bemId))
            return q + "um dos itens não existe mais no Patrimônio.";
          const processos = ctx.processosDoBem(it.bemId);
          const doTrabalho = !s.tarefas.length || it.principal;
          if (doTrabalho && e.processoId && processos.length && !processos.includes(e.processoId) && !bensAntes.has(it.bemId)) {
            const nome = ctx.catalogo.find((p) => p.id === e.processoId)?.nome ?? "";
            return q + "o equipamento escolhido não faz " + nome.toLowerCase() + " (Patrimônio › Quais processos este equipamento faz?).";
          }
        } else if (s.tipo === "ingredientes") {
          if (!it.estruturaId)
            return q + "escolha os ingredientes da estrutura da ficha.";
          if (!estruturaIds.has(it.estruturaId))
            return q + "um dos ingredientes não está na estrutura.";
          if (ingredientes.has(it.estruturaId))
            return q + "ingrediente repetido na etapa.";
          ingredientes.add(it.estruturaId);
        } else {
          if (!it.produtoId)
            return q + "escolha os produtos (" + (s.tipo === "embalagem" ? "embalagens" : "material de limpeza") + ").";
          if (!ctx.produto(it.produtoId))
            return q + "um dos produtos não existe mais.";
          if (it.quantidade != null && !it.unidade)
            return q + "diga a unidade da quantidade.";
        }
      }
    }
    if (principais > 1) return n + "marque um só equipamento principal.";
    return "";
  }
  var txt2 = (v) => typeof v === "string" ? v.trim() : "";
  var num = (v) => v === null || v === void 0 || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
  var PARTE_PARA_COMPONENTE = {
    massa: COMPONENTE_MASSA,
    recheio: COMPONENTE_RECHEIO,
    cobertura: COMPONENTE_COBERTURA,
    ingrediente: COMPONENTE_INGREDIENTE
  };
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
    if (!id || !produtoId || !ctx.produtoExiste(produtoId) || !(rende != null && rende > 0))
      return null;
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
        if (!pid || !ctx.produtoExiste(pid) || pid === produtoId || !(q != null && q > 0))
          return;
        const linha = {
          id: reservar(idEtapa + "-i" + (k + 1)),
          componenteId: pid === massaBaseId ? COMPONENTE_MASSA : COMPONENTE_INGREDIENTE,
          produtoId: pid,
          quantidade: q,
          unidade: (txt2(x.unidade) || "KG").slice(0, 10)
        };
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
        const alternativos = Array.isArray(r?.cargosAlternativos) ? r.cargosAlternativos.map((c) => ({
          cargoKey: txt2(c.cargoKey),
          cargoNome: txt2(c.cargoNome)
        })).filter((c) => c.cargoKey || c.cargoNome).slice(0, 10) : [];
        const de = maior(num(e.faixaDe), num(r?.faixaDe));
        const ate = menor(num(e.faixaAte), num(r?.faixaAte));
        const idDaEtapa = k === 0 ? idEtapa : reservar(idEtapa + "-" + (k + 1));
        const comBem = Boolean(bem) && ctx.bemExiste(bem);
        const subetapas = [];
        if (tempoMin > 0 || comBem)
          subetapas.push({
            ...subetapaVazia(reservar(idDaEtapa + "-p"), "patrimonio"),
            nivel: NIVEIS_ETAPA.includes(nivel) ? nivel : null,
            tempoMin,
            tempoModo: "por_ciclo",
            ...acompanhamentoDeAntes(r?.acompanhamento, tempoMin),
            itens: comBem ? [{ ...itemVazio(), bemId: bem, principal: true }] : []
          });
        if (k === 0 && itens.length)
          subetapas.push({
            ...subetapaVazia(reservar(idDaEtapa + "-ing"), "ingredientes"),
            itens: itens.map((estruturaId) => ({ ...itemVazio(), estruturaId }))
          });
        etapas.push({
          ...etapaVazia(idDaEtapa),
          processoId: noCatalogo ? proc : null,
          processoAntigo: noCatalogo ? null : txt2(e.processo) || "sem-processo",
          alvoComponenteId: PARTE_PARA_COMPONENTE[txt2(e.parte)] ?? null,
          localId: txt2(e.localId) && ctx.localExiste(txt2(e.localId)) ? txt2(e.localId) : null,
          instrucao: k === 0 ? txt2(e.instrucao).slice(0, 500) : "",
          // Faixa da etapa cruzada com a da linha; se ficar invertida (nunca valia junto), a linha fica sem faixa própria.
          faixaDe: de != null && ate != null && de > ate ? num(e.faixaDe) : de,
          faixaAte: de != null && ate != null && de > ate ? num(e.faixaAte) : ate,
          gargalo,
          cargoKey: txt2(r?.cargoKey) || null,
          cargoNome: txt2(r?.cargoNome) || null,
          cargosAlternativos: alternativos,
          subetapas
        });
      });
    });
    if (massaBaseId && ctx.produtoExiste(massaBaseId) && massaBaseId !== produtoId && !estrutura.some((x) => x.produtoId === massaBaseId) && pesoUnitarioG != null && pesoUnitarioG > 0) {
      estrutura.push({
        id: reservar(id + "-massa"),
        componenteId: COMPONENTE_MASSA,
        produtoId: massaBaseId,
        quantidade: arred(rende * pesoUnitarioG / 1e3, 4),
        unidade: "KG"
      });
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
      if (m.origem === "compra_recente" || m.origem === "compra_antiga")
        return m.produtoId;
      return m.marcasComCadastro.includes(x.produtoId) ? x.produtoId : m.produtoId;
    };
  }
  var PARTE_DO_COMPONENTE = {
    [COMPONENTE_MASSA]: "massa",
    [COMPONENTE_RECHEIO]: "recheio",
    [COMPONENTE_COBERTURA]: "cobertura",
    [COMPONENTE_INGREDIENTE]: "ingrediente"
  };
  function fracaoPresa(e) {
    if (e.acompanhamento === "com") return 1;
    if (e.acompanhamento === "sem" || !e.acompanhamento) return 0;
    return Number(e.tempoMin) > 0 && e.minutosPresos != null ? Math.min(1, e.minutosPresos / Number(e.tempoMin)) : 0;
  }
  var nomeDasTarefas = (s) => s.tarefas.map((t) => NOMES_TAREFA[t]).join(" · ");
  function duracaoPorExtenso(minutos) {
    const total = Math.round(Math.max(0, minutos) * 60);
    const h = Math.floor(total / 3600);
    const m = Math.floor(total % 3600 / 60);
    const s = total % 60;
    const partes = [
      h ? `${h} h` : "",
      m ? `${m} min` : "",
      s ? `${s} s` : ""
    ].filter(Boolean);
    return partes.length ? partes.join(" ") : "0 min";
  }
  var juntarComE = (lista) => lista.length > 1 ? `${lista.slice(0, -1).join(", ")} e ${lista[lista.length - 1]}` : lista[0] ?? "";
  var IMPERATIVO = {
    organizar: "organize",
    higienizar: "higienize",
    deslocar: "desloque",
    conferir: "confira"
  };
  var QUEM = {
    ajudante: "o ajudante",
    iniciante: "o profissional iniciante",
    intermediario: "o profissional intermediário",
    avancado: "o profissional avançado",
    especialista: "o especialista"
  };
  var O_QUE_SEPARAR = {
    patrimonio: "",
    embalagem: " as embalagens",
    limpeza: " o material de limpeza",
    ingredientes: " os ingredientes"
  };
  var POR_MODO = {
    fixo: "",
    por_unidade: " por unidade",
    por_ciclo: " por ciclo"
  };
  var maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function passoAPasso(nomeDaEtapa, s, nomes) {
    const etapa = `Na etapa de ${nomeDaEtapa.toLocaleLowerCase("pt-BR")}, `;
    const quem = s.nivel ? QUEM[s.nivel] : "quem faz";
    const itens = s.itens.map(
      (i) => i.bemId ? nomes.bem(i.bemId) : i.produtoId ? nomes.produto(i.produtoId) : i.estruturaId ? nomes.linha(i.estruturaId) : ""
    ).filter(Boolean).map((n) => n.toLocaleLowerCase("pt-BR"));
    const tempo = s.tempoMin > 0 ? duracaoPorExtenso(s.tempoMin) + POR_MODO[s.tempoModo] : "";
    const frases = [];
    const maquina = s.acompanhamento === "sem" && !s.tarefas.length && s.itens.some((i) => i.bemId);
    if (maquina) {
      const bens = s.itens.filter((i) => i.bemId).map((i) => nomes.bem(i.bemId).toLocaleLowerCase("pt-BR"));
      frases.push(
        `${etapa}${bens.length > 1 ? `os equipamentos ${juntarComE(bens)} trabalham sozinhos` : `o equipamento ${bens[0]} trabalha sozinho`}${tempo ? `: ${tempo}` : ""}.`
      );
    } else {
      if (itens.length)
        frases.push(
          `${etapa}${quem} deverá separar${O_QUE_SEPARAR[s.tipo]}: ${juntarComE(itens)}.`
        );
      const tarefas = s.tarefas.map((t) => IMPERATIVO[t]);
      if (tarefas.length)
        frases.push(
          itens.length ? `${maiuscula(juntarComE(tarefas))}.` : `${etapa}${quem} deverá ${juntarComE(s.tarefas.map((t) => NOMES_TAREFA[t].toLocaleLowerCase("pt-BR")))}.`
        );
      if (!itens.length && !tarefas.length)
        frases.push(`${etapa}${quem} faz o trabalho da etapa.`);
      if (tempo) frases.push(`Vocês têm ${tempo}.`);
      if (s.acompanhamento === "parcial" && s.minutosPresos != null)
        frases.push(
          `Fique junto ${duracaoPorExtenso(s.minutosPresos)}; o resto o equipamento faz sozinho.`
        );
    }
    if (s.observacao)
      frases.push(
        maiuscula(
          /[.!?]$/.test(s.observacao) ? s.observacao : s.observacao + "."
        )
      );
    return frases.join(" ");
  }
  var nomeDaEtapaNoPasso = (e, nomeDoProcesso) => e.automatica === "pre_pesagem" ? "pré-pesagem" : e.automatica === "separar_bases" ? "separar as bases" : e.processoId ? nomeDoProcesso(e.processoId) : e.processoAntigo ?? "produção";
  function usosDaEtapa(e, ciclos, quantidade) {
    const usos = naOrdemDoDesenho(e.subetapas).map((s) => {
      const minutos = s.tempoMin * vezesDoTempo(s.tempoModo, ciclos, quantidade);
      return {
        subetapaId: s.id,
        tipo: s.tipo,
        nivel: s.nivel,
        tarefas: s.tarefas,
        bemIds: s.itens.map((i) => i.bemId).filter((x) => Boolean(x)),
        juntoAnterior: s.juntoAnterior,
        acompanhamento: s.acompanhamento,
        minutos,
        presaMin: minutos * fracaoPresa(s)
      };
    });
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
    return {
      usos,
      producaoMin,
      presaMin: usos.reduce((s, u) => s + u.presaMin, 0)
    };
  }
  function donosDaEstrutura(etapas) {
    const dono = /* @__PURE__ */ new Map();
    for (const e of etapas.filter((x) => !x.automatica))
      for (const it of itensDaEtapa(e)) if (!dono.has(it)) dono.set(it, e.id);
    for (const e of etapas.filter((x) => x.automatica))
      for (const it of itensDaEtapa(e)) if (!dono.has(it)) dono.set(it, e.id);
    return dono;
  }
  var capacidadeDoMotor = (e) => e.capacidadeMax != null && e.capacidadeMax > 0 && (e.capacidadeUnidade === "KG" || e.capacidadeUnidade === "UN") ? { valor: e.capacidadeMax, unidade: e.capacidadeUnidade } : null;
  var modoNoMotor = (modo, e) => modo === "fixo" ? { capacidade: null, porCiclo: false } : modo === "por_unidade" ? { capacidade: null, porCiclo: false, porUnidade: true } : { capacidade: capacidadeDoMotor(e), porCiclo: true };
  function fichaParaMotor(ficha, extras = {}) {
    const f = extras.marcaDe ? comMarcas(ficha, extras.marcaDe) : ficha;
    const dono = donosDaEstrutura(f.etapas);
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
        const principalDaEtapa = bensDaEtapa(e).find((b) => b.principal)?.bemId ?? null;
        const pessoa = (nivel) => ({
          nivel: nivel ?? "",
          cargosAptos: quemPodeExecutar(
            extras.cargosLigados ?? [],
            nivel
          ).aptos.map((c) => ({ cargoId: c.id, cargoNome: c.nome }))
        });
        const subetapas = naOrdemDoDesenho(e.subetapas);
        return {
          id: e.id,
          processo: e.processoId ?? e.processoAntigo ?? "",
          parte: e.alvoComponenteId ? PARTE_DO_COMPONENTE[e.alvoComponenteId] ?? "" : "",
          faixaDe: e.faixaDe,
          faixaAte: e.faixaAte,
          localId: e.localId ?? "",
          instrucao: e.instrucao,
          automatica: e.automatica,
          ingredientes: f.estrutura.filter((x) => dono.get(x.id) === e.id).map((x) => ({
            produtoId: x.produtoId,
            quantidade: x.quantidade,
            unidade: x.unidade,
            componenteId: x.componenteId
          })),
          // Sem sub-etapa, a etapa ainda entra no motor (um recurso de 0 min), para aparecer no cronograma e nas ordens.
          recursos: subetapas.length ? subetapas.map((s, i) => {
            const bens = s.itens.filter((x) => x.bemId);
            const bem = bens.find((x) => x.principal) ?? bens[0] ?? null;
            const nome = nomeDasTarefas(s);
            return {
              patrimonioId: bem?.bemId ?? "",
              tempoMin: s.tempoMin,
              acompanhamento: fracaoPresa(s),
              ...pessoa(s.nivel),
              principal: e.gargalo && Boolean(bem?.bemId) && bem?.bemId === principalDaEtapa,
              faixaDe: null,
              faixaAte: null,
              ...modoNoMotor(s.tempoModo, e),
              junto: i > 0 && s.juntoAnterior,
              ...nome ? { apoio: nome } : {},
              ...extras.passos ? {
                passo: passoAPasso(
                  nomeDaEtapaNoPasso(e, extras.passos.nomeDoProcesso),
                  s,
                  extras.passos.nomes
                )
              } : {}
            };
          }) : [
            {
              patrimonioId: "",
              tempoMin: 0,
              acompanhamento: 0,
              ...pessoa(null),
              principal: e.gargalo,
              faixaDe: null,
              faixaAte: null,
              capacidade: null,
              porCiclo: false
            }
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
