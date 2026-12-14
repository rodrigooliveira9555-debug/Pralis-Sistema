import { describe, expect, it } from "vitest";
import {
  agrupar,
  atalhoDoPeriodo,
  comQuantos,
  csv,
  dataCurta,
  dataLonga,
  diaDe,
  diaEHora,
  ehParcial,
  erroDoPeriodo,
  estaFiltrado,
  faixasDosAtalhos,
  ficou,
  filtradas,
  filtroVazio,
  filtrosEmUso,
  formaComParcelas,
  horaDaLinha,
  maquininhas,
  mensagemErro,
  moeda,
  nomeContestacao,
  nomeDoCsv,
  nomeForma,
  nomeLeitura,
  nomeTipoCartao,
  opcoes,
  ordenadas,
  porBandeira,
  porForma,
  porMaquininha,
  quandoCurto,
  quemDaVenda,
  rotuloMaisFiltros,
  situacaoDaVenda,
  somaDosGrupos,
  ticketMedio,
  totais,
  vendasTexto,
} from "./regras.ts";
import type { Dados, Venda } from "./tipos.ts";

// Mesmos textos e contas da tela antiga (dist/cartao-api/). Dados fictícios; dinheiro em centavos.
const sem = (t: string) => t.replace(/\u00a0/g, " ");
const venda = (o: Partial<Venda>): Venda => ({
  id: "v",
  serie: "SN-1",
  maquininha: "PDV 1",
  situacao: "aprovada",
  valor: 0,
  valorCancelado: 0,
  forma: "credito",
  bandeira: "Visa",
  parcelas: null,
  nsu: null,
  autorizacao: null,
  leitura: null,
  tipoCartao: null,
  motivoRecusa: null,
  pagoEm: "2026-12-12T17:30:05Z",
  estornadoEm: null,
  taxa: null,
  liquido: null,
  caiEm: [],
  ...o,
});
const LISTA = [
  venda({ id: "a", valor: 15000, parcelas: 3, nsu: "123", autorizacao: "AB1", taxa: 450, liquido: 14550 }),
  venda({
    id: "b",
    serie: "SN-2",
    maquininha: "PDV 2",
    valor: 5000,
    valorCancelado: 1000,
    forma: "debito",
    bandeira: "Master",
  }),
  venda({ id: "c", situacao: "cancelada", valor: 2500, forma: "pix", bandeira: null }),
  venda({ id: "d", situacao: "recusada", valor: 9990 }),
  venda({ id: "e", situacao: "contestada", valor: 30000 }),
  venda({
    id: "f",
    serie: "SN-9",
    maquininha: "SN-9",
    valor: 1234,
    forma: "voucher",
    bandeira: "Alelo",
    taxa: 50,
    liquido: 1184,
  }),
];

describe("formatos", () => {
  it("centavos em reais, datas e horas em São Paulo", () => {
    expect(sem(moeda(123456))).toBe("R$ 1.234,56");
    expect(sem(moeda(null))).toBe("R$ 0,00");
    expect(diaDe("2026-12-13T02:30:00Z")).toBe("2026-12-12");
    expect(dataCurta("2026-12-13T02:30:00Z")).toBe("12/12");
    expect(dataLonga("2027-01-11")).toBe("11/01/2027");
    expect(quandoCurto("2026-12-12T13:30:59Z")).toBe("12/12 10:30");
    expect(diaEHora("2026-12-12T17:30:05Z")).toBe("12/12/2026 às 14:30:05");
    expect(horaDaLinha({ pagoEm: "2026-12-11T17:30:05Z" }, true)).toBe("14:30:05");
    expect(horaDaLinha({ pagoEm: "2026-12-11T17:30:05Z" }, false)).toBe("11/12 14:30:05");
    expect(vendasTexto(1)).toBe("1 venda");
    expect(vendasTexto(1200)).toBe("1.200 vendas");
  });
  it("mensagens de erro da tela antiga", () => {
    expect(mensagemErro(null)).toBe("Algo deu errado.");
    expect(mensagemErro({ status: 0 })).toBe("Sem conexão com o servidor. Confira a internet e tente de novo.");
    expect(mensagemErro({ status: 401 })).toBe("Sua sessão terminou. Entre de novo.");
    expect(mensagemErro({ status: 403 })).toBe("Você não tem acesso às vendas de cartão. Peça ao administrador.");
    expect(mensagemErro({ status: 429, message: "x" })).toBe(
      "Muitas leituras seguidas. Espere um minuto e tente de novo.",
    );
    expect(mensagemErro({ status: 400, message: "x", detalhes: [{ mensagem: "A" }, { message: "B" }] })).toBe("A B");
    expect(mensagemErro({ status: 500, message: "O servidor caiu." })).toBe("O servidor caiu.");
  });
  it("nomes", () => {
    expect(nomeForma("credito")).toBe("Crédito");
    expect(nomeForma("qualquer")).toBe("Outro");
    expect(formaComParcelas({ forma: "credito", parcelas: 3 })).toBe("Crédito 3x");
    expect(formaComParcelas({ forma: "credito", parcelas: 1 })).toBe("Crédito à vista");
    expect(formaComParcelas({ forma: "credito", parcelas: null })).toBe("Crédito à vista");
    expect(formaComParcelas({ forma: "debito", parcelas: 2 })).toBe("Débito");
    expect(nomeLeitura("contactless_emv")).toBe("Aproximação");
    expect(nomeLeitura("nova")).toBe("nova");
    expect(nomeLeitura(null)).toBeNull();
    expect(nomeTipoCartao("prepaid")).toBe("Pré-pago");
    expect(nomeTipoCartao("xyz")).toBe("xyz");
    expect(nomeContestacao("pending")).toBe("Aguardando resposta");
    expect(nomeContestacao("outra")).toBe("outra");
    expect(nomeContestacao(null)).toBe("—");
    expect(situacaoDaVenda(LISTA[0]!)).toEqual(["Aprovada", "positivo"]);
    expect(situacaoDaVenda(LISTA[1]!)).toEqual(["Cancelada em parte", "atencao"]);
    expect(situacaoDaVenda(LISTA[4]!)).toEqual(["Contestada", "atencao"]);
    expect(ehParcial(LISTA[1]!)).toBe(true);
    expect(quemDaVenda(LISTA[0]!)).toBe("PDV 1 · série SN-1");
    expect(quemDaVenda(LISTA[5]!)).toBe("SN-9");
  });
});

