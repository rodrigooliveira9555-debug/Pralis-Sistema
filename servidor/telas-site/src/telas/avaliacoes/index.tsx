import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { abrirVisaoGeral } from "../../site/atalhos.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { criarNavegacao, type Navegacao, type Passo } from "./controle.ts";
import { Criterios } from "./Criterios.tsx";
import { ler, leituraFalhou, PONTE } from "./dados.ts";
import { Ambiente, Equipe, Individual, Inicio, Produto, Servico } from "./Escolhas.tsx";
import { Geral } from "./Geral.tsx";
import { Resultado } from "./Resultado.tsx";
import { Detalhe, Salvas } from "./Salvas.tsx";

// Avaliações (23/12/2026, antes dist/avaliacoes.js), no quadro Agenda do menu: esboço funcional com Individual, Equipe (Produto,
// Ambiente e Serviço), Geral e as salvas; "Avaliação do setor" é a tela ao lado (telas/avaliacao-setor, no servidor). Publica
// window.showAvaliacoes, que o menu chama, e window.CicluzAvaliacoes, lida pela Ficha do colaborador e pelas Ocorrências. E a tela
// reservada de Entrevistas (window.showEntrevistas).

const TITULO = "Avaliações";
const DIRETAS = ["individual", "equipe", "geral", "salvas"] as const;

export function montarAvaliacoes() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzUniformUI) return;
  ler();
  const nav = criarNavegacao(
    () => pecas.normalizeHeaderActions(vista.view),
    () => abrirVisaoGeral(),
  );
  const vista = criarVista(pecas, {
    viewId: "avaliacoes-view",
    titulo: TITULO,
    tituloCurto: TITULO,
    grupo: TITULO,
    caminho: "Agenda · " + TITULO,
    voltar: () => nav.voltar(),
  });
  flushSync(() => createRoot(vista.corpo).render(<Tela nav={nav} />));

  site().CicluzAvaliacoes = PONTE;
  site().showAvaliacoes = (qual) => {
    vista.mostrar();
    pecas.pessoas.load();
    ler();
    nav.recomecar({ tela: "inicio" });
    const direta = DIRETAS.find((t) => t === qual);
    if (direta) nav.ir({ tela: direta });
  };
  montarEntrevistas(pecas);
}

function Tela({ nav }: { nav: Navegacao }) {
  const { chave, passo } = useLoja(nav.loja);
  if (!passo) return null;
  return (
    <>
      {leituraFalhou() ? (
        <p className="people-alert">
          Não foi possível ler as avaliações salvas neste navegador. Nada será gravado para não sobrescrever os dados.
        </p>
      ) : null}
      <Conteudo key={chave} nav={nav} passo={passo} />
    </>
  );
}
const TELAS = {
  inicio: Inicio,
  individual: Individual,
  equipe: Equipe,
  produto: Produto,
  ambiente: Ambiente,
  servico: Servico,
  geral: Geral,
  salvas: Salvas,
};
function Conteudo({ nav, passo }: { nav: Navegacao; passo: Passo }) {
  if (passo.tela === "criterios") return <Criterios nav={nav} contexto={passo.contexto} />;
  if (passo.tela === "resultado") return <Resultado nav={nav} contexto={passo.contexto} respostas={passo.respostas} />;
  if (passo.tela === "detalhe") return <Detalhe nav={nav} id={passo.id} />;
  const T = TELAS[passo.tela];
  return <T nav={nav} />;
}

/** A aba de Entrevista saiu do fluxo de admissão em 04/11/2026 (o Cadastro Simples começa o fluxo). O item do menu só reserva o lugar. */
function montarEntrevistas(pecas: NonNullable<ReturnType<typeof pecasDoSite>>) {
  const vista = criarVista(pecas, {
    viewId: "entrevistas-view",
    titulo: "Entrevistas",
    tituloCurto: "Entrevistas",
    grupo: "Entrevistas",
    caminho: "Agenda · Entrevistas",
    voltar: () => abrirVisaoGeral(),
  });
  flushSync(() =>
    createRoot(vista.corpo).render(
      <div className="form-note">
        Tela reservada. A Entrevista deixou de ser uma etapa da admissão (o fluxo começa no Cadastro Simples) e ainda
        não há definição do que este espaço terá. Aguardando as orientações do Rodrigo; nenhum cadastro foi duplicado.
      </div>,
    ),
  );
  site().showEntrevistas = () => {
    vista.mostrar();
    pecas.normalizeHeaderActions(vista.view);
  };
}
