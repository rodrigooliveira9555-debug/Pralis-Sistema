import { useMemo, type CSSProperties } from "react";
import { DIAS as DIAS_DA_LOJA, normalizar } from "@cicluz/shared/horarios-empresa.ts";
import { Vazio } from "../../componentes/PecasDoCompras.tsx";
import { Chips } from "../acessos/Pecas.tsx";
import { horarioPorId, pessoasDoPosto, visivel, type Leitura } from "./dados.ts";
import { abrirBlocos, estado, mudarPrefs, redesenhar, selecionar } from "./estado.ts";
import {
  DIAS,
  diaLongo,
  ehHora,
  MIN_DIA,
  minDe,
  trabalhoNoDia,
  type Horario,
  type Trabalho,
} from "./horario-regras.ts";
import { compras, nomeDoCargo, nomeNivel, recebeVinculo, type Colaborador, type Lugar, type Posto } from "./site.ts";

// A visão BARRA (Rodrigo, 29/11/2026). Na horizontal, as horas: a régua é o horário de FUNCIONAMENTO da loja no dia escolhido (Horários Empresa).
// Na vertical, lugar › cargo › pessoa: cada pessoa é uma linha com a barra AMARELA do trabalho dela no dia; o ALMOÇO é um trecho mais fino, com o
// vão à vista. Folga, cargo sem horário ou sem pessoa: a barra fica vazia (só o contorno). Quem passa da meia-noite vira dois pedaços.

type LinhaDaPessoa = {
  lugar: Lugar;
  posto: Posto;
  horario: Horario | undefined;
  pessoa: Colaborador | null;
  trabalho: Trabalho | null;
};
const DIAS_DA_BARRA: [string, string][] = [
  ...DIAS.map(([d, curto]): [string, string] => [d, curto]),
  ["feriado", "Fer"],
];
const variaveis = (v: Record<string, string>) => v as CSSProperties;

function funcionamentoDo(dia: string) {
  try {
    if (dia !== "feriado" && !DIAS_DA_LOJA.some(([d]) => d === dia)) return null;
    const f = normalizar(compras().dados.horariosEmpresa).dias[dia]?.f;
    return f && ehHora(f.abre) && ehHora(f.fecha) ? f : null;
  } catch {
    return null;
  }
}
/** Lugar › cargo › pessoa, só os lugares que aparecem no organograma e têm cargo. */
function linhasDoDia(d: Leitura, dia: string): { lugar: Lugar; pessoas: LinhaDaPessoa[] }[] {
  const andar = (paiId: string | null): { lugar: Lugar; pessoas: LinhaDaPessoa[] }[] =>
    d.todos
      .filter((x) => x.paiId === paiId && visivel(x, d.porId))
      .flatMap((lugar) => {
        const pessoas = recebeVinculo(lugar)
          ? lugar.postos.flatMap((posto) => {
              const horario = horarioPorId(posto.horarioId);
              const gente = pessoasDoPosto(posto, d.pessoas);
              const trabalho = trabalhoNoDia(horario, dia);
              return (gente.length ? gente : [null]).map((pessoa) => ({ lugar, posto, horario, pessoa, trabalho }));
            })
          : [];
        return [...(pessoas.length ? [{ lugar, pessoas }] : []), ...andar(lugar.id)];
      });
  return andar(null);
}

type Regua = { ini: number; fim: number };
/** Da hora mais cedo à mais tarde, entre a loja e as pessoas, em horas cheias; quem passa da meia-noite pede o dia inteiro. */
function reguaDo(loja: { abre: string; fecha: string } | null, trabalhos: Trabalho[]): Regua {
  let ini = loja ? minDe(loja.abre) : MIN_DIA;
  let fim = loja ? (minDe(loja.fecha) > minDe(loja.abre) ? minDe(loja.fecha) : MIN_DIA) : 0;
  for (const t of trabalhos) {
    const e = minDe(t.entrada);
    const s = minDe(t.saida);
    if (s <= e) [ini, fim] = [0, MIN_DIA];
    else [ini, fim] = [Math.min(ini, e), Math.max(fim, s)];
  }
  if (ini >= fim) [ini, fim] = [6 * 60, 22 * 60];
  return { ini: Math.floor(ini / 60) * 60, fim: Math.ceil(fim / 60) * 60 };
}
const pct = (m: number, total: number) => (m / total) * 100 + "%";

/** Um pedaço do trilho; de a até b, ou dois quando passa da meia-noite. */
function Pedaco({
  regua,
  classe,
  a,
  b,
  texto = "",
}: {
  regua: Regua;
  classe: string;
  a: number;
  b: number;
  texto?: string;
}) {
  const total = regua.fim - regua.ini;
  const partes: [number, number][] =
    b > a
      ? [[a, b]]
      : [
          [a, MIN_DIA],
          [0, b],
        ];
  return partes.map(([x, y]) => {
    const de = Math.max(x, regua.ini);
    return (
      <span
        key={x}
        className={classe}
        style={variaveis({
          "--ini": pct(de - regua.ini, total),
          "--tam": pct(Math.min(y, regua.fim) - de, total),
        })}
      >
        {texto}
      </span>
    );
  });
}

