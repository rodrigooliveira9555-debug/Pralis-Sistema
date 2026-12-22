import { describe, expect, it } from "vitest";
import {
  abaMarcada,
  abas,
  agrupar,
  atalhoDoPeriodo,
  avisos,
  comSinal,
  csv,
  dataCurta,
  diaLongo,
  erroDoPeriodo,
  estaFiltrado,
  faixa,
  faixasDosAtalhos,
  filtrados,
  filtroVazio,
  filtrosEmUso,
  hora,
  lerValor,
  linhaDoLancamento,
  mensagemErro,
  moeda,
  nomeCategoria,
  nomeConta,
  nomeDoCsv,
  nomeForma,
  nomeOperacao,
  opcoes,
  parteDaBarra,
  periodoCurto,
  porDia,
  rodapeDaBarra,
  somar,
  textoSincronia,
  todos,
  top,
} from "./regras.ts";
import type { Conta, Lancamento } from "./tipos.ts";

// As contas do Open Finance, portadas iguais de dist/extrato-tnp/dados.js. Os primeiros casos são os do antigo tests/extrato-tnp-dados.cjs.

const nbsp = (t: string) => t.replace(/\u00a0/g, " ");
const l = (id: string, valor: number, extra: Partial<Lancamento> = {}): Lancamento => ({
  transacaoId: id,
  contaId: "c1",
  data: "2026-11-24T00:00:00.000Z",
  dia: "2026-11-24",
  descricao: "LANC " + id,
  valorCentavos: valor,
  tipo: valor < 0 ? "DEBIT" : "CREDIT",
  situacao: "POSTED",
  saldoCentavos: null,
  operacao: "PIX",
  categoria: "Groceries",
  contraparte: null,
  detalhes: {},
  ...extra,
});
const dados = {
  dias: [
    {
      dia: "2026-11-24",
      entradas: 0,
      saidas: 0,
      lancamentos: [
        l("a", 10000, { contraparte: "CLIENTE JOSÉ" }),
        l("b", -2500, {
          operacao: "BOLETO",
          categoria: "Electricity",
          detalhes: { documento: { tipo: "CNPJ", numero: "11.222.333/0001-44" } },
        }),
        l("c", -1000, { situacao: "PENDING" }),
      ],
    },
  ],
};
const conta = (o: Partial<Conta>): Conta => ({
  contaId: "c1",
  tipo: "BANK",
  subtipo: "CHECKING_ACCOUNT",
  nome: "CONTA",
  numero: null,
  saldoCentavos: 0,
  saldoLidoEm: null,
  detalhes: {},
  ...o,
});

describe("tests/extrato-tnp-dados.cjs (o teste antigo)", () => {
  it("conta: pendente fora dos totais; cartão: pendente (fatura aberta) entra", () => {
    expect(somar(todos(dados))).toEqual({ entradas: 10000, saidas: -2500, liquido: 7500, quantidade: 3, pendentes: 1 });
    expect(somar(todos(dados), true).saidas).toBe(-3500);
  });
  it("busca sem acento e por CNPJ; tipo; operação; categoria; faixa de valor", () => {
    const f = filtroVazio();
    expect(filtrados(dados, { ...f, busca: "jose" }).map((x) => x.transacaoId)).toEqual(["a"]);
    expect(filtrados(dados, { ...f, busca: "11.222.333" }).map((x) => x.transacaoId)).toEqual(["b"]);
    expect(filtrados(dados, { ...f, tipo: "saida" }).map((x) => x.transacaoId)).toEqual(["b", "c"]);
    expect(filtrados(dados, { ...f, operacao: "BOLETO" }).map((x) => x.transacaoId)).toEqual(["b"]);
    const faixaDeValor = { ...f, valorMin: "20", valorMax: "50,00" };
    expect(filtrados(dados, faixaDeValor).map((x) => x.transacaoId)).toEqual(["b"]);
    expect(filtrosEmUso(faixaDeValor)).toBe(2);
    expect(lerValor("1.234,56")).toBe(123456);
    expect(lerValor("abc")).toBe(null);
  });
  it("agrupar: só lançados na conta; no cartão, os pendentes também", () => {
    expect(agrupar(todos(dados), "categoria", -1).map((g) => [g.id, g.total])).toEqual([["Electricity", 2500]]);
    expect(agrupar(todos(dados), "categoria", -1, true).map((g) => [g.id, g.total])).toEqual([
      ["Electricity", 2500],
      ["Groceries", 1000],
    ]);
  });
  it("nomes em português e CSV para o Excel (ponto e vírgula, vírgula decimal, BOM)", () => {
    expect(nomeCategoria("Electricity")).toBe("Energia elétrica");
    expect(nomeOperacao("TARIFA_SERVICOS_AVULSOS")).toBe("Tarifa avulsa");
    expect(nomeConta(conta({ tipo: "CREDIT", nome: "CAIXA VISA EMPRESARIAL", detalhes: { bandeira: "VISA" } }))).toBe(
      "Cartão VISA",
    );
    const texto = csv(todos(dados), [conta({})]);
    expect(texto.startsWith("\ufeffData;Hora;Conta;")).toBe(true);
    expect(texto).toContain("24/11/26;;Corrente;LANC b;Boleto;Energia elétrica;;11.222.333/0001-44;;;-25,00;Lançado");
    // Texto do banco que parece fórmula sai com apóstrofo (não roda no Excel); o valor negativo continua número.
    const perigoso = csv([l("x", -100, { descricao: '=HYPERLINK("http://mal")', contraparte: "+55 golpe" })], []);
    expect(perigoso).toContain(`;"'=HYPERLINK(""http://mal"")";`);
    expect(perigoso).toContain(";'+55 golpe;");
    expect(perigoso).toContain(";-1,00;");
  });
});

