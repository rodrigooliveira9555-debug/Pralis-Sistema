import {
  FichaTecnica as FT,
  serveDeBase,
  type ComponenteFicha,
  type FichaTecnicaDados,
  type Ingrediente,
  type IngredientesResposta,
  type ProdutoResposta,
  type ResumoPatrimonio,
} from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { escreverNumero } from "../componentes/Campos";
import { Select } from "./produto/Partes";

// Ficha técnica discriminada (pedido do Zé, 13/12/2026: "igual uma ficha técnica mesmo, pra ver as etapas, ingredientes e quantidades"),
// como a planilha do Rodrigo: ingrediente, quantidade, unidade, % do custo e valor, mais a ligação com a Tabela TACO e as etapas na ordem.
// Só leitura da ficha (editar continua no botão Editar). A ligação produto → ingrediente da TACO é a mesma do MER - Ingredientes e do
// cadastro do produto (P-92): um dado só, gravado pela rota do ingrediente.

/** O que a ficha discriminada precisa além da ficha: nomes dos produtos, ingredientes (TACO), processos e bens. */
export type ApoioDaFicha = {
  produtos: Map<string, ProdutoResposta>;
  ingredientes: IngredientesResposta | null;
  patrimonio: ResumoPatrimonio | null;
};

export function useApoioDaFicha(ligado: boolean) {
  const [apoio, setApoio] = useState<ApoioDaFicha | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    Promise.all([
      chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo").catch(() => ({
        produtos: [] as ProdutoResposta[],
      })),
      chamarApi<IngredientesResposta>("/producao/ingredientes").catch(() => null),
      chamarApi<ResumoPatrimonio>("/patrimonio/resumo").catch(() => null),
    ]).then(([p, ingredientes, patrimonio]) => {
      if (vivo) setApoio({ produtos: new Map(p.produtos.map((x) => [x.id, x])), ingredientes, patrimonio });
    });
    return () => {
      vivo = false;
    };
  }, [ligado, vez]);
  return { apoio, reler: () => setVez((v) => v + 1) };
}

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NOMES_AUTOMATICA: Record<FT.Automatica, string> = {
  pre_pesagem: "Pré-pesagem (automática)",
  separar_bases: "Separar as bases (automática)",
};

