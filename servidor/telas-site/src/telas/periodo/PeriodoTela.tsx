import { Fragment, useState } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import { Barra, Mostrar } from "../pessoas/Pecas.tsx";
import * as RP from "../pessoas/regras.ts";
import type { ControlePeriodo } from "./controle.ts";
import { SecaoExperiencia } from "./Experiencia.tsx";
import { experiencias } from "./experiencia.ts";
import { ParaFazerAgora } from "./ParaFazer.tsx";
import * as R from "./regras.ts";

// Corpo do Período de Teste (antes dist/trial.js). Desde 16/12/2026 (Marco: "muita informação em todas as páginas", "trabalhar por
// etapa"; o molde de DES - Exames Ocupacionais), em duas abas, uma coisa por vez: Períodos (o que fazer agora e a lista, em que cada
// período abre com as ações dele) e Contrato de experiência (os prazos de cada contrato). Antes: explicação fixa, resumo de seis
// números, avisos soltos e tabela de oito colunas com até cinco botões de ícone por linha. O formulário não está aqui: tem raiz
// própria (Formulario.tsx) e abre na janela de edição em três etapas.

const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso. Sem esse acesso, quem tem exame APTO não aparece para o período de teste.';
/** O aviso do fim da experiência muda aqui (15/12/2026, antes na tela DES - Parâmetros do DP): no fim da página, fora das abas. */
const GRUPOS_PARAMETRO = ["experiencia"] as const;

type Aba = "periodos" | "experiencia";
const ABAS: readonly (readonly [Aba, string])[] = [
  ["periodos", "Períodos"],
  ["experiencia", "Contrato de experiência"],
];

