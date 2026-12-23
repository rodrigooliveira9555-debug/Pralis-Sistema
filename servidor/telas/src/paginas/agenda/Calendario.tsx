import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { Barra, Desenho, ICONE } from "../../ds/Pecas";
import { useAgendaAberta, type Item } from "./dados";

// Agenda › Calendário em React (parte A3; era dist/agenda/calendario.js), como o do iPhone: Dia e Semana em grade de horas (tocar num horário
// vazio cria ali; arrastar um bloco muda dia e hora, com a mesma duração), Mês com o dia escolhido embaixo e Ano. As repetições aparecem nos
// dias futuros. No celular a Semana vira uma lista de dias.

export type EstadoCalendario = { modo: "dia" | "semana" | "mes" | "ano"; ref: string };
type Oc = E.Ocorrencia<Item>;
const MAX_NO_MES = 3;
const ALTURA_HORA = 48; // px por hora
const CHAVE_OCULTAS = "cicluz-agenda-calendario-ocultas"; // preferência do aparelho, a mesma do site
const TIPO = "text/agenda-id";

function lerOcultas(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE_OCULTAS) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type Props = {
  itens: Item[];
  estado: EstadoCalendario;
  aoMudar: (e: EstadoCalendario) => void;
  linha: (i: Item) => ReactNode;
  aoAbrir: (i: Item) => void;
  aoCriar: (data: string, hora: string) => void;
  aoMover: (id: string, data: string, hora?: string) => void;
};

export function Calendario(p: Props) {
  const a = useAgendaAberta();
  const [ocultas, setOcultas] = useState(lerOcultas);
  const { modo, ref } = p.estado;
  const itens = p.itens.filter((i) => !ocultas.includes(i.listaId));
  const passo = (n: number) =>
    p.aoMudar({
      modo,
      ref:
        modo === "ano"
          ? R.somarMeses(ref, 12 * n)
          : modo === "mes"
            ? R.somarMeses(ref, n)
            : R.somarDias(ref, modo === "semana" ? 7 * n : n),
    });
  const [antes, depois] = {
    dia: ["Dia anterior", "Próximo dia"],
    semana: ["Semana anterior", "Próxima semana"],
    mes: ["Mês anterior", "Próximo mês"],
    ano: ["Ano anterior", "Próximo ano"],
  }[modo] as [string, string];
  function alternarLista(id: string) {
    const novas = ocultas.includes(id) ? ocultas.filter((x) => x !== id) : [...ocultas, id];
    setOcultas(novas);
    try {
      localStorage.setItem(CHAVE_OCULTAS, JSON.stringify(novas));
    } catch {
      /* segue na memória */
    }
  }
  const partes = { ...p, itens, cor: (id: string) => a.lista(id)?.cor || "var(--cor-menu)" };
  return (
    <div className="ag-cal">
      <div className="ag-cal-barra">
        <button type="button" className="ds-redondo" aria-label={antes} onClick={() => passo(-1)}>
          <Desenho d={ICONE.voltar} tamanho={18} />
        </button>
        <button type="button" className="botao" onClick={() => p.aoMudar({ modo, ref: R.isoData(new Date()) })}>
          Hoje
        </button>
        <button type="button" className="ds-redondo" aria-label={depois} onClick={() => passo(1)}>
          <Desenho d={ICONE.seta} tamanho={18} />
        </button>
        <h2 aria-live="polite">
          {modo === "ano"
            ? ref.slice(0, 4)
            : modo === "mes"
              ? E.tituloMes(ref)
              : modo === "semana"
                ? E.tituloSemana(ref)
                : E.tituloDia(ref)}
        </h2>
      </div>
      <Barra
        rotulo="Ver o calendário por"
        opcoes={[
          ["dia", "Dia"],
          ["semana", "Semana"],
          ["mes", "Mês"],
          ["ano", "Ano"],
        ]}
        valor={modo}
        aoMudar={(m) => p.aoMudar({ modo: m, ref })}
      />
      <div className="ag-pilulas" role="group" aria-label="Listas que aparecem no calendário">
        {a.listas.map((l) => (
          <button
            key={l.id}
            type="button"
            className="ag-pilula"
            aria-pressed={!ocultas.includes(l.id)}
            onClick={() => alternarLista(l.id)}
          >
            <i className="ag-ponto" style={{ background: l.cor }} />
            {l.nome}
          </button>
        ))}
      </div>
      {modo === "ano" ? <Ano {...partes} /> : null}
      {modo === "mes" ? (
        <>
          <Mes {...partes} />
          <ListaDoDia {...partes} />
        </>
      ) : null}
      {modo === "semana" ? (
        <>
          <div className="ag-so-computador">
            <Grade {...partes} dias={E.semana(ref)} />
          </div>
          <div className="ag-so-celular">
            <SemanaEmLista {...partes} />
          </div>
        </>
      ) : null}
      {modo === "dia" ? (
        <>
          <Grade {...partes} dias={[ref]} />
          <div className="ag-so-celular">
            <ListaDoDia {...partes} />
          </div>
        </>
      ) : null}
    </div>
  );
}
type Partes = Props & { cor: (listaId: string) => string };
const corDaLista = (cor: string) => ({ "--lista-cor": cor }) as CSSProperties;
const hojeIso = () => R.isoData(new Date());

