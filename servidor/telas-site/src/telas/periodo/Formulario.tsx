import { Fragment, useLayoutEffect, useRef } from "react";
import { site } from "../../site/globais.ts";
import { hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { CampoBusca, CampoData } from "../../componentes/Campos.tsx";
import type { ControlePeriodo } from "./controle.ts";
import * as R from "./regras.ts";

// Formulário do Período de Teste: raiz React própria no <form>, porque o site o leva para a janela de edição (openEditor) e o devolve
// ao fechar. Os filhos diretos do <form> são FIXOS: dist/people-header-pilot.js os move para dentro de .grupo-quadro na primeira vez
// que vê o formulário, e um nó movido não pode ser tirado nem posto pelo React. Só o conteúdo de dentro de cada um muda.

export function Formulario({ ctl }: { ctl: ControlePeriodo }) {
  const { P, campos } = ctl;
  const e = useLoja(ctl.loja);
  const p = e.candidato ? P.byId(e.candidato) : undefined;
  const prazo = R.prazoDoFormulario(P, p, e.inicio, e.fim, e.situacao, hoje());
  const ref = p?.sector ? site().CicluzPaymentRefs?.current(p.sector, "trial") : null;
  const funcao = useRef<HTMLInputElement>(null);
  const dias = useRef<HTMLInputElement>(null);

  // Campos só de leitura: o valor vai pela propriedade (como no antigo), não pelo atributo que o React gravaria.
  useLayoutEffect(() => {
    if (funcao.current) funcao.current.value = R.funcaoETurno(p);
    if (dias.current) dias.current.value = R.textoDosDias(prazo.dias);
  });
  // O foco que sai das observações não sobe para os ajudantes do site (como no antigo).
  useLayoutEffect(() => {
    const t = campos.observacoes.current;
    const parar = (ev: Event) => ev.stopPropagation();
    t?.addEventListener("focusout", parar);
    return () => t?.removeEventListener("focusout", parar);
  }, [campos]);

  return (
    <>
      <h3 className="uniforms-wide uniforms-heading" hidden>
        {e.titulo}
      </h3>
      <CampoBusca
        nome="Colaborador *"
        dicaBusca="Buscar candidato"
        buscaRef={campos.busca}
        aoBuscar={(busca) => ctl.mudar({ busca })}
        valor={e.candidato}
        aoEscolher={(id) => ctl.escolherCandidato(id)}
      >
        {R.opcoesDeCandidato(P, P.get().people, e.candidato, e.busca).map((o, i) => (
          <option key={i + o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </CampoBusca>
      <label>
        Função e turno
        <input ref={funcao} readOnly placeholder="Selecione o candidato" aria-label="Função e turno" />
      </label>
      <CampoData
        nome="Data de início do teste *"
        campo={{ ref: campos.inicio, iso: () => e.inicio }}
        aoDigitar={ctl.recalcular}
      />
      <CampoData
        nome="Data final do teste *"
        campo={{ ref: campos.fim, iso: () => e.fim }}
        aoDigitar={ctl.recalcular}
      />
      <label>
        Quantidade de dias
        <input ref={dias} readOnly placeholder="Calculado pelas datas" aria-label="Quantidade de dias" />
      </label>
      <p className="uniforms-wide profiles-note trial-pay-ref">
        {R.referenciaDePagamento(p, ref, site().CicluzUniformUI!.money)}
      </p>
      <label>
        Status do período de teste *
        <select
          aria-label="Status do período de teste"
          value={e.situacao}
          onChange={(ev) => {
            ctl.mudar({ situacao: ev.currentTarget.value });
            ctl.recalcular();
          }}
        >
          {R.SITUACOES.map((s) => (
            <option key={s} value={s} disabled={R.DA_DECISAO.has(s)}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <div className={"uniforms-wide occurrences-period" + (prazo.classe ? " " + prazo.classe : "")} aria-live="polite">
        {prazo.aviso}
      </div>
      <label className="uniforms-wide">
        Observações
        <textarea ref={campos.observacoes} rows={4} aria-label="Observações" />
      </label>
      <div className="uniforms-wide people-decision">
        {e.decisao ? (
          <Fragment key={e.decisao}>
            <span className="uniforms-enum-label">Decisão do DP</span>
            <Decisao ctl={ctl} />
          </Fragment>
        ) : null}
      </div>
      <p className="uniforms-wide profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="uniforms-wide profiles-note" role="status">
        {e.aviso}
      </p>
      <div className="uniforms-wide actions">
        <button className="btn ghost" type="button" onClick={ctl.resetar}>
          Cancelar
        </button>
        <button className="btn" type="submit" disabled={e.salvando}>
          Salvar
        </button>
      </div>
    </>
  );
}

/** Decisão do DP do candidato escolhido. Botões de texto com key pelo texto: o site põe o círculo com o ícone dentro deles. O
 * quadro inteiro (com o rótulo) é refeito nos mesmos momentos do antigo: o site marca o rótulo (compras-rotulo) só uma vez. */
function Decisao({ ctl }: { ctl: ControlePeriodo }) {
  const e = useLoja(ctl.loja);
  const p = e.candidato ? ctl.P.byId(e.candidato) : undefined;
  if (!p) return <p className="profiles-note">Selecione um candidato.</p>;
  if (p.trial?.decision) {
    const link = p.trial.decision === "aprovado" && p.status === "CANDIDATO" ? R.rotuloDoLink(p) : null;
    return (
      <>
        <p className="people-next">{R.textoDaDecisaoRegistrada(p)}</p>
        {link ? (
          <button key={link} className="btn" type="button" onClick={() => site().CicluzExams?.linkDialog(p.id)}>
            {link}
          </button>
        ) : null}
      </>
    );
  }
  if (!p.trial) return <p className="profiles-note">Salve o período de teste para registrar a decisão.</p>;
  return (
    <div className="people-banner-tools">
      <button className="btn" type="button" onClick={() => ctl.pedirDecisao(p, true)}>
        Aprovar Continuidade
      </button>
      <button className="btn secondary" type="button" onClick={() => ctl.pedirDecisao(p, false)}>
        Não aprovar continuidade
      </button>
    </div>
  );
}
