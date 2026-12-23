import { describe, expect, it } from "vitest";
import type { CicluzPeople, InfoPeriodo, Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";
import { errosDaEtapa, primeiraEtapaComErro } from "../../site/etapas.ts";

// Regras de tela do Período de Teste (sem React e sem DOM), com as mesmas mensagens do antigo dist/trial.js. O prazo (trialInfo) e os
// dias (trialDays) são de telas/cadastro/etapas.ts; aqui vão fingidos. A tela inteira é coberta por tests/admissao-telas.mjs. Dados fictícios.

const pessoa = (extra: Partial<Pessoa> = {}): Pessoa => ({
  id: "c1",
  name: "Ana Teste",
  status: "CANDIDATO",
  ...extra,
});
const periodo = { start: "2026-12-01", end: "2026-12-10", days: 10, status: "Em andamento", notes: "" };
const P = (extra: Partial<CicluzPeople> = {}) =>
  ({
    isFlow2: () => true,
    trialReady: () => true,
    trialDays: (a: string, b: string) => (a && b && b >= a ? (Date.parse(b) - Date.parse(a)) / 864e5 + 1 : null),
    trialInfo: (): InfoPeriodo => ({ kind: "running", text: "faltam 3 dias" }),
    ...extra,
  }) as unknown as CicluzPeople;

describe("período de teste: quem pode começar", () => {
  it("candidato APTO sem decisão; decidido ou ativo não", () => {
    expect(R.elegivel(P(), pessoa())).toBe(true);
    expect(R.elegivel(P(), pessoa({ status: "ATIVO" }))).toBe(false);
    expect(R.elegivel(P(), pessoa({ trial: { ...periodo, decision: "aprovado" } }))).toBe(false);
    expect(R.elegivel(P({ trialReady: () => false }), pessoa())).toBe(false);
  });

  it("seletor: elegíveis filtrados pela busca, o escolhido sempre, e o aviso quando não há ninguém", () => {
    const lista = [pessoa(), pessoa({ id: "c2", name: "Bruno Teste", jobName: "Padeiro" })];
    expect(R.opcoesDeCandidato(P(), lista, "", "brun").map((o) => o.texto)).toEqual([
      "Selecione o candidato",
      "Bruno Teste · Padeiro",
    ]);
    expect(R.opcoesDeCandidato(P(), lista, "c1", "brun").map((o) => o.valor)).toEqual(["", "c1", "c2"]);
    expect(R.opcoesDeCandidato(P({ trialReady: () => false }), lista, "", "")[1]!.texto).toBe(
      "Nenhum candidato com exame admissional APTO aguardando o período",
    );
  });
});

describe("período de teste: datas e prazo do formulário", () => {
  it("sem datas pede início e fim; fim antes do início é alerta", () => {
    expect(R.prazoDoFormulario(P(), pessoa(), "", "", "Aguardando início", "2026-12-05")).toMatchObject({
      aviso: "Informe início e fim para calcular a quantidade de dias e o prazo.",
      classe: "",
    });
    expect(
      R.prazoDoFormulario(P(), pessoa(), "2026-12-10", "2026-12-01", "Aguardando início", "2026-12-05"),
    ).toMatchObject({
      aviso: "A data final não pode ser anterior à inicial.",
      classe: "is-alert",
    });
  });

  it("sem decisão, a situação sai das datas; Cancelado fica", () => {
    const r = R.prazoDoFormulario(P(), pessoa(), "2026-12-01", "2026-12-10", "Aguardando início", "2026-12-05");
    expect(r).toMatchObject({
      situacao: "Em andamento",
      dias: 10,
      aviso: "Prazo: faltam 3 dias",
      classe: "is-emphasis",
    });
    expect(R.prazoDoFormulario(P(), pessoa(), "2026-12-01", "2026-12-10", "Cancelado", "2026-12-20").situacao).toBe(
      "Cancelado",
    );
    expect(R.situacaoDasDatas("2026-12-01", "2026-12-10", "2026-12-11")).toBe("Prazo encerrado");
    expect(R.textoDosDias(1)).toBe("1 dia corrido");
    expect(R.textoDosDias(15)).toBe("15 dias corridos");
  });

  it("gravação: as mesmas mensagens juntas", () => {
    expect(R.errosDaGravacao(P(), undefined, "", "")).toBe(
      "Selecione o candidato. Informe a data de início (DD/MM/AAAA). Informe a data final (DD/MM/AAAA).",
    );
    expect(R.errosDaGravacao(P({ trialReady: () => false }), pessoa(), "2026-12-01", "2026-12-10")).toBe(
      "Somente candidatos com exame admissional APTO podem iniciar o Período de Teste.",
    );
    expect(R.errosDaGravacao(P(), pessoa(), "2026-12-01", "2026-12-10")).toBe("");
  });

  it("etapas: cada erro na etapa em que se corrige, e a primeira etapa com erro", () => {
    const erros = R.errosPorEtapa(P(), undefined, "2026-12-10", "2026-12-01");
    expect(errosDaEtapa(erros, R.ETAPA.candidato)).toBe("Selecione o candidato.");
    expect(errosDaEtapa(erros, R.ETAPA.datas)).toBe("A data final não pode ser anterior à inicial.");
    expect(errosDaEtapa(erros, R.ETAPA.revisao)).toBe("");
    expect(primeiraEtapaComErro(erros)).toBe(R.ETAPA.candidato);
    const soDatas = R.errosPorEtapa(P(), pessoa(), "", "");
    expect(primeiraEtapaComErro(soDatas)).toBe(R.ETAPA.datas);
    expect(primeiraEtapaComErro(R.errosPorEtapa(P(), pessoa(), "2026-12-01", "2026-12-10"))).toBe(-1);
    expect(R.ETAPAS).toEqual(["Candidato", "Datas e situação", "Revisar e salvar"]);
  });
});

describe("período de teste: histórico e decisão", () => {
  it("aguardando decisão primeiro, prazo mais perto em cima", () => {
    const a = pessoa({ id: "a", trial: { ...periodo, end: "2026-12-20" } });
    const b = pessoa({ id: "b", trial: { ...periodo, end: "2026-12-05", decision: "aprovado" } });
    const c = pessoa({ id: "c", trial: { ...periodo, end: "2026-12-08" } });
    expect(R.ordenar([a, b, c]).map((p) => p.id)).toEqual(["c", "a", "b"]);
    expect(R.fraseDoHistorico(0)).toBe("Nenhum período de teste registrado.");
  });

  it("texto da decisão avisa quando o período ainda não terminou", () => {
    expect(R.textoDaDecisao(true, pessoa(), "faltam 3 dias")).toBe(
      "Ana Teste será liberado(a) para o Cadastro Completo com Dependente. Atenção: o período ainda não terminou (faltam 3 dias).",
    );
    expect(
      R.textoDaDecisaoRegistrada(
        pessoa({ trial: { ...periodo, decision: "reprovado", decidedAt: "2026-12-11T09:00:00Z" } }),
      ),
    ).toBe("Continuidade não aprovada em 11/12/2026.");
    expect(R.rotuloDoLink(pessoa({ complete: { token: "x" } }))).toBe("Ver link do Cadastro Completo");
  });
});
