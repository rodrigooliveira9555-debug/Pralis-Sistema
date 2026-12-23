import { ICONE } from "./icones.ts";
import { abreAoTocarNaLinha, chave, linha, linhaDe } from "./linhas.ts";
import { padrao } from "./padrao.ts";
import { botaoIcone, el, ui, type Chips } from "./site.ts";

const MAX_DIAS = 365;
const MODOS = [
  ["dias", "Dias"],
  ["horas", "Horas"],
  ["ambos", "Dias e horas"],
] as const;
const hora24 = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/**
 * Tempo de aceite (Sim/Não). Com Sim, abre "Contar em": Dias, Horas ou Dias e horas.
 *  - Dias: um número inteiro (1, 2, 3…) com − e + ao lado; o texto acompanha ("1 dia", "2 dias").
 *  - Horas: o campo de hora hh:mm (com o relógio).
 *  - Dias e horas: os dois juntos ("1 dia e 04:30").
 * Uma linha de resumo diz como ficou. Só diz QUANTO tempo; a regra de quando o aceite vale está em PROJECT_BRAIN/11 (P-51).
 * noPadrao: as linhas no desenho do Novo cliente, filhas diretas do quadro.
 */
export function opcaoAceite(titulo: string, { noPadrao = false } = {}): { no: HTMLElement } {
  const estado = { sim: false, modo: "dias", dias: "1" };
  const hora = noPadrao ? padrao.hora("Horas (hh:mm)") : ui().campoHora({ rotulo: "Horas (hh:mm)", valor: "" });
  const linhaHora = noPadrao
    ? hora.no
    : abreAoTocarNaLinha(linha("Horas (hh:mm)", hora.caixa, hora.painel), hora.input, hora.painel);
  // Dias: − e + ou, tocando no campo, a roleta (o mesmo painel da hora).
  const roleta = ui().roletaNumero({ rotulo: "Dias", titulo: "Dias", min: 1, max: MAX_DIAS, valor: "1" });
  const dias = roleta.input;
  dias.classList.add("transferencia-dias-input");
  const passo = (rotulo: string, icone: string, delta: number) => {
    const classe = noPadrao ? "shortcut-circle compras-redondo" : "transferencia-circulo";
    const b = botaoIcone(classe, rotulo, icone, () => roleta.definir((roleta.valor() || 0) + delta));
    b.addEventListener("contextmenu", (e) => e.preventDefault()); // toque demorado no − e no + não abre o menu do navegador
    return b;
  };
  const menos = passo("Menos um dia", '<path d="M5 12h14"/>', -1);
  const mais = passo("Mais um dia", ICONE.mais, 1);
  let linhaDias: HTMLElement;
  if (noPadrao) {
    const caixa = el("div", "lancamento-dias");
    caixa.append(dias, menos, mais);
    linhaDias = padrao.linha("Dias", caixa, roleta.painel);
    linhaDias.classList.add("compras-aniv");
  } else {
    linhaDias = linhaDe("Dias", dias);
    linhaDias.append(roleta.painel);
    abreAoTocarNaLinha(linhaDias, dias, roleta.painel);
    linhaDias.append(menos, mais);
  }
  const resumo = el("p", "transferencia-aceite-resumo");
  resumo.setAttribute("role", "status");
  const linhaResumo = el("div", noPadrao ? "lancamento-linha-nota" : "transferencia-linha transferencia-linha-resumo");
  linhaResumo.append(resumo);
  const aoTrocarModo = (v: string) => {
    if (estado.modo === v) return;
    estado.modo = v;
    desenhar();
  };
  // No padrão, tocar de novo na opção marcada desmarca (Rodrigo, 14/12/2026): as linhas de dias e horas somem e o Salvar pede a escolha.
  let modos: Chips | null = null;
  let linhaModo: HTMLElement;
  if (noPadrao) linhaModo = padrao.barra("Contar em", MODOS, "dias", aoTrocarModo, undefined, true).no;
  else {
    modos = ui().chips(MODOS, "dias", aoTrocarModo);
    linhaModo = linha("Contar em", modos);
  }
  const aoChavear = (v: boolean) => {
    estado.sim = v;
    desenhar();
    if (v) (estado.modo === "horas" ? hora.input : dias).focus();
  };
  const cabeca = noPadrao
    ? padrao.chave(titulo, false, ["Sim", "Não"], aoChavear)
    : linha(titulo, chave(titulo, false, ["Sim", "Não"], aoChavear));
  const caixa = noPadrao ? cabeca : el("div", "transferencia-opcao");
  if (!noPadrao) caixa.append(cabeca);
  let postas: HTMLElement[] = [];
  const nDias = () => parseInt(estado.dias, 10) || 0;
  function resumir() {
    const partes: string[] = [];
    if (estado.modo !== "horas")
      partes.push(nDias() ? nDias() + (nDias() === 1 ? " dia" : " dias") : "informe os dias");
    if (estado.modo !== "dias") partes.push(hora24(hora.input.value) ? hora.input.value : "informe as horas");
    resumo.textContent = "Aceite em " + partes.join(" e ") + ".";
  }
  function desenhar() {
    const m = estado.modo;
    const linhas = !estado.sim
      ? []
      : !m
        ? [linhaModo]
        : [linhaModo, ...(m !== "horas" ? [linhaDias] : []), ...(m !== "dias" ? [linhaHora] : []), linhaResumo];
    // No padrão as linhas entram logo depois da chave, no próprio quadro; no "linha por linha", dentro da caixa da opção.
    if (noPadrao) {
      postas.forEach((l) => l.remove());
      postas = linhas;
      cabeca.after(...linhas);
    } else {
      caixa.replaceChildren(cabeca, ...linhas);
      modos?.atualizar(m);
    }
    resumir();
  }
  dias.addEventListener("input", () => {
    estado.dias = dias.value;
    resumir();
  });
  hora.input.addEventListener("input", resumir);
  hora.input.addEventListener("change", resumir);
  return { no: caixa };
}
