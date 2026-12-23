import type {
  AgendaResposta,
  CompromissoResposta,
  GrupoAgendaResposta,
  MinhaConfigResposta,
} from "@cicluz/shared/agenda/contratos.ts";
import { temRepeticao } from "@cicluz/shared/agenda/regras.ts";
import { perfil, publicar, site, type ErroDaApi, type Pedido, type PessoaDaAgenda } from "./site.ts";

// Agenda — a ÚNICA porta do site para a API da Agenda (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 5; era dist/agenda/dados.js). O servidor
// guarda cada compromisso e confere a permissão; aqui chega só o que a pessoa vê, com `acesso` pronto. Gravar é sempre pelo servidor.
// - Atualiza ao abrir, ao voltar para a aba e a cada 30 s, perguntando "mudou algo?" (If-None-Match → 304).
// - Sem internet: mostra a última cópia (cicluz-agenda-cache-v1, só neste aparelho, com o usuário dentro; apagada no "Sair") e não grava.
// - Antes da transferência (situacao 'nao-transferida'): nada para mostrar; o administrador leva a Agenda.
// - Documento antigo (cicluz-agenda-v1): não é lido nem gravado aqui. A cópia que o aparelho ainda tiver vai UMA vez para o servidor
//   (guardada para conferência) e fica marcada em cicluz-agenda-transferida-v1. Nada é apagado.
// A Agenda em si é React (/novo/agenda): aqui fica só o que os avisos e as outras telas do site usam.

type Acesso = CompromissoResposta["acesso"];
export type Item = Omit<CompromissoResposta, "grupoId" | "gestorId"> & { listaId: string; criadoPor: string };
type Dados = {
  listas: GrupoAgendaResposta[];
  colunas: AgendaResposta["colunas"];
  itens: Item[];
  relacoes: AgendaResposta["relacoes"];
};
type Situacao = "carregando" | "cache" | "servidor" | "sem-internet" | "nao-transferida" | "fora-expediente" | "erro";
type Copia = { usuarioId: string; salvoEm?: string; resposta: AgendaResposta; pessoas?: PessoaDaAgenda[] };
export type Resultado<T> = { erro: string; dados?: undefined } | { erro?: undefined; dados: T };

const CHAVE_CACHE = "cicluz-agenda-cache-v1";
const CHAVE_ANTIGA = "cicluz-agenda-v1";
const MARCA_TRANSFERIDA = "cicluz-agenda-transferida-v1";
const INTERVALO = 30000;
const COR_PADRAO = "#7c3aed";
const NADA: Acesso = {
  ver: false,
  editar: false,
  concluir: false,
  excluir: false,
  gestor: false,
  responsavel: false,
};
const SEM_INTERNET = "Sem internet: a Agenda mostra a última cópia. Para criar ou alterar, conecte.";
const NAO_TRANSFERIDA = "A Agenda está sendo levada para o servidor. Volte em alguns minutos.";
const SEM_SERVIDOR = "Não foi possível falar com o servidor.";

const novoId = (prefixo: string) =>
  prefixo +
  "-" +
  (typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2));
const conectado = () => {
  const p = perfil();
  return Boolean(p?.usuarioId && p.usuarioId !== "local" && site().CicluzSync?.api);
};
const chamar = <T>(caminho: string, opcoes?: Pedido): Promise<T> => site().CicluzSync!.api!<T>(caminho, opcoes);

const vazio = (): Dados => ({ listas: [], colunas: [], itens: [], relacoes: [] });
let dados = vazio();
let situacao: Situacao = "carregando";
/** Fora do expediente com a Agenda bloqueada (Configurações da Agenda): a mensagem do servidor. */
let motivoBloqueio = "";
let usuarioId = "";
let etag = "";
let pessoasLista: PessoaDaAgenda[] = [];
let ultimaResposta: AgendaResposta | null = null;
/** Quando o que está na tela foi lido do servidor (data ISO); '' = nada lido. */
let copiadaEm = "";
/** Pedidos ao servidor em andamento (leitura ou gravação). */
let emAndamento = 0;
/** Sobe a cada gravação que termina: leitura que começou antes dela é descartada (não volta a versão velha). */
let gravacoes = 0;

const avisar = (externo: boolean) =>
  document.dispatchEvent(new CustomEvent("cicluz-agenda-mudou", { detail: { externo } }));

/* ---------- Estado em memória ---------- */

