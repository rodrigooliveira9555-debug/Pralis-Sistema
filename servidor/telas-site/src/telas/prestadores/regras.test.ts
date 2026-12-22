import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prestador } from "../exames/tipos.ts";
import {
  enderecosUsados,
  enderecoVazio,
  errosDoPrestador,
  paraLista,
  textoDosEnderecos,
  type Rascunho,
} from "./regras.ts";

const rascunho = (extra: Partial<Rascunho> = {}): Rascunho => ({
  name: "Clínica Teste",
  service: "Outro",
  phone: "",
  mobile: "",
  site: "",
  hours: "",
  notes: "",
  active: true,
  ...extra,
});
const matriz = { label: "Matriz", street: "Rua Um, 10", city: "Juiz de Fora — MG", active: true };
const prestador = (id: string, name: string, active = true, service = "Outro"): Prestador => ({
  id,
  name,
  service,
  active,
  addresses: [{ id: "e" + id, ...matriz }],
});

beforeEach(() => vi.stubGlobal("window", { CicluzPhoneBR: { valid: (t: string) => t.length === 15 } }));
afterEach(() => vi.unstubAllGlobals());

describe("o que impede salvar um prestador", () => {
  it("aceita nome e um endereço completo; o endereço em branco não conta", () => {
    expect(errosDoPrestador(rascunho(), [matriz, enderecoVazio()], [], null)).toBe("");
    expect(enderecosUsados([matriz, enderecoVazio()])).toEqual([matriz]);
  });
  it("pede o nome e um endereço, e diz uma vez só que há endereço incompleto", () => {
    expect(errosDoPrestador(rascunho({ name: "" }), [enderecoVazio()], [], null)).toBe(
      "Informe o nome do prestador. Cadastre ao menos um endereço.",
    );
    const incompleto = { ...enderecoVazio(), label: "Sede" };
    expect(errosDoPrestador(rascunho(), [incompleto, incompleto], [], null)).toBe(
      "Cada endereço precisa de unidade, endereço completo e cidade.",
    );
  });
  it("não repete nome com o mesmo serviço, sem ligar para acento e maiúscula", () => {
    const existentes = [prestador("1", "CLINICA TESTE")];
    expect(errosDoPrestador(rascunho(), [matriz], existentes, null)).toContain("Já existe um prestador");
    expect(errosDoPrestador(rascunho(), [matriz], existentes, "1")).toBe("");
    expect(errosDoPrestador(rascunho({ service: "Contabilidade" }), [matriz], existentes, null)).toBe("");
  });
  it("confere os telefones só quando preenchidos", () => {
    expect(errosDoPrestador(rascunho({ phone: "(32) 3", mobile: "(32)" }), [matriz], [], null)).toBe(
      "Telefone inválido. Use DDD + número. Celular inválido. Use DDD + número.",
    );
  });
});

describe("a lista", () => {
  it("mostra os ativos primeiro, em ordem alfabética", () => {
    const l = [prestador("1", "Beta", false), prestador("2", "Zeta"), prestador("3", "Água")];
    expect(paraLista(l).map((p) => p.name)).toEqual(["Água", "Zeta", "Beta"]);
  });
  it("mostra só os endereços ativos", () => {
    const p = prestador("1", "Beta");
    p.addresses.push({ id: "x", label: "Filial", street: "Rua Dois", city: "Bicas — MG", active: false });
    expect(textoDosEnderecos(p)).toBe("Matriz — Rua Um, 10, Juiz de Fora — MG");
    expect(textoDosEnderecos({ ...p, addresses: [] })).toBe("—");
  });
});
