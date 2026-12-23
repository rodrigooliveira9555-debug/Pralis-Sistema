import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { site, type TelaDoSite } from "../../site/globais.ts";
import { Copia } from "./Copia.tsx";

// Agenda sem internet (22/12/2026). A Agenda é uma página do servidor (/novo/agenda): sem conexão, ela não abre. Com o site já aberto, a
// porta (base/agenda/porta.ts) chama window.CicluzAgendaCopia.abrir, que mostra a última cópia deste aparelho. A cópia é a de
// base/agenda/dados.ts (cicluz-agenda-cache-v1): só da pessoa que entrou, apagada no "Sair" e fora do expediente.
const COR = "#7c3aed";
const ICONE = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M7 15h3M14 15h3"/>';

export function montarAgendaCopia() {
  let tela: TelaDoSite | null = null;
  let raiz: Root | null = null;
  let abertura = 0;
  site().CicluzAgendaCopia = {
    abrir(listaId = "") {
      const U = site().CicluzComprasUI;
      if (!U) return;
      if (U.ICONES && !U.ICONES["agendaCopia"]) U.ICONES["agendaCopia"] = ICONE;
      tela ??= U.criarTela({
        id: "agenda-copia-view",
        titulo: "Agenda",
        caminho: "Agenda · Atividades / Sem conexão",
        icone: "agendaCopia",
        voltar: () => document.dispatchEvent(new Event("cicluz-open-menu")),
        cor: COR,
        corTexto: "#5520ad",
      });
      raiz ??= createRoot(tela.body);
      tela.ativar();
      abertura += 1;
      flushSync(() => raiz?.render(<Copia key={abertura} listaId={listaId} />));
    },
  };
}
