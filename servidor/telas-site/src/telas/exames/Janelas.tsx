import { useLayoutEffect, useRef, useState } from "react";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { BotaoRedondo } from "../../componentes/BotaoRedondo.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import { acoesDoExame } from "./Acoes.ts";
import type { ControleExames } from "./controle.ts";
import { ConferirAso, ReceberAso } from "./JanelasAso.tsx";
import { Previa } from "./Previa.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

// Janelas dos exames, das duas telas (dialog do site, como no antigo dist/exams.js): o exame (o que fazer com ele e a guia), o registro do
// resultado, o ASO (JanelasAso.tsx), a exclusão (ou o aviso de que o APTO não sai) e o link do Cadastro Completo.

const ICO = {
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  conversa: "M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9.5c0 3 2.5 5.5 5.5 5.5",
  email: "M3 6h18v12H3zM3 7l9 6 9-6",
  sms: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  abrir: "M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5",
};

export function JanelaDoExame({ ctl }: { ctl: ControleExames }) {
  const { janela } = useLoja(ctl.loja);
  // O preparo dos exames vem do cadastro: quando ele chega, a guia e a mensagem se refazem.
  useLoja(tiposDeExame.loja);
  if (!janela) return null;
  const fechar = ctl.fecharJanela;
  switch (janela.tipo) {
    case "detalhes": {
      const { x } = janela;
      const m = ctl.mensagem(x);
      return (
        <Janela titulo={"Exame — " + x.personName} aoFechar={fechar}>
          <p className="profiles-note">
            {R.rotuloDoTipo(x.type) +
              (x.date ? " · " + dataBR(x.date) + (x.time ? " " + x.time : "") : "") +
              " · " +
              x.scheduleStatus +
              " · " +
              x.result}
          </p>
          {/* O que se faz com o exame, por extenso (antes, ícones em cada linha da tabela). */}
          <div className="exames-acoes" role="group" aria-label={"O que fazer com o exame de " + x.personName}>
            {acoesDoExame(ctl, x, janela.tela).map((a) => (
              <button
                key={a.rotulo}
                type="button"
                className={"btn" + (a.perigo ? " ghost" : a.destaque ? "" : " secondary")}
                onClick={a.fazer}
              >
                {a.rotulo}
              </button>
            ))}
          </div>
          <Previa
            e={x}
            u={ctl.unidade(x.unit)}
            nome={ctl.P.byId(x.personId)?.name || ""}
            assinatura={ctl.assinaturaDe(x.id)}
            preparos={ctl.preparos(x)}
          />
          {m ? <pre className="exams-message-text">{m}</pre> : null}
        </Janela>
      );
    }
    case "resultado":
      return <Resultado key={janela.x.id} ctl={ctl} x={janela.x} />;
    case "receber-aso":
      return <ReceberAso key={janela.x.id} ctl={ctl} x={janela.x} />;
    case "conferir-aso":
      return <ConferirAso key={janela.x.id} ctl={ctl} x={janela.x} />;
    case "excluir": {
      const { x } = janela;
      return (
        <Janela
          titulo="Excluir exame?"
          salvar={() => ctl.excluir(x)}
          rotuloSalvar="Confirmar exclusão"
          aoFechar={fechar}
          depois={() => ctl.depoisDeExcluir(x)}
        >
          <p className="uniforms-confirm-text">
            {"O exame " +
              x.type +
              " de " +
              x.personName +
              (x.date ? " (" + dataBR(x.date) + ")" : "") +
              " será removido do histórico. Esta ação não pode ser desfeita."}
          </p>
        </Janela>
      );
    }
    case "proibido":
      return (
        <Janela titulo="Exclusão não permitida" aoFechar={fechar}>
          <p className="uniforms-confirm-text">
            {"Este exame APTO já liberou as próximas etapas de " +
              janela.x.personName +
              ". Para preservar o histórico da admissão, ele não pode ser excluído."}
          </p>
        </Janela>
      );
    case "link":
      return <Link key={janela.p.id} ctl={ctl} pessoaId={janela.p.id} link={janela.link} />;
    default:
      return null;
  }
}

