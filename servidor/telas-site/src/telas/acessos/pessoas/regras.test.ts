import { describe, expect, it } from "vitest";
import {
  ajusteDe,
  donoDoPosto,
  etiquetas,
  excecoesComLiberacoes,
  filtrar,
  iniciais,
  LIBERACOES,
  liberacaoMudou,
  montarPedido,
  SAUDE,
  textoDaOrigem,
  valeAoSalvar,
  type Ajustes,
  type CargoAcesso,
  type Conta,
  type Valores,
} from "./regras.ts";

// Pessoas com Acesso: as regras da tela, as mesmas de dist/acessos/usuarios.js. Dados fictícios.

const conta = (id: string, nome: string, extra: Partial<Conta> = {}): Conta => ({
  id,
  nome,
  email: id + "@teste.local",
  papel: "usuario",
  ativo: true,
  posto: null,
  colaboradorId: null,
  legado: false,
  cargos: [],
  ...extra,
});
const cargos: CargoAcesso[] = [
  { id: "k-dp", nome: "DP", descricao: "", ativo: true, permissoes: ["pessoas_visualizar"] },
  { id: "k-dir", nome: "Diretor", descricao: "", ativo: true, permissoes: [SAUDE] },
  { id: "k-dir2", nome: "Gerente", descricao: "", ativo: true, permissoes: [SAUDE] },
  { id: "k-off", nome: "Antigo", descricao: "", ativo: false, permissoes: [SAUDE] },
];
const turnos = [
  { id: "manha", nome: "Manhã" },
  { id: "tarde", nome: "Tarde" },
];
const saude = LIBERACOES[0]!;
const ajustes = (excecoes: Record<string, boolean> = {}, escolhas: Record<string, boolean> = {}): Ajustes => ({
  carregado: true,
  escolhas,
  excecoes,
});

describe("lista", () => {
  const contas = [
    conta("a", "Ana Teste", { cargos: [{ id: "k-dp", nome: "DP" }] }),
    conta("b", "Beto Teste", { ativo: false }),
    conta("p", "PDV1 · Manhã", { posto: { pdv: 1, turno: "manha" } }),
  ];
  it("filtra por pessoas, sem acesso e pela busca sem acento (nome, e-mail ou cargo)", () => {
    expect(filtrar(contas, "todas", "").map((u) => u.id)).toEqual(["a", "b", "p"]);
    expect(filtrar(contas, "pessoas", "").map((u) => u.id)).toEqual(["a"]);
    expect(filtrar(contas, "sem-acesso", "").map((u) => u.id)).toEqual(["b"]);
    expect(filtrar(contas, "todas", "dp").map((u) => u.id)).toEqual(["a"]);
    expect(filtrar(contas, "todas", "MANHA").map((u) => u.id)).toEqual(["p"]);
  });
  it("etiquetas na ordem: sem acesso, posto, papel ou cargos", () => {
    expect(etiquetas(contas[1]!, turnos)).toEqual([
      ["Sem acesso", "negativo"],
      ["Sem cargo · não acessa nada", "negativo"],
    ]);
    expect(etiquetas(contas[2]!, turnos)[0]).toEqual(["PDV1 · Manhã", "info"]);
    expect(etiquetas(conta("x", "X", { legado: true }), turnos)).toEqual([["Acesso de antes", "atencao"]]);
    expect(
      etiquetas(conta("y", "Y", { papel: "administrador", cargos: [{ id: "k-dp", nome: "DP" }] }), turnos),
    ).toEqual([["Administrador", "marca"]]);
  });
  it("iniciais de até duas palavras", () => {
    expect(iniciais("ana maria teste")).toBe("AM");
    expect(iniciais("")).toBe("?");
  });
});

