import { Cotacao as C } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo, EscolhaUnica, lerNumero } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { Secao, Select } from "../produto/Partes";
import { ListaDeConvites } from "./Convites";
import { RespostaRegistrada } from "./PaginaFornecedor";
import { comVirgula, corpoDoUrgente, FormUrgente, urgenteVazio, type RascunhoUrgente } from "./PedidoUrgente";
import "../../tema/compras.css";

// MER - Cotação por Fornecedor (Saídas · Mercadorias › Lançamentos; migração para React, 22/12/2026): a matriz dos produtos em cotação, as
// ofertas de cada produto (aceitar, contrapropor), as cotações (encerrar, levar os pendentes, os links) e o Pedido Urgente. Quem decide e
// grava é o servidor (servidor/shared/src/compras/cotacao.ts). Era dist/compras/telas-cotacao.js, com os mesmos textos.
// Quem compra registra aqui a resposta do fornecedor; o link para ele responder sozinho só aparece com o acesso externo ligado no servidor.
// ?convite=<id>: abre direto a resposta daquele fornecedor (vem do MER - Pedido de Compra).
// ?pendencia=<id>: a Avaliação do Setor (DP) abre o pedido urgente já preenchido; enviado, a pendência é confirmada com esta cotação.
type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: C.CotacaoResposta };
type Modo =
  | null
  | { tipo: "produto"; id: string }
  | { tipo: "aceitar"; o: C.OfertaNaTela; reajustar: boolean }
  | { tipo: "contrapropor"; o: C.OfertaNaTela; valor: string }
  | { tipo: "rodada"; id: string; confirmar: "" | "encerrar" | "solicitacao" }
  | { tipo: "convites"; id: string }
  | { tipo: "resposta"; conviteId: string; volta: Modo }
  | { tipo: "urgente"; r: RascunhoUrgente; pendencia: string };
