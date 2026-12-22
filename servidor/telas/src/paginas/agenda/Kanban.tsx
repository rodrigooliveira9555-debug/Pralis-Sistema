import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useState, type CSSProperties } from "react";
import { CampoTexto, Desenho, Linha, Nota, Quadro } from "../../ds/Pecas";
import { CONCLUIDO, novoId, useAgendaAberta, type Item } from "./dados";
import { JanelaAcao, LinhaBotao, TRACO } from "./pecas";

// Agenda › Kanban em React (parte A3; era dist/agenda/kanban.js): colunas editáveis e "Concluído" fixa no fim. Levar um cartão para lá
// conclui; tirar de lá reabre. No computador arrasta; no celular as colunas rolam para o lado e a coluna se escolhe no compromisso.

const MAX_CONCLUIDOS = 30;
const TIPO = "text/agenda-cartao";
const nomePrioridade: Record<string, string> = Object.fromEntries(R.PRIORIDADES);

export function Kanban(p: {
  itens: Item[];
  aoAbrir: (i: Item) => void;
  aoCriar: (colunaId: string) => void;
  aoAvisar: (t: string) => void;
}) {
  const a = useAgendaAberta();
  const [recebendo, setRecebendo] = useState("");
  const [editando, setEditando] = useState(false);
  const primeira = a.colunas[0]?.id ?? "";
  const colunaDe = (i: Item) =>
    i.concluida ? CONCLUIDO : a.colunas.some((c) => c.id === i.colunaId) ? i.colunaId : primeira;
  const colunas = [...a.colunas.map((c) => ({ id: c.id, nome: c.nome })), { id: CONCLUIDO, nome: "Concluído" }];
  async function soltar(id: string, coluna: { id: string; nome: string }) {
    setRecebendo("");
    const i = a.item(id);
    if (!i || colunaDe(i) === coluna.id) return;
    const r = await a.moverColuna(i, coluna.id);
    p.aoAvisar(r.erro ?? (coluna.id === CONCLUIDO ? r.texto || "Concluído." : "Movido para " + coluna.nome + "."));
  }
  return (
    <>
      {a.somenteLeitura ? null : (
        <button type="button" className="botao" onClick={() => setEditando(true)}>
          Editar colunas
        </button>
      )}
      <div className="ag-kanban">
        {colunas.map((c) => {
          const cartoes = p.itens.filter((i) => colunaDe(i) === c.id);
          return (
            <section
              key={c.id}
              className={"ag-coluna" + (recebendo === c.id ? " recebendo" : "")}
              aria-label={c.nome}
              data-coluna={c.id}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(TIPO)) return;
                e.preventDefault();
                setRecebendo(c.id);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setRecebendo("")}
              onDrop={(e) => {
                e.preventDefault();
                void soltar(e.dataTransfer.getData(TIPO), c);
              }}
            >
              <div className="ag-coluna-topo">
                <h3>{c.nome}</h3>
                <span>{cartoes.length}</span>
                {c.id !== CONCLUIDO && !a.somenteLeitura ? (
                  <button
                    type="button"
                    className="ds-redondo"
                    aria-label={"Novo compromisso em " + c.nome}
                    onClick={() => p.aoCriar(c.id)}
                  >
                    <Desenho d={TRACO.mais} tamanho={18} />
                  </button>
                ) : null}
              </div>
              {cartoes.slice(0, c.id === CONCLUIDO ? MAX_CONCLUIDOS : undefined).map((i) => (
                <Cartao key={i.id} item={i} aoAbrir={() => p.aoAbrir(i)} />
              ))}
              {cartoes.length ? null : (
                <p className="ag-vazio">{c.id === CONCLUIDO ? "Arraste para cá o que terminar." : "Nada aqui."}</p>
              )}
              {c.id === CONCLUIDO && cartoes.length > MAX_CONCLUIDOS ? (
                <Nota>Mostrando os {MAX_CONCLUIDOS} mais recentes.</Nota>
              ) : null}
            </section>
          );
        })}
      </div>
      {editando ? (
        <JanelaColunas
          contar={(id) => a.itens.filter((i) => !i.concluida && colunaDe(i) === id).length}
          aoFechar={() => setEditando(false)}
        />
      ) : null}
    </>
  );
}

