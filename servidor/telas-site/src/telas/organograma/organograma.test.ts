import { describe, expect, it } from "vitest";
import { planoDoToque, type No } from "./arvore.ts";
import { textoDaCarga } from "./carga.ts";
import { avisosCLT, avisosDoDomingo, contasDoCargo, textoDoDomingo } from "./clt.ts";
import { deJornada, horariosParaImportar, motivosParaRevisar, paraJornada } from "./conversao.ts";
import {
  cargaCalculada,
  conferirJornada,
  duracaoTexto,
  nomeMontado,
  textoDosDias,
  trabalhoNoDia,
  trechosDoDia,
  type Horario,
} from "./horario-regras.ts";
import { naOrdemArrastada, posicionar } from "./posicoes.ts";

const manha: Horario = {
  id: "hr-1",
  nome: "",
  escala: "5x2",
  dias: ["1", "2", "3", "4", "5"],
  cargaSemanal: 42,
  entrada: "06:00",
  saida: "15:24",
  intervaloInicio: "10:00",
  intervaloMin: 60,
  porDia: {},
};
const sabado = { entrada: "06:00", saida: "10:00", intervaloInicio: "", intervaloMin: 0 };
const noite: Horario = {
  ...manha,
  escala: "12x36",
  dias: [],
  entrada: "19:00",
  saida: "08:00",
  intervaloInicio: "00:00",
};

describe("Horário / Escala: contas e textos", () => {
  it("monta o nome e junta os dias seguidos", () => {
    expect(nomeMontado(manha)).toBe("5x2 · 06:00 às 15:24 (almoço 10:00 às 11:00) · Seg, Ter, Qua, Qui, Sex · 42h");
    expect(textoDosDias(["1", "2", "3", "6", "0"])).toBe("Seg a Qua, Sáb, Dom");
    expect(textoDosDias([])).toBe("—");
  });
  it("soma a semana com o dia diferente; no 12x36, 3,5 plantões", () => {
    expect(cargaCalculada(manha)).toBe(42 * 60);
    expect(cargaCalculada({ ...manha, porDia: { 5: sabado } })).toBe(4 * 504 + 240);
    expect(cargaCalculada(noite)).toBe(12 * 60 * 3.5);
  });
  it("não deixa passar de 6 horas seguidas, com ou sem intervalo", () => {
    expect(conferirJornada(manha, "")).toBe("");
    expect(conferirJornada(sabado, "")).toBe("");
    expect(conferirJornada({ ...sabado, saida: "12:01" }, "Sábado: ")).toBe(
      "Sábado: são 6h01 seguidas. Acima de 6 horas é preciso ter intervalo.",
    );
    expect(conferirJornada({ ...manha, intervaloInicio: "12:01" }, "")).toContain("o máximo é 6 horas");
    expect(conferirJornada({ ...manha, saida: "17:01" }, "")).toContain("do fim do intervalo (11:00) à saída (17:01)");
  });
  it("diz o trabalho de cada dia, a folga e o feriado", () => {
    expect(trabalhoNoDia(manha, "1")).toEqual({ entrada: "06:00", saida: "15:24", almoco: ["10:00", "11:00"] });
    expect(trabalhoNoDia(manha, "0")).toBeNull();
    expect(trabalhoNoDia(manha, "feriado")).toBeNull();
    expect(trabalhoNoDia({ ...manha, feriado: { trabalha: true, compensado: true } }, "feriado")).not.toBeNull();
  });
  it("divide em dois o que passa da meia-noite", () => {
    expect(trechosDoDia({ entrada: "19:00", saida: "03:00", almoco: null })).toEqual([
      [1140, 1440],
      [0, 180],
    ]);
  });
  it("explica a conta da carga", () => {
    const base = { porDia: false, doze: false, dias: 5, minutosDia: 504, total: 2520 };
    expect(textoDaCarga({ ...base, diferentes: { n: 0, soma: 0, resto: 5 } }).texto).toBe(
      "Horas de trabalho por dia: 8h24 (42h ÷ 5 dias).",
    );
    expect(textoDaCarga({ ...base, minutosDia: 0, diferentes: { n: 4, soma: 2600, resto: 1 } }).aviso).toBe(true);
    expect(
      textoDaCarga({ ...base, porDia: true, minutosDia: 540, total: 2700, diferentes: { n: 0, soma: 0, resto: 5 } }),
    ).toEqual({ texto: "Carga por semana: 9h × 5 dias = 45h. Passa do máximo de 42h por semana.", aviso: true });
  });
});

