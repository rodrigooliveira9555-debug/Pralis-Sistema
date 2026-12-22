/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/uniformes-devolucao-tela.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Uniformes: os campos da devolução por peça (estado, destino, motivo, contestação) e as linhas do comprovante (bloco 07c).
 * Publica window.CicluzUniformDevolucaoTela.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/uniformes-devolucao-tela.ts
  var R = window.CicluzUniformDevolucao;
  var seq = 0;
  var el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== void 0) n.textContent = text;
    return n;
  };
  var real = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  function aviso(item, origem, salvo) {
    if (!R.pedeMotivo(item.estado)) return { texto: "", bloqueado: false };
    const motivo = R.bloqueio(origem);
    const mesmo = salvo && salvo.estado === item.estado && salvo.quantity === (parseInt(item.quantity, 10) || 0);
    if (mesmo && salvo.percentualSugerido !== null && salvo.percentualSugerido !== void 0)
      return { texto: R.textoDoSugerido({ ...salvo, contestacao: item.contestacao }, origem, real), bloqueado: !!motivo };
    if (motivo)
      return { texto: "Desconto bloqueado: " + motivo + ". A peça fica registrada para apuração.", bloqueado: true };
    return {
      texto: "Ao salvar, o sistema calcula o valor sugerido para apuração (% do parâmetro do DP × valor de venda). Não é desconto automático.",
      bloqueado: false
    };
  }
  function texto(rotulo, valor, max, minimo, aoMudar) {
    const id = "udv-" + ++seq;
    const l = el("label", "uniformes-devolucao-texto"), area = el("textarea"), conta = el("small", "uniformes-devolucao-conta");
    area.id = id;
    area.dataset["textoLivre"] = "1";
    area.maxLength = max;
    area.rows = 2;
    area.value = valor || "";
    if (minimo) area.required = true;
    conta.id = id + "-conta";
    area.setAttribute("aria-describedby", conta.id);
    const pintar = () => {
      const n = R.letras(area.value.trim());
      conta.textContent = minimo && n < minimo ? "Faltam " + (minimo - n) + " letra(s)" : n + "/" + max;
    };
    area.addEventListener("input", () => {
      pintar();
      aoMudar(area.value);
    });
    const nome = el("span", "uniformes-devolucao-rotulo", rotulo);
    nome.id = id + "-nome";
    area.setAttribute("aria-labelledby", nome.id);
    pintar();
    l.append(nome, area, conta);
    return l;
  }
  function campos({
    item,
    nome,
    origem,
    salvo,
    aoMudar
  }) {
    const box = el("div", "uniformes-devolucao");
    const estados = el("fieldset", "uniformes-devolucao-estados"), legenda = el("legend", "uniformes-devolucao-rotulo");
    const dicaN = el(
      "small",
      "uniformes-devolucao-conta",
      "Unidades em estados diferentes? Salve uma devolução para cada estado."
    );
    estados.append(legenda);
    const grupo = "udv-estado-" + ++seq;
    let guardado = { motivo: null, contestacao: null };
    for (const e of R.ESTADOS) {
      const l = el("label", "uniformes-devolucao-estado" + (R.pedeMotivo(e) ? " is-atencao" : "")), r = el("input");
      r.type = "radio";
      r.name = grupo;
      r.value = e;
      r.checked = item.estado === e;
      const nomeId = grupo + "-" + e, rotulo = el("span", null, R.ROTULO_ESTADO[e]), ajuda = el("span", "uniformes-devolucao-ajuda", R.AJUDA_ESTADO[e]);
      rotulo.id = nomeId;
      ajuda.id = nomeId + "-ajuda";
      r.setAttribute("aria-labelledby", nomeId);
      r.setAttribute("aria-describedby", ajuda.id);
      l.append(r, rotulo, ajuda);
      r.addEventListener("change", () => {
        const antes = item.estado;
        item.estado = e;
        if (e === "nao_devolvido") item.destino = null;
        if (!R.pedeMotivo(e)) {
          if (R.pedeMotivo(antes)) guardado = { motivo: item.motivo, contestacao: item.contestacao };
          item.motivo = null;
          item.contestacao = null;
        } else if (!R.pedeMotivo(antes)) {
          item.motivo = item.motivo || guardado.motivo;
          item.contestacao = item.contestacao || guardado.contestacao;
        }
        pintar();
        aoMudar();
      });
      estados.append(l);
    }
    estados.append(dicaN);
    const resto = el("div", "uniformes-devolucao-resto");
    const nota = el("p", "profiles-note uniformes-devolucao-sugerido");
    nota.setAttribute("aria-live", "polite");
    box.append(estados, resto, nota);
    function pintarNota() {
      const a = item.estado ? aviso(item, origem, salvo) : { texto: "Escolha o estado da peça.", bloqueado: false };
      if (nota.textContent !== a.texto) nota.textContent = a.texto;
      nota.classList.toggle("tom-atencao", a.bloqueado);
      nota.hidden = !a.texto;
    }
    function pintarLegenda() {
      const n = Math.max(parseInt(item.quantity, 10) || 1, 1);
      legenda.textContent = (n > 1 ? "Estado das " + n + " unidades de " : "Estado de ") + nome + " *";
      dicaN.hidden = n < 2;
    }
    function pintar() {
      resto.replaceChildren();
      if (item.estado === "nao_devolvido")
        resto.append(
          el(
            "p",
            "profiles-note",
            "Não devolvido não tem destino: a peça sai do que está com a pessoa e não volta ao estoque."
          )
        );
      else if (item.estado) {
        const l = el("label", "uniformes-devolucao-destino"), s = el("select");
        s.required = true;
        s.add(new Option("Selecione o destino", ""));
        for (const d of R.DESTINOS) s.add(new Option(R.ROTULO_DESTINO[d], d));
        s.value = item.destino || "";
        s.addEventListener("change", () => {
          item.destino = s.value || null;
          aoMudar();
        });
        const rotulo = el("span", "uniformes-devolucao-rotulo", "Destino de " + nome + " *"), dica = el("small", "uniformes-devolucao-conta", 'Só "Volta ao estoque" soma ao saldo.');
        rotulo.id = grupo + "-destino";
        dica.id = rotulo.id + "-dica";
        s.setAttribute("aria-labelledby", rotulo.id);
        s.setAttribute("aria-describedby", dica.id);
        l.append(rotulo, s, dica);
        resto.append(l);
      }
      if (R.pedeMotivo(item.estado)) {
        resto.append(
          texto("Motivo de " + nome + " *", item.motivo, R.MOTIVO_MAX, R.MOTIVO_MIN, (v) => {
            item.motivo = v;
          }),
          texto(
            "Contestação do colaborador sobre " + nome + " (se houver)",
            item.contestacao,
            R.CONTESTACAO_MAX,
            0,
            (v) => {
              item.contestacao = v;
              pintarNota();
            }
          )
        );
      }
      resto.hidden = !resto.childElementCount;
      pintarNota();
    }
    pintarLegenda();
    pintar();
    box.atualizar = () => {
      pintarLegenda();
      pintarNota();
    };
    return box;
  }
  function linhas(item, origem, dinheiro) {
    if (!item.estado) return [];
    const out = [
      "◦ Estado: " + (R.ROTULO_ESTADO[item.estado] || item.estado) + (item.destino ? " · Destino: " + (R.ROTULO_DESTINO[item.destino] || item.destino) : "")
    ];
    if (item.motivo) out.push("◦ Motivo: " + item.motivo);
    if (item.contestacao) out.push("◦ Contestação do colaborador: " + item.contestacao);
    const s = R.textoDoSugerido(item, origem, dinheiro);
    if (s) out.push("◦ " + s);
    return out;
  }
  var tela = { campos, linhas };
  if (R) window.CicluzUniformDevolucaoTela = tela;
})();
