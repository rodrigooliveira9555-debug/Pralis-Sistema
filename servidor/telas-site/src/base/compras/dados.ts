// Compras — armazenamento (localStorage, chave única). Era dist/compras/dados.js; migração para TypeScript, 23/12/2026: a mesma chave, o
// mesmo formato e a mesma ordem das arrumações. Com login, a chave vai para o banco pela sincronização (servidor/shared/src/documentos.ts).
// Um único registro versionado, gravado de forma transacional (desfaz a mudança se falhar). Produtos usam os grupos de MER do cadastro
// financeiro (grupo_mercadoria_id). Publica window.CicluzComprasDados.
import * as Importacao from "@cicluz/shared/produto/importacao.ts";
import { topoDoRanking } from "@cicluz/shared/produto/regras.ts";
import { isoData } from "./dominio.ts";
import { semente } from "./exemplo.ts";
import {
  migrarCategoriaProduto,
  migrarContratoFinanceiro,
  migrarNomesPadrao,
  migrarPrestadoresFornecedor,
  migrarRamoFornecedor,
  migrarVendedorFornecedor,
} from "./migracoes.ts";
import * as Produtos from "./produtos-api.ts";
import { avisarCompras, conectado, novoId, perfil, site } from "./site.ts";
import type { DocumentoCompras, Produto } from "./tipos.ts";
import { siglas } from "./unidades-api.ts";

const KEY = "cicluz-compras-v1";
const COLECOES = [
  "fornecedores",
  "produtos",
  "catalogo",
  "precosBase",
  "historico",
  "agendas",
  "ocorrencias",
  "solicitacoes",
  "rodadas",
  "convites",
  "pedidos",
  "movimentos",
  "conferenciaAgendas",
  "conferencias",
];
/* Coleções acrescentadas depois: dado antigo sem elas continua válido (recebe lista vazia). A lista "unidades" fica como estava, só para
   leitura sem internet: as Unidades de Medida moram na tabela do servidor (unidades-api.ts). */
const COLECOES_NOVAS = ["unidades", "historicoNomes", "clientes", "modelosContrato"];

const agoraIso = () => new Date().toISOString();
const hojeIso = () => isoData(new Date());

/*
 * Responsáveis: as contas ativas da empresa (Pessoas com Acesso), as mesmas da Agenda. As pessoas de teste foram apagadas (Zé,
 * 24/11/2026, P-46): pedido antigo que as cita mostra "Pessoa de teste (removida)" e nada é apagado do pedido.
 */
const PESSOAS_TESTE_REMOVIDAS = new Set(["u-jose", "u-rodrigo", "u-ana"]);
const responsaveis = () => site().CicluzAgendaDados?.pessoas() ?? [];

/** Valores padrão dos campos do cadastro: produto salvo antes deles continua abrindo. */
function normalizarProduto(p: Produto): Produto {
  const r: Produto = {
    nomeCatalogo: null,
    codigoInterno: null,
    quantidadeIndividual: 0,
    unidadeIndividual: p.unidade || "UN",
    habilitarAjuda: false,
    pesavel: false,
    teclaBalanca: null,
    validadeBalanca: null,
    areaVenda: null,
    localVenda2: "",
    setorVenda1: "",
    setorVenda2: "",
    precoVenda: null,
    auto: false,
    compraAproximada: false,
    fiscal: null,
    transformacao: null,
    promocoes: [],
    conversoes: [],
    fotoUrl: null,
    criadoEm: null,
    cDe: "DE",
    qtdEmbalagem: 1,
    ...p,
  };
  if (r.codigoBarras === undefined) r.codigoBarras = (p["ean"] as string) || null;
  if (r.localVenda1 === undefined) r.localVenda1 = (p["localVenda"] as string) || "";
  if (r.qtdEmbalagem == null) r.qtdEmbalagem = 1;
  if (!Array.isArray(r["promocoes"])) r["promocoes"] = [];
  if (!Array.isArray(r["conversoes"])) r["conversoes"] = [];
  delete r["ean"];
  delete r["localVenda"];
  return r;
}

