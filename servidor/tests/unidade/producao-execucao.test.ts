import { describe, expect, it } from "vitest";
import { ExecucaoOrdem as X, type OrdemProducao, type RegraDoResumo } from "@cicluz/shared";

// P-97, entrega 8: a baixa da ordem pronta no estoque do Compras (as regras do site antigo, agora no servidor).
const produtos: Record<string, X.ProdutoDoEstoque> = {
  far: { nome: "FARINHA", unidade: "KG" },
  ovo: { nome: "OVO", unidade: "UN" },
  pao: { nome: "PÃO", unidade: "UN" }
};
const ctx = (regras: Partial<RegraDoResumo>[] = []): X.Contexto => ({ agoraIso: "2026-12-17T10:00:00.000Z", regras: regras as RegraDoResumo[], produto: (id) => produtos[id] ?? null });
const ordem = (extra: Partial<OrdemProducao> = {}): OrdemProducao =>
  ({
    id: "op-1", numero: 4, pedidoId: null, origem: "reposicao", produtoId: "pao", fichaId: null, quantidade: 60, dataEntrega: "2026-12-17", janelaDe: "06:00", janelaAte: "08:00", status: "ativa",
    etapas: [
      { numero: 1, ingredientes: [{ produtoId: "far", quantidade: 3000, unidade: "G" }, { produtoId: "ovo", quantidade: 2, unidade: "KG" }], inicio: "2026-12-17T09:00:00.000Z", fim: null, responsavelId: "ana" }
    ],
    ...extra
  }) as OrdemProducao;

describe("execução da ordem", () => {
  it("a ordem pronta: consumo convertido para a unidade do estoque, pendência sem conversão, entrada do produto com estoque", () => {
    const r = X.marcarEtapa(ctx([{ produtoId: "pao", papel: "final", modelo: "estoque" }]), ordem(), null, [], 1, "concluir", "bia");
    if ("erro" in r) throw new Error(r.erro);
    expect(r.ordem.etapas[0]).toMatchObject({ fim: "2026-12-17T10:00:00.000Z", responsavelId: "ana" });
    expect(r.ordem.estoqueLancado).toBe("2026-12-17T10:00:00.000Z");
    expect(r.lancamento?.movimentos).toEqual([
      { produtoId: "far", quantidade: -3, tipo: "consumo_producao" },
      { produtoId: "pao", quantidade: 60, tipo: "entrada_producao" }
    ]);
    expect(r.ordem.pendenciasEstoque).toEqual(["OVO: sem conversão de KG para UN"]);
  });

  it("a mesma ordem não lança duas vezes no Compras", () => {
    const doc = { produtos: [{ id: "far", saldo: 10 }], movimentos: [] };
    const mov = [{ produtoId: "far", quantidade: -3, tipo: "consumo_producao" }];
    const r1 = X.lancarNoCompras(doc, { id: "op-1", numero: 4 }, mov, "2026-12-17T10:00:00.000Z", (p) => p + "-1");
    expect([r1.entraram, (r1.doc["produtos"] as { saldo: number }[])[0]!.saldo]).toEqual([1, 7]);
    expect(X.lancarNoCompras(r1.doc, { id: "op-1", numero: 4 }, mov, "2026-12-17T10:00:00.000Z", (p) => p + "-2").entraram).toBe(0);
  });

  it("a reposição da base vai para a cascata; desfazer com a ordem lançada é recusado", () => {
    const r = X.marcarEtapa(ctx([{ produtoId: "pao", papel: "base", modelo: "estoque" }]), ordem(), null, [], 1, "concluir", null);
    if ("erro" in r) throw new Error(r.erro);
    expect([r.lancamento?.cascata, r.ordem.cascataPendente]).toEqual([true, true]);
    const d = X.marcarEtapa(ctx(), r.ordem, null, [], 1, "desfazer", null);
    expect("erro" in d && d.erro).toMatch(/lançada no estoque/);
  });
});
