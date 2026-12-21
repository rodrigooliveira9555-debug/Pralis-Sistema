import { AgendaProducaoRegras as A, ContagemEstoque as CE } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { EscolhaNaArvore, nosDaArvoreDeLocais, type NoArvore } from "../componentes/Arvore";
import { Campo, EscolhaUnica, EscolhaVarias, escreverNumero, lerNumero } from "../componentes/Campos";
import { CamposRepeticao } from "../componentes/Repeticao";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Contagem de Estoque (Saídas · Mercadorias › Estoques; migração para React, entrega 13, 21/12/2026). Agendar a conferência (o que
// contar, quem conta, quando), contar às cegas, recontar o que não bateu (com motivo) e outra pessoa aprova, que é quando o estoque é
// ajustado (ou recusa, e nada muda). Os dados continuam no documento do Compras; quem grava é o servidor, que não manda o saldo do
// sistema enquanto se conta. Era dist/compras/telas-conferencia.js, com os mesmos campos e textos.
type Pessoa = { id: string; nome: string };
type Grupo = { id: string; nome: string; subgrupos: { id: string; nome: string }[] };
type Dados = CE.ConferenciasResposta & { pessoas: Pessoa[]; grupos: Grupo[]; locais: NoArvore[] };
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Aba = keyof typeof CE.ABAS_CONFERENCIA;
type RascunhoAgenda = {
  id: string | null;
  grupo: string;
  area: string;
  setor: string;
  localVenda: string;
  ranking: CE.Ranking[];
  responsavelId: string;
  inicio: string;
  hora: string;
  regra: A.RegraRepeticao;
  termino: A.Termino;
  orientacao: string;
};
type Modo =
  | null
  | { tipo: "agenda"; r: RascunhoAgenda }
  | { tipo: "contar"; c: CE.ConferenciaNaTela; valores: Record<string, string>; motivos: Record<string, string> }
  | { tipo: "revisar"; c: CE.ConferenciaNaTela; aprovadorId: string; recusando: boolean; motivo: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dataLonga = CE.dataLonga;
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const reais = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

async function carregar(): Promise<Dados> {
  const [r, { pessoas }, { documentos }] = await Promise.all([
    chamarApi<CE.ConferenciasResposta>("/compras/conferencias"),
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

const SITUACAO: Record<CE.SituacaoConferencia, string> = {
  agendada: "contados",
  recontagem: "Recontar",
  concluida: "Aguardando aprovação",
  aprovada: "Aprovada",
  recusada: "Recusada",
};
const situacaoDa = (c: CE.ConferenciaNaTela) =>
  c.status === "agendada"
    ? `${c.contados}/${c.total} contados`
    : c.status === "recontagem"
      ? `Recontar ${c.total}`
      : SITUACAO[c.status];

export function ContagemEstoque() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [aba, setAba] = useState<Aba>("fazer");
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      const d = await carregar();
      setCarga({ situacao: "pronta", d });
      return d;
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
      return null;
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const produto = useMemo(() => new Map((d?.produtos ?? []).map((p) => [p.id, p])), [d]);
  const nomeProduto = useCallback((id: string) => produto.get(id)?.descricao ?? "—", [produto]);
  const unidade = useCallback((id: string) => produto.get(id)?.unidade ?? "", [produto]);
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
  const recorte = useCallback(
    (f: Partial<CE.FiltroConferencia> | null) => CE.textoDoRecorte(f, nomeGrupo),
    [nomeGrupo],
  );

  /** Executa, recarrega e devolve a conferência (para continuar nela, como a recontagem). */
  async function executar(acao: () => Promise<unknown>, ok: string, depois?: (d: Dados) => void) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      const novo = await recarregar();
      setModo(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
      if (novo && depois) depois(novo);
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

  function novaAgenda(a?: CE.AgendaConferenciaNaTela) {
    setAviso(null);
    setConfirmando(null);
    const f = a?.filtro;
    setModo({
      tipo: "agenda",
      r: {
        id: a?.id ?? null,
        grupo: f?.grupoId ? f.grupoId + (f.subgrupoId ? "|" + f.subgrupoId : "") : "",
        area: f?.area ?? "",
        setor: f?.setor ?? "",
        localVenda: f?.localVenda ?? "",
        ranking: f?.ranking ?? [],
        responsavelId: a?.responsavelId ?? "",
        inicio: a?.inicio ?? A.somarDias(hojeIso(), 1),
        hora: a?.hora ?? "07:00",
        regra: a?.regra ?? { tipo: "nunca" },
        termino: (a?.termino as A.Termino | undefined) ?? { tipo: "nunca" },
        orientacao: a?.orientacao ?? "",
      },
    });
  }
  function abrir(c: CE.ConferenciaNaTela) {
    setAviso(null);
    setConfirmando(null);
    if (c.paraContar) {
      setModo({
        tipo: "contar",
        c,
        valores: Object.fromEntries(c.paraContar.map((i) => [i.produtoId, escreverNumero(i.valor)])),
        motivos: Object.fromEntries(c.paraContar.map((i) => [i.produtoId, i.motivo])),
      });
    } else setModo({ tipo: "revisar", c, aprovadorId: "", recusando: false, motivo: "" });
  }

  function salvarAgenda(r: RascunhoAgenda) {
    const [grupoId = "", subgrupoId = ""] = r.grupo.split("|");
    const corpo: CE.AgendaConferenciaEntrada = {
      filtro: { grupoId, subgrupoId, area: r.area, setor: r.setor, localVenda: r.localVenda, ranking: r.ranking },
      responsavelId: r.responsavelId,
      inicio: r.inicio,
      hora: r.hora,
      regra: r.regra,
      termino: r.termino,
      orientacao: r.orientacao.trim(),
    };
    if (!r.responsavelId) return setAviso({ tipo: "erro", texto: "Escolha quem conta." });
    if (!r.inicio || !r.hora)
      return setAviso({ tipo: "erro", texto: "Informe a data e a hora da primeira conferência." });
    void executar(
      () =>
        r.id
          ? chamarApi(`/compras/conferencias/agendas/${encodeURIComponent(r.id)}`, { metodo: "PUT", corpo })
          : chamarApi("/compras/conferencias/agendas", { metodo: "POST", corpo }),
      "Conferência agendada.",
    );
  }

  function salvarContagem(m: Extract<Modo, { tipo: "contar" }>, concluir: boolean) {
    const valores: Record<string, number | null> = {};
    for (const i of m.c.paraContar ?? []) {
      const t = m.valores[i.produtoId] ?? "";
      if (!t.trim()) {
        valores[i.produtoId] = null;
        continue;
      }
      const n = lerNumero(t);
      if (n == null || n < 0)
        return setAviso({ tipo: "erro", texto: `Quantidade inválida em ${nomeProduto(i.produtoId)}.` });
      valores[i.produtoId] = n;
    }
    const recontagem = m.c.status === "recontagem";
    const motivos = recontagem ? m.motivos : {};
    setOcupado(true);
    setAviso(null);
    chamarApi<CE.ResultadoContagem>(`/compras/conferencias/${encodeURIComponent(m.c.id)}/contagem`, {
      metodo: "PUT",
      corpo: { valores, motivos, concluir },
    })
      .then(async (r) => {
        const novo = await recarregar();
        setConfirmando(null);
        if (r.resultado === "recontagem") {
          setAba("fazer");
          const c = novo?.conferencias.find((x) => x.id === m.c.id);
          if (c?.paraContar) {
            setModo({
              tipo: "contar",
              c,
              valores: Object.fromEntries(c.paraContar.map((i) => [i.produtoId, ""])),
              motivos: {},
            });
          } else setModo(null);
          setAviso({ tipo: "ok", texto: `${r.recontar} produto(s) não bateram: faça a recontagem.` });
          return;
        }
        setModo(null);
        if (r.resultado === "concluida") {
          setAba("aprovar");
          setAviso({ tipo: "ok", texto: "Conferência concluída. Falta a aprovação de outra pessoa." });
        } else setAviso({ tipo: "ok", texto: recontagem ? "Recontagem guardada." : "Contagem guardada." });
      })
      .catch((e: unknown) => setAviso({ tipo: "erro", texto: mensagemDe(e) }))
      .finally(() => setOcupado(false));
  }

  function decidir(m: Extract<Modo, { tipo: "revisar" }>, aprovar: boolean) {
    if (!m.aprovadorId)
      return setAviso({
        tipo: "erro",
        texto: aprovar ? "Escolha quem aprova." : "Escolha quem aprova antes de recusar.",
      });
    if (!aprovar && !m.motivo.trim())
      return setAviso({ tipo: "erro", texto: "Explique por que a conferência foi recusada." });
    let ajustados = 0;
    void executar(
      async () => {
        if (aprovar) {
          ajustados = (
            await chamarApi<{ ajustados: number }>(`/compras/conferencias/${encodeURIComponent(m.c.id)}/aprovar`, {
              metodo: "POST",
              corpo: { aprovadorId: m.aprovadorId },
            })
          ).ajustados;
        } else
          await chamarApi(`/compras/conferencias/${encodeURIComponent(m.c.id)}/recusar`, {
            metodo: "POST",
            corpo: { aprovadorId: m.aprovadorId, motivo: m.motivo.trim() },
          });
      },
      aprovar ? "Conferência aprovada." : "Conferência recusada. O estoque não mudou.",
      () => {
        setAba("feitas");
        if (aprovar)
          setAviso({
            tipo: "ok",
            texto: ajustados
              ? `Conferência aprovada: ${ajustados} produto(s) ajustado(s) no estoque.`
              : "Conferência aprovada. Nada a ajustar.",
          });
      },
    );
  }

  const acoes = !modo ? (
    d?.podeEditar ? (
      <button type="button" className="botao botao-cheio" onClick={() => novaAgenda()}>
        Agendar conferência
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
        {modo.tipo === "revisar" ? "Fechar" : "Cancelar"}
      </button>
      {modo.tipo === "agenda" ? (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => salvarAgenda(modo.r)}>
          {ocupado ? "Salvando…" : "Salvar"}
        </button>
      ) : modo.tipo === "contar" && d?.podeEditar ? (
        <>
          <button type="button" className="botao" disabled={ocupado} onClick={() => salvarContagem(modo, false)}>
            Guardar e continuar depois
          </button>
          <button
            type="button"
            className="botao botao-cheio"
            disabled={ocupado}
            onClick={() => salvarContagem(modo, true)}
          >
            {modo.c.status === "recontagem" ? "Concluir recontagem" : "Concluir contagem"}
          </button>
        </>
      ) : modo.tipo === "revisar" && modo.c.status === "concluida" && d?.podeEditar ? (
        modo.recusando ? (
          <button type="button" className="botao botao-perigo" disabled={ocupado} onClick={() => decidir(modo, false)}>
            Recusar conferência
          </button>
        ) : (
          <>
            <button
              type="button"
              className="botao botao-perigo"
              disabled={ocupado}
              onClick={() =>
                modo.aprovadorId
                  ? setModo({ ...modo, recusando: true })
                  : setAviso({ tipo: "erro", texto: "Escolha quem aprova antes de recusar." })
              }
            >
              Recusar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => decidir(modo, true)}>
              Aprovar e ajustar o estoque
            </button>
          </>
        )
      ) : null}
    </>
  );

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Contagem de Estoque"
      subtitulo="Contagem cega, recontagem e aprovação"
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
        <FormAgenda
          d={carga.d}
          r={modo.r}
          mudar={(x) => setModo({ ...modo, r: { ...modo.r, ...x } })}
          nomeGrupo={nomeGrupo}
        />
      ) : modo?.tipo === "contar" ? (
        <Contar
          modo={modo}
          recorte={recorte}
          nomePessoa={nomePessoa}
          nomeProduto={nomeProduto}
          unidade={unidade}
          mudar={(x) => setModo({ ...modo, ...x })}
        />
      ) : modo?.tipo === "revisar" ? (
        <Revisar
          d={carga.d}
          modo={modo}
          recorte={recorte}
          nomePessoa={nomePessoa}
          nomeProduto={nomeProduto}
          unidade={unidade}
          mudar={(x) => setModo({ ...modo, ...x })}
        />
      ) : (
        <Lista
          d={carga.d}
          aba={aba}
          setAba={setAba}
          recorte={recorte}
          nomePessoa={nomePessoa}
          abrir={abrir}
          editar={novaAgenda}
          confirmando={confirmando}
          setConfirmando={setConfirmando}
          ocupado={ocupado}
          encerrar={(a) =>
            void executar(
              () => chamarApi(`/compras/conferencias/agendas/${encodeURIComponent(a.id)}/encerrar`, { metodo: "POST" }),
              "Agendamento encerrado.",
            )
          }
          gerar={(a, o) =>
            void executar(
              () =>
                chamarApi(`/compras/conferencias/agendas/${encodeURIComponent(a.id)}/gerar`, {
                  metodo: "POST",
                  corpo: { previsto: o.previsto },
                }),
              "Contagem gerada.",
              () => setAba("fazer"),
            )
          }
        />
      )}
    </Tela>
  );
}

function Lista(props: {
  d: Dados;
  aba: Aba;
  setAba: (a: Aba) => void;
  recorte: (f: Partial<CE.FiltroConferencia> | null) => string;
  nomePessoa: (id: string) => string;
  abrir: (c: CE.ConferenciaNaTela) => void;
  editar: (a: CE.AgendaConferenciaNaTela) => void;
  confirmando: string | null;
  setConfirmando: (k: string | null) => void;
  ocupado: boolean;
  encerrar: (a: CE.AgendaConferenciaNaTela) => void;
  gerar: (a: CE.AgendaConferenciaNaTela, o: A.Ocorrencia) => void;
}) {
  const { d, recorte, nomePessoa } = props;
  const da = (k: Aba) => d.conferencias.filter((c) => (CE.ABAS_CONFERENCIA[k] as readonly string[]).includes(c.status));
  const itens = da(props.aba)
    .slice()
    .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const VAZIO: Record<Aba, string> = {
    fazer:
      "Nenhuma contagem para hoje. Agende uma conferência e use uma das próximas datas para gerar a contagem agora.",
    aprovar: "Nenhuma conferência esperando aprovação.",
    feitas: "Nenhuma conferência decidida.",
  };
  return (
    <>
      <Secao
        titulo="Conferências"
        sub="Contagem cega: quem conta não vê o saldo do sistema. O que não bater vai para recontagem; depois, outra pessoa aprova e só então o estoque é ajustado."
      >
        <EscolhaUnica
          rotulo="Mostrar"
          opcoes={[
            { valor: "fazer", titulo: `A fazer (${da("fazer").length})` },
            { valor: "aprovar", titulo: `Para aprovar (${da("aprovar").length})` },
            { valor: "feitas", titulo: `Feitas (${da("feitas").length})` },
          ]}
          valor={props.aba}
          aoEscolher={props.setAba}
        />
        {!itens.length ? (
          <p className="texto-suave">{VAZIO[props.aba]}</p>
        ) : (
          <ul className="lista" aria-label="Conferências">
            {itens.map((c) => (
              <li key={c.id} className="item">
                <div className="item-principal">
                  <strong>{recorte(c.recorte)}</strong>
                  <small>
                    {dataLonga(c.data)} {c.hora} · {nomePessoa(c.responsavelId)} · {situacaoDa(c)}
                  </small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Abrir a conferência de ${dataLonga(c.data)} (${recorte(c.recorte)})`}
                    onClick={() => props.abrir(c)}
                  >
                    {c.paraContar && d.podeEditar ? (c.status === "recontagem" ? "Recontar" : "Contar") : "Ver"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Secao titulo="Agendamentos de conferência" sub={`${d.agendas.length} agendamento(s) ativo(s).`}>
        {!d.agendas.length ? (
          <p className="texto-suave">Nenhuma conferência agendada.</p>
        ) : (
          <ul className="lista" aria-label="Agendamentos de conferência">
            {d.agendas.map((a) => (
              <li key={a.id} className="item">
                <div className="item-principal">
                  <strong>{recorte(a.filtro)}</strong>
                  <small>
                    {a.resumo} às {a.hora} · Quem conta: {nomePessoa(a.responsavelId)}
                  </small>
                  <small>
                    Próximas datas:{" "}
                    {a.proximas.length
                      ? a.proximas.map((o) => `${dataLonga(o.data)} ${o.hora}`).join(" · ")
                      : "sem próximas datas."}
                  </small>
                </div>
                {d.podeEditar ? (
                  <div className="item-acoes">
                    {props.confirmando === "encerrar:" + a.id ? (
                      <>
                        <button type="button" className="botao" onClick={() => props.setConfirmando(null)}>
                          Manter
                        </button>
                        <button
                          type="button"
                          className="botao botao-perigo"
                          disabled={props.ocupado}
                          onClick={() => props.encerrar(a)}
                        >
                          Encerrar agendamento
                        </button>
                      </>
                    ) : props.confirmando?.startsWith("gerar:" + a.id + ":") ? (
                      <>
                        <button type="button" className="botao" onClick={() => props.setConfirmando(null)}>
                          Agora não
                        </button>
                        <button
                          type="button"
                          className="botao botao-cheio"
                          disabled={props.ocupado}
                          onClick={() => {
                            const previsto = props.confirmando!.slice(("gerar:" + a.id + ":").length);
                            const o = a.proximas.find((x) => x.previsto === previsto);
                            if (o) props.gerar(a, o);
                          }}
                        >
                          Gerar a contagem agora
                        </button>
                      </>
                    ) : (
                      <>
                        {a.proximas[0] ? (
                          <button
                            type="button"
                            className="botao"
                            aria-label={`Gerar agora a contagem de ${dataLonga(a.proximas[0].data)} (${recorte(a.filtro)})`}
                            onClick={() => props.setConfirmando("gerar:" + a.id + ":" + a.proximas[0]!.previsto)}
                          >
                            Gerar {dataLonga(a.proximas[0].data)}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Editar o agendamento ${recorte(a.filtro)}`}
                          onClick={() => props.editar(a)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Encerrar o agendamento ${recorte(a.filtro)}`}
                          onClick={() => props.setConfirmando("encerrar:" + a.id)}
                        >
                          Encerrar
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
                {props.confirmando === "encerrar:" + a.id ? (
                  <p className="texto-suave">As próximas conferências deixam de ser criadas.</p>
                ) : props.confirmando?.startsWith("gerar:" + a.id + ":") ? (
                  <p className="texto-suave">
                    Gerar a contagem agora? (simulação do agendador, que congela o saldo do sistema neste momento)
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </>
  );
}

function FormAgenda(props: {
  d: Dados;
  r: RascunhoAgenda;
  mudar: (x: Partial<RascunhoAgenda>) => void;
  nomeGrupo: (g: string, s: string) => string;
}) {
  const { d, r, mudar } = props;
  // Grupo e subgrupo num campo só, escolhidos na árvore (como antes); vazio = todos os grupos.
  const nosGrupo = useMemo<NoArvore[]>(
    () =>
      d.grupos.flatMap((g) => [
        { id: g.id, rotulo: g.nome, caminho: [g.nome], nivel: 1 },
        ...g.subgrupos.map((s) => ({ id: g.id + "|" + s.id, rotulo: s.nome, caminho: [g.nome, s.nome], nivel: 2 })),
      ]),
    [d.grupos],
  );
  // Área e setor escolhidos na árvore Área › Setor › Subsetor; gravam o NOME, como antes (o produto guarda o nome do local).
  const noDoNome = (nome: string) => d.locais.find((n) => CE.mesmoLocal(n.rotulo, nome))?.id ?? "";
  const nomeDoNo = (id: string) => d.locais.find((n) => n.id === id)?.rotulo ?? "";
  return (
    <>
      <Secao
        titulo={r.id ? "Editar conferência" : "Agendar conferência"}
        sub="O que contar. Sem filtro, a conferência cobre o estoque todo."
      >
        <Campo rotulo="Grupo" dica="Toque para escolher um grupo ou subgrupo; sem escolha, conta todos.">
          {() => (
            <EscolhaNaArvore
              rotulo="Grupo"
              titulo="Grupo a contar"
              nos={nosGrupo}
              valor={r.grupo}
              vazio="Todos os grupos"
              semNos="Nenhum grupo de mercadorias cadastrado em Saídas › Cadastros Geral › MER - Grupos de Mercadorias."
              limpar
              aoEscolher={(v) => mudar({ grupo: v })}
            />
          )}
        </Campo>
        <Campo rotulo="Área">
          {() => (
            <EscolhaNaArvore
              rotulo="Área"
              titulo="Área a contar"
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
              titulo="Setor de estoque a contar"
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
        <EscolhaVarias
          rotulo="Ranking"
          opcoes={CE.RANKINGS.map(([valor, titulo]) => ({ valor, titulo }))}
          marcados={r.ranking}
          aoMudar={(v) => mudar({ ranking: v as CE.Ranking[] })}
        />
      </Secao>
      <Secao titulo="Quem conta">
        <Campo rotulo="Quem conta *">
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
      <Secao titulo="Quando">
        <Campo rotulo="Primeira conferência em *">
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
      </Secao>
      <Secao titulo="Orientação">
        <Campo rotulo="Orientação para quem conta">
          {(a) => (
            <textarea
              {...a}
              rows={2}
              maxLength={1000}
              data-texto-livre="1"
              value={r.orientacao}
              onChange={(e) => mudar({ orientacao: e.target.value })}
            />
          )}
        </Campo>
      </Secao>
    </>
  );
}

function Contar(props: {
  modo: Extract<Modo, { tipo: "contar" }>;
  recorte: (f: Partial<CE.FiltroConferencia> | null) => string;
  nomePessoa: (id: string) => string;
  nomeProduto: (id: string) => string;
  unidade: (id: string) => string;
  mudar: (x: { valores?: Record<string, string>; motivos?: Record<string, string> }) => void;
}) {
  const { modo, nomeProduto, unidade } = props;
  const c = modo.c;
  const recontagem = c.status === "recontagem";
  const [busca, setBusca] = useState("");
  const itens = (c.paraContar ?? []).filter((i) => chave(nomeProduto(i.produtoId)).includes(chave(busca.trim())));
  const feitos = (c.paraContar ?? []).filter((i) => (modo.valores[i.produtoId] ?? "").trim() !== "").length;
  return (
    <Secao
      titulo={`${recontagem ? "Recontagem" : "Conferência"} de ${dataLonga(c.data)}`}
      sub={`${props.recorte(c.recorte)} · ${props.nomePessoa(c.responsavelId)}`}
    >
      <p className="texto-suave" role="status">
        {feitos}/{c.paraContar?.length ?? 0} {recontagem ? "recontados" : "contados"}
      </p>
      {c.orientacao ? <p className="bloco">{c.orientacao}</p> : null}
      <p className="texto-suave">
        {recontagem
          ? "Estes produtos não bateram com o sistema na 1ª contagem. Conte de novo, com atenção. Se o número continuar diferente, o motivo é obrigatório."
          : "Contagem cega: o saldo do sistema só aparece depois de concluir. Cada número digitado fica guardado no histórico."}
      </p>
      <div className="campo">
        <input
          type="search"
          aria-label="Buscar produto"
          placeholder="Buscar produto"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <div className="tabela-rolagem">
        <table className="tabela" aria-label={recontagem ? "Produtos a recontar" : "Produtos a contar"}>
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" className="numero">
                {recontagem ? "Recontagem" : "Contado"}
              </th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.produtoId}>
                <td>
                  <strong>{nomeProduto(i.produtoId)}</strong>
                  {recontagem ? (
                    <input
                      aria-label={`Motivo da diferença de ${nomeProduto(i.produtoId)}`}
                      placeholder="Motivo, se continuar diferente"
                      maxLength={200}
                      data-texto-livre="1"
                      value={modo.motivos[i.produtoId] ?? ""}
                      onChange={(e) => props.mudar({ motivos: { ...modo.motivos, [i.produtoId]: e.target.value } })}
                    />
                  ) : null}
                </td>
                <td className="numero">
                  <input
                    inputMode="decimal"
                    placeholder="—"
                    aria-label={`${recontagem ? "Recontagem" : "Contado"} de ${nomeProduto(i.produtoId)}`}
                    value={modo.valores[i.produtoId] ?? ""}
                    onChange={(e) => props.mudar({ valores: { ...modo.valores, [i.produtoId]: e.target.value } })}
                  />
                  <small className="texto-suave"> {unidade(i.produtoId)}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Secao>
  );
}

function Revisar(props: {
  d: Dados;
  modo: Extract<Modo, { tipo: "revisar" }>;
  recorte: (f: Partial<CE.FiltroConferencia> | null) => string;
  nomePessoa: (id: string) => string;
  nomeProduto: (id: string) => string;
  unidade: (id: string) => string;
  mudar: (x: Partial<{ aprovadorId: string; recusando: boolean; motivo: string }>) => void;
}) {
  const { modo, nomeProduto, unidade, nomePessoa } = props;
  const c = modo.c;
  const [so, setSo] = useState<"divergentes" | "todos">("divergentes");
  const todos = c.conferidos ?? [];
  const divergentes = todos.filter((i) => i.diferenca);
  const itens = so === "todos" ? todos : divergentes;
  const historico = (i: CE.ItemConferido) =>
    i.historico
      .map((h) => (h.etapa === "recontagem" ? "recontagem " : "") + numero(h.valor) + " (" + quando(h.em) + ")")
      .join(" · ");
  const decidir = c.status === "concluida" && props.d.podeEditar;
  return (
    <>
      <Secao
        titulo={`Conferência de ${dataLonga(c.data)}`}
        sub={`${props.recorte(c.recorte)} · Contou: ${nomePessoa(c.responsavelId)}`}
      >
        <ul className="lista" aria-label="Resumo da conferência">
          <li className="item">
            <div className="item-principal">
              <strong>{situacaoDa(c)}</strong>
              <small>
                {divergentes.length} de {todos.length} com diferença · Faltas {reais(c.faltasCentavos ?? 0)} · Sobras{" "}
                {reais(c.sobrasCentavos ?? 0)} · Resultado {reais(c.liquidoCentavos ?? 0)}
              </small>
            </div>
          </li>
        </ul>
        {c.status === "aprovada" ? (
          <p className="texto-suave">
            Aprovada por {nomePessoa(c.aprovadorId)} em {quando(c.decididaEm)}. O estoque foi ajustado pela diferença
            (veja o extrato do estoque).
          </p>
        ) : c.status === "recusada" ? (
          <p className="texto-suave">
            Recusada por {nomePessoa(c.aprovadorId)} em {quando(c.decididaEm)}: {c.motivoRecusa}. O estoque não mudou.
          </p>
        ) : null}
        <EscolhaUnica
          rotulo="Mostrar"
          opcoes={[
            { valor: "divergentes", titulo: "Só com diferença" },
            { valor: "todos", titulo: "Todos" },
          ]}
          valor={so}
          aoEscolher={setSo}
        />
        {!itens.length ? (
          <p className="texto-suave">Todos os produtos bateram com o sistema.</p>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela" aria-label="Sistema x contado">
              <thead>
                <tr>
                  <th scope="col">Produto</th>
                  <th scope="col" className="numero">
                    Sistema
                  </th>
                  <th scope="col" className="numero">
                    Contado
                  </th>
                  <th scope="col" className="numero">
                    Diferença
                  </th>
                  <th scope="col" className="numero">
                    Valor
                  </th>
                  <th scope="col">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((i) => (
                  <tr key={i.produtoId}>
                    <td>
                      <strong>{nomeProduto(i.produtoId)}</strong>
                      {i.historico.length ? <small className="texto-suave"> Digitado: {historico(i)}</small> : null}
                    </td>
                    <td className="numero">
                      {numero(i.saldoSistema)} {unidade(i.produtoId)}
                    </td>
                    <td className="numero">
                      {numero(i.final)} {unidade(i.produtoId)}
                      {i.recontado != null ? (
                        <small className="texto-suave"> 1ª contagem: {numero(i.contado)}</small>
                      ) : null}
                    </td>
                    <td className="numero">{i.diferenca ? (i.diferenca > 0 ? "+" : "") + numero(i.diferenca) : "—"}</td>
                    <td className="numero">{i.centavos ? reais(i.centavos) : "—"}</td>
                    <td>{i.motivo || (i.diferenca ? "—" : "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="texto-suave">
          Valor = diferença × custo de uma unidade (custo da embalagem ÷ quantidade da embalagem). Falta é negativa;
          sobra é positiva.
        </p>
      </Secao>
      {decidir ? (
        <Secao titulo="Aprovação">
          <Campo
            rotulo="Quem aprova *"
            dica="Não pode ser quem contou. Ao aprovar, o estoque de cada produto com diferença é ajustado e o ajuste aparece no extrato."
          >
            {(a) => (
              <Select
                id={a.id}
                valor={modo.aprovadorId}
                vazio="Selecione"
                opcoes={props.d.pessoas.filter((p) => p.id !== c.responsavelId).map((p) => [p.id, p.nome] as const)}
                aoMudar={(v) => props.mudar({ aprovadorId: v })}
              />
            )}
          </Campo>
          {modo.recusando ? (
            <Campo
              rotulo="Motivo da recusa *"
              dica="O estoque não muda. Para contar de novo, gere uma nova conferência pelo agendamento."
            >
              {(a) => (
                <textarea
                  {...a}
                  rows={3}
                  maxLength={300}
                  data-texto-livre="1"
                  value={modo.motivo}
                  onChange={(e) => props.mudar({ motivo: e.target.value })}
                />
              )}
            </Campo>
          ) : null}
        </Secao>
      ) : null}
    </>
  );
}
