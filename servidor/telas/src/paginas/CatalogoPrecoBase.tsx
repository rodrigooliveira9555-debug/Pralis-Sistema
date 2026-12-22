import {
  NOMES_ORIGEM_PRECO_BASE,
  NOMES_ORIGEM_VINCULO,
  NOMES_SITUACAO_VINCULO,
  ordenarVinculos,
  produtosDoPrecoBase,
  type CatalogoResposta,
  type HistoricoResposta,
  type MesesDoHistorico,
  type ProdutoDoCatalogo,
  type SituacaoVinculo,
  type VersaoPrecoBase,
  type Vinculo,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Catálogo e Preço-Base (Saídas · Mercadorias › Cadastros Geral; migração para React, entrega 12, 21/12/2026). Quem vende o quê
// (vínculo fornecedor–produto), o que já foi comprado e o preço de referência (preço-base) de cada produto. Os dados continuam no
// documento do Compras, que a cotação do site antigo usa; quem grava é o servidor. Era dist/compras/telas-cadastro.js.
type Aba = "catalogo" | "historico" | "preco";
type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: CatalogoResposta };
type Modo =
  | null
  | { tipo: "vincular"; fornecedorId: string; produtoId: string; preco: string }
  | { tipo: "preco"; produto: ProdutoDoCatalogo; valor: string; versoes: VersaoPrecoBase[] | null };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const reais = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "—"
    : v.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 2,
        maximumFractionDigits: Math.round(v * 100) === v * 100 ? 2 : 4,
      });
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataLonga = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "—");
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
/** O valor digitado (com vírgula) em centavos; null se vazio ou não for número. */
const centavosDe = (texto: string): number | null => {
  const n = lerNumero(texto);
  return n == null ? null : Math.round(n * 100);
};
const temMaisDeDuasCasas = (texto: string) => {
  const n = lerNumero(texto);
  return n != null && Math.abs(Math.round(n * 100) - n * 100) > 1e-6;
};

