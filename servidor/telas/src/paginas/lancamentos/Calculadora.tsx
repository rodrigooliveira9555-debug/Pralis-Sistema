import {
  apagar,
  escolherTipo,
  fecharConta,
  multiplicarOuDividir,
  resumoDaCalculadora,
  somaDoTipo,
  somarOuSubtrair,
  digitar,
  visorDaCalculadora,
  type EstadoCalculadora,
  type Passo,
} from "@cicluz/shared";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

// O valor dos lançamentos (DES, MER, RET) e da Nova Transferência (CNT): o cartão do valor com a calculadora de teclas dentro (antes
// CicluzTransferencias.calculadora, no site). A conta é a do @cicluz/shared (calculadora.ts), em centavos; aqui só o desenho.
// Tocar no valor abre Notas, Moedas e o teclado; fecha com "=", no Esc, tocando de novo no valor ou tocando fora.

type Props = {
  rotulo: string;
  estado: EstadoCalculadora;
  aoMudar: (e: EstadoCalculadora) => void;
  travado?: boolean;
  /** O que a tela põe embaixo do resumo (ex.: o total com juros do lançamento). */
  extra?: ReactNode;
  depois?: ReactNode;
  /** Muda (sobe) quando o Salvar pede o "=": o teclado volta à vista (a conta não muda). */
  pedirTeclado?: number;
};

const SVG = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const NOTA = "M3 6h18v12H3zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2M6.5 9.5v.01M17.5 14.5v.01";
const MOEDA =
  "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M14.6 9.6c-.5-.9-1.4-1.4-2.6-1.4-1.5 0-2.5.8-2.5 1.9 0 2.5 5.2 1.3 5.2 4 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.2-.5-2.7-1.5M12 6.6v10.8";
const CALCULADORA =
  "M7.5 3h9A2.5 2.5 0 0 1 19 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5v-13A2.5 2.5 0 0 1 7.5 3M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01";
const APAGAR = "M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1ZM12.5 9.5l5 5M17.5 9.5l-5 5";

