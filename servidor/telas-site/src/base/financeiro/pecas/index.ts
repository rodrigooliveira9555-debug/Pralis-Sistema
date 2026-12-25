// Peças de formulário do site, window.CicluzTransferencias (era dist/transferencias/pecas.js; migração para TypeScript, 23/12/2026). A tela
// Nova Transferência mora em /novo/transferencias. As peças continuam porque ainda servem telas antigas: DP, Organograma, Uniformes,
// Ocorrências, Documentos, o Design System e os Modelos de Tela. Saem quando essas telas virarem React.
//  - pecas: linha, quadro, seção, chave, aceite e ícones (desde 24/12/2026 no desenho do Novo cliente: fieldset, legend e compras-campo);
//  - padrao, calculadora, quadroAnexar e subirAoAbrir: o padrão de referência (Rodrigo, 14/12/2026), hoje só nos Modelos de Tela;
//  - CicluzComprasUI.identificador: a peça única do Identificador (era dist/compras/identificador.js, 25/12/2026).
import { irPara } from "../porta-lancamentos.ts";
import { opcaoAceite } from "./aceite.ts";
import { quadroAnexar } from "./anexos.ts";
import { calculadora } from "./calculadora.ts";
import { ICONE } from "./icones.ts";
import { identificador } from "./identificador.ts";
import { campoDeData, chave, linha, linhaDe, linhaQueAbre, quadro, secao } from "./linhas.ts";
import { abreAoTocarNaLinha, padrao } from "./padrao.ts";
import { site } from "./site.ts";

/** Data e escolhas que abrem PARA BAIXO, dentro do bloco (Rodrigo, 14/12/2026): ao abrir, a linha sobe até 1/5 da altura da área (sobram 4/5
 *  para o que abriu). Ao recolher, a tela fica onde está. */
function subirAoAbrir(form: HTMLElement) {
  let aberta: Element | null = null;
  const conferir = () => {
    const f = form.querySelector(".compras-folha:not([hidden])");
    if (f === aberta) return;
    aberta = f;
    const l = f?.closest(".compras-campo");
    const area = form.closest("dialog, .view, #sector-view")?.querySelector(".content");
    if (!l || !area) return;
    const topo = area.getBoundingClientRect().top + area.clientHeight / 5;
    area.scrollTo({ top: area.scrollTop + l.getBoundingClientRect().top - topo, behavior: "smooth" });
  };
  form.addEventListener("click", () => setTimeout(conferir, 80));
}

export function ligarPecas() {
  const U = site().CicluzComprasUI;
  if (!U) return;
  Object.assign(U, { identificador });
  Object.assign(window, {
    CicluzTransferencias: {
      abrir: () => irPara("/novo/transferencias"),
      calculadora,
      quadroAnexar,
      padrao,
      subirAoAbrir,
      pecas: {
        linha,
        linhaDe,
        quadro,
        secao,
        chave,
        linhaQueAbre,
        abreAoTocarNaLinha,
        opcaoAceite,
        campoDeData,
        ICONE,
      },
    },
  });
}
