import { Fragment, memo, useLayoutEffect, useRef, type CSSProperties } from "react";
import { useLoja } from "../../site/loja.ts";
import type { ControleArea, EstadoArea } from "./controle.ts";
import { Painel } from "./Painel.tsx";
import * as R from "./regras.ts";
import type { Lugar, PecasDaArea } from "./site.ts";

// Cadastros Geral Colaboradores › DES - Área / Setor: a barra (Nova área e Histórico), a busca e a árvore de quatro níveis.
// O site leva a barra e a busca para o cabeçalho e o rodapé logo depois de abrir (e troca o botão Nova área por um círculo):
// por isso as duas não redesenham e ouvem o clique e a digitação direto no nó (o React não recebe eventos de fora da tela).

/** Os nós de cima, para a próxima abertura os devolver ao lugar antes de desmontar. */
export type Topo = {
  barra: HTMLElement | null;
  busca: HTMLElement | null;
  painel: HTMLElement | null;
  lista: HTMLElement | null;
};

const Barra = memo(function Barra({ ctl, topo }: { ctl: ControleArea; topo: Topo }) {
  return (
    <div className="location-toolbar" ref={(n) => void (topo.barra = n)}>
      <button
        type="button"
        className="btn tree-add-solid location-add"
        title="Adicionar área"
        aria-label="Adicionar área"
        ref={(n) => void (n && (n.onclick = ctl.novaArea))}
      >
        + Nova área
      </button>
      <button type="button" className="btn secondary" ref={(n) => void (n && (n.onclick = ctl.historico))}>
        Histórico de transferências
      </button>
    </div>
  );
});

const Busca = memo(function Busca({ ctl, topo }: { ctl: ControleArea; topo: Topo }) {
  return (
    <div className="financial-list-controls" ref={(n) => void (topo.busca = n)}>
      <input
        type="search"
        placeholder="Buscar área, setor ou subsetor"
        aria-label="Buscar área, setor ou subsetor"
        ref={(n) => void (n && (n.oninput = () => ctl.buscar(n.value)))}
      />
    </div>
  );
});

type PropsDoNo = {
  ctl: ControleArea;
  p: PecasDaArea;
  e: EstadoArea;
  lugar: Lugar;
  lista: Lugar[];
  nivel: number;
  ramo: string;
};

