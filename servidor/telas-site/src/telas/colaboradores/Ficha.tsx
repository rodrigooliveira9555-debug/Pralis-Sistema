import { memo, useEffect, useRef, useState } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { VerFicha } from "../../componentes/VerFicha.tsx";
import { ProximosPassos } from "./Acompanhamento.tsx";
import type { ControleColaboradores } from "./controle.ts";
import { Pasta } from "./Pasta.tsx";
import { Secao, Termos } from "./Pecas.tsx";
import { Documentos, Registros } from "./Registros.tsx";
import * as R from "./regras.ts";
import { ler as lerCompleto } from "../completo/api.ts";
import { linhas as linhasDoCompleto } from "../completo/dados.ts";
import { SecaoHorario } from "../horarios/SecaoHorario.tsx";

// Ficha individual (antes dist/collaborators.js, openFile): situação, ações, etapas da admissão, desligamento, dados pessoais (o
// Cadastro Completo vem do servidor ao abrir), dependentes, documentos, o horário e escala, as Documentações (nó pronto do site) e os
// registros das outras telas. É um retrato do momento em que abriu: memo, e o controle a remonta (key) a cada abertura, como a antiga.
// Desde 10/12/2026 (pedido do Marco) abre com a "pasta": um bloco por assunto, com a contagem, que leva à seção.

export const Ficha = memo(function Ficha({ ctl, id }: { ctl: ControleColaboradores; id: string }) {
  const { P } = ctl;
  const p = P.byId(id);
  const etapas = useRef<HTMLHeadingElement>(null);
  const horario = useRef<HTMLElement>(null);
  const w = site();
  const registrado = !!p && (p.status === "ATIVO" || p.status === "INATIVO");
  useNosDoSite(
    () => [p ? P.stepper(p) : null],
    (nos) => etapas.current?.after(...nos),
  );
  useNosDoSite(
    () => (p && registrado ? [w.CicluzDocuments?.section(p)] : []),
    (nos) => horario.current?.after(...nos),
  );
  if (!p) return null;
  const [st, sc] = R.situacao(p);
  const tr = p.trial;
  const ti = P.trialInfo(p);
  const dm = p.dismissal;
  const exameDoDesligamento =
    dm?.status === "concluido" ? P.get().exams.find((e) => e.id === dm.examId) : P.dismissalExams(p)[0];
  return (
    <>
      <div className="people-file-top">
        <span className={"pill " + sc}>{st}</span>
        <span className="profiles-note">{p.demo ? "Colaborador demonstrativo" : P.nextStep(p)}</span>
        {P.inDismissal(p) ? <span className="pill p-yellow">Desligamento em andamento</span> : null}
      </div>
      <div className="people-banner-tools">
        <Botao secundario onClick={ctl.voltar}>
          ← Voltar à lista
        </Botao>
        {p.status === "ATIVO" || dm ? (
          <Botao secundario onClick={() => w.showDismissal?.({ personId: p.id })}>
            {dm ? "Abrir desligamento" : "Desligar colaborador"}
          </Botao>
        ) : null}
        {registrado ? (
          <>
            <Botao onClick={() => w.CicluzOccurrences?.show({ collaboratorId: p.id })}>Registrar Ocorrência</Botao>
            <Botao onClick={() => w.showUniforms?.("launch", { collaboratorId: p.id })}>Registrar Uniforme</Botao>
            <Botao secundario onClick={() => w.showExams?.({ personId: p.id })}>
              Agendar Exame
            </Botao>
          </>
        ) : (
          <ProximosPassos ctl={ctl} p={p} />
        )}
        {!p.demo ? (
          <Botao secundario onClick={() => P.editSimple(p.id)}>
            Editar Cadastro Simples
          </Botao>
        ) : null}
        {R.podeAtivar(P, p) ? <Botao onClick={() => ctl.pedirAtivacao(p)}>Ativar Colaborador</Botao> : null}
      </div>
      <Pasta ctl={ctl} p={p} />
      <section className="profiles-section">
        <h3 ref={etapas}>Etapas de admissão</h3>
        {ti?.alert && !tr?.decision ? <p className="people-alert">{ti.alert}</p> : null}
        {p.interview ? (
          <>
            <h4 className="people-subtitle">Entrevista</h4>
            <Termos linhas={R.entrevista(p)} />
          </>
        ) : null}
        {tr ? (
          <>
            <h4 className="people-subtitle">Período de Teste</h4>
            <Termos linhas={R.periodoDeTeste(p, ti?.text)} />
          </>
        ) : null}
      </section>
      {dm && dm.status !== "cancelado" ? (
        <Secao titulo="Desligamento">
          <Termos linhas={R.desligamento(p, exameDoDesligamento)} />
        </Secao>
      ) : null}
      <DadosPessoais ctl={ctl} p={p} />
      <section className="profiles-section">
        <h3>Documentos</h3>
        <Documentos ctl={ctl} p={p} />
      </section>
      {registrado ? <SecaoHorario p={p} secao={horario} /> : null}
      <Registros ctl={ctl} p={p} />
    </>
  );
});

