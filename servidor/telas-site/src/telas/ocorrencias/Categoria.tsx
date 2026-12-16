import { Fragment, type ReactNode } from "react";
import { Campo, Nota, Quadro } from "../../componentes/Etapas.tsx";
import { dataBR, lerData, mascaraData } from "../../site/formato.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as M from "./matriz.ts";

// A categoria do lançamento (etapa 2), antes a matriz de dist/occurrence-matrix.js: Categoria e Subcategoria do cadastro de DES - Tipos de
// Ocorrência, o documento associado e o apoio à decisão (o que o cadastro diz); depois, o histórico da pessoa na mesma categoria, com o
// período. As linhas são as do padrão (Campo); o histórico é uma lista de linhas, sem tabela.

type P = { ctl: ControleOcorrencias; e: EstadoOcorrencias };

/** Categoria, subcategoria e documento; os filhos (o modelo e a escada) vêm logo depois, no mesmo quadro. */
export function CamposDaCategoria({ ctl, e, children }: P & { children?: ReactNode }) {
  const x = M.escolha(e.tipo, e.categoria, e.linha);
  const categorias = M.categoriasDoTipo(e.tipo, e.categoria);
  const subs = M.subcategoriasDe(e.tipo, x.categoria, e.linha);
  const nota = M.notaDaCategoria(e.tipo, e.categoria, e.linha);
  const doc = M.documentoDaLinha(x.linha);
  const apoio = M.apoioADecisao(x.linha);
  return (
    <Quadro titulo="Categoria">
      <Campo rotulo="Categoria" iconeDe="Categoria">
        <select
          value={x.categoria}
          disabled={!e.tipo || !categorias.length}
          onChange={(ev) => ctl.campo("categoria", ev.currentTarget.value)}
        >
          <option value="">{e.tipo ? "Selecione a categoria" : "Escolha o tipo primeiro"}</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Subcategoria" iconeDe="Subcategoria">
        <select
          value={x.linha}
          disabled={!x.categoria || !subs.length}
          onChange={(ev) => ctl.campo("linha", ev.currentTarget.value)}
        >
          <option value="">{x.categoria ? "Selecione a subcategoria" : "Escolha a categoria primeiro"}</option>
          {subs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
      </Campo>
      <p className="profiles-note compras-largo" role="status" hidden={!nota}>
        {nota}
      </p>
      <Campo rotulo="Documento associado" iconeDe="Documento">
        <input
          readOnly
          tabIndex={-1}
          className={doc.pendente ? "is-pending" : undefined}
          placeholder="Preenchido ao escolher a subcategoria"
          value={doc.texto}
        />
      </Campo>
      {apoio.length ? (
        <div className="compras-largo matrix-panel">
          <b>Apoio à decisão (configuração do cadastro)</b>
          <dl className="profiles-info">
            {apoio.map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </Fragment>
            ))}
          </dl>
          <small className="profiles-note">
            Apoio à decisão humana: nada aqui aplica advertência, suspensão ou justa causa.
          </small>
        </div>
      ) : null}
      {children}
    </Quadro>
  );
}

/** O histórico da pessoa na categoria escolhida, no período (só com pessoa e categoria). */
export function HistoricoDaCategoria({ ctl, e }: P) {
  const x = M.escolha(e.tipo, e.categoria, e.linha);
  if (!e.pessoa || !x.categoria) return null;
  const h = e.historico;
  const p = M.periodo(h.faixa, lerData(e.data) || new Date().toISOString().slice(0, 10), lerData(h.de), lerData(h.ate));
  const lista = M.historicoDaCategoria(D.registros(), {
    pessoa: e.pessoa,
    categoria: x.categoria,
    editando: e.editando,
    de: p.de,
    ate: p.ate,
  });
  const nome = D.pessoas().find((c) => c.id === e.pessoa)?.name || "";
  const mudar = (q: Partial<EstadoOcorrencias["historico"]>) => ctl.mudar({ historico: { ...h, ...q } });
  return (
    <Quadro titulo={"Histórico de ocorrências" + (nome ? " — " + nome : "")}>
      <Campo rotulo="Período de consulta" iconeDe="Período">
        <select value={h.faixa} onChange={(ev) => mudar({ faixa: ev.currentTarget.value as M.Faixa })}>
          {M.FAIXAS.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </Campo>
      {h.faixa === "custom"
        ? (["de", "ate"] as const).map((k) => (
            <Campo key={k} rotulo={k === "de" ? "De" : "Até"} iconeDe="Data">
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                placeholder="DD/MM/AAAA"
                autoComplete="off"
                value={h[k]}
                onChange={(ev) => mudar({ [k]: mascaraData(ev.currentTarget.value) })}
              />
            </Campo>
          ))
        : null}
      <Nota>{M.fraseDoHistorico(lista, M.subDe(x.linha))}</Nota>
      {lista.length ? (
        <div className="compras-lista compras-largo matrix-history" role="list" aria-label="Ocorrências anteriores">
          {lista.map((r) => (
            <div
              key={r.id}
              role="listitem"
              className={"compras-linha" + (/^Cancelad/.test(r.status) ? " is-cancelled" : "")}
            >
              <span className="compras-linha-texto">
                <b>{dataBR(r.date) + " · " + r.type}</b>
                <small>{M.nomeDaCategoriaDe(r) + " · " + M.nomeDaSubcategoriaDe(r) + " · " + r.status}</small>
              </span>
              <span className="compras-linha-direita">
                <span className={"pill " + (M.conta(r) ? "p-yellow" : "")}>{M.conta(r) ? "Conta" : "Não conta"}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </Quadro>
  );
}
