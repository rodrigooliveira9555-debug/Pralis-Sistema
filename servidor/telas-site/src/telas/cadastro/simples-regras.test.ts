import { describe, expect, it } from "vitest";
import { conferirSimples } from "./simples-regras.ts";

const HOJE = "2026-12-23";
// CPF de teste, de ninguém.
const CERTO = {
  nome: "Pessoa Teste",
  cpf: "52998224725",
  whatsapp: "32999990001",
  email: "",
  nascimento: "1990-05-10",
  dataDigitada: true,
  turno: "Manhã",
};
const conferir = (mudou: Partial<typeof CERTO>, repetido = false) =>
  conferirSimples({ ...CERTO, ...mudou }, HOJE, () => repetido);

describe("o que o Cadastro Simples confere antes de gravar", () => {
  it("deixa passar o que está certo, com ou sem e-mail e com telefone fixo", () => {
    expect(conferir({})).toEqual([]);
    expect(conferir({ email: "pessoa@exemplo.com", whatsapp: "3232220001" })).toEqual([]);
  });
  it("em branco, diz tudo o que falta na ordem da tela", () => {
    const vazio = { nome: "", cpf: "", whatsapp: "", nascimento: "", dataDigitada: false, turno: "" };
    expect(conferir(vazio)).toEqual([
      "Informe o nome completo.",
      "Informe o CPF.",
      "Informe o WhatsApp.",
      "Informe a data de nascimento.",
      "Selecione o turno.",
    ]);
  });
  it.each([
    [{ cpf: "11111111111" }, "CPF inválido."],
    [{ whatsapp: "32" }, "WhatsApp inválido. Use DDD + número, ex.: (32) 99999-9999."],
    [{ whatsapp: "02999990001" }, "WhatsApp inválido. Use DDD + número, ex.: (32) 99999-9999."],
    [{ email: "errado" }, "E-mail em formato inválido."],
    [{ nascimento: "" }, "Data de nascimento inválida (DD/MM/AAAA)."],
    [{ nascimento: "2026-12-24" }, "A data de nascimento não pode ser futura."],
  ])("%o", (mudou, erro) => {
    expect(conferir(mudou)).toEqual([erro]);
  });
  it("só pergunta pelo CPF repetido quando ele é válido", () => {
    expect(conferir({}, true)).toEqual(["CPF já cadastrado: abra o registro existente em vez de criar outro."]);
    expect(conferir({ cpf: "1" }, true)).toEqual(["CPF inválido."]);
  });
});
