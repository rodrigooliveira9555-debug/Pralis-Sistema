import { useRef } from "react";
import type { TreinamentosResposta } from "@cicluz/shared/dp/treinamentos-regras.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { Filtros } from "./CapacitacaoTela.tsx";
import { seloDeQuemFez, valeParaCargo, type CargoDaTela, type Painel } from "./painel.ts";
import { textoDosCargos, textoPerguntas } from "./regras.ts";

// Seção "Treinamentos" da Capacitação: os filtros (cargo e situação), os botões e a tabela com quem fez dos que deviam fazer e a
// nota média de cada treinamento.

export function Treinamentos({
  d,
  painel,
  cargos,
  nomes,
  filtros,
  aoFiltrar,
  aoEditar,
  aoLancar,
}: {
  d: TreinamentosResposta;
  painel: Painel;
  cargos: CargoDaTela[];
  nomes: ReadonlyMap<string, string>;
  filtros: Filtros;
  aoFiltrar: (f: Partial<Filtros>) => void;
  aoEditar: (id: string | null) => void;
  /** null: nenhum treinamento ativo para lançar. */
  aoLancar: (() => void) | null;
}) {
  const linhas = painel.linhas.filter(
    (l) => valeParaCargo(l.t, filtros.cargo) && (!filtros.mostrar || (filtros.mostrar === "ativos") === l.t.ativo),
  );
  const filtrando = Boolean(filtros.cargo || filtros.mostrar);
  const cargoSel = useRef<HTMLSelectElement>(null);
  const limpar = () => {
    aoFiltrar({ cargo: "", mostrar: "" });
    // "Limpar os filtros" some ao limpar: o foco vai para o filtro de cargo em vez de cair no body.
    requestAnimationFrame(() => cargoSel.current?.focus());
  };
  return (
    <SecaoLista
      titulo="Treinamentos"
      corpo="livre"
      contagem={{ total: d.treinamentos.length, um: "treinamento", varios: "treinamentos" }}
    >
      {d.treinamentos.length ? (
        <div className="form-fields uniforms-selector capacitacao-filtros">
          <label>
            Cargo
            <select
              ref={cargoSel}
              aria-label="Cargo"
              value={filtros.cargo}
              onChange={(e) => aoFiltrar({ cargo: e.currentTarget.value })}
            >
              <option value="">Todos os cargos</option>
              {cargos.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Situação
            <select
              aria-label="Situação do treinamento"
              value={filtros.mostrar}
              onChange={(e) => aoFiltrar({ mostrar: e.currentTarget.value as Filtros["mostrar"] })}
            >
              <option value="">Todos</option>
              <option value="ativos">Só os ativos</option>
              <option value="inativos">Só os inativos</option>
            </select>
          </label>
        </div>
      ) : null}
      {d.podeEditar && d.treinamentos.length ? (
        <div className="actions">
          {aoLancar ? (
            <button className="btn" type="button" onClick={aoLancar}>
              Lançar quem fez
            </button>
          ) : null}
          <button className="btn secondary" type="button" onClick={() => aoEditar(null)}>
            Novo treinamento
          </button>
        </div>
      ) : null}
      <p className="profiles-note" role="status">
        {filtrando && d.treinamentos.length
          ? "Mostrando " + linhas.length + " de " + d.treinamentos.length + " treinamentos."
          : ""}
      </p>
      {!d.treinamentos.length ? (
        <Vazio podeEditar={d.podeEditar} aoComecar={() => aoEditar(null)} />
      ) : linhas.length ? (
        <Tabela
          cabecalho={["Treinamento", "Para", "Quem fez", "Nota média", "Situação", ...(d.podeEditar ? ["Ações"] : [])]}
        >
          {linhas.map((l) => {
            const s = seloDeQuemFez(l);
            return (
              <tr key={l.t.id}>
                <td>
                  {l.t.titulo}
                  <small className="uniforms-ref-note">
                    {textoPerguntas(l.t.perguntas.length) + " · "}
                    <a href={l.t.videoUrl} target="_blank" rel="noopener noreferrer">
                      Abrir o vídeo
                    </a>
                  </small>
                </td>
                <td>{textoDosCargos(l.t.cargos, nomes)}</td>
                <td>
                  <Selo estado={s.estado}>{s.texto}</Selo>
                </td>
                <td className="uniforms-num">{l.media === null ? "—" : String(l.media)}</td>
                <td>{l.t.ativo ? "Ativo" : <Selo estado="na">Inativo</Selo>}</td>
                {d.podeEditar ? (
                  <td className="uniforms-row-actions">
                    <BotaoIcone
                      rotulo={"Editar " + l.t.titulo}
                      icone="editar"
                      destaque
                      onClick={() => aoEditar(l.t.id)}
                    />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </Tabela>
      ) : (
        <div className="compras-vazio">
          <b>Nenhum treinamento com estes filtros.</b>
          <p>Treinamento sem cargo marcado vale para todos os cargos.</p>
          <button className="btn secondary" type="button" onClick={limpar}>
            Limpar os filtros
          </button>
        </div>
      )}
    </SecaoLista>
  );
}

/** Vazio que ensina: o que é, um exemplo e o botão para começar (o "Novo treinamento" só aparece depois do primeiro). */
function Vazio({ podeEditar, aoComecar }: { podeEditar: boolean; aoComecar: () => void }) {
  return (
    <div className="compras-vazio">
      <b>Nenhum treinamento cadastrado ainda.</b>
      <p>
        Cada treinamento é um vídeo curto e um quiz que a pessoa responde aqui no aparelho. Exemplo: Integração · Boas
        práticas de higiene · para todos os cargos · 5 perguntas.
      </p>
      {podeEditar ? (
        <button className="btn" type="button" onClick={aoComecar}>
          Cadastrar o primeiro treinamento
        </button>
      ) : (
        <p>Quem edita colaboradores cadastra os treinamentos.</p>
      )}
    </div>
  );
}
