import {
  conviteLiberado,
  MARCA_ROTULO,
  mensagemReserva,
  reservasDoPosto,
  SITUACAO_ROTULO,
  type CanalDoMapa,
  type CoberturaDoMapa,
  type LinhaMapa,
  type MapaLojaResposta,
  type MarcaPresenca,
  type PessoaDoMapa,
  type ReservaDoMapa,
} from "@cicluz/shared/dp/mapa-loja.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { ReservaLinha } from "./ReservaLinha.tsx";

// Janela do posto no DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): quem deveria estar hoje e como está cada um; no posto vago, o
// banco de reservas sugerido (ESP §6.3), primeiro quem prefere o turno do posto. Com o WhatsApp da empresa ligado (Evolution, TESTE
// desde 10/12/2026), o convite sai pelo servidor e o primeiro SIM fica com a vaga (aparece em "Quem deveria estar" como cobertura);
// desligado, o botão abre o wa.me com a mensagem pronta e quem envia é o gerente.

const NOTA_LINK =
  "Nada é enviado sozinho: o botão abre o WhatsApp com a mensagem pronta e quem envia é você. Convite e aceite não ficam registrados no sistema. Intermitente e freelancer dependem do contador.";
const NOTA_EMPRESA =
  "O convite sai pelo WhatsApp da empresa (em teste) pedindo SIM ou NÃO; o primeiro que responder SIM fica com a vaga e os outros recebem o aviso de vaga preenchida. Intermitente e freelancer dependem do contador.";

const SO_SIMULADA =
  "Esta vaga só existe na presença simulada (ninguém faltou de verdade): o convite às reservas fica desligado até o ponto. Vagas sem ninguém no posto e faltas lançadas em DES - Ocorrências liberam o convite.";
// Marcas que vêm da batida (simuladas enquanto não há ponto); avisou, ausente e folga são reais.
const DA_BATIDA = new Set<MarcaPresenca>(["presente", "atrasado", "sem-entrada", "aguardando"]);

export function JanelaPosto({
  l,
  reservas,
  simulada,
  canal,
  cobertura,
  aoAtualizar,
  aoFechar,
}: {
  l: LinhaMapa;
  reservas: ReservaDoMapa[];
  simulada: boolean;
  canal: CanalDoMapa;
  cobertura: CoberturaDoMapa | undefined;
  aoAtualizar: (mapa: MapaLojaResposta) => void;
  aoFechar: () => void;
}) {
  const h = l.posto.hoje;
  const horario = h ? (h.entrada && h.saida ? h.entrada + " às " + h.saida : "Sem hora definida") : "Não trabalha hoje";
  const liberado = conviteLiberado(l, simulada);
  const sugeridas = l.situacao === "vago" && liberado ? reservasDoPosto(l, reservas) : [];
  const texto = mensagemReserva(l);
  const rotulo = (p: PessoaDoMapa) =>
    p.cobertura
      ? "Cobre a vaga · aceitou às " + p.cobertura.aceitouEm
      : MARCA_ROTULO[p.marca] + (simulada && DA_BATIDA.has(p.marca) ? " (simulado)" : "");
  const conviteDe = (id: string) => cobertura?.convites.find((c) => c.colaboradorId === id);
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
                <small>{rotulo(p) + (p.batida ? " · entrada " + p.batida : "")}</small>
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
          <p className="profiles-note">{canal.ativo && canal.podeConvidar ? NOTA_EMPRESA : NOTA_LINK}</p>
          <div className="compras-lista" aria-label="Reservas sugeridas">
            {sugeridas.length ? (
              sugeridas.map((r) => (
                <ReservaLinha
                  key={r.id}
                  r={r}
                  postoId={l.posto.id}
                  texto={texto}
                  canal={canal}
                  convite={conviteDe(r.id)}
                  aoAtualizar={aoAtualizar}
                />
              ))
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
