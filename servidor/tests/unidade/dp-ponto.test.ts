import { Ponto as P } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Ponto (DP bloco 10): leitor do AFD (Portaria 671, leiaute de 31/07/2026) e encaixe previsto × realizado × ajustado. CPFs fictícios
// gerados aqui (dígitos válidos, não são de ninguém conhecido).

function cpf(base: string): string {
  const d = (s: string, n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(s[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return String(r === 10 ? 0 : r);
  };
  const nove = base.padStart(9, "0").slice(0, 9);
  const dez = nove + d(nove, 9);
  return dez + d(dez, 10);
}
const CPF_A = cpf("123456789");
const CPF_B = cpf("987654321");
const dh = (dia: string, hora: string) => `${dia}T${hora}:00-0300`;
const cab = (extra: Partial<P.CabecalhoAfd> = {}) =>
  P.linhaCabecalho({
    cnpj: "12345678000190",
    razao: "PADARIA DE TESTE",
    repNumero: "12345",
    de: "2026-12-01",
    ate: "2026-12-02",
    geradoEm: dh("2026-12-03", "08:00"),
    ...extra
  });
const afd = (...linhas: string[]) => linhas.join("\r\n") + "\r\n";

describe("CRC-16/KERMIT", () => {
  it("bate com o exemplo do leiaute", () => expect(P.crc16Kermit("123456789")).toBe("2189"));
});

describe("lerAfd", () => {
  it("lê cabeçalho, marcações tipo 3 e tipo 7, ignora trailer, assinatura e outros tipos", () => {
    const l3 = P.linhaTipo3(1, dh("2026-12-01", "06:02"), CPF_A);
    const l7 = P.linhaTipo7SemHash(2, dh("2026-12-01", "09:05"), CPF_B, dh("2026-12-01", "09:05")) + "a".repeat(64);
    const tipo5 = "000000003" + "5" + " ".repeat(108);
    const r = P.lerAfd(afd(cab(), l3, l7, tipo5, P.linhaTrailer(1, 1), P.LINHA_ASSINATURA));
    expect(r.problema).toBeNull();
    expect(r.leiaute).toBe("004");
    expect(r.repNumero).toBe("00000000000012345");
    expect([r.periodoDe, r.periodoAte]).toEqual(["2026-12-01", "2026-12-02"]);
    expect(r.batidas.map((b) => [b.nsr, b.tipo, b.data, b.hora, b.fuso, b.cpf])).toEqual([
      [1, 3, "2026-12-01", "06:02", "-0300", CPF_A],
      [2, 7, "2026-12-01", "09:05", "-0300", CPF_B]
    ]);
    expect(r.batidas[1]!.repHash).toBe("a".repeat(64));
    expect(r.ignoradas).toBe(3);
    expect(r.erros).toEqual([]);
    expect(r.avisosCrc).toBe(0);
    expect(r.avisoTrailer).toBeNull();
  });

  it("aceita LF sem CR, BOM e leiaute 003", () => {
    const r = P.lerAfd("﻿" + [cab({ leiaute: "003" }), P.linhaTipo3(7, dh("2026-12-01", "07:00"), CPF_A)].join("\n"));
    expect(r.problema).toBeNull();
    expect(r.leiaute).toBe("003");
    expect(r.batidas).toHaveLength(1);
  });

  it("recusa arquivo vazio, sem cabeçalho, leiaute antigo da 1510 e versão desconhecida", () => {
    expect(P.lerAfd("").problema).toMatch(/vazio/);
    expect(P.lerAfd(afd(P.linhaTipo3(1, dh("2026-12-01", "07:00"), CPF_A))).problema).toMatch(/cabeçalho/);
    expect(P.lerAfd(afd("0000000001" + "x".repeat(222))).problema).toMatch(/1510/);
    const v9 = cab().slice(0, 250) + "009" + cab().slice(253);
    expect(P.lerAfd(afd(v9)).problema).toMatch(/009/);
  });

  it("conta como erro, com o número da linha e sem o CPF: data inválida, CPF inválido, tamanho errado, NSR repetido", () => {
    const ok = P.linhaTipo3(1, dh("2026-12-01", "07:00"), CPF_A);
    const dataRuim = P.linhaTipo3(2, "2026-02-30T07:00:00-0300", CPF_A);
    const horaRuim = P.linhaTipo3(3, dh("2026-12-01", "25:00"), CPF_A);
    const cpfRuim = P.linhaTipo3(4, dh("2026-12-01", "07:00"), "12345678900");
    const curta = ok.slice(0, 40);
    const repetida = P.linhaTipo3(1, dh("2026-12-01", "08:00"), CPF_A);
    const lixo = "abc";
    const r = P.lerAfd(afd(cab(), ok, dataRuim, horaRuim, cpfRuim, curta, repetida, lixo));
    expect(r.batidas).toHaveLength(1);
    expect(r.erros.map((e) => e.linha)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(r.erros.some((e) => e.motivo.includes(CPF_A))).toBe(false);
    expect(r.erros.find((e) => e.linha === 7)!.motivo).toMatch(/repetido/);
  });

  it("CRC diferente vira aviso, não erro; trailer que não bate vira aviso", () => {
    const l = P.linhaTipo3(1, dh("2026-12-01", "07:00"), CPF_A);
    const crcErrado = l.slice(0, 46) + "0000";
    const r = P.lerAfd(afd(cab(), crcErrado, P.linhaTrailer(5, 0)));
    expect(r.batidas).toHaveLength(1);
    expect(r.avisosCrc).toBe(1);
    expect(r.avisoTrailer).toMatch(/5 marcações/);
  });

  it("tipo 7 sem hash ou com coletor fora do leiaute é erro", () => {
    const base = P.linhaTipo7SemHash(1, dh("2026-12-01", "07:00"), CPF_A, dh("2026-12-01", "07:00"));
    const semHash = base + "z".repeat(64);
    const coletor = base.slice(0, 70) + "09" + base.slice(72) + "b".repeat(64);
    const r = P.lerAfd(afd(cab(), semHash, coletor));
    expect(r.batidas).toHaveLength(0);
    expect(r.erros).toHaveLength(2);
  });

  it("CPF com 11 dígitos e espaço (preenchido pela esquerda) também vale", () => {
    const corpo = "000000001" + "3" + dh("2026-12-01", "07:00") + CPF_A + " ";
    const r = P.lerAfd(afd(cab(), corpo + P.crc16Kermit(corpo)));
    expect(r.batidas[0]!.cpf).toBe(CPF_A);
  });
});

// ---------- Encaixe ----------

const HORARIO: P.HorarioDoPosto = {
  nome: "Manhã",
  escala: "6x1",
  diasSemana: [1, 2, 3, 4, 5, 6],
  entrada: "06:00",
  saida: "15:00",
  intervaloInicio: "09:00",
  intervaloMin: 30,
  porDia: {}
};
const TOL = { marcacaoMin: 5, diaMin: 10 };
const SEG = "2026-12-07"; // segunda-feira
let n = 0;
const bat = (hora: string): P.BatidaDoDia => ({ id: "b" + ++n, hora, nsr: n, origem: "exemplo" });
const aj = (posicao: P.Posicao, tipo: P.TipoAjuste, extra: Partial<P.AjusteDoDia> = {}): P.AjusteDoDia => ({
  id: "a" + ++n,
  posicao,
  tipo,
  batidaId: null,
  hora: null,
  motivo: "conferido",
  porNome: "DP",
  criadoEm: `2026-12-08T10:00:${String(n).padStart(2, "0")}Z`,
  ...extra
});

describe("previstoDoDia", () => {
  it("4 posições com intervalo, folga fora dos dias, horário próprio do dia, sem intervalo = 2 posições", () => {
    const p = P.previstoDoDia(HORARIO, SEG);
    expect(p.tipo === "trabalho" && p.posicoes.map((x) => x.hora)).toEqual(["06:00", "09:00", "09:30", "15:00"]);
    expect(P.previstoDoDia(HORARIO, "2026-12-06").tipo).toBe("folga");
    const sab = P.previstoDoDia({ ...HORARIO, porDia: { "6": { entrada: "07:00", saida: "11:00", intervaloMin: 0 } } }, "2026-12-12");
    expect(sab.tipo === "trabalho" && sab.posicoes.map((x) => [x.posicao, x.hora])).toEqual([
      [1, "07:00"],
      [4, "11:00"]
    ]);
    expect(P.previstoDoDia(null, SEG).tipo).toBe("sem_horario");
    expect(P.previstoDoDia({ ...HORARIO, escala: "12x36" }, SEG).tipo).toBe("nao_calculado");
    expect(P.previstoDoDia({ ...HORARIO, entrada: "22:00", saida: "06:00" }, SEG).tipo).toBe("nao_calculado");
  });
});

describe("calcularDia", () => {
  const prev = P.previstoDoDia(HORARIO, SEG);

  it("exemplo do PLT §4.6: 09:05·09:32·15:03 → sem marcação na entrada e dia ambíguo", () => {
    const d = P.calcularDia(prev, [bat("09:05"), bat("09:32"), bat("15:03")], [], TOL, P.DIA_INTEIRO);
    expect(d.posicoes.map((p) => p.hora)).toEqual([null, "09:05", "09:32", "15:03"]);
    expect(d.posicoes[0]!.estado).toBe("sem_marcacao");
    expect(d.situacao).toBe("ambiguo");
    expect(d.pendente).toBe(true);
  });

  it("ajuste 'sem marcação' na entrada resolve; o realizado não muda", () => {
    const b = [bat("09:05"), bat("09:32"), bat("15:03")];
    const d = P.calcularDia(prev, b, [aj(1, "sem_marcacao")], TOL, P.DIA_INTEIRO);
    expect(d.situacao).toBe("ajustado");
    expect(d.posicoes[0]!.estado).toBe("ajuste_sem_marcacao");
    expect(b.map((x) => x.hora)).toEqual(["09:05", "09:32", "15:03"]);
  });

  it("ajuste que põe a batida em outra posição tira ela do encaixe automático", () => {
    const b = [bat("09:05"), bat("09:32"), bat("15:03")];
    const d = P.calcularDia(prev, b, [aj(1, "batida", { batidaId: b[0]!.id })], TOL, P.DIA_INTEIRO);
    expect(d.posicoes.map((p) => p.hora)).toEqual(["09:05", null, "09:32", "15:03"]);
    expect(d.situacao).toBe("ambiguo");
  });

  it("'voltar ao automático' desfaz o ajuste anterior; horário informado não vira batida", () => {
    const b = [bat("09:05"), bat("09:32"), bat("15:03")];
    const d = P.calcularDia(prev, b, [aj(1, "horario_informado", { hora: "06:00" }), aj(1, "automatico")], TOL, P.DIA_INTEIRO);
    expect(d.situacao).toBe("ambiguo");
    const i = P.calcularDia(prev, b, [aj(1, "horario_informado", { hora: "06:00" })], TOL, P.DIA_INTEIRO);
    expect(i.posicoes[0]).toMatchObject({ hora: "06:00", batidaId: null, estado: "ajuste_informado" });
  });

  it("dentro da tolerância → ok; marcação a 6 min → fora; soma de 11 min → fora", () => {
    expect(P.calcularDia(prev, [bat("06:03"), bat("09:01"), bat("09:31"), bat("15:02")], [], TOL, P.DIA_INTEIRO).situacao).toBe("ok");
    const f = P.calcularDia(prev, [bat("06:06"), bat("09:00"), bat("09:30"), bat("15:00")], [], TOL, P.DIA_INTEIRO);
    expect([f.situacao, f.posicoes[0]!.estado]).toEqual(["fora_tolerancia", "fora"]);
    expect(P.calcularDia(prev, [bat("06:05"), bat("09:03"), bat("09:33"), bat("15:00")], [], TOL, P.DIA_INTEIRO).situacao).toBe(
      "fora_tolerancia"
    );
  });

  it("sem batida: sem marcação se o dia foi coberto por arquivo, aguardando se não", () => {
    expect(P.calcularDia(prev, [], [], TOL, P.DIA_INTEIRO).situacao).toBe("sem_marcacao");
    expect(P.calcularDia(prev, [], [], TOL, P.SEM_COBERTURA)).toMatchObject({ situacao: "aguardando", pendente: false });
  });

  it("batida sobrando deixa o dia ambíguo; folga com batida e posto sem horário viram pendência", () => {
    const d = P.calcularDia(prev, [bat("06:00"), bat("09:00"), bat("09:30"), bat("12:00"), bat("15:00")], [], TOL, P.DIA_INTEIRO);
    expect([d.situacao, d.sobras.map((s) => s.hora)]).toEqual(["ambiguo", ["12:00"]]);
    expect(P.calcularDia(P.previstoDoDia(HORARIO, "2026-12-06"), [bat("08:00")], [], TOL, P.DIA_INTEIRO).situacao).toBe("batida_na_folga");
    expect(P.calcularDia(P.previstoDoDia(null, SEG), [bat("08:00")], [], TOL, P.DIA_INTEIRO).situacao).toBe("sem_horario");
    expect(P.calcularDia(P.previstoDoDia(null, SEG), [], [], TOL, P.DIA_INTEIRO)).toMatchObject({ situacao: "sem_horario", pendente: false });
  });

  it("encaixar respeita a ordem e a menor distância", () => {
    expect(P.encaixar([545, 572, 903], [360, 540, 570, 900])).toEqual([1, 2, 3]);
    expect(P.encaixar([360, 900], [360, 540, 570, 900])).toEqual([0, 3]);
    expect(P.encaixar([360, 540, 600, 570], [360, 540, 570])).toHaveLength(4);
    expect(P.encaixar([], [360])).toEqual([]);
  });
});

describe("cobertura do dia (0065: relógio por lugar e hora da geração)", () => {
  const prev = P.previstoDoDia(HORARIO, SEG);
  const lugares = [
    { id: "A", paiId: null },
    { id: "A1", paiId: "A" },
    { id: "B", paiId: null }
  ];
  const rA = { id: "ra", localId: "A", ativo: true, desde: "2026-01-01" };
  const rB = { id: "rb", localId: "B", ativo: true, desde: "2026-01-01" };
  const imp = (relogioId: string | null, geradoEm: string | null) => ({ relogioId, de: SEG, ate: SEG, geradoEm });

  it("o cabeçalho traz a hora da geração no fuso de São Paulo e o instante", () => {
    expect(P.lerAfd(afd(cab())).geradoEm).toEqual({ data: "2026-12-03", hora: "08:00", instante: "2026-12-03T11:00:00.000Z" });
  });

  it("o relógio da loja A não cobre a loja B", () => {
    expect(P.lugarEAcima("A1", lugares)).toEqual(["A1", "A"]);
    const imps = [imp("ra", null)];
    expect(P.coberturaDoDia(SEG, P.lugarEAcima("A1", lugares), [rA, rB], imps)).toEqual(P.DIA_INTEIRO);
    expect(P.coberturaDoDia(SEG, P.lugarEAcima("B", lugares), [rA, rB], imps)).toEqual(P.SEM_COBERTURA);
  });

  it("arquivo gerado no dia cobre até a hora: vale o mais novo do relógio e a menor hora entre os relógios da pessoa", () => {
    const rA1 = { id: "ra1", localId: "A1", ativo: true, desde: "2026-01-01" };
    // 13:00Z = 10:00, 17:30Z = 14:30 e 15:00Z = 12:00 em São Paulo.
    const imps = [imp("ra", `${SEG}T13:00:00.000Z`), imp("ra", `${SEG}T17:30:00.000Z`), imp("ra1", `${SEG}T15:00:00.000Z`)];
    expect(P.coberturaDoDia(SEG, ["A1", "A"], [rA, rA1], imps)).toEqual({ coberto: true, ate: "12:00" });
    expect(P.coberturaDoDia(SEG, ["A"], [rA], imps)).toEqual({ coberto: true, ate: "14:30" });
  });

  it("relógio desativado sem arquivo do dia não conta; o exemplo cobre todos; arquivo gerado antes do dia não cobre", () => {
    expect(P.coberturaDoDia(SEG, ["A"], [rA, { id: "rx", localId: "A", ativo: false, desde: "2026-01-01" }], [imp("ra", null)])).toEqual(P.DIA_INTEIRO);
    expect(P.coberturaDoDia(SEG, ["B"], [rB], [imp(null, null)])).toEqual(P.DIA_INTEIRO);
    expect(P.coberturaDoDia(SEG, ["A"], [rA], [imp("ra", "2020-01-01T12:00:00.000Z")])).toEqual(P.SEM_COBERTURA);
  });

  it("relógio cadastrado depois do dia não tira a cobertura de antes; sem posto vale qualquer relógio", () => {
    const novo = { id: "rn", localId: "A", ativo: true, desde: "2026-12-20" };
    expect(P.coberturaDoDia(SEG, ["A"], [rA, novo], [imp("ra", null)])).toEqual(P.DIA_INTEIRO);
    expect(P.coberturaDoDia("2026-12-21", ["A"], [rA, novo], [{ ...imp("ra", null), de: "2026-12-21", ate: "2026-12-21" }])).toEqual(
      P.SEM_COBERTURA
    );
    expect(P.coberturaDoDia(SEG, null, [rA, rB], [imp("ra", null)])).toEqual(P.SEM_COBERTURA);
    expect(P.coberturaDoDia(SEG, null, [rA], [imp("ra", null)])).toEqual(P.DIA_INTEIRO);
  });

  it("depois da hora da geração a posição aguarda o próximo arquivo, sem pendência", () => {
    const d = P.calcularDia(prev, [bat("06:02")], [], TOL, { coberto: true, ate: "08:00" });
    expect(d.posicoes.map((p) => p.estado)).toEqual(["ok", "aguardando", "aguardando", "aguardando"]);
    expect(d).toMatchObject({ situacao: "aguardando", pendente: false });
    expect(P.calcularDia(prev, [], [], TOL, { coberto: true, ate: "08:00" })).toMatchObject({ situacao: "sem_marcacao", pendente: true });
    expect(P.calcularDia(prev, [], [], TOL, { coberto: true, ate: "05:00" })).toMatchObject({ situacao: "aguardando", pendente: false });
    // Arquivo gerado às 06:03: a entrada das 06:00 ainda está na tolerância (5 min) e pode vir no próximo arquivo.
    expect(P.calcularDia(prev, [], [], TOL, { coberto: true, ate: "06:03" })).toMatchObject({ situacao: "aguardando", pendente: false });
    expect(P.calcularDia(prev, [bat("09:01"), bat("09:31")], [], TOL, { coberto: true, ate: "10:00" }).situacao).toBe("ambiguo");
    // Sem arquivo para o dia da pessoa, a posição sem batida aguarda (o outro relógio da loja ainda não mandou).
    expect(P.calcularDia(prev, [bat("06:01")], [], TOL, P.SEM_COBERTURA)).toMatchObject({ situacao: "aguardando", pendente: false });
  });
});