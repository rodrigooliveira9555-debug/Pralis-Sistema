import { AgendaPedidos as AP, AgendaProducaoRegras as A, ContagemEstoque as CE } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { EscolhaNaArvore, nosDaArvoreDeLocais, type NoArvore } from "../componentes/Arvore";
import { Campo, EscolhaUnica, Interruptor } from "../componentes/Campos";
import { CamposRepeticao } from "../componentes/Repeticao";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Agenda de Pedidos (Saídas · Mercadorias › Lançamentos; migração para React, entrega 14, 21/12/2026). Escolha os produtos, a
// repetição e o responsável; na data e na hora, o servidor cria o pedido sem quantidade em MER - Pedido de Compra e a tarefa na Agenda
// do responsável. Mudar ou excluir só uma data, ou gerar o pedido de uma data agora. Os dados continuam no documento do Compras; quem
// grava é o servidor. Era dist/compras/telas-pedido.js (Agendamento de pedidos), com os mesmos campos e textos.
type Pessoa = { id: string; nome: string };
type Grupo = { id: string; nome: string; subgrupos: { id: string; nome: string }[] };
type Dados = AP.AgendaPedidosResposta & { pessoas: Pessoa[]; grupos: Grupo[]; locais: NoArvore[] };
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Rascunho = {
  id: string | null;
  grupo: string;
  inicio: string;
  hora: string;
  regra: A.RegraRepeticao;
  termino: A.Termino;
  aPartirDe: string;
  responsavelId: string;
  prazo: string;
  recebimentoInicio: string;
  recebimentoFim: string;
  margemPct: number;
  marcados: string[];
  busca: string;
  area: string;
  setor: string;
  localVenda: string;
  soMarcados: boolean;
};
type Modo =
  | null
  | { tipo: "agenda"; r: Rascunho }
  | { tipo: "data"; a: AP.AgendaPedidoNaTela; o: A.Ocorrencia; data: string; hora: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dataCurta = CE.dataLonga;
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
const MOSTRAR_ATE = 300;
const NOMES_BOLINHA: Record<CE.Ranking, string> = {
  vende: "Mais vende",
  compra: "Mais compramos",
  lucro: "Mais lucro",
};

async function carregar(): Promise<Dados> {
  const [r, { pessoas }, { documentos }] = await Promise.all([
    chamarApi<AP.AgendaPedidosResposta>("/compras/agendas-pedidos"),
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas").catch(() => ({ pessoas: [] as Pessoa[] })),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(
      "/documentos?chaves=cicluz-financial-hierarchy-v1,cicluz-location-tree-v1",
    ).catch(() => ({ documentos: [] as { chave: string; valor: string }[] })),
  ]);
  const ler = (k: string): unknown => {
    try {
      return JSON.parse(documentos.find((x) => x.chave === k)?.valor ?? "null") as unknown;
    } catch {
      return null;
    }
  };
  const hierarquia = ler("cicluz-financial-hierarchy-v1") as { mercadorias?: unknown } | null;
  const grupos = lista(hierarquia?.mercadorias)
    .filter((g) => g["id"] != null && g["active"] !== false)
    .map((g) => ({
      id: String(g["id"]),
      nome: String(g["name"] ?? ""),
      subgrupos: lista(g["children"])
        .filter((s) => s["id"] != null && s["active"] !== false)
        .map((s) => ({ id: String(s["id"]), nome: String(s["name"] ?? "") })),
    }));
  return { ...r, pessoas, grupos, locais: nosDaArvoreDeLocais(ler("cicluz-location-tree-v1")) };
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

export function AgendaPedidos() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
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
  const produto = useMemo(() => new Map((d?.produtos ?? []).map((p) => [p.id, p])), [d]);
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

  async function executar(acao: () => Promise<unknown>, ok: string | ((r: unknown) => string)) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await acao();
      await recarregar();
      setModo(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: typeof ok === "string" ? ok : ok(r) });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && (e.status === 404 || e.status === 409)) {
        setModo(null);
        await recarregar();
      }
    } finally {
      setOcupado(false);
    }
  }

  function novaAgenda(a?: AP.AgendaPedidoNaTela) {
    setAviso(null);
    setConfirmando(null);
    const hoje = hojeIso();
    setModo({
      tipo: "agenda",
      r: {
        id: a?.id ?? null,
        grupo: a?.grupoId ? a.grupoId + (a.subgrupoId ? "|" + a.subgrupoId : "") : "",
        inicio: a?.inicio ?? A.somarDias(hoje, 1),
        hora: a?.hora ?? "08:00",
        regra: a?.regra ?? { tipo: "nunca" },
        termino: a?.termino ?? { tipo: "nunca" },
        aPartirDe: a ? (hoje > a.inicio ? hoje : a.inicio) : "",
        responsavelId: a?.responsavelId ?? "",
        prazo: String(a?.prazoHoras ?? 24),
        recebimentoInicio: a?.recebimentoInicio ?? "",
        recebimentoFim: a?.recebimentoFim ?? "",
        margemPct: a?.margemPct ?? 10,
        marcados: a?.produtoIds ?? [],
        busca: "",
        area: "",
        setor: "",
        localVenda: "",
        soMarcados: false,
      },
    });
  }

  function salvarAgenda(r: Rascunho) {
    const [grupoId = "", subgrupoId = ""] = r.grupo.split("|");
    const corpo: AP.AgendaPedidoEdicao = {
      grupoId,
      subgrupoId,
      produtoIds: r.marcados,
      inicio: r.inicio,
      hora: r.hora,
      regra: r.regra,
      termino: r.termino,
      responsavelId: r.responsavelId,
      prazoHoras: Number(r.prazo.replace(/\D/g, "")) || 0,
      recebimentoInicio: r.recebimentoInicio,
      recebimentoFim: r.recebimentoFim,
      margemPct: r.margemPct,
      ...(r.id && r.aPartirDe ? { aPartirDe: r.aPartirDe } : {}),
    };
    // As mesmas recusas do servidor, antes de mandar (o servidor confere de novo).
    const v = AP.validarAgenda(corpo, (id) => {
      const p = produto.get(id);
      return p ? { descricao: p.descricao, ativo: p.pode, liberadoCompra: p.pode } : undefined;
    });
    if (v) return setAviso({ tipo: "erro", texto: v.erro });
    if (!r.id && r.inicio < hojeIso())
      return setAviso({ tipo: "erro", texto: "A data do primeiro pedido não pode estar no passado." });
    void executar(
      () =>
        r.id
          ? chamarApi(`/compras/agendas-pedidos/${encodeURIComponent(r.id)}`, { metodo: "PUT", corpo })
          : chamarApi("/compras/agendas-pedidos", { metodo: "POST", corpo }),
      "Agendamento salvo.",
    );
  }

  function salvarData(m: Extract<Modo, { tipo: "data" }>) {
    if (!m.data || !m.hora) return setAviso({ tipo: "erro", texto: "Informe a nova data e a nova hora." });
    void executar(
      () =>
        chamarApi(`/compras/agendas-pedidos/${encodeURIComponent(m.a.id)}/mover-data`, {
          metodo: "POST",
          corpo: { previsto: m.o.previsto, data: m.data, hora: m.hora },
        }),
      "Data alterada.",
    );
  }
  function excluirData(m: Extract<Modo, { tipo: "data" }>) {
    void executar(
      () =>
        chamarApi(`/compras/agendas-pedidos/${encodeURIComponent(m.a.id)}/cancelar-data`, {
          metodo: "POST",
          corpo: { previsto: m.o.previsto },
        }),
      "Data excluída.",
    );
  }
  function gerarAgora(m: Extract<Modo, { tipo: "data" }>) {
    void executar(
      () =>
        chamarApi<{ criados: number }>(`/compras/agendas-pedidos/${encodeURIComponent(m.a.id)}/gerar`, {
          metodo: "POST",
          corpo: { previsto: m.o.previsto },
        }),
      (r) => ((r as { criados: number }).criados ? "Pedido gerado: veja em MER - Pedido de Compra." : "Nada gerado."),
    );
  }

  const acoes = !modo ? (
    d?.podeEditar ? (
      <button type="button" className="botao botao-cheio" onClick={() => novaAgenda()}>
        Novo agendamento
      </button>
    ) : null
  ) : (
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
      {modo.tipo === "agenda" ? (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => salvarAgenda(modo.r)}>
          {ocupado ? "Salvando…" : "Salvar"}
        </button>
      ) : (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => salvarData(modo)}>
          {ocupado ? "Salvando…" : "Salvar só esta"}
        </button>
      )}
    </>
  );

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Agenda de Pedidos"
      subtitulo="Pedidos de compra que se repetem"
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
      ) : modo?.tipo === "agenda" ? (
        <FormAgenda d={carga.d} r={modo.r} mudar={(x) => setModo({ ...modo, r: { ...modo.r, ...x } })} />
      ) : modo?.tipo === "data" ? (
        <Secao
          titulo={`Pedido de ${dataCurta(modo.o.data)} às ${modo.o.hora}`}
          sub={nomeGrupo(modo.a.grupoId, modo.a.subgrupoId)}
        >
          <p className="texto-suave">Mude só esta data ou exclua só esta data. As demais continuam iguais.</p>
          <Campo rotulo="Nova data">
            {(a) => (
              <input
                {...a}
                type="date"
                value={modo.data}
                onChange={(e) => setModo({ ...modo, data: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Nova hora">
            {(a) => (
              <input
                {...a}
                type="time"
                value={modo.hora}
                onChange={(e) => setModo({ ...modo, hora: e.target.value })}
              />
            )}
          </Campo>
          <div className="item-acoes">
            <button type="button" className="botao botao-perigo" disabled={ocupado} onClick={() => excluirData(modo)}>
              Excluir só esta data
            </button>
            <button type="button" className="botao" disabled={ocupado} onClick={() => gerarAgora(modo)}>
              Gerar o pedido agora (simulação)
            </button>
          </div>
          <p className="texto-suave">
            A simulação cria o pedido agora, como se a data tivesse chegado: ele aparece em MER - Pedido de Compra e
            vira tarefa na Agenda do responsável.
          </p>
        </Secao>
      ) : (
        <Secao
          titulo="Agendamentos"
          sub="Escolha os produtos, a repetição e o responsável. Na data, ele faz o pedido em MER - Pedido de Compra."
        >
          {!carga.d.agendas.length ? (
            <p className="texto-suave">
              Nenhum agendamento.{carga.d.podeEditar ? ' Crie o primeiro com "Novo agendamento".' : ""}
            </p>
          ) : (
            <ul className="lista" aria-label="Agendamentos de pedido">
              {carga.d.agendas.map((a) => {
                const titulo = nomeGrupo(a.grupoId, a.subgrupoId);
                return (
                  <li key={a.id} className="item item-coluna">
                    <div className="item-principal">
                      <strong>{titulo}</strong>
                      <small>
                        {a.resumo} às {a.hora} · {nomePessoa(a.responsavelId)} · {a.produtoIds.length} produto(s)
                      </small>
                    </div>
                    <div className="agenda-datas" role="group" aria-label={`Próximas datas de ${titulo}`}>
                      <span className="rotulo">Próximas datas</span>
                      {a.proximas.length ? (
                        <ul className="lista-simples">
                          {a.proximas.map((o) => (
                            <li key={o.previsto} className="agenda-data">
                              {carga.d.podeEditar ? (
                                <button
                                  type="button"
                                  className="botao"
                                  aria-label={`A data ${dataCurta(o.data)} ${o.hora} de ${titulo}`}
                                  onClick={() => {
                                    setAviso(null);
                                    setConfirmando(null);
                                    setModo({ tipo: "data", a, o, data: o.data, hora: o.hora });
                                  }}
                                >
                                  {dataCurta(o.data)} {o.hora}
                                  {o.movida ? " (movida)" : ""}
                                </button>
                              ) : (
                                <span>
                                  {dataCurta(o.data)} {o.hora}
                                  {o.movida ? " (movida)" : ""}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="texto-suave">Sem próximas datas.</p>
                      )}
                    </div>
                    {carga.d.podeEditar ? (
                      <div className="item-acoes">
                        {confirmando === "encerrar:" + a.id ? (
                          <>
                            <button type="button" className="botao" onClick={() => setConfirmando(null)}>
                              Manter
                            </button>
                            <button
                              type="button"
                              className="botao botao-perigo"
                              disabled={ocupado}
                              onClick={() =>
                                void executar(
                                  () =>
                                    chamarApi(`/compras/agendas-pedidos/${encodeURIComponent(a.id)}/encerrar`, {
                                      metodo: "POST",
                                    }),
                                  "Agendamento encerrado.",
                                )
                              }
                            >
                              Excluir
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="botao"
                              aria-label={`Editar o agendamento ${titulo}`}
                              onClick={() => novaAgenda(a)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="botao botao-perigo"
                              aria-label={`Excluir todas as futuras de ${titulo}`}
                              onClick={() => setConfirmando("encerrar:" + a.id)}
                            >
                              Excluir todas as futuras
                            </button>
                          </>
                        )}
                      </div>
                    ) : null}
                    {confirmando === "encerrar:" + a.id ? (
                      <p className="texto-suave">
                        As próximas datas deste agendamento deixam de existir. Pedidos já gerados continuam.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function FormAgenda(props: { d: Dados; r: Rascunho; mudar: (x: Partial<Rascunho>) => void }) {
  const { d, r, mudar } = props;
  // Grupo e subgrupo num campo só, escolhidos na árvore (23/11/2026, Zé). Grava grupoId e subgrupoId como antes.
  const nosGrupo = useMemo<NoArvore[]>(
    () =>
      d.grupos.flatMap((g) => [
        { id: g.id, rotulo: g.nome, caminho: [g.nome], nivel: 1 },
        ...g.subgrupos.map((s) => ({ id: g.id + "|" + s.id, rotulo: s.nome, caminho: [g.nome, s.nome], nivel: 2 })),
      ]),
    [d.grupos],
  );
  // Área e setor na árvore Área › Setor › Subsetor; o filtro compara o NOME (o produto guarda o nome do local).
  const noDoNome = (nome: string) => d.locais.find((n) => CE.mesmoLocal(n.rotulo, nome))?.id ?? "";
  const nomeDoNo = (id: string) => d.locais.find((n) => n.id === id)?.rotulo ?? "";
  const [grupoId = "", subgrupoId = ""] = r.grupo.split("|");
  const marcados = new Set(r.marcados);
  const listados = AP.produtosListados(
    d.produtos.map((p) => ({
      ...p,
      ativo: p.pode,
      liberadoCompra: p.pode,
      custoUnitario: 0,
      vendas3m: 0,
      compras3m: 0,
      lucro3m: 0,
    })),
    { grupoId, subgrupoId, area: r.area, setor: r.setor, localVenda: r.localVenda, busca: r.busca },
  ).filter((p) => !r.soMarcados || marcados.has(p.id));
  const mostrados = listados.slice(0, MOSTRAR_ATE);
  const prazoNaLista = AP.PRAZOS_RESPOSTA.some(([h]) => String(h) === r.prazo);
  return (
    <>
      <Secao titulo={r.id ? "Editar agendamento" : "Novo agendamento"} sub="Pedido">
        <Campo rotulo="Grupo *" dica="Toque para escolher o grupo ou um subgrupo dele.">
          {() => (
            <EscolhaNaArvore
              rotulo="Grupo"
              titulo="Grupo do agendamento"
              nos={nosGrupo}
              valor={r.grupo}
              vazio="Selecione o grupo ou subgrupo"
              semNos="Nenhum grupo de mercadorias cadastrado em Saídas › Cadastros Geral › MER - Grupos de Mercadorias."
              aoEscolher={(v) => mudar({ grupo: v })}
            />
          )}
        </Campo>
        <p className="texto-suave" role="status">
          {r.marcados.length} produto(s) marcado(s) na lista abaixo
        </p>
      </Secao>
      <Secao titulo="Quando">
        <Campo rotulo="Primeiro pedido em *">
          {(a) => (
            <input
              {...a}
              type="date"
              min={r.id ? undefined : hojeIso()}
              value={r.inicio}
              onChange={(e) => mudar({ inicio: e.target.value })}
            />
          )}
        </Campo>
        <Campo rotulo="Hora *">
          {(a) => <input {...a} type="time" value={r.hora} onChange={(e) => mudar({ hora: e.target.value })} />}
        </Campo>
        <CamposRepeticao inicio={r.inicio} regra={r.regra} termino={r.termino} mudar={mudar} />
        {r.id ? (
          <Campo
            rotulo="Mudanças valem a partir de"
            dica="As datas de antes ficam como estão; a série nova começa nesta data."
          >
            {(a) => (
              <input {...a} type="date" value={r.aPartirDe} onChange={(e) => mudar({ aPartirDe: e.target.value })} />
            )}
          </Campo>
        ) : null}
      </Secao>
      <Secao titulo="Responsável">
        <Campo
          rotulo="Responsável por executar *"
          dica="Pessoas com Acesso. Na hora agendada, o pedido vira tarefa na Agenda dela."
        >
          {(a) => (
            <Select
              id={a.id}
              valor={r.responsavelId}
              vazio="Selecione"
              opcoes={d.pessoas.map((p) => [p.id, p.nome] as const)}
              aoMudar={(v) => mudar({ responsavelId: v })}
            />
          )}
        </Campo>
      </Secao>
      <Secao titulo="Para o fornecedor">
        <EscolhaUnica
          rotulo="Tempo de resposta da cotação"
          opcoes={AP.PRAZOS_RESPOSTA.map(([h, t]) => ({ valor: String(h), titulo: t }))}
          valor={prazoNaLista ? r.prazo : null}
          aoEscolher={(v) => mudar({ prazo: v })}
        />
        <Campo rotulo="Outro prazo (horas)" dica="De 1 a 720 horas.">
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              maxLength={3}
              value={r.prazo}
              onChange={(e) => mudar({ prazo: e.target.value.replace(/\D/g, "") })}
            />
          )}
        </Campo>
        <Campo rotulo="Recebemos das">
          {(a) => (
            <input
              {...a}
              type="time"
              value={r.recebimentoInicio}
              onChange={(e) => mudar({ recebimentoInicio: e.target.value })}
            />
          )}
        </Campo>
        <Campo rotulo="Até">
          {(a) => (
            <input
              {...a}
              type="time"
              value={r.recebimentoFim}
              onChange={(e) => mudar({ recebimentoFim: e.target.value })}
            />
          )}
        </Campo>
        <EscolhaUnica
          rotulo="Variação aceita na quantidade"
          opcoes={AP.MARGENS.map((m) => ({ valor: String(m), titulo: m + "%" }))}
          valor={String(r.margemPct)}
          aoEscolher={(v) => mudar({ margemPct: Number(v) })}
        />
      </Secao>
      <Secao
        titulo="Produtos do agendamento"
        sub="O agendamento não tem quantidade: ela é informada pelo responsável no dia do pedido."
      >
        <div className="campo">
          <input
            type="search"
            aria-label="Buscar produto pelo nome ou pelo código"
            placeholder="Buscar produto"
            value={r.busca}
            onChange={(e) => mudar({ busca: e.target.value })}
          />
        </div>
        <Campo rotulo="Área / setor da loja">
          {() => (
            <EscolhaNaArvore
              rotulo="Área / setor da loja"
              titulo="Filtrar pela área ou setor da loja"
              nos={d.locais}
              valor={noDoNome(r.area)}
              textoDoValor={r.area || undefined}
              vazio="Todas"
              semNos="Nenhum local cadastrado na árvore de áreas e setores."
              limpar
              aoEscolher={(v) => mudar({ area: nomeDoNo(v) })}
            />
          )}
        </Campo>
        <Campo rotulo="Setor de estoque">
          {() => (
            <EscolhaNaArvore
              rotulo="Setor de estoque"
              titulo="Filtrar pelo setor de estoque"
              nos={d.locais}
              valor={noDoNome(r.setor)}
              textoDoValor={r.setor || undefined}
              vazio="Todos"
              semNos="Nenhum local cadastrado na árvore de áreas e setores."
              limpar
              aoEscolher={(v) => mudar({ setor: nomeDoNo(v) })}
            />
          )}
        </Campo>
        <Campo rotulo="Local de venda">
          {(a) => (
            <Select
              id={a.id}
              valor={r.localVenda}
              vazio="Todos"
              opcoes={d.locaisDeVenda}
              aoMudar={(v) => mudar({ localVenda: v })}
            />
          )}
        </Campo>
        <Interruptor rotulo="Só os marcados" ligado={r.soMarcados} aoMudar={(v) => mudar({ soMarcados: v })} />
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            disabled={!grupoId || !listados.length}
            onClick={() => mudar({ marcados: [...new Set([...r.marcados, ...listados.map((p) => p.id)])] })}
          >
            Marcar os listados
          </button>
        </div>
        <p className="texto-suave">
          <Bolinhas marcas={["vende"]} /> Mais vende · <Bolinhas marcas={["compra"]} /> Mais compramos ·{" "}
          <Bolinhas marcas={["lucro"]} /> Mais lucro (os 20% do topo nos últimos 3 meses)
        </p>
        {!grupoId ? (
          <p className="texto-suave">Escolha o grupo para ver os produtos.</p>
        ) : !mostrados.length ? (
          <p className="texto-suave">Nenhum produto liberado para compra neste recorte.</p>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela" aria-label="Produtos do agendamento">
              <thead>
                <tr>
                  <th scope="col" aria-label="Marcar" />
                  <th scope="col">Produto</th>
                  <th scope="col" className="numero">
                    Saldo
                  </th>
                  <th scope="col" className="numero">
                    Mín · Máx
                  </th>
                </tr>
              </thead>
              <tbody>
                {mostrados.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={"Marcar " + p.descricao}
                        checked={marcados.has(p.id)}
                        onChange={(e) =>
                          mudar({
                            marcados: e.target.checked ? [...r.marcados, p.id] : r.marcados.filter((x) => x !== p.id),
                          })
                        }
                      />
                    </td>
                    <td>
                      <strong>{p.descricao}</strong> <Bolinhas marcas={p.bolinhas} />
                    </td>
                    <td className="numero">
                      {numero(p.saldo)} {p.unidade}
                    </td>
                    <td className="numero">
                      {p.estoqueMin ?? "—"} · {p.estoqueMax ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {listados.length > MOSTRAR_ATE ? (
          <p className="texto-suave">
            Mostrando {MOSTRAR_ATE} de {listados.length}. Use os filtros para achar os demais.
          </p>
        ) : null}
      </Secao>
    </>
  );
}
