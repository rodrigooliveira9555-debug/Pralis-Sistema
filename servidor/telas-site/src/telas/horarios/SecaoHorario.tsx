import { useState, type RefObject } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { abrirEscalaIndividual, abrirLancamentoHorario } from "../../site/atalhos.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { Termos } from "../colaboradores/Pecas.tsx";
import { emMemoria, ler } from "./dados.ts";
import * as E from "./escala.ts";
import { horasTexto, textoDaFolga, textoDoIntervalo, textoDoModelo, textoDosDias } from "./regras.ts";

/** Seção "Horário e escala" da ficha do colaborador: o que vale hoje, o que está programado e as exceções recentes.
 * secao: onde a ficha encaixa as Documentações, que ainda são um nó pronto do site. */
export function SecaoHorario({ p, secao }: { p: Pessoa; secao: RefObject<HTMLElement | null> }) {
  // A ficha é um retrato de quando abriu: lê o documento uma vez.
  const [d] = useState(() => {
    ler();
    return emMemoria();
  });
  const dia = hoje();
  const v = E.vigente(d, p.id, dia);
  const m = v.jornada,
    antigo = E.nomeDoAntigo(v),
    desde = v.shiftLink || v.scaleLink;
  const excecoes = d.exceptions
    .filter((x) => x.personId === p.id && !x.cancelledAt)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const horarioAntigo = [
    v.scale ? textoDosDias(v.scale.days) : "",
    v.shift ? v.shift.start + " às " + v.shift.end : "",
  ];
  return (
    <section ref={secao} className="profiles-section jornada-file-section">
      <h3>Horário e escala</h3>
      <Termos
        linhas={[
          ["Cargo", p.jobName],
          ["Setor", p.sector],
          ["Horário / Escala", m?.name ?? (antigo && antigo + " (cadastro antigo)")],
          ["Dias e horário", m ? textoDoModelo(m) : horarioAntigo.filter(Boolean).join(" · ")],
          ["Folga", v.scale ? textoDaFolga(v.scale.days) : ""],
          [
            "Intervalo",
            v.shift
              ? textoDoIntervalo(v.breakStart, v.breakEnd) + (v.ownBreak ? " · individual" : " · do cadastro")
              : "",
          ],
          ["Jornada da semana", v.weekNet != null ? horasTexto(v.weekNet) : ""],
          ["Desde", desde ? dataBR(desde.from) : ""],
        ]}
      />
      {E.vinculosFuturos(d, p.id, "jornada", dia).map((l) => (
        <p key={l.id} className="profiles-note">
          {'Programado: horário / escala "' +
            (E.cadastroDoVinculo(d, l)?.name || "—") +
            '" a partir de ' +
            dataBR(l.from) +
            "."}
        </p>
      ))}
      {excecoes.length ? (
        <p className="profiles-note">
          {"Folgas e exceções recentes: " + excecoes.map((x) => dataBR(x.date) + " (" + x.kind + ")").join(", ") + "."}
        </p>
      ) : null}
      {p.status === "ATIVO" ? (
        <div className="people-banner-tools">
          <Botao secundario onClick={() => abrirLancamentoHorario()?.()}>
            Vincular horário / escala
          </Botao>
          <Botao secundario onClick={() => abrirEscalaIndividual(p.id)?.()}>
            Escala individual
          </Botao>
        </div>
      ) : null}
    </section>
  );
}
