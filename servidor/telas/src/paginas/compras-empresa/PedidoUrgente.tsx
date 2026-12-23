import { ContagemEstoque as CE, Cotacao as C } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { Campo, lerNumero } from "../../componentes/Campos";
import { CampoArea, CampoLista, Pilulas } from "../patrimonio/campos";
import { Secao, Select } from "../produto/Partes";

// Pedido Urgente (dentro da MER - Cotação por Fornecedor): fora da agenda, para um fornecedor só. A quantidade é digitada na referência de
// compra escolhida e vira unidade de estoque ao enviar. Também abre preenchido pela Avaliação do Setor (DP).
export type ItemUrgente = { produtoId: string; quantidade: string; compraEm: string };
export type RascunhoUrgente = { fornecedorId: string; itens: ItemUrgente[]; observacao: string; margemPct: number };
export const itemVazio = (): ItemUrgente => ({ produtoId: "", quantidade: "", compraEm: "" });
export const urgenteVazio = (itens?: ItemUrgente[], observacao = ""): RascunhoUrgente => ({
  fornecedorId: "",
  itens: itens?.length ? itens : [itemVazio()],
  observacao,
  margemPct: 10,
});
const numero = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 }));
export const comVirgula = (v: number) => String(v).replace(".", ",");

/** A forma escolhida; vazia, a que o pedido já traz. */
const formaDe = (p: C.ProdutoUrgente, i: ItemUrgente) =>
  p.formas.find((f) => f.unidade === (i.compraEm || p.formaPadrao));
/** O que vai ao servidor: a quantidade em unidade de estoque. */
export function corpoDoUrgente(r: RascunhoUrgente, produtos: readonly C.ProdutoUrgente[]) {
  return {
    fornecedorId: r.fornecedorId,
    observacao: r.observacao,
    margemPct: r.margemPct,
    itens: r.itens
      .filter((i) => i.produtoId)
      .map((i) => {
        const p = produtos.find((x) => x.id === i.produtoId);
        const f = p && formaDe(p, i);
        const q = lerNumero(i.quantidade);
        return {
          produtoId: i.produtoId,
          quantidade: q == null ? null : +(q * (f?.fator ?? 1)).toFixed(3),
          compraEm: f?.unidade ?? "",
        };
      }),
  };
}

