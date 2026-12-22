import { useLoja } from "../../site/loja.ts";
import { Svg } from "../../componentes/Basicos.tsx";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import type { ControlePonto, Modo } from "./controle.ts";
import { Importacoes, JanelaApagar, JanelaExemplo } from "./Importacoes.tsx";
import { JanelaAjuste } from "./JanelaAjuste.tsx";
import { JanelaDesativar, JanelaRelogio } from "./Relogios.tsx";
import * as R from "./regras.ts";
import { Diaria, Mensal, Vazio } from "./Visoes.tsx";

// DES - Ponto Eletrônico Importação (DP bloco 10; antes dist/ponto.js, que lia CSV e guardava no aparelho). Mesma moldura e mesma barra
// da tela antiga (navegador do dia/mês, visões em chips, tolerância para ler); as batidas, o previsto e os ajustes vêm do servidor.
// As tolerâncias mudam nos Parâmetros do fim da tela (15/12/2026, antes na tela DES - Parâmetros do DP).

const GRUPOS_PARAMETRO = ["ponto"] as const;

const VISOES: [Modo, string][] = [
  ["dia", "Diária"],
  ["mes", "Mensal"],
  ["importacoes", "Importações"],
];

const Redondo = ({ rotulo, d, acao }: { rotulo: string; d: string; acao: () => void }) => (
  <button className="shortcut-circle compras-redondo" type="button" title={rotulo} aria-label={rotulo} onClick={acao}>
    <Svg d={d} />
  </button>
);

export function PontoTela({ ctl }: { ctl: ControlePonto }) {
  const e = useLoja(ctl.loja);
  const nav =
    e.modo === "dia"
      ? {
          texto: R.rotuloDia(e.dia).toUpperCase(),
          ant: "Dia anterior",
          prox: "Próximo dia",
          andar: (n: number) => ctl.ir({ dia: R.andarDia(e.dia, n), mes: R.andarDia(e.dia, n).slice(0, 7) }),
        }
      : {
          texto: R.rotuloMes(e.mes),
          ant: "Mês anterior",
          prox: "Próximo mês",
          andar: (n: number) => ctl.ir({ mes: R.andarMes(e.mes, n) }),
        };
  const tol =
    e.modo === "dia" ? e.diaDados?.tolerancias : e.modo === "mes" ? e.mesDados?.dias[0]?.tolerancias : undefined;
  const erro = e.carga === "falha" ? "" : e.erro;
  const j = e.janela;
  return (
    <>
      <div className="folha-barra ponto-barra">
        {e.modo === "importacoes" ? null : (
          <div className="folha-mes">
            <Redondo rotulo={nav.ant} d="m15 6-6 6 6 6" acao={() => nav.andar(-1)} />
            <b aria-live="polite">{nav.texto}</b>
            <Redondo rotulo={nav.prox} d="m9 6 6 6-6 6" acao={() => nav.andar(1)} />
          </div>
        )}
        <div className="compras-chips" role="group" aria-label="Visão">
          {VISOES.map(([v, t]) => (
            <button
              key={v}
              className={"compras-chip" + (e.modo === v ? " ativo" : "")}
              type="button"
              aria-pressed={e.modo === v}
              onClick={() => ctl.ir({ modo: v, ...(v === "mes" ? { mes: e.dia.slice(0, 7) } : {}) })}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="ponto-filtros">
          {e.modo === "mes" ? (
            <label className="compras-campo">
              <span className="compras-rotulo">Colaborador</span>
              <select
                aria-label="Colaborador"
                value={e.pessoaId}
                onChange={(x) => ctl.ir({ pessoaId: x.currentTarget.value })}
              >
                {e.pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {tol ? (
            <div className="ponto-tolerancia" role="status">
              <strong>{"Tolerância: " + tol.marcacaoMin + " min por marcação · " + tol.diaMin + " min no dia"}</strong>
              <small>Muda nos Parâmetros, no fim desta tela</small>
            </div>
          ) : null}
        </div>
      </div>
      {erro ? (
        <p className="profiles-error" role="alert">
          {erro}
        </p>
      ) : null}
      {e.status ? (
        <p className="profiles-note" role="status">
          {e.status}
        </p>
      ) : null}
      {e.carga === "lendo" ? (
        <p className="profiles-note" role="status">
          Carregando…
        </p>
      ) : e.carga === "falha" ? (
        <>
          <p className="people-alert" role="alert">
            {e.erro}
          </p>
          {e.semAcesso ? null : (
            <button className="btn ghost" type="button" onClick={() => void ctl.carregar()}>
              Tentar de novo
            </button>
          )}
        </>
      ) : e.modo === "dia" && e.diaDados ? (
        <Diaria ctl={ctl} d={e.diaDados} />
      ) : e.modo === "mes" ? (
        e.mesDados ? (
          <Mensal ctl={ctl} m={e.mesDados} />
        ) : (
          <Vazio
            titulo="Nenhum colaborador ativo."
            texto="Cadastre os colaboradores em Gestão de Pessoas › Colaboradores."
          />
        )
      ) : e.modo === "importacoes" && e.importacoes ? (
        <Importacoes ctl={ctl} d={e.importacoes} />
      ) : null}
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
      {j?.tipo === "ajuste" ? (
        <JanelaAjuste key={j.pessoa.colaboradorId + j.data} ctl={ctl} p={j.pessoa} data={j.data} />
      ) : null}
      {j?.tipo === "exemplo" ? <JanelaExemplo ctl={ctl} hoje={e.importacoes?.hoje ?? e.dia} /> : null}
      {j?.tipo === "apagar" ? <JanelaApagar ctl={ctl} /> : null}
      {j?.tipo === "relogio" && e.importacoes ? <JanelaRelogio ctl={ctl} d={e.importacoes} /> : null}
      {j?.tipo === "desativar" ? <JanelaDesativar ctl={ctl} relogio={j.relogio} /> : null}
    </>
  );
}
