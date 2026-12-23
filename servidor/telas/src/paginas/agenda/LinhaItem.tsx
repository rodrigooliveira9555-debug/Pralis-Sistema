import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { Desenho, ICONE } from "../../ds/Pecas";
import { resumoAtividade, resumoSubatividade } from "./Atividades";
import type { Avaliar } from "./Avaliacao";
import { useCadastros } from "./cadastros";
import type { Conversa } from "./Conversa";
import { useAgendaAberta, type Item, type Resultado } from "./dados";
import { TRACO } from "./pecas";

// A linha de um compromisso nas Listas e no Calendário (era linha() de dist/agenda/telas.js): concluir, abrir, detalhes, endereço, tela ligada,
// bandeira e as atividades embaixo, com concluir, avaliar e o chat de cada uma. Na ordem manual, arrasta-se pela alça.

const TIPO_ORDEM = "text/agenda-ordem";
type Sub = Item["subtarefas"][number];
export type AcoesDaLinha = {
  aoAbrir: (i: Item) => void;
  aoAvisar: (r: Resultado) => void;
  aoConversar: (c: Conversa) => void;
  aoAvaliar: (p: Avaliar) => void;
  aoConcluirAtividade: (i: Item, s: Sub, sa?: Sub["subatividades"][number]) => void;
};

