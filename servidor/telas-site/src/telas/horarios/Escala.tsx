import { Botao } from "../../componentes/Basicos.tsx";
import { hoje } from "../../site/formato.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { site } from "../../site/globais.ts";
import { Feriados } from "./Feriados.tsx";
import { HorariosDoColaborador } from "./HorariosDoColaborador.tsx";
import { Ano, Mes } from "./MesEAno.tsx";
import { AvisoDeLeitura, useIconesDasLinhas } from "./Pecas.tsx";
import { pessoasAtivas } from "./Pessoas.tsx";
import { andar, tituloDoPeriodo, type Visao } from "./regras.ts";
import { Semana } from "./Semana.tsx";

// DES - Escala Individual: a escala de cada colaborador por semana (com a visão do mês e do ano), os horários alternativos e os feriados
// que valem para ela. O DP decide quem trabalha e quem folga em cada dia: nada é distribuído sozinho.

export type EstadoDaEscala = {
  /** Muda a cada desenho: a semana, os horários e os feriados são refeitos do que está gravado (0: ainda não abriu). */
  geracao: number;
  visao: Visao;
  /** O dia de referência do período à vista. */
  dia: string;
  pessoaId: string;
  /** O aviso do que acabou de ser salvo; aparece uma vez. */
  recado: string;
};
export type MudarEscala = (parcial?: Partial<Omit<EstadoDaEscala, "geracao">>) => void;

const VISOES: [Visao, string][] = [
  ["week", "Semanal"],
  ["month", "Mensal"],
  ["year", "Anual"],
];

export function Escala({ loja, mudar }: { loja: Loja<EstadoDaEscala>; mudar: MudarEscala }) {
  const { geracao, visao, dia, pessoaId, recado } = useLoja(loja);
  const quadro = useIconesDasLinhas<HTMLDivElement>();
  const pessoas = geracao ? pessoasAtivas().sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) : [];
  const p = pessoas.some((x) => x.id === pessoaId) ? site().CicluzPeople!.byId(pessoaId) : undefined;
  return (
    <>
      <div className="form-note">
        Escala de cada colaborador por semana, com os horários alternativos, de domingo e de feriado. O DP define quem
        trabalha e quem folga em cada dia: a plataforma não distribui folgas. Dias sem lançamento mostram apenas os dias
        do modelo de escala vinculado. Semana de segunda a domingo.
      </div>
      <div ref={quadro} className="form-fields uniforms-form" data-quadro="Colaborador">
        <label className="uniforms-wide">
          Colaborador *
          <select
            aria-label="Colaborador"
            value={p ? pessoaId : ""}
            onChange={(e) => mudar({ pessoaId: e.currentTarget.value })}
          >
            <option value="">Selecione o colaborador</option>
            {pessoas.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name + (x.jobName ? " · " + x.jobName : "")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="people-banner-tools">
        {VISOES.map(([v, nome]) => (
          <button
            key={v}
            className="btn"
            type="button"
            data-mode={v}
            aria-pressed={v === visao}
            onClick={() => mudar({ visao: v })}
          >
            {nome}
          </button>
        ))}
      </div>
      <div className="people-banner-tools">
        <Botao secundario onClick={() => mudar({ dia: andar(visao, dia, -1) })}>
          Anterior
        </Botao>
        <Botao secundario onClick={() => mudar({ dia: andar(visao, dia, 1) })}>
          Próximo
        </Botao>
        <Botao secundario onClick={() => mudar({ dia: hoje() })}>
          Hoje
        </Botao>
      </div>
      <h3 className="uniforms-heading">{tituloDoPeriodo(visao, dia)}</h3>
      <div>
        {p ? (
          <>
            <AvisoDeLeitura />
            {visao === "week" ? (
              <Semana key={geracao} p={p} dia={dia} recado={recado} mudar={mudar} />
            ) : visao === "month" ? (
              <Mes key={geracao} p={p} dia={dia} mudar={mudar} />
            ) : (
              <Ano key={geracao} p={p} dia={dia} mudar={mudar} />
            )}
          </>
        ) : geracao ? (
          <p className="profiles-note">Selecione o colaborador para ver e editar a escala.</p>
        ) : null}
      </div>
      <div>
        {p ? (
          <HorariosDoColaborador key={geracao} p={p} dia={dia} recado={visao === "week" ? "" : recado} mudar={mudar} />
        ) : null}
      </div>
      <div>{geracao ? <Feriados key={geracao} mudar={mudar} /> : null}</div>
    </>
  );
}
