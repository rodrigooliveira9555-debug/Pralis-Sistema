import {
  AgendaExibicao as E,
  AgendaRegras as R,
  type AgendaResposta,
  type CompromissoResposta,
  type GrupoAgendaResposta,
  type PessoaAgendaResposta,
  type SubatividadeResposta,
  type SubtarefaResposta,
} from "@cicluz/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";

// A única porta das telas React da Agenda para a API (o que telas-site/src/base/agenda/dados.ts faz no site). O servidor guarda cada compromisso e
// confere a permissão; a tela recebe só o que a pessoa vê, com `acesso` pronto. Gravar é sempre pelo servidor. Atualiza ao abrir, ao
// voltar para a aba e a cada 30 s. Sem internet mostra o que já tinha lido e não grava.

export type Item = CompromissoResposta & { listaId: string; criadoPor: string };
export type Lista = GrupoAgendaResposta;
export type Resultado = { erro: string } | { erro?: undefined; id?: string; texto?: string };
export const CORES_LISTA = [
  "#7c3aed",
  "#2563eb",
  "#16a34a",
  "#ea580c",
  "#dc2626",
  "#db2777",
  "#0891b2",
  "#ca8a04",
  "#52525b",
];
export const LISTA_DO_SISTEMA = "lista-tarefas-das-telas";
export const CONCLUIDO = "concluido";
const INTERVALO = 30000;

export const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo.";
export const novoId = (prefixo: string) => prefixo + "-" + crypto.randomUUID();
/** O compromisso como as regras esperam: a lista é o grupo e quem criou é o gestor. */
export const comoItem = (c: CompromissoResposta): Item => ({ ...c, listaId: c.grupoId, criadoPor: c.gestorId });
export const caminhoItem = (id: string) => "/agenda/compromissos/" + encodeURIComponent(id);

/* ---------- Do que a tela tem para o corpo da API ---------- */

type Interacao = { interacaoFora: string; interacaoForaMinutos: number | null };
const interacaoParaApi = (o: Interacao) => ({
  interacaoFora: o.interacaoFora,
  interacaoForaMinutos: o.interacaoFora === "tambem-fora" ? o.interacaoForaMinutos : null,
});
/** Atividade nova ainda não tem id: o servidor dá. */
export type Subatividade = Omit<SubatividadeResposta, "id"> & { id?: string | undefined };
export type AcaoDaAtividade = { id?: string | undefined; acao: string; quantidade: number; grupo: string };
export type Atividade = Omit<SubtarefaResposta, "id" | "subatividades" | "acoes"> & {
  id?: string | undefined;
  subatividades: Subatividade[];
  acoes: AcaoDaAtividade[];
};
export const subatividadeNova = (): Subatividade => ({
  titulo: "",
  concluida: false,
  concluidaEm: "",
  executorId: "",
  prazoDias: null,
  prazoHora: "",
  concluidaPor: "",
  provaArquivoId: "",
  horaForaTipo: "",
  interacaoFora: "",
  interacaoForaMinutos: null,
});
export const atividadeNova = (): Atividade => ({
  titulo: "",
  concluida: false,
  concluidaEm: "",
  executorId: "",
  supervisorIds: [],
  prazoDias: null,
  prazoHora: "",
  concluidaPor: "",
  provaArquivoId: "",
  acoes: [],
  subatividades: [],
  horaForaTipo: "",
  terceiroTipo: "",
  terceiroId: "",
  perfilTracos: [],
  perfilCaracteristicas: [],
  interacaoFora: "",
  interacaoForaMinutos: null,
  avaliacaoTerceiro: null,
});
/** Uma atividade no corpo da API: função única do formulário e do mapa mental, para nenhum caminho apagar executor, prazo ou ações. */
export const atividadeParaApi = (s: Atividade) => ({
  ...(s.id ? { id: s.id } : {}),
  titulo: s.titulo.trim(),
  concluida: s.concluida,
  executorId: s.executorId,
  supervisorIds: s.supervisorIds,
  prazoDias: s.prazoDias,
  prazoHora: s.prazoHora,
  horaForaTipo: s.horaForaTipo,
  ...interacaoParaApi(s),
  perfilTracos: s.perfilTracos,
  perfilCaracteristicas: s.perfilCaracteristicas,
  terceiroTipo: s.terceiroTipo,
  terceiroId: s.terceiroTipo ? s.terceiroId : "",
  acoes: s.acoes.map((a) => ({
    ...(a.id ? { id: a.id } : {}),
    acao: a.acao,
    quantidade: a.quantidade,
    grupo: a.grupo,
  })),
  subatividades: s.subatividades.map((x) => ({
    ...(x.id ? { id: x.id } : {}),
    titulo: x.titulo.trim(),
    concluida: x.concluida,
    executorId: x.executorId === s.executorId ? "" : x.executorId,
    prazoDias: x.prazoDias,
    prazoHora: x.prazoHora,
    horaForaTipo: x.horaForaTipo,
    ...interacaoParaApi(x),
  })),
});

