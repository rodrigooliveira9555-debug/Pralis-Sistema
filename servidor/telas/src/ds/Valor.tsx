import {
  apagar,
  calculadoraInicial,
  centavosAVista,
  definirTotal,
  digitar,
  escolherTipo,
  fecharConta,
  finalizarCalculadora,
  multiplicarOuDividir,
  reaisDaCalculadora,
  resumoDaCalculadora,
  somaDoTipo,
  somarOuSubtrair,
  visorDaCalculadora,
  type EstadoCalculadora,
} from "@cicluz/shared";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from "react";
import { Desenho, ICONE } from "./Pecas";

// Peças do Design System em React (parte 2, 22/12/2026): o cartão do valor com a calculadora (o da Nova Transferência e do Modelo de
// lançamento). O mesmo cartão branco das etapas, colado na faixa do cabeçalho: o selo com o nome e o Fixo/Solto em cima, o valor (botão que
// abre a calculadora), Notas e Moedas, a legenda, o teclado de 72 × 36 e, no rodapé, as bolinhas de Notas e Moedas e a conta feita.
// A conta é a de @cicluz/shared (lancamentos/calculadora.ts, em centavos), a mesma dos Lançamentos, da Transferência e do site.

const DINHEIRO = ["M3 6h18v12H3z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M6 9v.01M18 15v.01"];
const MOEDA = [
  "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z",
  "M14.6 9.6c-.5-.9-1.4-1.4-2.6-1.4-1.5 0-2.5.8-2.5 1.9 0 2.5 5.2 1.3 5.2 4 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.2-.5-2.7-1.5M12 6.6v10.8",
];
const CALCULADORA = [
  "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z",
  "M8 7h8v3H8zM8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01M16 17h.01",
];
const APAGAR = "M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1ZM12.5 9.5l5 5M17.5 9.5l-5 5";

export type ValorFinal = { erro: string } | { total: number; notas: number; moedas: number };
/** O que a tela pede ao cartão: o valor fechado (finalizar), o à vista (centavos) e trocar por um total (definir). */
export type AlcaValor = { finalizar: () => ValorFinal; centavos: () => number; definir: (c: number) => void };

type Props = {
  rotulo: string;
  /** Centavos de um lançamento já gravado (entra fechado). */
  inicial?: number;
  travado?: boolean;
  aoMudar?: (centavos: number) => void;
};

