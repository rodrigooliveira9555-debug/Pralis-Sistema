import { Fragment, useState } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import { Barra, Mostrar } from "../pessoas/Pecas.tsx";
import * as RP from "../pessoas/regras.ts";
import type { ControlePeriodo } from "./controle.ts";
import * as R from "./regras.ts";
import { ResumoPeriodo } from "./Resumo.tsx";
import { AvisosDeExperiencia, SecaoExperiencia } from "./Experiencia.tsx";
import { experiencias } from "./experiencia.ts";

// Corpo do Período de Teste (antes dist/trial.js): a explicação, os alertas de prazo, o quadro do histórico e as janelas de detalhes
// e de decisão. O formulário não está aqui: tem raiz própria (Formulario.tsx) e o montar o põe entre os alertas e o histórico. Desde
// 10/12/2026 (pedido do Marco: "mais ricas, fáceis de usar") abre com o resumo em números, o histórico tem o "Mostrar" e cada linha
// mostra em barra os dias já passados do período. Desde 11/12/2026 (P-89) mostra também os prazos do contrato de experiência e o aviso
// de vencimento (os dias são registrados em DES - Contrato de Trabalho).

const NOTA =
  "Etapa de acompanhamento definida pelo DP, entre o Exame Admissional (APTO) e o Cadastro Completo com Dependente. Não gera folha, vínculo ou descontos. Os prazos do contrato de experiência aparecem abaixo, na seção própria. O prazo encerrado não aprova o candidato: a decisão é sempre do DP.";
const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso. Sem esse acesso, quem tem exame APTO não aparece para o período de teste.';
const QUADRO = "Lançamento de Período de Teste";
/** O aviso do fim da experiência muda aqui (15/12/2026, antes na tela DES - Parâmetros do DP). */
const GRUPOS_PARAMETRO = ["experiencia"] as const;
const DICA_NOVO = "Registrar período de teste de um candidato";

export function PeriodoTela({ ctl }: { ctl: ControlePeriodo }) {
  const { P } = ctl;
  useLoja(ctl.loja);
  const todos = P.get().people.filter((p) => p.trial);
  const r = RP.resumoDoPeriodo(todos, (p) => P.trialInfo(p), hoje());
  const avisoDias = P.avisoExperiencia();
  const exp = experiencias(P.get().people, hoje(), avisoDias);
  return (
    <>
      <div className="form-note">{NOTA}</div>
      <ResumoPeriodo P={P} r={r} todos={todos} exp={exp} />
      <div className="people-alerts" role="status">
        {P.podeVerSaude() ? null : <p className="people-alert">{SEM_SAUDE}</p>}
        {P.trialAlerts().map(({ p, info }) => (
          <div key={p.id} className="people-alert">
            <b>{p.name + " — " + info.text}</b>
            <span>{info.alert}</span>
            <Botao secundario onClick={() => ctl.editar(p)}>
              Registrar decisão
            </Botao>
          </div>
        ))}
        <AvisosDeExperiencia linhas={exp} />
      </div>
      <Historico ctl={ctl} todos={todos} r={r} />
      <SecaoExperiencia linhas={exp} avisoDias={avisoDias} />
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
      <JanelaDoPeriodo ctl={ctl} />
    </>
  );
}

const MOSTRAR: { valor: RP.FiltroPeriodo; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "decidir", texto: "Aguardando decisão" },
  { valor: "terminando", texto: "Terminam em até " + RP.PERTO + " dias" },
  { valor: "andamento", texto: "Em andamento ou aguardando início" },
  { valor: "decididos", texto: "Decididos ou cancelados" },
];

