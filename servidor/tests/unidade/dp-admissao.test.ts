import { Admissao } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

const { diasDoPeriodo, situacaoPeriodo, faltaParaAtivar, gravacaoExameSchema, gravacaoPeriodoSchema } = Admissao;

// Regras puras da admissão (DP bloco 05a). Dados fictícios.
describe("admissão: regras puras", () => {
  it("dias do período contam o primeiro e o último, também na virada do mês", () => {
    expect(diasDoPeriodo("2026-12-06", "2026-12-20")).toBe(15);
    expect(diasDoPeriodo("2026-12-31", "2027-01-01")).toBe(2);
    expect(diasDoPeriodo("2026-12-06", "2026-12-06")).toBe(1);
  });

  it("situação do período sai das datas; decisão e cancelamento mandam", () => {
    const p = { inicio: "2026-12-10", fim: "2026-12-20", cancelado: false, decisao: null };
    expect(situacaoPeriodo(p, "2026-12-09")).toBe("aguardando");
    expect(situacaoPeriodo(p, "2026-12-10")).toBe("andamento");
    expect(situacaoPeriodo(p, "2026-12-20")).toBe("andamento");
    expect(situacaoPeriodo(p, "2026-12-21")).toBe("encerrado");
    expect(situacaoPeriodo({ ...p, cancelado: true }, "2026-12-15")).toBe("cancelado");
    expect(situacaoPeriodo({ ...p, decisao: "aprovado" }, "2026-12-15")).toBe("aprovado");
    expect(situacaoPeriodo({ ...p, cancelado: true, decisao: "reprovado" }, "2026-12-15")).toBe("reprovado");
  });

  it("o que falta para ativar, na ordem da trilha", () => {
    expect(faltaParaAtivar({ exameApto: false, periodoAprovado: false, completo: false })).toEqual(["exame", "periodo", "completo"]);
    expect(faltaParaAtivar({ exameApto: true, periodoAprovado: true, completo: false })).toEqual(["completo"]);
    expect(faltaParaAtivar({ exameApto: true, periodoAprovado: true, completo: true })).toEqual([]);
  });

  it("exame: agendado pede dia e hora; resultado só com Realizado; hora HH:MM", () => {
    const dados = {
      empresa: { nome: "", cnpj: "", autorizador: "", telefoneAutorizador: "" },
      pessoa: { nascimento: "", cpf: "", rg: "", setor: "", cargo: "", admissao: "" },
      mudanca: { setor: "", cargo: "", cbo: "" },
      whatsapp: "",
      complementar: "" as const,
      complementares: [],
      unidade: "",
      encaminhador: { nome: "", data: "" },
      preparadoEm: null,
      aso: null
    };
    const base = { colaboradorId: "c1", tipo: "periodico" as const, agenda: "pendente" as const, data: null, hora: null, resultado: "aguardando" as const, dados, versao: null };
    expect(gravacaoExameSchema.safeParse(base).success).toBe(true);
    expect(gravacaoExameSchema.safeParse({ ...base, agenda: "agendado" }).success).toBe(false);
    expect(gravacaoExameSchema.safeParse({ ...base, agenda: "agendado", data: "2026-12-10", hora: "07:05" }).success).toBe(true);
    expect(gravacaoExameSchema.safeParse({ ...base, hora: "7:5" }).success).toBe(false);
    expect(gravacaoExameSchema.safeParse({ ...base, resultado: "apto" }).success).toBe(false);
    expect(gravacaoExameSchema.safeParse({ ...base, agenda: "realizado", resultado: "nao_apto" }).success).toBe(true);
    expect(gravacaoExameSchema.safeParse({ ...base, dados: { ...dados, pessoa: { ...dados.pessoa, cpf: "123.456" } } }).success).toBe(false);
  });

  it("período: fim não antes do início", () => {
    const p = { inicio: "2026-12-10", fim: "2026-12-09", cancelado: false, observacoes: "", versao: null };
    expect(gravacaoPeriodoSchema.safeParse(p).success).toBe(false);
    expect(gravacaoPeriodoSchema.safeParse({ ...p, fim: "2026-12-10" }).success).toBe(true);
  });
});
