import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Barra, CampoTexto, Desenho, ICONE, Nota, Quadro } from "../../ds/Pecas";
import { Tela } from "../../moldura/Tela";
import "../../tema/agenda.css";
import { Alertas } from "./Alertas";
import { JanelaAvaliar, type Avaliar } from "./Avaliacao";
import { tituloDaTela } from "./cadastros";
import { Calendario, type EstadoCalendario } from "./Calendario";
import { JanelaChat, JanelaProva, Mensagens, useNaoLidas, type Conversa } from "./Conversa";
import {
  CONCLUIDO,
  ContextoAgenda,
  formularioNovo,
  useAgenda,
  useAgendaAberta,
  type Formulario,
  type Item,
  type Lista,
  type Resultado,
} from "./dados";
import { Desempenho } from "./Desempenho";
import { Editor } from "./Editor";
import { EditorLista, iconeDaLista } from "./EditorLista";
import { Kanban } from "./Kanban";
import { LinhaItem, type AcoesDaLinha } from "./LinhaItem";
import { MapaMental } from "./MapaMental";
import { JanelaAcao, Selecao, TRACO } from "./pecas";
import { Transferencia } from "./Transferencia";

// Agenda em React (22/12/2026; era dist/agenda/telas.js): Listas no formato do Lembretes, Calendário, Kanban, Mapa mental, Mensagens e
// Desempenho. As regras são as do shared; os dados, os do servidor (dados.ts). Outra tela abre a Agenda já no lugar certo pelo endereço:
// /novo/agenda?item=<id> (abre o compromisso) e ?novo=1&tela=<endereço>&titulo=&data=&hora=&notas= (compromisso novo, ligado à tela).

const ABAS = [
  ["listas", "Listas"],
  ["calendario", "Calendário"],
  ["kanban", "Kanban"],
  ["mapa", "Mapa mental"],
  ["mensagens", "Mensagens"],
  ["desempenho", "Desempenho"],
] as const;
const LUPA = "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4 4";
type Aba = (typeof ABAS)[number][0];
type Visao = { automatica: string; listaId: string };
type Edicao = { item: Item | null; base: Formulario };
type Prova = { itemId: string; atividadeId: string; subatividadeId?: string; titulo: string };

const AUTOMATICAS: Record<string, { cor: string; icone: string; vazio: string }> = {
  hoje: {
    cor: "#2563eb",
    icone: ICONE.calendario,
    vazio: "Nada para hoje. Compromissos de hoje e os atrasados aparecem aqui.",
  },
  programados: {
    cor: "#ef4444",
    icone: ICONE.calendario,
    vazio: "Nada programado. Compromissos com data aparecem aqui.",
  },
  todos: {
    cor: "#3f3f46",
    icone: TRACO.lista,
    vazio: 'Nenhum compromisso. Escreva na linha abaixo, por exemplo "Ligar para o contador amanhã às 10".',
  },
  sinalizados: {
    cor: "#f97316",
    icone: TRACO.bandeira,
    vazio: "Nada sinalizado. Use a bandeira para destacar um compromisso.",
  },
  atrasados: {
    cor: "#b91c1c",
    icone: ICONE.relogio,
    vazio: "Nada atrasado. Compromissos com data ou hora vencida aparecem aqui.",
  },
  atribuidos: {
    cor: "#16a34a",
    icone: ICONE.pessoa,
    vazio: "Nada atribuído a você. Compromissos em que você é o responsável aparecem aqui.",
  },
  concluidos: { cor: "#71717a", icone: ICONE.check, vazio: "Nada concluído." },
};
const nomeAutomatica = (k: string) => E.LISTAS_AUTOMATICAS.find(([x]) => x === k)?.[1] ?? "Lista";

export function Agenda() {
  const agenda = useAgenda();
  return (
    <ContextoAgenda.Provider value={agenda}>
      <Conteudo />
    </ContextoAgenda.Provider>
  );
}

