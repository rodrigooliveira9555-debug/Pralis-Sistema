import type { ItemDasFichas } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";
import { idDoCaminho, irPara } from "../navegacao";
import { FichaForm } from "./FichaForm";

// Ficha do Produto de Produção (Etapa 1): /novo/fichas é a lista dos fabricados; /novo/fichas/nova e /novo/fichas/<id> abrem a ficha.
export function Fichas() {
  const [id, setId] = useState(() => idDoCaminho(window.location.pathname));
  useEffect(() => {
    const aoNavegar = () => setId(idDoCaminho(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);
  return id ? <FichaForm key={id} produtoId={id === "nova" ? null : id} /> : <ListaDeFichas />;
}

type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; itens: ItemDasFichas[] } | { situacao: "erro"; mensagem: string };

function situacaoDe(f: ItemDasFichas) {
  if (!f.temEtapa1) return "Falta a Etapa 1";
  return f.situacaoFicha === "completa" ? "Ficha completa" : "Ficha pendente (falta o processo produtivo)";
}

function ListaDeFichas() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  useEffect(() => {
    chamarApi<ItemDasFichas[]>("/fichas")
      .then((itens) => setEstado({ situacao: "pronta", itens }))
      .catch((e: unknown) =>
        setEstado({ situacao: "erro", mensagem: e instanceof Error ? e.message : "Erro ao carregar." }),
      );
  }, []);

  return (
    <Tela
      origem="mercadorias"
      titulo="Ficha do Produto"
      subtitulo="Produtos fabricados: como fica pronto e como se pede"
      acoes={
        <button type="button" className="botao botao-cheio" onClick={() => irPara("fichas/nova")}>
          Nova ficha
        </button>
      }
    >
      <p className="texto-suave">
        O produto fabricado nasce aqui. Depois da Etapa 1 ele já está no cadastro de produtos, com a ficha pendente: só
        gera ordem de produção quando a ficha estiver completa.
      </p>
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : estado.itens.length === 0 ? (
        <p className="texto-suave">Nenhum produto fabricado ainda.</p>
      ) : (
        <ul className="lista" aria-label="Produtos fabricados">
          {estado.itens.map((f) => (
            <li key={f.id} className={f.ativo ? "item" : "item item-inativo"}>
              <div className="item-principal">
                <strong>{f.nome}</strong>
                <small>
                  {f.codigoInterno} · {f.papel === "base" ? "Produto base" : "Produto final"} · {situacaoDe(f)}
                  {f.ativo ? "" : " · Inativo"}
                </small>
              </div>
              <button type="button" className="botao" onClick={() => irPara("fichas/" + encodeURIComponent(f.id))}>
                {f.temEtapa1 ? "Abrir" : "Fazer a Etapa 1"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Tela>
  );
}
