import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { ICONE } from "../../site/icones.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import type { ControlePorCargo } from "../tipos-exame/PorCargo.tsx";
import { criarControle } from "./controle.ts";
import { Formulario } from "./Formulario.tsx";
import { GuiaTela } from "./GuiaTela.tsx";
import { Relatorio, type EstadoRelatorio } from "./Relatorio.tsx";
import { ResultadoTela } from "./ResultadoTela.tsx";

// Monta DES - Emissão da Guia, DES - Resultado de Exames (Lançamentos; até 21/12/2026 eram uma tela só, DES - Exames Ocupacionais) e o
// relatório de exames. As duas telas dividem o mesmo controle, com o <form> da guia, que o site leva para a janela de edição e devolve
// ao fechar: ele mora na Emissão da Guia, e por isso editar abre sempre lá. O primeiro desenho é síncrono, como o do JavaScript antigo.

export function montarExames(cargo: ControlePorCargo | undefined) {
  const pecas = pecasDoSite();
  const w = site();
  const U = w.CicluzUniformUI;
  if (!pecas || !cargo || !U || !w.CicluzPhoneBR || !w.CicluzFieldRules) return;
  const P = pecas.pessoas;
  const guia = criarVista(pecas, {
    viewId: "exams-view",
    titulo: "DES - Emissão da Guia",
    tituloCurto: "Emissão da Guia",
    grupo: "Lançamentos Colaboradores",
  });
  const resultado = criarVista(pecas, {
    viewId: "exams-result-view",
    titulo: "DES - Resultado de Exames",
    tituloCurto: "Resultado de Exames",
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
  form.onsubmit = ctl.salvar;

  // Atalho "Novo exame" no cabeçalho, ao lado de Voltar e Fechar.
  const novo = document.createElement("button");
  novo.className = "shortcut-circle";
  novo.type = "button";
  novo.onclick = ctl.novo;
  novo.title = "Novo exame";
  novo.setAttribute("aria-label", "Novo exame");
  novo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONE.mais + '"/></svg>';
  guia.view.querySelector(".shortcut-actions")?.append(novo);

  flushSync(() => createRoot(guia.corpo).render(<GuiaTela ctl={ctl} />));
  flushSync(() => createRoot(resultado.corpo).render(<ResultadoTela ctl={ctl} cargo={cargo} />));
  // O formulário fica escondido no fim do corpo (só aparece na janela de edição).
  guia.corpo.append(form);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));
  // Cada tecla ou escolha na guia refaz a pré-visualização e a mensagem (depois das máscaras de cada campo).
  // Select avisa "input" antes de "change": redesenhar ali voltaria o select controlado ao valor antigo antes de o React ler a escolha.
  form.addEventListener("input", (ev) => {
    if (!(ev.target instanceof HTMLSelectElement)) ctl.repintarGuia();
  });
  form.addEventListener("change", ctl.repintarGuia);

  w.showExams = (o) => {
    const pedido = (o ?? {}) as { personId?: string; type?: string; editId?: string };
    guia.mostrar();
    const comGuia = ctl.abrir(pedido);
    void cargo.carregar();
    void tiposDeExame.carregar();
    pecas.normalizeHeaderActions(guia.view);
    const editado = pedido.editId ? ctl.exames().find((x) => x.id === pedido.editId) : undefined;
    if (editado) ctl.editar(editado);
    else if (comGuia) ctl.abrirGuia();
  };
  w.showExamsResult = (o) => {
    resultado.mostrar();
    ctl.abrirResultado((o ?? {}) as { personId?: string; examId?: string });
    // Os vencimentos usam a antecedência do aviso, que vem com os exames por cargo.
    void cargo.carregar();
    void tiposDeExame.garantir();
    pecas.normalizeHeaderActions(resultado.view);
    void w.CicluzParametrosDp?.atualizar();
  };
  // O link do Cadastro Completo também abre do Período de Teste e do Cadastro Colaborador.
  w.CicluzExams = { linkDialog: ctl.janelaDoLink };
  // A cada leitura do servidor (gravação daqui ou de outro aparelho) as listas se refazem.
  window.addEventListener("cicluz-pessoas-atualizadas", () => {
    if (guia.visivel() || resultado.visivel()) ctl.repintar();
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
