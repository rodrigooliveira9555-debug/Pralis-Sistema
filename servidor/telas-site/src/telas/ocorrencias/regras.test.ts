import { describe, expect, it } from "vitest";
import { errosDaEtapa, primeiraEtapaComErro } from "../../site/etapas.ts";
import * as R from "./regras.ts";
import type { Ocorrencia } from "./tipos.ts";

const conf = (extra: Partial<R.Conferencia> = {}): R.Conferencia => ({
  pessoa: "c1",
  tipo: "FALTA INJUSTIFICADA",
  data: "2026-12-10",
  dias: 1,
  situacao: "Pendente",
  comunicado: "NÃO",
  motivo: "",
  propria: null,
  pedeCategoria: false,
  linhaEscolhida: "",
  linhaInvalida: false,
  exigeDp: false,
  exigeJuridico: false,
  podeFormalizar: true,
  errosDoAviso: [],
  errosDoAtestado: [],
  duplicada: null,
  ...extra,
});
const ocorrencia = (extra: Partial<Ocorrencia> = {}) =>
  ({
    id: "o1",
    date: "2026-12-10",
    createdAt: "2026-12-10T10:00:00Z",
    collaboratorName: "Ana Teste",
    type: "ADVERTÊNCIA",
    status: "Registrado",
    decisions: [],
    ...extra,
  }) as Ocorrencia;

describe("lançamento de ocorrência em etapas", () => {
  it("tudo certo: nenhuma etapa com erro", () => {
    expect(R.errosPorEtapa(conf())).toEqual([]);
  });
  it("quem e o quê ficam na primeira etapa, o comunicado na de situação", () => {
    const e = R.errosPorEtapa(conf({ pessoa: "", tipo: "", data: "", comunicado: "" }));
    expect(primeiraEtapaComErro(e)).toBe(R.ETAPA.quem);
    expect(errosDaEtapa(e, R.ETAPA.quem)).toContain("Selecione o colaborador.");
    expect(errosDaEtapa(e, R.ETAPA.situacao)).toBe("Indique se a ocorrência foi comunicada.");
  });
  it("dias e suspensão em Categoria e dias; fundamentação da justa causa em Motivo", () => {
    expect(errosDaEtapa(R.errosPorEtapa(conf({ dias: null })), R.ETAPA.categoria)).toMatch(
      /Informe a quantidade de dias/,
    );
    const susp = R.errosPorEtapa(conf({ tipo: "SUSPENSÃO", dias: 31, situacao: "Registrado" }));
    expect(errosDaEtapa(susp, R.ETAPA.categoria)).toMatch(/não pode passar de 30 dias/);
    const jc = R.errosPorEtapa(conf({ tipo: "JUSTA CAUSA", dias: null, situacao: "Registrado" }));
    expect(errosDaEtapa(jc, R.ETAPA.motivo)).toMatch(/fundamentação/);
  });
  it("categoria pedida e não escolhida, combinação inativa e medida repetida", () => {
    const e = R.errosPorEtapa(conf({ pedeCategoria: true, linhaInvalida: true, duplicada: ocorrencia() }));
    const t = errosDaEtapa(e, R.ETAPA.categoria);
    expect(t).toMatch(/Selecione a categoria e a subcategoria/);
    expect(t).toMatch(/inativa ou não pertence/);
    expect(t).toMatch(/Já existe advertência ativa/);
  });
  it("formalização só pelo DP e a passagem pela análise antes de concluir", () => {
    const so = R.errosPorEtapa(
      conf({ tipo: "SUSPENSÃO", dias: 2, situacao: "Documento emitido", podeFormalizar: false }),
    );
    expect(errosDaEtapa(so, R.ETAPA.situacao)).toMatch(/são do DP/);
    const jc = R.errosPorEtapa(conf({ tipo: "JUSTA CAUSA", dias: null, motivo: "x", situacao: "Concluído" }));
    expect(errosDaEtapa(jc, R.ETAPA.situacao)).toMatch(/análise do DP e pela análise jurídica/);
  });
  it("erros do aviso e do atestado vão para Situação e aviso", () => {
    const e = R.errosPorEtapa(
      conf({ errosDoAviso: ["Hora do aviso inválida."], errosDoAtestado: ["Data do atestado inválida."] }),
    );
    expect(errosDaEtapa(e, R.ETAPA.situacao)).toBe("Data do atestado inválida. Hora do aviso inválida.");
  });
});

describe("lista e textos", () => {
  it("período demonstrativo conta o primeiro dia", () => {
    expect(R.textoDoPeriodo("2026-12-30", 3)).toBe("30/12/2026 a 01/01/2027 (3 dias)");
    expect(R.textoDoPeriodo("2026-12-30", 1)).toBe("30/12/2026 a 30/12/2026 (1 dia)");
    expect(R.textoDoPeriodo("", 3)).toBe("");
  });
  it("da mais recente à mais antiga, e no mesmo dia a criada por último", () => {
    const l = R.ordenar([
      ocorrencia({ id: "a", date: "2026-12-01" }),
      ocorrencia({ id: "b", date: "2026-12-10", createdAt: "2026-12-10T08:00:00Z" }),
      ocorrencia({ id: "c", date: "2026-12-10", createdAt: "2026-12-10T09:00:00Z" }),
    ]);
    expect(l.map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("filtro por nome sem acento, tipo e situação", () => {
    const l = [
      ocorrencia({ id: "a", collaboratorName: "José Teste" }),
      ocorrencia({ id: "b", collaboratorName: "Ana Teste", type: "FÉRIAS", status: "Concluída" }),
    ];
    expect(R.filtrar(l, { busca: "jose", tipo: "", situacao: "" }).map((x) => x.id)).toEqual(["a"]);
    expect(R.filtrar(l, { busca: "", tipo: "FÉRIAS", situacao: "Concluída" }).map((x) => x.id)).toEqual(["b"]);
  });
  it("pílula da situação: a simples, a do fluxo disciplinar, ou nenhuma", () => {
    expect(R.pilulaDaSituacao("Justificada")).toBe("p-green");
    expect(R.pilulaDaSituacao("Registrado")).toBe("p-yellow");
    expect(R.pilulaDaSituacao("Rascunho")).toBe("");
    expect(R.pilulaDaSituacao("Outra")).toBe("");
    expect(R.situacoesDoTipo("SUSPENSÃO")).toBe(R.FLUXO);
    expect(R.situacoesDoTipo("FÉRIAS")).toBe(R.SITUACOES);
  });
  it("mensagem depois de gravar", () => {
    expect(R.mensagemDeGravado(false, "FALTA INJUSTIFICADA", "Ana Teste", "2026-12-10", 2, 1)).toBe(
      "Ocorrência salva: FALTA INJUSTIFICADA · Ana Teste · 10/12/2026 · 10/12/2026 a 11/12/2026 (2 dias). Anexos não vão ao servidor: ficam só até atualizar a página.",
    );
    expect(R.mensagemDeGravado(true, "ADVERTÊNCIA", "Ana Teste", "2026-12-10", null, 0)).toBe(
      "Ocorrência atualizada: ADVERTÊNCIA · Ana Teste · 10/12/2026.",
    );
    expect(R.fraseDaLista(1)).toBe("1 ocorrência, da mais recente à mais antiga.");
    expect(R.tamanho(2048)).toBe("2 KB");
  });
});