describe("Horário / Escala: avisos", () => {
  it("avisa acima de 8h e o descanso menor que 11h", () => {
    expect(avisosCLT(manha)).toHaveLength(1);
    expect(avisosCLT(manha)[0]).toMatch(/^Seg a Sex: 8h24 de trabalho no dia passa das 8h/);
    const tarde = { entrada: "13:00", saida: "23:00", intervaloInicio: "17:00", intervaloMin: 60 };
    expect(avisosCLT({ ...manha, porDia: { 1: tarde } }).join(" ")).toContain(
      "Entre Segunda-feira e Terça-feira o descanso é de 7h",
    );
    expect(avisosCLT(noite)).toEqual([]);
  });
  it("domingo: compensação em palavras e o limite de 3 semanas", () => {
    const d = { compensado: true, diaCompensa: "3", folgaQtd: 1, folgaDomingos: [2] };
    expect(textoDoDomingo(d)).toContain("folga na quarta-feira. No 2º domingo do mês folga o domingo");
    expect(avisosDoDomingo(d)[0]).toContain("até 5 semanas");
    expect(avisosDoDomingo({ ...d, compensado: false, folgaDomingos: [1, 3] })).toEqual([
      "Domingo trabalhado sem outra folga na semana no lugar dele é pago em dobro (Súmula 146 do TST).",
    ]);
  });
  it("cargo: horas do mês, sem nenhum valor em dinheiro", () => {
    const r = contasDoCargo("clt", "mensalista", [{ ...manha, nome: "Manhã" }]);
    expect(r).toEqual({ linhas: ["Manhã: 42h por semana × 5 = 210h por mês"], avisos: [] });
    expect(contasDoCargo("clt", "parcial", [{ ...manha, nome: "Manhã" }]).avisos).toHaveLength(1);
    expect(contasDoCargo("prestador", "hora", []).avisos[0]).toContain("vínculo de emprego");
  });
});

describe("Conversão do cadastro antigo", () => {
  const sigla = (n: string) => n.slice(0, 2).toUpperCase();
  it("vai para os campos antigos e volta igual", () => {
    const h: Horario = { ...manha, nome: "Manhã", porDia: { 5: sabado } };
    const antigo = paraJornada(h);
    expect(antigo.padrao).toEqual({ start: "06:00", end: "15:24", breakStart: "10:00", breakEnd: "11:00" });
    expect(antigo.dias["5"]).toEqual({ start: "06:00", end: "10:00", breakStart: "", breakEnd: "" });
    const volta = deJornada(antigo, sigla);
    expect(volta).toMatchObject({ escala: "5x2", dias: h.dias, porDia: h.porDia, nomeAntigo: "Manhã", revisar: [] });
  });
  it("no 12x36 os sete dias ficam possíveis", () => {
    const antigo = paraJornada(noite);
    expect(antigo.type).toBe("Revezamento");
    expect(Object.keys(antigo.dias)).toHaveLength(7);
  });
  it("marca para revisar a 6x1, a carga acima do máximo e o tipo antigo", () => {
    const seis = { ...manha, escala: "6x1", dias: ["1", "2", "3", "4", "5", "6"], cargaSemanal: 44 };
    expect(motivosParaRevisar(seis)).toEqual([
      "A escala 6x1 não vale mais (nova lei trabalhista): escolha outra escala.",
      "A carga é de 44h por semana: o máximo é 42 horas.",
    ]);
    expect(motivosParaRevisar(manha, "Revezamento")[0]).toContain('o tipo era "Revezamento"');
  });
  it("sem o ambiente de teste, ou com ele ilegível, entram os três do exemplo", () => {
    expect(horariosParaImportar(null, sigla).map((h) => h.id)).toEqual([
      "hr-exemplo-manha",
      "hr-exemplo-intermediario",
      "hr-exemplo-tarde",
    ]);
    expect(horariosParaImportar("{", sigla)).toHaveLength(3);
    const [x] = horariosParaImportar(JSON.stringify({ horarios: [{ ...manha, nome: "Turno A" }] }), sigla);
    expect(x).toMatchObject({ id: "hr-1", nomeAntigo: "Turno A", nomeModo: "montado", revisar: [] });
  });
});

