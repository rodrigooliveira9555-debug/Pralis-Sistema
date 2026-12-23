import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { emMemoria } from "./dados.ts";
import { contagemVazia, contar, infoDoDia, type Contagem } from "./escala.ts";
import type { MudarEscala } from "./Escala.tsx";
import { DIAS, diasDoMes, horasTexto, MESES, ORDEM_DA_SEMANA, semanasDoMes } from "./regras.ts";
import type { InfoDoDia, Vaga } from "./tipos.ts";

// As visões do mês (toca no dia: abre a semana dele) e do ano (toca no mês: abre o mês) da Escala Individual.

type Props = { p: Pessoa; dia: string; mudar: MudarEscala };
const SIGLA: Record<Vaga, string> = { main: "", alt2: "H2 ", alt3: "H3 ", sunday: "Dom ", holiday: "Fer " };
const textoDaCelula = (i: InfoDoDia) =>
  i.work == null ? "—" : i.work ? "T " + SIGLA[i.slot] + horasTexto(i.minutes) : "Folga";

export function Mes({ p, dia, mudar }: Props) {
  const d = emMemoria();
  const r = contar(d, p.id, diasDoMes(dia));
  return (
    <>
      <div className="uniforms-table-wrap">
        <Tabela classe="uniforms-table schedules-month" cabecalho={ORDEM_DA_SEMANA.map((x) => DIAS[x]!)}>
          {semanasDoMes(dia).map((semana, s) => (
            <tr key={s}>
              {semana.map((x, n) => {
                if (!x) return <td key={n} />;
                const i = infoDoDia(d, p.id, x);
                return (
                  <td
                    key={n}
                    className={i.work === false ? "schedules-off" : undefined}
                    title={i.explicit ? undefined : "Padrão do modelo de escala"}
                  >
                    <button
                      className="schedules-day"
                      type="button"
                      aria-label={"Abrir a semana de " + dataBR(x)}
                      onClick={() => mudar({ visao: "week", dia: x })}
                    >
                      {String(+x.slice(8))}
                    </button>
                    <small>{textoDaCelula(i)}</small>
                    {i.holiday ? <small className="schedules-holiday">Feriado</small> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </Tabela>
      </div>
      <p className="profiles-note">
        {"Dias de trabalho: " +
          r.work +
          " · Folgas: " +
          r.off +
          (r.none ? " · Sem escala: " + r.none : "") +
          " · Domingos trabalhados: " +
          r.sundayWork +
          " · Domingos de folga: " +
          r.sundayOff +
          " · Feriados trabalhados: " +
          r.holidayWork +
          " · Feriados de folga: " +
          r.holidayOff +
          " · Horas: " +
          horasTexto(r.minutes) +
          ". Dias sem lançamento seguem o modelo de escala."}
      </p>
    </>
  );
}

const COLUNAS_DO_ANO = [
  "Mês",
  "Trabalho",
  "Folgas",
  "Domingos trab.",
  "Domingos folga",
  "Feriados trab.",
  "Feriados folga",
  "Horas",
];
const NUMEROS = ["work", "off", "sundayWork", "sundayOff", "holidayWork", "holidayOff"] as const;
const Numeros = ({ r }: { r: Contagem }) => (
  <>
    {NUMEROS.map((k) => (
      <td key={k} className="uniforms-num">
        {String(r[k])}
      </td>
    ))}
    <td className="uniforms-num">{horasTexto(r.minutes)}</td>
  </>
);

export function Ano({ p, dia, mudar }: Props) {
  const ano = dia.slice(0, 4);
  const total = contagemVazia();
  const meses = MESES.map((nome, m) => {
    const primeiro = ano + "-" + String(m + 1).padStart(2, "0") + "-01";
    const r = contar(emMemoria(), p.id, diasDoMes(primeiro));
    for (const k of Object.keys(total) as (keyof Contagem)[]) total[k] += r[k];
    return { nome, primeiro, r };
  });
  return (
    <>
      <div className="uniforms-table-wrap">
        <Tabela cabecalho={COLUNAS_DO_ANO}>
          {meses.map(({ nome, primeiro, r }) => (
            <tr key={nome}>
              <td>
                <button
                  className="schedules-day"
                  type="button"
                  onClick={() => mudar({ visao: "month", dia: primeiro })}
                >
                  {nome}
                </button>
              </td>
              <Numeros r={r} />
            </tr>
          ))}
          <tr>
            <td>{"Ano " + ano}</td>
            <Numeros r={total} />
          </tr>
        </Tabela>
      </div>
      <p className="profiles-note">
        Dias sem lançamento seguem o modelo de escala vinculado. Feriados cadastrados em Feriados, abaixo.
      </p>
    </>
  );
}
