import { useCallback, useEffect, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { rotuloDaAcao, type TelaDoMenu } from "../telasDoMenu";

// A Agenda nas telas novas (P-97, entrega 8.3; 17/12/2026), como nas antigas (telas-site/src/base/agenda/rotina.ts, P-46 e P-53):
// - o aviso "Hoje nesta tela": as tarefas abertas ligadas à tela, de hoje ou atrasadas, com "Feito" e o progresso das ações;
// - o ícone roxo "Agendar tarefa desta tela" no rodapé, que cria a tarefa já ligada à tela (o resto se edita na Agenda).
// O servidor filtra (GET /api/agenda/tela); a tela relê a cada 30 s enquanto está à vista.

type Tarefa = {
  id: string;
  titulo: string;
  data: string;
  atrasada: boolean;
  podeConcluir: boolean;
  acoes: { acao: string; grupo: string; feitas: number; quantidade: number }[];
};
export type AgendaDaTelaDados = {
  foraDoExpediente: string;
  noServidor: boolean;
  hoje: string;
  tarefas: Tarefa[];
  listas: { id: string; nome: string }[];
  iconeLigado: boolean;
};

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// Fechar o aviso vale para estas tarefas nesta aba (como no site antigo): a próxima tarefa que chegar aparece.
const CHAVE_FECHADOS = "cicluz-aviso-agenda-fechados";
const fechados = (): Set<string> => {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(CHAVE_FECHADOS) || "[]") as string[]);
  } catch {
    return new Set();
  }
};

