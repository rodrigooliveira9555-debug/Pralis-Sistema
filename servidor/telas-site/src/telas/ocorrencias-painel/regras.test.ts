import { describe, expect, it } from "vitest";
import { ESCALA_PADRAO } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import * as R from "./regras.ts";

const linha = (id: string, extra: Partial<R.LinhaCatalogo> = {}): R.LinhaCatalogo => ({
  id,
  type: "ADVERTÊNCIA",
  catId: "cat-a",
  subId: "sub-1",
  name: "Pontualidade",
  subcategory: "Atraso",
  grupo: "A",
  nivel: "leve",
  active: true,
  ...extra,
});
const reg = (id: string, extra: Partial<R.RegistroOcorrencia> = {}): R.RegistroOcorrencia => ({
  id,
  collaboratorId: "p1",
  collaboratorName: "Ana",
  date: "2026-12-05",
  type: "ADVERTÊNCIA",
  status: "Registrado",
  categoryId: "l1",
  ...extra,
});
const linhas = [
  linha("l1"),
  linha("l2", { type: "SUSPENSÃO" }),
  linha("l3", { catId: "cat-b", name: "Higiene", grupo: "C", nivel: null }),
  linha("l4", { type: "FALTA JUSTIFICADA", catId: "cat-e", name: "Saúde", grupo: "E", nivel: "registro" }),
];
const cat: R.EstadoCatalogo = {
  linhas,
  escala: {
    leve: { passos: ESCALA_PADRAO.leve, padrao: true },
    medio: { passos: ESCALA_PADRAO.medio, padrao: true },
    grave: { passos: ESCALA_PADRAO.grave, padrao: true },
  },
  periodos: { leve: 6, medio: 12, grave: 12 },
  hoje: "2026-12-10",
  podeEditar: true,
  podeEditarEscala: true,
};

describe("linha do catálogo da ocorrência", () => {
  it("acha pelo id e, sem ele, pelo tipo + categoria + subcategoria", () => {
    expect(R.linhaDaOcorrencia(linhas, reg("1"))?.id).toBe("l1");
    expect(
      R.linhaDaOcorrencia(
        linhas,
        reg("1", { categoryId: "x", matrixCatId: "cat-a", matrixSubId: "sub-1", type: "SUSPENSÃO" }),
      )?.id,
    ).toBe("l2");
    expect(R.linhaDaOcorrencia(linhas, reg("1", { categoryId: null }))).toBeNull();
  });
});

describe("resumo do mês", () => {
  it("conta as ativas do mês por nível; canceladas e outros meses ficam de fora", () => {
    const lista = [
      reg("1"),
      reg("2", { categoryId: "l3", collaboratorId: "p2" }),
      reg("3", { categoryId: "l4", type: "FALTA JUSTIFICADA", status: "Justificada" }),
      reg("4", { status: "Cancelado" }),
      reg("5", { date: "2026-11-30" }),
    ];
    const r = R.resumoDoMes(lista, linhas, "2026-12");
    expect(r.total).toBe(3);
    expect(r.canceladas).toBe(1);
    expect(r.porNivel).toMatchObject({ leve: 1, sem: 1, registro: 1, medio: 0 });
    expect(r.pessoas).toBe(2);
  });
});

describe("atestados pendentes", () => {
  it("só os ativos não entregues, do prazo mais próximo ao mais distante, com o vencido marcado", () => {
    const lista = [
      reg("a", { type: "FALTA INJUSTIFICADA", status: "Pendente", atestado: { prazo: "2026-12-12T10:00" } }),
      reg("b", { type: "FALTA INJUSTIFICADA", status: "Pendente", atestado: { prazo: "2026-12-09T10:00" } }),
      reg("c", {
        type: "FALTA INJUSTIFICADA",
        status: "Pendente",
        atestado: { prazo: "2026-12-09T10:00", entregue: "2026-12-09T08:00" },
      }),
      reg("d", { type: "FALTA INJUSTIFICADA", status: "Cancelada", atestado: { prazo: "2026-12-09T10:00" } }),
    ];
    const r = R.atestadosPendentes(lista, "2026-12-10T09:00");
    expect(r.map((x) => [x.r.id, x.estado])).toEqual([
      ["b", "vencido"],
      ["a", "pendente"],
    ]);
  });
});

describe("reincidência pela escada", () => {
  it("conta as medidas da mesma categoria e nível no período e sugere a próxima", () => {
    const lista = [
      reg("1", { date: "2026-10-01" }),
      reg("2", { categoryId: "l2", type: "SUSPENSÃO", date: "2026-11-20" }),
    ];
    const r = R.reincidencias(lista, cat);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ nome: "Ana", categoria: "Pontualidade", nivel: "leve", periodoMeses: 6 });
    expect(r[0]!.sugestao.contadas).toBe(2);
    expect(R.textoDaSugestao(r[0]!.sugestao)).toBe("Suspensão de 1 a 2 dias");
    expect(R.pesada(r[0]!.sugestao)).toBe(true);
    const uma = R.reincidencias([reg("1", { date: "2026-10-01" })], cat);
    expect(R.pesada(uma[0]!.sugestao)).toBe(false);
  });
  it("cancelada, fora do período, sem nível e registro sem punição não contam", () => {
    const lista = [
      reg("1", { status: "Cancelado" }),
      reg("2", { date: "2026-01-10" }),
      reg("3", { categoryId: "l3" }),
      reg("4", { categoryId: "l4", type: "FALTA JUSTIFICADA", status: "Justificada" }),
    ];
    expect(R.reincidencias(lista, cat)).toEqual([]);
    expect(R.disciplinaresSemNivel(lista, linhas)).toBe(1);
  });
});

describe("histórico da pessoa", () => {
  it("lista da mais recente à mais antiga e conta ativas, disciplinares, canceladas e dias", () => {
    const lista = [
      reg("1", { date: "2026-10-01" }),
      reg("2", { date: "2026-12-01", type: "FALTA INJUSTIFICADA", status: "Pendente", days: 2 }),
      reg("3", { date: "2026-11-01", status: "Cancelado" }),
      reg("4", { collaboratorId: "p2", collaboratorName: "Bia", collaboratorActive: false }),
    ];
    const h = R.historicoDaPessoa(lista, "p1");
    expect(h.lista.map((r) => r.id)).toEqual(["2", "3", "1"]);
    expect(h).toMatchObject({ ativas: 2, disciplinares: 1, canceladas: 1, dias: 2 });
    expect(R.pessoasComOcorrencia(lista).map((p) => p.nome + ":" + p.total)).toEqual(["Ana:3", "Bia (inativo):1"]);
  });
  it("cor da situação igual à tabela", () => {
    expect(R.corDaSituacao("Cancelado")).toBe("p-red");
    expect(R.corDaSituacao("Justificada")).toBe("p-green");
    expect(R.corDaSituacao("Aguardando análise do DP")).toBe("p-yellow");
    expect(R.corDaSituacao("Rascunho")).toBe("");
  });
});

describe("datas", () => {
  it("anda o mês e escreve o rótulo", () => {
    expect(R.andarMes("2026-12", 1)).toBe("2027-01");
    expect(R.andarMes("2026-01", -1)).toBe("2025-12");
    expect(R.rotuloMes("2026-03")).toBe("março de 2026");
    expect(R.agoraLocal(new Date(2026, 11, 10, 9, 5))).toBe("2026-12-10T09:05");
  });
});
