import { useState } from "react";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { dataBR } from "../../site/formato.ts";
import { Blocos } from "../clientes/pecas.tsx";
import type { Secao } from "../clientes/regras.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import type { ControleExames } from "./controle.ts";
import { mostrar, Nota, Quadro } from "./pecas.tsx";
import { Previa } from "./Previa.tsx";
import * as R from "./regras.ts";
import type { GuiaDeExame } from "./tipos.ts";

// Etapa 5 da guia, "Revisar e enviar": os blocos de cada etapa com o Editar que leva a ela (a mesma revisão do Novo cliente), a mensagem
// do WhatsApp e, num toque, a guia como vai sair. Salvar e Salvar e enviar ficam no rodapé (Formulario.tsx).

const SEM_MENSAGEM = "Preencha tipo de exame, unidade, dia e hora (HH:MM) para montar a mensagem.";
const data = (iso: string) => (iso ? dataBR(iso) : "");

/** O que a revisão mostra de cada etapa (só texto). */
function secoes(ctl: ControleExames, g: GuiaDeExame): Secao[] {
  const u = ctl.unidade(g.unit);
  const PH = site().CicluzPhoneBR!;
  const pessoa: [string, string][] = [
    ["Colaborador", ctl.P.byId(g.personId)?.name || ""],
    ["Tipo de exame", g.type ? R.rotuloDoTipo(g.type) : ""],
    [
      "Exames complementares",
      g.complementary === "SIM" ? g.complementaryList.join(", ") || "Sim, nenhum marcado" : g.complementary,
    ],
  ];
  const preparos = ctl.preparos(g);
  if (preparos.length) pessoa.push(["Preparo", preparos.map((p) => p.exame + ": " + p.preparo).join(" · ")]);
  if (g.change.jobName || g.change.sector)
    pessoa.push(["Troca de função", [g.change.jobName, g.change.sector].filter(Boolean).join(" · ")]);
  return [
    [R.ETAPAS[R.ETAPA.pessoa], pessoa],
    [
      R.ETAPAS[R.ETAPA.empresa],
      [
        ["Empresa", g.company.name],
        ["Autorizado por", g.company.authorizer],
        ["Telefone de quem autorizou", g.company.authorizerPhone ? PH.mask(g.company.authorizerPhone) : ""],
      ],
    ],
    [
      R.ETAPAS[R.ETAPA.clinica],
      [
        ["Clínica", u ? u.clinic.name + " — Unidade " + u.label : ""],
        ["Endereço", u ? u.address + " · " + u.city : ""],
        ["Dia e hora", [data(g.date), g.time].filter(Boolean).join(" às ")],
        ["Status do agendamento", g.scheduleStatus],
      ],
    ],
    [
      R.ETAPAS[R.ETAPA.responsavel],
      [
        ["Responsável", g.referrer.name],
        ["Data de encaminhamento", data(g.referrer.date)],
        ["Assinatura", ctl.imagemDaAssinatura() ? "Desenhada (demonstração)" : ""],
      ],
    ],
  ];
}

export function EtapaRevisao({ ctl, g }: { ctl: ControleExames; g: GuiaDeExame }) {
  const PH = site().CicluzPhoneBR!;
  const [verGuia, setVerGuia] = useState(false);
  const m = ctl.mensagem(g);
  const semTipos = useLoja(tiposDeExame.loja).carga === "falha";
  const etapaDe = (titulo: string) => R.ETAPAS.indexOf(titulo as (typeof R.ETAPAS)[number]);
  return (
    <>
      <Blocos
        secoes={secoes(ctl, g)}
        aoEditar={(titulo) => (etapaDe(titulo) >= 0 ? () => ctl.irPara(etapaDe(titulo)) : null)}
      />
      <Quadro titulo="Mensagem para o colaborador">
        <Nota visivel={semTipos}>
          O cadastro de DES - Tipos de Exame não carregou: a mensagem e a guia podem sair sem o preparo do exame.
        </Nota>
        <div className="compras-largo exams-message">
          <pre className="exams-message-text">{m || SEM_MENSAGEM}</pre>
          <small className="profiles-note">
            {m
              ? g.whatsapp && PH.valid(g.whatsapp)
                ? "Salvar e enviar abre o aplicativo para " +
                  PH.mask(g.whatsapp) +
                  " com a mensagem pronta; o envio é confirmado por você. CPF e RG não são incluídos."
                : "Sem WhatsApp válido do colaborador: Salvar e enviar abre o aplicativo para você escolher o contato. CPF e RG não são incluídos."
              : ""}
          </small>
        </div>
        <div className="compras-largo exames-linha-botoes">
          <button
            className="btn secondary"
            type="button"
            aria-expanded={verGuia}
            aria-controls="exames-previa-guia"
            onClick={() => setVerGuia(!verGuia)}
          >
            {verGuia ? "Esconder a guia" : "Ver a guia como vai sair"}
          </button>
        </div>
      </Quadro>
      <div
        id="exames-previa-guia"
        className="compras-largo exams-guide"
        aria-label="Pré-visualização da guia"
        style={mostrar(verGuia)}
      >
        <Previa
          e={g}
          u={ctl.unidade(g.unit)}
          nome={ctl.P.byId(g.personId)?.name || ""}
          assinatura={ctl.imagemDaAssinatura()}
          preparos={ctl.preparos(g)}
        />
      </div>
    </>
  );
}
