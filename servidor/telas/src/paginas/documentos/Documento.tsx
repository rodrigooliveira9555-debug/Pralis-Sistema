import type { ReactNode } from "react";
import { Tela } from "../../moldura/Tela";
import type { Bloco, Documento as DadosDoDocumento } from "./tipos";

// Tela de leitura de um documento do menu Desenvolvimento do Sistema (era a "documentacao-view" do dist/desenvolvimento-menu.js).
// Só leitura: nada é gravado. O texto entra como texto (React escapa tudo); a rolagem lateral de tabela e de código fica dentro da
// caixa de cada uma, nunca na página.

function DesenharBloco({ bloco }: { bloco: Bloco }) {
  switch (bloco.t) {
    case "h2":
      return <h2>{bloco.x}</h2>;
    case "h3":
      return <h3>{bloco.x}</h3>;
    case "rotulo":
      return <p className="doc-rotulo">{bloco.x}</p>;
    case "p":
      return <p>{bloco.x}</p>;
    case "ul":
      return (
        <ul>
          {bloco.x.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol>
          {bloco.x.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      );
    case "codigo":
      return (
        <figure className="doc-codigo">
          {bloco.rotulo ? <figcaption>{bloco.rotulo}</figcaption> : null}
          <pre tabIndex={0}>
            <code>{bloco.x.join("\n")}</code>
          </pre>
        </figure>
      );
    case "tabela":
      return (
        <div className="doc-tabela" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {bloco.cab.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bloco.linhas.map((linha, i) => (
                <tr key={i}>
                  {linha.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

type Props = { titulo: string; subtitulo: string; selo: ReactNode; documento: DadosDoDocumento };

/** Padrão do Modelo (Rodrigo, 23/12/2026): cada título de seção (h2) vira o título de um bloco, e o que vem embaixo dele vai num
 *  quadro com a faixa na cor do cabeçalho. O que vem antes do primeiro título fica num quadro sem título. */
type Secao = { titulo?: string; blocos: Bloco[] };
export function emSecoes(blocos: Bloco[]): Secao[] {
  const secoes: Secao[] = [];
  for (const bloco of blocos) {
    if (bloco.t === "h2") secoes.push({ titulo: bloco.x, blocos: [] });
    else {
      if (!secoes.length) secoes.push({ blocos: [] });
      secoes[secoes.length - 1]!.blocos.push(bloco);
    }
  }
  return secoes;
}

export function TelaDocumento({ titulo, subtitulo, selo, documento }: Props) {
  return (
    <Tela origem="formularios" titulo={titulo} subtitulo={subtitulo} selo={selo}>
      <article className="doc">
        <p className="doc-titulo">{documento.titulo}</p>
        <p className="doc-fonte">{documento.fonte}</p>
        {emSecoes(documento.blocos).map((secao, i) => (
          <section key={i} className="doc-secao">
            {secao.titulo ? <h2 className="doc-secao-titulo">{secao.titulo}</h2> : null}
            {secao.blocos.length ? (
              <div className="doc-quadro">
                {secao.blocos.map((bloco, j) => (
                  <DesenharBloco key={j} bloco={bloco} />
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </article>
    </Tela>
  );
}

/** O ícone do cartão do menu, em traço (o mesmo desenho do base/pecas/menu-desenvolvimento.ts). */
export function IconeDoCartao({ children }: { children: ReactNode }) {
  return (
    <svg
      className="tela-selo-desenho"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