describe("liberações (saúde e dados pessoais)", () => {
  it("sem escolha vale o que a conta tem; o cargo marcado dá a chave", () => {
    expect(ajusteDe(saude, ajustes(), ["k-dp"], cargos)).toBeUndefined();
    expect(valeAoSalvar(saude, ajustes(), ["k-dir"], cargos)).toBe(true);
    expect(valeAoSalvar(saude, ajustes(), ["k-off"], cargos)).toBe(false);
    expect(textoDaOrigem(saude, ajustes(), ["k-dir", "k-dir2"], cargos)).toBe("Vem dos cargos Diretor, Gerente.");
  });
  it('"Não vê" sempre grava o bloqueio; "Vê" só vira ajuste sem cargo que dê', () => {
    expect(ajusteDe(saude, ajustes({}, { [SAUDE]: false }), ["k-dir"], cargos)).toBe(false);
    expect(textoDaOrigem(saude, ajustes({}, { [SAUDE]: false }), ["k-dir"], cargos)).toBe(
      "Bloqueado nesta conta, mesmo com o cargo Diretor.",
    );
    expect(ajusteDe(saude, ajustes({}, { [SAUDE]: true }), ["k-dir"], cargos)).toBeUndefined();
    expect(ajusteDe(saude, ajustes({}, { [SAUDE]: true }), ["k-dp"], cargos)).toBe(true);
    expect(textoDaOrigem(saude, ajustes({}, { [SAUDE]: true }), ["k-dp"], cargos)).toBe("Liberado nesta conta.");
  });
  it("o mapa inteiro de ajustes vai com os outros como vieram", () => {
    const a = ajustes({ caixa_sangria: false, [SAUDE]: true }, { [SAUDE]: false });
    expect(liberacaoMudou([saude], a, [], cargos)).toBe(true);
    expect(excecoesComLiberacoes([saude], a, [], cargos)).toEqual({ caixa_sangria: false, [SAUDE]: false });
    expect(liberacaoMudou([saude], ajustes({ [SAUDE]: true }, { [SAUDE]: true }), [], cargos)).toBe(false);
    expect(liberacaoMudou([saude], { ...ajustes({}, { [SAUDE]: true }), carregado: false }, [], cargos)).toBe(false);
  });
  it("quem pode dar cada uma", () => {
    const perfil = (papel: string, chaves: string[]) => ({
      papel,
      usuarioId: "u",
      tem: (c: string) => chaves.includes(c),
    });
    expect(
      LIBERACOES.filter((l) => l.pode(perfil("usuario", ["permissoes_gerenciar", SAUDE]))).map((l) => l.chave),
    ).toEqual([SAUDE]);
    expect(LIBERACOES.filter((l) => l.pode(perfil("usuario", ["permissoes_gerenciar"])))).toEqual([]);
    expect(LIBERACOES.filter((l) => l.pode(perfil("administrador", []))).length).toBe(2);
  });
});

describe("salvar", () => {
  const v = (extra: Partial<Valores> = {}): Valores => ({
    tipo: "pessoa",
    posto: { pdv: 1, turno: "manha" },
    papel: "usuario",
    ativo: true,
    colaboradorId: "p1",
    cargos: new Set(["k-dp"]),
    ...extra,
  });
  const base = { email: "nova@teste.local", senha: "12345678", senhaMinima: 8, contas: [] as Conta[], turnos };
  it("conta nova: nome, colaborador, e-mail e senha", () => {
    expect(montarPedido({ ...base, conta: null, v: v(), nome: " A " })).toEqual({ erro: "Informe o nome." });
    expect(montarPedido({ ...base, conta: null, v: v({ colaboradorId: "" }), nome: "Ana" })).toEqual({
      erro: "Escolha o colaborador dono desta conta.",
    });
    expect(montarPedido({ ...base, conta: null, v: v(), nome: "Ana", email: "x" })).toEqual({
      erro: "Informe um e-mail válido.",
      foco: "email",
    });
    expect(montarPedido({ ...base, conta: null, v: v(), nome: "Ana", senha: "123" })).toEqual({
      erro: "A senha inicial precisa ter pelo menos 8 caracteres.",
      foco: "senha",
    });
    expect(montarPedido({ ...base, conta: null, v: v(), nome: " Ana " })).toEqual({
      criar: {
        nome: "Ana",
        email: "nova@teste.local",
        papel: "usuario",
        senha: "12345678",
        cargos: ["k-dp"],
        posto: null,
        colaboradorId: "p1",
      },
      sincronizar: true,
    });
  });
  it("posto: não repete dono e não liga colaborador; administrador nunca é posto", () => {
    const pdv = conta("p", "PDV1 · Manhã", { posto: { pdv: 1, turno: "manha" } });
    const r = montarPedido({
      ...base,
      contas: [pdv],
      conta: null,
      v: v({ tipo: "posto", colaboradorId: "" }),
      nome: "Outro",
    });
    expect(r).toEqual({
      erro: "O posto PDV1 · Manhã já é da conta PDV1 · Manhã. Escolha outro ou edite a conta dele.",
    });
    expect(donoDoPosto([pdv], { pdv: 1, turno: "manha" }, pdv)).toBeUndefined();
    const adm = montarPedido({
      ...base,
      conta: null,
      v: v({ tipo: "posto", papel: "administrador", colaboradorId: "" }),
      nome: "Adm",
    });
    expect(adm).toMatchObject({ criar: { posto: null, cargos: [], colaboradorId: null }, sincronizar: false });
  });
  it("conta que existe: só o que mudou; conta de antes sem colaborador pode ficar sem", () => {
    const u = conta("a", "Ana", { cargos: [{ id: "k-dp", nome: "DP" }], colaboradorId: "p1" });
    expect(montarPedido({ ...base, conta: u, v: v(), nome: "Ana" })).toEqual({ mudou: {}, sincronizar: true });
    expect(
      montarPedido({ ...base, conta: u, v: v({ ativo: false, cargos: new Set(["k-dir"]) }), nome: "Ana B" }),
    ).toEqual({
      mudou: { nome: "Ana B", ativo: false, cargos: ["k-dir"] },
      sincronizar: true,
    });
    const antiga = conta("b", "Beto", { legado: true });
    expect(
      montarPedido({ ...base, conta: antiga, v: v({ colaboradorId: "", cargos: new Set() }), nome: "Beto" }),
    ).toEqual({
      mudou: {},
      sincronizar: false,
    });
  });
});
