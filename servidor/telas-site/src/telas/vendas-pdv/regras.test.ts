import { describe, expect, it } from "vitest";
import {
  abasPdv,
  atalhoDoPeriodo,
  dataCurta,
  erroDoPeriodo,
  faixaDoPeriodo,
  faixasDosAtalhos,
  filtroVazio,
  hojeIso,
  hora,
  horaDaLinha,
  horaValida,
  letraDo,
  linhasPorPdv,
  linhasPorTipo,
  mensagemErro,
  moeda,
  nomePagamento,
  notaDaJanela,
  pagamentoDaLinha,
  paginacao,
  parametros,
  parteDe,
  quantosMaisFiltros,
  rodapeDaBarra,
  rotuloMaisFiltros,
  rotuloStatus,
  somaDasLinhas,
  somarDias,
  textoSincronia,
  ticketMedio,
  vendasTexto,
} from "./regras.ts";
import type { Pdv, Totais } from "./tipos.ts";

// Mesmos textos e contas da tela antiga (dist/vendas-pdv/). Dados fictícios.
const sem = (t: string) => t.replace(/\u00a0/g, " ");
const pdv = (id: string, nome: string, ativo = true): Pdv => ({ id, nome, codigo: null, ativo });

describe("formatos", () => {
  it("datas e horas em São Paulo", () => {
    expect(hojeIso(new Date("2026-12-13T02:30:00Z"))).toBe("2026-12-12");
    expect(somarDias("2026-12-01", -1)).toBe("2026-11-30");
    expect(somarDias("2026-02-28", 1)).toBe("2026-03-01");
    expect(hora("2026-12-12T17:30:05Z")).toBe("14:30:05");
    expect(hora(null)).toBe("—");
    expect(dataCurta("2026-12-12")).toBe("12/12");
    expect(dataCurta("")).toBe("—");
  });
  it("dinheiro só formatado, como veio", () => {
    expect(sem(moeda("1234.5"))).toBe("R$ 1.234,50");
    expect(sem(moeda(null))).toBe("R$ 0,00");
    expect(vendasTexto(1)).toBe("1 venda");
    expect(vendasTexto(1200)).toBe("1.200 vendas");
  });
  it("pagamento e situação", () => {
    expect(nomePagamento({ formaPagamentoNome: " Pix ", tipoPagamentoAutomacao: "X" })).toBe("Pix");
    expect(nomePagamento({ formaPagamentoNome: "  ", tipoPagamentoAutomacao: "DINHEIRO" })).toBe("DINHEIRO");
    expect(nomePagamento({ formaPagamentoNome: null, tipoPagamentoAutomacao: null })).toBe("Sem forma");
    expect(rotuloStatus("aprovado")).toEqual(["Aprovada", "positivo"]);
    expect(rotuloStatus("cancelado")).toEqual(["Cancelada", "negativo"]);
    expect(rotuloStatus("outro")).toEqual(["outro", "neutro"]);
    expect(pagamentoDaLinha({ pagamentos: [] })).toBe("—");
  });
  it("hora da linha: num dia só, a hora; em vários, com a data", () => {
    const v = { dataReferencia: "2026-12-11", dataVenda: "2026-12-11T17:30:00Z" };
    expect(horaDaLinha(v, true)).toBe("14:30:00");
    expect(horaDaLinha(v, false)).toBe("11/12 14:30:00");
  });
  it("mensagens de erro da tela antiga", () => {
    expect(mensagemErro(null)).toBe("Algo deu errado.");
    expect(mensagemErro({ status: 0 })).toBe("Sem conexão com o servidor. Confira a internet e tente de novo.");
    expect(mensagemErro({ status: 401 })).toBe("Sua sessão terminou. Entre de novo.");
    expect(mensagemErro({ status: 403 })).toBe("Você não tem acesso às vendas dos PDVs. Peça ao administrador.");
    expect(
      mensagemErro({
        status: 400,
        message: "x",
        detalhes: [{ mensagem: "Data inválida" }, { message: "Hora inválida" }],
      }),
    ).toBe("Data inválida Hora inválida");
    expect(mensagemErro({ status: 500, message: "O servidor não respondeu." })).toBe("O servidor não respondeu.");
  });
  it("sincronia", () => {
    expect(textoSincronia(true, null)).toBe("Sincronizando…");
    expect(textoSincronia(false, null)).toBe("");
    expect(textoSincronia(false, new Date("2026-12-12T18:00:00Z"))).toBe("Atualizado às 15:00:00");
  });
});

