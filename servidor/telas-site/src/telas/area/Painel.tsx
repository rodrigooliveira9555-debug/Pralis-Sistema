import { useEffect, useState } from "react";
import { ocupadasPorPosto } from "@cicluz/shared/dp/lotacao.ts";
import { lerPessoasEVagas } from "../../api/vagas.ts";
import { Atalho, ComoFunciona } from "../../componentes/PainelDaTela.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as A from "../../site/atalhos.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControleArea } from "./controle.ts";
import * as R from "./regras.ts";
import type { PecasDaArea } from "./site.ts";

// Topo da DES - Área / Setor (10/12/2026, pedido do Marco: telas do DP mais ricas): o passo a passo com atalhos, o Resumo da árvore
// (áreas, setores e subsetores: o 3º e o 4º nível se chamam Subsetor, Rodrigo 30/11/2026) e, por área, as vagas e pessoas dos lugares de baixo (as mesmas rotas do Quadro de Lotação).
// Só leitura: a árvore continua sendo mudada na lista logo abaixo.

type Vagas = { tipo: "lendo" } | { tipo: "pronto"; areas: R.DaArea[] } | { tipo: "falha"; erro: string };

export function Painel({
  ctl,
  p,
  refTopo,
}: {
  ctl: ControleArea;
  p: PecasDaArea;
  refTopo: (n: HTMLElement | null) => void;
}) {
  const e = useLoja(ctl.loja);
  const [aberto, setAberto] = useState<boolean | null>(null);
  const [lido, setLido] = useState<
    | { postos: { id: string; localId: string; vagasPrevistas: number }[]; ocupadas: Map<string, number> }
    | { erro: string }
    | null
  >(null);
  useEffect(() => {
    let vivo = true;
    void lerPessoasEVagas().then((r) => {
      if (!vivo) return;
      setLido(
        r.dados
          ? { postos: r.dados.postos.postos, ocupadas: ocupadasPorPosto(r.dados.colaboradores) }
          : { erro: r.erro },
      );
    });
    return () => void (vivo = false);
  }, []);
  void e.geracao; // a árvore é lida de novo a cada mudança (geração)
  const arvore = p.L.arvore();
  const { porNivel, inativos } = R.contarNiveis(arvore);
  const vagas: Vagas = !lido
    ? { tipo: "lendo" }
    : "erro" in lido
      ? { tipo: "falha", erro: lido.erro }
      : { tipo: "pronto", areas: R.porArea(arvore, lido.postos, lido.ocupadas) };
  const mostrar = aberto ?? !arvore.length;
  const semCargo =
    vagas.tipo === "pronto"
      ? vagas.areas.filter((a) => !a.inativa).flatMap((a) => a.semCargo.map((s) => a.nome + " › " + s))
      : [];
  const subsetores = (porNivel[2] ?? 0) + (porNivel[3] ?? 0);
  const nivel = (i: number, um: string, varios: string) => porNivel[i] + " " + (porNivel[i] === 1 ? um : varios);
  return (
    <div className="area-painel" ref={refTopo}>
      <ComoFunciona
        id="area-como-funciona"
        aberto={mostrar}
        alternar={() => setAberto(!mostrar)}
        passos={[
          {
            icone: "setor",
            titulo: "Monte a árvore em quatro níveis",
            texto:
              'Área › Setor › Subsetor › Subsetor. "+ Nova área" no topo e o "+" de cada linha cria o nível de baixo; o ⠿ arrasta (ou setas).',
          },
          {
            icone: "pessoa",
            titulo: "Ponha os cargos nos setores, com as vagas",
            texto:
              "No Organograma Multifuncional, cada setor e subsetor recebe os cargos, o horário e as vagas previstas.",
            atalho: <Atalho rotulo="Abrir Organograma" abrir={A.abrirOrganograma()} />,
          },
          {
            icone: "pessoas",
            titulo: "Confira quem ocupa cada vaga",
            texto: "O Quadro de Lotação mostra, lugar por lugar, as vagas previstas e as pessoas de cada posto.",
            atalho: <Atalho rotulo="Abrir Quadro de Lotação" abrir={A.abrirQuadroLotacao()} />,
          },
          {
            icone: "alerta",
            titulo: "Excluir leva o que está embaixo",
            texto:
              "Ao excluir um lugar, o que está nele vai para outro do mesmo nível; o Histórico de transferências guarda tudo.",
          },
        ]}
      />
      {arvore.length ? (
        <SecaoLista titulo="Resumo">
          <LinhaLista
            icone="setor"
            titulo="Áreas"
            texto={
              [nivel(1, "setor", "setores"), subsetores + (subsetores === 1 ? " subsetor" : " subsetores")].join(
                " · ",
              ) + (inativos ? " · " + inativos + (inativos === 1 ? " inativo" : " inativos") : "")
            }
            direita={<Numero valor={porNivel[0]!} />}
          />
          <LinhaLista
            icone="pessoas"
            titulo="Pessoas nas vagas"
            texto={
              vagas.tipo === "lendo"
                ? "Lendo as vagas…"
                : vagas.tipo === "falha"
                  ? vagas.erro
                  : "Colaboradores ativos nos postos de todas as áreas."
            }
            direita={
              vagas.tipo === "pronto" ? (
                <Numero
                  valor={
                    vagas.areas.reduce((t, a) => t + a.pessoas, 0) +
                    " de " +
                    vagas.areas.reduce((t, a) => t + a.previstas, 0)
                  }
                />
              ) : null
            }
          />
          {vagas.tipo === "pronto" ? (
            <LinhaLista
              icone="alerta"
              titulo="Setores sem cargo"
              texto={
                semCargo.length
                  ? R.algunsNomes(semCargo) + ". Ponha os cargos no Organograma."
                  : "Todos os setores ativos têm cargo com vaga."
              }
              direita={<Numero valor={semCargo.length} alerta={semCargo.length > 0} />}
            />
          ) : null}
        </SecaoLista>
      ) : null}
      {vagas.tipo === "pronto" && vagas.areas.length ? (
        <SecaoLista
          titulo="Vagas e pessoas por área"
          contagem={{ total: vagas.areas.length, um: "área", varios: "áreas" }}
        >
          {vagas.areas.map((a) => (
            <LinhaLista
              key={a.id}
              icone="setor"
              titulo={a.nome + (a.inativa ? " (inativa)" : "")}
              texto={
                a.postos +
                (a.postos === 1 ? " posto" : " postos") +
                " em " +
                a.lugares +
                (a.lugares === 1 ? " lugar" : " lugares") +
                (a.faltam ? " · faltam " + a.faltam : "") +
                (a.acima ? " · " + a.acima + " acima" : "")
              }
              direita={<Numero valor={a.pessoas + " de " + a.previstas} alerta={a.faltam > 0 || a.acima > 0} />}
            />
          ))}
        </SecaoLista>
      ) : null}
    </div>
  );
}