/* ---------- Produtos no servidor (docs/PRODUTOS_NO_SERVIDOR_PLANO.md) ----------
 * Modo servidor (catálogo já na tabela): o catálogo vem do resumo (guardado no aparelho, funciona sem internet) e este documento guarda por
 * produto só o ESTADO da loja (saldo e números do período), pelo id. As telas continuam lendo dados.produtos, montado aqui com as duas
 * partes. Fora do modo servidor, nada muda. */
const ESTADO = ["saldo", "vendas3m", "compras3m", "lucro3m"] as const;
function produtosDoServidor(guardados: readonly Produto[] | undefined) {
  const estados = new Map((guardados || []).map((p) => [p.id, p]));
  const lista = Produtos.ativos().map((c) => {
    const x = normalizarProduto(c);
    const e = estados.get(c.id);
    for (const k of ESTADO) x[k] = Number(e?.[k]) || 0;
    return x;
  });
  const ids = new Set(lista.map((p) => p.id));
  // Produto que saiu do resumo (inativado) mas ainda tem saldo ou movimento: continua achável pelo id, inativo.
  for (const e of guardados || []) {
    if (!ids.has(e.id) && ESTADO.some((k) => Number(e[k])))
      lista.push(
        normalizarProduto({
          ...e,
          status: "inativo",
          liberadoCompra: false,
          descricao: e.descricao || e.nomeCatalogo || "Produto inativo",
        }),
      );
  }
  return lista;
}
/** O que vai para o localStorage (e para o servidor): no modo servidor, produto vira só o estado da loja. */
function paraGravar(d: DocumentoCompras) {
  if (!Produtos.modoServidor()) return d;
  return {
    ...d,
    produtos: d.produtos
      .filter((p) => ESTADO.some((k) => Number(p[k])))
      .map((p) => ({ id: p.id, ...Object.fromEntries(ESTADO.map((k) => [k, Number(p[k]) || 0])) })),
  };
}

/** Deixa o documento pronto para as telas. Só em memória: vai para o armazenamento na próxima gravação (abrir não cria versão no banco). */
function completar(d: DocumentoCompras) {
  for (const c of COLECOES_NOVAS) if (!Array.isArray(d[c])) d[c] = [];
  d.produtos = Produtos.modoServidor() ? produtosDoServidor(d.produtos) : d.produtos.map(normalizarProduto);
  migrarRamoFornecedor(d);
  migrarCategoriaProduto(d);
  migrarVendedorFornecedor(d);
  migrarPrestadoresFornecedor(d);
  migrarContratoFinanceiro(d);
  migrarNomesPadrao(d, site().formatSystemName);
  return d;
}

/**
 * O documento guardado, pronto para usar: um objeto com as listas do Compras. Lista que falta entra vazia e todo o resto fica como está: um
 * documento que existe nunca vira os dados de exemplo (08/12/2026: o documento só com "empresas" virava a semente e, no primeiro salvamento,
 * ia por cima do servidor). null = não é um documento do Compras: a tela fica só para ler e nada é gravado por cima dele.
 */
function documentoGuardado(v: unknown): DocumentoCompras | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const doc = v as DocumentoCompras;
  if ([...COLECOES, ...COLECOES_NOVAS].some((c) => doc[c] != null && !Array.isArray(doc[c]))) return null;
  for (const c of COLECOES) if (doc[c] == null) doc[c] = [];
  return doc;
}
const lerGuardado = () => documentoGuardado(JSON.parse(localStorage.getItem(KEY) || "null"));

