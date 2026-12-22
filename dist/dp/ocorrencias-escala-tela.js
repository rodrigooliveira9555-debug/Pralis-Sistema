/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/ocorrencias-escala-tela.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Tipos de Ocorrência: o painel da escada por reincidência (ver e editar; só sugere a próxima medida, bloco 08c).
 * Publica window.CicluzOcorrenciasEscalaTela.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/ocorrencias-escala-tela.ts
  var w = window;
  var K = () => w.CicluzOcorrenciasCatalogo;
  var API = () => w.CicluzOcorrenciasCatalogoApi;
  var ACCENT = "var(--section-accent,#ef4444)";
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== void 0) n.textContent = text;
    return n;
  }
  var meses = (n) => n + (n === 1 ? " mês" : " meses");
  function pintar(caixa, aoMudar) {
    const U = w.CicluzUniformUI, e = API() && API().estado();
    caixa.replaceChildren();
    if (!e) {
      caixa.append(el("p", "profiles-note", "Carregando a escada…"));
      return;
    }
    const t = el("table", "uniforms-table"), hr = el("tr");
    for (const h of ["Nível", "Período", "Escada (só sugere)", "Ações"]) hr.append(el("th", null, h));
    const th = el("thead");
    th.append(hr);
    const tb = el("tbody");
    t.append(th, tb);
    for (const nivel of K().NIVEIS_COM_PUNICAO) {
      const esc = e.escala[nivel], rot = K().NIVEL_ROTULO[nivel], tr = el("tr", "tree-leaf");
      const cel = (l, v) => {
        const td = el("td");
        td.dataset["label"] = l;
        if (typeof v === "string") td.textContent = v;
        else td.append(v);
        return td;
      };
      const passos = el("ol", "occurrence-ladder");
      for (const p of esc.passos) passos.append(el("li", null, K().textoDoPasso(p)));
      const acoes = el("td", "uniforms-row-actions");
      acoes.dataset["label"] = "Ações";
      acoes.append(U.iconButton("Ver escada " + rot, U.ICON.eye, () => ver(nivel)));
      if (e.podeEditarEscala)
        acoes.append(U.iconButton("Editar escada " + rot, U.ICON.edit, () => editar(nivel, aoMudar), "is-accent"));
      tr.append(
        cel("Nível", rot + (esc.padrao ? " (padrão)" : "")),
        cel("Período", meses(e.periodos[nivel])),
        cel("Escada (só sugere)", passos),
        acoes
      );
      tb.append(tr);
    }
    const wrap = el("div", "uniforms-table-wrap");
    wrap.append(t);
    caixa.append(
      wrap,
      el(
        "p",
        "profiles-note",
        "O período de cada nível vem dos Parâmetros da reincidência, logo acima. Contam as medidas da mesma pessoa, na mesma categoria e no mesmo nível, dentro do período; canceladas não contam." + (e.podeEditarEscala ? "" : " Editar a escada é de quem edita os Parâmetros do DP.")
      )
    );
  }
  function ver(nivel) {
    const U = w.CicluzUniformUI, e = API().estado(), esc = e.escala[nivel], rot = K().NIVEL_ROTULO[nivel];
    U.dialog("Escada — " + rot, (f, form) => {
      const dl = el("dl", "profiles-info");
      for (const [k, v] of [
        ["Nível", rot],
        ["Período", meses(e.periodos[nivel]) + " (Parâmetros da reincidência)"],
        ...esc.passos.map((p) => [p.passo + "ª medida", K().textoDoPasso(p)]),
        ["Origem", esc.padrao ? "Padrão da especificação" : "Definida pela empresa"]
      ])
        dl.append(el("dt", null, k), el("dd", null, v));
      form.append(
        dl,
        el(
          "p",
          "profiles-note",
          "Depois do último passo, a sugestão repete o último. A decisão é do Departamento Pessoal: nada é aplicado automaticamente."
        )
      );
    });
  }
  function editar(nivel, aoMudar) {
    const cu = w.CicluzComprasUI, e = API().estado(), esc = e.escala[nivel], rot = K().NIVEL_ROTULO[nivel];
    cu.dialogo({
      titulo: "Editar escada — " + rot,
      cor: ACCENT,
      corTexto: "var(--section-text,#9c1c1c)",
      largo: true,
      classe: "compras-form-padrao transferencia-tela",
      rotuloSalvar: "Salvar",
      montar: (form) => {
        const { linhaDe, quadro, secao } = w.CicluzTransferencias.pecas;
        const passos = esc.passos.map((p) => ({ ...p })), lista = el("div"), resumo = el("p", "transferencia-aceite-resumo");
        resumo.setAttribute("role", "status");
        const numero = (v, rotulo) => {
          const i = el("input");
          i.type = "number";
          i.min = "1";
          i.max = "30";
          i.step = "1";
          i.inputMode = "numeric";
          i.value = v === null ? "" : String(v);
          i.setAttribute("aria-label", rotulo);
          return i;
        };
        const temDias = (m) => m === "suspensao" || m === "suspensao_ou_justa_causa";
        function pintarPassos() {
          lista.replaceChildren();
          passos.forEach((p, i) => {
            const med = el("select");
            for (const m of K().MEDIDAS) med.add(new Option(K().MEDIDA_ROTULO[m], m));
            med.value = p.medida;
            const min = numero(p.diasMin, "Dias mínimos do passo " + (i + 1)), max = numero(p.diasMax, "Dias máximos do passo " + (i + 1));
            const linhas = [linhaDe("Medida *", med)];
            if (temDias(p.medida)) linhas.push(linhaDe("Dias de suspensão: de *", min), linhaDe("até *", max));
            med.onchange = () => {
              p.medida = med.value;
              if (temDias(p.medida)) {
                p.diasMin = p.diasMin || 1;
                p.diasMax = p.diasMax || p.diasMin;
              } else p.diasMin = p.diasMax = null;
              pintarPassos();
            };
            min.oninput = () => {
              p.diasMin = min.value === "" ? null : Number(min.value);
              resumir();
            };
            max.oninput = () => {
              p.diasMax = max.value === "" ? null : Number(max.value);
              resumir();
            };
            lista.append(secao(i + 1 + "ª medida", quadro(...linhas)));
          });
          resumir();
        }
        function resumir() {
          resumo.textContent = passos.map((p) => K().textoDoPasso(p)).join(" → ");
        }
        const mais = el("button", "btn secondary", "Adicionar passo"), menos = el("button", "btn ghost", "Remover o último passo");
        mais.type = menos.type = "button";
        mais.onclick = () => {
          if (passos.length >= K().PASSOS_MAX) return;
          passos.push({ passo: passos.length + 1, medida: "justa_causa", diasMin: null, diasMax: null });
          pintarPassos();
        };
        menos.onclick = () => {
          if (passos.length > 1) {
            passos.pop();
            pintarPassos();
          }
        };
        const botoes = el("div", "uniforms-wide actions");
        botoes.append(menos, mais);
        const linhaResumo = el("div", "transferencia-linha transferencia-linha-resumo");
        linhaResumo.append(resumo);
        const corpo = el("div", "transferencia-corpo");
        corpo.append(
          el(
            "p",
            "profiles-note",
            "Período: " + meses(e.periodos[nivel]) + " (muda nos Parâmetros da reincidência, nesta tela). A sugestão conta as medidas anteriores da mesma categoria e nível dentro do período."
          ),
          lista,
          botoes,
          secao(
            "Resumo da escada",
            quadro(linhaResumo),
            el(
              "p",
              "profiles-note",
              "A escada só sugere a próxima medida. Nada é aplicado automaticamente: a decisão é do Departamento Pessoal."
            )
          )
        );
        form.append(corpo);
        pintarPassos();
        return { passos };
      },
      salvar: async (x) => {
        const passos = x.passos.map(
          (p, i) => ({ passo: i + 1, medida: p.medida, diasMin: p.diasMin, diasMax: p.diasMax })
        );
        const erros = K().errosDaEscala(passos);
        if (erros.length) return erros[0];
        const r = await API().gravarEscala(nivel, esc.versao, passos);
        if (r.erro) {
          if (r.codigo !== "CATALOGO_VERSAO") return r.erro;
          await API().ler();
          aoMudar?.();
          cu.avisar("Outro aparelho mudou a escada " + rot + " agora. Abra de novo e refaça a alteração.");
          return void 0;
        }
        aoMudar?.();
        cu.avisar("Escada " + rot + " atualizada.");
        return void 0;
      }
    });
  }
  var tela = { pintar };
  window.CicluzOcorrenciasEscalaTela = tela;
})();
