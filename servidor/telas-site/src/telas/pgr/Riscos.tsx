import { useLayoutEffect, useRef, useState } from "react";
import {
  NIVEIS,
  TIPOS_DE_RISCO,
  type Nivel,
  type PgrResposta,
  type Risco,
  type TipoDeRisco,
} from "@cicluz/shared/dp/pgr.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePgr } from "./controle.ts";
import * as R from "./regras.ts";

// Riscos por cargo (PLT §4.9.1; CONV L173 e L176): tipo (inclui psicossocial), perigo, nível, medidas e EPI. O nível é do PGR, não sai
// do nome do cargo (CONV L1135). Os exames do cargo (PCMSO) continuam em DES - Exames Ocupacionais › Exames por cargo.

type Cargo = { chave: string; nome: string };

export function Riscos({
  ctl,
  d,
  cargos,
  nomes,
  filtro,
}: {
  ctl: ControlePgr;
  d: PgrResposta;
  cargos: Cargo[];
  nomes: Map<string, string>;
  filtro: string;
}) {
  const linhas = R.linhasDosRiscos(d, nomes, filtro);
  return (
    <section className="uniforms-history pgr-riscos">
      <h3 className="uniforms-heading">Riscos por cargo</h3>
      <p className="profiles-note">
        Os riscos de cada cargo conforme o PGR, inclusive os psicossociais, com o nível, as medidas de prevenção e o
        EPI. Os exames do cargo (PCMSO) ficam em DES - Exames Ocupacionais, em Exames por cargo.
      </p>
      <div className="form-fields uniforms-selector">
        <label className="uniforms-wide">
          Cargo
          <select aria-label="Cargo" value={filtro} onChange={(e) => ctl.mudar({ filtro: e.currentTarget.value })}>
            <option value="">Todos os cargos</option>
            {cargos.map((c) => (
              <option key={c.chave} value={c.chave}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      {d.podeEditar ? (
        <div className="actions">
          <button
            className="btn"
            type="button"
            onClick={() => ctl.mudar({ janela: { tipo: "risco", risco: null, cargo: filtro } })}
          >
            Novo risco
          </button>
        </div>
      ) : null}
      <div className="uniforms-table-wrap">
        {linhas.length ? (
          <Tabela
            cabecalho={[
              "Cargo",
              "Tipo",
              "Perigo",
              "Nível",
              "Medidas de prevenção",
              "EPI",
              ...(d.podeEditar ? ["Ações"] : []),
            ]}
          >
            {linhas.map((l) => (
              <tr key={l.risco.id}>
                <td>{l.cargo}</td>
                <td>{l.tipo}</td>
                <td>
                  {l.risco.perigo}
                  {l.componente ? <small className="uniforms-ref-note">{l.componente}</small> : null}
                </td>
                <td>
                  <span className={"pill " + R.PILL_DO_NIVEL[l.risco.nivel]}>{l.nivel}</span>
                </td>
                <td>{l.risco.medidas || "—"}</td>
                <td>{l.epi || "—"}</td>
                {d.podeEditar ? (
                  <td className="uniforms-row-actions">
                    <BotaoIcone
                      rotulo={"Editar o risco " + l.risco.perigo}
                      icone="editar"
                      destaque
                      onClick={() =>
                        ctl.mudar({ janela: { tipo: "risco", risco: l.risco, cargo: l.risco.cargoChave } })
                      }
                    />
                    <BotaoIcone
                      rotulo={"Tirar o risco " + l.risco.perigo}
                      icone="lixeira"
                      perigo
                      onClick={() =>
                        ctl.mudar({
                          janela: { tipo: "excluir", risco: l.risco, descricao: l.risco.perigo + " de " + l.cargo },
                        })
                      }
                    />
                  </td>
                ) : null}
              </tr>
            ))}
          </Tabela>
        ) : (
          <p className="profiles-empty">
            {filtro ? "Nenhum risco cadastrado para este cargo." : "Nenhum risco cadastrado."}
          </p>
        )}
      </div>
    </section>
  );
}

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
      <p className="uniforms-confirm-text">{"Tirar o risco " + descricao + "? A auditoria guarda o que era."}</p>
    </Janela>
  );
}