function NoDaArvore({ ctl, p, e, lugar, lista, nivel, ramo }: PropsDoNo) {
  const { L } = p;
  const cor = (nivel > 1 && ramo) || lugar.color || L.CORES[0]!;
  const aberto = !!e.busca || e.abertos.has(lugar.id);
  const caixa = useRef<HTMLDivElement>(null);
  const linha = useRef<HTMLDivElement>(null);
  const alca = useRef<HTMLButtonElement>(null);
  const titulo = useRef<HTMLButtonElement>(null);
  // Peças do site, como no antigo: arrastar pelo ⠿ e a seta das ações (Excluir e Editar) no fim da linha.
  useLayoutEffect(() => {
    const no = caixa.current!;
    const irmaos = () =>
      [...no.parentElement!.children].filter((x): x is HTMLElement => x.classList.contains("location-node"));
    p.enableContinuousReorder(alca.current!, {
      item: no,
      items: irmaos,
      onCommit: () =>
        ctl.aposArrastar(
          lista,
          irmaos().map((x) => x.dataset["id"]!),
        ),
    });
    const { arrow, actions } = p.createFinancialActions({
      label: lugar.name,
      container: no.closest(".location-tree")!,
      onEdit: () => ctl.editar(lugar),
      onDelete: () => ctl.excluir(lista, lugar, nivel),
    });
    linha.current!.append(arrow, actions);
    // Só na montagem: cada redesenho troca a árvore inteira (geração).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tinta = nivel === 1 ? cor : L.tinta(cor);
  const estiloIcone = (
    nivel === 1
      ? { background: "#fff", color: cor, "--node-ink": tinta }
      : { background: cor, color: L.tinta(cor), "--node-ink": tinta }
  ) as CSSProperties;
  const icone = lugar.identityMode === "icon";
  return (
    <div
      ref={caixa}
      className={"location-node" + (nivel === 1 ? " location-area-frame" : "") + (lugar.inactive ? " is-inactive" : "")}
      data-id={lugar.id}
      data-level={nivel}
      style={{ "--branch-color": ramo || cor, "--node-color": cor } as CSSProperties}
      data-open={String(aberto)}
    >
      <div
        ref={linha}
        className="location-row"
        style={{ "--node-color": cor, "--node-ink": L.tinta(cor) } as CSSProperties}
      >
        <button
          ref={alca}
          type="button"
          className="location-move menu-item-move"
          title="Arraste para organizar"
          aria-label={"Mover " + lugar.name}
          style={{ touchAction: "none" }}
          onKeyDown={(ev) => {
            if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
            ev.preventDefault();
            ctl.moverComTeclado(lista, lugar, ev.key === "ArrowUp" ? -1 : 1);
          }}
        >
          ⠿
        </button>
        {nivel < 4 ? (
          <button
            type="button"
            className="location-expand"
            aria-label={"Expandir ou recolher " + lugar.name}
            aria-expanded={e.abertos.has(lugar.id)}
            onClick={() => titulo.current?.click()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5 9 7 7 7-7" />
            </svg>
          </button>
        ) : (
          <span className="location-expand-spacer" aria-hidden="true" />
        )}
        <span
          className={"location-icon location-initials" + (nivel === 1 ? " location-icon-area" : "")}
          style={estiloIcone}
          aria-hidden="true"
          dangerouslySetInnerHTML={
            icone ? { __html: '<svg viewBox="0 0 24 24">' + L.iconeDe(lugar.icon || 0) + "</svg>" } : undefined
          }
        >
          {icone ? undefined : L.iniciais(lugar)}
        </span>
        <span className="location-copy">
          <button
            ref={titulo}
            type="button"
            className="location-name"
            onClick={() => {
              // Com as ações da linha abertas, o toque no nome só as fecha.
              const ativas = linha.current!.querySelector<HTMLElement>(".account-row-actions:not([hidden])");
              if (ativas) {
                ativas.hidden = true;
                linha.current!.querySelector(".account-action-toggle")?.setAttribute("aria-expanded", "false");
                return;
              }
              ctl.alternar(lugar.id);
            }}
          >
            {lugar.name}
          </button>
          {lugar.inactive ? <small className="pill location-inactive-pill">Inativo</small> : null}
          {nivel < 4 ? (
            <small className="financial-count location-count" title="Total de itens em todos os níveis abaixo">
              {L.contagem(lugar)}
            </small>
          ) : null}
        </span>
        {nivel < 4 ? (
          <button
            type="button"
            className="location-inline-add"
            title={"Adicionar " + L.NIVEIS[nivel]}
            aria-label={"Adicionar " + L.NIVEIS[nivel] + " em " + lugar.name}
            onClick={() => ctl.novoAbaixo(lugar)}
          >
            +
          </button>
        ) : null}
      </div>
      {aberto ? (
        <div className="location-children">
          <Nos {...{ ctl, p, e }} lista={lugar.children || []} nivel={nivel + 1} ramo={ramo || cor} />
        </div>
      ) : null}
    </div>
  );
}

function Nos({ ctl, p, e, lista, nivel, ramo }: Omit<PropsDoNo, "lugar">) {
  return lista
    .filter((n) => !e.busca || R.corresponde(n, e.busca))
    .map((n) => <NoDaArvore key={n.id} {...{ ctl, p, e, lista, nivel, ramo }} lugar={n} />);
}

function Lista({ ctl, p, topo }: { ctl: ControleArea; p: PecasDaArea; topo: Topo }) {
  const e = useLoja(ctl.loja);
  const arvore = p.L.arvore();
  const algum = arvore.some((n) => R.corresponde(n, e.busca));
  return (
    <div className="location-tree" ref={(n) => void (topo.lista = n)}>
      <Fragment key={e.geracao}>
        {!arvore.length ? <p>Crie áreas e acrescente setores e subsetores.</p> : null}
        <Nos {...{ ctl, p, e }} lista={arvore} nivel={1} ramo="" />
        {e.busca && arvore.length && !algum ? <p>Nenhum resultado encontrado.</p> : null}
      </Fragment>
    </div>
  );
}

export function AreaSetor({ ctl, p, topo }: { ctl: ControleArea; p: PecasDaArea; topo: Topo }) {
  return (
    <>
      <Barra ctl={ctl} topo={topo} />
      <Busca ctl={ctl} topo={topo} />
      <Painel ctl={ctl} p={p} refTopo={(n) => void (topo.painel = n)} />
      <Lista ctl={ctl} p={p} topo={topo} />
    </>
  );
}
