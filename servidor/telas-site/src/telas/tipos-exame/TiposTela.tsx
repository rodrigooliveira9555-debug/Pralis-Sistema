import { useState } from "react";
import type { TipoExame } from "@cicluz/shared/dp/tipos-exame.ts";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControleTipos, Mostrar } from "./controle.ts";
import { JanelaTipo } from "./JanelaTipo.tsx";
import { PorCargo, type ControlePorCargo } from "./PorCargo.tsx";

// DES - Tipos de Exame (Marco, 21/12/2026; decisões de 15/12, item 3: "Entra o cadastro 'Tipos de exame', com clínica e
// preparatórios"). Duas abas: os tipos (cada linha abre o cadastro dele) e Por cargo, que saiu de Exames Ocupacionais. O cadastro das
// clínicas não tem cartão no menu (Rodrigo, 18/11/2026, P-33): abre daqui.

type Aba = "tipos" | "cargo";
const ABAS: readonly (readonly [Aba, string])[] = [
  ["tipos", "Tipos de exame"],
  ["cargo", "Por cargo"],
];

export function TiposTela({ ctl, cargo }: { ctl: ControleTipos; cargo: ControlePorCargo }) {
  const e = useLoja(ctl.loja);
  const [aba, setAba] = useState<Aba>("tipos");
  const ordem = (a: TipoExame, b: TipoExame) => a.nome.localeCompare(b.nome, "pt-BR");
  const clinicos = e.tipos.filter((t) => t.grupo === "clinico").sort(ordem);
  const complementares = e.tipos.filter((t) => t.grupo === "complementar").sort(ordem);
  const desativados = complementares.filter((t) => !t.ativo).length;
  const vistos = complementares.filter((t) => t.ativo === (e.mostrar === "ativos"));
  const lendo = (e.carga === "lendo" || e.carga === "parado") && !e.tipos.length;
  return (
    <>
      <Abas
        prefixo="tipos-exame"
        rotulo="Tipos de Exame"
        abas={ABAS}
        atual={aba}
        aoTrocar={setAba}
        classe="exames-abas"
      />
      <PainelDaAba prefixo="tipos-exame" chave="tipos" atual={aba}>
        <p className="profiles-error" role="alert">
          {e.erro}
        </p>
        <p className="profiles-note" role="status">
          {lendo ? "Carregando…" : e.status}
        </p>
        {e.carga === "falha" ? (
          <button className="btn ghost" type="button" onClick={() => void ctl.carregar()}>
            Tentar de novo
          </button>
        ) : null}
        {e.tipos.length ? (
          <>
            <div className="actions exames-atalho">
              <button className="btn" type="button" onClick={() => ctl.mudar({ janela: "novo" })}>
                Novo tipo de exame
              </button>
              <button className="btn secondary" type="button" onClick={() => site().showPrestadores?.()}>
                Clínicas
              </button>
            </div>
            <SecaoLista titulo="Tipos da guia">
              {clinicos.map((t) => (
                <Linha key={t.id} ctl={ctl} t={t} />
              ))}
            </SecaoLista>
            <SecaoLista
              titulo="Exames complementares"
              corpo="livre"
              contagem={{ total: complementares.length - desativados, um: "exame", varios: "exames" }}
            >
              {desativados || e.mostrar === "desativados" ? (
                <div className="form-fields uniforms-selector exames-filtros">
                  <label>
                    Mostrar
                    <select
                      aria-label="Mostrar exames"
                      value={e.mostrar}
                      onChange={(ev) => ctl.mudar({ mostrar: ev.currentTarget.value as Mostrar })}
                    >
                      <option value="ativos">Ativos</option>
                      <option value="desativados">Desativados</option>
                    </select>
                  </label>
                </div>
              ) : null}
              {vistos.length ? (
                <div className="compras-lista" role="group" aria-label="Exames complementares">
                  {vistos.map((t) => (
                    <Linha key={t.id} ctl={ctl} t={t} />
                  ))}
                </div>
              ) : (
                <p className="profiles-empty">
                  {e.mostrar === "ativos" ? "Nenhum exame complementar ativo." : "Nenhum exame desativado."}
                </p>
              )}
            </SecaoLista>
          </>
        ) : null}
      </PainelDaAba>
      <PainelDaAba prefixo="tipos-exame" chave="cargo" atual={aba}>
        <PorCargo ctl={cargo} />
      </PainelDaAba>
      {e.janela ? (
        <JanelaTipo
          key={e.janela === "novo" ? "novo" : e.janela.id}
          ctl={ctl}
          tipo={e.janela === "novo" ? null : e.janela}
        />
      ) : null}
    </>
  );
}

/** O que já está preenchido, numa linha; o que falta fica dito, para o DP completar. */
function Linha({ ctl, t }: { ctl: ControleTipos; t: TipoExame }) {
  const clinica = t.prestadorId ? site().CicluzProviders?.byId(t.prestadorId)?.name : "";
  const usos = [
    t.cargos ? t.cargos + (t.cargos === 1 ? " cargo" : " cargos") : "",
    t.vagas ? t.vagas + (t.vagas === 1 ? " vaga" : " vagas") : "",
  ].filter(Boolean);
  const texto = [
    t.preparatorio ? "Preparo: " + t.preparatorio : "Sem preparatório",
    t.codigoEsocial ? "eSocial " + t.codigoEsocial : "sem código do eSocial",
    clinica,
    usos.length ? "sugerido em " + usos.join(" e ") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <LinhaLista
      icone="exame"
      titulo={t.nome}
      texto={texto}
      rotulo={"Editar " + t.nome}
      aoClicar={() => ctl.mudar({ janela: t, status: "" })}
      direita={t.ativo ? null : <span className="pill">Desativado</span>}
    />
  );
}
