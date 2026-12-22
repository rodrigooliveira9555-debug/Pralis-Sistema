/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/setor-etapas.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Etapas do ciclo do produto: a janela do lugar na Estrutura e o resumo da linha (bloco 14a; só sugere).
 * Publica window.CicluzSetorEtapas.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/setor-etapas.ts
  var w = window;
  var R = () => w.CicluzSetorEtapasRegras;
  var SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch("/api/dp/setor-etapas" + caminho, {
        method: metodo,
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        ...corpo ? { body: JSON.stringify(corpo) } : {}
      });
      let j = null;
      try {
        j = await r.json();
      } catch {
      }
      if (r.ok) return { ok: true, data: j && j.data };
      return {
        ok: false,
        status: r.status,
        codigo: j && j.code || "",
        erro: j && j.title || "O servidor recusou. Tente de novo."
      };
    } catch {
      return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
    }
  }
  var matriz = null;
  async function resumo(localId) {
    if (!matriz) {
      const r = await pedir("GET", "");
      if (!r.ok) return r.status === 403 ? "Sem acesso" : "";
      matriz = r.data;
    }
    const n = (matriz.setores.find((s) => s.localId === localId)?.etapas || []).length;
    return n ? n + " de " + R().TOTAL_ETAPAS + (n === 1 ? " marcada" : " marcadas") : "Nenhuma marcada";
  }
  async function abrir(o) {
    const U = w.CicluzComprasUI, K = R();
    if (!U || !K) {
      alert("A tela não carregou por completo. Recarregue a página.");
      return;
    }
    const r = await pedir("GET", "/" + encodeURIComponent(o.localId));
    if (!r.ok) {
      U.avisar(
        r.status === 403 ? "Você não tem acesso às etapas do setor." : r.codigo === "DP_SETOR_NAO_ENCONTRADO" ? "Salve o lugar na Estrutura antes de marcar as etapas." : r.erro
      );
      return;
    }
    const dados = r.data, el = U.el;
    const marcadas = new Set(dados.etapas);
    U.dialogo({
      titulo: "Etapas do ciclo do produto",
      subtitulo: dados.nome,
      classe: "compras-form-padrao setor-etapas",
      cor: "var(--section-accent,#ef4444)",
      corTexto: "var(--section-text,#9c1c1c)",
      montar: (form) => {
        const lista = el("div", "setor-etapas-lista");
        K.ETAPAS.forEach((e) => {
          const l = U.interruptor(e.numero + ". " + e.rotulo, marcadas.has(e.numero), e.ajuda);
          l.input.disabled = !dados.podeEditar;
          l.input.onchange = () => {
            if (l.input.checked) marcadas.add(e.numero);
            else marcadas.delete(e.numero);
            pintar();
          };
          lista.append(l);
        });
        const sugeridas = el("ul", "setor-etapas-sugeridas");
        sugeridas.setAttribute("aria-live", "polite");
        const titulo = el("h3", "setor-etapas-titulo", "Atividades sugeridas para as fichas dos cargos deste lugar");
        function pintar() {
          const itens = K.atividadesSugeridas([...marcadas], dados.produtos);
          sugeridas.replaceChildren(
            ...itens.length ? itens.map((a) => {
              const li = el("li", null, a.texto);
              li.append(el("small", "profiles-note", " · " + K.ETAPAS[a.etapa - 1].rotulo));
              return li;
            }) : [el("li", "profiles-note", "Marque as etapas que este lugar executa.")]
          );
        }
        pintar();
        const avisos = [
          U.nota(
            "Só sugere: nada entra sozinho nas fichas, porque nem todo cargo do lugar faz todas as etapas. Grava à parte do cadastro do lugar."
          )
        ];
        if (!dados.podeEditar) avisos.push(U.nota("Você só consulta: marcar as etapas é de quem edita pessoas."));
        if (!dados.produtos.transformar.length && !dados.produtos.venda.length) {
          avisos.push(
            U.nota(
              "Nenhum produto de fabricação própria tem a cozinha neste lugar e nenhum bem de venda daqui tem produtos ligados: as sugestões usam as frases gerais."
            )
          );
        }
        form.append(lista, titulo, sugeridas, ...avisos);
      },
      salvar: dados.podeEditar ? async () => {
        const g = await pedir("PUT", "/" + encodeURIComponent(o.localId), {
          etapas: [...marcadas].sort((a, b) => a - b)
        });
        if (!g.ok) return g.status === 403 ? "Marcar as etapas do setor é de quem edita pessoas." : g.erro;
        matriz = null;
        U.avisar("Etapas do ciclo do produto salvas: " + dados.nome + ".");
        o.aoGravar?.(await resumo(o.localId));
        return void 0;
      } : void 0
    });
  }
  var etapas = { abrir, resumo };
  window.CicluzSetorEtapas = etapas;
})();
