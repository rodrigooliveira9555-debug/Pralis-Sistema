// Ler /api/producao/pedidos ao abrir qualquer página do site é o que faz NASCER no servidor os pedidos agendados e as tarefas deles na Agenda
// (P-97, entrega 6). Era efeito de dist/producao/pedidos-api.js; migração para TypeScript, 23/12/2026. As telas dos pedidos são as novas
// (/novo) e leem direto do servidor, então aqui nada mais é guardado.
// Aparelho que ficou sem internet com um lote por enviar (fila de cicluz-producao-pedidos-v1) manda o lote antes: nada se perde.
import { api, avisar, comTrava, conectado, lerGuardado, mensagemDoErro, statusDoErro } from "./site.ts";

const CHAVE = "cicluz-producao-pedidos-v1";
type Colecao = "agendas" | "ocorrencias" | "pedidos" | "ordens";
type Registro = { id: string; numero?: number };
export type Guardado = Partial<Record<Colecao, Registro[]>> & {
  versoes?: Record<string, number>;
  fila?: string[][];
};
type RespostaDoLote = Partial<Record<Colecao, { id: string; versao: number; numero?: number | null }[]>>;

const guardado = () => lerGuardado(CHAVE) as Guardado | null;
const temFila = (g: Guardado | null) => Boolean(g && Array.isArray(g.fila) && g.fila.length);

/** O lote com o estado mais recente de cada registro e a versão do servidor que o aparelho conhecia (null = novo). */
export function corpoDoLote(g: Guardado, chaves: string[]) {
  const corpo = {
    agendas: [] as { registro: Registro; versao: number | null }[],
    ocorrencias: [] as Registro[],
    pedidos: [] as { registro: Registro; versao: number | null }[],
    ordens: [] as { registro: Registro; versao: number | null }[],
  };
  for (const chave of chaves) {
    const i = chave.indexOf(":");
    const colecao = chave.slice(0, i) as Colecao;
    const registro = g[colecao]?.find((x) => x.id === chave.slice(i + 1));
    if (!registro) continue;
    const versao = g.versoes?.[chave] ?? null;
    if (colecao !== "ocorrencias") corpo[colecao].push({ registro, versao });
    else if (versao == null) corpo.ocorrencias.push(registro);
  }
  return corpo;
}
/** O servidor aceitou o primeiro lote: guarda as versões e os números que ele deu e tira o lote da fila. */
export function depoisDoLote(g: Guardado, corpo: ReturnType<typeof corpoDoLote>, r: RespostaDoLote): Guardado {
  const versoes = { ...g.versoes };
  for (const colecao of ["agendas", "pedidos", "ordens"] as const)
    for (const x of r[colecao] || []) {
      versoes[colecao + ":" + x.id] = x.versao;
      const registro = g[colecao]?.find((y) => y.id === x.id);
      if (registro && x.numero != null) registro.numero = x.numero; // outro aparelho já tinha o número
    }
  for (const o of corpo.ocorrencias) versoes["ocorrencias:" + o.id] = 1;
  return { ...g, versoes, fila: (g.fila || []).slice(1) };
}

export function ligarPedidosAgendados() {
  let enviando: Promise<void> | null = null;
  let avisouRede = false;
  const gravar = (g: Guardado) => localStorage.setItem(CHAVE, JSON.stringify(g));

  async function enviarTudo() {
    for (let g = guardado(); g && temFila(g) && conectado(); g = guardado()) {
      const corpo = corpoDoLote(g, g.fila![0]!);
      try {
        const r = await api<RespostaDoLote>("/producao/pedidos/lote", { metodo: "POST", corpo });
        gravar(depoisDoLote(g, corpo, r));
        avisouRede = false;
      } catch (e) {
        if (statusDoErro(e) === 0) {
          if (!avisouRede)
            avisar(
              "Sem conexão: a mudança nos pedidos de produção ficou guardada neste aparelho e vai para o servidor quando a conexão voltar.",
            );
          avisouRede = true;
          return;
        }
        gravar({ ...g, fila: [] });
        avisar(`Os pedidos de produção não salvaram no servidor: ${mensagemDoErro(e)} Vale o que está salvo lá.`);
        return;
      }
    }
  }
  function enviarFila(): Promise<void> {
    if (!enviando)
      enviando = comTrava("cicluz-producao-pedidos-fila", enviarTudo).finally(() => {
        enviando = null;
      });
    return enviando;
  }
  const tentar = () => {
    if (temFila(guardado()) && !enviando) enviarFila().catch((e) => console.warn("Pedidos de produção", e));
  };
  async function iniciar() {
    if (!conectado()) return;
    try {
      if (temFila(guardado())) await enviarFila();
      await api("/producao/pedidos");
    } catch (e) {
      console.warn("Pedidos de produção: servidor indisponível", e);
    }
  }
  window.addEventListener("online", tentar);
  setInterval(tentar, 30000);
  setTimeout(() => void iniciar(), 0);
}