/** O compromisso como as regras esperam. A cópia guardada por uma versão antiga pode não ter os campos novos: por isso os padrões. */
function deApi({ grupoId, gestorId, ...c }: CompromissoResposta): Item {
  return {
    ...c,
    listaId: grupoId,
    criadoPor: gestorId,
    subtarefas: c.subtarefas || [],
    pessoas: c.pessoas || [],
    etiquetas: c.etiquetas || [],
    vinculoTela: c.vinculoTela || "",
    acesso: c.acesso || NADA,
  };
}
// Cor só #rrggbb entra no desenho (G2); qualquer outra vira a primeira cor.
const listaDeApi = (g: GrupoAgendaResposta): GrupoAgendaResposta => ({
  ...g,
  cor: /^#[0-9a-fA-F]{6}$/.test(String(g.cor || "")) ? g.cor : COR_PADRAO,
});

function aplicarResposta(r: AgendaResposta) {
  ultimaResposta = r;
  usuarioId = r.usuarioId || "";
  dados = r.estado?.noServidor
    ? {
        listas: (r.grupos || []).map(listaDeApi),
        colunas: r.colunas || [],
        itens: (r.compromissos || []).map(deApi),
        relacoes: r.relacoes || [],
      }
    : vazio();
}
function porNaLista<T extends { id: string }>(lista: T[], novo: T) {
  const n = lista.findIndex((x) => x.id === novo.id);
  if (n >= 0) lista[n] = novo;
  else lista.push(novo);
}
const guardarItem = (c: CompromissoResposta) => porNaLista(dados.itens, deApi(c));

/** Gravou: a próxima pergunta "mudou algo?" já traz a versão nova inteira. */
const gravou = () => {
  etag = "";
  avisar(false);
};

/* ---------- Cópia sem internet ---------- */

/** Lê a cópia deste aparelho para a memória. Cópia de outra conta (iPad compartilhado) é ignorada. */
function lerCopia(): boolean {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CACHE) || "null") as Copia | null;
    const p = perfil();
    if (!c || !p || c.usuarioId !== p.usuarioId || !c.resposta) return false;
    aplicarResposta(c.resposta);
    pessoasLista = c.pessoas || [];
    copiadaEm = c.salvoEm || "";
    return true;
  } catch {
    return false;
  }
}
function gravarCopia() {
  const p = perfil();
  if (!p || !ultimaResposta) return;
  const copia: Copia = {
    usuarioId: p.usuarioId,
    salvoEm: copiadaEm,
    resposta: ultimaResposta,
    pessoas: pessoasLista,
  };
  try {
    localStorage.setItem(CHAVE_CACHE, JSON.stringify(copia));
  } catch {
    /* aparelho cheio: segue só na memória */
  }
}
function usarCopia(motivo: Situacao) {
  lerCopia();
  situacao = motivo;
  avisar(true);
}

/* ---------- Leitura ---------- */

let buscando: Promise<void> | null = null;
/** Pergunta ao servidor. Sem mudança (304) não custa nada. forcar: busca inteira (sem If-None-Match). */
function atualizar(forcar = false): Promise<void> {
  if (buscando) return buscando;
  emAndamento++;
  buscando = buscar(forcar).finally(() => {
    buscando = null;
    emAndamento--;
  });
  return buscando;
}

async function buscar(forcar: boolean): Promise<void> {
  if (!conectado()) return usarCopia("sem-internet");
  const marca = gravacoes;
  let resp: Response;
  try {
    // Leitura automática (a cada 30 s e depois de gravar): não conta como "mexeu" (P-46 item 4).
    resp = await fetch("/api/agenda", {
      credentials: "same-origin",
      headers: { "X-Cicluz-Automatico": "1", ...(etag && !forcar ? { "If-None-Match": etag } : {}) },
    });
  } catch {
    return usarCopia("sem-internet");
  }
  // Uma gravação terminou enquanto esta leitura andava: a resposta pode ser de antes dela. Busca de novo.
  if (marca !== gravacoes) {
    etag = "";
    setTimeout(() => void atualizar(true), 0);
    return;
  }
  if (resp.status === 304) {
    if (situacao !== "servidor") {
      situacao = "servidor";
      avisar(true);
    }
    return;
  }
  if (!resp.ok) {
    const corpo = resp.status === 403 ? await resp.json().catch(() => null) : null;
    if (corpo?.code === "AGENDA_FORA_EXPEDIENTE") return bloquear(corpo.title || corpo.detail);
    if (situacao === "carregando" || situacao === "cache") usarCopia("erro");
    return;
  }
  const r = ((await resp.json().catch(() => null)) as { data?: AgendaResposta } | null)?.data;
  if (!r?.estado) return usarCopia("erro");
  etag = resp.headers.get("ETag") || "";
  aplicarResposta(r);
  copiadaEm = new Date().toISOString();
  situacao = r.estado.noServidor ? "servidor" : "nao-transferida";
  if (r.estado.noServidor) {
    // Pessoa que o site ainda não conhece (conta criada depois de a página abrir): busca as contas de novo.
    const conhecidas = new Set(pessoasLista.map((x) => x.id));
    const faltaAlguem = (r.compromissos || []).some(
      (c) => (c.gestorId && !conhecidas.has(c.gestorId)) || (c.pessoas || []).some((x) => !conhecidas.has(x.id)),
    );
    if (!pessoasLista.length || faltaAlguem) await carregarPessoas();
    gravarCopia();
    enviarCopiaAntiga();
  }
  avisar(true);
}

