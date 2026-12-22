import { site, type CicluzPeople } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { Tabela } from "../../componentes/Campos.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";
import * as V from "./vencimento.ts";

// Relatório DES - Exames Ocupacionais (antes dist/exam-report.js): exames pendentes, agendamentos próximos e exames realizados, lidos
// dos registros existentes (sem duplicar dados). Um quadro aberto por vez; o escolhido continua aberto na próxima visita, como antes.
// Desde 10/12/2026 (telas do DP mais ricas) também os vencidos e os a vencer, por pessoa (mesma conta do lançamento, vencimento.ts),
// e os atalhos para a guia e para o resultado.

type Venc = "venc" | "avencer";
export type EstadoRelatorio = { versao: number; aberto: R.Grupo | Venc | null };

export function Relatorio({ P, loja }: { P: CicluzPeople; loja: Loja<EstadoRelatorio> }) {
  const { aberto } = useLoja(loja);
  const w = site();
  const F = w.CicluzExamFlow;
  const todos = P.get().exams as unknown as ExameGravado[];
  const statusOf = F ? (x: ExameGravado) => F.statusOf(x) : null;
  const dia = hoje();
  const grupo = R.GRUPOS.find((g) => g.chave === aberto);
  const lista = grupo ? R.exames(grupo.chave, todos, dia, statusOf) : [];
  const aviso = w.CicluzExamesCargo?.aviso() ?? 30;
  // Vencimento é dado de saúde: sem a permissão, os quadros de vencidos e a vencer não aparecem (como no lançamento).
  const saude = P.podeVerSaude();
  const vencimentos = saude ? V.vencimentoPorPessoa(P.get().people, todos, dia, aviso) : [];
  const VENC: { chave: Venc; nome: string; descricao: string; situacao: V.Situacao }[] = [
    {
      chave: "venc",
      nome: "Exames vencidos",
      descricao: "O exame que vale já venceu e o periódico não foi lançado.",
      situacao: "vencido",
    },
    {
      chave: "avencer",
      nome: "A vencer em até " + aviso + (aviso === 1 ? " dia" : " dias"),
      descricao: "Vence dentro do prazo do aviso de exames (Parâmetros de DES - Resultado de Exames).",
      situacao: "a_vencer",
    },
  ];
  const venc = VENC.find((g) => g.chave === aberto);
  const pessoas = venc ? vencimentos.filter((v) => v.situacao === venc.situacao) : [];
  return (
    <>
      <div className="actions exames-atalho">
        <button className="btn secondary" type="button" onClick={() => w.showExams?.()}>
          Emissão da Guia
        </button>
        <button className="btn secondary" type="button" onClick={() => w.showExamsResult?.()}>
          Resultado de Exames
        </button>
      </div>
      <div className="exams-alerts">
        {(saude ? VENC : []).map((g) => {
          const ligado = aberto === g.chave;
          const n = vencimentos.filter((v) => v.situacao === g.situacao).length;
          return (
            <button
              key={g.chave}
              className={"exams-alert" + (n && g.chave === "venc" ? " is-attn" : "") + (ligado ? " is-open" : "")}
              type="button"
              aria-expanded={ligado}
              onClick={() => loja.mudar({ aberto: ligado ? null : g.chave })}
            >
              <b>{String(n)}</b>
              <small>{g.nome}</small>
            </button>
          );
        })}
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
        {venc ? (
          <>
            <h3 className="uniforms-heading">{venc.nome}</h3>
            <p className="profiles-note">{venc.descricao}</p>
            {pessoas.length ? (
              <div className="uniforms-table-wrap">
                <Tabela cabecalho={["Vence em", "Colaborador", "Cargo", "Exame que vale", "Situação"]}>
                  {pessoas.map((v) => (
                    <tr key={v.id}>
                      <td>{dataBR(v.vence)}</td>
                      <td>{v.nome}</td>
                      <td>{v.cargo || "—"}</td>
                      <td>{v.base ? R.tipoBonito(v.base.type) + " de " + dataBR(v.base.date) : "—"}</td>
                      <td>
                        <span className={"pill " + V.PILL[v.situacao]}>{V.ROTULO[v.situacao]}</span>
                      </td>
                    </tr>
                  ))}
                </Tabela>
              </div>
            ) : (
              <p className="profiles-note">
                {venc.chave === "venc" ? "Nenhum exame vencido." : "Ninguém a vencer neste prazo."}
              </p>
            )}
          </>
        ) : null}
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
