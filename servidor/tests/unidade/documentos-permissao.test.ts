import { describe, expect, it } from "vitest";
import { CHAVES_SINCRONIZADAS, chavesDoPerfil, podeGravarDocumento, podeLerDocumento, type ChavePermissao } from "@cicluz/shared";

const SALARIOS = "cicluz-salarios-vigencias-v1";
const COMPRAS = "cicluz-compras-v1";
const HIERARQUIA = "cicluz-financial-hierarchy-v1";

const usuario = (permissoes: ChavePermissao[], posto: { pdv: number; turno: "manha" | "tarde" } | null = null) => ({
  papel: "usuario" as const,
  permissoes,
  posto
});

describe("permissão por documento (B1)", () => {
  it("administrador lê e grava tudo", () => {
    const admin = { papel: "administrador" as const, permissoes: [], posto: null };
    for (const chave of CHAVES_SINCRONIZADAS) {
      expect(podeLerDocumento(admin, chave)).toBe(true);
      expect(podeGravarDocumento(admin, chave)).toBe(true);
    }
  });

  it("salário só com cargos_salarios_editar", () => {
    expect(podeLerDocumento(usuario(["lancamentos_visualizar"]), SALARIOS)).toBe(false);
    expect(podeGravarDocumento(usuario(["lancamentos_visualizar"]), SALARIOS)).toBe(false);
    expect(podeLerDocumento(usuario(["cargos_salarios_editar"]), SALARIOS)).toBe(true);
    expect(podeGravarDocumento(usuario(["cargos_salarios_editar"]), SALARIOS)).toBe(true);
  });

  it("compras: só ver lê e não grava; quem solicita grava; sem compras nem lê", () => {
    expect(podeLerDocumento(usuario(["compras_visualizar"]), COMPRAS)).toBe(true);
    expect(podeGravarDocumento(usuario(["compras_visualizar"]), COMPRAS)).toBe(false);
    expect(podeGravarDocumento(usuario(["compras_solicitar"]), COMPRAS)).toBe(true);
    expect(podeLerDocumento(usuario(["producao_visualizar"]), COMPRAS)).toBe(false);
  });

  it("conta de posto lê o que pode e nunca grava", () => {
    const posto = usuario(["caixa_operar", "lancamentos_criar"], { pdv: 1, turno: "manha" });
    expect(podeLerDocumento(posto, HIERARQUIA)).toBe(true);
    expect(podeGravarDocumento(posto, HIERARQUIA)).toBe(false);
    expect(podeLerDocumento(posto, SALARIOS)).toBe(false);
  });

  it("conta antiga sem cargo: mantém o resto, mas salário e compras pedem cargo", () => {
    const antiga = { ...usuario(["cargos_salarios_editar", "compras_solicitar"]), legado: true };
    expect(podeLerDocumento(antiga, SALARIOS)).toBe(false);
    expect(podeLerDocumento(antiga, COMPRAS)).toBe(false);
    expect(podeGravarDocumento(antiga, COMPRAS)).toBe(false);
    expect(podeLerDocumento(antiga, HIERARQUIA)).toBe(true);
    expect(podeGravarDocumento(antiga, HIERARQUIA)).toBe(true);
  });

  it("chaves sem guarda seguem como antes", () => {
    expect(podeLerDocumento(usuario([]), HIERARQUIA)).toBe(true);
    expect(podeGravarDocumento(usuario([]), HIERARQUIA)).toBe(true);
  });

  it("a sessão separa liberadas, só leitura e bloqueadas, sem sobra nem repetição", () => {
    const listas = chavesDoPerfil(usuario(["compras_visualizar"]));
    expect(listas.chavesBloqueadas).toEqual([SALARIOS]);
    expect(listas.chavesSomenteLeitura).toEqual([COMPRAS]);
    expect(listas.chavesSincronizadas).not.toContain(SALARIOS);
    expect([...listas.chavesSincronizadas, ...listas.chavesBloqueadas].sort()).toEqual([...CHAVES_SINCRONIZADAS].sort());
    expect(listas.chavesAdotadas).not.toContain(COMPRAS);
  });
});
