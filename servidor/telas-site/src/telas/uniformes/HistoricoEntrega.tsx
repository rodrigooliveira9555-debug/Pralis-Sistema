import { useEffect, useRef, useState } from "react";
import { saleTotal } from "@cicluz/shared/dp/uniformes-saldo.ts";
import { site, type MovimentoUniforme } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import * as R from "./entrega-regras.ts";
import { lancamentos } from "./Entrega.tsx";

// Histórico de DES - Uniformes Entrega (-) Recebimento (+) (aba Lançamentos). Desde 16/12/2026 (Marco: "trabalhar por etapa", "muita
// informação numa página só"; o molde de DES - Exames Ocupacionais) cada lançamento é uma linha (a pessoa, a data, o tipo e as peças, e
// o status e o termo na ponta) que abre o lançamento com o que fazer com ele. Antes: tabela de dez colunas com até quatro botões de
// ícone por linha. A busca fica à vista; tipo, situação e termo num toque. As ações abrem as janelas do site.

const STATUS: Record<string, [string, string]> = {
  ATIVO: ["Registrado", "p-green"],
  CORRIGIDO: ["Corrigido", "p-yellow"],
  CANCELADO: ["Cancelado", "p-red"],
};
type Lancamento = MovimentoUniforme & R.Lancamento;

export function HistoricoEntrega({
  movimentos,
  podeEditar,
  termo,
}: {
  movimentos: R.Lancamento[];
  podeEditar: boolean;
  /** Sobe quando o "Para fazer agora" pede "Ver" os termos pendentes. */
  termo: number;
}) {
  const [f, mudar] = useState<R.FiltroDoHistorico>({ busca: "", tipo: "", situacao: "", termo: "" });
  const [verFiltros, setVerFiltros] = useState(false);
  const [aberto, abrir] = useState<string | null>(null);
  const busca = useRef<HTMLInputElement>(null);
  const termoSel = useRef<HTMLSelectElement>(null);
  const casa = useRef<HTMLDivElement>(null);
  const U = site().CicluzUniformUI!;
  const st = site().CicluzUniformStore;
  // Antes da primeira leitura (ou se ela falhou) não há o que dizer de vazio: o aviso do topo da tela explica.
  const lido = !!st?.carregado() && !st.failed?.();
  useEffect(() => {
    if (!termo) return;
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", situacao: "", termo: "pendente" });
    setVerFiltros(true);
    casa.current?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    termoSel.current?.focus({ preventScroll: true });
  }, [termo]);
  const lista = R.ordenar(R.filtrarHistorico(movimentos, f, U.uniformName));
  const filtrando = Boolean(f.busca.trim() || f.tipo || f.situacao || f.termo);
  const filtrosAbertos = verFiltros || Boolean(f.tipo || f.situacao || f.termo);
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", situacao: "", termo: "" });
    busca.current?.focus();
  };
  const muda = (p: Partial<R.FiltroDoHistorico>) => mudar((a) => ({ ...a, ...p }));
  const m = aberto ? (movimentos.find((x) => x.id === aberto) as Lancamento | undefined) : undefined;
  return (
    <div className="dp-foco" ref={casa}>
      <QuadroHistorico
        rotulo="Lançamento de Uniforme"
        dica="Novo lançamento de entrega, venda, devolução ou descarte"
        aoNovo={() => lancamentos()?.novo()}
        total={movimentos.length}
      >
        {movimentos.length > 1 ? (
          <div className="form-fields uniforms-selector exames-filtros">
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
            <button
              className="btn ghost exames-filtros-botao"
              type="button"
              aria-expanded={filtrosAbertos}
              aria-controls="uniformes-mais-filtros"
              onClick={() => setVerFiltros(!filtrosAbertos)}
            >
              {filtrosAbertos ? "Menos filtros" : "Filtrar por tipo, situação e termo"}
            </button>
            <div id="uniformes-mais-filtros" className="exames-mais-filtros" hidden={!filtrosAbertos}>
              <label>
                Tipo
                <select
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
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando
            ? "Mostrando " + lista.length + " de " + movimentos.length + " lançamento(s)."
            : movimentos.length
              ? movimentos.length + " lançamento(s), do mais recente ao mais antigo."
              : ""}
        </p>
        {!movimentos.length && !lido ? null : !movimentos.length ? (
          <div className="compras-vazio dp-vazio">
            <b>Nenhum uniforme entregue ainda.</b>
            <p>
              Toque em Lançamento de Uniforme e siga as etapas: quem e o quê, as peças (o bonequinho mostra as do cargo
              e quantas faltam) e a revisão. Depois da entrega, toque no lançamento aqui para imprimir o termo e marcar
              a data em que ele assinou.
            </p>
          </div>
        ) : lista.length ? (
          <div className="compras-lista exames-lista" role="group" aria-label="Lançamentos de uniforme">
            {lista.map((x) => (
              <LinhaDoLancamento key={x.id} m={x as Lancamento} aoAbrir={() => abrir(x.id)} />
            ))}
          </div>
        ) : (
          <div className="compras-vazio dp-vazio">
            <b>Nenhum lançamento com estes filtros.</b>
            <button className="btn secondary" type="button" onClick={limpar}>
              Limpar os filtros
            </button>
          </div>
        )}
      </QuadroHistorico>
      {m ? <JanelaDoLancamento key={m.id} m={m} podeEditar={podeEditar} aoFechar={() => abrir(null)} /> : null}
    </div>
  );
}

