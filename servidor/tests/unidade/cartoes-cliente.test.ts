import { afterEach, describe, expect, it, vi } from "vitest";
import { consultaCartoesSchema } from "@cicluz/shared";
import { env } from "../../api/src/env.ts";
import { buscarCartoes, cartoesConfigurados } from "../../api/src/cartoes/cartoes.cliente.ts";

// Cliente dos painéis Stone (vendas de cartão): sem banco, fetch falso. Confere token no cabeçalho, lista branca,
// centavos inteiros, nomes das maquininhas, situação de cada venda e como cada falha do painel vira erro claro.
const TOKEN = "painel-stone-teste-".padEnd(48, "k");
const consulta = consultaCartoesSchema.parse({ fonte: "tnp", desde: "2026-11-30", ate: "2026-11-30" });

afterEach(() => {
  vi.unstubAllGlobals();
  env.CARTOES_TNP_URL = "";
  env.CARTOES_TNP_TOKEN = "";
  env.CARTOES_TNP_EMPRESA_ID = "";
});

function configurar() {
  env.CARTOES_TNP_URL = "https://painel.exemplo.test";
  env.CARTOES_TNP_TOKEN = TOKEN;
  env.CARTOES_TNP_EMPRESA_ID = "33333333-3333-4333-8333-333333333333";
}
const resposta = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

const venda = (extra: Record<string, unknown>) => ({
  charge_id: "ch_1",
  status: "paid",
  valor_centavos: 100,
  bandeira: "MASTERCARD",
  modalidade: "debito",
  parcelas: 1,
  codigo_autorizacao: "561666",
  numero_serie: "PB09231T72694",
  pago_em: "2026-11-30T21:25:55.000Z",
  estornado_em: null,
  origem: "webhook",
  valor_cancelado_centavos: 0,
  nsu: "43462073219193",
  modo_leitura: "contactless_emv",
  tipo_cartao: "prepaid",
  motivo_recusa: null,
  ...extra,
});

describe("cartões - cliente do painel Stone", () => {
  it("Deve_RecusarSemConfiguracao_SemChamarOPainel", async () => {
    const falso = vi.fn();
    vi.stubGlobal("fetch", falso);
    expect(cartoesConfigurados("tnp")).toBe(false);
    await expect(buscarCartoes(consulta)).rejects.toMatchObject({ status: 503, code: "CARTOES_NAO_CONFIGURADO" });
    expect(falso).not.toHaveBeenCalled();
  });

  it("Deve_MandarOTokenNoCabecalho_FiltrarOsCampos_E_NomearAsMaquininhas", async () => {
    configurar();
    const falso = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () =>
      resposta(200, {
        ok: true,
        desde: "2026-11-30T03:00:00.000Z",
        ate: "2026-12-01T03:00:00.000Z",
        loja: "Padaria TNP",
        financeiro: "indisponivel",
        maquininhas: { PB09231T72694: "PDV 4" },
        vendas: [
          venda({ payload: "{segredo}" }),
          venda({ charge_id: "ch_2", status: "refunded", estornado_em: "2026-11-30T21:27:00.000Z" }),
          venda({ charge_id: "ch_3", status: "failed", motivo_recusa: "Saldo insuficiente", numero_serie: "XX1" }),
          venda({ charge_id: "ch_4", status: "chargedback", modalidade: "credito", parcelas: 3 }),
          venda({ charge_id: "<script>", pago_em: "nao-e-data" }),
        ],
        recebiveis: [{ charge_id: "ch_1", tipo: "credit", valor_centavos: 100, taxa_centavos: 2, taxa_antecipacao_centavos: 0, taxa_fraude_centavos: 0, data_pagamento: "2026-12-01T00:00:00Z" }],
        contestacoes: [{ contestacao_id: "chb_1", charge_id: "ch_4", valor_centavos: 100, motivo: "Não reconhece", codigo_motivo: "4837", situacao: "pending", prazo: "2026-12-10", atualizado_em: "2026-11-30T22:00:00Z" }],
        alertas: [{ tipo: "chargeback", mensagem: "Venda contestada", criado_em: "2026-11-30T22:00:00Z", charge_id: "ch_4" }],
        segredo: "sk_nao_pode_passar",
      }),
    );
    vi.stubGlobal("fetch", falso);
    const dados = await buscarCartoes(consulta);
    const [url, init] = falso.mock.calls[0]!;
    expect(String(url)).toBe("https://painel.exemplo.test/api/v1/dados?desde=2026-11-30&ate=2026-11-30");
    expect((init.headers as Record<string, string>)["authorization"]).toBe(`Bearer ${TOKEN}`);
    expect(String(url)).not.toContain(TOKEN);
    expect(JSON.stringify(dados)).not.toContain("sk_nao_pode_passar");
    expect(JSON.stringify(dados)).not.toContain("segredo");
    expect(dados.loja).toBe("Padaria TNP");
    expect(dados.maquininhas).toEqual([{ serie: "PB09231T72694", nome: "PDV 4" }]);
    expect(dados.vendas.map((v) => [v.id, v.situacao, v.maquininha])).toEqual([
      ["ch_1", "aprovada", "PDV 4"],
      ["ch_2", "cancelada", "PDV 4"],
      ["ch_3", "recusada", "XX1"],
      ["ch_4", "contestada", "PDV 4"],
    ]);
    expect(dados.vendas[0]).toMatchObject({ valor: 100, taxa: 2, liquido: 98, caiEm: ["2026-12-01"], nsu: "43462073219193", autorizacao: "561666" });
    expect(dados.vendas[1]!.taxa).toBeNull();
    expect(dados.vendas[2]!.motivoRecusa).toBe("Saldo insuficiente");
    expect(dados.contestacoes[0]).toMatchObject({ vendaId: "ch_4", codigoMotivo: "4837", prazo: "2026-12-10" });
    expect(dados.alertas).toHaveLength(1);
  });

  it("Deve_TransformarFalhasDoPainelEmErrosClaros", async () => {
    configurar();
    vi.stubGlobal("fetch", vi.fn(async () => resposta(401, { ok: false })));
    await expect(buscarCartoes(consulta)).rejects.toMatchObject({ status: 503, code: "CARTOES_TOKEN_RECUSADO" });
    vi.stubGlobal("fetch", vi.fn(async () => resposta(500, {})));
    await expect(buscarCartoes(consulta)).rejects.toMatchObject({ status: 503, code: "CARTOES_INDISPONIVEL" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw Object.assign(new Error("x"), { name: "TimeoutError" }); }));
    await expect(buscarCartoes(consulta)).rejects.toMatchObject({ code: "CARTOES_INDISPONIVEL", details: { motivo: "tempo esgotado" } });
    vi.stubGlobal("fetch", vi.fn(async () => resposta(200, { ok: false })));
    await expect(buscarCartoes(consulta)).rejects.toMatchObject({ code: "CARTOES_INDISPONIVEL" });
  });

  it("Deve_RecusarPeriodoMaiorQue31Dias_E_FonteDesconhecida", () => {
    expect(consultaCartoesSchema.safeParse({ fonte: "tnp", desde: "2026-10-01", ate: "2026-11-30" }).success).toBe(false);
    expect(consultaCartoesSchema.safeParse({ fonte: "outra", desde: "2026-11-30", ate: "2026-11-30" }).success).toBe(false);
  });
});
