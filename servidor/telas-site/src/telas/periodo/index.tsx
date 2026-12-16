import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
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

  // O formulário existe só na janela (soJanela do site): escondido na página, com o quadro "Dados do período de teste".
  const form = document.createElement("form");
  form.className = "form-fields uniforms-form";
  form.noValidate = true;
  form.dataset["soJanela"] = "1";
  form.dataset["quadro"] = "Dados do período de teste";
  form.hidden = true;
  const ctl = criarControle(P, U, form);
  form.onsubmit = ctl.salvar;

  flushSync(() => createRoot(vista.corpo).render(<PeriodoTela ctl={ctl} />));
  vista.corpo.querySelector(":scope>.uniforms-history")!.before(form);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));
  ctl.recalcular();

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