export function FichaDiscriminada({
  ficha,
  componentes,
  apoio,
  aoLigar,
}: {
  ficha: FichaTecnicaDados;
  componentes: ComponenteFicha[];
  apoio: ApoioDaFicha | null;
  aoLigar: () => void;
}) {
  const [contas, setContas] = useState<FT.ContasDaFicha | null>(null);
  const [semContas, setSemContas] = useState("");
  const [erroLigar, setErroLigar] = useState("");
  useEffect(() => {
    let vivo = true;
    chamarApi<FT.ContasDaFicha>(`/producao/fichas-tecnicas/${encodeURIComponent(ficha.id)}/contas`)
      .then((c) => vivo && setContas(c))
      .catch((e: unknown) => {
        if (!vivo) return;
        setSemContas(
          e instanceof ErroApi && e.status === 403
            ? "Os valores aparecem para quem vê os parâmetros de custo."
            : "Não foi possível calcular os valores agora.",
        );
      });
    return () => {
      vivo = false;
    };
  }, [ficha.id, ficha.versao]);

  if (!apoio)
    return (
      <p className="texto-suave" role="status">
        Montando a ficha…
      </p>
    );
  const produto = (id: string) => apoio.produtos.get(id);
  const nomeProduto = (id: string) => {
    const p = produto(id);
    return p ? p.descricao || p.nome : "Produto não encontrado";
  };
  const componente = (id: string) => componentes.find((c) => c.id === id)?.nome ?? "";
  // P-97, entrega 1: a linha com nome comum aponta para o ingrediente; a de antes, pela marca.
  const ingredienteDe = (x: FT.ItemEstrutura) =>
    (x.ingredienteId
      ? apoio.ingredientes?.ingredientes.find((i) => i.id === x.ingredienteId)
      : apoio.ingredientes?.ingredientes.find((i) => i.produtoIds.includes(x.produtoId))) ?? null;
  const nomeDaLinha = (x: FT.ItemEstrutura) =>
    (x.ingredienteId ? ingredienteDe(x)?.nome : null) ?? nomeProduto(x.produtoId);
  /** A marca que valeu na conta e de onde veio o custo (compra recente, compra antiga ou cadastro). */
  const sobreAMarca = (x: FT.ItemEstrutura) => {
    const m = contas?.marcas.find((y) => y.itemId === x.id);
    if (!m) return "";
    const preco = m.precoBase != null ? ` · ${moeda(m.precoBase)}/${(m.unidadeBase ?? "").toLowerCase()}` : "";
    const data = m.compraEm ? new Date(m.compraEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
    const origem =
      m.origem === "compra_recente"
        ? `compra de ${data}`
        : m.origem === "compra_antiga"
          ? `última compra, ${data}`
          : m.origem === "cadastro"
            ? "custo do cadastro"
            : "sem custo";
    return `${nomeProduto(m.produtoId)}${preco} · ${origem}`;
  };
  const valorDe = (itemId: string) => contas?.custo.itens.find((x) => x.itemId === itemId)?.valor ?? null;
  const totalItens = contas?.custo.ingredientes ?? 0;
  const ehBase = (id: string) => {
    const p = produto(id);
    return p ? serveDeBase(p) : false;
  };

  /** Liga o produto ao ingrediente da TACO (a mesma ligação do MER - Ingredientes). */
  async function ligar(produtoId: string, ingredienteId: string) {
    const novo = apoio?.ingredientes?.ingredientes.find((i) => i.id === ingredienteId);
    if (!novo) return;
    setErroLigar("");
    const produtoIds = [...novo.produtoIds.filter((x) => x !== produtoId), produtoId];
    const corpo = (i: Ingrediente) => ({
      nome: i.nome,
      tacoCodigo: i.tacoCodigo,
      ativo: i.ativo,
      produtoIds,
      produtoPrincipalId: i.produtoPrincipalId ?? produtoId,
      versao: i.versao,
    });
    try {
      await chamarApi(`/producao/ingredientes/${encodeURIComponent(novo.id)}`, { metodo: "PUT", corpo: corpo(novo) });
      aoLigar();
    } catch (e) {
      setErroLigar(e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível ligar o ingrediente.");
    }
  }

  const podeLigar = Boolean(apoio.ingredientes?.podeEditar);
  const opcoesTaco = (apoio.ingredientes?.ingredientes ?? [])
    .filter((i) => i.ativo)
    .map((i) => [i.id, i.nome + (i.tacoCodigo ? ` (TACO ${i.tacoCodigo})` : " (sem TACO)")] as [string, string])
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const processos = apoio.patrimonio?.tiposProcesso ?? [];
  const nomeBem = (id: string) => apoio.patrimonio?.bens.find((b) => b.id === id)?.nome ?? "";
  const itens = [...ficha.estrutura];
  const linhas = itens.map((x) => {
    const valor = valorDe(x.id);
    return { x, valor, pct: valor != null && totalItens > 0 ? (valor / totalItens) * 100 : null };
  });
  const semValor = linhas.filter((l) => l.valor == null).length;

  return (
    <div className="ficha-discriminada-corpo">
      <p className="texto-suave">
        Rende {escreverNumero(ficha.rende)}
        {ficha.pesoFinalKg ? ` · peso final ${escreverNumero(ficha.pesoFinalKg)} kg` : ""}
        {ficha.pesoUnitarioG ? ` · ${escreverNumero(ficha.pesoUnitarioG)} g por unidade` : ""}
        {contas?.gramasUnidade && !ficha.pesoUnitarioG
          ? ` · ${escreverNumero(contas.gramasUnidade)} g por unidade`
          : ""}
      </p>
      <div className="tabela-rolagem">
        <table className="tabela" aria-label={`Ingredientes da ficha ${ficha.nome}`}>
          <thead>
            <tr>
              <th scope="col">Ingrediente</th>
              <th scope="col">Componente</th>
              <th scope="col">Corte</th>
              <th scope="col" className="numero">
                Quant.
              </th>
              <th scope="col">Un.</th>
              <th scope="col" className="numero">
                % custo
              </th>
              <th scope="col" className="numero">
                Valor
              </th>
              <th scope="col">Tabela TACO / TBCA</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ x, valor, pct }) => {
              const ing = ingredienteDe(x);
              const marca = sobreAMarca(x);
              const base = ehBase(x.produtoId);
              const embalagem = x.componenteId === FT.COMPONENTE_EMBALAGEM;
              return (
                <tr key={x.id}>
                  <td>
                    {nomeDaLinha(x)}
                    {marca ? <small className="texto-suave linha-marca">{marca}</small> : null}
                  </td>
                  <td>{componente(x.componenteId)}</td>
                  <td>{x.corte ?? ""}</td>
                  <td className="numero">{escreverNumero(x.quantidade)}</td>
                  <td>{x.unidade}</td>
                  <td className="numero">{pct == null ? "—" : `${escreverNumero(Math.round(pct * 10) / 10)}%`}</td>
                  <td className="numero">{valor == null ? "—" : moeda(valor)}</td>
                  <td>
                    {base ? (
                      "Base (pela ficha dela)"
                    ) : embalagem ? (
                      "Embalagem"
                    ) : ing ? (
                      `${ing.nome}${ing.tbcaCodigo ? ` (TBCA ${ing.tbcaCodigo})` : ing.tacoCodigo ? ` (TACO ${ing.tacoCodigo})` : " (sem TACO)"}`
                    ) : podeLigar ? (
                      <Select
                        valor=""
                        vazio="Ligar ao ingrediente…"
                        opcoes={opcoesTaco}
                        extra={{ "aria-label": `Ligar ${nomeProduto(x.produtoId)} ao ingrediente da TACO` }}
                        aoMudar={(v) => v && void ligar(x.produtoId, v)}
                      />
                    ) : (
                      "Sem ligação"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {contas ? (
            <tfoot>
              <tr>
                <td colSpan={6}>Ingredientes</td>
                <td className="numero">{moeda(contas.custo.ingredientes)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={6}>Mão de obra</td>
                <td className="numero">{moeda(contas.custo.maoDeObra)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={6}>Energia</td>
                <td className="numero">{moeda(contas.custo.energia)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={6}>Embalagem e limpeza (sub-etapas)</td>
                <td className="numero">{moeda(contas.custo.materiais)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={6}>Custo total (rende {escreverNumero(contas.quantidade)})</td>
                <td className="numero">{moeda(contas.custo.total)}</td>
                <td />
              </tr>
              <tr>
                <td colSpan={6}>Custo por unidade</td>
                <td className="numero">{moeda(contas.custo.unitario)}</td>
                <td />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {erroLigar ? (
        <p className="aviso aviso-erro" role="alert">
          {erroLigar}
        </p>
      ) : null}
      {semContas ? <p className="texto-suave">{semContas}</p> : null}
      {contas && (semValor || contas.custo.faltas.length) ? (
        <p className="aviso" role="note">
          Conta parcial. Falta: {contas.custo.faltas.join("; ")}.
        </p>
      ) : null}
      <h3 className="secao-titulo">Etapas</h3>
      {ficha.etapas.length ? (
        <ol className="ficha-etapas" aria-label={`Etapas da ficha ${ficha.nome}`}>
          {ficha.etapas.map((e) => {
            const nome = e.automatica
              ? NOMES_AUTOMATICA[e.automatica]
              : (processos.find((p) => p.id === e.processoId)?.nome ??
                (e.processoAntigo ? `${e.processoAntigo} (lista antiga)` : "Etapa"));
            const doItens = FT.itensDaEtapa(e)
              .map((id) => ficha.estrutura.find((y) => y.id === id))
              .filter((y): y is NonNullable<typeof y> => Boolean(y))
              .map((y) => {
                // P-97, entrega 5 (Zé): a quantidade e o custo de cada ingrediente também em cada etapa.
                const v = valorDe(y.id);
                return `${nomeDaLinha(y)} ${escreverNumero(y.quantidade)} ${y.unidade}${v != null ? ` (${moeda(v)})` : ""}`;
              });
            const ciclos = contas?.tempos.ciclos.find((c) => c.etapaId === e.id)?.ciclos ?? null;
            const acomp = (s: FT.Subetapa) =>
              s.acompanhamento === "sem"
                ? "sem acompanhamento"
                : s.acompanhamento === "parcial"
                  ? `parcial (${escreverNumero(s.minutosPresos ?? 0)} min presa)`
                  : "";
            // Demanda de 21/12, entregas 3 e 4: cada sub-etapa com os itens, o tempo pelo modo, o nível, o acompanhamento e as tarefas.
            const modo = (m: FT.ModoTempo) =>
              m === "fixo" ? "fixo" : m === "por_unidade" ? "por unidade" : "por ciclo";
            // P-99, pergunta 2: a embalagem e a limpeza com a quantidade e o custo (ou "conta na estrutura").
            const nomeDoItem = (i: FT.ItemSubetapa, subetapaId: string) => {
              if (i.bemId) return nomeBem(i.bemId);
              if (!i.produtoId) return "";
              const m = contas?.custo.itensDeMaterial.find(
                (x) => x.subetapaId === subetapaId && x.produtoId === i.produtoId,
              );
              return [
                produto(i.produtoId)?.descricao ?? "produto",
                i.quantidade != null ? ` ${escreverNumero(i.quantidade)} ${i.unidade ?? ""}` : "",
                m?.naEstrutura ? " (conta na estrutura)" : m?.valor != null ? ` (${moeda(m.valor)})` : "",
              ].join("");
            };
            const subetapas = FT.naOrdemDoDesenho(e.subetapas)
              .filter((s) => s.tipo !== "ingredientes" || s.tempoMin > 0 || s.tarefas.length)
              .map((s) =>
                [
                  `${FT.NOMES_TIPO_SUBETAPA[s.tipo]}${
                    s.itens.some((i) => i.bemId || i.produtoId)
                      ? ": " +
                        s.itens
                          .map((i) => nomeDoItem(i, s.id))
                          .filter(Boolean)
                          .join(", ")
                      : ""
                  }`,
                  s.tempoMin ? `${escreverNumero(s.tempoMin)} min ${modo(s.tempoModo)}` : "",
                  s.nivel ? FT.NOMES_NIVEL[s.nivel] : "",
                  acomp(s),
                  FT.nomeDasTarefas(s),
                  s.juntoAnterior ? "junto com a anterior" : "",
                ]
                  .filter(Boolean)
                  .join(" · "),
              );
            return (
              <li key={e.id}>
                <strong>{nome}</strong>
                {ciclos && FT.temTempoPorCiclo(e) ? (
                  <span className="texto-suave">
                    {" "}
                    · {ciclos} ciclo{ciclos === 1 ? "" : "s"}
                  </span>
                ) : null}
                {subetapas.length ? (
                  <ul className="lista-simples">
                    {subetapas.map((x, i) => (
                      <li key={i} className="texto-suave">
                        {x}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {e.instrucao ? <div>{e.instrucao}</div> : null}
                {doItens.length ? <div className="texto-suave">Itens: {doItens.join("; ")}</div> : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="texto-suave">Sem etapas.</p>
      )}
      {contas ? (
        <p className="texto-suave">
          Tempo de produção {escreverNumero(Math.round(contas.tempos.producaoMin))} min · pessoa{" "}
          {escreverNumero(Math.round(contas.tempos.pessoaMin))} min
        </p>
      ) : null}
    </div>
  );
}
