import { describe, expect, it } from "vitest";
import {
  avisoRetrato,
  classeLinha,
  consulta,
  diaDosIndicadores,
  duracao,
  filtroVazio,
  itensTexto,
  mensagemErro,
  notaDiferentes,
  paginacao,
  placas,
  quando,
  regua,
  textoDiferenca,
  textoSincronia,
} from "./regras.ts";
import type { Comanda, Indicadores } from "./tipos.ts";

// Regras de tela do Sistema comandas (sem React e sem DOM): os mesmos textos e contas da tela antiga (dist/comandas-creare/dados.js,
// tela.js e detalhe.js). A tela inteira é coberta por tests/comandas-creare-telas.mjs (raiz). Dados fictícios.

const AGORA = Date.parse("2026-12-12T18:00:00Z"); // 15:00 em São Paulo
const antes = (min: number) => new Date(AGORA - min * 60_000).toISOString();
const sp = (t: string) => t.replace(/\u00a0/g, " ");
const comanda = (o: Partial<Comanda> = {}): Comanda => ({
  idComanda: 1,
  numero: 430,
  mesa: null,
  status: 1,
  situacao: "aberta",
  abertaEm: antes(30),
  ultimoLancamentoEm: antes(10),
  puxadaEm: null,
  puxadaAproximada: false,
  fechadaEm: null,
  segundosAberta: 1800,
  itensValidos: 2,
  itensCancelados: 0,
  valorTotalCentavos: 2500,
  valorVendaCentavos: null,
  diferencaVendaCentavos: null,
  lancadoPor: null,
  nomeCliente: null,
  ...o,
});
const indicadores = (o: Partial<Indicadores> = {}): Indicadores => ({
  retratoEm: antes(1),
  abertasAgora: 5,
  puxadasAgora: 2,
  abandonadas: 1,
  contas: 1,
  esquecidas: 0,
  status4: 1,
  valorEmAbertoCentavos: 12345,
  dia: "2026-12-12",
  fechadasNoDia: 2,
  valorFechadoNoDiaCentavos: 6000,
  tempoMedioAbertaSegundos: 2700,
  tempoMedioPuxadaPagaSegundos: null,
  diferentesDaVendaNoDia: 1,
  ...o,
});

describe("formatos", () => {
  it("duração legível, com o número preso à unidade", () => {
    expect(duracao(null)).toBe("—");
    expect(sp(duracao(40))).toBe("40 s");
    expect(sp(duracao(720))).toBe("12 min");
    expect(sp(duracao(7500))).toBe("2 h 05 min");
    expect(sp(duracao(86400))).toBe("1 dia");
    expect(sp(duracao(3 * 86400 + 4 * 3600))).toBe("3 dias 4 h");
    expect(duracao(720)).toContain(" ");
  });
  it("quando: só a hora hoje; dia e hora em outro dia (fuso de São Paulo)", () => {
    expect(quando(antes(30), AGORA)).toBe("14:30");
    expect(quando("2026-12-11T12:00:00Z", AGORA)).toBe("11/12 09:00");
    expect(quando(null, AGORA)).toBe("—");
  });
  it("filtro vazio começa no dia de hoje em São Paulo", () => {
    expect(filtroVazio(Date.parse("2026-12-13T02:00:00Z")).dia).toBe("2026-12-12");
  });
});

