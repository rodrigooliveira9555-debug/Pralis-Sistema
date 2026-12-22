import { describe, expect, it } from "vitest";
import { Senhas } from "@cicluz/shared";

// Configurações › Senhas (migração para React, entrega 18): as conferências da tela, com os textos de dist/acessos/senhas.js.
describe("Senhas: as conferências antes de enviar", () => {
  it("Minha Senha: a atual, o mínimo e a repetição", () => {
    expect(Senhas.conferirTroca({ atual: "", nova: "x", repetir: "x" }, 8)).toEqual({ campo: "atual", mensagem: "Informe a senha atual." });
    expect(Senhas.conferirTroca({ atual: "a", nova: "1234567", repetir: "1234567" }, 8)).toEqual({ campo: "nova", mensagem: "A nova senha precisa ter pelo menos 8 caracteres." });
    expect(Senhas.conferirTroca({ atual: "a", nova: "123456789", repetir: "12345678" }, 8)).toEqual({ campo: "repetir", mensagem: "As duas senhas novas não são iguais." });
    expect(Senhas.conferirTroca({ atual: "a", nova: "1234567890", repetir: "1234567890" }, 10)).toBeNull();
    expect(Senhas.mensagemDaTroca(400, "x")).toBe("Senha atual incorreta ou senha nova fraca demais.");
    expect(Senhas.mensagemDaTroca(401, "x")).toBe("Senha atual incorreta ou senha nova fraca demais.");
    expect(Senhas.mensagemDaTroca(0, "Sem conexão com o servidor.")).toBe("Sem conexão com o servidor.");
  });
  it("Senha de Outra Pessoa: a pessoa, o mínimo e a lista sem a própria conta", () => {
    expect(Senhas.conferirDefinir({ pessoaId: "", nova: "123456789" }, 8)).toEqual({ campo: "pessoa", mensagem: "Escolha a pessoa." });
    expect(Senhas.conferirDefinir({ pessoaId: "u2", nova: "123" }, 8)).toEqual({ campo: "nova", mensagem: "A senha precisa ter pelo menos 8 caracteres." });
    expect(Senhas.conferirDefinir({ pessoaId: "u2", nova: "12345678" }, 8)).toBeNull();
    const usuarios = [
      { id: "u1", nome: "Eu Teste", email: "eu@exemplo.test", ativo: true },
      { id: "u2", nome: "Outra Teste", email: "outra@exemplo.test", ativo: false }
    ];
    expect(Senhas.pessoasParaEscolher(usuarios, "u1")).toEqual([["u2", "Outra Teste · outra@exemplo.test (sem acesso)"]]);
  });
});