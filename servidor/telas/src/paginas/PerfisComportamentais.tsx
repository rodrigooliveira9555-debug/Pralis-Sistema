import { AgendaRegras as R, type PerfilPessoaResposta, type PerfisResposta } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";
import { Secao } from "./produto/Partes";

// Configurações › Diversos › Perfis Comportamentais (0019, P-67; migração para React, entrega 19, 21/12/2026). Os seis traços são fixos
// (nome, cor e forma em servidor/shared/src/agenda/regras.ts); a empresa cadastra as características de cada traço (tirar desativa, nada se
// apaga) e o perfil de cada pessoa (nível de 0 a 5 e as características). A própria pessoa responde o questionário e o servidor calcula o
// nível. Mudam o administrador e quem gerencia pessoas; os outros veem só o próprio perfil. Tudo no servidor (/api/perfis). Era
// dist/acessos/perfis.js, com os mesmos textos; a Agenda abre o questionário aqui (?questionario=1).
type Caracteristica = PerfisResposta["caracteristicas"][number];
type Editavel = { id: string; traco: string; nome: string; descricao: string };
type Modo =
  | null
  | { tipo: "traco"; traco: string; lista: Editavel[] }
  | { tipo: "pessoa"; usuarioId: string; niveis: Record<string, number>; marcadas: string[] }
  | { tipo: "questionario"; respostas: Record<string, number>; marcadas: string[] };
type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: PerfisResposta };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const novoId = () => "car-" + crypto.randomUUID().slice(0, 13);
/** "DD/MM/AA" de um ISO. */
const dataCurta = (iso: string) =>
  iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
const caracteristicas = (n: number) => n + (n === 1 ? " característica" : " características");

/** A forma do traço na cor dele (o desenho vem do código, servidor/shared/src/agenda/regras.ts). */
function Forma({ traco, rotulo, classe = "" }: { traco: string; rotulo?: string; classe?: string }) {
  return (
    <span
      className={"perfil-forma " + classe}
      {...(rotulo ? { role: "img", "aria-label": rotulo, title: rotulo } : { "aria-hidden": true })}
      // SVG fixo do código (servidor/shared), sem nada digitado.
      dangerouslySetInnerHTML={{ __html: R.formaPerfilSvg(traco) }}
    />
  );
}