describe("contas da tela antiga (centavos)", () => {
  it("totais: aprovado menos o cancelamento parcial; o resto à parte; taxa e líquido das que têm taxa", () => {
    expect(totais(LISTA)).toEqual({
      aprovado: 15000 + 4000 + 1234,
      aprovadas: 3,
      canceladas: 1,
      valorCancelado: 1000 + 2500,
      recusadas: 1,
      valorRecusado: 9990,
      contestadas: 1,
      valorContestado: 30000,
      taxa: 500,
      liquido: 15734,
      comTaxa: 2,
    });
    expect(totais([]).aprovado).toBe(0);
  });
  it("ticket médio arredondado ao centavo; sem aprovada, 0", () => {
    expect(ticketMedio({ aprovado: 20234, aprovadas: 3 })).toBe(6745);
    expect(ticketMedio({ aprovado: 10001, aprovadas: 2 })).toBe(5001);
    expect(ticketMedio({ aprovado: 0, aprovadas: 0 })).toBe(0);
  });
  it("barras: só aprovadas, soma por grupo, do maior para o menor", () => {
    expect(porMaquininha(LISTA)).toEqual([
      { id: "SN-1", nome: "PDV 1", total: 15000, quantidade: 1 },
      { id: "SN-2", nome: "PDV 2", total: 4000, quantidade: 1 },
      { id: "SN-9", nome: "SN-9", total: 1234, quantidade: 1 },
    ]);
    expect(porForma(LISTA).map((g) => g.nome)).toEqual(["Crédito", "Débito", "Voucher"]);
    expect(porBandeira([venda({ valor: 10, bandeira: null }), venda({ valor: 30 })])).toEqual([
      { id: "Visa", nome: "Visa", total: 30, quantidade: 1 },
      { id: "Sem bandeira", nome: "Sem bandeira", total: 10, quantidade: 1 },
    ]);
    expect(somaDosGrupos(porMaquininha(LISTA))).toBe(20234);
    expect(
      agrupar(
        [venda({ valor: 100 }), venda({ valor: 50 })],
        () => "x",
        () => "X",
      ),
    ).toEqual([{ id: "x", nome: "X", total: 150, quantidade: 2 }]);
    expect(ficou({ valor: 5000, valorCancelado: 1000 })).toBe(4000);
  });
  it("CSV: BOM, ponto e vírgula, vírgula decimal, aspas quando precisa", () => {
    const t = csv([
      LISTA[0]!,
      venda({
        maquininha: 'PDV "A"; 1',
        situacao: "recusada",
        motivoRecusa: "Sem saldo",
        caiEm: ["2027-01-11", "2027-02-10"],
      }),
    ]);
    const l = t.split("\r\n");
    expect(t.charCodeAt(0)).toBe(0xfeff);
    expect(l[0]).toBe(
      "﻿Data;Hora;Maquininha;Série;Forma;Parcelas;Bandeira;Valor;Cancelado;Situação;NSU;Autorização;Taxa;Líquido;Cai em;Motivo da recusa",
    );
    expect(l[1]).toBe("12/12/2026;14:30:05;PDV 1;SN-1;Crédito;3;Visa;150,00;0,00;Aprovada;123;AB1;4,50;145,50;;");
    expect(l[2]).toBe(
      '12/12/2026;14:30:05;"PDV ""A""; 1";SN-1;Crédito;;Visa;0,00;0,00;Recusada;;;;;11/01/2027 10/02/2027;Sem saldo',
    );
    expect(nomeDoCsv("tnp", "2026-12-01", "2026-12-12")).toBe("cartoes-tnp-2026-12-01-a-2026-12-12.csv");
  });
});

