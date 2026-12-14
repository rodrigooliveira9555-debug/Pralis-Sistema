import {
  avisoDoPrazo,
  rotuloDaSituacao,
  type FichaResposta,
  type FichasTecnicasResposta,
  type ItemDasFichas,
  type OpcoesFicha,
  type ProdutoResposta,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, escreverNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { irPara, LISTA_FABRICADOS } from "../navegacao";
import { FichaDiscriminada, useApoioDaFicha } from "./FichaDiscriminada";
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
  op: OpcoesFicha | null;
  setor: string;
  tecnicas: FichasTecnicasResposta | null;
};

/** /novo/fichas/<id>: só leitura. O que muda, muda no cadastro do produto (um caminho só). */
function VerFicha({ produtoId }: { produtoId: string }) {
  const [carga, setCarga] = useState<Carga<Dados>>({ situacao: "carregando" });
  useEffect(() => {
    let ativo = true;
    const id = encodeURIComponent(produtoId);
    Promise.all([
      chamarApi<FichaResposta>(`/fichas/item/${id}`),
      chamarApi<ProdutoResposta>(`/produtos/item/${id}`),
      chamarApi<OpcoesFicha>("/fichas/opcoes").catch(() => null),
      chamarApi<{ documentos: { chave: string; valor: string }[] }>("/documentos?chaves=cicluz-location-tree-v1").catch(
        () => ({ documentos: [] }),
      ),
      chamarApi<FichasTecnicasResposta>("/producao/fichas-tecnicas").catch(() => null),
    ])
      .then(([ficha, produto, op, docs, tecnicas]) => {
        if (!ativo) return;
        const setor = produto.setorResponsavelId ? nomeDoNo(docs.documentos[0]?.valor, produto.setorResponsavelId) : "";
        setCarga({ situacao: "pronta", dados: { ficha, produto, op, setor, tecnicas } });
      })
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
  }, [produtoId]);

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
  const { ficha, produto: p, op, setor, tecnicas } = carga.dados;
  const c = ficha.comoSePede;
  const d = p.dados;
  const editar = (etapa: number) =>
    `/novo/produtos/${encodeURIComponent(p.id)}?etapa=${etapa}&volta=${encodeURIComponent(aqui())}`;
  const prazo = avisoDoPrazo(ficha.produto.prazoFicha, ficha.produto.situacaoFicha, hojeIso());
  const eq = c ? op?.equipamentos.find((e) => e.id === c.equipamentoId) : undefined;
  // Os processos do produto (vários; Zé, 11/12/2026), na ordem da produção.
  const processo = c
    ? (c.processoIds?.length ? c.processoIds : c.processoId ? [c.processoId] : [])
        .map((p) => op?.tiposProcesso.find((t) => t.id === p)?.nome ?? "")
        .filter(Boolean)
        .join(" → ")
    : undefined;
  const base = c?.baseProdutoId ? op?.bases.find((b) => b.id === c.baseProdutoId) : undefined;
  const utensilio = (id: string) =>
    eq?.utensilios.find((u) => u.id === id)?.nome ?? "utensílio que saiu do equipamento";
  const peso =
    Number(d["quantidadeIndividual"]) > 0
      ? `${num(d["quantidadeIndividual"])} ${String(d["unidadeIndividual"] ?? "")}`
      : "Sem peso na descrição";
  const modelo = {
    estoque: "Pede ao estoque",
    direto: "Pede direto à produção",
    estoque_horario: "Estoque por horário",
  } as const;
  const modo = { automatico: "automático", semiautomatico: "semiautomático", manual: "manual" } as const;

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

      <section className="bloco" aria-label="Como se pede">
        <div className="promocao-topo">
          <h2 className="secao-titulo">Como se pede</h2>
          <a className="botao" href={editar(2)}>
            Editar
          </a>
        </div>
        {!c ? (
          <p className="aviso" role="note">
            Falta o Como se pede: sem ele o produto não pode ser pedido à produção. Preencha no cadastro do produto
            (etapa Como se pede).
          </p>
        ) : (
          <dl className="revisao">
            <Linha
              rotulo="Como fica pronto"
              valor={[processo, c.montagem ? "Só montagem" : eq?.nome].filter(Boolean).join(" · ")}
            />
            {c.montagem ? (
              <Linha
                rotulo="A base"
                valor={c.baseDoEstoque ? "Vem do estoque (pedido de 1 em 1)" : `Feita na hora: ${base?.nome ?? "base"}`}
              />
            ) : null}
            {c.utensilios.length ? (
              <Linha
                rotulo="Utensílios"
                valor={c.utensilios
                  .map((u) => `${utensilio(u.utensilioId)}: ${num(u.quantidade)} ${u.unidade}`)
                  .join(" · ")}
              />
            ) : null}
            {c.capacidadeHora != null ? (
              <Linha rotulo="Capacidade por hora" valor={`${num(c.capacidadeHora)} ${c.unidade}`} />
            ) : null}
            <Linha
              rotulo="Pedido mínimo"
              valor={
                c.minimo != null
                  ? `${num(c.minimo)} ${c.unidade}${c.multiplo ? ", em múltiplos" : ""}`
                  : "Herda da base"
              }
            />
            <Linha rotulo="Pedido máximo" valor={c.maximo != null ? `${num(c.maximo)} ${c.unidade}` : "Sem máximo"} />
            {p.papelProducao === "final" ? (
              <>
                <Linha rotulo="Setor responsável" valor={setor || "Sem setor"} />
                <Linha
                  rotulo="Modelo de pedido"
                  valor={c.modelo ? modelo[c.modelo] + (c.modoEstoque ? ` (${modo[c.modoEstoque]})` : "") : ""}
                />
                {c.modelo === "estoque" ? (
                  <Linha
                    rotulo="Estoque mínimo e máximo"
                    valor={[d["estoqueMin"], d["estoqueMax"]]
                      .map((v) => (v == null || v === "" ? "—" : num(v)))
                      .join(" a ")}
                  />
                ) : null}
                {c.modelo === "estoque" ? (
                  // P-92: o 2º bloco, como a loja pede ao estoque.
                  <Linha
                    rotulo="A loja pede ao estoque"
                    valor={
                      `de ${num(c.pedidoLoja ?? 1)} em ${num(c.pedidoLoja ?? 1)}` +
                      (c.diasLoja?.length
                        ? ` · ${c.diasLoja.map((x) => ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][x]).join(", ")}`
                        : "") +
                      (c.horarioLoja ? ` às ${c.horarioLoja}` : "")
                    }
                  />
                ) : null}
                {c.modelo === "estoque_horario" ? (
                  <Linha rotulo="Estoques de horário" valor={String(c.estoquesHorario.length)} />
                ) : null}
              </>
            ) : null}
          </dl>
        )}
      </section>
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

/** O nome do setor na árvore de áreas e setores (cicluz-location-tree-v1). */
function nomeDoNo(valor: string | undefined, id: string): string {
  type No = { id?: unknown; name?: unknown; children?: unknown };
  try {
    const raiz = valor ? (JSON.parse(valor) as unknown) : null;
    const pilha: No[] = [
      ...(Array.isArray(raiz) ? raiz : (((raiz as { tree?: unknown } | null)?.tree as No[] | undefined) ?? [])),
    ];
    while (pilha.length) {
      const n = pilha.pop()!;
      if (n.id === id) return String(n.name ?? "");
      if (Array.isArray(n.children)) pilha.push(...(n.children as No[]));
    }
  } catch {
    // árvore ilegível: sem o nome
  }
  return "";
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
