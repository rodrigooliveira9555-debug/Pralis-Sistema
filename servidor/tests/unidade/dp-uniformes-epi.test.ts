import { describe, expect, it } from "vitest";
import { Uniformes as U } from "@cicluz/shared";

// EPI com CA (DP bloco 07d; Marco, 08/12/2026: CA vencido só avisa). Regras puras do shared, as mesmas da tela (cópia gerada em
// dist/dp/uniformes-epi-regras.js). Dados fictícios.
const E = U.Epi;
const ca = { caNumero: "41987", caValidade: "2026-12-31" };

describe("EPI: situação do CA na data", () => {
  it("só a categoria EPI é EPI", () => {
    expect(E.ehEpi("EPI")).toBe(true);
    expect(E.ehEpi("Avental")).toBe(false);
    expect(E.ehEpi(undefined)).toBe(false);
  });

  it("sem CA, vencido, vence em até 30 dias e válido", () => {
    expect(E.situacaoDoCa(null, "2026-12-08")).toBe("sem_ca");
    expect(E.situacaoDoCa({ caNumero: null, caValidade: null }, "2026-12-08")).toBe("sem_ca");
    expect(E.situacaoDoCa(ca, "2027-01-01")).toBe("vencido");
    expect(E.situacaoDoCa(ca, "2026-12-31")).toBe("vence_em_breve");
    expect(E.situacaoDoCa(ca, "2026-12-01")).toBe("vence_em_breve");
    expect(E.situacaoDoCa(ca, "2026-11-30")).toBe("valido");
  });

  it("o aviso da entrega nunca bloqueia e some quando o CA está válido", () => {
    expect(E.avisoDaEntrega("LUVA", ca, "2027-01-01")).toBe(
      "LUVA: o CA 41987 venceu em 31/12/2026. A entrega não é bloqueada; confira se a peça foi comprada com o CA válido."
    );
    expect(E.avisoDaEntrega("LUVA", ca, "2026-12-20")).toBe("LUVA: o CA 41987 vence em 31/12/2026.");
    expect(E.avisoDaEntrega("LUVA", null, "2026-12-20")).toMatch(/sem CA cadastrado/);
    expect(E.avisoDaEntrega("LUVA", ca, "2026-10-01")).toBeNull();
  });

  it("texto da lista e linha do comprovante", () => {
    expect(E.textoDoCa(ca, "2026-10-01")).toBe("CA 41987 · válido até 31/12/2026");
    expect(E.textoDoCa(ca, "2026-12-20")).toBe("CA 41987 · vence em 31/12/2026");
    expect(E.textoDoCa(ca, "2027-02-01")).toBe("CA 41987 · vencido em 31/12/2026");
    expect(E.textoDoCa(null, "2027-02-01")).toBe("Sem CA cadastrado");
    expect(E.linhaDoComprovante(ca)).toBe("◦ EPI · CA nº 41987 (cadastro atual da peça)");
  });
});

describe("EPI: nº e validade juntos", () => {
  it("errosDoCa", () => {
    expect(E.errosDoCa(ca)).toEqual([]);
    expect(E.errosDoCa({ caNumero: null, caValidade: null })).toEqual([]);
    expect(E.errosDoCa({ caNumero: "12a", caValidade: "2026-12-31" })).toEqual(["O nº do CA tem só números, até 6 dígitos."]);
    expect(E.errosDoCa({ caNumero: "123", caValidade: null })).toEqual(["Informe o nº do CA e a validade juntos, ou deixe os dois vazios."]);
  });

  it("pecaSchema: CA ausente mantém, null apaga, metade é recusada", () => {
    const base = { estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, versao: null };
    expect(U.pecaSchema.safeParse(base).success).toBe(true);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: null, caValidade: null }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: "41987", caValidade: "2026-12-31" }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: "41987" }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: "41987", caValidade: null }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: null, caValidade: "2026-12-31" }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: null }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: "41987", caValidade: "2026-02-30" }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ ...base, caNumero: "1234567", caValidade: "2026-12-31" }).success).toBe(false);
  });
});
