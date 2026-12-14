import { Bloco, Linhas, type Par } from "../vendas-pdv/Detalhe.tsx";
import { Nota } from "../vendas-pdv/VendasTela.tsx";
import {
  dataLonga,
  diaEHora,
  ehParcial,
  ficou,
  formaComParcelas,
  moeda,
  nomeLeitura,
  nomeTipoCartao,
  quemDaVenda,
  situacaoDaVenda,
} from "./regras.ts";
import type { Venda } from "./tipos.ts";

// O corpo do popup "Detalhes da venda" (o mesmo popup de consulta das Vendas dos PDVs, vendas-pdv/Popup.tsx). Em cima o essencial (valor,
// situação, maquininha); embaixo o cartão, os códigos da Stone e o dinheiro (taxa, líquido e quando cai, quando a Stone devolve). Nenhum
// dado de cartão além da bandeira e do tipo: o painel não guarda número. Mesmo HTML da tela antiga (dist/cartao-api/detalhe.js).

/** Só as linhas com valor (a tela antiga pulava as vazias). */
const comValor = (pares: [string, string | null | undefined, boolean?][]): Par[] =>
  pares.filter((p): p is [string, string, boolean?] => p[1] !== null && p[1] !== undefined && p[1] !== "");

export function Detalhe({ v }: { v: Venda }) {
  const [st, tom] = situacaoDaVenda(v);
  const parcial = ehParcial(v);
  const contestada = v.situacao === "contestada";
  return (
    <>
      <div className="vendas-pdv-detalhe-topo">
        <div>
          <span className="vendas-pdv-numero-rotulo">Valor</span>
          <strong>{moeda(v.valor)}</strong>
        </div>
        <span className={"compras-situacao tom-" + tom}>{st}</span>
      </div>
      <p className="vendas-pdv-detalhe-quem">{quemDaVenda(v)}</p>
      <Bloco titulo="Pagamento">
        <Linhas
          pares={comValor([
            ["Forma", formaComParcelas(v)],
            ["Bandeira", v.bandeira],
            ["Tipo do cartão", nomeTipoCartao(v.tipoCartao)],
            ["Leitura", nomeLeitura(v.leitura)],
          ])}
        />
      </Bloco>
      <Bloco titulo="Códigos da Stone">
        <Linhas
          pares={comValor([
            ["NSU", v.nsu],
            ["Autorização", v.autorizacao],
            ["Cobrança", v.id],
          ])}
        />
      </Bloco>
      {v.taxa !== null ? (
        <Bloco titulo="Dinheiro">
          <Linhas
            pares={comValor([
              ["Taxa Stone", moeda(v.taxa)],
              ["Líquido", moeda(v.liquido), true],
              ["Cai em", v.caiEm.map(dataLonga).join(", ")],
            ])}
          />
        </Bloco>
      ) : (
        <Bloco titulo="Dinheiro">
          <Nota texto="Taxa, líquido e data em que o dinheiro cai chegam pela API de Conciliação da Stone (D+1), ainda não liberada." />
        </Bloco>
      )}
      {parcial ? (
        <Bloco titulo="Cancelamento parcial">
          <Linhas
            pares={[
              ["Voltou ao cliente", moeda(v.valorCancelado)],
              ["Ficou", moeda(ficou(v)), true],
            ]}
          />
        </Bloco>
      ) : null}
      {v.situacao === "cancelada" || contestada ? (
        <Bloco titulo={contestada ? "Contestação" : "Cancelamento"}>
          <Linhas
            pares={[
              [
                contestada ? "Contestada em" : "Cancelada em",
                v.estornadoEm ? diaEHora(v.estornadoEm) : "Data não informada",
              ],
            ]}
          />
        </Bloco>
      ) : null}
      {v.situacao === "recusada" ? (
        <Bloco titulo="Recusa">
          <Nota texto={v.motivoRecusa || "A Stone não informou o motivo."} />
        </Bloco>
      ) : null}
    </>
  );
}