/** Fora do expediente: nada fica à mostra (nem a cópia do aparelho) até o horário voltar. */
function bloquear(motivo?: string) {
  motivoBloqueio = motivo || "Fora do seu expediente.";
  dados = vazio();
  copiadaEm = "";
  try {
    localStorage.removeItem(CHAVE_CACHE);
  } catch {
    /* sem acesso ao armazenamento */
  }
  situacao = "fora-expediente";
  avisar(true);
}

async function carregarPessoas() {
  try {
    pessoasLista = (await chamar<{ pessoas?: PessoaDaAgenda[] }>("/agenda/pessoas")).pessoas || [];
  } catch {
    /* fica a lista anterior */
  }
  document.dispatchEvent(new Event("cicluz-pessoas-carregadas"));
}

/** A cópia antiga que ainda está neste aparelho vai uma vez para o servidor (guardada para conferência). */
let enviandoCopia = false;
function enviarCopiaAntiga() {
  if (enviandoCopia) return;
  let valor: string | null = null;
  try {
    if (localStorage.getItem(MARCA_TRANSFERIDA)) return;
    valor = localStorage.getItem(CHAVE_ANTIGA);
  } catch {
    return;
  }
  const marcar = () => {
    try {
      localStorage.setItem(MARCA_TRANSFERIDA, new Date().toISOString());
    } catch {
      /* tenta de novo na próxima vez */
    }
  };
  if (!valor) return marcar();
  enviandoCopia = true;
  chamar("/agenda/transferencia/aparelho", { metodo: "POST", corpo: { valor } })
    .then(marcar)
    .catch(() => {
      /* sem conexão: tenta na próxima abertura */
    })
    .finally(() => {
      enviandoCopia = false;
    });
}

/* ---------- Gravação ---------- */

const erro = (texto: string) => ({ erro: texto });
/** Chama a API. Conflito de versão: a tela fica com a versão atual. */
async function enviar<T>(caminho: string, metodo: string, corpo: unknown): Promise<Resultado<T>> {
  if (situacao === "nao-transferida") return erro(NAO_TRANSFERIDA);
  if (situacao === "fora-expediente") return erro(motivoBloqueio);
  if (situacao === "sem-internet" || situacao === "cache" || !conectado()) return erro(SEM_INTERNET);
  emAndamento++;
  try {
    return { dados: await chamar<T>(caminho, { metodo, corpo }) };
  } catch (x) {
    const e = x as ErroDaApi;
    if (e?.codigo === "AGENDA_VERSAO" && e.detalhes) {
      if (e.detalhes.compromisso) guardarItem(e.detalhes.compromisso as CompromissoResposta);
      avisar(false);
    }
    if (e?.status === 0) {
      situacao = "sem-internet";
      avisar(true);
    }
    if (e?.codigo === "AGENDA_FORA_EXPEDIENTE") bloquear(e.message);
    if (e?.codigo === "AGENDA_COMPROMISSO_NAO_ENCONTRADO") void atualizar(true);
    return erro(e?.message || "Não foi possível salvar. Tente de novo.");
  } finally {
    gravacoes++;
    emAndamento--;
  }
}
const caminhoItem = (id: string) => "/agenda/compromissos/" + encodeURIComponent(id);

