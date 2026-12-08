import { Fragment } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePeriodo } from "./controle.ts";
import * as R from "./regras.ts";

// Corpo do Período de Teste (antes dist/trial.js): a explicação, os alertas de prazo, o quadro do histórico e as janelas de detalhes
// e de decisão. O formulário não está aqui: tem raiz própria (Formulario.tsx) e o montar o põe entre os alertas e o histórico.

const NOTA =
  "Etapa de acompanhamento definida pelo DP, entre o Exame Admissional (APTO) e o Cadastro Completo com Dependente. Não gera contrato de experiência, folha, vínculo ou descontos. O prazo encerrado não aprova o candidato: a decisão é sempre do DP.";
const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso. Sem esse acesso, quem tem exame APTO não aparece para o período de teste.';
const QUADRO = "Lançamento de Período de Teste";
const DICA_NOVO = "Registrar período de teste de um candidato";

export function PeriodoTela({ ctl }: { ctl: ControlePeriodo }) {
  const { P } = ctl;
  useLoja(ctl.loja);
  return (
    <>
      <div className="form-note">{NOTA}</div>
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
      </div>
      <Historico ctl={ctl} />
      <JanelaDoPeriodo ctl={ctl} />
    </>
  );
}

/** Quadro do histórico, com o HTML de CicluzUniformUI.quadroHistorico (dist/compras/ui.js: secao, botaoTitulo, pontaDaLista). */
function Historico({ ctl }: { ctl: ControlePeriodo }) {
  const { P } = ctl;
  const todos = P.get().people.filter((p) => p.trial);
  const n = todos.length;
  const contagem = n + (n === 1 ? " lançamento" : " lançamentos");
  return (
    <div className="uniforms-history">
      <section className="compras-secao">
        <div className="compras-secao-cab">
          <h3>
            <button
              className="btn compras-titulo-botao"
              type="button"
              title={DICA_NOVO}
              aria-label={DICA_NOVO}
              onClick={ctl.novo}
            >
              {QUADRO}
              <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </h3>
          <span className="compras-secao-ponta">
            <span className="compras-contagem" role="img" aria-label={contagem} title={contagem}>
              {n}
            </span>
          </span>
        </div>
        <p className="profiles-note" role="status">
          {R.fraseDoHistorico(n)}
        </p>
        <div className="uniforms-table-wrap">
          {n ? (
            <Tabela cabecalho={["Candidato", "Cargo", "Início", "Fim", "Dias", "Status", "Prazo", "Ações"]}>
              {R.ordenar(todos).map((p) => (
                <Linha key={p.id} ctl={ctl} p={p} />
              ))}
            </Tabela>
          ) : null}
        </div>
      </section>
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
      <td className="uniforms-num">{String(t.days)}</td>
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