export function Calculadora({ rotulo, estado, aoMudar, travado, extra, depois, pedirTeclado }: Props) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (pedirTeclado && !travado) setAberto(true);
  }, [pedirTeclado, travado]);
  const [aviso, setAviso] = useState("");
  const cartao = useRef<HTMLDivElement | null>(null);
  const idPainel = useId();
  const nome = rotulo.replace(/ *\*$/, "");

  // Tocar fora do cartão do valor fecha a calculadora (o que já foi digitado fica como está).
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (cartao.current && !cartao.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  function aplicar(p: Passo) {
    aoMudar(p.estado);
    setAviso(p.aviso);
    if (p.teclado === "abrir") setAberto(true);
    if (p.teclado === "fechar") setAberto(false);
  }
  const tecla = (texto: string, acao: () => Passo, classe?: string, aria?: string) => (
    <button
      type="button"
      className={"lancamento-tecla" + (classe ? " " + classe : "")}
      aria-label={aria}
      title={aria}
      disabled={travado}
      onClick={() => aplicar(acao())}
    >
      {texto === "⌫" ? SVG(APAGAR) : texto}
    </button>
  );
  const d = (n: number) => tecla(String(n), () => digitar(estado, String(n)));

  // Teclado do computador: números, Backspace, + − * / (x também multiplica), N e M (Notas e Moedas) e "=" (ou Enter).
  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey || travado) return;
    let p: Passo | null = null;
    if (e.key === "Escape" && aberto) {
      setAberto(false);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === " " || (e.key === "Enter" && !aberto)) {
      setAberto(!aberto);
      e.preventDefault();
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      setAberto(true);
      p = digitar(estado, e.key);
    } else if (e.key === "Backspace") p = apagar(estado);
    else if (e.key === "=" || e.key === "Enter") p = fecharConta(estado);
    else if (e.key === "+") p = somarOuSubtrair(estado, 1);
    else if (e.key === "-") p = somarOuSubtrair(estado, -1);
    else if (e.key === "*" || e.key === "x" || e.key === "X") p = multiplicarOuDividir(estado, "*");
    else if (e.key === "/") p = multiplicarOuDividir(estado, "/");
    else if (e.key === "n" || e.key === "N") p = escolherTipo(estado, "notas");
    else if (e.key === "m" || e.key === "M") p = escolherTipo(estado, "moedas");
    if (!p) return;
    e.preventDefault();
    aplicar(p);
  }

  const visto = visorDaCalculadora(estado);
  const tipos: ["notas" | "moedas", string, string][] = [
    ["notas", "Notas", NOTA],
    ["moedas", "Moedas", MOEDA],
  ];
  return (
    <section className="bloco lancamento-valor" aria-label={nome}>
      <div className="lancamento-valor-cartao" ref={cartao}>
        <span className="lancamento-valor-selo">
          {SVG(NOTA)}
          <span>{rotulo}</span>
        </span>
        <button
          type="button"
          className={"lancamento-valor-tela" + (visto ? "" : " vazio")}
          aria-expanded={aberto}
          aria-controls={idPainel}
          aria-label={`${nome}: ${visto || "R$ 0,00"}. Abrir a calculadora`}
          disabled={travado}
          onClick={() => setAberto(!aberto)}
          onKeyDown={aoTeclar}
        >
          <span className="lancamento-valor-numero">{visto || "R$ 0,00"}</span>
          <span className="lancamento-valor-redondo" aria-hidden="true">
            {SVG(CALCULADORA)}
          </span>
        </button>
        {extra}
        <div className="lancamento-calc" id={idPainel} hidden={!aberto}>
          <div
            className="lancamento-calc-tipos"
            role="group"
            aria-label="O valor digitado é de notas ou de moedas (opcional)"
          >
            {tipos.map(([t, rot, desenho]) => (
              <button
                key={t}
                type="button"
                className="lancamento-tipo"
                disabled={travado}
                onClick={() => aplicar(escolherTipo(estado, t))}
              >
                <span className="lancamento-tipo-circulo" aria-hidden="true">
                  {SVG(desenho)}
                </span>
                <span>{rot}</span>
              </button>
            ))}
          </div>
          <span className="lancamento-calc-legenda">
            Toque em Notas ou Moedas para fechar o valor. Sem escolha, conta como Notas.
          </span>
          <div className="lancamento-teclado">
            {d(7)}
            {d(8)}
            {d(9)}
            {tecla("÷", () => multiplicarOuDividir(estado, "/"), "operador", "Dividir")}
            {d(4)}
            {d(5)}
            {d(6)}
            {tecla("×", () => multiplicarOuDividir(estado, "*"), "operador", "Multiplicar")}
            {d(1)}
            {d(2)}
            {d(3)}
            {tecla("−", () => somarOuSubtrair(estado, -1), "operador", "Subtrair")}
            {tecla("⌫", () => apagar(estado), "apagar", "Apagar")}
            {d(0)}
            {tecla("=", () => fecharConta(estado), "igual", "Fechar o total")}
            {tecla("+", () => somarOuSubtrair(estado, 1), "operador", "Somar")}
          </div>
          {aviso ? (
            <small className="lancamento-calc-aviso" role="alert">
              {aviso}
            </small>
          ) : null}
        </div>
        <div className="lancamento-valor-rodape">
          <ol className="lancamento-valor-bolas" aria-label="Notas e moedas da conta">
            {tipos.map(([t, rot, desenho]) => {
              const tem = somaDoTipo(estado, t) !== 0;
              return (
                <li key={t} className={tem ? "atual" : ""} title={rot} aria-label={rot + (tem ? ": tem na conta" : "")}>
                  {SVG(desenho)}
                </li>
              );
            })}
          </ol>
          <p className="lancamento-valor-resumo" role="status">
            {resumoDaCalculadora(estado)}
          </p>
        </div>
        {depois}
      </div>
    </section>
  );
}