/** Botões de 0 a 5 (ou de 1 a 5): um só fica marcado. */
function Escala(props: {
  rotulo: string;
  de: number;
  valor: number | undefined;
  aoEscolher: (n: number) => void;
  desabilitado?: boolean;
}) {
  const numeros = Array.from({ length: 6 - props.de }, (_, i) => i + props.de);
  return (
    <div className="perfis-escala" role="radiogroup" aria-label={props.rotulo}>
      {numeros.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={props.valor === n}
          disabled={props.desabilitado}
          onClick={() => props.aoEscolher(n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** As características para marcar (cada uma liga e desliga). */
function Marcar(props: {
  rotulo: string;
  opcoes: Caracteristica[];
  marcadas: string[];
  aoMudar: (v: string[]) => void;
  desabilitado?: boolean;
  comForma?: boolean;
}) {
  return (
    <div className="perfis-marcar" role="group" aria-label={props.rotulo}>
      {props.opcoes.map((c) => {
        const on = props.marcadas.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            disabled={props.desabilitado}
            title={c.descricao || undefined}
            onClick={() => props.aoMudar(on ? props.marcadas.filter((x) => x !== c.id) : [...props.marcadas, c.id])}
          >
            {props.comForma ? <Forma traco={c.traco} /> : null}
            {c.nome + (c.ativa ? "" : " (inativa)")}
          </button>
        );
      })}
    </div>
  );
}

/** "Execução 5 · Planejamento 4 · 2 características · respondido pela pessoa em DD/MM/AA". */
function resumoPessoa(p: PerfilPessoaResposta) {
  const fortes = R.TRACOS_PERFIL.map((t) => [t, p.niveis[t.id] || 0] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const n = p.caracteristicaIds.length;
  const origem =
    p.origem === "questionario"
      ? " · respondido pela pessoa em " + dataCurta(p.respondidoEm)
      : p.origem === "gestor"
        ? " · ajustado por quem gerencia pessoas"
        : "";
  return (
    (fortes.length ? fortes.map(([t, v]) => t.nome + " " + v).join(" · ") : "Perfil ainda não preenchido") +
    (n ? " · " + caracteristicas(n) : "") +
    origem
  );
}

export function PerfisComportamentais() {
  const perfil = useSessao();
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const d = carga.situacao === "pronta" ? carga.d : null;
  const eu = d?.pessoas.find((p) => p.usuarioId === perfil.usuarioId);

  const abrirQuestionario = useCallback(
    (dados: PerfisResposta) => {
      const meu = dados.pessoas.find((p) => p.usuarioId === perfil.usuarioId);
      setAviso(null);
      setModo({
        tipo: "questionario",
        respostas: { ...(meu?.respostas ?? {}) },
        marcadas: [...(meu?.caracteristicaIds ?? [])],
      });
    },
    [perfil.usuarioId],
  );
  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      const dados = await chamarApi<PerfisResposta>("/perfis");
      setCarga({ situacao: "pronta", d: dados });
      // Aberta pela Agenda ("Meu perfil comportamental"): já no questionário.
      if (new URLSearchParams(window.location.search).get("questionario") === "1") abrirQuestionario(dados);
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [abrirQuestionario]);
  useEffect(() => {
    void ler();
  }, [ler]);

  const doTraco = (t: string, soAtivas = false) =>
    (d?.caracteristicas ?? []).filter((c) => c.traco === t && (!soAtivas || c.ativa));

  async function gravar(caminho: string, corpo: unknown, texto: string) {
    setOcupado(true);
    setAviso(null);
    try {
      const novo = await chamarApi<PerfisResposta>(caminho, { metodo: "PUT", corpo });
      setCarga({ situacao: "pronta", d: novo });
      setModo(null);
      setAviso({ tipo: "ok", texto });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  function salvar() {
    if (!modo || !d) return;
    if (modo.tipo === "traco") {
      const vazio = modo.lista.findIndex((c) => !c.nome.trim());
      if (vazio >= 0)
        return setAviso({
          tipo: "erro",
          texto: "Escreva o nome da característica " + (vazio + 1) + " (ou tire a característica).",
        });
      // A lista inteira vai junto: as dos outros traços como estão; as deste, como ficaram (a que saiu fica inativa no servidor).
      const outras = d.caracteristicas
        .filter((c) => c.traco !== modo.traco || !c.ativa)
        .filter((c) => !(c.traco === modo.traco && modo.lista.some((x) => x.id === c.id)));
      const lista = [
        ...outras.map((c) => ({
          id: c.id,
          traco: c.traco,
          nome: c.nome.trim(),
          descricao: c.descricao.trim(),
          ativa: c.ativa,
        })),
        ...modo.lista.map((c) => ({
          id: c.id,
          traco: c.traco,
          nome: c.nome.trim(),
          descricao: c.descricao.trim(),
          ativa: true,
        })),
      ];
      return void gravar("/perfis/caracteristicas", { caracteristicas: lista }, "Características salvas.");
    }
    if (modo.tipo === "pessoa") {
      return void gravar(
        "/perfis/pessoas/" + encodeURIComponent(modo.usuarioId),
        { niveis: modo.niveis, caracteristicaIds: modo.marcadas },
        "Perfil salvo.",
      );
    }
    const falta = R.faltaNoQuestionario(modo.respostas);
    if (falta) return setAviso({ tipo: "erro", texto: 'Responda todas as frases (falta: "' + falta + '").' });
    return void gravar(
      "/perfis/meu",
      { respostas: modo.respostas, caracteristicaIds: modo.marcadas },
      "Respostas enviadas. O seu perfil foi atualizado.",
    );
  }

  const podeSalvar = modo && (modo.tipo !== "pessoa" || d?.podeEditar);
  const acoes = modo ? (
    <>
      <button
        type="button"
        className="botao"
        onClick={() => {
          setModo(null);
          setAviso(null);
        }}
      >
        {podeSalvar ? "Cancelar" : "Voltar"}
      </button>
      {podeSalvar ? (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
          {ocupado ? "Salvando…" : modo.tipo === "questionario" ? "Enviar respostas" : "Salvar"}
        </button>
      ) : null}
    </>
  ) : null;

  const pessoaAberta = modo?.tipo === "pessoa" ? d?.pessoas.find((p) => p.usuarioId === modo.usuarioId) : undefined;
  const titulo =
    modo?.tipo === "traco"
      ? (R.tracoPerfil(modo.traco)?.nome ?? "")
      : modo?.tipo === "pessoa"
        ? (pessoaAberta?.nome ?? "")
        : modo?.tipo === "questionario"
          ? "Questionário do perfil"
          : "Perfis Comportamentais";
  const subtitulo =
    modo?.tipo === "traco"
      ? "Características do traço"
      : modo?.tipo === "pessoa"
        ? "Perfil comportamental"
        : modo?.tipo === "questionario"
          ? "Responda pensando no seu dia a dia"
          : "Os seis traços, as características e o perfil de cada pessoa";

  return (
    <Tela origem="configuracoes" titulo={titulo} subtitulo={subtitulo} acoes={acoes}>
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
        <Secao titulo="Não foi possível abrir os perfis.">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : !d ? null : modo?.tipo === "traco" ? (
        <>
          <p className="perfis-traco-cab">
            <Forma traco={modo.traco} />
            <strong>{R.tracoPerfil(modo.traco)?.nome}</strong>
          </p>
          {modo.lista.map((c, n) => (
            <section key={c.id} className="bloco">
              <h2 className="secao-titulo">{"Característica " + (n + 1)}</h2>
              <Campo rotulo="Nome">
                {(a) => (
                  <input
                    {...a}
                    aria-label={"Característica " + (n + 1)}
                    maxLength={80}
                    placeholder="Ex.: Foco no resultado"
                    value={c.nome}
                    onChange={(e) =>
                      setModo({
                        ...modo,
                        lista: modo.lista.map((x) => (x.id === c.id ? { ...x, nome: e.target.value } : x)),
                      })
                    }
                  />
                )}
              </Campo>
              <Campo rotulo="Descrição">
                {(a) => (
                  <input
                    {...a}
                    aria-label={"Descrição da característica " + (n + 1)}
                    maxLength={300}
                    placeholder="Opcional"
                    value={c.descricao}
                    onChange={(e) =>
                      setModo({
                        ...modo,
                        lista: modo.lista.map((x) => (x.id === c.id ? { ...x, descricao: e.target.value } : x)),
                      })
                    }
                  />
                )}
              </Campo>
              <div className="item-acoes">
                <button
                  type="button"
                  className="botao botao-perigo"
                  aria-label={"Tirar característica " + (n + 1)}
                  onClick={() => setModo({ ...modo, lista: modo.lista.filter((x) => x.id !== c.id) })}
                >
                  Tirar característica
                </button>
              </div>
            </section>
          ))}
          <Secao
            titulo={modo.lista.length ? "Mais uma" : "Características"}
            sub="Tirar uma característica a desativa: quem já tem e as atividades que pedem continuam mostrando o nome."
          >
            <div className="item-acoes">
              <button
                type="button"
                className="botao"
                onClick={() =>
                  setModo({
                    ...modo,
                    lista: [...modo.lista, { id: novoId(), traco: modo.traco, nome: "", descricao: "" }],
                  })
                }
              >
                Adicionar característica
              </button>
            </div>
          </Secao>
        </>
      ) : modo?.tipo === "pessoa" ? (
        <>
          {R.TRACOS_PERFIL.map((t) => {
            const cs = doTraco(t.id).filter((c) => c.ativa || modo.marcadas.includes(c.id));
            return (
              <section key={t.id} className="bloco" aria-label={t.nome}>
                <h2 className="secao-titulo">
                  <Forma traco={t.id} classe="perfil-forma-titulo" />
                  {t.nome}
                </h2>
                <div className="campo">
                  <span className="rotulo">Nível</span>
                  <Escala
                    rotulo={"Nível em " + t.nome}
                    de={0}
                    valor={modo.niveis[t.id] || 0}
                    desabilitado={!d.podeEditar}
                    aoEscolher={(v) => setModo({ ...modo, niveis: { ...modo.niveis, [t.id]: v } })}
                  />
                </div>
                {cs.length ? (
                  <div className="campo">
                    <span className="rotulo">Características</span>
                    <Marcar
                      rotulo={"Características de " + t.nome}
                      opcoes={cs}
                      marcadas={modo.marcadas}
                      desabilitado={!d.podeEditar}
                      aoMudar={(v) => setModo({ ...modo, marcadas: v })}
                    />
                  </div>
                ) : null}
              </section>
            );
          })}
          <p className="texto-suave">
            {d.podeEditar
              ? "Nível: 0 = não tem o traço; 5 = muito forte. Marque as características que a pessoa tem. A Agenda usa isto para sugerir quem combina com cada atividade."
              : "Este é o seu perfil. Quem muda é o administrador ou quem gerencia pessoas."}
          </p>
        </>
      ) : modo?.tipo === "questionario" ? (
        <>
          <p className="texto-suave">
            Para cada frase, escolha de 1 (discordo totalmente) a 5 (concordo totalmente). No fim, marque as
            características que combinam com você.
          </p>
          {R.TRACOS_PERFIL.map((t) => (
            <section key={t.id} className="bloco" aria-label={t.nome}>
              <h2 className="secao-titulo">
                <Forma traco={t.id} classe="perfil-forma-titulo" />
                {t.nome}
              </h2>
              {R.QUESTIONARIO_PERFIL.filter((q) => q.traco === t.id).map((q) => (
                <div key={q.id} className="campo perfis-frase">
                  <span className="rotulo">{q.frase}</span>
                  <Escala
                    rotulo={q.frase}
                    de={1}
                    valor={modo.respostas[q.id]}
                    aoEscolher={(v) => setModo({ ...modo, respostas: { ...modo.respostas, [q.id]: v } })}
                  />
                </div>
              ))}
            </section>
          ))}
          {d.caracteristicas.some((c) => c.ativa) ? (
            <Secao titulo="Características">
              <span className="rotulo">Marque as que combinam</span>
              <Marcar
                rotulo="Características que combinam com você"
                opcoes={d.caracteristicas.filter((c) => c.ativa)}
                marcadas={modo.marcadas}
                comForma
                aoMudar={(v) => setModo({ ...modo, marcadas: v })}
              />
            </Secao>
          ) : null}
        </>
      ) : (
        <>
          <Secao titulo="O seu questionário">
            <ul className="lista" aria-label="O seu questionário">
              <li className="item">
                <div className="item-principal">
                  <strong>Responder o questionário</strong>
                  <small>
                    {eu?.respondidoEm
                      ? "Respondido em " + dataCurta(eu.respondidoEm) + ". Pode responder de novo."
                      : "Ainda não respondido: 18 frases, leva uns 3 minutos."}
                  </small>
                </div>
                <div className="item-acoes">
                  <button type="button" className="botao" onClick={() => abrirQuestionario(d)}>
                    Responder
                  </button>
                </div>
              </li>
            </ul>
          </Secao>
          <p className="texto-suave">
            Seis traços, cada um com a sua cor e forma, e as características de cada um. A atividade da Agenda diz o
            perfil que precisa e a Agenda sugere quem combina. Nada vai para a folha nem para o cadastro do colaborador.
          </p>
          <Secao titulo="Os seis traços">
            <ul className="lista" aria-label="Os seis traços">
              {R.TRACOS_PERFIL.map((t) => {
                const cs = doTraco(t.id, true);
                return (
                  <li key={t.id} className="item">
                    <Forma traco={t.id} classe="perfil-forma-lista" />
                    <div className="item-principal">
                      <strong>{t.nome}</strong>
                      <small>
                        {cs.length
                          ? cs.map((c) => c.nome).join(", ")
                          : d.podeEditar
                            ? "Nenhuma característica: toque para cadastrar"
                            : "Nenhuma característica cadastrada"}
                      </small>
                    </div>
                    <div className="item-acoes">
                      <span className="texto-suave">{caracteristicas(cs.length)}</span>
                      {d.podeEditar ? (
                        <button
                          type="button"
                          className="botao"
                          aria-label={"Características de " + t.nome}
                          onClick={() => {
                            setAviso(null);
                            setModo({
                              tipo: "traco",
                              traco: t.id,
                              lista: cs.map((c) => ({
                                id: c.id,
                                traco: c.traco,
                                nome: c.nome,
                                descricao: c.descricao,
                              })),
                            });
                          }}
                        >
                          Editar
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Secao>
          <Secao titulo={d.podeEditar ? "Perfil das pessoas" : "O seu perfil"}>
            {!d.pessoas.length ? (
              <p className="texto-suave">Nenhuma pessoa. As contas ativas aparecem aqui.</p>
            ) : (
              <ul className="lista" aria-label={d.podeEditar ? "Perfil das pessoas" : "O seu perfil"}>
                {d.pessoas.map((p) => (
                  <li key={p.usuarioId} className="item">
                    <div className="item-principal">
                      <strong>{p.nome}</strong>
                      <small>{resumoPessoa(p)}</small>
                    </div>
                    <div className="item-acoes">
                      <span className="perfis-formas">
                        {R.TRACOS_PERFIL.filter((t) => (p.niveis[t.id] || 0) >= 4).map((t) => (
                          <Forma key={t.id} traco={t.id} rotulo={t.nome + " " + p.niveis[t.id]} />
                        ))}
                      </span>
                      <button
                        type="button"
                        className="botao"
                        aria-label={"Abrir o perfil de " + p.nome}
                        onClick={() => {
                          setAviso(null);
                          setModo({
                            tipo: "pessoa",
                            usuarioId: p.usuarioId,
                            niveis: { ...p.niveis },
                            marcadas: [...p.caracteristicaIds],
                          });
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
        </>
      )}
    </Tela>
  );
}