export const CartaoValor = forwardRef<AlcaValor, Props>(function CartaoValor(
  { rotulo, inicial = 0, travado, aoMudar },
  ref,
) {
  const [estado, setEstado] = useState(() => calculadoraInicial(inicial));
  const [aviso, setAviso] = useState("");
  const [aberta, setAberta] = useState(false);
  const [fixo, setFixo] = useState(true);
  const cartao = useRef<HTMLDivElement | null>(null);
  const nome = rotulo.replace(/ *\*$/, "");

  const aplicar = (r: { estado: EstadoCalculadora; aviso: string }) => {
    setEstado(r.estado);
    setAviso(r.aviso);
  };
  useEffect(() => {
    aoMudar?.(centavosAVista(estado));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
  // Tocar fora do cartão fecha a calculadora (o que foi digitado fica). Fecha no "click" (depois do toque inteiro), e não no
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: MouseEvent) => {
      if (cartao.current && !cartao.current.contains(e.target as Node)) setAberta(false);
    };
    document.addEventListener("click", fora);
    return () => document.removeEventListener("click", fora);
  }, [aberta]);

  useImperativeHandle(ref, () => ({
    finalizar: () => {
      const r = finalizarCalculadora(estado);
      if ("erro" in r && !travado) setAberta(true); // a mensagem pede o "=": o teclado volta à vista
      return r;
    },
    centavos: () => centavosAVista(estado),
    definir: (c: number) => {
      if (!travado) setEstado((e) => definirTotal(e, c));
    },
  }));

  const igual = () => {
    const r = fecharConta(estado);
    aplicar(r);
    if (!r.aviso && r.estado.fechado) setAberta(false);
  };
  const tipo = (t: "notas" | "moedas") => {
    aplicar(escolherTipo(estado, t));
    setAberta(true);
  };
  const ATALHOS: Record<string, () => void> = {
    "+": () => aplicar(somarOuSubtrair(estado, 1)),
    "-": () => aplicar(somarOuSubtrair(estado, -1)),
    "*": () => aplicar(multiplicarOuDividir(estado, "*")),
    x: () => aplicar(multiplicarOuDividir(estado, "*")),
    X: () => aplicar(multiplicarOuDividir(estado, "*")),
    "/": () => aplicar(multiplicarOuDividir(estado, "/")),
    n: () => tipo("notas"),
    N: () => tipo("notas"),
    m: () => tipo("moedas"),
    M: () => tipo("moedas"),
  };
  // Teclado do computador: números, Backspace, + − * / (x também), N e M e "=" (ou Enter). Digitar com a calculadora fechada abre.
  function tecladoFisico(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || travado) return;
    if (e.key === "Escape" && aberta) {
      setAberta(false);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === " " || (e.key === "Enter" && !aberta)) {
      setAberta(!aberta);
      e.preventDefault();
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      setAberta(true);
      aplicar(digitar(estado, e.key));
    } else if (e.key === "Backspace") aplicar(apagar(estado));
    else if (e.key === "=" || e.key === "Enter") igual();
    else if (ATALHOS[e.key]) ATALHOS[e.key]!();
    else return;
    e.preventDefault();
  }

  const visto = visorDaCalculadora(estado);
  const tecla = (texto: string, acao: () => void, classe = "", aria?: string) => (
    <button
      key={texto + classe}
      type="button"
      className={"ds-tecla" + (classe ? " " + classe : "")}
      aria-label={aria}
      title={aria}
      onClick={acao}
    >
      {texto === "⌫" ? <Desenho d={APAGAR} tamanho={20} /> : texto}
    </button>
  );
  const d = (n: string) => tecla(n, () => aplicar(digitar(estado, n)));
  const op = (texto: string, acao: () => void, aria: string) => tecla(texto, acao, "ds-tecla-op", aria);

  return (
    <div className={"ds-etapas-wrap" + (fixo ? " ds-etapas-fixo" : "")}>
      <div ref={cartao} className="ds-etapas ds-valor" role="group" aria-label={nome}>
        <div className="ds-etapas-topo">
          <span className="ds-etapas-selo">
            <span className="ds-etapas-selo-bola">
              <Desenho d={DINHEIRO} tamanho={14} />
            </span>
            {rotulo}
          </span>
          <button
            type="button"
            className="ds-etapas-fixar"
            aria-pressed={fixo}
            aria-label={fixo ? "Soltar o cartão (rola com a tela)" : "Fixar o cartão no alto"}
            onClick={() => setFixo(!fixo)}
          >
            <span className="ds-etapas-selo-bola">
              <Desenho d={ICONE.fixar} tamanho={14} />
            </span>
            {fixo ? "Fixo" : "Solto"}
          </button>
        </div>
        <button
          type="button"
          className={"ds-valor-tela" + (visto ? "" : " vazio")}
          aria-expanded={aberta}
          aria-controls="ds-valor-calculadora"
          aria-label={nome + ": " + (visto || "R$ 0,00") + ". Abrir a calculadora"}
          disabled={travado}
          onClick={() => setAberta(!aberta)}
          onKeyDown={tecladoFisico}
        >
          <span className="ds-valor-numero">{visto || "R$ 0,00"}</span>
          <span className="ds-valor-redondo" aria-hidden="true">
            <Desenho d={CALCULADORA} tamanho={20} />
          </span>
        </button>
        {aberta ? (
          <div className="ds-calc" id="ds-valor-calculadora">
            <div
              className="ds-calc-tipos"
              role="group"
              aria-label="O valor digitado é de notas ou de moedas (opcional)"
            >
              {(
                [
                  ["notas", "Notas", DINHEIRO],
                  ["moedas", "Moedas", MOEDA],
                ] as const
              ).map(([t, texto, desenho]) => (
                <button key={t} type="button" className="ds-calc-tipo" onClick={() => tipo(t)}>
                  <span className="ds-calc-tipo-circulo" aria-hidden="true">
                    <Desenho d={[...desenho]} tamanho={20} />
                  </span>
                  <span>{texto}</span>
                </button>
              ))}
            </div>
            <span className="ds-calc-legenda">
              Toque em Notas ou Moedas para fechar o valor. Sem escolha, conta como Notas.
            </span>
            <div className="ds-teclado">
              {d("7")}
              {d("8")}
              {d("9")}
              {op("÷", () => aplicar(multiplicarOuDividir(estado, "/")), "Dividir")}
              {d("4")}
              {d("5")}
              {d("6")}
              {op("×", () => aplicar(multiplicarOuDividir(estado, "*")), "Multiplicar")}
              {d("1")}
              {d("2")}
              {d("3")}
              {op("−", () => aplicar(somarOuSubtrair(estado, -1)), "Subtrair")}
              {tecla("⌫", () => aplicar(apagar(estado)), "", "Apagar")}
              {d("0")}
              {tecla("=", igual, "ds-tecla-igual", "Fechar o total")}
              {op("+", () => aplicar(somarOuSubtrair(estado, 1)), "Somar")}
            </div>
            {aviso ? (
              <small className="ds-calc-aviso" role="alert">
                {aviso}
              </small>
            ) : null}
          </div>
        ) : null}
        <div className="ds-etapas-rodape">
          <ol className="ds-etapas-passos" aria-label="Notas e moedas da conta">
            {(
              [
                ["notas", "Notas", DINHEIRO],
                ["moedas", "Moedas", MOEDA],
              ] as const
            ).map(([t, texto, desenho]) => {
              const tem = somaDoTipo(estado, t) !== 0;
              const titulo = texto + (tem ? ": " + reaisDaCalculadora(somaDoTipo(estado, t)) : "");
              return (
                <li key={t}>
                  <span className={"ds-etapas-num" + (tem ? " atual" : "")} title={titulo} aria-label={titulo}>
                    <Desenho d={[...desenho]} tamanho={14} />
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="ds-etapas-fim ds-valor-resumo" role="status">
            {resumoDaCalculadora(estado)}
          </p>
        </div>
      </div>
    </div>
  );
});
