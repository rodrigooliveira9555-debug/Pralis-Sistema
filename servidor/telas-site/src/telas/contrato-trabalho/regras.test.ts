import { describe, expect, it } from "vitest";
import {
  cnpjComPontos,
  duracaoDe,
  faltando,
  horasEMinutos,
  paginaDeImpressao,
  planejar,
  prorrogacaoPara,
  resumoDaExperiencia,
  situacaoDaVersao,
  situacaoDoContrato,
  textoDoPlano,
  type Linha,
} from "./regras.ts";

const exp = (stage1Days: number, stage2Days: number) => ({
  start: "2026-11-20",
  stage1Days,
  stage2Days,
  notes: "",
  versao: 1,
  updatedAt: "",
});
const LINHAS: Linha[] = [
  ["CPF", "", "Cadastro Simples", true],
  ["CBO", "", "Cadastro de Cargos", false],
];

describe("o que falta para gerar", () => {
  it("só o obrigatório vazio conta", () => expect(faltando(LINHAS)).toEqual(["CPF"]));
  it("dados antes do modelo", () => {
    expect(situacaoDoContrato(null, true).texto).toBe("Selecione o colaborador");
    expect(situacaoDoContrato(LINHAS, false).texto).toBe("Pendente de dados");
    expect(situacaoDoContrato([LINHAS[1]!], false).texto).toBe("Pendente de modelo");
    expect(situacaoDoContrato([LINHAS[1]!], true).texto).toBe("Pronto para gerar");
  });
  it("gerado não é assinado", () => {
    expect(situacaoDaVersao(undefined, false).texto).toBe("Gerado · aguardando assinatura");
    expect(situacaoDaVersao("pending", true).texto).toBe("Impresso · aguardando assinatura");
    expect(situacaoDaVersao("review", true).texto).toBe("Anexado, aguardando conferência");
    expect(situacaoDaVersao("done", false).cor).toBe("p-green");
  });
});
describe("experiência", () => {
  const base = { pessoa: true, inicio: "2026-11-20", duracao: "60" as const, primeira: "30", prorrogacao: "30" };
  it("a prorrogação completa a duração escolhida", () => {
    expect(prorrogacaoPara("60", "45")).toBe("15");
    expect(prorrogacaoPara("60", "61")).toBeNull();
    expect(prorrogacaoPara("60", "")).toBeNull();
    expect(prorrogacaoPara("custom", "30")).toBeNull();
    expect([exp(45, 45), exp(30, 30), exp(30, 0), undefined].map(duracaoDe)).toEqual(["90", "60", "custom", ""]);
  });
  it("mostra as datas da conta", () => {
    const r = planejar(base);
    expect("plano" in r && textoDoPlano(r.plano)).toBe(
      "Início (admissão): 20/11/2026. 1ª etapa: 30 dia(s), de 20/11/2026 a 19/12/2026. Prorrogação: 30 dia(s), de 20/12/2026 a 18/01/2027. Total: 60 dia(s) de 90.",
    );
    const sem = planejar({ ...base, duracao: "custom", prorrogacao: "" });
    expect("plano" in sem && textoDoPlano(sem.plano)).toContain("Sem prorrogação. Total: 30 dia(s) de 90.");
  });
  it("não aceita sem pessoa, sem data, sem dias, acima de 90 ou fora da duração", () => {
    const erro = (m: Partial<Parameters<typeof planejar>[0]>) => {
      const r = planejar({ ...base, ...m });
      return "erro" in r ? r.erro : "";
    };
    expect(erro({ pessoa: false })).toBe("Selecione o colaborador.");
    expect(erro({ inicio: "" })).toContain("Data de início do contrato");
    expect(erro({ primeira: "" })).toContain("1ª etapa em dias inteiros");
    expect(erro({ duracao: "custom", primeira: "60", prorrogacao: "31" })).toContain(
      "passa do limite legal de 90 dias",
    );
    expect(erro({ prorrogacao: "40" })).toContain(
      "A soma das etapas (70 dias) é diferente da duração escolhida (60 dias).",
    );
  });
  it("resume para as outras telas", () => {
    expect(resumoDaExperiencia(undefined, "2026-12-08", 12)).toEqual({ status: "Lançar experiência" });
    expect(resumoDaExperiencia(exp(45, 45), "2026-12-08", 12)).toMatchObject({
      d1: 45,
      end1: "2027-01-03",
      stage: 1,
      left: 26,
      aviso: false,
    });
  });
});
it("formata CNPJ e horas", () => {
  expect(cnpjComPontos("11222333000181")).toBe("11.222.333/0001-81");
  expect(cnpjComPontos("123")).toBe("");
  expect([horasEMinutos(440), horasEMinutos(0), horasEMinutos(null)]).toEqual(["7h20", "0h00", ""]);
});
it("a impressão não deixa o texto virar HTML", () => {
  const h = paginaDeImpressao("Ana <b>", [["CPF", "", "Cadastro & cia"]], "fim");
  expect(h).toContain("<h2>Ana &lt;b&gt;</h2>");
  expect(h).toContain(">—</td>");
  expect(h).toContain("Cadastro &amp; cia");
});
