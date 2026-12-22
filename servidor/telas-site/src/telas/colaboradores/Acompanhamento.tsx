import { useRef } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { CampoBusca, Tabela } from "../../componentes/Campos.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import type { ControleColaboradores } from "./controle.ts";
import * as R from "./regras.ts";

// Aba "Acompanhamento da admissão" (antes dist/collaborators.js): o seletor do candidato, o quadro com as etapas e a próxima ação,
// e a tabela dos candidatos em admissão. Nada aparece antes da primeira vez na aba (como renderTracking na antiga).

const NOTA =
  "Selecione um candidato para ver o progresso e a próxima etapa. Nada avança automaticamente quando há validações pendentes.";

export function Acompanhamento({ ctl }: { ctl: ControleColaboradores }) {
  const e = useLoja(ctl.loja);
  const { P } = ctl;
  const busca = useRef<HTMLInputElement>(null);
  const pessoas = P.get().people;
  const emAdmissao = e.acompanhou ? pessoas.filter(P.inAdmission) : [];
  return (
    <>
      <h3 className="uniforms-heading">Acompanhamento da admissão</h3>
      <p className="profiles-note">{NOTA}</p>
      <div className="form-fields uniforms-selector">
        <CampoBusca
          nome="Candidato"
          dicaBusca="Buscar candidato"
          classe="uniforms-wide"
          buscaRef={busca}
          aoBuscar={ctl.buscarCandidato}
          valor={e.candidato}
          aoEscolher={ctl.escolherCandidato}
        >
          {e.acompanhou ? (
            <>
              <option value="">Selecione o candidato</option>
              {R.candidatos(pessoas, e.candidato, e.buscaCandidato).map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </>
          ) : null}
        </CampoBusca>
      </div>
      <div className="people-track" ref={ctl.trilha}>
        {e.trilha ? <Trilha key={e.trilha} ctl={ctl} /> : null}
      </div>
      <p className="profiles-note" role="status">
        {e.aviso}
      </p>
      <h3 className="uniforms-heading">Candidatos em admissão</h3>
      <div className="uniforms-table-wrap">
        {!e.acompanhou ? null : emAdmissao.length ? (
          <Tabela cabecalho={["Candidato", ...P.stages(emAdmissao[0]!).map((s) => s.label), ""]}>
            {emAdmissao.map((p) => (
              <tr key={p.id} className={P.stages(p).some((s) => s.state === "attention") ? "is-attention" : undefined}>
                <td>{p.name}</td>
                {P.stages(p).map((s) => (
                  <td key={s.key}>
                    <span className={"pill " + (R.PILL_DA_ETAPA[s.state] || "")}>{s.text}</span>
                  </td>
                ))}
                <td className="uniforms-row-actions">
                  <BotaoIcone
                    rotulo={"Ver acompanhamento de " + p.name}
                    icone="ver"
                    onClick={() => ctl.verAcompanhamento(p)}
                  />
                </td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <p className="profiles-empty">Nenhum candidato em admissão. Inicie pelo Cadastro Simples.</p>
        )}
      </div>
    </>
  );
}

/** Quadro do candidato escolhido (renderTrack): o aviso de prazo, as etapas (nó do site), a próxima etapa e as ações. */
function Trilha({ ctl }: { ctl: ControleColaboradores }) {
  const { P } = ctl;
  const p = P.byId(ctl.loja.ler().candidato);
  const proxima = useRef<HTMLParagraphElement>(null);
  useNosDoSite(
    () => [p ? P.stepper(p) : null],
    (nos) => proxima.current?.before(...nos),
  );
  if (!p) return <p className="profiles-empty">Nenhum candidato selecionado.</p>;
  const info = P.trialInfo(p);
  return (
    <>
      {info?.alert && !p.trial?.decision ? <p className="people-alert">{info.alert}</p> : null}
      <p className="people-next" ref={proxima}>
        {P.nextStep(p)}
      </p>
      <ProximosPassos ctl={ctl} p={p} />
    </>
  );
}

/** Ações da etapa atual (nextActions): uma por etapa e "Visualizar ficha"; sem etapa pendente, só "Visualizar Colaborador". */
export function ProximosPassos({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const atual = ctl.P.stages(p).find((x) => x.state !== "done" && x.state !== "legacy");
  if (!atual)
    return (
      <div className="people-banner-tools">
        <Botao onClick={() => ctl.abrirFicha(p.id)}>Visualizar Colaborador</Botao>
      </div>
    );
  const w = site();
  const emAndamento = atual.state === "progress";
  return (
    <div className="people-banner-tools">
      {atual.key === "simple" ? <Botao onClick={() => ctl.P.editSimple(p.id)}>Abrir Cadastro Simples</Botao> : null}
      {atual.key === "trial" ? (
        <Botao onClick={() => w.showTrial?.({ personId: p.id })}>
          {atual.state === "attention" ? "Registrar decisão do Período de Teste" : "Abrir Período de Teste"}
        </Botao>
      ) : null}
      {atual.key === "exam" ? (
        <Botao
          onClick={() =>
            emAndamento
              ? w.showExamsResult?.({ personId: p.id })
              : w.showExams?.({ personId: p.id, type: "ADMISSIONAL" })
          }
        >
          {emAndamento ? "Registrar Resultado no Exame Admissional" : "Agendar Exame Admissional"}
        </Botao>
      ) : null}
      {atual.key === "complete" && !p.complete?.token ? (
        <Botao onClick={() => ctl.gerarLink(p)}>Gerar Link de Cadastro Completo</Botao>
      ) : null}
      {atual.key === "complete" && p.complete?.token ? (
        <>
          <Botao onClick={() => ctl.P.openComplete(p.id)}>Abrir Cadastro Completo</Botao>
          <Botao secundario onClick={() => void ctl.copiarLink(p)}>
            Copiar Link
          </Botao>
        </>
      ) : null}
      {atual.key === "active" ? (
        <Botao onClick={() => ctl.pedirAtivacao(p, ctl.refazerTrilha)}>Ativar Colaborador</Botao>
      ) : null}
      <Botao secundario onClick={() => ctl.abrirFicha(p.id)}>
        Visualizar ficha
      </Botao>
    </div>
  );
}
