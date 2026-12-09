import { describe, expect, it } from "vitest";
import { ITENS } from "@cicluz/shared/dp/checklist-itens.ts";
import type { ItemChecklist } from "@cicluz/shared/dp/checklist.ts";
import type { Exame, Pessoa } from "../site/globais.ts";
import { fraseDoResumo, gravacao, indexar, itensDaTela, manualFeito, resumo } from "./checklist/regras.ts";
import { atual, avisosDaConclusao, situacaoDoExame } from "./desligamento/regras.ts";

// Regras de tela do checklist e do desligamento (sem React e sem DOM). As mesmas mensagens e contas da tela antiga; o
// comportamento na tela inteira é coberto por tests/checklist-telas.mjs e tests/desligamento-telas.mjs (raiz). Dados fictícios.

const pessoa = (extra: Partial<Pessoa> = {}): Pessoa => ({ id: "p1", name: "Ana Teste", status: "ATIVO", ...extra });
const item = (extra: Partial<ItemChecklist>): ItemChecklist => ({
  colaboradorId: "p1",
  processo: "admissao",
  item: "capacitacao",
  situacao: null,
  concluidoEm: null,
  responsavelId: null,
  prazo: null,
  observacao: "",
  versao: 1,
  atualizadoEm: "2026-12-01T10:00:00Z",
  ...extra,
});
const campos = { situacao: "", concluidoEm: "", responsavelId: "", prazo: "", observacao: "" };

describe("checklist: item marcado pelo DP", () => {
  it("feito com a data, não aplicável ou pendente", () => {
    expect(manualFeito(item({ situacao: "entregue", concluidoEm: "2026-12-03" }))).toEqual({
      estado: "feito",
      texto: "Feito em 03/12/2026",
    });
    expect(manualFeito(item({ situacao: "nao_aplicavel" })).estado).toBe("na");
    expect(manualFeito(null)).toEqual({ estado: "pendente", texto: "Pendente" });
  });

  it("gravação: exige a data quando feito e a observação quando não se aplica", () => {
    expect(gravacao({ ...campos, situacao: "entregue" }, 1)).toEqual({
      erro: "Informe a data em que foi feito (DD/MM/AAAA).",
    });
    expect(gravacao({ ...campos, situacao: "nao_aplicavel", observacao: "  " }, 1)).toEqual({
      erro: "Diga na observação por que não se aplica.",
    });
    expect(gravacao({ ...campos, situacao: "entregue", concluidoEm: "2026-12-02", observacao: " ok " }, 4)).toEqual({
      corpo: {
        situacao: "entregue",
        concluidoEm: "2026-12-02",
        responsavelId: null,
        prazo: null,
        observacao: "ok",
        versao: 4,
      },
    });
    // Sem situação: a data digitada não vai ao servidor; responsável e prazo vão.
    const r = gravacao({ ...campos, concluidoEm: "2026-12-02", responsavelId: "u1", prazo: "2026-12-10" }, null);
    expect(r).toEqual({
      corpo: {
        situacao: null,
        concluidoEm: null,
        responsavelId: "u1",
        prazo: "2026-12-10",
        observacao: "",
        versao: null,
      },
    });
  });
});

describe("checklist: resumo da pessoa", () => {
  const itens = itensDaTela(ITENS.admissao, {});
  const manuais = indexar([
    item({ item: "capacitacao", responsavelId: "u1", prazo: "2026-12-01" }),
    item({ item: "uniforme", situacao: "nao_aplicavel" }),
  ]);
  // Situação de mentira: o que é manual vem do DP; o resto, feito (só para isolar a conta do resumo).
  const situacao = (_p: Pessoa, def: { id: string }, m: ItemChecklist | null) =>
    def.id === "capacitacao" || def.id === "uniforme"
      ? m?.situacao === "nao_aplicavel"
        ? manualFeito(m)
        : { estado: "pendente" as const, texto: "Pendente" }
      : { estado: "feito" as const, texto: "ok" };

  it("conta em aberto, sem responsável e com prazo vencido", () => {
    const r = resumo(pessoa(), itens, manuais, situacao, "2026-12-08");
    expect(r.abertos.map((l) => l.def.id)).toEqual(["capacitacao"]);
    expect(r.semDono).toHaveLength(0);
    expect(r.vencidos).toHaveLength(1);
    expect(r.completo).toBe(false);
    expect(fraseDoResumo(r, "Completo.")).toBe("1 item(ns) em aberto · 1 com prazo vencido.");
  });

  it("prazo de hoje ainda não venceu; tudo feito mostra o texto de completo", () => {
    expect(resumo(pessoa(), itens, manuais, situacao, "2026-12-01").vencidos).toHaveLength(0);
    const tudo = resumo(pessoa(), itens, manuais, () => ({ estado: "feito", texto: "ok" }));
    expect(fraseDoResumo(tudo, "Admissão completa.")).toBe("Admissão completa.");
  });
});

describe("desligamento", () => {
  const exame = (extra: Partial<Exame> = {}): Exame => ({
    id: "e1",
    type: "DEMISSIONAL",
    scheduleStatus: "Agendado",
    date: "2026-12-10",
    time: "08:30",
    result: "Aguardando resultado",
    ...extra,
  });

  it("vale o desligamento em andamento, ou o concluído de quem segue inativo", () => {
    expect(atual(pessoa({ dismissal: { status: "andamento" } }))).toEqual({ status: "andamento" });
    expect(atual(pessoa({ status: "INATIVO", dismissal: { status: "concluido" } }))?.status).toBe("concluido");
    expect(atual(pessoa({ status: "ATIVO", dismissal: { status: "concluido" } }))).toBeNull();
    expect(atual(pessoa())).toBeNull();
  });

  it("frase do exame", () => {
    expect(situacaoDoExame(undefined)).toBe("Nenhum exame demissional registrado");
    expect(situacaoDoExame(exame())).toBe(
      "DEMISSIONAL · Agendado em 10/12/2026 08:30 · resultado: Aguardando resultado",
    );
  });

  it("avisos antes de concluir: exame e checklist em aberto (sem o próprio exame e a conclusão)", () => {
    const linha = (id: string, nome: string) => ({
      def: { id, nome, fonte: "manual" as const, situacoes: [] },
      m: null,
      estado: "pendente" as const,
      texto: "",
    });
    const abertos = [linha("exame", "Exame"), linha("cracha", "Crachá"), linha("conclusao", "Conclusão")];
    expect(avisosDaConclusao(undefined, abertos)).toEqual([
      "Não há exame demissional registrado para este desligamento.",
      "Checklist em aberto: Crachá.",
    ]);
    expect(avisosDaConclusao(exame({ result: "NÃO APTO" }), [])).toEqual([
      "O exame demissional teve resultado NÃO APTO (inapto).",
    ]);
    expect(avisosDaConclusao(exame(), [])).toEqual([
      "O exame demissional ainda está pendente (Agendado, aguardando resultado).",
    ]);
    expect(avisosDaConclusao(exame({ result: "APTO" }), [])).toEqual([]);
  });
});
