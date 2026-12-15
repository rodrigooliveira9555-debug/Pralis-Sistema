import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import type { ControleExames } from "./controle.ts";
import { Quadro } from "./pecas.tsx";
import { Previa } from "./Previa.tsx";
import * as R from "./regras.ts";
import type { GuiaDeExame } from "./tipos.ts";

// Etapa 5 da guia, "Revisar e enviar": a guia como vai sair (com o Editar de cada etapa, que leva a ela) e a mensagem do WhatsApp.
// Salvar e Salvar e enviar ficam no rodapé (Formulario.tsx).

const SEM_MENSAGEM = "Preencha tipo de exame, unidade, dia e hora (HH:MM) para montar a mensagem.";

export function EtapaRevisao({ ctl, g }: { ctl: ControleExames; g: GuiaDeExame }) {
  const PH = site().CicluzPhoneBR!;
  const u = ctl.unidade(g.unit);
  const m = ctl.mensagem(g);
  const nome = ctl.P.byId(g.personId)?.name || "";
  // O resumo de cada etapa, com o Editar que leva a ela (como a Revisão do Novo cliente).
  const resumo: [number, string][] = [
    [R.ETAPA.pessoa, [nome || "Sem colaborador", g.type ? R.rotuloDoTipo(g.type) : "sem tipo"].join(" · ")],
    [R.ETAPA.empresa, g.company.name || "Sem empresa"],
    [
      R.ETAPA.clinica,
      [u ? u.clinic.name + " — " + u.label : "Sem clínica", g.date ? dataBR(g.date) : "", g.time]
        .filter(Boolean)
        .join(" · ") +
        " · " +
        g.scheduleStatus,
    ],
    [R.ETAPA.responsavel, g.referrer.name || "Sem responsável informado"],
  ];
  return (
    <>
      <Quadro titulo="Conferir antes de salvar">
        {resumo.map(([etapa, texto]) => (
          <div key={etapa} className="compras-campo exames-revisao-linha">
            <span className="compras-rotulo">{R.ETAPAS[etapa]}</span>
            <span className="exames-revisao-texto">{texto}</span>
            <button
              className="btn ghost"
              type="button"
              aria-label={"Editar " + R.ETAPAS[etapa]}
              onClick={() => ctl.irPara(etapa)}
            >
              Editar
            </button>
          </div>
        ))}
      </Quadro>
      <Quadro titulo="Pré-visualização da guia">
        <div className="compras-largo exams-guide" aria-label="Pré-visualização da guia">
          <Previa e={g} u={u} nome={nome} assinatura={ctl.imagemDaAssinatura()} />
        </div>
      </Quadro>
      <Quadro titulo="Mensagem para o colaborador">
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
      </Quadro>
    </>
  );
}
