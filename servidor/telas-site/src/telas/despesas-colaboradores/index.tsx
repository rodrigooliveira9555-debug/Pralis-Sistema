import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { RolagemDaTabela } from "../../componentes/Campos.tsx";
import { BarraDoMes, BotaoTitulo, CampoEscolha, SecaoSolta, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { andarMes, rotuloMes } from "../ponto/regras.ts";
import { lancamentos, lerDespesas, pessoas, pode, podeDp, SEM_DP, type Despesa, type Resposta } from "./dados.ts";

// DES - Despesas Colaboradores (Lançamentos Colaboradores; P-98 item 5, decisão do Marco em 15/12/2026 sobre a fala do Rodrigo; em React
// desde 23/12/2026, antes dist/dp/despesas-colaboradores.js). O cartão abre as despesas DA PESSOA: escolhe o colaborador e o mês e vê as
// despesas lançadas com o credor Colaborador. Não há lançamento novo aqui: "Nova despesa" abre a DES - Despesas de sempre (/novo/lancamentos,
// por window.CicluzLancamentos) com o colaborador já escolhido, e tocar numa linha abre o lançamento. Hora extra, vale e adiantamento entram
// como despesa com o valor digitado (nenhuma conta nova). Publica window.CicluzDespesasColaboradores.

const TITULO = "DES - Despesas Colaboradores";
const GRUPO = "Lançamentos Colaboradores";
/** vez: muda a cada abertura e quando uma despesa é salva, para ler de novo. */
type Estado = { pessoaId: string; mes: string; vez: number };

const reais = (decimal: string) => Number(decimal || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function montarDespesasColaboradores() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const loja = criarLoja<Estado>({ pessoaId: "", mes: hoje().slice(0, 7), vez: 0 });
  const reler = () => loja.mudar({ vez: loja.ler().vez + 1 });
  let tela: { view: HTMLElement; ativar(): void } | null = null;
  function abrir(o?: { colaboradorId?: string }) {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      const t = U.criarTela({
        id: "despesas-colaboradores",
        titulo: TITULO,
        caminho: "Saídas · Despesas / " + GRUPO + " / " + TITULO,
        icone: "cadastro",
        voltar: () => pecas!.menuBack(2, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      flushSync(() => createRoot(t.body).render(<Tela loja={loja} />));
      tela = t;
      // Salvou uma despesa (nova ou editada) com a tela à vista: relê a lista.
      window.addEventListener("cicluz-lancamento-salvo", (e) => {
        const cat = (e as CustomEvent<{ cat?: string } | null>).detail?.cat;
        if (cat === "despesas" && t.view.classList.contains("show")) reler();
      });
    }
    tela.ativar();
    flushSync(() =>
      loja.mudar({ vez: loja.ler().vez + 1, ...(o?.colaboradorId ? { pessoaId: o.colaboradorId } : {}) }),
    );
  }
  site().CicluzDespesasColaboradores = { abrir };
}

/** O cadastro de pessoas vem do servidor: quando chega (ou muda), a lista de nomes acompanha. */
function usePessoas(vez: number) {
  const [, chegou] = useState(0);
  useEffect(() => {
    let vale = true;
    site()
      .CicluzPeople?.sincronizar()
      .then(() => vale && chegou((n) => n + 1))
      .catch(() => {});
    return () => {
      vale = false;
    };
  }, [vez]);
  return pessoas();
}

type Lido = { de: string; vez: number; resposta?: Resposta; erro?: string };
/** As despesas da pessoa no mês; a resposta que chega depois de trocar de pessoa ou de mês é descartada. O erro de uma leitura anterior
 * some ao tentar de novo (volta o "Carregando…"); a lista já lida continua à vista enquanto a nova chega. */
function useDespesas({ pessoaId, mes, vez }: Estado, liberado: boolean): Lido | null {
  const [lido, setLido] = useState<Lido | null>(null);
  const de = pessoaId + " " + mes;
  useEffect(() => {
    if (!pessoaId || !liberado) return;
    let vale = true;
    void lerDespesas(pessoaId, mes).then((r) => vale && setLido({ de, vez, ...r }));
    return () => {
      vale = false;
    };
  }, [pessoaId, mes, vez, liberado, de]);
  return lido?.de === de && (lido.resposta || lido.vez === vez) ? lido : null;
}

function Tela({ loja }: { loja: Loja<Estado> }) {
  const e = useLoja(loja);
  const liberado = podeDp();
  const gente = usePessoas(e.vez);
  const lido = useDespesas(e, liberado);
  if (!liberado) return <Vazio titulo={SEM_DP} texto="Peça ao DP a permissão Ver colaboradores." />;
  const opcoes = gente.map((p): [string, string] => [p.id, p.nome + p.extra]);
  if (e.pessoaId && !gente.some((p) => p.id === e.pessoaId)) opcoes.push([e.pessoaId, "Colaborador fora da lista"]);
  const total = lido?.resposta?.total ?? 0;
  const nova = () => {
    const p = gente.find((x) => x.id === e.pessoaId);
    if (p) lancamentos()?.abrir("despesas", { credor: { tipo: "colaborador", id: p.id, nome: p.nome } });
  };
  return (
    <>
      <div className="folha-barra despesas-colab-barra">
        <CampoEscolha
          rotulo="Colaborador"
          classe="despesas-colab-pessoa"
          valor={e.pessoaId}
          opcoes={opcoes}
          vazio="Escolha o colaborador"
          aoMudar={(pessoaId) => loja.mudar({ pessoaId })}
        />
        <BarraDoMes texto={rotuloMes(e.mes)} andar={(n) => loja.mudar({ mes: andarMes(e.mes, n) })} />
      </div>
      <p className="profiles-note">
        Hora extra, vale e adiantamento entram como despesa com o colaborador como credor e o valor já calculado.
        Atestado e advertência ficam em DES - Ocorrências.
      </p>
      <SecaoSolta
        titulo={"Despesas de " + rotuloMes(e.mes)}
        total={total}
        descricao={total + (total === 1 ? " despesa" : " despesas")}
        acao={
          pode("lancamentos_criar") ? (
            <BotaoTitulo dica="Nova despesa com este colaborador já escolhido" desligado={!e.pessoaId} aoClicar={nova}>
              Nova despesa
            </BotaoTitulo>
          ) : null
        }
      >
        {!e.pessoaId ? (
          <Vazio titulo="Escolha o colaborador." texto="A lista mostra as despesas lançadas com ele como credor." />
        ) : !lido ? (
          <p className="profiles-note">Carregando as despesas…</p>
        ) : lido.resposta ? (
          <Despesas key={e.vez} r={lido.resposta} mes={e.mes} />
        ) : (
          <>
            <p className="people-alert" role="alert">
              {lido.erro}
            </p>
            <button className="btn secondary" type="button" onClick={() => loja.mudar({ vez: e.vez + 1 })}>
              Tentar de novo
            </button>
          </>
        )}
      </SecaoSolta>
    </>
  );
}

const COLUNAS: [rotulo: string, valor: (l: Despesa) => string, classe?: string][] = [
  ["Vencimento", (l) => dataBR(l.dataVencimento) || "—"],
  ["Observação", (l) => l.observacao ?? ""],
  ["Grupo", (l) => l.grupoNome || "—"],
  ["Situação", (l) => (l.dataPagamento ? "Pago em " + dataBR(l.dataPagamento) : "Pendente")],
  ["Valor", (l) => reais(l.valorTotal), "num"],
];
function Despesas({ r, mes }: { r: Resposta; mes: string }) {
  const itens = r.lancamentos;
  if (!itens.length)
    return (
      <div className="compras-tabela-box">
        <Vazio titulo={"Nenhuma despesa deste colaborador em " + rotuloMes(mes) + "."} />
      </div>
    );
  const abrir = (l: Despesa) => lancamentos()?.editar("despesas", l.id);
  return (
    <>
      <div className="compras-tabela-box">
        <RolagemDaTabela>
          <table className="compras-tabela">
            <thead>
              <tr>
                {COLUNAS.map(([rotulo, , classe]) => (
                  <th key={rotulo} className={classe} scope="col">
                    {rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {itens.map((l) => (
                <tr
                  key={l.id}
                  className="clicavel"
                  tabIndex={0}
                  onClick={() => abrir(l)}
                  onKeyDown={(x) => x.key === "Enter" && abrir(l)}
                >
                  {COLUNAS.map(([rotulo, valor, classe]) => (
                    <td key={rotulo} className={classe}>
                      {valor(l)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </RolagemDaTabela>
      </div>
      <p className="despesas-colab-total" role="status">
        <span>Total do mês</span>
        <b>{reais(r.valorTotal)}</b>
      </p>
      {r.total > itens.length ? (
        <p className="profiles-note">
          {"Mostrando " + itens.length + " de " + r.total + ". O total do mês considera todas."}
        </p>
      ) : null}
    </>
  );
}
