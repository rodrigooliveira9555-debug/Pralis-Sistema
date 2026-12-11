import { useEffect, useRef, useState } from "react";
import { saleTotal } from "@cicluz/shared/dp/uniformes-saldo.ts";
import { site, type MovimentoUniforme } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { ICONE } from "../../site/icones.ts";
import { BotaoIcone, Svg } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import * as R from "./entrega-regras.ts";
import { lancamentos } from "./Entrega.tsx";

// Histórico de DES - Uniformes Entrega (-) Recebimento (+) (antes renderHistory de dist/uniforms.js): as mesmas colunas, selos e ações
// de antes, agora com busca (pessoa, cargo ou peça) e filtros de tipo, situação e termo. As ações abrem as janelas do site.

const STATUS: Record<string, [string, string]> = {
  ATIVO: ["Registrado", "p-green"],
  CORRIGIDO: ["Corrigido", "p-yellow"],
  CANCELADO: ["Cancelado", "p-red"],
};
const COMPROVANTE = "M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21zM10 8h4M10 12h4";

export function HistoricoEntrega({
  movimentos,
  podeEditar,
  termo,
}: {
  movimentos: R.Lancamento[];
  podeEditar: boolean;
  /** Sobe quando o resumo pede "Ver" os termos pendentes. */
  termo: number;
}) {
  const [f, mudar] = useState<R.FiltroDoHistorico>({ busca: "", tipo: "", situacao: "", termo: "" });
  const busca = useRef<HTMLInputElement>(null);
  const tipo = useRef<HTMLSelectElement>(null);
  const termoSel = useRef<HTMLSelectElement>(null);
  const casa = useRef<HTMLDivElement>(null);
  const U = site().CicluzUniformUI!;
  const L = lancamentos()!;
  const st = site().CicluzUniformStore;
  // Antes da primeira leitura (ou se ela falhou) não há o que dizer de vazio: o aviso do topo da tela explica.
  const lido = !!st?.carregado() && !st.failed?.();
  useEffect(() => {
    if (!termo) return;
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", situacao: "", termo: "pendente" });
    casa.current?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    termoSel.current?.focus({ preventScroll: true });
  }, [termo]);
  const lista = R.ordenar(R.filtrarHistorico(movimentos, f, U.uniformName));
  const filtrando = Boolean(f.busca.trim() || f.tipo || f.situacao || f.termo);
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", situacao: "", termo: "" });
    tipo.current?.focus();
  };
  const muda = (p: Partial<R.FiltroDoHistorico>) => mudar((a) => ({ ...a, ...p }));
  return (
    <div className="dp-foco" ref={casa}>
      <QuadroHistorico
        rotulo="Lançamento de Uniforme"
        dica="Novo lançamento de entrega, venda, devolução ou descarte"
        aoNovo={L.novo}
        total={movimentos.length}
      >
        {movimentos.length > 1 ? (
          <div className="form-fields uniforms-selector dp-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Pessoa, cargo ou peça…"
                aria-label="Buscar lançamento"
                onInput={(ev) => muda({ busca: ev.currentTarget.value })}
              />
            </label>
            <label>
              Tipo
              <select
                ref={tipo}
                aria-label="Tipo de lançamento"
                value={f.tipo}
                onChange={(ev) => muda({ tipo: ev.currentTarget.value })}
              >
                <option value="">Todos os tipos</option>
                {R.TIPOS.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Situação
              <select
                aria-label="Situação do lançamento"
                value={f.situacao}
                onChange={(ev) => muda({ situacao: ev.currentTarget.value })}
              >
                <option value="">Todas</option>
                {R.SITUACOES.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Termo
              <select
                ref={termoSel}
                aria-label="Termo de responsabilidade"
                value={f.termo}
                onChange={(ev) => muda({ termo: ev.currentTarget.value as R.FiltroDoHistorico["termo"] })}
              >
                <option value="">Todos</option>
                <option value="pendente">Termo pendente</option>
                <option value="assinado">Termo assinado</option>
              </select>
            </label>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando
            ? "Mostrando " + lista.length + " de " + movimentos.length + " lançamento(s)."
            : movimentos.length
              ? movimentos.length + " lançamento(s), do mais recente ao mais antigo."
              : "Nenhum lançamento registrado."}
        </p>
        <div className="uniforms-table-wrap">
          {!movimentos.length && !lido ? null : !movimentos.length ? (
            <div className="compras-vazio dp-vazio">
              <b>Nenhum uniforme entregue ainda.</b>
              <p>
                Em Lançamento de Uniforme, escolha o colaborador: o bonequinho mostra as peças do cargo e quantas
                faltam. Depois da entrega, imprima o termo e marque a data em que ele assinou.
              </p>
            </div>
          ) : lista.length ? (
            <Tabela
              cabecalho={[
                "Data",
                "Colaborador",
                "Situação",
                "Cargo",
                "Tipo",
                "Uniforme",
                "Qtd.",
                "Valor da venda",
                "Status",
                "Ações",
              ]}
            >
              {lista.map((m) => (
                <Linha key={m.id} m={m as MovimentoUniforme & R.Lancamento} podeEditar={podeEditar} />
              ))}
            </Tabela>
          ) : (
            <div className="compras-vazio dp-vazio">
              <b>Nenhum lançamento com estes filtros.</b>
              <button className="btn secondary" type="button" onClick={limpar}>
                Limpar os filtros
              </button>
            </div>
          )}
        </div>
      </QuadroHistorico>
    </div>
  );
}

function Linha({ m, podeEditar }: { m: MovimentoUniforme & R.Lancamento; podeEditar: boolean }) {
  const U = site().CicluzUniformUI!;
  const L = lancamentos()!;
  const st = site().CicluzUniformStore;
  // Antes da primeira leitura (ou se ela falhou) não há o que dizer de vazio: o aviso do topo da tela explica.
  const lido = !!st?.carregado() && !st.failed?.();
  const ativo = L.ativo(m);
  const [statusTexto, statusCor] = STATUS[m.status] || [m.status, ""];
  const cancelado = m.status === "CANCELADO";
  return (
    <tr className={cancelado ? "is-cancelled" : undefined}>
      <td>{dataBR(m.date)}</td>
      <td>{m.collaboratorName}</td>
      <td>
        <span className={"pill " + (ativo ? "p-green" : "p-red")}>{ativo ? "Ativo" : "Inativo"}</span>
      </td>
      <td>{m.jobName || "—"}</td>
      <td>{m.type}</td>
      <td className="uniforms-lines">
        {m.items.map((i, n) => (
          <span key={n}>{U.uniformName(i.uniformId)}</span>
        ))}
      </td>
      <td className="uniforms-lines uniforms-num">
        {m.items.map((i, n) => (
          <span key={n}>{String(i.quantity)}</span>
        ))}
      </td>
      <td className="uniforms-num">{m.type === "VENDIDO" ? U.money(saleTotal(m)) : "—"}</td>
      <td>
        <span className={"pill " + statusCor}>{statusTexto}</span>
        {m.type === "ENTREGUE" && !cancelado ? (
          <>
            {" "}
            <span className={"pill " + (m.termoAssinadoEm ? "p-green" : "p-yellow")}>
              {m.termoAssinadoEm ? "Termo assinado" : "Termo pendente"}
            </span>
          </>
        ) : null}
      </td>
      <td className="uniforms-row-actions">
        <BotaoIcone rotulo="Visualizar detalhes" icone="ver" onClick={() => L.detalhes(m.id)} />
        {L.temComprovante(m.type) ? (
          <button
            className="uniforms-icon-action"
            type="button"
            data-tip={"Comprovante de " + m.collaboratorName}
            aria-label={"Comprovante de " + m.collaboratorName}
            onClick={() => L.comprovante(m.id)}
          >
            <Svg d={COMPROVANTE} />
          </button>
        ) : null}
        {!cancelado && podeEditar ? (
          <>
            <BotaoIcone rotulo="Editar lançamento" icone="editar" destaque onClick={() => L.editar(m.id)} />
            <button
              className="uniforms-icon-action"
              type="button"
              data-tip="Cancelar lançamento"
              aria-label="Cancelar lançamento"
              onClick={() => L.cancelar(m.id)}
            >
              <Svg d={ICONE.proibido} />
            </button>
          </>
        ) : null}
      </td>
    </tr>
  );
}