/** O que arrasta: só a ocorrência original e aberta (as repetições seguem a regra). */
const arrastar = (o: Oc) => ({
  draggable: !o.item.concluida && o.original && o.item.acesso.editar,
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData(TIPO, o.item.id);
    e.dataTransfer.effectAllowed = "move";
  },
});
/** O que recebe um compromisso arrastado; `hora`: a hora do ponto em que se soltou. */
const receber = (p: Partes, data: string, hora?: (e: DragEvent<HTMLElement>) => string) => ({
  onDragOver: (e: DragEvent<HTMLElement>) => {
    if (e.dataTransfer.types.includes(TIPO)) e.preventDefault();
  },
  onDrop: (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const id = e.dataTransfer.getData(TIPO);
    if (id) p.aoMover(id, data, hora?.(e));
  },
});

function Pilula({ p, o }: { p: Partes; o: Oc }) {
  const { item } = o;
  const atrasada = o.original && E.atrasado(item, new Date());
  return (
    <button
      type="button"
      className={
        "ag-cal-pilula" +
        (item.concluida ? " concluida" : "") +
        (atrasada ? " atrasada" : "") +
        (o.original ? "" : " repeticao")
      }
      style={corDaLista(p.cor(item.listaId))}
      title={
        item.titulo +
        (o.hora ? " · " + o.hora + (o.horaFim ? "–" + o.horaFim : "") : "") +
        (o.original ? "" : " (repetição)")
      }
      onClick={() => p.aoAbrir(item)}
      {...arrastar(o)}
    >
      {o.hora ? <small>{o.hora}</small> : null}
      <span>{item.titulo}</span>
    </button>
  );
}

