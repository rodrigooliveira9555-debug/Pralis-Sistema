import { AgendaProducaoRegras as A } from "@cicluz/shared";
import { Campo, EscolhaVarias } from "./Campos";
import { Select } from "../paginas/produto/Partes";

// A repetição de um agendamento (Repetir, personalizado, Terminar repetição), a mesma do calendário do Compras (RFC 5545). Fonte única
// das telas novas que agendam: MER - Agenda de Produção e MER - Contagem de Estoque (entrega 13).
export function CamposRepeticao(props: {
  inicio: string;
  regra: A.RegraRepeticao;
  termino: A.Termino;
  mudar: (x: { regra?: A.RegraRepeticao; termino?: A.Termino }) => void;
}) {
  const { inicio, regra, termino, mudar } = props;
  const p = regra.personalizada ?? {
    frequencia: "semanal" as const,
    intervalo: 1,
    diasSemana: [new Date(inicio + "T12:00:00").getDay()],
    diasMes: [],
    meses: [],
  };
  const mudarPersonalizada = (x: Partial<typeof p>) =>
    mudar({ regra: { tipo: "personalizada", personalizada: { ...p, ...x } } });
  const marcas =
    p.frequencia === "semanal"
      ? A.DIAS_SEMANA.map((t, i) => ({ valor: String(i), titulo: t }))
      : p.frequencia === "mensal"
        ? Array.from({ length: 31 }, (_, i) => ({ valor: String(i + 1), titulo: String(i + 1) }))
        : p.frequencia === "anual"
          ? A.MESES.map((t, i) => ({ valor: String(i), titulo: t }))
          : [];
  const marcados = (
    p.frequencia === "semanal"
      ? p.diasSemana
      : p.frequencia === "mensal"
        ? p.diasMes
        : p.frequencia === "anual"
          ? p.meses
          : []
  ).map(String);
  const chaveMarcas = p.frequencia === "semanal" ? "diasSemana" : p.frequencia === "mensal" ? "diasMes" : "meses";
  return (
    <>
      <Campo rotulo="Repetir" dica={regra.tipo === "personalizada" ? A.resumoRegra(regra, inicio) : undefined}>
        {(a) => (
          <Select
            id={a.id}
            valor={regra.tipo}
            opcoes={A.REPETICOES}
            aoMudar={(v) =>
              mudar({
                regra:
                  v === "personalizada"
                    ? { tipo: "personalizada", personalizada: p }
                    : { tipo: v as A.RegraRepeticao["tipo"] },
              })
            }
          />
        )}
      </Campo>
      {regra.tipo === "personalizada" ? (
        <>
          <Campo rotulo="Frequência">
            {(a) => (
              <Select
                id={a.id}
                valor={p.frequencia}
                opcoes={A.FREQUENCIAS}
                aoMudar={(v) => mudarPersonalizada({ frequencia: v as typeof p.frequencia })}
              />
            )}
          </Campo>
          <Campo rotulo="A cada">
            {(a) => (
              <input
                {...a}
                inputMode="numeric"
                value={String(p.intervalo)}
                onChange={(e) =>
                  mudarPersonalizada({
                    intervalo: Math.min(99, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)),
                  })
                }
              />
            )}
          </Campo>
          {marcas.length ? (
            <EscolhaVarias
              rotulo={
                p.frequencia === "semanal" ? "Dias da semana" : p.frequencia === "mensal" ? "Dias do mês" : "Meses"
              }
              opcoes={marcas}
              marcados={marcados}
              aoMudar={(v) => mudarPersonalizada({ [chaveMarcas]: v.map(Number) })}
            />
          ) : null}
        </>
      ) : null}
      <Campo rotulo="Terminar repetição">
        {(a) => (
          <Select
            id={a.id}
            valor={termino.tipo}
            opcoes={A.TERMINOS}
            aoMudar={(v) =>
              mudar({
                termino:
                  v === "data"
                    ? { tipo: "data", data: termino.data ?? inicio }
                    : v === "vezes"
                      ? { tipo: "vezes", vezes: termino.vezes ?? 4 }
                      : { tipo: "nunca" },
              })
            }
          />
        )}
      </Campo>
      {termino.tipo === "data" ? (
        <Campo rotulo="Termina em">
          {(a) => (
            <input
              {...a}
              type="date"
              min={inicio}
              value={termino.data ?? ""}
              onChange={(e) => mudar({ termino: { tipo: "data", data: e.target.value } })}
            />
          )}
        </Campo>
      ) : termino.tipo === "vezes" ? (
        <Campo rotulo="Quantidade de vezes">
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              value={String(termino.vezes ?? 1)}
              onChange={(e) =>
                mudar({
                  termino: {
                    tipo: "vezes",
                    vezes: Math.min(999, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)),
                  },
                })
              }
            />
          )}
        </Campo>
      ) : null}
    </>
  );
}
