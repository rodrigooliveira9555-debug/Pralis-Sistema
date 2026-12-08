import {
  ProdutoRegras,
  ehFabricado,
  type ItemDasFichas,
  type ParametrosProdutos,
  type ProdutoResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { useSessao } from "../../sessao/sessao";
import { ImportarApp } from "./ImportarApp";
import {
  LOTE,
  carregar,
  casaBusca,
  csvPrecos,
  foraDaRegra,
  inativos,
  moeda,
  nomeGrupo,
  numero,
  ordenarRecentes,
  paraEditar,
  precoAtual,
  situacaoCompra,
  vinculoFalta,
  type DadosDaLista,
} from "./lista";

// MER - Produtos (Saídas · Mercadorias → Cadastros Geral), a lista: tela nova em React (substitui dist/compras/telas-produto-lista.js).
// Ativos do resumo do servidor; o botão "Inativos" busca os inativos no servidor, em lotes. Busca por nome, código interno, código de
// barras ou marca. Lista contínua (30 por vez, mais ao chegar no fim; Rodrigo 27/11/2026). Tocar em "Editar" abre o cadastro
// (/novo/produtos/<id>). Produto nunca é apagado: inativa (com a frase de confirmação; o fabricado se inativa na Ficha).
// P-76 (um cadastro só, call de 04/12/2026): os fabricados são um filtro desta lista (?mostrar=fabricados), com o "!" de quem ainda não
// tem a Etapa 1; "Editar" no fabricado abre a Ficha do Produto. A lista própria das fichas saiu.

type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; dados: DadosDaLista };
const COLUNAS = [
  ["tipo", "Tipo"],
  ["estoque", "Estoque"],
  ["minmax", "Mín · Máx"],
  ["preco", "Preço"],
  ["compra", "Compra"],
] as const;
type Coluna = (typeof COLUNAS)[number][0];
type Mostrar = "todos" | "fabricados" | "sem-etapa1";
const MOSTRAR: { valor: Mostrar; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "fabricados", rotulo: "Fabricados" },
  { valor: "sem-etapa1", rotulo: "Fabricados sem a Etapa 1" },
];
const mostrarDaUrl = (): Mostrar => {
  const v = new URLSearchParams(window.location.search).get("mostrar");
  return v === "fabricados" || v === "sem-etapa1" ? v : "todos";
};
/** Fabricado sem a Etapa 1 da Ficha (sem a lista das fichas, por estar sem conexão, ninguém fica marcado). */
const semEtapa1 = (p: ProdutoResposta, fichas: Map<string, ItemDasFichas> | null) =>
  Boolean(fichas && ehFabricado(p) && !fichas.get(p.id)?.temEtapa1);
function passaMostrar(p: ProdutoResposta, mostrar: Mostrar, fichas: Map<string, ItemDasFichas> | null) {
  if (mostrar === "fabricados") return ehFabricado(p);
  if (mostrar === "sem-etapa1") return semEtapa1(p, fichas);
  return true;
}
function situacaoDaFicha(f: ItemDasFichas | undefined) {
  if (!f?.temEtapa1) return "Falta a Etapa 1";
  return f.situacaoFicha === "completa" ? "Ficha completa" : "Ficha pendente (falta o processo produtivo)";
}
const CHAVE_COLUNAS = "cicluz-produtos-colunas-v2";
const colunasSalvas = (): Coluna[] => {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_COLUNAS) ?? "null") as unknown;
    if (Array.isArray(v)) return COLUNAS.map(([c]) => c).filter((c) => v.includes(c));
  } catch {
    /* sem preferência guardada */
  }
  return COLUNAS.map(([c]) => c);
};
/** " (de 03/12/26 às 14:05)": de quando é a lista guardada no aparelho (datas DD/MM/AA do sistema). */
function dataDoAparelho(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return ` (de ${dia} às ${hora})`;
}
const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.";

