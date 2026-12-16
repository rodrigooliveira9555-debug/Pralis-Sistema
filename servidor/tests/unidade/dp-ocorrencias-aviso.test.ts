import { Ocorrencias as O } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Aviso de ausência da falta (DP bloco 09a): as mesmas regras na tela (React, telas-site/src/telas/ocorrencias/falta.ts) e no servidor.
const A = O.Aviso;
const base = {
  tipo: "falta_injustificada",
  comunicado: true,
  avisoEm: null as string | null,
  avisoCanal: null as string | null,
  entradaPrevista: null as string | null,
  excecaoGrave: false,
  excecaoJustificativa: null as string | null
};
const v = (x: Partial<typeof base>) => ({ ...base, ...x });

describe("errosDoAviso (o que o banco também recusa)", () => {
  it("falta sem aviso e falta com aviso completo passam", () => {
    expect(A.errosDoAviso(v({}))).toEqual([]);
    expect(A.errosDoAviso(v({ avisoEm: "2026-12-09T07:15", avisoCanal: "whatsapp", entradaPrevista: "08:00" }))).toEqual([]);
  });
  it("aviso e exceção só na falta", () => {
    expect(A.errosDoAviso(v({ tipo: "advertencia", entradaPrevista: "08:00" }))[0]).toContain("só na falta");
    expect(A.errosDoAviso(v({ tipo: "declaracao", excecaoGrave: true, excecaoJustificativa: "x" }))[0]).toContain("só na falta");
    expect(A.errosDoAviso(v({ tipo: "suspensao" }))).toEqual([]);
  });
  it("hora e canal juntos; hora só quando comunicado", () => {
    expect(A.errosDoAviso(v({ avisoEm: "2026-12-09T07:15" }))[0]).toContain("os dois juntos");
    expect(A.errosDoAviso(v({ avisoCanal: "ligacao" }))[0]).toContain("os dois juntos");
    expect(A.errosDoAviso(v({ comunicado: false, avisoEm: "2026-12-09T07:15", avisoCanal: "whatsapp" }))[0]).toContain("comunicada");
  });
  it("datas, horas e canal válidos", () => {
    expect(A.errosDoAviso(v({ avisoEm: "2026-02-30T07:15", avisoCanal: "whatsapp" }))).toContain("Data e hora do aviso inválidas.");
    expect(A.errosDoAviso(v({ entradaPrevista: "24:00" }))).toContain("Hora da entrada prevista inválida.");
    expect(A.errosDoAviso(v({ avisoEm: "2026-12-09T07:15", avisoCanal: "email" }))).toContain("Canal do aviso fora da lista.");
  });
  it("exceção grave exige justificativa de até 1000 caracteres", () => {
    expect(A.errosDoAviso(v({ excecaoGrave: true, excecaoJustificativa: "  " }))[0]).toContain("justificativa");
    expect(A.errosDoAviso(v({ excecaoGrave: true, excecaoJustificativa: "x".repeat(1001) }))[0]).toContain("1000");
    expect(A.errosDoAviso(v({ excecaoGrave: true, excecaoJustificativa: "Internação do filho" }))).toEqual([]);
  });
});

describe("situacaoDoAviso (prazo dos Parâmetros do DP)", () => {
  const s = (x: Partial<typeof base>, min = 30) => A.situacaoDoAviso({ ...v(x), data: "2026-12-09" }, min);
  it("o caso do bloco 09: aviso 20 min antes da entrada → fora do prazo → cabe medida", () => {
    const r = s({ avisoEm: "2026-12-09T07:40", avisoCanal: "whatsapp", entradaPrevista: "08:00" });
    expect(r).toEqual({ estado: "fora_do_prazo", antecedenciaMin: 20, limite: "2026-12-09T07:30", cabeMedida: true });
    expect(A.textoDoAviso(r!, false, 30)).toContain("precisava ser até 09/12 às 07h30");
  });
  it("no limite exato e antes dele: no prazo", () => {
    expect(s({ avisoEm: "2026-12-09T07:30", avisoCanal: "ligacao", entradaPrevista: "08:00" })?.estado).toBe("no_prazo");
    expect(s({ avisoEm: "2026-12-08T22:00", avisoCanal: "ligacao", entradaPrevista: "08:00" })).toMatchObject({ estado: "no_prazo", antecedenciaMin: 600 });
  });
  it("entrada de madrugada: o limite cai no dia anterior", () => {
    expect(A.limiteDoAviso("2026-12-09", "00:15", 30)).toBe("2026-12-08T23:45");
    expect(s({ avisoEm: "2026-12-08T23:50", avisoCanal: "whatsapp", entradaPrevista: "00:15" })?.estado).toBe("fora_do_prazo");
  });
  it("aviso depois da entrada: antecedência negativa", () => {
    const r = s({ avisoEm: "2026-12-09T09:30", avisoCanal: "whatsapp", entradaPrevista: "08:00" });
    expect(r?.antecedenciaMin).toBe(-90);
    expect(A.textoDoAviso(r!, false, 30)).toContain("1h30 depois da entrada");
  });
  it("o parâmetro muda o prazo", () => {
    expect(s({ avisoEm: "2026-12-09T07:40", avisoCanal: "whatsapp", entradaPrevista: "08:00" }, 15)?.estado).toBe("no_prazo");
  });
  it("sem aviso: cabe medida; exceção grave tira a sugestão", () => {
    expect(s({ comunicado: false })).toMatchObject({ estado: "nao_comunicado", cabeMedida: true });
    const r = s({ comunicado: false, excecaoGrave: true, excecaoJustificativa: "x" });
    expect(r?.cabeMedida).toBe(false);
    expect(A.textoDoAviso(r!, true, 30)).toContain("Exceção grave registrada");
  });
  it("comunicado sem hora: só pede os dados; outro tipo: nada", () => {
    expect(s({})).toMatchObject({ estado: "sem_dados", cabeMedida: false });
    expect(A.situacaoDoAviso({ ...v({ tipo: "advertencia" }), data: "2026-12-09" }, 30)).toBeNull();
  });
});