/** O que o formulário do compromisso edita. */
export type Formulario = Pick<
  Item,
  | "listaId"
  | "titulo"
  | "notas"
  | "url"
  | "local"
  | "localizacao"
  | "data"
  | "hora"
  | "horaFim"
  | "alerta"
  | "prioridade"
  | "sinalizado"
  | "pessoas"
  | "colunaId"
  | "vinculoTela"
  | "vinculoTitulo"
  | "areaId"
  | "rotinaArea"
  | "rotinaCargoIds"
  | "horaForaTipo"
  | "interacaoFora"
  | "interacaoForaMinutos"
> & {
  repeticao: {
    tipo: string;
    intervalo: number;
    unidade: string;
    diasSemana: number[];
    fim: { tipo: string; data: string; vezes: number };
  } | null;
  etiquetas: string;
  subtarefas: Atividade[];
  avaliacaoTipo: string;
};
export const formularioNovo = (base: Partial<Formulario>): Formulario => ({
  listaId: "",
  titulo: "",
  notas: "",
  url: "",
  local: "",
  localizacao: null,
  data: "",
  hora: "",
  horaFim: "",
  alerta: null,
  prioridade: "normal",
  sinalizado: false,
  pessoas: [],
  colunaId: "",
  vinculoTela: "",
  vinculoTitulo: "",
  areaId: "",
  rotinaArea: false,
  rotinaCargoIds: [],
  horaForaTipo: "",
  interacaoFora: "",
  interacaoForaMinutos: null,
  repeticao: null,
  etiquetas: "",
  subtarefas: [],
  avaliacaoTipo: "",
  ...base,
});
export const formularioDe = (i: Item): Formulario =>
  formularioNovo({
    ...structuredClone(i),
    etiquetas: i.etiquetas.join(", "),
    subtarefas: structuredClone(i.subtarefas),
    avaliacaoTipo: i.avaliacao.tipo,
  });