export function ListaProdutos() {
  const perfil = useSessao();
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [busca, setBusca] = useState("");
  const [mostrar, setMostrar] = useState<Mostrar>(mostrarDaUrl);
  const [fichas, setFichas] = useState<Map<string, ItemDasFichas> | null>(null);
  // G3.05 (P-72 resposta 11): o arredondamento do preço sugerido da empresa, em centavos (texto do campo).
  const [arredondamento, setArredondamento] = useState<string>("");
  const [verInativos, setVerInativos] = useState(false);
  const [limite, setLimite] = useState(LOTE);
  const [paginaInativos, setPaginaInativos] = useState<{
    chave: string;
    itens: ProdutoResposta[];
    pagina: number;
    paginas: number;
    total: number;
  } | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [colunas, setColunas] = useState<Coluna[]>(colunasSalvas);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [confirmar, setConfirmar] = useState<string[] | null>(null);
  const [importando, setImportando] = useState(false);
  const [foto, setFoto] = useState<{ src: string; nome: string } | null>(null);
  const fim = useRef<HTMLDivElement>(null);
  const aqui = encodeURIComponent(window.location.pathname + window.location.search);

  const recarregar = useCallback(async () => {
    void chamarApi<ParametrosProdutos>("/produtos/parametros")
      // Não passa por cima do que a pessoa já começou a digitar.
      .then((p) => setArredondamento((atual) => atual || String(p.arredondamentoPreco)))
      .catch(() => setArredondamento(""));
    // A situação da Ficha de cada fabricado (Etapa 1 feita? completa?). Sem conexão, segue sem ela.
    void chamarApi<ItemDasFichas[]>("/fichas")
      .then((lista) => setFichas(new Map(lista.map((f) => [f.id, f]))))
      .catch(() => setFichas(null));
    try {
      setCarga({ situacao: "pronta", dados: await carregar() });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  // Inativos: do servidor, com a busca rodando lá (espera a pessoa parar de digitar).
  const buscarInativos = useCallback(async (termo: string, pagina: number) => {
    try {
      const r = await inativos(termo, pagina);
      setPaginaInativos((antes) => ({
        chave: termo,
        itens: pagina > 1 && antes?.chave === termo ? antes.itens.concat(r.itens) : r.itens,
        pagina: r.pagina,
        paginas: r.paginas,
        total: r.total,
      }));
    } catch (e) {
      setAviso({ tipo: "erro", texto: "Sem conexão com o servidor: " + mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    if (!verInativos) return;
    const t = window.setTimeout(() => void buscarInativos(busca, 1), 300);
    return () => window.clearTimeout(t);
  }, [verInativos, busca, buscarInativos]);

  const dados = carga.situacao === "pronta" ? carga.dados : null;
  // Sem conexão: a lista é a guardada no aparelho; o que grava (e os inativos, que só o servidor tem) fica desligado.
  const semConexao = dados?.guardadoEm ?? null;
  const ativos = useMemo(
    () =>
      dados ? ordenarRecentes(dados.ativos.filter((p) => casaBusca(p, busca) && passaMostrar(p, mostrar, fichas))) : [],
    [dados, busca, mostrar, fichas],
  );
  const visiveis: ProdutoResposta[] = verInativos ? (paginaInativos?.itens ?? []) : ativos.slice(0, limite);
  const temMais = verInativos
    ? Boolean(paginaInativos && paginaInativos.pagina < paginaInativos.paginas)
    : ativos.length > limite;
  const total = verInativos ? (paginaInativos?.total ?? 0) : ativos.length;
  const carregarMais = useCallback(() => {
    if (verInativos) {
      if (paginaInativos) void buscarInativos(paginaInativos.chave, paginaInativos.pagina + 1);
    } else setLimite((l) => l + LOTE);
  }, [verInativos, paginaInativos, buscarInativos]);
  // Fim da lista: ao aparecer na tela, carrega o próximo lote sozinho; o botão fica para quem usa teclado ou leitor de tela.
  useEffect(() => {
    const no = fim.current;
    if (!no || !temMais || !("IntersectionObserver" in window)) return;
    const obs = new IntersectionObserver(
      (es) => {
        if (es.some((x) => x.isIntersecting)) {
          obs.disconnect();
          carregarMais();
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(no);
    return () => obs.disconnect();
  }, [temMais, carregarMais, visiveis.length]);

  function alternarColuna(c: Coluna) {
    const novas = colunas.includes(c)
      ? colunas.filter((x) => x !== c)
      : COLUNAS.map(([x]) => x).filter((x) => x === c || colunas.includes(x));
    setColunas(novas);
    try {
      localStorage.setItem(CHAVE_COLUNAS, JSON.stringify(novas));
    } catch {
      /* vale só nesta visita */
    }
  }
  const marcar = (id: string, sim: boolean) =>
    setSelecionados((s) => {
      const n = new Set(s);
      if (sim) n.add(id);
      else n.delete(id);
      return n;
    });

  function baixarPlanilha() {
    if (!dados) return;
    if (!dados.canais.length) {
      setAviso({ tipo: "erro", texto: "Nenhum canal de venda: cadastre os subgrupos em VND - Grupos de Vendas." });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csvPrecos(dados.ativos, dados.canais)], { type: "text/csv;charset=utf-8" }));
    a.download = "precos-por-canal-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setAviso({
      tipo: "ok",
      texto: `Planilha com ${dados.ativos.length} produto(s) e ${dados.canais.length} canal(is).`,
    });
  }

  async function gravarArredondamento() {
    const v = Math.round(Number(arredondamento.replace(",", ".")));
    if (!(v >= 1 && v <= 100)) {
      setAviso({ tipo: "erro", texto: "O arredondamento vai de 1 a 100 centavos (5 = R$ 0,05)." });
      return;
    }
    try {
      const p = await chamarApi<ParametrosProdutos>("/produtos/parametros", {
        metodo: "PUT",
        corpo: { arredondamentoPreco: v },
      });
      setArredondamento(String(p.arredondamentoPreco));
      setAviso({
        tipo: "ok",
        texto:
          p.arredondamentoPreco === 1
            ? "Preço sugerido arredondado só nos centavos."
            : `Preço sugerido arredondado para cima em múltiplos de ${p.arredondamentoPreco} centavos (ex.: 7,31 vira ${ProdutoRegras.arredondarPrecoParaCima(7.31, p.arredondamentoPreco).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}).`,
      });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    }
  }

  async function revincular() {
    if (
      !window.confirm(
        "Casa de novo o grupo e o local de cada produto pelo nome que veio do app, usando os grupos de mercadorias e a árvore de locais de agora. Vínculo escolhido à mão no produto não muda. Revincular?",
      )
    )
      return;
    try {
      const r = await chamarApi<{ mudaram: number }>("/produtos/revincular", { metodo: "POST" });
      setAviso({
        tipo: "ok",
        texto: r.mudaram
          ? `${r.mudaram} produto(s) com vínculo atualizado.`
          : "Nada mudou: os vínculos já estão em dia.",
      });
      await recarregar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: "Não foi possível revincular no servidor: " + mensagemDe(e) });
    }
  }

  async function inativarLote(ids: string[]) {
    if (!dados) return;
    const marcados = dados.ativos.filter((p) => ids.includes(p.id) && p.status === "ativo");
    // O fabricado se inativa na Ficha do Produto (a situação é da Etapa 1): fica de fora, com o aviso.
    const alvos = marcados.filter((p) => !ehFabricado(p));
    const fabricados = marcados.length - alvos.length;
    let feitos = 0;
    try {
      for (const p of alvos) {
        await chamarApi(`/produtos/item/${encodeURIComponent(p.id)}`, {
          metodo: "PUT",
          corpo: paraEditar(p, { status: "inativo", liberadoCompra: false }),
        });
        feitos++;
      }
      setAviso({
        tipo: "ok",
        texto:
          `${feitos} produto(s) inativado(s).` +
          (fabricados ? ` ${fabricados} fabricado(s) ficaram ativos: inative na Ficha do Produto.` : ""),
      });
    } catch (e) {
      setAviso({ tipo: "erro", texto: `${feitos} inativado(s); parou no servidor: ${mensagemDe(e)}` });
    }
    setSelecionados((s) => {
      const n = new Set(s);
      ids.forEach((id) => n.delete(id));
      return n;
    });
    setConfirmar(null);
    await recarregar();
  }

  const admin = perfil.papel === "administrador";
  const novo = `/novo/produtos/novo?volta=${aqui}`;
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Produtos"
      subtitulo="Saídas · Mercadorias / Cadastros Geral / MER - Produtos"
      acoes={
        <a className="botao botao-cheio" href={novo}>
          Novo produto
        </a>
      }
    >
      <div className="lista-topo">
        <div className="campo lista-busca">
          <input
            type="search"
            aria-label="Buscar por nome, código interno, código de barras ou marca"
            placeholder="Buscar por nome, código interno, código de barras ou marca"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setLimite(LOTE);
            }}
          />
        </div>
        <label className="campo">
          <span className="rotulo">Mostrar</span>
          <select
            value={mostrar}
            disabled={verInativos}
            onChange={(e) => {
              setMostrar(e.target.value as Mostrar);
              setLimite(LOTE);
            }}
          >
            {MOSTRAR.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.rotulo}
                {dados ? ` (${dados.ativos.filter((p) => passaMostrar(p, m.valor, fichas)).length})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span className="rotulo">Arredondar o preço sugerido para cima em múltiplos de (centavos)</span>
          <span className="campo-linha">
            <input
              inputMode="numeric"
              value={arredondamento}
              disabled={!admin || Boolean(semConexao)}
              onChange={(e) => setArredondamento(e.target.value.replace(/\D/g, "").slice(0, 3))}
              aria-describedby="arredondamento-dica"
            />
            {admin ? (
              <button
                type="button"
                className="botao"
                disabled={Boolean(semConexao)}
                onClick={() => void gravarArredondamento()}
              >
                Salvar arredondamento
              </button>
            ) : null}
          </span>
          <small id="arredondamento-dica" className="texto-suave">
            Vale para o preço calculado (custo + margem) desta empresa. Ex.: 5 faz 7,31 virar 7,35. 1 = só nos centavos.
            {admin ? "" : " Só o administrador muda."}
          </small>
        </label>
        <div className="botoes">
          <button
            type="button"
            className="botao"
            disabled={Boolean(semConexao)}
            onClick={() => {
              setVerInativos(!verInativos);
              setLimite(LOTE);
              setPaginaInativos(null);
            }}
          >
            {verInativos ? "Ativos" : "Inativos"}
          </button>
          <button
            type="button"
            className="botao"
            title="Baixar a planilha dos preços por canal de venda"
            onClick={baixarPlanilha}
          >
            Preços por canal
          </button>
          {admin ? (
            <>
              <button
                type="button"
                className="botao"
                aria-label="Importar do app de produtos"
                disabled={Boolean(semConexao)}
                onClick={() => setImportando(true)}
              >
                Importar
              </button>
              <button
                type="button"
                className="botao"
                aria-label="Revincular grupo e local"
                disabled={Boolean(semConexao)}
                onClick={() => void revincular()}
              >
                Revincular
              </button>
            </>
          ) : null}
          <details className="colunas">
            <summary className="botao">Colunas</summary>
            <div className="colunas-menu">
              {COLUNAS.map(([c, rotulo]) => (
                <label key={c} className="marcar">
                  <input type="checkbox" checked={colunas.includes(c)} onChange={() => alternarColuna(c)} />
                  <span>{rotulo}</span>
                </label>
              ))}
            </div>
          </details>
        </div>
      </div>
      {semConexao ? (
        <div className="aviso aviso-alerta sem-conexao" role="status">
          <p>
            Sem conexão com o servidor: mostrando os produtos ativos guardados neste aparelho
            {dataDoAparelho(semConexao)}. Inativos, inativar, importar e revincular precisam de conexão.
          </p>
          <button type="button" className="botao" onClick={() => void recarregar()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {selecionados.size ? (
        <div className="lote" role="group" aria-label="Seleção">
          <strong>{selecionados.size} produto(s) selecionado(s)</strong>
          <button
            type="button"
            className="botao"
            onClick={() => setSelecionados(new Set([...selecionados, ...visiveis.map((p) => p.id)]))}
          >
            Selecionar os mostrados
          </button>
          <button type="button" className="botao" onClick={() => setSelecionados(new Set())}>
            Limpar seleção
          </button>
          <button
            type="button"
            className="botao botao-perigo"
            disabled={Boolean(semConexao)}
            onClick={() => setConfirmar([...selecionados])}
          >
            Inativar selecionados
          </button>
        </div>
      ) : null}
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
          <p className="texto-suave lista-conta">
            {verInativos && !paginaInativos ? "Buscando no servidor… " : ""}
            {total}{" "}
            {total === 1
              ? verInativos
                ? "produto inativo"
                : "produto ativo"
              : verInativos
                ? "produtos inativos"
                : "produtos ativos"}
          </p>
          {visiveis.length === 0 ? (
            <p className="texto-suave">
              {busca
                ? "Nenhum produto com essa busca."
                : !verInativos && mostrar !== "todos"
                  ? "Nenhum produto com esse filtro."
                  : verInativos
                    ? "Nenhum produto inativo."
                    : "Nenhum produto cadastrado."}
            </p>
          ) : (
            <ul className="produtos" aria-label="Produtos">
              {visiveis.map((p) => {
                const d = dados!;
                const est = d.estado.get(p.id);
                const fabricado = ehFabricado(p);
                const faltaEtapa1 = semEtapa1(p, fichas);
                const regra = faltaEtapa1 ? ["faça a Etapa 1 da Ficha do Produto", ...foraDaRegra(p)] : foraDaRegra(p);
                const falta = vinculoFalta(p);
                const compra = situacaoCompra(p, d.comFornecedor.has(p.id));
                const preco = Number(p.precoVenda) || 0;
                const agora = precoAtual(p);
                const fotoUrl = typeof p.dados["fotoUrl"] === "string" ? (p.dados["fotoUrl"] as string) : null;
                const unidade = String(p.dados["unidade"] ?? "");
                const ref = d.referencia.get(p.id);
                const marcas = (
                  [
                    ["vende", "Mais vende"],
                    ["compra", "Mais compramos"],
                    ["lucro", "Mais lucro"],
                  ] as const
                ).filter(([k]) => d.bolinhas[k].has(p.id));
                return (
                  <li key={p.id} className={"produto" + (p.status !== "ativo" ? " produto-inativo" : "")}>
                    <input
                      type="checkbox"
                      className="produto-marca"
                      aria-label={`Selecionar ${p.nome}`}
                      checked={selecionados.has(p.id)}
                      onChange={(e) => marcar(p.id, e.target.checked)}
                    />
                    {fotoUrl ? (
                      <button
                        type="button"
                        className="produto-foto"
                        aria-label={`Ampliar foto de ${p.nome}`}
                        onClick={() => setFoto({ src: fotoUrl, nome: p.nome })}
                      >
                        <img src={fotoUrl} alt="" />
                      </button>
                    ) : (
                      <span className="produto-foto produto-sem-foto" aria-hidden="true">
                        ▦
                      </span>
                    )}
                    <div className="produto-principal">
                      <span className="produto-nome">
                        <strong>{p.nome}</strong>
                        {regra.length ? (
                          <span
                            className="alerta-regra"
                            role="img"
                            aria-label={"Corrigir: " + regra.join("; ")}
                            title={"Corrigir: " + regra.join("; ")}
                          >
                            !
                          </span>
                        ) : null}
                        {marcas.map(([k, t]) => (
                          <span key={k} className={"bolinha bolinha-" + k} role="img" aria-label={t} title={t} />
                        ))}
                      </span>
                      <small>
                        {[
                          p.codigoInterno || "Sem código",
                          p.marca || "Sem marca",
                          nomeGrupo(d.grupos, p.grupoId, p.subgrupoId),
                          ...(fabricado && fichas ? [situacaoDaFicha(fichas.get(p.id))] : []),
                        ].join(" · ")}
                        {falta ? (
                          <>
                            {" "}
                            · <span className="texto-alerta">{falta}</span>
                          </>
                        ) : null}
                      </small>
                    </div>
                    <dl className="produto-colunas">
                      {colunas.includes("tipo") ? (
                        <div>
                          <dt>Tipo</dt>
                          <dd>{p.tipo === "revenda" ? "Revenda" : "Transformação"}</dd>
                        </div>
                      ) : null}
                      {colunas.includes("estoque") ? (
                        <div>
                          <dt>Estoque</dt>
                          <dd>
                            {numero(est?.saldo ?? 0)} {unidade}
                          </dd>
                        </div>
                      ) : null}
                      {colunas.includes("minmax") ? (
                        <div>
                          <dt>Mín · Máx</dt>
                          <dd>
                            {numero(p.dados["estoqueMin"])} · {numero(p.dados["estoqueMax"])}
                          </dd>
                        </div>
                      ) : null}
                      {colunas.includes("preco") ? (
                        <div>
                          <dt>Preço</dt>
                          <dd>
                            {preco ? moeda(agora) + (agora < preco ? " (promoção)" : "") : "Sem preço"}
                            {ref != null ? <small> · referência {moeda(ref)}</small> : null}
                          </dd>
                        </div>
                      ) : null}
                      {colunas.includes("compra") ? (
                        <div>
                          <dt>Compra</dt>
                          <dd>
                            <span className={"etiqueta etiqueta-" + compra.tom}>{compra.texto}</span>
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                    <div className="produto-acoes">
                      <span className="etiqueta">{p.status === "ativo" ? "Ativo" : "Inativo"}</span>
                      <a
                        className="botao"
                        href={
                          fabricado
                            ? `/novo/fichas/${encodeURIComponent(p.id)}?volta=${aqui}`
                            : `/novo/produtos/${encodeURIComponent(p.id)}?volta=${aqui}`
                        }
                        aria-label={
                          fabricado
                            ? faltaEtapa1
                              ? `Fazer a Etapa 1 de ${p.nome}`
                              : `Editar a Ficha de ${p.nome}`
                            : `Editar ${p.nome}`
                        }
                      >
                        {fabricado ? (faltaEtapa1 ? "Fazer a Etapa 1" : "Editar") : "Editar"}
                      </a>
                      {fabricado && !faltaEtapa1 && fichas ? (
                        <a
                          className="botao"
                          href={`/novo/produtos/${encodeURIComponent(p.id)}?ficha=1&etapa=${p.papelProducao === "base" ? 4 : 2}&volta=${aqui}`}
                        >
                          {p.papelProducao === "base" ? "Etapa 4" : "Etapas 2 a 4"}
                        </a>
                      ) : null}
                      {p.status === "ativo" && !fabricado ? (
                        <button
                          type="button"
                          className="botao botao-perigo"
                          aria-label={`Inativar ${p.nome}`}
                          disabled={Boolean(semConexao)}
                          onClick={() => setConfirmar([p.id])}
                        >
                          Inativar
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div ref={fim} className="lista-fim">
            {temMais ? (
              <button type="button" className="botao" onClick={carregarMais}>
                Mostrar mais
              </button>
            ) : visiveis.length > LOTE ? (
              <small className="texto-suave">Fim da lista.</small>
            ) : null}
          </div>
        </>
      )}
      {confirmar ? (
        <Inativar
          ids={confirmar}
          aoFechar={() => setConfirmar(null)}
          aoConfirmar={() => void inativarLote(confirmar)}
        />
      ) : null}
      {importando && dados ? (
        <ImportarApp
          grupos={dados.grupos}
          arvore={dados.arvore}
          aoFechar={() => setImportando(false)}
          aoTerminar={(t) => {
            setImportando(false);
            setAviso({ tipo: "ok", texto: t });
            void recarregar();
          }}
        />
      ) : null}
      {foto ? <FotoAmpliada {...foto} aoFechar={() => setFoto(null)} /> : null}
    </Tela>
  );
}

/** Inativar com a frase (cuidado do "excluir em lote" do oficial): nada é apagado e cada um pode ser ativado de novo. */
function Inativar(props: { ids: string[]; aoFechar: () => void; aoConfirmar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const frase = ProdutoRegras.fraseInativacao(props.ids.length);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="janela"
      onClose={props.aoFechar}
      aria-label={`Inativar ${props.ids.length} produto(s)`}
    >
      <div className="janela-topo">
        <h2>Inativar {props.ids.length} produto(s)</h2>
      </div>
      <div className="janela-conteudo">
        <p>Os produtos saem de uso nesta loja. Nada é apagado e cada um pode ser ativado de novo.</p>
        <label className="campo">
          <span className="rotulo">Digite {frase} para confirmar</span>
          <input autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
      <div className="janela-rodape">
        <button type="button" className="botao" onClick={props.aoFechar}>
          Cancelar
        </button>
        <button
          type="button"
          className="botao botao-perigo"
          onClick={() =>
            texto.trim().toUpperCase() === frase ? props.aoConfirmar() : setErro("Digite exatamente " + frase + ".")
          }
        >
          Inativar
        </button>
      </div>
    </dialog>
  );
}

function FotoAmpliada(props: { src: string; nome: string; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="janela" onClose={props.aoFechar} aria-label={`Foto de ${props.nome}`}>
      <div className="janela-topo">
        <h2>{props.nome}</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={props.aoFechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">
        <img className="foto-ampliada" src={props.src} alt={`Foto de ${props.nome}`} />
      </div>
    </dialog>
  );
}
