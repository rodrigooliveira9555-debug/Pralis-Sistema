import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { ICONE } from "../../site/icones.ts";
import { criarVista } from "../../site/vista.ts";
import { criarControle } from "./controle.ts";
import * as D from "./dados.ts";
import { Formulario } from "./Formulario.tsx";
import { OcorrenciasTela } from "./OcorrenciasTela.tsx";
import * as R from "./regras.ts";

// Monta DES - Ocorrências (antes dist/occurrences.js). Como em Exames: duas raízes React com o mesmo controle, o corpo da tela e o
// <form> do lançamento, que o site leva para a janela de edição e devolve ao fechar. Publica window.showOccurrences (o menu, a ficha do
// colaborador) e window.CicluzOccurrences, a mesma leitura de antes: a ficha, as avaliações, a matriz, os Tipos e o painel leem a lista
// por ele e ouvem "cicluz-ocorrencias-atualizadas".

type UiDoSite = Parameters<typeof criarControle>[0];

export function montarOcorrencias() {
  const pecas = pecasDoSite();
  const U = site().CicluzUniformUI as unknown as UiDoSite | undefined;
  if (!pecas || !U?.button) return;
  const vista = criarVista(pecas, {
    viewId: "occurrences-view",
    titulo: "DES - Ocorrências",
    tituloCurto: "Ocorrências",
    grupo: "Lançamentos Colaboradores",
  });
  // O formulário existe só na janela (soJanela do site): escondido na página, com o quadro "Dados da ocorrência".
  const form = document.createElement("form");
  form.className = "compras-form ocorrencias-guia";
  form.noValidate = true;
  form.dataset["soJanela"] = "1";
  form.dataset["quadro"] = "Dados da ocorrência";
  form.hidden = true;
  const ctl = criarControle(U, form);
  form.onsubmit = ctl.salvar;

  // Atalho "Nova ocorrência" no cabeçalho, ao lado de Voltar e Fechar; só para quem pode editar pessoas.
  const novo = document.createElement("button");
  novo.className = "shortcut-circle";
  novo.type = "button";
  novo.onclick = () => ctl.novo();
  novo.title = "Nova ocorrência";
  novo.setAttribute("aria-label", "Nova ocorrência");
  novo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONE.mais + '"/></svg>';
  novo.hidden = true;
  vista.view.querySelector(".shortcut-actions")?.append(novo);
  D.lojaDosDados.assinar(() => {
    novo.hidden = !D.dados().podeEditar;
  });

  flushSync(() => createRoot(vista.corpo).render(<OcorrenciasTela ctl={ctl} />));
  vista.corpo.append(form);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));

  const w = site() as unknown as Record<string, unknown>;
  w["showOccurrences"] = (o: { collaboratorId?: string } = {}) => {
    vista.mostrar();
    D.esquecerAvisos();
    void (D.lojaDosDados.ler().carregado ? D.carregar() : D.garantir());
    if (!ctl.form.hidden) ctl.descartar();
    ctl.mudar({ aviso: "" });
    pecas.normalizeHeaderActions(vista.view);
    if (o.collaboratorId) ctl.novo(o.collaboratorId);
  };
  w["CicluzOccurrences"] = {
    types: R.TIPOS.map(([t]) => t),
    typeConfig: R.configDoTipo,
    list: () => {
      void D.garantir();
      return D.registros();
    },
    carregar: D.garantir,
    attachments: D.anexosDe,
    show: (o: { collaboratorId?: string }) => (w["showOccurrences"] as (o: unknown) => void)(o),
    // Para o painel e a ficha: os detalhes de uma ocorrência, se a lista já chegou.
    detalhes: (id: string) => {
      if (D.ocorrenciaPorId(id)) ctl.abrirJanela({ tipo: "detalhes", id });
    },
    pronto: () => D.lojaDosDados.ler().carregado,
    erro: () => D.lojaDosDados.ler().falhou && !D.lojaDosDados.ler().carregado,
    podeEditar: () => D.dados().podeEditar,
  };
  // Pré-carrega junto com Pessoas (a ficha e as avaliações leem a lista sem abrir esta tela); a lista de pessoas do lançamento se refaz.
  window.addEventListener("cicluz-pessoas-atualizadas", () => {
    void D.garantir();
    ctl.repintar();
  });
  // Os Tipos mudaram (outra tela ou outro aparelho): os tipos, a categoria, a escada, o aviso e o atestado se refazem.
  window.addEventListener("cicluz-ocorrencias-catalogo-atualizado", () => {
    ctl.pecaAviso?.pintar();
    ctl.pecaAtestado?.pintar();
    ctl.repintar();
  });
}
