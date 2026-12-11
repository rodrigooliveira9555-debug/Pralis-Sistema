import { describe, expect, it } from "vitest";
import type { Pessoa } from "../../site/globais.ts";
import { experiencias, pillDoPrazo, textoDoAviso } from "./experiencia.ts";

// Lista do contrato de experiência no DES - Período de Teste (P-85): ordem, quem entra e os textos do aviso. Dados fictícios.

const exp = (start: string, stage1Days = 45, stage2Days = 45) => ({
  start,
  stage1Days,
  stage2Days,
  notes: "",
  versao: 1,
  updatedAt: "",
});
const pessoa = (id: string, extra: Partial<Pessoa> = {}): Pessoa => ({
  id,
  name: "Pessoa " + id,
  status: "ATIVO",
  ...extra,
});

describe("contrato de experiência na tela do período de teste", () => {
  const hoje = "2027-01-10";
  const lista = experiencias(
    [
      pessoa("a", { experience: exp("2026-12-01") }), // 1ª etapa até 14/01: dentro do aviso
      pessoa("b", { experience: exp("2026-12-20") }), // 1ª etapa até 02/02
      pessoa("c", { experience: exp("2027-02-01") }), // aguardando
      pessoa("d", { experience: exp("2026-06-01", 30, 0) }), // encerrada
      pessoa("e", { experience: exp("2026-12-01"), status: "INATIVO" }),
      pessoa("f", { experience: exp("2026-12-01"), demo: true }),
      pessoa("g"),
    ],
    hoje,
    10,
  );

  it("em curso primeiro (vence antes no topo), depois aguardando e encerrada; fora inativo, demonstração e sem contrato", () => {
    expect(lista.map((l) => l.p.id)).toEqual(["a", "b", "c", "d"]);
    expect(lista.map((l) => l.s.etapa)).toEqual(["primeira", "primeira", "aguardando", "encerrada"]);
  });

  it("pílula do prazo e texto do aviso", () => {
    expect(pillDoPrazo(lista[0]!.s)).toEqual({ texto: "Vence em 4 dias", classe: "p-red" });
    expect(pillDoPrazo(lista[1]!.s)).toEqual({ texto: "No prazo · 23 dias", classe: "p-green" });
    expect(pillDoPrazo(lista[2]!.s).classe).toBe("");
    expect(textoDoAviso(lista[0]!.s)).toBe(
      "A 1ª etapa vence em 14/01/2027. A prorrogação está prevista até 28/02/2027: confirme com o gestor.",
    );
    const sem = experiencias([pessoa("h", { experience: exp("2027-01-01", 10, 0) })], hoje, 10)[0]!.s;
    expect(pillDoPrazo(sem)).toEqual({ texto: "Vence hoje", classe: "p-red" });
    expect(textoDoAviso(sem)).toBe("A 1ª etapa vence hoje, sem prorrogação prevista: a experiência termina nesse dia.");
  });
});
