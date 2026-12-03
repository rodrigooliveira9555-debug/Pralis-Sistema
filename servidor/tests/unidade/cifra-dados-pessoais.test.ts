import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  cifrar,
  decifrar,
  derivarChaves,
  ErroCifra,
  hashBusca,
  lerChaveMestra,
  mesmoHash,
  normalizarParaBusca
} from "../../api/src/cripto/dados-pessoais.ts";

// CPF de exemplo válido e fictício (gerador de teste), nunca de pessoa real.
const CPF = "529.982.247-25";
const chaves = derivarChaves(randomBytes(32));

describe("cifra de dados pessoais", () => {
  it("cifra e abre de volta no mesmo contexto", () => {
    const gravado = cifrar(chaves, CPF, "colaboradores.cpf");
    expect(decifrar(chaves, gravado, "colaboradores.cpf")).toBe(CPF);
  });

  it("não deixa o valor legível no que é gravado", () => {
    const gravado = cifrar(chaves, "52998224725", "colaboradores.cpf");
    expect(gravado.startsWith("v1:k1:")).toBe(true);
    expect(gravado).not.toContain("52998224725");
    expect(Buffer.from(gravado.split(":")[4] ?? "", "base64url").toString("utf8")).not.toContain("529982");
  });

  it("gera um valor diferente a cada gravação (IV aleatório)", () => {
    expect(cifrar(chaves, CPF, "colaboradores.cpf")).not.toBe(cifrar(chaves, CPF, "colaboradores.cpf"));
  });

  it("não abre se o valor for copiado para outra coluna", () => {
    const gravado = cifrar(chaves, "350000", "vinculos.salario_centavos");
    expect(() => decifrar(chaves, gravado, "colaboradores.cpf")).toThrow(ErroCifra);
  });

  it("não abre com outra chave nem adulterado", () => {
    const gravado = cifrar(chaves, CPF, "colaboradores.cpf");
    expect(() => decifrar(derivarChaves(randomBytes(32)), gravado, "colaboradores.cpf")).toThrow(ErroCifra);
    const partes = gravado.split(":");
    const corpo = Buffer.from(partes[4] ?? "", "base64url");
    corpo[0] = (corpo[0] ?? 0) ^ 1;
    partes[4] = corpo.toString("base64url");
    expect(() => decifrar(chaves, partes.join(":"), "colaboradores.cpf")).toThrow(ErroCifra);
  });

  it("escolhe a chave pelo id gravado (troca de chave)", () => {
    const antiga = derivarChaves(randomBytes(32), "k1");
    const nova = derivarChaves(randomBytes(32), "k2");
    const gravado = cifrar(antiga, CPF, "colaboradores.cpf");
    expect(decifrar([nova, antiga], gravado, "colaboradores.cpf")).toBe(CPF);
    expect(() => decifrar([nova], gravado, "colaboradores.cpf")).toThrow(/k1/);
  });

  it("recusa formato desconhecido e contexto vazio", () => {
    expect(() => decifrar(chaves, "52998224725", "colaboradores.cpf")).toThrow(ErroCifra);
    expect(() => decifrar(chaves, "v2:k1:a:b:c", "colaboradores.cpf")).toThrow(ErroCifra);
    expect(() => cifrar(chaves, CPF, " ")).toThrow(ErroCifra);
  });

  it("cifra texto vazio e acentos sem perder nada", () => {
    for (const texto of ["", "Conceição Ávila"]) {
      expect(decifrar(chaves, cifrar(chaves, texto, "colaboradores.nome_mae"), "colaboradores.nome_mae")).toBe(texto);
    }
  });
});

describe("hash de busca", () => {
  it("é o mesmo para o CPF com ou sem pontuação", () => {
    expect(hashBusca(chaves, "cpf", "529.982.247-25")).toBe(hashBusca(chaves, "cpf", "52998224725"));
    expect(hashBusca(chaves, "cpf", CPF)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("muda com o tipo e com a chave", () => {
    expect(hashBusca(chaves, "cpf", "52998224725")).not.toBe(hashBusca(chaves, "telefone", "52998224725"));
    expect(hashBusca(chaves, "cpf", CPF)).not.toBe(hashBusca(derivarChaves(randomBytes(32)), "cpf", CPF));
  });

  it("normaliza e-mail e telefone", () => {
    expect(normalizarParaBusca("email", "  Ana@Exemplo.COM ")).toBe("ana@exemplo.com");
    expect(normalizarParaBusca("telefone", "(31) 99999-0000")).toBe("31999990000");
    expect(() => normalizarParaBusca("cpf", "123")).toThrow(ErroCifra);
    expect(() => normalizarParaBusca("email", "sem-arroba")).toThrow(ErroCifra);
  });

  it("compara hashes sem atalho de tempo", () => {
    const a = hashBusca(chaves, "cpf", CPF);
    expect(mesmoHash(a, hashBusca(chaves, "cpf", "52998224725"))).toBe(true);
    expect(mesmoHash(a, hashBusca(chaves, "cpf", "11144477735"))).toBe(false);
    expect(mesmoHash(a, "abc")).toBe(false);
  });
});

describe("chave mestra", () => {
  it("aceita 32 bytes em base64 e recusa o resto", () => {
    expect(lerChaveMestra(randomBytes(32).toString("base64")).length).toBe(32);
    expect(() => lerChaveMestra("curta")).toThrow(ErroCifra);
    expect(() => lerChaveMestra(randomBytes(16).toString("base64"))).toThrow(ErroCifra);
    expect(() => lerChaveMestra(randomBytes(32).toString("base64url"))).toThrow(ErroCifra);
  });

  it("separa a subchave de cifra da de busca", () => {
    expect(chaves.cifra.equals(chaves.busca)).toBe(false);
  });
});

describe("chaves do servidor", () => {
  it("sem a variável no Coolify, responde 503 com aviso claro", async () => {
    const { chavesDadosPessoais } = await import("../../api/src/cripto/chaves.ts");
    expect(() => chavesDadosPessoais()).toThrow(expect.objectContaining({ status: 503, code: "DADOS_PESSOAIS_SEM_CHAVE" }));
  });
});
