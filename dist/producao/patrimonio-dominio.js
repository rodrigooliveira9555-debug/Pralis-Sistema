/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/patrimonio-dominio.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-patrimonio.mjs
 * RET - Patrimônios: regras puras do cadastro (listas, normalização, validação por etapa, ciclos de produção), escritas uma vez.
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

  // servidor/shared/src/patrimonio-dominio.ts
  var patrimonio_dominio_exports = {};
  __export(patrimonio_dominio_exports, {
    AVISO_MANUTENCAO_DIAS: () => AVISO_MANUTENCAO_DIAS,
    CATEGORIAS_NOVAS: () => CATEGORIAS_NOVAS,
    CATEGORIAS_PATRIMONIO: () => CATEGORIAS_PATRIMONIO,
    CATEGORIAS_PRODUCAO: () => CATEGORIAS_PRODUCAO,
    CATEGORIAS_TODAS: () => CATEGORIAS_TODAS,
    CATEGORIAS_UTENSILIO: () => CATEGORIAS_UTENSILIO,
    CONSERVACAO: () => CONSERVACAO,
    FORA_DE_DADOS: () => FORA_DE_DADOS,
    LIMITES: () => LIMITES,
    MATERIAIS: () => MATERIAIS,
    METODOS_DEPRECIACAO: () => METODOS_DEPRECIACAO,
    MOTIVOS_BAIXA: () => MOTIVOS_BAIXA,
    NATUREZAS: () => NATUREZAS,
    PROCESSOS_ANTIGOS: () => PROCESSOS_ANTIGOS,
    PROCESSOS_INICIAIS: () => PROCESSOS_INICIAIS,
    RESULTADOS_INSPECAO: () => RESULTADOS_INSPECAO,
    SITUACOES: () => SITUACOES,
    SITUACOES_MANUTENCAO: () => SITUACOES_MANUTENCAO,
    SITUACOES_PECA: () => SITUACOES_PECA,
    SUBGRUPO_INFORMATICA: () => SUBGRUPO_INFORMATICA,
    TECNICAS: () => TECNICAS,
    TECNICAS_OCULTAS: () => TECNICAS_OCULTAS,
    TEMPO_POR: () => TEMPO_POR,
    TIPOS_AQUISICAO: () => TIPOS_AQUISICAO,
    TIPOS_ARQUIVO_DOCUMENTO: () => TIPOS_ARQUIVO_DOCUMENTO,
    TIPOS_ARQUIVO_IMAGEM: () => TIPOS_ARQUIVO_IMAGEM,
    TIPOS_BEM: () => TIPOS_BEM,
    TIPOS_CICLO: () => TIPOS_CICLO,
    TIPOS_DOCUMENTO: () => TIPOS_DOCUMENTO,
    TIPOS_ENERGIA: () => TIPOS_ENERGIA,
    TIPOS_IMAGEM: () => TIPOS_IMAGEM,
    TIPOS_MANUTENCAO: () => TIPOS_MANUTENCAO,
    TIPOS_MOVIMENTACAO: () => TIPOS_MOVIMENTACAO,
    TIPOS_RESPONSABILIDADE: () => TIPOS_RESPONSABILIDADE,
    UNIDADES_CICLO: () => UNIDADES_CICLO,
    UNIDADES_DIMENSAO: () => UNIDADES_DIMENSAO,
    UNIDADES_GAS: () => UNIDADES_GAS,
    UNIDADES_MEDIDA: () => UNIDADES_MEDIDA,
    UNIDADES_PESO: () => UNIDADES_PESO,
    VOLTAGENS: () => VOLTAGENS,
    aplicarBaixa: () => aplicarBaixa,
    bemDaApi: () => bemDaApi,
    bemParaApi: () => bemParaApi,
    camposTecnicos: () => camposTecnicos,
    capacidadeMudou: () => capacidadeMudou,
    chaveMaquina: () => chaveMaquina,
    ciclosDoBem: () => ciclosDoBem,
    criaCiclo: () => criaCiclo,
    dataValida: () => dataValida,
    fatorUtensilio: () => fatorUtensilio,
    maquinaRepetida: () => maquinaRepetida,
    maximoNoUtensilio: () => maximoNoUtensilio,
    mudancas: () => mudancas,
    nomeDoProcesso: () => nomeDoProcesso,
    normalizar: () => normalizar,
    normalizarCiclo: () => normalizarCiclo,
    ordenarProcessos: () => ordenarProcessos,
    prazoRestante: () => prazoRestante,
    prepararBem: () => prepararBem,
    problemasDoBem: () => problemasDoBem,
    processoDaEtapa: () => processoDaEtapa,
    proximaData: () => proximaData,
    proximoNumero: () => proximoNumero,
    r2: () => r2,
    situacaoManutencao: () => situacaoManutencao,
    textoCiclo: () => textoCiclo,
    totaisComponentes: () => totaisComponentes,
    totalPeca: () => totalPeca,
    validar: () => validar,
    validarBem: () => validarBem,
    validarCiclo: () => validarCiclo,
    validarEquivalencias: () => validarEquivalencias,
    valorDoConjunto: () => valorDoConjunto,
    valorTotalAquisicao: () => valorTotalAquisicao
  });
  var CATEGORIAS_PATRIMONIO = [["CIS", "CIS - Estrutura Física"], ["UTS", "UTS - Utensílios e Ferramentas"], ["MAC", "MAC - Máquinas e Equipamentos"], ["MOB", "MOB - Mobiliários / Balcões"], ["VE", "VE - Veículos"]];
  var CATEGORIAS_PRODUCAO = ["MAC", "MOB", "maquina", "equipamento", "mobiliario", "industrial", "cozinha", "refrigeracao", "eletrico", "eletronico"];
  var CATEGORIAS_UTENSILIO = ["UTS", "utensilio"];
  var UNIDADES_MEDIDA = [["UN", "UN - Unidade"], ["KG", "KG - Quilo"], ["LT", "LT - Litro"], ["MT", "MT - Metro"]];
  var UNIDADES_DIMENSAO = [["m", "m"], ["cm", "cm"]];
  var UNIDADES_PESO = [["kg", "kg"], ["g", "g"]];
  var VOLTAGENS = ["110 V", "127 V", "220 V", "220 V bifásico", "220 V trifásico", "380 V", "Bivolt (110/220 V)"];
  var TIPOS_ENERGIA = [["gas", "Gás"], ["eletrica", "Elétrica"], ["solar", "Solar"]];
  var UNIDADES_GAS = [["kg/h", "kg/h"], ["m3/h", "m³/h"]];
  var MATERIAIS = [
    ["Metais", ["Aço inox 304", "Aço inox 316", "Aço carbono", "Aço galvanizado", "Alumínio", "Ferro fundido", "Cobre", "Latão"]],
    ["Plásticos e polímeros", ["Polipropileno", "Polietileno", "PVC", "ABS", "Acrílico", "Policarbonato", "Nylon"]],
    ["Madeiras", ["MDF", "MDP", "Madeira maciça", "Compensado", "Madeira laminada"]],
    ["Outros materiais", ["Vidro", "Vidro temperado", "Borracha", "Silicone", "Cerâmica", "Porcelana", "Concreto", "Granito", "Mármore", "Couro", "Tecido"]]
  ];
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
  var TIPOS_BEM = [["movel", "Bem móvel"], ["imovel", "Bem imóvel"], ["outro", "Outro"]];
  var NATUREZAS = [["tangivel", "Tangível"], ["intangivel", "Intangível"]];
  var SITUACOES = [["ativo", "Ativo"], ["inativo", "Inativo"], ["manutencao", "Em manutenção"], ["estoque", "Em estoque"], ["emprestado", "Emprestado"], ["baixado", "Baixado"]];
  var CONSERVACAO = [["novo", "Novo"], ["excelente", "Excelente"], ["bom", "Bom"], ["regular", "Regular"], ["ruim", "Ruim"], ["inutilizavel", "Inutilizável"]];
  var TIPOS_IMAGEM = [
    ["frontal", "Foto frontal"],
    ["traseira", "Foto traseira"],
    ["lateral", "Foto lateral"],
    ["etiqueta", "Etiqueta patrimonial"],
    ["serie", "Número de série"],
    ["placa", "Placa de identificação"],
    ["componentes", "Foto de componentes"],
    ["avarias", "Foto de avarias"],
    ["outra", "Outras imagens"]
  ];
  var TIPOS_DOCUMENTO = [
    ["nota-fiscal", "Nota fiscal"],
    ["comprovante", "Comprovante de compra"],
    ["garantia", "Certificado de garantia"],
    ["manual", "Manual técnico"],
    ["contrato", "Contrato"],
    ["laudo", "Laudo"],
    ["inspecao", "Certificado de inspeção"],
    ["propriedade", "Documento de propriedade"],
    ["manutencao", "Documento de manutenção"],
    ["outro", "Outros documentos"]
  ];
  var TIPOS_RESPONSABILIDADE = [["uso", "Responsável pelo uso"], ["guarda", "Responsável pela guarda"], ["tecnico", "Responsável técnico"], ["administrativo", "Responsável administrativo"]];
  var TIPOS_MOVIMENTACAO = [
    ["transf-unidade", "Transferência entre unidades"],
    ["transf-setor", "Transferência entre setores"],
    ["responsavel", "Mudança de responsável"],
    ["emprestimo", "Empréstimo"],
    ["devolucao", "Devolução"],
    ["envio-manutencao", "Envio para manutenção"],
    ["retorno-manutencao", "Retorno da manutenção"]
  ];
  var TIPOS_AQUISICAO = [["compra", "Compra"], ["doacao", "Doação"], ["transferencia", "Transferência"], ["producao", "Produção própria"], ["permuta", "Permuta"], ["arrendamento", "Arrendamento"], ["outros", "Outros"]];
  var METODOS_DEPRECIACAO = [["linear", "Linear"], ["outro", "Outro método"], ["nao", "Não depreciável"]];
  var TIPOS_MANUTENCAO = [["preventiva", "Preventiva"], ["corretiva", "Corretiva"], ["preditiva", "Preditiva"], ["inspecao", "Inspeção"], ["calibracao", "Calibração"], ["limpeza", "Limpeza técnica"], ["outros", "Outros"]];
  var SITUACOES_MANUTENCAO = [["agendada", "Agendada"], ["realizada", "Realizada"], ["cancelada", "Cancelada"]];
  var SITUACOES_PECA = [["ativo", "Ativa"], ["substituido", "Substituída"], ["baixado", "Baixada"]];
  var MOTIVOS_BAIXA = [
    ["venda", "Venda"],
    ["doacao", "Doação"],
    ["descarte", "Descarte"],
    ["perda", "Perda"],
    ["furto", "Roubo ou furto"],
    ["sinistro", "Sinistro"],
    ["obsolescencia", "Obsolescência"],
    ["sucateamento", "Sucateamento"],
    ["outros", "Outras baixas"]
  ];
  var RESULTADOS_INSPECAO = [["aprovado", "Aprovado"], ["ressalvas", "Aprovado com ressalvas"], ["reprovado", "Reprovado"], ["pendente", "Pendente"]];
  var TIPOS_ARQUIVO_IMAGEM = ["image/jpeg", "image/png", "image/webp"];
  var TIPOS_ARQUIVO_DOCUMENTO = ["application/pdf", ...TIPOS_ARQUIVO_IMAGEM];
  var LIMITES = { imagens: 20, documentos: 30, tamanhoArquivo: 10 * 1024 * 1024 };
  var TECNICAS = [
    ["fabricante", "Fabricante"],
    ["modeloTecnico", "Modelo técnico"],
    ["serieTecnica", "Número de série"],
    ["anoFabricacao", "Ano de fabricação"],
    ["capacidade", "Capacidade nominal"],
    ["potencia", "Potência"],
    ["voltagem", "Voltagem"],
    ["frequencia", "Frequência elétrica"],
    ["dimensoes", "Dimensões"],
    ["peso", "Peso"],
    ["material", "Material"],
    ["cor", "Cor"],
    ["consumo", "Consumo energético"],
    ["especificacoes", "Especificações técnicas"],
    ["observacoes", "Observações técnicas"]
  ];
  var BASE_TECNICA = ["fabricante", "modeloTecnico", "especificacoes", "observacoes"];
  var TECNICAS_OCULTAS = ["modeloTecnico", "capacidade", "dimensoes", "material", "consumo", "potencia", "serieTecnica", "peso"];
  var POR_CATEGORIA = {
    informatica: ["serieTecnica", "anoFabricacao", "voltagem", "potencia", "consumo", "cor", "peso", "dimensoes"],
    eletronico: ["serieTecnica", "anoFabricacao", "voltagem", "potencia", "consumo", "cor", "peso", "dimensoes"],
    veiculo: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "peso", "cor", "dimensoes"],
    imovel: ["anoFabricacao", "dimensoes", "material", "capacidade"],
    instalacao: ["anoFabricacao", "dimensoes", "material", "capacidade", "potencia", "voltagem"],
    mobiliario: ["dimensoes", "peso", "material", "cor"],
    utensilio: ["dimensoes", "peso", "material", "cor", "capacidade"],
    ferramenta: ["serieTecnica", "peso", "material", "potencia", "voltagem", "dimensoes"],
    seguranca: ["serieTecnica", "anoFabricacao", "voltagem", "potencia", "dimensoes"],
    CIS: ["anoFabricacao", "dimensoes", "material", "capacidade"],
    UTS: ["dimensoes", "peso", "material", "cor", "capacidade"],
    MAC: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso", "material"],
    MOB: ["dimensoes", "peso", "material", "cor"],
    VE: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "peso", "cor", "dimensoes"],
    maquina: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso", "material"],
    equipamento: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso", "material"],
    industrial: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso", "material"],
    cozinha: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso", "material"],
    refrigeracao: ["serieTecnica", "anoFabricacao", "capacidade", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso"],
    eletrico: ["serieTecnica", "anoFabricacao", "potencia", "voltagem", "frequencia", "consumo", "dimensoes", "peso"]
  };
  function camposTecnicos(categoria) {
    const extra = POR_CATEGORIA[categoria];
    if (!extra) return TECNICAS.map(([k]) => k);
    return TECNICAS.map(([k]) => k).filter((k) => BASE_TECNICA.includes(k) || extra.includes(k));
  }
  var txt = (v) => String(v == null ? "" : v).trim();
  var r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  var centavos = (n) => Math.round(Number(n) * 100);
  var dataValida = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return false;
    const a = Number(m[1]);
    const me = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(a, me - 1, d);
    return dt.getFullYear() === a && dt.getMonth() === me - 1 && dt.getDate() === d;
  };
  var naLista = (opcoes, v) => opcoes.some(([id]) => id === v);
  var inclui = (l, v) => l.includes(v);
  var pos = (v) => v > 0;
  var inteiroPositivo = (n) => typeof n === "number" && Number.isInteger(n) && n >= 1;
  var dinheiroRuim = (n) => n != null && !(typeof n === "number" && Number.isFinite(n) && n >= 0);
  var diasEntre = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5);
  var totalPeca = (p) => p && p.valor != null ? r2(centavos(p.valor) * (Number(p.quantidade) || 1) / 100) : null;
  function totaisComponentes(pecas) {
    const l = Array.isArray(pecas) ? pecas : [];
    const sit = (p) => p["situacao"] || "ativo";
    return {
      tipos: l.length,
      unidades: l.reduce((s, p) => s + (inteiroPositivo(Number(p["quantidade"])) ? Number(p["quantidade"]) : 1), 0),
      ativos: l.filter((p) => sit(p) === "ativo").length,
      substituidos: l.filter((p) => sit(p) === "substituido").length,
      valor: r2(l.reduce((s, p) => s + (totalPeca(p) || 0), 0))
    };
  }
  function valorTotalAquisicao(f) {
    const x = f || {};
    return r2((centavos(x.valorAquisicao || 0) + centavos(x.frete || 0) + centavos(x.instalacao || 0) + centavos(x.custosAdicionais || 0) - centavos(x.descontos || 0)) / 100);
  }
  function prazoRestante(inicio, fim, hoje) {
    if (!dataValida(fim) || !dataValida(hoje)) return null;
    const f = fim;
    const h = hoje;
    if (inicio && dataValida(inicio) && h < inicio) return { dias: diasEntre(h, inicio), texto: "Começa em " + diasEntre(h, inicio) + " dia(s)" };
    const d = diasEntre(h, f);
    if (d < 0) return { dias: d, texto: "Vencida há " + Math.abs(d) + " dia(s)" };
    if (d === 0) return { dias: 0, texto: "Vence hoje" };
    return { dias: d, texto: "Vence em " + d + " dia(s)" };
  }
  function proximoNumero(bens, prefixo = "PAT-") {
    const usados = new Set((bens || []).map((b) => txt(b.numeroPatrimonio)));
    let maior2 = 0;
    (bens || []).forEach((b) => {
      const m = new RegExp("^" + prefixo + "(\\d+)$").exec(txt(b.numeroPatrimonio));
      if (m) maior2 = Math.max(maior2, Number(m[1]));
    });
    let n = maior2 + 1;
    let s = prefixo + String(n).padStart(6, "0");
    while (usados.has(s)) {
      n++;
      s = prefixo + String(n).padStart(6, "0");
    }
    return s;
  }
  function criaCiclo(bens, id, filhos) {
    const por = new Map((bens || []).map((b) => [b.id, b]));
    const visto = /* @__PURE__ */ new Set();
    const pilha = [...filhos || []];
    while (pilha.length) {
      const x = pilha.pop();
      if (x === id) return true;
      if (visto.has(x)) continue;
      visto.add(x);
      const b = por.get(x);
      if (b && Array.isArray(b.vinculados)) pilha.push(...b.vinculados);
    }
    return false;
  }
  var valorDoConjunto = (b) => b && b.valor != null ? r2(b.valor) : 0;
  var lista = (v) => Array.isArray(v) ? v : [];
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
    const proprios = lista(b.ciclos).map(normalizarCiclo);
    if (proprios.length) return proprios;
    const cap = b.capacidade;
    if (cap && Number(cap.valor) > 0 && naLista(UNIDADES_CICLO, cap.unidade)) return [normalizarCiclo({ id: "capacidade", tipo: "discreto", unidade: cap.unidade, maximo: cap.valor })];
    return [];
  }
  function validarCiclo(c, { bens = [], n = 1 } = {}) {
    const q = "Ciclo " + n + ": ";
    if (["minimo", "maximo", "tempoMin", "pesoPecaMinG", "pesoPecaMaxG"].some((k) => Number.isNaN(c[k]))) return q + "confira os números (use vírgula para decimais).";
    if (!naLista(TIPOS_CICLO, c.tipo)) return q + "escolha o tipo.";
    if (!c.unidade) return q + "escolha a unidade.";
    if (c.unidade === "UTS") {
      if (!c.utensilioId) return q + "escolha o utensílio.";
      const u = bens.find((x) => x.id === c.utensilioId);
      if (!u) return q + "o utensílio escolhido não existe mais.";
      if (!inclui(CATEGORIAS_UTENSILIO, u.categoria)) return q + "o item escolhido não é um utensílio.";
    }
    if (!pos(c.maximo)) return q + (c.tipo === "continuo" ? "informe quanto produz no tempo do ciclo." : "informe a capacidade máxima.");
    if (c.minimo != null && (c.minimo < 0 || c.minimo > c.maximo)) return q + "o mínimo deve ficar entre zero e o máximo.";
    if (c.tempoMin != null && !(c.tempoMin > 0)) return q + "o tempo deve ser maior que zero.";
    if (c.tipo === "continuo" && !pos(c.tempoMin)) return q + "no contínuo, informe o tempo em que produz o máximo.";
    if (c.pesoPecaMinG != null || c.pesoPecaMaxG != null) {
      if (!pos(c.pesoPecaMinG) || !pos(c.pesoPecaMaxG)) return q + "informe o peso do pedaço de e até (g).";
      if (c.pesoPecaMinG > c.pesoPecaMaxG) return q + 'o peso do pedaço "de" não pode passar do "até".';
    }
    return "";
  }
  var normalizarEquivalencias = (v) => lista(v).filter((e) => e && txt(e["utensilioId"])).map((e) => ({ utensilioId: txt(e["utensilioId"]), quantidade: numOuNulo(e["quantidade"]) }));
  function validarEquivalencias(b, bens = []) {
    const vistos = /* @__PURE__ */ new Set();
    for (const e of lista(b.equivalencias)) {
      if (e.utensilioId === b.id) return "Um utensílio não equivale a ele mesmo.";
      const u = bens.find((x) => x.id === e.utensilioId);
      if (!u) return "Um utensílio da equivalência não existe mais.";
      if (!inclui(CATEGORIAS_UTENSILIO, u.categoria)) return "A equivalência só vale entre utensílios.";
      if (vistos.has(e.utensilioId)) return "O mesmo utensílio aparece duas vezes na equivalência.";
      vistos.add(e.utensilioId);
      if (!pos(e.quantidade)) return "Na equivalência, informe quantos daquele utensílio valem um deste.";
    }
    return "";
  }
  function fatorUtensilio(deId, paraId, bens = []) {
    if (!deId || !paraId) return null;
    if (deId === paraId) return 1;
    const por = (id) => bens.find((x) => x.id === id);
    const de = por(deId);
    const direto = lista(de && de.equivalencias).find((e) => e.utensilioId === paraId);
    if (direto && pos(direto.quantidade)) return direto.quantidade;
    const para = por(paraId);
    const inverso = lista(para && para.equivalencias).find((e) => e.utensilioId === deId);
    if (inverso && pos(inverso.quantidade)) return 1 / inverso.quantidade;
    return null;
  }
  var numBR = (v) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  function textoCiclo(c, nomeBem = () => "") {
    if (!c || !pos(c.maximo)) return "";
    const un = c.unidade === "UTS" ? nomeBem(c.utensilioId) || "utensílio" : (UNIDADES_CICLO.find(([k]) => k === c.unidade) || [void 0, ""])[1];
    const faixa = c.minimo != null && c.minimo > 0 ? numBR(c.minimo) + " a " + numBR(c.maximo) : "até " + numBR(c.maximo);
    const peca = c.pesoPecaMinG != null && c.pesoPecaMaxG != null ? " (pedaço de " + numBR(c.pesoPecaMinG) + " a " + numBR(c.pesoPecaMaxG) + " g)" : "";
    if (c.tipo === "continuo") return "Contínuo: " + faixa + " " + un + " a cada " + numBR(c.tempoMin) + " min" + peca;
    const tempo = c.tempoMin != null ? " · " + numBR(c.tempoMin) + " min " + (c.tempoPor === "unidade" ? "por unidade" : "por ciclo") : "";
    return "Por batida/fornada: " + faixa + " " + un + peca + tempo;
  }
  function maximoNoUtensilio(ciclo, utensilioId, bens = []) {
    if (!ciclo || ciclo.unidade !== "UTS" || !pos(ciclo.maximo)) return null;
    const f = fatorUtensilio(ciclo.utensilioId, utensilioId, bens);
    return f == null ? null : r2(ciclo.maximo * f);
  }
  function normalizar(b) {
    const o = { ...b };
    const inteiro = (v) => txt(v) === "" ? null : Number(v);
    const din = (v) => v == null || txt(v) === "" ? null : r2(Number(v));
    o.nomeMaquina = txt(o.nomeMaquina);
    o.tipoId = txt(o.tipoId);
    o.nomeTecnico = txt(o.nomeTecnico);
    o.descricao = txt(o.descricao);
    o.codigoInterno = txt(o.codigoInterno);
    o.observacoes = txt(o.observacoes);
    o.unidade = txt(o.unidade);
    o.quantidade = inteiro(o.quantidade);
    o.usadoNaProducao = Boolean(o.usadoNaProducao);
    o.informarEspecificacao = Boolean(o.informarEspecificacao);
    o.utensiliosIds = [...new Set(lista(o.utensiliosIds).filter(Boolean))];
    o.ciclos = lista(o.ciclos).map(normalizarCiclo);
    o.equivalencias = normalizarEquivalencias(o.equivalencias);
    o.responsaveis = lista(o.responsaveis).filter((r) => r && (r["colaboradorId"] || txt(r["nome"]))).map((r) => {
      const x = r;
      return { colaboradorId: x["colaboradorId"] || "", nome: txt(x["nome"]), cargo: txt(x["cargo"]) };
    });
    o.materiais = lista(o.materiais).map(txt).filter((m, i, a) => m && a.findIndex((x) => x.toLowerCase() === m.toLowerCase()) === i);
    o.conjunto = Boolean(o.conjunto);
    o.composto = Boolean(o.composto);
    o.vinculados = [...new Set(lista(o.vinculados).filter(Boolean))];
    o.imagens = lista(o.imagens).map((i) => ({ id: i["id"], name: txt(i["name"]), type: i["type"] || "", size: i["size"] || 0, tipo: i["tipo"] || "", principal: Boolean(i["principal"]) })).filter((i) => i.id);
    if (o.imagens.length && !o.imagens.some((i) => i.principal)) o.imagens[0].principal = true;
    if (o.imagens.filter((i) => i.principal).length > 1) {
      let achou = false;
      o.imagens.forEach((i) => {
        if (i.principal && achou) i.principal = false;
        else if (i.principal) achou = true;
      });
    }
    o.documentos = lista(o.documentos).map((d) => ({ id: d["id"], name: txt(d["name"]), type: d["type"] || "", size: d["size"] || 0, tipo: d["tipo"] || "", data: txt(d["data"]), descricao: txt(d["descricao"]) })).filter((d) => d.id);
    o.movimentacoes = lista(o.movimentacoes).map((m) => ({ id: m["id"], tipo: m["tipo"] || "", data: txt(m["data"]), origem: txt(m["origem"]), destino: txt(m["destino"]), responsavel: txt(m["responsavel"]), motivo: txt(m["motivo"]), obs: txt(m["obs"]) }));
    o.manutencoes = lista(o.manutencoes).map((m) => {
      const doc = m["documento"];
      return {
        id: m["id"],
        data: txt(m["data"]),
        tipo: m["tipo"] || "",
        descricao: txt(m["descricao"]),
        responsavel: txt(m["responsavel"]),
        pecas: txt(m["pecas"]),
        custo: din(m["custo"]),
        documento: doc && doc["id"] ? { id: doc["id"], name: txt(doc["name"]), type: doc["type"] || "", size: doc["size"] || 0 } : null,
        // O documento escolhido na manutenção (um dos anexados em Aquisição › Documentos), pelo id. Antes a limpeza o perdia (achado de 09/12/2026).
        documentoId: txt(m["documentoId"]) || (doc && doc["id"] ? String(doc["id"]) : ""),
        proxima: txt(m["proxima"]),
        situacao: m["situacao"] || "realizada"
      };
    });
    o.pecas = lista(o.pecas).map((p) => ({
      ...p,
      codigo: txt(p["codigo"]),
      tipo: txt(p["tipo"]),
      serie: txt(p["serie"]),
      unidade: txt(p["unidade"]),
      quantidade: p["quantidade"] == null || txt(p["quantidade"]) === "" ? 1 : Number(p["quantidade"]),
      situacao: p["situacao"] || "ativo",
      obs: txt(p["obs"]),
      substituidaPor: txt(p["substituidaPor"])
    }));
    return o;
  }
  function validar(b, { bens = [], cnpjValid = () => true, hoje = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), categoriaObrigatoria = true, dadosObrigatorios = false } = {}) {
    const o = b;
    const etapa1 = () => {
      if (!txt(o.nome)) return "Informe o nome simplificado.";
      if (dadosObrigatorios) {
        if (!txt(o.grupoRetId) || !txt(o.subgrupoRetId)) return "Escolha o grupo.";
        if (!txt(o.tipoId)) return "Escolha o tipo.";
        if (!txt(o.numeroPatrimonio)) return "Informe o número do patrimônio (plaqueta).";
        if (!txt(o.descricao)) return "Informe a descrição.";
        if (!txt(o.conservacao)) return "Escolha o estado de conservação.";
        if (!txt(o.situacaoPatrimonial)) return "Escolha a situação patrimonial.";
        if (txt(o.subgrupoRetId) === SUBGRUPO_INFORMATICA && !txt(o.nomeMaquina)) return "Informe o nome da máquina: é obrigatório para bem de Informática.";
      }
      if (!o.categoria && categoriaObrigatoria) return "Escolha a categoria.";
      if (o.capacidade && o.capacidade.valor != null && !pos(o.capacidade.valor)) return "A capacidade de produção deve ser maior que zero.";
      for (const [i, c] of lista(o.ciclos).entries()) {
        const erro = validarCiclo(c, { bens, n: i + 1 });
        if (erro) return erro;
      }
      const erroEq = validarEquivalencias(o, bens);
      if (erroEq) return erroEq;
      for (const u of lista(o.utensiliosIds)) {
        if (u === o.id) return "Um patrimônio não pode usar a si mesmo como utensílio.";
        if (!bens.some((x) => x.id === u)) return "Um utensílio selecionado não existe mais.";
      }
      const t = o.tecnicas || {};
      const dm = o.dimensoesFisicas;
      if (dm) {
        if (dm.unidade && !naLista(UNIDADES_DIMENSAO, dm.unidade)) return "Unidade das dimensões inválida.";
        for (const [k, rot] of [["altura", "A altura"], ["largura", "A largura"], ["profundidade", "A profundidade"], ["peso", "O peso"]]) if (dm[k] != null && !(typeof dm[k] === "number" && pos(dm[k]))) return rot + " deve ser um número maior que zero.";
        if (dm.pesoUnidade && !naLista(UNIDADES_PESO, dm.pesoUnidade)) return "Unidade do peso inválida.";
      }
      if (lista(o.materiais).some((m) => m.length > 80)) return "O nome de cada material deve ter no máximo 80 caracteres.";
      if (o.energia && !inclui(["nenhuma", "gas", "eletrica", "solar"], o.energia)) return "Tipo de energia inválido.";
      const g = o.consumoGas;
      if (g && g.valor != null) {
        if (!(typeof g.valor === "number" && g.valor > 0)) return "O consumo de gás por hora deve ser um número maior que zero.";
        if (!naLista(UNIDADES_GAS, g.unidade)) return "Escolha a unidade do consumo de gás (kg/h ou m³/h).";
      }
      if (o.potenciaW != null && !(typeof o.potenciaW === "number" && o.potenciaW > 0)) return "A potência elétrica deve ser um número maior que zero.";
      if (t.anoFabricacao && !(Number.isInteger(Number(t.anoFabricacao)) && +t.anoFabricacao >= 1800 && +t.anoFabricacao <= +hoje.slice(0, 4) + 1)) return "Ano de fabricação inválido.";
      const np = txt(o.numeroPatrimonio);
      if (np && bens.some((x) => x.id !== o.id && txt(x.numeroPatrimonio).toLowerCase() === np.toLowerCase())) return "Já existe um bem com o número de patrimônio " + np + ".";
      if (dinheiroRuim(o.valor)) return "O valor do patrimônio não pode ser negativo.";
      if (o.quantidade != null && !inteiroPositivo(o.quantidade)) return "A quantidade deve ser um número inteiro a partir de 1.";
      if (o.quantidade != null && !txt(o.unidade)) return "Informe a unidade de medida da quantidade.";
      if (o.tipoBem && !naLista(TIPOS_BEM, o.tipoBem)) return "Tipo de bem inválido.";
      if (o.natureza && !naLista(NATUREZAS, o.natureza)) return "Natureza inválida.";
      if (o.situacaoPatrimonial && !naLista(SITUACOES, o.situacaoPatrimonial)) return "Situação patrimonial inválida.";
      if (o.conservacao && !naLista(CONSERVACAO, o.conservacao)) return "Estado de conservação inválido.";
      if (o.dataCadastro && !dataValida(o.dataCadastro)) return "Data de cadastro inválida.";
      if (o.situacaoPatrimonial === "baixado" && !(o.baixa && o.baixa.motivo && dataValida(o.baixa.data))) return "Para marcar como baixado, registre a baixa patrimonial (motivo e data) pelo botão Baixar da lista ou da ficha.";
      return "";
    };
    const etapa2 = () => {
      if (o.imagens.length > LIMITES.imagens) return "No máximo " + LIMITES.imagens + " imagens por patrimônio.";
      for (const i of o.imagens) {
        if (i.tipo && !naLista(TIPOS_IMAGEM, i.tipo)) return "Tipo de imagem inválido.";
        if (i.type && !TIPOS_ARQUIVO_IMAGEM.includes(i.type)) return "A imagem " + i.name + " não está em um formato aceito (JPEG, PNG ou WebP).";
        if (i.size > LIMITES.tamanhoArquivo) return "A imagem " + i.name + " passa de 10 MB.";
      }
      if (o.documentos.length > LIMITES.documentos) return "No máximo " + LIMITES.documentos + " documentos por patrimônio.";
      for (const d of o.documentos) {
        if (d.tipo && !naLista(TIPOS_DOCUMENTO, d.tipo)) return "Tipo de documento inválido.";
        if (d.type && !TIPOS_ARQUIVO_DOCUMENTO.includes(d.type)) return "O documento " + d.name + " não está em um formato aceito (PDF, JPEG, PNG ou WebP).";
        if (d.size > LIMITES.tamanhoArquivo) return "O documento " + d.name + " passa de 10 MB.";
        if (d.data && !dataValida(d.data)) return "Data inválida no documento " + d.name + ".";
      }
      return "";
    };
    const etapa3 = () => {
      const l = o.localizacao || {};
      if (txt(l.cnpj) && !cnpjValid(l.cnpj)) return "O CNPJ da empresa proprietária é inválido.";
      const r = o.responsavel || {};
      const idsResp = /* @__PURE__ */ new Set();
      for (const x of o.responsaveis || []) {
        if (!txt(x.nome)) return "Há um responsável sem nome.";
        if (x.colaboradorId) {
          if (idsResp.has(x.colaboradorId)) return "O responsável " + x.nome + " está repetido.";
          idsResp.add(x.colaboradorId);
        }
      }
      if (r.tipo && !naLista(TIPOS_RESPONSABILIDADE, r.tipo)) return "Tipo de responsabilidade inválido.";
      if (r.dataAtribuicao && !dataValida(r.dataAtribuicao)) return "Data de atribuição do responsável inválida.";
      let anterior = "";
      for (const m of o.movimentacoes) {
        if (!naLista(TIPOS_MOVIMENTACAO, m.tipo)) return "Escolha o tipo de cada movimentação.";
        if (!dataValida(m.data)) return "Data inválida em uma movimentação.";
        if (m.data > hoje) return "A data de uma movimentação não pode ser futura.";
        if (anterior && m.data < anterior) return "As movimentações precisam estar em ordem cronológica.";
        anterior = m.data;
      }
      return "";
    };
    const etapa4 = () => {
      const ids = /* @__PURE__ */ new Set();
      for (const p of o.pecas) {
        if (!txt(p.nome)) return "Informe o nome de cada peça (ou remova a linha).";
        if (!inteiroPositivo(p.quantidade)) return "Na peça " + p.nome + ", a quantidade deve ser um número inteiro a partir de 1.";
        if (p.quantidade > 1 && !txt(p.unidade)) return "Na peça " + p.nome + ", informe a unidade de medida.";
        if (!naLista(SITUACOES_PECA, p.situacao || "ativo")) return "Situação inválida na peça " + p.nome + ".";
        if (txt(p.codigo)) {
          const k = p.codigo.toLowerCase();
          if (ids.has(k)) return "O código " + p.codigo + " está repetido nas peças.";
          ids.add(k);
        }
      }
      if (o.composto && !o.vinculados.length) return "";
      for (const v of o.vinculados) {
        if (v === o.id) return "Um patrimônio não pode ser vinculado a ele mesmo.";
        if (!bens.some((x) => x.id === v)) return "Um patrimônio vinculado não existe mais.";
      }
      if (o.id && criaCiclo(bens, o.id, o.vinculados)) return "Vínculo circular: um dos patrimônios vinculados já contém este.";
      return "";
    };
    const etapa5 = () => {
      const f = o.financeiro || {};
      const c = o.contabil || {};
      const g = o.garantia || {};
      const s = o.seguro || {};
      if (f.tipoAquisicao && !naLista(TIPOS_AQUISICAO, f.tipoAquisicao)) return "Tipo de aquisição inválido.";
      for (const [k, rot] of [["dataAquisicao", "aquisição"], ["dataRecebimento", "recebimento"], ["dataOperacao", "entrada em operação"]]) if (f[k] && !dataValida(f[k])) return "Data de " + rot + " inválida.";
      if (f.dataAquisicao && f.dataRecebimento && f.dataRecebimento < f.dataAquisicao) return "A data de recebimento não pode ser anterior à de aquisição.";
      if (f.dataRecebimento && f.dataOperacao && f.dataOperacao < f.dataRecebimento) return "A entrada em operação não pode ser anterior ao recebimento.";
      for (const [k, rot] of [["valorAquisicao", "valor de aquisição"], ["frete", "frete"], ["instalacao", "instalação"], ["custosAdicionais", "custos adicionais"], ["descontos", "descontos"]]) if (dinheiroRuim(f[k])) return "O " + rot + " não pode ser negativo.";
      if (valorTotalAquisicao(f) < 0) return "Os descontos não podem passar da soma dos valores de aquisição.";
      if (c.metodo && !naLista(METODOS_DEPRECIACAO, c.metodo)) return "Método de depreciação inválido.";
      if (dinheiroRuim(c.valorResidual)) return "O valor residual não pode ser negativo.";
      if (dinheiroRuim(c.valorContabil)) return "O valor contábil não pode ser negativo.";
      if (c.vidaUtilMeses != null && !inteiroPositivo(c.vidaUtilMeses)) return "A vida útil estimada deve ser um número inteiro de meses, a partir de 1.";
      if (c.inicioDepreciacao && !dataValida(c.inicioDepreciacao)) return "Data de início de depreciação inválida.";
      if (g.possui) {
        for (const [k, rot] of [["inicio", "início"], ["fim", "término"]]) if (g[k] && !dataValida(g[k])) return "Data de " + rot + " da garantia inválida.";
        if (g.inicio && g.fim && g.fim < g.inicio) return "O término da garantia não pode ser anterior ao início.";
      }
      if (s.possui) {
        for (const [k, rot] of [["inicio", "início"], ["fim", "término"]]) if (s[k] && !dataValida(s[k])) return "Data de " + rot + " do seguro inválida.";
        if (s.inicio && s.fim && s.fim < s.inicio) return "O término da cobertura do seguro não pode ser anterior ao início.";
        if (dinheiroRuim(s.valorSegurado)) return "O valor segurado não pode ser negativo.";
      }
      return "";
    };
    const etapa6 = () => {
      const m = o.manutencao || {};
      if (m.tipo && !naLista(TIPOS_MANUTENCAO, m.tipo)) return "Tipo de manutenção inválido.";
      if (dinheiroRuim(m.custoEstimado)) return "O custo estimado de manutenção não pode ser negativo.";
      if (o.revisao && o.revisao.ultima && o.revisao.proxima && o.revisao.proxima < o.revisao.ultima) return "A próxima manutenção não pode ser anterior à última.";
      for (const x of o.manutencoes) {
        if (!dataValida(x.data)) return "Data inválida em uma manutenção do histórico.";
        if (!naLista(TIPOS_MANUTENCAO, x.tipo)) return "Escolha o tipo de cada manutenção do histórico.";
        if (!txt(x.descricao)) return "Descreva o serviço de cada manutenção do histórico.";
        if (dinheiroRuim(x.custo)) return "O custo de uma manutenção não pode ser negativo.";
        if (x.proxima && !dataValida(x.proxima)) return "Data da próxima manutenção inválida no histórico.";
        if (!naLista(SITUACOES_MANUTENCAO, x.situacao)) return "Situação inválida em uma manutenção do histórico.";
      }
      const i = o.inspecao || {};
      if (i.resultado && !naLista(RESULTADOS_INSPECAO, i.resultado)) return "Resultado de inspeção inválido.";
      for (const [k, rot] of [["ultima", "última"], ["proxima", "próxima"]]) if (i[k] && !dataValida(i[k])) return "Data da " + rot + " inspeção inválida.";
      if (i.ultima && i.proxima && i.proxima < i.ultima) return "A próxima inspeção não pode ser anterior à última.";
      if (o.baixa) {
        if (!naLista(MOTIVOS_BAIXA, o.baixa.motivo)) return "Motivo de baixa inválido.";
        if (!dataValida(o.baixa.data)) return "Data da baixa inválida.";
      }
      return "";
    };
    return [etapa1(), etapa2(), etapa3(), etapa4(), etapa5(), etapa6()];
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
  var numeroOuNulo = (v) => v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v);
  var intervaloOuNulo = (v) => txt(v) === "" ? null : Number(v);
  var intervaloValido = (n) => n == null || Number.isInteger(n) && n >= 1;
  var dataIsoValida = (iso) => typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(iso + "T12:00:00"));
  var maior = (v, n) => v > n;
  var naoNegativo = (v) => v >= 0;
  function prepararBem(entrada, novoId) {
    const b = { ...entrada, nome: txt(entrada.nome).toLocaleUpperCase("pt-BR") };
    if (b.energia === "nenhuma" || !b.energia) {
      b.energia = "nenhuma";
      b.consumoHora = null;
      b.consumoGas = null;
      b.potenciaW = null;
    }
    if (b.energia === "solar") b.consumoHora = null;
    b.pecas = (Array.isArray(entrada.pecas) ? entrada.pecas : []).map((p) => {
      const ultimaTroca = txt(p.ultimaTroca);
      const intervaloMeses = intervaloOuNulo(p.intervaloMeses);
      const valor = numeroOuNulo(p.valor);
      return {
        id: p.id || novoId("peca"),
        nome: txt(p.nome).toLocaleUpperCase("pt-BR"),
        marca: txt(p.marca),
        modelo: txt(p.modelo),
        fornecedorId: txt(p.fornecedorId),
        grupoDespesaId: txt(p.grupoDespesaId),
        subgrupoDespesaId: txt(p.subgrupoDespesaId),
        valor: valor == null ? null : r2(valor),
        foto: p.foto || null,
        ultimaTroca,
        intervaloMeses,
        proximaTroca: proximaData(ultimaTroca, intervaloMeses) || txt(p.proximaTroca),
        codigo: p.codigo,
        tipo: p.tipo,
        serie: p.serie,
        quantidade: p.quantidade,
        unidade: p.unidade,
        situacao: p.situacao,
        obs: p.obs,
        substituidaPor: p.substituidaPor
      };
    }).filter((p) => p.nome || p.marca || p.modelo || p.fornecedorId || p.grupoDespesaId || p.valor != null || p.foto || p.ultimaTroca || p.intervaloMeses != null || p.proximaTroca);
    const rv = entrada.revisao || {};
    const ultima = txt(rv.ultima);
    const meses = intervaloOuNulo(rv.intervaloMeses);
    const proxima = proximaData(ultima, meses) || txt(rv.proxima);
    b.revisao = ultima || meses != null || proxima ? { ultima, intervaloMeses: meses, proxima } : null;
    const audio = entrada.audio;
    b.audio = audio && audio.id ? { id: audio.id, type: audio.type || "", size: audio.size || 0, seconds: audio.seconds || 0 } : null;
    const n = normalizar(b);
    if (n.situacaoPatrimonial) n.ativo = !["inativo", "baixado"].includes(String(n.situacaoPatrimonial));
    return n;
  }
  function bemDaApi(r) {
    const dados = r.dados && typeof r.dados === "object" && !Array.isArray(r.dados) ? r.dados : {};
    return {
      ...dados,
      id: r.id,
      numeroPatrimonio: r.numero || "",
      nome: r.nome,
      categoria: r.categoria || "",
      situacaoPatrimonial: r.situacao,
      localId: r.localId || "",
      processoIds: [...r.processoIds ?? []],
      utensiliosIds: [...r.utensilioIds ?? []]
    };
  }
  var FORA_DE_DADOS = ["id", "numeroPatrimonio", "nome", "categoria", "situacaoPatrimonial", "localId", "processoIds", "utensiliosIds", "versaoServidor", "pendenciasFicha"];
  var SITUACOES_API = ["ativo", "inativo", "manutencao", "estoque", "emprestado", "baixado"];
  function bemParaApi(b) {
    const dados = {};
    for (const [k, v] of Object.entries(b)) if (!FORA_DE_DADOS.includes(k) && v !== void 0) dados[k] = v;
    const situacao = SITUACOES_API.includes(String(b.situacaoPatrimonial)) ? String(b.situacaoPatrimonial) : b.ativo === false ? "inativo" : "ativo";
    const lista2 = (v) => Array.isArray(v) ? v.map(String) : [];
    return {
      numero: txt(b.numeroPatrimonio) || null,
      nome: txt(b.nome) || "SEM NOME",
      categoria: txt(b.categoria) || null,
      situacao,
      localId: txt(b["localId"]) || null,
      processoIds: lista2(b["processoIds"]),
      utensilioIds: lista2(b.utensiliosIds),
      dados
    };
  }
  function aplicarBaixa(b, pedido, hojeIso, agoraIso) {
    if (!MOTIVOS_BAIXA.some(([k]) => k === pedido.motivo)) return { erro: "Escolha o motivo da baixa." };
    if (!dataValida(pedido.data)) return { erro: "Informe a data da baixa." };
    const data = String(pedido.data);
    if (data > hojeIso) return { erro: "A data da baixa não pode ser futura." };
    const historico = Array.isArray(b["historico"]) ? b["historico"] : [];
    return {
      bem: {
        ...b,
        baixa: { motivo: pedido.motivo, data, observacao: txt(pedido.observacao), registradaEm: agoraIso },
        situacaoPatrimonial: "baixado",
        ativo: false,
        historico: [...historico, { em: agoraIso, campos: ["baixa", "situacaoPatrimonial"] }].slice(-100),
        atualizadoEm: agoraIso
      }
    };
  }
  var chaveMaquina = (v) => txt(v).replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
  function maquinaRepetida(bens, id, nome) {
    const k = chaveMaquina(nome);
    if (!k) return "";
    const outro = bens.find((x) => x.id !== id && chaveMaquina(x.nomeMaquina) === k);
    return outro ? "O nome da máquina " + txt(nome) + ' já está no bem "' + txt(outro.nome) + '". Cada máquina tem um nome só.' : "";
  }
  function problemasDoBem(b, ctx = {}) {
    const bens = ctx.bens ?? [];
    const lista2 = [];
    if (!txt(b.nome)) lista2.push("Informe o nome do bem.");
    if (b.categoria ? !CATEGORIAS_TODAS.some((c) => c[0] === b.categoria) : ctx.categoriaObrigatoria !== false) lista2.push("Escolha a categoria.");
    if (b.valor != null && !naoNegativo(b.valor)) lista2.push("O valor não pode ser negativo.");
    const medidas = b.medidas;
    if (medidas && (!maior(medidas.largura, 0) || !maior(medidas.comprimento, 0))) lista2.push("Preencha largura e comprimento, ou deixe os dois em branco.");
    if (b.consumoHora != null && !maior(b.consumoHora, 0)) lista2.push("O consumo por hora deve ser maior que zero (ou deixe em branco).");
    const np = txt(b.numeroPatrimonio);
    if (np && bens.some((x) => x.id !== b.id && txt(x.numeroPatrimonio) === np)) lista2.push("Já existe um bem com o número de patrimônio " + np + ".");
    const nm = maquinaRepetida(bens, b.id, b.nomeMaquina);
    if (nm) lista2.push(nm);
    const daPeca = (p) => {
      const nome = txt(p.nome);
      if (!p.nome) return "Informe o nome da peça (ou remova a linha).";
      if ([p.ultimaTroca, p.proximaTroca].some((d) => d && !dataIsoValida(d))) return "Data inválida na peça " + nome + ".";
      if (!intervaloValido(p.intervaloMeses)) return "Na peça " + nome + ', "A cada (meses)" deve ser um número inteiro a partir de 1.';
      if (p.valor != null && !naoNegativo(p.valor)) return "Na peça " + nome + ", o valor não pode ser negativo.";
      if (p.foto && !/^data:image\/(jpeg|png|webp);base64,/.test(String(p.foto))) return "Na peça " + nome + ", a imagem não é válida.";
      if (p.subgrupoDespesaId && !p.grupoDespesaId) return "Na peça " + nome + ", escolha o grupo de despesas.";
      return "";
    };
    for (const p of b.pecas) {
      const m = daPeca(p);
      if (m) lista2.push(m);
    }
    const rv = b.revisao;
    if (rv) {
      if ([rv.ultima, rv.proxima].some((d) => d && !dataIsoValida(d))) lista2.push("Data da revisão inválida.");
      else if (!intervaloValido(rv.intervaloMeses)) lista2.push('Na revisão, "A cada (meses)" deve ser um número inteiro a partir de 1.');
    }
    for (const m of validar(b, { ...ctx, categoriaObrigatoria: ctx.categoriaObrigatoria !== false, dadosObrigatorios: Boolean(ctx.dadosObrigatorios) })) if (m) lista2.push(m);
    return lista2;
  }
  var validarBem = (b, ctx = {}) => problemasDoBem(b, ctx)[0] ?? "";
  var IGNORAR = /* @__PURE__ */ new Set(["historico", "atualizadoEm", "criadoEm", "id", "baixasAnteriores"]);
  function mudancas(antes, depois) {
    const chaves = /* @__PURE__ */ new Set([...Object.keys(antes || {}), ...Object.keys(depois || {})]);
    return [...chaves].filter((k) => !IGNORAR.has(k) && JSON.stringify((antes || {})[k] ?? null) !== JSON.stringify((depois || {})[k] ?? null)).sort();
  }
  var formaDaCapacidade = (b) => JSON.stringify({
    ciclos: ciclosDoBem(b).map((c) => [c.tipo, c.unidade, c.utensilioId, c.minimo, c.maximo, c.tempoMin, c.tempoPor, c.pesoPecaMinG, c.pesoPecaMaxG]),
    equivalencias: normalizarEquivalencias(b && b.equivalencias).map((e) => [e.utensilioId, e.quantidade])
  });
  var capacidadeMudou = (antes, depois) => formaDaCapacidade(antes) !== formaDaCapacidade(depois);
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
  function ordenarProcessos(lista2) {
    const ordem = (id) => {
      const i = PROCESSOS_INICIAIS.findIndex(([k]) => k === id);
      return i < 0 ? PROCESSOS_INICIAIS.length : i;
    };
    return [...lista2].sort((a, b) => ordem(a.id) - ordem(b.id) || a.nome.localeCompare(b.nome, "pt-BR"));
  }
  var SUBGRUPO_INFORMATICA = "ret-g0s7";
  return __toCommonJS(patrimonio_dominio_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzPatrimonioDominio = regras;
})(typeof window !== 'undefined' ? window : globalThis);
