import { PedidoPlanejamento as PP, ProducaoDominio as D, type RegraDoResumo } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Pedidos de Produção (P-97, entrega 6, parte 4; migração para React, entrega 8 do plano; 16/12/2026; /novo/pedidos-producao).
// A loja pede à produção por janela de demanda: o pedido agendado aparece em "Para fazer"; durante o dia, o "Pedido extra". Tudo é
// calculado no servidor (o estoque livre, as ordens, a massa base, o motor de ciclo, a reposição): esta tela mostra o painel e manda o
// que a pessoa decidiu. Era dist/producao/telas-pedidos.js, com as mesmas seções e diálogos.
type Painel = {
  podeLancar: boolean;
  hoje: string;
  horaDaLoja: number;
  unidades: { id: string; nome: string }[];
  produtos: {
    produtoId: string;
    nome: string;
    unidade: string;
    regra: string;
    regraProducao: string;
    motivo: string;
    aviso: string;
    livre: number;
    comEstoque: boolean;
  }[];
  regras: RegraDoResumo[];
  sugestoes: {
    produtoId: string;
    nome: string;
    unidade: string;
    regra: string;
    livre: number;
    minimo: number | null;
    maximo: number | null;
    quantidade: number;
    setor: string;
    nivel?: string;
  }[];
  transferencias: {
    produtoId: string;
    nome: string;
    quantidade: number;
    unidade: string;
    de: string;
    para: string;
    horas: number | null;
    falta: number;
  }[];
  pedidos: Pedido[];
};
type Item = {
  produtoId: string;
  nome: string;
  unidade: string;
  quantidade: number | null;
  doEstoque?: number | null;
  produzir?: number | null;
  cozinha: string;
  ordem: { numero: number; situacao: string; tom: string } | null;
  real?: number | null;
  sobra?: number | null;
  descarte?: number | null;
};
type Pedido = {
  id: string;
  numero: number;
  status: string;
  origemTexto: string;
  dataEntrega: string;
  janelaDe: string;
  janelaAte: string;
  responsavelId?: string | null;
  unidadeId?: string | null;
  unidadeNome: string;
  observacao?: string | null;
  horarioLimite?: string | null;
  passouDoLimite: boolean;
  progresso: string;
  prontoPorVoltaDe: string;
  motorTexto: string;
  itens: Item[];
};
type Pessoa = { id: string; nome: string };
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; p: Painel; pessoas: Pessoa[] };
type Modo =
  | null
  | { tipo: "fazer"; pedido: Pedido; qtd: Record<string, string>; unidadeId: string }
  | {
      tipo: "extra";
      qtd: Record<string, string>;
      unidadeId: string;
      dia: string;
      de: string;
      ate: string;
      responsavelId: string;
      observacao: string;
    }
  | { tipo: "ver"; pedido: Pedido }
  | {
      tipo: "repor";
      s: Painel["sugestoes"][number];
      quantidade: string;
      dia: string;
      de: string;
      ate: string;
      responsavelId: string;
    };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const dataLonga = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const SITUACOES: Record<string, [string, string]> = {
  rascunho: ["Para fazer", "atencao"],
  enviado: ["Na produção", "info"],
  pronto: ["Pronto para abastecer", "marca"],
  conferencia_loja: ["Conferir na loja", "atencao"],
  abastecido: ["Abastecido", "positivo"],
  cancelado: ["Cancelado", "negativo"],
};
const lerQtd = (t: string | undefined) => {
  if (t == null || !t.trim()) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const MAPA = "/index.html#/saidas-mercadorias/lancamentos-producao/producao-mapa";
/** A etiqueta da situação pelo tom (positivo verde, atenção laranja, negativo vermelho; o resto, neutra). */
const classeDoTom = (tom: string) =>
  "etiqueta" +
  (tom === "positivo"
    ? " etiqueta-ok"
    : tom === "atencao"
      ? " etiqueta-alerta"
      : tom === "negativo"
        ? " etiqueta-erro"
        : "");

async function carregar() {
  const [p, { pessoas }] = await Promise.all([
    chamarApi<Painel>("/producao/pedidos/painel"),
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas").catch(() => ({ pessoas: [] as Pessoa[] })),
  ]);
  return { p, pessoas };
}

export function PedidosProducao() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      const r = await carregar();
      setCarga({ situacao: "pronta", ...r });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const p = carga.situacao === "pronta" ? carga.p : null;
  const pessoas = carga.situacao === "pronta" ? carga.pessoas : [];
  const nomePessoa = (id: string | null | undefined) =>
    id === "automatico"
      ? "Automático (pedido fixo diário)"
      : id
        ? (pessoas.find((x) => x.id === id)?.nome ?? "Pessoa não encontrada")
        : "";
  const janelaSugerida = (horas: number) => D.janelaSugerida(new Date(2000, 0, 1, p?.horaDaLoja ?? 8), horas);

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      await recarregar();
      setModo(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && e.status === 409) {
        setModo(null);
        await recarregar();
      }
    } finally {
      setOcupado(false);
    }
  }

  const itensDe = (qtd: Record<string, string>, ids: string[]) =>
    ids.map((produtoId) => ({ produtoId, quantidade: lerQtd(qtd[produtoId]) }));
  function conferirQtd(qtd: Record<string, string>, ids: string[]): string {
    for (const id of ids) {
      const q = lerQtd(qtd[id]);
      if (q != null && (Number.isNaN(q) || q < 0))
        return `${p?.produtos.find((x) => x.produtoId === id)?.nome ?? "Produto"}: quantidade inválida.`;
    }
    return "";
  }
  /** O que falta escolher antes de mandar ao servidor (ele confere de novo). */
  function faltaEscolher(): string {
    if (!modo || !p || modo.tipo === "ver") return "";
    if (modo.tipo === "repor") return modo.responsavelId ? "" : "Escolha quem aprovou.";
    if (modo.tipo === "extra" && !modo.responsavelId) return "Escolha quem está pedindo.";
    return p.unidades.length && !modo.unidadeId ? "Escolha a unidade que pede." : "";
  }
  function enviar() {
    if (!modo || !p) return;
    const falta = faltaEscolher();
    if (falta) return setAviso({ tipo: "erro", texto: falta });
    if (modo.tipo === "fazer") {
      const ids = modo.pedido.itens.map((i) => i.produtoId);
      const m = conferirQtd(modo.qtd, ids);
      if (m) return setAviso({ tipo: "erro", texto: m });
      void executar(
        () =>
          chamarApi(`/producao/pedidos/${encodeURIComponent(modo.pedido.id)}/enviar`, {
            metodo: "POST",
            corpo: {
              itens: itensDe(modo.qtd, ids),
              responsavelId: modo.pedido.responsavelId || "",
              ...(p.unidades.length ? { unidadeId: modo.unidadeId } : {}),
            },
          }),
        `Pedido nº ${modo.pedido.numero} enviado à produção.`,
      );
    } else if (modo.tipo === "extra") {
      const ids = p.produtos.filter((x) => !x.motivo).map((x) => x.produtoId);
      const m = conferirQtd(modo.qtd, ids);
      if (m) return setAviso({ tipo: "erro", texto: m });
      void executar(
        () =>
          chamarApi("/producao/pedidos/extra", {
            metodo: "POST",
            corpo: {
              dataEntrega: modo.dia,
              janelaDe: modo.de,
              janelaAte: modo.ate,
              itens: itensDe(modo.qtd, ids),
              responsavelId: modo.responsavelId,
              observacao: modo.observacao,
              unidadeId: modo.unidadeId,
            },
          }),
        "Pedido extra enviado à produção.",
      );
    } else if (modo.tipo === "repor") {
      const q = lerQtd(modo.quantidade);
      if (q == null || Number.isNaN(q) || !(q > 0)) return setAviso({ tipo: "erro", texto: "Informe a quantidade." });
      void executar(
        () =>
          chamarApi("/producao/reposicao/aprovar", {
            metodo: "POST",
            corpo: {
              produtoId: modo.s.produtoId,
              quantidade: q,
              dataEntrega: modo.dia,
              janelaDe: modo.de,
              janelaAte: modo.ate,
              responsavelId: modo.responsavelId,
            },
          }),
        `Reposição de ${modo.s.nome} aprovada: a ordem de produção saiu.`,
      );
    }
  }
  function cancelar(pedido: Pedido) {
    const chave = "cancelar:" + pedido.id;
    if (confirmando !== chave) {
      setConfirmando(chave);
      setAviso({
        tipo: "erro",
        texto: `Cancelar o pedido nº ${pedido.numero}? Toque de novo em "Cancelar pedido" para confirmar.`,
      });
      return;
    }
    void executar(
      () => chamarApi(`/producao/pedidos/${encodeURIComponent(pedido.id)}/cancelar`, { metodo: "POST", corpo: {} }),
      "Pedido cancelado.",
    );
  }

  const grupos = useMemo(() => {
    const ordenar = (a: Pedido, b: Pedido) => (a.dataEntrega + a.janelaDe).localeCompare(b.dataEntrega + b.janelaDe);
    const todos = p?.pedidos ?? [];
    return [
      {
        titulo: "Para fazer",
        lista: todos.filter((x) => x.status === "rascunho").sort(ordenar),
        vazio: "Nada para fazer agora.",
      },
      {
        titulo: "Na produção",
        lista: todos.filter((x) => ["enviado", "pronto", "conferencia_loja"].includes(x.status)).sort(ordenar),
        vazio: "Nenhum pedido.",
      },
      {
        titulo: "Recentes",
        lista: todos
          .filter((x) => ["abastecido", "cancelado"].includes(x.status))
          .sort((a, b) => ordenar(b, a))
          .slice(0, 15),
        vazio: "Nenhum pedido.",
      },
    ];
  }, [p]);

  const formAberto = modo && modo.tipo !== "ver";
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Pedidos de Produção"
      subtitulo="A loja pede; pedido extra pelo celular"
      acoes={
        formAberto ? (
          <>
            <button type="button" className="botao" onClick={() => setModo(null)}>
              Voltar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={enviar}>
              {ocupado ? "Enviando…" : modo.tipo === "repor" ? "Aprovar e produzir" : "Enviar à produção"}
            </button>
          </>
        ) : modo?.tipo === "ver" ? (
          <button type="button" className="botao botao-cheio" onClick={() => setModo(null)}>
            Fechar
          </button>
        ) : p?.podeLancar && p.produtos.some((x) => !x.motivo) ? (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              const j = janelaSugerida(2);
              setAviso(null);
              setModo({
                tipo: "extra",
                qtd: {},
                unidadeId: p.unidades.length === 1 ? (p.unidades[0]?.id ?? "") : "",
                dia: p.hoje,
                de: j.de,
                ate: j.ate,
                responsavelId: "",
                observacao: "",
              });
            }}
          >
            Pedido extra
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
      ) : modo?.tipo === "fazer" ? (
        <Secao
          titulo={`Pedido nº ${modo.pedido.numero}`}
          sub={`Entrega ${dataLonga(modo.pedido.dataEntrega)} · janela ${modo.pedido.janelaDe}–${modo.pedido.janelaAte}`}
        >
          {modo.pedido.passouDoLimite ? (
            <p className="aviso aviso-erro" role="note">
              Passou do horário limite ({modo.pedido.horarioLimite}) para pedir: a produção pode não dar conta. O pedido
              ainda pode ser enviado.
            </p>
          ) : null}
          {modo.pedido.observacao ? <p className="texto-suave">{modo.pedido.observacao}</p> : null}
          <EscolhaUnidade
            unidades={carga.p.unidades}
            valor={modo.unidadeId}
            aoMudar={(unidadeId) => setModo({ ...modo, unidadeId })}
          />
          <Quantidades
            painel={carga.p}
            ids={modo.pedido.itens.map((i) => i.produtoId)}
            qtd={modo.qtd}
            aoMudar={(qtd) => setModo({ ...modo, qtd })}
          />
          <Motor
            ids={modo.pedido.itens.map((i) => i.produtoId)}
            qtd={modo.qtd}
            unidadeId={modo.unidadeId}
            pedidoId={modo.pedido.id}
          />
          <p className="texto-suave">
            Quantidade vazia ou zero: o produto não vai neste pedido. Ao enviar, cada produto vira uma ordem de produção
            com a ficha padrão. Produto com a ficha pendente não vai (veja o motivo).
          </p>
          <div className="botoes">
            <button
              type="button"
              className="botao botao-perigo"
              disabled={ocupado}
              onClick={() => cancelar(modo.pedido)}
            >
              Cancelar pedido
            </button>
          </div>
        </Secao>
      ) : modo?.tipo === "extra" ? (
        <Secao titulo="Pedido extra" sub="Durante o dia: vai direto para a produção.">
          <Campo rotulo="Dia">
            {(a) => (
              <input
                {...a}
                type="date"
                min={carga.p.hoje}
                value={modo.dia}
                onChange={(e) => setModo({ ...modo, dia: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Janela de">
            {(a) => (
              <input {...a} type="time" value={modo.de} onChange={(e) => setModo({ ...modo, de: e.target.value })} />
            )}
          </Campo>
          <Campo rotulo="Janela até">
            {(a) => (
              <input {...a} type="time" value={modo.ate} onChange={(e) => setModo({ ...modo, ate: e.target.value })} />
            )}
          </Campo>
          <Campo rotulo="Quem está pedindo">
            {(a) => (
              <Select
                id={a.id}
                valor={modo.responsavelId}
                vazio="Escolha"
                opcoes={pessoas.map((x) => [x.id, x.nome] as const)}
                aoMudar={(v) => setModo({ ...modo, responsavelId: v })}
              />
            )}
          </Campo>
          <Campo rotulo="Observação">
            {(a) => (
              <input
                {...a}
                value={modo.observacao}
                maxLength={1000}
                onChange={(e) => setModo({ ...modo, observacao: e.target.value })}
              />
            )}
          </Campo>
          <EscolhaUnidade
            unidades={carga.p.unidades}
            valor={modo.unidadeId}
            aoMudar={(unidadeId) => setModo({ ...modo, unidadeId })}
          />
          <Quantidades
            painel={carga.p}
            ids={carga.p.produtos.map((x) => x.produtoId)}
            qtd={modo.qtd}
            aoMudar={(qtd) => setModo({ ...modo, qtd })}
          />
          <Motor ids={carga.p.produtos.map((x) => x.produtoId)} qtd={modo.qtd} unidadeId={modo.unidadeId} />
        </Secao>
      ) : modo?.tipo === "repor" ? (
        <Secao titulo={`Repor ${modo.s.nome}`} sub={modo.s.regra}>
          <p className="texto-suave">
            Livre {numero(modo.s.livre)} · mínimo {numero(modo.s.minimo)}
            {modo.s.maximo != null ? ` · máximo ${numero(modo.s.maximo)}` : ""} {modo.s.unidade}
          </p>
          <Campo rotulo={`Quantidade a produzir (${modo.s.unidade})`}>
            {(a) => (
              <input
                {...a}
                inputMode="decimal"
                value={modo.quantidade}
                onChange={(e) => setModo({ ...modo, quantidade: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Dia">
            {(a) => (
              <input
                {...a}
                type="date"
                min={carga.p.hoje}
                value={modo.dia}
                onChange={(e) => setModo({ ...modo, dia: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Pronto de">
            {(a) => (
              <input {...a} type="time" value={modo.de} onChange={(e) => setModo({ ...modo, de: e.target.value })} />
            )}
          </Campo>
          <Campo rotulo="Pronto até">
            {(a) => (
              <input {...a} type="time" value={modo.ate} onChange={(e) => setModo({ ...modo, ate: e.target.value })} />
            )}
          </Campo>
          <Campo rotulo="Quem aprovou">
            {(a) => (
              <Select
                id={a.id}
                valor={modo.responsavelId}
                vazio="Escolha"
                opcoes={pessoas.map((x) => [x.id, x.nome] as const)}
                aoMudar={(v) => setModo({ ...modo, responsavelId: v })}
              />
            )}
          </Campo>
        </Secao>
      ) : modo?.tipo === "ver" ? (
        <VerPedido
          pedido={modo.pedido}
          nomePessoa={nomePessoa}
          podeLancar={carga.p.podeLancar}
          ocupado={ocupado}
          aoCancelar={() => cancelar(modo.pedido)}
        />
      ) : (
        <>
          {carga.p.sugestoes.length ? (
            <Secao
              titulo="Repor estoque"
              sub="Semiautomático: a sugestão só vira ordem de produção com o aval do responsável do setor do produto."
            >
              <ul className="lista" aria-label="Repor estoque">
                {carga.p.sugestoes.map((x) => (
                  <li key={x.produtoId + (x.nivel ?? "")} className="item">
                    <div className="item-principal">
                      <strong>
                        {x.nome}
                        {x.nivel ? ` · ${x.nivel}` : ""}
                      </strong>
                      <small>
                        Livre {numero(x.livre)} · mínimo {numero(x.minimo)}
                        {x.maximo != null ? ` · máximo ${numero(x.maximo)}` : ""} · sugerido produzir{" "}
                        {numero(x.quantidade)} {x.unidade} ·{" "}
                        {x.setor
                          ? `aguarda o aval do responsável de ${x.setor}`
                          : "aguarda o aval (a Ficha não diz o setor responsável)"}
                      </small>
                    </div>
                    {carga.p.podeLancar ? (
                      <div className="item-acoes">
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Aprovar e produzir ${x.nome}`}
                          onClick={() => {
                            const j = janelaSugerida(3);
                            setAviso(null);
                            setModo({
                              tipo: "repor",
                              s: x,
                              quantidade: numero(x.quantidade),
                              dia: carga.p.hoje,
                              de: j.de,
                              ate: j.ate,
                              responsavelId: "",
                            });
                          }}
                        >
                          Aprovar e produzir
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Secao>
          ) : null}
          {carga.p.transferencias.length ? (
            <Secao
              titulo="Transferir entre níveis"
              sub="Estoque em cascata: abaixo do mínimo, o nível pede a transferência do anterior."
            >
              <ul className="lista" aria-label="Transferir entre níveis">
                {carga.p.transferencias.map((t) => (
                  <li key={t.produtoId + t.de + t.para} className="item">
                    <div className="item-principal">
                      <strong>{t.nome}</strong>
                      <small>
                        Passar {numero(t.quantidade)} {t.unidade} do {t.de} para o {t.para}
                        {t.horas ? ` · fica pronto em ${numero(t.horas)} h` : ""}
                        {t.falta > 0 ? ` · faltam ${numero(t.falta)} ${t.unidade} no ${t.de}` : ""}
                      </small>
                    </div>
                    <div className="item-acoes">
                      <a className="botao" href="/novo/estoque-cascata">
                        Registrar
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </Secao>
          ) : null}
          {grupos.map((g) => (
            <Secao key={g.titulo} titulo={`${g.titulo} (${g.lista.length})`}>
              {!g.lista.length ? (
                <p className="texto-suave">
                  {g.vazio}
                  {g.titulo === "Para fazer"
                    ? " Pedidos agendados aparecem aqui na hora marcada (MER - Agenda de Produção)."
                    : ""}
                </p>
              ) : (
                <ul className="lista" aria-label={g.titulo}>
                  {g.lista.map((x) => {
                    const [sit, tom] = SITUACOES[x.status] ?? [x.status, "neutro"];
                    return (
                      <li key={x.id} className="item">
                        <div className="item-principal">
                          <strong>
                            Nº {x.numero} · {dataCurta(x.dataEntrega)} · janela {x.janelaDe}–{x.janelaAte}
                          </strong>
                          <small>
                            {[
                              x.origemTexto,
                              x.unidadeNome,
                              `${x.itens.length} produto(s)`,
                              nomePessoa(x.responsavelId),
                              x.progresso,
                              x.passouDoLimite
                                ? `passou do horário limite (${x.horarioLimite})`
                                : x.status === "rascunho" && x.horarioLimite
                                  ? `pedir até ${x.horarioLimite}`
                                  : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </div>
                        <div className="item-acoes">
                          <span className={classeDoTom(tom)}>{sit}</span>
                          {x.status === "rascunho" && carga.p.podeLancar ? (
                            <button
                              type="button"
                              className="botao botao-cheio"
                              aria-label={`Fazer o pedido nº ${x.numero}`}
                              onClick={() => {
                                setAviso(null);
                                setConfirmando(null);
                                setModo({
                                  tipo: "fazer",
                                  pedido: x,
                                  qtd: Object.fromEntries(
                                    x.itens.map((i) => [i.produtoId, i.quantidade != null ? numero(i.quantidade) : ""]),
                                  ),
                                  unidadeId:
                                    x.unidadeId ||
                                    (carga.p.unidades.length === 1 ? (carga.p.unidades[0]?.id ?? "") : ""),
                                });
                              }}
                            >
                              Fazer o pedido
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="botao"
                              aria-label={`Ver o pedido nº ${x.numero}`}
                              onClick={() => {
                                setAviso(null);
                                setConfirmando(null);
                                setModo({ tipo: "ver", pedido: x });
                              }}
                            >
                              Ver
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Secao>
          ))}
        </>
      )}
    </Tela>
  );
}

function EscolhaUnidade(props: {
  unidades: { id: string; nome: string }[];
  valor: string;
  aoMudar: (v: string) => void;
}) {
  if (!props.unidades.length) return null;
  return (
    <Campo rotulo="Unidade que pede">
      {(a) => (
        <Select
          id={a.id}
          valor={props.valor}
          vazio="Escolha"
          opcoes={props.unidades.map((u) => [u.id, u.nome] as const)}
          aoMudar={props.aoMudar}
        />
      )}
    </Campo>
  );
}

/** As quantidades, conferidas na hora pela regra de cada produto (a loja pede pela regra dela); o servidor confere de novo ao enviar. */
function Quantidades(props: {
  painel: Painel;
  ids: string[];
  qtd: Record<string, string>;
  aoMudar: (q: Record<string, string>) => void;
}) {
  const regraDe = (id: string) => props.painel.regras.find((r) => r.produtoId === id);
  return (
    <div className="tabela-rolagem">
      <table className="tabela" aria-label="Quantidades do pedido">
        <thead>
          <tr>
            <th scope="col">Produto</th>
            <th scope="col">Quantidade</th>
          </tr>
        </thead>
        <tbody>
          {props.ids.map((id) => {
            const x = props.painel.produtos.find((y) => y.produtoId === id);
            const r = regraDe(id);
            const t = props.qtd[id] ?? "";
            const q = lerQtd(t);
            const erro =
              x?.motivo ||
              (q != null &&
                (Number.isNaN(q) ? "Número inválido." : D.validarQuantidade(q, r ? D.regraDaLoja(r) : null))) ||
              "";
            const dica = x?.motivo
              ? ""
              : q != null && !erro
                ? [PP.textoCiclosDe(r, q), x?.aviso].filter(Boolean).join(" ")
                : (x?.aviso ?? "");
            return (
              <tr key={id}>
                <td>
                  <b>{x?.nome ?? "Produto"}</b>
                  <br />
                  <small className="texto-suave">
                    {x?.regra}
                    {x?.comEstoque ? ` · estoque livre ${numero(x.livre)}` : ""}
                  </small>
                </td>
                <td>
                  <input
                    className="campo-qtd"
                    inputMode="decimal"
                    aria-label={`Quantidade de ${x?.nome ?? "produto"}`}
                    placeholder="—"
                    disabled={Boolean(x?.motivo)}
                    value={x?.motivo ? "" : t}
                    onChange={(e) => props.aoMudar({ ...props.qtd, [id]: e.target.value })}
                  />
                  {erro ? (
                    <small className="texto-erro" role="alert">
                      {erro}
                    </small>
                  ) : dica ? (
                    <small className="texto-suave">{dica}</small>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Previa = ReturnType<typeof D.motorDeCiclo>;
/** Motor de ciclo (P-71 F5): só informação (P-72 resposta 3). Calculado no servidor, como no envio. */
function Motor(props: { ids: string[]; qtd: Record<string, string>; unidadeId: string; pedidoId?: string }) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  const pedido = useRef(0);
  const itens = props.ids
    .map((produtoId) => ({ produtoId, quantidade: lerQtd(props.qtd[produtoId]) }))
    .filter((i) => i.quantidade != null && !Number.isNaN(i.quantidade) && i.quantidade > 0);
  const chave = JSON.stringify([itens, props.unidadeId, props.pedidoId]);
  useEffect(() => {
    const meu = ++pedido.current;
    if (!itens.length) {
      setPrevia(null);
      return;
    }
    const t = setTimeout(() => {
      chamarApi<Previa>("/producao/pedidos/previa", {
        metodo: "POST",
        corpo: { itens, unidadeId: props.unidadeId, ...(props.pedidoId ? { pedidoId: props.pedidoId } : {}) },
      })
        .then((r) => meu === pedido.current && setPrevia(r))
        .catch(() => meu === pedido.current && setPrevia(null));
    }, 350);
    return () => clearTimeout(t);
    // A chave junta o que muda a prévia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  const fr = D.fichaRegras();
  const linhas = previa
    ? [
        ...previa.grupos.map(
          (g) =>
            D.textoGrupoMassa(g, (v) => numero(v)) +
            (g.abaixoDoMinimo ? ". Abaixo do mínimo da masseira (só informação)." : ""),
        ),
        ...previa.ciclos.map((e) => e.equipamento + ": " + fr.textoCiclos(e.ciclos)),
      ]
    : [];
  return (
    <div className="campo" role="group" aria-label="Motor de ciclo" aria-live="polite">
      <span className="rotulo">Motor de ciclo</span>
      {linhas.length ? (
        <ul className="lista-simples">
          {linhas.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <p className="texto-suave">
          {itens.length
            ? "Sem peso por unidade nas fichas técnicas nem ciclo na Ficha do Produto: nada a mostrar."
            : "Digite as quantidades para ver a massa, as batidas e os ciclos."}
        </p>
      )}
    </div>
  );
}

function VerPedido(props: {
  pedido: Pedido;
  nomePessoa: (id: string | null | undefined) => string;
  podeLancar: boolean;
  ocupado: boolean;
  aoCancelar: () => void;
}) {
  const x = props.pedido;
  const [sit] = SITUACOES[x.status] ?? [x.status];
  return (
    <Secao
      titulo={`Pedido nº ${x.numero}`}
      sub={`Entrega ${dataLonga(x.dataEntrega)} · janela ${x.janelaDe}–${x.janelaAte}`}
    >
      <dl className="revisao" aria-label="Resumo do pedido">
        {(
          [
            ["Situação", sit],
            ["Origem", x.origemTexto],
            ["Pedido por", props.nomePessoa(x.responsavelId)],
            x.unidadeNome ? ["Unidade", x.unidadeNome] : null,
            x.prontoPorVoltaDe ? ["Pronto por volta de", x.prontoPorVoltaDe] : null,
            x.observacao ? ["Observação", x.observacao] : null,
          ].filter(Boolean) as [string, string][]
        ).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="tabela-rolagem">
        <table className="tabela" aria-label="Itens do pedido">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" className="numero">
                Pedido
              </th>
              <th scope="col" className="numero">
                Do estoque
              </th>
              <th scope="col" className="numero">
                Produzir
              </th>
              <th scope="col">Cozinha</th>
              <th scope="col">Ordem</th>
              <th scope="col" className="numero">
                Real
              </th>
              <th scope="col" className="numero">
                Sobra
              </th>
              <th scope="col" className="numero">
                Descarte
              </th>
            </tr>
          </thead>
          <tbody>
            {x.itens.map((i) => (
              <tr key={i.produtoId}>
                <td>{i.nome}</td>
                <td className="numero">
                  {numero(i.quantidade)} {i.unidade}
                </td>
                <td className="numero">{i.doEstoque ? numero(i.doEstoque) : "—"}</td>
                <td className="numero">{numero(i.produzir ?? i.quantidade)}</td>
                <td>{i.cozinha || "—"}</td>
                <td>
                  {i.ordem ? (
                    <span className={classeDoTom(i.ordem.tom)}>{`Nº ${i.ordem.numero} · ${i.ordem.situacao}`}</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="numero">{numero(i.real)}</td>
                <td className="numero">{numero(i.sobra)}</td>
                <td className="numero">{numero(i.descarte)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {x.motorTexto ? <p className="texto-suave">{x.motorTexto}</p> : null}
      {x.status === "enviado" ? (
        <div className="botoes">
          <a className="botao" href={MAPA}>
            Abrir no mapa de produção
          </a>
          {props.podeLancar ? (
            <button type="button" className="botao botao-perigo" disabled={props.ocupado} onClick={props.aoCancelar}>
              Cancelar pedido
            </button>
          ) : null}
        </div>
      ) : null}
    </Secao>
  );
}
