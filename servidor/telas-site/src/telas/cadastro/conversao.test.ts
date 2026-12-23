import type { ExameGravado } from "@cicluz/shared/dp/admissao.ts";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import { describe, expect, it } from "vitest";
import * as C from "./conversao.ts";

const HOJE = "2026-12-23";
// Dados fictícios; CPF de teste, de ninguém.
const exame: ExameGravado = {
  id: "e1",
  colaboradorId: "c1",
  tipo: "mudanca_funcao",
  agenda: "realizado",
  data: "2026-12-11",
  hora: "08:00",
  resultado: "apto",
  resultadoEm: null,
  venceEm: "2027-12-11",
  versao: 4,
  criadoEm: "2026-12-10T10:00:00Z",
  atualizadoEm: "2026-12-11T10:00:00Z",
  dados: {
    empresa: { nome: "Empresa Fictícia", cnpj: "11222333000181", autorizador: "DP", telefoneAutorizador: "3232220001" },
    pessoa: {
      nascimento: "1990-05-10",
      cpf: "52998224725",
      rg: "",
      setor: "Padaria",
      cargo: "Padeiro",
      admissao: "",
    },
    mudanca: { setor: "Loja", cargo: "Caixa", cbo: "" },
    whatsapp: "32999990001",
    complementar: "SIM",
    complementares: ["Audiometria"],
    unidade: "",
    encaminhador: { nome: "DP", data: "2026-12-10" },
    preparadoEm: "2026-12-10T11:00:00Z",
    aso: {
      origem: "Físico",
      arquivo: { id: "a1", nome: "aso.pdf", tipo: "application/pdf", tamanho: 10 },
      emitidoEm: "2026-12-11",
      recebidoEm: "2026-12-12",
      medico: "Médico Teste",
      crm: "1",
      aptidao: "apto",
      proximoPeriodico: "",
      lancadoEm: "2026-12-12T10:00:00Z",
      lancadoPor: "DP",
      conferidoEm: null,
      conferidoPor: "",
    },
  },
};

describe("exame", () => {
  it("vai e volta sem perder nada", () => {
    const { colaboradorId, tipo, agenda, data, hora, resultado, versao, dados } = exame;
    expect(C.exameParaServidor(C.exameDoServidor(exame, "Pessoa Teste"))).toEqual({
      ...{ colaboradorId, tipo, agenda, data, hora, resultado, versao, dados },
    });
  });
  it("o novo sai com o padrão do servidor e só com os números", () => {
    const novo = C.exameParaServidor({ personId: "c1", type: "ADMISSIONAL", whatsapp: "(32) 99999-0001" });
    expect(novo).toMatchObject({ tipo: "admissional", agenda: "pendente", resultado: "aguardando", versao: null });
    expect(novo.dados).toMatchObject({ whatsapp: "32999990001", aso: null, complementares: [] });
  });
});

describe("pessoa", () => {
  const resumo: ColaboradorResumo = {
    id: "c1",
    nome: "Pessoa Teste",
    situacao: "candidato",
    turno: "Manhã",
    versao: 2,
    criadoEm: "2026-12-01T10:00:00Z",
    posto: null,
    contato: { cpfMascarado: "•••.982.247-••", whatsapp: null, email: null, nascimento: null },
    cpf: null,
    admissao: { periodoTeste: null, completoEm: null, ativadoEm: null, desligamento: null, experiencia: null },
  };
  it("sem permissão de editar, fica o CPF mascarado", () => {
    expect(C.pessoaDoServidor(resumo, undefined, HOJE)).toMatchObject({
      cpf: "•••.982.247-••",
      status: "CANDIDATO",
      flow: 2,
      simple: { status: "ok" },
      history: [],
    });
  });
  it("o servidor manda; do aparelho ficam o histórico e o link do Completo", () => {
    const antes = {
      id: "c1",
      name: "Nome Antigo",
      status: "ATIVO",
      history: [{ at: "2026-12-02", text: "nota" }],
      trial: { start: "2026-12-01", end: "2026-12-05", days: 5, status: "Em andamento", notes: "" },
      // Cópia antiga: os dados do Completo não ficam mais no aparelho.
      complete: { token: "abc", linkAt: "2026-12-03", status: "concluido", fields: { cpf: "x" } },
    };
    const p = C.pessoaDoServidor(resumo, antes, HOJE);
    expect(p).toMatchObject({ name: "Pessoa Teste", status: "CANDIDATO", history: antes.history });
    expect(p.trial).toBeUndefined();
    expect(p.complete).toEqual({ token: "abc", linkAt: "2026-12-03", status: "pendente" });
  });
  it("o desligamento cancelado não conta", () => {
    const desligamento = {
      id: "d1",
      situacao: "cancelado" as const,
      iniciadoEm: "2026-12-10T12:00:00Z",
      dataDesligamento: null,
      observacoes: "",
      exameId: null,
      concluidoEm: null,
      canceladoEm: "2026-12-11T12:00:00Z",
      versao: 3,
    };
    const com = (situacao: "cancelado" | "andamento") =>
      C.pessoaDoServidor(
        { ...resumo, admissao: { ...resumo.admissao!, desligamento: { ...desligamento, situacao } } },
        undefined,
        HOJE,
      ).dismissal;
    expect(com("cancelado")).toBeUndefined();
    expect(com("andamento")).toMatchObject({ status: "andamento", startedDay: "2026-12-10", versao: 3 });
  });
});

it("a situação do período sai das datas, do cancelamento e da decisão", () => {
  const periodo = {
    inicio: "2026-12-20",
    fim: "2026-12-22",
    dias: 3,
    cancelado: false,
    observacoes: "",
    decisao: null,
    decididoEm: null,
    versao: 1,
    criadoEm: "",
    atualizadoEm: "",
  };
  const situacao = (mais: object) => C.periodoDoServidor({ ...periodo, ...mais }, HOJE).status;
  expect(situacao({})).toBe("Prazo encerrado");
  expect(situacao({ fim: HOJE })).toBe("Em andamento");
  expect(situacao({ inicio: "2026-12-24", fim: "2026-12-26" })).toBe("Aguardando início");
  expect(situacao({ cancelado: true })).toBe("Cancelado");
  expect(situacao({ cancelado: true, decisao: "aprovado" })).toBe("Aprovado para continuidade");
});