/* ---------- Leitura e gravação ---------- */
let dados: DocumentoCompras;
let erroLeitura = false;
function carregar() {
  let lido: DocumentoCompras | null = null;
  try {
    const texto = localStorage.getItem(KEY);
    if (texto != null && texto !== "null") {
      const doc = lerGuardado();
      if (!doc) throw new Error("formato");
      lido = completar(doc);
    }
  } catch {
    erroLeitura = true;
  }
  if (lido) {
    dados = lido;
    return;
  }
  dados = completar(semente(COLECOES) as unknown as DocumentoCompras);
  // Grava a semente uma vez para que os ids fiquem estáveis entre recargas.
  if (!erroLeitura) {
    try {
      localStorage.setItem(KEY, JSON.stringify(dados));
    } catch {
      /* segue só em memória */
    }
  }
}

/** Executa a mudança e grava; se algo falhar, restaura o estado anterior e retorna false. */
function transacao(mudanca: (d: DocumentoCompras) => unknown): unknown {
  // Relê o que outra aba pode ter gravado, para não sobrescrever.
  try {
    const atual = lerGuardado();
    if (atual) dados = completar(atual);
  } catch {
    /* mantém a cópia em memória */
  }
  const antes = structuredClone(dados);
  const textoAntes = JSON.stringify(paraGravar(dados));
  try {
    if (erroLeitura) throw new Error("leitura");
    const r = mudanca(dados);
    const texto = JSON.stringify(paraGravar(dados));
    // Só grava quando algo mudou: cada gravação vira uma versão nova no banco.
    if (texto !== textoAntes) {
      localStorage.setItem(KEY, texto);
      avisarCompras();
    }
    return r === undefined ? true : r;
  } catch (e) {
    dados = antes;
    console.warn("Compras: alteração não salva", e);
    return false;
  }
}

/**
 * Primeiro aparelho de ADMINISTRADOR conectado com o catálogo ainda no aparelho: leva os produtos do Compras (sem os de exemplo) para o
 * servidor. Só quando TODOS chegaram o catálogo do servidor passa a valer; aí o documento fica só com o estado da loja. Senão, nada muda e
 * o administrador vê o que faltou.
 */
async function transferirSePreciso() {
  if (!conectado()) return null;
  const c = await Produtos.atualizar();
  // Catálogo já no servidor: a cópia local do arquivo antigo de inativos (09/11/2026), se ainda existir, sai; tudo dela está na tabela.
  if (c && c.ativado) {
    try {
      localStorage.removeItem("cicluz-produtos-arquivo-v1");
    } catch {
      /* fica e não é lida */
    }
  }
  if (!c || c.ativado || perfil()?.papel !== "administrador") return null;
  // Documento do aparelho que não se conseguiu ler: em memória estão os dados de exemplo. Nada é transferido nem gravado por cima.
  if (erroLeitura) return null;
  const todos = dados.produtos.filter((p) => !Importacao.EXEMPLOS.includes(p.id));
  // Empresa sem produtos no aparelho (ex.: nova): o catálogo do servidor passa a valer direto (transferência vazia).
  const maior = Math.max(
    Number(dados.codigoInternoApp) || 0,
    ...todos.map((p) => Number(p.codigoInterno)).filter((n) => Number.isFinite(n) && n < 700000),
  );
  const r = await Produtos.transferir(todos, maior);
  if (r.faltando.length || r.invalidos.length) return { ...r, total: todos.length, concluida: false };
  dados = completar(dados);
  try {
    localStorage.setItem(KEY, JSON.stringify(paraGravar(dados)));
  } catch {
    /* grava na próxima mudança */
  }
  avisarCompras(true);
  return { ...r, total: todos.length, concluida: true };
}

