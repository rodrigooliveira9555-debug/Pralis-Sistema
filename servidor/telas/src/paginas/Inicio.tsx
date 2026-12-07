import { Tela } from "../moldura/Tela";
import { irPara } from "../navegacao";
import { useSessao } from "../sessao/sessao";

// Página inicial de /novo/: a lista das telas novas, que cresce conforme elas chegam.
const TELAS = [
  {
    rota: "produtos",
    titulo: "MER - Produtos",
    detalhe: "Comprados e fabricados. O fabricado nasce em Novo produto › Fabricação própria (Ficha do Produto)",
  },
  {
    rota: "tipos-processo",
    titulo: "Tipos de processo",
    detalhe: "Como o produto fica pronto (assa, frita, cozinha…), usado pelo Patrimônio e pela Ficha do Produto",
  },
];

export function Inicio() {
  const perfil = useSessao();
  const primeiroNome = perfil.nome.split(/\s+/)[0] ?? perfil.nome;

  return (
    <Tela origem="formularios" titulo="Telas novas" subtitulo="React + TypeScript">
      <h2 className="secao-titulo">Olá, {primeiroNome}.</h2>
      <p className="texto-suave">
        Aqui ficam as telas novas do sistema. Você continua logado: o login, o tema Luz/Sombra e a saída são os mesmos
        do site.
      </p>
      <ul className="lista" aria-label="Telas novas">
        {TELAS.map((t) => (
          <li key={t.rota} className="item">
            <div className="item-principal">
              <strong>{t.titulo}</strong>
              <small>{t.detalhe}</small>
            </div>
            <button type="button" className="botao" onClick={() => irPara(t.rota)}>
              Abrir
            </button>
          </li>
        ))}
      </ul>
    </Tela>
  );
}
