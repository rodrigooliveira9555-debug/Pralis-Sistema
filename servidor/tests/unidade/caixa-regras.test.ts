import assert from "node:assert/strict";
import { describe, it } from "vitest";
import * as Abertura from "../../shared/src/caixa/abertura-regras.ts";
import * as PrimeiraVenda from "../../shared/src/caixa/primeira-venda-regras.ts";
import * as TotaisPdv from "../../shared/src/caixa/totais-pdv-regras.ts";
import * as Comandas from "../../shared/src/caixa/comandas-regras.ts";
import * as Gerente from "../../shared/src/caixa/gerente-regras.ts";

// Caixa — as regras puras que saíram de dist/caixa/*-regras.js para servidor/shared/src/caixa/ (migração para TypeScript, 22/12/2026).
// Os casos são os MESMOS dos antigos tests/caixa-*-regras.cjs, convertidos linha por linha (cada "ok(() => {…})" virou um "it"), para
// provar que as regras de horário e de dinheiro continuam iguais.
/* eslint-disable @typescript-eslint/no-explicit-any */

describe("Caixa — Abertura: regras puras (dist/caixa/abertura-regras.js).", () => {
  const R: any = Abertura;
  it("o subgrupo de PDV aponta para a conta de posto (Caixa 1M … 4T); outros nomes não são posto", () => {
    assert.deepEqual(R.postoDoSubgrupo("1M"), {
      numero: 1,
      letra: "M",
      turno: "Manhã",
      contaId: "cx-1m",
    });
    assert.deepEqual(R.postoDoSubgrupo(" 4t "), {
      numero: 4,
      letra: "T",
      turno: "Tarde",
      contaId: "cx-4t",
    });
    assert.equal(R.postoDoSubgrupo("2m").contaId, "cx-2m");
    [
      "EMPRESAS",
      "IFOOD",
      "1X",
      "M1",
      "",
      null,
      undefined,
      "1MT",
      "Caixa 1M",
    ].forEach((x) => assert.equal(R.postoDoSubgrupo(x), null, String(x)));
  });
  it("sufixo do código: só letras e números, maiúsculas, sem acento", () => {
    assert.equal(R.sufixoDoSubgrupo("1m"), "1M");
    assert.equal(R.sufixoDoSubgrupo("Vendas Externas"), "VENDASEXTERNAS");
    assert.equal(R.sufixoDoSubgrupo("Atacadão"), "ATACADAO");
    assert.equal(R.sufixoDoSubgrupo("  "), "SG");
    assert.equal(R.sufixoDoSubgrupo(null), "SG");
  });
  it("identificador: CX-AAAAMMDD-<subgrupo>-NNN, único por dia e subgrupo", () => {
    const d = new Date(2026, 10, 27, 5, 55);
    assert.equal(
      R.codigoDoCaixa({ data: d, subgrupo: "1M" }),
      "CX-20261127-1M-001",
    );
    assert.equal(
      R.codigoDoCaixa({ data: "2026-11-27", subgrupo: "1m", existentes: [] }),
      "CX-20261127-1M-001",
    );
    assert.equal(
      R.codigoDoCaixa({
        data: d,
        subgrupo: "1M",
        existentes: ["CX-20261127-1M-001"],
      }),
      "CX-20261127-1M-002",
    );
    assert.equal(
      R.codigoDoCaixa({
        data: d,
        subgrupo: "1M",
        existentes: [
          "CX-20261127-1M-001",
          "CX-20261127-1M-007",
          "CX-20261127-1M-003",
        ],
      }),
      "CX-20261127-1M-008",
    );
    // outro subgrupo, outro dia e códigos que não seguem o formato não contam
    assert.equal(
      R.codigoDoCaixa({
        data: d,
        subgrupo: "1T",
        existentes: ["CX-20261127-1M-005"],
      }),
      "CX-20261127-1T-001",
    );
    assert.equal(
      R.codigoDoCaixa({
        data: d,
        subgrupo: "1M",
        existentes: [
          "CX-20261126-1M-004",
          "cx-90",
          undefined,
          "CX-20261127-1M-abc",
        ],
      }),
      "CX-20261127-1M-001",
    );
    assert.equal(
      R.codigoDoCaixa({
        data: d,
        subgrupo: "1M",
        existentes: ["CX-20261127-1M-999"],
      }),
      "CX-20261127-1M-1000",
    );
  });
  it("horário de referência: só com os dois horários válidos; fechar antes de abrir = dia seguinte", () => {
    assert.equal(R.horarioDeReferencia("06:00", "14:00"), "06:00 às 14:00");
    assert.equal(
      R.horarioDeReferencia("22:00", "06:00"),
      "22:00 às 06:00 (dia seguinte)",
    );
    ["", undefined, null].forEach((x) =>
      assert.equal(R.horarioDeReferencia(x, "14:00"), ""),
    );
    assert.equal(R.horarioDeReferencia("06:00", ""), "");
    assert.equal(R.horarioDeReferencia("6:00", "14:00"), "");
    assert.equal(R.horarioDeReferencia("25:00", "14:00"), "");
  });
  it("horário cadastrado para o dia da semana e o turno (Horários Empresa: dias × m/t/f; 0 = domingo)", () => {
    const doc = {
      dias: {
        "1": {
          m: { abre: "06:00", fecha: "13:51" },
          t: { abre: "13:51", fecha: "22:00" },
          f: { abre: "06:00", fecha: "22:00" },
        },
        "0": {
          m: { abre: "06:00", fecha: "12:30" },
          t: { abre: "", fecha: "" },
          f: { abre: "", fecha: "" },
        },
      },
    };
    const segunda = new Date(2026, 10, 23); // 23/11/2026 é segunda-feira
    const domingo = new Date(2026, 10, 29);
    assert.equal(segunda.getDay(), 1);
    assert.equal(domingo.getDay(), 0);
    assert.deepEqual(R.faixaDoDia(doc, segunda, "M"), {
      abre: "06:00",
      fecha: "13:51",
    });
    assert.deepEqual(R.faixaDoDia(doc, segunda, "t"), {
      abre: "13:51",
      fecha: "22:00",
    });
    assert.deepEqual(R.faixaDoDia(doc, domingo, "M"), {
      abre: "06:00",
      fecha: "12:30",
    });
    assert.equal(R.faixaDoDia(doc, domingo, "T"), null); // tarde de domingo sem horário
    assert.equal(R.faixaDoDia(doc, new Date(2026, 10, 24), "M"), null); // terça não cadastrada
    assert.equal(R.faixaDoDia(doc, segunda, "F"), null); // só turno M ou T
    assert.equal(R.faixaDoDia(doc, segunda, ""), null);
    assert.equal(R.faixaDoDia(null, segunda, "M"), null);
    assert.equal(R.faixaDoDia({}, segunda, "M"), null);
    assert.deepEqual(R.faixaDoDia(doc, "1", "M"), {
      abre: "06:00",
      fecha: "13:51",
    }); // o dia também pode vir como chave
    assert.equal(
      R.faixaDoDia(
        { dias: { "1": { m: { abre: "6:00", fecha: "13:51" } } } },
        segunda,
        "M",
      ),
      null,
    ); // hora fora do formato
  });
  it("feriado cadastrado: primeiro se olha o dia; sendo feriado, vale SÓ a faixa Feriado, nos dois turnos, sem cair no dia da semana (Washington, 01/12/2026, dúvida 6)", () => {
    const terca = new Date(2026, 11, 1);
    const doc = {
      dias: {
        "2": {
          m: { abre: "06:00", fecha: "13:51" },
          t: { abre: "13:51", fecha: "22:00" },
        },
        feriado: {
          m: { abre: "07:00", fecha: "12:00" },
          t: { abre: "", fecha: "" },
        },
      },
    };
    assert.deepEqual(R.faixaDoDia(doc, terca, "M", true), {
      abre: "07:00",
      fecha: "12:00",
      doFeriado: true,
    });
    assert.deepEqual(R.faixaDoDia(doc, terca, "M", false), {
      abre: "06:00",
      fecha: "13:51",
    });
    assert.deepEqual(R.faixaDoDia(doc, terca, "M"), {
      abre: "06:00",
      fecha: "13:51",
    }); // sem o quarto argumento: dia da semana
    assert.equal(R.faixaDoDia(doc, terca, "T", true), null); // feriado sem faixa de tarde: não cai no dia da semana (a linha Feriado sempre tem os dois turnos)
    const docFer = {
      dias: {
        "2": {
          m: { abre: "06:00", fecha: "13:51" },
          t: { abre: "13:51", fecha: "22:00" },
        },
        feriado: {
          m: { abre: "07:00", fecha: "12:00" },
          t: { abre: "08:00", fecha: "14:00" },
        },
      },
    };
    assert.deepEqual(R.faixaDoDia(docFer, terca, "M", true), {
      abre: "07:00",
      fecha: "12:00",
      doFeriado: true,
    }); // os dois turnos do feriado
    assert.deepEqual(R.faixaDoDia(docFer, terca, "T", true), {
      abre: "08:00",
      fecha: "14:00",
      doFeriado: true,
    });
    assert.equal(
      R.faixaDoDia(
        { dias: { feriado: { m: { abre: "07:00", fecha: "12:00" } } } },
        terca,
        "M",
        true,
      ).doFeriado,
      true,
    );
    const h = {
      ativo: true,
      faixas: [
        { dias: ["2"], abre: "06:00", fecha: "20:00" },
        { dias: ["feriado"], abre: "08:00", fecha: "14:00" },
      ],
    };
    assert.deepEqual(R.faixaDoHorario(h, terca, true), {
      abre: "08:00",
      fecha: "14:00",
      doFeriado: true,
    });
    assert.deepEqual(R.faixaDoHorario(h, terca, false), {
      abre: "06:00",
      fecha: "20:00",
    });
    assert.equal(
      R.faixaDoHorario(
        {
          ativo: true,
          faixas: [{ dias: ["2"], abre: "06:00", fecha: "20:00" }],
        },
        terca,
        true,
      ),
      null,
    ); // horário próprio sem faixa de feriado: null (aí vale a linha Feriado de Horários Empresa)
  });
  it("faixaDoPosto: a MESMA regra da Abertura e da Vendas dos PDVs — horário do próprio caixa; sem faixa no dia, Horários Empresa do turno; feriado vale só a linha Feriado", () => {
    const terca = new Date(2026, 11, 1);
    const domingo = new Date(2026, 11, 6);
    const caixa = {
      ativo: true,
      faixas: [
        { dias: ["1", "2", "3", "4", "5"], abre: "06:00", fecha: "13:59" },
        { dias: ["6"], abre: "06:00", fecha: "12:30" },
        { dias: ["feriado"], abre: "06:00", fecha: "12:30" },
      ],
    };
    const doc = {
      dias: {
        "0": {
          m: { abre: "07:00", fecha: "12:00" },
          t: { abre: "", fecha: "" },
        },
        "2": { m: { abre: "05:00", fecha: "13:00" } },
        feriado: {
          m: { abre: "08:00", fecha: "11:00" },
          t: { abre: "08:00", fecha: "11:00" },
        },
      },
    };
    assert.deepEqual(
      R.faixaDoPosto({
        horario: caixa,
        doc,
        letra: "M",
        data: terca,
        feriado: false,
      }),
      { abre: "06:00", fecha: "13:59" },
    ); // o do caixa vence o da empresa
    assert.deepEqual(
      R.faixaDoPosto({
        horario: caixa,
        doc,
        letra: "M",
        data: domingo,
        feriado: false,
      }),
      { abre: "07:00", fecha: "12:00" },
    ); // domingo não está no caixa: vale Horários Empresa
    assert.equal(
      R.faixaDoPosto({
        horario: caixa,
        doc,
        letra: "T",
        data: domingo,
        feriado: false,
      }),
      null,
    ); // sem faixa nenhuma
    assert.deepEqual(
      R.faixaDoPosto({
        horario: caixa,
        doc,
        letra: "M",
        data: terca,
        feriado: true,
      }),
      { abre: "06:00", fecha: "12:30", doFeriado: true },
    ); // feriado: a faixa Feriado do caixa
    assert.deepEqual(
      R.faixaDoPosto({
        horario: null,
        doc,
        letra: "T",
        data: terca,
        feriado: true,
      }),
      { abre: "08:00", fecha: "11:00", doFeriado: true },
    ); // sem horário no caixa: a linha Feriado da empresa, nos dois turnos
    assert.deepEqual(
      R.faixaDoPosto({
        horario: null,
        doc,
        letra: "M",
        data: terca,
        feriado: false,
      }),
      { abre: "05:00", fecha: "13:00" },
    );
    assert.equal(
      R.faixaDoPosto({
        horario: null,
        doc: null,
        letra: "M",
        data: terca,
        feriado: false,
      }),
      null,
    );
  });
  it("a linha de horário da Abertura, separada do hardware", () => {
    const faixa = { abre: "06:00", fecha: "13:51" };
    assert.equal(
      R.textoDoHorarioDoDia("Segunda-feira", faixa),
      "Segunda-feira: 06:00 às 13:51",
    );
    assert.equal(
      R.textoDoHorarioDoDia("Sábado", { abre: "22:00", fecha: "02:00" }),
      "Sábado: 22:00 às 02:00 (dia seguinte)",
    );
    assert.equal(
      R.textoDoHorarioDoDia("Domingo", null),
      "Domingo: sem horário cadastrado",
    );
    assert.equal(R.textoDoHorarioDoDia("", faixa), "Hoje: 06:00 às 13:51");
    assert.equal(R.rotuloDoHardware, undefined); // o nome sai sozinho, sem horário nem turno
  });
  it("horário PRÓPRIO do subgrupo (VND - Horário de Funcionamento): vale o do dia da semana; sem faixa no dia, desativado ou vazio, null (aí vale Horários Empresa)", () => {
    const segunda = new Date(2026, 10, 30); // segunda-feira
    const domingo = new Date(2026, 11, 6);
    const h = {
      ativo: true,
      faixas: [
        { dias: ["1", "2", "3", "4", "5"], abre: "06:00", fecha: "20:00" },
        { dias: ["6", "0"], abre: "07:00", fecha: "13:00" },
      ],
    };
    assert.deepEqual(R.faixaDoHorario(h, segunda), {
      abre: "06:00",
      fecha: "20:00",
    });
    assert.deepEqual(R.faixaDoHorario(h, domingo), {
      abre: "07:00",
      fecha: "13:00",
    });
    assert.deepEqual(R.faixaDoHorario(h, "3"), {
      abre: "06:00",
      fecha: "20:00",
    }); // o dia pode vir como texto
    const almoco = {
      ativo: true,
      faixas: [
        { dias: ["1"], abre: "14:00", fecha: "20:00" },
        { dias: ["1"], abre: "06:00", fecha: "12:00" },
      ],
    };
    assert.deepEqual(R.faixaDoHorario(almoco, segunda), {
      abre: "06:00",
      fecha: "20:00",
    }); // abre na mais cedo, fecha na última
    assert.equal(
      R.faixaDoHorario(
        {
          ativo: true,
          faixas: [{ dias: ["2"], abre: "06:00", fecha: "20:00" }],
        },
        segunda,
      ),
      null,
    );
    assert.equal(R.faixaDoHorario({ ...h, ativo: false }, segunda), null);
    assert.equal(
      R.faixaDoHorario(
        { ativo: true, faixas: [{ dias: ["1"], abre: "6h", fecha: "20:00" }] },
        segunda,
      ),
      null,
    );
    [null, undefined, {}, { faixas: null }].forEach((x) =>
      assert.equal(R.faixaDoHorario(x, segunda), null),
    );
  });
});

