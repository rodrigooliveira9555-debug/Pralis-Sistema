import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { Controle } from "../checklist/tipos.ts";
import type { Resumo } from "../checklist/regras.ts";
import { podeAtivar } from "../colaboradores/regras.ts";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { Barra } from "./Pecas.tsx";
import * as R from "./regras.ts";

// DES - Admissão / Contratação enriquecida (10/12/2026, pedido do Marco): o resumo em números no alto e, acima do checklist de cada
// pessoa, a etapa em que ela está e o prazo do período de teste em barra. Tudo lido das etapas que o site já calcula (dist/people.js)
// e do checklist do servidor; nada novo é gravado.

export function ResumoAdmissao({
  pessoas,
  abertas,
  ctl,
}: {
  pessoas: Pessoa[];
  abertas: { p: Pessoa; r: Resumo }[];
  ctl: Controle;
}) {
  const { P } = ctl;
  const c = R.resumoDoChecklist(abertas);
  const candidatos = pessoas.filter((p) => p.status === "CANDIDATO");
  const periodo = R.resumoDoPeriodo(
    candidatos.filter((p) => p.trial),
    (p) => P.trialInfo(p),
    hoje(),
  );
  const prontos = candidatos.filter((p) => podeAtivar(P, p));
  const nomes = (l: Pessoa[]) => R.algunsNomes(l.map((p) => p.name));
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="pessoas"
        titulo="Admissões em aberto"
        texto={
          R.plural(c.itensAbertos, "item pendente", "itens pendentes") +
          " no checklist · " +
          R.plural(candidatos.length, "candidato em admissão", "candidatos em admissão") +
          "."
        }
        direita={<Numero valor={c.abertas} />}
      />
      <LinhaLista
        icone="pessoa"
        titulo="Itens sem responsável"
        texto={c.semDono ? "De " + nomes(c.semDonoPessoas) + "." : "Toda pendência tem responsável."}
        direita={<Numero valor={c.semDono} alerta={c.semDono > 0} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Prazos vencidos"
        texto={c.vencidos ? "De " + nomes(c.comVencido) + "." : "Nenhum prazo vencido."}
        direita={<Numero valor={c.vencidos} alerta={c.vencidos > 0} />}
      />
      <LinhaLista
        icone="relogio"
        titulo="Período de teste aguardando decisão"
        texto={
          (periodo.decidir.length ? nomes(periodo.decidir) + ". " : "") +
          (periodo.terminando.length
            ? R.plural(periodo.terminando.length, "termina", "terminam") + " em até " + R.PERTO + " dias."
            : periodo.andamento.length
              ? R.plural(periodo.andamento.length, "período em andamento", "períodos em andamento") + "."
              : "Nenhum período em andamento.")
        }
        direita={<Numero valor={periodo.decidir.length} alerta={periodo.decidir.length > 0} />}
      />
      <LinhaLista
        icone="ok"
        titulo="Prontos para ativar"
        texto={
          prontos.length
            ? nomes(prontos) + ". A ativação é feita em DES - Cadastro Colaborador."
            : "Ninguém com todas as etapas feitas aguardando a ativação."
        }
        direita={
          <>
            <Numero valor={prontos.length} />
            {prontos.length ? (
              <button
                className="btn secondary"
                type="button"
                aria-label="Abrir DES - Cadastro Colaborador"
                title="Abrir DES - Cadastro Colaborador"
                onClick={() => site().showCollaborators?.({ tab: "list" })}
              >
                Abrir
              </button>
            ) : null}
          </>
        }
      />
    </SecaoLista>
  );
}

/** Acima do checklist: a etapa em que a pessoa está e o prazo do período de teste (o "prazo da experiência" que o sistema tem). */
export function TopoAdmissao({ pessoa: p, ctl }: { pessoa: Pessoa; ctl: Controle }) {
  const { P } = ctl;
  const atual = R.etapaAtual(P.stages(p));
  const t = p.trial;
  const info = P.trialInfo(p);
  const alerta = info?.kind === "ended" || info?.kind === "today";
  return (
    <SecaoLista titulo={"Andamento de " + p.name}>
      <LinhaLista
        icone="lista"
        titulo={p.status === "ATIVO" ? "Colaborador ativo" : "Etapa atual: " + (atual?.label ?? "—")}
        texto={
          p.status === "ATIVO"
            ? "Ativado" +
              (p.activatedAt ? " em " + dataBR(p.activatedAt.slice(0, 10)) : "") +
              (ctl.resumo(p).completo ? ". Admissão regularizada." : ". Falta regularizar o checklist.")
            : atual?.text
        }
      />
      <LinhaLista
        icone="calendario"
        titulo="Período de teste"
        texto={
          t
            ? dataBR(t.start) + " a " + dataBR(t.end) + " · " + (info?.text ?? t.status)
            : "Ainda não registrado. O período começa depois do Exame Admissional APTO."
        }
        direita={
          t && !t.decision && t.status !== "Cancelado" ? (
            <Barra
              feitos={R.diasPassados(t, hoje())}
              total={t.days}
              rotulo={"Dias do período de teste de " + p.name}
              texto={R.diasPassados(t, hoje()) + " de " + t.days + " dias"}
            />
          ) : t ? (
            <Numero valor={info?.text ?? t.status} />
          ) : undefined
        }
      />
      {alerta && info?.alert ? (
        <LinhaLista
          icone="alerta"
          titulo="Decisão do DP"
          texto={<span className="compras-alerta-texto">{info.alert}</span>}
        />
      ) : null}
    </SecaoLista>
  );
}
