import { useRef, useState } from "react";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import type { ControleExames } from "./controle.ts";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";
import * as V from "./vencimento.ts";

// Lista dos exames (aba Exames): a busca pelo nome e, num toque, os filtros de tipo e andamento; cada exame é uma linha (o nome, o tipo,
// a data e a unidade, e o status e o resultado na ponta) que abre o exame com o que fazer com ele (Janelas.tsx, "detalhes").
// Antes: tabela de 7 colunas com até dez botões de ícone em cada linha.

const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso.';
type FiltroHistorico = { busca: string; tipo: string; andamento: string };

export function Historico({ ctl, saude, todos }: { ctl: ControleExames; saude: boolean; todos: ExameGravado[] }) {
  const [f, mudar] = useState<FiltroHistorico>({ busca: "", tipo: "", andamento: "" });
  const [verFiltros, setVerFiltros] = useState(false);
  const busca = useRef<HTMLInputElement>(null);
  const F = site().CicluzExamFlow;
  const andamentoDe = (x: ExameGravado) => (F ? F.statusOf(x)[0] : x.scheduleStatus);
  const andamentos = [...new Set(todos.map(andamentoDe))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const lista = V.filtrarHistorico(todos, f, andamentoDe);
  const filtrando = Boolean(f.busca.trim() || f.tipo || f.andamento);
  const filtrosAbertos = verFiltros || Boolean(f.tipo || f.andamento);
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", andamento: "" });
    busca.current?.focus();
  };
  return (
    <div className="uniforms-history">
      <QuadroHistorico
        rotulo="Lançamento de Exame Ocupacional"
        dica="Novo encaminhamento de exame ocupacional"
        aoNovo={ctl.novo}
        total={todos.length}
      >
        {saude && todos.length > 1 ? (
          <div className="form-fields uniforms-selector exames-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Nome do colaborador…"
                aria-label="Buscar exame pelo colaborador"
                onInput={(ev) => {
                  const v = ev.currentTarget.value;
                  mudar((a) => ({ ...a, busca: v }));
                }}
              />
            </label>
            <button
              className="btn ghost exames-filtros-botao"
              type="button"
              aria-expanded={filtrosAbertos}
              aria-controls="exames-mais-filtros"
              onClick={() => setVerFiltros(!filtrosAbertos)}
            >
              {filtrosAbertos ? "Menos filtros" : "Filtrar por tipo e andamento"}
            </button>
            <div id="exames-mais-filtros" className="exames-mais-filtros" hidden={!filtrosAbertos}>
              <label>
                Tipo
                <select
                  aria-label="Tipo de exame"
                  value={f.tipo}
                  onChange={(ev) => {
                    const v = ev.currentTarget.value;
                    mudar((a) => ({ ...a, tipo: v }));
                  }}
                >
                  <option value="">Todos os tipos</option>
                  {R.TIPOS.map((t) => (
                    <option key={t} value={t}>
                      {R.rotuloDoTipo(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Andamento
                <select
                  aria-label="Andamento do exame"
                  value={f.andamento}
                  onChange={(ev) => {
                    const v = ev.currentTarget.value;
                    mudar((a) => ({ ...a, andamento: v }));
                  }}
                >
                  <option value="">Todos</option>
                  {andamentos.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {!saude
            ? ""
            : filtrando
              ? "Mostrando " + lista.length + " de " + todos.length + " exame(s)."
              : R.fraseDoHistorico(todos.length)}
        </p>
        {!saude ? (
          <p className="people-alert">{SEM_SAUDE}</p>
        ) : !todos.length ? (
          <div className="compras-vazio exames-vazio">
            <b>Nenhum exame lançado ainda.</b>
            <p>
              O primeiro costuma ser o admissional: toque em Lançamento de Exame Ocupacional e siga as etapas (pessoa,
              empresa, clínica, responsável e revisão). Depois do exame, toque nele aqui para registrar o resultado e
              receber o ASO.
            </p>
          </div>
        ) : lista.length ? (
          <div className="compras-lista exames-lista" role="group" aria-label="Exames lançados">
            {R.ordenarHistorico(lista).map((x) => (
              <LinhaDoExame key={x.id} ctl={ctl} x={x} />
            ))}
          </div>
        ) : (
          <div className="compras-vazio exames-vazio">
            <b>Nenhum exame com estes filtros.</b>
            <button className="btn secondary" type="button" onClick={limpar}>
              Limpar os filtros
            </button>
          </div>
        )}
      </QuadroHistorico>
    </div>
  );
}

/** Uma linha por exame: tocar abre o exame (o que fazer com ele e a guia). */
function LinhaDoExame({ ctl, x }: { ctl: ControleExames; x: ExameGravado }) {
  const F = site().CicluzExamFlow;
  const [situacao, cor] = F ? F.statusOf(x) : [x.scheduleStatus, R.PILL_DA_AGENDA[x.scheduleStatus]];
  const quando = x.date ? dataBR(x.date) + (x.time ? " " + x.time : "") : "Sem data";
  const unidade = ctl.unidade(x.unit)?.label || "";
  return (
    <LinhaLista
        icone="exame"
        titulo={x.personName}
        texto={[R.rotuloDoTipo(x.type), quando, unidade].filter(Boolean).join(" · ")}
        rotulo={"Abrir exame de " + x.personName + ": " + R.rotuloDoTipo(x.type) + ", " + quando + ", " + situacao}
        aoClicar={() => ctl.abrirJanela({ tipo: "detalhes", x })}
        direita={
          <span className="exames-linha-pilulas">
            <span className={"pill " + cor}>{situacao}</span>
            <span className={"pill " + R.PILL_DO_RESULTADO[x.result]}>{x.result}</span>
          </span>
        }
      />
  );
}
