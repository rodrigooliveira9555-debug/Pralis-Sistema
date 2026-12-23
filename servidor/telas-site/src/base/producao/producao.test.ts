import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarArmazemDoPatrimonio } from "./armazem.ts";
import type { BemDoSite, BensDoServidor } from "./bens-servidor.ts";
import { criarMenuDaProducao } from "./menu.ts";
import { criarServicoDoPatrimonio } from "./patrimonio.ts";
import { corpoDoLote, depoisDoLote, type Guardado } from "./pedidos-agendados.ts";

// O armazém do Patrimônio (os casos de tests/producao-armazem.cjs, do site antigo), o nome da máquina, o menu e a fila dos pedidos.
// Dados fictícios.
const CHAVE = "cicluz-patrimonio-v1";
const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  vi.stubGlobal("window", { addEventListener: () => {} });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const bem = (x: Partial<BemDoSite> & { id: string }) =>
  ({ ativo: true, situacaoPatrimonial: "ativo", ...x }) as BemDoSite;
function montar(documento: object, conectado = true) {
  guardado.set(CHAVE, JSON.stringify(documento));
  let bens = [bem({ id: "bem-1", nome: "FORNO" })];
  const gravados: { antes: BemDoSite[]; depois: BemDoSite[] }[] = [];
  const servidor = {
    MARCA: "bensNoServidor",
    ativo: (d: Record<string, unknown> | null) => Boolean(d?.["bensNoServidor"]),
    lista: () => structuredClone(bens),
    podeGravar: () => conectado,
    motivo: () => "Sem conexão com o servidor",
    gravar: (antes: BemDoSite[], depois: BemDoSite[]) => {
      gravados.push(structuredClone({ antes, depois }));
      bens = structuredClone(depois);
    },
    ligar: () => {},
    atualizar: async () => {},
  } as unknown as BensDoServidor;
  const doc = () => JSON.parse(guardado.get(CHAVE)!) as { bens: BemDoSite[]; tipos: { id: string }[] };
  return { armazem: criarArmazemDoPatrimonio(servidor), gravados, doc };
}
const NO_SERVIDOR = {
  versao: 1,
  bensNoServidor: "2026-12-02",
  bens: [{ id: "bem-velho", nome: "ANTIGO" }],
  tipos: [{ id: "t1", nome: "Forno" }],
};

describe("armazém do Patrimônio, com os bens no servidor", () => {
  it("as telas veem os bens do servidor; os antigos do documento ficam guardados", () => {
    const { armazem, doc } = montar(NO_SERVIDOR);
    expect(armazem.noServidor).toBe(true);
    expect(armazem.dados.bens.map((b) => b.id)).toEqual(["bem-1"]);
    expect(doc().bens).toEqual(NO_SERVIDOR.bens);
  });
  it("tipo novo é salvo no documento e não manda bem nenhum", () => {
    const { armazem, gravados, doc } = montar(NO_SERVIDOR);
    expect(armazem.transacao((d) => void d.tipos.push({ id: "t2", nome: "Masseira" }))).toBe(true);
    expect(doc().tipos.map((t) => t.id)).toEqual(["t1", "t2"]);
    expect(doc().bens).toEqual(NO_SERVIDOR.bens);
    expect(gravados).toEqual([]);
  });
  it("bem mudado vai para o servidor, com o antes e o depois, e não para o documento", () => {
    const { armazem, gravados, doc } = montar(NO_SERVIDOR);
    expect(armazem.transacao((d) => void (d.bens[0]!.nome = "FORNO TURBO"))).toBe(true);
    expect(gravados.map((g) => [g.antes[0]!.nome, g.depois[0]!.nome])).toEqual([["FORNO", "FORNO TURBO"]]);
    expect(armazem.dados.bens[0]!.nome).toBe("FORNO TURBO");
    expect(doc().bens).toEqual(NO_SERVIDOR.bens);
  });
  it("erro no meio volta tudo: nada no documento, na tela nem no servidor", () => {
    const { armazem, gravados } = montar(NO_SERVIDOR);
    const antes = guardado.get(CHAVE);
    const r = armazem.transacao((d) => {
      d.tipos.push({ id: "t3", nome: "X" });
      d.bens[0]!.nome = "PELA METADE";
      throw new Error("falhou");
    });
    expect(r).toBe(false);
    expect(guardado.get(CHAVE)).toBe(antes);
    expect(armazem.dados.tipos.map((t) => t.id)).toEqual(["t1"]);
    expect(armazem.dados.bens[0]!.nome).toBe("FORNO");
    expect(gravados).toEqual([]);
  });
  it("sem conexão não grava e diz por quê", () => {
    const { armazem, gravados } = montar(NO_SERVIDOR, false);
    expect(armazem.transacao((d) => void (d.bens[0]!.nome = "X"))).toBe(false);
    expect(armazem.motivoFalha).toContain("Sem conexão");
    expect(gravados).toEqual([]);
  });
});

