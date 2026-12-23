import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
import { tiposDeExame } from "./controle.ts";
import { criarPorCargo } from "./PorCargo.tsx";
import { TiposTela } from "./TiposTela.tsx";

// Monta DES - Tipos de Exame (Cadastros Geral Colaboradores) e publica window.showExamTypes e window.CicluzExamesCargo (a sugestão da
// guia e a antecedência do aviso, lidas também por dist/exam-aso.js). Devolve os exames por cargo, que as telas de exame leem.

export function montarTiposExame() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const w = site();
  const vista = criarVista(pecas, {
    viewId: "exam-types-view",
    titulo: "DES - Tipos de Exame",
    tituloCurto: "Tipos de Exame",
    grupo: "Cadastros Geral Colaboradores",
  });
  const cargo = criarPorCargo();
  flushSync(() => createRoot(vista.corpo).render(<TiposTela ctl={tiposDeExame} cargo={cargo} />));
  w.showExamTypes = () => {
    vista.mostrar();
    tiposDeExame.mudar({ status: "", janela: null });
    void tiposDeExame.carregar();
    void cargo.mostrar();
    pecas.normalizeHeaderActions(vista.view);
  };
  // O aviso do periódico mudou nos Parâmetros de DES - Resultado de Exames: relê os exames por cargo, que trazem a antecedência nova.
  window.addEventListener("cicluz-parametros-dp", (ev) => {
    if ((ev as CustomEvent<{ grupo?: string }>).detail?.grupo === "exames") void cargo.carregar();
  });
  w.CicluzExamesCargo = {
    carregar: cargo.carregar,
    sugestao: cargo.sugestao,
    aviso: cargo.aviso,
  };
  // As opções e o preparo da guia vêm daqui; a primeira leitura vem com o cadastro das pessoas, como a dos exames por cargo.
  window.addEventListener("cicluz-pessoas-atualizadas", () => void tiposDeExame.garantir(), { once: true });
  return cargo;
}
