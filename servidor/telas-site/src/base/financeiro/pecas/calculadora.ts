// A calculadora do valor nas telas antigas (Modelos de Tela). A CONTA é a de servidor/shared/src/lancamentos/calculadora.ts, a mesma dos
// Lançamentos e da Transferência em React; aqui só mora o desenho.
// Ninguém lê o valor dela: é a amostra do padrão.
//
// DESENHO (Rodrigo, 14/12/2026: "aonde está verde, colocar o branco"): o valor mora num CARTÃO BRANCO, o mesmo cartão de etapas do Novo
// cliente (.stepper-cartao-wrap e .stepper-anel de compras.css), com o Fixo / Solto. Tocar no valor expande, dentro do cartão, Notas e
// Moedas (opcionais) e o teclado: teclas de 72 × 36 (54 × 36 em tela estreita), cinza paradas e na cor da origem ao passar o mouse.
import {
  apagar,
  calculadoraInicial,
  digitar,
  escolherTipo,
  fecharConta,
  multiplicarOuDividir,
  reaisDaCalculadora,
  resumoDaCalculadora,
  somaDoTipo,
  somarOuSubtrair,
  visorDaCalculadora,
  type Passo,
} from "@cicluz/shared/lancamentos/calculadora.ts";
import { ICONE } from "./icones.ts";
import { el, enfeite, site, ui } from "./site.ts";

const TIPOS = [
  ["notas", "Notas", ICONE.dinheiro],
  [
    "moedas",
    "Moedas",
    '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.6c-.5-.9-1.4-1.4-2.6-1.4-1.5 0-2.5.8-2.5 1.9 0 2.5 5.2 1.3 5.2 4 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.2-.5-2.7-1.5M12 6.6v10.8"/>',
  ],
] as const;
const DESENHO_APAGAR = '<path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1ZM12.5 9.5l5 5M17.5 9.5l-5 5"/>';

