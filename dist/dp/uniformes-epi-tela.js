/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/uniformes-epi-tela.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Uniformes: os campos do CA na peça EPI, a célula do estoque, os avisos da entrega e a linha do comprovante (bloco 07d).
 * Publica window.CicluzUniformEpiTela.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/uniformes-epi-tela.ts
  var root = typeof window !== "undefined" ? window : globalThis;
  var R = () => root.CicluzUniformEpi;
  var el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== void 0) n.textContent = text;
    return n;
  };
  var ehEpi = (u) => !!(u && R() && R().ehEpi(u.category));
  var temCa = (ca) => !!(ca && ca.caNumero);
  function campos(f, u, ca) {
    if (!R() || !ehEpi(u) && !temCa(ca)) return null;
    const numero = f("Nº do CA (EPI)", el("input"));
    numero.type = "text";
    numero.inputMode = "numeric";
    numero.autocomplete = "off";
    numero.placeholder = "Ex.: 41987";
    numero.value = ca && ca.caNumero || "";
    numero.addEventListener("input", () => {
      numero.value = numero.value.replace(/\D/g, "").slice(0, 6);
    });
    const validade = f("Validade do CA", el("input"));
    validade.type = "date";
    validade.value = ca && ca.caValidade || "";
    const nota = el("small", "uniforms-ref-note", "Preencha o nº e a validade do CA juntos, ou deixe os dois vazios.");
    nota.id = "uniformes-epi-nota-" + String(u.id).replace(/\W/g, "");
    for (const c of [numero, validade]) c.setAttribute("aria-describedby", nota.id);
    (validade.closest("label") || validade).after(nota);
    return { numero, validade };
  }
  function ler(c) {
    if (!c) return { ca: void 0 };
    const ca = { caNumero: c.numero.value.trim() || null, caValidade: c.validade.value || null };
    const erros = R().errosDoCa(ca);
    return erros.length ? { erro: erros.join(" ") } : { ca };
  }
  function celula(u, ca, hoje) {
    const td = el("td", null, u.category);
    if (!ehEpi(u)) return td;
    const s = R().situacaoDoCa(ca, hoje);
    td.append(
      el("small", "uniforms-ref-note uniformes-epi-ca" + (s === "valido" ? "" : " tom-atencao"), R().textoDoCa(ca, hoje))
    );
    return td;
  }
  function avisos(tipo, ids, data, pecaDe, caDe) {
    if (!R() || tipo !== "ENTREGUE" && tipo !== "VENDIDO" || !data) return [];
    return ids.map((id) => {
      const u = pecaDe(id);
      return ehEpi(u) ? R().avisoDaEntrega(u.name, caDe(id), data) : null;
    }).filter(Boolean);
  }
  function quadroDeAvisos(lista) {
    if (!lista.length) return null;
    const box = el("div", "uniformes-epi-avisos tom-atencao");
    for (const t of lista) box.append(el("p", null, t));
    return box;
  }
  var linhas = (u, ca) => ehEpi(u) ? [R().linhaDoComprovante(ca)] : [];
  var tela = { campos, ler, celula, avisos, quadroDeAvisos, linhas, ehEpi };
  root.CicluzUniformEpiTela = tela;
})();
