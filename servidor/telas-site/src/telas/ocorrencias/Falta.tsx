import { useState } from "react";
import { Campo, Quadro } from "../../componentes/Etapas.tsx";
import { mascaraData } from "../../site/formato.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as F from "./falta.ts";
import type { Ocorrencia } from "./tipos.ts";
import * as Z from "./zap.ts";

// O aviso da falta (09a) e o atestado pendente (09b) na etapa Situação e aviso, antes dist/dp/ocorrencias-aviso.js e
// dist/dp/ocorrencias-atestado.js. Só aparecem na falta. A tela só avisa e sugere; a confirmação e o lembrete pelo WhatsApp saem com o
// que está GRAVADO (zap.ts).

type P = { ctl: ControleOcorrencias; e: EstadoOcorrencias };

/** Data DD/MM/AAAA controlada, na linha do cadastro. */
const DataDoCampo = ({
  rotulo,
  valor,
  mudar,
  desligado,
}: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  desligado?: boolean;
}) => (
  <Campo rotulo={rotulo} iconeDe="Data">
    <input
      type="text"
      inputMode="numeric"
      maxLength={10}
      placeholder="DD/MM/AAAA"
      autoComplete="off"
      disabled={desligado}
      value={valor}
      onChange={(ev) => mudar(mascaraData(ev.currentTarget.value))}
    />
  </Campo>
);
const Hora = ({
  rotulo,
  valor,
  mudar,
  desligado,
}: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  desligado?: boolean;
}) => (
  <Campo rotulo={rotulo} iconeDe="Hora">
    <input type="time" step={60} disabled={desligado} value={valor} onChange={(ev) => mudar(ev.currentTarget.value)} />
  </Campo>
);
const Canal = ({
  rotulo,
  valor,
  mudar,
  desligado,
}: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  desligado?: boolean;
}) => (
  <Campo rotulo={rotulo} iconeDe="Canal">
    <select value={valor} disabled={desligado} onChange={(ev) => mudar(ev.currentTarget.value)}>
      <option value="">Selecione</option>
      {F.CANAIS.map(([v, n]) => (
        <option key={v} value={v}>
          {n}
        </option>
      ))}
    </select>
  </Campo>
);
const SimNao = ({ rotulo, sim, mudar }: { rotulo: string; sim: boolean; mudar: (v: boolean) => void }) => (
  <Campo rotulo={rotulo} iconeDe="Situação">
    <select value={sim ? "SIM" : ""} onChange={(ev) => mudar(ev.currentTarget.value === "SIM")}>
      <option value="">Não</option>
      <option value="SIM">Sim</option>
    </select>
  </Campo>
);
const Nota = ({ texto, erro }: { texto: string; erro?: boolean }) =>
  texto ? (
    <small className="profiles-note" role={erro ? "alert" : "status"}>
      {texto}
    </small>
  ) : null;