function paraApi(f: Formulario) {
  const loc = f.localizacao && (Number.isFinite(f.localizacao.lat) || f.localizacao.aviso) ? f.localizacao : null;
  const rep = f.repeticao && f.repeticao.tipo !== "nunca" ? f.repeticao : null;
  return {
    grupoId: f.listaId,
    titulo: f.titulo.trim(),
    notas: f.notas.trim(),
    url: f.url.trim(),
    local: f.local.trim(),
    localizacao: loc
      ? {
          ...(loc.lat !== undefined ? { lat: +loc.lat.toFixed(6) } : {}),
          ...(loc.lng !== undefined ? { lng: +loc.lng.toFixed(6) } : {}),
          aviso: loc.aviso || "",
          raio: Number(loc.raio) || 200,
        }
      : null,
    data: f.data,
    hora: f.hora,
    horaFim: f.horaFim,
    repeticao: rep
      ? {
          tipo: rep.tipo,
          intervalo: rep.intervalo,
          unidade: rep.unidade,
          diasSemana: [...new Set(rep.diasSemana)].sort(),
          fim: rep.fim,
        }
      : null,
    alerta: f.alerta,
    prioridade: f.prioridade,
    sinalizado: f.sinalizado,
    etiquetas: R.normalizarEtiquetas(f.etiquetas),
    // Linha em branco não vira atividade.
    subtarefas: f.subtarefas.filter((s) => s.titulo.trim()).map(atividadeParaApi),
    pessoas: R.normalizarPessoas(f.pessoas),
    avaliacaoTipo: f.avaliacaoTipo,
    colunaId: f.colunaId,
    vinculoTela: f.vinculoTela,
    vinculoTitulo: f.vinculoTela ? f.vinculoTitulo.trim().slice(0, 120) : "",
    areaId: f.areaId,
    rotinaArea: f.rotinaArea,
    rotinaCargoIds: f.rotinaArea ? f.rotinaCargoIds : [],
    horaForaTipo: f.horaForaTipo,
    ...interacaoParaApi(f),
  };
}

/* ---------- O estado da Agenda aberta ---------- */

type Situacao = "carregando" | "servidor" | "nao-transferida" | "fora-expediente" | "sem-internet" | "erro";
/** Campos que mudam sem abrir o formulário (PATCH): vão só os que mudaram. */
export type Mudanca = Partial<
  Pick<Item, "titulo" | "prioridade" | "sinalizado" | "colunaId" | "data" | "hora" | "horaFim">
> & {
  grupoId?: string;
  antesDe?: string | null;
  subtarefas?: ReturnType<typeof atividadeParaApi>[];
};

