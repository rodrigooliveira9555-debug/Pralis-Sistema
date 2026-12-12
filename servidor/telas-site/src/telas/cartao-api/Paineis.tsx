import type { CSSProperties, ReactNode } from "react";
import { parteDe, rodapeDaBarra } from "../vendas-pdv/regras.ts";
import { Nota, NumeroGrande, Secao, Vazio } from "../vendas-pdv/VendasTela.tsx";
import {
  estaFiltrado,
  filtradas,
  moeda,
  nomeContestacao,
  numero,
  porBandeira,
  porForma,
  porMaquininha,
  quandoCurto,
  somaDosGrupos,
  ticketMedio,
  totais,
  vendasTexto,
  dataLonga,
} from "./regras.ts";
import type { Dados, Filtro, Grupo, Venda } from "./tipos.ts";

// VND - API Cartões — os painéis do resultado: Resumo (números grandes), as barras (por maquininha, por forma de pagamento e por bandeira),
// Contestações e Alertas, e a tabela simples do Compras. Mesmo desenho das Vendas dos PDVs (vendas-pdv.css) e as classes desta tela
// (cartao-api.css). Mesmo HTML da tela antiga (dist/cartao-api/paineis.js).

const Corpo = ({ children }: { children: ReactNode }) => <div className="compras-corpo">{children}</div>;

