import { PedidosReceber as PR } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Pedidos a Receber (Saídas · Mercadorias › Lançamentos; migração para React, entrega 16, 21/12/2026). O que foi comprado na cotação
// e vai chegar, e o que já chegou. O recebimento conferido é a entrada de estoque da compra: o que entra vai para o saldo com o registro
// no extrato (MER - Grupo Mercadorias). Quem grava é o servidor (os dados continuam no documento do Compras). Era
// dist/compras/telas-recebimento.js, com os mesmos campos e textos.
type Aba = "caminho" | "recebidos" | "cancelados";
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: PR.PedidosReceberResposta };
type Linha = { recebido: string; devolvido: string; motivo: string; unidade: string };
type Modo =
  null | { tipo: "detalhe"; id: string } | { tipo: "conferir"; id: string; linhas: Record<string, Linha>; obs: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "DD/MM/AA HH:MM" no horário de quem vê. */
const dataHora = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = (n: number) => String(n).padStart(2, "0");
  return `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${dd(d.getHours())}:${dd(d.getMinutes())}`;
};
const ETIQUETA: Record<string, string> = {
  info: "etiqueta",
  atencao: "etiqueta etiqueta-alerta",
  positivo: "etiqueta etiqueta-ok",
  negativo: "etiqueta etiqueta-erro",
};
const ETAPAS: [PR.StatusPedido, string][] = [
  ["confirmado", "Comprado"],
  ["recebido_parcial", "Recebido parcialmente"],
  ["recebido", "Recebido"],
];
const nomeDoFornecedor = (p: PR.PedidoNaTela) => p.fornecedor || "Pedido histórico";

function Situacao({ status }: { status: PR.StatusPedido }) {
  const s = PR.SITUACOES_PEDIDO[status];
  return <span className={ETIQUETA[s.tom]}>{s.texto}</span>;
}

/** Quantas unidades do estoque vale 1 da unidade escolhida (1 na do estoque). */
const fatorDe = (i: PR.ItemNaTela, unidade: string) => i.unidades.find((u) => u.unidade === unidade)?.fator ?? 1;
const noEstoque = (i: PR.ItemNaTela, l: Linha, v: string) => +((lerNumero(v) ?? 0) * fatorDe(i, l.unidade)).toFixed(3);

