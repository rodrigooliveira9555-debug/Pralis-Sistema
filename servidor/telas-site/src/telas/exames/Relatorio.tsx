import { site, type CicluzPeople } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { Tabela } from "../../componentes/Campos.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

// Relatório DES - Exames Ocupacionais (antes dist/exam-report.js): exames pendentes, agendamentos próximos e exames realizados, lidos
// dos registros existentes (sem duplicar dados). Um quadro aberto por vez; o escolhido continua aberto na próxima visita, como antes.

export type EstadoRelatorio = { versao: number; aberto: R.Grupo | null };

export function Relatorio({ P, loja }: { P: CicluzPeople; loja: Loja<EstadoRelatorio> }) {
  const { aberto } = useLoja(loja);
  const F = site().CicluzExamFlow;
  const todos = P.get().exams as unknown as ExameGravado[];
  const statusOf = F ? (x: ExameGravado) => F.statusOf(x) : null;
  const dia = hoje();
  const grupo = R.GRUPOS.find((g) => g.chave === aberto);
  const lista = grupo ? R.exames(grupo.chave, todos, dia, statusOf) : [];
  return (
    <>
      <div className="exams-alerts">
        {R.GRUPOS.map((g) => {
          const ligado = aberto === g.chave;
          return (
            <button
              key={g.chave}
              className={"exams-alert" + (ligado ? " is-open" : "")}
              type="button"
              aria-expanded={ligado}
              onClick={() => loja.mudar({ aberto: ligado ? null : g.chave })}
            >
              <b>{String(R.exames(g.chave, todos, dia, statusOf).length)}</b>
              <small>{g.nome}</small>
            </button>
          );
        })}
      </div>
      <div className="exams-report-detail">
        {grupo ? (
          <>
            <h3 className="uniforms-heading">{grupo.nome}</h3>
            <p className="profiles-note">{grupo.descricao}</p>
            {lista.length ? (
              <div className="uniforms-table-wrap">
                <Tabela cabecalho={["Data", "Colaborador", "Tipo", "Prestador", "Status"]}>
                  {lista.map((x) => {
                    const s = F ? F.statusOf(x) : [x.scheduleStatus, ""];
                    const r = site().CicluzProviders?.resolve?.(x.unit);
                    return (
                      <tr key={x.id}>
                        <td>{x.date ? dataBR(x.date) + (x.time ? " " + x.time : "") : "—"}</td>
                        <td>{x.personName || "—"}</td>
                        <td>{R.rotuloDoTipo(x.type)}</td>
                        <td>{r ? r.provider.name + " — " + r.address.label : "—"}</td>
                        <td>
                          <span className={"pill " + (s[1] || "")}>{s[0]}</span>
                        </td>
                      </tr>
                    );
                  })}
                </Tabela>
              </div>
            ) : (
              <p className="profiles-note">Nenhum registro.</p>
            )}
          </>
        ) : null}
      </div>
    </>
  );
}
