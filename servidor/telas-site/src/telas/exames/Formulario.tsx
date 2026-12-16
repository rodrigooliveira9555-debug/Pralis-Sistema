import { useLayoutEffect, useRef, type ReactElement } from "react";
import { useLoja } from "../../site/loja.ts";
import { BotaoRedondo } from "../../componentes/BotaoRedondo.tsx";
import type { ControleExames } from "./controle.ts";
import { EtapaPessoa } from "./EtapaPessoa.tsx";
import { EtapaRevisao } from "./EtapaRevisao.tsx";
import { EtapaClinica, EtapaEmpresa, EtapaResponsavel } from "./EtapasGuia.tsx";
import { mostrar } from "./pecas.tsx";
import * as R from "./regras.ts";

// Guia de encaminhamento em etapas (Marco, 15/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página só"):
// as nove seções da página única viraram cinco etapas com o cartão de etapas de anel (o do Novo cliente, CicluzStepper), uma etapa à
// vista e o rodapé Voltar · Cancelar · Avançar; na última, Salvar e Salvar e enviar. O <form> é o mesmo (o site o leva para a janela de
// edição e o devolve ao fechar) e TODAS as etapas ficam montadas: os campos não são controlados e o controle os lê pelas refs.
// Os filhos diretos do <form> são fixos e nenhum é h3.uniforms-heading: o agrupador antigo (people-header-pilot.js) não mexe neles.

const ICO = {
  aviao: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  sms: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5",
  conversa: "M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9.5c0 3 2.5 5.5 5.5 5.5",
};
const VOLTAR = "M15 18l-6-6 6-6";

type Barra = { el: HTMLElement; update(passos: { label: string }[], atual?: number): void };
type DoSite = {
  CicluzStepper?: {
    create(o: {
      layout: "anel";
      steps: { label: string }[];
      current: number;
      label: string;
      podeIr(i: number): boolean;
      vigiar: HTMLElement;
      onSelect(i: number): void;
    }): Barra;
  };
  CicluzComprasUI?: {
    rotuloNoCampo?(raiz: HTMLElement): () => void;
    sinalizarObrigatorios?(raiz: HTMLElement): number;
  };
};
const doSite = () => window as unknown as DoSite;
const PASSOS = R.ETAPAS.map((label) => ({ label }));

