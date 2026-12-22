import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { abrirPopup } from "../vendas-pdv/Popup.tsx";
import { Nota } from "../vendas-pdv/VendasTela.tsx";
import { comSinal, dataCurta, diaLongo, hora, nomeCategoria, nomeConta, nomeForma, nomeOperacao } from "./regras.ts";
import type { Conta, Lancamento } from "./tipos.ts";

// Open Finance — Detalhes do lançamento: o popup só de leitura das Vendas dos PDVs (vendas-pdv/Popup.tsx), com tudo o que a Pluggy trouxe:
// valor e situação, quem pagou ou recebeu (com CPF mascarado ou CNPJ), a operação e a forma, a categoria, o estabelecimento e, no cartão,
// final, parcela, data da compra e fatura. Só mostra o que veio: campo sem valor não aparece (nada de "—" em fila). Mesmo HTML da tela
// antiga (dist/extrato-tnp/detalhe.js).

type Linha = [string, string | number | null | undefined];

function Bloco({ titulo, linhas }: { titulo: string; linhas: Linha[] }) {
  const cheias = linhas.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (!cheias.length) return null;
  return (
    <section className="vendas-pdv-detalhe-bloco">
      <h3>{titulo}</h3>
      <dl className="vendas-pdv-detalhe-linhas">
        {cheias.map(([rotulo, valor], i) => (
          <div key={i}>
            <dt>{rotulo}</dt>
            <dd className="extrato-tnp-detalhe-valor">{String(valor)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const Situacao = ({ texto, tom }: { texto: string; tom: string }) => (
  <span className={"compras-situacao tom-" + tom}>{texto}</span>
);

function Corpo({ l, conta }: { l: Lancamento; conta: Conta | undefined }) {
  const d = l.detalhes || {};
  const cartao = d.cartao || {};
  const loja = d.estabelecimento || {};
  const saida = l.valorCentavos < 0;
  return (
    <>
      <div className="vendas-pdv-detalhe-topo">
        <div>
          <span className="vendas-pdv-numero-rotulo">{saida ? "Saída" : "Entrada"}</span>
          <strong className={saida ? "extrato-tnp-saida" : "extrato-tnp-entrada"}>{comSinal(l.valorCentavos)}</strong>
        </div>
        {l.situacao === "PENDING" ? (
          <Situacao texto="Pendente" tom="atencao" />
        ) : (
          <Situacao texto="Lançado" tom="positivo" />
        )}
      </div>
      {l.situacao === "PENDING" ? (
        <Nota
          texto={
            conta && conta.tipo === "CREDIT"
              ? "Compra da fatura que ainda está aberta: entra nas compras do cartão."
              : "Pendente: o banco ainda não confirmou, por isso fica fora dos totais da conta."
          }
        />
      ) : null}
      <Bloco
        titulo={saida ? "Quem recebeu" : "Quem pagou"}
        linhas={[
          ["Nome", l.contraparte],
          [d.documento ? d.documento.tipo : "Documento", d.documento && d.documento.numero],
        ]}
      />
      <Bloco
        titulo="Operação"
        linhas={[
          ["Tipo", nomeOperacao(l.operacao)],
          ["Forma", nomeForma(d.forma)],
          ["Detalhe do banco", d.operacaoDetalhe],
          ["Motivo", d.motivo],
          ["Categoria", l.categoria ? nomeCategoria(l.categoria) : ""],
          ["Descrição no banco", d.descricaoBanco && d.descricaoBanco !== l.descricao ? d.descricaoBanco : ""],
        ]}
      />
      <Bloco
        titulo="Estabelecimento"
        linhas={[
          ["Empresa", loja.nome],
          ["CNPJ", loja.cnpj],
          ["Ramo", loja.ramo ? nomeCategoria(loja.ramo) : ""],
          ["CNAE", loja.cnae],
        ]}
      />
      <Bloco
        titulo="Cartão"
        linhas={[
          ["Final", cartao.final],
          ["Parcela", cartao.parcelas ? cartao.parcela + " de " + cartao.parcelas : ""],
          ["Data da compra", cartao.dataCompra ? dataCurta(cartao.dataCompra) : ""],
          ["Pagamento", cartao.tipoPagamento],
          ["Tarifa", cartao.tarifa],
          ["Código do ramo (MCC)", cartao.mcc],
        ]}
      />
    </>
  );
}

/** Abre o popup do lançamento, na cor da tela. */
export function detalhar(
  l: Lancamento,
  { conta, cor, corTexto }: { conta: Conta | undefined; cor: string; corTexto: string },
) {
  abrirPopup({
    titulo: l.descricao || "Lançamento",
    subtitulo: diaLongo(l.dia) + (hora(l.data) ? " às " + hora(l.data) : "") + (conta ? " · " + nomeConta(conta) : ""),
    cor,
    corTexto,
    montar(corpo) {
      flushSync(() => createRoot(corpo).render(<Corpo l={l} conta={conta} />));
    },
  });
}
