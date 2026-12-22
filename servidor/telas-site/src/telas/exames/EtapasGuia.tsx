import { useLayoutEffect } from "react";
import { site } from "../../site/globais.ts";
import { dobrar } from "../../site/formato.ts";
import type { ControleExames } from "./controle.ts";
import type { EstadoExames } from "./estado.ts";
import { Campo, Data, Nota, Quadro } from "./pecas.tsx";
import * as R from "./regras.ts";

// Etapas 2, 3 e 4 da guia: Empresa (CNPJ pela empresa escolhida; quem autorizou, com os nomes já usados), Clínica e horário (prestador,
// endereço com o mapa, dia, hora e o status) e Responsável (quem encaminha, a data e a assinatura de demonstração). Os campos e o que
// cada um faz são os da guia de uma página só; só mudaram de lugar.

const NOTA_AUTORIZOU =
  'Aparece nos detalhes do exame como "Autorizado por"; nomes e telefones já usados ficam sugeridos para a mesma empresa.';

export function EtapaEmpresa({ ctl, e }: { ctl: ControleExames; e: EstadoExames }) {
  const { P, campos } = ctl;
  const PH = site().CicluzPhoneBR!;
  const empresa = P.get().companies.find((x) => dobrar(x.name) === dobrar(e.empresa));
  return (
    <Quadro titulo="Empresa">
      <Campo rotulo="Empresa">
        <select value={e.empresa} onChange={(ev) => ctl.escolherEmpresa(ev.currentTarget.value)}>
          <option value="">Selecione a empresa</option>
          {R.EMPRESAS.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
          {e.empresa && !R.EMPRESAS.some((c) => c.name === e.empresa) ? (
            <option value={e.empresa}>{e.empresa + " (registro anterior)"}</option>
          ) : null}
        </select>
      </Campo>
      <Campo rotulo="CNPJ">
        <input
          ref={campos.cnpj}
          type="text"
          maxLength={18}
          readOnly
          tabIndex={-1}
          placeholder="Preenchido pela empresa selecionada"
        />
      </Campo>
      <Nota>{e.notaEmpresa}</Nota>
      <Campo rotulo="Nome da pessoa que autorizou os exames" iconeDe="Responsável">
        <input
          ref={campos.autorizador}
          type="text"
          maxLength={120}
          list="exams-authorizer-options"
          onInput={ctl.digitouAutorizador}
        />
      </Campo>
      <datalist id="exams-authorizer-options">
        {(empresa?.authorizers || []).map((a, i) => (
          <option key={i + a.name} value={a.name}>
            {a.phone ? PH.mask(a.phone) : ""}
          </option>
        ))}
      </datalist>
      <Campo rotulo="Telefone da pessoa que autorizou os exames" iconeDe="Telefone">
        <input
          ref={campos.telefoneAutorizador}
          type="tel"
          inputMode="tel"
          placeholder="(32) 99999-9999"
          maxLength={15}
          onInput={(ev) => {
            ev.currentTarget.value = PH.mask(ev.currentTarget.value);
          }}
        />
      </Campo>
      <Nota>{NOTA_AUTORIZOU}</Nota>
    </Quadro>
  );
}

export function EtapaClinica({ ctl, e }: { ctl: ControleExames; e: EstadoExames }) {
  const { campos } = ctl;
  const PR = site().CicluzProviders;
  const u = ctl.unidade(e.unidade);
  const clinicas = R.avisoDasClinicas(PR, ctl.clinicas(), e.prestador);
  return (
    <>
      <Quadro titulo="Clínica">
        <Campo rotulo="Prestador *">
          <select value={e.prestador} onChange={(ev) => ctl.escolherPrestador(ev.currentTarget.value)}>
            {R.opcoesDePrestador(PR, e.chaveOriginal).map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </select>
        </Campo>
        <Nota visivel={!!clinicas}>{clinicas}</Nota>
        <Nota visivel={!!R.avisoDoPrestador(PR, e.prestador)}>{R.avisoDoPrestador(PR, e.prestador)}</Nota>
        <Campo rotulo="Endereço de atendimento *" iconeDe="Endereço">
          <select value={e.unidade} onChange={(ev) => ctl.mudar({ unidade: ev.currentTarget.value })}>
            {R.opcoesDeEndereco(PR, e.prestador, e.chaveOriginal).map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </select>
        </Campo>
        <div className="compras-largo exams-address">
          {u ? (
            <>
              <b>{u.clinic.name + " — Unidade " + u.label}</b>
              <span>{u.address + " · " + u.city}</span>
              <button
                className="btn secondary"
                type="button"
                disabled={e.salvando}
                onClick={() => ctl.U.openExternal(R.linkDoMapa(u))}
              >
                Ver localização
              </button>
            </>
          ) : (
            <span className="profiles-note">Selecione o prestador e o endereço de atendimento.</span>
          )}
        </div>
      </Quadro>
      <Quadro titulo="Data e horário">
        <Data rotulo="Agendado para — Dia" campo={campos.dia} />
        <Campo rotulo="Hora" iconeDe="Horário">
          <input
            ref={campos.hora}
            type="text"
            inputMode="numeric"
            placeholder="HH:MM"
            maxLength={5}
            onInput={(ev) => {
              ev.currentTarget.value = R.mascaraHora(ev.currentTarget.value);
            }}
          />
        </Campo>
        <Nota visivel={!!u?.clinic.hours}>{u ? u.clinic.hours : ""}</Nota>
        {/* Quatro opções longas não cabem numa barra no celular: a lista, como os outros campos. */}
        <Campo rotulo="Status do agendamento" iconeDe="Situação">
          <select value={e.agenda} onChange={(ev) => ctl.mudar({ agenda: ev.currentTarget.value })}>
            {R.AGENDAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </Campo>
      </Quadro>
    </>
  );
}

export function EtapaResponsavel({ ctl, e }: { ctl: ControleExames; e: EstadoExames }) {
  const { campos } = ctl;
  // Assinatura desenhada com o dedo ou o mouse (demonstração, sem validade jurídica).
  useLayoutEffect(() => {
    const c = campos.assinatura.current!;
    const gc = c.getContext("2d");
    if (!gc) return;
    let desenhando = false;
    const ponto = (ev: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [((ev.clientX - r.left) * c.width) / r.width, ((ev.clientY - r.top) * c.height) / r.height];
    };
    const desce = (ev: PointerEvent) => {
      desenhando = true;
      c.setPointerCapture(ev.pointerId);
      gc.lineWidth = 2.4;
      gc.lineCap = "round";
      gc.strokeStyle = "#27272a";
      gc.beginPath();
      gc.moveTo(...ponto(ev));
    };
    const move = (ev: PointerEvent) => {
      if (!desenhando) return;
      gc.lineTo(...ponto(ev));
      gc.stroke();
      ctl.assinatura.suja = true;
    };
    const fim = () => {
      if (!desenhando) return;
      desenhando = false;
      ctl.repintarGuia();
    };
    c.addEventListener("pointerdown", desce);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", fim);
    c.addEventListener("pointercancel", fim);
    return () => {
      c.removeEventListener("pointerdown", desce);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", fim);
      c.removeEventListener("pointercancel", fim);
    };
  }, [campos, ctl]);
  return (
    <Quadro titulo="Responsável pelo encaminhamento">
      <Campo rotulo="Nome do responsável pelo encaminhamento" iconeDe="Responsável">
        <input ref={campos.encaminhador} type="text" maxLength={120} />
      </Campo>
      <Data rotulo="Data de encaminhamento" campo={campos.encaminhamento} />
      <div className="compras-largo exams-signature">
        <span className="uniforms-enum-label">
          Assinatura do responsável (desenho demonstrativo, sem validade jurídica)
        </span>
        <canvas
          ref={campos.assinatura}
          width={600}
          height={160}
          aria-label="Assinatura desenhada do responsável (demonstração)"
          role="img"
        />
        <button
          className="btn secondary"
          type="button"
          disabled={e.salvando}
          onClick={() => {
            ctl.limparAssinatura();
            ctl.repintarGuia();
          }}
        >
          Limpar assinatura
        </button>
      </div>
    </Quadro>
  );
}
