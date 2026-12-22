import { AcoesDeTela as T } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { CampoHora } from "../../ds/Hora";
import { Desenho, ICONE, Linha, LinhaChave, Nota, Quadro } from "../../ds/Pecas";
import { Tela } from "../../moldura/Tela";
import { irPara } from "../../navegacao";
import { useSessao } from "../../sessao/sessao";
import "../../tema/agenda.css";
import { mensagemDe } from "./dados";
import { minutosTexto } from "./Desempenho";
import { CampoNumero, JanelaAcao, Leva, LinhaPilulas, Selecao, TRACO } from "./pecas";
import { TELAS_DO_SITE } from "./telasDoSite";

// Configurações da Agenda em React (parte A7; era abrirConfiguracoes de dist/agenda/rotina.js): a regra de cada pessoa (expediente, fora do
// expediente, sair sozinho) e as telas com o ícone roxo de agendar. O administrador muda; os outros só veem a sua.

type Pessoa = {
  usuarioId: string;
  nome: string;
  ativo: boolean;
  expedienteDias: number[];
  expedienteInicio: string;
  expedienteFim: string;
  foraExpediente: string;
  inatividadeMinutos: number | null;
  saiPorTempoParado: boolean;
};
type Minha = {
  descricaoExpediente: string;
  foraExpediente: string;
  inatividadeEfetivaMinutos: number | null;
  bloqueadaAgora: boolean;
};
type Dados = { minha: Minha; pessoas: Pessoa[]; colaboradorDe: Map<string, string>; excecoes: Record<string, boolean> };

const PADRAO_PARADO = 15;
const DIAS = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [0, "Dom"],
] as const;
function resumoExpediente(p: Pessoa): string {
  if (!p.expedienteInicio) return "Sem expediente definido";
  const nomes = DIAS.filter(([d]) => p.expedienteDias.includes(d)).map(([, n]) => n.toLowerCase());
  return (
    (nomes.length === 7 ? "todos os dias" : nomes.join(", ")) + ", das " + p.expedienteInicio + " às " + p.expedienteFim
  );
}