export function CatalogoPrecoBase() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [aba, setAba] = useState<Aba>("catalogo");
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<CatalogoResposta>("/compras/catalogo") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const fornecedor = useMemo(() => new Map((d?.fornecedores ?? []).map((f) => [f.id, f])), [d]);
  const produto = useMemo(() => new Map((d?.produtos ?? []).map((p) => [p.id, p])), [d]);
  const nomeFornecedor = useCallback(
    (id: string) => fornecedor.get(id)?.nome ?? "Fornecedor não encontrado",
    [fornecedor],
  );
  const nomeProduto = useCallback((id: string) => produto.get(id)?.descricao ?? "Produto não encontrado", [produto]);

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      await recarregar();
      setModo(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  function abrirPreco(p: ProdutoDoCatalogo) {
    setAviso(null);
    setModo({
      tipo: "preco",
      produto: p,
      valor: p.precoBase ? p.precoBase.valor.toFixed(2).replace(".", ",") : "",
      versoes: null,
    });
    chamarApi<{ versoes: VersaoPrecoBase[] }>(`/compras/precos-base/${encodeURIComponent(p.id)}`)
      .then((r) => setModo((m) => (m?.tipo === "preco" && m.produto.id === p.id ? { ...m, versoes: r.versoes } : m)))
      .catch(() => setModo((m) => (m?.tipo === "preco" && m.produto.id === p.id ? { ...m, versoes: [] } : m)));
  }

  function salvar() {
    if (!modo) return;
    if (modo.tipo === "vincular") {
      if (!modo.fornecedorId || !modo.produtoId)
        return setAviso({ tipo: "erro", texto: "Escolha o fornecedor e o produto." });
      const preco = modo.preco.trim() ? centavosDe(modo.preco) : null;
      if (modo.preco.trim() && (preco == null || preco < 0))
        return setAviso({ tipo: "erro", texto: "Preço ofertado: use só números, ex.: 12,50." });
      if (temMaisDeDuasCasas(modo.preco)) return setAviso({ tipo: "erro", texto: "Use no máximo 2 casas decimais." });
      void executar(
        () =>
          chamarApi("/compras/catalogo/vinculos", {
            metodo: "POST",
            corpo: { fornecedorId: modo.fornecedorId, produtoId: modo.produtoId, precoOfertadoCentavos: preco },
          }),
        "Vínculo criado.",
      );
      return;
    }
    const valor = centavosDe(modo.valor);
    if (valor == null || valor <= 0) return setAviso({ tipo: "erro", texto: "Informe um valor maior que zero." });
    if (temMaisDeDuasCasas(modo.valor)) return setAviso({ tipo: "erro", texto: "Use no máximo 2 casas decimais." });
    void executar(
      () =>
        chamarApi(`/compras/precos-base/${encodeURIComponent(modo.produto.id)}`, {
          metodo: "PUT",
          corpo: { valorCentavos: valor },
        }),
      "Preço-base salvo.",
    );
  }

  function decidir(v: Vinculo, status: "aprovado" | "rejeitado") {
    void executar(
      () =>
        chamarApi(`/compras/catalogo/vinculos/${encodeURIComponent(v.id)}/decisao`, {
          metodo: "POST",
          corpo: { status },
        }),
      status === "aprovado" ? "Vínculo aprovado." : "Sugestão rejeitada.",
    );
  }

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Catálogo e Preço-Base"
      subtitulo="Quem vende o quê, histórico de compras e preço-base"
      acoes={
        modo ? (
          <>
            <button type="button" className="botao" onClick={() => setModo(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : d?.podeEditar && aba === "catalogo" ? (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              setAviso(null);
              setModo({ tipo: "vincular", fornecedorId: "", produtoId: "", preco: "" });
            }}
          >
            Vincular produto
          </button>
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
      ) : modo?.tipo === "vincular" ? (
        <FormVinculo d={carga.d} modo={modo} mudar={(m) => setModo({ ...modo, ...m })} />
      ) : modo?.tipo === "preco" ? (
        <FormPrecoBase modo={modo} mudar={(valor) => setModo({ ...modo, valor })} />
      ) : (
        <>
          <div className="bloco">
            <p className="texto-suave">
              Quem vende o quê, o que já foi comprado e o preço de referência de cada produto.
            </p>
            <EscolhaUnica
              rotulo="Ver"
              opcoes={[
                { valor: "catalogo", titulo: "Catálogo fornecedor–produto" },
                { valor: "historico", titulo: "Histórico de compras" },
                { valor: "preco", titulo: "Preço-base" },
              ]}
              valor={aba}
              aoEscolher={(v) => {
                setAviso(null);
                setAba(v);
              }}
            />
          </div>
          {aba === "catalogo" ? (
            <Catalogo
              d={carga.d}
              nomeFornecedor={nomeFornecedor}
              nomeProduto={nomeProduto}
              ocupado={ocupado}
              decidir={decidir}
            />
          ) : aba === "historico" ? (
            <Historico nomeFornecedor={nomeFornecedor} nomeProduto={nomeProduto} />
          ) : (
            <PrecoBase d={carga.d} abrir={abrirPreco} />
          )}
        </>
      )}
    </Tela>
  );
}