const pecas = (m: Lancamento) =>
  m.items.map((i) => site().CicluzUniformUI!.uniformName(i.uniformId) + " ×" + i.quantity).join(", ");

/** Uma linha por lançamento: tocar abre o lançamento (o que fazer com ele). */
function LinhaDoLancamento({ m, aoAbrir }: { m: Lancamento; aoAbrir: () => void }) {
  const U = site().CicluzUniformUI!;
  const ativo = lancamentos()?.ativo(m) ?? true;
  const [statusTexto, statusCor] = STATUS[m.status] || [m.status, ""];
  const nome = m.collaboratorName + (ativo ? "" : " (inativo)");
  const texto = [dataBR(m.date), m.type, pecas(m), m.type === "VENDIDO" ? U.money(saleTotal(m)) : ""].filter(Boolean);
  const termo =
    m.type === "ENTREGUE" && m.status !== "CANCELADO" ? (m.termoAssinadoEm ? "Termo assinado" : "Termo pendente") : "";
  return (
    <LinhaLista
      icone="camisa"
      titulo={nome}
      texto={texto.join(" · ")}
      rotulo={
        "Abrir lançamento de " +
        nome +
        ": " +
        m.type +
        ", " +
        dataBR(m.date) +
        ", " +
        statusTexto +
        (termo ? ", " + termo : "")
      }
      aoClicar={aoAbrir}
      direita={
        <span className="exames-linha-pilulas">
          {m.status !== "ATIVO" ? <span className={"pill " + statusCor}>{statusTexto}</span> : null}
          {termo ? <span className={"pill " + (m.termoAssinadoEm ? "p-green" : "p-yellow")}>{termo}</span> : null}
        </span>
      }
    />
  );
}

/** O lançamento aberto: o resumo e as ações por extenso (antes, ícones em cada linha da tabela). Cada ação abre a janela do site. */
function JanelaDoLancamento({ m, podeEditar, aoFechar }: { m: Lancamento; podeEditar: boolean; aoFechar: () => void }) {
  const L = lancamentos()!;
  const [statusTexto] = STATUS[m.status] || [m.status];
  const cancelado = m.status === "CANCELADO";
  const acoes: { rotulo: string; fazer: () => void; destaque?: boolean }[] = [];
  if (L.temComprovante(m.type))
    acoes.push({
      rotulo: m.type === "ENTREGUE" ? "Termo de responsabilidade" : "Comprovante",
      fazer: () => L.comprovante(m.id),
      destaque: m.type === "ENTREGUE" && !cancelado && !m.termoAssinadoEm,
    });
  acoes.push({ rotulo: "Ver detalhes", fazer: () => L.detalhes(m.id) });
  if (!cancelado && podeEditar)
    acoes.push(
      { rotulo: "Editar lançamento", fazer: () => L.editar(m.id) },
      { rotulo: "Cancelar lançamento", fazer: () => L.cancelar(m.id) },
    );
  // A ação fecha esta janela e abre a do site (uma janela por vez).
  const fazer = (acao: () => void) => () => {
    aoFechar();
    acao();
  };
  return (
    <Janela titulo={"Lançamento — " + m.collaboratorName} aoFechar={aoFechar}>
      <p className="profiles-note">
        {dataBR(m.date) + " · " + m.type + " · " + statusTexto + (m.jobName ? " · " + m.jobName : "")}
      </p>
      <div className="exames-acoes" role="group" aria-label={"O que fazer com o lançamento de " + m.collaboratorName}>
        {acoes.map((a) => (
          <button
            key={a.rotulo}
            type="button"
            className={"btn" + (a.destaque ? "" : " secondary")}
            onClick={fazer(a.fazer)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <p className="profiles-note">{"Peças: " + pecas(m) + "."}</p>
      {m.type === "ENTREGUE" && !cancelado ? (
        <p className="profiles-note">
          {m.termoAssinadoEm
            ? "Termo assinado em " + dataBR(m.termoAssinadoEm.slice(0, 10)) + "."
            : "Termo ainda não assinado: sem ele, nenhum desconto vale. Abra o termo, imprima e marque a data da assinatura."}
        </p>
      ) : null}
    </Janela>
  );
}
