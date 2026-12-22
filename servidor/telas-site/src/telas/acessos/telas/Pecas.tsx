import type { ReactNode } from "react";
import { G, SETA, type Perm } from "./dados.ts";
import type { Bloco, Estado, Registro, Registros } from "./estado.ts";
import { ocultaCol } from "./estado.ts";
import type { GrupoDoMenu } from "./leitura.ts";

// Acesso por Tela: as peças pequenas da matriz, com o mesmo HTML de dist/acessos/telas.js.

/** O desenho (U.svg): o <svg> com o miolo pronto ou com um path só. */
export const Svg = ({ d, miolo }: { d?: string | undefined; miolo?: string | undefined }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: miolo ?? '<path d="' + d + '"/>' }} />
);

/** O que as partes da tela recebem para desenhar e para mudar. */
export type Controle = {
  estado: Estado;
  registros: Registros;
  menu: GrupoDoMenu[];
  /** O registro de cada coluna mostrada (na ordem de colunas()). */
  regs: (Registro | null)[];
  seguem: Record<string, number>;
  /** Desenha de novo; irAoFim leva a matriz para a última coluna (a que acabou de abrir). */
  desenhar(irAoFim?: boolean): void;
  abrirAcoes(b: Bloco): void;
  /** Depois de um toque: só os resumos do cabeçalho (a linha tocada se redesenha sozinha). */
  atualizarResumos(): void;
};

/** A célula de uma coluna (blocoEl): recolhida, só fica a faixa estreita. */
export function BlocoCel({
  ctl,
  b,
  extra,
  children,
}: {
  ctl: Controle;
  b: Bloco | null;
  extra?: string;
  children?: ReactNode;
}) {
  const classe =
    "acessos-tl-bloco" +
    (extra ? " " + extra : "") +
    (ctl.estado.modo !== "acoes" && b && ocultaCol(ctl.estado, b) ? " recolhida" : "");
  return <div className={classe}>{children}</div>;
}

/** O ícone de uma permissão, com a seta do lado do pagamento. */
export const IconePerm = ({ p }: { p: Perm }) => (
  <span className="acessos-nivel-ic" aria-hidden="true">
    <Svg d={G[p.g]} />
    {p.seta ? (
      <span className="acessos-nivel-seta">
        <Svg d={SETA[p.seta]} />
      </span>
    ) : null}
  </span>
);

/**
 * Um interruptor ligado ao conjunto de permissões da coluna. Marcação redonda com check (escolha do Rodrigo, 24/11/2026): vazia é só o
 * contorno; ligada enche na cor da origem.
 */
export function Interruptor({
  rotulo,
  ligado,
  desligado,
  titulo,
  aoMudar,
}: {
  rotulo: string;
  ligado: boolean;
  desligado: boolean;
  titulo?: string;
  aoMudar: (liga: boolean) => void;
}) {
  return (
    <button
      className="acessos-marca"
      type="button"
      disabled={desligado}
      role="checkbox"
      aria-checked={ligado}
      aria-label={rotulo}
      title={titulo}
      onClick={() => aoMudar(!ligado)}
    >
      <Svg d="m5 12 4.5 4.5L19 7" />
    </button>
  );
}

/** O botão redondo "+" do sistema. Aberto, o "+" vira "×". */
export const BotaoMais = ({
  rotulo,
  aberto,
  semOpcao,
  acao,
}: {
  rotulo: string;
  aberto: boolean;
  semOpcao: boolean;
  acao: () => void;
}) => (
  <button
    className="shortcut-circle compras-redondo acessos-telas-mais"
    type="button"
    title={rotulo}
    aria-label={rotulo}
    aria-expanded={aberto}
    aria-disabled={semOpcao ? "true" : undefined}
    onClick={acao}
  >
    <Svg d={G.mais} />
  </button>
);
