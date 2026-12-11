import { useState } from "react";
import {
  CONVITE_ROTULO,
  linkWhatsapp,
  type CanalDoMapa,
  type ConviteDoMapa,
  type MapaLojaResposta,
  type ReservaDoMapa,
} from "@cicluz/shared/dp/mapa-loja.ts";
import type { ResultadoEnvio } from "@cicluz/shared/whatsapp.ts";
import { pedir } from "../../api/dp.ts";
import { site } from "../../site/globais.ts";

// Uma reserva sugerida para o posto vago (DES - Mapa da Loja). Um botão só, "Chamar no WhatsApp": com a Evolution ligada (TESTE desde
// 10/12/2026) e quem edita pessoas, o convite sai pelo servidor pedindo SIM ou NÃO e a linha passa a mostrar a situação (convidado,
// aceitou, recusou, vaga preenchida); sem isso, abre o wa.me com a mensagem pronta, como antes (quem envia é o gerente).

// O mesmo "abrir fora" dos Exames (CicluzUniformUI.openExternal): aba nova com o WhatsApp, a mensagem pronta e nada enviado.
const abrirFora = (url: string) => {
  const U = site().CicluzUniformUI;
  if (U) U.openExternal(url);
  else window.open(url, "_blank", "noopener");
};

type Retorno = { resultado: ResultadoEnvio; mapa: MapaLojaResposta };

export function ReservaLinha({
  r,
  postoId,
  texto,
  canal,
  convite,
  aoAtualizar,
}: {
  r: ReservaDoMapa & { combina: boolean };
  postoId: string;
  texto: string;
  canal: CanalDoMapa;
  convite: ConviteDoMapa | undefined;
  aoAtualizar: (mapa: MapaLojaResposta) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; link?: string | null; erro?: boolean } | null>(null);
  const link = linkWhatsapp(r.whatsapp, texto);
  const pelaEmpresa = canal.ativo && canal.podeConvidar;

  async function convidar() {
    setEnviando(true);
    setAviso(null);
    const x = await pedir<Retorno>("POST", "mapa-loja/convites", { postoId, colaboradorId: r.id });
    setEnviando(false);
    if (!x.ok) return setAviso({ texto: x.erro, erro: true });
    if (x.data.resultado.canal === "link") {
      setAviso({
        texto: "Número fora da lista de teste do WhatsApp: nada foi enviado. Abra o WhatsApp para chamar como antes.",
        link: x.data.resultado.link,
      });
    }
    aoAtualizar(x.data.mapa);
  }

  const situacao = convite
    ? CONVITE_ROTULO[convite.situacao] + " " + (convite.respondidoEm ?? convite.enviadoEm)
    : null;
  return (
    <div className="compras-linha">
      <span className="compras-linha-texto">
        <b>{r.nome}</b>
        <small>
          {(r.situacao === "candidato" ? "Candidato" : "Ativo sem posto") +
            " · " +
            (r.turno ? "prefere " + r.turno : "sem turno preferido") +
            (r.combina ? " · combina com o turno" : "")}
        </small>
        {aviso ? (
          <small className={aviso.erro ? "compras-alerta-texto" : undefined} role={aviso.erro ? "alert" : "status"}>
            {aviso.texto}
          </small>
        ) : null}
      </span>
      {situacao ? (
        <span className="account-list-state">{situacao}</span>
      ) : aviso?.link ? (
        // Fora da lista de teste: o mesmo botão vira o wa.me (um caminho só por pessoa).
        <a className="btn ghost" href={aviso.link} target="_blank" rel="noopener">
          Abrir no WhatsApp
        </a>
      ) : !link ? (
        <span className="account-list-state">Sem WhatsApp</span>
      ) : pelaEmpresa ? (
        <button
          className="btn ghost"
          type="button"
          disabled={enviando}
          aria-busy={enviando}
          onClick={() => void convidar()}
        >
          {enviando ? "Enviando…" : "Chamar no WhatsApp"}
        </button>
      ) : (
        <button className="btn ghost" type="button" onClick={() => abrirFora(link)}>
          Chamar no WhatsApp
        </button>
      )}
    </div>
  );
}
