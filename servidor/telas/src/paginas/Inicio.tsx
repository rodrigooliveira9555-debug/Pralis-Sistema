import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";

// Página inicial de /novo/. Vira a lista das telas novas conforme elas chegam; a primeira será o
// cadastro de Tipos de processo (passo 2 do plano da Ficha do Produto).
export function Inicio() {
  const perfil = useSessao();
  const primeiroNome = perfil.nome.split(/\s+/)[0] ?? perfil.nome;

  return (
    <Tela
      origem="formularios"
      titulo="Telas novas"
      subtitulo="React + TypeScript"
      acoes={
        <a className="botao botao-cheio" href="/index.html">
          Voltar ao sistema
        </a>
      }
    >
      <h2 className="secao-titulo">Olá, {primeiroNome}.</h2>
      <p className="texto-suave">
        Aqui ficam as telas novas do sistema. Você continua logado: o login, o tema Luz/Sombra e a saída são os mesmos
        do site.
      </p>
      <p className="texto-suave">
        A primeira tela nova será o cadastro de Tipos de processo, usado pela Ficha do Produto.
      </p>
    </Tela>
  );
}
