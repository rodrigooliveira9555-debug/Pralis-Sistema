import { useState } from "react";
import type { PlanoResposta } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { Atalho, ComoFunciona } from "../../componentes/PainelDaTela.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as A from "../../site/atalhos.ts";
import { resumoDoPlano } from "./regras.ts";

// Topo do DES - Plano de Cargos (10/12/2026, pedido do Marco: telas do DP mais ricas, no molde do PGR): o passo a passo, com atalho
// para cada tela ligada, e o Resumo em números (âmbar no que pede atenção). Só leitura: nada aqui muda salário nem posto.

export function PassoAPasso({ vazio }: { vazio: boolean }) {
  const [aberto, setAberto] = useState<boolean | null>(null);
  const mostrar = aberto ?? vazio;
  return (
    <ComoFunciona
      id="plano-como-funciona"
      aberto={mostrar}
      alternar={() => setAberto(!mostrar)}
      passos={[
        {
          icone: "pessoa",
          titulo: "Tenha os cargos de cada degrau",
          texto:
            "Cada degrau é um cargo do cadastro (ex.: Padeiro I, Padeiro II). Cargo novo se cria em Cargos C/Salários.",
          atalho: <Atalho rotulo="Abrir Cargos C/Salários" abrir={A.abrirCargos()} />,
        },
        {
          icone: "dinheiro",
          titulo: "O salário vem da Atualização Salários",
          texto:
            "O salário de cada degrau é o do cargo, pela vigência. A faixa da carreira só avisa quando ele sai dela.",
          atalho: <Atalho rotulo="Abrir Atualização Salários" abrir={A.abrirAtualizacaoSalarios()} />,
        },
        {
          icone: "escada",
          titulo: "Monte a carreira",
          texto:
            '"Nova carreira": os degraus em ordem, a faixa de referência e a regra para chegar (meses, treinamentos, nota).',
        },
        {
          icone: "pessoas",
          titulo: "Veja quem pode subir",
          texto:
            "A lista no fim só sugere. Para subir, troque o posto da pessoa no Cadastro Simples e avise o DP da ConPlus.",
          atalho: <Atalho rotulo="Abrir Cadastro Colaborador" abrir={A.abrirColaboradores()} />,
        },
      ]}
    />
  );
}

export function Resumo({ d }: { d: PlanoResposta }) {
  const r = resumoDoPlano(d);
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="escada"
        titulo="Carreiras ativas"
        texto={
          r.degraus +
          (r.degraus === 1 ? " degrau" : " degraus") +
          (r.desativadas ? " · " + r.desativadas + " desativada(s)" : "")
        }
        direita={<Numero valor={r.ativas} />}
      />
      <LinhaLista
        icone="pessoa"
        titulo="Cargos numa carreira"
        texto={
          r.foraDeCarreira.length
            ? "Sem carreira: " + r.nomesForaDeCarreira
            : "Todos os cargos ativos estão em alguma carreira."
        }
        direita={<Numero valor={r.cargosEmCarreira + " de " + d.cargos.length} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Salário fora da faixa"
        texto={r.foraDaFaixa.length ? r.nomesForaDaFaixa : "Todo degrau com faixa tem o salário dentro dela."}
        direita={<Numero valor={r.foraDaFaixa.length} alerta={r.foraDaFaixa.length > 0} />}
      />
      <LinhaLista
        icone="pessoas"
        titulo="Pessoas nas carreiras"
        texto={
          r.aptas
            ? r.aptas + (r.aptas === 1 ? " cumpre" : " cumprem") + " a regra do próximo degrau (só sugestão)."
            : "Ninguém cumpre a regra do próximo degrau agora."
        }
        direita={<Numero valor={r.pessoas} />}
      />
    </SecaoLista>
  );
}
