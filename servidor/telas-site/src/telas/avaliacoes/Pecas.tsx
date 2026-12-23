import type { ReactNode } from "react";
import type { Opcao } from "./site.ts";

// Peças das Avaliações, com o HTML da tela antiga. O site agrupa os campos de um .form-fields num quadro depois de desenhar: por isso os
// filhos dele são sempre os mesmos (o que falta fica vazio, não some).

/** Rótulo com o seletor dentro; a primeira opção é o convite, sem valor. */
export const CampoEscolha = ({
  nome,
  convite,
  opcoes,
  valor,
  aoMudar,
  largo,
}: {
  nome: string;
  convite: string;
  opcoes: Opcao[];
  valor: string;
  aoMudar: (valor: string) => void;
  largo?: boolean;
}) => (
  <label className={largo ? "uniforms-wide" : undefined}>
    {nome}
    <select aria-label={nome.replace(/\s*\*$/, "")} value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
      <option value="">{convite}</option>
      {opcoes.map(([v, texto]) => (
        <option key={v} value={v}>
          {texto}
        </option>
      ))}
    </select>
  </label>
);
export const Botoes = ({ children }: { children: ReactNode }) => <div className="people-banner-tools">{children}</div>;
export const Erro = ({ texto }: { texto: string }) => (
  <p className="uniforms-wide profiles-error" role="alert">
    {texto}
  </p>
);
export const Aviso = ({ texto }: { texto: string }) => (
  <p className="uniforms-wide profiles-note" role="status">
    {texto}
  </p>
);