export function useAgenda() {
  const [situacao, setSituacao] = useState<Situacao>("carregando");
  const [motivo, setMotivo] = useState("");
  /** Quando o que está na tela foi lido do servidor. */
  const [lidaEm, setLidaEm] = useState<Date | null>(null);
  const [resposta, setResposta] = useState<AgendaResposta | null>(null);
  const [pessoas, setPessoas] = useState<PessoaAgendaResposta[]>([]);
  // Uma leitura que começou antes de uma gravação não pode apagar o que a gravação trouxe.
  const gravacoes = useRef(0);

  const falhou = useCallback((e: unknown) => {
    setMotivo(mensagemDe(e));
    if (e instanceof ErroApi && e.codigo === "AGENDA_FORA_EXPEDIENTE") setSituacao("fora-expediente");
    else if (e instanceof ErroApi && e.status === 0) setSituacao("sem-internet");
    else setSituacao("erro");
  }, []);
  const carregar = useCallback(async () => {
    const antes = gravacoes.current;
    try {
      const r = await chamarApi<AgendaResposta>("/agenda");
      if (antes !== gravacoes.current) return;
      setResposta(r);
      setLidaEm(new Date());
      setSituacao(r.estado.noServidor ? "servidor" : "nao-transferida");
    } catch (e) {
      falhou(e);
    }
  }, [falhou]);
  useEffect(() => {
    void carregar();
    void chamarApi<{ pessoas: PessoaAgendaResposta[] }>("/agenda/pessoas")
      .then((r) => setPessoas(r.pessoas))
      .catch(() => undefined);
    const visivel = () => {
      if (document.visibilityState === "visible") void carregar();
    };
    const t = window.setInterval(visivel, INTERVALO);
    document.addEventListener("visibilitychange", visivel);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", visivel);
    };
  }, [carregar]);

  const itens = useMemo(() => (resposta?.compromissos ?? []).filter((c) => c.acesso.ver).map(comoItem), [resposta]);
  const listas = resposta?.grupos ?? [];
  const colunas = resposta?.colunas ?? [];
  const usuarioId = resposta?.usuarioId ?? "";
  const item = (id: string) => itens.find((i) => i.id === id);
  const lista = (id: string) => listas.find((l) => l.id === id);
  const nomePessoa = (id: string) => (id ? (pessoas.find((p) => p.id === id)?.nome ?? "Pessoa não encontrada") : "");

  /** Grava e lê de novo. Devolve { erro } com a mensagem do servidor, ou o que a gravação devolveu. */
  async function gravar<T>(
    caminho: string,
    metodo: "POST" | "PUT" | "PATCH" | "DELETE",
    corpo?: unknown,
  ): Promise<{ erro: string } | { erro?: undefined; dados: T }> {
    gravacoes.current++;
    try {
      const dados = await chamarApi<T>(caminho, { metodo, ...(corpo === undefined ? {} : { corpo }) });
      gravacoes.current++;
      await carregar();
      return { dados };
    } catch (e) {
      gravacoes.current++;
      // Outra pessoa mudou antes (ou o compromisso sumiu): a tela fica com o que vale agora.
      if (e instanceof ErroApi && e.status !== 0) void carregar();
      if (e instanceof ErroApi && (e.status === 0 || e.codigo === "AGENDA_FORA_EXPEDIENTE")) falhou(e);
      return { erro: mensagemDe(e) };
    }
  }

  async function salvar(atual: Item | null, f: Formulario): Promise<Resultado> {
    const corpo = paraApi(f);
    const msg = R.validar({ ...corpo, criadoPor: atual?.criadoPor ?? usuarioId });
    if (msg) return { erro: msg };
    if (!lista(corpo.grupoId)) return { erro: "Escolha a lista do compromisso." };
    if (corpo.rotinaArea && !corpo.areaId)
      return { erro: "A rotina da área precisa de uma área: escolha a área do compromisso." };
    const id = atual ? atual.id : novoId("ag");
    const r = atual
      ? await gravar(caminhoItem(id), "PUT", { versao: atual.versao, ...corpo })
      : await gravar("/agenda/compromissos", "POST", { id, ...corpo });
    return r.erro !== undefined ? { erro: r.erro } : { id };
  }
  /** Concluir ou reabrir pelo ESTADO desejado: o segundo toque pede o mesmo estado e não desfaz o primeiro. */
  async function concluir(i: Item, desejado: boolean, ocorrencia?: string): Promise<Resultado> {
    const data = ocorrencia || i.data;
    const r = await gravar<{ resultado: string; compromisso: CompromissoResposta }>(
      caminhoItem(i.id) + "/conclusao",
      "POST",
      desejado ? { concluida: true, ...(R.temRepeticao(i) && data ? { ocorrencia: data } : {}) } : { concluida: false },
    );
    if (r.erro !== undefined) return { erro: r.erro };
    const { resultado, compromisso } = r.dados;
    return {
      texto:
        resultado === "repetiu"
          ? "Feito. O próximo fica para " + E.quando(comoItem(compromisso), new Date()) + "."
          : resultado === "concluiu"
            ? "Compromisso concluído."
            : resultado === "reabriu"
              ? "Compromisso reaberto."
              : "",
    };
  }
  async function mudar(i: Item, m: Mudanca): Promise<Resultado> {
    const r = await gravar(caminhoItem(i.id), "PATCH", { versao: i.versao, ...m });
    return r.erro !== undefined ? { erro: r.erro } : {};
  }
  /** Kanban e mapa: para "Concluído", conclui; tirar de lá reabre. */
  async function moverColuna(i: Item, colunaId: string): Promise<Resultado> {
    if (colunaId === CONCLUIDO) return i.concluida ? {} : concluir(i, true);
    if (i.concluida && i.colunaId === colunaId) return concluir(i, false);
    return mudar(i, { colunaId });
  }
  /** Leva para outro dia (e hora, na grade de horas), mantendo a duração. */
  async function moverPara(i: Item, data: string, hora?: string): Promise<Resultado> {
    if (i.concluida) return { erro: "Compromisso concluído não muda de dia." };
    if (!R.dataValida(data) || (hora && !R.horaValida(hora))) return { erro: "Data ou hora inválida." };
    if (hora === undefined) return mudar(i, { data });
    const dur = i.hora && i.horaFim ? E.minutos(i.horaFim) - E.minutos(i.hora) : 0;
    const fim = hora && dur ? E.paraHora(Math.min(1439, E.minutos(hora) + dur)) : "";
    return mudar(i, { data, hora, horaFim: fim > hora ? fim : "" });
  }
  async function marcarAtividade(
    i: Item,
    sId: string,
    desejado: boolean,
    prova?: string,
    saId?: string,
  ): Promise<Resultado> {
    const r = await gravar(
      caminhoItem(i.id) +
        "/subtarefas/" +
        encodeURIComponent(sId) +
        (saId ? "/subatividades/" + encodeURIComponent(saId) : ""),
      "PUT",
      { concluida: desejado, ...(prova ? { provaArquivoId: prova } : {}) },
    );
    return r.erro !== undefined ? { erro: r.erro } : {};
  }
  const simples = async (p: ReturnType<typeof gravar>): Promise<Resultado> => {
    const r = await p;
    return r.erro !== undefined ? { erro: r.erro } : {};
  };

  return {
    situacao,
    motivo,
    lidaEm,
    carregar,
    itens,
    listas,
    colunas,
    relacoes: resposta?.relacoes ?? [],
    pessoas,
    usuarioId,
    podeMarcarRotina: resposta?.podeMarcarRotina ?? false,
    somenteLeitura: situacao !== "servidor",
    item,
    lista,
    nomePessoa,
    gravar,
    salvar,
    concluir,
    mudar,
    moverColuna,
    moverPara,
    marcarAtividade,
    excluir: (i: Item) => simples(gravar(caminhoItem(i.id) + "?versao=" + i.versao, "DELETE")),
    adiar: (i: Item, minutos: number) =>
      simples(
        gravar(caminhoItem(i.id) + "/adiamento", "PUT", { ate: new Date(Date.now() + minutos * 60000).toISOString() }),
      ),
    limparConcluidos: async (listaId: string): Promise<Resultado> => {
      const r = await gravar<{ excluidos: number }>(
        "/agenda/limpar-concluidos",
        "POST",
        listaId ? { grupoId: listaId } : {},
      );
      return r.erro !== undefined ? { erro: r.erro } : { texto: r.dados.excluidos + " concluído(s) apagado(s)." };
    },
    avaliar: (i: Item, corpo: { avaliadoId?: string; atividadeId?: string; valor: number; comentario: string }) =>
      simples(gravar(caminhoItem(i.id) + "/avaliacoes", "POST", corpo)),
    avaliarTerceiro: (i: Item, corpo: { atividadeId: string; valor: number; comentario: string }) =>
      simples(gravar(caminhoItem(i.id) + "/avaliacoes-terceiro", "POST", corpo)),
    /** Quem conclui a atividade: o executor dela ou quem conclui o compromisso. */
    podeConcluirAtividade: (i: Item, s: { executorId: string }) =>
      i.acesso.concluir || (s.executorId || i.criadoPor) === usuarioId,
    /** Sem tela ligada, concluir a atividade pede a prova (foto ou arquivo). */
    precisaProva: (i: Item) => !i.vinculoTela,
  };
}
export type AgendaAberta = ReturnType<typeof useAgenda>;

export const ContextoAgenda = createContext<AgendaAberta | null>(null);
export function useAgendaAberta(): AgendaAberta {
  const a = useContext(ContextoAgenda);
  if (!a) throw new Error("A Agenda não está aberta.");
  return a;
}
