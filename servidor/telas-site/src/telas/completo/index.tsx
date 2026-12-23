import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { criarVinculo } from "../cadastro/vinculo.ts";
import { criarControle } from "./controle.ts";
import { coletar, preencher, type DadosParciais } from "./dados.ts";
import { FormularioCompleto } from "./Formulario.tsx";

// Monta o formulário de DES - Completo Colaborador C/Dependente dentro do <form id="form-steps"> da tela (dist/index.html) e devolve o vínculo
// dele com a pessoa (cadastro/vinculo.ts: a escolha, a leitura e a gravação). A lista de entrada é de cadastro/index.tsx. Publica
// window.CicluzCadastroCompleto, para os testes no navegador abrirem e lerem o formulário.

/** aoGravar: um cadastro foi concluído. */
export function montarCompleto(aoGravar: () => void) {
  const form = document.getElementById("form-steps") as HTMLFormElement;
  const vista = document.getElementById("cadastro-completo")!;
  // Rascunho antigo, só deste navegador, com CPF e dados pessoais: sai do aparelho (bloco 04b).
  try {
    localStorage.removeItem("cicluz-cadastro-completo-v1");
  } catch {
    /* sem armazenamento: nada a apagar */
  }
  const ctl = criarControle(form, () => void vinculo.gravar());
  const preencherTela = (dados: DadosParciais | null) => {
    preencher(form, dados, ctl.definirDependentes);
    ctl.contarFilhos();
  };
  const vinculo = criarVinculo({ form, preencher: preencherTela, irPara: ctl.irPara, aoGravar });
  form.noValidate = true;
  form.addEventListener("submit", ctl.salvar);
  flushSync(() => createRoot(form).render(<FormularioCompleto ctl={ctl} vinculo={vinculo} />));
  // dist/compras/ui.js carrega depois deste pacote: ao abrir a tela, os ícones e o nome dentro do campo se pintam.
  new MutationObserver(() => {
    if (vista.classList.contains("show")) ctl.repintar();
  }).observe(vista, { attributes: true, attributeFilter: ["class"] });

  const w = site() as unknown as Record<string, unknown>;
  w["CicluzCadastroCompleto"] = {
    coletar: () => coletar(form),
    preencher: (_: HTMLElement | null, dados: DadosParciais | null) => preencherTela(dados),
    irPara: ctl.irPara,
  };
  return vinculo;
}
