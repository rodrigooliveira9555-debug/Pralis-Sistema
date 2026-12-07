import type { ItemDasFichas } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";
import { idDoCaminho, irPara, TELA_FICHA_TECNICA } from "../navegacao";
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

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
type Filtro = "todas" | "sem-etapa1" | "pendentes" | "completas";
const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "sem-etapa1", rotulo: "Falta a Etapa 1" },
  { valor: "pendentes", rotulo: "Pendentes" },
  { valor: "completas", rotulo: "Completas" },
];
function passa(f: ItemDasFichas, filtro: Filtro) {
  if (filtro === "sem-etapa1") return !f.temEtapa1;
  if (filtro === "pendentes") return f.temEtapa1 && f.situacaoFicha !== "completa";
  if (filtro === "completas") return f.temEtapa1 && f.situacaoFicha === "completa";
  return true;
}

function ListaDeFichas() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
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
        A ficha tem 6 etapas: 1 Identidade e como se pede · 2 Dados da loja · 3 Promoção · 4 Dados fiscais · 5 Processo
        produtivo · 6 Tabela nutricional (as duas últimas ficam na ficha técnica). O produto fabricado nasce aqui.
        Depois da Etapa 1 ele já está no cadastro de produtos, com a ficha pendente: só gera ordem de produção quando a
        ficha estiver completa.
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
        <ListaFiltrada itens={estado.itens} busca={busca} filtro={filtro} aoBuscar={setBusca} aoFiltrar={setFiltro} />
      )}
    </Tela>
  );
}

function ListaFiltrada({
  itens,
  busca,
  filtro,
  aoBuscar,
  aoFiltrar,
}: {
  itens: ItemDasFichas[];
  busca: string;
  filtro: Filtro;
  aoBuscar: (t: string) => void;
  aoFiltrar: (f: Filtro) => void;
}) {
  const termo = semAcento(busca.trim());
  const visiveis = itens.filter(
    (f) => passa(f, filtro) && (!termo || semAcento(f.nome).includes(termo) || f.codigoInterno.includes(termo)),
  );
  return (
    <>
      <div className="campo-linha">
        <label className="campo">
          <span className="rotulo">Buscar</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => aoBuscar(e.target.value)}
            placeholder="Nome ou código"
            autoComplete="off"
          />
        </label>
        <label className="campo">
          <span className="rotulo">Mostrar</span>
          <select value={filtro} onChange={(e) => aoFiltrar(e.target.value as Filtro)}>
            {FILTROS.map((x) => (
              <option key={x.valor} value={x.valor}>
                {x.rotulo} ({itens.filter((f) => passa(f, x.valor)).length})
              </option>
            ))}
          </select>
        </label>
      </div>
      {visiveis.length === 0 ? (
        <p className="texto-suave">Nenhuma ficha com esse filtro.</p>
      ) : (
        <ul className="lista" aria-label="Produtos fabricados">
          {visiveis.map((f) => (
            <li key={f.id} className={f.ativo ? "item" : "item item-inativo"}>
              <div className="item-principal">
                <strong>{f.nome}</strong>
                <small>
                  {f.codigoInterno} · {f.papel === "base" ? "Produto base" : "Produto final"} · {situacaoDe(f)}
                  {f.ativo ? "" : " · Inativo"}
                </small>
              </div>
              <div className="item-acoes">
                <button type="button" className="botao" onClick={() => irPara("fichas/" + encodeURIComponent(f.id))}>
                  {f.temEtapa1 ? "Etapa 1" : "Fazer a Etapa 1"}
                </button>
                {f.temEtapa1 ? (
                  <a
                    className="botao"
                    href={`/novo/produtos/${encodeURIComponent(f.id)}?ficha=1&etapa=${f.papel === "base" ? 4 : 2}&volta=${encodeURIComponent("/novo/fichas")}`}
                  >
                    {f.papel === "base" ? "Etapa 4" : "Etapas 2 a 4"}
                  </a>
                ) : null}
                {f.temEtapa1 ? (
                  <a className="botao" href={TELA_FICHA_TECNICA}>
                    Etapas 5 e 6
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
