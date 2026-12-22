import { useRef, useState, type RefObject } from "react";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";
import * as V from "./vencimento.ts";

// Topo e aba Vencimentos de DES - Resultado de Exames (pedido do Marco, 10/12/2026: telas do DP "mais ricas, profissionais, fáceis de usar"): o
// resumo do vencimento em números e a seção "Vencimento por colaborador", com a linha do tempo dos exames de cada pessoa. Mesmas
// peças do Quadro de Lotação e do PGR (seção com contagem, linha de 52 px, âmbar para o que pede atenção). Só lê: os números saem dos
// exames que o site já tem (dueAt vem do servidor) e da antecedência do aviso nos Parâmetros da tela (o servidor a devolve em /api/dp/exames-cargo).

export type Filtro = { situacao: string; busca: string };
const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

/**
 * "Para fazer agora" (topo da aba Resultados, 15/12/2026): só o que pede ação — vencidos, a vencer no prazo do aviso, ASO para conferir e
 * quem está sem vencimento. Quem está em dia fica na aba Vencimentos (filtro Situação).
 */
export function ResumoExames({
  lista,
  aviso,
  aoVer,
  asoParaConferir,
}: {
  lista: V.Vencimento<ExameGravado>[];
  aviso: number;
  /** Mostra só as pessoas da situação em "Vencimento por colaborador". */
  aoVer: (s: V.Situacao) => void;
  /** Exames com o ASO recebido e ainda não conferido. */
  asoParaConferir: ExameGravado[];
}) {
  const r = V.resumo(lista);
  const nomes = (s: V.Situacao) => V.algunsNomes(lista.filter((v) => v.situacao === s).map((v) => v.nome));
  const ver = (s: V.Situacao, rotulo: string) =>
    r[s] ? (
      <button className="btn ghost" type="button" aria-label={"Ver " + rotulo} onClick={() => aoVer(s)}>
        Ver
      </button>
    ) : null;
  return (
    <SecaoLista titulo="Para fazer agora">
      <LinhaLista
        icone="alerta"
        titulo="Exames vencidos"
        texto={nomes("vencido") || "Nenhum exame vencido."}
        direita={
          <>
            <Numero valor={r.vencido} alerta={r.vencido > 0} />
            {ver("vencido", "os exames vencidos")}
          </>
        }
      />
      <LinhaLista
        icone="relogio"
        titulo={"A vencer em até " + plural(aviso, "dia", "dias")}
        texto={
          nomes("a_vencer") ||
          "Nenhum exame vence neste prazo. O prazo é o aviso de exames, nos Parâmetros do fim desta tela."
        }
        direita={
          <>
            <Numero valor={r.a_vencer} alerta={r.a_vencer > 0} />
            {ver("a_vencer", "os exames a vencer")}
          </>
        }
      />
      {r.lancado ? (
        <LinhaLista
          icone="calendario"
          titulo="Periódico já lançado"
          texto={"Venceu ou vai vencer e o periódico já foi lançado: " + nomes("lancado") + "."}
          direita={
            <>
              <Numero valor={r.lancado} />
              {ver("lancado", "quem já tem o periódico lançado")}
            </>
          }
        />
      ) : null}
      {asoParaConferir.length ? (
        <LinhaLista
          icone="documento"
          titulo="ASO para conferir"
          texto={
            "ASO recebido e ainda não conferido: " +
            V.algunsNomes(asoParaConferir.map((x) => x.personName)) +
            ". Toque no exame na lista para conferir."
          }
          direita={<Numero valor={asoParaConferir.length} alerta />}
        />
      ) : null}
      {r.sem ? (
        <LinhaLista
          icone="lista"
          titulo="Sem vencimento definido"
          texto="Sem ASO com o próximo periódico e sem periodicidade do cargo em DES - Tipos de Exame, na aba Por cargo."
          direita={
            <>
              <Numero valor={r.sem} />
              {ver("sem", "quem está sem vencimento definido")}
            </>
          }
        />
      ) : null}
    </SecaoLista>
  );
}

