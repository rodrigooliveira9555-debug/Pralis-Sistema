import type { CSSProperties, ReactNode } from "react";
import { Tabela } from "../cartao-api/Paineis.tsx";
import { Nota, Secao, Vazio } from "../vendas-pdv/VendasTela.tsx";
import {
  agrupar,
  dataCurta,
  estaFiltrado,
  hojeIso,
  moeda,
  comSinal,
  nomeCategoria,
  nomeOperacao,
  parteDaBarra,
  periodoCurto,
  plural,
  quando,
  rodapeDaBarra,
  somar,
  top,
} from "./regras.ts";
import type { Conta, Dados, Fatura, Filtro, Grupo, Investimento, Lancamento } from "./tipos.ts";

// Open Finance — os quadros de números. Mesmo HTML da tela antiga (dist/extrato-tnp/paineis.js), com as classes de Vendas dos PDVs
// (vendas-pdv.css) e as desta tela (extrato-tnp.css).
//   Resumo: na conta, saldo, entradas e saídas do período filtrado e o cheque especial; no cartão, fatura em aberto, limite disponível (com
//   a barra de uso), vencimento e mínimo, e as compras do período.
//   Análise: para onde foi o dinheiro (saídas por categoria) e por operação (Pix, boleto, TED…), em barras; tocar numa barra filtra por ela
//   (de novo, solta).
//   Faturas (só no cartão) e Aplicações (só nas contas).

const Corpo = ({ children }: { children: ReactNode }) => <div className="compras-corpo">{children}</div>;
const parte = (p: number) => ({ "--parte": p.toFixed(4) }) as CSSProperties;

function Numero({
  rotulo,
  valor,
  detalhe,
  tom,
  children,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  tom?: string;
  children?: ReactNode;
}) {
  return (
    <div className={"vendas-pdv-numero" + (tom ? " tom-" + tom : "")}>
      <span className="vendas-pdv-numero-rotulo">{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe ? <small>{detalhe}</small> : null}
      {children}
    </div>
  );
}

/** Barra de uso (limite do cartão, cheque especial): a cor nunca é a única pista, o texto diz o número. O leitor de tela fala em reais. */
function Uso({ usado, limite, rotulo }: { usado: number; limite: number; rotulo: string }) {
  const p = limite > 0 ? Math.max(0, Math.min(1, usado / limite)) : 0;
  return (
    <div
      className="extrato-tnp-uso"
      role="meter"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={limite}
      aria-valuenow={Math.max(0, usado)}
      aria-valuetext={moeda(Math.max(0, usado)) + " de " + moeda(limite) + " (" + Math.round(p * 100) + "%)"}
    >
      <span className="vendas-pdv-trilho">
        <span className={"vendas-pdv-cheio" + (p >= 0.8 ? " alto" : "")} style={parte(p)} />
      </span>
      <small>{Math.round(p * 100) + "% usado"}</small>
    </div>
  );
}