/** Quadro do histórico: os períodos de teste registrados, com o "Mostrar". */
function Historico({ ctl, todos, r }: { ctl: ControlePeriodo; todos: Pessoa[]; r: RP.ResumoPeriodo }) {
  const [filtro, setFiltro] = useState<RP.FiltroPeriodo>("todos");
  const n = todos.length;
  const lista = RP.filtrarPeriodo(R.ordenar(todos), filtro, r);
  return (
    <div className="uniforms-history">
      <QuadroHistorico rotulo={QUADRO} dica={DICA_NOVO} aoNovo={ctl.novo} total={n}>
        <p className="profiles-note" role="status">
          {R.fraseDoHistorico(n)}
        </p>
        {n > 1 ? (
          <div className="dp-filtros">
            <Mostrar
              rotulo="Mostrar"
              valor={filtro}
              opcoes={MOSTRAR.map((o) => ({ ...o, total: RP.filtrarPeriodo(todos, o.valor, r).length }))}
              aoMudar={setFiltro}
            />
          </div>
        ) : null}
        <div className="uniforms-table-wrap">
          {n && lista.length ? (
            <Tabela cabecalho={["Candidato", "Cargo", "Início", "Fim", "Dias", "Status", "Prazo", "Ações"]}>
              {lista.map((p) => (
                <Linha key={p.id} ctl={ctl} p={p} />
              ))}
            </Tabela>
          ) : n ? (
            <div className="compras-vazio">
              <b>Nenhum período com este filtro.</b>
              <p>
                <button className="btn secondary" type="button" onClick={() => setFiltro("todos")}>
                  Mostrar todos
                </button>
              </p>
            </div>
          ) : null}
        </div>
      </QuadroHistorico>
    </div>
  );
}

function Linha({ ctl, p }: { ctl: ControlePeriodo; p: Pessoa }) {
  const t = p.trial!;
  const i = ctl.P.trialInfo(p);
  const classes = [
    i && (i.kind === "ended" || i.kind === "today") ? "is-attention" : "",
    t.status === "Cancelado" ? "is-cancelled" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <tr className={classes || undefined}>
      <td>{p.name}</td>
      <td>{p.jobName || "—"}</td>
      <td>{dataBR(t.start)}</td>
      <td>{dataBR(t.end)}</td>
      <td>
        {t.decision || t.status === "Cancelado" ? (
          <span className="uniforms-num">{String(t.days)}</span>
        ) : (
          <Barra
            feitos={RP.diasPassados(t, hoje())}
            total={t.days}
            rotulo={"Dias do período de teste de " + p.name}
            texto={RP.diasPassados(t, hoje()) + " de " + t.days}
          />
        )}
      </td>
      <td>
        <span className={"pill " + R.PILL[t.status]}>{t.status}</span>
      </td>
      <td>
        <span className={"pill " + ((i && R.PILL_DO_PRAZO[i.kind]) || "")}>{i?.text || "—"}</span>
      </td>
      <td className="uniforms-row-actions">
        <BotaoIcone rotulo="Visualizar detalhes" icone="ver" onClick={() => ctl.verDetalhes(p)} />
        <BotaoIcone rotulo="Editar período" icone="editar" destaque onClick={() => ctl.editar(p)} />
        {!t.decision && t.status !== "Cancelado" ? (
          <>
            <BotaoIcone rotulo="Aprovar Continuidade" icone="ok" destaque onClick={() => ctl.pedirDecisao(p, true)} />
            <BotaoIcone rotulo="Não aprovar continuidade" icone="proibido" onClick={() => ctl.pedirDecisao(p, false)} />
          </>
        ) : null}
        {t.decision === "aprovado" && p.status === "CANDIDATO" ? (
          <BotaoIcone
            rotulo={R.rotuloDoLink(p)}
            icone="link"
            destaque
            onClick={() => site().CicluzExams?.linkDialog(p.id)}
          />
        ) : null}
      </td>
    </tr>
  );
}

/** Janela aberta (detalhes ou confirmação da decisão), no fim do <body> como a antiga. */
function JanelaDoPeriodo({ ctl }: { ctl: ControlePeriodo }) {
  const { janela } = useLoja(ctl.loja);
  if (!janela) return null;
  const { p } = janela;
  const info = ctl.P.trialInfo(p);
  if (janela.tipo === "detalhes")
    return (
      <Janela titulo={"Período de teste — " + p.name} aoFechar={ctl.fecharJanela}>
        <dl className="profiles-info">
          {R.detalhes(p, info).map(([k, v]) => (
            <Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </Fragment>
          ))}
        </dl>
      </Janela>
    );
  const { aprovado } = janela;
  const cedo = info && (info.kind === "running" || info.kind === "waiting") ? info.text : null;
  return (
    <Janela
      titulo={aprovado ? "Aprovar continuidade?" : "Não aprovar continuidade?"}
      salvar={() => ctl.decidir(p, aprovado)}
      rotuloSalvar={aprovado ? "Aprovar Continuidade" : "Confirmar não aprovação"}
      aoFechar={ctl.fecharJanela}
      depois={() => ctl.depoisDaDecisao(p, aprovado)}
    >
      <p className="uniforms-confirm-text">{R.textoDaDecisao(aprovado, p, cedo)}</p>
    </Janela>
  );
}
