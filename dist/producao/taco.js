/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/taco.ts
 * Gerar de novo: node servidor/scripts/gerar-taco.mjs
 * Tabela TACO e ingredientes da ficha técnica: regras puras (leitura, busca, conferência e importação do CSV).
 */
(function (root) {
  'use strict';
"use strict";
var taco = (() => {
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

  // servidor/shared/src/producao/taco.ts
  var taco_exports = {};
  __export(taco_exports, {
    NOMES: () => NOMES,
    RESUMO: () => RESUMO,
    buscar: () => buscar,
    completo: () => completo,
    itensDe: () => itensDe,
    lerCsv: () => lerCsv,
    modeloCsv: () => modeloCsv,
    porCodigo: () => porCodigo,
    resumo: () => resumo,
    semAcento: () => semAcento,
    validarIngrediente: () => validarIngrediente,
    valorTexto: () => valorTexto
  });
  var semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR").trim();
  var RESUMO = [
    ["kcal", "Valor energético", "kcal"],
    ["carboidrato", "Carboidratos", "g"],
    ["proteina", "Proteínas", "g"],
    ["lipideos", "Gorduras totais", "g"],
    ["saturados", "Gorduras saturadas", "g"],
    ["fibra", "Fibra alimentar", "g"],
    ["sodio", "Sódio", "mg"]
  ];
  var NOMES = {
    umidade: "Umidade",
    kcal: "Energia",
    kj: "Energia",
    proteina: "Proteína",
    lipideos: "Lipídeos",
    colesterol: "Colesterol",
    carboidrato: "Carboidrato",
    fibra: "Fibra alimentar",
    cinzas: "Cinzas",
    calcio: "Cálcio",
    magnesio: "Magnésio",
    manganes: "Manganês",
    fosforo: "Fósforo",
    ferro: "Ferro",
    sodio: "Sódio",
    potassio: "Potássio",
    cobre: "Cobre",
    zinco: "Zinco",
    retinol: "Retinol",
    re: "RE",
    rae: "RAE",
    tiamina: "Tiamina",
    riboflavina: "Riboflavina",
    piridoxina: "Piridoxina",
    niacina: "Niacina",
    vitaminaC: "Vitamina C",
    saturados: "Saturados",
    monoinsaturados: "Monoinsaturados",
    poliinsaturados: "Poli-insaturados"
  };
  function itensDe(tabela) {
    if (!tabela || !Array.isArray(tabela.linhas) || !Array.isArray(tabela.colunas))
      return [];
    return tabela.linhas.map((l) => ({
      codigo: l[0],
      descricao: l[1],
      grupo: l[2],
      valores: Object.fromEntries(
        tabela.colunas.map(([k], i) => [
          k,
          l[3 + i] === void 0 ? null : l[3 + i]
        ])
      )
    }));
  }
  function valorTexto(v, unidade) {
    if (v === null || v === void 0 || v === "") return "não analisado";
    if (typeof v === "number")
      return String(v).replace(".", ",") + (unidade ? " " + unidade : "");
    if (v === "Tr") return "traço";
    return String(v);
  }
  var resumo = (item) => item ? RESUMO.map(([k, nome, un]) => [nome, valorTexto(item.valores[k], un)]) : [];
  var completo = (item, colunas) => item ? (colunas || []).map(([k, un]) => [
    (NOMES[k] || k) + (k === "kj" ? " (kJ)" : ""),
    valorTexto(item.valores[k], un)
  ]) : [];
  var porCodigo = (itens, codigo) => (itens || []).find(
    (i) => String(i.codigo) === String(codigo == null ? "" : codigo).trim()
  ) || null;
  function buscar(itens, texto, limite = 30) {
    const t = semAcento(texto);
    if (!t) return (itens || []).slice(0, limite);
    if (/^\d+$/.test(t)) {
      const exato = porCodigo(itens, t);
      return exato ? [exato] : [];
    }
    const partes = t.split(/[\s,]+/).filter(Boolean);
    return (itens || []).filter((i) => {
      const d = semAcento(i.descricao);
      return partes.every((p) => d.includes(p));
    }).slice(0, limite);
  }
  function validarIngrediente(ing, lista, itens) {
    const nome = String(ing && ing.nome || "").trim();
    if (!nome) return "Informe o nome do ingrediente.";
    if (nome.length > 80)
      return "O nome do ingrediente deve ter no máximo 80 caracteres.";
    if ((lista || []).some(
      (x) => x.id !== ing.id && semAcento(x.nome) === semAcento(nome)
    ))
      return "Já existe um ingrediente com este nome.";
    const cod = ing.tacoCodigo;
    if (cod !== null && cod !== void 0 && cod !== "" && !porCodigo(itens, cod))
      return "O código " + String(cod) + " não existe na Tabela TACO em uso.";
    return "";
  }
  function lerCsv(texto, colunasOficiais) {
    const linhas = String(texto || "").replace(new RegExp("^" + String.fromCharCode(65279)), "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (linhas.length < 2)
      return {
        tabela: null,
        erros: [
          "O arquivo está vazio: precisa do cabeçalho e de pelo menos um alimento."
        ]
      };
    const cab = (linhas[0] ?? "").split(";").map((c) => semAcento(c));
    const erros = [];
    ["codigo", "descricao"].forEach((c) => {
      if (!cab.includes(c))
        erros.push('Falta a coluna "' + c + '" no cabeçalho.');
    });
    const unidades = Object.fromEntries(
      (colunasOficiais || []).map(([k, u]) => [semAcento(k), [k, u]])
    );
    const colunas = cab.map((c, i) => {
      const u = unidades[c];
      return u ? { i, chave: u[0], unidade: u[1] } : null;
    }).filter(
      (x) => Boolean(x)
    );
    if (!colunas.length)
      erros.push(
        "Nenhuma coluna de valores reconhecida (ex.: kcal, proteina, lipideos, carboidrato, fibra, sodio)."
      );
    if (erros.length) return { tabela: null, erros };
    const iCod = cab.indexOf("codigo");
    const iDesc = cab.indexOf("descricao");
    const iGrupo = cab.indexOf("grupo");
    const vistos = /* @__PURE__ */ new Set();
    const saida = [];
    linhas.slice(1).forEach((l, n) => {
      const c = l.split(";").map((x) => x.trim());
      const onde = "Linha " + (n + 2) + ": ";
      const cod = c[iCod] ?? "";
      if (!/^\d+$/.test(cod)) {
        erros.push(onde + "o código deve ser um número inteiro.");
        return;
      }
      if (vistos.has(cod)) {
        erros.push(onde + "código " + cod + " repetido.");
        return;
      }
      if (!c[iDesc]) {
        erros.push(onde + "falta a descrição do alimento.");
        return;
      }
      vistos.add(cod);
      const valores = colunas.map(({ i, chave }) => {
        const v = c[i] === void 0 ? "" : c[i];
        if (v === "" || /^na$/i.test(v)) return null;
        if (/^tr$/i.test(v)) return "Tr";
        const num = Number(v.replace(",", "."));
        if (Number.isNaN(num)) {
          erros.push(
            onde + 'valor "' + v + '" inválido na coluna ' + chave + "."
          );
          return null;
        }
        return Math.round(num * 100) / 100;
      });
      saida.push([
        Number(cod),
        c[iDesc],
        iGrupo >= 0 ? c[iGrupo] || "" : "",
        ...valores
      ]);
    });
    if (erros.length) return { tabela: null, erros: erros.slice(0, 12) };
    return {
      tabela: {
        colunas: colunas.map((x) => [x.chave, x.unidade]),
        linhas: saida
      },
      erros: []
    };
  }
  function modeloCsv(tabela) {
    const cols = tabela && tabela.colunas || [];
    const cab = ["codigo", "descricao", "grupo", ...cols.map(([k]) => k)].join(
      ";"
    );
    const l = tabela && tabela.linhas && tabela.linhas[0];
    return cab + "\r\n" + (l ? l.map(
      (v) => v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v)
    ).join(";") + "\r\n" : "");
  }
  return __toCommonJS(taco_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = taco;
  root.CicluzTaco = taco;
})(typeof window !== 'undefined' ? window : globalThis);