/** Coluna da tabela: rótulo, o valor da linha e a classe da célula (e do cabeçalho). */
export type Coluna<T> = [string, (x: T) => ReactNode, string?];
/** A tabela do Compras (U.tabela): vazia, só o aviso; com a moldura de rolagem que o site põe em toda tabela. */
export function Tabela<T>({ colunas, linhas, vazio }: { colunas: Coluna<T>[]; linhas: T[]; vazio: string }) {
  if (!linhas.length)
    return (
      <div className="compras-tabela-box">
        <Vazio titulo={vazio} />
      </div>
    );
  return (
    <div className="compras-tabela-box">
      {/* A moldura de rolagem é a que o site põe em toda tabela (people-header-pilot.js): já vem aqui, para o site não mover a tabela do React. */}
      <div className="shell-table-scroll" tabIndex={0} role="region" aria-label="Tabela; deslize para os lados">
        <table className="compras-tabela">
          <thead>
            <tr>
              {colunas.map(([rotulo, , cls]) => (
                <th key={rotulo} className={cls} scope="col">
                  {rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((x, i) => (
              <tr key={i}>
                {colunas.map(([rotulo, valor, cls]) => (
                  <td key={rotulo} className={cls}>
                    {valor(x)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Resumo do recorte. Taxas e líquido só aparecem quando a Stone devolve (hoje dependem da API de Conciliação). */
export function Resumo({ lista, filtro, dados }: { lista: Venda[]; filtro: Filtro; dados: Dados }) {
  const t = totais(lista);
  const financeiroOk = dados.financeiro === "ok";
  return (
    <Secao titulo={"Resumo" + (estaFiltrado(filtro) ? " (filtrado)" : "")}>
      <Corpo>
        <div className="vendas-pdv-numeros">
          <NumeroGrande rotulo="Total aprovado" valor={moeda(t.aprovado)} detalhe={vendasTexto(t.aprovadas)} />
          <NumeroGrande rotulo="Ticket médio" valor={moeda(ticketMedio(t))} />
          <NumeroGrande
            rotulo="Cancelamentos"
            valor={numero(t.canceladas)}
            detalhe={t.valorCancelado ? moeda(t.valorCancelado) + " fora do total" : ""}
            tom={t.canceladas ? "negativo" : ""}
          />
          <NumeroGrande
            rotulo="Recusadas"
            valor={numero(t.recusadas)}
            detalhe={t.recusadas ? moeda(t.valorRecusado) + " não cobrados" : ""}
          />
          <NumeroGrande
            rotulo="Contestações"
            valor={numero(t.contestadas)}
            detalhe={t.contestadas ? moeda(t.valorContestado) + " em disputa" : ""}
            tom={t.contestadas ? "negativo" : ""}
          />
          {financeiroOk && t.comTaxa ? (
            <>
              <NumeroGrande
                rotulo="Taxas Stone"
                valor={moeda(t.taxa)}
                detalhe={t.comTaxa < t.aprovadas ? "de " + vendasTexto(t.comTaxa) + " com taxa" : ""}
              />
              <NumeroGrande rotulo="Líquido" valor={moeda(t.liquido)} detalhe="o que cai na conta" />
            </>
          ) : null}
        </div>
      </Corpo>
      {!financeiroOk ? (
        <Corpo>
          <Nota texto="Taxas, líquido e data de recebimento chegam pela API de Conciliação da Stone, no dia seguinte (D+1). Ela ainda não foi liberada para esta conta; até lá, estes números ficam no Portal Stone." />
        </Corpo>
      ) : null}
    </Secao>
  );
}

/** Barras: nome (e a série pequena), valor, a parte do total e "N vendas". Tocar filtra (de novo, solta). */
function Barras({
  linhas,
  marcado,
  aoTocar,
  comSerie,
}: {
  linhas: Grupo[];
  marcado?: string;
  aoTocar: (id: string) => void;
  comSerie?: boolean;
}) {
  if (!linhas.length) return <Vazio titulo="Nenhuma venda aprovada neste filtro." />;
  const total = somaDosGrupos(linhas);
  return (
    <ul className="vendas-pdv-barras">
      {linhas.map((l) => {
        const parte = parteDe(l.total, total);
        const marcada = marcado === l.id;
        return (
          <li key={l.id}>
            <button
              className={"vendas-pdv-barra" + (marcada ? " marcada" : "")}
              type="button"
              aria-pressed={marcada}
              onClick={() => aoTocar(l.id)}
            >
              <span className="vendas-pdv-barra-topo">
                <span className="cartao-api-barra-nome">
                  <b>{l.nome}</b>
                  {comSerie && l.id ? <small className="cartao-api-barra-serie">{l.id}</small> : null}
                </span>
                <span className="vendas-pdv-barra-valor">{moeda(l.total)}</span>
              </span>
              <span className="vendas-pdv-trilho">
                <span className="vendas-pdv-cheio" style={{ "--parte": (parte / 100).toFixed(4) } as CSSProperties} />
              </span>
              <span className="vendas-pdv-barra-rodape">{rodapeDaBarra(l.quantidade, parte)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Por maquininha (só na aba Todas), por forma e por bandeira, sobre as vendas aprovadas do recorte. */
export function Analise({
  vendas,
  filtro: f,
  vez,
  aoAlternar,
  aoEscolherMaquininha,
}: {
  vendas: Venda[];
  filtro: Filtro;
  /** Muda a cada desenho: as barras nascem de novo e enchem outra vez (como na tela antiga). */
  vez: number;
  aoAlternar: (chave: "forma" | "bandeira", id: string) => void;
  aoEscolherMaquininha: (serie: string) => void;
}) {
  return (
    <div className={"vendas-pdv-lado cartao-api-analise" + (f.serie ? " sem-maquininha" : "")}>
      {!f.serie ? (
        <Secao titulo="Por maquininha">
          <Corpo>
            <Barras
              key={vez}
              linhas={porMaquininha(filtradas(vendas, f, ["serie"]))}
              aoTocar={aoEscolherMaquininha}
              comSerie
            />
          </Corpo>
        </Secao>
      ) : null}
      <Secao titulo="Por forma de pagamento">
        <Corpo>
          <Barras
            key={vez}
            linhas={porForma(filtradas(vendas, f, ["forma"]))}
            marcado={f.forma}
            aoTocar={(id) => aoAlternar("forma", id)}
          />
        </Corpo>
      </Secao>
      <Secao titulo="Por bandeira">
        <Corpo>
          <Barras
            key={vez}
            linhas={porBandeira(filtradas(vendas, f, ["bandeira"]))}
            marcado={f.bandeira}
            aoTocar={(id) => aoAlternar("bandeira", id)}
          />
        </Corpo>
      </Secao>
    </div>
  );
}

/** Contestações (chargeback): motivo, situação da disputa e prazo. Só aparece quando há; na aba de uma maquininha, só as das vendas dela. */
export function Contestacoes({ dados, serie }: { dados: Dados; serie: string }) {
  const serieDaVenda = new Map(dados.vendas.map((v) => [v.id, v.serie]));
  const lista = dados.contestacoes.filter((c) => !serie || serieDaVenda.get(c.vendaId) === serie);
  if (!lista.length) return null;
  return (
    <Secao titulo="Contestações (chargeback)" contador={lista.length}>
      <Tabela
        vazio="Nada para mostrar."
        linhas={lista}
        colunas={[
          ["Atualizada", (c) => quandoCurto(c.atualizadaEm), "caixa-num"],
          ["Valor", (c) => moeda(c.valor), "caixa-num"],
          ["Motivo", (c) => [c.codigoMotivo, c.motivo].filter(Boolean).join(" · ") || "—"],
          ["Situação", (c) => nomeContestacao(c.situacao)],
          ["Prazo para responder", (c) => (c.prazo ? dataLonga(c.prazo.slice(0, 10)) : "—"), "caixa-num"],
        ]}
      />
    </Secao>
  );
}

/** Alertas do período (cancelamento alto ou tardio, muitos cancelamentos, fora do horário, recusa, chargeback), do mais novo ao mais velho. */
export function Alertas({ dados }: { dados: Dados }) {
  const lista = dados.alertas;
  if (!lista.length) return null;
  return (
    <Secao titulo="Alertas" contador={lista.length}>
      <Corpo>
        <ul className="cartao-api-alertas">
          {lista
            .slice()
            .reverse()
            .map((a, i) => (
              <li key={i}>
                <span className="cartao-api-alerta-hora">{quandoCurto(a.criadoEm)}</span>
                <span>{a.mensagem}</span>
              </li>
            ))}
        </ul>
      </Corpo>
    </Secao>
  );
}
