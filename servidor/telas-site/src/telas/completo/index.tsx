import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { gravar, gravarSemVinculo, ler } from "./api.ts";
import { criarControle } from "./controle.ts";
import { coletar, linhas, preencher, type DadosParciais } from "./dados.ts";
import { FormularioCompleto } from "./Formulario.tsx";

// Monta o formulário de DES - Completo Colaborador C/Dependente dentro do <form id="form-steps"> da tela (dist/index.html) e publica
// window.CicluzCadastroCompleto (antes dist/dp/cadastro-completo.js), que o people.js chama: abrir em branco ou com os dados do
// servidor, ler a tela e gravar. A lista, a escolha da pessoa e a gravação continuam no people.js.

export function montarCompleto() {
  const form = document.getElementById("form-steps");
  const vista = document.getElementById("cadastro-completo");
  if (!(form instanceof HTMLFormElement) || !vista) return;
  // Rascunho antigo, só deste navegador, com CPF e dados pessoais: sai do aparelho (bloco 04b).
  try {
    localStorage.removeItem("cicluz-cadastro-completo-v1");
  } catch {
    /* sem armazenamento: nada a apagar */
  }
  const ctl = criarControle(form);
  form.noValidate = true;
  form.addEventListener("submit", ctl.salvar);
  flushSync(() => createRoot(form).render(<FormularioCompleto ctl={ctl} />));
  // dist/compras/ui.js carrega depois deste pacote: ao abrir a tela, os ícones e o nome dentro do campo se pintam.
  new MutationObserver(() => {
    if (vista.classList.contains("show")) ctl.repintar();
  }).observe(vista, { attributes: true, attributeFilter: ["class"] });

  const w = site() as unknown as Record<string, unknown>;
  w["CicluzCadastroCompleto"] = {
    coletar: (raiz?: HTMLElement) => coletar(raiz ?? form),
    preencher: (raiz: HTMLElement | null, dados: DadosParciais | null) => {
      preencher(raiz ?? form, dados, ctl.definirDependentes);
      ctl.contarFilhos();
    },
    linhas,
    ler,
    gravar,
    gravarSemVinculo,
    /** Volta à etapa i (o people.js abre o formulário na primeira). */
    irPara: ctl.irPara,
  };
}