type Completo = { aviso: [string, string] } | { resumo: [string, string][]; dependentes: [string, string][][] };

const NAO_CONCLUIDO: Completo = {
  aviso: ["Cadastro Completo ainda não concluído.", "Disponível após o Cadastro Completo."],
};

/** Dados Pessoais e Dependentes: o Cadastro Simples e, só para quem edita colaboradores, o Cadastro Completo lido do servidor. */
function DadosPessoais({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const buscar = p.complete?.status === "concluido";
  const [completo, setCompleto] = useState<Completo>(
    buscar ? { aviso: ["Buscando o Cadastro Completo no servidor…", "Buscando no servidor…"] } : NAO_CONCLUIDO,
  );
  useEffect(() => {
    if (!buscar) return;
    let vivo = true;
    void lerCompleto(p.id).then((r) => {
      if (!vivo) return;
      if (!r.ok) return setCompleto({ aviso: [r.erro, r.erro] });
      const L = linhasDoCompleto(r.data.completo?.dados);
      setCompleto(L.resumo.length ? L : NAO_CONCLUIDO);
    });
    return () => {
      vivo = false;
    };
  }, [buscar, p.id]);
  return (
    <>
      <section className="profiles-section">
        <h3>Dados Pessoais</h3>
        <Termos linhas={R.dadosPessoais(p, ctl.cpf, ctl.telefone)} />
        <FichaDoPosto p={p} />
        <h4 className="people-subtitle">Cadastro Completo</h4>
        <div>
          {"aviso" in completo ? (
            <p className="profiles-note">{completo.aviso[0]}</p>
          ) : (
            <Termos linhas={completo.resumo} />
          )}
        </div>
      </section>
      <section className="profiles-section">
        <h3>Dependentes</h3>
        <div>
          {"aviso" in completo ? (
            <p className="profiles-note">{completo.aviso[1]}</p>
          ) : completo.dependentes.length ? (
            completo.dependentes.map((linhas, i) => <Dependente key={i} n={i + 1} linhas={linhas} />)
          ) : (
            <p className="profiles-note">Nenhum dependente informado.</p>
          )}
        </div>
      </section>
    </>
  );
}

/** A ficha que a pessoa herda pelo posto (ESP §1): a da vaga, quando ela tem ficha própria, ou a do cargo. Abre na Ficha de Cargos. */
function FichaDoPosto({ p }: { p: Pessoa }) {
  const J = site().CicluzJobCards;
  if (!p.postoId || !p.jobKey || !J) return null;
  const { propria } = J.daVaga(p.postoId, p.jobKey);
  const postoId = p.postoId;
  return (
    <div className="profiles-controls">
      <span className="profiles-note">{propria ? "Ficha desta vaga: própria." : "Ficha desta vaga: a do cargo."}</span>
      <VerFicha classe="btn secondary" abrir={(ainda) => J.abrirVaga(postoId, ainda)} />
    </div>
  );
}

const Dependente = ({ n, linhas }: { n: number; linhas: [string, string][] }) => (
  <>
    <h4 className="people-subtitle">{"Dependente " + n}</h4>
    <Termos linhas={linhas} />
  </>
);