/** Registrar resultado: o status do agendamento e o resultado do exame, como o documento oficial recebido diz. */
function Resultado({ ctl, x }: { ctl: ControleExames; x: ExameGravado }) {
  const [agenda, setAgenda] = useState(x.scheduleStatus);
  const [resultado, setResultado] = useState(x.result);
  return (
    <Janela
      titulo={"Registrar resultado — " + x.personName}
      salvar={() => ctl.gravarResultado(x, agenda, resultado)}
      rotuloSalvar="Registrar Resultado"
      aoFechar={ctl.fecharJanela}
      depois={ctl.repintar}
    >
      <label>
        Status do agendamento
        <select aria-label="Status do agendamento" value={agenda} onChange={(e) => setAgenda(e.currentTarget.value)}>
          {R.AGENDAS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        Resultado do exame
        <select aria-label="Resultado do exame" value={resultado} onChange={(e) => setResultado(e.currentTarget.value)}>
          {R.RESULTADOS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <p className="profiles-note">
        Informe o resultado conforme o documento ou a informação oficial recebida. A aptidão nunca é determinada pelo
        sistema.
      </p>
    </Janela>
  );
}

/** Link individual do Cadastro Completo, com os botões de copiar, mandar (WhatsApp, e-mail, SMS) e abrir o cadastro. */
function Link({ ctl, pessoaId, link }: { ctl: ControleExames; pessoaId: string; link: string }) {
  const { P } = ctl;
  const w = site();
  const G = w.CicluzGP;
  const p = P.byId(pessoaId)!;
  const [aviso, setAviso] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (campo.current) campo.current.value = link;
  }, [link]);
  const oficial = G?.officialWhatsapp?.() || "";
  const texto =
    "Olá, " +
    (p.name || "").split(" ")[0] +
    "! Segue o link individual para você preencher o seu Cadastro Completo: " +
    link +
    (oficial ? "\n\nDúvidas? Fale com a Gestão de Pessoas pelo WhatsApp " + oficial + "." : "");
  const aberto = (como: string) =>
    setAviso(
      como +
        " aberto com a mensagem e o link. Abrir o aplicativo não garante que a mensagem foi enviada: confirme o envio nele.",
    );
  return (
    <Janela titulo={"Link do Cadastro Completo — " + p.name} aoFechar={ctl.fecharJanela}>
      <label>
        Link individual (demonstração)
        <input ref={campo} readOnly aria-label="Link individual (demonstração)" />
      </label>
      <p className="profiles-note">
        {"Este link abre o Cadastro Completo vinculado a " +
          p.name +
          " somente neste navegador. Sem servidor, ele não funciona em outro dispositivo e nenhum dado é recebido remotamente. Não contém CPF, RG ou outros dados pessoais."}
      </p>
      <p className="profiles-note" role="status">
        {aviso}
      </p>
      <div className="share-actions">
        <BotaoRedondo
          rotulo="Copiar Link"
          d={ICO.link}
          aoClicar={async () =>
            setAviso(
              (await P.copyLink(pessoaId)) ? "Link copiado." : "Não foi possível copiar; selecione o texto do campo.",
            )
          }
        />
        <BotaoRedondo
          rotulo="Enviar por WhatsApp"
          d={ICO.conversa}
          aoClicar={() => {
            G?.openWhatsApp(p.whatsapp, texto);
            aberto("WhatsApp");
          }}
        />
        <BotaoRedondo
          rotulo="Enviar por e-mail"
          d={ICO.email}
          aoClicar={() => {
            if (G) G.openLink(G.mailLink(p.email || "", "Cadastro Completo — " + (p.name || ""), texto));
            aberto("Aplicativo de e-mail");
          }}
        />
        <BotaoRedondo
          rotulo="Enviar por SMS"
          d={ICO.sms}
          aoClicar={() => {
            if (G) G.openLink(G.smsLink(p.whatsapp || "", texto));
            aberto("Aplicativo de SMS");
          }}
        />
        <BotaoRedondo
          rotulo="Abrir Cadastro Completo"
          d={ICO.abrir}
          aoClicar={(ev) => {
            ev.currentTarget.closest("dialog")?.close();
            P.openComplete(pessoaId);
          }}
        />
      </div>
    </Janela>
  );
}
