import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { pecasDoSite } from "../../site/globais.ts";
import { criarCadastro } from "./cadastro.ts";
import { CadastroDoCargo } from "./Cadastro.tsx";
import { TelaCargos } from "./Cargos.tsx";
import { criarControle } from "./controle.ts";
import { janela, pecasDosCargos, type CargoDaLista } from "./site.ts";

// Cadastros Geral Colaboradores › DES - Cargos C/Salários (antes o showJobs/renderJobs do script do dist/index.html) e o cadastro do
// cargo (antes o editJob). As molduras (#jobs-view e #job-edit, com o cabeçalho) continuam no dist/index.html, como as outras telas do
// menu; o React desenha o corpo delas. Os dados dos cargos continuam no script do site (site.ts).

const GRUPO = "Cadastros Geral Colaboradores";
const TITULO = "DES - Cargos C/Salários";
const COR = "#7c3aed";

export function montarCargos() {
  const view = document.getElementById("jobs-view");
  const corpo = view?.querySelector<HTMLElement>(".content");
  const telaDoCargo = document.getElementById("job-edit");
  const corpoDoCargo = telaDoCargo?.querySelector<HTMLElement>(".content");
  const camada = document.querySelector("main");
  const pecas = pecasDoSite();
  const p = pecasDosCargos();
  if (!view || !corpo || !telaDoCargo || !corpoDoCargo || !camada || !pecas || !p) return;
  const lista = () => janela().showJobs!();
  const mostrar = (tela: HTMLElement, onde: string) => {
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
    tela.classList.add("show");
    const caminho = pecas.menuCrumb(2, GRUPO, TITULO) + onde;
    document.getElementById("crumb")!.textContent = janela().rotuloMenu?.(caminho) ?? caminho;
  };
  const cadastro = criarCadastro(p, lista);
  const abrirCadastro = (cargo: CargoDaLista | null) => {
    mostrar(telaDoCargo, " / " + (cargo?.j.nome || "Cadastro cargo"));
    cadastro.abrir(cargo);
    // O selo e a cor do cabeçalho são os da lista.
    const [daLista, doCargo] = [view, telaDoCargo].map((x) =>
      x.querySelector<HTMLElement>(".head .config-inherit-icon"),
    );
    if (!daLista || !doCargo) return;
    doCargo.innerHTML = daLista.innerHTML;
    doCargo.style.background = daLista.style.background || COR;
    janela().setViewOriginColor?.(telaDoCargo, view.dataset["originColor"] || COR);
  };
  const ctl = criarControle(p, abrirCadastro);
  const raiz = createRoot(corpo);
  flushSync(() => raiz.render(<TelaCargos ctl={ctl} p={p} camada={camada} />));
  flushSync(() => createRoot(corpoDoCargo).render(<CadastroDoCargo ctl={cadastro} p={p} voltar={lista} />));
  pecas.addShortcuts("jobs-view", () => pecas.menuBack(2, GRUPO)());
  pecas.addShortcuts("job-edit", lista);
  // O Tipo do identificador em botões: a peça do site (react/base-compras.js) carrega depois daqui.
  document.addEventListener("DOMContentLoaded", () =>
    janela().CicluzComprasUI?.chipsDoSelect?.(document.getElementById("job-identity-mode") as HTMLSelectElement),
  );
  // Tocar fora de uma linha fecha as ações abertas.
  document.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.(".job-item")) return;
    document.querySelectorAll<HTMLElement>("#jobs-list .account-row-actions").forEach((x) => {
      x.hidden = true;
      x.parentElement?.querySelector(".account-action-toggle")?.setAttribute("aria-expanded", "false");
    });
  });
  janela().showJobs = () => {
    mostrar(view, "");
    ctl.desenhar();
    void ctl.carregarVagas();
  };
}
