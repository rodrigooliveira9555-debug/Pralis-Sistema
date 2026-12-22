import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { LinhaCampo } from "./pecas.tsx";

// Caixa — os campos do formulário linha por linha que guardam o que se digita (dinheiro, texto e escolha) e o quadro grande do valor. Mesmo
// HTML de dist/caixa/caixa-ui.js. Os campos de texto não são controlados: o site põe a máscara de dinheiro neles; quem precisa recomeçar
// remonta o campo (key).

type Regras = { CicluzFieldRules?: { moneyMask?(texto: string): string } };
export type RefDoCampo = RefObject<HTMLInputElement | null>;
/** Quem envolve o campo na linha põe a classe e o nome acessível (LinhaDe). */
type DaLinha = { className?: string; "aria-label"?: string };

export type OpcoesDoDinheiro = {
  valor?: string;
  campo?: RefDoCampo;
  /** O exemplo dentro do campo; vazio tira. */
  placeholder?: string;
  aoDigitar?: (texto: string) => void;
  /** Põe o atributo required no campo. */
  exigido?: boolean;
  soLeitura?: boolean;
  semCompletar?: boolean;
};

/**
 * Campo de dinheiro. A máscara do sistema entra NA HORA da digitação, antes de quem ouve: sem isto a máscara global roda depois e o valor
 * guardado sai cru ("R$ 3,540").
 */
export function CampoDinheiro({
  valor = "",
  campo,
  placeholder = "0,00",
  aoDigitar,
  exigido,
  soLeitura,
  semCompletar = true,
  ...linha
}: DaLinha & OpcoesDoDinheiro) {
  const proprio = useRef<HTMLInputElement>(null);
  const ref = campo ?? proprio;
  const digitar = useRef(aoDigitar);
  digitar.current = aoDigitar;
  useLayoutEffect(() => {
    const i = ref.current;
    if (!i) return;
    valorInicial(valor)(i);
    const ouvir = () => {
      const mascara = (window as Regras).CicluzFieldRules?.moneyMask;
      if (mascara) {
        i.value = mascara(i.value);
        i.setSelectionRange(i.value.length, i.value.length);
      }
      digitar.current?.(i.value);
    };
    i.addEventListener("input", ouvir);
    return () => i.removeEventListener("input", ouvir);
    // O campo nasce com o valor; quem precisa recomeçar remonta (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      placeholder={placeholder || undefined}
      autoComplete={semCompletar ? "off" : undefined}
      required={exigido}
      readOnly={soLeitura}
      {...linha}
    />
  );
}
export const LinhaDinheiro = ({
  rotulo,
  obrigatorio = false,
  ...campo
}: OpcoesDoDinheiro & { rotulo: string; obrigatorio?: boolean }) => (
  <LinhaCampo rotulo={rotulo} obrigatorio={obrigatorio}>
    <CampoDinheiro {...campo} />
  </LinhaCampo>
);

/** Campo de texto que nasce com um valor. aoDigitar ouve cada letra; aoConfirmar, só ao sair do campo ou no Enter ("change" do navegador). */
export function CampoTexto({
  valor = "",
  campo,
  aoDigitar,
  aoConfirmar,
  comoDigitado = false,
  ...resto
}: DaLinha & {
  valor?: string;
  campo?: RefDoCampo;
  placeholder?: string;
  maxLength?: number;
  aoDigitar?: (texto: string) => void;
  aoConfirmar?: (texto: string) => void;
  /** Fica como foi digitado: o site não põe em "Nome Próprio" ao sair do campo (lacre: SNG-014 não vira Sng-014). */
  comoDigitado?: boolean;
}) {
  const proprio = useRef<HTMLInputElement>(null);
  const ref = campo ?? proprio;
  const funcoes = useRef({ aoDigitar, aoConfirmar });
  funcoes.current = { aoDigitar, aoConfirmar };
  useLayoutEffect(() => {
    const i = ref.current;
    if (!i) return;
    valorInicial(valor, comoDigitado)(i);
    const digitar = () => funcoes.current.aoDigitar?.(i.value);
    const confirmar = () => funcoes.current.aoConfirmar?.(i.value);
    i.addEventListener("input", digitar);
    i.addEventListener("change", confirmar);
    return () => {
      i.removeEventListener("input", digitar);
      i.removeEventListener("change", confirmar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <input ref={ref} type="text" autoComplete="off" {...resto} />;
}

/** Linha de escolha obrigatória em lista. */
export const LinhaEscolha = ({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: [string, string][];
  valor: string;
  aoMudar: (v: string) => void;
}) => (
  <LinhaCampo rotulo={rotulo} obrigatorio>
    <select required value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
      <option value="">Escolha…</option>
      {opcoes.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  </LinhaCampo>
);

/** O quadro grande do topo com um total só de leitura (a soma das linhas que se digitam embaixo). */
export const QuadroTotal = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <div className="transferencia-valor-cab">
    <span className="transferencia-valor-rotulo">{rotulo}</span>
    <output className="transferencia-valor-total" aria-label={rotulo}>
      {valor}
    </output>
  </div>
);
/** O quadro grande do topo com o valor principal digitável e a linha de resumo. */
export const QuadroValor = ({
  rotulo,
  nome = rotulo,
  resumo,
  ...campo
}: OpcoesDoDinheiro & {
  rotulo: string;
  /** O nome para o leitor de tela, quando não é o rótulo. */
  nome?: string;
  resumo?: ReactNode;
}) => (
  <div className="transferencia-valor-cab">
    <span className="transferencia-valor-rotulo">{rotulo}</span>
    <CampoDinheiro className="transferencia-calc-tela" aria-label={nome} placeholder="R$ 0,00" {...campo} />
    <p className="transferencia-calc-resumo" role="status">
      {resumo}
    </p>
  </div>
);

/** O aviso do que impede de seguir (role alert, sempre presente na tela). */
export const Pendencia = ({ erro }: { erro: string }) => (
  <div className="caixa-pendencias" role="alert">
    {erro ? <b>{erro}</b> : null}
  </div>
);