it("sem a marca, os bens moram no documento, como antes", () => {
  const { armazem, gravados, doc } = montar({ versao: 1, bens: [{ id: "bem-velho", nome: "ANTIGO" }], tipos: [] });
  expect([armazem.noServidor, armazem.dados.bens[0]!.id]).toEqual([false, "bem-velho"]);
  armazem.transacao((d) => void (d.bens[0]!.nome = "MUDOU"));
  expect(doc().bens[0]!.nome).toBe("MUDOU");
  expect(gravados).toEqual([]);
});
it("documento ilegível: não grava por cima", () => {
  guardado.set(CHAVE, "{quebrado");
  const servidor = { ativo: () => false, lista: () => [], ligar: () => {} } as unknown as BensDoServidor;
  const armazem = criarArmazemDoPatrimonio(servidor);
  expect(armazem.transacao((d) => void d.bens.push(bem({ id: "x" })))).toBe(false);
  expect(guardado.get(CHAVE)).toBe("{quebrado");
});

describe("nome da máquina e equipamentos", () => {
  const servico = () => {
    const { armazem } = montar({
      versao: 1,
      tipos: [],
      bens: [
        bem({ id: "pc1", nome: "PC 1", nomeMaquina: "TNP-PC-1", tipoId: "t-pc", subgrupoRetId: "ret-g0s2" }),
        bem({ id: "pc2", nome: "PC 2", nomeMaquina: "TNP-PC-2" }),
        bem({ id: "velho", nome: "PC VELHO", situacaoPatrimonial: "baixado" }),
      ],
    });
    return { armazem, s: criarServicoDoPatrimonio(armazem, (id) => "tipo " + id) };
  };
  it("troca o nome, arruma os espaços e registra no histórico", () => {
    const { armazem, s } = servico();
    expect(s.definirNomeMaquina("pc2", "  TNP-PC   9 ")).toEqual({ ok: true });
    expect(s.nomeDaMaquina("pc2")).toBe("TNP-PC 9");
    expect(armazem.dados.bens[1]!["historico"]).toMatchObject([{ campos: ["nomeMaquina"] }]);
  });
  it("recusa nome de outro bem e bem que não existe", () => {
    const { s } = servico();
    expect(s.definirNomeMaquina("pc2", "tnp-pc-1").ok).toBe(false);
    expect(s.nomeDaMaquina("pc2")).toBe("TNP-PC-2");
    expect(s.definirNomeMaquina("nada", "X").ok).toBe(false);
  });
  it("para escolher, só os bens em uso, mais o já escolhido", () => {
    const { s } = servico();
    expect(s.bensParaEquipamento().map((b) => b.id)).toEqual(["pc1", "pc2"]);
    expect(s.bensParaEquipamento("velho").map((b) => [b.id, b.ativo])).toEqual([
      ["pc1", true],
      ["pc2", true],
      ["velho", false],
    ]);
    expect(s.bensParaEquipamento()[0]).toMatchObject({ nomeMaquina: "TNP-PC-1", tipo: "tipo t-pc" });
  });
});

