import { describe, expect, it } from "vitest";
import { CARGOS_SUGERIDOS, listaPermissoes, PERMISSOES_SEM_CARGO } from "@cicluz/shared";

// Perfis do DP (bloco 02, plano GP §0.6 e PDF §6): dado de saúde só para o DP; Líder vê a equipe sem saúde; Direção sem saúde.
const sugerido = (nome: string) => CARGOS_SUGERIDOS.find((c) => c.nome === nome)!.permissoes;

describe("perfis do DP e dado de saúde", () => {
  it("só o cargo sugerido DP traz a permissão de saúde", () => {
    const comSaude = CARGOS_SUGERIDOS.filter((c) => c.permissoes.includes("dp_saude_visualizar")).map((c) => c.nome);
    expect(comSaude).toEqual(["DP"]);
  });

  it("Líder vê pessoas e nada mais; Diretor Geral vê tudo menos saúde, usuários e permissões", () => {
    expect(sugerido("Líder")).toEqual(["pessoas_visualizar"]);
    const diretor = sugerido("Diretor Geral");
    expect(diretor).toContain("pessoas_editar");
    expect(diretor).not.toContain("dp_saude_visualizar");
    expect(diretor).not.toContain("permissoes_gerenciar");
  });

  it("conta antiga sem cargo não herda a saúde; o administrador sempre tem", () => {
    expect(PERMISSOES_SEM_CARGO).not.toContain("dp_saude_visualizar");
    expect(PERMISSOES_SEM_CARGO).toContain("pessoas_editar");
    expect(listaPermissoes({ papel: "usuario", legado: true, cargos: [], excecoes: {} })).not.toContain("dp_saude_visualizar");
    expect(listaPermissoes({ papel: "administrador", legado: false, cargos: [], excecoes: {} })).toContain("dp_saude_visualizar");
  });

  it("formalizar suspensão e justa causa é sempre do DP (08b): só o cargo DP traz; conta antiga sem cargo não herda", () => {
    const comFormalizar = CARGOS_SUGERIDOS.filter((c) => c.permissoes.includes("dp_ocorrencias_confirmar")).map((c) => c.nome);
    expect(comFormalizar).toEqual(["DP"]);
    expect(PERMISSOES_SEM_CARGO).not.toContain("dp_ocorrencias_confirmar");
    expect(listaPermissoes({ papel: "administrador", legado: false, cargos: [], excecoes: {} })).toContain("dp_ocorrencias_confirmar");
  });

  it("a exceção da pessoa pode dar ou tirar a saúde", () => {
    const dp = [{ nome: "DP", permissoes: sugerido("DP") }];
    expect(listaPermissoes({ papel: "usuario", legado: false, cargos: dp, excecoes: { dp_saude_visualizar: false } })).not.toContain(
      "dp_saude_visualizar"
    );
    expect(listaPermissoes({ papel: "usuario", legado: false, cargos: [], excecoes: { dp_saude_visualizar: true } })).toContain(
      "dp_saude_visualizar"
    );
  });

  it("conta de posto do caixa nunca tem saúde, nem pelo cargo nem pelo ajuste; o resto do cargo continua", () => {
    const dp = [{ nome: "DP", permissoes: sugerido("DP") }];
    const doPosto = listaPermissoes({ papel: "usuario", legado: false, posto: true, cargos: dp, excecoes: {} });
    expect(doPosto).not.toContain("dp_saude_visualizar");
    expect(doPosto).toContain("pessoas_editar");
    expect(listaPermissoes({ papel: "usuario", legado: false, posto: true, cargos: [], excecoes: { dp_saude_visualizar: true } })).not.toContain(
      "dp_saude_visualizar"
    );
    expect(listaPermissoes({ papel: "usuario", legado: false, posto: false, cargos: dp, excecoes: {} })).toContain("dp_saude_visualizar");
  });
});
