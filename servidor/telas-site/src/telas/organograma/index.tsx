import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { BotaoTitulo, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { site } from "../../site/globais.ts";
import { Chips } from "../acessos/Pecas.tsx";
import { adotarHorarioNovo } from "../horarios/dados.ts";
import { acoesDe } from "./acoes.ts";
import { arvoreDoMapa, type No } from "./arvore.ts";
import { Barra } from "./Barra.tsx";
import { criarConversao } from "./conversao.ts";
import { lerTudo, type Leitura } from "./dados.ts";
import {
  aoRedesenhar,
  darPasso,
  estado,
  mudarPrefs,
  mudarZoom,
  proximoPasso,
  redesenhar,
  selecionar,
  temArrastados,
  type Visao,
} from "./estado.ts";
import { arrumarSozinho, novoLugar } from "./lugares.ts";
import { MapaDoOrganograma, type Mapa } from "./Mapa.tsx";
import { naOrdemArrastada, posicionar } from "./posicoes.ts";
import { caminho, cores, recebeVinculo, siglaDoNome, temLugares, TITULO, ui, voltar } from "./site.ts";

// DES - Organograma Multifuncional (Rodrigo, 27/11/2026; real e fonte única desde 29/11/2026, PROJECT_BRAIN/11, P-62). Antes:
// dist/compras/organograma-multifuncional.js, removido nesta migração (23/12/2026). O mapa mostra os lugares de DES - Área / Setor; tocar num
// setor abre Cargos, Patrimônio e Produtos; tocar num cargo abre o horário e as pessoas. Duas visões: ORGANOGRAMA e BARRA (o horário de cada
// pessoa no dia). Publica window.CicluzOrganogramaMultifuncional.abrir, chamado pelo menu (base/compras/modulo.ts). A janela e a lista do
// Horário / Escala, que o cartão DES - Horário / Escala também usa, são janela-horario.ts e CartaoHorarios.tsx.

const EXPLICACAO =
  "Tudo vem dos cadastros: aqui só se escolhe e liga. Toque no bloco para expandir um nível (com tudo aberto, recolhe); o + na borda cria um lugar ao lado ou dentro; dois toques abrem o cadastro; segure e arraste para mover no desenho. A Barra mostra o horário de cada pessoa no dia.";
const VISOES: [Visao, string][] = [
  ["organograma", "Organograma"],
  ["barra", "Barra"],
];
const SETAS = '<path d="m7 9 5-5 5 5"/><path d="m7 15 5 5 5-5"/>';
const DESFAZER = '<path d="M4 4v6h6"/><path d="M4 10a8 8 0 1 1 2 6"/>';
const MENOS = '<path d="M5 12h14"/>';
const MAIS = '<path d="M12 5v14M5 12h14"/>';

/** A chave do antigo ambiente de teste fica guardada e só é lida na conversão única dos horários. */
const HORARIOS_DO_TESTE = "cicluz-teste-organograma-multifuncional-v1";
/** Os horários gravados no formato antigo passam para o novo, uma vez só (horarios/dados.ts guarda a cópia e a marca de feito). */
export const converterHorarios = () =>
  adotarHorarioNovo(criarConversao(() => localStorage.getItem(HORARIOS_DO_TESTE), siglaDoNome));

function montarMapa(d: Leitura): Mapa {
  const { abertos, ordem, posicoes, prefs } = estado();
  const arvore = naOrdemArrastada(arvoreDoMapa(d, abertos), ordem);
  const todos = new Map<string, No>();
  const ver = (n: No) => {
    todos.set(n.id, n);
    n.filhos.forEach(ver);
  };
  ver(arvore);
  if (!todos.has(estado().selecionado)) selecionar("raiz");
  return { arvore, todos, desenho: posicionar(arvore, posicoes, prefs.zoom) };
}

export function montarOrganograma() {
  let tela: ReturnType<ReturnType<typeof ui>["criarTela"]> | null = null;
  let raiz: Root | null = null;
  let versao = 0;

  function desenhar(focar: boolean) {
    if (!tela || !raiz) return;
    versao += 1;
    const d = lerTudo();
    const mapa = temLugares() && estado().prefs.visao === "organograma" ? montarMapa(d) : null;
    flushSync(() => raiz!.render(<Organograma d={d} mapa={mapa} versao={versao} />));
    if (focar) tela.body.querySelector<HTMLElement>(".org-mapa-area")?.focus({ preventScroll: true });
  }
  aoRedesenhar(desenhar);

  site().CicluzOrganogramaMultifuncional = {
    abrir() {
      if (!tela) {
        tela = ui().criarTela({
          id: "des-organograma-multifuncional",
          titulo: TITULO,
          caminho: caminho(),
          icone: "cadastro",
          voltar,
          ...cores(),
        });
        ui().atalho(tela, "Nova área", "M12 5v14M5 12h14", () => novoLugar(null), { criar: true });
        raiz = createRoot(tela.body);
      }
      tela.ativar();
      desenhar(false);
    },
  };
}

function Redondo({ rotulo, desenho, acao }: { rotulo: string; desenho: string; acao: () => void }) {
  return (
    <button
      className="shortcut-circle compras-redondo"
      type="button"
      title={rotulo}
      aria-label={rotulo}
      onClick={acao}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenho }} />
    </button>
  );
}