function Conteudo() {
  const a = useAgendaAberta();
  const [aba, setAba] = useState<Aba>("listas");
  const [visao, setVisao] = useState<Visao>({ automatica: "hoje", listaId: "" });
  const [naLista, setNaLista] = useState(false); // celular: a lista aberta por cima das listas
  const [busca, setBusca] = useState("");
  const [mostrarConcluidos, setMostrarConcluidos] = useState(false);
  const [calendario, setCalendario] = useState<EstadoCalendario>(() => ({ modo: "mes", ref: R.isoData(new Date()) }));
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [editandoLista, setEditandoLista] = useState<{ lista: Lista | null } | null>(null);
  const [conversa, setConversa] = useState<Conversa | null>(null);
  const [avaliando, setAvaliando] = useState<Avaliar | null>(null);
  const [prova, setProva] = useState<Prova | null>(null);
  const [limpando, setLimpando] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const naoLidas = useNaoLidas(a.situacao === "servidor");
  const [agora, setAgora] = useState(() => new Date());
  // Virada do dia ou da hora com a tela aberta: "Para hoje" e "Atrasados" mudam sozinhos.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!aviso || aviso.erro) return;
    const t = window.setTimeout(() => setAviso(null), 6000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const avisar = useCallback((texto: string) => setAviso(texto ? { erro: false, texto } : null), []);
  const avisarResultado = (r: Resultado) => {
    if (r.erro !== undefined) setAviso({ erro: true, texto: r.erro });
    else if (r.texto) avisar(r.texto);
  };
  const lista = visao.listaId ? a.lista(visao.listaId) : undefined;
  const titulo = lista?.nome ?? nomeAutomatica(visao.automatica || "todos");

  /** Com o que nasce um compromisso criado na visão aberta. */
  function padrao(extra: Partial<Formulario> = {}): Formulario {
    const daPessoa = a.listas.find((l) => l.membro || l.podeGerir) ?? a.listas[0];
    const doCalendario = aba === "calendario";
    const base: Partial<Formulario> = {
      listaId: lista && (lista.membro || lista.podeGerir) ? lista.id : (daPessoa?.id ?? ""),
    };
    if (doCalendario) base.data = calendario.ref;
    else if (visao.automatica === "hoje") base.data = R.isoData(new Date());
    if (!doCalendario && visao.automatica === "sinalizados") base.sinalizado = true;
    if (!doCalendario && visao.automatica === "atribuidos" && a.usuarioId)
      base.pessoas = [R.pessoaResponsavel(a.usuarioId)];
    const f = formularioNovo({ ...base, ...extra });
    return f.data && f.alerta === null ? { ...f, alerta: 0 } : f;
  }
  const criar = (extra: Partial<Formulario> = {}) => {
    if (a.somenteLeitura) return setAviso({ erro: true, texto: a.motivo || "A Agenda está só para leitura agora." });
    setEdicao({ item: null, base: padrao(extra) });
  };
  const abrir = (item: Item) => setEdicao({ item, base: formularioNovo({}) });
  function concluirAtividade(
    i: Item,
    s: Item["subtarefas"][number],
    sa?: Item["subtarefas"][number]["subatividades"][number],
  ) {
    const alvo = sa ?? s;
    if (!alvo.concluida && a.precisaProva(i))
      setProva({ itemId: i.id, atividadeId: s.id, ...(sa ? { subatividadeId: sa.id } : {}), titulo: alvo.titulo });
    else void a.marcarAtividade(i, s.id, !alvo.concluida, undefined, sa?.id).then(avisarResultado);
  }
  const acoes: AcoesDaLinha = {
    aoAbrir: abrir,
    aoAvisar: avisarResultado,
    aoConversar: setConversa,
    aoAvaliar: setAvaliando,
    aoConcluirAtividade: concluirAtividade,
  };

  // Aberta por outra tela (?item= ou ?novo=1): uma vez, quando os dados chegam.
  const pedidoLido = useRef(false);
  useEffect(() => {
    if (a.situacao !== "servidor" || pedidoLido.current) return;
    pedidoLido.current = true;
    const q = new URLSearchParams(window.location.search);
    const daLista = q.get("lista") ?? "";
    if (a.lista(daLista)) escolher({ listaId: daLista, automatica: "" });
    if (q.get("aba") === "mensagens") setAba("mensagens");
    const id = q.get("item");
    if (id) {
      const item = a.item(id);
      if (item) abrir(item);
      else setAviso({ erro: true, texto: "Compromisso não encontrado." });
    } else if (q.get("novo")) {
      const tela = /^#\/[a-z0-9-]+\//.test(q.get("tela") ?? "") ? (q.get("tela") ?? "") : "";
      const data = q.get("data") ?? "";
      criar({
        titulo: (q.get("titulo") ?? "").slice(0, 200),
        notas: (q.get("notas") ?? "").slice(0, 2000),
        ...(R.dataValida(data) ? { data } : {}),
        hora: R.horaValida(q.get("hora") ?? "") ? (q.get("hora") ?? "") : "",
        vinculoTela: tela,
        vinculoTitulo: tela ? tituloDaTela(tela) || (q.get("titulo") ?? "") : "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.situacao]);

  const escolher = (v: Visao) => {
    setVisao(v);
    setNaLista(true);
  };
  const filtro = (mostrar: boolean) => {
    const automatica = visao.listaId ? "" : visao.automatica === "concluidos" ? "todos" : visao.automatica;
    return E.filtrar(
      a.itens,
      { listaId: visao.listaId, automatica, busca, mostrarConcluidos: mostrar, usuarioId: a.usuarioId },
      agora,
    );
  };
  const seletorVisao = (
    <Quadro titulo="Mostrar">
      <Selecao
        icone={TRACO.lista}
        rotulo="Lista"
        opcoes={[
          ...E.LISTAS_AUTOMATICAS.filter(([k]) => k !== "concluidos").map(
            ([k, t]) => ["auto:" + k, k === "todos" ? "Todas as listas" : t] as const,
          ),
          ...a.listas.map((l) => ["lista:" + l.id, "Lista: " + l.nome] as const),
        ]}
        valor={
          visao.listaId
            ? "lista:" + visao.listaId
            : "auto:" + (visao.automatica === "concluidos" ? "todos" : visao.automatica)
        }
        aoMudar={(v) =>
          setVisao(
            v.startsWith("lista:") ? { automatica: "", listaId: v.slice(6) } : { automatica: v.slice(5), listaId: "" },
          )
        }
      />
    </Quadro>
  );
  const linha = (i: Item, extra: { compacta?: boolean; arrastavel?: boolean } = {}) => (
    <LinhaItem
      key={i.id}
      item={i}
      mostrarLista={!visao.listaId && !extra.compacta}
      novas={naoLidas.itens[i.id] ?? 0}
      novasPorChat={naoLidas.chats}
      acoes={acoes}
      {...extra}
    />
  );
  const itemDaProva = prova ? a.item(prova.itemId) : undefined;
  const totalNovas = [...Object.values(naoLidas.itens), ...Object.values(naoLidas.grupos)].reduce((t, n) => t + n, 0);

  let corpo;
  if (a.situacao === "carregando")
    corpo = (
      <p className="texto-suave" role="status">
        Carregando a Agenda…
      </p>
    );
  else if (a.situacao === "nao-transferida") corpo = <Transferencia aoAvisar={avisar} />;
  else if (a.situacao === "fora-expediente")
    corpo = (
      <p className="aviso" role="status">
        {a.motivo}
      </p>
    );
  else if (a.situacao === "erro" && !a.listas.length)
    corpo = (
      <div className="aviso aviso-erro" role="alert">
        {a.motivo}{" "}
        <button type="button" className="botao" onClick={() => void a.carregar()}>
          Tentar de novo
        </button>
      </div>
    );
  else
    corpo = (
      <>
        <div className="ag-topo">
          <Barra
            rotulo="Partes da Agenda"
            opcoes={ABAS.map(
              ([k, t]) => [k, k === "mensagens" && totalNovas ? t + " (" + totalNovas + ")" : t] as const,
            )}
            valor={aba}
            aoMudar={setAba}
          />
          <button type="button" className="botao botao-cheio" disabled={a.somenteLeitura} onClick={() => criar()}>
            Novo compromisso
          </button>
        </div>
        {a.situacao === "sem-internet" || a.situacao === "erro" ? (
          <p className="aviso" role="status">
            {a.motivo +
              (a.lidaEm
                ? " A Agenda mostra o que leu às " + E.horaAgora(a.lidaEm) + " e não grava até voltar."
                : " A Agenda não grava até voltar.")}
          </p>
        ) : null}
        <Alertas aoAbrir={abrir} aoAvisar={avisar} />
        {aba === "listas" ? (
          <Listas
            visao={visao}
            naLista={naLista}
            busca={busca}
            mostrarConcluidos={mostrarConcluidos}
            agora={agora}
            novasDoGrupo={naoLidas.grupos}
            linha={linha}
            padrao={padrao}
            titulo={titulo}
            aoEscolher={escolher}
            aoVoltar={() => setNaLista(false)}
            aoBuscar={setBusca}
            aoMostrarConcluidos={setMostrarConcluidos}
            aoLimpar={() => setLimpando(true)}
            aoEditarLista={(l) => setEditandoLista({ lista: l })}
            aoConversar={setConversa}
            aoAvisar={avisarResultado}
          />
        ) : null}
        {aba === "calendario" ? (
          <Calendario
            itens={a.itens}
            estado={calendario}
            aoMudar={setCalendario}
            linha={(i) => linha(i, { compacta: true })}
            aoAbrir={abrir}
            aoCriar={(data, hora) =>
              criar({ data, hora, horaFim: hora ? E.paraHora(Math.min(1439, E.minutos(hora) + 60)) : "" })
            }
            aoMover={(id, data, hora) => {
              const i = a.item(id);
              if (i)
                void a
                  .moverPara(i, data, hora)
                  .then((r) =>
                    avisarResultado(
                      r.erro !== undefined
                        ? r
                        : { texto: "Compromisso levado para " + E.dataCurta(data) + (hora ? " às " + hora : "") + "." },
                    ),
                  );
            }}
          />
        ) : null}
        {aba === "kanban" ? (
          <>
            {seletorVisao}
            <Kanban
              itens={filtro(true).concat(
                visao.listaId || visao.automatica === "todos" ? [] : concluidosDe(visao.automatica),
              )}
              aoAbrir={abrir}
              aoCriar={(c) => criar({ colunaId: c === CONCLUIDO ? "" : c })}
              aoAvisar={avisar}
            />
          </>
        ) : null}
        {aba === "mapa" ? (
          <>
            {seletorVisao}
            <MapaMental
              itens={filtro(true)}
              titulo={visao.automatica === "todos" ? "Agenda" : titulo}
              aoAbrir={abrir}
              aoAvisar={avisar}
              aoConcluirAtividade={concluirAtividade}
              aoCriar={(t, { etiquetas, ...extra }) =>
                a.salvar(
                  null,
                  padrao({ ...extra, titulo: t, etiquetas: (etiquetas ?? []).join(", ") } as Partial<Formulario>),
                )
              }
            />
          </>
        ) : null}
        {aba === "mensagens" ? <Mensagens aoAbrir={setConversa} aoAvisar={avisar} /> : null}
        {aba === "desempenho" ? <Desempenho /> : null}
      </>
    );

  /** No Kanban de uma lista automática, a coluna Concluído mostra o que foi concluído do mesmo tipo (sinalizados, atribuídos a mim). */
  function concluidosDe(automatica: string): Item[] {
    return a.itens.filter(
      (i) =>
        i.concluida &&
        (automatica === "sinalizados"
          ? i.sinalizado
          : automatica === "atribuidos" && R.responsaveis(i).includes(a.usuarioId)) &&
        E.combinaBusca(i, busca),
    );
  }

  return (
    <Tela
      origem="agenda"
      titulo="Agenda"
      subtitulo={
        "Agenda · Atividades" + (aba === "listas" ? " / " + titulo : " / " + (ABAS.find(([k]) => k === aba)?.[1] ?? ""))
      }
      padrao
    >
      {corpo}
      {aviso ? (
        <p
          className={"aviso ag-aviso " + (aviso.erro ? "aviso-erro" : "aviso-ok")}
          role={aviso.erro ? "alert" : "status"}
        >
          {aviso.texto}
          <button type="button" className="botao-icone" aria-label="Fechar o aviso" onClick={() => setAviso(null)}>
            <span aria-hidden="true">×</span>
          </button>
        </p>
      ) : null}
      {edicao ? (
        <Editor
          key={edicao.item?.id ?? "novo"}
          item={edicao.item ? (a.item(edicao.item.id) ?? edicao.item) : null}
          base={edicao.base}
          naoLidas={edicao.item ? (naoLidas.itens[edicao.item.id] ?? 0) : 0}
          aoFechar={() => setEdicao(null)}
          aoAvisar={avisar}
          aoConversar={setConversa}
          aoAvaliar={setAvaliando}
        />
      ) : null}
      {editandoLista ? (
        <EditorLista
          lista={editandoLista.lista}
          aoFechar={() => setEditandoLista(null)}
          aoSalvar={(id) => {
            avisar("Lista salva.");
            escolher({ automatica: "", listaId: id });
          }}
          aoExcluir={() => {
            avisar("Lista excluída.");
            setVisao({ automatica: "hoje", listaId: "" });
            setNaLista(false);
          }}
        />
      ) : null}
      {conversa ? (
        <JanelaChat
          conversa={conversa}
          aoFechar={() => {
            setConversa(null);
            void naoLidas.ler();
          }}
        />
      ) : null}
      {avaliando ? <JanelaAvaliar pedido={avaliando} aoFechar={() => setAvaliando(null)} aoAvisar={avisar} /> : null}
      {prova && itemDaProva ? (
        <JanelaProva
          item={itemDaProva}
          atividadeId={prova.atividadeId}
          subatividadeId={prova.subatividadeId}
          titulo={prova.titulo}
          aoFechar={() => setProva(null)}
        />
      ) : null}
      {limpando ? (
        <JanelaAcao
          titulo="Limpar concluídos"
          fazer="Limpar"
          perigo
          aoFechar={() => setLimpando(false)}
          aoFazer={async () => {
            const r = await a.limparConcluidos(visao.listaId);
            if (r.erro !== undefined) return r.erro;
            avisar(r.texto ?? "");
            return "";
          }}
        >
          <p>
            {"Apagar os compromissos concluídos" +
              (lista ? ' de "' + lista.nome + '"' : "") +
              "? Não dá para desfazer."}
          </p>
        </JanelaAcao>
      ) : null}
    </Tela>
  );
}

function Listas(p: {
  visao: Visao;
  naLista: boolean;
  busca: string;
  mostrarConcluidos: boolean;
  agora: Date;
  titulo: string;
  novasDoGrupo: Record<string, number>;
  linha: (i: Item, extra?: { arrastavel?: boolean }) => ReactNode;
  padrao: () => Formulario;
  aoEscolher: (v: Visao) => void;
  aoVoltar: () => void;
  aoBuscar: (t: string) => void;
  aoMostrarConcluidos: (v: boolean) => void;
  aoLimpar: () => void;
  aoEditarLista: (l: Lista | null) => void;
  aoConversar: (c: Conversa) => void;
  aoAvisar: (r: Resultado) => void;
}) {
  const a = useAgendaAberta();
  const { visao, busca, agora } = p;
  const lista = visao.listaId ? a.lista(visao.listaId) : undefined;
  const contagens = E.contagens(a.itens, agora, a.usuarioId);
  const itens = E.filtrar(
    a.itens,
    {
      ...visao,
      busca,
      mostrarConcluidos: p.mostrarConcluidos,
      ordenacao: lista?.ordenacao ?? "data",
      usuarioId: a.usuarioId,
    },
    agora,
  );
  const pendentes = itens.filter((i) => !i.concluida);
  const feitosNaLista = itens.filter((i) => i.concluida);
  const grupos = lista
    ? [{ titulo: "", itens }]
    : [
        ...E.agrupar(pendentes, visao.automatica, agora),
        ...(feitosNaLista.length
          ? [{ titulo: visao.automatica === "concluidos" ? "" : "Concluídos", itens: feitosNaLista }]
          : []),
      ];
  const feitos = a.itens.filter((i) => i.concluida && (!lista || i.listaId === lista.id)).length;
  const novas = lista ? (p.novasDoGrupo[lista.id] ?? 0) : 0;
  return (
    <div className={"ag" + (p.naLista ? " ag-na-lista" : "")}>
      <nav className="ag-listas" aria-label="Listas da Agenda">
        <div className="ag-automaticas">
          {E.LISTAS_AUTOMATICAS.map(([k, nome]) => (
            <button
              key={k}
              type="button"
              className="ag-auto"
              aria-current={visao.automatica === k ? "true" : undefined}
              onClick={() => p.aoEscolher({ automatica: k, listaId: "" })}
            >
              <span className="ag-auto-icone" style={{ background: AUTOMATICAS[k]?.cor }}>
                <Desenho d={AUTOMATICAS[k]?.icone ?? ICONE.check} tamanho={16} />
              </span>
              <strong>{contagens[k] ?? 0}</strong>
              <span>{nome}</span>
            </button>
          ))}
        </div>
        <h2 className="ag-titulo-secao">Minhas listas</h2>
        <ul className="ag-minhas">
          {a.listas.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className="ag-minha"
                aria-current={visao.listaId === l.id ? "true" : undefined}
                onClick={() => p.aoEscolher({ automatica: "", listaId: l.id })}
              >
                <span className="ag-minha-cor" style={{ background: l.cor }} aria-hidden="true">
                  <Desenho d={iconeDaLista(l.icone)} tamanho={14} />
                </span>
                <span className="ag-minha-nome">{l.nome}</span>
                {p.novasDoGrupo[l.id] ? (
                  <b className="ag-novas" title="Mensagens novas no grupo">
                    {p.novasDoGrupo[l.id]}
                  </b>
                ) : null}
                <span className="ag-minha-n">{a.itens.filter((i) => i.listaId === l.id && !i.concluida).length}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="ag-minha ag-minha-nova"
              disabled={a.somenteLeitura}
              onClick={() => p.aoEditarLista(null)}
            >
              <Desenho d={TRACO.mais} tamanho={20} />
              <span className="ag-minha-nome">Adicionar lista</span>
            </button>
          </li>
        </ul>
      </nav>

      <section className="ag-lista" aria-label={p.titulo} style={{ "--lista-cor": lista?.cor } as CSSProperties}>
        <div className="ag-lista-topo">
          <button type="button" className="ag-voltar" onClick={p.aoVoltar}>
            <Desenho d={ICONE.voltar} tamanho={18} /> Listas
          </button>
          <h2 style={lista ? { color: lista.cor } : undefined}>{p.titulo}</h2>
          <span className="ag-lista-n">{visao.automatica === "concluidos" ? itens.length : pendentes.length}</span>
        </div>
        <Quadro titulo="Procurar e ordenar">
          <CampoTexto
            icone={LUPA}
            rotulo="Buscar"
            exemplo="Título, nota, local, etiqueta ou atividade"
            maximo={100}
            valor={busca}
            aoMudar={p.aoBuscar}
          />
          {lista ? (
            <Selecao
              icone={TRACO.lista}
              rotulo="Ordenar por"
              opcoes={R.ORDENACOES}
              valor={lista.ordenacao}
              desabilitado={a.somenteLeitura || !lista.podeGerir}
              aoMudar={(ordenacao) =>
                void a
                  .gravar("/agenda/grupos/" + encodeURIComponent(lista.id), "PUT", {
                    versao: lista.versao,
                    nome: lista.nome,
                    cor: lista.cor,
                    icone: lista.icone,
                    ordenacao,
                  })
                  .then((r) => (r.erro !== undefined ? p.aoAvisar({ erro: r.erro }) : undefined))
              }
            />
          ) : null}
        </Quadro>
        <div className="ag-pilulas ag-ferramentas">
          {lista && (lista.membro || lista.podeGerir) ? (
            <button type="button" className="ag-pilula" onClick={() => p.aoConversar({ grupo: lista })}>
              {"Chat do grupo" + (novas ? " (" + novas + ")" : "")}
            </button>
          ) : null}
          {lista?.podeGerir && !a.somenteLeitura ? (
            <button type="button" className="ag-pilula" onClick={() => p.aoEditarLista(lista)}>
              Editar lista
            </button>
          ) : null}
          {(lista || visao.automatica === "todos") && feitos ? (
            <>
              <span className="ag-lista-n">{feitos + (feitos === 1 ? " concluído" : " concluídos")}</span>
              <button
                type="button"
                className="ag-pilula"
                aria-pressed={p.mostrarConcluidos}
                onClick={() => p.aoMostrarConcluidos(!p.mostrarConcluidos)}
              >
                {p.mostrarConcluidos ? "Ocultar" : "Mostrar"}
              </button>
              <button type="button" className="ag-pilula" disabled={a.somenteLeitura} onClick={p.aoLimpar}>
                Limpar
              </button>
            </>
          ) : null}
        </div>
        {itens.length ? null : (
          <p className="ag-vazio">
            {busca
              ? "Nada encontrado. Tente outra palavra."
              : lista
                ? "Lista vazia. Escreva na linha abaixo para criar."
                : AUTOMATICAS[visao.automatica]?.vazio}
          </p>
        )}
        {grupos
          .filter((g) => g.itens.length)
          .map((g) => (
            <div key={g.titulo || "lista"} className="ag-grupo">
              {g.titulo ? <h3 className="ag-grupo-titulo">{g.titulo}</h3> : null}
              <ul className="ag-itens">
                {g.itens.map((i) =>
                  p.linha(i, { arrastavel: lista?.ordenacao === "manual" && !busca && !i.concluida }),
                )}
              </ul>
            </div>
          ))}
        {visao.automatica !== "concluidos" && visao.automatica !== "atrasados" && !a.somenteLeitura ? (
          <LinhaNova padrao={p.padrao} aoAvisar={p.aoAvisar} />
        ) : null}
      </section>
    </div>
  );
}

/** "Novo compromisso": escrever e apertar Enter cria; data, hora, #etiqueta e ! são entendidos. */
function LinhaNova({ padrao, aoAvisar }: { padrao: () => Formulario; aoAvisar: (r: Resultado) => void }) {
  const a = useAgendaAberta();
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const campo = useRef<HTMLInputElement | null>(null);
  const f = E.interpretar(texto, new Date());
  const partes = [
    f.data ? E.rotuloData(f.data, new Date()) + (f.hora ? " às " + f.hora : "") : "",
    f.etiquetas.map((t) => "#" + t).join(" "),
    f.prioridade ? "Prioridade " + (R.PRIORIDADES.find(([k]) => k === f.prioridade)?.[1] ?? "") : "",
  ].filter(Boolean);
  async function criar() {
    if (!texto.trim() || salvando) return;
    const base = padrao();
    if (!base.listaId) return aoAvisar({ erro: "Crie uma lista antes (Adicionar lista)." });
    setSalvando(true);
    const data = f.data || base.data;
    const r = await a.salvar(null, {
      ...base,
      titulo: f.titulo,
      data,
      hora: f.hora || base.hora,
      etiquetas: f.etiquetas.join(", "),
      prioridade: (f.prioridade || base.prioridade) as Formulario["prioridade"],
      alerta: data ? 0 : null,
    });
    setSalvando(false);
    if (r.erro !== undefined) return aoAvisar(r);
    setTexto("");
    campo.current?.focus();
  }
  return (
    <form
      className="ag-nova"
      onSubmit={(e) => {
        e.preventDefault();
        void criar();
      }}
    >
      <span className="ag-circulo" aria-hidden="true" />
      {/* Enquanto o servidor responde, a linha fica travada: Enter de novo não cria outro. */}
      <input
        ref={campo}
        aria-label="Novo compromisso: escreva e aperte Enter"
        placeholder="Novo compromisso (ex.: Ligar amanhã às 10)"
        value={texto}
        maxLength={200}
        readOnly={salvando}
        onChange={(e) => setTexto(e.target.value)}
      />
      <button
        type="submit"
        className="ds-redondo"
        aria-label="Criar o compromisso"
        disabled={salvando || !texto.trim()}
      >
        <Desenho d={TRACO.mais} tamanho={20} />
      </button>
      {salvando || partes.length ? <Nota>{salvando ? "Salvando…" : "Vai criar: " + partes.join(" · ")}</Nota> : null}
    </form>
  );
}
