/*
 * Uniformes no servidor (DP bloco 07a, 07/12/2026). As telas DES - Uniformes Entrega (-) Recebimento (+), DES - Uniformes Compras,
 * Estoque › DES - Uniformes e o vínculo cargo × peça de DES - Tipos de Uniforme continuam as mesmas; o que mudou é onde gravam:
 * tudo mora em /api/dp/uniformes (contrato em servidor/shared/src/dp/uniformes.ts). Aqui só a conversão entre o formato das telas
 * ({ movements, purchases, stock, references }, o mesmo das regras de saldo) e o da API, as chamadas e a transferência única do que
 * ficou no aparelho (cicluz-uniformes-v1), que só o administrador faz e que apaga a chave local depois que tudo chegou.
 * Arquivo do site: dist/dp/uniformes-api.js (window.CicluzUniformesApi), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs.
 */
import type {
  CompraUniforme,
  GravacaoResposta,
  ImportacaoResposta,
  ItemResposta,
  MovimentoUniforme,
  UniformesResposta,
} from "@cicluz/shared/dp/uniformes.ts";
import type { CorpoDaApi, Resposta } from "./globais-pontes.ts";

const CHAVE_LOCAL = "cicluz-uniformes-v1";
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const MENSAGEM: Record<string, string> = {
  UNIFORMES_VERSAO: "Outro aparelho mudou este registro agora. Feche e abra de novo antes de gravar.",
};
const maiusculo = (v: unknown) => String(v || "").toUpperCase();
const minusculo = (v: unknown) => String(v || "").toLowerCase();

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/uniformes" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: CorpoDaApi | null = null;
    try {
      j = (await r.json()) as CorpoDaApi | null;
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: (j && j.data) as T };
    const codigo = (j && j.code) || "";
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || (j && j.title) || FALHOU };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

// ---------- Servidor → tela ----------
// Devolução (07c): estado, destino, motivo, contestação e o % e o valor sugeridos que o servidor gravou. A antiga, sem estado, não traz nada.
const devolucaoDoServidor = (i: ItemResposta) =>
  i.estado
    ? {
        estado: i.estado,
        destino: i.destino || null,
        motivo: i.motivo || null,
        contestacao: i.contestacao || null,
        percentualSugerido: i.percentualSugerido ?? null,
        valorSugerido: i.valorSugeridoCentavos ?? null,
      }
    : {};
function movimentoDoServidor(m: MovimentoUniforme) {
  return {
    id: m.id,
    versao: m.versao,
    date: m.data,
    // Lançamento antigo de pessoa que não existe no servidor: fica pelo nome, sem se misturar com outra pessoa.
    collaboratorId: m.colaboradorId || "sem-pessoa:" + m.id,
    collaboratorName: m.colaboradorNome,
    jobName: m.cargoNome || "",
    type: maiusculo(m.tipo),
    returnOf: m.devolucaoDe || null,
    status: maiusculo(m.situacao),
    createdAt: m.criadoEm,
    updatedAt: m.atualizadoEm,
    excecaoMotivo: m.excecaoMotivo || null,
    termoAssinadoEm: m.termoAssinadoEm || null,
    items: m.itens.map((i) => ({
      uniformId: i.pecaId,
      quantity: i.quantidade,
      ...(i.valorUnitarioCentavos ? { unitPrice: i.valorUnitarioCentavos } : {}),
      ...(m.devolucaoDe ? { returnOf: m.devolucaoDe } : {}),
      ...devolucaoDoServidor(i),
    })),
  };
}
function compraDoServidor(c: CompraUniforme) {
  return {
    id: c.id,
    versao: c.versao,
    date: c.data,
    supplierId: c.fornecedorId || null,
    supplierName: c.fornecedorNome || "",
    whatsapp: c.whatsapp || "",
    status: maiusculo(c.situacao),
    createdAt: c.criadoEm,
    updatedAt: c.atualizadoEm,
    items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade, unitPrice: i.valorUnitarioCentavos })),
  };
}
type ItensDaTela = { uniformId: string; quantity: number }[];
function estadoDoServidor(d: UniformesResposta) {
  const stock: Record<
      string,
      {
        initial: number | null;
        price: number | null;
        cost: number | null;
        minimo: number | null;
        ca: { caNumero: string | null; caValidade: string | null };
        versao: number;
      }
    > = {},
    references: Record<string, { jobName: string; versao: number; items: ItensDaTela }> = {};
  // EPI (07d): o CA vem junto da peça ({ caNumero, caValidade }, os dois null quando não há). minimo (11/12/2026): o estoque mínimo.
  for (const p of d.pecas)
    stock[p.pecaId] = {
      initial: p.estoqueInicial,
      price: p.vendaCentavos,
      cost: p.custoCentavos,
      minimo: p.estoqueMinimo ?? null,
      ca: { caNumero: p.caNumero ?? null, caValidade: p.caValidade ?? null },
      versao: p.versao,
    };
  for (const c of d.cargos)
    references[c.cargoChave] = {
      jobName: c.cargoNome,
      versao: c.versao,
      items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade })),
    };
  // Kit próprio de cada vaga (ficha da vaga, 0071): vale para quem está no posto, enquanto o posto for do cargo gravado.
  const vacancyReferences: Record<string, { cargoChave: string; versao: number; items: ItensDaTela }> = {};
  for (const v of d.postos || [])
    vacancyReferences[v.postoId] = {
      cargoChave: v.cargoChave,
      versao: v.versao,
      items: v.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade })),
    };
  // hoje (07d): o dia do servidor, para a situação do CA não depender do relógio do aparelho.
  return {
    version: 1,
    hoje: d.hoje || null,
    podeEditar: !!d.podeEditar,
    podeAutorizarExcecao: !!d.podeAutorizarExcecao,
    movements: d.movimentos.map(movimentoDoServidor),
    purchases: d.compras.map(compraDoServidor),
    stock,
    references,
    vacancyReferences,
  };
}