describe("Caixa — Hora de abertura = primeira venda do PDV: regras puras (dist/caixa/primeira-venda-regras.js), P-66 item 1.", () => {
  const R: any = PrimeiraVenda;
  it("horas: validação (com ou sem segundos) e conversões", () => {
    assert.equal(R.horaValida("06:00"), true);
    assert.equal(R.horaValida("06:19:25"), true);
    ["6:00", "24:00", "09:60", "09:30:60", "", null, "abc"].forEach((x) =>
      assert.equal(R.horaValida(x), false, String(x)),
    );
    assert.equal(R.min("09:30"), 570);
    assert.equal(R.min("09:30:45"), 570); // minutos ignoram os segundos
    assert.equal(R.seg("09:30:45"), 34245);
    assert.equal(R.seg("09:30"), 34200);
    assert.equal(R.hhmm(570), "09:30");
    assert.equal(R.hhmmss(34245), "09:30:45");
    assert.equal(R.hhmmss(-5), "00:00:00");
  });
  it("instante da API (com fuso) vira hora de Brasília em HH:MM:SS, como no relatório da API", () => {
    assert.equal(R.horaDeInstante("2026-11-30T09:12:30-03:00"), "09:12:30");
    assert.equal(R.horaDeInstante("2026-11-30T12:12:05Z"), "09:12:05");
    assert.equal(R.horaDeInstante("2026-11-30T00:05:00-03:00"), "00:05:00");
    assert.equal(R.horaDeInstante("lixo"), "");
    assert.equal(R.horaDeInstante(null), "");
  });
  it("a primeira venda do PDV é a hora de abertura, sem teto de 60 min (abertura às 9h, primeira venda às 6h vale 6h)", () => {
    assert.equal(
      R.horaDeAbertura({ primeira: "06:19:25", agora: "14:42:10" }),
      "06:19:25",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "06:00", agora: "09:00:00" }),
      "06:00:00",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "08:59:59", agora: "09:00:00" }),
      "08:59:59",
    );
  });
  it("sem venda do PDV na API, vale a hora atual (sempre com segundos)", () => {
    assert.equal(
      R.horaDeAbertura({ primeira: "", agora: "09:00:07" }),
      "09:00:07",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: null, agora: "09:00:07" }),
      "09:00:07",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "lixo", agora: "09:00:07" }),
      "09:00:07",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "", agora: "09:00" }),
      "09:00:00",
    );
  });
  it("nunca depois de agora", () => {
    assert.equal(
      R.horaDeAbertura({ primeira: "09:30:00", agora: "09:00:00" }),
      "09:00:00",
    );
  });
  it("piso: nunca antes do minuto seguinte ao fechamento do caixa anterior do mesmo PDV", () => {
    const sete = R.min("07:00");
    assert.equal(
      R.horaDeAbertura({ primeira: "06:30:10", agora: "09:00:00", piso: sete }),
      "07:01:00",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "07:00:59", agora: "09:00:00", piso: sete }),
      "07:01:00",
    ); // no mesmo minuto também recua para o seguinte
    assert.equal(
      R.horaDeAbertura({ primeira: "07:01:00", agora: "09:00:00", piso: sete }),
      "07:01:00",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "08:00:30", agora: "09:00:00", piso: sete }),
      "08:00:30",
    );
    assert.equal(
      R.horaDeAbertura({ primeira: "06:30:00", agora: "07:00:30", piso: sete }),
      "07:00:30",
    ); // o piso passaria de agora: vale agora
  });
  it("a partir de quando pedir à API", () => {
    assert.equal(R.apartirDe(R.min("07:00")), "07:01");
    assert.equal(R.apartirDe(null), "");
    assert.equal(R.apartirDe(undefined), "");
  });
  it("janela da Vendas dos PDVs: início = primeira venda do PDV (se existe); fim = fecha do horário do caixa", () => {
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: "06:13:48" }),
      { inicio: "06:13", fim: "13:59", daPrimeiraVenda: true },
    );
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: "05:50:02" }),
      { inicio: "05:50", fim: "13:59", daPrimeiraVenda: true },
    ); // antes do abre: vale a primeira venda
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: "" }),
      { inicio: "06:00", fim: "13:59", daPrimeiraVenda: false },
    ); // sem venda: o horário do caixa
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: null }),
      { inicio: "06:00", fim: "13:59", daPrimeiraVenda: false },
    );
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: "lixo" }),
      { inicio: "06:00", fim: "13:59", daPrimeiraVenda: false },
    );
    assert.deepEqual(
      R.janelaDoTurno({ abre: "06:00", fecha: "13:59", primeira: "14:10:00" }),
      { inicio: "06:00", fim: "13:59", daPrimeiraVenda: false },
    ); // primeira venda depois do fecha: o PDV não vendeu no turno
    assert.deepEqual(
      R.janelaDoTurno({ abre: "13:59", fecha: "22:00", primeira: "14:02:30" }),
      { inicio: "14:02", fim: "22:00", daPrimeiraVenda: true },
    ); // turno da tarde
  });
});

