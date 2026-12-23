import { Janela } from "../../componentes/Janela.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";

/** Pergunta antes de fazer. acao: devolve o erro (a janela fica aberta) ou null (também numa promessa: o botão espera). */
export const perguntar = (
  titulo: string,
  texto: string,
  rotulo: string,
  acao: () => string | null | Promise<string | null>,
) =>
  abrirJanela((fechar) => (
    <Janela titulo={titulo} rotuloSalvar={rotulo} salvar={acao} aoFechar={fechar}>
      <p className="uniforms-confirm-text">{texto}</p>
    </Janela>
  ));