function Catalogo(props: {
  d: CatalogoResposta;
  nomeFornecedor: (id: string) => string;
  nomeProduto: (id: string) => string;
  ocupado: boolean;
  decidir: (v: Vinculo, status: "aprovado" | "rejeitado") => void;
}) {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");
  const [fornecedorId, setFornecedorId] = useState("");
  const [origem, setOrigem] = useState("");
  const { nomeFornecedor, nomeProduto } = props;
  const lista = useMemo(() => {
    const k = chave(busca.trim());
    return ordenarVinculos(
      props.d.vinculos.filter(
        (v) =>
          (!situacao || v.status === situacao) &&
          (!fornecedorId || v.fornecedorId === fornecedorId) &&
          (!origem || v.origem === origem) &&
          (!k || chave(nomeFornecedor(v.fornecedorId) + " " + nomeProduto(v.produtoId)).includes(k)),
      ),
      nomeFornecedor,
    );
  }, [props.d, busca, situacao, fornecedorId, origem, nomeFornecedor, nomeProduto]);
  const pendentes = props.d.vinculos.filter((v) => v.status === "pendente").length;
  return (
    <Secao
      titulo="Catálogo fornecedor–produto"
      sub={`${props.d.vinculos.length} vínculo(s)${pendentes ? ` · ${pendentes} pendente(s) de aprovação` : ""}.`}
    >
      <div className="campo">
        <input
          type="search"
          aria-label="Buscar vínculo pelo fornecedor ou pelo produto"
          placeholder="Buscar fornecedor ou produto"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <Campo rotulo="Situação">
        {(a) => (
          <Select
            id={a.id}
            valor={situacao}
            vazio="Todas"
            opcoes={Object.entries(NOMES_SITUACAO_VINCULO) as [SituacaoVinculo, string][]}
            aoMudar={setSituacao}
          />
        )}
      </Campo>
      <Campo rotulo="Fornecedor">
        {(a) => (
          <Select
            id={a.id}
            valor={fornecedorId}
            vazio="Todos"
            opcoes={props.d.fornecedores.map((f) => [f.id, f.nome] as const)}
            aoMudar={setFornecedorId}
          />
        )}
      </Campo>
      <Campo rotulo="Origem">
        {(a) => (
          <Select
            id={a.id}
            valor={origem}
            vazio="Todas"
            opcoes={Object.entries(NOMES_ORIGEM_VINCULO)}
            aoMudar={setOrigem}
          />
        )}
      </Campo>
      {!lista.length ? (
        <p className="texto-suave">Nenhum vínculo com esses filtros.</p>
      ) : (
        <ul className="lista" aria-label="Vínculos fornecedor–produto">
          {lista.map((v) => (
            <li key={v.id} className={v.status === "rejeitado" ? "item item-inativo" : "item"}>
              <div className="item-principal">
                <strong>{nomeProduto(v.produtoId)}</strong>
                <small>
                  {[
                    nomeFornecedor(v.fornecedorId),
                    NOMES_ORIGEM_VINCULO[v.origem],
                    NOMES_SITUACAO_VINCULO[v.status],
                    v.precoOfertado != null ? "ofertado " + reais(v.precoOfertado) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              {props.d.podeEditar && v.origem === "fornecedor" && v.status === "pendente" ? (
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    disabled={props.ocupado}
                    aria-label={`Rejeitar ${nomeProduto(v.produtoId)} de ${nomeFornecedor(v.fornecedorId)}`}
                    onClick={() => props.decidir(v, "rejeitado")}
                  >
                    Rejeitar
                  </button>
                  <button
                    type="button"
                    className="botao botao-cheio"
                    disabled={props.ocupado}
                    aria-label={`Aprovar ${nomeProduto(v.produtoId)} de ${nomeFornecedor(v.fornecedorId)}`}
                    onClick={() => props.decidir(v, "aprovado")}
                  >
                    Aprovar
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="texto-suave">
        Vínculo criado por Compras nasce aprovado. Só a sugestão vinda do fornecedor pede aprovação.
      </p>
    </Secao>
  );
}

function FormVinculo(props: {
  d: CatalogoResposta;
  modo: { fornecedorId: string; produtoId: string; preco: string };
  mudar: (m: Partial<{ fornecedorId: string; produtoId: string; preco: string }>) => void;
}) {
  const fornecedores = props.d.fornecedores.filter((f) => f.ativo);
  const produtos = props.d.produtos.filter((p) => p.ativo);
  return (
    <Secao titulo="Vincular produto ao fornecedor">
      <Campo rotulo="Fornecedor *">
        {(a) => (
          <Select
            id={a.id}
            valor={props.modo.fornecedorId}
            vazio="Selecione o fornecedor"
            opcoes={fornecedores.map((f) => [f.id, f.nome] as const)}
            aoMudar={(v) => props.mudar({ fornecedorId: v })}
          />
        )}
      </Campo>
      <Campo rotulo="Produto *">
        {(a) => (
          <Select
            id={a.id}
            valor={props.modo.produtoId}
            vazio="Selecione o produto"
            opcoes={produtos.map((p) => [p.id, p.descricao] as const)}
            aoMudar={(v) => props.mudar({ produtoId: v })}
          />
        )}
      </Campo>
      <Campo rotulo="Preço ofertado (opcional)" dica="Em reais, ex.: 12,50.">
        {(a) => (
          <input
            {...a}
            inputMode="decimal"
            placeholder="Opcional"
            value={props.modo.preco}
            onChange={(e) => props.mudar({ preco: e.target.value })}
          />
        )}
      </Campo>
    </Secao>
  );
}

function Historico(props: { nomeFornecedor: (id: string) => string; nomeProduto: (id: string) => string }) {
  const [meses, setMeses] = useState<MesesDoHistorico>(3);
  const [busca, setBusca] = useState("");
  const [r, setR] = useState<HistoricoResposta | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setErro("");
    chamarApi<HistoricoResposta>(`/compras/historico-compras?meses=${meses}`)
      .then((x) => vivo && setR(x))
      .catch((e: unknown) => vivo && setErro(mensagemDe(e)));
    return () => {
      vivo = false;
    };
  }, [meses]);
  const { nomeFornecedor, nomeProduto } = props;
  const linhas = useMemo(() => {
    const k = chave(busca.trim());
    return (r?.linhas ?? [])
      .filter((m) => !k || chave(nomeProduto(m.produtoId) + " " + nomeFornecedor(m.fornecedorId)).includes(k))
      .sort((a, b) => nomeProduto(a.produtoId).localeCompare(nomeProduto(b.produtoId), "pt-BR"));
  }, [r, busca, nomeFornecedor, nomeProduto]);
  return (
    <Secao titulo="Histórico de compras" {...(r ? { sub: `Desde ${dataLonga(r.desde)}.` } : {})}>
      <EscolhaUnica
        rotulo="Período"
        opcoes={[
          { valor: "1", titulo: "1 mês" },
          { valor: "3", titulo: "3 meses" },
          { valor: "6", titulo: "6 meses" },
          { valor: "12", titulo: "12 meses" },
        ]}
        valor={String(meses) as "1" | "3" | "6" | "12"}
        aoEscolher={(v) => setMeses(Number(v) as MesesDoHistorico)}
      />
      <div className="campo">
        <input
          type="search"
          aria-label="Buscar compra pelo produto ou pelo fornecedor"
          placeholder="Buscar produto ou fornecedor"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : !r ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : !linhas.length ? (
        <p className="texto-suave">Nenhuma compra no período.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela" aria-label="Histórico de compras">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Fornecedor</th>
                <th scope="col">Última compra</th>
                {["Último custo", "Menor", "Maior", "Compras", "Quantidade"].map((t) => (
                  <th key={t} scope="col" className="numero">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((m) => (
                <tr key={m.produtoId + "|" + m.fornecedorId}>
                  <td>{nomeProduto(m.produtoId)}</td>
                  <td>{nomeFornecedor(m.fornecedorId)}</td>
                  <td>{dataLonga(m.ultima)}</td>
                  <td className="numero">{reais(m.ultimo)}</td>
                  <td className="numero">{reais(m.menor)}</td>
                  <td className="numero">{reais(m.maior)}</td>
                  <td className="numero">{m.compras}</td>
                  <td className="numero">{numero(m.quantidade)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="texto-suave">
        Inclui o histórico importado e as compras feitas aqui (pedidos comprados e recebidos).
      </p>
    </Secao>
  );
}

function PrecoBase(props: { d: CatalogoResposta; abrir: (p: ProdutoDoCatalogo) => void }) {
  const [busca, setBusca] = useState("");
  const [soSem, setSoSem] = useState(false);
  const ativos = useMemo(() => produtosDoPrecoBase(props.d.produtos), [props.d]);
  const semPreco = ativos.filter((p) => !p.precoBase).length;
  const lista = useMemo(() => {
    const k = chave(busca.trim());
    return ativos.filter(
      (p) => (!soSem || !p.precoBase) && (!k || chave(p.descricao + " " + p.codigoInterno).includes(k)),
    );
  }, [ativos, busca, soSem]);
  // Muitos produtos: a lista mostra os primeiros 200 do filtro (a busca acha os outros).
  const LIMITE = 200;
  return (
    <Secao
      titulo="Preço-base"
      sub="Preço de referência de cada produto liberado para compra. Na cotação, oferta até este valor é comprada automaticamente; acima dele vai para você decidir. Ao fechar uma cotação, ele só desce."
    >
      <div className="campo">
        <input
          type="search"
          aria-label="Buscar produto pelo nome ou pelo código"
          placeholder="Buscar produto ou código"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <EscolhaUnica
        rotulo="Mostrar"
        opcoes={[
          { valor: "todos", titulo: "Todos" },
          { valor: "sem", titulo: `Sem preço-base (${semPreco})` },
        ]}
        valor={soSem ? "sem" : "todos"}
        aoEscolher={(v) => setSoSem(v === "sem")}
      />
      {!lista.length ? (
        <p className="texto-suave">Nenhum produto com esse filtro.</p>
      ) : (
        <ul className="lista" aria-label="Preço-base dos produtos">
          {lista.slice(0, LIMITE).map((p) => (
            <li key={p.id} className="item">
              <div className="item-principal">
                <strong>{p.descricao}</strong>
                <small>
                  {[
                    p.codigoInterno ? "cód. " + p.codigoInterno : "",
                    p.precoBase ? reais(p.precoBase.valor) + " por " + p.unidade : "Sem preço-base",
                    p.precoBase ? (NOMES_ORIGEM_PRECO_BASE[p.precoBase.origem] ?? p.precoBase.origem) : "",
                    p.precoBase ? "desde " + dataLonga(p.precoBase.desde) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              {props.d.podeEditar ? (
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`${p.precoBase ? "Alterar" : "Definir"} o preço-base de ${p.descricao}`}
                    onClick={() => props.abrir(p)}
                  >
                    {p.precoBase ? "Alterar" : "Definir"}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {lista.length > LIMITE ? (
        <p className="texto-suave">
          Mostrando {LIMITE} de {lista.length}. Use a busca para achar os outros.
        </p>
      ) : null}
    </Secao>
  );
}

function FormPrecoBase(props: {
  modo: { produto: ProdutoDoCatalogo; valor: string; versoes: VersaoPrecoBase[] | null };
  mudar: (valor: string) => void;
}) {
  const p = props.modo.produto;
  return (
    <>
      <Secao
        titulo={p.precoBase ? "Alterar preço-base" : "Definir preço-base"}
        sub={p.descricao + (p.codigoInterno ? " · " + p.codigoInterno : "")}
      >
        <Campo
          rotulo={`Preço-base (R$ por ${p.unidade || "unidade"})`}
          dica="Vale para as próximas cotações. Cotações já abertas mantêm o valor congelado no envio."
        >
          {(a) => (
            <input
              {...a}
              inputMode="decimal"
              placeholder="0,00"
              value={props.modo.valor}
              onChange={(e) => props.mudar(e.target.value)}
            />
          )}
        </Campo>
      </Secao>
      <Secao titulo="Histórico do preço-base">
        {props.modo.versoes == null ? (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        ) : !props.modo.versoes.length ? (
          <p className="texto-suave">Sem preço-base até agora.</p>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela" aria-label="Histórico do preço-base">
              <thead>
                <tr>
                  <th scope="col" className="numero">
                    Valor
                  </th>
                  <th scope="col">Origem</th>
                  <th scope="col">Desde</th>
                  <th scope="col">Até</th>
                </tr>
              </thead>
              <tbody>
                {props.modo.versoes.map((v) => (
                  <tr key={v.id || v.desde + v.valor}>
                    <td className="numero">{reais(v.valor)}</td>
                    <td>{NOMES_ORIGEM_PRECO_BASE[v.origem] ?? v.origem}</td>
                    <td>{dataLonga(v.desde)}</td>
                    <td>{v.ate ? dataLonga(v.ate) : "Vigente"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
    </>
  );
}
