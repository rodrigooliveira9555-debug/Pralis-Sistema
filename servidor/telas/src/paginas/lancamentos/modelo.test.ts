import { calculadoraInicial, type LancamentoResposta, type PerfilSessao } from "@cicluz/shared";
import { afterEach, describe, expect, it } from "vitest";
import { CHAVE_CONTAS_LIBERADAS, contasDoLado } from "./contasLiberadas";
import {
  aplicarNota,
  divergencia,
  erroDaNota,
  jurosDoFormulario,
  leituraDoItem,
  linhasDaNota,
  montarCorpo,
  novoItem,
  previa,
  sincronizarItem,
  type Contexto,
  type Formulario,
  type ItemTela,
} from "./modelo";

// As contas e conferências da tela de Lançamentos, iguais às de dist/lancamentos/lancamentos.js (que saiu na migração para TypeScript).
const base = (parte: Partial<Formulario> = {}): Formulario => ({
  valor: calculadoraInicial(10000),
  jurosTipo: "",
  jurosValor: "",
  jurosLigado: false,
  totalPago: "",
  dataRef: "2026-12-22",
  docData: "",
  docNumero: "",
  temNumero: false,
  grupoId: "",
  conta: "",
  obs: "Conta de luz",
  temObs: true,
  venc: "2026-12-22",
  realizado: false,
  dataPag: "",
  credorTipo: "fornecedor",
  credorId: "",
  tipoDoc: "",
  forma: "",
  discriminar: false,
  itens: [],
  descontoTipo: "",
  descontoValor: "",
  notaAjuste: "",
  notaValor: "",
  notaTodos: "",
  notaItens: [],
  rec: { ligada: false, frequencia: "mes", repeticoes: "12", dias: [] },
  ...parte,
});
const ctx = (parte: Partial<Contexto> = {}): Contexto => ({
  cat: "despesas",
  criando: true,
  lanc: null,
  podeDp: true,
  podePagar: true,
  revisaoLocal: false,
  ...parte,
});
const item = (parte: Partial<ItemTela>): ItemTela => ({ ...novoItem(), ...parte });
// O R$ do toLocaleString vem com o espaço que não quebra (\u00a0).
const sp = <T>(v: T): T => JSON.parse(JSON.stringify(v).replace(/\\u00a0|\u00a0/g, " ")) as T;
const corpoDe = (r: ReturnType<typeof montarCorpo>) => {
  if ("erro" in r) throw new Error(r.erro);
  return r.corpo;
};

describe("prévia (a conta do servidor)", () => {
  it("valor + juros em % (2% de R$ 100,00 = R$ 2,00)", () => {
    const p = previa("despesas", base({ jurosTipo: "percentual", jurosValor: "2" }), 10000);
    expect(p).toMatchObject({ total: 10200, juros: 200, desconto: 0 });
  });
  it("a soma dos itens tem de bater com o valor; o desconto geral sai do total", () => {
    const f = base({
      discriminar: true,
      itens: [
        item({ descricao: "A", quantidade: "2", valorUnitario: "30" }),
        item({ descricao: "B", valorUnitario: "40" }),
      ],
      descontoTipo: "valor",
      descontoValor: "5,00",
    });
    expect(previa("despesas", f, 10000)).toMatchObject({
      diferenca: 0,
      desconto: 500,
      total: 9500,
      linhas: [6000, 4000],
    });
    expect(previa("despesas", f, 9000).diferenca).toBe(1000);
    // Retirada não tem discriminação.
    expect(previa("retiradas", f, 10000).linhas).toEqual([]);
  });
});