export function Resumo({
  dados: d,
  lista,
  conta,
  filtro,
  desde,
  ate,
}: {
  dados: Dados;
  lista: Lancamento[];
  conta: Conta | null;
  filtro: Filtro;
  desde: string;
  ate: string;
}) {
  const cartao = Boolean(conta && conta.tipo === "CREDIT");
  const t = somar(lista, cartao);
  const filtrando = estaFiltrado(filtro);
  const sufixo = filtrando ? " (filtrado)" : "";
  const det = (conta && conta.detalhes) || {};
  const quantos = (sinal: number, tambemPendente = false) =>
    lista.filter(
      (l) => (sinal < 0 ? l.valorCentavos < 0 : l.valorCentavos >= 0) && (tambemPendente || l.situacao !== "PENDING"),
    ).length;
  let numeros: ReactNode;
  if (cartao && conta) {
    const limite = det.limiteCentavos;
    const disponivel = det.disponivelCentavos;
    const abertas = lista.filter((l) => l.situacao === "PENDING" && l.valorCentavos < 0).length;
    numeros = (
      <>
        <Numero
          rotulo="Fatura em aberto"
          valor={moeda(conta.saldoCentavos)}
          detalhe={"Lida em " + quando(conta.saldoLidoEm)}
          tom="negativo"
        />
        <Numero
          rotulo="Limite disponível"
          valor={disponivel != null ? moeda(disponivel) : "—"}
          detalhe={limite != null ? "de " + moeda(limite) : ""}
        >
          {limite != null && limite > 0 && disponivel != null ? (
            <Uso usado={limite - disponivel} limite={limite} rotulo="Limite do cartão usado" />
          ) : null}
        </Numero>
        <Numero
          rotulo="Vencimento"
          valor={det.vencimento ? dataCurta(det.vencimento) : "—"}
          detalhe={det.pagamentoMinimoCentavos != null ? "Mínimo " + moeda(det.pagamentoMinimoCentavos) : ""}
        />
        <Numero
          rotulo={"Compras" + sufixo}
          valor={"−" + moeda(Math.abs(t.saidas))}
          detalhe={
            plural(quantos(-1, true), "compra", "compras") + (abertas ? " · " + abertas + " na fatura aberta" : "")
          }
          tom="negativo"
        />
      </>
    );
  } else {
    const saldo = conta ? conta.saldoCentavos : d.saldoTotalCentavos;
    const lido = conta ? conta.saldoLidoEm : d.contas[0] && d.contas[0].saldoLidoEm;
    const fora = t.pendentes ? " · " + plural(t.pendentes, "pendente fora do total", "pendentes fora do total") : "";
    const especial = (conta ? [conta] : d.contas)
      .map((c) => c.detalhes || {})
      .find((x) => (x.chequeEspecialLimiteCentavos ?? 0) > 0);
    const usado = (especial && especial.chequeEspecialUsadoCentavos) || 0;
    const limiteEspecial = (especial && especial.chequeEspecialLimiteCentavos) || 0;
    numeros = (
      <>
        {/* O saldo é o de agora (o banco não informa o saldo de um dia passado). */}
        <Numero
          rotulo="Saldo atual"
          valor={moeda(saldo)}
          detalhe={(conta ? "" : "Corrente e poupança · ") + "lido em " + quando(lido)}
          tom={(saldo ?? 0) < 0 ? "negativo" : ""}
        />
        <Numero
          rotulo={"Entradas" + sufixo}
          valor={"+" + moeda(t.entradas)}
          detalhe={plural(quantos(1), "lançamento", "lançamentos") + fora}
          tom="positivo"
        />
        <Numero
          rotulo={"Saídas" + sufixo}
          valor={"−" + moeda(Math.abs(t.saidas))}
          detalhe={plural(quantos(-1), "lançamento", "lançamentos")}
          tom="negativo"
        />
        <Numero
          rotulo={"Resultado" + sufixo}
          valor={comSinal(t.liquido)}
          detalhe="Entradas menos saídas"
          tom={t.liquido < 0 ? "negativo" : "positivo"}
        />
        {especial ? (
          <Numero
            rotulo="Cheque especial"
            valor={moeda(limiteEspecial - usado)}
            detalhe={"disponível de " + moeda(limiteEspecial)}
            tom={usado > 0 ? "negativo" : ""}
          >
            <Uso usado={usado} limite={limiteEspecial} rotulo="Cheque especial usado" />
          </Numero>
        ) : null}
      </>
    );
  }
  return (
    <Secao titulo={"Resumo de " + periodoCurto(desde, ate)}>
      <Corpo>
        <div className="vendas-pdv-numeros extrato-tnp-numeros">{numeros}</div>
        {filtrando ? <Nota texto="Os números seguem os filtros. Limpe os filtros para ver o período inteiro." /> : null}
      </Corpo>
    </Secao>
  );
}

