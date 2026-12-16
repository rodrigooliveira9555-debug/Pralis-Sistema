import { AgendaProducaoRegras as A, ProducaoDominio as D, type RegraDoResumo } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica, EscolhaVarias } from "../componentes/Campos";
import { unidadesDoCompras, type Unidade } from "../componentes/unidades";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Agenda de Produção (P-97, entrega 6, parte 3; migração para React, entrega 7 do plano; 16/12/2026; /novo/agenda-producao). A loja agenda os pedidos à
// produção: quais produtos (com quantidade pré-programada, opcional), quando pede (repetição do calendário), para quando (janela e dia
// da entrega), quem pede e a unidade. Quando a data e a hora chegam, o servidor cria o pedido "para fazer" em MER - Pedidos de Produção
// e a tarefa na Agenda de quem pede. Era dist/producao/telas-pedidos.js (abrirAgendamento), com os mesmos campos.
type Agenda = {
  id: string;
  versao: number;
  produtoIds: string[];
  quantidades?: Record<string, number | null> | null;
  inicio: string;
  hora: string;
  regra: A.RegraRepeticao;
  termino?: A.Termino | null;
  janelaDe: string;
  janelaAte: string;
  entrega: "seguinte" | "mesmo";
  responsavelId?: string | null;
  unidadeId?: string | null;
  proximas: A.Ocorrencia[];
  resumo: string;
};
type Dados = {
  agendas: Agenda[];
  regras: RegraDoResumo[];
  podeAgendar: boolean;
  pessoas: { id: string; nome: string }[];
  unidades: Unidade[];
};
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Rascunho = {
  id: string | null;
  versao: number;
  aPartirDe: string;
  produtoIds: string[];
  quantidades: Record<string, string>;
  inicio: string;
  hora: string;
  regra: A.RegraRepeticao;
  termino: A.Termino;
  janelaDe: string;
  janelaAte: string;
  entrega: "seguinte" | "mesmo";
  responsavelId: string;
  unidadeId: string;
};

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dataCurta = (iso: string) => {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${String(a).slice(2)}`;
};
const diaDaSemana = (iso: string) => A.DIAS_SEMANA[new Date(iso + "T12:00:00").getDay()] ?? "";
const numeroTexto = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const lerQtd = (t: string) => {
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return t.trim() && Number.isFinite(n) ? n : null;
};

/** "De 30 em 30 un · máximo 600": como a loja pede o produto (Como se pede, P-76: no "pede ao estoque", o da loja). */
function textoDaRegra(r: RegraDoResumo): string {
  const loja = D.regraDaLoja(r) ?? r;
  const un = String(loja.unidade ?? "UN").toLowerCase();
  const partes = [
    loja.multiplo && loja.minimo
      ? `De ${numeroTexto(loja.minimo)} em ${numeroTexto(loja.minimo)} ${un}`
      : loja.minimo
        ? `Mínimo ${numeroTexto(loja.minimo)} ${un}`
        : "Quantidade livre",
  ];
  if (loja.maximo != null) partes.push(`máximo ${numeroTexto(loja.maximo)}`);
  return partes.join(" · ");
}

async function carregar(): Promise<Dados> {
  const [a, { pessoas }, { documentos }] = await Promise.all([
    chamarApi<{ agendas: Agenda[]; regras: RegraDoResumo[]; podeAgendar: boolean }>("/producao/agendas"),
    chamarApi<{ pessoas: { id: string; nome: string }[] }>("/agenda/pessoas").catch(() => ({ pessoas: [] })),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>("/documentos?chaves=cicluz-compras-v1"),
  ]);
  let compras: unknown = null;
  try {
    compras = JSON.parse(documentos[0]?.valor ?? "null") as unknown;
  } catch {
    compras = null;
  }
  return { ...a, pessoas, unidades: unidadesDoCompras(compras) };
}

export function AgendaProducao() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [r, setR] = useState<Rascunho | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);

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
  const regraDe = useMemo(() => new Map((d?.regras ?? []).map((x) => [x.produtoId, x])), [d]);
  const nomeProduto = (id: string) => regraDe.get(id)?.nome ?? "Produto sem o Como se pede";
  const nomePessoa = (id: string | null | undefined) =>
    id ? (d?.pessoas.find((p) => p.id === id)?.nome ?? "Pessoa não encontrada") : "";
  const nomeUnidade = (id: string | null | undefined) =>
    id ? (d?.unidades.find((u) => u.id === id)?.nome ?? "Unidade não encontrada") : "";
  // Os produtos que a loja pode agendar: com o Como se pede e a Etapa 1, e que não são produto base (P-72 resposta 1).
  const pediveis = useMemo(
    () =>
      (d?.regras ?? [])
        .filter((x) => !A.motivoSemAgenda(x.nome, x))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [d],
  );

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      await recarregar();
      setR(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && e.status === 409) {
        setR(null);
        await recarregar();
      }
    } finally {
      setOcupado(false);
    }
  }

  function novo() {
    if (!d) return;
    setAviso(null);
    setR({
      id: null,
      versao: 0,
      aPartirDe: hojeIso(),
      produtoIds: [],
      quantidades: {},
      inicio: A.somarDias(hojeIso(), 1),
      hora: "18:00",
      regra: { tipo: "diaria" },
      termino: { tipo: "nunca" },
      janelaDe: "06:00",
      janelaAte: "08:00",
      entrega: "seguinte",
      responsavelId: "",
      unidadeId: d.unidades.length === 1 ? (d.unidades[0]?.id ?? "") : "",
    });
  }
  function editar(a: Agenda) {
    setAviso(null);
    setConfirmando(null);
    setR({
      id: a.id,
      versao: a.versao,
      aPartirDe: hojeIso() > a.inicio ? hojeIso() : a.inicio,
      produtoIds: a.produtoIds,
      quantidades: Object.fromEntries(
        Object.entries(a.quantidades ?? {})
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, numeroTexto(Number(v))]),
      ),
      inicio: a.inicio,
      hora: a.hora,
      regra: a.regra,
      termino: (a.termino as A.Termino | null) ?? { tipo: "nunca" },
      janelaDe: a.janelaDe,
      janelaAte: a.janelaAte,
      entrega: a.entrega,
      responsavelId: a.responsavelId ?? "",
      unidadeId: a.unidadeId ?? "",
    });
  }

  function salvar() {
    if (!r || !d) return;
    const quantidades: Record<string, number> = {};
    for (const id of r.produtoIds) {
      const t = r.quantidades[id] ?? "";
      if (!t.trim()) continue;
      const q = lerQtd(t);
      if (q == null || !(q > 0)) {
        setAviso({
          tipo: "erro",
          texto: `${nomeProduto(id)}: a quantidade deve ser um número maior que zero (ou vazia).`,
        });
        return;
      }
      quantidades[id] = q;
    }
    const entrada: A.AgendaEntrada = {
      produtoIds: r.produtoIds,
      quantidades,
      inicio: r.inicio,
      hora: r.hora,
      regra: r.regra,
      termino: r.termino,
      janelaDe: r.janelaDe,
      janelaAte: r.janelaAte,
      entrega: r.entrega,
      responsavelId: r.responsavelId,
      unidadeId: r.unidadeId,
    };
    if (d.unidades.length > 1 && !r.unidadeId) {
      setAviso({ tipo: "erro", texto: "Escolha a unidade que pede." });
      return;
    }
    const msg = A.validarAgenda(entrada, {
      nome: nomeProduto,
      regra: (id) => regraDe.get(id),
      hoje: hojeIso(),
      nova: !r.id,
    });
    if (msg) {
      setAviso({ tipo: "erro", texto: msg });
      return;
    }
    void executar(
      () =>
        r.id
          ? chamarApi(`/producao/agendas/${encodeURIComponent(r.id)}`, {
              metodo: "PUT",
              corpo: { ...entrada, versao: r.versao, aPartirDe: r.aPartirDe },
            })
          : chamarApi("/producao/agendas", { metodo: "POST", corpo: entrada }),
      "Agendamento salvo.",
    );
  }

  function encerrar(a: Agenda) {
    const chave = "encerrar:" + a.id;
    if (confirmando !== chave) {
      setConfirmando(chave);
      setAviso({
        tipo: "erro",
        texto:
          "Os próximos pedidos deste agendamento deixam de ser criados (os já feitos ficam). Toque de novo para confirmar.",
      });
      return;
    }
    void executar(
      () =>
        chamarApi(`/producao/agendas/${encodeURIComponent(a.id)}/encerrar`, {
          metodo: "POST",
          corpo: { versao: a.versao },
        }),
      "Agendamento encerrado.",
    );
  }
  function cancelarData(a: Agenda, o: A.Ocorrencia) {
    const chave = "data:" + a.id + o.previsto;
    if (confirmando !== chave) {
      setConfirmando(chave);
      setAviso({
        tipo: "erro",
        texto: `O pedido de ${dataCurta(o.data)} não será criado. Toque de novo para confirmar.`,
      });
      return;
    }
    void executar(
      () =>
        chamarApi(`/producao/agendas/${encodeURIComponent(a.id)}/cancelar-data`, {
          metodo: "POST",
          corpo: { previsto: o.previsto, versao: a.versao },
        }),
      `Data ${dataCurta(o.data)} excluída do agendamento.`,
    );
  }
  function gerarAgora(a: Agenda, o: A.Ocorrencia) {
    void executar(
      () =>
        chamarApi(`/producao/agendas/${encodeURIComponent(a.id)}/gerar`, {
          metodo: "POST",
          corpo: { previsto: o.previsto },
        }),
      `O pedido de ${dataCurta(o.data)} foi criado em MER - Pedidos de Produção (Para fazer).`,
    );
  }

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Agenda de Produção"
      subtitulo="Pedidos da loja à produção que se repetem"
      acoes={
        r ? (
          <>
            <button type="button" className="botao" onClick={() => setR(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : d?.podeAgendar && pediveis.length ? (
          <button type="button" className="botao botao-cheio" onClick={novo}>
            Novo agendamento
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
      ) : r ? (
        <Formulario r={r} mudar={(x) => setR({ ...r, ...x })} d={carga.d} pediveis={pediveis} />
      ) : (
        <Secao
          titulo="Agendamentos"
          sub="Na data e na hora marcadas, o pedido aparece em MER - Pedidos de Produção (Para fazer) e vira tarefa na Agenda de quem pede."
        >
          {!pediveis.length ? (
            <p className="texto-suave" role="note">
              Nenhum produto pode ser agendado ainda: falta o Como se pede (MER - Produtos › o produto › Como se pede)
              ou a Etapa 1 da Ficha do Produto. O produto base não é pedido: ele sai da ficha técnica dos produtos que o
              usam.
            </p>
          ) : null}
          {!carga.d.agendas.length ? (
            <p className="texto-suave">
              Nenhum agendamento ativo.{carga.d.podeAgendar && pediveis.length ? ' Use "Novo agendamento".' : ""}
            </p>
          ) : (
            <ul className="lista" aria-label="Agendamentos">
              {carga.d.agendas.map((a) => (
                <li key={a.id} className="item item-coluna">
                  <div className="item-principal">
                    <strong>
                      Janela {a.janelaDe}–{a.janelaAte} ·{" "}
                      {a.produtoIds.length === 1 ? "1 produto" : `${a.produtoIds.length} produtos`}
                    </strong>
                    <small>
                      {[
                        a.resumo + " às " + a.hora,
                        a.entrega === "seguinte" ? "entrega no dia seguinte" : "entrega no mesmo dia",
                        nomePessoa(a.responsavelId) ? "pede: " + nomePessoa(a.responsavelId) : "",
                        nomeUnidade(a.unidadeId),
                        a.termino?.tipo === "data" && a.termino.data
                          ? "até " + dataCurta(a.termino.data)
                          : a.termino?.tipo === "vezes"
                            ? (a.termino.vezes ?? 1) === 1
                              ? "1 vez"
                              : `${a.termino.vezes ?? 1} vezes`
                            : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    <small>
                      {a.produtoIds
                        .map((id) => {
                          const q = a.quantidades?.[id];
                          return nomeProduto(id) + (q != null ? ` (${numeroTexto(q)})` : "");
                        })
                        .join(", ")}
                    </small>
                  </div>
                  <div className="agenda-datas" role="group" aria-label={`Próximos pedidos da janela ${a.janelaDe}`}>
                    <span className="rotulo">Próximos pedidos</span>
                    {a.proximas.length ? (
                      <ul className="lista-simples">
                        {a.proximas.map((o) => (
                          <li key={o.previsto} className="agenda-data">
                            <span>
                              {diaDaSemana(o.data)} {dataCurta(o.data)} às {o.hora}
                            </span>
                            {carga.d.podeAgendar ? (
                              <span className="item-acoes">
                                <button
                                  type="button"
                                  className="botao"
                                  disabled={ocupado}
                                  onClick={() => gerarAgora(a, o)}
                                  aria-label={`Gerar agora o pedido de ${dataCurta(o.data)}`}
                                >
                                  Gerar agora
                                </button>
                                <button
                                  type="button"
                                  className="botao botao-perigo"
                                  disabled={ocupado}
                                  onClick={() => cancelarData(a, o)}
                                  aria-label={`Excluir só a data ${dataCurta(o.data)}`}
                                >
                                  Excluir esta data
                                </button>
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="texto-suave">Nenhuma data pela frente.</p>
                    )}
                  </div>
                  {carga.d.podeAgendar ? (
                    <div className="item-acoes">
                      <button
                        type="button"
                        className="botao"
                        onClick={() => editar(a)}
                        aria-label={`Editar o agendamento da janela ${a.janelaDe}`}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="botao botao-perigo"
                        disabled={ocupado}
                        onClick={() => encerrar(a)}
                        aria-label={`Excluir todas as datas futuras da janela ${a.janelaDe}`}
                      >
                        Excluir todas as futuras
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function Formulario(props: {
  r: Rascunho;
  mudar: (x: Partial<Rascunho>) => void;
  d: Dados;
  pediveis: RegraDoResumo[];
}) {
  const { r, mudar, d } = props;
  const p = r.regra.personalizada ?? {
    frequencia: "semanal" as const,
    intervalo: 1,
    diasSemana: [new Date(r.inicio + "T12:00:00").getDay()],
    diasMes: [],
    meses: [],
  };
  const mudarPersonalizada = (x: Partial<typeof p>) =>
    mudar({ regra: { tipo: "personalizada", personalizada: { ...p, ...x } } });
  const marcas =
    p.frequencia === "semanal"
      ? A.DIAS_SEMANA.map((t, i) => ({ valor: String(i), titulo: t }))
      : p.frequencia === "mensal"
        ? Array.from({ length: 31 }, (_, i) => ({ valor: String(i + 1), titulo: String(i + 1) }))
        : p.frequencia === "anual"
          ? A.MESES.map((t, i) => ({ valor: String(i), titulo: t }))
          : [];
  const marcados = (
    p.frequencia === "semanal"
      ? p.diasSemana
      : p.frequencia === "mensal"
        ? p.diasMes
        : p.frequencia === "anual"
          ? p.meses
          : []
  ).map(String);
  const chaveMarcas = p.frequencia === "semanal" ? "diasSemana" : p.frequencia === "mensal" ? "diasMes" : "meses";
  return (
    <>
      <Secao titulo={r.id ? "Editar agendamento" : "Novo agendamento"} sub="Quando a loja pede">
        {r.id ? (
          <Campo
            rotulo="Vale a partir de"
            dica="Os pedidos de antes desta data ficam como estão; a série nova começa nela."
          >
            {(a) => (
              <input
                {...a}
                type="date"
                min={hojeIso()}
                value={r.aPartirDe}
                onChange={(e) => mudar({ aPartirDe: e.target.value })}
              />
            )}
          </Campo>
        ) : (
          <Campo rotulo="Primeiro pedido">
            {(a) => (
              <input
                {...a}
                type="date"
                min={hojeIso()}
                value={r.inicio}
                onChange={(e) => mudar({ inicio: e.target.value })}
              />
            )}
          </Campo>
        )}
        <Campo rotulo="Hora do pedido">
          {(a) => <input {...a} type="time" value={r.hora} onChange={(e) => mudar({ hora: e.target.value })} />}
        </Campo>
        <Campo rotulo="Repetir" dica={r.regra.tipo === "personalizada" ? A.resumoRegra(r.regra, r.inicio) : undefined}>
          {(a) => (
            <Select
              id={a.id}
              valor={r.regra.tipo}
              opcoes={A.REPETICOES}
              aoMudar={(v) =>
                mudar({
                  regra:
                    v === "personalizada"
                      ? { tipo: "personalizada", personalizada: p }
                      : { tipo: v as A.RegraRepeticao["tipo"] },
                })
              }
            />
          )}
        </Campo>
        {r.regra.tipo === "personalizada" ? (
          <>
            <Campo rotulo="Frequência">
              {(a) => (
                <Select
                  id={a.id}
                  valor={p.frequencia}
                  opcoes={A.FREQUENCIAS}
                  aoMudar={(v) => mudarPersonalizada({ frequencia: v as typeof p.frequencia })}
                />
              )}
            </Campo>
            <Campo rotulo="A cada">
              {(a) => (
                <input
                  {...a}
                  inputMode="numeric"
                  value={String(p.intervalo)}
                  onChange={(e) =>
                    mudarPersonalizada({
                      intervalo: Math.min(99, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)),
                    })
                  }
                />
              )}
            </Campo>
            {marcas.length ? (
              <EscolhaVarias
                rotulo={
                  p.frequencia === "semanal" ? "Dias da semana" : p.frequencia === "mensal" ? "Dias do mês" : "Meses"
                }
                opcoes={marcas}
                marcados={marcados}
                aoMudar={(v) => mudarPersonalizada({ [chaveMarcas]: v.map(Number) })}
              />
            ) : null}
          </>
        ) : null}
        <Campo rotulo="Terminar repetição">
          {(a) => (
            <Select
              id={a.id}
              valor={r.termino.tipo}
              opcoes={A.TERMINOS}
              aoMudar={(v) =>
                mudar({
                  termino:
                    v === "data"
                      ? { tipo: "data", data: r.termino.data ?? r.inicio }
                      : v === "vezes"
                        ? { tipo: "vezes", vezes: r.termino.vezes ?? 4 }
                        : { tipo: "nunca" },
                })
              }
            />
          )}
        </Campo>
        {r.termino.tipo === "data" ? (
          <Campo rotulo="Termina em">
            {(a) => (
              <input
                {...a}
                type="date"
                min={r.inicio}
                value={r.termino.data ?? ""}
                onChange={(e) => mudar({ termino: { tipo: "data", data: e.target.value } })}
              />
            )}
          </Campo>
        ) : r.termino.tipo === "vezes" ? (
          <Campo rotulo="Quantidade de vezes">
            {(a) => (
              <input
                {...a}
                inputMode="numeric"
                value={String(r.termino.vezes ?? 1)}
                onChange={(e) =>
                  mudar({
                    termino: {
                      tipo: "vezes",
                      vezes: Math.min(999, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)),
                    },
                  })
                }
              />
            )}
          </Campo>
        ) : null}
      </Secao>
      <Secao titulo="Para quando" sub="A janela de demanda: quando os produtos precisam estar na loja.">
        <Campo rotulo="Janela de">
          {(a) => <input {...a} type="time" value={r.janelaDe} onChange={(e) => mudar({ janelaDe: e.target.value })} />}
        </Campo>
        <Campo rotulo="Janela até">
          {(a) => (
            <input {...a} type="time" value={r.janelaAte} onChange={(e) => mudar({ janelaAte: e.target.value })} />
          )}
        </Campo>
        <EscolhaUnica
          rotulo="Entrega"
          opcoes={A.ENTREGAS.map(([valor, titulo]) => ({ valor, titulo }))}
          valor={r.entrega}
          aoEscolher={(v) => mudar({ entrega: v })}
        />
      </Secao>
      <Secao titulo="Quem pede">
        <Campo rotulo="Quem faz o pedido" dica="Recebe a tarefa na Agenda na hora marcada.">
          {(a) => (
            <Select
              id={a.id}
              valor={r.responsavelId}
              vazio="Escolha"
              opcoes={d.pessoas.map((x) => [x.id, x.nome] as const)}
              aoMudar={(v) => mudar({ responsavelId: v })}
            />
          )}
        </Campo>
        {d.unidades.length ? (
          <Campo rotulo="Unidade que pede">
            {(a) => (
              <Select
                id={a.id}
                valor={r.unidadeId}
                vazio="Escolha"
                opcoes={d.unidades.map((u) => [u.id, u.nome] as const)}
                aoMudar={(v) => mudar({ unidadeId: v })}
              />
            )}
          </Campo>
        ) : null}
      </Secao>
      <Secao
        titulo="Produtos"
        sub="Marque os produtos do pedido. A quantidade é opcional: vazia, quem pede informa na hora."
      >
        <EscolhaVarias
          rotulo="Produtos do agendamento"
          opcoes={props.pediveis.map((x) => ({ valor: x.produtoId, titulo: x.nome, detalhe: textoDaRegra(x) }))}
          marcados={r.produtoIds}
          aoMudar={(v) => mudar({ produtoIds: v })}
          vazio="Nenhum produto com o Como se pede."
        />
        {r.produtoIds.map((id) => (
          <Campo
            key={id}
            rotulo={`Quantidade de ${props.pediveis.find((x) => x.produtoId === id)?.nome ?? "produto"}`}
            dica="Opcional."
          >
            {(a) => (
              <input
                {...a}
                inputMode="decimal"
                placeholder="—"
                value={r.quantidades[id] ?? ""}
                onChange={(e) => mudar({ quantidades: { ...r.quantidades, [id]: e.target.value } })}
              />
            )}
          </Campo>
        ))}
      </Secao>
    </>
  );
}