// ---------- Tela → servidor ----------
type ItemDaTela = {
  uniformId: string;
  quantity: number;
  unitPrice?: number | null;
  estado?: string | null;
  destino?: string | null;
  motivo?: string | null;
  contestacao?: string | null;
};
type MovimentoDaTela = {
  id: string;
  type: string;
  date: string;
  collaboratorId: string;
  returnOf?: string | null;
  excecaoMotivo?: string | null;
  versao?: number | null;
  items: ItemDaTela[];
};
type CompraDaTela = {
  id: string;
  date: string;
  supplierId?: string | null;
  supplierName?: string | null;
  whatsapp?: string | null;
  versao?: number | null;
  items: { uniformId: string; quantity: number; unitPrice: number }[];
};
const movimentoParaServidor = (m: MovimentoDaTela) => ({
  tipo: minusculo(m.type),
  data: m.date,
  colaboradorId: m.collaboratorId,
  devolucaoDe: m.type === "DEVOLVIDO" ? m.returnOf || null : null,
  itens: m.items.map((i) => ({
    pecaId: i.uniformId,
    quantidade: i.quantity,
    valorUnitarioCentavos: m.type === "VENDIDO" ? (i.unitPrice ?? null) : null,
    // Devolução (07c): o % e o valor sugerido são do servidor, nunca da tela.
    ...(m.type === "DEVOLVIDO"
      ? {
          estado: i.estado || null,
          destino: i.estado === "nao_devolvido" ? null : i.destino || null,
          motivo: i.motivo || null,
          contestacao: i.contestacao || null,
        }
      : {}),
  })),
  excecaoMotivo: m.type === "ENTREGUE" ? m.excecaoMotivo || null : null,
  versao: m.versao ?? null,
});
const compraParaServidor = (p: CompraDaTela) => ({
  data: p.date,
  fornecedorId: p.supplierId || null,
  fornecedorNome: p.supplierName || null,
  whatsapp: p.whatsapp || null,
  itens: p.items.map((i) => ({ pecaId: i.uniformId, quantidade: i.quantity, valorUnitarioCentavos: i.unitPrice })),
  versao: p.versao ?? null,
});

const resultado = (r: Resposta<GravacaoResposta>) =>
  r.ok ? { estado: estadoDoServidor(r.data), id: r.data.id } : { erro: r.erro, status: r.status };
async function ler() {
  const r = await pedir<UniformesResposta>("GET", "");
  return r.ok
    ? { estado: estadoDoServidor(r.data) }
    : { erro: r.status === 403 ? "Uniformes são de quem vê pessoas." : r.erro, status: r.status };
}
const gravarMovimento = async (m: MovimentoDaTela) =>
  resultado(
    await pedir<GravacaoResposta>(
      m.versao ? "PUT" : "POST",
      "/movimentos" + (m.versao ? "/" + encodeURIComponent(m.id) : ""),
      movimentoParaServidor(m),
    ),
  );
