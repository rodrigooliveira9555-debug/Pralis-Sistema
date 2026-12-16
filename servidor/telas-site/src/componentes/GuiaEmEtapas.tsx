import { Fragment, useLayoutEffect, useRef, type ReactElement, type ReactNode } from "react";
import { mostrar } from "./Etapas.tsx";

// O lançamento em etapas das telas do DP (Marco, 15/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página
// só"; piloto em DES - Exames Ocupacionais): o cartão de etapas de anel do Novo cliente (CicluzStepper), uma etapa à vista e o rodapé
// Voltar · Cancelar · Avançar; Salvar na última etapa (ou em qualquer uma, editando). Vai dentro do <form> que o site leva para a janela
// de edição: TODAS as etapas ficam montadas (os campos não controlados continuam lidos pelas refs) e só a de agora aparece.
// Os filhos diretos do <form> são fixos e nenhum é h3.uniforms-heading: o agrupador antigo (people-header-pilot.js) não mexe neles.

const VOLTAR = "M15 18l-6-6 6-6";

type Barra = { el: HTMLElement; update(passos: { label: string }[], atual?: number): void };
type DoSite = {
  CicluzStepper?: {
    create(o: {
      layout: "anel";
      steps: { label: string }[];
      current: number;
      label: string;
      podeIr(i: number): boolean;
      vigiar: HTMLElement;
      onSelect(i: number): void;
    }): Barra;
  };
  CicluzComprasUI?: {
    rotuloNoCampo?(raiz: HTMLElement): () => void;
    sinalizarObrigatorios?(raiz: HTMLElement): number;
  };
};
const doSite = () => window as unknown as DoSite;

export type PropsDaGuia = {
  form: HTMLFormElement;
  /** Nome de cada etapa (o anel e o "Etapa N de M: nome" de cada grupo). */
  etapas: readonly string[];
  /** Nome do anel para o leitor de tela (ex.: "Etapas da guia de exame"). */
  rotuloDoAnel: string;
  passo: number;
  podeIr(i: number): boolean;
  irPara(i: number): void;
  /** Confere a etapa de agora e avança; devolve se avançou (sem avançar, marca os obrigatórios vazios da etapa). */
  avancar(): boolean;
  cancelar(): void;
  salvando: boolean;
  /** Salvar aparece também fora da última etapa (editando um registro, como no Novo cliente). */
  salvarSempre: boolean;
  rotuloSalvar?: string;
  /** Na última etapa, depois do Salvar (ex.: o Salvar e enviar dos exames). */
  noFim?: ReactNode;
  /** Sobe quando o controle escreve num campo: o nome dentro do campo se repinta. */
  pintura: unknown;
  erro: string;
  aviso: string;
  /** Classe a mais do rodapé (o CSS de cada tela). */
  classeDoRodape?: string;
  children: ReactNode[];
};

export function GuiaEmEtapas(p: PropsDaGuia) {
  const caixaDoAnel = useRef<HTMLDivElement>(null);
  const anel = useRef<Barra | null>(null);
  const pintarRotulos = useRef<(() => void) | null>(null);
  const grupos = useRef<(HTMLDivElement | null)[]>([]);
  const passos = p.etapas.map((label) => ({ label }));
  // O anel consulta podeIr e irPara de agora (o controle troca de estado, a função é a mesma).
  const atual = useRef(p);
  atual.current = p;

  // O anel, uma vez: o anel repinta sozinho a cada tecla (vigiar) e libera a etapa cujas anteriores estão certas.
  useLayoutEffect(() => {
    const S = doSite().CicluzStepper;
    if (S) {
      anel.current = S.create({
        layout: "anel",
        steps: atual.current.etapas.map((label) => ({ label })),
        current: atual.current.passo,
        label: atual.current.rotuloDoAnel,
        podeIr: (i) => atual.current.podeIr(i),
        vigiar: atual.current.form,
        onSelect: (i) => atual.current.irPara(i),
      });
      caixaDoAnel.current!.replaceChildren(anel.current.el);
    }
  }, []);
  // A cada troca de etapa ou valor escrito pelo controle: o anel na etapa de agora e o nome dentro do campo.
  useLayoutEffect(() => {
    anel.current?.update(
      atual.current.etapas.map((label) => ({ label })),
      p.passo,
    );
    // dist/compras/ui.js carrega depois deste pacote: o nome dentro do campo liga na primeira pintura em que ele já existe.
    if (!pintarRotulos.current)
      pintarRotulos.current = doSite().CicluzComprasUI?.rotuloNoCampo?.(atual.current.form) || null;
    pintarRotulos.current?.();
  }, [p.passo, p.pintura]);

  // Ao trocar de etapa, a janela volta ao topo (no celular a etapa anterior podia estar rolada até o fim; o anel fica preso em cima).
  const primeira = useRef(true);
  useLayoutEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    let n = atual.current.form.parentElement;
    while (n && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)))
      n = n.parentElement;
    n?.scrollTo({ top: 0 });
  }, [p.passo]);

  const ultima = p.passo === passos.length - 1;
  const desligado = p.salvando || undefined;
  const avancar = () => {
    if (!p.avancar()) {
      const grupo = grupos.current[atual.current.passo];
      if (grupo) doSite().CicluzComprasUI?.sinalizarObrigatorios?.(grupo);
    }
  };
  const rodape: (ReactElement | false)[] = [
    p.passo > 0 && (
      <button
        key="voltar"
        className="btn secondary footer-cancel-accent form-back-action"
        type="button"
        disabled={desligado}
        onClick={() => p.irPara(p.passo - 1)}
      >
        Voltar
        <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d={VOLTAR} />
        </svg>
      </button>
    ),
    <button
      key="cancelar"
      className="btn secondary footer-cancel-accent"
      type="button"
      disabled={desligado}
      onClick={p.cancelar}
    >
      Cancelar
    </button>,
    (ultima || p.salvarSempre) && (
      <button key="salvar" className="btn" type="submit" disabled={desligado}>
        {p.rotuloSalvar ?? "Salvar"}
      </button>
    ),
    !ultima && (
      <button key="avancar" className="btn form-next-action" type="button" disabled={desligado} onClick={avancar}>
        Avançar
      </button>
    ),
    ultima && !!p.noFim && <Fragment key="fim">{p.noFim}</Fragment>,
  ];

  return (
    <>
      <div className="uniforms-wide compras-largo stepper-caixa" ref={caixaDoAnel} />
      {p.children.map((conteudo, k) => (
        <div
          key={k}
          className="uniforms-wide compras-etapa"
          style={mostrar(k === p.passo)}
          ref={(n) => {
            grupos.current[k] = n;
          }}
          role="group"
          aria-label={"Etapa " + (k + 1) + " de " + passos.length + ": " + p.etapas[k]}
        >
          {conteudo}
        </div>
      ))}
      <p className="uniforms-wide profiles-error" role="alert">
        {p.erro}
      </p>
      {/* Com a janela fechada, o aviso aparece na página (cada tela o mostra acima da lista). */}
      <p className="uniforms-wide profiles-note" role="status">
        {p.form.hidden ? "" : p.aviso}
      </p>
      <div className={"uniforms-wide compras-form-rodape compras-etapas-nav " + (p.classeDoRodape ?? "")}>
        {rodape.filter(Boolean)}
      </div>
    </>
  );
}
