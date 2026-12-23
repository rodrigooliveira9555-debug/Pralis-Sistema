import { useLayoutEffect, useRef, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { emMemoria, ler, registrarDias } from "./dados.ts";
import * as E from "./escala.ts";
import type { MudarEscala } from "./Escala.tsx";
import { NAO_SALVOU } from "./Pecas.tsx";
import { diaDaSemana, diasDaSemana, horasTexto, nomeDaVaga, NOMES_DOS_DIAS, somarDias, VAGAS } from "./regras.ts";
import type { InfoDoDia, Situacao, Vaga } from "./tipos.ts";

// A semana do colaborador para preencher. O que está na tela só vira registro no Salvar semana; dia igual ao que já estava lançado não
// gera registro novo.

type Linha = { trabalha: "" | "1" | "0"; vaga: Vaga };
const linhaDe = (i: InfoDoDia): Linha => ({ trabalha: i.work == null ? "" : i.work ? "1" : "0", vaga: i.slot });

export function Semana({ p, dia, recado, mudar }: { p: Pessoa; dia: string; recado: string; mudar: MudarEscala }) {
  const dias = diasDaSemana(dia);
  // Como cada dia estava quando a semana foi desenhada: é o "antes" do histórico.
  const [antes] = useState(() => dias.map((x) => E.infoDoDia(emMemoria(), p.id, x)));
  const [linhas, setLinhas] = useState(() => antes.map(linhaDe));
  const notas = useRef<(HTMLInputElement | null)[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState(recado);
  const [historico, setHistorico] = useState(false);
  useLayoutEffect(() => {
    antes.forEach((i, n) => {
      if (notas.current[n]) notas.current[n].value = i.note || "";
    });
  }, [antes]);

  const d = emMemoria();
  const horario = (n: number, vaga: Vaga) => E.horarioDaVaga(d, p.id, dias[n]!, vaga);
  const minutos = (n: number) => {
    const l = linhas[n]!;
    return l.trabalha === "1" ? E.minutosDoHorario(horario(n, l.vaga)) : 0;
  };
  const trocar = (n: number, parte: Partial<Linha>) =>
    setLinhas((ls) => ls.map((l, i) => (i === n ? { ...l, ...parte } : l)));

  function copiarAnterior() {
    const daAnterior = diasDaSemana(somarDias(dia, -7)).map((x) => E.infoDoDia(emMemoria(), p.id, x));
    setLinhas(daAnterior.map((i, n) => ({ ...linhaDe(i), vaga: horario(n, i.slot) ? i.slot : "main" })));
    daAnterior.forEach((i, n) => {
      if (notas.current[n]) notas.current[n].value = i.note || "";
    });
    setAviso("Semana anterior copiada para o formulário. Revise e salve: nada foi gravado ainda.");
  }
  function salvar() {
    setErro("");
    setAviso("");
    ler();
    const erros = linhas.flatMap((l, n) => {
      if (l.trabalha === "") return [dataBR(dias[n]) + ": escolha Trabalha ou Folga."];
      if (l.trabalha === "1" && !E.horarioDaVaga(emMemoria(), p.id, dias[n]!, l.vaga))
        return [dataBR(dias[n]) + ": " + nomeDaVaga(l.vaga) + " não cadastrado para este colaborador."];
      return [];
    });
    if (erros.length) return setErro(erros.join(" "));
    const mudados = registrarDias(
      p.id,
      linhas.map((l, n) => ({
        date: dias[n]!,
        before: antes[n]!,
        after: {
          work: l.trabalha === "1",
          slot: l.trabalha === "1" ? l.vaga : "main",
          note: notas.current[n]?.value.trim() ?? "",
        },
      })),
    );
    if (mudados === null) return setErro(NAO_SALVOU);
    mudar({
      recado: mudados
        ? "Semana salva (" + mudados + " dia(s) registrado(s)). Os registros anteriores ficam no histórico."
        : "Nada mudou nesta semana.",
    });
  }

  const quantos = (t: Linha["trabalha"]) => linhas.filter((l) => l.trabalha === t).length;
  const total = linhas.reduce((t, _, n) => t + (minutos(n) || 0), 0);
  return (
    <>
      {E.vigente(d, p.id, dia).shift ? null : (
        <p className="people-alert">
          Este colaborador não tem Horário / Escala vinculado nesta semana. Vincule em Saídas · Despesas › Lançamentos
          Colaboradores → DES - Lançamento de Horário / Escala antes de lançar dias de trabalho.
        </p>
      )}
      <div className="uniforms-table-wrap">
        <Tabela cabecalho={["Dia", "Situação", "Horário", "Observação", "Jornada"]}>
          {dias.map((x, n) => {
            const l = linhas[n]!,
              feriado = antes[n]!.holiday;
            return (
              <tr key={x}>
                <td>
                  {NOMES_DOS_DIAS[diaDaSemana(x)] + " " + dataBR(x).slice(0, 5)}
                  {feriado ? (
                    <>
                      <br />
                      <small>{"Feriado: " + feriado.name}</small>
                    </>
                  ) : null}
                </td>
                <td>
                  <select
                    aria-label={"Situação em " + dataBR(x)}
                    value={l.trabalha}
                    onChange={(e) => trocar(n, { trabalha: e.currentTarget.value as Linha["trabalha"] })}
                  >
                    {antes[n]!.work == null || l.trabalha === "" ? <option value="">Escolher</option> : null}
                    <option value="1">Trabalha</option>
                    <option value="0">Folga</option>
                  </select>
                </td>
                <td>
                  <select
                    aria-label={"Horário em " + dataBR(x)}
                    disabled={l.trabalha !== "1"}
                    value={l.vaga}
                    onChange={(e) => trocar(n, { vaga: e.currentTarget.value as Vaga })}
                  >
                    {VAGAS.map(([vaga, nome]) => {
                      const h = horario(n, vaga);
                      return (
                        <option key={vaga} value={vaga} disabled={!h}>
                          {nome + (h ? " · " + h.shift.start + " às " + h.shift.end : " · não cadastrado")}
                        </option>
                      );
                    })}
                  </select>
                </td>
                <td>
                  <input
                    ref={(i) => {
                      notas.current[n] = i;
                    }}
                    aria-label={"Observação em " + dataBR(x)}
                    maxLength={120}
                  />
                </td>
                <td className="uniforms-num">{l.trabalha === "1" ? horasTexto(minutos(n)) : "—"}</td>
              </tr>
            );
          })}
        </Tabela>
      </div>
      <p className="profiles-note" aria-live="polite">
        {"Total da semana: " +
          horasTexto(total) +
          " · " +
          quantos("1") +
          " dia(s) de trabalho, " +
          quantos("0") +
          " folga(s)."}
      </p>
      <div className="people-banner-tools">
        <Botao secundario onClick={copiarAnterior}>
          Copiar semana anterior
        </Botao>
        <Botao onClick={salvar}>Salvar semana</Botao>
        <Botao secundario onClick={() => setHistorico(true)}>
          Histórico de alterações
        </Botao>
      </div>
      <p className="uniforms-wide profiles-error" role="alert">
        {erro}
      </p>
      <p className="uniforms-wide profiles-note" role="status">
        {aviso}
      </p>
      {historico ? <HistoricoDaEscala p={p} aoFechar={() => setHistorico(false)} /> : null}
    </>
  );
}

const textoDaSituacao = (s: Situacao) =>
  s.work == null ? "Sem escala" : s.work ? "Trabalha (" + nomeDaVaga(s.slot) + ")" : "Folga";

/** O antes e o depois de cada dia lançado (os 200 mais novos). */
function HistoricoDaEscala({ p, aoFechar }: { p: Pessoa; aoFechar: () => void }) {
  const lista = emMemoria()
    .dayLog.filter((x) => x.personId === p.id)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 200);
  return (
    <Janela titulo={"Histórico da escala — " + p.name} aoFechar={aoFechar}>
      {lista.length ? (
        <div className="uniforms-table-wrap">
          <Tabela cabecalho={["Registrado em", "Data", "Antes", "Depois", "Por"]}>
            {lista.map((x) => (
              <tr key={x.id}>
                <td>{dataBR(x.at.slice(0, 10)) + " " + x.at.slice(11, 16)}</td>
                <td>{dataBR(x.date)}</td>
                <td>{(x.before.explicit ? "" : "Padrão do modelo: ") + textoDaSituacao(x.before)}</td>
                <td>{textoDaSituacao(x.after) + (x.after.note ? " · " + x.after.note : "")}</td>
                <td>{x.by || "—"}</td>
              </tr>
            ))}
          </Tabela>
        </div>
      ) : (
        <p className="profiles-note">Nenhuma alteração registrada.</p>
      )}
    </Janela>
  );
}