function LinhaDaBarra({
  x,
  regua,
  loja,
}: {
  x: LinhaDaPessoa;
  regua: Regua;
  loja: { abre: string; fecha: string } | null;
}) {
  const { lugar, posto, horario, pessoa, trabalho: t } = x;
  const cargo = nomeDoCargo(posto.cargoId);
  const nome = pessoa?.name ?? "Sem pessoa";
  const resumo = !horario
    ? "sem horário / escala"
    : !t
      ? "folga"
      : t.entrada +
        " às " +
        t.saida +
        (t.almoco ? ", almoço " + t.almoco.join(" às ") : "") +
        (horario.escala === "12x36" ? " (12x36: o dia do plantão é o da Escala Individual)" : "");
  const abrir = () => {
    mudarPrefs({ visao: "organograma" });
    abrirBlocos("l:" + lugar.id, "g:" + lugar.id + ":cargos", "p:" + posto.id);
    selecionar("p:" + posto.id);
    redesenhar();
  };
  const barra = "org-barras-barra" + (pessoa ? "" : " sem-pessoa");
  const pedaco = (classe: string, a: string, b: string, texto?: string) => (
    <Pedaco regua={regua} classe={classe} a={minDe(a)} b={minDe(b)} {...(texto ? { texto } : {})} />
  );
  const titulo = [nome, cargo, resumo].join(" — ");
  return (
    <div
      className="org-barras-linha"
      role="row"
      tabIndex={0}
      title={titulo}
      aria-label={titulo}
      onClick={abrir}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        abrir();
      }}
    >
      <div className="org-barras-rotulo">
        <b>{nome}</b>
        <small>{cargo}</small>
      </div>
      <div className="org-barras-trilho">
        <FaixaDaLoja loja={loja} regua={regua} />
        {!t ? (
          <Pedaco
            regua={regua}
            classe="org-barras-vazia"
            a={regua.ini}
            b={regua.fim}
            texto={horario ? "Folga" : "Sem horário"}
          />
        ) : t.almoco ? (
          <>
            {pedaco(barra, t.entrada, t.almoco[0], t.entrada)}
            {pedaco("org-barras-almoco", t.almoco[0], t.almoco[1])}
            {pedaco(barra, t.almoco[1], t.saida, t.saida)}
          </>
        ) : (
          pedaco(barra, t.entrada, t.saida, t.entrada + "–" + t.saida)
        )}
      </div>
    </div>
  );
}
function FaixaDaLoja({ loja, regua }: { loja: { abre: string; fecha: string } | null; regua: Regua }) {
  if (!loja) return null;
  const total = regua.fim - regua.ini;
  const a = minDe(loja.abre);
  const b = minDe(loja.fecha) > a ? minDe(loja.fecha) : MIN_DIA;
  return (
    <span
      className="org-barras-loja"
      aria-hidden="true"
      style={variaveis({ "--ini": pct(a - regua.ini, total), "--tam": pct(b - a, total) })}
    />
  );
}

export function Barra({ d }: { d: Leitura }) {
  const guardado = estado().prefs.dia;
  const dia = DIAS_DA_BARRA.some(([x]) => x === guardado) ? guardado : String(new Date().getDay());
  const grupos = useMemo(() => linhasDoDia(d, dia), [d, dia]);
  const loja = funcionamentoDo(dia);
  const nomeDia = dia === "feriado" ? "Feriado" : diaLongo(dia);
  const regua = reguaDo(
    loja,
    grupos.flatMap((g) => g.pessoas.flatMap((x) => x.trabalho ?? [])),
  );
  const total = regua.fim - regua.ini;
  const passo = total > 12 * 60 ? 120 : 60;
  const horas = Array.from({ length: Math.floor(total / passo) + 1 }, (_, i) => regua.ini + i * passo);
  return (
    <div className="org-barras-tudo">
      <Chips
        opcoes={DIAS_DA_BARRA}
        valor={dia}
        rotulo="Dia da semana"
        aoMudar={(v) => {
          mudarPrefs({ dia: v });
          redesenhar();
        }}
      />
      <small className="profiles-note org-barras-legenda">
        {loja
          ? `Loja aberta de ${loja.abre} às ${loja.fecha} (${nomeDia}, Horários Empresa).`
          : `Sem horário de funcionamento para ${nomeDia} em Horários Empresa.`}
      </small>
      <div className="org-barras-area-rolagem">
        <div
          className="org-barras"
          role="table"
          aria-label={"Horário de cada pessoa — " + nomeDia}
          style={variaveis({ "--passo": pct(passo, total) })}
        >
          <div className="org-barras-linha org-barras-escala" role="row">
            <div className="org-barras-rotulo" />
            <div className="org-barras-trilho">
              {horas.map((m) => (
                <span key={m} className="org-barras-hora" style={variaveis({ "--pos": pct(m - regua.ini, total) })}>
                  {String(Math.floor(m / 60) % 24).padStart(2, "0") + "h"}
                </span>
              ))}
            </div>
          </div>
          {grupos.length ? null : (
            <Vazio
              titulo="Nenhum cargo nos lugares do organograma."
              texto="Vincule um cargo com horário num setor ou subsetor."
            />
          )}
          {grupos.map(({ lugar, pessoas }) => [
            <div key={lugar.id} className="org-barras-area" role="row">
              <span className="org-barras-id" aria-hidden="true" style={variaveis({ "--no-cor": lugar.cor })}>
                {lugar.sigla || "?"}
              </span>
              <b>{lugar.nome}</b>
              <small>{nomeNivel(lugar.nivel)}</small>
            </div>,
            ...pessoas.map((x) => (
              <LinhaDaBarra key={x.posto.id + ":" + (x.pessoa?.id ?? "")} x={x} regua={regua} loja={loja} />
            )),
          ])}
        </div>
      </div>
    </div>
  );
}