function Cartao({ item, aoAbrir }: { item: Item; aoAbrir: () => void }) {
  const a = useAgendaAberta();
  const agora = new Date();
  const p = E.progresso(item);
  const pct = item.concluida ? 100 : p.total ? Math.round((p.feitas / p.total) * 100) : 0;
  const meta = [
    E.quando(item, agora),
    R.responsaveis(item).map(a.nomePessoa).join(", "),
    ...item.etiquetas.slice(0, 3).map((t) => "#" + t),
  ].filter(Boolean);
  return (
    <button
      type="button"
      className={"ag-cartao" + (item.concluida ? " concluida" : "") + (E.atrasado(item, agora) ? " atrasada" : "")}
      style={{ "--lista-cor": a.lista(item.listaId)?.cor || "var(--cor-menu)" } as CSSProperties}
      draggable={!a.somenteLeitura && (item.acesso.editar || item.acesso.concluir)}
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO, item.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={aoAbrir}
    >
      <small>{(nomePrioridade[item.prioridade] ?? "Normal") + (item.sinalizado ? " · Sinalizado" : "")}</small>
      <strong>{item.titulo}</strong>
      {p.total || item.concluida ? (
        <span
          className="ag-progresso"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={"Progresso de " + item.titulo}
        >
          <i style={{ width: pct + "%" }} />
        </span>
      ) : null}
      {meta.length ? <small>{meta.join(" · ")}</small> : null}
    </button>
  );
}

function JanelaColunas({ contar, aoFechar }: { contar: (id: string) => number; aoFechar: () => void }) {
  const a = useAgendaAberta();
  const [nomeando, setNomeando] = useState<{ id: string; nome: string } | null>(null);
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null);
  return (
    <JanelaAcao
      titulo="Colunas do Kanban"
      subtitulo={'"Concluído" fica sempre no fim: levar um cartão para lá conclui o compromisso.'}
      aoFechar={aoFechar}
    >
      <Quadro titulo="Colunas">
        {a.colunas.map((c) => (
          <Linha key={c.id} icone={TRACO.lista} rotulo={c.nome}>
            <span className="ag-valor">{contar(c.id)} cartão(ões)</span>
            <button
              type="button"
              className="ds-redondo"
              aria-label={"Renomear " + c.nome}
              onClick={() => setNomeando(c)}
            >
              <Desenho d={TRACO.editar} tamanho={18} />
            </button>
            <button
              type="button"
              className="ds-redondo"
              aria-label={"Excluir a coluna " + c.nome}
              onClick={() => setExcluindo(c)}
            >
              <Desenho d={TRACO.lixeira} tamanho={18} />
            </button>
          </Linha>
        ))}
        <LinhaBotao texto="Nova coluna" aoTocar={() => setNomeando({ id: "", nome: "" })} />
      </Quadro>
      {nomeando ? (
        <JanelaAcao
          titulo={nomeando.id ? "Renomear coluna" : "Nova coluna"}
          fazer="Salvar coluna"
          aoFechar={() => setNomeando(null)}
          aoFazer={async () => {
            const nome = nomeando.nome.trim();
            if (!nome) return "Informe o nome da coluna.";
            const r = nomeando.id
              ? await a.gravar("/agenda/colunas/" + encodeURIComponent(nomeando.id), "PUT", { nome })
              : await a.gravar("/agenda/colunas", "POST", { id: novoId("col"), nome });
            return r.erro ?? "";
          }}
        >
          <Quadro titulo="Coluna">
            <CampoTexto
              icone={TRACO.lista}
              rotulo="Nome"
              obrigatorio
              maximo={30}
              valor={nomeando.nome}
              aoMudar={(nome) => setNomeando({ ...nomeando, nome })}
            />
          </Quadro>
        </JanelaAcao>
      ) : null}
      {excluindo ? (
        <JanelaAcao
          titulo="Excluir coluna"
          fazer="Excluir"
          perigo
          aoFechar={() => setExcluindo(null)}
          aoFazer={async () =>
            (await a.gravar("/agenda/colunas/" + encodeURIComponent(excluindo.id), "DELETE")).erro ?? ""
          }
        >
          <p>{'Excluir a coluna "' + excluindo.nome + '"? Não dá para desfazer.'}</p>
        </JanelaAcao>
      ) : null}
    </JanelaAcao>
  );
}
