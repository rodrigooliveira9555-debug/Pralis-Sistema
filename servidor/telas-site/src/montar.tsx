import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "./site/globais.ts";
import { criarVista } from "./site/vista.ts";
import { ChecklistTela } from "./telas/checklist/ChecklistTela.tsx";
import type { Abertura, ConfigChecklist } from "./telas/checklist/tipos.ts";

// Monta uma tela React dentro do site: cria a view com a moldura do site, põe o React no corpo e publica a função que o menu e as
// outras telas chamam para abrir (window.showAdmission, window.showDismissal…). O primeiro desenho é síncrono, como o das telas em
// JavaScript, para os ajudantes do site (que rodam ao carregar a página) já encontrarem a tela pronta.

export function montarChecklist(cfg: ConfigChecklist, grupo: string, funcaoGlobal: string) {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const vista = criarVista(pecas, { viewId: cfg.viewId, titulo: cfg.titulo, tituloCurto: cfg.tituloCurto, grupo });
  let abrir: (o?: Abertura) => Promise<void> = async () => {};
  const registrar = (f: typeof abrir) => {
    abrir = f;
  };
  flushSync(() =>
    createRoot(vista.corpo).render(<ChecklistTela cfg={cfg} vista={vista} pecas={pecas} registrar={registrar} />),
  );
  (site() as unknown as Record<string, unknown>)[funcaoGlobal] = (o?: Abertura) => abrir(o);
}