/* ---------- Aviso da falta (09a) ---------- */
export function AvisoDaFalta({ ctl, e }: P) {
  const a = e.avisoFalta,
    sim = e.comunicado === "SIM",
    data = ctl.iso();
  const v = F.valorDoAviso(e.tipo, e.comunicado, a);
  const zap = Z.useBotaoZap("Confirmar pelo WhatsApp", () =>
    v?.em
      ? {
          id: e.editando || "",
          finalidade: "aviso_confirmacao",
          numero: Z.numeroDe(e.pessoa),
          texto: F.textoDaConfirmacao(data, v.em),
        }
      : null,
  );
  const [recebidas, setRecebidas] = useState<{ erro?: string; mensagens: Z.MensagemRecebida[] } | null>(null);
  const [buscando, setBuscando] = useState(false);
  const travado = !!a.mensagemId;
  // Com a mensagem escolhida, data, hora e canal valem os da chegada.
  function usar(m: Z.MensagemRecebida | null) {
    const quando = F.separa(m?.chegouEm || "");
    ctl.avisoFalta(
      m ? { mensagemId: m.id, dia: quando.dia, hora: quando.hora, canal: "whatsapp" } : { mensagemId: "" },
    );
    setRecebidas(null);
  }
  async function listar() {
    if (travado) return usar(null);
    if (!e.pessoa || !data) return;
    setBuscando(true);
    setRecebidas(await Z.recebidas(e.pessoa, data));
    setBuscando(false);
  }
  // Canal ligado: a confirmação sai com o aviso gravado (salvo e sem mudança na hora); a mensagem recebida só com o canal.
  const salvo = !!e.editando && !!v?.em && v.em === a.gravadoEm;
  const mostraZap = !!v?.em && (!zap.ligado || salvo);
  const pedeSalvar = zap.ligado && !!v?.em && !salvo;
  const ferramentas = sim && !!data && (mostraZap || zap.ligado || pedeSalvar || !!zap.nota);
  const s = e.comunicado ? F.situacaoDoAviso({ type: e.tipo, communicated: e.comunicado, date: data, aviso: v }) : null;
  return (
    <Quadro titulo="Aviso da falta">
      {sim ? (
        <>
          <DataDoCampo
            rotulo="Data do aviso"
            valor={a.dia}
            desligado={travado}
            mudar={(dia) => ctl.avisoFalta({ dia })}
          />
          <Hora rotulo="Hora do aviso" valor={a.hora} desligado={travado} mudar={(hora) => ctl.avisoFalta({ hora })} />
          <Canal
            rotulo="Por onde avisou"
            valor={a.canal}
            desligado={travado}
            mudar={(canal) => ctl.avisoFalta({ canal })}
          />
        </>
      ) : null}
      <Hora rotulo="Entrada prevista no dia" valor={a.entrada} mudar={(entrada) => ctl.avisoFalta({ entrada })} />
      <SimNao
        rotulo="Exceção grave (situação grave e atípica)?"
        sim={a.excecao}
        mudar={(excecao) => ctl.avisoFalta({ excecao })}
      />
      {a.excecao ? (
        <Campo rotulo="Justificativa da exceção grave *" iconeDe="Observação">
          <textarea
            rows={3}
            maxLength={1000}
            value={a.justificativa}
            onBlur={(ev) => ev.stopPropagation()}
            onChange={(ev) => ctl.avisoFalta({ justificativa: ev.currentTarget.value })}
          />
        </Campo>
      ) : null}
      {e.comunicado && data && s ? (
        <div className="compras-largo people-alerts occurrences-aviso" aria-live="polite">
          <div className="people-alert">{F.textoDoAviso(s, a.excecao)}</div>
          {v?.mensagemId ? (
            <div className="people-alert">
              Aviso pela mensagem recebida no WhatsApp da empresa: a hora é a da chegada.
            </div>
          ) : null}
        </div>
      ) : null}
      {ferramentas ? (
        <div className="compras-largo people-banner-tools">
          {mostraZap ? (
            <button
              className="btn secondary"
              type="button"
              disabled={zap.ocupado}
              aria-busy={zap.ocupado}
              onClick={zap.clicar}
            >
              {zap.rotulo}
            </button>
          ) : null}
          {zap.ligado ? (
            <button className="btn secondary" type="button" disabled={buscando} onClick={() => void listar()}>
              {travado ? "Não usar a mensagem" : "Usar mensagem recebida"}
            </button>
          ) : null}
          <Nota
            texto={pedeSalvar ? "Salve a ocorrência para confirmar pelo WhatsApp da empresa." : zap.nota}
            erro={zap.erro}
          />
        </div>
      ) : null}
      {ferramentas && recebidas ? (
        <div className="compras-largo compras-lista occurrences-recebidas" aria-label="Mensagens recebidas">
          {recebidas.erro ? (
            <p className="compras-alerta-texto">{recebidas.erro}</p>
          ) : !recebidas.mensagens.length ? (
            <p className="profiles-empty">
              Nenhuma mensagem desta pessoa no WhatsApp da empresa no dia da falta e no anterior.
            </p>
          ) : (
            recebidas.mensagens.map((m) => (
              <div key={m.id} className="compras-linha">
                <span className="compras-linha-texto">
                  <b>{F.quandoTexto(m.chegouEm)}</b>
                  <small>
                    {m.textoOculto
                      ? 'Texto visível só com "Dado de saúde" liberado na conta.'
                      : m.texto || "(sem texto)"}
                  </small>
                </span>
                <button className="btn ghost" type="button" onClick={() => usar(m)}>
                  Usar esta
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}
    </Quadro>
  );
}

/* ---------- Atestado (09b) ---------- */
export function AtestadoDaFalta({ ctl, e }: P) {
  const a = e.atestado,
    data = ctl.iso();
  const prazo = a.vai ? F.prazoAtual(e.tipo, a) : "";
  const entregue = F.valorDoAtestado(e.tipo, a).entregue;
  const est = F.situacaoDoAtestado(prazo, entregue);
  const zap = Z.useBotaoZap("Lembrar pelo WhatsApp", () =>
    prazo
      ? {
          id: e.editando || "",
          finalidade: "atestado_lembrete",
          numero: Z.numeroDe(e.pessoa),
          texto: F.textoDoLembrete(data, prazo),
        }
      : null,
  );
  // O lembrete só sai com o prazo já gravado (o da prévia pode mudar ao salvar, com o parâmetro do dia da ciência).
  const lembrar = (est === "pendente" || est === "vencido") && !!data && prazo === a.gravado.prazo;
  const apagar = !a.vai && !!a.gravado.ciencia;
  return (
    <Quadro titulo="Atestado">
      <SimNao rotulo="Vai entregar atestado?" sim={a.vai} mudar={(vai) => ctl.atestado({ vai })} />
      {a.vai ? (
        <>
          <DataDoCampo rotulo="Ciência do prazo em" valor={a.cDia} mudar={(cDia) => ctl.atestado({ cDia })} />
          <Hora rotulo="Hora da ciência" valor={a.cHora} mudar={(cHora) => ctl.atestado({ cHora })} />
          <Canal rotulo="Por onde foi avisada" valor={a.canal} mudar={(canal) => ctl.atestado({ canal })} />
          <DataDoCampo rotulo="Atestado entregue em" valor={a.eDia} mudar={(eDia) => ctl.atestado({ eDia })} />
          <Hora rotulo="Hora da entrega" valor={a.eHora} mudar={(eHora) => ctl.atestado({ eHora })} />
        </>
      ) : null}
      {apagar || est ? (
        <div className="compras-largo people-alerts occurrences-atestado" aria-live="polite">
          <div className="people-alert">
            {apagar
              ? "Ao salvar, o atestado pendente registrado nesta ocorrência será apagado."
              : F.textoDoAtestado(est!, prazo) +
                (prazo === a.gravado.prazo
                  ? ""
                  : " Prazo de " +
                    F.horasDoAtestado() +
                    " h a partir da ciência, Parâmetros de DES - Tipos de Ocorrência.")}
          </div>
        </div>
      ) : null}
      {lembrar ? (
        <div className="compras-largo people-banner-tools">
          <button
            className="btn secondary"
            type="button"
            disabled={zap.ocupado}
            aria-busy={zap.ocupado}
            onClick={zap.clicar}
          >
            {zap.rotulo}
          </button>
          <Nota texto={zap.nota} erro={zap.erro} />
        </div>
      ) : null}
    </Quadro>
  );
}

/** O lembrete do atestado nos detalhes de uma ocorrência gravada (prazo pendente ou vencido). */
export function LembreteDoAtestado({ r }: { r: Ocorrencia }) {
  const zap = Z.useBotaoZap("Lembrar pelo WhatsApp", () => ({
    id: r.id,
    finalidade: "atestado_lembrete",
    numero: Z.numeroDe(r.collaboratorId),
    texto: F.textoDoLembrete(r.date, r.atestado.prazo),
  }));
  return (
    <>
      <button
        className="btn secondary"
        type="button"
        disabled={zap.ocupado}
        aria-busy={zap.ocupado}
        onClick={zap.clicar}
      >
        {zap.rotulo}
      </button>
      <Nota texto={zap.nota} erro={zap.erro} />
    </>
  );
}
