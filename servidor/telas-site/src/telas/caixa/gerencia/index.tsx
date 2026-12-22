import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { moeda } from "@cicluz/shared/caixa/motor.ts";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import type { LinhaDeCaixa } from "../fechamentos/regras.ts";
import { criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Corpo, FaixaDemo, Formulario, Grupo, Leituras } from "../pecas.tsx";
import { caixa, registrar } from "../ponte.ts";
import { Mensagens } from "./Mensagens.tsx";
import { Recebimento, reiniciarRecebimento } from "./Recebimento.tsx";

// VND - Gerência de Caixas: o monitor dos caixas ABERTOS (não os em fechamento), o painel de cada um, o envio de recebimento e as mensagens.
// Só a Gerência. O histórico fica em VND - Fechamentos de Caixa. Sem cartão no menu desde 24/11/2026 (decisão pendente, DESIGN_SYSTEM.md):
// abre só por CicluzCaixa.abrir("gerencia"). Antes: dist/caixa/gerencia.js, gerencia-recebimento.js e gerencia-mensagens.js (22/12/2026).

const TITULO = "VND - Gerência de Caixas";
/** O caixa aberto escolhido no monitor e a hora da última atualização (continuam entre uma abertura e outra). */
let escolhido: string | null = null;
let atualizadoEm = "";

function Painel({ a }: { a: LinhaDeCaixa }) {
  const C = caixa();
  const titulo = "Caixa · " + a.pdv + " · " + a.turno + " · " + a.operador;
  const r = a.sessao ? C.resumo() : null;
  const t = C.estado.turno;
  return (
    <Secao titulo={titulo}>
      <Corpo>
        <Formulario>
          {r && t ? (
            <Grupo
              titulo="Resumo do caixa"
              linhas={
                <Leituras
                  pares={[
                    ["Saldo do caixa", moeda(r.saldo)],
                    ["Entradas (vendas do turno)", moeda(r.entradas)],
                    [
                      "Recebimentos pendentes",
                      r.pendentes.length
                        ? r.pendentes.length + " · " + moeda(r.pendentes.reduce((x, p) => x + p.valor, 0))
                        : "Nenhum",
                    ],
                    ["Sangrias", C.sangriasDoCaixa().length + " · " + moeda(r.sangrias)],
                    ["Vendas canceladas", String(t.canceladas.length)],
                    ["PDV", t.pdvLigado ? "Ligado" : "Desligado desde " + (t.parada as { desde: string }).desde],
                  ]}
                />
              }
            />
          ) : (
            <Grupo
              titulo="Resumo do caixa"
              linhas={
                <Leituras
                  pares={[
                    ["Saldo do caixa", moeda(a.saldo ?? 0)],
                    ["Entradas (vendas)", moeda(a.entradas)],
                    ["Transferências recebidas", moeda(a.transfEntrada)],
                    ["Sangrias", moeda(a.transfSaida)],
                  ]}
                />
              }
            >
              <Nota texto="Caixa fictício, só para o monitor ter o que mostrar." />
            </Grupo>
          )}
        </Formulario>
      </Corpo>
    </Secao>
  );
}

function Conteudo({ vez, atualizar }: { vez: number; atualizar: () => void }) {
  const C = caixa();
  if (!C.pode("historico"))
    return (
      <Secao titulo="Sem permissão">
        <Corpo>
          <Nota
            texto={
              'Monitor, envio de recebimento e mensagens exigem gerenciar caixas (Gerente). Operador, Tesoureiro e Financeiro não têm este acesso. Troque o "Ver como" para Gerente.'
            }
          />
        </Corpo>
      </Secao>
    );
  const abertos = C.caixasAbertos() as LinhaDeCaixa[];
  const a = abertos.find((x) => x.id === escolhido);
  return (
    <>
      <Secao
        titulo="Caixas abertos agora"
        contador={abertos.length}
        acoes={
          <button
            className="btn secondary"
            type="button"
            onClick={() => {
              atualizadoEm = C.hora();
              atualizar();
            }}
          >
            Atualizar
          </button>
        }
      >
        <Corpo>
          {abertos.length ? (
            <div className="compras-chips">
              {abertos.map((x) => (
                <button
                  key={x.id}
                  className={"compras-chip" + (escolhido === x.id ? " ativo" : "")}
                  type="button"
                  aria-pressed={escolhido === x.id}
                  onClick={() => {
                    escolhido = escolhido === x.id ? null : x.id;
                    atualizar();
                  }}
                >
                  {x.pdv + " - " + x.operador + " (desde " + x.abertura + ")"}
                </button>
              ))}
            </div>
          ) : (
            <Nota texto="Nenhum caixa aberto." />
          )}
          <Nota
            texto={
              abertos.length +
              (abertos.length === 1 ? " caixa aberto" : " caixas abertos") +
              " · Última atualização " +
              atualizadoEm +
              ". Caixas em fechamento não aparecem aqui."
            }
          />
        </Corpo>
      </Secao>
      {a ? <Painel a={a} /> : null}
      <Recebimento key={vez} atualizar={atualizar} />
      <Mensagens atualizar={atualizar} />
    </>
  );
}

function Gerencia() {
  const [vez, atualizar] = useReducer((n: number) => n + 1, 0);
  return (
    <>
      <FaixaDemo
        texto="Demonstração: dados fictícios, nada é gravado. Só a Gerência (caixas_gerenciar) vê o monitor. O histórico de caixas fica em Entradas › Relatórios › Fechamentos de Caixa."
        perfis={["operador", "gerente", "tesoureiro", "financeiro"]}
        aoMudar={atualizar}
      />
      <div className="caixa-corpo">
        <Conteudo vez={vez} atualizar={atualizar} />
      </div>
    </>
  );
}

export function montarGerenciaDeCaixas() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let abertura = 0;
  const montar = () => {
    abertura += 1;
    flushSync(() => raiz!.render(<Gerencia key={abertura} />));
  };
  registrar("gerencia", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-gerencia",
        titulo: TITULO,
        caminho: "Entradas · Vendas / Faturamento / Lançamentos / " + TITULO,
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    atualizadoEm = caixa().hora();
    montar();
  });
  caixa().aoReiniciar(() => {
    escolhido = null;
    reiniciarRecebimento();
    if (tela) montar();
  });
}
