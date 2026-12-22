import {
  avisoDoPrazo,
  rotuloDaSituacao,
  type FichaResposta,
  type FichasTecnicasResposta,
  type ItemDasFichas,
  type ProdutoResposta,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, escreverNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { irPara, LISTA_FABRICADOS } from "../navegacao";
import { FichaDiscriminada, useApoioDaFicha } from "./FichaDiscriminada";
import { BlocoComoSePede } from "./produto/BlocoComoSePede";
import { hojeIso } from "./produto/ComoSePede";

// Ficha do Produto (Bloco B, plano docs/ficha-produto/estrutura-e-processos.md, 10/12/2026): a Ficha NÃO cria nem grava o produto (B1).
// O fabricado nasce e muda no cadastro de produtos (MER - Produtos), com o Como se pede; a Ficha abre escolhendo um fabricado já
// cadastrado e mostra o que herda dele (B2/B3/B4), a situação e o prazo (B5/B6). As fichas técnicas (processo produtivo) do produto ficam
// aqui também (Bloco C, C2, 11/12/2026): a lista, e cada uma abre em /novo/fichas/<produto>/tecnica/<ficha>.

type Carga<T> = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; dados: T };
const voltarPara = { rota: LISTA_FABRICADOS, rotulo: "a lista dos fabricados" };
const aqui = () => window.location.pathname + window.location.search;
const num = (v: unknown) => escreverNumero(Number(v));
const mensagemDe = (e: unknown) => (e instanceof Error ? e.message : "Erro ao carregar.");

export function FichaForm({ produtoId }: { produtoId: string | null }) {
  return produtoId ? <VerFicha produtoId={produtoId} /> : <EscolherProduto />;
}