// Bloco 07b: data em que o colaborador assinou o termo da entrega (null desfaz).
const marcarTermo = async (m: { id: string; versao: number }, data: string | null) =>
  resultado(
    await pedir<GravacaoResposta>("POST", "/movimentos/" + encodeURIComponent(m.id) + "/termo", {
      data: data || null,
      versao: m.versao,
    }),
  );
const cancelarMovimento = async (m: { id: string; versao: number }) =>
  resultado(
    await pedir<GravacaoResposta>("POST", "/movimentos/" + encodeURIComponent(m.id) + "/cancelar", {
      versao: m.versao,
    }),
  );
const gravarCompra = async (p: CompraDaTela) =>
  resultado(
    await pedir<GravacaoResposta>(
      p.versao ? "PUT" : "POST",
      "/compras" + (p.versao ? "/" + encodeURIComponent(p.id) : ""),
      compraParaServidor(p),
    ),
  );
const cancelarCompra = async (p: { id: string; versao: number }) =>
  resultado(
    await pedir<GravacaoResposta>("POST", "/compras/" + encodeURIComponent(p.id) + "/cancelar", { versao: p.versao }),
  );
// v.ca (07d): { caNumero, caValidade } só quando a tela mostrou os campos do CA; sem v.ca o servidor mantém o CA gravado.
// v.minimo (11/12/2026): o estoque mínimo (null apaga); ausente, o servidor mantém o gravado.
type PecaDaTela = {
  initial: number | null;
  cost: number | null;
  price: number | null;
  ca?: { caNumero: string | null; caValidade: string | null } | null;
  minimo?: number | null;
  versao?: number | null;
};
const gravarPeca = async (id: string, v: PecaDaTela) =>
  resultado(
    await pedir<GravacaoResposta>("PUT", "/pecas/" + encodeURIComponent(id), {
      estoqueInicial: v.initial,
      custoCentavos: v.cost,
      vendaCentavos: v.price,
      ...(v.ca ? { caNumero: v.ca.caNumero, caValidade: v.ca.caValidade } : {}),
      ...(v.minimo !== undefined ? { estoqueMinimo: v.minimo } : {}),
      versao: v.versao ?? null,
    }),
  );
// cargos: [{ key, jobName, items:[{uniformId, quantity}], versao }] — só os que mudaram.
const gravarCargos = async (cargos: { key: string; jobName: string; items: ItensDaTela; versao?: number | null }[]) =>
  resultado(
    await pedir<GravacaoResposta>("PUT", "/cargos", {
      cargos: cargos.map((c) => ({
        cargoChave: c.key,
        cargoNome: c.jobName,
        itens: c.items.map((i) => ({ pecaId: i.uniformId, quantidade: i.quantity })),
        versao: c.versao ?? null,
      })),
    }),
  );

