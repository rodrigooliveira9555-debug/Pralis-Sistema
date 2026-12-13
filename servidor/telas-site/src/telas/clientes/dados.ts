import { conectado, copiarDoAparelho, ehAdministrador, estadoDaCopia, listar, type ErroClientes } from "./servidor.ts";
import { daLista, type Cliente } from "./regras.ts";
import { w } from "./site.ts";

/*
 * Onde os clientes moram (P-71, passo 2, 13/12/2026):
 * - com login, no servidor (/api/clientes, pela ponte servidor.ts). Nada de cliente fica guardado no aparelho (dado pessoal: LGPD): a lista
 *   vive só na memória desta tela, e sem internet a tela avisa em vez de mostrar uma lista vazia (alguém cadastraria de novo e duplicaria);
 * - sem login (revisão local), no documento cicluz-compras-v1 → clientes, como sempre.
 * Cópia do aparelho: o ADMINISTRADOR leva para o servidor os clientes do documento que o servidor ainda não tem (de novo, se um aparelho
 * cadastrou no documento depois), em lotes, sem apagar nada do documento. A limpeza do documento espera o Rodrigo liberar.
 */

type Estado = {
  lista: Cliente[] | null;
  erro: string;
  carregando: boolean;
  podeCadastrar: boolean;
  podeVer: boolean;
  soNoAparelho: number;
};
export const doServidor: Estado = {
  lista: null,
  erro: "",
  carregando: false,
  podeCadastrar: false,
  podeVer: false,
  soNoAparelho: 0,
};

/** Há login de verdade: os clientes moram no servidor. */
export const noServidor = () => conectado();
export const clientesDoAparelho = (): Cliente[] => {
  const d = w().CicluzComprasDados?.dados.clientes;
  return Array.isArray(d) ? (d as Cliente[]) : [];
};
/** Os clientes da lista: os do servidor (com login) ou os do documento. */
export const clientes = (): Cliente[] => (noServidor() ? doServidor.lista || [] : clientesDoAparelho());

/** Lê do servidor (com a cópia do aparelho, se for o administrador) e avisa quem desenha. Nunca deixa uma lista vazia no lugar do erro. */
export async function carregarDoServidor(depois: () => void) {
  if (!noServidor()) return;
  doServidor.carregando = true;
  doServidor.erro = "";
  try {
    let r = await listar();
    const noAparelho = clientesDoAparelho();
    const faltam = noAparelho.filter((c) => c && c.id && !r.clientes.some((x) => x.id === c.id));
    if (ehAdministrador() && noAparelho.length && (faltam.length || (await estadoDaCopia()).situacao !== "concluida")) {
      await copiarDoAparelho(noAparelho);
      r = await listar();
    }
    doServidor.soNoAparelho = noAparelho.filter((c) => c && c.id && !r.clientes.some((x) => x.id === c.id)).length;
    doServidor.lista = r.clientes.map(daLista);
    doServidor.podeCadastrar = r.podeCadastrar;
    doServidor.podeVer = r.podeVerDadosPessoais;
  } catch (e) {
    doServidor.lista = null;
    doServidor.erro = (e as ErroClientes | null)?.mensagem || "Não foi possível ler os clientes do servidor.";
  }
  doServidor.carregando = false;
  depois();
}
/** Ao abrir a tela e depois de gravar: a lista é lida de novo do servidor. */
export const esquecer = () => {
  doServidor.lista = null;
  doServidor.erro = "";
};
