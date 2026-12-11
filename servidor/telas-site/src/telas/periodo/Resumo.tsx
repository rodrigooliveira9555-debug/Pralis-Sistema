import type { CicluzPeople, Pessoa } from "../../site/globais.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import * as RP from "../pessoas/regras.ts";
import * as R from "./regras.ts";
import type { LinhaExperiencia } from "./experiencia.ts";

// Resumo em números do DES - Período de Teste (10/12/2026, pedido do Marco): o que pede decisão do DP, o que termina nos próximos
// dias, o que está em andamento, os decididos e quem já pode começar. Só conta o que o site calcula (trialInfo de dist/people.js).

export function ResumoPeriodo({
  P,
  r,
  todos,
  exp,
}: {
  P: CicluzPeople;
  r: RP.ResumoPeriodo;
  todos: Pessoa[];
  exp: LinhaExperiencia[];
}) {
  const vencendo = exp.filter((l) => l.s.aviso);
  const nomes = (l: Pessoa[]) => RP.algunsNomes(l.map((p) => p.name));
  const semPeriodo = P.get().people.filter((p) => !p.demo && !p.trial && R.elegivel(P, p));
  const andamento = r.andamento.length + r.aguardando.length;
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="alerta"
        titulo="Aguardando decisão do DP"
        texto={
          r.decidir.length
            ? "O prazo terminou: registre a decisão no aviso de cada pessoa, logo abaixo."
            : "Nenhum prazo encerrado sem decisão."
        }
        direita={<Numero valor={r.decidir.length} alerta={r.decidir.length > 0} />}
      />
      <LinhaLista
        icone="relogio"
        titulo={"Terminam em até " + RP.PERTO + " dias"}
        texto={r.terminando.length ? nomes(r.terminando) + "." : "Nenhum período termina nesta semana."}
        direita={<Numero valor={r.terminando.length} />}
      />
      <LinhaLista
        icone="calendario"
        titulo="Em andamento"
        texto={
          andamento
            ? RP.plural(r.andamento.length, "em andamento", "em andamento") +
              (r.aguardando.length
                ? " · " + RP.plural(r.aguardando.length, "aguardando início", "aguardando início")
                : "") +
              "."
            : "Nenhum período em andamento."
        }
        direita={<Numero valor={andamento} />}
      />
      <LinhaLista
        icone="ok"
        titulo="Decididos"
        texto={
          RP.plural(r.aprovados.length, "aprovado", "aprovados") +
          " · " +
          RP.plural(r.reprovados.length, "não aprovado", "não aprovados") +
          " · " +
          RP.plural(r.cancelados.length, "cancelado", "cancelados") +
          ` (de ${RP.plural(todos.length, "período registrado", "períodos registrados")}).`
        }
        direita={<Numero valor={r.aprovados.length + r.reprovados.length + r.cancelados.length} />}
      />
      <LinhaLista
        icone="contrato"
        titulo="Experiência vencendo"
        texto={
          vencendo.length
            ? nomes(vencendo.map((l) => l.p)) +
              ": a etapa do contrato de experiência termina logo. Veja o aviso de cada um."
            : "Nenhum contrato de experiência perto do fim da etapa."
        }
        direita={<Numero valor={vencendo.length} alerta={vencendo.length > 0} />}
      />
      <LinhaLista
        icone="pessoa"
        titulo="Podem começar"
        texto={
          semPeriodo.length
            ? nomes(semPeriodo) +
              ": exame admissional APTO e nenhum período registrado. Use Lançamento de Período de Teste."
            : "Nenhum candidato com exame APTO esperando o período."
        }
        direita={<Numero valor={semPeriodo.length} />}
      />
    </SecaoLista>
  );
}