// ---------- Transferência do aparelho (uma vez) ----------
/** O que ficou no aparelho (cicluz-uniformes-v1): lido como veio, conferido campo a campo abaixo. */
type ItemLocal = { uniformId?: string; quantity?: unknown; unitPrice?: unknown } | null;
type Local = {
  movements?: ({
    id?: string | number;
    type?: string;
    date?: string;
    collaboratorId?: string;
    collaboratorName?: string;
    jobName?: string;
    returnOf?: string;
    status?: string;
    items: ItemLocal[];
  } | null)[];
  purchases?: ({
    id?: string | number;
    date?: string;
    supplierId?: string;
    supplierName?: string;
    whatsapp?: string;
    status?: string;
    items?: { uniformId?: string; quantity?: unknown; unitPrice?: unknown }[];
  } | null)[];
  stock?: Record<string, { initial?: unknown; price?: unknown } | null>;
  references?: Record<string, { jobName?: string; items?: { uniformId?: string; quantity?: unknown }[] } | null>;
};
const inteiro = (v: unknown) => (Number.isInteger(v) ? (v as number) : null);
const positivo = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : null);
const SITUACAO: Record<string, string> = { ATIVO: "ativo", CORRIGIDO: "corrigido", CANCELADO: "cancelado" };
function localParaServidor(local: Local) {
  const itensMov = (m: NonNullable<NonNullable<Local["movements"]>[number]>) =>
    m.items
      .filter((i) => i && i.uniformId && Number.isInteger(i.quantity) && (i.quantity as number) >= 1)
      .map((i) => ({
        pecaId: (i as NonNullable<ItemLocal>).uniformId,
        quantidade: (i as NonNullable<ItemLocal>).quantity as number,
        valorUnitarioCentavos: m.type === "VENDIDO" ? positivo((i as NonNullable<ItemLocal>).unitPrice) : null,
      }));
  const movimentos = (local.movements || [])
    .filter((m) => m && m.id && ["VENDIDO", "ENTREGUE", "DEVOLVIDO", "DESCARTADO"].includes(m.type as string))
    .map((x) => {
      const m = x as NonNullable<typeof x>;
      return {
        id: String(m.id),
        tipo: minusculo(m.type),
        data: m.date,
        colaboradorId: m.collaboratorId || null,
        colaboradorNome: m.collaboratorName || "Sem nome",
        cargoNome: m.jobName || null,
        devolucaoDe: m.type === "DEVOLVIDO" ? m.returnOf || null : null,
        situacao: SITUACAO[m.status as string] || "ativo",
        itens: itensMov(m),
      };
    })
    .filter((m) => m.itens.length && (m.tipo !== "vendido" || m.itens.every((i) => i.valorUnitarioCentavos)));
  const compras = (local.purchases || [])
    .filter((p) => p && p.id)
    .map((x) => {
      const p = x as NonNullable<typeof x>;
      return {
        id: String(p.id),
        data: p.date,
        fornecedorId: p.supplierId || null,
        fornecedorNome: p.supplierName || null,
        whatsapp: /^\d{10,11}$/.test(p.whatsapp || "") ? p.whatsapp : null,
        situacao: SITUACAO[p.status as string] || "ativo",
        itens: (p.items || [])
          .filter((i) => Number.isInteger(i.quantity) && (i.quantity as number) >= 1 && positivo(i.unitPrice))
          .map((i) => ({
            pecaId: i.uniformId,
            quantidade: i.quantity as number,
            valorUnitarioCentavos: i.unitPrice as number,
          })),
      };
    })
    .filter((p) => p.itens.length);
  const pecas = Object.entries(local.stock || {})
    .filter(([id, s]) => /^uni-\d{2,}$/.test(id) && s && (inteiro(s.initial) !== null || positivo(s.price)))
    .map(([id, x]) => {
      const s = x as NonNullable<typeof x>;
      return {
        pecaId: id,
        estoqueInicial: inteiro(s.initial) !== null && (s.initial as number) >= 0 ? (s.initial as number) : null,
        vendaCentavos: positivo(s.price),
      };
    });
  const cargos = Object.entries(local.references || {})
    .map(([chave, r]) => ({
      cargoChave: chave,
      cargoNome: (r && r.jobName) || chave,
      itens: ((r && r.items) || [])
        .filter((i) => Number.isInteger(i.quantity) && (i.quantity as number) >= 1)
        .map((i) => ({ pecaId: i.uniformId, quantidade: Math.min(i.quantity as number, 3) })),
    }))
    .filter((c) => c.itens.length);
  return { movimentos, compras, pecas, cargos };
}
// Devolve null quando não há nada a transferir; { erro } quando falhou (a chave local fica); { estado, recebidos… } quando chegou tudo.
async function transferirDoAparelho() {
  let bruto = null;
  try {
    bruto = localStorage.getItem(CHAVE_LOCAL);
  } catch {
    return null;
  }
  if (!bruto) return null;
  let local: Local | null = null;
  try {
    local = JSON.parse(bruto) as Local | null;
  } catch {
    return { erro: "Os uniformes guardados neste navegador estão ilegíveis. Nada foi transferido." };
  }
  const corpo = localParaServidor(local || {});
  if (!corpo.movimentos.length && !corpo.compras.length && !corpo.pecas.length && !corpo.cargos.length) {
    try {
      localStorage.removeItem(CHAVE_LOCAL);
    } catch {
      /* fica */
    }
    return null;
  }
  const r = await pedir<ImportacaoResposta>("POST", "/importacao", corpo);
  if (!r.ok) return { erro: r.status === 403 ? null : r.erro, status: r.status };
  try {
    localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* a próxima transferência ignora o que já existe */
  }
  return {
    estado: estadoDoServidor(r.data),
    recebidos: r.data.recebidos,
    jaExistiam: r.data.jaExistiam,
    semColaborador: r.data.semColaborador,
  };
}

const api = {
  ler,
  gravarMovimento,
  marcarTermo,
  cancelarMovimento,
  gravarCompra,
  cancelarCompra,
  gravarPeca,
  gravarCargos,
  transferirDoAparelho,
  localParaServidor,
  estadoDoServidor,
};
(window as Window & { CicluzUniformesApi?: typeof api }).CicluzUniformesApi = api;
