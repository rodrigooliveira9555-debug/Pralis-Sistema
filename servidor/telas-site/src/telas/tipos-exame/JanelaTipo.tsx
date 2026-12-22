import { useLayoutEffect, useRef, useState } from "react";
import type { TipoExame } from "@cicluz/shared/dp/tipos-exame.ts";
import { site } from "../../site/globais.ts";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControleTipos } from "./controle.ts";

// Janela do tipo de exame: nome, código do eSocial, preparatório e clínica. O código e o preparatório são digitados pelo DP (o PCMSO e
// a clínica dizem): nada vem preenchido. Os cinco tipos da guia são fixos (nome e ativo não mudam). Excluir = desativar.

export function JanelaTipo({ ctl, tipo }: { ctl: ControleTipos; tipo: TipoExame | null }) {
  const fixo = tipo?.grupo === "clinico";
  const [prestador, setPrestador] = useState(tipo?.prestadorId ?? "");
  const [ativo, setAtivo] = useState(tipo?.ativo ?? true);
  const nome = useRef<HTMLInputElement>(null);
  const codigo = useRef<HTMLInputElement>(null);
  const preparo = useRef<HTMLTextAreaElement>(null);
  const PR = site().CicluzProviders;
  const clinicas = PR?.list({ service: "Medicina do Trabalho" }) ?? [];
  const atual = tipo?.prestadorId ? PR?.byId(tipo.prestadorId) : null;
  useLayoutEffect(() => {
    if (nome.current) nome.current.value = tipo?.nome ?? "";
    if (codigo.current) codigo.current.value = tipo?.codigoEsocial ?? "";
    const t = preparo.current!;
    t.value = tipo?.preparatorio ?? "";
    // O texto fica como foi escrito: o focusout não sobe ao site, que formataria.
    const parar = (ev: Event) => ev.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [tipo]);
  const salvar = () => {
    const n = fixo ? tipo.nome : (nome.current?.value.trim() ?? "");
    const c = codigo.current?.value.trim() ?? "";
    if (n.length < 2) return "Informe o nome do exame.";
    if (c && !/^\d{4}$/.test(c)) return "Código do eSocial: 4 números (Tabela 27), ou vazio.";
    return ctl.gravar(tipo?.id ?? null, {
      nome: n,
      codigoEsocial: c,
      preparatorio: preparo.current?.value ?? "",
      prestadorId: prestador || null,
      ativo,
      versao: tipo?.versao ?? null,
    });
  };
  const usos = tipo ? tipo.cargos + tipo.vagas : 0;
  return (
    <Janela
      titulo={tipo ? "Editar exame — " + tipo.nome : "Novo tipo de exame"}
      salvar={salvar}
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      {fixo ? (
        <p className="profiles-note">{tipo.nome} é um dos cinco tipos da guia: o nome é fixo.</p>
      ) : (
        <label>
          Nome do exame *
          <input
            ref={nome}
            aria-label="Nome do exame"
            type="text"
            maxLength={80}
            placeholder="Ex.: Raio-X de tórax"
            data-texto-livre=""
          />
        </label>
      )}
      <label>
        Código do eSocial (Tabela 27)
        <input
          ref={codigo}
          aria-label="Código do eSocial"
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="4 números"
        />
      </label>
      <label>
        Preparatório
        <textarea
          ref={preparo}
          aria-label="Preparatório"
          rows={3}
          maxLength={1000}
          placeholder="O que fazer antes do exame, como a clínica pede"
        />
      </label>
      <p className="profiles-note">O preparatório vai na guia e na mensagem para o colaborador.</p>
      <label>
        Clínica
        <select aria-label="Clínica" value={prestador} onChange={(ev) => setPrestador(ev.currentTarget.value)}>
          <option value="">Qualquer clínica</option>
          {clinicas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          {tipo?.prestadorId && !clinicas.some((p) => p.id === tipo.prestadorId) ? (
            <option value={tipo.prestadorId}>{atual ? atual.name + " (inativa)" : "Clínica não encontrada"}</option>
          ) : null}
        </select>
      </label>
      {tipo && !fixo ? (
        <div>
          <label className="exam-comp-item">
            <input
              type="checkbox"
              aria-label="Ativo"
              checked={ativo}
              onChange={(ev) => setAtivo(ev.currentTarget.checked)}
            />
            <span>Ativo (desmarque para desativar; o histórico fica)</span>
          </label>
          {!ativo && usos ? (
            <p className="people-alert">
              {"Sai da sugestão de " + usos + (usos === 1 ? " cargo ou vaga" : " cargos e vagas") + " na guia nova."}
            </p>
          ) : null}
        </div>
      ) : null}
    </Janela>
  );
}
