import { describe, expect, it } from "vitest";
import {
  dadosColaboradorSchema,
  herdadoDoPosto,
  mascararCpf,
  podeMudarSituacao,
  type ColaboradorResumo,
  type LugarDp,
  type PostoDp,
} from "@cicluz/shared";
import { contarPorSituacao, filtrar, nosDosPostos } from "./dados";

const lugar = (id: string, paiId: string | null, nivel: number, ordem: number, nome: string): LugarDp => ({
  id,
  paiId,
  nivel,
  ordem,
  nome,
  sigla: null,
  cor: null,
});
const posto = (id: string, localId: string, extra: Partial<PostoDp> = {}): PostoDp => ({
  id,
  localId,
  cargoId: "ref:0",
  cargoNome: "Padeiro",
  horarioId: "h1",
  horarioNome: "Manhã",
  contratacao: "clt",
  pagamento: "mensalista",
  vagasPrevistas: 2,
  ...extra,
});

describe("árvore de postos", () => {
  it("mostra o caminho dos lugares que têm posto e os postos como folhas escolhíveis", () => {
    const nos = nosDosPostos(
      [lugar("a", null, 1, 0, "Operação"), lugar("s2", "a", 2, 1, "Caixa"), lugar("s1", "a", 2, 0, "Padaria")],
      [posto("p1", "s1"), posto("p2", "s1", { cargoNome: null, horarioNome: null, vagasPrevistas: 1 })],
    );
    expect(nos.map((n) => [n.id, n.nivel, n.desabilitado ?? false])).toEqual([
      ["lugar:a", 1, true],
      ["lugar:s1", 2, true],
      ["p1", 3, false],
      ["p2", 3, false],
    ]);
    expect(nos[2]).toMatchObject({
      rotulo: "Padeiro · Manhã",
      caminho: ["Operação", "Padaria", "Padeiro · Manhã"],
      detalhe: "2 vagas",
    });
    expect(nos[3]).toMatchObject({ rotulo: "Cargo fora do cadastro", detalhe: "1 vaga" });
  });
});

describe("o que vem do posto", () => {
  it("sem posto e posto sem horário dizem o que falta, sem inventar valor", () => {
    expect(herdadoDoPosto(null)[0]?.falta).toMatch(/Sem posto/);
    const itens = herdadoDoPosto({
      postoId: "p1",
      inicio: "2026-12-03",
      posto: posto("p1", "s1", { horarioNome: null, pagamento: "dia", contratacao: "prestador" }),
      localNome: "Padaria",
    });
    expect(itens.find((i) => i.rotulo === "Horário")).toMatchObject({
      valor: null,
      falta: expect.stringMatching(/sem horário/),
    });
    expect(itens.find((i) => i.rotulo === "Contratação")?.valor).toBe("Prestador");
    expect(itens.find((i) => i.rotulo === "Pagamento")?.valor).toBe("Por dia");
  });
});

describe("regras do cadastro", () => {
  it("valida CPF, WhatsApp, e-mail e turno", () => {
    const base = {
      nome: "Ana Teste",
      cpf: "529.982.247-25",
      whatsapp: "(32) 99999-0001",
      email: "",
      nascimento: "1990-01-01",
      turno: "Manhã",
    };
    expect(dadosColaboradorSchema.parse(base)).toMatchObject({
      cpf: "52998224725",
      whatsapp: "32999990001",
      email: null,
    });
    expect(dadosColaboradorSchema.safeParse({ ...base, cpf: "529.982.247-24" }).success).toBe(false);
    expect(dadosColaboradorSchema.safeParse({ ...base, whatsapp: "9999" }).success).toBe(false);
    expect(dadosColaboradorSchema.safeParse({ ...base, email: "ana@" }).success).toBe(false);
    expect(dadosColaboradorSchema.safeParse({ ...base, turno: "" }).success).toBe(false);
  });

  it("situações: cancelado é final e ativo não volta a candidato", () => {
    expect(podeMudarSituacao("candidato", "cancelado")).toBe(true);
    expect(podeMudarSituacao("cancelado", "candidato")).toBe(false);
    expect(podeMudarSituacao("ativo", "candidato")).toBe(false);
    expect(podeMudarSituacao("inativo", "ativo")).toBe(true);
    expect(mascararCpf("52998224725")).toBe("•••.982.247-••");
  });

  it("filtra pela situação e busca por nome, cargo e lugar sem acento", () => {
    const c = (id: string, nome: string, situacao: ColaboradorResumo["situacao"]): ColaboradorResumo => ({
      id,
      nome,
      situacao,
      turno: "Manhã",
      versao: 1,
      criadoEm: "2026-12-03T10:00:00Z",
      posto: { postoId: "p1", inicio: "2026-12-03", posto: posto("p1", "s1"), localNome: "Padaria São José" },
      contato: null,
      cpf: null,
    });
    const lista = [c("1", "Ana", "candidato"), c("2", "Bruno", "ativo"), c("3", "Célia", "candidato")];
    expect(filtrar(lista, "candidato", "").map((x) => x.id)).toEqual(["1", "3"]);
    expect(filtrar(lista, "candidato", "celia").map((x) => x.id)).toEqual(["3"]);
    expect(filtrar(lista, "ativo", "sao jose").map((x) => x.id)).toEqual(["2"]);
    expect(contarPorSituacao(lista)).toEqual({ candidato: 2, ativo: 1, inativo: 0, cancelado: 0 });
  });
});