describe("Caixa — Totais do PDV vindos da API de vendas: regras puras (dist/caixa/totais-pdv-regras.js), P-66.", () => {
  const R: any = TotaisPdv;
  it("cada linha da API cai numa das cinco formas pela categoria ou pelo nome (sem acento, sem maiúscula)", () => {
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: "dinheiro",
        formaPagamento: "Dinheiro",
      }),
      "dinheiro",
    );
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: null,
        formaPagamento: "CARTÃO DE CRÉDITO",
      }),
      "credito",
    );
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: null,
        formaPagamento: "Cartão Débito",
      }),
      "debito",
    );
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: "PIX",
        formaPagamento: "Transferência",
      }),
      "pix",
    );
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: null,
        formaPagamento: "Voucher refeição",
      }),
      "voucher",
    );
  });
  it('o que não casa vai para "outros" (a tela mostra); linha vazia também não quebra', () => {
    assert.equal(
      R.formaDaCasca({
        categoriaFechamentoCaixa: null,
        formaPagamento: "Cliente (fiado)",
      }),
      "outros",
    );
    assert.equal(R.formaDaCasca({}), "outros");
    assert.equal(R.formaDaCasca(null), "outros");
  });
  it('totais em centavos, somados por forma; o total inclui "outros"', () => {
    const t = R.totaisDaCasca([
      {
        formaPagamento: "Dinheiro",
        categoriaFechamentoCaixa: "dinheiro",
        total: 100.5,
        quantidade: 3,
      },
      {
        formaPagamento: "Dinheiro",
        categoriaFechamentoCaixa: "dinheiro",
        total: 20,
        quantidade: 1,
      },
      {
        formaPagamento: "Cartão Crédito",
        categoriaFechamentoCaixa: null,
        total: 89.3,
        quantidade: 2,
      },
      {
        formaPagamento: "Pix",
        categoriaFechamentoCaixa: "pix",
        total: 54.8,
        quantidade: 3,
      },
      {
        formaPagamento: "Cliente (fiado)",
        categoriaFechamentoCaixa: null,
        total: 10,
        quantidade: 1,
      },
    ]);
    assert.deepEqual(t, {
      dinheiro: 12050,
      credito: 8930,
      debito: 0,
      pix: 5480,
      voucher: 0,
      outros: 1000,
      total: 27460,
    });
  });
  it("sem linhas: tudo zero; valor sujo vira zero; reais com centavos quebrados arredondam", () => {
    assert.deepEqual(R.totaisDaCasca([]), {
      dinheiro: 0,
      credito: 0,
      debito: 0,
      pix: 0,
      voucher: 0,
      outros: 0,
      total: 0,
    });
    assert.equal(R.totaisDaCasca(undefined).total, 0);
    assert.equal(
      R.totaisDaCasca([{ formaPagamento: "Pix", total: "lixo" }]).pix,
      0,
    );
    assert.equal(R.centavos(0.1 + 0.2), 30);
  });
});

