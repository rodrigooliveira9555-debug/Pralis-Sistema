import { Fragment, memo, useLayoutEffect, useRef, type CSSProperties } from "react";
import { useLoja } from "../../site/loja.ts";
import { contornoDaBandeira } from "./icones.ts";
import * as R from "./regras.ts";
import type { Controle } from "./tela.tsx";

// A lista de uma origem (antes o list() e o render() de dist/groups.js): o "+ Novo grupo" e o Histórico de transferências, a exibição
// e a busca, e a grade (árvore de grupos e subgrupos, ou a lista completa). O site leva o "+", o histórico e a barra de exibição e
// busca para o cabeçalho logo depois de desenhar: por isso essas peças não redesenham e ouvem o toque direto no nó (o React não recebe
// eventos de fora da tela). A grade é refeita inteira a cada mudança (a geração troca), como o render() antigo.

const Topo = memo(function Topo({ ctl }: { ctl: Controle }) {
  const { cfg } = ctl;
  const e = ctl.loja.ler();
  return (
    <>
      <form className="ti-group-form" ref={ctl.registrar} onSubmit={(ev) => ev.preventDefault()}>
        <button
          className={cfg.flat ? "btn" : "btn tree-add-solid"}
          type="button"
          ref={(n) => void (n && (n.onclick = () => ctl.editar(null, null)))}
        >
          {cfg.flat ? "+ Adicionar tipo" : "+ Novo grupo"}
        </button>
        {cfg.flat ? null : (
          <button type="button" className="btn secondary" ref={(n) => void (n && (n.onclick = ctl.historico))}>
            Histórico de transferências
          </button>
        )}
      </form>
      <div className="financial-list-controls" ref={ctl.registrar}>
        {cfg.flat ? null : (
          <select
            className="account-sort"
            aria-label="Exibição"
            ref={(n) => {
              ctl.refs.exibicao = n;
              if (n && !n.onchange) {
                n.value = e.mode;
                n.onchange = () => ctl.exibir(n.value);
              }
            }}
          >
            <option value="complete">Lista completa</option>
            <option value="grouped">Grupos e subgrupos</option>
          </select>
        )}
        <input
          type="search"
          className="account-sort"
          placeholder={cfg.flat ? "Buscar " + cfg.singular : "Buscar grupo ou subgrupo"}
          aria-label={cfg.flat ? "Buscar " + cfg.singular : "Buscar grupo ou subgrupo"}
          ref={(n) => {
            if (n && !n.oninput) {
              n.value = e.query;
              n.oninput = () => ctl.buscar(n.value);
            }
          }}
        />
      </div>
    </>
  );
});

type PropsDaLinha = {
  ctl: Controle;
  item: R.No;
  pai: R.No | null;
  rotulo: string;
  /** O grupo na árvore: a seta de abrir e a contagem. */
  cabecalho?: { aberto: boolean; busca: boolean };
};