export function Configuracoes() {
  const administrador = useSessao().papel === "administrador";
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [editando, setEditando] = useState<Pessoa | null>(null);
  const [telas, setTelas] = useState(false);
  const carregar = useCallback(async () => {
    try {
      const minha = await chamarApi<Minha>("/agenda/configuracoes/minha");
      if (!administrador) return setD({ minha, pessoas: [], colaboradorDe: new Map(), excecoes: {} });
      const [r, c, t] = await Promise.all([
        chamarApi<{ pessoas: Pessoa[] }>("/agenda/configuracoes"),
        chamarApi<{ contas: { usuarioId: string; colaboradorId: string }[] }>("/agenda/expedientes/contas"),
        chamarApi<{ telas: Record<string, boolean> }>("/agenda/telas-icone"),
      ]);
      setD({
        minha,
        pessoas: r.pessoas.filter((p) => p.ativo),
        colaboradorDe: new Map(c.contas.map((x) => [x.usuarioId, x.colaboradorId])),
        excecoes: t.telas,
      });
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }, [administrador]);
  useEffect(() => void carregar(), [carregar]);

  return (
    <Tela
      origem="formularios"
      titulo="Configurações da Agenda"
      subtitulo="Agenda · Atividades / Configurações da Agenda"
      padrao
    >
      <div className="ag-form">
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
        {ok ? (
          <p className="aviso aviso-ok" role="status">
            {ok}
          </p>
        ) : null}
        {!d ? (
          erro ? null : (
            <Nota>Carregando…</Nota>
          )
        ) : (
          <>
            <Quadro titulo="A sua Agenda">
              <Linha icone={ICONE.calendario} rotulo="Expediente">
                <span className="ag-valor">{d.minha.descricaoExpediente}</span>
              </Linha>
              <Linha icone={ICONE.relogio} rotulo="Fora do expediente">
                <span className="ag-valor">
                  {d.minha.foraExpediente === "bloquear" ? "Fecha fora do expediente" : "Abre a qualquer hora"}
                </span>
              </Linha>
              <Linha icone={ICONE.relogio} rotulo="Sair sozinho">
                <span className="ag-valor">
                  {d.minha.inatividadeEfetivaMinutos
                    ? "Depois de " + minutosTexto(d.minha.inatividadeEfetivaMinutos) + " sem mexer"
                    : "Nunca sai sozinho"}
                </span>
              </Linha>
              <Leva
                icone={ICONE.pessoa}
                rotulo="Meu perfil comportamental"
                resumo="Responder o questionário"
                aoTocar={() => irPara("perfis-comportamentais?questionario=1")}
              />
            </Quadro>
            {d.minha.bloqueadaAgora ? (
              <p className="aviso">Agora você está fora do expediente: a Agenda abre de novo no horário.</p>
            ) : null}
            <Nota>
              {administrador
                ? "Você é administrador: mude a sua regra na lista abaixo."
                : "Quem muda estas regras é o administrador."}
            </Nota>
            {administrador ? (
              <>
                <Quadro titulo="Pessoas">
                  {d.pessoas.map((p) => (
                    <button
                      key={p.usuarioId}
                      type="button"
                      className="ag-conversa"
                      aria-label={"Configurar a Agenda de " + p.nome}
                      onClick={() => setEditando(p)}
                    >
                      <span className="ds-linha-icone">
                        <Desenho d={ICONE.pessoa} />
                      </span>
                      <span className="ag-conversa-texto">
                        <strong>{p.nome}</strong>
                        <small>
                          {[
                            d.colaboradorDe.get(p.usuarioId) ? "Escala do colaborador ligado" : resumoExpediente(p),
                            p.foraExpediente === "bloquear" ? "bloqueia fora do expediente" : "",
                            p.saiPorTempoParado
                              ? "sai em " + minutosTexto(p.inatividadeMinutos || PADRAO_PARADO) + " parado"
                              : "nunca sai sozinho",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <Desenho d={ICONE.seta} />
                    </button>
                  ))}
                </Quadro>
                <Nota>
                  Ligue cada pessoa ao colaborador do cadastro: o expediente passa a vir dos Horários/Escalas dele. Sem
                  colaborador ligado, vale o expediente escrito aqui. A hora fora do expediente aparece no Desempenho e
                  não vai para a folha de pagamento.
                </Nota>
                <Quadro titulo="Ícone de agendar">
                  <Leva
                    icone={TRACO.tela}
                    rotulo="Telas com o ícone"
                    resumo={
                      TELAS_DO_SITE.filter((t) => T.iconeLigado(t.endereco, d.excecoes)).length +
                      " de " +
                      TELAS_DO_SITE.length
                    }
                    aoTocar={() => setTelas(true)}
                  />
                </Quadro>
                <Nota>
                  O ícone roxo da barra de baixo cria uma tarefa ligada à tela aberta (com repetição e, onde a tela
                  conta, a ação que conclui sozinha). Começa ligado em todas, menos nos formulários de lançamento.
                </Nota>
              </>
            ) : null}
          </>
        )}
      </div>
      {editando && d ? (
        <EditarPessoa
          pessoa={editando}
          colaborador={Boolean(d.colaboradorDe.get(editando.usuarioId))}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setOk("Configuração salva.");
            void carregar();
          }}
        />
      ) : null}
      {telas && d ? (
        <TelasComIcone
          excecoes={d.excecoes}
          aoMudar={(excecoes) => setD({ ...d, excecoes })}
          aoFechar={() => setTelas(false)}
        />
      ) : null}
    </Tela>
  );
}

function EditarPessoa({
  pessoa,
  colaborador,
  aoFechar,
  aoSalvar,
}: {
  pessoa: Pessoa;
  colaborador: boolean;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const eu = useSessao().usuarioId === pessoa.usuarioId;
  const [p, setP] = useState<Pessoa>(() => (eu ? { ...pessoa, foraExpediente: "permitir" } : pessoa));
  const mudar = (m: Partial<Pessoa>) => setP((x) => ({ ...x, ...m }));
  async function salvar(): Promise<string> {
    // As mesmas regras do servidor, com a mensagem antes de mandar.
    if (Boolean(p.expedienteInicio) !== Boolean(p.expedienteFim))
      return "Informe o início e o fim do expediente, ou nenhum dos dois.";
    if (p.expedienteInicio && p.expedienteFim <= p.expedienteInicio)
      return "O fim do expediente deve ser depois do início.";
    if (p.expedienteInicio && !p.expedienteDias.length) return "Marque os dias do expediente.";
    if (!p.expedienteInicio && p.foraExpediente === "bloquear" && !colaborador)
      return "Para bloquear fora do expediente, informe o expediente ou ligue o colaborador (em Pessoas com Acesso).";
    try {
      await chamarApi("/agenda/configuracoes/" + encodeURIComponent(p.usuarioId), {
        metodo: "PUT",
        corpo: {
          expedienteDias: [...p.expedienteDias].sort(),
          expedienteInicio: p.expedienteInicio,
          expedienteFim: p.expedienteFim,
          foraExpediente: p.foraExpediente,
          inatividadeMinutos: p.inatividadeMinutos,
          saiPorTempoParado: p.saiPorTempoParado,
        },
      });
      aoSalvar();
      return "";
    } catch (e) {
      return mensagemDe(e);
    }
  }
  return (
    <JanelaAcao titulo={"Agenda de " + pessoa.nome} fazer="Salvar configuração" aoFechar={aoFechar} aoFazer={salvar}>
      <Quadro titulo="Colaborador">
        <Linha icone={ICONE.pessoa} rotulo="Colaborador do cadastro">
          <span className="ag-valor">{colaborador ? "Ligado" : "Nenhum: usa o expediente abaixo"}</span>
        </Linha>
        <a className="ds-linha ag-linha-botao" href="/index.html#/configuracoes/usuarios/acessos-usuarios">
          <span className="ds-linha-icone">
            <Desenho d={TRACO.link} />
          </span>
          <span className="ds-rotulo">Ligar ou trocar em Pessoas com Acesso</span>
        </a>
      </Quadro>
      <Nota>
        Com colaborador, o expediente de cada dia vem dos Horários/Escalas dele. O de baixo vale só nos dias sem escala.
      </Nota>
      <Quadro titulo="Expediente">
        <LinhaPilulas
          icone={ICONE.calendario}
          titulo="Dias"
          rotulo="Dias do expediente"
          opcoes={DIAS.map(([d, texto]) => ({ id: String(d), texto }))}
          marcadas={p.expedienteDias.map(String)}
          aoTocar={(id) => {
            const dia = Number(id);
            mudar({
              expedienteDias: p.expedienteDias.includes(dia)
                ? p.expedienteDias.filter((x) => x !== dia)
                : [...p.expedienteDias, dia],
            });
          }}
        />
        <CampoHora
          rotulo="Início do expediente"
          valor={p.expedienteInicio}
          aoMudar={(v) => mudar({ expedienteInicio: v })}
        />
        <CampoHora rotulo="Fim do expediente" valor={p.expedienteFim} aoMudar={(v) => mudar({ expedienteFim: v })} />
      </Quadro>
      <Quadro titulo="Regras">
        <Selecao
          icone={ICONE.relogio}
          rotulo="Fora do expediente"
          opcoes={[
            ["permitir", "Pode usar fora do expediente"],
            ["bloquear", "Só no expediente (bloqueia fora dele)"],
          ]}
          valor={p.foraExpediente}
          desabilitado={eu}
          aoMudar={(v) => mudar({ foraExpediente: v })}
        />
        <Selecao
          icone={ICONE.relogio}
          rotulo="Sair sozinho por tempo parado"
          opcoes={[
            ["sim", "Sim, depois do tempo parado"],
            ["nao", "Nunca sai sozinho"],
          ]}
          valor={p.saiPorTempoParado ? "sim" : "nao"}
          aoMudar={(v) => mudar({ saiPorTempoParado: v === "sim" })}
        />
        {p.saiPorTempoParado ? (
          <CampoNumero
            rotulo="Minutos parado"
            nome="Sair do sistema depois de quantos minutos parado"
            min={1}
            max={480}
            exemplo={"Padrão: " + PADRAO_PARADO + " min"}
            valor={p.inatividadeMinutos}
            aoMudar={(v) => mudar({ inatividadeMinutos: v })}
          />
        ) : null}
      </Quadro>
      <Nota>
        {(eu
          ? "Você não pode bloquear a sua própria Agenda. "
          : "Bloqueado: fora do horário a Agenda e o chat não abrem. ") +
          "Minutos vazios = o padrão de " +
          PADRAO_PARADO +
          ". Posto do caixa nunca sai sozinho."}
      </Nota>
    </JanelaAcao>
  );
}

/** Todas as telas do menu, por origem, com a chave do ícone de agendar. Grava cada mudança na hora. */
function TelasComIcone({
  excecoes,
  aoMudar,
  aoFechar,
}: {
  excecoes: Record<string, boolean>;
  aoMudar: (e: Record<string, boolean>) => void;
  aoFechar: () => void;
}) {
  const [erro, setErro] = useState("");
  const grupos = [...new Set(TELAS_DO_SITE.map((t) => t.menu + " · " + t.secao))];
  return (
    <JanelaAcao titulo="Telas com o ícone de agendar" aoFechar={aoFechar}>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      {grupos.map((g) => (
        <Quadro key={g} titulo={g}>
          {TELAS_DO_SITE.filter((t) => t.menu + " · " + t.secao === g).map((t) => (
            <LinhaChave
              key={t.endereco}
              icone={TRACO.tela}
              rotulo={t.titulo}
              ligada={T.iconeLigado(t.endereco, excecoes)}
              aoMudar={(mostrar) => {
                setErro("");
                chamarApi("/agenda/telas-icone", { metodo: "PUT", corpo: { tela: t.endereco, mostrar } })
                  .then(() => aoMudar({ ...excecoes, [t.endereco]: mostrar }))
                  .catch((e: unknown) => setErro(mensagemDe(e)));
              }}
            />
          ))}
        </Quadro>
      ))}
      <Nota>Cada mudança vale na hora, para todas as pessoas.</Nota>
    </JanelaAcao>
  );
}