it("menu: cada cartão no lugar do vídeo do Rodrigo e abrindo a tela nova", () => {
  const abertas: string[] = [];
  vi.stubGlobal("window", {
    CicluzComprasUI: { ICONES: {}, svg: (d: string) => d, abrirTelaNova: (c: string) => void abertas.push(c) },
  });
  const m = criarMenuDaProducao();
  const nomes = (l: string[][]) => l.map((c) => c[0]);
  expect(nomes(m.cards() as string[][])).toEqual([
    "MER - Agenda de Produção",
    "MER - Pedidos de Produção",
    "MER - Mapa de Produção",
    "MER - Abastecimento",
    "MER - Estoque de Horário do Dia",
    "MER - Estoque em Cascata",
  ]);
  expect(nomes(m.relatorioCards() as string[][])).toEqual(["MER - Produção"]);
  expect(nomes(m.cadastroCards() as string[][])).toEqual([
    "MER - Produção do Produto",
    "MER - Estoques de Horário",
    "MER - Ficha Técnica de Produtos",
    "MER - Parâmetros de Custo",
    "MER - Locais de Produção",
    "MER - Ingredientes Ficha Técnica / Tabela TACO",
  ]);
  const todos = [...m.cards(), ...m.relatorioCards(), ...m.cadastroCards()].map((c) => c[2]!.replace("producao:", ""));
  for (const id of [...todos, "patrimonio", "tipos-patrimonio"]) m.abrir(id);
  expect(abertas).toHaveLength(todos.length + 2);
  expect(abertas.every((c) => c.startsWith("/novo/"))).toBe(true);
  m.abrir("nao-existe");
  expect(abertas).toHaveLength(todos.length + 2);
});

describe("fila dos pedidos que ficou no aparelho", () => {
  const g = (): Guardado => ({
    agendas: [{ id: "a" }],
    ocorrencias: [{ id: "o1" }, { id: "o2" }],
    pedidos: [{ id: "p", numero: 1 }],
    ordens: [{ id: "op", numero: 1 }],
    versoes: { "agendas:a": 3, "ocorrencias:o1": 1 },
    fila: [["agendas:a", "ocorrencias:o1", "ocorrencias:o2", "pedidos:p", "ordens:op", "pedidos:sumiu"], ["pedidos:p"]],
  });
  it("monta o lote com a versão conhecida (nulo = novo); ocorrência que já foi não vai de novo", () => {
    expect(corpoDoLote(g(), g().fila![0]!)).toEqual({
      agendas: [{ registro: { id: "a" }, versao: 3 }],
      ocorrencias: [{ id: "o2" }],
      pedidos: [{ registro: { id: "p", numero: 1 }, versao: null }],
      ordens: [{ registro: { id: "op", numero: 1 }, versao: null }],
    });
  });
  it("aceito o lote: guarda versões e o número que o servidor deu, e segue para o próximo da fila", () => {
    const antes = g();
    const r = depoisDoLote(antes, corpoDoLote(antes, antes.fila![0]!), {
      agendas: [{ id: "a", versao: 4 }],
      pedidos: [{ id: "p", versao: 1, numero: 7 }],
      ordens: [{ id: "op", versao: 1, numero: null }],
    });
    expect(r.fila).toEqual([["pedidos:p"]]);
    expect(r.versoes).toEqual({
      "agendas:a": 4,
      "ocorrencias:o1": 1,
      "ocorrencias:o2": 1,
      "pedidos:p": 1,
      "ordens:op": 1,
    });
    expect([r.pedidos![0]!.numero, r.ordens![0]!.numero]).toEqual([7, 1]);
    expect(corpoDoLote(r, r.fila![0]!).pedidos).toEqual([{ registro: { id: "p", numero: 7 }, versao: 1 }]);
  });
});
