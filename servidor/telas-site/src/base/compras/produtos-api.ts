// Produtos no servidor (docs/PRODUTOS_NO_SERVIDOR_PLANO.md, fases 2 e 3): a ÚNICA porta do site para a API de produtos. Era
// dist/compras/produtos-api.js; migração para TypeScript, 23/12/2026, mesma conta.
// - Resumo dos ATIVOS guardado no aparelho (cicluz-produtos-resumo-v1, não sincronizado): a loja vê os produtos sem internet. Compras,
//   Produção e estoque continuam lendo os produtos de CicluzComprasDados, que dados.ts monta com este resumo.
// - "Modo servidor" só depois que o catálogo está no servidor (resumo.ativado). Antes disso, tudo segue como era.
// - Transferência: o primeiro aparelho de ADMINISTRADOR conectado leva os produtos do aparelho para a tabela (mesmo id e código; o
//   servidor nunca sobrescreve). Só quando TODOS chegaram o catálogo passa a valer.
import { api, conectado, site } from "./site.ts";
import type { Produto } from "./tipos.ts";

const CHAVE_RESUMO = "cicluz-produtos-resumo-v1";
const LOTE = 500;
type Campos = Record<string, unknown>;
type Resumo = { ativado: boolean; em?: string; produtos?: Produto[] };
type NaoFoi = { id?: string; codigoInterno?: string | null; motivo?: string };
// Campos que são colunas na API ou estado do aparelho: o resto do produto vai em `dados`.
const FORA_DE_DADOS = new Set([
  "id",
  "codigoInterno",
  "codigoBarras",
  "nomeCatalogo",
  "descricao",
  "marca",
  "tipo",
  "status",
  "liberadoCompra",
  "grupoId",
  "subgrupoId",
  "localId",
  "custo",
  "margem",
  "precoVenda",
  "auto",
  "versao",
  "appId",
  "appLojaId",
  "semGrupo",
  "semLocal",
  "saldo",
  "vendas3m",
  "compras3m",
  "lucro3m",
  "arquivado",
  "origemApp",
  // Ficha do Produto, passo 3: origem e papel saem do grupo, no servidor; os alertas são calculados lá.
  "origem",
  "papelProducao",
  "situacaoFicha",
  "setorResponsavelId",
  "cargoResponsavelId",
  "nomeComNumero",
  "barrasRepetido",
  // Passo 6: locais de venda (ids dos balcões e vitrines do Patrimônio, em ordem), numa tabela própria no servidor.
  "locaisVendaIds",
]);

let cache: Resumo | null = null;
function gravarCache(c: Resumo) {
  cache = c;
  try {
    localStorage.setItem(CHAVE_RESUMO, JSON.stringify(c));
  } catch {
    /* segue em memória */
  }
}

/**
 * O último resumo recebido disse que o catálogo está no servidor. Não depende de login: o aparelho sem internet lê os produtos do resumo
 * guardado. Gravar exige login (conectado).
 */
export const modoServidor = () => Boolean(cache && cache.ativado);
/** Produtos ativos do resumo (formato da tela). Vazio fora do modo servidor. */
export const ativos = (): Produto[] => (cache?.ativado && Array.isArray(cache.produtos) ? cache.produtos : []);

/* ---------- Conversão ---------- */
const num = (v: unknown) => (v == null || v === "" ? null : Number(v));
export function deApi(r: Campos): Produto {
  return {
    ...((r["dados"] as Campos | null) || {}),
    id: r["id"],
    codigoInterno: r["codigoInterno"],
    codigoBarras: r["codigoBarras"],
    nomeCatalogo: r["nome"],
    descricao: r["descricao"],
    marca: r["marca"] || "",
    tipo: r["tipo"],
    status: r["status"],
    liberadoCompra: r["liberadoCompra"],
    grupoId: r["grupoId"],
    subgrupoId: r["subgrupoId"],
    localId: r["localId"],
    custo: num(r["custo"]),
    margem: num(r["margem"]),
    precoVenda: num(r["precoVenda"]),
    auto: Boolean(r["calculoAutomatico"]),
    versao: r["versao"],
    appId: r["appId"] || null,
    semGrupo: Boolean(r["semGrupo"]),
    semLocal: Boolean(r["semLocal"]),
    origem: r["origem"] || "comprado",
    papelProducao: r["papelProducao"] || null,
    situacaoFicha: r["situacaoFicha"] || null,
    setorResponsavelId: r["setorResponsavelId"] || null,
    cargoResponsavelId: r["cargoResponsavelId"] || null,
    nomeComNumero: Boolean(r["nomeComNumero"]),
    barrasRepetido: Boolean(r["barrasRepetido"]),
    locaisVendaIds: Array.isArray(r["locaisVendaIds"]) ? r["locaisVendaIds"] : [],
  } as unknown as Produto;
}
/** Dinheiro com no máximo 2 casas: só tira o ruído de ponto flutuante; valor com mais casas é recusado (nunca arredonda calado). */
function dinheiro(v: unknown, rotulo: string) {
  if (v == null || v === "") return null;
  const n = Number(v);
  const c = Math.round(n * 100) / 100;
  if (!Number.isFinite(n) || Math.abs(c - n) > 1e-9) throw new Error(rotulo + " com mais de 2 casas: " + v);
  return c;
}
export function paraApi(p: Produto) {
  const dados: Campos = {};
  for (const [k, v] of Object.entries(p)) if (!FORA_DE_DADOS.has(k) && v !== undefined) dados[k] = v;
  if (p["origemApp"]) dados["origemApp"] = p["origemApp"];
  const nome = String(p.nomeCatalogo || p.descricao || "").trim();
  return {
    nome,
    descricao: String(p.descricao || nome).trim(),
    marca: p.marca || null,
    codigoBarras: p.codigoBarras || null,
    tipo: p.tipo === "transformacao" ? "transformacao" : "revenda",
    status: p.status === "inativo" ? "inativo" : "ativo",
    liberadoCompra: Boolean(p.liberadoCompra),
    grupoId: p.grupoId || null,
    subgrupoId: p.subgrupoId || null,
    localId: p.localId || null,
    custo: dinheiro(p.custo, "Custo"),
    margem: p.margem == null || (p.margem as unknown) === "" ? null : Math.round(Number(p.margem) * 1e6) / 1e6,
    precoVenda: dinheiro(p.precoVenda, "Preço de venda"),
    calculoAutomatico: Boolean(p.auto),
    dados,
    setorResponsavelId: p["setorResponsavelId"] || null,
    cargoResponsavelId: p["cargoResponsavelId"] || null,
    // Sem a lista (produto que nunca a teve no aparelho), o servidor mantém a que tem.
    ...(Array.isArray(p["locaisVendaIds"]) ? { locaisVendaIds: p["locaisVendaIds"] } : {}),
  };
}