export function PorColaborador({
  lista,
  todos,
  filtro,
  mudar,
  tituloRef,
}: {
  lista: V.Vencimento<ExameGravado>[];
  todos: ExameGravado[];
  filtro: Filtro;
  mudar: (f: Partial<Filtro>) => void;
  tituloRef: RefObject<HTMLDivElement | null>;
}) {
  const busca = useRef<HTMLInputElement>(null);
  const situacao = useRef<HTMLSelectElement>(null);
  const [aberto, abrir] = useState<string | null>(null);
  const achados = V.filtrarVencimentos(lista, filtro);
  const filtrando = Boolean(filtro.situacao || filtro.busca.trim());
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ situacao: "", busca: "" });
    situacao.current?.focus();
  };
  return (
    <div className="exames-vencimentos" ref={tituloRef} tabIndex={-1}>
      <SecaoLista
        titulo="Vencimento por colaborador"
        corpo="livre"
        contagem={{ total: lista.length, um: "pessoa", varios: "pessoas" }}
      >
        <p className="profiles-note">
          Pessoas ativas e em admissão, do que pede ação ao que está em dia. Abra a linha do tempo para ver todos os
          exames da pessoa.
        </p>
        {lista.length ? (
          <div className="form-fields uniforms-selector exames-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Nome ou cargo…"
                aria-label="Buscar colaborador"
                onInput={(ev) => mudar({ busca: ev.currentTarget.value })}
              />
            </label>
            <label>
              Situação
              <select
                ref={situacao}
                aria-label="Situação do vencimento"
                value={filtro.situacao}
                onChange={(ev) => mudar({ situacao: ev.currentTarget.value })}
              >
                <option value="">Todas as situações</option>
                {(Object.keys(V.ROTULO) as V.Situacao[]).map((s) => (
                  <option key={s} value={s}>
                    {V.ROTULO[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando && lista.length
            ? "Mostrando " + plural(achados.length, "pessoa", "pessoas") + " de " + lista.length + "."
            : ""}
        </p>
        {!lista.length ? (
          <div className="compras-vazio exames-vazio">
            <b>Nenhuma pessoa ativa ou em admissão.</b>
            <p>Quem é cadastrado em DES - Simples Colaborador aparece aqui com o vencimento do exame.</p>
          </div>
        ) : !achados.length ? (
          <div className="compras-vazio exames-vazio">
            <b>Ninguém com estes filtros.</b>
            <button className="btn secondary" type="button" onClick={limpar}>
              Limpar os filtros
            </button>
          </div>
        ) : (
          <div className="compras-lista" role="group" aria-label="Vencimento por colaborador">
            {achados.map((v) => (
              <Pessoa
                key={v.id}
                v={v}
                todos={todos}
                aberto={aberto === v.id}
                alternar={() => abrir(aberto === v.id ? null : v.id)}
              />
            ))}
          </div>
        )}
      </SecaoLista>
    </div>
  );
}

function Pessoa({
  v,
  todos,
  aberto,
  alternar,
}: {
  v: V.Vencimento<ExameGravado>;
  todos: ExameGravado[];
  aberto: boolean;
  alternar: () => void;
}) {
  const id = "exames-tempo-" + v.id;
  const detalhe =
    (v.cargo ? v.cargo + " · " : "") +
    (v.status === "CANDIDATO" ? "em admissão · " : "") +
    (v.base
      ? R.tipoBonito(v.base.type) + " de " + dataBR(v.base.date) + " · vence " + dataBR(v.vence)
      : "nenhum exame com vencimento");
  return (
    <>
      <LinhaLista
        icone="pessoa"
        titulo={v.nome}
        texto={detalhe}
        direita={
          <>
            <span className={"pill " + V.PILL[v.situacao]}>{V.ROTULO[v.situacao]}</span>
            <button
              className="btn ghost"
              type="button"
              aria-expanded={aberto}
              aria-controls={id}
              aria-label={"Linha do tempo de " + v.nome}
              onClick={alternar}
            >
              {aberto ? "Fechar" : "Linha do tempo"}
            </button>
          </>
        }
      />
      <div className="exames-tempo" id={id} hidden={!aberto}>
        {aberto ? <LinhaDoTempo v={v} todos={todos} /> : null}
      </div>
    </>
  );
}

function LinhaDoTempo({ v, todos }: { v: V.Vencimento<ExameGravado>; todos: ExameGravado[] }) {
  const w = site();
  const F = w.CicluzExamFlow;
  const exames = V.linhaDoTempo(todos, v.id);
  const pedeAcao = v.situacao === "vencido" || v.situacao === "a_vencer";
  return (
    <>
      {exames.length ? (
        <ol className="exames-tempo-lista" aria-label={"Exames de " + v.nome + ", do mais antigo ao mais novo"}>
          {exames.map((x) => {
            const [andamento, cor] = F ? F.statusOf(x) : [x.scheduleStatus, R.PILL_DA_AGENDA[x.scheduleStatus] || ""];
            const cancelado = x.scheduleStatus === "Cancelado";
            return (
              <li
                key={x.id}
                className={
                  "exames-tempo-item" + (cancelado ? " is-cancelled" : "") + (x.id === v.base?.id ? " is-base" : "")
                }
              >
                <b>{(x.date ? dataBR(x.date) : "Sem data") + " · " + R.tipoBonito(x.type)}</b>
                <span className="exames-tempo-selos">
                  <span className={"pill " + cor}>{andamento}</span>
                  {x.dueAt ? <small>{"Vence " + dataBR(x.dueAt)}</small> : null}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="profiles-note">Nenhum exame lançado para {v.nome}.</p>
      )}
      <div className="actions">
        <button
          className={pedeAcao ? "btn" : "btn secondary"}
          type="button"
          onClick={() =>
            w.showExams?.({
              personId: v.id,
              type: v.status === "CANDIDATO" && !exames.length ? "ADMISSIONAL" : "PERIÓDICO",
            })
          }
        >
          {v.status === "CANDIDATO" && !exames.length ? "Lançar exame admissional" : "Lançar exame periódico"}
        </button>
      </div>
    </>
  );
}
