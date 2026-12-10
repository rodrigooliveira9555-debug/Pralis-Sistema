import { useLayoutEffect, useRef, useState } from "react";
import {
  NIVEIS,
  TIPOS_DE_RISCO,
  type Nivel,
  type PgrResposta,
  type Risco,
  type TipoDeRisco,
} from "@cicluz/shared/dp/pgr.ts";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePgr } from "./controle.ts";
import * as R from "./regras.ts";

// Janelas do risco do cargo (PLT §4.9.1; CONV L173 e L176): cadastrar ou editar (tipo, inclusive psicossocial, perigo, nível, medidas e
// EPI) e tirar o risco do cargo. O nível é do PGR, não sai do nome do cargo (CONV L1135).

type Cargo = { chave: string; nome: string };

/** Janela do risco: cargo, tipo, perigo, nível, componente (só no químico), medidas e EPI. */
export function JanelaRisco({
  ctl,
  d,
  cargos,
  risco,
  cargo,
}: {
  ctl: ControlePgr;
  d: PgrResposta;
  cargos: Cargo[];
  risco: Risco | null;
  cargo: string;
}) {
  const [tipo, setTipo] = useState<TipoDeRisco>(risco?.tipo ?? "fisico");
  const [cargoEscolhido, setCargo] = useState(risco?.cargoChave ?? cargo);
  const [nivel, setNivel] = useState<Nivel>(risco?.nivel ?? "baixo");
  const [componente, setComponente] = useState(risco?.componenteId ?? "");
  const perigo = useRef<HTMLInputElement>(null);
  const medidas = useRef<HTMLTextAreaElement>(null);
  // O EPI fica no estado (pelo id da peça), não no value da caixa: o site formata o texto dos campos ao sair deles (uni-60 viraria Uni-60).
  const [epiPecas, setEpiPecas] = useState<string[]>(risco?.epiPecas ?? []);
  useLayoutEffect(() => {
    if (perigo.current) perigo.current.value = risco?.perigo ?? "";
    const t = medidas.current!;
    t.value = risco?.medidas ?? "";
    const parar = (ev: Event) => ev.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [risco]);
  // O cargo que saiu da tela de cargos continua na lista enquanto o risco for dele.
  const opcoes =
    cargos.some((c) => c.chave === cargoEscolhido) || !cargoEscolhido
      ? cargos
      : [
          ...cargos,
          { chave: cargoEscolhido, nome: R.nomesDosCargos(cargos, d.cargos).get(cargoEscolhido) ?? cargoEscolhido },
        ];
  const componentes = R.componentesParaEscolher(d.componentes, risco?.componenteId ?? null);
  const salvar = () => {
    if (!cargoEscolhido) return "Escolha o cargo.";
    return ctl.gravarRisco(risco?.id ?? null, {
      cargoChave: cargoEscolhido,
      tipo,
      perigo: perigo.current?.value ?? "",
      nivel,
      componenteId: tipo === "quimico" && componente ? componente : null,
      medidas: medidas.current?.value ?? "",
      epiPecas: d.epis
        .map((e) => e.id)
        .filter((id) => epiPecas.includes(id))
        .concat(epiPecas.filter((id) => !d.epis.some((e) => e.id === id))),
      versao: risco?.versao ?? null,
    });
  };
  return (
    <Janela titulo={risco ? "Editar risco" : "Novo risco"} salvar={salvar} aoFechar={() => ctl.mudar({ janela: null })}>
      <label>
        Cargo *
        <select aria-label="Cargo" value={cargoEscolhido} onChange={(e) => setCargo(e.currentTarget.value)}>
          <option value="">Escolha o cargo</option>
          {opcoes.map((c) => (
            <option key={c.chave} value={c.chave}>
              {c.nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tipo de risco *
        <select aria-label="Tipo de risco" value={tipo} onChange={(e) => setTipo(e.currentTarget.value as TipoDeRisco)}>
          {TIPOS_DE_RISCO.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        Perigo *
        <input
          ref={perigo}
          aria-label="Perigo"
          type="text"
          maxLength={200}
          placeholder="Ex.: calor do forno, pressão por metas"
        />
      </label>
      <label>
        Nível *
        <select aria-label="Nível" value={nivel} onChange={(e) => setNivel(e.currentTarget.value as Nivel)}>
          {NIVEIS.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label hidden={tipo !== "quimico"}>
        Componente químico
        <select
          aria-label="Componente químico"
          value={componente}
          onChange={(e) => setComponente(e.currentTarget.value)}
        >
          <option value="">Nenhum</option>
          {componentes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome + (c.restrito ? " (restrito)" : "")}
            </option>
          ))}
        </select>
      </label>
      <label>
        Medidas de prevenção
        <textarea ref={medidas} aria-label="Medidas de prevenção" rows={3} maxLength={1000} />
      </label>
      <fieldset className="uniforms-wide exam-complementary">
        <legend>EPI</legend>
        {d.epis.length ? (
          <div className="exam-comp-list">
            {d.epis.map((e) => (
              <label key={e.id} className="exam-comp-item">
                <input
                  type="checkbox"
                  checked={epiPecas.includes(e.id)}
                  onChange={(ev) => {
                    const marcado = ev.currentTarget.checked;
                    setEpiPecas((l) => (marcado ? [...l, e.id] : l.filter((x) => x !== e.id)));
                  }}
                />
                <span>{e.nome}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="profiles-note">Nenhuma peça de categoria EPI em DES - Tipos de Uniforme.</p>
        )}
      </fieldset>
    </Janela>
  );
}

/** Confirma tirar o risco do cargo (a auditoria guarda o que era). */
export function JanelaExcluir({ ctl, risco, descricao }: { ctl: ControlePgr; risco: Risco; descricao: string }) {
  return (
    <Janela
      titulo="Tirar o risco"
      rotuloSalvar="Tirar"
      salvar={() => ctl.excluirRisco(risco)}
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      <p className="uniforms-confirm-text">
        {"Tirar o risco " + descricao + "? Fica registrado quem tirou, quando e como era."}
      </p>
    </Janela>
  );
}