/* ---------- Leitura ---------- */
/** Busca o resumo no servidor e guarda no aparelho. Sem conexão, mantém o que já estava guardado. */
export async function atualizar(): Promise<Resumo | null> {
  if (!conectado()) return cache;
  const r = (await api("/produtos/resumo")) as { ativado?: boolean; produtos?: Campos[] };
  const eraServidor = modoServidor();
  gravarCache({
    ativado: Boolean(r.ativado),
    em: new Date().toISOString(),
    produtos: (r.produtos || []).map(deApi),
  });
  document.dispatchEvent(new CustomEvent("cicluz-produtos-mudou"));
  if (!eraServidor && modoServidor()) document.dispatchEvent(new CustomEvent("cicluz-produtos-modo-servidor"));
  return cache;
}

/* ---------- Gravação ---------- */
// Agenda (P-53/P-58): cadastrar, editar, inativar e ativar produto são contados pelo SERVIDOR ao gravar (produtos.service.ts), com o grupo
// do produto; a tela não conta mais (03/12/2026).
async function editar(p: Produto) {
  const r = deApi(
    (await api("/produtos/item/" + encodeURIComponent(p.id), {
      metodo: "PUT",
      corpo: { ...paraApi(p), versao: p["versao"] },
    })) as Campos,
  );
  await atualizar().catch(() => undefined);
  return r;
}

/* ---------- Transferência dos produtos do aparelho (uma vez por empresa) ---------- */
/**
 * Leva os produtos do aparelho para o servidor. Devolve { faltando, invalidos }: só se os dois vierem vazios o catálogo do servidor passa
 * a valer (o resumo volta ativado). Nada é apagado do aparelho aqui.
 */
export async function transferir(produtos: readonly Produto[], maiorCodigo: number) {
  const faltando: NaoFoi[] = [];
  const invalidos: NaoFoi[] = [];
  const prontos: Campos[] = [];
  for (const p of produtos) {
    try {
      // Sem código interno (produto antigo): o servidor dá o próximo código, pela mesma regra da criação.
      prontos.push({
        ...paraApi(p),
        id: p.id,
        codigoInterno: String(p.codigoInterno || "") || null,
        appId: p["appId"] || null,
        appLojaId: p["appLojaId"] || null,
      });
    } catch (e) {
      invalidos.push({ id: p.id, codigoInterno: p.codigoInterno ?? null, motivo: (e as Error).message });
    }
  }
  const enviar = (corpo: Campos) => api("/produtos/transferencia", { metodo: "POST", corpo });
  for (let i = 0; i < prontos.length; i += LOTE) {
    const r = (await enviar({ produtos: prontos.slice(i, i + LOTE), maiorCodigo: maiorCodigo || 0 })) as {
      faltando: NaoFoi[];
    };
    faltando.push(...r.faltando);
  }
  // Só conclui (o catálogo do servidor passa a valer) se TODOS chegaram. Senão, tudo continua como estava.
  if (!faltando.length && !invalidos.length)
    await enviar({ produtos: [], maiorCodigo: maiorCodigo || 0, concluir: true });
  await atualizar();
  return { faltando, invalidos };
}

// A lista e o cadastro de produtos são telas novas (React, /novo/produtos) e falam direto com a API; aqui fica o que o site ainda usa.
export function ligarProdutos() {
  try {
    cache = JSON.parse(localStorage.getItem(CHAVE_RESUMO) || "null");
  } catch {
    cache = null;
  }
  site()["CicluzProdutos"] = { conectado, modoServidor, ativos, atualizar, editar, transferir };
}