describe("Nova Mercadoria em blocos", () => {
  it("juros = valor total pago − valor, gravado em R$", () => {
    const j = jurosDoFormulario("mercadorias", base({ jurosLigado: true, totalPago: "103,50" }), 10000);
    expect(j).toMatchObject({ tipo: "valor", valor: "3,50", erro: "", calculado: 350 });
    expect(jurosDoFormulario("mercadorias", base({ jurosLigado: true, totalPago: "90,00" }), 10000).erro).toBe(
      "O valor total pago é menor que o valor da mercadoria.",
    );
  });
  it("o desconto do item vira o desconto no total em R$ (valor informado já com o desconto)", () => {
    const it = sincronizarItem(
      item({ descricao: "Farinha", quantidade: "2", valorUnitario: "25", ajuste: "desconto", totalInformado: "45,00" }),
    );
    expect(it).toMatchObject({ descontoTotalTipo: "valor", descontoTotalValor: "5,00", descontoTipo: "" });
    expect(sp(leituraDoItem(it))).toMatchObject({ bruto: 5000, diferenca: "R$ 5,00 · 10,00%", unitario: "R$ 22,50" });
    // Acréscimo não grava desconto (só de tela).
    expect(
      sincronizarItem(item({ valorUnitario: "10", ajuste: "acrescimo", totalInformado: "12" })).descontoTotalTipo,
    ).toBe("");
  });
  it("o desconto da nota em todos os itens vira o desconto geral; acréscimo e alguns itens seguram o salvar", () => {
    const itens = [
      item({ descricao: "A", quantidade: "2", valorUnitario: "25" }),
      item({ descricao: "B", valorUnitario: "50" }),
    ];
    const f = aplicarNota(
      "mercadorias",
      base({ discriminar: true, itens, notaAjuste: "desconto", notaValor: "90,00", notaTodos: "todos" }),
      10000,
    );
    expect(f).toMatchObject({ descontoTipo: "valor", descontoValor: "10,00" });
    const p = previa("mercadorias", f, 10000);
    expect(linhasDaNota(f, p)).toMatchObject({ totalItens: 10000, totalNota: 9000, porcentagem: "10,00% de desconto" });
    // Regra de três: R$ 10,00 em R$ 50 + R$ 50 = R$ 5,00 em cada.
    expect(sp(linhasDaNota(f, p).linhas.map((l) => l.total))).toEqual(["R$ 45,00", "R$ 45,00"]);
    expect(erroDaNota("mercadorias", f, 10000)).toBe("");
    expect(erroDaNota("mercadorias", { ...f, notaTodos: "alguns" }, 10000)).toMatch(/só em alguns itens/);
    expect(erroDaNota("mercadorias", { ...f, notaAjuste: "acrescimo", notaValor: "110,00" }, 10000)).toMatch(
      /acréscimo da nota/,
    );
  });
  it("À vista sem pagamento Realizado não salva", () => {
    expect(divergencia(ctx({ cat: "mercadorias" }), base({ forma: "avista" }), 10000)).toMatch(/À vista/);
    expect(
      divergencia(
        ctx({ cat: "mercadorias" }),
        base({ forma: "avista", realizado: true, dataPag: "2026-12-22" }),
        10000,
      ),
    ).toBe("");
  });
});

