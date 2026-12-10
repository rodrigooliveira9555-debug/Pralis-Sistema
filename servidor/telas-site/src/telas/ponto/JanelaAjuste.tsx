import { useEffect, useRef, useState } from "react";
import { ROTULO_POSICAO, type Posicao, type TipoAjuste } from "@cicluz/shared/dp/ponto-encaixe.ts";
import { MOTIVO_MAX, MOTIVO_MIN, type PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";
import { useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePonto } from "./controle.ts";
import * as R from "./regras.ts";

// Ajuste de uma posição do dia (10.4): fica numa camada à parte, com motivo, quem e quando. A batida bruta nunca muda; "voltar ao
// automático" desfaz o ajuste da posição (o último ajuste de cada posição é o que vale). Só com "Aprovar ajustes de ponto".

const TIPOS: [TipoAjuste, string][] = [
  ["batida", "Usar uma batida do dia"],
  ["sem_marcacao", "Confirmar sem marcação"],
  ["horario_informado", "Informar o horário"],
  ["automatico", "Voltar ao automático"],
];

export function JanelaAjuste({ ctl, p, data }: { ctl: ControlePonto; p: PessoaNoDia; data: string }) {
  const posicoes = p.previsto.tipo === "trabalho" ? p.previsto.posicoes : [];
  const primeira =
    (p.dia.posicoes.find((x) => x.estado === "sem_marcacao" || x.estado === "fora") ?? p.dia.posicoes[0])?.posicao ?? 1;
  const [tipo, setTipo] = useState<TipoAjuste>(p.batidas.length ? "batida" : "sem_marcacao");
  const posicao = useRef<HTMLSelectElement>(null);
  const batida = useRef<HTMLSelectElement>(null);
  const hora = useRef<HTMLInputElement>(null);
  const motivo = useTexto("");
  // O site reorganiza a janela depois de aberta (dist/people-header-pilot.js) e o foco cai no <body>: devolve ao primeiro campo, para
  // quem usa teclado ou leitor de tela começar dentro da janela.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!posicao.current?.closest("dialog")?.contains(document.activeElement)) posicao.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, []);

  const salvar = () => {
    const m = motivo.valor().trim();
    if (m.length < MOTIVO_MIN) return "Escreva o motivo do ajuste.";
    const batidaId = tipo === "batida" ? batida.current?.value || null : null;
    const h = tipo === "horario_informado" ? hora.current?.value || null : null;
    if (tipo === "batida" && !batidaId) return "Escolha a batida.";
    if (tipo === "horario_informado" && !h) return "Informe o horário.";
    return ctl.ajustar({
      colaboradorId: p.colaboradorId,
      dia: data,
      posicao: Number(posicao.current?.value) as Posicao,
      tipo,
      batidaId,
      hora: h,
      motivo: m,
    });
  };

  return (
    <Janela
      titulo={"Ajustar ponto — " + p.nome}
      rotuloSalvar="Salvar ajuste"
      aoFechar={() => ctl.mudar({ janela: null })}
      salvar={salvar}
    >
      <p className="profiles-note">
        {R.rotuloDia(data) +
          " · Previsto: " +
          posicoes.map((x) => ROTULO_POSICAO[x.posicao] + " " + x.hora).join(" · ")}
      </p>
      <p className="profiles-note">
        {"Batidas do dia (não mudam): " + (p.batidas.map((b) => b.hora).join(" · ") || "nenhuma")}
      </p>
      <label>
        Posição *
        <select ref={posicao} defaultValue={String(primeira)} aria-label="Posição">
          {posicoes.map((x) => (
            <option key={x.posicao} value={x.posicao}>
              {ROTULO_POSICAO[x.posicao]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Ajuste *
        <select value={tipo} aria-label="Ajuste" onChange={(e) => setTipo(e.currentTarget.value as TipoAjuste)}>
          {TIPOS.map(([v, t]) => (
            <option key={v} value={v} disabled={v === "batida" && !p.batidas.length}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label hidden={tipo !== "batida"}>
        Batida *
        <select ref={batida} aria-label="Batida">
          {p.batidas.map((b) => (
            <option key={b.id} value={b.id}>
              {b.hora + (b.origem === "exemplo" ? " (exemplo)" : "") + " · NSR " + b.nsr}
            </option>
          ))}
        </select>
      </label>
      <label hidden={tipo !== "horario_informado"}>
        Horário *
        <input ref={hora} type="time" step={60} aria-label="Horário" />
      </label>
      <label>
        Motivo *
        <textarea ref={motivo.ref} rows={3} maxLength={MOTIVO_MAX} aria-label="Motivo" />
      </label>
      {p.ajustes.length ? (
        <div className="compras-lista" aria-label="Ajustes já feitos neste dia">
          {[...p.ajustes]
            .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
            .map((a) => (
              <p key={a.id} className="profiles-note">
                {R.quando(a.criadoEm) +
                  " · " +
                  ROTULO_POSICAO[a.posicao] +
                  ": " +
                  (TIPOS.find((t) => t[0] === a.tipo)?.[1] ?? a.tipo) +
                  (a.hora ? " " + a.hora : "") +
                  " — " +
                  a.motivo +
                  " (" +
                  a.porNome +
                  ")"}
              </p>
            ))}
        </div>
      ) : null}
    </Janela>
  );
}