export function LinhaItem({
  item: i,
  compacta = false,
  mostrarLista = false,
  arrastavel = false,
  novas = 0,
  novasPorChat = {},
  acoes,
}: {
  item: Item;
  compacta?: boolean;
  mostrarLista?: boolean;
  arrastavel?: boolean;
  novas?: number;
  novasPorChat?: Record<string, number>;
  acoes: AcoesDaLinha;
}) {
  const a = useAgendaAberta();
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [recebendo, setRecebendo] = useState(false);
  const agora = new Date();
  const lista = a.lista(i.listaId);
  const p = E.progresso(i);
  const arrasta = arrastavel && i.acesso.editar && !a.somenteLeitura;
  async function fazer(acao: Promise<Resultado>) {
    if (ocupado) return;
    setOcupado(true);
    acoes.aoAvisar(await acao);
    setOcupado(false);
  }
  const responsaveis = R.responsaveis(i);
  const partes: ReactNode[] = [];
  const quando = E.quando(i, agora);
  if (quando)
    partes.push(
      <span key="quando" className={E.atrasado(i, agora) ? "ag-atrasado" : undefined}>
        {quando}
      </span>,
    );
  const comIcone = (chave: string, d: string | string[], texto: string, rotulo?: string) =>
    partes.push(
      <span key={chave} className="ag-com-icone" title={rotulo} role={rotulo ? "img" : undefined} aria-label={rotulo}>
        <Desenho d={d} tamanho={13} />
        {texto}
      </span>,
    );
  if (R.temRepeticao(i)) comIcone("repete", TRACO.repetir, E.resumoRepeticao(i.repeticao));
  if (E.momentoAlerta(i) && !i.concluida) comIcone("alerta", TRACO.sino, "", "Com alerta");
  if (mostrarLista && lista)
    partes.push(
      <span key="lista" className="ag-com-icone">
        <span className="ag-ponto" style={{ "--lista-cor": lista.cor } as CSSProperties} />
        {lista.nome}
      </span>,
    );
  if (i.rotinaArea)
    partes.push(
      <span key="rotina">
        {"Rotina da área · " + i.rotinaPessoas + (i.rotinaPessoas === 1 ? " pessoa" : " pessoas")}
      </span>,
    );
  else if (i.rotinaModeloId) partes.push(<span key="rotina">Rotina da área</span>);
  if (responsaveis.length) partes.push(<span key="resp">{responsaveis.map(a.nomePessoa).join(", ")}</span>);
  if (i.concluida && i.avaliacao.tipo) {
    const notas = R.comparativo(i, a.usuarioId)
      .flatMap((c) => [c.gestor, c.auto])
      .filter(Boolean).length;
    if (responsaveis.some((r) => !("erro" in R.podeAvaliar(i, a.usuarioId, r))))
      partes.push(
        <span key="aval" className="ag-prioridade">
          Avaliação pendente
        </span>,
      );
    else if (notas) partes.push(<span key="aval">{notas + " avaliação(ões)"}</span>);
  }
  const aviso = i.localizacao?.aviso ? (i.localizacao.aviso === "entrar" ? "ao entrar" : "ao sair") : "";
  if (i.local || aviso) comIcone("local", TRACO.local, [i.local || "Lugar marcado", aviso].filter(Boolean).join(" · "));
  for (const t of i.etiquetas)
    partes.push(
      <span key={"#" + t} className="ag-etiqueta">
        #{t}
      </span>,
    );
  if (p.total)
    partes.push(<span key="ativ">{p.feitas + "/" + p.total + (p.total === 1 ? " atividade" : " atividades")}</span>);
  if (novas) comIcone("chat", TRACO.chat, novas + (novas > 1 ? " mensagens novas" : " mensagem nova"));
  if (i.notas && !compacta) partes.push(<span key="notas">{i.notas.split("\n")[0]}</span>);

  const arrastar = arrasta
    ? {
        draggable: true,
        onDragStart: (e: DragEvent) => {
          e.dataTransfer.setData(TIPO_ORDEM, i.id);
          e.dataTransfer.effectAllowed = "move";
        },
        onDragOver: (e: DragEvent) => {
          if (!e.dataTransfer.types.includes(TIPO_ORDEM)) return;
          e.preventDefault();
          setRecebendo(true);
        },
        onDragLeave: () => setRecebendo(false),
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          setRecebendo(false);
          const outro = a.item(e.dataTransfer.getData(TIPO_ORDEM));
          if (outro && outro.id !== i.id) void fazer(a.mudar(outro, { antesDe: i.id }));
        },
      }
    : {};
  return (
    <li
      className={"ag-item" + (i.concluida ? " concluido" : "") + (recebendo ? " recebendo" : "")}
      data-id={i.id}
      style={{ "--lista-cor": lista?.cor } as CSSProperties}
      {...arrastar}
    >
      {arrasta ? (
        <span className="ag-alca" title="Arraste para mudar a ordem" aria-hidden="true">
          <Desenho d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" tamanho={16} />
        </span>
      ) : null}
      <button
        type="button"
        role="checkbox"
        aria-checked={i.concluida}
        aria-label={(i.concluida ? "Reabrir " : "Concluir ") + i.titulo}
        title={i.rotinaArea ? "O modelo não se conclui: cada pessoa da área conclui a sua cópia." : undefined}
        className="ag-circulo"
        disabled={ocupado || !i.acesso.concluir || a.somenteLeitura}
        onClick={() => void fazer(a.concluir(i, !i.concluida))}
      >
        <Desenho d={ICONE.check} tamanho={14} />
      </button>
      <button type="button" className="ag-item-meio" aria-label={"Abrir " + i.titulo} onClick={() => acoes.aoAbrir(i)}>
        <span className="ag-item-titulo">{i.titulo}</span>
        {partes.length ? <span className="ag-item-detalhes">{partes}</span> : null}
      </button>
      <span className="ag-item-lado">
        {i.prioridade !== "normal" ? (
          <span className={"ag-selo p-" + i.prioridade}>{R.PRIORIDADES.find(([k]) => k === i.prioridade)?.[1]}</span>
        ) : null}
        {/^https?:\/\//i.test(i.url) ? (
          <a
            className="ag-sinal"
            href={i.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir o endereço"
            aria-label={"Abrir o endereço de " + i.titulo}
          >
            <Desenho d={TRACO.link} />
          </a>
        ) : null}
        {i.vinculoTela ? (
          <a
            className="ag-sinal"
            href={"/index.html" + i.vinculoTela}
            title={"Abrir a tela: " + (i.vinculoTitulo || "tela ligada")}
            aria-label={"Abrir a tela " + i.vinculoTitulo + " de " + i.titulo}
          >
            <Desenho d={TRACO.tela} />
          </a>
        ) : null}
        <button
          type="button"
          className={"ag-sinal" + (i.sinalizado ? " ligado" : "")}
          aria-pressed={i.sinalizado}
          aria-label={(i.sinalizado ? "Tirar sinalização: " : "Sinalizar: ") + i.titulo}
          disabled={ocupado || !i.acesso.editar || a.somenteLeitura}
          onClick={() => void fazer(a.mudar(i, { sinalizado: !i.sinalizado }))}
        >
          <Desenho d={TRACO.bandeira} />
        </button>
        {p.total ? (
          <button
            type="button"
            className="ag-sinal ag-expandir"
            aria-expanded={aberto}
            aria-label={(aberto ? "Esconder atividades: " : "Mostrar atividades: ") + i.titulo}
            onClick={() => setAberto(!aberto)}
          >
            <Desenho d="m6 9 6 6 6-6" />
          </button>
        ) : null}
      </span>
      {aberto && p.total ? (
        <ul className="ag-subtarefas">
          {i.subtarefas.map((s) => (
            <LinhaAtividade key={s.id} i={i} s={s} novas={novasPorChat[i.id + "|" + s.id] ?? 0} acoes={acoes} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function LinhaAtividade({ i, s, novas, acoes }: { i: Item; s: Sub; novas: number; acoes: AcoesDaLinha }) {
  const a = useAgendaAberta();
  const cadastros = useCadastros();
  const pode = !a.somenteLeitura && a.podeConcluirAtividade(i, s);
  const terceiro = s.terceiroTipo === "fornecedor" ? "fornecedor" : "prestador";
  // A nota do gestor a quem é de fora (0021): atividade feita, ainda sem nota, em compromisso que não repete.
  const avaliaFora =
    !a.somenteLeitura &&
    s.concluida &&
    s.terceiroTipo &&
    !s.avaliacaoTerceiro &&
    i.criadoPor === a.usuarioId &&
    !R.temRepeticao(i);
  return (
    <>
      <li className={s.concluida ? "feita" : undefined}>
        <Circulo
          feito={s.concluida}
          titulo={s.titulo}
          pode={pode}
          dica="Só o executor desta atividade (ou quem conclui o compromisso) marca a atividade"
          aoTocar={() => acoes.aoConcluirAtividade(i, s)}
        />
        <span className="ag-atividade-texto">
          <span>{s.titulo}</span>
          <small>{resumoAtividade(i, s, a.nomePessoa, cadastros)}</small>
        </span>
        {!a.somenteLeitura && !("erro" in R.podeAvaliarAtividade(i, s.id, a.usuarioId)) ? (
          <button
            type="button"
            className="ag-pilula"
            aria-label={"Avaliar a execução de " + s.titulo}
            onClick={() => acoes.aoAvaliar({ tipo: "atividade", item: i, atividadeId: s.id })}
          >
            Avaliar
          </button>
        ) : null}
        {avaliaFora ? (
          <button
            type="button"
            className="ag-pilula"
            aria-label={"Avaliar o " + terceiro + " de " + s.titulo}
            onClick={() => acoes.aoAvaliar({ tipo: "terceiro", item: i, atividadeId: s.id })}
          >
            {"Avaliar " + terceiro}
          </button>
        ) : null}
        <button
          type="button"
          className="ag-sinal"
          aria-label={"Chat da atividade " + s.titulo + (novas ? ", " + novas + " não lidas" : "")}
          onClick={() => acoes.aoConversar({ item: i, atividadeId: s.id })}
        >
          <Desenho d={TRACO.chat} />
          {novas ? <b className="ag-novas">{novas}</b> : null}
        </button>
      </li>
      {s.subatividades.map((sa) => (
        <li key={sa.id} className={"ag-subatividade" + (sa.concluida ? " feita" : "")}>
          <Circulo
            feito={sa.concluida}
            titulo={sa.titulo}
            pode={pode || (!a.somenteLeitura && sa.executorId === a.usuarioId)}
            dica="Só o executor da subatividade, o da atividade ou quem conclui o compromisso marca"
            aoTocar={() => acoes.aoConcluirAtividade(i, s, sa)}
          />
          <span className="ag-atividade-texto">
            <span>{sa.titulo}</span>
            <small>{resumoSubatividade(i, s, sa, a.nomePessoa)}</small>
          </span>
        </li>
      ))}
    </>
  );
}

function Circulo(p: { feito: boolean; titulo: string; pode: boolean; dica: string; aoTocar: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={p.feito}
      aria-label={(p.feito ? "Reabrir " : "Concluir ") + p.titulo}
      title={p.pode ? undefined : p.dica}
      className="ag-circulo"
      disabled={!p.pode}
      onClick={p.aoTocar}
    >
      <Desenho d={ICONE.check} tamanho={14} />
    </button>
  );
}
