import type { ConviteResposta } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi } from "../../../api/cliente";
import { Janela } from "../../../componentes/Arvore";
import { Campo } from "../../../componentes/Campos";
import { CampoArea, CampoData, CampoLista } from "../../patrimonio/campos";
import { compartilharComAudio, GravadorDeAudio, type Audio } from "./Audio";
import { BotaoDitar } from "./Ditado";

// "Enviar link para cadastro" (P-29, 30/11/2026): o servidor gera um link de uso único com prazo, e o aplicativo da pessoa abre com a mensagem
// pronta. O token vai depois do "#", que o navegador não manda ao servidor.
const MENSAGEM =
  "Olá! Segue o link para preenchimento do seu cadastro. Por favor, confira as informações antes de enviar.";
const CANAIS = [
  ["whatsapp", "WhatsApp"],
  ["email", "E-mail"],
  ["sms", "SMS"],
  ["link", "Só gerar e copiar o link"],
] as const;
const PRAZO_PADRAO = "cicluz-fornecedores-prazo-convite";
type Canal = (typeof CANAIS)[number][0];
export const nomeDoCanal = (c: string) =>
  ({ whatsapp: "WhatsApp", email: "e-mail", sms: "SMS", link: "link copiado" })[c] ?? c;
export const quando = (iso: string) =>
  iso
    ? new Date(iso)
        .toLocaleString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          year: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
        .replace(",", " às")
    : "";
const destinoDo = (canal: Canal, texto: string) => {
  const t = encodeURIComponent(texto);
  if (canal === "whatsapp") return "https://wa.me/?text=" + t;
  if (canal === "email")
    return "mailto:?subject=" + encodeURIComponent("Link para o seu cadastro de fornecedor") + "&body=" + t;
  return canal === "sms" ? "sms:?&body=" + t : "";
};
type Gerado = { canal: Canal; url: string; texto: string; ate: string };

export function EnviarConvite(p: { aoFechar: () => void; aoGerar: () => void }) {
  const [canal, setCanal] = useState<Canal>("whatsapp");
  // O último prazo em dias fica como padrão neste aparelho (a mesma preferência do site antigo).
  const [prazo, setPrazo] = useState(() => {
    const p = localStorage.getItem(PRAZO_PADRAO) ?? "";
    return ["1", "3", "5", "7"].includes(p) ? p : "3";
  });
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [mensagem, setMensagem] = useState(MENSAGEM);
  const [audio, setAudio] = useState<Audio | null>(null);
  const [gerado, setGerado] = useState<Gerado | null>(null);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function copiar(url: string, ate: string) {
    try {
      await navigator.clipboard.writeText(url);
      setAviso("Link copiado. Vale até " + ate + " e para um cadastro só.");
    } catch {
      setAviso("Copie o link abaixo.");
    }
  }
  async function gerar() {
    if (prazo === "data" && !data) return setErro("Escolha a data do prazo.");
    setOcupado(true);
    setErro("");
    try {
      const r = await chamarApi<{ convite: ConviteResposta; token: string }>("/convites", {
        metodo: "POST",
        corpo: {
          canal,
          prazo: prazo === "data" ? { tipo: "data", data, hora } : { tipo: "dias-uteis", dias: Number(prazo) },
          feriados: [],
        },
      });
      const url = location.origin + "/novo/cadastro-fornecedor#" + r.token;
      const ate = quando(r.convite.expiraEm);
      const texto = [mensagem.trim(), "Prazo para preencher: até " + ate + ".", url].filter(Boolean).join("\n");
      setGerado({ canal, url, texto, ate });
      setAviso("Link gerado: vale até " + ate + " e para um cadastro só.");
      p.aoGerar();
      if (canal === "link") await copiar(url, ate);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o link.");
    } finally {
      setOcupado(false);
    }
  }
  async function comAudio(g: Gerado, a: Audio) {
    const r = await compartilharComAudio(g.texto, a);
    setAviso(
      r === "compartilhado"
        ? "Link e áudio compartilhados."
        : r === "baixado"
          ? "O áudio foi baixado: abra o aplicativo com o link e anexe-o na conversa."
          : r === "cancelado"
            ? "Compartilhamento cancelado."
            : "O aparelho não abriu a tela de compartilhar. Toque de novo.",
    );
  }
  return (
    <Janela
      titulo="Enviar link para cadastro"
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={p.aoFechar}>
            Fechar
          </button>
          {gerado ? null : (
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void gerar()}>
              {ocupado ? "Gerando o link…" : "Gerar link"}
            </button>
          )}
        </>
      }
    >
      {gerado ? (
        <>
          <p className="aviso aviso-ok" role="status">
            {aviso}
          </p>
          <p className="compras-link">{gerado.url}</p>
          <div className="item-acoes">
            {gerado.canal !== "link" ? (
              <a
                className="botao botao-cheio"
                href={destinoDo(gerado.canal, gerado.texto)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir no {nomeDoCanal(gerado.canal)}
              </a>
            ) : null}
            {audio ? (
              <button type="button" className="botao" onClick={() => void comAudio(gerado, audio)}>
                Compartilhar com o áudio
              </button>
            ) : null}
            <button type="button" className="botao" onClick={() => void copiar(gerado.url, gerado.ate)}>
              Copiar link
            </button>
          </div>
          <p className="texto-suave">
            O sistema não manda a mensagem sozinho: escolha o contato no aplicativo e confirme o envio lá.
          </p>
        </>
      ) : (
        <>
          <CampoLista rotulo="Enviar por" valor={canal} opcoes={CANAIS} aoMudar={(c) => setCanal(c as Canal)} />
          <CampoLista
            rotulo="Prazo de resposta (dias úteis)"
            valor={prazo}
            opcoes={[
              ["1", "1 dia"],
              ["3", "3 dias"],
              ["5", "5 dias"],
              ["7", "7 dias"],
              ["data", "Data e hora"],
            ]}
            aoMudar={(v) => {
              setPrazo(v);
              if (v !== "data") localStorage.setItem(PRAZO_PADRAO, v);
            }}
          />
          {prazo === "data" ? (
            <>
              <CampoData rotulo="Responder até (data)" valor={data} aoMudar={setData} />
              <Campo rotulo="Hora" dica="Sem hora, vale até o fim do dia.">
                {(a) => <input {...a} type="time" value={hora} onChange={(e) => setHora(e.target.value)} />}
              </Campo>
            </>
          ) : null}
          {canal === "link" ? null : (
            <>
              <CampoArea rotulo="Mensagem" linhas={4} valor={mensagem} aoMudar={(m) => setMensagem(m.slice(0, 400))} />
              <BotaoDitar aoOuvir={(t) => setMensagem((m) => (m.trimEnd() + " " + t).trim().slice(0, 400))} />
              <GravadorDeAudio audio={audio} aoMudar={setAudio} />
            </>
          )}
          {erro ? (
            <p className="aviso aviso-erro" role="alert">
              {erro}
            </p>
          ) : null}
        </>
      )}
    </Janela>
  );
}