type Restrito = { produtoId: string; componentes: { nome: string; motivo: string }[] };
export function FormUrgente(p: { d: C.CotacaoResposta; r: RascunhoUrgente; mudar: (r: RascunhoUrgente) => void }) {
  const { d, r } = p;
  const [restritos, setRestritos] = useState<Map<string, Restrito["componentes"]>>(new Map());
  const [nota, setNota] = useState("");
  useEffect(() => {
    // DP bloco 13.6: o aviso do componente restrito no PGR. Sem permissão, não avisa.
    chamarApi<{ produtos: Restrito[] }>("/produtos/alertas-restritos").then(
      (x) => setRestritos(new Map(x.produtos.map((y) => [y.produtoId, y.componentes]))),
      () => undefined,
    );
  }, []);
  const itens = (novos: ItemUrgente[]) => p.mudar({ ...r, itens: novos.length ? novos : [itemVazio()] });
  const mudaItem = (n: number, x: Partial<ItemUrgente>) => itens(r.itens.map((i, k) => (k === n ? { ...i, ...x } : i)));
  const sugerir = () => {
    const noMinimo = d.compraveis.filter(
      (x) => CE.situacaoEstoque(x.saldo, x.estoqueMin, x.estoqueMax) === "no_minimo" && Number(x.estoqueMax) > x.saldo,
    );
    if (!noMinimo.length) return setNota("Nenhum produto no mínimo.");
    setNota("");
    const ids = new Set(noMinimo.map((x) => x.id));
    // A sugestão vem na unidade de estoque (estoque máximo − saldo).
    itens([
      ...r.itens.filter((i) => i.produtoId && !ids.has(i.produtoId)),
      ...noMinimo.map((x) => ({
        produtoId: x.id,
        quantidade: comVirgula(+(Number(x.estoqueMax) - x.saldo).toFixed(3)),
        compraEm: x.unidade,
      })),
    ]);
  };
  const comAviso = [...new Set(r.itens.map((i) => i.produtoId))].filter((id) => restritos.get(id)?.length);
  return (
    <>
      <Secao titulo="Pedido urgente" sub="Fora da agenda, para um fornecedor só.">
        <CampoLista
          rotulo="Fornecedor *"
          valor={r.fornecedorId}
          vazio="Selecione o fornecedor"
          opcoes={d.fornecedores.map((f) => [f.id, f.nome + (f.motivo ? " — " + f.motivo : "")] as const)}
          aoMudar={(fornecedorId) => p.mudar({ ...r, fornecedorId })}
        />
      </Secao>
      <Secao titulo="Itens">
        {r.itens.map((i, n) => {
          const x = d.compraveis.find((y) => y.id === i.produtoId);
          const f = x && formaDe(x, i);
          const q = lerNumero(i.quantidade);
          return (
            <div key={n} className="compras-item-urgente" role="group" aria-label={"Item " + (n + 1)}>
              <CampoLista
                rotulo="Produto"
                valor={i.produtoId}
                vazio="Selecione"
                opcoes={d.compraveis.map((y) => [y.id, y.descricao] as const)}
                dica={
                  x
                    ? `Saldo ${numero(x.saldo)} · mín ${x.estoqueMin ?? "—"} · máx ${x.estoqueMax ?? "—"}` +
                      (f && f.fator !== 1 && q != null && q > 0
                        ? ` · = ${numero(q * f.fator)} ${x.unidade} no estoque`
                        : "")
                    : undefined
                }
                aoMudar={(produtoId) => mudaItem(n, { produtoId, compraEm: "" })}
              />
              <Campo rotulo="Quantidade">
                {(a) => (
                  <input
                    {...a}
                    inputMode="decimal"
                    placeholder="Qtd."
                    value={i.quantidade}
                    onChange={(e) => mudaItem(n, { quantidade: e.target.value })}
                  />
                )}
              </Campo>
              {x && x.formas.length > 1 ? (
                <Campo rotulo="Comprar em">
                  {(a) => (
                    <Select
                      id={a.id}
                      valor={f?.unidade ?? ""}
                      opcoes={x.formas.map((y) => y.unidade)}
                      aoMudar={(compraEm) => mudaItem(n, { compraEm })}
                    />
                  )}
                </Campo>
              ) : null}
              <button
                type="button"
                className="botao botao-perigo"
                aria-label={"Remover o item " + (n + 1)}
                onClick={() => itens(r.itens.filter((_, k) => k !== n))}
              >
                Remover
              </button>
            </div>
          );
        })}
        <div className="item-acoes">
          <button type="button" className="botao" onClick={() => itens([...r.itens, itemVazio()])}>
            Adicionar item
          </button>
          <button type="button" className="botao" onClick={sugerir}>
            Preencher com o que está no mínimo
          </button>
        </div>
        {nota ? (
          <p className="texto-suave" role="status">
            {nota}
          </p>
        ) : null}
        {comAviso.length ? (
          <div className="aviso aviso-alerta pedido-restrito" role="status">
            {comAviso.map((id) => (
              <p key={id}>
                {`${d.compraveis.find((x) => x.id === id)?.descricao ?? "Produto"} contém componente restrito no PGR: ${restritos
                  .get(id)!
                  .map((c) => `${c.nome} (${c.motivo})`)
                  .join("; ")}.`}
              </p>
            ))}
            <p className="texto-suave">O pedido não é bloqueado. Confira a FDS e o EPI antes de comprar.</p>
          </div>
        ) : null}
      </Secao>
      <Secao titulo="Condições">
        <CampoArea
          rotulo="Observação"
          valor={r.observacao}
          aoMudar={(observacao) => p.mudar({ ...r, observacao: observacao.slice(0, 500) })}
        />
        <Pilulas
          rotulo="Variação aceita na quantidade"
          valor={String(r.margemPct)}
          opcoes={C.MARGENS.map((m) => [String(m), m + "%"] as const)}
          aoMudar={(m) => p.mudar({ ...r, margemPct: Number(m) })}
        />
      </Secao>
    </>
  );
}
