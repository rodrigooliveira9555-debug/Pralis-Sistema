import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { ETAPAS, ETAPA_REVISAO } from "./campos.ts";
import { coletar, type DadosDoCompleto } from "./dados.ts";

// O andamento do Cadastro Completo em etapas: qual etapa está à vista, os cartões de dependente e a revisão. Os campos não são
// controlados (cadastro/vinculo.ts, a leitura do documento em telas/documentos/captura.ts e o field-validation.js do site escrevem neles): cada etapa é
// conferida pelo próprio campo (required e a validade da máscara), como antes no Salvar.

export type EstadoCompleto = {
  passo: number;
  /** Um número por cartão de dependente (a chave do cartão na tela). */
  dependentes: number[];
  filhos: number;
  erro: string;
  /** Os dados de agora, lidos ao entrar na revisão. */
  revisao: DadosDoCompleto | null;
  /** Sobe para redesenhar os ícones e o nome dentro do campo (dist/compras/ui.js carrega depois deste pacote). */
  pintura: number;
};

type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** gravar: chamado com o formulário todo certo. */
export function criarControle(form: HTMLFormElement, gravar: () => void) {
  const loja = criarLoja<EstadoCompleto>({
    passo: 0,
    dependentes: [],
    filhos: 0,
    erro: "",
    revisao: null,
    pintura: 0,
  });
  const mudar = loja.mudar;
  let proximo = 1;

  const grupos = () => [...form.querySelectorAll<HTMLElement>(":scope > .compras-etapa")];
  const invalidos = (g: HTMLElement | undefined) =>
    g ? [...g.querySelectorAll<Campo>("input,select,textarea")].filter((x) => !x.disabled && !x.checkValidity()) : [];
  const etapaComErro = () => grupos().findIndex((g) => invalidos(g).length > 0);
  /** O que falta na etapa, pelo nome de cada campo (no dependente, com o número do cartão). */
  function falta(lista: Campo[]) {
    const nomes = lista.map((x) => {
      const card = x.closest(".dep-card");
      const n = card ? [...form.querySelectorAll(".dep-card")].indexOf(card) + 1 : 0;
      return (n ? "dependente " + n + ", " : "") + (x.getAttribute("aria-label") || x.name);
    });
    return "Confira antes de seguir: " + [...new Set(nomes)].join("; ") + ".";
  }

  /** Etapa liberada no anel: as que já passaram e a primeira cujas anteriores estão certas. */
  const podeIr = (i: number) => {
    if (i <= loja.ler().passo) return true;
    const k = etapaComErro();
    return k < 0 || k >= i;
  };
  function irPara(i: number) {
    const passo = Math.max(0, Math.min(ETAPAS.length - 1, i));
    mudar({ passo, erro: "", revisao: passo === ETAPA_REVISAO ? coletar(form) : loja.ler().revisao });
  }
  /** Avançar: confere só a etapa de agora; com erro, fica nela e diz o que falta. */
  function avancar() {
    const lista = invalidos(grupos()[loja.ler().passo]);
    if (lista.length) {
      mudar({ erro: falta(lista) });
      return false;
    }
    irPara(loja.ler().passo + 1);
    return true;
  }
  /** Salvar: com algo faltando, volta à primeira etapa com erro e mostra o campo; certo, grava no servidor. */
  function salvar(ev: Event) {
    ev.preventDefault();
    const k = etapaComErro();
    if (k >= 0) {
      const lista = invalidos(grupos()[k]);
      flushSync(() => mudar({ passo: k, erro: falta(lista), revisao: null }));
      lista[0]?.reportValidity();
      lista[0]?.focus();
      return;
    }
    mudar({ erro: "" });
    gravar();
  }

  const contarFilhos = () =>
    mudar({
      filhos: [...form.querySelectorAll<HTMLSelectElement>('.dep-card select[name="dep.parentesco"]')].filter(
        (x) => x.value === "Filho(a)",
      ).length,
    });
  /** Quantos cartões de dependente a tela tem, desenhados na hora (preencher escreve neles logo depois). */
  function definirDependentes(n: number) {
    flushSync(() => mudar({ dependentes: Array.from({ length: n }, () => proximo++) }));
  }
  const acrescentar = () => mudar({ dependentes: [...loja.ler().dependentes, proximo++] });
  function remover(id: number) {
    flushSync(() => mudar({ dependentes: loja.ler().dependentes.filter((x) => x !== id) }));
    contarFilhos();
  }
  /** Cancelar volta à lista do Completo (o mesmo "voltar" do cabeçalho e da seta da barra de baixo). */
  const cancelar = () => document.getElementById("back-forms")?.click();
  const repintar = () => mudar({ pintura: loja.ler().pintura + 1 });

  return {
    loja,
    form,
    podeIr,
    irPara,
    avancar,
    salvar,
    contarFilhos,
    definirDependentes,
    acrescentar,
    remover,
    cancelar,
    repintar,
  };
}
export type ControleCompleto = ReturnType<typeof criarControle>;
