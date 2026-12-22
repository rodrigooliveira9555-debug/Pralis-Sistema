import { ProducaoDominio as D } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, Interruptor } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Mapa de Produção (P-97, entrega 8; migração para React, entrega 9 do plano; 17/12/2026; /novo/mapa-producao). As etapas das ordens
// do dia, por horário, turno, processo, setor, cargo ou produto; iniciar e concluir (quem está fazendo: a conta logada ou a pessoa
// escolhida, P-97 pergunta 9); o cronograma estimado. O servidor marca a etapa e, quando a ordem fica pronta, baixa os ingredientes e dá
// entrada do produzido no estoque do Compras numa transação só. Era dist/producao/telas-mapa.js.
type Tarefa = {
  ordemId: string;
  ordemNumero: number;
  origem: string;
  aprovadoPor: string | null;
  produto: string;
  quantidadeTexto: string;
  janela: string;
  janelaDe: string;
  processo: string;
  processoNome: string;
  parte: string;
  setor: string;
  cargo: string;
  quemFaz: string[];
  numero: number;
  instrucao: string;
  /** Demanda de 21/12, entrega 5: o passo a passo de cada sub-etapa, com o tempo deste pedido. */
  passos: string[];
  tempo: number;
  tempoEquipe: number;
  bens: string[];
  ingredientes: { nome: string; quantidade: number; unidade: string }[];
  inicio: string | null;
  fim: string | null;
  responsavelId: string | null;
  anteriorFeita: boolean;
  pendencias: string[];
};
type Mapa = {
  podeLancar: boolean;
  hoje: string;
  dia: string;
  eu: string;
  processos: Parameters<typeof D.agrupar>[2];
  tarefas: Tarefa[];
  resumo: { ordens: number; porFazer: number; equipeRestanteMin: number };
  cronograma: { linhas: string[]; fimMin: number; comecaAgora: boolean };
};
type Pessoa = { id: string; nome: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const VISOES = D.VISOES.map(([v, t]) => [v, t] as const);
const classeDoTom = (tom: string) =>
  "etiqueta" + (tom === "positivo" ? " etiqueta-ok" : tom === "atencao" ? " etiqueta-alerta" : "");
const origemDaOrdem = (t: Tarefa) =>
  t.origem === "reposicao"
    ? t.aprovadoPor === "automatico"
      ? " (reposição automática de estoque)"
      : " (reposição de estoque)"
    : t.origem === "massa_base"
      ? " (massa base do pedido)"
      : "";

export function MapaProducao() {
  const [dia, setDia] = useState<string | null>(null);
  const [mapa, setMapa] = useState<Mapa | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [quem, setQuem] = useState<string | null>(null);
  const [visao, setVisao] = useState("horario");
  const [concluidas, setConcluidas] = useState(false);
  const [ocupado, setOcupado] = useState("");

  const carregar = useCallback(async (d: string | null) => {
    setErro("");
    try {
      const m = await chamarApi<Mapa>("/producao/mapa" + (d ? `?dia=${encodeURIComponent(d)}` : ""));
      setMapa(m);
      setDia(m.dia);
      setQuem((q) => (q === null ? m.eu : q));
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }, []);
  useEffect(() => {
    void carregar(null);
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas")
      .then((x) => setPessoas(x.pessoas))
      .catch(() => setPessoas([]));
  }, [carregar]);

  const nomePessoa = (id: string | null) =>
    id ? (pessoas.find((x) => x.id === id)?.nome ?? "Pessoa não encontrada") : "";
  async function marcar(t: Tarefa, acao: "iniciar" | "concluir" | "desfazer") {
    const chave = t.ordemId + ":" + t.numero;
    setOcupado(chave);
    setAviso(null);
    try {
      const r = await chamarApi<{ ordem: { pronta: boolean }; pedidoStatus: string | null }>(
        `/producao/ordens/${encodeURIComponent(t.ordemId)}/etapas/${t.numero}`,
        { metodo: "POST", corpo: { acao, ...(quem ? { responsavelId: quem } : {}) } },
      );
      await carregar(dia);
      setAviso({
        tipo: "ok",
        texto:
          acao === "iniciar"
            ? "Etapa iniciada."
            : acao === "desfazer"
              ? "Etapa reaberta."
              : r.ordem.pronta
                ? "Etapa concluída: a ordem ficou pronta e o estoque foi lançado." +
                  (r.pedidoStatus === "pronto" ? " O pedido está pronto para abastecer." : "")
                : "Etapa concluída.",
      });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      await carregar(dia);
    } finally {
      setOcupado("");
    }
  }

  const grupos = useMemo(() => {
    if (!mapa) return [];
    const vis = concluidas ? mapa.tarefas : mapa.tarefas.filter((t) => !t.fim);
    return D.agrupar(vis, visao, mapa.processos).map((g) => ({
      ...g,
      tarefas: [...g.tarefas].sort((a, b) =>
        (a.janela + String(a.ordemNumero).padStart(6, "0") + a.numero).localeCompare(
          b.janela + String(b.ordemNumero).padStart(6, "0") + b.numero,
        ),
      ),
    }));
  }, [mapa, visao, concluidas]);

  return (
    <Tela origem="mercadorias" titulo="MER - Mapa de Produção" subtitulo="As etapas das ordens do dia">
      <div className="bloco">
        {dia ? (
          <Campo rotulo="Dia">
            {(a) => (
              <input
                {...a}
                type="date"
                value={dia}
                onChange={(e) => {
                  const d = e.target.value || mapa?.hoje || "";
                  setDia(d);
                  void carregar(d);
                }}
              />
            )}
          </Campo>
        ) : null}
        {mapa?.podeLancar ? (
          <Campo rotulo="Quem está fazendo" dica="Quem toca Iniciar ou Concluir fica como responsável da etapa.">
            {(a) => (
              <Select
                id={a.id}
                valor={quem ?? ""}
                vazio="Selecione"
                opcoes={pessoas.map((x) => [x.id, x.nome] as const)}
                aoMudar={setQuem}
              />
            )}
          </Campo>
        ) : null}
        <Campo rotulo="Ver o mapa">
          {(a) => <Select id={a.id} valor={visao} opcoes={VISOES} aoMudar={setVisao} />}
        </Campo>
        <Interruptor rotulo="Mostrar concluídas" ligado={concluidas} aoMudar={setConcluidas} />
      </div>
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : !mapa ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : (
        <>
          <p className="texto-suave">
            {mapa.resumo.ordens
              ? `${mapa.resumo.ordens} ordem(ns) · ${mapa.resumo.porFazer} etapa(s) por fazer · tempo de equipe restante ${D.minutos(mapa.resumo.equipeRestanteMin)}`
              : "Nenhuma ordem de produção neste dia. As ordens nascem quando a loja envia um pedido."}
          </p>
          {mapa.cronograma.linhas.length ? (
            <details className="bloco">
              <summary>
                Cronograma estimado · tudo pronto por volta de {D.horaDosMinutos(mapa.cronograma.fimMin)}
              </summary>
              <ul className="lista-simples">
                {mapa.cronograma.linhas.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <p className="texto-suave">
                Etapas em sequência e um equipamento por vez;{" "}
                {mapa.cronograma.comecaAgora ? "começando agora" : "começando às 05:00"}. A quantidade de pessoas por
                cargo ainda não entra na conta.
              </p>
            </details>
          ) : null}
          {grupos.map((g) => (
            <Secao key={g.titulo} titulo={`${g.titulo} (${g.tarefas.length})`}>
              <ul className="lista" aria-label={g.titulo}>
                {g.tarefas.map((t) => (
                  <Cartao
                    key={t.ordemId + ":" + t.numero}
                    t={t}
                    podeLancar={mapa.podeLancar}
                    ocupado={ocupado === t.ordemId + ":" + t.numero}
                    nomePessoa={nomePessoa}
                    aoMarcar={(acao) => void marcar(t, acao)}
                  />
                ))}
              </ul>
            </Secao>
          ))}
          {mapa.tarefas.length && !grupos.length ? (
            <p className="texto-suave">Tudo concluído neste dia. Os pedidos prontos estão em MER - Abastecimento.</p>
          ) : null}
        </>
      )}
    </Tela>
  );
}

function Cartao(props: {
  t: Tarefa;
  podeLancar: boolean;
  ocupado: boolean;
  nomePessoa: (id: string | null) => string;
  aoMarcar: (acao: "iniciar" | "concluir" | "desfazer") => void;
}) {
  const t = props.t;
  const [situacao, tom] = t.fim
    ? ["Concluída " + hora(t.fim), "positivo"]
    : t.inicio
      ? ["Começou " + hora(t.inicio), "info"]
      : t.anteriorFeita
        ? ["A fazer", "atencao"]
        : ["Aguarda a etapa anterior", "neutro"];
  const detalhes = [
    `Ordem nº ${t.ordemNumero}${origemDaOrdem(t)}`,
    `janela ${t.janela}`,
    `tempo ${D.minutos(t.tempo)} (equipe ${D.minutos(t.tempoEquipe)})`,
    t.bens.join(", "),
    t.quemFaz.join(", "),
    t.setor,
    t.responsavelId ? (t.fim ? "feita por " : "com ") + props.nomePessoa(t.responsavelId) : "",
  ].filter(Boolean);
  const rotulo = `${t.produto} ${t.numero}ª etapa`;
  return (
    <li className="item">
      <div className="item-principal">
        <strong>
          {t.produto} · {t.quantidadeTexto}
        </strong>
        <small>
          {t.numero}ª etapa · {t.processoNome}
          {t.parte ? ` · ${t.parte}` : ""}
        </small>
        <small className="texto-suave">{detalhes.join(" · ")}</small>
        {t.instrucao ? <small>{t.instrucao}</small> : null}
        {t.passos?.length ? (
          <ol className="lista-simples" aria-label={`Passo a passo: ${rotulo}`}>
            {t.passos.map((x) => (
              <li key={x} className="passo-a-passo">
                {x}
              </li>
            ))}
          </ol>
        ) : null}
        {t.pendencias.length ? (
          <small className="texto-erro">
            Baixa de estoque pendente — {t.pendencias.join("; ")}. Confira a unidade do ingrediente na ficha.
          </small>
        ) : null}
        {t.ingredientes.length ? (
          <details>
            <summary>Ingredientes ({t.ingredientes.length})</summary>
            <ul className="lista-simples">
              {t.ingredientes.map((i) => (
                <li key={i.nome + i.unidade}>
                  {i.nome} — {numero(i.quantidade)} {i.unidade}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
      <div className="item-acoes">
        <span className={classeDoTom(tom)}>{situacao}</span>
        {props.podeLancar ? (
          !t.fim && t.anteriorFeita ? (
            <>
              {!t.inicio ? (
                <button
                  type="button"
                  className="botao"
                  disabled={props.ocupado}
                  aria-label={`Iniciar ${rotulo}`}
                  onClick={() => props.aoMarcar("iniciar")}
                >
                  Iniciar
                </button>
              ) : null}
              <button
                type="button"
                className="botao botao-cheio"
                disabled={props.ocupado}
                aria-label={`Concluir ${rotulo}`}
                onClick={() => props.aoMarcar("concluir")}
              >
                Concluir
              </button>
            </>
          ) : t.fim ? (
            <button
              type="button"
              className="botao"
              disabled={props.ocupado}
              aria-label={`Desfazer ${rotulo}`}
              onClick={() => props.aoMarcar("desfazer")}
            >
              Desfazer
            </button>
          ) : null
        ) : null}
      </div>
    </li>
  );
}