describe("Caixa — Monitor de comandas: regras puras (dist/caixa/comandas-regras.js), Especificação do Módulo de Vendas item 4.5 (P-66).", () => {
  const R: any = Comandas;
  const c = (
    numero: number,
    inicio: number,
    fim: number | null,
    pdv = "P1",
  ) => ({ numero, pdv, inicio, fim });

  it("tempo da comanda: do primeiro produto até o pagamento; aberta conta até agora", () => {
    assert.equal(R.minutosDe(c(1, 10, 25), 100), 15);
    assert.equal(R.minutosDe(c(2, 90, null), 100), 10);
    assert.equal(R.minutosDe(c(3, 50, 40), 100), 0); // nunca negativo
  });
  it("o tempo médio é só das comandas pagas; sem nenhuma paga não há média", () => {
    assert.equal(R.tempoMedio([c(1, 0, 10), c(2, 0, 20), c(3, 5, null)]), 15);
    assert.equal(R.tempoMedio([c(3, 5, null)]), null);
    assert.equal(R.tempoMedio([]), null);
    assert.equal(R.tempoMedio(undefined), null);
  });
  it("alerta = acima da média; igual à média não alerta; aberta que passou da média alerta; sem média, nada", () => {
    const l = [
      c(1, 0, 10),
      c(2, 0, 20),
      c(3, 0, 15),
      c(4, 70, null),
      c(5, 99, null),
    ]; // média das pagas = 15; agora = 100
    assert.deepEqual(
      R.excedidas(l, 100).map((x: any) => x.numero),
      [2, 4],
    ); // 20 min e 30 min (aberta); 15 = média não alerta; 1 min não alerta
    assert.deepEqual(R.excedidas([c(9, 0, null)], 100), []); // sem comanda paga não há média
    assert.deepEqual(R.excedidas(l, 100, 40), []); // média informada de fora também vale
  });
  it('textos do alerta: "Comanda N com mais de T minutos" e "X comandas com tempo excedido"', () => {
    assert.equal(
      R.textoAlerta(c(214, 0, 30), 12.33),
      "Comanda 214 com mais de 12 minutos",
    );
    assert.equal(
      R.textoAlerta(c(7, 0, 5), 1.4),
      "Comanda 7 com mais de 1 minuto",
    );
    assert.equal(
      R.textoAlerta(c(7, 0, 5), 0.4),
      "Comanda 7 com mais de 1 minuto",
    ); // piso de 1 minuto
    assert.equal(R.textoResumo(1), "1 comanda com tempo excedido");
    assert.equal(R.textoResumo(3), "3 comandas com tempo excedido");
  });
});