describe("dinheiro, datas e nomes", () => {
  it("moeda e sinal", () => {
    expect(nbsp(moeda(123456))).toBe("R$ 1.234,56");
    expect(nbsp(comSinal(-1290))).toBe("−R$ 12,90");
    expect(nbsp(comSinal(0))).toBe("+R$ 0,00");
  });
  it("lerValor aceita o campo com a máscara do site (R$ 1.234,56) e recusa negativo", () => {
    expect(lerValor("R$ 1.234,56")).toBe(123456);
    expect(lerValor("12.50")).toBe(1250);
    expect(lerValor("")).toBe(null);
    expect(lerValor("-5")).toBe(null);
  });
  it("hora: meia-noite UTC não tem hora; o resto no fuso de São Paulo", () => {
    expect(hora("2026-12-11T00:00:00.000Z")).toBe("");
    expect(hora("2026-12-11T13:20:00.000Z")).toBe("10:20");
    expect(hora(null)).toBe("");
  });
  it("datas curtas e o dia por extenso", () => {
    expect(dataCurta("2026-12-20")).toBe("20/12/26");
    expect(dataCurta(null)).toBe("—");
    expect(diaLongo("2026-12-11")).toBe("sexta-feira, 11/12");
    expect(periodoCurto("2026-12-06", "2026-12-12")).toBe("06/12 a 12/12");
    expect(periodoCurto("2026-12-12", "2026-12-12")).toBe("12/12");
  });
  it("nomes que não estão na lista aparecem como vieram (legíveis); vazio tem nome", () => {
    expect(nomeOperacao("OPERACAO_SEM_NOME_AINDA")).toBe("Operacao sem nome ainda");
    expect(nomeOperacao(null)).toBe("Sem operação");
    expect(nomeCategoria("Algo novo")).toBe("Algo novo");
    expect(nomeCategoria(null)).toBe("Sem categoria");
    expect(nomeForma("TEF")).toBe("Transferência entre contas");
    expect(nomeForma(undefined)).toBe("");
    expect(nomeOperacao("toString")).toBe("Tostring");
  });
  it("nome curto da conta", () => {
    expect(nomeConta(conta({ subtipo: "SAVINGS_ACCOUNT" }))).toBe("Poupança");
    expect(nomeConta(conta({}))).toBe("Corrente");
    expect(nomeConta(conta({ tipo: "CREDIT", nome: "BRADESCO ELO" }))).toBe("Cartão ELO");
  });
});

