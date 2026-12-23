// Núcleo da ligação do site com o servidor: usado pela tela de entrada (entrada/) e pelo porteiro das telas (porteiro.ts). Só guarda o que
// os dois precisam: chamadas à API, as marcas de sincronização no aparelho e o envio de lote. A lista de chaves de negócio NÃO mora aqui: vem
// do servidor em GET /api/sessao (fonte única em servidor/shared/src/documentos.ts). Era dist/cicluz-sync.js.

/**
 * Marcas da sincronização. Não são dado de negócio e nunca vão para o servidor.
 * - dono: de quem são os dados de negócio guardados neste aparelho;
 * - pendentes: chaves editadas ainda não enviadas (só o nome e a versão base; o valor é lido na hora de enviar, para não dobrar o uso do
 *   localStorage);
 * - aba: estado desta aba (perfil, chaves e versões base). Fica no sessionStorage: cada aba tem a sua versão base, e uma aba velha não grava
 *   por cima do que a nova trouxe.
 */
export const META = {
  dono: "cicluz-sync-dono",
  pendentes: "cicluz-sync-pendentes",
  aba: "cicluz-sync-aba",
};

export type Perfil = {
  usuarioId: string;
  nome: string;
  papel?: string;
  empresa: { id: string; nome: string; dadosImportados?: boolean };
  posto?: { pdv?: unknown; turno?: unknown } | null;
};
export type Dono = { usuarioId: string; empresaId: string; nome: string };
export type Pendentes = {
  usuarioId?: string;
  empresaId?: string;
  itens: Record<string, { versaoBase: number; aba: string }>;
};
export type Aba = {
  id: string;
  perfil: Perfil;
  chaves: string[];
  versoes?: Record<string, number>;
};
export type Documento = { chave: string; valor: string; versao: number };
export type OpcoesDaApi = {
  metodo?: string;
  corpo?: unknown;
  /** Pedido que a tela faz sozinha (atualização a cada X s): não conta como "mexeu" para o tempo parado do servidor (P-46 item 4). */
  automatico?: boolean;
  keepalive?: boolean;
};

// Capturadas antes de o porteiro interceptar o setItem: a hidratação e as marcas usam estas, sem gerar envio de volta para o servidor.
export const setOriginal = Storage.prototype.setItem;
export const removeOriginal = Storage.prototype.removeItem;

export class ErroApi extends Error {
  status: number;
  codigo: string;
  detalhes: { chaves?: unknown } | null | undefined;
  constructor(status: number, codigo: string, mensagem: string, detalhes?: { chaves?: unknown } | null) {
    super(mensagem);
    this.name = "ErroApi";
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

type Resposta = {
  data?: unknown;
  code?: string;
  codigo?: string;
  title?: string;
  message?: string;
  details?: { chaves?: unknown } | null;
};

export async function api<T = unknown>(caminho: string, opcoes: OpcoesDaApi = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch("/api" + caminho, {
      method: opcoes.metodo || "GET",
      credentials: "same-origin",
      headers: {
        ...(opcoes.corpo ? { "content-type": "application/json" } : {}),
        ...(opcoes.automatico ? { "X-Cicluz-Automatico": "1" } : {}),
      },
      ...(opcoes.corpo ? { body: JSON.stringify(opcoes.corpo) } : {}),
      keepalive: Boolean(opcoes.keepalive),
    });
  } catch {
    throw new ErroApi(0, "NETWORK", "Sem conexão com o servidor.");
  }
  const texto = await resposta.text();
  let json: Resposta | null = null;
  try {
    json = texto ? (JSON.parse(texto) as Resposta) : null;
  } catch {
    json = null;
  }
  if (!resposta.ok)
    throw new ErroApi(
      resposta.status,
      json?.code || json?.codigo || "HTTP_" + resposta.status,
      json?.title || json?.message || "O servidor não respondeu como esperado.",
      json?.details,
    );
  if ((opcoes.metodo || "GET") !== "GET" && !opcoes.automatico && !PROPRIOS.test(caminho)) avisarSalvo();
  return (json && "data" in json ? json.data : json) as T;
}

// "Algo foi salvo": escrita da tela no servidor (fora as do próprio sistema: Agenda, sessão, login, envio dos documentos) ou edição de dado
// de negócio no aparelho (porteiro). A Agenda conta a ação geral "Salvar algo nesta tela" com isto (P-53).
const PROPRIOS = /^\/(agenda|sessao|auth|documentos)(\/|\?|$)/;
export function avisarSalvo() {
  try {
    document.dispatchEvent(new CustomEvent("cicluz-dado-salvo"));
  } catch {
    /* sem tela */
  }
}

export function ler<T>(armazenamento: Storage, chave: string): T | null {
  try {
    return JSON.parse(armazenamento.getItem(chave) || "null") as T | null;
  } catch {
    return null;
  }
}

export const gravar = (armazenamento: Storage, chave: string, valor: unknown) =>
  setOriginal.call(armazenamento, chave, JSON.stringify(valor));

export const remover = (armazenamento: Storage, chave: string) => removeOriginal.call(armazenamento, chave);

export function pendentes(): Pendentes | null {
  const p = ler<Pendentes>(localStorage, META.pendentes);
  return p && p.itens && typeof p.itens === "object" ? p : null;
}

export function salvarPendentes(p: Pendentes | null) {
  if (!p || !Object.keys(p.itens).length) remover(localStorage, META.pendentes);
  else gravar(localStorage, META.pendentes, p);
}

/** Envia as chaves num lote só, tudo ou nada, com o valor que está no aparelho agora. Devolve { chave: versão nova } (0 = removida). */
export async function enviarLote(basePorChave: Record<string, number>): Promise<Record<string, number>> {
  const itens = Object.keys(basePorChave).map((chave) => ({
    chave,
    valor: localStorage.getItem(chave),
    versaoBase: basePorChave[chave],
  }));
  const dados = await api<{ documentos: Documento[] }>("/documentos", {
    metodo: "PUT",
    corpo: { itens },
  });
  return Object.fromEntries(dados.documentos.map((doc) => [doc.chave, doc.versao]));
}

/** Caminho de volta depois de entrar: só da mesma origem. Resolve a URL de verdade (o navegador trata "\" como "/": "/\outro-site"). */
export function caminhoSeguro(valor: unknown): string {
  if (typeof valor !== "string" || !valor) return "index.html";
  try {
    const url = new URL(valor, location.origin);
    if (url.origin !== location.origin) return "index.html";
    return url.pathname + url.search + url.hash;
  } catch {
    return "index.html";
  }
}

export function irParaEntrada() {
  remover(sessionStorage, META.aba);
  const voltar = location.pathname.replace(/^\/+/, "/") + location.search + location.hash;
  location.replace("entrar.html?voltar=" + encodeURIComponent(voltar));
}

/** As telas (as antigas e as em React) chamam o servidor por window.CicluzSync. */
export function publicarSincronizacao() {
  Object.assign(window, {
    CicluzSync: {
      META,
      ErroApi,
      api,
      avisarSalvo,
      ler,
      gravar,
      remover,
      setOriginal,
      removeOriginal,
      pendentes,
      salvarPendentes,
      enviarLote,
      caminhoSeguro,
      irParaEntrada,
    },
  });
}
