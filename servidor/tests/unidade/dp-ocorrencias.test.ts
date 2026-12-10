import { Ocorrencias as O } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Regras das ocorrências (DP bloco 08a): as mesmas na tela (dist/dp/ocorrencias-regras.js, gerado) e no servidor.
const R = O.Regras;

describe("rótulos da tela × códigos do servidor", () => {
  it("todo tipo e toda situação vão e voltam", () => {
    for (const t of R.TIPOS) expect(R.tipoDoRotulo(R.TIPO_ROTULO[t])).toBe(t);
    for (const s of R.SITUACOES) expect(R.situacaoDoRotulo(R.rotuloDaSituacao("advertencia", s))).toBe(s);
    for (const s of R.SITUACOES) expect(R.situacaoDoRotulo(R.rotuloDaSituacao("falta_injustificada", s))).toBe(s);
  });

  it("o rótulo segue o tipo: Concluído na medida, Concluída na falta", () => {
    expect(R.rotuloDaSituacao("suspensao", "concluido")).toBe("Concluído");
    expect(R.rotuloDaSituacao("declaracao", "concluido")).toBe("Concluída");
    expect(R.rotuloDaSituacao("advertencia", "pendente")).toBe("Pendente");
    expect(R.tipoDoRotulo("TIPO ANTIGO")).toBeNull();
  });
});

describe("errosDoRegistro (o que o banco também recusa)", () => {
  const v = (x: Partial<Parameters<typeof R.errosDoRegistro>[0]>) => ({ tipo: "advertencia", dias: null, situacao: "registrado", motivo: null, ...x });
  it("dias: inteiro de 1 a 366, obrigatório em falta e suspensão", () => {
    expect(R.errosDoRegistro(v({ tipo: "falta_justificada" }))).toEqual(["Informe a quantidade de dias para FALTA JUSTIFICADA."]);
    expect(R.errosDoRegistro(v({ dias: 0 }))[0]).toContain("de 1 a 366");
    expect(R.errosDoRegistro(v({ dias: 1.5 }))[0]).toContain("de 1 a 366");
    expect(R.errosDoRegistro(v({ tipo: "declaracao", dias: 2 }))).toEqual([]);
  });
  it("suspensão até 30 dias; justa causa com fundamento; dado médico só em declaração e falta justificada", () => {
    expect(R.errosDoRegistro(v({ tipo: "suspensao", dias: 30 }))).toEqual([]);
    expect(R.errosDoRegistro(v({ tipo: "suspensao", dias: 31 }))[0]).toContain("art. 474");
    expect(R.errosDoRegistro(v({ tipo: "justa_causa", motivo: "  " }))).toEqual(["Registre a fundamentação informada para a análise."]);
    expect(R.errosDoRegistro(v({ comDadosMedicos: true }))).toEqual([
      "Dados médicos só na declaração, na falta justificada e no afastamento."
    ]);
    expect(R.errosDoRegistro(v({ tipo: "falta_justificada", dias: 1, comDadosMedicos: true }))).toEqual([]);
  });
  it("08d: dias obrigatórios em férias, afastamento, licença e falta legal; dado médico no afastamento", () => {
    for (const tipo of ["ferias", "afastamento", "licenca", "falta_legal"]) {
      expect(R.errosDoRegistro(v({ tipo }))).toEqual([`Informe a quantidade de dias para ${R.TIPO_ROTULO[tipo as O.Regras.Tipo]}.`]);
      expect(R.errosDoRegistro(v({ tipo, dias: 5, situacao: "pendente" }))).toEqual([]);
    }
    expect(R.errosDoRegistro(v({ tipo: "retorno_afastamento" }))).toEqual([]);
    expect(R.errosDoRegistro(v({ tipo: "reconhecimento" }))).toEqual([]);
    expect(R.errosDoRegistro(v({ tipo: "afastamento", dias: 40, comDadosMedicos: true }))).toEqual([]);
    expect(R.errosDoRegistro(v({ tipo: "ferias", dias: 10, comDadosMedicos: true }))).toHaveLength(1);
    expect(R.situacoesDoTipo("ferias")).toContain("pendente");
    expect(R.ehDisciplinar("reconhecimento")).toBe(false);
    expect(R.tipoDoRotulo("RETORNO DE AFASTAMENTO")).toBe("retorno_afastamento");
  });
});

describe("errosDaSituacao (fluxo e revisão humana)", () => {
  const v = (tipo: string, situacao: string) => ({ tipo, dias: 3, situacao, motivo: "Fundamento" });
  it("situação fora do fluxo do tipo só se já estava gravada", () => {
    expect(R.errosDaSituacao(v("falta_injustificada", "analise_dp"))).toHaveLength(1);
    expect(R.errosDaSituacao(v("advertencia", "pendente"), { situacaoAtual: "pendente" })).toEqual([]);
  });
  it("suspensão pede o DP; justa causa pede o DP e o jurídico; advertência só se a subcategoria pedir", () => {
    expect(R.errosDaSituacao(v("suspensao", "concluido"))[0]).toContain("pela análise do DP (");
    expect(R.errosDaSituacao(v("suspensao", "concluido"), { historico: ["registrado", "analise_dp"] })).toEqual([]);
    expect(R.errosDaSituacao(v("suspensao", "documento_emitido"), { historico: ["aprovado"] })).toEqual([]);
    expect(R.errosDaSituacao(v("justa_causa", "aprovado"), { historico: ["analise_dp"] })[0]).toContain("análise jurídica");
    expect(R.errosDaSituacao(v("advertencia", "concluido"))).toEqual([]);
    expect(R.errosDaSituacao(v("advertencia", "concluido"), { exigeDp: true })[0]).toContain("análise do DP");
    expect(R.errosDaSituacao(v("advertencia", "registrado"), { exigeDp: true, exigeJuridico: true })).toEqual([]);
  });
});

describe("recebeOcorrencia (quem pode receber)", () => {
  const pt = (cancelado: boolean, decisao: string | null) => ({ cancelado, decisao });
  it("ativo e inativo recebem; candidato só no período de teste aberto ou aprovado", () => {
    expect(R.recebeOcorrencia({ situacao: "ativo", periodo: null })).toBe(true);
    expect(R.recebeOcorrencia({ situacao: "inativo", periodo: null })).toBe(true);
    expect(R.recebeOcorrencia({ situacao: "candidato", periodo: null })).toBe(false);
    expect(R.recebeOcorrencia({ situacao: "candidato", periodo: pt(false, null) })).toBe(true);
    expect(R.recebeOcorrencia({ situacao: "candidato", periodo: pt(false, "aprovado") })).toBe(true);
    expect(R.recebeOcorrencia({ situacao: "candidato", periodo: pt(true, null) })).toBe(false);
    expect(R.recebeOcorrencia({ situacao: "candidato", periodo: pt(false, "reprovado") })).toBe(false);
  });
});