type Pendencia = {
  id: string;
  situacao: string;
  tipo: string;
  produtoId: string | null;
  quantidade: number | null;
  nome: string;
  setor: string;
};

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dobrar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const dataHora = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${dd(d.getHours())}:${dd(d.getMinutes())}`;
};
const situacaoDaRodada = (r: C.RodadaNaTela) =>
  r.status === "aberta"
    ? "Cotação aberta · fecha " + dataHora(r.expiraEm)
    : r.status === "fechada"
      ? "Cotação fechada"
      : "Cotação cancelada";
const TOM: Record<string, string> = {
  custo_nao_calculado: "etiqueta etiqueta-erro",
  acima_da_base: "etiqueta etiqueta-alerta",
  barrado_pelo_teto: "etiqueta etiqueta-alerta",
};

export function Cotacao() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState("");
  const [paraDecidir, setParaDecidir] = useState(false);
  const abriuPendencia = useRef(false);
  const abriuConvite = useRef(false);

  const ler = useCallback(async () => {
    try {
      const d = await chamarApi<C.CotacaoResposta>("/compras/cotacoes");
      setCarga({ situacao: "pronta", d });
      return d;
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
      return null;
    }
  }, []);
  useEffect(() => {
    void ler().then(async (d) => {
      const busca = new URLSearchParams(window.location.search);
      const convite = busca.get("convite");
      if (d?.podeDecidir && convite && !abriuConvite.current) {
        abriuConvite.current = true;
        setModo({ tipo: "resposta", conviteId: convite, volta: null });
      }
      const pendencia = busca.get("pendencia");
      if (!d || !pendencia || abriuPendencia.current) return;
      abriuPendencia.current = true;
      try {
        // Lida de novo aqui: se outra pessoa já decidiu, não abre um segundo pedido ao fornecedor.
        const { pendencias } = await chamarApi<{ pendencias: Pendencia[] }>("/dp/avaliacao-setor");
        const x = pendencias.find((y) => y.id === pendencia && y.situacao === "pendente" && y.produtoId);
        if (!x) return setAviso({ tipo: "erro", texto: "Esta pendência já foi decidida por outra pessoa." });
        if (!d.podeDecidir)
          return setAviso({
            tipo: "erro",
            texto: "Seu acesso não permite pedir compra. Peça a permissão de Compras ou descarte a pendência.",
          });
        const p = d.compraveis.find((y) => y.id === x.produtoId);
        // A quantidade apontada é na unidade do estoque; a observação leva só o setor (o detalhe é texto interno do avaliador).
        const itens = [
          {
            produtoId: p?.id ?? "",
            quantidade: x.quantidade == null ? "" : comVirgula(x.quantidade),
            compraEm: p?.unidade ?? "",
          },
        ];
        setModo({ tipo: "urgente", pendencia, r: urgenteVazio(itens, "Avaliação do setor " + x.setor) });
        if (!p)
          setAviso({
            tipo: "erro",
            texto: `${x.nome} não está liberado para compra: libere em MER - Produtos ou escolha outro produto.`,
          });
      } catch (e) {
        setAviso({ tipo: "erro", texto: mensagemDe(e) });
      }
    });
  }, [ler]);
  // A resposta do fornecedor chega pela página dele: a lista se atualiza sozinha enquanto está à vista e sem nada em preenchimento.
  const parada = modo === null || modo.tipo === "produto";
  useEffect(() => {
    if (!parada) return;
    const reler = () => document.visibilityState === "visible" && void ler();
    const t = window.setInterval(reler, 60000);
    document.addEventListener("visibilitychange", reler);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", reler);
    };
  }, [parada, ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const ir = (m: Modo) => {
    setAviso(null);
    setModo(m);
    window.scrollTo({ top: 0 });
  };
  async function enviar(caminho: string, corpo: unknown, texto: string, depois: Modo) {
    setOcupado(true);
    setAviso(null);
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<C.CotacaoResposta>(caminho, { metodo: "POST", corpo }) });
      setModo(depois);
      setAviso({ tipo: "ok", texto });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      // A oferta pode ter mudado: lê de novo e só então volta às ofertas do produto.
      await ler();
      setModo((m) => (m?.tipo === "aceitar" ? { tipo: "produto", id: m.o.produtoId } : m));
    } finally {
      setOcupado(false);
      window.scrollTo({ top: 0 });
    }
  }
  async function pedirUrgente(r: RascunhoUrgente, pendencia: string) {
    if (!d) return;
    setOcupado(true);
    setAviso(null);
    try {
      const x = await chamarApi<{ rodadaId: string; numero: number; cotacao: C.CotacaoResposta }>(
        "/compras/cotacoes/urgente",
        { metodo: "POST", corpo: corpoDoUrgente(r, d.compraveis) },
      );
      setCarga({ situacao: "pronta", d: x.cotacao });
      setModo({ tipo: "convites", id: x.rodadaId });
      let texto = `Cotação nº ${x.numero} criada. ${x.cotacao.linkExterno ? "Mande o link ao fornecedor." : "Fale com o fornecedor e registre a resposta dele."}`;
      let tipo: "ok" | "erro" = "ok";
      if (pendencia)
        try {
          await chamarApi("/dp/avaliacao-setor/itens/" + encodeURIComponent(pendencia) + "/confirmar", {
            metodo: "POST",
            corpo: { prazo: null, solicitacaoRef: x.rodadaId },
          });
          texto += " A pendência da Avaliação do Setor foi confirmada.";
        } catch (e) {
          tipo = "erro";
          texto += " Mas a pendência da Avaliação do Setor não foi confirmada: " + mensagemDe(e);
        }
      setAviso({ tipo, texto });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
      window.scrollTo({ top: 0 });
    }
  }

  const voltarPara: Modo =
    modo?.tipo === "aceitar" || modo?.tipo === "contrapropor"
      ? { tipo: "produto", id: modo.o.produtoId }
      : modo?.tipo === "rodada" && modo.confirmar
        ? { ...modo, confirmar: "" }
        : modo?.tipo === "resposta"
          ? modo.volta
          : null;
  const principal =
    modo?.tipo === "aceitar"
      ? {
          rotulo: "Confirmar compra",
          acao: () =>
            void enviar(
              `/compras/convites/${encodeURIComponent(modo.o.conviteId)}/aceitar`,
              {
                produtoId: modo.o.produtoId,
                valor: modo.o.resposta!.valor,
                quantidade: modo.o.resposta!.quantidade,
                reajustar: modo.reajustar,
              },
              "Comprado. Veja em MER - Pedidos a Receber.",
              null,
            ),
        }
      : modo?.tipo === "contrapropor"
        ? {
            rotulo: d?.linkExterno ? "Enviar contraproposta" : "Registrar contraproposta",
            acao: () => {
              const v = lerNumero(modo.valor);
              if (v == null) return setAviso({ tipo: "erro", texto: "Informe um valor a partir de R$ 0,01." });
              void enviar(
                `/compras/convites/${encodeURIComponent(modo.o.conviteId)}/contrapropor`,
                { produtoId: modo.o.produtoId, valor: v },
                d?.linkExterno
                  ? "Contraproposta enviada. O fornecedor vê no link dele."
                  : "Contraproposta registrada. Combine com o fornecedor e registre a resposta dele.",
                { tipo: "produto", id: modo.o.produtoId },
              );
            },
          }
        : modo?.tipo === "urgente"
          ? { rotulo: "Criar a cotação", acao: () => void pedirUrgente(modo.r, modo.pendencia) }
          : modo?.tipo === "rodada" && modo.confirmar
            ? {
                rotulo: "Encerrar",
                acao: () => {
                  const r = d!.rodadas.find((x) => x.id === modo.id)!;
                  if (modo.confirmar === "encerrar")
                    void enviar(`/compras/cotacoes/${encodeURIComponent(r.id)}/encerrar`, {}, "Cotação encerrada.", {
                      tipo: "rodada",
                      id: r.id,
                      confirmar: "",
                    });
                  else
                    void enviar(
                      `/compras/solicitacoes/${encodeURIComponent(r.solicitacaoId)}/encerrar`,
                      {},
                      "Solicitação encerrada.",
                      { tipo: "rodada", id: r.id, confirmar: "" },
                    );
                },
              }
            : null;
  const acoes = modo ? (
    <>
      <button type="button" className="botao" onClick={() => ir(voltarPara)}>
        {principal ? "Cancelar" : "Voltar"}
      </button>
      {principal ? (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={principal.acao}>
          {ocupado ? "Enviando…" : principal.rotulo}
        </button>
      ) : null}
    </>
  ) : d?.podeDecidir ? (
    <button
      type="button"
      className="botao botao-cheio"
      onClick={() => ir({ tipo: "urgente", r: urgenteVazio(), pendencia: "" })}
    >
      Pedido Urgente
    </button>
  ) : null;

  const rodada =
    modo?.tipo === "rodada" || modo?.tipo === "convites" ? d?.rodadas.find((r) => r.id === modo.id) : undefined;
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Cotação por Fornecedor"
      subtitulo="Produtos em cotação e decisões"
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
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : !d ? null : modo?.tipo === "produto" ? (
        <Produto d={d} id={modo.id} ir={ir} />
      ) : modo?.tipo === "aceitar" ? (
        <Aceitar
          o={modo.o}
          linkExterno={d.linkExterno}
          reajustar={modo.reajustar}
          mudar={(reajustar) => setModo({ ...modo, reajustar })}
        />
      ) : modo?.tipo === "contrapropor" ? (
        <Secao titulo="Contrapropor" sub={modo.o.fornecedor}>
          <Campo
            rotulo="Seu valor (R$/un)"
            dica={
              d.linkExterno
                ? "O fornecedor vê a contraproposta no link dele e pode aceitar."
                : "Combine com o fornecedor. Se ele aceitar, registre a resposta dele."
            }
          >
            {(a) => (
              <input
                {...a}
                inputMode="decimal"
                placeholder="0,00"
                value={modo.valor}
                onChange={(e) => setModo({ ...modo, valor: e.target.value })}
              />
            )}
          </Campo>
        </Secao>
      ) : modo?.tipo === "urgente" ? (
        <FormUrgente d={d} r={modo.r} mudar={(r) => setModo({ ...modo, r })} />
      ) : modo?.tipo === "convites" && rodada ? (
        <Secao
          titulo="Fornecedores desta cotação"
          sub={`Cotação nº ${rodada.numero} · prazo até ${dataHora(rodada.expiraEm)}`}
        >
          <ListaDeConvites
            numero={rodada.numero}
            convites={rodada.convites}
            linkExterno={d.linkExterno}
            aoRegistrar={d.podeDecidir ? (conviteId) => ir({ tipo: "resposta", conviteId, volta: modo }) : undefined}
          />
        </Secao>
      ) : modo?.tipo === "resposta" ? (
        <RespostaRegistrada conviteId={modo.conviteId} aoGravar={() => void ler()} />
      ) : modo?.tipo === "rodada" && rodada ? (
        <Rodada r={rodada} compraveis={d.compraveis} confirmar={modo.confirmar} pode={d.podeDecidir} ir={ir} />
      ) : (
        <Matriz
          d={d}
          busca={busca}
          setBusca={setBusca}
          paraDecidir={paraDecidir}
          setParaDecidir={setParaDecidir}
          ir={ir}
        />
      )}
    </Tela>
  );
}

function Matriz(p: {
  d: C.CotacaoResposta;
  busca: string;
  setBusca: (v: string) => void;
  paraDecidir: boolean;
  setParaDecidir: (v: boolean) => void;
  ir: (m: Modo) => void;
}) {
  const { d } = p;
  const decidir = d.produtos.filter((x) => x.decidir).length;
  const mostrados = d.produtos.filter(
    (x) => (!p.paraDecidir || x.decidir) && dobrar(x.descricao).includes(dobrar(p.busca)),
  );
  return (
    <>
      <Secao
        titulo="Produtos em cotação"
        sub="Cada produto em cotação e quantos fornecedores estão em cada situação. Toque no produto para decidir."
      >
        <div className="botoes" role="group" aria-label="Filtro">
          {(
            [
              [false, "Todos"],
              [true, `Para decidir (${decidir})`],
            ] as const
          ).map(([v, t]) => (
            <button
              key={t}
              type="button"
              aria-pressed={p.paraDecidir === v}
              className={p.paraDecidir === v ? "botao botao-cheio" : "botao"}
              onClick={() => p.setParaDecidir(v)}
            >
              {t}
            </button>
          ))}
        </div>
        <Campo rotulo="Buscar produto">
          {(a) => <input {...a} type="search" value={p.busca} onChange={(e) => p.setBusca(e.target.value)} />}
        </Campo>
        {!mostrados.length ? (
          <p className="texto-suave">
            {d.produtos.length
              ? "Nenhum produto com esse filtro."
              : "Nenhum produto em cotação agora. Envie um pedido em MER - Pedido de Compra ou faça um Pedido Urgente."}
          </p>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela" aria-label="Produtos em cotação">
              <thead>
                <tr>
                  <th scope="col">Produto</th>
                  {C.COLUNAS_MATRIZ.map(([k, t]) => (
                    <th key={k} scope="col" className="numero">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mostrados.map((x) => (
                  <tr key={x.id} className={x.decidir ? "compras-decidir" : undefined}>
                    <td>
                      <button
                        type="button"
                        className="item-tocavel"
                        aria-label={"Ver as ofertas de " + x.descricao}
                        onClick={() => p.ir({ tipo: "produto", id: x.id })}
                      >
                        <strong>{x.descricao}</strong>
                      </button>
                    </td>
                    {C.COLUNAS_MATRIZ.map(([k]) => (
                      <td key={k} className="numero">
                        {x.contagem[k] || "–"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
      {d.rodadas.length ? (
        <Secao titulo="Cotações" sub="As 12 últimas. Escolha uma para ver o que falta, os fornecedores e encerrar.">
          <Campo rotulo="Cotação">
            {(a) => (
              <Select
                id={a.id}
                valor=""
                vazio="Opções da cotação…"
                opcoes={d.rodadas.map(
                  (r) =>
                    [
                      r.id,
                      `Cotação nº ${r.numero} · ${r.status === "aberta" ? "fecha " + dataHora(r.expiraEm) : "encerrada"}`,
                    ] as const,
                )}
                aoMudar={(id) => id && p.ir({ tipo: "rodada", id, confirmar: "" })}
              />
            )}
          </Campo>
        </Secao>
      ) : null}
    </>
  );
}

function Produto({ d, id, ir }: { d: C.CotacaoResposta; id: string; ir: (m: Modo) => void }) {
  const ofertas = d.ofertas.filter((o) => o.produtoId === id);
  const produto = d.produtos.find((p) => p.id === id);
  const grupoDe = (o: C.OfertaNaTela) =>
    o.estado.situacao === "comprado"
      ? "comprado"
      : C.esperaDecisao(o.estado)
        ? "decidir"
        : o.estado.situacao === "aguardando" || o.estado.situacao === "cotado"
          ? "aguardando"
          : "sem";
  const blocos = [
    ["decidir", "Para você decidir", ""],
    ["aguardando", "Aguardando o fornecedor", ""],
    ["sem", "Sem oferta", ""],
    ["comprado", "Comprado", "Já é pedido: acompanhe em MER - Pedidos a Receber."],
  ] as const;
  const referencia = ofertas[0]?.referencia;
  return (
    <>
      <p className="texto-suave">
        <strong>{produto?.descricao ?? "Produto"}</strong> · referência{" "}
        {referencia == null ? "sem preço-base" : C.moeda(referencia)}
      </p>
      {!ofertas.length ? <p className="texto-suave">Nenhuma oferta aberta para este produto.</p> : null}
      {blocos.map(([k, titulo, sub]) => {
        const lista = ofertas.filter((o) => grupoDe(o) === k);
        if (!lista.length) return null;
        return (
          <Secao key={k} titulo={`${titulo} (${lista.length})`} sub={sub}>
            <ul className="lista" aria-label={titulo}>
              {lista.map((o) => {
                const r = o.resposta;
                return (
                  <li key={o.conviteId} className="item">
                    <div className="item-principal">
                      <strong>{o.fornecedor}</strong>
                      <small>
                        {r && !r.indisponivel
                          ? `${C.moeda(r.valor)}/un · disponível ${numero(r.disponivel)} · total ${C.moeda((r.valor ?? 0) * r.disponivel)} · pedimos ${o.pedimos}`
                          : r
                            ? r.motivo === "nao_trabalha"
                              ? "Não trabalha mais com o produto"
                              : "Sem estoque"
                            : o.preenchendo
                              ? "Cotado: preenchendo, ainda não enviou"
                              : `Sem resposta · pedimos ${o.pedimos}`}
                      </small>
                      {o.contraproposta != null ? (
                        <small>{`Contraproposta ${C.moeda(o.contraproposta)}/un · aguardando o fornecedor`}</small>
                      ) : null}
                    </div>
                    <div className="item-acoes">
                      {o.estado.situacao === "comprado" ? (
                        <span className="etiqueta etiqueta-ok">
                          {o.estado.modo === "automatica" ? "Comprado automaticamente" : "Comprado"}
                        </span>
                      ) : o.estado.motivo && C.MOTIVOS[o.estado.motivo] ? (
                        <span className={o.estado.situacao === "com_aumento" ? "etiqueta etiqueta-alerta" : "etiqueta"}>
                          {C.MOTIVOS[o.estado.motivo]}
                        </span>
                      ) : null}
                      {k === "decidir" && d.podeDecidir ? (
                        <>
                          <button
                            type="button"
                            className="botao"
                            aria-label={"Contrapropor a " + o.fornecedor}
                            onClick={() => ir({ tipo: "contrapropor", o, valor: "" })}
                          >
                            Contrapropor
                          </button>
                          <button
                            type="button"
                            className="botao botao-cheio"
                            aria-label={"Aceitar a oferta de " + o.fornecedor}
                            onClick={() => ir({ tipo: "aceitar", o, reajustar: false })}
                          >
                            Aceitar
                          </button>
                        </>
                      ) : null}
                      {d.podeDecidir && (k === "aguardando" || (k === "decidir" && o.contraproposta != null)) ? (
                        <button
                          type="button"
                          className="botao"
                          aria-label={"Registrar a resposta de " + o.fornecedor}
                          onClick={() =>
                            ir({ tipo: "resposta", conviteId: o.conviteId, volta: { tipo: "produto", id } })
                          }
                        >
                          Registrar resposta
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Secao>
        );
      })}
    </>
  );
}

function Aceitar({
  o,
  linkExterno,
  reajustar,
  mudar,
}: {
  o: C.OfertaNaTela;
  linkExterno: boolean;
  reajustar: boolean;
  mudar: (v: boolean) => void;
}) {
  const valor = o.resposta?.valor ?? 0;
  const sobe = o.referencia == null || valor > o.referencia;
  return (
    <Secao
      titulo="Confirmar compra"
      sub={`${o.fornecedor} · ${C.moeda(valor)}/un · ${numero(o.resposta?.disponivel ?? 0)} no total de ${C.moeda(valor * (o.resposta?.disponivel ?? 0))}`}
    >
      {sobe ? (
        <EscolhaUnica
          rotulo="Preço de referência"
          valor={reajustar ? "sim" : "nao"}
          opcoes={[
            { valor: "nao", titulo: "Só desta vez" },
            { valor: "sim", titulo: "Reajustar a referência para " + C.moeda(valor) },
          ]}
          aoEscolher={(v) => mudar(v === "sim")}
        />
      ) : null}
      <p className="texto-suave">
        Comprar é irreversível: vira pedido &quot;Comprado&quot;
        {linkExterno
          ? ' e o fornecedor vê "pode entregar" no link dele.'
          : ". Avise o fornecedor de que ele pode entregar."}
      </p>
    </Secao>
  );
}

function Rodada({
  r,
  compraveis,
  confirmar,
  pode,
  ir,
}: {
  r: C.RodadaNaTela;
  compraveis: readonly C.ProdutoUrgente[];
  confirmar: "" | "encerrar" | "solicitacao";
  pode: boolean;
  ir: (m: Modo) => void;
}) {
  if (confirmar)
    return (
      <Secao
        titulo={confirmar === "encerrar" ? "Encerrar cotação" : "Encerrar solicitação"}
        sub={`Cotação nº ${r.numero}`}
      >
        <p className="texto-suave">
          {confirmar === "encerrar"
            ? "Os fornecedores não poderão mais responder. A referência só desce para o menor preço recebido."
            : "Encerrar sem comprar o que sobrou?"}
        </p>
      </Secao>
    );
  // A quantidade pendente está na unidade do estoque: o item abre nela.
  const levar = () =>
    ir({
      tipo: "urgente",
      pendencia: "",
      r: urgenteVazio(
        r.pendentes.map((p) => ({
          produtoId: p.produtoId,
          quantidade: comVirgula(p.quantidade),
          compraEm: compraveis.find((x) => x.id === p.produtoId)?.unidade ?? "",
        })),
      ),
    });
  return (
    <Secao
      titulo={`Cotação nº ${r.numero}`}
      sub={`${situacaoDaRodada(r)} · ${r.comprados} de ${r.total} produto(s) comprado(s)`}
    >
      {!r.pendentes.length ? (
        <p className="texto-suave">Tudo comprado.</p>
      ) : (
        <ul className="lista" aria-label="Produtos sem compra">
          {r.pendentes.map((p) => (
            <li key={p.produtoId} className="item">
              <div className="item-principal">
                <strong>{p.descricao}</strong>
                <small>Pedimos {p.pedimos}</small>
              </div>
              <div className="item-acoes">
                <span className={TOM[p.motivo] ?? "etiqueta"}>{C.MOTIVOS[p.motivo]}</span>
                {r.status === "aberta" ? (
                  <button
                    type="button"
                    className="botao"
                    aria-label={"Ver ofertas de " + p.descricao}
                    onClick={() => ir({ tipo: "produto", id: p.produtoId })}
                  >
                    Ver ofertas
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {r.status === "aberta" && r.pendentes.length ? (
        <p className="texto-suave">
          Com a cotação aberta, os fornecedores ainda podem vender estes produtos. O pedido urgente com os pendentes e o
          encerramento da solicitação ficam disponíveis depois que ela fechar.
        </p>
      ) : null}
      <div className="item-acoes">
        {pode && r.status === "aberta" ? (
          <button
            type="button"
            className="botao"
            onClick={() => ir({ tipo: "rodada", id: r.id, confirmar: "encerrar" })}
          >
            Encerrar cotação agora
          </button>
        ) : null}
        {pode && r.podeLevarPendentes ? (
          <>
            <button type="button" className="botao" onClick={levar}>
              Pedido urgente com os pendentes
            </button>
            <button
              type="button"
              className="botao"
              onClick={() => ir({ tipo: "rodada", id: r.id, confirmar: "solicitacao" })}
            >
              Encerrar solicitação
            </button>
          </>
        ) : null}
        <button type="button" className="botao" onClick={() => ir({ tipo: "convites", id: r.id })}>
          Ver convites
        </button>
      </div>
    </Secao>
  );
}