/** Contas ativas da empresa (do servidor), com a pessoa que entrou. */
function pessoas(): PessoaDaAgenda[] {
  const p = perfil();
  return p?.usuarioId && !pessoasLista.some((x) => x.id === p.usuarioId)
    ? [{ id: p.usuarioId, nome: p.nome || "Eu" }, ...pessoasLista]
    : pessoasLista.slice();
}
const usuarioAtual = () => {
  const p = perfil()?.usuarioId;
  return usuarioId || (p && p !== "local" ? p : "");
};
const visiveis = () => dados.itens.filter((i) => i.acesso.ver);
export const lista = (id: string) => dados.listas.find((l) => l.id === id);
export const item = (id: string) => dados.itens.find((i) => i.id === id);

/**
 * Concluir ou reabrir pelo ESTADO desejado (o segundo toque pede o mesmo estado e não muda nada; M2/M4). Se repete, o servidor deixa uma
 * cópia concluída e passa o compromisso para a próxima data. ocorrencia: a data que se está concluindo (o cartão de alerta manda a dele).
 */
async function concluir(id: string, desejado: boolean, ocorrencia?: string) {
  const i = item(id);
  if (!i) return erro("Compromisso não encontrado.");
  if (!i.acesso.concluir) return erro("Você não tem permissão para concluir este compromisso.");
  const data = ocorrencia || i.data;
  const corpo = desejado
    ? { concluida: true, ...(temRepeticao(i) && data ? { ocorrencia: data } : {}) }
    : { concluida: false };
  const r = await enviar<{ resultado: string; compromisso: CompromissoResposta; copia?: CompromissoResposta }>(
    caminhoItem(id) + "/conclusao",
    "POST",
    corpo,
  );
  if (r.erro !== undefined) return erro(r.erro);
  guardarItem(r.dados.compromisso);
  if (r.dados.copia) guardarItem(r.dados.copia);
  gravou();
  return { resultado: r.dados.resultado, erro: "" };
}

/** Soneca do alerta: só para quem adiou. */
export async function adiar(id: string, minutosDepois: number) {
  if (!item(id)) return erro("Compromisso não encontrado.");
  const ate = new Date(Date.now() + minutosDepois * 60000).toISOString();
  const r = await enviar<CompromissoResposta>(caminhoItem(id) + "/adiamento", "PUT", { ate });
  if (r.erro !== undefined) return erro(r.erro);
  guardarItem(r.dados);
  gravou();
  return erro("");
}

/* ---------- Configuração da pessoa e tarefa de tela (P-46) ---------- */

async function api<T>(caminho: string, opcoes?: Pedido): Promise<Resultado<T>> {
  if (!conectado()) return erro(SEM_INTERNET);
  try {
    return { dados: await chamar<T>(caminho, opcoes) };
  } catch (x) {
    const e = x as ErroDaApi;
    if (e?.codigo === "AGENDA_FORA_EXPEDIENTE") bloquear(e.message);
    return erro(e?.message || SEM_SERVIDOR);
  }
}
export const minhaConfig = () => api<MinhaConfigResposta>("/agenda/configuracoes/minha");
/** Conta ligada ao colaborador e expediente dos Horários/Escalas (0009, P-46 item 5). */
export const contasEColaboradores = () =>
  api<{ contas: { colaboradorId: string | null }[] }>("/agenda/expedientes/contas");
export const enviarExpedientes = (corpo: unknown) => api<unknown>("/agenda/expedientes", { metodo: "PUT", corpo });
export type TarefaContada = {
  id: string;
  atividadeId: string;
  acaoId: string;
  feitas: number;
  concluiu: boolean;
};
/** Ações programadas por tela (0012, P-53). */
export const contarAcao = (acao: string, tela: string) =>
  api<{ tarefas: TarefaContada[] }>("/agenda/acoes-de-tela", {
    metodo: "POST",
    corpo: { acao, quantidade: 1, tela },
  });
export const telasIcone = () => api<{ telas?: Record<string, boolean> }>("/agenda/telas-icone");