/** /novo/fichas/nova: a Ficha abre escolhendo um produto fabricado já cadastrado. */
function EscolherProduto() {
  const [carga, setCarga] = useState<Carga<ItemDasFichas[]>>({ situacao: "carregando" });
  const [busca, setBusca] = useState("");
  useEffect(() => {
    let ativo = true;
    chamarApi<ItemDasFichas[]>("/fichas")
      .then((dados) => ativo && setCarga({ situacao: "pronta", dados }))
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
  }, []);
  const lista = useMemo(() => {
    if (carga.situacao !== "pronta") return [];
    const b = busca.trim().toLocaleUpperCase("pt-BR");
    return carga.dados
      .filter((f) => !b || f.nome.toLocaleUpperCase("pt-BR").includes(b) || f.codigoInterno.includes(b))
      .slice(0, 60);
  }, [carga, busca]);
  const novo = `/novo/produtos/novo?origem=fabricacao&volta=${encodeURIComponent(aqui())}`;
  return (
    <Tela origem="mercadorias" titulo="Ficha do Produto" subtitulo="Qual produto fabricado?" voltarPara={voltarPara}>
      <p className="texto-suave">
        A Ficha é de um produto de fabricação própria já cadastrado. Produto novo:{" "}
        <a className="link" href={novo}>
          cadastrar em MER - Produtos
        </a>{" "}
        (Novo produto › Produto de fabricação própria).
      </p>
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : (
        <>
          <Campo rotulo="Buscar o produto (nome ou código)">
            {(p) => (
              <input {...p} type="search" value={busca} autoComplete="off" onChange={(e) => setBusca(e.target.value)} />
            )}
          </Campo>
          {lista.length ? (
            <ul className="lista" aria-label="Produtos fabricados">
              {lista.map((f) => (
                <li key={f.id} className={f.ativo ? "item" : "item item-inativo"}>
                  <div className="item-principal">
                    <strong>{f.nome}</strong>
                    <small>
                      {f.codigoInterno} · {f.papel === "base" ? "base" : "final"} · {rotuloDaSituacao(f.situacaoFicha)}
                      {f.temComoSePede ? "" : " · falta o Como se pede"}
                      {f.ativo ? "" : " · inativo"}
                    </small>
                  </div>
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Abrir a Ficha de ${f.nome}`}
                      onClick={() => irPara("fichas/" + encodeURIComponent(f.id))}
                    >
                      Abrir a Ficha
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="texto-suave">
              {carga.dados.length
                ? "Nenhum fabricado com esse nome ou código."
                : "Nenhum produto fabricado cadastrado ainda."}
            </p>
          )}
        </>
      )}
    </Tela>
  );
}

type Dados = {
  ficha: FichaResposta;
  produto: ProdutoResposta;
  tecnicas: FichasTecnicasResposta | null;
};

/** /novo/fichas/<id>: só leitura. O que muda, muda no cadastro do produto (um caminho só). */
function VerFicha({ produtoId }: { produtoId: string }) {
  const [carga, setCarga] = useState<Carga<Dados>>({ situacao: "carregando" });
  // Demanda de 21/12, entrega 2: salvar o Como se pede na janela relê a ficha (a situação e o prazo podem mudar).
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    let ativo = true;
    const id = encodeURIComponent(produtoId);
    Promise.all([
      chamarApi<FichaResposta>(`/fichas/item/${id}`),
      chamarApi<ProdutoResposta>(`/produtos/item/${id}`),
      chamarApi<FichasTecnicasResposta>("/producao/fichas-tecnicas").catch(() => null),
    ])
      .then(([ficha, produto, tecnicas]) => {
        if (!ativo) return;
        setCarga({ situacao: "pronta", dados: { ficha, produto, tecnicas } });
      })
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
  }, [produtoId, recarga]);

  if (carga.situacao !== "pronta") {
    return (
      <Tela origem="mercadorias" titulo="Ficha do Produto" voltarPara={voltarPara}>
        {carga.situacao === "erro" ? (
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
        ) : (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        )}
      </Tela>
    );
  }
  const { ficha, produto: p, tecnicas } = carga.dados;
  const d = p.dados;
  const editar = (etapa: number) =>
    `/novo/produtos/${encodeURIComponent(p.id)}?etapa=${etapa}&volta=${encodeURIComponent(aqui())}`;
  const prazo = avisoDoPrazo(ficha.produto.prazoFicha, ficha.produto.situacaoFicha, hojeIso());
  const peso =
    Number(d["quantidadeIndividual"]) > 0
      ? `${num(d["quantidadeIndividual"])} ${String(d["unidadeIndividual"] ?? "")}`
      : "Sem peso na descrição";

  return (
    <Tela
      origem="mercadorias"
      titulo="Ficha do Produto"
      subtitulo={`${p.nome} · código ${p.codigoInterno}`}
      voltarPara={voltarPara}
    >
      <p className={prazo.vencido ? "aviso aviso-erro" : "aviso"} role="status">
        {rotuloDaSituacao(ficha.produto.situacaoFicha)}.{" "}
        {ficha.produto.situacaoFicha === "completa"
          ? "Já gera ordem de produção automática."
          : "Com a ficha incompleta o pedido manual à produção segue, com aviso; a ordem automática espera a ficha completa."}
        {prazo.texto ? " " + prazo.texto : ""}
      </p>
      <div className="botoes">
        <a className="botao botao-cheio" href={editar(0)}>
          Editar no cadastro do produto
        </a>
      </div>

      <section className="bloco" aria-label="Produto">
        <h2 className="secao-titulo">Produto</h2>
        {typeof d["fotoUrl"] === "string" ? (
          <img className="foto-previa" src={d["fotoUrl"]} alt={"Foto de " + p.nome} />
        ) : null}
        <dl className="revisao">
          <Linha rotulo="Nome" valor={p.nome} />
          <Linha rotulo="Marca" valor={p.marca ?? ""} />
          <Linha
            rotulo="Final ou base"
            valor={p.papelProducao === "base" ? "Produto base (não é vendido)" : "Produto final"}
          />
          <Linha rotulo="Cada unidade pesa" valor={peso} />
          <Linha rotulo="Situação do produto" valor={p.status === "ativo" ? "Ativo" : "Inativo"} />
        </dl>
      </section>

      <FichasTecnicas produtoId={p.id} tecnicas={tecnicas} />

      {/* Demanda de 21/12, entrega 2: o mesmo bloco da Ficha Técnica; o Editar abre o cadastro numa janela, sem sair daqui. */}
      <BlocoComoSePede
        produtoId={p.id}
        inicial={{ ficha, produto: p }}
        titulo="Como se pede"
        aoMudar={() => setRecarga((x) => x + 1)}
      />
    </Tela>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt>{rotulo}</dt>
      <dd>{valor || "—"}</dd>
    </div>
  );
}

/**
 * As fichas técnicas do produto (Bloco C, C2): a padrão é a dos pedidos. Editar abre a ficha; duplicar, tornar padrão e excluir (só a que
 * nunca virou ordem de produção; a usada se inativa) gravam no servidor e a lista se atualiza.
 */
function FichasTecnicas({ produtoId, tecnicas }: { produtoId: string; tecnicas: FichasTecnicasResposta | null }) {
  const [r, setR] = useState(tecnicas);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const { apoio, reler } = useApoioDaFicha(Boolean(r?.fichas.some((x) => x.produtoId === produtoId)));
  if (!r) {
    return (
      <section className="bloco" aria-label="Ficha técnica">
        <h2 className="secao-titulo">Ficha técnica (processo produtivo)</h2>
        <p className="texto-suave">Você não tem acesso às fichas técnicas.</p>
      </section>
    );
  }
  const lista = r.fichas
    .filter((x) => x.produtoId === produtoId)
    .sort((a, b) => Number(b.padrao) - Number(a.padrao) || a.nome.localeCompare(b.nome, "pt-BR"));
  const abrir = (id: string) => irPara(`fichas/${encodeURIComponent(produtoId)}/tecnica/${encodeURIComponent(id)}`);
  async function fazer(acao: () => Promise<unknown>, ok: string) {
    setAviso(null);
    try {
      await acao();
      setR(await chamarApi<FichasTecnicasResposta>("/producao/fichas-tecnicas"));
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({
        tipo: "erro",
        texto: e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.",
      });
    }
  }
  const url = (id: string, fim = "") => `/producao/fichas-tecnicas/${encodeURIComponent(id)}${fim}`;
  return (
    <section className="bloco" aria-label="Ficha técnica">
      <div className="promocao-topo">
        <h2 className="secao-titulo">Ficha técnica (processo produtivo)</h2>
        {r.podeEditar ? (
          <button type="button" className="botao" onClick={() => abrir("nova")}>
            Nova ficha técnica
          </button>
        ) : null}
      </div>
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {lista.length ? (
        <ul className="lista" aria-label="Fichas técnicas do produto">
          {lista.map((x) => (
            <li key={x.id} className={x.ativa ? "item" : "item item-inativo"}>
              <div className="item-principal">
                <strong>{x.nome}</strong>
                <small>
                  {x.padrao ? "Padrão · " : ""}
                  {x.ativa ? "" : "Inativa · "}
                  {x.estrutura.length} {x.estrutura.length === 1 ? "item" : "itens"} · {x.etapas.length}{" "}
                  {x.etapas.length === 1 ? "etapa" : "etapas"} · rende {num(x.rende)}
                </small>
              </div>
              <div className="item-acoes">
                <button
                  type="button"
                  className="botao"
                  aria-label={`Abrir a ficha técnica ${x.nome}`}
                  onClick={() => abrir(x.id)}
                >
                  {r.podeEditar ? "Editar" : "Ver"}
                </button>
                {r.podeEditar ? (
                  <>
                    {!x.padrao ? (
                      <button
                        type="button"
                        className="botao"
                        aria-label={`Tornar ${x.nome} a padrão`}
                        onClick={() =>
                          void fazer(
                            () => chamarApi(url(x.id, "/padrao"), { metodo: "POST" }),
                            "Ficha padrão definida.",
                          )
                        }
                      >
                        Tornar padrão
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Duplicar ${x.nome}`}
                      onClick={() =>
                        void fazer(() => chamarApi(url(x.id, "/duplicar"), { metodo: "POST" }), "Ficha duplicada.")
                      }
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      className="botao botao-perigo"
                      aria-label={`Excluir ${x.nome}`}
                      onClick={() => {
                        if (confirmando !== x.id) {
                          setConfirmando(x.id);
                          setAviso({
                            tipo: "erro",
                            texto: `"${x.nome}" será excluída. Não dá para desfazer. Toque em Excluir de novo para confirmar.`,
                          });
                          return;
                        }
                        void fazer(() => chamarApi(url(x.id), { metodo: "DELETE" }), "Ficha excluída.");
                      }}
                    >
                      Excluir
                    </button>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="aviso" role="note">
          Sem ficha técnica: sem ela o produto não pode ser produzido (o pedido à produção pede a ficha técnica).
        </p>
      )}
      {/* A ficha discriminada (13/12/2026): ingredientes, quantidades, custo, TACO e etapas; a padrão já vem aberta. */}
      {lista
        .filter((x) => x.ativa)
        .map((x) => (
          <details key={x.id} className="ficha-discriminada" open={x.padrao}>
            <summary>
              {x.nome}: ficha discriminada{x.padrao ? " (padrão)" : ""}
            </summary>
            <FichaDiscriminada ficha={x} componentes={r.componentes} apoio={apoio} aoLigar={reler} />
          </details>
        ))}
    </section>
  );
}
