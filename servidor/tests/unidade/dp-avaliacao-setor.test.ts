import { AvaliacaoSetor as A } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Avaliação do setor (DP bloco 14c): o que o envio precisa, a situação com que o item nasce e a confirmação.
const bem = (o: Partial<A.ItemBemEnvio> = {}): A.ItemBemEnvio => ({
  tipo: "bem",
  bemId: "bem-1",
  nome: "Chapa",
  estado: "funciona",
  motivo: null,
  detalhe: "",
  sugestao: "",
  ...o
});
const insumo = (o: Partial<A.ItemInsumoEnvio> = {}): A.ItemInsumoEnvio => ({ tipo: "insumo", produtoId: "p-cafe", quantidade: 2, detalhe: "", ...o });
const envio = (itens: A.ItemEnvio[]): A.AvaliacaoEnvio => ({ localId: "setor-copa", observacao: "", itens });

describe("envio da avaliação", () => {
  it("aceita os 4 estados, motivo só no parcial e no parado, item faltando sem cadastro e insumo", () => {
    expect(
      A.errosDaAvaliacao(
        envio([
          bem(),
          bem({ bemId: "bem-2", estado: "parcial", motivo: "falta_peca", detalhe: "Sem o botão" }),
          bem({ bemId: "bem-3", estado: "nao_funciona", motivo: "defeito_desgaste" }),
          bem({ bemId: null, nome: "Amolador", estado: "faltando" }),
          insumo()
        ])
      )
    ).toEqual([]);
  });

  it("recusa avaliação vazia, parcial sem motivo, motivo onde não cabe e bem repetido", () => {
    expect(A.errosDaAvaliacao(envio([]))).toContain("Avalie ao menos um bem ou aponte um insumo faltando.");
    expect(A.errosDaAvaliacao(envio([bem({ estado: "parcial" })]))).toEqual(["Escolha o motivo de Chapa."]);
    expect(A.errosDaAvaliacao(envio([bem({ motivo: "falta_peca" })]))).toEqual(["Chapa: motivo só vale para parcial ou não funciona."]);
    expect(A.errosDaAvaliacao(envio([bem(), bem()]))).toEqual(["Chapa aparece duas vezes."]);
  });

  it("item sem cadastro só como faltando e com nome; insumo com quantidade", () => {
    expect(A.errosDaAvaliacao(envio([bem({ bemId: null, estado: "nao_funciona", motivo: "falta_peca" })]))).toContain(
      "Item sem cadastro só pode ser marcado como faltando."
    );
    expect(A.errosDaAvaliacao(envio([bem({ bemId: null, nome: " ", estado: "faltando" })]))).toContain("Diga o nome do item que está faltando.");
    expect(A.errosDaAvaliacao(envio([insumo({ quantidade: 0 })]))).toEqual(["Informe a quantidade que falta (maior que zero)."]);
    expect(A.errosDaAvaliacao(envio([insumo(), insumo()]))).toEqual(["O mesmo insumo aparece duas vezes."]);
  });

  it("só o bem que funciona nasce ok; o resto espera o DP ou o gerente", () => {
    expect(A.situacaoInicial(bem())).toBe("ok");
    expect(A.situacaoInicial(bem({ estado: "faltando", bemId: null }))).toBe("pendente");
    expect(A.situacaoInicial(insumo())).toBe("pendente");
  });

  it("o esquema recusa estado fora dos 4", () => {
    expect(A.avaliacaoEnvioSchema.safeParse(envio([{ ...bem(), estado: "quebrado" as A.Estado }])).success).toBe(false);
  });
});

describe("confirmação", () => {
  const hoje = "2026-12-10";
  it("bem pede prazo válido, de hoje em diante", () => {
    expect(A.erroDaConfirmacao({ tipo: "bem", estado: "parcial" }, { prazo: null, solicitacaoRef: null }, hoje)).toBe("Escolha o prazo.");
    expect(A.erroDaConfirmacao({ tipo: "bem", estado: "parcial" }, { prazo: "2026-02-30", solicitacaoRef: null }, hoje)).toBe("Escolha o prazo.");
    expect(A.erroDaConfirmacao({ tipo: "bem", estado: "parcial" }, { prazo: "2026-12-09", solicitacaoRef: null }, hoje)).toBe(
      "O prazo não pode ser antes de hoje."
    );
    expect(A.erroDaConfirmacao({ tipo: "bem", estado: "faltando" }, { prazo: hoje, solicitacaoRef: null }, hoje)).toBeNull();
  });

  it("insumo só confirma com o pedido urgente já enviado", () => {
    expect(A.erroDaConfirmacao({ tipo: "insumo", estado: null }, { prazo: null, solicitacaoRef: " " }, hoje)).toBe(
      "Envie o pedido urgente em Compras antes de confirmar."
    );
    expect(A.erroDaConfirmacao({ tipo: "insumo", estado: null }, { prazo: null, solicitacaoRef: "rod-1" }, hoje)).toBeNull();
  });

  it("prazo vencido só enquanto não foi resolvido", () => {
    expect(A.situacaoDoPrazo("2026-12-09", false, hoje)).toBe("vencida");
    expect(A.situacaoDoPrazo("2026-12-10", false, hoje)).toBe("aberta");
    expect(A.situacaoDoPrazo("2026-12-09", true, hoje)).toBe("");
  });

  it("a manutenção leva estado, motivo, detalhe e sugestão", () => {
    expect(A.descricaoDaManutencao({ estado: "parcial", motivo: "falta_peca", detalhe: "Sem o botão", sugestao: "Trocar o botão" })).toBe(
      "Avaliação do setor: funciona parcialmente · Falta peça · Sem o botão · Sugestão: Trocar o botão"
    );
  });
});
