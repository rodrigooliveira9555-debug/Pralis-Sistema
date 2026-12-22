import type { ReactNode } from "react";
import { moeda, ROTULO_SITUACAO } from "@cicluz/shared/caixa/motor.ts";
import { Chips } from "../../extrato-tnp/Filtros.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { Corpo, Formulario, Grupo, Leituras, LinhaCampo, LinhaData, Situacao, Tabela, type Coluna } from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import {
  classeDif,
  ctx,
  fechados,
  filtrar,
  limparFiltro,
  linhas,
  paraConferir,
  sinal,
  situacaoDoCaixa,
  veTudo,
  type Filtro,
  type LinhaDeCaixa,
} from "./regras.ts";

// Caixa — Fechamentos de Caixa: a fila de conferência da Tesouraria e o histórico, com filtros. O Tesoureiro decide; o Financeiro só
// consulta; o Gerente vê o histórico SEM contagem, diferença nem decisão. Mesmo HTML de dist/caixa/fechamentos-lista.js.

const STATUS: Record<string, [string, string]> = {
  aberto: ["Aberto", "info"],
  em_fechamento: ["Em fechamento", "atencao"],
  fechado: ["Fechado", "positivo"],
};
const SituacaoDoCaixa = ({ h }: { h: LinhaDeCaixa }) => {
  const [texto, tom] = situacaoDoCaixa(h);
  return <Situacao texto={texto} tom={tom} />;
};
const CONFERENCIA: Coluna<LinhaDeCaixa>[] = [
  ["Data", (h) => h.data],
  ["PDV · turno", (h) => h.pdv + " · " + h.turno],
  ["Operador", (h) => h.operador],
  ["Esperado", (h) => moeda(h.esperado), "caixa-num"],
  ["Contado", (h) => moeda(h.contado), "caixa-num"],
  ["Diferença", (h) => <span className={"caixa-diferenca-linha " + classeDif(h.diferenca)}>{sinal(h.diferenca)}</span>],
  ["Situação", (h) => <SituacaoDoCaixa h={h} />],
];
const GERENCIA: Coluna<LinhaDeCaixa>[] = [
  ["Data", (l) => l.data],
  ["PDV", (l) => l.pdv],
  ["Operador", (l) => l.operador],
  ["Turno", (l) => l.turno],
  ["Abertura → Fechamento", (l) => l.abertura + (l.fechamento ? " → " + l.fechamento : " → …")],
  ["Entradas", (l) => moeda(l.entradas), "caixa-num"],
  ["Transf. entrada", (l) => moeda(l.transfEntrada), "caixa-num"],
  ["Transf. saída", (l) => moeda(l.transfSaida), "caixa-num"],
  ["Saldo", (l) => moeda(l.saldo ?? 0), "caixa-num"],
  [
    "Status",
    (l) => {
      const [texto, tom] = STATUS[l.status ?? ""] ?? [l.status ?? "", "neutro"];
      return <Situacao texto={texto} tom={tom} />;
    },
  ],
];

