import { useLayoutEffect, useRef, type ReactNode } from "react";
import { site } from "../site/globais.ts";
import { MESES } from "../telas/ponto/regras.ts";
import { Svg } from "./Basicos.tsx";

// Peças das telas do Compras em React, com o HTML de base/ui (campo, seletor, vazio, linhaLista, botaoTitulo, pontaDaLista): Folha de
// Pagamento e Despesas Colaboradores (23/12/2026).

export const Vazio = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);

export type Opcao = [valor: string, nome: string];
/** Linha de campo com uma lista de escolha: o ícone pelo nome do campo, o rótulo, a lista e, se houver, a dica embaixo. */
export function CampoEscolha({
  rotulo,
  valor,
  opcoes,
  vazio,
  dica,
  classe,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  opcoes: Opcao[];
  /** Texto da opção sem valor; sem ele, a lista não tem essa opção. */
  vazio?: string;
  dica?: string;
  classe?: string;
  aoMudar: (valor: string) => void;
}) {
  const desenho = site().CicluzComprasUI?.iconeDoCampo?.(rotulo) ?? "";
  return (
    <label className={"compras-campo" + (dica ? " compras-linha-com-nota" : "") + (classe ? " " + classe : "")}>
      <span
        className="compras-campo-icone"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>" }}
      />
      <span className="compras-rotulo">{rotulo}</span>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
        {vazio === undefined ? null : <option value="">{vazio}</option>}
        {opcoes.map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </select>
      {dica ? <small className="profiles-note compras-nota-linha">{dica}</small> : null}
    </label>
  );
}

const Redondo = ({ rotulo, d, acao }: { rotulo: string; d: string; acao: () => void }) => (
  <button className="shortcut-circle compras-redondo" type="button" title={rotulo} aria-label={rotulo} onClick={acao}>
    <Svg d={d} />
  </button>
);
/** ‹ Dezembro 2026 › */
export const BarraDoMes = ({ texto, andar }: { texto: string; andar: (meses: number) => void }) => (
  <div className="folha-mes">
    <Redondo rotulo="Mês anterior" d="m15 6-6 6 6 6" acao={() => andar(-1)} />
    <b aria-live="polite">{texto}</b>
    <Redondo rotulo="Próximo mês" d="m9 6 6 6-6 6" acao={() => andar(1)} />
  </div>
);
export const OPCOES_DE_MES: Opcao[] = MESES.map((nome, i) => [String(i + 1).padStart(2, "0"), nome]);

/** Botão retangular com o círculo na ponta ("+" por padrão). */
export const BotaoTitulo = ({
  children,
  dica,
  d = "M12 5v14M5 12h14",
  desligado,
  aoClicar,
}: {
  children: string;
  dica: string;
  d?: string;
  desligado?: boolean;
  aoClicar: () => void;
}) => (
  <button
    className="btn compras-titulo-botao"
    type="button"
    title={dica}
    aria-label={dica}
    disabled={desligado || undefined}
    onClick={aoClicar}
  >
    {children}
    <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  </button>
);

/** Seção com a contagem e, depois dela, um botão na ponta do cabeçalho; o conteúdo vai solto (a tabela e as notas trazem a própria caixa). */
export const SecaoSolta = ({
  titulo,
  total,
  descricao,
  acao,
  children,
}: {
  titulo: string;
  total: number;
  descricao: string;
  acao?: ReactNode;
  children: ReactNode;
}) => (
  <section className="compras-secao">
    <div className="compras-secao-cab">
      <h3>{titulo}</h3>
      <span className="compras-secao-ponta">
        <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
          {String(total)}
        </span>
        {acao}
      </span>
    </div>
    {children}
  </section>
);

type Gaveta = { arrow: HTMLElement; actions: HTMLElement };
declare const createFinancialActions:
  ((o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => Gaveta) | undefined;

/**
 * Linha de lista com a seta de Editar e Excluir (a gaveta é do site, createFinancialActions); tocar na linha edita. situacao (cadastro que não se
 * apaga): no lugar do Excluir entra Desativar ou Reativar, e o inativo fica apagado. children: o que vai embaixo do texto.
 */
export function LinhaComAcoes({
  d,
  titulo,
  detalhe,
  estado,
  situacao,
  aoEditar,
  aoExcluir,
  children,
}: {
  d: string;
  titulo: string;
  detalhe: string;
  estado: string;
  situacao?: boolean;
  aoEditar: () => void;
  aoExcluir: () => void;
  children?: ReactNode;
}) {
  const linha = useRef<HTMLDivElement>(null);
  const gaveta = useRef<Gaveta | null>(null);
  const acoes = useRef({ aoEditar, aoExcluir });
  acoes.current = { aoEditar, aoExcluir };
  useLayoutEffect(() => {
    if (typeof createFinancialActions !== "function") return;
    const g = createFinancialActions({
      label: titulo,
      container: linha.current!.parentElement!,
      onEdit: () => acoes.current.aoEditar(),
      onDelete: () => acoes.current.aoExcluir(),
    });
    linha.current!.append(g.arrow, g.actions);
    if (situacao !== undefined) site().CicluzUniformUI?.botaoSituacao(linha.current!, situacao, titulo);
    gaveta.current = g;
    return () => {
      g.arrow.remove();
      g.actions.remove();
    };
  }, [titulo, situacao]);
  return (
    <div
      ref={linha}
      className={"compras-linha com-acoes account-list-row" + (situacao === false ? " inativo" : "")}
      tabIndex={0}
      onClick={(e) => {
        if ((e.target as Element).closest("button")) return;
        const g = gaveta.current;
        // Com as ações abertas, o toque na linha só as fecha.
        if (g && !g.actions.hidden) {
          g.actions.hidden = true;
          g.arrow.setAttribute("aria-expanded", "false");
        } else aoEditar();
      }}
      onKeyDown={(e) => {
        if (e.target !== linha.current || e.key !== "Enter") return;
        e.preventDefault();
        aoEditar();
      }}
    >
      <span className="compras-linha-icone">
        <Svg d={d} />
      </span>
      <span className="compras-linha-texto">
        <b>{titulo}</b>
        <small>{detalhe}</small>
        {children}
      </span>
      <span className="compras-linha-direita">
        <span className="account-list-state">{estado}</span>
      </span>
    </div>
  );
}
