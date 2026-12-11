import { describe, expect, it } from "vitest";
import { atividadesDaRotina } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import { linhasDaRotina, resumoDepois, textoDaLinha } from "./rotina-agenda.ts";

const atuais = atividadesDaRotina(["Abrir o caixa", "Conferir o troco"]);
const rotina = (localId: string, setor: string, atividades: string[], pessoas: number) => ({
  localId,
  setor,
  compromissoId: "c-" + localId,
  atividades,
  pessoas,
  atualizadoEm: "2026-12-10T10:00:00.000Z",
  hoje: "2026-12-10",
  progresso: [],
});
const nomes: Record<string, string> = { o2: "Caixa", o4: "Limpeza" };

describe("ficha › rotina do setor na Agenda", () => {
  it("cada setor da ficha com a situação; o setor que saiu da ficha aparece no fim", () => {
    const linhas = linhasDaRotina(
      ["o2", "o4"],
      (id) => nomes[id] || "",
      [rotina("o2", "Caixa", ["Abrir o caixa", "Conferir o troco"], 3), rotina("o9", "Depósito", ["Abrir o caixa"], 1)],
      atuais,
    );
    expect(linhas.map((l) => [l.nome, l.situacao])).toEqual([
      ["Caixa", "em-dia"],
      ["Limpeza", "fora"],
      ["Depósito", "saiu"],
    ]);
    expect(textoDaLinha(linhas[0]!)).toBe("Na Agenda · 2 atividades · 3 pessoas recebem");
    expect(textoDaLinha(linhas[1]!)).toBe("Ainda não está na Agenda");
    expect(textoDaLinha(linhas[2]!)).toBe("Saiu da ficha: a rotina sai da Agenda ao atualizar");
  });

  it("ficha mudou depois: pede para atualizar; ninguém no setor: diz isso", () => {
    const [mudou] = linhasDaRotina(["o2"], () => "Caixa", [rotina("o2", "Caixa", ["Abrir o caixa"], 0)], atuais);
    expect(textoDaLinha(mudou!)).toBe("Na Agenda, mas a ficha mudou depois: atualize");
    const [vazio] = linhasDaRotina(
      ["o2"],
      () => "Caixa",
      [rotina("o2", "Caixa", ["Abrir o caixa", "Conferir o troco"], 0)],
      atuais,
    );
    expect(textoDaLinha(vazio!)).toBe("Na Agenda · 2 atividades · ninguém com este cargo no setor ainda");
  });

  it("setor fora da Estrutura do aparelho usa o nome do servidor", () => {
    const [l] = linhasDaRotina(["o7"], () => "", [rotina("o7", "Copa", [], 0)], atuais);
    expect(l!.nome).toBe("Copa");
    expect(linhasDaRotina(["o8"], () => "", [], atuais)[0]!.nome).toBe("Setor fora da Estrutura");
  });

  it("o aviso depois de gravar", () => {
    expect(resumoDepois({ podeEditar: true, rotinas: [] })).toBe(
      "Rotina tirada da Agenda. As pessoas deixam de receber.",
    );
    expect(resumoDepois({ podeEditar: true, rotinas: [rotina("o2", "Caixa", [], 1)] })).toBe(
      "Rotina na Agenda em 1 setor: 1 pessoa recebe todo dia.",
    );
    expect(
      resumoDepois({ podeEditar: true, rotinas: [rotina("o2", "Caixa", [], 0), rotina("o4", "Limpeza", [], 0)] }),
    ).toBe("Rotina na Agenda em 2 setores: ninguém com este cargo nos setores ainda.");
  });
});