/** As tarefas da Agenda da tela (null enquanto não leu, ou sem endereço). */
export function useAgendaDaTela(tela: TelaDoMenu | null) {
  const [dados, setDados] = useState<AgendaDaTelaDados | null>(null);
  const endereco = tela?.endereco ?? "";
  const ler = useCallback(async () => {
    if (!endereco) return;
    try {
      setDados(await chamarApi<AgendaDaTelaDados>("/agenda/tela?endereco=" + encodeURIComponent(endereco)));
    } catch {
      // Sem a Agenda (sem conexão, sem acesso): a tela segue sem o aviso e sem o ícone.
      setDados(null);
    }
  }, [endereco]);
  useEffect(() => {
    void ler();
    const vez = window.setInterval(() => {
      if (!document.hidden) void ler();
    }, 30000);
    const voltou = () => {
      if (!document.hidden) void ler();
    };
    document.addEventListener("visibilitychange", voltou);
    return () => {
      window.clearInterval(vez);
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [ler]);
  return { dados, ler };
}

/** O aviso flutuante "Hoje nesta tela" (no máximo 3 tarefas; o resto: "+ N na Agenda"). */
export function AvisoDaAgenda(props: { tela: TelaDoMenu; dados: AgendaDaTelaDados | null; aoMudar: () => void }) {
  const [fechadas, setFechadas] = useState(fechados);
  const [erro, setErro] = useState("");
  const [concluindo, setConcluindo] = useState("");
  const tarefas = (props.dados?.tarefas ?? []).filter((t) => !fechadas.has(t.id + "|" + t.data));
  if (!props.dados?.noServidor || !tarefas.length) return null;
  async function feito(t: Tarefa) {
    setConcluindo(t.id);
    setErro("");
    try {
      await chamarApi(`/agenda/compromissos/${encodeURIComponent(t.id)}/conclusao`, {
        metodo: "POST",
        corpo: { concluida: true, ...(t.data ? { ocorrencia: t.data } : {}) },
      });
      props.aoMudar();
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setConcluindo("");
    }
  }
  function fechar() {
    const novos = new Set([...fechadas, ...tarefas.map((t) => t.id + "|" + t.data)]);
    sessionStorage.setItem(CHAVE_FECHADOS, JSON.stringify([...novos]));
    setFechadas(novos);
  }
  return (
    <aside className="aviso-agenda" role="status" aria-label="Tarefas da Agenda nesta tela">
      <div className="aviso-agenda-cab">
        <b>Hoje nesta tela</b>
        <button type="button" className="botao-icone" aria-label="Fechar o aviso" onClick={fechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <ul className="aviso-agenda-lista">
        {tarefas.slice(0, 3).map((t) => {
          const acoes = t.acoes.map((a) => `${rotuloDaAcao(props.tela, a.acao)} ${a.feitas} de ${a.quantidade}`);
          return (
            <li key={t.id + t.data} className="aviso-agenda-linha">
              <span className="aviso-agenda-texto">
                <b>{t.titulo}</b>
                {acoes.length ? (
                  <small>{acoes.join(" · ")} · conclui sozinha ao chegar</small>
                ) : t.atrasada ? (
                  <small>Atrasada desde {dataCurta(t.data)}</small>
                ) : null}
              </span>
              {t.podeConcluir ? (
                <button
                  type="button"
                  className="botao"
                  disabled={concluindo === t.id}
                  aria-label={`Feito: ${t.titulo}`}
                  onClick={() => void feito(t)}
                >
                  Feito
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {tarefas.length > 3 ? <p className="aviso-agenda-mais">+ {tarefas.length - 3} na Agenda</p> : null}
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
    </aside>
  );
}

/** O ícone roxo de agendar (sempre no roxo da Agenda, qualquer que seja a cor da tela). */
export function BotaoAgendar(props: { aoTocar: () => void }) {
  return (
    <button
      type="button"
      className="barra-botao botao-agendar"
      aria-label="Agendar tarefa desta tela"
      title="Agendar tarefa desta tela"
      onClick={props.aoTocar}
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
      </svg>
    </button>
  );
}

/** A tarefa nova ligada à tela: título, lista, dia e hora. O resto (atividades, pessoas, repetição) se edita na Agenda. */
export function JanelaAgendar(props: {
  tela: TelaDoMenu;
  dados: AgendaDaTelaDados;
  aoFechar: () => void;
  aoSalvar: (aviso: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [titulo, setTitulo] = useState(props.tela.titulo);
  const [lista, setLista] = useState(props.dados.listas[0]?.id ?? "");
  const [data, setData] = useState(props.dados.hoje);
  const [hora, setHora] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function salvar() {
    if (!titulo.trim()) return setErro("Escreva o título da tarefa.");
    if (!lista) return setErro("Você não está em nenhuma lista da Agenda: peça ao administrador para entrar numa.");
    setOcupado(true);
    setErro("");
    try {
      await chamarApi("/agenda/compromissos", {
        metodo: "POST",
        corpo: {
          id: "ag-" + crypto.randomUUID(),
          grupoId: lista,
          titulo: titulo.trim(),
          data,
          hora,
          alerta: data ? 0 : null,
          vinculoTela: props.tela.endereco,
          vinculoTitulo: props.tela.titulo,
        },
      });
      props.aoSalvar("Tarefa agendada na Agenda. Ao abrir esta tela no dia, aparece o aviso.");
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <dialog ref={ref} className="janela" onClose={props.aoFechar} aria-label="Agendar tarefa desta tela">
      <div className="janela-topo">
        <h2>Agendar tarefa desta tela</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={props.aoFechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">
        <Campo rotulo="Título">
          {(a) => <input {...a} value={titulo} maxLength={300} onChange={(e) => setTitulo(e.target.value)} />}
        </Campo>
        <Campo rotulo="Lista da Agenda">
          {(a) => (
            <select {...a} value={lista} onChange={(e) => setLista(e.target.value)}>
              {props.dados.listas.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo rotulo="Dia" dica="Vazio: sem dia (fica na lista).">
          {(a) => <input {...a} type="date" value={data} onChange={(e) => setData(e.target.value)} />}
        </Campo>
        <Campo rotulo="Hora">
          {(a) => <input {...a} type="time" value={hora} onChange={(e) => setHora(e.target.value)} />}
        </Campo>
        <p className="texto-suave">
          A tarefa abre esta tela ({props.tela.titulo}). Atividades, pessoas e repetição se editam depois na Agenda.
        </p>
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
      <div className="janela-rodape">
        <button type="button" className="botao" onClick={props.aoFechar}>
          Voltar
        </button>
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
          {ocupado ? "Salvando…" : "Agendar"}
        </button>
      </div>
    </dialog>
  );
}
