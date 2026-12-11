import { useRef, useState, type ReactNode } from "react";
import {
  abreManutencao,
  type AvaliacaoSetorResposta,
  type PendenciaLinha,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { confirmarPendencia, lerAvaliacaoSetor } from "../../api/avaliacao-setor.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { JanelaDescarte, JanelaPrazo, type Gravou } from "./JanelasPendencia.tsx";
import {
  casaFiltro,
  emAberto,
  ordenarAndamento,
  setoresDasPendencias,
  tipoDaPendencia,
  type FiltrosPendencia,
} from "./painel.ts";
import { seloDaPendencia, textoDoApontamento } from "./regras.ts";

// Pendências da avaliação do setor (decisões do Marco, 10/12/2026): o DP ou o gerente confirma ou descarta. Bem parcial ou parado:
// confirmar abre a manutenção no Patrimônio com o prazo escolhido (D1). Bem faltando: aquisição com prazo. Insumo: abre o pedido
// urgente de Compras já preenchido; só depois de enviado ao fornecedor a pendência fica confirmada (D2). Nada sai sozinho.
// Desde 10/12/2026: filtros por setor e tipo, contagem nas seções e "Em andamento" com o prazo, a vencida primeiro e o atalho para o
// bem no Patrimônio.

const TIPO = { manutencao: "Equipamento", faltando: "Bem faltando", insumo: "Insumo" } as const;

/** Abre o bem no RET - Patrimônios (onde fica o histórico de manutenção). */
const abrirBem = (bemId: string) =>
  site().CicluzComprasUI?.abrirTelaNova("/novo/patrimonios/" + encodeURIComponent(bemId));

export function Pendencias({
  d,
  aoGravar,
  aoAvisar,
}: {
  d: AvaliacaoSetorResposta;
  aoGravar: Gravou;
  aoAvisar: (erro: string) => void;
}) {
  const [janela, setJanela] = useState<ReactNode>(null);
  const [f, setF] = useState<FiltrosPendencia>({ setor: "", tipo: "", mostrar: "abertas" });
  const setorSel = useRef<HTMLSelectElement>(null);
  const fechar = () => setJanela(null);

  // Insumo: o pedido urgente de Compras (dist/compras/telas-cotacao.js) já preenchido; o gerente escolhe o fornecedor e envia.
  const pedir = async (p: PendenciaLinha) => {
    const compras = site().CicluzComprasCotacao;
    if (!compras)
      return aoAvisar("Compras não está disponível nesta conta. Peça a permissão de Compras ou descarte a pendência.");
    aoAvisar("");
    // Relê antes de abrir: se outra pessoa já decidiu, não abre um segundo pedido ao fornecedor.
    const agora = await lerAvaliacaoSetor();
    if (!agora.dados) return aoAvisar(agora.erro);
    if (!agora.dados.pendencias.some((x) => x.id === p.id && x.situacao === "pendente"))
      return aoGravar(agora.dados, "A pendência de " + p.nome + " já foi decidida por outra pessoa.");
    // A quantidade apontada é na unidade do estoque: o pedido abre em "Comprar em" = unidade do estoque (o gerente pode trocar).
    const unidade = site().CicluzComprasDados?.produto(p.produtoId!)?.unidade ?? "";
    const quantidade = String(p.quantidade ?? "").replace(".", ",");
    compras.pedidoUrgente([{ produtoId: p.produtoId!, quantidade, ...(unidade ? { compraEm: unidade } : {}) }], {
      // Só o setor: o detalhe é texto interno do avaliador e a observação vai ao fornecedor.
      observacao: "Avaliação do setor " + p.setor,
      aoEnviar: (rodadaId: string) =>
        void confirmarPendencia(p.id, { prazo: null, solicitacaoRef: rodadaId }).then((g) =>
          g.dados
            ? aoGravar(g.dados, "Pedido urgente de " + p.nome + " enviado e pendência confirmada.")
            : aoAvisar(g.erro),
        ),
    });
  };

  const todasPendentes = d.pendencias.filter((p) => p.situacao === "pendente");
  const todasAndamento = d.pendencias.filter((p) => p.situacao === "confirmada");
  const pendentes = todasPendentes.filter((p) => casaFiltro(p, f));
  const andamento = ordenarAndamento(
    todasAndamento.filter((p) => casaFiltro(p, f) && (f.mostrar === "todas" || emAberto(p))),
    d.hoje,
  );
  const filtrando = Boolean(f.setor || f.tipo);
  const setores = setoresDasPendencias(d.pendencias);
  const limpar = () => {
    setF({ ...f, setor: "", tipo: "" });
    requestAnimationFrame(() => setorSel.current?.focus());
  };

  const item = (p: PendenciaLinha) => {
    return (
      <td>
        {p.nome}
        <small className="uniforms-ref-note">{TIPO[tipoDaPendencia(p)]}</small>
      </td>
    );
  };
  const vazioFiltro = (
    <div className="compras-vazio">
      <b>Nada com estes filtros.</b>
      <button className="btn secondary" type="button" onClick={limpar}>
        Limpar os filtros
      </button>
    </div>
  );

  return (
    <>
      <SecaoLista
        titulo="Pendências para confirmar"
        corpo="livre"
        contagem={{ total: todasPendentes.length, um: "pendência", varios: "pendências" }}
      >
        {d.pendencias.length ? (
          <div className="form-fields uniforms-selector avaliacao-filtros">
            <label>
              Setor
              <select
                ref={setorSel}
                aria-label="Filtrar por setor"
                value={f.setor}
                onChange={(e) => setF({ ...f, setor: e.currentTarget.value })}
              >
                <option value="">Todos os setores</option>
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tipo
              <select
                aria-label="Filtrar por tipo"
                value={f.tipo}
                onChange={(e) => setF({ ...f, tipo: e.currentTarget.value as FiltrosPendencia["tipo"] })}
              >
                <option value="">Todos os tipos</option>
                <option value="manutencao">Equipamento parado ou parcial</option>
                <option value="faltando">Bem faltando</option>
                <option value="insumo">Insumo faltando</option>
              </select>
            </label>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando ? "Mostrando " + pendentes.length + " de " + todasPendentes.length + " pendências." : ""}
        </p>
        {pendentes.length ? (
          <Tabela cabecalho={["Avaliado em", "Setor", "Item", "O que foi apontado", "Avaliado por", "Ações"]}>
            {pendentes.map((p) => (
              <tr key={p.id}>
                <td>{dataBR(p.avaliadoEm.slice(0, 10))}</td>
                <td>{p.setor}</td>
                {item(p)}
                <td>{textoDoApontamento(p)}</td>
                <td>{p.avaliadoPor}</td>
                <td className="uniforms-row-actions">
                  {p.tipo === "insumo" ? (
                    <BotaoIcone
                      rotulo={"Fazer o pedido urgente de " + p.nome}
                      icone="mais"
                      destaque
                      onClick={() => void pedir(p)}
                    />
                  ) : (
                    <BotaoIcone
                      rotulo={(abreManutencao(p.estado) ? "Abrir manutenção de " : "Confirmar aquisição de ") + p.nome}
                      icone="ok"
                      destaque
                      onClick={() =>
                        setJanela(
                          <JanelaPrazo key={"c" + p.id} p={p} hoje={d.hoje} aoGravar={aoGravar} aoFechar={fechar} />,
                        )
                      }
                    />
                  )}
                  <BotaoIcone
                    rotulo={"Descartar " + p.nome}
                    icone="proibido"
                    perigo
                    onClick={() =>
                      setJanela(<JanelaDescarte key={"d" + p.id} p={p} aoGravar={aoGravar} aoFechar={fechar} />)
                    }
                  />
                </td>
              </tr>
            ))}
          </Tabela>
        ) : todasPendentes.length ? (
          vazioFiltro
        ) : (
          <p className="profiles-empty">
            {d.pendencias.length
              ? "Nenhuma pendência. Tudo que foi apontado já foi confirmado ou descartado."
              : "Nenhuma pendência. Nada foi apontado nas avaliações ainda."}
          </p>
        )}
      </SecaoLista>
      <SecaoLista
        titulo="Em andamento"
        corpo="livre"
        contagem={{ total: todasAndamento.filter(emAberto).length, um: "em aberto", varios: "em aberto" }}
      >
        <p className="profiles-note">
          A vencida vem primeiro. Quando o conserto acabar, marque a manutenção como feita no Patrimônio, no histórico
          do bem.
        </p>
        <p className="profiles-note" role="status">
          {filtrando && todasAndamento.length
            ? "Filtro de setor ou tipo (em Pendências para confirmar): mostrando " +
              andamento.length +
              " de " +
              todasAndamento.filter((p) => f.mostrar === "todas" || emAberto(p)).length +
              "."
            : ""}
        </p>
        {todasAndamento.length ? (
          <div className="form-fields uniforms-selector avaliacao-filtros">
            <label>
              Mostrar
              <select
                aria-label="Mostrar em andamento"
                value={f.mostrar}
                onChange={(e) => setF({ ...f, mostrar: e.currentTarget.value as FiltrosPendencia["mostrar"] })}
              >
                <option value="abertas">Só o que está em aberto</option>
                <option value="todas">Também o que já se resolveu</option>
              </select>
            </label>
          </div>
        ) : null}
        {andamento.length ? (
          <Tabela cabecalho={["Prazo", "Setor", "Item", "O que foi apontado", "Decidido por", "Situação", "Ações"]}>
            {andamento.map((p) => {
              const s = seloDaPendencia(p, d.hoje);
              return (
                <tr key={p.id}>
                  <td>{p.prazo ? dataBR(p.prazo) : "—"}</td>
                  <td>{p.setor}</td>
                  {item(p)}
                  <td>{textoDoApontamento(p)}</td>
                  <td>{p.decididoPor ?? "—"}</td>
                  <td>
                    <Selo estado={s.estado}>{s.texto}</Selo>
                  </td>
                  <td className="uniforms-row-actions">
                    {p.bemId && p.manutencaoId ? (
                      <BotaoIcone
                        rotulo={"Abrir " + p.nome + " no Patrimônio"}
                        icone="link"
                        onClick={() => abrirBem(p.bemId!)}
                      />
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </Tabela>
        ) : todasAndamento.length && filtrando ? (
          vazioFiltro
        ) : (
          <p className="profiles-empty">
            {todasAndamento.length ? "Nada em aberto: o que foi confirmado já se resolveu." : "Nada confirmado ainda."}
          </p>
        )}
      </SecaoLista>
      {janela}
    </>
  );
}
