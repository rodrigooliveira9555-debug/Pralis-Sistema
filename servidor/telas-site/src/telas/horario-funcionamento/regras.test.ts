import { describe, expect, it } from "vitest";
import {
  converterV1,
  cruzamento,
  listaDaTela,
  montarHorarioPorCodigo,
  siglaDoNome,
  textoDaFaixa,
  textoDosDias,
  validarCadastro,
  type Horario,
} from "./regras.ts";

// As mesmas respostas da tela antiga (dist/compras/horario-funcionamento.js); dados fictícios.

const ids = () => {
  let n = 0;
  return (p = "hf") => p + "-t" + ++n;
};
const horario = (o: Partial<Horario>): Horario => ({
  id: "hf-x",
  nome: "Loja Teste",
  identidade: { modo: "sigla", sigla: "LOJ", icone: "relogio" },
  faixas: [{ id: "fx-1", dias: ["1"], abre: "06:00", fecha: "12:00" }],
  ativo: true,
  ...o,
});
const faixa = (dias: string[], abre: string, fecha: string, nome = "") => ({ nome, dias, abre, fecha });

describe("textos", () => {
  it("dias seguidos (3 ou mais) viram faixa; feriado por último", () => {
    expect(textoDosDias(["1", "2", "3", "4", "5"])).toBe("Seg a Sex");
    expect(textoDosDias(["feriado", "0", "6", "1"])).toBe("Seg, Sáb, Dom, Feriado");
    expect(textoDosDias(["1", "2", "4"])).toBe("Seg, Ter, Qui");
    expect(textoDosDias(["2", "3", "4", "5", "6", "0"])).toBe("Ter a Dom");
    expect(textoDosDias([])).toBe("—");
  });
  it("faixa que fecha antes de abrir é do dia seguinte", () => {
    expect(textoDaFaixa({ dias: ["1", "2", "3"], abre: "06:00", fecha: "20:00" })).toBe("Seg a Qua 06:00–20:00");
    expect(textoDaFaixa({ dias: ["6"], abre: "22:00", fecha: "02:00" })).toBe("Sáb 22:00–02:00 (dia seguinte)");
  });
  it("sigla do nome: sem espaços, 3 letras, maiúsculas", () => {
    expect(siglaDoNome("Ção Teste")).toBe("ÇÃO");
    expect(siglaDoNome("b x")).toBe("BX");
    expect(siglaDoNome("")).toBe("");
  });
});

describe("cruzamento", () => {
  it("almoço não cruza; horas que se cruzam no mesmo dia, sim", () => {
    expect(cruzamento([faixa(["1"], "06:00", "12:00"), faixa(["1"], "14:00", "20:00")])).toBeNull();
    expect(cruzamento([faixa(["1"], "06:00", "12:00"), faixa(["1", "2"], "11:00", "13:00")])).toEqual({
      a: 0,
      b: 1,
      dia: "Segunda-feira",
    });
  });
  it("domingo à noite entra na segunda; feriado é linha à parte; encostar não cruza", () => {
    expect(cruzamento([faixa(["0"], "22:00", "03:00"), faixa(["1"], "02:00", "06:00")])?.dia).toBe("Domingo");
    expect(cruzamento([faixa(["feriado"], "07:00", "12:00"), faixa(["feriado"], "11:00", "13:00")])?.dia).toBe(
      "Feriado",
    );
    expect(cruzamento([faixa(["feriado"], "22:00", "02:00"), faixa(["1"], "01:00", "05:00")])).toBeNull();
    expect(cruzamento([faixa(["6"], "08:00", "10:00"), faixa(["6"], "10:00", "12:00")])).toBeNull();
  });
});

describe("conversão da v1", () => {
  it("cada horário vira um com uma faixa; mesma ordem de campos; nada é descartado", () => {
    const v2 = converterV1(
      {
        itens: [
          { id: "a", nome: "Pão de mel", dias: ["1"], abre: "06:00", fecha: "07:00", ativo: false, criadoEm: "c" },
          { id: "b", nome: "Sem dias", abre: "07:00", fecha: "08:00" },
        ],
      },
      { agora: "2026-12-12T18:00:00.000Z", novoId: ids() },
    );
    expect(JSON.stringify(v2)).toBe(
      '{"version":2,"convertidoDaV1Em":"2026-12-12T18:00:00.000Z","itens":[' +
        '{"id":"a","nome":"Pão de mel","ativo":false,"criadoEm":"c","identidade":{"modo":"sigla","sigla":"PÃO","icone":"relogio"},"faixas":[{"id":"fx-t1","dias":["1"],"abre":"06:00","fecha":"07:00"}]},' +
        '{"id":"b","nome":"Sem dias","ativo":true,"identidade":{"modo":"sigla","sigla":"SEM","icone":"relogio"},"faixas":[{"id":"fx-t2","dias":[],"abre":"07:00","fecha":"08:00"}]}]}',
    );
  });
});