describe("consulta", () => {
  it("só os campos preenchidos; a janela do grupo no lugar da do filtro; extra troca ou tira", () => {
    const f = { ...filtroVazio(new Date("2026-12-12T15:00:00Z")), pdvId: "p1", janelaInicio: "01:00", produto: "pão" };
    expect(Object.fromEntries(parametros(f, null))).toEqual({
      dataInicio: "2026-12-12",
      dataFim: "2026-12-12",
      janelaInicio: "01:00",
      pdvId: "p1",
      produto: "pão",
    });
    const j = { inicio: "06:12", fim: "13:30", daPrimeiraVenda: true, primeiraVenda: "06:12:34" };
    const p = parametros(f, j, { pdvId: "p2", page: 2, produto: null });
    expect(Object.fromEntries(p)).toEqual({
      dataInicio: "2026-12-12",
      dataFim: "2026-12-12",
      pdvId: "p2",
      janelaInicio: "06:12",
      janelaFim: "13:30",
      page: "2",
    });
  });
});

describe("PDVs e grupos", () => {
  it("abas: os caixas ativos na ordem do número; sem caixa, todos os ativos", () => {
    const pdvs = [
      pdv("a", "TNP-PC-CXPDV-2"),
      pdv("b", "TNP-PC-BALCAO"),
      pdv("c", " TNP-PC-CXPDV-1 "),
      pdv("d", "TNP-PC-CXPDV-3", false),
    ];
    expect(abasPdv(pdvs)).toEqual([
      { id: "c", rotulo: "TNP-PC-CXPDV-1", nome: " TNP-PC-CXPDV-1 " },
      { id: "a", rotulo: "TNP-PC-CXPDV-2", nome: "TNP-PC-CXPDV-2" },
    ]);
    expect(abasPdv([pdv("b", "BALCAO"), pdv("x", "X", false)])).toEqual([
      { id: "b", rotulo: "BALCAO", nome: "BALCAO" },
    ]);
  });
  it("letra do turno pelo nome do subgrupo", () => {
    expect(letraDo("1M")).toBe("M");
    expect(letraDo(" 3t ")).toBe("T");
    expect(letraDo("Balcão")).toBe("");
  });
  it("janela do período: o abre mais cedo e o fecha mais tarde; sem faixa, null", () => {
    const faixa = (d: Date) =>
      d.getDay() === 0
        ? null
        : d.getDay() === 6
          ? { abre: "07:00", fecha: "12:00" }
          : { abre: "06:00", fecha: "13:30" };
    expect(faixaDoPeriodo("2026-12-12", "2026-12-12", faixa)).toEqual({ abre: "07:00", fecha: "12:00" });
    expect(faixaDoPeriodo("2026-12-11", "2026-12-13", faixa)).toEqual({ abre: "06:00", fecha: "13:30" });
    expect(faixaDoPeriodo("2026-12-13", "2026-12-13", faixa)).toBeNull();
    expect(faixaDoPeriodo("2026-12-13", "2026-12-12", faixa)).toBeNull();
  });
  it("nota da janela", () => {
    expect(
      notaDaJanela({ inicio: "06:12", fim: "13:30", daPrimeiraVenda: true, primeiraVenda: "06:12:34" }, true),
    ).toBe(
      "Janela do caixa: 06:12 às 13:30 (o início é a primeira venda do PDV, às 06:12:34; o fim é o horário do caixa).",
    );
    expect(notaDaJanela({ inicio: "06:00", fim: "13:30", daPrimeiraVenda: false, primeiraVenda: "" }, true)).toBe(
      "Janela do caixa: 06:00 às 13:30 (horário do caixa: o PDV não tem venda neste turno para marcar o início).",
    );
    expect(notaDaJanela({ inicio: "06:00", fim: "13:30", daPrimeiraVenda: false, primeiraVenda: "" }, false)).toBe(
      "Janela do caixa: 06:00 às 13:30 (horário do caixa; em vários dias vale a janela mais larga e a primeira venda não entra).",
    );
  });
});

