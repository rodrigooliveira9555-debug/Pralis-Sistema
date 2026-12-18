import { site } from "../../site/globais.ts";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as RP from "../pessoas/regras.ts";
import type { ControlePeriodo } from "./controle.ts";
import { textoDoAviso, type LinhaExperiencia } from "./experiencia.ts";
import * as R from "./regras.ts";

// "Para fazer agora" do DES - Período de Teste (16/12/2026, o molde de DES - Exames Ocupacionais; Gusto e Rippling: só a próxima
// tarefa em destaque): uma linha por prazo que pede a decisão do DP (abre o período, com Aprovar e Não aprovar), uma por contrato de
// experiência perto do fim da etapa (abre DES - Contrato de Trabalho na pessoa) e quem já pode começar (abre o lançamento). Antes: o
// resumo de seis números e os avisos soltos, cada um com o próprio botão.

const abrirContrato = (id: string) => site().showContracts?.({ personId: id });

export function ParaFazerAgora({ ctl, exp }: { ctl: ControlePeriodo; exp: LinhaExperiencia[] }) {
  const { P } = ctl;
  const decidir = P.trialAlerts();
  const vencendo = exp.filter((l) => l.s.aviso);
  const podem = P.get().people.filter((p) => !p.demo && !p.trial && R.elegivel(P, p));
  const nada = !decidir.length && !vencendo.length && !podem.length;
  return (
    <SecaoLista titulo="Para fazer agora">
      {decidir.map(({ p, info }) => (
        <LinhaLista
          key={"decidir-" + p.id}
          icone="alerta"
          titulo={p.name}
          texto={info.alert || info.text}
          rotulo={"Registrar a decisão do período de teste de " + p.name}
          aoClicar={() => ctl.verDetalhes(p)}
          direita={<span className="pill p-red">Decidir</span>}
        />
      ))}
      {vencendo.map(({ p, s }) => (
        <LinhaLista
          key={"exp-" + p.id}
          icone="contrato"
          titulo={p.name + " — contrato de experiência"}
          texto={textoDoAviso(s)}
          rotulo={"Abrir o contrato de experiência de " + p.name}
          aoClicar={() => abrirContrato(p.id)}
          direita={<span className="pill p-yellow">Contrato</span>}
        />
      ))}
      {podem.length ? (
        <LinhaLista
          icone="pessoa"
          titulo="Podem começar o período"
          texto={RP.algunsNomes(podem.map((p) => p.name)) + ": exame admissional APTO e nenhum período registrado."}
          rotulo="Registrar período de teste de quem já pode começar"
          aoClicar={ctl.novo}
          direita={<Numero valor={podem.length} />}
        />
      ) : null}
      {nada ? (
        <LinhaLista
          icone="ok"
          titulo="Nada para fazer agora"
          texto="Nenhum prazo pede decisão, nenhum contrato de experiência está perto do fim e ninguém espera o período."
        />
      ) : null}
    </SecaoLista>
  );
}