/* ---------- Integrações com o resto do site ---------- */
type NoFinanceiro = {
  id: string;
  name: string;
  active?: boolean;
  papelProducao?: string | null;
  usaPatrimonio?: boolean;
  children?: NoFinanceiro[];
};
// Os grupos do cadastro financeiro já carregados pelo site (telas/grupos/dados.ts); sem eles, os gravados no aparelho.
declare const financialGroups: Record<string, NoFinanceiro[] | undefined> | undefined;
function gruposFinanceiros(qual: "mercadorias" | "retiradas"): NoFinanceiro[] {
  let lista: unknown = null;
  try {
    if (typeof financialGroups !== "undefined") lista = financialGroups[qual];
  } catch {
    /* ainda não carregado */
  }
  if (!lista) {
    try {
      lista = (JSON.parse(localStorage.getItem("cicluz-financial-hierarchy-v1") || "null") || {})[qual];
    } catch {
      lista = null;
    }
  }
  return Array.isArray(lista) ? lista : [];
}
/** Grupos de Mercadorias (MER). papelProducao: a marca do grupo de fabricação, a mesma que o servidor lê. */
const gruposMercadoria = () =>
  gruposFinanceiros("mercadorias").map((g) => ({
    id: g.id,
    nome: g.name,
    ativo: g.active !== false,
    papelProducao: g.papelProducao || null,
    subgrupos: (g.children || []).map((s) => ({ id: s.id, nome: s.name, ativo: s.active !== false })),
  }));
/** Grupos de patrimônio (Rodrigo, 19/11/2026): dos grupos de Retiradas (RET), só o de Investimento (id fixo do cadastro). */
const GRUPO_INVESTIMENTO = "ret-g0";
const gruposPatrimonio = () =>
  gruposFinanceiros("retiradas")
    .filter((g) => g.id === GRUPO_INVESTIMENTO)
    .map((g) => ({
      id: g.id,
      nome: g.name,
      ativo: g.active !== false,
      subgrupos: (g.children || []).map((s) => ({
        id: s.id,
        nome: s.name,
        ativo: s.active !== false,
        usaPatrimonio: s.usaPatrimonio !== false,
      })),
    }));

/** Árvore Área › Setor › Subsetor salva (cicluz-location-tree-v1), como está. */
function arvoreLocais(): unknown {
  try {
    return JSON.parse(localStorage.getItem("cicluz-location-tree-v1") || "[]");
  } catch {
    return [];
  }
}
const nosDosLocais = () => Importacao.nosDaArvore(arvoreLocais());
type No = { id: string; nome: string; nivel: number };
const dobrar = (t: unknown) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
/**
 * LUGARES do produto (Rodrigo, 29/11/2026 — Organograma Multifuncional, PROJECT_BRAIN/11 P-62): o produto pode estar em vários setores e
 * subsetores (nunca na área). É um dado do PRÓPRIO produto (`lugarIds`). Produto gravado antes, sem `lugarIds`: os lugares vêm, só na
 * leitura, do setor de estoque (localId) e dos setores e locais de venda cujo nome bate com um lugar da árvore.
 */
function lugaresDoProduto(p: Produto, nos: readonly No[] = nosDosLocais()) {
  const setores = nos.filter((n) => n.nivel > 1);
  const validos = new Set(setores.map((n) => n.id));
  if (Array.isArray(p.lugarIds)) return p.lugarIds.filter((id) => validos.has(id));
  const ids: string[] = [];
  if (p.localId && validos.has(p.localId)) ids.push(p.localId);
  [p.setorVenda1, p.setorVenda2, p.localVenda1, p.localVenda2].forEach((t) => {
    const d = dobrar(t);
    const n = d ? setores.find((x) => dobrar(x.nome) === d) : undefined;
    if (n && !ids.includes(n.id)) ids.push(n.id);
  });
  return ids;
}
/** Alerta de vínculo do produto (Rodrigo, 09/11/2026): sem grupo de mercadorias e/ou sem local da árvore. */
const vinculo = (p: Produto, grupos = gruposMercadoria(), nos: readonly { id: string }[] = nosDosLocais()) =>
  Importacao.alertasDeVinculo(p, grupos, nos);