describe("filtros e abas", () => {
  it("filtros: maquininha, forma, bandeira (Sem bandeira), situação e busca (NSU, autorização, id, bandeira, valor com vírgula)", () => {
    const f = filtroVazio();
    expect(filtradas(LISTA, { ...f, serie: "SN-2" }).map((v) => v.id)).toEqual(["b"]);
    expect(filtradas(LISTA, { ...f, serie: "SN-2" }, ["serie"]).length).toBe(6);
    expect(filtradas(LISTA, { ...f, bandeira: "Sem bandeira" }).map((v) => v.id)).toEqual(["c"]);
    expect(filtradas(LISTA, { ...f, situacao: "aprovada" }, ["situacao"]).length).toBe(3);
    expect(filtradas(LISTA, { ...f, busca: " ab1 " }).map((v) => v.id)).toEqual(["a"]);
    expect(filtradas(LISTA, { ...f, busca: "99,90" }).map((v) => v.id)).toEqual(["d"]);
    expect(filtradas(LISTA, { ...f, busca: "alelo" }).map((v) => v.id)).toEqual(["f"]);
    expect(filtrosEmUso({ ...f, serie: "x", forma: "pix", busca: "y" })).toBe(1);
    expect(estaFiltrado(f)).toBe(false);
    expect(estaFiltrado({ ...f, busca: "1" })).toBe(true);
    expect(rotuloMaisFiltros(false, 0)).toBe("Mais filtros");
    expect(rotuloMaisFiltros(true, 2)).toBe("Menos filtros (2)");
  });
  it("opções com a quantidade no período, da mais usada à menos", () => {
    const o = opcoes(LISTA);
    expect(o.formas.map(comQuantos)).toEqual(["Crédito (3)", "Débito (1)", "Pix (1)", "Voucher (1)"]);
    expect(o.bandeiras.map(comQuantos)).toEqual(["Visa (3)", "Master (1)", "Sem bandeira (1)", "Alelo (1)"]);
    expect(o.situacoes.map(comQuantos)).toEqual([
      "Aprovadas (3)",
      "Canceladas (1)",
      "Recusadas (1)",
      "Contestadas (chargeback) (1)",
    ]);
  });
  it("período: atalhos e a regra dos 31 dias", () => {
    const fx = faixasDosAtalhos("2026-12-12");
    expect(fx).toEqual({
      hoje: ["2026-12-12", "2026-12-12"],
      ontem: ["2026-12-11", "2026-12-11"],
      7: ["2026-12-06", "2026-12-12"],
      mes: ["2026-12-01", "2026-12-12"],
      passado: ["2026-11-01", "2026-11-30"],
      31: ["2026-11-12", "2026-12-12"],
    });
    expect(faixasDosAtalhos("2027-03-05").passado).toEqual(["2027-02-01", "2027-02-28"]);
    expect(atalhoDoPeriodo("2026-11-01", "2026-11-30", "2026-12-12")).toBe("passado");
    expect(atalhoDoPeriodo("2026-12-10", "2026-12-12", "2026-12-12")).toBe("");
    expect(erroDoPeriodo("2026-12-13", "2026-12-12")).toBe("A data inicial está depois da final.");
    expect(erroDoPeriodo("2026-11-11", "2026-12-12")).toBe("O período vai até 31 dias.");
    expect(erroDoPeriodo("2026-11-12", "2026-12-12")).toBe("");
  });
  it("abas: as do painel e as sem nome que venderam, em ordem de nome (números em ordem)", () => {
    const d = {
      maquininhas: [
        { serie: "S10", nome: "PDV 10" },
        { serie: "S2", nome: "PDV 2" },
      ],
      vendas: [venda({ serie: "S9", maquininha: "S9" }), venda({ serie: "S2", maquininha: "outro" })],
    } as unknown as Dados;
    expect(maquininhas(d)).toEqual([
      { serie: "S2", nome: "PDV 2" },
      { serie: "S10", nome: "PDV 10" },
      { serie: "S9", nome: "S9" },
    ]);
    expect(maquininhas(null)).toEqual([]);
    expect(
      ordenadas([
        venda({ id: "1", pagoEm: "2026-12-12T10:00:00Z" }),
        venda({ id: "2", pagoEm: "2026-12-12T11:00:00Z" }),
      ]).map((v) => v.id),
    ).toEqual(["2", "1"]);
  });
});