function Mes(p: Partes) {
  const { ref } = p.estado;
  const dias = E.gradeDoMes(ref);
  const mapa = E.porDia(p.itens, dias[0] ?? ref, dias[41] ?? ref);
  const hoje = hojeIso();
  const escolher = (iso: string) => p.aoMudar({ modo: "mes", ref: iso });
  return (
    <div className="ag-mes">
      {E.DIAS_CURTOS.map((d) => (
        <span key={d} className="ag-mes-cab" aria-hidden="true">
          {d}
        </span>
      ))}
      {dias.map((iso) => {
        const doDia = mapa.get(iso) ?? [];
        return (
          <div
            key={iso}
            className={
              "ag-mes-dia" +
              (iso.slice(0, 7) !== ref.slice(0, 7) ? " fora" : "") +
              (iso === hoje ? " hoje" : "") +
              (iso === ref ? " escolhido" : "")
            }
            onClick={(e) => e.target === e.currentTarget && escolher(iso)}
            {...receber(p, iso)}
          >
            <button
              type="button"
              className="ag-mes-numero"
              aria-pressed={iso === ref}
              aria-label={E.tituloDia(iso) + (doDia.length ? ": " + doDia.length + " compromisso(s)" : "")}
              onClick={() => escolher(iso)}
            >
              {+iso.slice(8, 10)}
            </button>
            <div className="ag-mes-itens">
              {doDia.slice(0, MAX_NO_MES).map((o) => (
                <Pilula key={o.item.id} p={p} o={o} />
              ))}
              {doDia.length > MAX_NO_MES ? (
                <button type="button" className="ag-link" onClick={() => escolher(iso)}>
                  {"+" + (doDia.length - MAX_NO_MES) + " mais"}
                </button>
              ) : null}
            </div>
            <span className="ag-mes-pontos" aria-hidden="true">
              {doDia.slice(0, 3).map((o) => (
                <i key={o.item.id} className="ag-ponto" style={{ background: p.cor(o.item.listaId) }} />
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** O dia escolhido, com "Dia todo" e as horas. */
function ListaDoDia(p: Partes) {
  const { ref } = p.estado;
  const doDia = E.porDia(p.itens, ref, ref).get(ref) ?? [];
  const grupos = new Map<string, Oc[]>();
  for (const o of doDia) {
    const t = o.hora ? o.hora.slice(0, 2) + ":00" : "Dia todo";
    grupos.set(t, [...(grupos.get(t) ?? []), o]);
  }
  return (
    <section aria-label={E.tituloDia(ref)}>
      <h3 className="ag-grupo-titulo">{E.tituloDia(ref)}</h3>
      {doDia.length ? null : <p className="ag-vazio">Dia livre. Toque em Novo para marcar um compromisso neste dia.</p>}
      {[...grupos].map(([t, os]) => (
        <div key={t}>
          <h4 className="ag-grupo-titulo">{t}</h4>
          <ul className="ag-itens">{os.map((o) => p.linha(o.item))}</ul>
        </div>
      ))}
    </section>
  );
}

function Grade(p: Partes & { dias: string[] }) {
  const { dias } = p;
  const hoje = hojeIso();
  const agora = new Date();
  const mapa = E.porDia(p.itens, dias[0] ?? hoje, dias[dias.length - 1] ?? hoje);
  const rolagem = useRef<HTMLDivElement | null>(null);
  const primeiro = dias[0];
  // Começa às 7h (ou perto de agora, se hoje aparece).
  useLayoutEffect(() => {
    if (rolagem.current)
      rolagem.current.scrollTop = (dias.includes(hojeIso()) ? Math.max(0, new Date().getHours() - 2) : 7) * ALTURA_HORA;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeiro, dias.length]);
  const estilo = { "--dias": dias.length, "--altura-hora": ALTURA_HORA + "px" } as CSSProperties;
  return (
    <div className="ag-grade" style={estilo}>
      {dias.length > 1 ? (
        <div className="ag-grade-linha">
          <span />
          {dias.map((iso) => (
            <button
              key={iso}
              type="button"
              className={"ag-grade-cab" + (iso === hoje ? " hoje" : "")}
              aria-label={"Abrir " + E.tituloDia(iso)}
              onClick={() => p.aoMudar({ modo: "dia", ref: iso })}
            >
              <small>{E.DIAS_CURTOS[R.diaDaSemana(iso)]}</small>
              <b>{+iso.slice(8, 10)}</b>
            </button>
          ))}
        </div>
      ) : null}
      <div className="ag-grade-linha ag-grade-dia-todo">
        <small>Dia todo</small>
        {dias.map((iso) => (
          <div key={iso} {...receber(p, iso)}>
            {(mapa.get(iso) ?? [])
              .filter((o) => !o.hora)
              .map((o) => (
                <Pilula key={o.item.id} p={p} o={o} />
              ))}
          </div>
        ))}
      </div>
      <div className="ag-grade-rolagem" ref={rolagem}>
        <div className="ag-grade-linha ag-grade-corpo">
          <div className="ag-grade-horas" aria-hidden="true">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h}>{h ? String(h).padStart(2, "0") + ":00" : ""}</span>
            ))}
          </div>
          {dias.map((iso) => (
            <div
              key={iso}
              className="ag-grade-coluna"
              data-data={iso}
              aria-label={E.tituloDia(iso)}
              // Tocar num horário vazio cria ali (arredonda para a meia hora).
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                p.aoCriar(
                  iso,
                  E.paraHora(Math.max(0, Math.min(1410, Math.floor((e.nativeEvent.offsetY / ALTURA_HORA) * 2) * 30))),
                );
              }}
              // Soltar um bloco: dia e hora do ponto (arredonda para 15 min).
              {...receber(p, iso, (e) =>
                E.paraHora(
                  Math.max(
                    0,
                    Math.min(
                      1425,
                      Math.round(((e.clientY - e.currentTarget.getBoundingClientRect().top) / ALTURA_HORA) * 4) * 15,
                    ),
                  ),
                ),
              )}
            >
              {E.blocosDoDia(mapa.get(iso) ?? []).map((b) => (
                <button
                  key={b.item.id}
                  type="button"
                  className={"ag-bloco" + (b.item.concluida ? " concluida" : "") + (b.original ? "" : " repeticao")}
                  title={b.item.titulo + " · " + b.hora + (b.horaFim ? "–" + b.horaFim : "")}
                  style={{
                    ...corDaLista(p.cor(b.item.listaId)),
                    top: (b.ini / 60) * ALTURA_HORA,
                    height: Math.max(20, ((b.fim - b.ini) / 60) * ALTURA_HORA - 2),
                    left: "calc(" + (b.coluna / b.colunas) * 100 + "% + 2px)",
                    width: "calc(" + 100 / b.colunas + "% - 4px)",
                  }}
                  onClick={() => p.aoAbrir(b.item)}
                  {...arrastar(b)}
                >
                  <b>{b.item.titulo}</b>
                  <small>{b.hora + (b.horaFim ? "–" + b.horaFim : "")}</small>
                </button>
              ))}
              {iso === hoje ? (
                <i
                  className="ag-agora"
                  aria-hidden="true"
                  style={{ top: (E.minutos(E.horaAgora(agora)) / 60) * ALTURA_HORA }}
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SemanaEmLista(p: Partes) {
  const dias = E.semana(p.estado.ref);
  const mapa = E.porDia(p.itens, dias[0] ?? "", dias[6] ?? "");
  const hoje = hojeIso();
  return (
    <div className="ag-semana">
      {dias.map((iso, n) => {
        const doDia = mapa.get(iso) ?? [];
        return (
          <section key={iso} className={iso === hoje ? "hoje" : undefined} {...receber(p, iso)}>
            <button
              type="button"
              className="ag-grade-cab"
              aria-label={"Abrir " + E.tituloDia(iso)}
              onClick={() => p.aoMudar({ modo: "dia", ref: iso })}
            >
              <small>{E.DIAS_CURTOS[n]}</small>
              <b>{+iso.slice(8, 10)}</b>
            </button>
            <div>{doDia.length ? doDia.map((o) => <Pilula key={o.item.id} p={p} o={o} />) : <small>Livre</small>}</div>
          </section>
        );
      })}
    </div>
  );
}

function Ano(p: Partes) {
  const ano = p.estado.ref.slice(0, 4);
  const mapa = E.porDia(p.itens, ano + "-01-01", ano + "-12-31");
  const hoje = hojeIso();
  return (
    <div className="ag-ano">
      {E.MESES.map((nome, m) => {
        const ref = ano + "-" + String(m + 1).padStart(2, "0") + "-01";
        return (
          <section key={nome}>
            <button
              type="button"
              className="ag-link"
              aria-label={"Abrir " + E.tituloMes(ref)}
              onClick={() => p.aoMudar({ modo: "mes", ref })}
            >
              {nome.slice(0, 1).toUpperCase() + nome.slice(1)}
            </button>
            <div className="ag-ano-grade">
              {E.gradeDoMes(ref).map((iso) => {
                if (iso.slice(0, 7) !== ref.slice(0, 7)) return <span key={iso} />;
                const n = mapa.get(iso)?.length ?? 0;
                return (
                  <button
                    key={iso}
                    type="button"
                    className={(iso === hoje ? "hoje" : "") + (n ? " com" : "")}
                    aria-label={E.tituloDia(iso) + (n ? ": " + n + " compromisso(s)" : "")}
                    onClick={() => p.aoMudar({ modo: "dia", ref: iso })}
                  >
                    {+iso.slice(8, 10)}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
