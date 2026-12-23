import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { menuTree } from "./arvore.ts";
import { menuCardsOf } from "./cartoes.ts";
import { corDoCartao, desenhoDoCartao } from "./desenho-do-cartao.ts";
import { abrirDestino, type Toque } from "./destinos.ts";
import { showTiGroup } from "./grupos.ts";
import { dollar, glyph, icons, marcaDaOrigem, moneyMark } from "./icones.ts";
import { telaIcone } from "./icones-cartoes.ts";
import { menuBack, menuColor, menuCrumb, rotuloMenu, sections } from "./secoes.ts";

const chamadas: unknown[][] = [];
const anota =
  (nome: string) =>
  (...args: unknown[]) =>
    void chamadas.push([nome, ...args]);
/** Um módulo de mentira: cada lista de cartões diz de onde veio. */
const modulo = (nome: string) => ({
  cards: (s?: string) => [[nome + ".cards" + (s ? ":" + s : ""), "", "x"]],
  cadastroCards: () => [[nome + ".cadastro", "", "x"]],
  estoqueCards: () => [[nome + ".estoque", "", "x"]],
  relatorioCards: () => [[nome + ".relatorio", "", "x"]],
  cardsDeVendas: () => [[nome + ".vendas", "", "x"]],
  icone: (alvo: string) => "<" + nome + " " + alvo + ">",
  abrir: anota(nome + ".abrir"),
  irPara: anota(nome + ".irPara"),
});
const NOMES = [
  "Compras",
  "Producao",
  "Caixa",
  "VendasPdv",
  "CartaoApi",
  "ComandasCreare",
  "ExtratoTnp",
  "Conplus",
  "Acessos",
  "Desenvolvimento",
  "Lancamentos",
  "Transferencias",
];
beforeEach(() => {
  chamadas.length = 0;
  vi.stubGlobal("window", {
    ...Object.fromEntries(NOMES.map((n) => ["Cicluz" + n, modulo(n)])),
    CicluzComprasUI: { COR: "#22c55e", ICONES: { compras: "c", estoque: "e" } },
    groupConfig: { despesas: { color: "#d00" }, mercadorias: {}, retiradas: { color: "#00f" } },
    openSection: anota("openSection"),
    showTiGroup: anota("showTiGroup"),
    showConfig: anota("showConfig"),
    showUniforms: anota("showUniforms"),
    route: anota("route"),
  });
});
afterEach(() => vi.unstubAllGlobals());

const titulos = (menu: number, secao: string, tipo = "tree") => menuCardsOf(menu, secao, tipo).map((c) => c[0]);

describe("menus e nomes", () => {
  it("as listas por posição têm um item por menu", () => {
    expect(sections).toHaveLength(8);
    expect(menuColor).toHaveLength(8);
    expect(glyph.map((g) => icons[g]).every(Boolean)).toBe(true);
    expect(sections.map(([nome]) => nome)).not.toContain("Gestão de Pessoas");
  });

  it("todo submenu de menuTree existe em sections", () => {
    for (const [i, secoes] of Object.entries(menuTree))
      for (const secao of Object.keys(secoes)) expect(sections[Number(i)]![1]).toContain(secao);
  });

  it("caminho e rótulo mostrado", () => {
    expect(menuCrumb(2, "API")).toBe("Saídas · Despesas / API");
    expect(menuCrumb(2, "Cadastros Geral Colaboradores", "Tela")).toBe(
      "Saídas · Despesas / Cadastros Geral Colaboradores / Tela",
    );
    expect(rotuloMenu("Entradas / Lançamentos / Lançamentos Produção")).toBe(
      "Entradas / Criar / Lançar / Criar / Lançar Produção",
    );
    expect(rotuloMenu("Relatórios")).toBe("Relatórios");
    expect(rotuloMenu(undefined)).toBe("");
  });

  it("voltar usa a versão de openSection que vale na hora", () => {
    const voltar = menuBack(2, "Cadastros Geral Colaboradores");
    (window as unknown as { openSection: unknown }).openSection = anota("embrulhada");
    voltar();
    expect(chamadas).toEqual([
      ["embrulhada", "Saídas · Despesas / Custos", "Cadastros Geral Colaboradores", "tree", "#ef4444"],
    ]);
  });
});

describe("cartões por submenu", () => {
  it("junta os fixos com os dos módulos, nesta ordem", () => {
    expect(titulos(0, "Lançamentos")).toEqual(["Caixa.vendas"]);
    expect(titulos(0, "Relatórios")).toEqual(["VND - Vendas", "Caixa.cards:relatorios"]);
    expect(titulos(0, "API")).toEqual(["VendasPdv.cards", "CartaoApi.cards", "ComandasCreare.cards"]);
    expect(titulos(1, "API")).toEqual(["ExtratoTnp.cards"]);
    expect(titulos(2, "API")).toEqual(["Conplus.cards"]);
    expect(titulos(3, "Lançamentos")).toEqual(["MER - Mercadorias", "Compras.cards"]);
    expect(titulos(3, "Lançamentos Produção")).toEqual(["Producao.cards"]);
    expect(titulos(3, "Relatórios")).toEqual(["MER - Mercadorias", "MER - Pedidos", "Producao.relatorio"]);
    expect(titulos(3, "Cadastros Geral")).toEqual(["MER - Grupos de Mercadorias", "Compras.cadastro"]);
    expect(titulos(3, "Cadastros Geral Produção")).toEqual(["Producao.cadastro"]);
    expect(titulos(3, "Estoques")).toEqual(["Compras.estoque"]);
    expect(titulos(6, "Senhas")).toEqual(["Acessos.cards:Senhas"]);
    expect(titulos(7, "X")).toEqual(["Acessos.cards:X", "Desenvolvimento.cards:X"]);
    expect(titulos(2, "Cadastros Geral Colaboradores")).toHaveLength(14);
  });

  it("subgrade de grupos, submenu vazio e menu desconhecido", () => {
    expect(titulos(-1, "Grupos", "ti-groups")).toHaveLength(9);
    expect(titulos(2, "Lançamentos", "empty")).toEqual([]);
    expect(titulos(-1, "Nada")).toEqual([]);
  });

  it("o alvo sem tela própria sai da lista e do título, com o acento virando traço", () => {
    expect(menuTree[1]!["Lançamentos"]).toEqual([["CNT - Transferências", "", "vz-lan-cnt-transfere-ncias"]]);
    expect(menuTree[4]!["Estoque"]).toEqual([["RET - Grupo Patrimônio", "", "vz-est-ret-grupo-patrimo-nio"]]);
  });
});