export function calculadora(rotulo: string): { no: HTMLElement } {
  const U = ui();
  let est = calculadoraInicial();
  const nome = rotulo.replace(/ *\*$/, "");
  // O valor é um botão (abre o teclado): o número à esquerda e, na ponta, o redondo da calculadora.
  const tela = el("button", "lancamento-valor-tela");
  tela.type = "button";
  tela.setAttribute("aria-expanded", "false");
  const numero = el("span", "lancamento-valor-numero");
  tela.append(numero, enfeite("lancamento-valor-redondo", U.svg(ICONE.calculadora)));
  const resumo = el("p", "lancamento-valor-resumo stepper-cartao-fim");
  resumo.setAttribute("role", "status");
  // Rodapé do cartão (Rodrigo, 15/12/2026): as bolinhas de Notas e Moedas (marcadas quando a conta tem aquele tipo) e, na ponta, a conta feita.
  const bolas = el("ol", "stepper-cartao-passos lancamento-valor-tipos-bolas");
  bolas.setAttribute("aria-label", "Notas e moedas da conta");
  const rodape = el("div", "stepper-cartao-rodape lancamento-valor-rodape");
  rodape.append(bolas, resumo);
  const aviso = el("small", "lancamento-calc-aviso");
  aviso.setAttribute("role", "alert");
  const tipos = U.chips(
    TIPOS.map(([v, t]) => [v, t] as const),
    "",
    (v) => tocarNoTipo(v as "notas" | "moedas"),
  );
  tipos.classList.add("lancamento-calc-tipos");
  tipos.setAttribute("aria-label", "O valor digitado é de notas ou de moedas (opcional)");
  // Notas e Moedas no desenho do botão de dentro do quadro: círculo com o ícone à esquerda (a nota e a moeda) e o nome.
  const decorarTipos = () =>
    tipos.querySelectorAll(".compras-chip").forEach((b) => {
      if (b.querySelector(".lancamento-tipo-circulo")) return;
      const texto = b.textContent;
      const desenho = TIPOS.find(([, t]) => t === texto)?.[2] ?? "";
      b.replaceChildren(enfeite("lancamento-tipo-circulo", U.svg(desenho)), el("span", "lancamento-tipo-nome", texto));
    });
  const bola = ([tipo, texto, desenho]: (typeof TIPOS)[number]) => {
    const soma = somaDoTipo(est, tipo);
    const b = el("span", "stepper-cartao-num" + (soma !== 0 ? " atual" : ""));
    b.innerHTML = U.svg(desenho);
    b.title = texto + (soma !== 0 ? ": " + reaisDaCalculadora(soma) : "");
    b.setAttribute("aria-label", b.title);
    const li = el("li");
    li.append(b);
    return li;
  };

  const mostrar = () => {
    const visto = visorDaCalculadora(est);
    numero.textContent = visto || "R$ 0,00";
    tela.classList.toggle("vazio", !visto);
    tela.setAttribute("aria-label", nome + ": " + (visto || "R$ 0,00") + ". Abrir a calculadora");
    resumo.textContent = resumoDaCalculadora(est);
    bolas.replaceChildren(...TIPOS.map(bola));
    tipos.atualizar("");
    decorarTipos();
  };
  /** Aplica uma tecla: com aviso, só avisa (o que está à vista fica como estava). */
  const aplicar = (p: Passo) => {
    const mudou = p.estado !== est;
    est = p.estado;
    aviso.textContent = p.aviso;
    if (p.aviso) return;
    if (mudou) mostrar();
    if (p.teclado) mostrarPainel(p.teclado === "abrir");
  };
  const tocarNoTipo = (tipo: "notas" | "moedas") => {
    const p = escolherTipo(est, tipo);
    if (p.estado !== est) aviso.textContent = "";
    est = p.estado;
    mostrar();
    mostrarPainel(true);
  };

  const tecla = (texto: string, passo: () => Passo, classe = "", nomeDaTecla = "") => {
    const b = el("button", "lancamento-tecla" + (classe ? " " + classe : ""), texto);
    b.type = "button";
    b.onclick = () => aplicar(passo());
    if (nomeDaTecla) {
      b.title = nomeDaTecla;
      b.setAttribute("aria-label", nomeDaTecla);
    }
    return b;
  };
  const numeros = (...ns: number[]) => ns.map((n) => tecla(String(n), () => digitar(est, String(n))));
  const teclaApagar = tecla("", () => apagar(est), "apagar", "Apagar");
  teclaApagar.innerHTML = U.svg(DESENHO_APAGAR);
  const teclado = el("div", "lancamento-teclado");
  teclado.append(
    ...numeros(7, 8, 9),
    tecla("÷", () => multiplicarOuDividir(est, "/"), "operador", "Dividir"),
    ...numeros(4, 5, 6),
    tecla("×", () => multiplicarOuDividir(est, "*"), "operador", "Multiplicar"),
    ...numeros(1, 2, 3),
    tecla("−", () => somarOuSubtrair(est, -1), "operador", "Subtrair"),
    teclaApagar,
    ...numeros(0),
    tecla("=", () => fecharConta(est), "igual", "Fechar o total"),
    tecla("+", () => somarOuSubtrair(est, 1), "operador", "Somar"),
  );
  // A calculadora só aparece quando se toca no valor; fecha ao fechar a conta com "=", no Esc, tocando de novo no valor ou tocando fora.
  const painel = el("div", "lancamento-calc");
  painel.hidden = true;
  painel.id = "lancamento-calc-painel";
  const legenda = "Toque em Notas ou Moedas para fechar o valor. Sem escolha, conta como Notas.";
  painel.append(tipos, el("span", "lancamento-calc-legenda", legenda), teclado, aviso);
  tela.setAttribute("aria-controls", painel.id);
  const fora = (e: PointerEvent) => {
    if (!cartao.isConnected) document.removeEventListener("pointerdown", fora);
    else if (!cartao.contains(e.target as Node)) mostrarPainel(false);
  };
  const mostrarPainel = (sim: boolean) => {
    painel.hidden = !sim;
    tela.setAttribute("aria-expanded", String(sim));
    document.removeEventListener("pointerdown", fora);
    if (sim) document.addEventListener("pointerdown", fora);
  };
  tela.addEventListener("click", () => mostrarPainel(painel.hidden));
  // Teclado do computador: números, Backspace, + − * / (x também multiplica), N e M (Notas e Moedas) e "=" (ou Enter, que não envia o
  // formulário). Digitar com a calculadora fechada abre. Espaço e Enter (fechada) abrem como o clique.
  const ATALHOS: Record<string, () => void> = {
    "+": () => aplicar(somarOuSubtrair(est, 1)),
    "-": () => aplicar(somarOuSubtrair(est, -1)),
    "*": () => aplicar(multiplicarOuDividir(est, "*")),
    x: () => aplicar(multiplicarOuDividir(est, "*")),
    "/": () => aplicar(multiplicarOuDividir(est, "/")),
    n: () => tocarNoTipo("notas"),
    m: () => tocarNoTipo("moedas"),
    "=": () => aplicar(fecharConta(est)),
    Enter: () => aplicar(fecharConta(est)),
    Backspace: () => aplicar(apagar(est)),
  };
  tela.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && !painel.hidden) {
      mostrarPainel(false);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const atalho = ATALHOS[/^[XNM]$/.test(e.key) ? e.key.toLowerCase() : e.key];
    if (e.key === " " || (e.key === "Enter" && painel.hidden)) mostrarPainel(painel.hidden);
    else if (/^[0-9]$/.test(e.key)) {
      mostrarPainel(true);
      aplicar(digitar(est, e.key));
    } else if (atalho) atalho();
    else return;
    e.preventDefault();
  });
  // O cartão branco: o selo com o nome do valor e o Fixo / Solto em cima; o valor; o resumo; e, aberto, Notas e Moedas e o teclado.
  const no = el("div", "stepper-wrap stepper-wrap--etapa stepper-cartao-wrap stepper-anel-wrap lancamento-valor-wrap");
  const cartao = el("div", "stepper-cartao stepper-anel lancamento-valor");
  cartao.setAttribute("role", "group");
  cartao.setAttribute("aria-label", nome);
  const selo = el("span", "stepper-cartao-selo");
  selo.innerHTML = U.svg(ICONE.dinheiro);
  selo.append(el("span", null, rotulo));
  const fixar = site().CicluzStepper?.botaoFixar?.(no);
  cartao.append(selo, ...(fixar ? [fixar] : []), tela, painel, rodape);
  no.append(cartao);
  if (fixar) {
    fixar.pintar();
    requestAnimationFrame(fixar.pintar);
  }
  mostrar();
  return { no };
}