describe("régua de tempo", () => {
  it("puxada: tempo no caixa contra 1 h; sem hora, conta do último lançamento (aprox.)", () => {
    const r = regua(comanda({ situacao: "puxada", puxadaEm: antes(40) }), AGORA);
    expect(r.tom).toBe("atencao");
    expect(r.parte.toFixed(4)).toBe("0.6667");
    expect(sp(r.texto)).toBe("no caixa há 40 min");
    const aprox = regua(comanda({ situacao: "puxada", puxadaAproximada: true, ultimoLancamentoEm: antes(20) }), AGORA);
    expect(sp(aprox.texto)).toBe("no caixa há 20 min (aprox.)");
    expect(aprox.tom).toBe("ok");
  });
  it("abandonada enche a régua e fica em alerta", () => {
    const r = regua(comanda({ situacao: "abandonada", puxadaEm: antes(90) }), AGORA);
    expect(r).toMatchObject({ parte: 1, tom: "alerta" });
  });
  it("aberta e esquecida medem o tempo aberta contra 24 h; conta fica neutra e cheia", () => {
    expect(regua(comanda({ segundosAberta: 1800 }), AGORA).parte.toFixed(4)).toBe("0.0208");
    expect(regua(comanda({ segundosAberta: 50000 }), AGORA).tom).toBe("atencao");
    expect(regua(comanda({ situacao: "esquecida", segundosAberta: 100 }), AGORA).tom).toBe("alerta");
    expect(regua(comanda({ situacao: "conta", segundosAberta: 72 * 3600 }), AGORA)).toMatchObject({
      parte: 1,
      tom: "neutro",
    });
  });
  it("fechada: 2 h de referência", () => {
    expect(regua(comanda({ situacao: "fechada", segundosAberta: 3600 }), AGORA)).toMatchObject({
      parte: 0.5,
      tom: "ok",
    });
    expect(regua(comanda({ situacao: "cancelada", segundosAberta: 9000 }), AGORA).tom).toBe("atencao");
  });
});

describe("linhas", () => {
  it("destaque: abandonada em alerta; mais de 1 dia aberta em âmbar, menos a conta e as fechadas", () => {
    expect(classeLinha(comanda({ situacao: "abandonada" }), "abertas")).toBe("comandas-linha alerta");
    expect(classeLinha(comanda({ segundosAberta: 90000 }), "abertas")).toBe("comandas-linha velha");
    expect(classeLinha(comanda({ situacao: "conta", segundosAberta: 90000 }), "abertas")).toBe("comandas-linha");
    expect(classeLinha(comanda({ situacao: "fechada", segundosAberta: 90000 }), "fechadas")).toBe("comandas-linha");
  });
  it("itens com os cancelados", () => {
    expect(itensTexto(comanda({ itensValidos: 2, itensCancelados: 1 }))).toBe("2 (+1 canc.)");
    expect(itensTexto(comanda({ itensValidos: 1200 }))).toBe("1.200");
  });
});

describe("filtros", () => {
  const f = { dia: "2026-12-11", situacao: "", funcionario: "", numero: "" };
  it("o dia só vai na consulta das fechadas; os filtros vazios não vão", () => {
    expect(consulta("abertas", f, 1)).toBe("aba=abertas&pagina=1&porPagina=50");
    expect(consulta("fechadas", f, 2)).toBe("aba=fechadas&pagina=2&porPagina=50&dia=2026-12-11");
    expect(consulta("abertas", { ...f, situacao: "esquecida", funcionario: "9", numero: "43" }, 1)).toBe(
      "aba=abertas&pagina=1&porPagina=50&situacao=esquecida&funcionario=9&numero=43",
    );
  });
  it("os indicadores são do dia escolhido nas fechadas e de hoje nas outras abas", () => {
    expect(diaDosIndicadores("fechadas", f, AGORA)).toBe("2026-12-11");
    expect(diaDosIndicadores("abertas", f, AGORA)).toBe("2026-12-12");
  });
  it("paginação de 50 em 50", () => {
    expect(paginacao(30, 1).mostrar).toBe(false);
    expect(paginacao(120, 1)).toEqual({ mostrar: true, texto: "1–50 de 120", temAnterior: false, temProxima: true });
    expect(paginacao(120, 3)).toMatchObject({ texto: "101–120 de 120", temAnterior: true, temProxima: false });
  });
});