function LinhaDoGrupo({ ctl, item, pai, rotulo, cabecalho }: PropsDaLinha) {
  const { cfg, chave, p, pintor } = ctl;
  const linha = useRef<HTMLDivElement>(null);
  const alca = useRef<HTMLSpanElement>(null);
  const selo = useRef<HTMLSpanElement>(null);
  const acoes = useRef<{ arrow: HTMLButtonElement; actions: HTMLElement } | null>(null);
  const cor = R.itemColor(item, cfg.color);
  const texto = item.identityMode === "text";
  const logo = !texto && !!pintor.logoEscolhido(item);
  const inativo = item.active === false || pai?.active === false;
  // Peças do site, como na antiga: arrastar pelo ⠿, a seta das ações (Excluir e Editar) e o fundo do selo.
  useLayoutEffect(() => {
    const row = linha.current!;
    // A grade é o pai da linha (a referência da grade só chega depois dos efeitos das linhas).
    const g = () => row.closest<HTMLElement>(".financial-list")!;
    p.enableContinuousReorder(alca.current!, {
      item: () => (!pai && ctl.loja.ler().mode === "grouped" ? row.closest(".financial-group") : row),
      items: () => {
        const fonte =
          !pai && ctl.loja.ler().mode === "grouped"
            ? [...g().querySelectorAll(":scope>.financial-group")]
            : [...g().querySelectorAll<HTMLElement>("[data-id]")].filter(
                (r) => r.dataset["parentId"] === (pai?.id || ""),
              );
        return fonte.filter(
          (n) =>
            (n.matches(".account-list-row") ? n : n.querySelector(".account-list-row"))!.classList.contains(
              "account-inactive",
            ) === row.classList.contains("account-inactive"),
        );
      },
      onCommit: () =>
        ctl.aposArrastar(
          item,
          pai,
          [...g().querySelectorAll<HTMLElement>("[data-id]")]
            .filter((r) => r.dataset["parentId"] === (pai?.id || ""))
            .map((r) => r.dataset["id"]!),
        ),
    });
    const s = selo.current!;
    s.style.setProperty("--icon-accent", cor);
    s.style.setProperty("background", "var(--icon-accent)", "important");
    if (logo) s.style.setProperty("--icon-accent", "#fff");
    else if (chave === "bandeiras") contornoDaBandeira(s, cor);
    acoes.current = p.createFinancialActions({
      label: rotulo,
      container: g(),
      onEdit: () => ctl.editar(item, pai),
      onDelete: () => ctl.excluir(item, pai),
    });
    row.append(acoes.current.arrow, acoes.current.actions);
    // Só na montagem: cada mudança refaz a grade inteira (geração).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ligado =
    chave === "bandeiras" && item.saleTypeId
      ? R.lista(ctl.doc(), "tipos-venda").find((t) => t.id === item.saleTypeId)
      : null;
  const subWord = chave === "computadores" ? "computador" : "subgrupo";
  const aberto = cabecalho ? cabecalho.aberto || cabecalho.busca : false;
  return (
    <div
      ref={linha}
      className={
        "record section-card account-list-row" +
        (inativo ? " account-inactive" : "") +
        (cabecalho ? " has-subgroup-toggle" : "")
      }
      tabIndex={0}
      role="group"
      data-id={item.id}
      data-parent-id={pai?.id || ""}
      style={{ "--card-color": cfg.flat ? cfg.color : cor, "--item-color": cor } as CSSProperties}
      onClick={(ev) => {
        if ((ev.target as HTMLElement).closest("button,.account-move")) return;
        const a = acoes.current!;
        if (!a.actions.hidden) {
          a.actions.hidden = true;
          a.arrow.setAttribute("aria-expanded", "false");
          return;
        }
        ctl.editar(item, pai);
      }}
      onKeyDown={(ev) => {
        if (ev.target === ev.currentTarget && ev.key === "Enter") {
          ev.preventDefault();
          ctl.editar(item, pai);
        }
      }}
    >
      <span
        ref={alca}
        className="account-move"
        title="Arrastar para organizar"
        aria-label={"Mover " + rotulo}
        style={{ touchAction: "none" }}
        onPointerDown={(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          alca.current!.setPointerCapture(ev.pointerId);
          linha.current!.classList.add("moving");
        }}
        onPointerUp={(ev) => {
          linha.current!.classList.remove("moving");
          alca.current!.releasePointerCapture(ev.pointerId);
          const alvo = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-id]");
          if (!alvo || alvo.dataset["parentId"] !== (pai?.id || "")) return;
          ctl.soltarNoAlvo(item, pai, alvo.dataset["id"]);
        }}
        onClick={(ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        }}
      >
        ⠿
      </span>
      {cabecalho ? (
        <button
          type="button"
          className="financial-expand"
          aria-label={"Subgrupos de " + item.name}
          aria-expanded={aberto}
          onClick={(ev) => {
            ev.stopPropagation();
            ctl.alternar(item.id);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={aberto ? "m5 15 7-7 7 7" : "m5 9 7 7 7-7"} />
          </svg>
        </button>
      ) : !cfg.flat && pai ? (
        <span className="financial-expand-spacer" aria-hidden="true" />
      ) : null}
      <span
        ref={selo}
        className={
          "card-inherited-icon" +
          (texto ? " financial-text-badge" : "") +
          (logo ? " has-payment-logo" : "") +
          (!logo && chave === "bandeiras" ? " icone-contorno" : "")
        }
        dangerouslySetInnerHTML={texto ? undefined : { __html: pintor.html(item) }}
      >
        {texto ? R.compactText(item.sigla || item.name) : undefined}
      </span>
      <b>
        {ctl.formatName(rotulo, pai)}
        {cabecalho ? (
          <small className="financial-count" title="Total de itens em todos os níveis abaixo">
            {R.itemCountLabel(item)}
          </small>
        ) : null}
        {ligado ? (
          <button type="button" className="sale-type-link" onClick={() => ctl.abrirOutro("tipos-venda", ligado.id)}>
            {"Tipo: " + p.formatFinancialName(ligado.name).replace(/\([^)]*\)/g, (m) => m.toUpperCase())}
          </button>
        ) : null}
      </b>
      <span className="account-list-state">{item.active === false ? "Inativo" : "Ativo"}</span>
      {!cfg.flat && !pai ? (
        <button
          type="button"
          className="financial-add-child"
          title={"Adicionar " + subWord}
          aria-label={"Adicionar " + subWord + " em " + item.name}
          onClick={() => ctl.novoAbaixo(item)}
        >
          +
        </button>
      ) : null}
    </div>
  );
}

function Grade({ ctl }: { ctl: Controle }) {
  const e = useLoja(ctl.loja);
  const m = R.montarLista(ctl.cfg, R.lista(ctl.doc(), ctl.chave) || [], e);
  // A contagem mora no cabeçalho (Rodrigo, 26/11/2026): o parágrafo é do site (fica lá enquanto o cadastro está aberto, como antes).
  useLayoutEffect(() => {
    if (ctl.refs.resumo) ctl.refs.resumo.textContent = m.resumo;
  });
  return (
    <div className="record-grid financial-list" ref={ctl.registrar}>
      <Fragment key={e.geracao}>
        {m.modo === "complete"
          ? m.linhas.map((l) => <LinhaDoGrupo key={l.item.id} ctl={ctl} item={l.item} pai={l.pai} rotulo={l.rotulo} />)
          : m.grupos.map((g) => (
              <div className="financial-group" key={g.grupo.id}>
                <LinhaDoGrupo
                  ctl={ctl}
                  item={g.grupo}
                  pai={null}
                  rotulo={g.rotulo}
                  cabecalho={{ aberto: e.expanded.has(g.grupo.id), busca: !!R.normalized(e.query) }}
                />
                {g.aberto ? (
                  <div className="financial-subgroups">
                    {g.filhos.map((l) => (
                      <LinhaDoGrupo key={l.item.id} ctl={ctl} item={l.item} pai={l.pai} rotulo={l.rotulo} />
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
        {m.semResultado ? <p>Nenhum resultado encontrado.</p> : null}
      </Fragment>
    </div>
  );
}

export function Lista({ ctl }: { ctl: Controle }) {
  return (
    <>
      <Topo ctl={ctl} />
      <Grade ctl={ctl} />
    </>
  );
}
