import { describe, expect, it } from "vitest";
import { QuemExecuta } from "@cicluz/shared";

// Bloco E (docs/ficha-produto/estrutura-e-processos.md, E2): quem pode executar a etapa = cargos ligados ao produto/setor com
// nível maior ou igual ao nível mínimo da etapa.
const { quemPodeExecutar, atendeAoNivel, nivelProfissional } = QuemExecuta;
type Cargo = QuemExecuta.CargoParaEtapa;

const ajudante: Cargo = { id: "ref:1", nome: "Ajudante de Cozinha", nivel: "iniciante" };
const cozinheiro: Cargo = { id: "c-cozinheiro", nome: "Cozinheiro", nivel: "intermediario" };
const chef: Cargo = { id: "c-chef", nome: "Chef de Cozinha", nivel: "avancado" };
const semNivel: Cargo = { id: "c-confeiteiro", nome: "Confeiteiro", nivel: null };
const nomes = (lista: Cargo[]) => lista.map((c) => c.nome);

describe("quemPodeExecutar", () => {
  it("separa quem atende ao nível mínimo, quem fica abaixo e quem ainda não tem nível no cargo", () => {
    const r = quemPodeExecutar([chef, ajudante, semNivel, cozinheiro], "intermediario");
    expect(nomes(r.aptos)).toEqual(["Cozinheiro", "Chef de Cozinha"]);
    expect(nomes(r.abaixoDoNivel)).toEqual(["Ajudante de Cozinha"]);
    expect(nomes(r.semNivel)).toEqual(["Confeiteiro"]);
  });

  it("o nível igual ao mínimo conta (maior ou igual)", () => {
    expect(nomes(quemPodeExecutar([ajudante, cozinheiro], "iniciante").aptos)).toEqual(["Ajudante de Cozinha", "Cozinheiro"]);
    expect(nomes(quemPodeExecutar([cozinheiro, chef], "avancado").aptos)).toEqual(["Chef de Cozinha"]);
  });

  it("etapa sem nível mínimo: qualquer cargo ligado executa, com ou sem nível", () => {
    const r = quemPodeExecutar([chef, semNivel, ajudante], null);
    expect(nomes(r.aptos)).toEqual(["Ajudante de Cozinha", "Chef de Cozinha", "Confeiteiro"]);
    expect(r.abaixoDoNivel).toEqual([]);
    expect(r.semNivel).toEqual([]);
  });

  it("cargo inativo não executa nem aparece", () => {
    const r = quemPodeExecutar([{ ...chef, inativo: true }, cozinheiro], "iniciante");
    expect(nomes(r.aptos)).toEqual(["Cozinheiro"]);
    expect([...r.abaixoDoNivel, ...r.semNivel]).toEqual([]);
  });

  it("o vínculo é pelo id: o mesmo cargo ligado duas vezes (produto e setor) conta uma vez; nome igual com id diferente são dois", () => {
    const outroCozinheiro: Cargo = { id: "c-cozinheiro-2", nome: "Cozinheiro", nivel: "avancado" };
    const r = quemPodeExecutar([cozinheiro, { ...cozinheiro }, outroCozinheiro], "intermediario");
    expect(r.aptos.map((c) => c.id)).toEqual(["c-cozinheiro", "c-cozinheiro-2"]);
  });

  it("nível desconhecido no cadastro conta como sem nível (não executa etapa com mínimo)", () => {
    const estranho = { id: "c-x", nome: "Padeiro", nivel: "mestre" } as unknown as Cargo;
    const r = quemPodeExecutar([estranho], "iniciante");
    expect(r.aptos).toEqual([]);
    expect(nomes(r.semNivel)).toEqual(["Padeiro"]);
  });

  it("vale para os 5 níveis de hoje (P-71) e para os 3 do PDF, que são parte deles na mesma ordem", () => {
    const todos: Cargo[] = [
      { id: "1", nome: "A", nivel: "ajudante" },
      { id: "2", nome: "B", nivel: "iniciante" },
      { id: "3", nome: "C", nivel: "intermediario" },
      { id: "4", nome: "D", nivel: "avancado" },
      { id: "5", nome: "E", nivel: "especialista" }
    ];
    expect(nomes(quemPodeExecutar(todos, "ajudante").aptos)).toEqual(["A", "B", "C", "D", "E"]);
    expect(nomes(quemPodeExecutar(todos, "avancado").aptos)).toEqual(["D", "E"]);
    expect(nomes(quemPodeExecutar(todos, "especialista").aptos)).toEqual(["E"]);
  });

  it("não muda a lista recebida", () => {
    const lista = [chef, ajudante];
    quemPodeExecutar(lista, "avancado");
    expect(lista).toEqual([chef, ajudante]);
  });
});

describe("atendeAoNivel e nivelProfissional", () => {
  it("compara pela posição na escala", () => {
    expect(atendeAoNivel("avancado", "intermediario")).toBe(true);
    expect(atendeAoNivel("intermediario", "intermediario")).toBe(true);
    expect(atendeAoNivel("iniciante", "intermediario")).toBe(false);
  });

  it("sem mínimo, atende; com mínimo e sem nível no cargo, não atende", () => {
    expect(atendeAoNivel(null, null)).toBe(true);
    expect(atendeAoNivel("ajudante", null)).toBe(true);
    expect(atendeAoNivel(null, "iniciante")).toBe(false);
  });

  it("lê o nível guardado (texto livre do aparelho ou do banco) e devolve null para o que não está na escala", () => {
    expect(nivelProfissional("avancado")).toBe("avancado");
    expect(nivelProfissional(" Intermediario ")).toBe("intermediario");
    expect(nivelProfissional("")).toBeNull();
    expect(nivelProfissional("mestre")).toBeNull();
    expect(nivelProfissional(3)).toBeNull();
  });
});
