import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { ICONE } from "../../site/icones.ts";
import { criarControle } from "./controle.ts";
import { ExamesTela } from "./ExamesTela.tsx";
import { Formulario } from "./Formulario.tsx";
import { criarPorCargo } from "./PorCargo.tsx";
import { Relatorio, type EstadoRelatorio } from "./Relatorio.tsx";
import * as R from "./regras.ts";

// Monta DES - Exames Ocupacionais (antes dist/exams.js e dist/dp/exames-cargo.js) e o relatório de exames (antes
// dist/exam-report.js). Como no Período de Teste: duas raízes React com o mesmo controle, o corpo da tela e o <form> da guia, que o
// site leva para a janela de edição e devolve ao fechar. O primeiro desenho é síncrono, como o do JavaScript antigo.

export function montarExames() {
  const pecas = pecasDoSite();
  const w = site();
  const U = w.CicluzUniformUI;
  if (!pecas || !U || !w.CicluzPhoneBR || !w.CicluzFieldRules) return;
  const P = pecas.pessoas;
  const vista = criarVista(pecas, {
    viewId: "exams-view",
    titulo: "DES - Exames Ocupacionais",
    tituloCurto: "Exame Admissional",
    grupo: "Lançamentos Colaboradores",
  });

  // O formulário existe só na janela (soJanela do site): escondido na página, com o quadro "Guia de encaminhamento".
  const form = document.createElement("form");
  // O formulário no padrão de referência (Novo cliente): o quadro com o título e a linha com o nome dentro do campo (compras.css).
  form.className = "compras-form exames-guia";
  form.noValidate = true;
  form.dataset["soJanela"] = "1";
  form.dataset["quadro"] = "Guia de encaminhamento";
  form.hidden = true;
  const ctl = criarControle(P, U, form);
  const cargo = criarPorCargo();
  form.onsubmit = ctl.salvar;

  // Atalho "Novo exame" no cabeçalho, ao lado de Voltar e Fechar.
  const novo = document.createElement("button");
  novo.className = "shortcut-circle";
  novo.type = "button";
  novo.onclick = ctl.novo;
  novo.title = "Novo exame";
  novo.setAttribute("aria-label", "Novo exame");
  novo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONE.mais + '"/></svg>';
  vista.view.querySelector(".shortcut-actions")?.append(novo);

  flushSync(() => createRoot(vista.corpo).render(<ExamesTela ctl={ctl} cargo={cargo} />));
  // O formulário fica escondido no fim do corpo (só aparece na janela de edição).
  vista.corpo.append(form);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));
  // Cada tecla ou escolha na guia refaz a pré-visualização e a mensagem (depois das máscaras de cada campo).
  // Select avisa "input" antes de "change": redesenhar ali voltaria o select controlado ao valor antigo antes de o React ler a escolha.
  form.addEventListener("input", (ev) => {
    if (!(ev.target instanceof HTMLSelectElement)) ctl.repintarGuia();
  });
  form.addEventListener("change", ctl.repintarGuia);

  w.showExams = (o) => {
    vista.mostrar();
    const comGuia = ctl.abrir((o ?? {}) as { personId?: string; type?: string });
    void cargo.mostrar();
    pecas.normalizeHeaderActions(vista.view);
    if (comGuia) ctl.abrirGuia();
    void site().CicluzParametrosDp?.atualizar();
  };
  // O aviso do periódico mudou nos Parâmetros da tela: relê os exames por cargo, que trazem a antecedência nova.
  window.addEventListener("cicluz-parametros-dp", (ev) => {
    if ((ev as CustomEvent<{ grupo?: string }>).detail?.grupo === "exames") void cargo.carregar();
  });
  // O link do Cadastro Completo também abre do Período de Teste e do Cadastro Colaborador; a janela dos exames por cargo lê as opções
  // de complementares daqui.
  w.CicluzExams = { linkDialog: ctl.janelaDoLink, complementares: R.opcoesComplementares };
  w.CicluzExamesCargo = {
    mostrar: () => void cargo.mostrar(),
    carregar: cargo.carregar,
    sugestao: cargo.sugestao,
    aviso: cargo.aviso,
  };
  // A cada leitura do servidor (gravação daqui ou de outro aparelho) o histórico se refaz.
  window.addEventListener("cicluz-pessoas-atualizadas", () => {
    if (vista.visivel()) ctl.repintar();
  });

  montarRelatorio();
}

/** Relatórios › DES - Exames Ocupacionais. */
function montarRelatorio() {
  const pecas = pecasDoSite()!;
  const vista = criarVista(pecas, {
    viewId: "exams-report-view",
    titulo: "DES - Exames Ocupacionais",
    grupo: "Relatórios",
  });
  const loja = criarLoja<EstadoRelatorio>({ versao: 0, aberto: "pend" });
  flushSync(() => createRoot(vista.corpo).render(<Relatorio P={pecas.pessoas} loja={loja} />));
  const repintar = () => flushSync(() => loja.mudar({ versao: loja.ler().versao + 1 }));
  site().showExamsReport = () => {
    vista.mostrar();
    pecas.pessoas.load();
    repintar();
    // Os vencidos e os a vencer usam a antecedência do DP, lida com os exames por cargo.
    void site()
      .CicluzExamesCargo?.carregar()
      .then(() => {
        if (vista.visivel()) repintar();
      });
  };
  window.addEventListener("cicluz-pessoas-atualizadas", () => {
    if (vista.visivel()) repintar();
  });
}
