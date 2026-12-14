import type { ReactNode } from "react";
import { MARCA_DO_EVENTO, duracao, moeda, numero, quando, situacaoDe, textoDiferenca } from "./regras.ts";
import type { DetalheComanda, ItemComanda } from "./tipos.ts";

// O corpo do popup de detalhe (o popup só de leitura de Vendas dos PDVs, window.CicluzVendasPdvPopup). De cima para baixo: valor e
// situação; quem e quando; a linha do tempo (abriu → itens → puxada no caixa → paga), a mesma régua da lista, agora na vertical; os
// itens (cancelados riscados, com motivo); a venda que nasceu da comanda (os dois valores e a diferença, como vêm da API); observação e
// cliente. Mesmo HTML da tela antiga (dist/comandas-creare/detalhe.js).

const Nota = ({ children }: { children: ReactNode }) => <p className="profiles-note">{children}</p>;

const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="vendas-pdv-detalhe-bloco">
    <h3>{titulo}</h3>
    {children}
  </section>
);

type Par = [ReactNode, ReactNode, string?];
const Linhas = ({ pares, rotulo }: { pares: Par[]; rotulo?: string }) => (
  <dl className="vendas-pdv-detalhe-linhas" aria-label={rotulo}>
    {pares.map(([t, v, classe], i) => (
      <div key={i} className={classe}>
        <dt>{t}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

function LinhaDoTempo({ c }: { c: DetalheComanda }) {
  if (!c.linhaDoTempo.length) return <Nota>O CREARE não informou os horários desta comanda.</Nota>;
  return (
    <>
      <ol className="comandas-tempo">
        {c.linhaDoTempo.map((e, i) => (
          <li key={i} className={"comandas-tempo-passo marca-" + (MARCA_DO_EVENTO[e.tipo] || "item")}>
            <time className="comandas-tempo-hora" dateTime={e.em}>
              {quando(e.em)}
            </time>
            <span className="comandas-tempo-texto">{e.texto}</span>
          </li>
        ))}
      </ol>
      {c.status === 2 && c.puxadaAproximada ? (
        <Nota>
          O CREARE não informou a hora em que o caixa puxou a comanda: o tempo no caixa conta do último lançamento.
        </Nota>
      ) : null}
    </>
  );
}

const produto = (i: ItemComanda) => numero(i.quantidade) + " × " + i.descricao;

function Itens({ c }: { c: DetalheComanda }) {
  if (!c.itens.length) return <Nota>A comanda está sem itens.</Nota>;
  const validos = c.itens.filter((i) => !i.cancelado);
  const cancelados = c.itens.filter((i) => i.cancelado);
  return (
    <>
      {validos.length ? (
        <Linhas
          pares={validos.map((i) => [
            produto(i) + (i.funcionario ? " · " + i.funcionario : ""),
            moeda(i.valorTotalCentavos),
          ])}
        />
      ) : null}
      {cancelados.length ? (
        <>
          <p className="comandas-subtitulo">
            {cancelados.length === 1 ? "1 item cancelado" : cancelados.length + " itens cancelados"}
          </p>
          {/* Só o produto fica riscado; o motivo continua legível. */}
          <Linhas
            rotulo="Itens cancelados"
            pares={cancelados.map((i) => [
              <span>
                <s>{produto(i)}</s>
                <span className="comandas-motivo">
                  {" — cancelado" + (i.motivoCancelamento ? ": " + i.motivoCancelamento : "")}
                </span>
              </span>,
              <s>{moeda(i.valorTotalCentavos)}</s>,
              "comandas-item-cancelado",
            ])}
          />
        </>
      ) : null}
    </>
  );
}

function Venda({ c }: { c: DetalheComanda }) {
  if (c.valorVendaCentavos === null)
    return (
      <Nota>
        {c.status === 5 ? "O CREARE não ligou esta comanda a uma venda." : "A comanda ainda não virou venda."}
      </Nota>
    );
  const dif = textoDiferenca(c.diferencaVendaCentavos);
  return (
    <>
      <Linhas
        pares={[
          ["Comanda", moeda(c.valorTotalCentavos)],
          ["Venda no caixa" + (c.vendaCreareId ? " nº " + c.vendaCreareId : ""), moeda(c.valorVendaCentavos)],
          ["Diferença", dif.valor, dif.destaque ? "forte comandas-diferenca" : "forte"],
        ]}
      />
      {dif.nota ? <Nota>{dif.nota}</Nota> : null}
    </>
  );
}

export function Detalhe({ c }: { c: DetalheComanda }) {
  const [rotulo, tom, explica] = situacaoDe(c.situacao);
  const resumo = [explica, "Ficou aberta " + duracao(c.segundosAberta), c.lancadoPor ? "Lançou: " + c.lancadoPor : ""]
    .filter(Boolean)
    .join(" · ");
  const extras: Par[] = [];
  if (c.nomeCliente) extras.push(["Cliente", c.nomeCliente]);
  if (c.valorDescontoCentavos) extras.push(["Desconto na comanda", "− " + moeda(c.valorDescontoCentavos)]);
  return (
    <>
      <div className="vendas-pdv-detalhe-topo">
        <div>
          <span className="vendas-pdv-numero-rotulo">Valor da comanda</span>
          <strong>{moeda(c.valorTotalCentavos)}</strong>
        </div>
        <span className={"compras-situacao tom-" + tom}>{rotulo}</span>
      </div>
      <p className="vendas-pdv-detalhe-quem">{resumo}</p>
      <Bloco titulo="Linha do tempo">
        <LinhaDoTempo c={c} />
      </Bloco>
      <Bloco titulo="Itens">
        <Itens c={c} />
      </Bloco>
      <Bloco titulo="Venda no caixa">
        <Venda c={c} />
      </Bloco>
      {extras.length ? (
        <Bloco titulo="Mais">
          <Linhas pares={extras} />
        </Bloco>
      ) : null}
      {c.observacao ? (
        <Bloco titulo="Observação">
          <Nota>{c.observacao}</Nota>
        </Bloco>
      ) : null}
    </>
  );
}

/** Título e subtítulo do popup. */
export const tituloDoDetalhe = (c: DetalheComanda) => ({
  titulo: "Comanda " + c.numero + (c.mesa ? " · mesa " + c.mesa : ""),
  subtitulo: "Aberta " + quando(c.abertaEm) + (c.fechadaEm ? " · fechada " + quando(c.fechadaEm) : ""),
});
