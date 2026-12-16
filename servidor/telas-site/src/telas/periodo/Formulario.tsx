import { useLayoutEffect, useRef } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { Campo, Data, Nota, Quadro } from "../../componentes/Etapas.tsx";
import { GuiaEmEtapas } from "../../componentes/GuiaEmEtapas.tsx";
import { Blocos } from "../clientes/pecas.tsx";
import type { Secao } from "../clientes/regras.ts";
import type { ControlePeriodo, EstadoPeriodo } from "./controle.ts";
import * as R from "./regras.ts";

// Lançamento do Período de Teste em etapas (Marco, 16/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página
// só"; o molde de DES - Exames Ocupacionais, componentes/GuiaEmEtapas.tsx): Candidato · Datas e situação · Revisar e salvar, com o anel
// e Voltar · Cancelar · Avançar. Raiz React própria no <form>, porque o site o leva para a janela de edição e o devolve ao fechar. A
// decisão do DP não fica aqui: é registrada na janela do período (tocar na linha da lista).

export function Formulario({ ctl }: { ctl: ControlePeriodo }) {
  const e = useLoja(ctl.loja);
  const p = e.candidato ? ctl.P.byId(e.candidato) : undefined;
  return (
    <GuiaEmEtapas
      form={ctl.form}
      etapas={R.ETAPAS}
      rotuloDoAnel="Etapas do período de teste"
      passo={e.passo}
      podeIr={ctl.podeIr}
      irPara={ctl.irPara}
      avancar={ctl.avancar}
      cancelar={() => {
        ctl.resetar();
        ctl.mudar({ aviso: "Lançamento descartado." });
      }}
      salvando={e.salvando}
      salvarSempre={!!p?.trial}
      pintura={e.versao + "/" + e.candidato + "/" + e.inicio + "/" + e.fim}
      erro={e.erro}
      aviso={e.aviso}
    >
      {[
        <EtapaCandidato key="candidato" ctl={ctl} e={e} p={p} />,
        <EtapaDatas key="datas" ctl={ctl} e={e} p={p} />,
        <EtapaRevisao key="revisao" ctl={ctl} e={e} p={p} />,
      ]}
    </GuiaEmEtapas>
  );
}

type PropsDaEtapa = { ctl: ControlePeriodo; e: EstadoPeriodo; p: Pessoa | undefined };

function EtapaCandidato({ ctl, e, p }: PropsDaEtapa) {
  const funcao = useRef<HTMLInputElement>(null);
  // Campo só de leitura: o valor vai pela propriedade (como no antigo), não pelo atributo que o React gravaria.
  useLayoutEffect(() => {
    if (funcao.current) funcao.current.value = R.funcaoETurno(p);
  });
  return (
    <Quadro titulo="Candidato">
      <Campo rotulo="Colaborador *" iconeDe="Colaborador">
        <select value={e.candidato} onChange={(ev) => ctl.escolherCandidato(ev.currentTarget.value)}>
          {R.opcoesDeCandidato(ctl.P, ctl.P.get().people, e.candidato, "").map((o, i) => (
            <option key={i + o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Função e turno" iconeDe="Cargo">
        <input ref={funcao} readOnly tabIndex={-1} placeholder="Selecione o candidato" />
      </Campo>
      <Nota>Aparecem só os candidatos com exame admissional APTO e ainda sem decisão do DP.</Nota>
    </Quadro>
  );
}

function EtapaDatas({ ctl, e, p }: PropsDaEtapa) {
  const { campos } = ctl;
  const dias = useRef<HTMLInputElement>(null);
  const prazo = R.prazoDoFormulario(ctl.P, p, e.inicio, e.fim, e.situacao, hoje());
  const ref = p?.sector ? site().CicluzPaymentRefs?.current(p.sector, "trial") : null;
  useLayoutEffect(() => {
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
      <Quadro titulo="Datas do teste">
        <Data rotulo="Data de início do teste *" campo={campos.inicio} />
        <Data rotulo="Data final do teste *" campo={campos.fim} />
        <Campo rotulo="Quantidade de dias" iconeDe="Quantidade">
          <input ref={dias} readOnly tabIndex={-1} placeholder="Calculado pelas datas" />
        </Campo>
        <p className={"compras-largo occurrences-period" + (prazo.classe ? " " + prazo.classe : "")} aria-live="polite">
          {prazo.aviso}
        </p>
        <Nota visivel={!!p}>{R.referenciaDePagamento(p, ref, site().CicluzUniformUI!.money)}</Nota>
      </Quadro>
      <Quadro titulo="Situação e observações">
        <Campo rotulo="Status do período de teste *" iconeDe="Situação">
          <select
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
        </Campo>
        <Campo rotulo="Observações" iconeDe="Observação">
          <textarea ref={campos.observacoes} rows={3} maxLength={500} />
        </Campo>
      </Quadro>
    </>
  );
}

/** Revisar e salvar: os blocos de cada etapa com o Editar que leva a ela (a mesma revisão do Novo cliente). */
function EtapaRevisao({ ctl, e, p }: PropsDaEtapa) {
  const prazo = R.prazoDoFormulario(ctl.P, p, e.inicio, e.fim, e.situacao, hoje());
  const secoes: Secao[] = [
    [
      R.ETAPAS[R.ETAPA.candidato],
      [
        ["Colaborador", p?.name || ""],
        ["Função e turno", R.funcaoETurno(p)],
      ],
    ],
    [
      R.ETAPAS[R.ETAPA.datas],
      [
        ["Início", e.inicio ? dataBR(e.inicio) : ""],
        ["Fim", e.fim ? dataBR(e.fim) : ""],
        ["Quantidade de dias", R.textoDosDias(prazo.dias)],
        ["Status", e.situacao],
        ["Observações", ctl.campos.observacoes.current?.value.trim() || ""],
      ],
    ],
  ];
  return (
    <>
      <Blocos
        secoes={secoes}
        aoEditar={(titulo) => {
          const i = R.ETAPAS.indexOf(titulo as (typeof R.ETAPAS)[number]);
          return i >= 0 ? () => ctl.irPara(i) : null;
        }}
      />
      <Nota>
        {p?.trial?.decision
          ? R.textoDaDecisaoRegistrada(p)
          : "A decisão do DP é registrada ao final do prazo: toque no período na lista e use Aprovar ou Não aprovar continuidade."}
      </Nota>
    </>
  );
}