/** Barras que filtram. Sem id ("Outras", "Sem categoria") não filtra: fica desligada. */
function Barras({
  linhas,
  total,
  marcado,
  aoTocar,
  vazio,
  chave,
}: {
  linhas: Grupo[];
  total: number;
  marcado: string | null;
  aoTocar: (id: string) => void;
  vazio: string;
  chave: string;
}) {
  if (!linhas.length) return <Vazio titulo={vazio} />;
  return (
    <ul className="vendas-pdv-barras">
      {linhas.map((l) => {
        const p = parteDaBarra(l.total, total);
        const id = l.id;
        return (
          <li key={String(id) + ":" + l.nome}>
            <button
              className={"vendas-pdv-barra" + (marcado === id ? " marcada" : "")}
              type="button"
              disabled={!id}
              data-chave={chave}
              data-id={id || ""}
              aria-pressed={marcado === id}
              onClick={id ? () => aoTocar(id) : undefined}
            >
              <span className="vendas-pdv-barra-topo">
                <b>{l.nome}</b>
                <span className="vendas-pdv-barra-valor">{moeda(l.total)}</span>
              </span>
              <span className="vendas-pdv-trilho">
                <span className="vendas-pdv-cheio" style={parte(p / 100)} />
              </span>
              <span className="vendas-pdv-barra-rodape">{rodapeDaBarra(l.quantidade, p)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** aoFiltrar(chave, id) é chamado depois de mudar o filtro (a tela se refaz; a barra continua com o foco). */
export function Analise({
  lista,
  filtro: f,
  cartao,
  aoFiltrar,
}: {
  lista: Lancamento[];
  filtro: Filtro;
  cartao: boolean;
  aoFiltrar: (chave: "categoria" | "operacao", id: string) => void;
}) {
  const saidas = agrupar(lista, "categoria", -1, cartao);
  const entradas = agrupar(lista, "operacao", 1, cartao);
  const operacoes = agrupar(lista, "operacao", -1, cartao);
  const alternar = (chave: "categoria" | "operacao") => (id: string) => {
    f[chave] = f[chave] === id ? "" : id;
    aoFiltrar(chave, id);
  };
  const soma = (g: { total: number }[]) => g.reduce((s, x) => s + x.total, 0);
  const coluna = (
    titulo: string,
    grupos: typeof saidas,
    chave: "categoria" | "operacao",
    nome: (id: string) => string,
    vazio: string,
  ) => (
    <Secao titulo={titulo}>
      <Corpo>
        <Barras
          linhas={top(grupos, nome)}
          total={soma(grupos)}
          marcado={f[chave] || null}
          aoTocar={alternar(chave)}
          vazio={vazio}
          chave={chave}
        />
      </Corpo>
    </Secao>
  );
  return (
    <div className="vendas-pdv-lado extrato-tnp-analise">
      {coluna("Saídas por categoria", saidas, "categoria", nomeCategoria, "Nenhuma saída no filtro.")}
      {coluna("Saídas por operação", operacoes, "operacao", nomeOperacao, "Nenhuma saída no filtro.")}
      {entradas.length ? coluna("Entradas por operação", entradas, "operacao", nomeOperacao, "") : null}
    </div>
  );
}

export function Faturas({ dados: d }: { dados: Dados }) {
  const hoje = hojeIso();
  const aberta = d.faturas
    .filter((f) => f.vencimento && f.vencimento >= hoje)
    .sort((a, b) => ((a.vencimento ?? "") < (b.vencimento ?? "") ? -1 : 1))[0];
  return (
    <Secao titulo="Faturas" contador={d.faturas.length}>
      <Tabela<Fatura>
        colunas={[
          [
            "Vencimento",
            (f) => (
              <span>
                {dataCurta(f.vencimento)}
                {f === aberta ? (
                  <>
                    {" "}
                    <span className="compras-situacao tom-atencao">Próxima</span>
                  </>
                ) : null}
              </span>
            ),
          ],
          ["Fechamento", (f) => dataCurta(f.fechamento)],
          ["Total", (f) => moeda(f.totalCentavos), "caixa-num"],
          ["Mínimo", (f) => (f.minimoCentavos != null ? moeda(f.minimoCentavos) : "—"), "caixa-num"],
          ["Juros e encargos", (f) => (f.encargosCentavos ? moeda(f.encargosCentavos) : "—"), "caixa-num"],
          ["Pago", (f) => (f.pagoCentavos ? moeda(f.pagoCentavos) : "—"), "caixa-num"],
        ]}
        linhas={d.faturas}
        vazio="A Pluggy ainda não trouxe as faturas deste cartão."
      />
    </Secao>
  );
}

export function Aplicacoes({ dados: d }: { dados: Dados }) {
  if (!d.investimentos.length) return null;
  return (
    <Secao titulo="Aplicações" contador={d.investimentos.length}>
      <Tabela<Investimento>
        colunas={[
          ["Aplicação", (i) => i.nome],
          ["Saldo", (i) => moeda(i.saldoCentavos), "caixa-num"],
          [
            "Rendimento em 12 meses",
            (i) => (i.rentabilidade12m != null ? i.rentabilidade12m.toFixed(2).replace(".", ",") + "%" : "—"),
            "caixa-num",
          ],
          ["Lido em", (i) => quando(i.lidoEm)],
        ]}
        linhas={d.investimentos}
        vazio="Nada para mostrar."
      />
    </Secao>
  );
}
