import assert from "node:assert/strict";
import { it } from "vitest";
import * as c from "./consultas.ts";

// As mesmas verificações de tests/consultas-publicas.cjs (site antigo): só as partes puras, sem rede. Os textos saem no padrão de nomes do
// sistema, como na tela (o teste antigo rodava sem essa regra carregada e esperava tudo em maiúsculas). Dados fictícios.
let n = 0;
const ok = (fn: () => void) => it("verificação " + ++n, fn);

ok(() => {
  assert.equal(c.cepMask("01001000"), "01001-000");
  assert.equal(c.cepMask("0100"), "0100");
  assert.equal(c.cepMask("01001-0009"), "01001-000");
});
ok(() => {
  const r = c.normalizarCnpj({
    razao_social: "  EMPRESA  EXEMPLO LTDA ",
    nome_fantasia: "EXEMPLO",
    cep: "01001000",
    descricao_tipo_de_logradouro: "RUA",
    logradouro: "DAS FLORES",
    numero: "100",
    complemento: "SALA 2",
    bairro: "CENTRO",
    municipio: "SAO PAULO",
    uf: "sp",
  })!;
  assert.deepEqual(r, {
    razaoSocial: "Empresa Exemplo Ltda",
    nomeFantasia: "Exemplo",
    endereco: {
      cep: "01001-000",
      // Tipo e nome da rua são formatados separados, como sempre foi no site: o "Das" sai com maiúscula.
      logradouro: "Rua Das Flores",
      numero: "100",
      complemento: "Sala 2",
      bairro: "Centro",
      cidade: "Sao Paulo",
      uf: "SP",
    },
  });
});
ok(() => {
  // Não repete o tipo quando a rua já vem com ele; campo que não veio fica vazio; UF desconhecida é descartada.
  const r = c.normalizarCnpj({
    razao_social: "X",
    descricao_tipo_de_logradouro: "AVENIDA",
    logradouro: "AVENIDA BRASIL",
    uf: "XX",
  })!;
  assert.equal(r.endereco.logradouro, "Avenida Brasil");
  assert.deepEqual([r.nomeFantasia, r.endereco.cep, r.endereco.numero, r.endereco.uf], ["", "", "", ""]);
  assert.equal(c.normalizarCnpj(null), null);
});
ok(() => {
  assert.deepEqual(
    c.normalizarCep({ cep: "01001000", state: "SP", city: "São Paulo", neighborhood: "Sé", street: "Praça da Sé" }),
    { cep: "01001-000", logradouro: "Praça da Sé", bairro: "Sé", cidade: "São Paulo", uf: "SP" },
  );
  assert.deepEqual(c.normalizarCep({ cep: "12345678" }), {
    cep: "12345-678",
    logradouro: "",
    bairro: "",
    cidade: "",
    uf: "",
  });
  assert.equal(c.normalizarCep("texto"), null);
});
ok(() => assert.equal(c.UFS.length, 27));

it("número incompleto não chega a sair para a rede", async () => {
  assert.deepEqual(await c.consultarCnpj("123"), { erro: "invalido" });
  assert.deepEqual(await c.consultarCep("0100"), { erro: "invalido" });
});
