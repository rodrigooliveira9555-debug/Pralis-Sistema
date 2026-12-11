import { describe, expect, it } from "vitest";
import { envioDaDevolucao, envioDoLancamento, textoDaSituacao } from "./devolucao.ts";
import { situacao } from "./regras.ts";
import type { CicluzPeople, Pessoa } from "../../site/globais.ts";
import type { ItemTela } from "../checklist/regras.ts";

// Lista de devolução do desligamento (0075, P-90): o que a janela manda e a situação do item do checklist. Dados fictícios.

const campos = {
  tipo: "chave",
  descricao: " Chave do depósito ",
  identificacao: "",
  situacao: "pendente",
  devolvidoEm: "",
  observacao: "",
};

describe("devolução no desligamento: janela", () => {
  it("lançamento pede tipo e descrição", () => {
    expect(envioDoLancamento({ ...campos, tipo: "" })).toEqual({ erro: "Escolha o tipo do item." });
    expect(envioDoLancamento({ ...campos, descricao: "  " })).toEqual({
      erro: "Diga qual é o item (ex.: Chave do depósito).",
    });
    expect(envioDoLancamento(campos)).toEqual({
      corpo: { tipo: "chave", descricao: "Chave do depósito", identificacao: "" },
    });
  });

  it("devolução: data quando devolvido, motivo quando não devolvido, versão sempre", () => {
    expect(envioDaDevolucao({ ...campos, situacao: "devolvido" }, 2)).toEqual({
      erro: "Informe a data da devolução (DD/MM/AAAA).",
    });
    expect(envioDaDevolucao({ ...campos, situacao: "nao_devolvido" }, 2)).toEqual({
      erro: "Diga na observação por que não foi devolvido.",
    });
    expect(
      envioDaDevolucao({ ...campos, situacao: "devolvido", devolvidoEm: "2026-12-11", observacao: "ok" }, 2),
    ).toEqual({
      corpo: {
        tipo: "chave",
        descricao: "Chave do depósito",
        identificacao: "",
        situacao: "devolvido",
        devolvidoEm: "2026-12-11",
        observacao: "ok",
        versao: 2,
      },
    });
    expect(textoDaSituacao({ situacao: "devolvido", devolvidoEm: "2026-12-11" }, () => "11/12/2026")).toBe(
      "Devolvido em 11/12/2026",
    );
  });
});

describe("devolução no desligamento: item do checklist", () => {
  const def = {
    id: "devolucao",
    nome: "Crachá, chave e EPI devolvidos",
    fonte: "servidor",
    situacoes: ["nao_aplicavel"],
  } as ItemTela;
  const P = { podeVerSaude: () => true } as unknown as CicluzPeople;
  const p = (dismissal?: Pessoa["dismissal"]): Pessoa => ({
    id: "c1",
    name: "Pessoa Teste",
    status: "ATIVO",
    ...(dismissal ? { dismissal } : {}),
  });
  const item = (colaboradorId: string, s: "pendente" | "devolvido") => ({
    id: colaboradorId + s,
    colaboradorId,
    tipo: "cracha" as const,
    descricao: "Crachá",
    identificacao: "",
    situacao: s,
    devolvidoEm: s === "devolvido" ? "2026-12-11" : null,
    observacao: "",
    versao: 1,
    atualizadoEm: "",
  });

  it("bloqueado sem desligamento; conta só os itens da pessoa", () => {
    expect(situacao(P, p(), def, null, () => 0, []).estado).toBe("bloqueado");
    const d = p({ status: "andamento", startedDay: "2026-12-10" });
    expect(situacao(P, d, def, null, () => 0, [item("c1", "pendente"), item("c2", "devolvido")])).toEqual({
      estado: "pendente",
      texto: "1 item a devolver",
    });
    expect(situacao(P, d, def, null, () => 0, [item("c1", "devolvido")])).toEqual({
      estado: "feito",
      texto: "1 devolvido",
    });
  });
});
