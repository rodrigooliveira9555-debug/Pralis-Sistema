import { CONFERENCIAS, type ProducaoDoProduto, type RegraDoResumo } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { EscolhaNaArvore, type NoArvore } from "../componentes/Arvore";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";

// MER - Produção do Produto (tela nova; dados na tabela produtos_producao, 0028). O produto fabricado nasce na Ficha do Produto: lá ficam
// como ele é pedido (mínimo, múltiplos, máximo, utensílio) e o modelo de pedido. Aqui, só o que a Ficha não tem: a cozinha (local de
// produção), o local do estoque, a conferência no recebimento e o que muda por unidade. A Produção do site lê do resumo da Ficha.
type Opcoes = {
  cozinhas: { id: string; nome: string; ativo: boolean }[];
  nos: NoArvore[];
  empresas: { id: string; nome: string }[];
};
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; regras: RegraDoResumo[]; op: Opcoes };
const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const NOMES_CONFERENCIA: Record<(typeof CONFERENCIAS)[number], string> = {
  nenhuma: "Sem conferência",
  "1": "Conferência em 1 etapa (saída da produção)",
  "2": "Conferência em 2 etapas (saída e chegada na loja)",
};
const MODELOS: Record<string, string> = {
  estoque: "Pede ao estoque",
  direto: "Pede direto à produção",
  estoque_horario: "Estoque por horário",
};
const numero = (n: number | null) => (n == null ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 3 }));
const PADRAO: ProducaoDoProduto = {
  localProducaoId: null,
  localEstoqueId: null,
  conferencia: "nenhuma",
  porUnidade: {},
};

function textoRegra(r: RegraDoResumo) {
  const partes = [r.papel === "base" ? "Produto base" : "Produto final"];
  partes.push(
    r.minimo != null ? `mínimo ${numero(r.minimo)} ${r.unidade}${r.multiplo ? ", em múltiplos" : ""}` : "sem mínimo",
  );
  if (r.maximo != null) partes.push(`máximo ${numero(r.maximo)} ${r.unidade}`);
  if (r.papel !== "base") partes.push(r.modelo ? (MODELOS[r.modelo] ?? r.modelo) : "modelo de pedido a definir");
  if (r.estoquesHorario.length)
    partes.push("estoques: " + r.estoquesHorario.map((e) => `${e.nome} (${e.janelaInicio}–${e.janelaFim})`).join(", "));
  return partes.join(" · ");
}