describe("a tela", () => {
  it("abas: Contas só com mais de uma conta bancária; com uma, a aba dela é a visão sem filtro", () => {
    const duas = abas([
      conta({ contaId: "c1", nome: "CC", numero: "1" }),
      conta({ contaId: "c2", subtipo: "SAVINGS_ACCOUNT", nome: "PP" }),
    ]);
    expect(duas.map((a) => [a.id, a.rotulo, a.dica])).toEqual([
      ["", "Contas", "Conta corrente e poupança somadas"],
      ["c1", "Corrente", "CC · 1"],
      ["c2", "Poupança", "PP"],
    ]);
    const uma = abas([conta({ contaId: "c1" }), conta({ contaId: "k", tipo: "CREDIT", nome: "CAIXA ELO" })]);
    expect(uma.map((a) => a.id)).toEqual(["", "k"]);
    expect(abaMarcada(uma, "")).toBe("");
    const soCartao = abas([conta({ contaId: "k", tipo: "CREDIT", nome: "X" })]);
    expect(abaMarcada(soCartao, "")).toBe("k");
    expect(abaMarcada([], "")).toBe(undefined);
  });
  it("faixa e avisos", () => {
    expect(faixa({ conexoes: [] }).titulo).toBe("Banco ainda não lido");
    const f = faixa({
      conexoes: [
        {
          instituicao: "X",
          situacao: "",
          atualizadoNaPluggy: null,
          consentimentoExpira: "2026-12-30T12:00:00Z",
          erro: null,
        },
      ],
    });
    expect(f.titulo).toBe("Banco lido em —");
    expect(f.texto).toMatch(/vale até 30\/12\/2026\.$/);
    const agora = Date.parse("2026-12-12T18:00:00Z");
    expect(
      avisos(
        {
          conexoes: [
            {
              instituicao: "Caixa",
              situacao: "",
              atualizadoNaPluggy: null,
              consentimentoExpira: "2026-12-01T00:00:00Z",
              erro: "Erro",
            },
          ],
          ultimaBusca: { em: null, ok: false },
        },
        agora,
      ),
    ).toEqual([
      "A conexão Caixa está com erro: Erro",
      "A autorização do Meu Pluggy vence em 0 dias. Renove para o extrato não parar.",
      "A última busca do coletor falhou (—).",
    ]);
    expect(
      avisos(
        {
          conexoes: [
            {
              instituicao: "C",
              situacao: "",
              atualizadoNaPluggy: null,
              consentimentoExpira: "2027-02-01T00:00:00Z",
              erro: null,
            },
          ],
          ultimaBusca: null,
        },
        agora,
      ),
    ).toEqual([]);
  });
  it("período: atalhos, o atalho marcado e o erro", () => {
    const f = faixasDosAtalhos("2026-12-12");
    expect(f.passado).toEqual(["2026-11-01", "2026-11-30"]);
    expect(f["31"]).toEqual(["2026-11-12", "2026-12-12"]);
    expect(atalhoDoPeriodo("2026-12-06", "2026-12-12", "2026-12-12")).toBe("7");
    expect(atalhoDoPeriodo("2026-12-05", "2026-12-12", "2026-12-12")).toBe("");
    expect(erroDoPeriodo("2026-12-12", "2026-12-11")).toBe("A data inicial está depois da final.");
    expect(erroDoPeriodo("2026-11-01", "2026-12-02")).toBe("O período pode ter no máximo 31 dias.");
    expect(erroDoPeriodo("2026-11-01", "2026-12-01")).toBe("");
  });
  it("por dia (mais novo primeiro), barras e o resto em Outras", () => {
    const lista = [
      l("a", 100, { dia: "2026-12-01" }),
      l("b", -50, { dia: "2026-12-03" }),
      l("c", -20, { dia: "2026-12-03", situacao: "PENDING" }),
    ];
    expect(porDia(lista).map((d) => [d.dia, d.entradas, d.saidas, d.pendentes])).toEqual([
      ["2026-12-03", 0, -50, 1],
      ["2026-12-01", 100, 0, 0],
    ]);
    const grupos = Array.from({ length: 10 }, (_, i) => ({ id: "g" + i, total: 100 - i, quantidade: 1 }));
    const linhas = top(grupos, (id) => id.toUpperCase());
    expect(linhas).toHaveLength(9);
    expect(linhas[8]).toEqual({ id: null, nome: "Outras (2)", total: 92 + 91, quantidade: 2 });
    expect(parteDaBarra(2000, 2467.9 * 100) > 0).toBe(true);
    expect(rodapeDaBarra(1, parteDaBarra(200000, 246790))).toBe("1 lançamento · 81,0%");
    expect(parteDaBarra(1, 0)).toBe(0);
  });
  it("opções de filtro com a quantidade, em ordem do nome", () => {
    expect(opcoes(dados, "operacao", nomeOperacao)).toEqual([
      ["BOLETO", "Boleto (1)"],
      ["PIX", "Pix (2)"],
    ]);
  });
  it("filtrado, sincronia, linha do lançamento, erro e o nome do CSV", () => {
    expect(estaFiltrado(filtroVazio())).toBe(false);
    expect(estaFiltrado({ ...filtroVazio(), tipo: "entrada" })).toBe(true);
    expect(textoSincronia(true, null)).toBe("Sincronizando…");
    expect(textoSincronia(false, null)).toBe("");
    expect(textoSincronia(false, new Date("2026-12-12T18:00:00Z"))).toBe("Lido do coletor às 15:00");
    expect(
      linhaDoLancamento(
        l("x", -1, {
          data: "2026-12-11T13:20:00.000Z",
          contraparte: "Fulano",
          detalhes: { cartao: { parcela: 2, parcelas: 3 } },
        }),
      ),
    ).toBe("10:20 · Pix · Fulano · parcela 2/3");
    expect(mensagemErro({ status: 403 })).toBe("Você não tem acesso ao extrato bancário. Peça ao administrador.");
    expect(mensagemErro({ status: 400, message: "x", detalhes: [{ mensagem: "Data inválida" }] })).toBe(
      "Data inválida",
    );
    expect(mensagemErro(null)).toBe("Algo deu errado.");
    expect(nomeDoCsv("tnp", "2026-12-06", "2026-12-12")).toBe("extrato-tnp-2026-12-06-a-2026-12-12.csv");
  });
});