describe("validação da janela", () => {
  const ok = { modo: "sigla", sigla: "PAD", icone: "relogio" };
  const outros = [horario({ id: "hf-1", nome: "Loja Bairro" })];
  it("as mensagens, na ordem da tela antiga", () => {
    expect(validarCadastro({ nome: " L ", identidade: ok, faixas: [] }, outros, null)?.erro).toBe(
      "Informe o nome do horário.",
    );
    expect(validarCadastro({ nome: " loja   BAIRRO ", identidade: ok, faixas: [] }, outros, null)?.erro).toBe(
      'Já existe um horário com o nome "loja BAIRRO". Escolha outro nome.',
    );
    expect(validarCadastro({ nome: "Loja Bairro", identidade: ok, faixas: [] }, outros, "hf-1")?.erro).toBe(
      "Inclua pelo menos uma faixa de dias e horas.",
    );
    expect(validarCadastro({ nome: "Nova", identidade: { ...ok, sigla: "" }, faixas: [] }, outros, null)?.erro).toBe(
      "Informe a sigla do horário (até 3 caracteres) ou escolha um ícone.",
    );
    const so = (f: ReturnType<typeof faixa>[]) =>
      validarCadastro({ nome: "Nova", identidade: ok, faixas: f }, [], null);
    expect(so([faixa([], "06:00", "07:00")])?.erro).toBe("marque pelo menos um dia.");
    expect(so([faixa(["1"], "6:00", "07:00")])).toEqual({
      erro: "informe a hora em que abre (HH:MM).",
      foco: { campo: "abre", faixa: 0 },
    });
    expect(so([faixa(["1"], "06:00", "24:00")])?.erro).toBe("informe a hora em que fecha (HH:MM).");
    expect(so([faixa(["1"], "06:00", "06:00")])?.erro).toBe(
      "abrir e fechar na mesma hora não é um horário. Informe horas diferentes.",
    );
    expect(so([faixa(["1"], "06:00", "07:00"), faixa([], "08:00", "09:00")])?.erro).toBe(
      "Faixa 2: marque pelo menos um dia.",
    );
    expect(so([faixa(["3"], "06:00", "12:00"), faixa(["3"], "11:00", "18:00")])?.erro).toBe(
      "A Faixa 1 (06:00–12:00) e a Faixa 2 (11:00–18:00) se cruzam na Quarta-feira. Ajuste as horas ou os dias.",
    );
    expect(so([faixa(["6"], "06:00", "12:00"), faixa(["6"], "11:00", "18:00")])?.erro).toContain(
      "se cruzam no Sábado.",
    );
    expect(so([faixa(["1"], "06:00", "12:00")])).toBeNull();
  });
});

describe("horário criado por código", () => {
  it("mesmas regras; faixa com nome cortado em 30; ordem dos campos", () => {
    const novoId = ids();
    expect(montarHorarioPorCodigo({ nome: "x" }, [], { novoId })).toEqual({
      ok: false,
      erro: "Informe o nome do horário.",
    });
    expect(montarHorarioPorCodigo({ nome: "Café  noturno" }, [horario({ nome: "Café Noturno" })], { novoId })).toEqual({
      ok: false,
      erro: 'Já existe um horário com o nome "Café noturno".',
    });
    expect(
      montarHorarioPorCodigo({ nome: "Caixa", faixas: [{ dias: ["1"], abre: "06:00", fecha: "06:00" }] }, [], {
        novoId,
      }),
    ).toEqual({
      ok: false,
      erro: "Faixa inválida.",
    });
    const r = montarHorarioPorCodigo(
      {
        id: "hf-caixa-1M",
        nome: " Caixa   Teste ",
        faixas: [{ nome: "  Sábado comprido demais para caber no nome", dias: ["6"], abre: "06:00", fecha: "12:00" }],
      },
      [],
      { novoId },
    );
    expect(JSON.stringify(r)).toBe(
      '{"ok":true,"item":{"id":"hf-caixa-1M","nome":"Caixa Teste","identidade":{"modo":"sigla","sigla":"CAI","icone":"relogio"},"faixas":[{"id":"fx-t1","nome":"Sábado comprido demais para ca","dias":["6"],"abre":"06:00","fecha":"12:00"}],"ativo":true}}',
    );
  });
});

describe("lista da tela", () => {
  it("ativos primeiro, por nome; busca sem acento por nome, sigla e faixas", () => {
    const itens = [
      horario({ id: "1", nome: "Zeta", ativo: false }),
      horario({ id: "2", nome: "Café", identidade: { modo: "sigla", sigla: "CAF", icone: "relogio" } }),
      horario({ id: "3", nome: "Beta", faixas: [{ id: "f", dias: ["feriado"], abre: "07:00", fecha: "12:00" }] }),
    ];
    expect(listaDaTela(itens, "").map((h) => h.nome)).toEqual(["Beta", "Café", "Zeta"]);
    expect(listaDaTela(itens, "cafe").map((h) => h.nome)).toEqual(["Café"]);
    expect(listaDaTela(itens, "FERIADO").map((h) => h.nome)).toEqual(["Beta"]);
  });
});