async function carregar(): Promise<{ regras: RegraDoResumo[]; op: Opcoes }> {
  const chaves = ["cicluz-producao-v1", "cicluz-location-tree-v1", "cicluz-compras-v1"].join(",");
  const [regras, { documentos }] = await Promise.all([
    chamarApi<RegraDoResumo[]>("/fichas/resumo"),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
  ]);
  const ler = (k: string): Record<string, unknown> | unknown[] | null => {
    const d = documentos.find((x) => x.chave === k);
    try {
      return d ? (JSON.parse(d.valor) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const producao = ler("cicluz-producao-v1") as { locaisProducao?: unknown } | null;
  const compras = ler("cicluz-compras-v1") as {
    empresas?: unknown;
    empresa?: { nomeFantasia?: string; razaoSocial?: string; cnpj?: string };
  } | null;
  const arvore = ler("cicluz-location-tree-v1");
  type No = { id?: unknown; name?: unknown; children?: unknown };
  const nos: NoArvore[] = [];
  const andar = (lista: No[], caminho: string[]) =>
    lista.forEach((n) => {
      if (typeof n.id !== "string" || typeof n.name !== "string") return;
      const c = [...caminho, n.name];
      nos.push({ id: n.id, rotulo: n.name, caminho: c, nivel: c.length });
      andar(Array.isArray(n.children) ? (n.children as No[]) : [], c);
    });
  andar(
    (Array.isArray(arvore)
      ? arvore
      : Array.isArray((arvore as { tree?: unknown } | null)?.tree)
        ? (arvore as { tree: unknown[] }).tree
        : []) as No[],
    [],
  );
  const empresas = Array.isArray(compras?.empresas)
    ? (compras.empresas as { id?: unknown; nomeFantasia?: string; razaoSocial?: string }[]).map((e) => ({
        id: String(e.id),
        nome: e.nomeFantasia || e.razaoSocial || "Empresa",
      }))
    : compras?.empresa?.cnpj
      ? [{ id: "emp-matriz", nome: compras.empresa.nomeFantasia || compras.empresa.razaoSocial || "Matriz" }]
      : [];
  const cozinhas = (
    Array.isArray(producao?.locaisProducao)
      ? (producao.locaisProducao as { id?: unknown; nome?: unknown; ativo?: unknown }[])
      : []
  ).map((l) => ({ id: String(l.id), nome: String(l.nome ?? ""), ativo: l.ativo !== false }));
  return { regras, op: { cozinhas, nos, empresas } };
}

export function ProducaoProduto() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<{ r: RegraDoResumo; p: ProducaoDoProduto } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", ...(await carregar()) });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);
  const volta = encodeURIComponent(window.location.pathname + window.location.search);
  const visiveis = useMemo(() => {
    if (carga.situacao !== "pronta") return [];
    const t = busca.trim().toLocaleLowerCase("pt-BR");
    return carga.regras
      .filter((r) => !t || r.nome.toLocaleLowerCase("pt-BR").includes(t))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [carga, busca]);

  async function salvar() {
    if (!editando) return;
    setOcupado(true);
    setAviso(null);
    try {
      await chamarApi(`/fichas/item/${encodeURIComponent(editando.r.produtoId)}/producao`, {
        metodo: "PUT",
        corpo: { producao: editando.p, versao: editando.r.versaoProducao },
      });
      setAviso({ tipo: "ok", texto: "Produção do produto salva." });
      setEditando(null);
      await recarregar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  const op = carga.situacao === "pronta" ? carga.op : null;
  const mudar = (x: Partial<ProducaoDoProduto>) => setEditando((e) => (e ? { ...e, p: { ...e.p, ...x } } : e));
  return (
    <Tela
      origem="mercadorias"
      titulo={editando ? editando.r.nome : "MER - Produção do Produto"}
      subtitulo={editando ? "Cozinha, local do estoque, conferência e por unidade" : "O que a Ficha do Produto não tem"}
      acoes={
        editando ? (
          <>
            <button type="button" className="botao" onClick={() => setEditando(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : null
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : editando && op ? (
        <>
          <section className="bloco" aria-label="Da Ficha do Produto">
            <h2 className="secao-titulo">Da Ficha do Produto</h2>
            <p className="texto-suave">
              {textoRegra(editando.r)}.{" "}
              {editando.r.situacaoFicha === "completa"
                ? "Ficha completa."
                : "Ficha pendente: só gera ordem de produção com a ficha completa."}
            </p>
            <a className="link" href={`/novo/fichas/${encodeURIComponent(editando.r.produtoId)}?volta=${volta}`}>
              Abrir a Ficha
            </a>
          </section>
          <section className="bloco" aria-label="Onde é produzido e onde fica o estoque">
            <h2 className="secao-titulo">Onde é produzido e onde fica o estoque</h2>
            <Campo
              rotulo="Local de produção"
              dica="A cozinha que faz este produto; quem ela atende fica no cadastro do local."
            >
              {(p) => (
                <select
                  {...p}
                  value={editando.p.localProducaoId ?? ""}
                  onChange={(e) => mudar({ localProducaoId: e.target.value || null })}
                >
                  <option value="">
                    {op.cozinhas.length ? "Sem local escolhido" : "Cadastre em MER - Locais de Produção"}
                  </option>
                  {op.cozinhas
                    .filter((c) => c.ativo || c.id === editando.p.localProducaoId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome + (c.ativo ? "" : " (inativo)")}
                      </option>
                    ))}
                </select>
              )}
            </Campo>
            <Campo rotulo="Local do estoque">
              {() => (
                <EscolhaNaArvore
                  rotulo="Local do estoque"
                  titulo="Local do estoque do produto"
                  nos={op.nos}
                  valor={editando.p.localEstoqueId ?? ""}
                  vazio="Sem local"
                  limpar
                  aoEscolher={(v) => mudar({ localEstoqueId: v || null })}
                />
              )}
            </Campo>
          </section>
          <section className="bloco" aria-label="Abastecimento">
            <h2 className="secao-titulo">Abastecimento</h2>
            <Campo
              rotulo="Precisa de conferência no recebimento?"
              dica="2 etapas: confere na saída da produção e de novo na chegada à loja, por outra pessoa."
            >
              {(p) => (
                <select
                  {...p}
                  value={editando.p.conferencia}
                  onChange={(e) => mudar({ conferencia: e.target.value as ProducaoDoProduto["conferencia"] })}
                >
                  {CONFERENCIAS.map((c) => (
                    <option key={c} value={c}>
                      {NOMES_CONFERENCIA[c]}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          </section>
          {op.empresas.length ? (
            <section className="bloco" aria-label="Por unidade">
              <h2 className="secao-titulo">Por unidade (se for diferente do que a Ficha diz)</h2>
              {op.empresas.map((e) => {
                const u = editando.p.porUnidade[e.id] ?? { comEstoque: null, conferencia: "" };
                const muda = (x: Partial<typeof u>) =>
                  mudar({ porUnidade: { ...editando.p.porUnidade, [e.id]: { ...u, ...x } } });
                return (
                  <div key={e.id} className="campo-linha">
                    <Campo rotulo={`${e.nome}: pede do estoque?`}>
                      {(p) => (
                        <select
                          {...p}
                          value={u.comEstoque === true ? "sim" : u.comEstoque === false ? "nao" : ""}
                          onChange={(ev) =>
                            muda({
                              comEstoque: ev.target.value === "sim" ? true : ev.target.value === "nao" ? false : null,
                            })
                          }
                        >
                          <option value="">Igual à Ficha</option>
                          <option value="sim">Sim, sai do estoque</option>
                          <option value="nao">Não, direto da produção</option>
                        </select>
                      )}
                    </Campo>
                    <Campo rotulo={`${e.nome}: conferência no recebimento`}>
                      {(p) => (
                        <select
                          {...p}
                          value={u.conferencia}
                          onChange={(ev) => muda({ conferencia: ev.target.value as typeof u.conferencia })}
                        >
                          <option value="">Igual ao produto</option>
                          {CONFERENCIAS.map((c) => (
                            <option key={c} value={c}>
                              {NOMES_CONFERENCIA[c]}
                            </option>
                          ))}
                        </select>
                      )}
                    </Campo>
                  </div>
                );
              })}
            </section>
          ) : null}
        </>
      ) : (
        <>
          <p className="texto-suave">
            O produto fabricado nasce na Ficha do Produto (como se pede, mínimo, múltiplos, máximo e utensílio). Aqui
            ficam só a cozinha, o local do estoque, a conferência no recebimento e o que muda por unidade. Fabricado sem
            a Etapa 1 da Ficha não aparece aqui.
          </p>
          <div className="campo-linha">
            <div className="campo">
              <input
                type="search"
                aria-label="Buscar produto"
                placeholder="Buscar produto"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <a className="botao" href={`/novo/fichas?volta=${volta}`}>
              Abrir a Ficha do Produto
            </a>
          </div>
          {carga.regras.length === 0 ? (
            <p className="texto-suave">
              Nenhum produto com a Etapa 1 da Ficha do Produto. Cadastre o fabricado em MER - Ficha do Produto; depois
              ele aparece aqui.
            </p>
          ) : (
            <ul className="lista" aria-label="Produtos">
              {visiveis.map((r) => {
                const p = r.producao;
                const cozinha = p?.localProducaoId
                  ? (op?.cozinhas.find((c) => c.id === p.localProducaoId)?.nome ?? "Local de produção não encontrado")
                  : null;
                const estoque = p?.localEstoqueId
                  ? op?.nos.find((n) => n.id === p.localEstoqueId)?.caminho.join(" › ")
                  : null;
                const proprias = Object.keys(p?.porUnidade ?? {}).length;
                const extras = [
                  cozinha ? "feito em " + cozinha : "sem local de produção",
                  estoque ? "estoque em " + estoque : "",
                  NOMES_CONFERENCIA[p?.conferencia ?? "nenhuma"],
                  proprias
                    ? `${proprias} ${proprias > 1 ? "unidades com modelo próprio" : "unidade com modelo próprio"}`
                    : "",
                ].filter(Boolean);
                return (
                  <li key={r.produtoId} className="item">
                    <div className="item-principal">
                      <strong>{r.nome}</strong>
                      <small>{textoRegra(r)}</small>
                      <small>{extras.join(" · ")}</small>
                    </div>
                    <div className="item-acoes">
                      <span
                        className={r.situacaoFicha === "completa" ? "etiqueta etiqueta-ok" : "etiqueta etiqueta-alerta"}
                      >
                        {r.situacaoFicha === "completa" ? "Ficha completa" : "Ficha pendente"}
                      </span>
                      <a className="botao" href={`/novo/fichas/${encodeURIComponent(r.produtoId)}?volta=${volta}`}>
                        Abrir a Ficha
                      </a>
                      <button
                        type="button"
                        className="botao botao-cheio"
                        aria-label={`Editar ${r.nome}`}
                        onClick={() => {
                          setAviso(null);
                          setEditando({ r, p: structuredClone(r.producao ?? PADRAO) });
                        }}
                      >
                        Editar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Tela>
  );
}
