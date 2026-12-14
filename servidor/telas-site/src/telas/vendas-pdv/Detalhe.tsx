import type { ReactNode } from "react";
import { moeda, nomePagamento, numero, rotuloStatus } from "./regras.ts";
import type { Venda } from "./tipos.ts";

// O corpo do popup "Detalhes da venda": o essencial em cima (valor, situação, PDV e operador) e embaixo os itens, o pagamento e os valores
// (como vêm da API, só formatados); cancelada, o motivo. Mesmo HTML da tela antiga (dist/vendas-pdv/tela.js, detalhe).

const Nota = ({ children }: { children: ReactNode }) => <p className="profiles-note">{children}</p>;
export const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="vendas-pdv-detalhe-bloco">
    <h3>{titulo}</h3>
    {children}
  </section>
);
export type Par = [string, string, boolean?];
export const Linhas = ({ pares }: { pares: Par[] }) => (
  <dl className="vendas-pdv-detalhe-linhas">
    {pares.map(([t, v, forte], i) => (
      <div key={i} className={forte ? "forte" : undefined}>
        <dt>{t}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

export function Detalhe({ x, rotuloDoPdv }: { x: Venda; rotuloDoPdv: string | undefined }) {
  const [st, tom] = rotuloStatus(x.status);
  const valores: Par[] = [["Subtotal", moeda(x.valorOriginal)]];
  if (Number(x.valorDesconto)) valores.push(["Desconto", "− " + moeda(x.valorDesconto)]);
  if (Number(x.valorAcrescimo)) valores.push(["Acréscimo", moeda(x.valorAcrescimo)]);
  valores.push(["Total", moeda(x.valorLiquido), true]);
  return (
    <>
      <div className="vendas-pdv-detalhe-topo">
        <div>
          <span className="vendas-pdv-numero-rotulo">Total</span>
          <strong>{moeda(x.valorLiquido)}</strong>
        </div>
        <span className={"compras-situacao tom-" + tom}>{st}</span>
      </div>
      <p className="vendas-pdv-detalhe-quem">
        {[rotuloDoPdv || x.pdvNome || "PDV não informado", x.colaboradorNome].filter(Boolean).join(" · ")}
      </p>
      <Bloco titulo="Itens">
        {x.itensVenda.length ? (
          <Linhas
            pares={x.itensVenda.map((i): Par => [
              numero(i.quantidade) + " × " + i.descricaoProduto,
              moeda(i.valorTotal),
            ])}
          />
        ) : (
          <Nota>A venda veio sem itens.</Nota>
        )}
      </Bloco>
      <Bloco titulo="Pagamento">
        {x.pagamentos.length ? (
          <Linhas pares={x.pagamentos.map((p): Par => [nomePagamento(p), moeda(p.totalPago)])} />
        ) : (
          <Nota>Sem pagamento informado.</Nota>
        )}
      </Bloco>
      <Bloco titulo="Valores">
        <Linhas pares={valores} />
      </Bloco>
      {x.status === "cancelado" ? (
        <Bloco titulo="Cancelamento">
          <Nota>
            {[x.cancelamentoMotivo, x.cancelamentoJustificativa].filter(Boolean).join(" · ") || "Sem motivo informado."}
          </Nota>
        </Bloco>
      ) : null}
    </>
  );
}
