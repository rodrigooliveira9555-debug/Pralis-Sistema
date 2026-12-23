import type { ReactNode } from "react";
import { PILL, type Estado } from "../telas/checklist/regras.ts";
import { ICONE } from "../site/icones.ts";

// Peças com o HTML EXATO das telas do site (dist/uniforms.js): mesma tag, mesmas classes e os atributos na mesma ordem. Não mude a
// ordem das props: o React grava os atributos na ordem em que aparecem, e a prova de "design idêntico" compara o HTML também.

export const Svg = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Selo de situação (.pill). */
export const Selo = ({ estado, children }: { estado: Estado; children: ReactNode }) => (
  <span className={"pill " + PILL[estado]}>{children}</span>
);

/** Botão redondo de ação de linha de tabela (iconButton do site), com o nome na dica. */
export const BotaoIcone = ({
  rotulo,
  icone,
  destaque,
  perigo,
  onClick,
}: {
  rotulo: string;
  icone: keyof typeof ICONE;
  destaque?: boolean;
  /** Ação que apaga (is-danger). */
  perigo?: boolean;
  onClick: () => void;
}) => (
  <button
    className={"uniforms-icon-action" + (destaque ? " is-accent" : "") + (perigo ? " is-danger" : "")}
    type="button"
    data-tip={rotulo}
    aria-label={rotulo}
    onClick={onClick}
  >
    <Svg d={ICONE[icone]} />
  </button>
);

/** Botão com texto (button do site: "btn" ou "btn secondary"). O site acrescenta o círculo com o ícone depois (botoes-padrao.ts). */
export const Botao = ({
  children,
  secundario,
  desligado,
  dica,
  onClick,
}: {
  children: string;
  secundario?: boolean | undefined;
  desligado?: boolean;
  /** Por que está desligado. */
  dica?: string | undefined;
  onClick: () => void;
}) => (
  <button
    className={secundario ? "btn secondary" : "btn"}
    type="button"
    disabled={desligado || undefined}
    title={dica}
    onClick={onClick}
  >
    {children}
  </button>
);