describe("salvar (o corpo que vai para a API)", () => {
  it("valor só fechado com =; sem valor pede o valor", () => {
    expect(montarCorpo(ctx(), base({ valor: calculadoraInicial() }))).toEqual({ erro: "Informe o valor." });
    const aberto = { ...calculadoraInicial(), atual: "1250" };
    expect(montarCorpo(ctx(), base({ valor: aberto }))).toEqual({ erro: "Clique em = para fechar o valor." });
  });
  it("Despesa: o mesmo corpo da tela antiga, com o credor Colaborador para quem tem o DP", () => {
    const c = corpoDe(
      montarCorpo(
        ctx(),
        base({ valor: calculadoraInicial(1250), credorTipo: "colaborador", credorId: "c1", conta: "CNT Cofre" }),
      ),
    );
    expect(c).toEqual({
      dataReferencia: "2026-12-22",
      dataVencimento: "2026-12-22",
      dataPagamento: null,
      observacao: "Conta de luz",
      valorOriginal: "12.50",
      jurosTipo: null,
      jurosValorInformado: null,
      contaNome: "CNT Cofre",
      grupoId: null,
      numeroDocumentoFiscal: null,
      dataDocumentoFiscal: null,
      itens: [],
      descontoGeralTipo: null,
      descontoGeralValor: null,
      credor: { tipo: "colaborador", id: "c1" },
    });
    // Sem o DP: o credor não vai.
    expect(
      corpoDe(montarCorpo(ctx({ podeDp: false }), base({ credorTipo: "colaborador", credorId: "c1" }))),
    ).not.toHaveProperty("credor");
  });
  it("Retirada: vencimento = data do lançamento; grupo da Classificação; sem discriminação", () => {
    const c = corpoDe(
      montarCorpo(
        ctx({ cat: "retiradas" }),
        base({
          dataRef: "2026-12-20",
          venc: "2026-12-31",
          grupoId: "ret-g1",
          discriminar: true,
          itens: [item({ descricao: "X", valorUnitario: "1" })],
        }),
      ),
    );
    expect(c).toMatchObject({ dataVencimento: "2026-12-20", grupoId: "ret-g1", itens: [] });
  });
  it("itens: a linha com erro e a soma que não bate", () => {
    const f = base({ discriminar: true, itens: [item({ descricao: "", valorUnitario: "10" })] });
    expect(montarCorpo(ctx(), f)).toEqual({ erro: "Linha 1: descreva o item.", linhaComErro: 1 });
    const g = base({ discriminar: true, itens: [item({ descricao: "A", valorUnitario: "10" })] });
    expect(montarCorpo(ctx(), g)).toEqual({ erro: "A soma dos itens não bate com o valor. Ajuste e salve de novo." });
  });
  it("recorrência só na criação; edição manda o atualizadoEm", () => {
    const rec = { ligada: true, frequencia: "semana", repeticoes: "4", dias: [1, 3] };
    expect(corpoDe(montarCorpo(ctx(), base({ rec })))["recorrencia"]).toEqual({
      frequencia: "semana",
      repeticoes: 4,
      diasSemana: [1, 3],
    });
    const lanc = { atualizadoEm: "2026-12-01T10:00:00.000Z", grupoId: "g9" } as LancamentoResposta;
    const c = corpoDe(montarCorpo(ctx({ criando: false, lanc }), base({ rec })));
    expect(c).toMatchObject({ atualizadoEmBase: "2026-12-01T10:00:00.000Z", grupoId: "g9" });
    expect(c).not.toHaveProperty("recorrencia");
  });
  it("Mercadoria: observação só com 'Tem observação' em Sim", () => {
    expect(montarCorpo(ctx({ cat: "mercadorias" }), base({ temObs: false }))).toEqual({
      erro: 'Informe a observação: marque "Tem observação" em Sim e escreva (o servidor ainda exige).',
    });
  });
});

describe("contas liberadas (Acesso por Tela, resultado do site nesta aba)", () => {
  const perfil = (papel: string, usuarioId = "u1") => ({ papel, usuarioId }) as unknown as PerfilSessao;
  const guardar = (v: unknown) => sessionStorage.setItem(CHAVE_CONTAS_LIBERADAS, JSON.stringify(v));
  const armazem = new Map<string, string>();
  (globalThis as { sessionStorage?: Storage }).sessionStorage = {
    getItem: (k: string) => armazem.get(k) ?? null,
    setItem: (k: string, v: string) => void armazem.set(k, v),
    removeItem: (k: string) => void armazem.delete(k),
    clear: () => armazem.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  afterEach(() => armazem.clear());
  const nomes = ["CNT A", "CNT B", "CNT C"];
  it("administrador vê todas", () =>
    expect(contasDoLado(perfil("administrador"), nomes, "o")).toEqual({ contas: nomes, semDados: false }));
  it("sem o resultado do site: nenhuma, e o aviso para abrir pelo menu", () =>
    expect(contasDoLado(perfil("usuario"), nomes, "o", "CNT C")).toEqual({ contas: ["CNT C"], semDados: true }));
  it("o lado de cada um; null = todas; de outra pessoa não vale", () => {
    guardar({ usuarioId: "u1", lados: { o: ["CNT B"], d: null } });
    expect(contasDoLado(perfil("usuario"), nomes, "o").contas).toEqual(["CNT B"]);
    expect(contasDoLado(perfil("usuario"), nomes, "d").contas).toEqual(nomes);
    expect(contasDoLado(perfil("usuario", "u2"), nomes, "o").semDados).toBe(true);
  });
});