describe("textos", () => {
  it("confirmação pelo WhatsApp neutra e motivo da medida", () => {
    const t = A.textoDaConfirmacao("2026-12-09", "2026-12-09T07:15");
    expect(t).toBe("Olá! Recebemos seu aviso de ausência para o dia 09/12, enviado em 09/12 às 07h15. Registro feito pelo DP.");
    expect(A.motivoDaMedida("2026-12-09")).toBe("Falta de 09/12/2026 sem aviso no prazo da empresa.");
    expect(A.duracaoTexto(45)).toBe("45 min");
    expect(A.duracaoTexto(120)).toBe("2h");
  });
});

// Atestado pendente (DP bloco 09b).
describe("atestado pendente", () => {
  const at = (x: Partial<{ tipo: string; atestadoCienciaEm: string | null; atestadoCienciaCanal: string | null; atestadoEntregueEm: string | null }>) => ({
    tipo: "falta_injustificada",
    atestadoCienciaEm: null,
    atestadoCienciaCanal: null,
    atestadoEntregueEm: null,
    ...x
  });
  it("prazo = ciência + horas, virando o dia e o mês", () => {
    expect(A.prazoDoAtestado("2026-07-13T09:15", 48)).toBe("2026-07-15T09:15");
    expect(A.prazoDoAtestado("2026-07-31T22:30", 3)).toBe("2026-08-01T01:30");
  });
  it("situação: pendente, vencido, entregue no prazo e fora", () => {
    const p = "2026-07-15T09:15";
    expect(A.situacaoDoAtestado({ atestadoPrazoEm: null, atestadoEntregueEm: null }, "2026-07-20T00:00")).toBeNull();
    expect(A.situacaoDoAtestado({ atestadoPrazoEm: p, atestadoEntregueEm: null }, "2026-07-15T09:15")).toBe("pendente");
    expect(A.situacaoDoAtestado({ atestadoPrazoEm: p, atestadoEntregueEm: null }, "2026-07-15T09:16")).toBe("vencido");
    expect(A.situacaoDoAtestado({ atestadoPrazoEm: p, atestadoEntregueEm: "2026-07-15T09:15" }, "2026-08-01T00:00")).toBe("entregue_no_prazo");
    expect(A.situacaoDoAtestado({ atestadoPrazoEm: p, atestadoEntregueEm: "2026-07-16T08:00" }, "2026-08-01T00:00")).toBe("entregue_fora");
    expect(A.textoDoAtestado("vencido", p)).toContain("15/07 às 09h15");
  });
  it("erros: só na falta, ciência e canal juntos, entrega depois da ciência", () => {
    const c = { atestadoCienciaEm: "2026-07-13T09:15", atestadoCienciaCanal: "whatsapp" };
    expect(A.errosDoAtestado(at(c))).toEqual([]);
    expect(A.errosDoAtestado(at({ ...c, tipo: "advertencia" }))).toHaveLength(1);
    expect(A.errosDoAtestado(at({ atestadoCienciaEm: c.atestadoCienciaEm }))).toHaveLength(1);
    expect(A.errosDoAtestado(at({ atestadoEntregueEm: "2026-07-14T10:00" }))).toHaveLength(1);
    expect(A.errosDoAtestado(at({ ...c, atestadoEntregueEm: "2026-07-13T09:00" }))).toHaveLength(1);
    expect(A.errosDoAtestado(at({ ...c, atestadoCienciaCanal: "email" }))).toHaveLength(1);
    expect(A.errosDoAtestado({ ...at(c), data: "2026-07-14" })).toHaveLength(1);
    expect(A.errosDoAtestado({ ...at(c), data: "2026-07-13" })).toEqual([]);
  });
  it("lembrete neutro, sem motivo", () => {
    expect(A.textoDoLembrete("2026-07-13", "2026-07-15T09:15")).toBe(
      "Olá! Lembrete do DP: o prazo para entregar o atestado referente a 13/07 vai até 15/07 às 09h15."
    );
  });
});