function Filtros({ todas, atualizar }: { todas: LinhaDeCaixa[]; atualizar: () => void }) {
  const f = ctx.filtro;
  const mudar = (chave: keyof Filtro, v: string) => {
    if (f[chave] === v) return;
    f[chave] = v;
    ctx.selecionado = null;
    atualizar();
  };
  const seletor = (chave: keyof Filtro, rotulo: string, opcoes: [string, string][], vazio: string): ReactNode => (
    <LinhaCampo rotulo={rotulo}>
      <select value={f[chave]} onChange={(e) => mudar(chave, e.currentTarget.value)}>
        <option value="">{vazio}</option>
        {opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </LinhaCampo>
  );
  const iguais = (l: string[]) => l.map((x): [string, string] => [x, x]);
  const situacoes: [string, string][] = veTudo()
    ? Object.entries(STATUS).map(([k, [t]]) => [k, t])
    : (Object.entries(ROTULO_SITUACAO) as [string, string][]);
  return (
    <Formulario>
      <Grupo
        titulo="Filtros"
        linhas={
          <>
            <LinhaData key={"de" + ctx.vez} rotulo="Data inicial" valor={f.de} aoMudar={(v) => mudar("de", v)} />
            <LinhaData key={"ate" + ctx.vez} rotulo="Data final" valor={f.ate} aoMudar={(v) => mudar("ate", v)} />
            {seletor("pdv", "PDV", iguais(caixa().pdvs()), "Todos")}
            {seletor("operador", "Operador", iguais([...new Set(todas.map((l) => l.operador))]), "Todos")}
            {seletor("turno", "Turno", iguais(["Manhã", "Tarde"]), "Todos")}
            {seletor("situacao", "Situação", situacoes, "Todas")}
          </>
        }
      />
      {f.de && f.ate && f.de > f.ate ? (
        <p className="caixa-pendencias">Data inicial não pode ser maior que a final.</p>
      ) : null}
      <div className="caixa-acoes">
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            limparFiltro();
            atualizar();
          }}
        >
          Limpar filtros
        </button>
      </div>
    </Formulario>
  );
}

/** Os caixas da lista com os filtros de agora (a tela diz "Selecione um caixa…" quando há algum). */
export function caixasDaLista() {
  const tudo = veTudo();
  const base = tudo ? linhas() : fechados().filter((h) => paraConferir(h) === (ctx.aba === "conferir"));
  return filtrar(base, ctx.filtro, tudo);
}

export function Lista({ atualizar }: { atualizar: () => void }) {
  const tudo = veTudo();
  const todas = linhas();
  const naFila = fechados().filter(paraConferir).length;
  const f = caixasDaLista();
  const status = caixa().estado.status;
  const soma = (k: "entradas" | "transfEntrada" | "transfSaida" | "saldo") => f.reduce((t, l) => t + (l[k] ?? 0), 0);
  return (
    <Secao titulo={tudo ? "Histórico de caixas" : "Fechamentos de caixa"} contador={f.length}>
      <Corpo>
        {tudo ? null : (
          <Chips
            opcoes={[
              ["conferir", "Para conferir (" + naFila + ")"],
              ["feitos", "Já conferidos (" + (fechados().length - naFila) + ")"],
            ]}
            valor={ctx.aba}
            aoEscolher={(v) => {
              ctx.aba = v;
              ctx.selecionado = null;
              atualizar();
            }}
          />
        )}
        <Filtros todas={todas} atualizar={atualizar} />
        {!tudo && (status === "aberto" || status === "em_fechamento") ? (
          <Nota
            texto={
              "Há um caixa ainda " +
              (status === "aberto" ? "aberto" : "em fechamento") +
              ": ele só entra na fila depois de fechar."
            }
          />
        ) : null}
      </Corpo>
      <Tabela
        colunas={tudo ? GERENCIA : CONFERENCIA}
        linhas={f}
        chave={(h) => h.id}
        aoClicar={(h) => {
          ctx.selecionado = h.id;
          atualizar();
        }}
        vazio={
          tudo
            ? "Nenhum caixa para este filtro."
            : ctx.aba === "conferir"
              ? "Nenhum caixa para conferir."
              : "Nenhum caixa conferido ainda."
        }
        selecionada={(h) => h.id === ctx.selecionado}
      />
      {tudo ? (
        <Corpo>
          <Formulario>
            <Grupo
              titulo="Total do filtro"
              linhas={
                <Leituras
                  pares={[
                    ["Entradas", moeda(soma("entradas"))],
                    ["Transf. entrada", moeda(soma("transfEntrada"))],
                    ["Transf. saída", moeda(soma("transfSaida"))],
                    ["Saldo", moeda(soma("saldo"))],
                  ]}
                />
              }
            >
              <Nota texto="Caixa fechado mostra o saldo gravado no fechamento (R$ 0,00, pois o contado volta ao Cofre); caixa aberto mostra o saldo ao vivo." />
            </Grupo>
          </Formulario>
        </Corpo>
      ) : null}
    </Secao>
  );
}
