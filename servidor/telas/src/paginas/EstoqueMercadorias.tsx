import { ContagemEstoque as CE } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Grupo Mercadorias (Saídas · Mercadorias › Estoques; migração para React, entrega 13, 21/12/2026): o saldo por produto, com os
// indicadores (no mínimo, dá para completar, sem faixa), os filtros e o extrato auditável dos movimentos. Só leitura: alteram o saldo o
// recebimento conferido, a conferência aprovada e a Produção. Era a tela "estoque" de dist/compras/telas-recebimento.js.
type Grupo = { id: string; nome: string; subgrupos: { id: string; nome: string }[] };
type Dados = CE.EstoqueResposta & { grupos: Grupo[] };
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Indicador = "" | "no_minimo" | "completar" | "sem_faixa";
type Extrato = { produtoId: string; de: string; ate: string };
type RespostaExtrato = {
  movimentos: CE.MovimentoDoExtrato[];
  produtos: { id: string; descricao: string }[];
  pessoas: { id: string; nome: string }[];
};

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

async function carregar(): Promise<Dados> {
  const [r, { documentos }] = await Promise.all([
    chamarApi<CE.EstoqueResposta>("/compras/estoque"),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(
      "/documentos?chaves=cicluz-financial-hierarchy-v1",
    ).catch(() => ({
      documentos: [] as { chave: string; valor: string }[],
    })),
  ]);
  let hierarquia: { mercadorias?: unknown } | null = null;
  try {
    hierarquia = JSON.parse(documentos[0]?.valor ?? "null") as { mercadorias?: unknown } | null;
  } catch {
    hierarquia = null;
  }
  const grupos = lista(hierarquia?.mercadorias)
    .filter((g) => g["id"] != null)
    .map((g) => ({
      id: String(g["id"]),
      nome: String(g["name"] ?? ""),
      subgrupos: lista(g["children"]).map((s) => ({ id: String(s["id"]), nome: String(s["name"] ?? "") })),
    }));
  return { ...r, grupos };
}

export function EstoqueMercadorias() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [extrato, setExtrato] = useState<Extrato | null>(null);
  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await carregar() });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);
  const d = carga.situacao === "pronta" ? carga.d : null;
  const nomeGrupo = useCallback(
    (g: string, s: string) => {
      const grupo = d?.grupos.find((x) => x.id === g);
      if (!grupo) return g ? "Grupo não encontrado" : "Sem grupo";
      const sub = grupo.subgrupos.find((x) => x.id === s);
      return sub ? `${grupo.nome} › ${sub.nome}` : grupo.nome;
    },
    [d],
  );
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Grupo Mercadorias"
      subtitulo="Saldo por produto e extrato do estoque"
      acoes={
        extrato ? (
          <button type="button" className="botao" onClick={() => setExtrato(null)}>
            Fechar
          </button>
        ) : (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => setExtrato({ produtoId: "", de: "", ate: "" })}
          >
            Extrato completo
          </button>
        )
      }
    >
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : extrato ? (
        <ExtratoDoEstoque inicial={extrato} />
      ) : (
        <Produtos
          d={carga.d}
          nomeGrupo={nomeGrupo}
          abrirExtrato={(produtoId) => setExtrato({ produtoId, de: "", ate: "" })}
        />
      )}
    </Tela>
  );
}

