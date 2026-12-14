/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/cargos.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-cargos.mjs
 * Regras do cadastro de cargos (novo no fim, desativar sem mudar a posição, nome repetido), escritas uma vez.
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

  // servidor/shared/src/dp/cargos.ts
  var cargos_exports = {};
  __export(cargos_exports, {
    CHAVE_CARGOS: () => CHAVE_CARGOS,
    CHAVE_CARGOS_REFERENCIA: () => CHAVE_CARGOS_REFERENCIA,
    NOMES_NIVEL_PROFISSIONAL: () => NOMES_NIVEL_PROFISSIONAL,
    gravarCargo: () => gravarCargo,
    montarCargos: () => montarCargos,
    mudarSituacao: () => mudarSituacao,
    nivelProfissional: () => nivelProfissional,
    nomeRepetido: () => nomeRepetido
  });

  // servidor/shared/src/nome-sistema.ts
  var PEQUENAS = new Set(
    "a as o os de da das do dos em na nas no nos por para pela pelas pelo pelos com sem sob sobre entre até e ou".split(" ")
  );
  var SIGLAS = new Set(
    "CNT VND RET MER DES PDV CBO CPF CNPJ RG CTPS RH DP TI ASO PIS PASEP NIT UF CEP FGTS INSS IRRF PIX NF NFC NFE ME MEI EPP EIRELI SA".split(
      " "
    )
  );
  function formatarNomeSistema(valor) {
    const texto = String(valor ?? "");
    const misto = texto !== texto.toLocaleUpperCase("pt-BR");
    return texto.replace(/[\p{L}\p{N}]+/gu, (palavra, posicao) => {
      const baixa = palavra.toLocaleLowerCase("pt-BR");
      const alta = palavra.toLocaleUpperCase("pt-BR");
      const antes = texto.slice(0, posicao);
      if (SIGLAS.has(alta) || /^[1-4][mt]$/i.test(palavra) || /^[a-z]$/i.test(palavra) && /categoria\s+$/i.test(antes))
        return alta;
      if (baixa === "a" && /s\.\s?$/i.test(antes)) return alta;
      if (posicao > 0 && PEQUENAS.has(baixa)) return baixa;
      if (misto && palavra === alta && palavra.length >= 2 && palavra.length <= 4 && baixa !== alta) return alta;
      return baixa.charAt(0).toLocaleUpperCase("pt-BR") + baixa.slice(1);
    });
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
  function nivelProfissional(valor) {
    if (typeof valor !== "string") return null;
    const v = valor.trim().toLowerCase();
    return NIVEIS_PROFISSIONAIS.includes(v) ? v : null;
  }

  // servidor/shared/src/dp/cargos.ts
  var CHAVE_CARGOS = "cicluz-cargos-v1";
  var CHAVE_CARGOS_REFERENCIA = "cicluz-cargos-referencia-v1";
  var textoDe = (valor) => typeof valor === "string" ? valor : "";
  var ehObjeto = (valor) => !!valor && typeof valor === "object" && !Array.isArray(valor);
  function montarCargos(catalogo, locais, alteracoes) {
    const lista = [];
    locais.forEach((bruto, i) => {
      if (!ehObjeto(bruto) || typeof bruto["nome"] !== "string") return;
      const dados = bruto;
      const chave = `local:${i}`;
      lista.push({ chave, id: textoDe(dados.id) || chave, origem: "local", nome: formatarNomeSistema(textoDe(dados.nome)), inativo: dados.inativo === true, dados });
    });
    catalogo.forEach((base, i) => {
      const alteracao = alteracoes[String(i)];
      const dados = ehObjeto(alteracao?.data) ? alteracao.data : base;
      const chave = `ref:${i}`;
      lista.push({ chave, id: chave, origem: "referencia", nome: formatarNomeSistema(textoDe(dados.nome)), inativo: alteracao?.deleted === true, dados });
    });
    return lista;
  }
  var comparavel = (nome) => formatarNomeSistema(nome.trim()).toLocaleLowerCase("pt-BR");
  function nomeRepetido(nome, cargos, chave) {
    const alvo = comparavel(nome);
    if (cargos.some((c) => c.chave === chave && c.inativo)) return false;
    return !!alvo && cargos.some((c) => c.chave !== chave && !c.inativo && c.nome.toLocaleLowerCase("pt-BR") === alvo);
  }
  function gravarCargo(catalogo, locais, alteracoes, chave, dados, novoId) {
    if (chave?.startsWith("ref:")) {
      const i = chave.slice(4);
      const antes = alteracoes[i];
      const base = ehObjeto(antes?.data) ? antes.data : catalogo[Number(i)] ?? {};
      return {
        locais,
        alteracoes: { ...alteracoes, [i]: { ...antes, data: { ...base, ...dados }, deleted: antes?.deleted === true } },
        chave,
        mudouLocais: false,
        mudouAlteracoes: true
      };
    }
    if (chave?.startsWith("local:")) {
      const i = Number(chave.slice(6));
      const antes = ehObjeto(locais[i]) ? locais[i] : {};
      const copia = [...locais];
      copia[i] = { ...antes, ...dados, origem: "local", id: textoDe(antes.id) || novoId() };
      return { locais: copia, alteracoes, chave, mudouLocais: true, mudouAlteracoes: false };
    }
    const novo = { valor: "", ano: "", ...dados, origem: "local", id: novoId() };
    return { locais: [...locais, novo], alteracoes, chave: `local:${locais.length}`, mudouLocais: true, mudouAlteracoes: false };
  }
  function mudarSituacao(locais, alteracoes, chave, inativo) {
    if (chave.startsWith("ref:")) {
      const i2 = chave.slice(4);
      const antes2 = alteracoes[i2] ?? {};
      return { locais, alteracoes: { ...alteracoes, [i2]: { ...antes2, deleted: inativo } }, chave, mudouLocais: false, mudouAlteracoes: true };
    }
    const i = Number(chave.slice(6));
    const antes = ehObjeto(locais[i]) ? locais[i] : null;
    if (!antes) return { locais, alteracoes, chave, mudouLocais: false, mudouAlteracoes: false };
    const copia = [...locais];
    const proximo = { ...antes };
    if (inativo) proximo.inativo = true;
    else delete proximo.inativo;
    copia[i] = proximo;
    return { locais: copia, alteracoes, chave, mudouLocais: true, mudouAlteracoes: false };
  }
  return __toCommonJS(cargos_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzCargosRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
