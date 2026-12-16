import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
import { ICONE } from "../../site/icones.ts";
import { criarControle } from "./controle.ts";
import { Formulario } from "./Formulario.tsx";
import { PeriodoTela } from "./PeriodoTela.tsx";

// Monta o Período de Teste (antes dist/trial.js) no site. Duas raízes React com o mesmo controle: o corpo da tela e o <form>, que o
// site leva para a janela de edição e devolve ao fechar (com raiz própria, os eventos dele seguem funcionando lá dentro). O primeiro
// desenho das duas é síncrono, como o do JavaScript antigo, para os ajudantes do site já encontrarem a tela pronta.

export function montarPeriodo() {
  const pecas = pecasDoSite();
  const U = site().CicluzUniformUI;
  if (!pecas || !U) return;
  const P = pecas.pessoas;
  const vista = criarVista(pecas, {
    viewId: "trial-view",
    titulo: "DES - Período de Teste",
    tituloCurto: "Período de Teste",
    grupo: "Lançamentos Colaboradores",
  });

  // O formulário existe só na janela (soJanela do site): escondido na página, com o quadro "Dados do período de teste". No padrão
  // de referência (Novo cliente), em etapas como DES - Exames Ocupacionais (16/12/2026).
  const form = document.createElement("form");
  form.className = "compras-form periodo-guia";
  form.noValidate = true;
  form.dataset["soJanela"] = "1";
  form.dataset["quadro"] = "Dados do período de teste";
  form.hidden = true;
  const ctl = criarControle(P, U, form);
  form.onsubmit = ctl.salvar;

  // Atalho "Novo período" no cabeçalho, ao lado de Voltar e Fechar.
  const novo = document.createElement("button");
  novo.className = "shortcut-circle";
  novo.type = "button";
  novo.onclick = ctl.novo;
  novo.title = "Registrar período de teste";
  novo.setAttribute("aria-label", "Registrar período de teste");
  novo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONE.mais + '"/></svg>';
  vista.view.querySelector(".shortcut-actions")?.append(novo);

  flushSync(() => createRoot(vista.corpo).render(<PeriodoTela ctl={ctl} />));
  // O formulário fica escondido no fim do corpo (só aparece na janela de edição).
  vista.corpo.append(form);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));
  ctl.recalcular();
  // Cada tecla nas datas e nas observações refaz os dias, o prazo e a revisão. Select avisa "input" antes de "change": redesenhar
  // ali voltaria o select controlado ao valor antigo antes de o React ler a escolha.
  form.addEventListener("input", (ev) => {
    if (!(ev.target instanceof HTMLSelectElement)) ctl.recalcular();
  });

  site().showTrial = (o) => {
    vista.mostrar();
    ctl.abrir((o ?? {}) as { personId?: string });
    pecas.normalizeHeaderActions(vista.view);
    void site().CicluzParametrosDp?.atualizar();
  };
  // O aviso do fim da experiência mudou nos Parâmetros da tela: relê o cadastro, que traz o novo número, e a lista se refaz.
  window.addEventListener("cicluz-parametros-dp", (ev) => {
    if ((ev as CustomEvent<{ grupo?: string }>).detail?.grupo === "experiencia") void P.sincronizar();
  });
  // Gravação daqui ou de outro aparelho refaz alertas, lista e histórico.
  window.addEventListener("cicluz-pessoas-atualizadas", () => {
    if (vista.visivel()) ctl.repintar();
  });

  // Indicador do módulo: o cartão do Período de Teste mostra quantos prazos pedem decisão, refeito sempre que a lista de cartões
  // é montada.
  const cartoes = document.getElementById("sector-content");
  if (cartoes)
    new MutationObserver(() => {
      const card = cartoes.querySelector(".section-card[data-target=trial]");
      if (!card || card.querySelector(".people-card-alert")) return;
      P.load();
      const n = P.trialAlerts().length;
      if (!n) return;
      const b = document.createElement("span");
      b.className = "pill p-red people-card-alert";
      b.textContent = n + " alerta" + (n > 1 ? "s" : "") + " de prazo";
      card.querySelector("small")?.after(b);
    }).observe(cartoes, { childList: true, subtree: true });
}
