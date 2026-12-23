// Os bens do Patrimônio no servidor: a ÚNICA porta entre o armazém do aparelho (armazem.ts) e /api/patrimonio. Era
// dist/producao/patrimonio-api.js; migração para TypeScript, 23/12/2026, mesmo comportamento.
//  - Modo servidor: quando o documento cicluz-patrimonio-v1 tem a marca "bensNoServidor" (gravada ao concluir a transferência e levada a
//    todos os aparelhos pela sincronização).
//  - Leitura: o resumo da API, guardado em cicluz-patrimonio-resumo-v1 (não sincronizado), para ver os bens sem internet.
//  - Gravação: cada bem que mudou entra numa fila guardada e é enviado um por vez, com a versão do servidor. Se o servidor recusar, só aquele
//    bem volta ao que está lá.
//  - Transferência: o primeiro aparelho de ADMINISTRADOR conectado leva os bens do documento para a tabela (mesmo id). Só quando TODOS
//    chegaram a marca é gravada. O documento antigo continua guardado como estava.
import { bemDaApi, bemParaApi, type Bem, type BemDaApi } from "@cicluz/shared/patrimonio-dominio.ts";
import { api, avisar, comTrava, conectado, lerGuardado, mensagemDoErro, perfil, statusDoErro } from "./site.ts";

export type BemDoSite = Bem & { id: string; versaoServidor?: number };
export type DocumentoDoPatrimonio = {
  [chave: string]: unknown;
  bens: BemDoSite[];
  tipos: { id: string; nome: string }[];
};
type RegistroDaApi = BemDaApi & {
  versao: number;
  faltas?: unknown[];
  processoIds: string[];
  utensilioIds: string[];
};
type Resumo = {
  em: string | null;
  bens: BemDoSite[];
  tiposProcesso: unknown[];
  versoes: Record<string, number>;
  pendentes: string[];
};
type Faltando = { id: string; numero?: string | null; nome?: string };

const CHAVE_RESUMO = "cicluz-patrimonio-resumo-v1";
const MARCA = "bensNoServidor";
const LOTE = 200;
// O servidor aceita até 16 MB por pedido; as fotos das peças pesam.
const TETO_LOTE = 4 * 1024 * 1024;

function completar(salvo: unknown): Resumo {
  const c = salvo as Partial<Resumo> | null;
  const x = (c && Array.isArray(c.bens) ? c : { em: null, bens: [], tiposProcesso: [] }) as Resumo;
  if (!x.versoes || typeof x.versoes !== "object")
    x.versoes = Object.fromEntries(
      x.bens.filter((b) => b.versaoServidor != null).map((b) => [b.id, b.versaoServidor as number]),
    );
  if (!Array.isArray(x.pendentes)) x.pendentes = [];
  return x;
}
const deApi = (r: RegistroDaApi): BemDoSite =>
  ({
    ...bemDaApi(r),
    versaoServidor: r.versao,
    // RI05: o que falta ao equipamento para a Ficha do Produto poder escolhê-lo (calculado no servidor; não é gravado).
    pendenciasFicha: Array.isArray(r.faltas) ? r.faltas : [],
  }) as unknown as BemDoSite;
const igual = (a: Bem, b: Bem) => JSON.stringify(bemParaApi(a)) === JSON.stringify(bemParaApi(b));
const caminhoDoBem = (id: string) => "/patrimonio/bens/" + encodeURIComponent(id);

