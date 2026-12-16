import { useLayoutEffect, useRef } from "react";
import { Nota, Quadro } from "../../componentes/Etapas.tsx";
import { Blocos } from "../clientes/pecas.tsx";
import {
  DEPENDENTE,
  ENDERECO,
  ETAPAS,
  IDENTIFICACAO,
  MARCAS,
  ORIGEM,
  OUTROS_DOCUMENTOS,
  TEM_DEPENDENTES,
} from "./campos.ts";
import type { ControleCompleto, EstadoCompleto } from "./controle.ts";
import { linhasDe, type DadosDoCompleto } from "./dados.ts";
import { CampoDoCompleto, Documento } from "./Pecas.tsx";

// As seis etapas do Cadastro Completo. Os textos de ajuda são os de antes; a etapa 1 antiga (CPF e dados pessoais, 16 campos) virou
// Identificação (o documento e quem é) e Origem e família.

const campos = (defs: typeof IDENTIFICACAO, prefixo: string) =>
  defs.map((c) => <CampoDoCompleto key={c.chave} c={c} prefixo={prefixo} />);

/**
 * O aviso da tela, a faixa da pessoa vinculada e a escolha do Cadastro Simples (nós do people.js) vão para a primeira etapa: o cartão
 * de etapas fica logo abaixo do cabeçalho, como nas outras telas do molde. O people.js continua cuidando deles.
 */
function DoPeople() {
  const caixa = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const vista = caixa.current?.closest("#cadastro-completo");
    const nos = [".form-note:not(.people-complete-banner)", ".people-complete-banner", ".people-complete-pickbox"]
      .map((q) => vista?.querySelector<HTMLElement>(q))
      .filter((n): n is HTMLElement => !!n);
    caixa.current?.append(...nos);
  }, []);
  return <div className="compras-largo completo-vinculo" ref={caixa} />;
}

export const EtapaIdentificacao = () => (
  <>
    <DoPeople />
    <Documento
      titulo="Documento de identificação"
      ajuda="Primeiro, fotografe ou anexe o documento: escolha o tipo; a câmera tira frente e verso. Nome, CPF e data de nascimento são preenchidos abaixo; confira antes de seguir."
      tipos={["CPF", "RG", "CNH"]}
      frenteVerso
    />
    <Quadro titulo="Dados pessoais">{campos(IDENTIFICACAO, "pessoais.")}</Quadro>
  </>
);

export const EtapaOrigem = () => <Quadro titulo="Origem e família">{campos(ORIGEM, "pessoais.")}</Quadro>;

export const EtapaEndereco = () => (
  <>
    <Documento
      titulo="Comprovante de residência"
      ajuda="Primeiro, fotografe ou anexe o comprovante. Confira o endereço sugerido e complete o que faltar."
    />
    <Quadro titulo="Endereço e contato">{campos(ENDERECO, "endereco.")}</Quadro>
  </>
);

export const EtapaOutros = () => (
  <>
    <Nota>O documento de origem lista estes itens como opcionais. A leitura e o envio ainda não estão conectados.</Nota>
    {OUTROS_DOCUMENTOS.map((n) => (
      <Documento key={n} titulo={n} ajuda="Fotografe ou anexe este documento quando for necessário." />
    ))}
  </>
);

export function EtapaDependentes({ ctl, e }: { ctl: ControleCompleto; e: EstadoCompleto }) {
  return (
    <>
      <Quadro titulo="Dependentes">
        <CampoDoCompleto c={TEM_DEPENDENTES} prefixo="" />
        <Nota>{"Filhos informados: " + e.filhos}</Nota>
      </Quadro>
      <div className="compras-largo completo-dependentes" onChange={ctl.contarFilhos}>
        {e.dependentes.map((id, i) => (
          <fieldset key={id} className="compras-fieldset compras-largo dep-card">
            <legend>{"Dependente " + (i + 1)}</legend>
            <Documento
              titulo="Certidão de nascimento ou documento de identificação"
              ajuda="Fotografe primeiro; depois confira nome, nascimento e parentesco."
            />
            <Documento
              titulo="CPF do dependente"
              ajuda="Fotografe ou anexe quando aplicável; confira o número abaixo."
            />
            {campos(DEPENDENTE, "dep.")}
            <div
              className="compras-largo exam-comp-list"
              role="group"
              aria-label={"Dependente " + (i + 1) + " informado para"}
            >
              {MARCAS.map(([k, r]) => (
                <label key={k} className="exam-comp-item">
                  <input type="checkbox" name={"dep." + k} />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            <Nota>
              Conforme a finalidade e a idade, poderão ser necessários outros comprovantes, como vacinação e frequência
              escolar. Regras pendentes de confirmação.
            </Nota>
            <div className="compras-largo completo-dependente-acoes">
              <button className="btn ghost" type="button" onClick={() => ctl.remover(id)}>
                {"Remover dependente " + (i + 1)}
              </button>
            </div>
          </fieldset>
        ))}
      </div>
      <div className="compras-largo completo-dependente-acoes">
        <button className="btn secondary" type="button" id="add-dependent" onClick={ctl.acrescentar}>
          + Adicionar dependente
        </button>
      </div>
      <Nota>
        A documentação varia conforme parentesco, idade e finalidade. As exigências precisam de confirmação antes do uso
        real.
      </Nota>
    </>
  );
}

type Secao = [string, [string, string][]];
function secoes(d: DadosDoCompleto): Secao[] {
  const deps: [string, string][] = d.dependentes.map((x, i) => [
    "Dependente " + (i + 1),
    [x["nome"], x["parentesco"]].filter(Boolean).join(" · ") || "—",
  ]);
  return [
    [ETAPAS[0], linhasDe(IDENTIFICACAO, d.pessoais)],
    [ETAPAS[1], linhasDe(ORIGEM, d.pessoais)],
    [ETAPAS[2], linhasDe(ENDERECO, d.endereco)],
    [
      ETAPAS[4],
      [...(d.temDependentes ? ([["Você tem dependentes?", d.temDependentes]] as [string, string][]) : []), ...deps],
    ],
  ];
}

/** Revisar e salvar: o que foi preenchido, por etapa, com "Editar" em cada bloco (a revisão do Novo cliente). */
export function EtapaRevisao({ ctl, e }: { ctl: ControleCompleto; e: EstadoCompleto }) {
  if (!e.revisao) return null;
  return (
    <Blocos
      secoes={secoes(e.revisao)}
      aoEditar={(titulo) => {
        const i = ETAPAS.indexOf(titulo as (typeof ETAPAS)[number]);
        return i >= 0 ? () => ctl.irPara(i) : null;
      }}
    />
  );
}