function Organograma({ d, mapa, versao }: { d: Leitura; mapa: Mapa | null; versao: number }) {
  const secao = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    ui().infoDaLista(secao.current!, EXPLICACAO, "organograma-multifuncional");
  }, []);
  const visoes = (
    <Chips
      opcoes={VISOES}
      valor={estado().prefs.visao}
      rotulo="Visão"
      aoMudar={(visao) => {
        mudarPrefs({ visao });
        redesenhar();
      }}
    />
  );
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>Organograma da loja</h3>
      </div>
      <div className="org-mapa-corpo">
        {mapa ? (
          <>
            <div className="org-mapa-barra">
              {visoes}
              <BotoesDoMapa arvore={mapa.arvore} />
            </div>
            <BarraDoTopico n={mapa.todos.get(estado().selecionado)!} d={d} />
            <MapaDoOrganograma mapa={mapa} d={d} versao={versao} />
          </>
        ) : temLugares() ? (
          <>
            <div className="org-mapa-barra">{visoes}</div>
            <Barra d={d} />
          </>
        ) : (
          <Vazio titulo="O organograma não carregou." texto="Recarregue a página." />
        )}
      </div>
    </section>
  );
}

function BotoesDoMapa({ arvore }: { arvore: No }) {
  const plano = proximoPasso(arvore);
  return (
    <>
      <div className="org-mapa-geral">
        {plano ? (
          <Redondo
            rotulo={
              (plano.direcao === "abrir" ? "Expandir mais um nível" : "Recolher um nível") +
              " em todo o organograma (cada toque é um passo: abre nível por nível e depois fecha até voltar ao começo)"
            }
            desenho={SETAS}
            acao={() => darPasso(arvore)}
          />
        ) : null}
        {temArrastados() ? (
          <Redondo rotulo="Arrumar sozinho (desfaz o que foi arrastado)" desenho={DESFAZER} acao={arrumarSozinho} />
        ) : null}
      </div>
      <div className="org-mapa-zoom">
        <Redondo rotulo="Diminuir o organograma" desenho={MENOS} acao={() => mudarZoom(-0.1)} />
        <span className="org-mapa-zoom-valor">{Math.round(estado().prefs.zoom * 100) + "%"}</span>
        <Redondo rotulo="Aumentar o organograma" desenho={MAIS} acao={() => mudarZoom(0.1)} />
      </div>
    </>
  );
}

/** A faixa acima do desenho: o bloco selecionado e o que dá para fazer com ele. */
function BarraDoTopico({ n, d }: { n: No; d: Leitura }) {
  return (
    <div className="org-mapa-topico" role="toolbar" aria-label={"Tópico selecionado: " + n.nome}>
      <div className="org-mapa-topico-nome">
        <small>Selecionado</small>
        <b>{n.nome}</b>
        {n.tipo === "lugar" && !recebeVinculo(n.lugar) ? (
          <small className="org-mapa-topico-dica">
            Na área entram setores; cargo, patrimônio e produto entram no setor ou subsetor.
          </small>
        ) : null}
      </div>
      <div className="org-mapa-topico-acoes">
        {acoesDe(n, d).map((a) =>
          a.desenho ? (
            <Redondo key={n.id + a.rotulo} rotulo={a.rotulo} desenho={a.desenho} acao={a.fazer} />
          ) : (
            <BotaoTitulo key={n.id + a.rotulo} dica={a.rotulo} aoClicar={a.fazer}>
              {a.rotulo}
            </BotaoTitulo>
          ),
        )}
      </div>
    </div>
  );
}
