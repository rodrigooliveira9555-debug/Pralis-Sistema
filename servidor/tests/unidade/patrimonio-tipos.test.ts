import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GRUPOS_ANEXO_A, TIPOS_INICIAIS, chaveDoNomeTipo, gruposDoPatrimonio, tipoPatrimonioSchema, tiposVindosDoDocumento } from "@cicluz/shared";

// RET - Tipos de Patrimônio (shared/src/patrimonio-tipos.ts). Estes casos moravam em tests/patrimonio-dominio.cjs, quando a regra era
// do site antigo (dist/producao/patrimonio-dominio.js); a regra agora é do servidor (entrega 3 da migração, 09/12/2026).
const sementeDosGrupos = readFileSync(fileURLToPath(new URL("../../../dist/groups.js", import.meta.url)), "utf8");
let n = 0;
const novoId = () => `tipo-${++n}`;

describe("regras do tipo de patrimônio", () => {
  it("nome obrigatório, até 60 letras, espaços a mais saem; grupo obrigatório", () => {
    expect(tipoPatrimonioSchema.parse({ nome: "  Câmera   térmica ", grupoId: " ret-g0s7 ", ativo: true })).toEqual({ nome: "Câmera térmica", grupoId: "ret-g0s7", ativo: true });
    expect(tipoPatrimonioSchema.safeParse({ nome: "   ", grupoId: "ret-g0s7", ativo: true }).success).toBe(false);
    expect(tipoPatrimonioSchema.safeParse({ nome: "x".repeat(61), grupoId: "ret-g0s7", ativo: true }).success).toBe(false);
    expect(tipoPatrimonioSchema.safeParse({ nome: "Tablet", grupoId: "", ativo: true }).success).toBe(false);
    expect(chaveDoNomeTipo("  Câmara  de X ")).toBe("camara de x");
    expect(chaveDoNomeTipo("BALANÇA")).toBe(chaveDoNomeTipo("balanca"));
  });

  it("Anexo A (P-65): os 14 subgrupos de RET › INVESTIMENTO com o id e o nome da semente; 3 não usam no patrimônio; nenhum tipo repetido", () => {
    expect(TIPOS_INICIAIS).toEqual(["Notebook", "Computador", "Celular"]);
    expect(GRUPOS_ANEXO_A).toHaveLength(14);
    expect(GRUPOS_ANEXO_A.filter(([, , usa]) => !usa).map(([id]) => id)).toEqual(["ret-g0s11", "ret-g0s12", "ret-g0s13"]);
    for (const [id, nome] of GRUPOS_ANEXO_A) {
      const k = sementeDosGrupos.indexOf(`"id": "${id}",`);
      const m = k < 0 ? null : sementeDosGrupos.slice(k).match(/"name": "([^"]+)"/);
      expect(m?.[1] && chaveDoNomeTipo(m[1]), id).toBe(chaveDoNomeTipo(nome));
    }
    const tipos = GRUPOS_ANEXO_A.flatMap(([, , , t]) => t);
    expect(new Set(tipos.map(chaveDoNomeTipo)).size).toBe(tipos.length);
    for (const t of tipos) expect(tipoPatrimonioSchema.safeParse({ nome: t, grupoId: "ret-g0s3", ativo: true }).success, t).toBe(true);
    for (const t of TIPOS_INICIAIS) expect(tipos).toContain(t); // Notebook, Computador e Celular ganham o grupo Informática
  });
});

describe("a lista que vem do documento antigo", () => {
  it("sem documento: os iniciais e o Anexo A, cada nome uma vez, os iniciais em Informática", () => {
    const l = tiposVindosDoDocumento(null, novoId);
    expect(l).toHaveLength(GRUPOS_ANEXO_A.flatMap(([, , , t]) => t).length);
    expect(l.find((t) => t.nome === "Notebook")?.grupoId).toBe("ret-g0s7");
  });
  it("com as duas marcas: só o que estava guardado, sem semente", () => {
    expect(tiposVindosDoDocumento({ tipos: [{ id: "t1", nome: "Tablet" }], tiposIniciais: true, tiposAnexoA: true }, novoId)).toEqual([{ id: "t1", nome: "Tablet", ativo: true, grupoId: null }]);
  });
  it("já marcado como iniciado, mas sem o Anexo A: acrescenta só os que faltam e dá o grupo a quem não tem", () => {
    const l = tiposVindosDoDocumento({ tipos: [{ id: "t1", nome: "masseira", ativo: false }, { id: "t2", nome: "Celular", grupoId: "ret-g0s6" }], tiposIniciais: true }, novoId);
    expect(l.find((t) => t.id === "t1")).toEqual({ id: "t1", nome: "masseira", ativo: false, grupoId: "ret-g0s3" });
    expect(l.find((t) => t.id === "t2")?.grupoId).toBe("ret-g0s6"); // quem já tinha grupo fica com o seu
    expect(l.filter((t) => chaveDoNomeTipo(t.nome) === "masseira")).toHaveLength(1);
  });
});

describe("grupos do patrimônio", () => {
  it("são os subgrupos do Investimento, em ordem de nome; Investimento inativo deixa todos inativos", () => {
    const arvore = { retiradas: [{ id: "ret-g0", active: false, children: [{ id: "ret-g0s7", name: "INFORMÁTICA" }, { id: "ret-g0s3", name: "MÁQUINAS", usaPatrimonio: false }] }, { id: "ret-g1", children: [{ id: "x", name: "OUTRO" }] }] };
    expect(gruposDoPatrimonio(arvore)).toEqual([
      { id: "ret-g0s7", nome: "INFORMÁTICA", ativo: false, usaPatrimonio: true },
      { id: "ret-g0s3", nome: "MÁQUINAS", ativo: false, usaPatrimonio: false }
    ]);
    expect(gruposDoPatrimonio(null)).toEqual([]);
  });
});