export function Formulario({ ctl }: { ctl: ControleExames }) {
  const e = useLoja(ctl.loja);
  const g = ctl.rascunho();
  const caixaDoAnel = useRef<HTMLDivElement>(null);
  const anel = useRef<Barra | null>(null);
  const pintarRotulos = useRef<(() => void) | null>(null);
  const etapas = useRef<(HTMLDivElement | null)[]>([]);

  // O anel e o nome dentro do campo, uma vez: o anel repinta sozinho a cada tecla (vigiar) e libera a etapa cujas anteriores estão certas.
  useLayoutEffect(() => {
    const form = ctl.form;
    const S = doSite().CicluzStepper;
    if (S) {
      anel.current = S.create({
        layout: "anel",
        steps: PASSOS,
        current: ctl.loja.ler().passo,
        label: "Etapas da guia de exame",
        podeIr: ctl.podeIr,
        vigiar: form,
        onSelect: ctl.irPara,
      });
      caixaDoAnel.current!.replaceChildren(anel.current.el);
    }
    pintarRotulos.current = doSite().CicluzComprasUI?.rotuloNoCampo?.(form) || null;
  }, [ctl]);
  // A cada troca de etapa ou valor escrito pelo controle: o anel na etapa de agora e o nome dentro do campo.
  useLayoutEffect(() => {
    anel.current?.update(PASSOS, e.passo);
    pintarRotulos.current?.();
  }, [e.passo, e.guia, e.pintura]);

  // Ao trocar de etapa, a janela volta ao topo (no celular a etapa anterior podia estar rolada até o fim; o anel fica preso em cima).
  const primeira = useRef(true);
  useLayoutEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    let n = ctl.form.parentElement;
    while (n && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)))
      n = n.parentElement;
    n?.scrollTo({ top: 0 });
  }, [ctl, e.passo]);

  const ultima = e.passo === R.ETAPAS.length - 1;
  const desligado = e.salvando || undefined;
  const avancar = () => {
    if (!ctl.avancar()) {
      const etapa = etapas.current[ctl.loja.ler().passo];
      if (etapa) doSite().CicluzComprasUI?.sinalizarObrigatorios?.(etapa);
    }
  };
  const cancelar = () => {
    ctl.resetar();
    ctl.mudar({ aviso: "Encaminhamento descartado." });
  };
  const rodape: (ReactElement | false)[] = [
    e.passo > 0 && (
      <button
        key="voltar"
        className="btn secondary footer-cancel-accent form-back-action"
        type="button"
        disabled={desligado}
        onClick={() => ctl.irPara(e.passo - 1)}
      >
        Voltar
        <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d={VOLTAR} />
        </svg>
      </button>
    ),
    <button
      key="cancelar"
      className="btn secondary footer-cancel-accent"
      type="button"
      disabled={desligado}
      onClick={cancelar}
    >
      Cancelar
    </button>,
    // Editando, Salvar vale em qualquer etapa (como no Novo cliente); na guia nova, só na revisão.
    (ultima || !!e.editando) && (
      <button key="salvar" className="btn" type="submit" disabled={desligado}>
        Salvar
      </button>
    ),
    !ultima && (
      <button key="avancar" className="btn form-next-action" type="button" disabled={desligado} onClick={avancar}>
        Avançar
      </button>
    ),
    ultima && <Enviar key="enviar" ctl={ctl} aberto={e.menuEnvio} desligado={desligado} />,
  ];

  return (
    <>
      <div className="uniforms-wide compras-largo stepper-caixa" ref={caixaDoAnel} />
      {[
        <EtapaPessoa key="pessoa" ctl={ctl} e={e} />,
        <EtapaEmpresa key="empresa" ctl={ctl} e={e} />,
        <EtapaClinica key="clinica" ctl={ctl} e={e} />,
        <EtapaResponsavel key="responsavel" ctl={ctl} e={e} />,
        <EtapaRevisao key="revisao" ctl={ctl} g={g} />,
      ].map((conteudo, k) => (
        <div
          key={k}
          className="uniforms-wide compras-etapa"
          style={mostrar(k === e.passo)}
          ref={(n) => {
            etapas.current[k] = n;
          }}
          role="group"
          aria-label={"Etapa " + (k + 1) + " de " + R.ETAPAS.length + ": " + R.ETAPAS[k]}
        >
          {conteudo}
        </div>
      ))}
      <p className="uniforms-wide profiles-error" role="alert">
        {e.erro}
      </p>
      {/* Com a guia fechada, o aviso aparece na página (ExamesTela). */}
      <p className="uniforms-wide profiles-note" role="status">
        {ctl.form.hidden ? "" : e.aviso}
      </p>
      <div className="uniforms-wide compras-form-rodape compras-etapas-nav exam-actions">{rodape.filter(Boolean)}</div>
    </>
  );
}

/** Salvar e enviar (avião de papel): o menu E-mail/WhatsApp/SMS salva e abre o aplicativo; nada é enviado sozinho. */
function Enviar({ ctl, aberto, desligado }: { ctl: ControleExames; aberto: boolean; desligado: true | undefined }) {
  const envio = useRef<HTMLDivElement>(null);
  // O menu fecha com um clique fora dele.
  useLayoutEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (!envio.current?.contains(ev.target as Node) && ctl.loja.ler().menuEnvio) ctl.mudar({ menuEnvio: false });
    };
    document.addEventListener("click", fora);
    return () => document.removeEventListener("click", fora);
  }, [ctl]);
  return (
    <div
      ref={envio}
      className="exam-send"
      onKeyDown={(ev) => {
        if (ev.key === "Escape" && aberto) {
          ctl.mudar({ menuEnvio: false });
          envio.current?.querySelector<HTMLButtonElement>(":scope>button")?.focus();
          ev.stopPropagation();
        }
      }}
    >
      <BotaoRedondo
        rotulo="Salvar e enviar"
        d={ICO.aviao}
        menu
        aberto={aberto}
        desligado={desligado}
        aoClicar={() => ctl.mudar({ menuEnvio: !aberto })}
      />
      <div className="exam-send-menu" hidden={!aberto} role="menu">
        <BotaoRedondo
          rotulo="E-mail"
          d={ICO.email}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("email")}
        />
        <BotaoRedondo
          rotulo="WhatsApp"
          d={ICO.conversa}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("whatsapp")}
        />
        <BotaoRedondo
          rotulo="SMS"
          d={ICO.sms}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("sms")}
        />
      </div>
    </div>
  );
}