function Produtos(props: {
  d: Dados;
  nomeGrupo: (g: string, s: string) => string;
  abrirExtrato: (produtoId: string) => void;
}) {
  const { d, nomeGrupo } = props;
  const [busca, setBusca] = useState("");
  const [indicador, setIndicador] = useState<Indicador>("");
  const [grupo, setGrupo] = useState("");
  const [area, setArea] = useState("");
  const [setor, setSetor] = useState("");
  const [local, setLocal] = useState("");
  const base = d.produtos;
  const locais = useMemo(
    () =>
      [...new Set(base.flatMap((p) => [p.areaEstoque, p.setorEstoque, ...p.locaisVenda]).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, "pt-BR"),
      ),
    [base],
  );
  const ind: [Indicador, string, number][] = [
    ["", "Produtos na lista", base.length],
    ["no_minimo", "No mínimo", base.filter((p) => p.situacao === "no_minimo").length],
    ["completar", "Dá para completar até o máximo", base.filter((p) => CE.daParaCompletar(p)).length],
    ["sem_faixa", "Sem mínimo e máximo", base.filter((p) => p.situacao === "sem_faixa").length],
  ];
  const filtrada = base.filter((p) => {
    if (indicador === "completar" && !CE.daParaCompletar(p)) return false;
    if (indicador && indicador !== "completar" && p.situacao !== indicador) return false;
    if (grupo && p.grupoId !== grupo) return false;
    if (area && p.areaEstoque !== area) return false;
    if (local && !p.locaisVenda.includes(local)) return false;
    if (setor && p.setorEstoque !== setor) return false;
    return chave(p.descricao + " " + nomeGrupo(p.grupoId, p.subgrupoId)).includes(chave(busca.trim()));
  });
  const LIMITE = 300;
  return (
    <Secao
      titulo="Produtos"
      sub="Saldo por produto. Alteram o saldo: o recebimento conferido, a conferência aprovada e a Produção (consumo de ingredientes, produção pronta, abastecimento da loja e sobra que volta). Produto no mínimo pede revisão do comprador."
    >
      <div className="campo">
        <input
          type="search"
          aria-label="Buscar produto ou grupo"
          placeholder="Produto ou grupo"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <div className="escolha" role="group" aria-label="Indicadores do estoque">
        {ind.map(([k, t, n]) => (
          <button
            key={k || "todos"}
            type="button"
            className={indicador === k ? "botao botao-cheio" : "botao"}
            aria-pressed={indicador === k}
            onClick={() => setIndicador(k)}
          >
            <b>{n}</b> {t}
          </button>
        ))}
      </div>
      <Campo rotulo="Grupo">
        {(a) => (
          <Select
            id={a.id}
            valor={grupo}
            vazio="Todos"
            opcoes={d.grupos.map((g) => [g.id, g.nome] as const)}
            aoMudar={setGrupo}
          />
        )}
      </Campo>
      <Campo rotulo="Área">
        {(a) => <Select id={a.id} valor={area} vazio="Todas" opcoes={locais} aoMudar={setArea} />}
      </Campo>
      <Campo rotulo="Setor de estoque">
        {(a) => <Select id={a.id} valor={setor} vazio="Todos" opcoes={locais} aoMudar={setSetor} />}
      </Campo>
      <Campo rotulo="Local de venda">
        {(a) => <Select id={a.id} valor={local} vazio="Todos" opcoes={locais} aoMudar={setLocal} />}
      </Campo>
      <button
        type="button"
        className="botao"
        onClick={() => {
          setBusca("");
          setIndicador("");
          setGrupo("");
          setArea("");
          setSetor("");
          setLocal("");
        }}
      >
        Limpar filtros
      </button>
      <p className="texto-suave" role="status">
        {filtrada.length} produto(s) na lista
      </p>
      {!filtrada.length ? (
        <p className="texto-suave">Nenhum produto com esses filtros.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela" aria-label="Saldo por produto">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Onde fica</th>
                <th scope="col" className="numero">
                  Saldo
                </th>
                <th scope="col" className="numero">
                  Mín. / máx.
                </th>
                <th scope="col">Situação</th>
                <th scope="col">
                  <span className="texto-suave">Extrato</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtrada.slice(0, LIMITE).map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.descricao}</strong>
                    <small className="texto-suave"> {nomeGrupo(p.grupoId, p.subgrupoId)}</small>
                  </td>
                  <td>{[p.areaEstoque, p.setorEstoque].filter(Boolean).join(" › ") || "—"}</td>
                  <td className="numero">
                    {numero(p.saldo)} {p.unidade}
                  </td>
                  <td className="numero">
                    {numero(p.estoqueMin)} / {numero(p.estoqueMax)}
                  </td>
                  <td>{CE.SITUACOES_ESTOQUE[p.situacao][0]}</td>
                  <td>
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Extrato de ${p.descricao}`}
                      onClick={() => props.abrirExtrato(p.id)}
                    >
                      Extrato
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtrada.length > LIMITE ? (
        <p className="texto-suave">
          Mostrando {LIMITE} de {filtrada.length}. Use a busca ou os filtros para achar os outros.
        </p>
      ) : null}
    </Secao>
  );
}

function ExtratoDoEstoque(props: { inicial: Extrato }) {
  const [f, setF] = useState<Extrato>(props.inicial);
  const [aplicado, setAplicado] = useState<Extrato>(props.inicial);
  const [r, setR] = useState<RespostaExtrato | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setErro("");
    const q = new URLSearchParams(Object.entries(aplicado).filter(([, v]) => v) as [string, string][]);
    chamarApi<RespostaExtrato>(`/compras/estoque/extrato${q.size ? "?" + q.toString() : ""}`)
      .then((x) => vivo && setR(x))
      .catch((e: unknown) => vivo && setErro(mensagemDe(e)));
    return () => {
      vivo = false;
    };
  }, [aplicado]);
  const nomeProduto = (id: string) => r?.produtos.find((p) => p.id === id)?.descricao ?? "—";
  const nomePessoa = (id: string) => r?.pessoas.find((p) => p.id === id)?.nome ?? "Responsável não encontrado";
  return (
    <Secao
      titulo="Extrato auditável de estoque"
      sub="Movimentos: entrada por recebimento de compra, ajuste por conferência aprovada e, da Produção, consumo de ingredientes, produção pronta, abastecimento da loja e sobra que volta."
    >
      <Campo rotulo="Produto">
        {(a) => (
          <Select
            id={a.id}
            valor={f.produtoId}
            vazio="Todos os produtos"
            opcoes={(r?.produtos ?? []).map((p) => [p.id, p.descricao] as const)}
            aoMudar={(v) => setF({ ...f, produtoId: v })}
          />
        )}
      </Campo>
      <Campo rotulo="De">
        {(a) => <input {...a} type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} />}
      </Campo>
      <Campo rotulo="Até">
        {(a) => <input {...a} type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />}
      </Campo>
      <button type="button" className="botao botao-cheio" onClick={() => setAplicado(f)}>
        Filtrar
      </button>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : !r ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : !r.movimentos.length ? (
        <p className="texto-suave">
          Nenhum movimento. Aparecem aqui os recebimentos conferidos, os ajustes de conferências aprovadas e os
          movimentos da Produção.
        </p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela" aria-label="Extrato do estoque">
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Produto / origem</th>
                <th scope="col">Conferente</th>
                <th scope="col" className="numero">
                  Quantidade
                </th>
                <th scope="col" className="numero">
                  Saldo anterior
                </th>
                <th scope="col" className="numero">
                  Saldo posterior
                </th>
              </tr>
            </thead>
            <tbody>
              {r.movimentos.map((m) => (
                <tr key={m.id || m.em + m.produtoId}>
                  <td>{dataHora(m.em)}</td>
                  <td>
                    {nomeProduto(m.produtoId)} · {m.origem}
                  </td>
                  <td>{m.aprovadorId ? `${m.conferente} · aprovou ${nomePessoa(m.aprovadorId)}` : m.conferente}</td>
                  <td className="numero">{(m.entrada > 0 ? "+" : "") + numero(m.entrada)}</td>
                  <td className="numero">{numero(m.saldoAnterior)}</td>
                  <td className="numero">{numero(m.saldoPosterior)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Secao>
  );
}