export function ligarBensDoServidor() {
  let cache = completar(lerGuardado(CHAVE_RESUMO));
  let aoMudar = () => {};
  let documento: () => DocumentoDoPatrimonio | null = () => null;
  let marcar: (quando: string) => void = () => {};
  let motivo = "";
  // Mudanças feitas nesta aba: o resumo que chega do servidor só substitui o cache se nada mudou enquanto ele vinha.
  let mudancas = 0;
  let enviando: Promise<void> | null = null;
  // Bem que mudou de novo enquanto o envio anterior dele estava a caminho: continua na fila depois da resposta.
  let emEnvio: string | null = null;
  const mudouNoEnvio = new Set<string>();
  let avisouRede = false;

  const ativo = (doc: DocumentoDoPatrimonio | null) => Boolean(doc && doc[MARCA]);
  const gravarCache = () => {
    try {
      localStorage.setItem(CHAVE_RESUMO, JSON.stringify(cache));
    } catch {
      /* segue em memória */
    }
  };

  /** Busca o resumo. Sem conexão, fica o guardado. Com mudança na fila, primeiro tenta enviá-la (o resumo não pode apagá-la). */
  async function atualizar(): Promise<void> {
    if (!conectado()) return;
    if (cache.pendentes.length) {
      await enviarFila();
      if (cache.pendentes.length) return;
    }
    const antes = mudancas;
    const r = await api<{ bens?: RegistroDaApi[]; tiposProcesso?: unknown[] }>("/patrimonio/resumo");
    if (mudancas !== antes || cache.pendentes.length || enviando) {
      cache.tiposProcesso = r.tiposProcesso || cache.tiposProcesso;
      gravarCache();
      void enviarFila();
      return;
    }
    const bens = (r.bens || []).map(deApi);
    cache = {
      em: new Date().toISOString(),
      bens,
      tiposProcesso: r.tiposProcesso || [],
      versoes: Object.fromEntries(bens.map((b) => [b.id, b.versaoServidor as number])),
      pendentes: [],
    };
    gravarCache();
    aoMudar();
  }

  /** Volta UM bem ao que está no servidor (depois que o servidor recusou a mudança dele). */
  async function voltarAoServidor(id: string) {
    let r: RegistroDaApi | null = null;
    try {
      r = await api<RegistroDaApi>(caminhoDoBem(id));
    } catch (e) {
      if (statusDoErro(e) !== 404) throw e;
    }
    cache.bens = cache.bens.filter((x) => x.id !== id);
    if (r) {
      cache.bens.push(deApi(r));
      cache.versoes[id] = r.versao;
    } else delete cache.versoes[id];
  }

  function enviarFila(): Promise<void> {
    if (!enviando)
      enviando = comTrava("cicluz-patrimonio-fila", enviarTudo).finally(() => {
        enviando = null;
      });
    return enviando;
  }
  /** Cada id que mudou vai uma vez, com o estado MAIS RECENTE do cache e a versão do servidor daquele momento. */
  async function enviarTudo() {
    const salvo = lerGuardado(CHAVE_RESUMO) as Partial<Resumo> | null;
    if (salvo && Array.isArray(salvo.bens)) cache = completar(salvo);
    while (cache.pendentes.length && conectado()) {
      const id = cache.pendentes[0]!;
      emEnvio = id;
      const b = cache.bens.find((x) => x.id === id);
      const versao = cache.versoes[id];
      try {
        let r: RegistroDaApi | null = null;
        if (b && versao == null) r = await api("/patrimonio/bens", { metodo: "POST", corpo: { id, ...bemParaApi(b) } });
        else if (b) r = await api(caminhoDoBem(id), { metodo: "PUT", corpo: { ...bemParaApi(b), versao } });
        else if (versao != null) {
          await api(caminhoDoBem(id) + "?versao=" + versao, { metodo: "DELETE" });
          delete cache.versoes[id];
        }
        const mudouDeNovo = mudouNoEnvio.has(id);
        if (r) {
          cache.versoes[id] = r.versao;
          const atual = cache.bens.find((x) => x.id === id);
          // A versão do servidor sempre; os vínculos conferidos pelo servidor só se a pessoa não os mudou durante o envio.
          if (atual) {
            atual.versaoServidor = r.versao;
            if (!mudouDeNovo) {
              atual["processoIds"] = r.processoIds;
              atual.utensiliosIds = r.utensilioIds;
            }
          }
        }
        emEnvio = null;
        if (mudouDeNovo) mudouNoEnvio.delete(id);
        else cache.pendentes = cache.pendentes.filter((x) => x !== id);
        gravarCache();
        avisouRede = false;
      } catch (e) {
        emEnvio = null;
        mudouNoEnvio.delete(id);
        if (statusDoErro(e) === 0) {
          if (!avisouRede)
            avisar(
              "Sem conexão: a mudança no Patrimônio ficou guardada neste aparelho e vai para o servidor quando a conexão voltar.",
            );
          avisouRede = true;
          return;
        }
        cache.pendentes = cache.pendentes.filter((x) => x !== id);
        try {
          await voltarAoServidor(id);
        } catch (e2) {
          if (statusDoErro(e2) === 0) {
            cache.pendentes.unshift(id);
            gravarCache();
            return;
          }
        }
        gravarCache();
        aoMudar();
        const nome = String((cache.bens.find((x) => x.id === id) || b)?.nome || "o bem");
        avisar(`O Patrimônio não salvou ${nome} no servidor: ${mensagemDoErro(e)} Ele voltou ao que está no servidor.`);
      }
    }
  }

  function lotes(bens: Record<string, unknown>[]) {
    const partes: Record<string, unknown>[][] = [];
    let atual: Record<string, unknown>[] = [];
    let tamanho = 0;
    for (const b of bens) {
      const t = JSON.stringify(b).length;
      if (atual.length && (atual.length >= LOTE || tamanho + t > TETO_LOTE)) {
        partes.push(atual);
        atual = [];
        tamanho = 0;
      }
      atual.push(b);
      tamanho += t;
    }
    if (atual.length || !partes.length) partes.push(atual);
    return partes;
  }
  /**
   * Leva os bens do documento para o servidor; devolve os que faltaram. O primeiro lote pede para RECOMEÇAR: o servidor apaga o que ficou de
   * uma tentativa que não concluiu, para entrar o documento como está agora.
   */
  async function transferir(bens: BemDoSite[]): Promise<Faltando[]> {
    const faltando: Faltando[] = [];
    for (const [i, lote] of lotes(bens.map((b) => ({ id: b.id, ...bemParaApi(b) }))).entries()) {
      const r = await api<{ faltando: Faltando[] }>("/patrimonio/transferencia", {
        metodo: "POST",
        corpo: { bens: lote, recomecar: i === 0 },
      });
      faltando.push(...r.faltando);
    }
    if (faltando.length) return faltando;
    // Conclusão: monta os vínculos com utensílios (todos os bens já estão lá).
    await api("/patrimonio/transferencia", { metodo: "POST", corpo: { bens: [], concluir: true } });
    await atualizar();
    return [];
  }

  async function iniciar() {
    if (!conectado()) return;
    const doc = documento();
    try {
      if (ativo(doc)) return await atualizar();
      if (perfil()?.papel !== "administrador" || !doc) return;
      const bens = Array.isArray(doc.bens) ? doc.bens : [];
      const faltando = await transferir(bens);
      if (faltando.length) {
        const lista = faltando
          .slice(0, 8)
          .map((x) => x.numero || x.nome || x.id)
          .join(", ");
        console.warn("Bens que não foram para o servidor", faltando);
        avisar(
          `${faltando.length} bem(ns) do Patrimônio não foram para o servidor (${lista}…). Tudo continua neste aparelho como antes; confira os números de patrimônio repetidos.`,
        );
        return;
      }
      // Todos chegaram: a marca vai no documento (e daí para os outros aparelhos). O documento antigo fica como estava.
      marcar(new Date().toISOString());
      if (bens.length) avisar(bens.length + " bens do Patrimônio foram para o servidor.");
    } catch (e) {
      console.warn("Patrimônio: servidor indisponível; segue com o que está no aparelho", e);
    }
  }

  // Conexão de volta, ou de tempos em tempos enquanto houver fila: tenta de novo.
  window.addEventListener("online", () => {
    if (cache.pendentes.length) void enviarFila();
  });
  setInterval(() => {
    if (cache.pendentes.length && !enviando) void enviarFila();
  }, 30000);
  // Outra aba atualizou o resumo: esta também passa a usar.
  window.addEventListener("storage", (e) => {
    if (e.key !== CHAVE_RESUMO || !e.newValue) return;
    const novo = lerGuardado(CHAVE_RESUMO) as Partial<Resumo> | null;
    if (!novo || !Array.isArray(novo.bens)) return;
    cache = completar(novo);
    mudancas++;
    aoMudar();
  });

  return {
    MARCA,
    ativo,
    atualizar,
    /** Cópia dos bens do resumo: a transação mexe nela e devolve o resultado em gravar. */
    lista: () => structuredClone(cache.bens),
    /** No modo servidor só grava conectado (o servidor é a fonte). */
    podeGravar() {
      motivo = conectado() ? "" : "Sem conexão com o servidor: o Patrimônio só salva conectado.";
      return !motivo;
    },
    motivo: () => motivo,
    gravar(antes: BemDoSite[], depois: BemDoSite[]) {
      const eram = new Map(antes.map((b) => [b.id, b]));
      const ficam = new Set(depois.map((b) => b.id));
      const mudaram = depois.filter((b) => !eram.has(b.id) || !igual(eram.get(b.id)!, b)).map((b) => b.id);
      for (const id of eram.keys()) if (!ficam.has(id)) mudaram.push(id);
      if (!mudaram.length) return;
      mudancas++;
      if (emEnvio && mudaram.includes(emEnvio)) mudouNoEnvio.add(emEnvio);
      cache.pendentes = [...new Set([...cache.pendentes, ...mudaram])];
      cache.bens = JSON.parse(JSON.stringify(depois)) as BemDoSite[];
      gravarCache();
      void enviarFila();
    },
    ligar(o: { aoMudar(): void; documento(): DocumentoDoPatrimonio; marcar(quando: string): void }) {
      aoMudar = o.aoMudar;
      documento = o.documento;
      marcar = o.marcar;
      setTimeout(() => void iniciar(), 0);
    },
  };
}
export type BensDoServidor = ReturnType<typeof ligarBensDoServidor>;