export function PeriodoTela({ ctl }: { ctl: ControlePeriodo }) {
  const { P } = ctl;
  const { aviso } = useLoja(ctl.loja);
  const [aba, setAba] = useState<Aba>("periodos");
  const todos = P.get().people.filter((p) => p.trial);
  const r = RP.resumoDoPeriodo(todos, (p) => P.trialInfo(p), hoje());
  const avisoDias = P.avisoExperiencia();
  const exp = experiencias(P.get().people, hoje(), avisoDias);
  return (
    <>
      <Abas
        prefixo="periodo"
        rotulo="Período de Teste"
        abas={ABAS}
        atual={aba}
        aoTrocar={setAba}
        classe="exames-abas"
      />
      <PainelDaAba prefixo="periodo" chave="periodos" atual={aba}>
        {/* O que o lançamento ou a decisão acabou de gravar (com o lançamento aberto, o aviso aparece dentro dele). */}
        <p className="profiles-note exames-aviso" role="status">
          {ctl.form.hidden ? aviso : ""}
        </p>
        {P.podeVerSaude() ? null : <p className="people-alert">{SEM_SAUDE}</p>}
        <ParaFazerAgora ctl={ctl} exp={exp} />
        <Lista ctl={ctl} todos={todos} r={r} />
      </PainelDaAba>
      <PainelDaAba prefixo="periodo" chave="experiencia" atual={aba}>
        <SecaoExperiencia linhas={exp} avisoDias={avisoDias} />
      </PainelDaAba>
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

/** A lista dos períodos registrados (aba Períodos), com o "Mostrar"; cada período é uma linha que abre o período. */
function Lista({ ctl, todos, r }: { ctl: ControlePeriodo; todos: Pessoa[]; r: RP.ResumoPeriodo }) {
  const [filtro, setFiltro] = useState<RP.FiltroPeriodo>("todos");
  const n = todos.length;
  const lista = RP.filtrarPeriodo(R.ordenar(todos), filtro, r);
  return (
    <div className="uniforms-history">
      <QuadroHistorico
        rotulo="Lançamento de Período de Teste"
        dica="Registrar período de teste de um candidato"
        aoNovo={ctl.novo}
        total={n}
      >
        <p className="profiles-note" role="status">
          {R.fraseDoHistorico(n)}
        </p>
        {n > 1 ? (
          <div className="form-fields uniforms-selector exames-filtros">
            <Mostrar
              rotulo="Mostrar"
              valor={filtro}
              opcoes={MOSTRAR.map((o) => ({ ...o, total: RP.filtrarPeriodo(todos, o.valor, r).length }))}
              aoMudar={setFiltro}
            />
          </div>
        ) : null}
        {!n ? (
          <div className="compras-vazio exames-vazio">
            <b>Nenhum período de teste registrado.</b>
            <p>
              Depois do exame admissional APTO, toque em Lançamento de Período de Teste e siga as etapas (candidato,
              datas e revisão). Ao final do prazo, toque no período aqui para registrar a decisão do DP.
            </p>
          </div>
        ) : lista.length ? (
          <div className="compras-lista exames-lista" role="group" aria-label="Períodos de teste registrados">
            {lista.map((p) => (
              <LinhaDoPeriodo key={p.id} ctl={ctl} p={p} />
            ))}
          </div>
        ) : (
          <div className="compras-vazio exames-vazio">
            <b>Nenhum período com este filtro.</b>
            <button className="btn secondary" type="button" onClick={() => setFiltro("todos")}>
              Mostrar todos
            </button>
          </div>
        )}
      </QuadroHistorico>
    </div>
  );
}

/** Uma linha por período: o cargo, as datas e os dias passados em barra; o status e o prazo na ponta. Tocar abre o período. */
function LinhaDoPeriodo({ ctl, p }: { ctl: ControlePeriodo; p: Pessoa }) {
  const t = p.trial!;
  const i = ctl.P.trialInfo(p);
  const aberto = !t.decision && t.status !== "Cancelado";
  const feitos = RP.diasPassados(t, hoje());
  return (
    <LinhaLista
      icone="calendario"
      titulo={p.name}
      rotulo={R.rotuloDaLinha(p, i?.text || "") + (aberto ? ", " + feitos + " de " + t.days + " dias" : "")}
      aoClicar={() => ctl.verDetalhes(p)}
      texto={
        <>
          {R.textoDaLinha(p)}
          {aberto ? (
            <Barra
              feitos={feitos}
              total={t.days}
              rotulo={"Dias do período de teste de " + p.name}
              texto={feitos + " de " + t.days}
            />
          ) : (
            " · " + R.textoDosDias(t.days)
          )}
        </>
      }
      direita={
        <span className="exames-linha-pilulas">
          <span className={"pill " + R.PILL[t.status]}>{t.status}</span>
          {aberto && i && !i.text.startsWith(t.status) ? (
            <span className={"pill " + (R.PILL_DO_PRAZO[i.kind] || "")}>{i.text}</span>
          ) : null}
        </span>
      }
    />
  );
}

/** As ações do período, por extenso (antes, ícones em cada linha da tabela). */
function acoesDoPeriodo(ctl: ControlePeriodo, p: Pessoa) {
  const t = p.trial!;
  const acoes: { rotulo: string; fazer: () => void; destaque?: boolean }[] = [];
  if (!t.decision && t.status !== "Cancelado")
    acoes.push(
      { rotulo: "Aprovar Continuidade", fazer: () => ctl.pedirDecisao(p, true), destaque: true },
      { rotulo: "Não aprovar continuidade", fazer: () => ctl.pedirDecisao(p, false) },
    );
  if (t.decision === "aprovado" && p.status === "CANDIDATO")
    acoes.push({ rotulo: R.rotuloDoLink(p), fazer: () => site().CicluzExams?.linkDialog(p.id), destaque: true });
  acoes.push({ rotulo: "Editar período", fazer: () => ctl.editar(p) });
  return acoes;
}

/** Janela aberta: o período (dados e ações) ou a confirmação da decisão. A key troca de janela (o dialog abre de novo). */
function JanelaDoPeriodo({ ctl }: { ctl: ControlePeriodo }) {
  const { janela } = useLoja(ctl.loja);
  if (!janela) return null;
  const { p } = janela;
  const info = ctl.P.trialInfo(p);
  if (janela.tipo === "detalhes")
    return (
      <Janela key={"detalhes-" + p.id} titulo={"Período de teste — " + p.name} aoFechar={ctl.fecharJanela}>
        <p className="profiles-note">{info?.alert || (info ? "Prazo: " + info.text : p.trial!.status)}</p>
        <div className="exames-acoes" role="group" aria-label={"O que fazer com o período de teste de " + p.name}>
          {acoesDoPeriodo(ctl, p).map((a) => (
            <button key={a.rotulo} type="button" className={"btn" + (a.destaque ? "" : " secondary")} onClick={a.fazer}>
              {a.rotulo}
            </button>
          ))}
        </div>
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
      key={"decidir-" + p.id + aprovado}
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