describe("ícone e cor do cartão", () => {
  const cartao = (menu: number, secao: string, titulo: string, alvo: string, posicao = 1) =>
    desenhoDoCartao({ menu, secao, titulo, alvo, posicao }, "HERDADO");

  it("o ícone escrito vence; Relatórios sem ícone escrito herda; o primeiro de Lançamentos mostra a sigla", () => {
    expect(cartao(1, "Cadastros Geral", "CNT - Grupos de Contas", "ti-contas")).toContain(">CNT<");
    expect(cartao(2, "Relatórios", "DES - Uniformes", "vz-rel-des-uniformes")).toContain(telaIcone.uniformes);
    expect(cartao(3, "Relatórios", "MER - Mercadorias", "vz-rel-mer-mercadorias")).toBe("HERDADO");
    expect(cartao(2, "Lançamentos", "DES - Despesas", "vz-lan-des-despesas", 0)).toContain(">DES<");
    expect(cartao(2, "Lançamentos", "DES - Outro", "qualquer")).toBe("HERDADO");
    expect(cartao(0, "Lançamentos", "VND - Outro", "caixa:x")).toContain(">VND<");
  });

  it("sem ícone escrito, vale o do alvo", () => {
    expect(cartao(-1, "Grupos", "x", "ti-contas")).toBe(moneyMark(1));
    expect(cartao(-1, "Grupos", "x", "ti-retiradas")).toBe(moneyMark(2));
    expect(cartao(3, "x", "x", "compras:produtos")).toBe(moneyMark(2));
    expect(cartao(3, "x", "x", "compras:pedido")).toBe("<Compras compras:pedido>");
    expect(cartao(3, "x", "x", "producao:mapa")).toBe("<Producao producao:mapa>");
    expect(cartao(7, "x", "x", "desenvolvimento:quadro")).toContain("<Desenvolvimento quadro>");
    expect(cartao(5, "x", "x", "salary-update")).toContain(dollar);
    expect(cartao(6, "x", "x", "acessos:usuarios")).toBe("HERDADO");
    expect([0, 1, 2, 5].map(marcaDaOrigem)).toEqual([0, 1, 2, 3].map(moneyMark));
  });

  it("cor", () => {
    expect(corDoCartao("compras:clientes-vnd", "menu")).toBe("menu");
    expect(corDoCartao("compras:fornecedores-des", "menu")).toBe("#d00");
    expect(corDoCartao("compras:produtos", "menu")).toBe("#22c55e");
    expect(corDoCartao("producao:mapa", "menu")).toBe("#22c55e");
    expect(corDoCartao("asset", "menu")).toBe("#00f");
    expect(corDoCartao("ti-despesas", "menu")).toBe("#d00");
    expect(corDoCartao("ti-contas", "menu")).toBe("#f97316");
    expect(corDoCartao("uniforms", "menu")).toBe("menu");
  });
});

describe("o que cada cartão abre", () => {
  const abre = (alvo: string): unknown[][] => {
    chamadas.length = 0;
    const toque: Toque = { pai: "Pai", secao: "Seção", cor: "#111", titulo: "Título", alvo, icone: "ICONE" };
    abrirDestino(toque);
    return [...chamadas];
  };

  it.each([
    ["ti-groups", ["openSection", "Pai", "Grupos", "ti-groups", "#111"]],
    ["ti-tipos-venda", ["showTiGroup", "tipos-venda", "Título", "ICONE"]],
    ["config-area", ["showConfig", "area", "Seção"]],
    ["uniforms-stock", ["showUniforms", "stock"]],
    ["asset-tipos", ["Producao.abrir", "tipos-patrimonio"]],
    ["vz-lan-cnt-transfere-ncias", ["Transferencias.abrir"]],
    ["vz-lan-ret-retiradas", ["Lancamentos.abrir", "retiradas"]],
    ["compras:pedido", ["Compras.abrir", "pedido"]],
    ["comandas-creare:painel", ["ComandasCreare.abrir", "painel"]],
    ["reports", ["route", "reports"]],
  ])("%s", (alvo, esperado) => expect(abre(alvo)).toEqual([esperado]));

  it("showTiGroup daqui só cuida das contas", () => {
    showTiGroup("contas");
    showTiGroup("despesas");
    expect(chamadas).toEqual([["Lancamentos.irPara", "/novo/grupos-contas"]]);
  });
});
