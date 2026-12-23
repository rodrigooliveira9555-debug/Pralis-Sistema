import { useRef, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { dobrar } from "../../site/formato.ts";
import { site, type PessoaSelecionavel } from "../../site/globais.ts";
import { servePara, toposDoCadastro } from "./setor.ts";
import type { Modelo } from "./tipos.ts";

// Colaboradores para vincular: a busca, a lista de marcar e o filtro pelo setor do Horário / Escala escolhido.

export const pessoasAtivas = (): PessoaSelecionavel[] =>
  site()
    .CicluzPeople!.selectable()
    .filter((p) => p.active);
const doSetor = (m: Modelo | undefined, lista: PessoaSelecionavel[]) =>
  m?.unitIds?.length ? lista.filter((p) => servePara(m, p.id)) : lista;

/** Quem está marcado, na ordem em que foi marcado, e a busca. */
export function useMarcados() {
  const [marcados, setMarcados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  return {
    marcados,
    setMarcados,
    busca,
    setBusca,
    campo,
    /** Quem não aparece mais (outro setor, inativo) perde a marca. */
    podar(m: Modelo | undefined) {
      const dentro = new Set(doSetor(m, pessoasAtivas()).map((p) => p.id));
      setMarcados((l) => l.filter((id) => dentro.has(id)));
    },
    limpar() {
      setMarcados([]);
      setBusca("");
      if (campo.current) campo.current.value = "";
    },
  };
}

export function Pessoas({ sel, modelo }: { sel: ReturnType<typeof useMarcados>; modelo: Modelo | undefined }) {
  const { marcados, setMarcados } = sel;
  const todos = pessoasAtivas();
  const dentro = doSetor(modelo, todos);
  const fora = todos.length - dentro.length;
  const q = dobrar(sel.busca);
  const lista = dentro
    .filter((p) => dobrar(p.name).includes(q) || dobrar(p.jobName).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const filtro = modelo?.unitIds?.length ? toposDoCadastro(modelo) : null;
  return (
    <fieldset className="uniforms-wide jornada-people">
      <legend>Colaboradores *</legend>
      <input
        ref={sel.campo}
        type="search"
        placeholder="Buscar colaborador…"
        aria-label="Buscar colaborador"
        onInput={(e) => sel.setBusca(e.currentTarget.value)}
      />
      <p className="profiles-note" hidden={filtro === null}>
        {filtro === null
          ? ""
          : "Mostrando só os colaboradores de " +
            filtro +
            "." +
            (fora
              ? " " + fora + " colaborador(es) de outro setor ou sem setor no cadastro e no cargo não aparecem."
              : "")}
      </p>
      <div className="jornada-people-list">
        {lista.length ? null : (
          <p className="profiles-note">
            {q ? "Nenhum colaborador ativo encontrado." : "Nenhum colaborador ativo cadastrado."}
          </p>
        )}
        {lista.map((p) => (
          <label key={p.id} className="jornada-person">
            <input
              type="checkbox"
              value={p.id}
              checked={marcados.includes(p.id)}
              onChange={(e) => {
                const sim = e.currentTarget.checked;
                setMarcados((l) => (sim ? [...l, p.id] : l.filter((id) => id !== p.id)));
              }}
            />
            <span>{p.name}</span>
            <small>{p.jobName || "Cargo não informado"}</small>
          </label>
        ))}
      </div>
      <div className="jornada-people-tools">
        <Botao secundario onClick={() => setMarcados((l) => [...new Set([...l, ...lista.map((p) => p.id)])])}>
          Marcar todos da lista
        </Botao>
        <Botao secundario onClick={() => setMarcados([])}>
          Limpar seleção
        </Botao>
        <span className="profiles-note">
          {marcados.length ? marcados.length + " selecionado(s)" : "Nenhum selecionado"}
        </span>
      </div>
    </fieldset>
  );
}