describe("filtros", () => {
  const hoje = "2026-12-07";
  it("atalhos do período", () => {
    expect(faixasDosAtalhos(hoje)).toEqual({
      hoje: [hoje, hoje],
      ontem: ["2026-12-06", "2026-12-06"],
      7: ["2026-12-01", hoje],
      mes: ["2026-12-01", hoje],
    });
    const f = filtroVazio();
    // No dia 7, "7 dias" e "Este mês" são o mesmo período: vale "7 dias", como na tela antiga.
    expect(atalhoDoPeriodo({ ...f, dataInicio: "2026-12-01", dataFim: hoje }, hoje)).toBe("7");
    expect(atalhoDoPeriodo({ ...f, dataInicio: hoje, dataFim: hoje }, hoje)).toBe("hoje");
    expect(atalhoDoPeriodo({ ...f, dataInicio: hoje, dataFim: hoje, horaInicio: "10:00" }, hoje)).toBe("");
    expect(atalhoDoPeriodo({ ...f, dataInicio: "2026-11-01", dataFim: hoje }, hoje)).toBe("");
    expect(atalhoDoPeriodo({ ...f, dataInicio: "2026-12-01", dataFim: "2026-12-01" }, "2026-12-01")).toBe("hoje");
  });
  it("hora e período", () => {
    expect(horaValida("")).toBe(true);
    expect(horaValida("23:59")).toBe(true);
    expect(horaValida("24:00")).toBe(false);
    expect(horaValida("9:00")).toBe(false);
    expect(erroDoPeriodo("2026-12-13", "2026-12-12", "", "")).toBe("O início está depois do fim.");
    expect(erroDoPeriodo("2026-12-12", "2026-12-12", "10:00", "09:59")).toBe("O início está depois do fim.");
    expect(erroDoPeriodo("2026-12-12", "2026-12-12", "", "")).toBe("");
  });
  it("Mais filtros conta os escolhidos", () => {
    const f = { ...filtroVazio(), formaPagamentoId: "x", produto: "pão", pdvId: "p", horaInicio: "10:00" };
    expect(quantosMaisFiltros(f)).toBe(2);
    expect(rotuloMaisFiltros(false, 0)).toBe("Mais filtros");
    expect(rotuloMaisFiltros(true, 2)).toBe("Menos filtros (2)");
  });
});

describe("resultados (contas da tela antiga, idênticas)", () => {
  const totais: Totais = {
    totalGeral: 1234.5,
    quantidade: 3,
    porFormaPagamento: [
      {
        formaPagamentoId: "d",
        formaPagamento: "Dinheiro",
        categoriaFechamentoCaixa: null,
        total: 234.5,
        quantidade: 1,
      },
      { formaPagamentoId: "p", formaPagamento: "Pix", categoriaFechamentoCaixa: null, total: 1000, quantidade: 2 },
    ],
  };
  it("ticket médio = total ÷ quantidade; sem venda, 0", () => {
    expect(ticketMedio(totais)).toBe(411.5);
    expect(ticketMedio({ totalGeral: 10, quantidade: 3 })).toBeCloseTo(3.3333333333);
    expect(sem(moeda(ticketMedio({ totalGeral: 10, quantidade: 3 })))).toBe("R$ 3,33");
    expect(ticketMedio({ totalGeral: 0, quantidade: 0 })).toBe(0);
  });
  it("Por tipo: do maior ao menor; a base é a soma das linhas", () => {
    const l = linhasPorTipo(totais);
    expect(l.map((x) => x.nome)).toEqual(["Pix", "Dinheiro"]);
    expect(somaDasLinhas(l)).toBe(1234.5);
    expect(linhasPorTipo(null)).toEqual([]);
  });
  it("Por PDV: só quem vendeu, com o rótulo da aba", () => {
    const l = linhasPorPdv(
      [
        { pdv: pdv("a", "TNP-PC-CXPDV-1"), totais: { ...totais, totalGeral: 800, quantidade: 2 } },
        { pdv: pdv("b", "TNP-PC-BALCAO"), totais: { ...totais, totalGeral: 0, quantidade: 0 } },
        { pdv: pdv("c", "TNP-PC-CXPDV-2"), totais: { ...totais, totalGeral: 900, quantidade: 1 } },
      ],
      [{ id: "a", rotulo: "Caixa 1", nome: "TNP-PC-CXPDV-1" }],
    );
    expect(l).toEqual([
      { id: "c", nome: "TNP-PC-CXPDV-2", total: 900, quantidade: 1 },
      { id: "a", nome: "Caixa 1", total: 800, quantidade: 2 },
    ]);
  });
  it("parte da barra, de 0 a 100, e o rodapé", () => {
    expect(parteDe(800, 1234.5).toFixed(4)).toBe("64.8036");
    expect(parteDe(5, 0)).toBe(0);
    expect(parteDe(-5, 10)).toBe(0);
    expect(parteDe(50, 10)).toBe(100);
    expect(rodapeDaBarra(2, parteDe(800, 1234.5))).toBe("2 vendas · 64,8%");
  });
  it("paginação de 50 em 50", () => {
    expect(paginacao(120, 1, 50)).toEqual({
      mostrar: true,
      texto: "1–50 de 120",
      temAnterior: false,
      temProxima: true,
    });
    expect(paginacao(120, 3, 50)).toEqual({
      mostrar: true,
      texto: "101–120 de 120",
      temAnterior: true,
      temProxima: false,
    });
    expect(paginacao(50, 1, 50).mostrar).toBe(false);
  });
});