type Bloco = { id: string; tipo: string; w: number; h: number; filhos: Bloco[] };
const bloco = (id: string, tipo: string, filhos: Bloco[] = []): Bloco => ({ id, tipo, w: 120, h: 44, filhos });
const loja = () =>
  bloco("raiz", "loja", [
    bloco("l:a", "lugar", [bloco("l:a1", "lugar")]),
    bloco("l:b", "lugar"),
    bloco("l:c", "lugar"),
  ]);

describe("Desenho", () => {
  it("segue a ordem arrastada e põe os novos no fim, com os grupos antes", () => {
    const com = bloco("raiz", "loja", [bloco("g:x", "grupo"), ...loja().filhos]);
    const r = naOrdemArrastada(com, { raiz: ["l:c", "l:a"] });
    expect(r.filhos.map((f) => f.id)).toEqual(["g:x", "l:c", "l:a", "l:b"]);
  });
  it("o bloco puxado leva o ramo e nunca fica por cima de outro", () => {
    const livre = posicionar(loja(), {}, 1);
    const longe = posicionar(loja(), { "l:a": [-400, 0] }, 1);
    expect(longe.onde.get("l:a1")!.x - livre.onde.get("l:a1")!.x).toBe(-400);
    const b = livre.onde.get("l:b")!;
    const a = livre.onde.get("l:a")!;
    const porCima = posicionar(loja(), { "l:a": [b.x - a.x, b.y - a.y] }, 1);
    expect(porCima.ajuste.has("l:a")).toBe(true);
    const x = porCima.onde.get("l:a")!;
    const y = porCima.onde.get("l:b")!;
    expect(x.x + x.w <= y.x || x.x >= y.x + y.w || x.y + x.h <= y.y || x.y >= y.y + y.h).toBe(true);
  });
});

describe("Um toque, um nível", () => {
  const arvore = {
    id: "l:a",
    tipo: "lugar",
    temFilhos: true,
    filhos: [
      { id: "l:b", tipo: "lugar", temFilhos: true, filhos: [] },
      { id: "l:c", tipo: "lugar", temFilhos: true, filhos: [] },
    ],
  } as unknown as No;
  it("abre de cima para baixo, fecha de baixo para cima e recomeça", () => {
    expect(planoDoToque(arvore, new Set())).toEqual({ direcao: "abrir", alvos: ["l:a"] });
    expect(planoDoToque(arvore, new Set(["l:a"]))).toEqual({ direcao: "abrir", alvos: ["l:b", "l:c"] });
    const tudo = new Set(["l:a", "l:b", "l:c"]);
    expect(planoDoToque(arvore, tudo)).toEqual({ direcao: "fechar", alvos: ["l:b", "l:c"] });
    expect(planoDoToque(arvore, new Set(["l:a"]), "fechar")).toEqual({ direcao: "fechar", alvos: ["l:a"] });
  });
  it("sem nada para abrir, não faz nada", () => {
    expect(planoDoToque({ id: "x", tipo: "pessoa", filhos: [] } as unknown as No, new Set())).toBeNull();
  });
});

it("escreve a duração", () => {
  expect([duracaoTexto(504), duracaoTexto(60), duracaoTexto(30)]).toEqual(["8h24", "1h", "30 min"]);
});