// Fila das tarefas que as telas pedem (30/11/2026; pendência da P-46: "tarefa automática sem nova tentativa"). Sem internet ou com o servidor
// fora, o pedido fica guardado NESTE aparelho e vai sozinho quando a conexão volta — em ordem, e só pela mesma conta que fez (o iPad pode ser
// de várias pessoas). O servidor não duplica: uma tarefa por referência. Erro de regra (4xx) não fica na fila. Chave só local (não está na
// lista do cicluz-sessao); o que passa de 7 dias é descartado.
const CHAVE_FILA = "cicluz-agenda-fila-telas-v1";
const FILA_DIAS = 7;
type NaFila = { usuarioId: string; caminho: string; corpo: unknown; em: string };
const lerFila = (): NaFila[] => {
  try {
    const f = JSON.parse(localStorage.getItem(CHAVE_FILA) || "[]");
    return Array.isArray(f) ? f : [];
  } catch {
    return [];
  }
};
const gravarFila = (f: NaFila[]) => {
  try {
    if (f.length) localStorage.setItem(CHAVE_FILA, JSON.stringify(f));
    else localStorage.removeItem(CHAVE_FILA);
  } catch {
    /* sem espaço: o pedido se perde, como antes */
  }
};
/** Falha que vale tentar de novo: sem conexão, sessão caída ou servidor fora (5xx). */
const passageira = (e: ErroDaApi) => !e?.status || e.status === 401 || e.status >= 500;
async function pedirTela<T>(caminho: string, corpo: unknown): Promise<Resultado<T>> {
  const u = usuarioAtual();
  const guardar = () => {
    if (u) gravarFila([...lerFila(), { usuarioId: u, caminho, corpo, em: new Date().toISOString() }]);
  };
  if (!conectado()) {
    guardar();
    return erro(SEM_INTERNET);
  }
  try {
    return { dados: await chamar<T>(caminho, { metodo: "POST", corpo }) };
  } catch (x) {
    const e = x as ErroDaApi;
    if (passageira(e)) guardar();
    return erro(e?.message || SEM_SERVIDOR);
  }
}
let esvaziando = false;
/** Manda o que ficou na fila desta conta, em ordem; para no primeiro que ainda falhar por conexão. */
async function esvaziarFila() {
  const u = usuarioAtual();
  if (esvaziando || !u || !conectado()) return;
  const limite = Date.now() - FILA_DIAS * 86400000;
  let fila = lerFila().filter((x) => x && x.caminho && Date.parse(x.em) >= limite);
  if (!fila.some((x) => x.usuarioId === u)) return gravarFila(fila);
  esvaziando = true;
  try {
    for (const pedido of fila.filter((x) => x.usuarioId === u)) {
      try {
        await chamar(pedido.caminho, { metodo: "POST", corpo: pedido.corpo });
      } catch (e) {
        if (passageira(e as ErroDaApi)) break;
      }
      fila = fila.filter((x) => x !== pedido);
      gravarFila(fila);
    }
  } finally {
    esvaziando = false;
  }
}

/** Tarefa que uma tela pede (ex.: integração do colaborador novo). Uma por referência. */
export async function tarefaDeTela(corpo: Record<string, unknown>) {
  const r = await pedirTela<{ id: string; compromisso?: CompromissoResposta }>("/agenda/tarefas-de-tela", {
    id: novoId("ag"),
    ...corpo,
  });
  // O compromisso só volta para quem participa dele (quem só disparou a tela recebe o id).
  if (r.dados?.compromisso && situacao === "servidor") {
    guardarItem(r.dados.compromisso);
    gravou();
  }
}

/** O que as outras telas do site leem em window.CicluzAgendaDados. */
export const A = {
  get dados() {
    return dados;
  },
  get situacao() {
    return situacao;
  },
  get motivoBloqueio() {
    return motivoBloqueio;
  },
  /** Quando a cópia foi lida do servidor (data ISO). */
  get copiadaEm() {
    return copiadaEm;
  },
  /** Pedidos ao servidor em andamento (os testes esperam chegar a zero). */
  get emAndamento() {
    return emAndamento;
  },
  atualizar,
  pessoas,
  usuarioAtual,
  visiveis,
  concluir,
  esvaziarFila,
  conectado,
};

/** Ao abrir, ao voltar para a aba e a cada 30 s. */
export function ligarDados() {
  publicar("CicluzAgendaDados", A);
  window.addEventListener("online", () => void esvaziarFila());
  document.addEventListener("cicluz-agenda-mudou", () => {
    if (situacao === "servidor") void esvaziarFila();
  });
  if (lerCopia()) situacao = "cache";
  if (!site().CicluzSessao) return;
  // As contas da empresa servem também ao Compras e à Produção (responsável): carregam ao abrir.
  if (conectado()) void carregarPessoas();
  void atualizar();
  const seVisivel = () => {
    if (document.visibilityState === "visible") void atualizar();
  };
  setInterval(seVisivel, INTERVALO);
  document.addEventListener("visibilitychange", seVisivel);
}
