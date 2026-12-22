import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
import { PlanoCargosTela } from "./PlanoCargosTela.tsx";

// Monta o DES - Plano de Cargos (DP item 3.8) e publica window.showPlanoCargos, que o cartão do menu chama. Cada abertura relê do
// servidor. Subir alguém abre o Cadastro Simples da pessoa (window.CicluzSimpleForm, dist/people.js): a troca de posto de sempre.

export function montarPlanoCargos() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const vista = criarVista(pecas, {
    viewId: "plano-cargos-view",
    titulo: "DES - Plano de Cargos",
    tituloCurto: "Plano de Cargos",
    grupo: "Cadastros Geral Colaboradores",
  });
  let abrir = () => {};
  const trocarPosto = (id: string) => site().CicluzSimpleForm?.edit(id);
  flushSync(() =>
    createRoot(vista.corpo).render(<PlanoCargosTela registrar={(f) => void (abrir = f)} trocarPosto={trocarPosto} />),
  );
  site().showPlanoCargos = () => {
    vista.mostrar();
    abrir();
    pecas.normalizeHeaderActions(vista.view);
  };
}