describe("Caixa — Gerente responsável pelo fechamento: regras puras (dist/caixa/gerente-regras.js), P-66 (fecha o item 7 do P-61).", () => {
  const R: any = Gerente;
  const pessoas = [
    {
      id: "p1",
      name: "Rodrigo",
      jobName: "Caixa",
      jobKey: "ref:1",
      areaIds: ["a1"],
      active: true,
    },
    {
      id: "p2",
      name: "Patrícia",
      jobName: "Gerência Loja",
      jobKey: "ref:9",
      areaIds: ["a1"],
      active: true,
    },
    {
      id: "p3",
      name: "Marcos",
      jobName: "Gerência Loja",
      jobKey: "ref:9",
      areaIds: ["a2"],
      active: true,
    },
    {
      id: "p4",
      name: "Antiga",
      jobName: "Gerência Loja",
      jobKey: "ref:9",
      areaIds: ["a1"],
      active: false,
    },
    {
      id: "p5",
      name: "Sem cargo",
      jobName: "",
      jobKey: "",
      areaIds: [],
      active: true,
    },
  ];
  const lideres: any = { "ref:1": "ref:9", "ref:2": "" };
  const base = {
    pessoas,
    liderDoCargo: (id: any) => lideres[id] || "",
    nomeDoCargo: (id: any) =>
      (({ "ref:1": "Caixa", "ref:9": "Gerência Loja" }) as any)[id] || "",
  };

  it("o líder direto do cargo do operador, na mesma área, entra sozinho (a inativa e quem é de outra área ficam de fora)", () => {
    const r = R.gerentesDoOperador({ ...base, colaboradorId: "p1" });
    assert.equal(r.situacao, "ok");
    assert.deepEqual(r.candidatos, [{ id: "p2", name: "Patrícia" }]);
  });
  it("id vem como número ou texto: compara como texto", () => {
    assert.equal(
      R.gerentesDoOperador({
        ...base,
        colaboradorId: "p1",
        pessoas: pessoas.map((p) => ({ ...p, id: p.id })),
      }).situacao,
      "ok",
    );
    const num = [
      { id: 1, name: "Op", jobKey: "c1", areaIds: [1], active: true },
      { id: 2, name: "Chefe", jobKey: "c2", areaIds: [1], active: true },
    ];
    assert.equal(
      R.gerentesDoOperador({
        colaboradorId: "1",
        pessoas: num,
        liderDoCargo: () => "c2",
      }).candidatos[0].name,
      "Chefe",
    );
  });
  it("sem ninguém na mesma área, valem todos os que ocupam o cargo líder; havendo mais de um, o operador escolhe (varios)", () => {
    const so = pessoas.filter((p) => p.id !== "p2" && p.id !== "p4");
    const r = R.gerentesDoOperador({
      ...base,
      pessoas: so,
      colaboradorId: "p1",
    });
    assert.equal(r.situacao, "ok");
    assert.deepEqual(r.candidatos, [{ id: "p3", name: "Marcos" }]);
    const dois = [
      ...pessoas,
      {
        id: "p6",
        name: "Júlia",
        jobName: "Gerência Loja",
        jobKey: "ref:9",
        areaIds: ["a1"],
        active: true,
      },
    ];
    const v = R.gerentesDoOperador({
      ...base,
      pessoas: dois,
      colaboradorId: "p1",
    });
    assert.equal(v.situacao, "varios");
    assert.deepEqual(
      v.candidatos.map((c: any) => c.name),
      ["Patrícia", "Júlia"],
    );
  });
  it("cada elo que falta devolve a situação e o motivo (nada de texto livre para fugir)", () => {
    const f = (o: any) => R.gerentesDoOperador({ ...base, ...o });
    assert.equal(f({ colaboradorId: "" }).situacao, "sem-colaborador");
    assert.equal(f({ colaboradorId: null }).situacao, "sem-colaborador");
    assert.equal(f({ colaboradorId: undefined }).situacao, "sem-colaborador");
    assert.equal(
      f({ colaboradorId: "nao-existe" }).situacao,
      "colaborador-nao-encontrado",
    );
    assert.equal(f({ colaboradorId: "p5" }).situacao, "sem-cargo");
    assert.equal(f({ colaboradorId: "p5" }).candidatos.length, 0);
    const semLider = f({ colaboradorId: "p1", liderDoCargo: () => "" });
    assert.equal(semLider.situacao, "sem-lider");
    assert.match(semLider.motivo, /Líder direto/);
    assert.match(semLider.motivo, /Caixa/);
    const semPessoa = f({
      colaboradorId: "p1",
      pessoas: pessoas.filter((p) => !["p2", "p3"].includes(p.id)),
    });
    assert.equal(semPessoa.situacao, "sem-pessoa");
    assert.match(semPessoa.motivo, /Gerência Loja/);
  });
  it("o próprio operador nunca é o gerente dele, mesmo ocupando o cargo líder", () => {
    const mesmo = [
      { id: "x", name: "Eu", jobKey: "c", areaIds: [], active: true },
    ];
    assert.equal(
      R.gerentesDoOperador({
        colaboradorId: "x",
        pessoas: mesmo,
        liderDoCargo: () => "c",
      }).situacao,
      "sem-pessoa",
    );
  });
  it("entrada suja não quebra", () => {
    assert.equal(
      R.gerentesDoOperador({
        colaboradorId: "p1",
        pessoas: undefined,
        liderDoCargo: undefined,
      }).situacao,
      "colaborador-nao-encontrado",
    );
  });
});
