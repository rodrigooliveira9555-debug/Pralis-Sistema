import { ContagemEstoque as CE, PedidoCompra as PC } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Pedido de Compra (Saídas · Mercadorias › Lançamentos; migração para React, entrega 15, parte 1, 21/12/2026). Os pedidos que a
// MER - Agenda de Pedidos criou esperam aqui: o responsável põe a quantidade de cada produto (na referência de compra escolhida) e envia
// aos fornecedores; abre a cotação, com um link por fornecedor. Quem grava é o servidor (os dados continuam no documento do Compras).
// Era dist/compras/telas-pedido.js, com os mesmos campos e textos. A cotação continua em MER - Cotação por Fornecedor (site antigo).
type Pessoa = { id: string; nome: string };
type Grupo = { id: string; nome: string; subgrupos: { id: string; nome: string }[] };
type Restrito = { produtoId: string; componentes: { nome: string; motivo: string }[] };
type Dados = PC.PedidoCompraResposta & {
  pessoas: Pessoa[];
  grupos: Grupo[];
  restritos: Map<string, Restrito["componentes"]>;
};
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Rascunho = {
  qtd: Record<string, string>;
  forma: Record<string, string>;
  escolha: Record<string, string>;
  busca: string;
};
type Modo = null | { tipo: "pedido"; p: PC.PedidoParaEnviar; r: Rascunho } | { tipo: "enviado"; e: PC.EnvioResposta };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const dataCurta = CE.dataLonga;
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
/** "DD/MM/AA HH:MM" no horário de quem vê (o prazo da cotação). */
const dataHora = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${dd(d.getHours())}:${dd(d.getMinutes())}`;
};
const dobrar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// O link que o fornecedor recebe pelo WhatsApp (a página dele ainda é a do site antigo).
const linkFornecedor = (token: string) => `${location.origin}/rodada.html?t=${encodeURIComponent(token)}`;
// Aberta daqui, a página do fornecedor passa pela entrada para trazer a cotação nova ao aparelho.
const abrirComoFornecedor = (token: string) =>
  `/entrar.html?voltar=${encodeURIComponent(`/rodada.html?t=${encodeURIComponent(token)}`)}`;
const NOMES_BOLINHA: Record<CE.Ranking, string> = {
  vende: "Mais vende",
  compra: "Mais compramos",
  lucro: "Mais lucro",
};
const SITUACAO_CONVITE: Record<PC.ConviteEnviado["situacao"], { texto: string; classe: string }> = {
  respondeu: { texto: "Respondeu", classe: "etiqueta etiqueta-ok" },
  cotando: { texto: "Cotando", classe: "etiqueta" },
  enviado: { texto: "WhatsApp enviado (simulado)", classe: "etiqueta" },
};

async function carregar(): Promise<Dados> {
  const [r, { pessoas }, { documentos }, restritos] = await Promise.all([
    chamarApi<PC.PedidoCompraResposta>("/compras/pedidos-compra"),
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas").catch(() => ({ pessoas: [] as Pessoa[] })),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(
      "/documentos?chaves=cicluz-financial-hierarchy-v1",
    ).catch(() => ({ documentos: [] as { chave: string; valor: string }[] })),
    // DP bloco 13.6: o aviso do componente restrito no PGR. Sem permissão, não avisa (como antes).
    chamarApi<{ produtos: Restrito[] }>("/produtos/alertas-restritos").catch(() => ({ produtos: [] as Restrito[] })),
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
      subgrupos: lista(g["children"])
        .filter((s) => s["id"] != null)
        .map((s) => ({ id: String(s["id"]), nome: String(s["name"] ?? "") })),
    }));
  return {
    ...r,
    pessoas,
    grupos,
    restritos: new Map(restritos.produtos.map((p) => [p.produtoId, p.componentes ?? []])),
  };
}

function Bolinhas({ marcas }: { marcas: readonly CE.Ranking[] }) {
  return (
    <>
      {marcas.map((k) => (
        <span
          key={k}
          className={"bolinha bolinha-" + k}
          role="img"
          aria-label={NOMES_BOLINHA[k]}
          title={NOMES_BOLINHA[k]}
        />
      ))}
    </>
  );
}

/** A quantidade digitada, na unidade de estoque (a referência escolhida × o fator dela). */
function noEstoque(p: PC.ProdutoParaPedir, r: Rascunho): number {
  const f = p.formas.find((x) => x.unidade === (r.forma[p.id] ?? p.formaPadrao));
  return +((lerNumero(r.qtd[p.id] ?? "") ?? 0) * (f ? f.fator : 1)).toFixed(3);
}

export function PedidoCompra() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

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
  const nomePessoa = useCallback(
    (id: string) => (id ? (d?.pessoas.find((p) => p.id === id)?.nome ?? "Responsável não encontrado") : "—"),
    [d],
  );
  const nomeGrupo = useCallback(
    (g: string, s: string) => {
      const grupo = d?.grupos.find((x) => x.id === g);
      if (!grupo) return g ? "Grupo não encontrado" : "Sem grupo";
      const sub = grupo.subgrupos.find((x) => x.id === s);
      return sub ? `${grupo.nome} › ${sub.nome}` : grupo.nome;
    },
    [d],
  );

  async function enviar(p: PC.PedidoParaEnviar, r: Rascunho) {
    const itens = p.produtos
      .filter((x) => (r.qtd[x.id] ?? "").trim())
      .map((x) => ({
        produtoId: x.id,
        quantidade: noEstoque(x, r),
        fornecedorId: r.escolha[x.id] ?? "",
        compraEm: r.forma[x.id] ?? x.formaPadrao,
      }));
    setOcupado(true);
    setAviso(null);
    try {
      const e = await chamarApi<PC.EnvioResposta>(
        `/compras/pedidos-compra/${encodeURIComponent(p.ocorrenciaId)}/enviar`,
        {
          metodo: "POST",
          corpo: { itens },
        },
      );
      await recarregar();
      setModo({ tipo: "enviado", e });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && (e.status === 404 || e.status === 409)) await recarregar();
    } finally {
      setOcupado(false);
    }
  }

  const acoes = !modo ? null : modo.tipo === "pedido" ? (
    <>
      <button
        type="button"
        className="botao"
        onClick={() => {
          setModo(null);
          setAviso(null);
        }}
      >
        Cancelar
      </button>
      <button
        type="button"
        className="botao botao-cheio"
        disabled={ocupado}
        onClick={() => void enviar(modo.p, modo.r)}
      >
        {ocupado ? "Enviando…" : "Enviar aos fornecedores"}
      </button>
    </>
  ) : (
    <button
      type="button"
      className="botao botao-cheio"
      onClick={() => {
        setModo(null);
        setCopiado(null);
      }}
    >
      Concluir
    </button>
  );

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Pedido de Compra"
      subtitulo="Os pedidos agendados que você executa"
      acoes={acoes}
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
      ) : modo?.tipo === "pedido" ? (
        <FormPedido
          d={carga.d}
          p={modo.p}
          r={modo.r}
          titulo={nomeGrupo(modo.p.grupoId, modo.p.subgrupoId)}
          mudar={(x) => setModo({ ...modo, r: { ...modo.r, ...x } })}
        />
      ) : modo?.tipo === "enviado" ? (
        <Secao
          titulo="Enviado aos fornecedores"
          sub={`Cotação nº ${modo.e.numero} · prazo até ${dataHora(modo.e.expiraEm)}`}
        >
          <ul className="lista" aria-label="Fornecedores da cotação">
            {modo.e.convites.map((c) => (
              <li key={c.id} className="item item-coluna">
                <div className="item-principal">
                  <strong>{c.nome}</strong>
                  <small>
                    {c.itens} item(ns) · {c.whatsapp || "sem WhatsApp"}
                  </small>
                </div>
                <div className="item-acoes">
                  <span className={SITUACAO_CONVITE[c.situacao].classe}>{SITUACAO_CONVITE[c.situacao].texto}</span>
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Copiar o link de ${c.nome}`}
                    onClick={() =>
                      void navigator.clipboard?.writeText(linkFornecedor(c.token)).then(
                        () => setCopiado(c.id),
                        () => setCopiado(null),
                      )
                    }
                  >
                    {copiado === c.id ? "Link copiado" : "Copiar link"}
                  </button>
                  <a
                    className="botao botao-cheio"
                    href={abrirComoFornecedor(c.token)}
                    target="_blank"
                    rel="noopener"
                    aria-label={`Abrir como fornecedor: ${c.nome}`}
                  >
                    Abrir como fornecedor
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="texto-suave">
            No sistema real o fornecedor recebe o link pelo WhatsApp. Aqui, &quot;Abrir como fornecedor&quot; mostra a
            página que ele vê: responda lá e a cotação volta para MER - Cotação por Fornecedor.
          </p>
        </Secao>
      ) : (
        <>
          <Secao
            titulo={`Para enviar (${carga.d.paraEnviar.length})`}
            sub="Os pedidos agendados que você executa. Na data, faça o pedido: ponha as quantidades e envie aos fornecedores."
          >
            {!carga.d.paraEnviar.length ? (
              <p className="texto-suave">
                Nada esperando você agora. Para testar, gere um pedido em MER - Agenda de Pedidos → próxima data →
                &quot;Gerar o pedido agora&quot;.
              </p>
            ) : (
              <ul className="lista" aria-label="Pedidos para enviar">
                {carga.d.paraEnviar.map((p) => {
                  const titulo = nomeGrupo(p.grupoId, p.subgrupoId);
                  return (
                    <li key={p.ocorrenciaId} className="item">
                      <div className="item-principal">
                        <strong>{titulo}</strong>
                        <small>
                          Pedido de {dataCurta(p.data)} {p.hora} · {p.totalProdutos} produto(s) ·{" "}
                          {nomePessoa(p.responsavelId)}
                        </small>
                      </div>
                      {carga.d.podeEnviar ? (
                        <div className="item-acoes">
                          <button
                            type="button"
                            className="botao botao-cheio"
                            aria-label={`Fazer o pedido de ${titulo} de ${dataCurta(p.data)} ${p.hora}`}
                            onClick={() => {
                              setAviso(null);
                              setModo({
                                tipo: "pedido",
                                p,
                                r: {
                                  qtd: {},
                                  forma: Object.fromEntries(p.produtos.map((x) => [x.id, x.formaPadrao])),
                                  escolha: {},
                                  busca: "",
                                },
                              });
                            }}
                          >
                            Fazer o pedido
                          </button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </Secao>
          <Secao titulo={`Agendados (${carga.d.agendados.length})`}>
            {!carga.d.agendados.length ? (
              <p className="texto-suave">Nenhum agendamento sem pedido pendente.</p>
            ) : (
              <ul className="lista" aria-label="Agendados">
                {carga.d.agendados.map((a) => (
                  <li key={a.id} className="item">
                    <div className="item-principal">
                      <strong>{nomeGrupo(a.grupoId, a.subgrupoId)}</strong>
                      <small>
                        {a.produtos} produto(s) · {a.resumo} · {nomePessoa(a.responsavelId)}
                      </small>
                    </div>
                    <small className="texto-suave">
                      {a.proxima ? `Próximo ${dataCurta(a.proxima.data)} ${a.proxima.hora}` : "Sem próximas datas"}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
        </>
      )}
    </Tela>
  );
}

function FormPedido({
  d,
  p,
  r,
  titulo,
  mudar,
}: {
  d: Dados;
  p: PC.PedidoParaEnviar;
  r: Rascunho;
  titulo: string;
  mudar: (x: Partial<Rascunho>) => void;
}) {
  const mostrados = useMemo(
    () => p.produtos.filter((x) => dobrar(x.descricao).includes(dobrar(r.busca))),
    [p.produtos, r.busca],
  );
  // DP bloco 13.6: produto com componente restrito no PGR só gera aviso (âmbar); o pedido segue.
  const restritos = p.produtos.filter((x) => (r.qtd[x.id] ?? "").trim() && d.restritos.get(x.id)?.length);
  const meta: [string, string][] = [
    ["Pedido de", `${dataCurta(p.data)} ${p.hora}`],
    ["Resposta em", `${p.prazoHoras} h`],
    ["Variação aceita", `${p.margemPct}%`],
    ...(p.recebimentoInicio
      ? [["Recebemos das", `${p.recebimentoInicio} às ${p.recebimentoFim}`] as [string, string]]
      : []),
  ];
  return (
    <Secao
      titulo={titulo}
      sub="Quantidade vazia: o produto não vai neste pedido. Cada fornecedor recebe só os produtos dele."
    >
      <p className="pedido-meta">
        {meta.map(([k, v]) => (
          <span key={k}>
            {k} <b>{v}</b>
          </span>
        ))}
      </p>
      <Campo rotulo="Buscar produto">
        {(a) => <input {...a} type="search" value={r.busca} onChange={(e) => mudar({ busca: e.target.value })} />}
      </Campo>
      {!mostrados.length ? (
        <p className="texto-suave">Nenhum produto.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela" aria-label="Produtos do pedido">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Quantidade</th>
                <th scope="col">Vai para</th>
              </tr>
            </thead>
            <tbody>
              {mostrados.map((x) => {
                const forma = r.forma[x.id] ?? x.formaPadrao;
                const f = x.formas.find((y) => y.unidade === forma);
                const q = lerNumero(r.qtd[x.id] ?? "");
                return (
                  <tr key={x.id}>
                    <td>
                      <strong>{x.descricao}</strong> <Bolinhas marcas={x.bolinhas} />
                      <br />
                      <small className="texto-suave">
                        Estoque {numero(x.saldo)} · máx. {x.estoqueMax ?? "—"} {x.unidade}
                      </small>
                    </td>
                    <td>
                      <span className="pedido-quantidade">
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="—"
                          aria-label={"Quantidade de " + x.descricao}
                          value={r.qtd[x.id] ?? ""}
                          onChange={(e) => mudar({ qtd: { ...r.qtd, [x.id]: e.target.value } })}
                        />
                        {x.formas.length > 1 ? (
                          <Select
                            extra={{ "aria-label": "Comprar em: " + x.descricao }}
                            valor={forma}
                            opcoes={x.formas.map((y) => y.unidade)}
                            aoMudar={(v) => mudar({ forma: { ...r.forma, [x.id]: v } })}
                          />
                        ) : (
                          <span>{x.unidade}</span>
                        )}
                      </span>
                      {f && f.fator !== 1 && q != null && q > 0 ? (
                        <small className="texto-suave">
                          = {numero(q * f.fator)} {x.unidade} no estoque
                        </small>
                      ) : null}
                    </td>
                    <td>
                      {x.vaiPara.length ? (
                        <span>{x.vaiPara.join(", ")}</span>
                      ) : (
                        <span className="pedido-fornecedor">
                          <select
                            aria-label={"Fornecedor de " + x.descricao}
                            value={r.escolha[x.id] ?? ""}
                            onChange={(e) => mudar({ escolha: { ...r.escolha, [x.id]: e.target.value } })}
                          >
                            <option value="">Escolha o fornecedor</option>
                            {d.fornecedores.map((fo) => (
                              <option key={fo.id} value={fo.id} disabled={Boolean(fo.motivo)}>
                                {fo.nome + (fo.motivo ? " — " + fo.motivo : "")}
                              </option>
                            ))}
                          </select>
                          {x.indisponiveis.length ? (
                            <small className="texto-suave">
                              Indisponível: {x.indisponiveis.map((i) => `${i.nome} (${i.motivo})`).join(", ")}
                            </small>
                          ) : null}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {restritos.length ? (
        <div className="aviso aviso-alerta pedido-restrito" role="status">
          {restritos.map((x) => (
            <p key={x.id}>{PC.textoDoRestrito(x.descricao, d.restritos.get(x.id) ?? [])}</p>
          ))}
          <p className="texto-suave">O pedido não é bloqueado. Confira a FDS e o EPI antes de comprar.</p>
        </div>
      ) : null}
    </Secao>
  );
}