describe("topo e indicadores", () => {
  it("hora ao lado do Sincronizar", () => {
    expect(textoSincronia(true, antes(1), null)).toBe("Sincronizando…");
    expect(textoSincronia(false, antes(1), null)).toBe("Retrato do CREARE às 14:59");
    expect(textoSincronia(false, null, new Date(antes(2)))).toBe("Lido às 14:58");
    expect(textoSincronia(false, null, null)).toBe("");
  });
  it("aviso do retrato com mais de 5 minutos, ou sem retrato", () => {
    expect(avisoRetrato(null, AGORA)).toBe("");
    expect(avisoRetrato(indicadores({ retratoEm: antes(5) }), AGORA)).toBe("");
    expect(avisoRetrato(indicadores({ retratoEm: antes(12) }), AGORA)).toBe(
      "O último retrato do CREARE é de 14:48. O robô da loja pode estar parado: os números abaixo podem estar atrasados.",
    );
    expect(avisoRetrato(indicadores({ retratoEm: null }), AGORA)).toMatch(
      /^O robô da loja ainda não mandou nenhuma comanda\./,
    );
  });
  it("placas com os textos da tela antiga", () => {
    const p = placas(indicadores(), AGORA).map((x) => [x.rotulo, sp(x.valor), sp(x.detalhe), x.tom]);
    expect(p).toEqual([
      ["Abertas agora", "5", "2 puxada(s) no caixa · 1 conta(s)", ""],
      ["Abandonadas", "1", "Puxadas no caixa há mais de 1 h", "alerta"],
      ["Valor em aberto", "R$ 123,45", "Somando as abertas e as puxadas", ""],
      ["Esquecidas", "0", "Status 4 ou sem lançamento há 24 h", ""],
      ["Tempo médio aberta", "45 min", "2 paga(s) hoje", ""],
    ]);
    expect(placas(indicadores({ puxadasAgora: 0, contas: 0 }), AGORA)[0]?.detalhe).toBe("Nenhuma no caixa");
    expect(placas(indicadores({ puxadasAgora: 0, contas: 3 }), AGORA)[0]?.detalhe).toBe("3 conta(s)");
    expect(
      sp(placas(indicadores({ dia: "2026-12-11", tempoMedioPuxadaPagaSegundos: 300 }), AGORA)[4]?.detalhe ?? ""),
    ).toBe("2 paga(s) em 11/12 · caixa: 5 min");
    expect(notaDiferentes(indicadores(), AGORA)).toBe(
      "1 comanda(s) paga(s) hoje com valor diferente da venda no caixa (item somado ou desconto). Veja em Detalhes.",
    );
  });
  it("mensagens de erro da API", () => {
    expect(mensagemErro({ status: 0 })).toBe("Sem conexão com o servidor. Confira a internet e tente de novo.");
    expect(mensagemErro({ status: 401 })).toBe("Sua sessão terminou. Entre de novo.");
    expect(mensagemErro({ status: 403 })).toBe("O painel de comandas é só do administrador.");
    expect(mensagemErro({ status: 429 })).toBe("Muitas consultas seguidas. Aguarde um minuto.");
    expect(mensagemErro({ status: 500, message: "O servidor não respondeu." })).toBe("O servidor não respondeu.");
    expect(mensagemErro({ status: 500 })).toBe("Não foi possível ler as comandas agora.");
  });
});

describe("diferença comanda × venda", () => {
  it("só formata o que vem da API, sem recalcular", () => {
    expect(sp(textoDiferenca(350).valor)).toBe("+ R$ 3,50");
    expect(textoDiferenca(350).nota).toBe("A venda saiu maior que a comanda: item somado no caixa.");
    expect(sp(textoDiferenca(-200).valor)).toBe("− R$ 2,00");
    expect(textoDiferenca(-200).nota).toBe("A venda saiu menor que a comanda: desconto ou item tirado no caixa.");
    expect(textoDiferenca(0)).toEqual({ valor: "Sem diferença", nota: "", destaque: false });
    expect(textoDiferenca(null).valor).toBe("Sem diferença");
  });
});
