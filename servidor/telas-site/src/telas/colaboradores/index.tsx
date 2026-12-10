import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista, type Vista } from "../../site/vista.ts";
import { ColaboradoresTela } from "./ColaboradoresTela.tsx";
import { criarControle } from "./controle.ts";

// Monta o DES - Cadastro Colaborador (antes dist/collaborators.js) no site e publica window.showCollaborators, que o menu, a
// admissão e as outras telas do DP chamam (com personId abre a ficha; com tab: "tracking", o acompanhamento). O primeiro desenho
// é síncrono, como o do JavaScript antigo.

export function montarColaboradores() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzUniformUI) return;
  let vista: Vista | null = null;
  const ctl = criarControle(pecas, () => vista!);
  vista = criarVista(pecas, {
    viewId: "collaborators-view",
    titulo: "DES - Cadastro Colaborador",
    tituloCurto: "Colaboradores Cadastrados",
    grupo: "Relatórios",
    // O Voltar do cabeçalho segue a tela: da ficha volta à aba; da aba, ao menu.
    voltar: ctl.voltar,
  });
  flushSync(() => createRoot(vista!.corpo).render(<ColaboradoresTela ctl={ctl} />));

  site().showCollaborators = (o) => ctl.abrir((o ?? {}) as { personId?: string; tab?: string });
  // As ocorrências chegam do servidor depois: refaz a ficha aberta.
  window.addEventListener("cicluz-ocorrencias-atualizadas", () => {
    const id = ctl.loja.ler().ficha;
    if (vista!.visivel() && id) ctl.abrirFicha(id);
  });
}
