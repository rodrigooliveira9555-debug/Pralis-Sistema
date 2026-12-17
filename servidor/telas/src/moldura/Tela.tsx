import { useState, type ReactNode } from "react";
import { sairDoSistema } from "../api/cliente";
import { irPara, rotaDoCaminho, voltaSegura } from "../navegacao";
import { TELAS_DO_MENU } from "../telasDoMenu";
import { AvisoDaAgenda, BotaoAgendar, JanelaAgendar, useAgendaDaTela } from "./AgendaDaTela";
import { useSessao } from "../sessao/sessao";
import { estiloDaOrigem, type Origem } from "../tema/cores";
import { salvarTema, temaSalvo, type Tema } from "../tema/tema";

type Props = {
  origem: Origem;
  titulo: string;
  subtitulo?: string;
  /** Ações do rodapé, à direita (padrão do site: marca/usuário à esquerda, ações à direita). */
  acoes?: ReactNode;
  /** Tela de dentro (ex.: o formulário de uma ficha): a seta volta a esta outra tela nova, não ao sistema. */
  voltarPara?: { rota: string; rotulo: string };
  children: ReactNode;
};

// Moldura padrão de toda tela nova: cabeçalho na cor da origem, conteúdo e rodapé em três retângulos
// (DESIGN_SYSTEM). O "Voltar" leva à tela do site que abriu esta (?volta=), ou ao início do sistema.
export function Tela({ origem, titulo, subtitulo, acoes, voltarPara, children }: Props) {
  const perfil = useSessao();
  const [tema, setTema] = useState<Tema>(temaSalvo);
  const pedida = new URLSearchParams(window.location.search).get("volta");
  const volta = voltaSegura(pedida);
  // Aberta por outra tela nova (ex.: a Ficha aberta pelo cadastro do produto): a seta volta para ela, não para a lista de dentro.
  const voltaNova = Boolean(pedida && volta === pedida && pedida.startsWith("/novo/"));
  const dentro = voltaNova ? undefined : voltarPara;
  // A Agenda da tela (P-97, entrega 8.3): o aviso "Hoje nesta tela" e o ícone de agendar, pela tela do menu que esta rota é.
  const telaDoMenu = TELAS_DO_MENU[rotaDoCaminho(window.location.pathname)] ?? null;
  const agenda = useAgendaDaTela(telaDoMenu);
  const [agendando, setAgendando] = useState(false);
  const [agendado, setAgendado] = useState("");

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
      <div className="tela" style={estiloDaOrigem(origem, tema)}>
        <header className="tela-topo">
          {dentro ? (
            <button
              type="button"
              className="botao-icone"
              onClick={() => irPara(dentro.rota)}
              aria-label={`Voltar para ${dentro.rotulo}`}
              title="Voltar"
            >
              <span aria-hidden="true">←</span>
            </button>
          ) : (
            <a className="botao-icone" href={volta} aria-label="Voltar ao sistema" title="Voltar">
              <span aria-hidden="true">←</span>
            </a>
          )}
          <div>
            <h1>{titulo}</h1>
            {subtitulo ? <p>{subtitulo}</p> : null}
          </div>
        </header>
        <main id="conteudo" className="tela-conteudo" tabIndex={-1}>
          {agendado ? (
            <p className="aviso aviso-ok" role="status">
              {agendado}
            </p>
          ) : null}
          {children}
        </main>
        <footer className="tela-rodape">
          <span className="usuario">{perfil.nome}</span>
          <div className="acoes">
            {acoes}
            {telaDoMenu && agenda.dados?.noServidor && agenda.dados.iconeLigado ? (
              <BotaoAgendar
                aoTocar={() => {
                  setAgendado("");
                  setAgendando(true);
                }}
              />
            ) : null}
            <button
              type="button"
              className="botao-icone"
              onClick={alternarTema}
              aria-label={tema === "sombra" ? "Ativar tema claro (Luz)" : "Ativar tema escuro (Sombra)"}
              title={tema === "sombra" ? "Luz" : "Sombra"}
            >
              {/* ︎: símbolo em texto, na cor do botão (sem ele o Safari desenha o sol como emoji). */}
              <span aria-hidden="true">{tema === "sombra" ? "☀︎" : "☾︎"}</span>
            </button>
            <button
              type="button"
              className="botao-icone"
              onClick={sairDoSistema}
              aria-label="Sair do sistema"
              title="Sair"
            >
              <span aria-hidden="true">⏻</span>
            </button>
          </div>
        </footer>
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
