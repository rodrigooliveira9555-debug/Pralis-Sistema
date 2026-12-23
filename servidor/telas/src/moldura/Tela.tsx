import { useRef, useState, type ReactNode } from "react";
import { sairDoSistema } from "../api/cliente";
import { irPara, rotaDoCaminho, voltaSegura } from "../navegacao";
import { TELAS_DO_MENU } from "../telasDoMenu";
import { AvisoDaAgenda, BotaoAgendar, JanelaAgendar, useAgendaDaTela } from "./AgendaDaTela";
import { BarraDeBaixo } from "./BarraDeBaixo";
import { useSessao } from "../sessao/sessao";
import { estiloDaOrigem, SIGLA, type Origem } from "../tema/cores";
import { salvarTema, temaSalvo, type Tema } from "../tema/tema";

type Props = {
  origem: Origem;
  titulo: string;
  subtitulo?: string;
  /** Botões da tela (Cancelar · Salvar…): ficam no fim do conteúdo, acima da barra de baixo (padrão do site). */
  acoes?: ReactNode;
  /** Tela de dentro (ex.: o formulário de uma ficha): o Voltar leva a esta outra tela nova, não ao sistema. */
  voltarPara?: { rota: string; rotulo: string };
  /** O formulário no padrão de referência do site (quadros, linhas e cartão no cabeçalho; DESIGN_SYSTEM 18/12/2026). */
  padrao?: boolean;
  /** Desenho no lugar da sigla, para a tela de um menu sem sigla (ex.: Desenvolvimento do Sistema). */
  selo?: ReactNode;
  children: ReactNode;
};

/** O ícone de Configurações do site (base/acessos/modulo.ts): a pessoa e o cadeado, em traço. */
function IconeConfiguracoes() {
  return (
    <svg
      className="tela-selo-icone"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20v-1a6.5 6.5 0 0 1 9.4-5.8" />
      <rect x="13" y="13" width="8" height="7" rx="1.5" />
      <path d="M15 13v-2a2 2 0 0 1 4 0v2" />
    </svg>
  );
}

/** O calendário do menu Agenda · Atividades (telas-site/src/base/agenda/menu.ts), em traço. */
function IconeAgenda() {
  return (
    <svg
      className="tela-selo-icone"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 11h18M7 15h3M14 15h3" />
    </svg>
  );
}

// Moldura de toda tela nova, igual ao site (Zé, 18/12/2026): o cabeçalho na cor da origem de ponta a ponta (selo, título e
// caminho), o conteúdo e a barra de baixo do site flutuando sobre ele. O "Voltar" da barra leva à tela do site que abriu esta
// (?volta=), ou ao início do sistema.
export function Tela({ origem, titulo, subtitulo, acoes, voltarPara, padrao, selo, children }: Props) {
  const perfil = useSessao();
  const [tema, setTema] = useState<Tema>(temaSalvo);
  const [topoOculto, setTopoOculto] = useState(false);
  const conteudo = useRef<HTMLElement | null>(null);
  const pedida = new URLSearchParams(window.location.search).get("volta");
  const volta = voltaSegura(pedida);
  // Aberta por outra tela nova (ex.: a Ficha aberta pelo cadastro do produto): o Voltar leva a ela, não à lista de dentro.
  const voltaNova = Boolean(pedida && volta === pedida && pedida.startsWith("/novo/"));
  const dentro = voltaNova ? undefined : voltarPara;
  // A Agenda da tela (P-97, entrega 8.3): o aviso "Hoje nesta tela" e o ícone de agendar, pela tela do menu que esta rota é.
  const telaDoMenu = TELAS_DO_MENU[rotaDoCaminho(window.location.pathname)] ?? null;
  const agenda = useAgendaDaTela(telaDoMenu);
  const [agendando, setAgendando] = useState(false);
  const [agendado, setAgendado] = useState("");

  const agendar =
    telaDoMenu && agenda.dados?.noServidor && agenda.dados.iconeLigado ? (
      <BotaoAgendar
        aoTocar={() => {
          setAgendado("");
          setAgendando(true);
        }}
      />
    ) : null;

  function alternarTema() {
    const novo: Tema = tema === "sombra" ? "luz" : "sombra";
    salvarTema(novo);
    setTema(novo);
  }

  return (
    <div className="area">
      <a href="#conteudo" className="pular">
        Pular para o conteúdo
      </a>
      <div
        className={"tela" + (padrao ? " tela-padrao" : "") + (topoOculto ? " tela-sem-topo" : "")}
        style={estiloDaOrigem(origem, tema)}
      >
        <header className="tela-topo">
          <span className="tela-selo" aria-hidden="true">
            {selo ?? (SIGLA[origem] || (origem === "agenda" ? <IconeAgenda /> : <IconeConfiguracoes />))}
          </span>
          <div className="tela-identidade">
            <h1>{titulo}</h1>
            {subtitulo ? <p>{subtitulo}</p> : null}
          </div>
        </header>
        <main id="conteudo" className="tela-conteudo" tabIndex={-1} ref={conteudo}>
          {agendado ? (
            <p className="aviso aviso-ok" role="status">
              {agendado}
            </p>
          ) : null}
          {children}
          {acoes ? <div className="tela-acoes">{acoes}</div> : null}
        </main>
        <BarraDeBaixo
          conteudo={conteudo}
          voltar={
            dentro
              ? { aoVoltar: () => irPara(dentro.rota), rotulo: `Voltar para ${dentro.rotulo}` }
              : { href: volta, rotulo: "Voltar ao sistema" }
          }
          agendar={agendar}

          topoOculto={topoOculto}
          aoRecolher={() => setTopoOculto(!topoOculto)}
          mais={
            <>
              <span className="usuario">{perfil.nome}</span>
              <span className="barra-agendar-mais">{agendar}</span>
              <button
                type="button"
                className="barra-botao"
                onClick={alternarTema}
                aria-label={tema === "sombra" ? "Ativar tema claro (Luz)" : "Ativar tema escuro (Sombra)"}
                title={tema === "sombra" ? "Luz" : "Sombra"}
              >
                {/* ︎: símbolo em texto, na cor do botão (sem ele o Safari desenha o sol como emoji). */}
                <span aria-hidden="true">{tema === "sombra" ? "☀︎" : "☾︎"}</span>
              </button>
              <button
                type="button"
                className="barra-botao"
                onClick={sairDoSistema}
                aria-label="Sair do sistema"
                title="Sair"
              >
                <span aria-hidden="true">⏻</span>
              </button>
            </>
          }
        />
      </div>
      {telaDoMenu ? <AvisoDaAgenda tela={telaDoMenu} dados={agenda.dados} aoMudar={() => void agenda.ler()} /> : null}
      {telaDoMenu && agendando && agenda.dados ? (
        <JanelaAgendar
          tela={telaDoMenu}
          dados={agenda.dados}
          aoFechar={() => setAgendando(false)}
          aoSalvar={(texto: string) => {
            setAgendando(false);
            setAgendado(texto);
            void agenda.ler();
          }}
        />
      ) : null}
    </div>
  );
}
