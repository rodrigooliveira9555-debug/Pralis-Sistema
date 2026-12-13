import type { ClienteResposta, ClientesLista, EstadoTransferenciaClientes } from "@cicluz/shared/clientes.ts";
// O mesmo LOTE_TRANSFERENCIA_CLIENTES do shared (servidor.test.ts confere); importar o valor traria o Zod inteiro para o pacote do site.
export const LOTE_TRANSFERENCIA_CLIENTES = 100;

/*
 * VND - Clientes no servidor (P-71; docs/CLIENTES_NO_SERVIDOR_PLANO.md, passo 2): a ÚNICA porta do site para /api/clientes.
 * - Com login, os clientes moram no servidor: a tela VND - Clientes (index.tsx, ao lado) e os contratos leem e gravam por aqui.
 *   Nada de cliente fica guardado no aparelho (dado pessoal: LGPD); sem internet, a tela avisa e não grava.
 * - Os dados pessoais (CPF, WhatsApp, e-mail, razão social, pessoais, responsável) só vêm para quem o administrador liberou
 *   (clientes_dados_pessoais, Rodrigo 13/12/2026): a regra está no servidor; aqui só se lê o que ele mandou.
 * - Cópia do aparelho (uma vez por empresa): o primeiro ADMINISTRADOR que abrir a tela leva os clientes do documento
 *   cicluz-compras-v1 para o servidor, em lotes, sem apagar nada do documento. A limpeza do documento é outro passo, que espera
 *   o Rodrigo liberar.
 * - Sem login (revisão local, local.html), a tela continua no documento, como sempre.
 */

type Perfil = { usuarioId: string; papel: string; permissoes: string[] };
type JanelaComSessao = Window & { CicluzSessao?: { perfil?: Perfil } };

const perfil = (): Perfil | null => (window as JanelaComSessao).CicluzSessao?.perfil ?? null;

/** Há login de verdade (não a revisão local): os clientes moram no servidor. */
export const conectado = () => {
  const p = perfil();
  return Boolean(p && p.usuarioId && p.usuarioId !== "local");
};
export const ehAdministrador = () => perfil()?.papel === "administrador";

export type ErroClientes = { status: number; codigo: string; mensagem: string };
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const MENSAGEM: Record<string, string> = {
  CLIENTE_VERSAO: "Outra pessoa alterou este cliente agora. Feche e abra de novo antes de gravar.",
};

async function pedir<T>(metodo: "GET" | "POST" | "PUT", caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api/clientes" + caminho, {
      method: metodo,
      credentials: "same-origin",
      ...(corpo === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }),
    });
  } catch {
    throw { status: 0, codigo: "", mensagem: SEM_CONEXAO } satisfies ErroClientes;
  }
  let j: { data?: T; code?: string; title?: string } | null = null;
  try {
    const texto = await r.text();
    j = texto ? JSON.parse(texto) : null;
  } catch {
    j = null;
  }
  if (!r.ok) {
    const codigo = j?.code || "";
    throw {
      status: r.status,
      codigo,
      mensagem: MENSAGEM[codigo] || j?.title || "O servidor não respondeu como esperado. Nada foi gravado.",
    } satisfies ErroClientes;
  }
  return j?.data as T;
}

export const listar = () => pedir<ClientesLista>("GET", "");
export const obter = (id: string) => pedir<ClienteResposta>("GET", "/item/" + encodeURIComponent(id));
export const criar = (cliente: object) => pedir<ClienteResposta>("POST", "", cliente);
export const editar = (id: string, versao: number, cliente: object) =>
  pedir<ClienteResposta>("PUT", "/item/" + encodeURIComponent(id), { versao, cliente });
/** Pasta VND - Contratos Clientes: os clientes com contrato gerado (dados pessoais ocultos para quem não foi liberado). */
export const contratos = () => pedir<ClienteResposta[]>("GET", "/contratos");
/** Dados da Empresa: em quantos contratos de cliente a empresa (id do documento) é a contratada. */
export const contratosDaEmpresa = (empresaDocId: string) =>
  pedir<{ contratos: number }>("GET", "/empresa-em-contrato/" + encodeURIComponent(empresaDocId));
export const estadoDaCopia = () => pedir<EstadoTransferenciaClientes>("GET", "/transferencia");

/**
 * Leva os clientes do aparelho para o servidor, em lotes (só administrador; o servidor confere e guarda o original cifrado).
 * Pode rodar de novo à vontade: o servidor não duplica. Devolve o estado depois do último lote.
 */
export async function copiarDoAparelho(
  clientes: readonly unknown[],
  aoAndar?: (feitos: number, total: number) => void,
): Promise<EstadoTransferenciaClientes> {
  let estado: EstadoTransferenciaClientes | null = null;
  const total = clientes.length;
  // Esperados = ids diferentes (id repetido no documento conta uma vez; registro sem id fica de quarentena no servidor e segura a
  // conclusão até alguém conferir).
  const esperados = new Set(
    clientes.map((c) => (c as { id?: unknown } | null)?.id).filter((id) => typeof id === "string" && id),
  ).size;
  if (!total) return pedir<EstadoTransferenciaClientes>("POST", "/transferencia", { esperados: 0, clientes: [] });
  for (let i = 0; i < total; i += LOTE_TRANSFERENCIA_CLIENTES) {
    estado = await pedir<EstadoTransferenciaClientes>("POST", "/transferencia", {
      esperados,
      clientes: clientes.slice(i, i + LOTE_TRANSFERENCIA_CLIENTES),
    });
    aoAndar?.(Math.min(i + LOTE_TRANSFERENCIA_CLIENTES, total), total);
  }
  return estado!;
}

export type PonteClientes = {
  conectado: typeof conectado;
  ehAdministrador: typeof ehAdministrador;
  listar: typeof listar;
  obter: typeof obter;
  criar: typeof criar;
  editar: typeof editar;
  contratos: typeof contratos;
  contratosDaEmpresa: typeof contratosDaEmpresa;
  estadoDaCopia: typeof estadoDaCopia;
  copiarDoAparelho: typeof copiarDoAparelho;
};

/** window.CicluzClientesServidor: lida por dist/compras/contratos.js e dist/acessos/empresa.js (a tela de clientes importa daqui direto). */
export function montarClientesServidor() {
  const ponte: PonteClientes = {
    conectado,
    ehAdministrador,
    listar,
    obter,
    criar,
    editar,
    contratos,
    contratosDaEmpresa,
    estadoDaCopia,
    copiarDoAparelho,
  };
  (window as Window & { CicluzClientesServidor?: PonteClientes }).CicluzClientesServidor = ponte;
}
