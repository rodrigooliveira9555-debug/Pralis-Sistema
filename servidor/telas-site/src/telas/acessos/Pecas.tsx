import { Children, cloneElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { janela } from "./site.ts";

// DP/Acessos: as peças de dist/compras/ui.js e base/acessos/modulo.ts que as telas de Configurações usam, com o mesmo HTML (secao, vazio,
// situacao, nota, chips, campo, CicluzAcessos.grupo e campoSenha). O site mexe nesses nós depois de desenhar (ícone da linha, classes
// de campo, estilo do select): por isso os nós ficam e só o que está dentro deles muda; o que some e volta usa hidden.

const svg = (path: string) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + "</svg>";

/** O ícone da linha pelo nome do campo (U.iconeDoCampo), o mesmo que o iconarLinhas poria. */
export const Icone = ({ de }: { de: string }) => (
  <span
    className="compras-campo-icone"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: svg(janela().CicluzComprasUI?.iconeDoCampo(de) ?? "") }}
  />
);

/** O desenho de um path só, como U.svg. */
export const Desenho = ({ d, className }: { d: string; className?: string }) => (
  <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg('<path d="' + d + '"/>') }} />
);

export function Secao({
  titulo,
  contador,
  children,
}: {
  titulo: string;
  contador?: number | string;
  children?: ReactNode;
}) {
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>
          {titulo}
          {contador !== undefined ? (
            <span className={"compras-conta" + (contador ? " ativa" : "")}>{String(contador)}</span>
          ) : null}
        </h3>
      </div>
      {children}
    </section>
  );
}

export const Vazio = ({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
    {children}
  </div>
);

export const Situacao = ({ texto, tom = "neutro" }: { texto: string; tom?: string }) => (
  <span className={"compras-situacao tom-" + tom}>{texto}</span>
);

export const Nota = ({ children, hidden }: { children: ReactNode; hidden?: boolean }) => (
  <p className="profiles-note" hidden={hidden}>
    {children}
  </p>
);

/** Botão de texto do site (U.botao): classe "btn secondary" por padrão. */
export const Botao = ({
  texto,
  aoTocar,
  classe = "btn secondary",
}: {
  texto: string;
  aoTocar: () => void;
  classe?: string;
}) => (
  <button key={texto} className={classe} type="button" onClick={aoTocar}>
    {texto}
  </button>
);

/**
 * Chips de escolha única (U.chips). Controlados: quem usa guarda a escolha; quando o marcado depende de outra coisa (o que vai valer ao
 * salvar), quem usa passa esse valor, como o box.atualizar(v) da antiga.
 */
export function Chips<V extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
}: {
  opcoes: [V, string][];
  valor: V;
  aoMudar: (v: V) => void;
  rotulo?: string;
}) {
  return (
    <div className="compras-chips" role="group" aria-label={rotulo}>
      {opcoes.map(([v, t]) => (
        <button
          key={v}
          className={"compras-chip" + (v === valor ? " ativo" : "")}
          type="button"
          aria-pressed={v === valor}
          onClick={() => aoMudar(v)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

let seqGrupo = 0;
/** Ids dos rótulos dos grupos (CicluzAcessos.grupo usa acessos-grupo-N; aqui a mesma forma, com outra faixa de números). */
export const novoIdDeGrupo = () => "acessos-grupo-r" + ++seqGrupo;

/**
 * Rótulo de um grupo de botões (CicluzAcessos.grupo). Não usa <label>: com botão dentro, tocar no rótulo ou na dica acionaria o
 * primeiro botão.
 */
export function Grupo({
  rotulo,
  dica,
  hidden,
  children,
}: {
  rotulo: string;
  dica?: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  const [id] = useState(novoIdDeGrupo);
  return (
    <div className="compras-campo acessos-grupo" role="group" aria-labelledby={id} hidden={hidden}>
      <Icone de={rotulo} />
      <span className="compras-rotulo" id={id}>
        {rotulo}
      </span>
      {children}
      {dica ? <small className="profiles-note">{dica}</small> : null}
    </div>
  );
}

/** Linha de campo (U.campo): o nome e o controle, que ganha o nome acessível. */
export function Campo({ rotulo, children, extra }: { rotulo: string; children: ReactElement; extra?: ReactNode }) {
  const campo = Children.only(children);
  return (
    <label className="compras-campo">
      <Icone de={rotulo} />
      <span className="compras-rotulo">{rotulo}</span>
      {isValidElement(campo)
        ? cloneElement(campo as ReactElement<Record<string, unknown>>, { "aria-label": rotulo })
        : campo}
      {extra}
    </label>
  );
}