export function PedidosReceber() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [aba, setAba] = useState<Aba>("caminho");
  const [fornecedor, setFornecedor] = useState("");
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<PR.PedidosReceberResposta>("/compras/pedidos-receber") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const grupos = useMemo(() => {
    const todos = d?.pedidos ?? [];
    return {
      caminho: todos.filter((p) => PR.aCaminho(p.status)),
      recebidos: todos.filter((p) => p.status === "recebido"),
      cancelados: todos.filter((p) => p.status === "cancelado"),
    };
  }, [d]);
  const fornecedores = useMemo(() => {
    const m = new Map<string, string>();
    (d?.pedidos ?? []).forEach((p) => {
      if (p.fornecedor) m.set(p.fornecedorId, p.fornecedor);
    });
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [d]);
  const pedido = modo && d ? d.pedidos.find((p) => p.id === modo.id) : undefined;

  async function executar(acao: () => Promise<unknown>, ok: (r: unknown) => string) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await acao();
      await recarregar();
      setModo(null);
      setConfirmando(false);
      setAviso({ tipo: "ok", texto: ok(r) });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && (e.status === 404 || e.status === 409)) await recarregar();
    } finally {
      setOcupado(false);
    }
  }

  function conferir(p: PR.PedidoNaTela) {
    setAviso(null);
    setConfirmando(false);
    setModo({
      tipo: "conferir",
      id: p.id,
      obs: "",
      linhas: Object.fromEntries(
        p.itens
          .filter((i) => i.pendente > 0)
          .map((i) => [i.id, { recebido: "", devolvido: "", motivo: "", unidade: i.unidade }]),
      ),
    });
  }

  function confirmarRecebimento(p: PR.PedidoNaTela, m: Extract<Modo, { tipo: "conferir" }>) {
    // O estoque entra na unidade dele: o que foi digitado em caixa (ou outra unidade) vira unidades do estoque.
    const entrada = Object.fromEntries(
      p.itens
        .filter((i) => m.linhas[i.id])
        .map((i) => {
          const l = m.linhas[i.id]!;
          return [
            i.id,
            {
              recebido: noEstoque(i, l, l.recebido),
              devolvido: noEstoque(i, l, l.devolvido),
              motivo: l.motivo,
              ...(l.unidade && l.unidade !== i.unidade
                ? { unidade: l.unidade, quantidadeNaUnidade: lerNumero(l.recebido) ?? 0 }
                : {}),
            },
          ];
        }),
    );
    void executar(
      () =>
        chamarApi<{ status: string }>(`/compras/pedidos-receber/${encodeURIComponent(p.id)}/receber`, {
          metodo: "POST",
          corpo: { entrada, observacao: m.obs },
        }),
      (r) =>
        (r as { status: string }).status === "recebido"
          ? "Pedido recebido. Estoque atualizado."
          : "Recebimento parcial registrado.",
    );
  }

  const acoes = !modo ? null : modo.tipo === "detalhe" ? (
    <>
      <button
        type="button"
        className="botao"
        onClick={() => {
          setModo(null);
          setConfirmando(false);
        }}
      >
        Voltar
      </button>
      {pedido && PR.aCaminho(pedido.status) && d?.podeReceber ? (
        <button type="button" className="botao botao-cheio" onClick={() => conferir(pedido)}>
          Conferir recebimento
        </button>
      ) : null}
    </>
  ) : (
    <>
      <button type="button" className="botao" onClick={() => setModo(null)}>
        Cancelar
      </button>
      <button
        type="button"
        className="botao botao-cheio"
        disabled={ocupado || !pedido}
        onClick={() => pedido && confirmarRecebimento(pedido, modo)}
      >
        {ocupado ? "Salvando…" : "Confirmar recebimento"}
      </button>
    </>
  );

  const lista = (grupos[aba] ?? []).filter((p) => !fornecedor || p.fornecedorId === fornecedor);
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Pedidos a Receber"
      subtitulo="O que foi comprado e o recebimento"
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
      ) : modo?.tipo === "detalhe" && pedido ? (
        <Secao titulo={nomeDoFornecedor(pedido)} sub={`Pedido nº ${pedido.numero} · ${pedido.origem}`}>
          {pedido.status === "cancelado" ? (
            <p>
              <Situacao status="cancelado" />
            </p>
          ) : (
            <ol className="etapas" aria-label="Situação do pedido">
              {ETAPAS.map(([s, t], i) => {
                const atual = ETAPAS.findIndex((e) => e[0] === pedido.status);
                return (
                  <li
                    key={s}
                    className={"etapa" + (i < atual ? " etapa-feita" : i === atual ? " etapa-atual" : "")}
                    aria-current={i === atual ? "step" : undefined}
                  >
                    <span className="etapa-numero">{i + 1}</span>
                    {t}
                  </li>
                );
              })}
            </ol>
          )}
          <div className="tabela-rolagem">
            <table className="tabela" aria-label="Itens do pedido">
              <thead>
                <tr>
                  <th scope="col">Produto</th>
                  <th scope="col" className="numero">
                    Custo
                  </th>
                  <th scope="col" className="numero">
                    Pedido
                  </th>
                  <th scope="col" className="numero">
                    Recebido
                  </th>
                  {pedido.itens.some((i) => i.devolvida > 0) ? (
                    <th scope="col" className="numero">
                      Devolvido
                    </th>
                  ) : null}
                  <th scope="col" className="numero">
                    Falta
                  </th>
                </tr>
              </thead>
              <tbody>
                {pedido.itens.map((i) => (
                  <tr key={i.id}>
                    <td>{i.descricao}</td>
                    <td className="numero">{moeda(i.custo)}</td>
                    <td className="numero">{numero(i.pedida)}</td>
                    <td className="numero">{numero(i.recebida)}</td>
                    {pedido.itens.some((x) => x.devolvida > 0) ? (
                      <td className="numero">{numero(i.devolvida)}</td>
                    ) : null}
                    <td className="numero">{numero(i.pendente)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="rotulo-forte">Histórico</h3>
          <ul className="lista-simples" aria-label="Histórico do pedido">
            {pedido.eventos
              .slice()
              .reverse()
              .map((e, k) => (
                <li key={k} className="texto-suave">
                  {dataHora(e.em)} · {PR.SITUACOES_PEDIDO[e.status as PR.StatusPedido]?.texto ?? e.status} · {e.quem}
                  {e.obs ? " — " + e.obs : ""}
                </li>
              ))}
          </ul>
          {PR.aCaminho(pedido.status) && d?.podeReceber ? (
            <div className="item-acoes">
              {confirmando ? (
                <>
                  <span className="texto-suave">
                    O pedido sai de &quot;A caminho&quot;. O que já foi recebido continua no estoque.
                  </span>
                  <button type="button" className="botao" onClick={() => setConfirmando(false)}>
                    Manter
                  </button>
                  <button
                    type="button"
                    className="botao botao-perigo"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(
                        () =>
                          chamarApi(`/compras/pedidos-receber/${encodeURIComponent(pedido.id)}/cancelar`, {
                            metodo: "POST",
                          }),
                        () => "Pedido cancelado.",
                      )
                    }
                  >
                    Cancelar pedido
                  </button>
                </>
              ) : (
                <button type="button" className="botao botao-perigo" onClick={() => setConfirmando(true)}>
                  Cancelar pedido
                </button>
              )}
            </div>
          ) : null}
        </Secao>
      ) : modo?.tipo === "conferir" && pedido ? (
        <Conferir p={pedido} m={modo} mudar={(x) => setModo({ ...modo, ...x })} />
      ) : (
        <Secao
          titulo="Pedidos"
          sub="O que já foi comprado e vai chegar, e o que já chegou. O recebimento é feito aqui."
        >
          <EscolhaUnica
            rotulo="Mostrar"
            valor={aba}
            opcoes={[
              { valor: "caminho", titulo: `A caminho (${grupos.caminho.length})` },
              { valor: "recebidos", titulo: `Recebidos (${grupos.recebidos.length})` },
              { valor: "cancelados", titulo: `Cancelados (${grupos.cancelados.length})` },
            ]}
            aoEscolher={setAba}
          />
          <Campo rotulo="Fornecedor">
            {(a) => (
              <Select
                id={a.id}
                valor={fornecedor}
                vazio="Todos os fornecedores"
                opcoes={fornecedores}
                aoMudar={setFornecedor}
              />
            )}
          </Campo>
          {!lista.length ? (
            <p className="texto-suave">
              {aba === "caminho"
                ? "Nada a caminho. O que for comprado na cotação aparece aqui para receber."
                : "Nada por aqui."}
            </p>
          ) : (
            <ul className="lista" aria-label="Pedidos a receber">
              {lista.map((p) => (
                <li key={p.id} className="item">
                  <div className="item-principal">
                    <strong>
                      {nomeDoFornecedor(p)} · nº {p.numero}
                    </strong>
                    <small>
                      {p.itens.length} item(ns) · {p.origem} · comprado em {dataHora(p.criadoEm)}
                    </small>
                  </div>
                  <div className="item-acoes">
                    <Situacao status={p.status} />
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Abrir o pedido nº ${p.numero} de ${nomeDoFornecedor(p)}`}
                      onClick={() => {
                        setAviso(null);
                        setConfirmando(false);
                        setModo({ tipo: "detalhe", id: p.id });
                      }}
                    >
                      Abrir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function Conferir({
  p,
  m,
  mudar,
}: {
  p: PR.PedidoNaTela;
  m: Extract<Modo, { tipo: "conferir" }>;
  mudar: (x: Partial<Extract<Modo, { tipo: "conferir" }>>) => void;
}) {
  const pendentes = p.itens.filter((i) => m.linhas[i.id]);
  const linha = (id: string, x: Partial<Linha>) => mudar({ linhas: { ...m.linhas, [id]: { ...m.linhas[id]!, ...x } } });
  const entra = pendentes.reduce((t, i) => t + noEstoque(i, m.linhas[i.id]!, m.linhas[i.id]!.recebido), 0);
  const devolve = pendentes.reduce((t, i) => t + noEstoque(i, m.linhas[i.id]!, m.linhas[i.id]!.devolvido), 0);
  return (
    <Secao titulo="Conferir recebimento" sub={`${p.fornecedor} · pedido nº ${p.numero}`}>
      <div className="item-acoes">
        <button
          type="button"
          className="botao"
          onClick={() =>
            mudar({
              linhas: Object.fromEntries(
                pendentes.map((i) => [
                  i.id,
                  {
                    ...m.linhas[i.id]!,
                    unidade: i.unidade,
                    recebido: numero(i.pendente).replace(/\./g, ""),
                    devolvido: "",
                  },
                ]),
              ),
            })
          }
        >
          Recebi tudo
        </button>
        <button
          type="button"
          className="botao"
          onClick={() =>
            mudar({
              linhas: Object.fromEntries(
                pendentes.map((i) => [i.id, { recebido: "", devolvido: "", motivo: "", unidade: i.unidade }]),
              ),
            })
          }
        >
          Zerar
        </button>
      </div>
      <div className="tabela-rolagem">
        <table className="tabela" aria-label="Itens para conferir">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" className="numero">
                Falta
              </th>
              <th scope="col">Unidade</th>
              <th scope="col">Recebido</th>
              <th scope="col">Devolvido</th>
              <th scope="col">Motivo da devolução</th>
            </tr>
          </thead>
          <tbody>
            {pendentes.map((i) => {
              const l = m.linhas[i.id]!;
              const f = fatorDe(i, l.unidade);
              return (
                <tr key={i.id}>
                  <td>
                    <strong>{i.descricao}</strong>
                    <br />
                    <small className="texto-suave">
                      Pedido {i.pedidaNaForma} · já recebido {numero(i.recebida)}
                    </small>
                  </td>
                  <td className="numero">
                    {numero(i.pendente)} {i.unidade}
                  </td>
                  <td>
                    {i.unidades.length ? (
                      <span className="recebimento-campo">
                        <Select
                          extra={{ "aria-label": "Unidade do recebimento de " + i.descricao }}
                          valor={l.unidade}
                          opcoes={[
                            [i.unidade, i.unidade + " (do estoque)"],
                            ...i.unidades.map(
                              (u) => [u.unidade, `${u.unidade} = ${numero(u.fator)} ${i.unidade}`] as [string, string],
                            ),
                          ]}
                          aoMudar={(v) => linha(i.id, { unidade: v })}
                        />
                      </span>
                    ) : (
                      i.unidade
                    )}
                  </td>
                  <td>
                    <span className="recebimento-campo">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={"Recebido de " + i.descricao}
                        value={l.recebido}
                        onChange={(e) => linha(i.id, { recebido: e.target.value })}
                      />
                    </span>
                    {f !== 1 && l.recebido ? (
                      <small className="texto-suave">
                        = {numero(noEstoque(i, l, l.recebido))} {i.unidade} no estoque
                      </small>
                    ) : null}
                  </td>
                  <td>
                    <span className="recebimento-campo">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={"Devolvido de " + i.descricao}
                        value={l.devolvido}
                        onChange={(e) => linha(i.id, { devolvido: e.target.value })}
                      />
                    </span>
                  </td>
                  <td>
                    <span className="recebimento-campo recebimento-motivo">
                      <input
                        type="text"
                        placeholder="Se devolveu"
                        aria-label={"Motivo da devolução de " + i.descricao}
                        value={l.motivo}
                        onChange={(e) => linha(i.id, { motivo: e.target.value })}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Campo rotulo="Observação da conferência">
        {(a) => <textarea {...a} rows={2} value={m.obs} onChange={(e) => mudar({ obs: e.target.value })} />}
      </Campo>
      <p className="item-acoes" role="status">
        <span className="etiqueta etiqueta-ok">+{numero(+entra.toFixed(3))} no estoque</span>
        <span className={devolve ? "etiqueta etiqueta-alerta" : "etiqueta"}>
          {numero(+devolve.toFixed(3))} devolvido
        </span>
      </p>
      <p className="texto-suave">Item com devolução fecha. O que entra vai para o estoque com registro no extrato.</p>
    </Secao>
  );
}