/* ---------- Consultas comuns ---------- */
const fornecedor = (id: string) => dados.fornecedores.find((f) => f.id === id);
const produto = (id: string) => dados.produtos.find((p) => p.id === id);
const responsavel = (id: string) =>
  PESSOAS_TESTE_REMOVIDAS.has(id)
    ? "Pessoa de teste (removida)"
    : (responsaveis().find((u) => u.id === id) || { nome: "Responsável não encontrado" }).nome;
/** Preço-base vigente (valido_ate nulo). */
const referencia = (produtoId: string) =>
  dados.precosBase.find((p) => p.produtoId === produtoId && !p.ate)?.valor ?? null;

/** Bolinhas: topo 20% de vendas, compras e lucro dos últimos 3 meses. */
function bolinhas() {
  const ativos = dados.produtos.filter((p) => p.status === "ativo");
  const topo = (k: "vendas3m" | "compras3m" | "lucro3m") =>
    topoDoRanking(ativos.map((p) => ({ id: p.id, valor: p[k] })));
  return { vende: topo("vendas3m"), compra: topo("compras3m"), lucro: topo("lucro3m") };
}
/** Siglas ativas das Unidades de Medida: as do servidor; sem cópia no aparelho, as do documento antigo. */
const unidades = () => siglas() || dados.unidades.filter((u) => u.ativa !== false).map((u) => u.sigla);

export function ligarDados() {
  carregar();
  // Mudança feita em outra aba: atualiza a cópia em memória e avisa as telas.
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const novo = documentoGuardado(JSON.parse(e.newValue));
      if (novo) {
        dados = completar(novo);
        avisarCompras(true);
      }
    } catch {
      /* ignora valor inválido */
    }
  });
  // Resumo de produtos atualizado (servidor): remonta a lista das telas mantendo o saldo do aparelho.
  document.addEventListener("cicluz-produtos-mudou", () => {
    if (!Produtos.modoServidor()) return;
    try {
      dados = completar(lerGuardado() || dados);
    } catch {
      dados = completar(dados);
    }
    avisarCompras(true);
  });

  site()["CicluzProdutoImportacao"] = { nosDaArvore: Importacao.nosDaArvore };
  site()["CicluzComprasDados"] = {
    KEY,
    /** Contas ativas da empresa (lidas na hora: chegam do servidor depois de a tela abrir). */
    get RESPONSAVEIS() {
      return responsaveis();
    },
    get dados() {
      return dados;
    },
    get erroLeitura() {
      return erroLeitura;
    },
    transacao,
    novoId,
    agoraIso,
    hojeIso,
    unidades,
    gruposMercadoria,
    gruposPatrimonio,
    arvoreLocais,
    lugaresDoProduto,
    vinculo,
    emModoServidor: Produtos.modoServidor,
    normalizarProduto,
    fornecedor,
    produto,
    responsavel,
    referencia,
    bolinhas,
  };

  // Ao abrir com sessão real: atualiza o resumo de produtos e, se for o caso, faz a transferência (ver acima).
  const avisar = (texto: string) =>
    (site()["CicluzComprasUI"] as { avisar(t: string): void } | undefined)?.avisar(texto);
  setTimeout(() => {
    transferirSePreciso()
      .then((r) => {
        if (!r) return;
        if (r.concluida) return avisar(r.total + " produtos foram para o servidor.");
        const naoForam = r.faltando.concat(r.invalidos);
        const lista = naoForam
          .slice(0, 8)
          .map((x) => x.codigoInterno || x.id)
          .join(", ");
        console.warn("Produtos que não foram para o servidor", r.faltando, r.invalidos);
        avisar(
          naoForam.length +
            " produto(s) não foram para o servidor (" +
            lista +
            "…). Tudo continua neste aparelho como antes; confira os códigos repetidos.",
        );
      })
      .catch((e) => console.warn("Produtos: servidor indisponível; segue com o que está no aparelho", e));
  }, 0);
}
