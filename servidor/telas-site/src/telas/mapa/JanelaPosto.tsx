import {
  conviteLiberado,
  linkWhatsapp,
  MARCA_ROTULO,
  mensagemReserva,
  reservasDoPosto,
  SITUACAO_ROTULO,
  type LinhaMapa,
  type MarcaPresenca,
  type ReservaDoMapa,
} from "@cicluz/shared/dp/mapa-loja.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { site } from "../../site/globais.ts";

// O mesmo "abrir fora" dos Exames (CicluzUniformUI.openExternal): aba nova com o WhatsApp, a mensagem pronta e nada enviado.
const abrirFora = (url: string) => {
  const U = site().CicluzUniformUI;
  if (U) U.openExternal(url);
  else window.open(url, "_blank", "noopener");
};

// Janela do posto no DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): quem deveria estar hoje e como está cada um; no posto vago, o
// banco de reservas sugerido (ESP §6.3), primeiro quem prefere o turno do posto. Nada é enviado nem registrado: o link wa.me abre o
// WhatsApp com a mensagem pronta e quem envia é o gerente (D-05). Convite, aceite e recusa registrados ficam para depois (11.5).

const NOTA_RESERVA =
  "Nada é enviado sozinho: o botão abre o WhatsApp com a mensagem pronta e quem envia é você. Convite e aceite ainda não ficam registrados no sistema. Intermitente e freelancer dependem do contador.";

const SO_SIMULADA =
  "Esta vaga só existe na presença simulada (ninguém faltou de verdade): o convite às reservas fica desligado até o ponto. Vagas sem ninguém no posto e faltas lançadas em DES - Ocorrências liberam o convite.";
// Marcas que vêm da batida (simuladas enquanto não há ponto); avisou, ausente e folga são reais.
const DA_BATIDA = new Set<MarcaPresenca>(["presente", "atrasado", "sem-entrada", "aguardando"]);

export function JanelaPosto({
  l,
  reservas,
  simulada,
  aoFechar,
}: {
  l: LinhaMapa;
  reservas: ReservaDoMapa[];
  simulada: boolean;
  aoFechar: () => void;
}) {
  const h = l.posto.hoje;
  const horario = h ? (h.entrada && h.saida ? h.entrada + " às " + h.saida : "Sem hora definida") : "Não trabalha hoje";
  const liberado = conviteLiberado(l, simulada);
  const sugeridas = l.situacao === "vago" && liberado ? reservasDoPosto(l, reservas) : [];
  const texto = mensagemReserva(l);
  const rotulo = (m: MarcaPresenca) => MARCA_ROTULO[m] + (simulada && DA_BATIDA.has(m) ? " (simulado)" : "");
  return (
    <Janela titulo={(l.posto.cargoNome || "Posto") + " · " + l.caminho} aoFechar={aoFechar}>
      <p className="profiles-note">
        {horario +
          " · " +
          l.previstas +
          (l.previstas === 1 ? " vaga hoje · " : " vagas hoje · ") +
          SITUACAO_ROTULO[l.situacao]}
      </p>
      <h3 className="uniforms-heading">Quem deveria estar</h3>
      <div className="compras-lista" aria-label="Quem deveria estar">
        {l.escalados.length ? (
          l.escalados.map((p) => (
            <div className="compras-linha" key={p.id}>
              <span className="compras-linha-texto">
                <b>{p.nome}</b>
                <small>{rotulo(p.marca) + (p.batida ? " · entrada " + p.batida : "")}</small>
              </span>
            </div>
          ))
        ) : (
          <p className="profiles-empty">Ninguém neste posto hoje.</p>
        )}
      </div>
      {l.situacao === "vago" && !liberado ? (
        <>
          <h3 className="uniforms-heading">Reservas sugeridas</h3>
          <p className="profiles-note">{SO_SIMULADA}</p>
        </>
      ) : null}
      {l.situacao === "vago" && liberado ? (
        <>
          <h3 className="uniforms-heading">Reservas sugeridas</h3>
          <p className="profiles-note">{NOTA_RESERVA}</p>
          <div className="compras-lista" aria-label="Reservas sugeridas">
            {sugeridas.length ? (
              sugeridas.map((r) => {
                const link = linkWhatsapp(r.whatsapp, texto);
                return (
                  <div className="compras-linha" key={r.id}>
                    <span className="compras-linha-texto">
                      <b>{r.nome}</b>
                      <small>
                        {(r.situacao === "candidato" ? "Candidato" : "Ativo sem posto") +
                          " · " +
                          (r.turno ? "prefere " + r.turno : "sem turno preferido") +
                          (r.combina ? " · combina com o turno" : "")}
                      </small>
                    </span>
                    {link ? (
                      <button className="btn ghost" type="button" onClick={() => abrirFora(link)}>
                        Chamar no WhatsApp
                      </button>
                    ) : (
                      <span className="account-list-state">Sem WhatsApp</span>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="profiles-empty">
                Ninguém no banco de reservas (pessoas sem posto em DES - Simples Colaborador).
              </p>
            )}
          </div>
        </>
      ) : null}
    </Janela>
  );
}
