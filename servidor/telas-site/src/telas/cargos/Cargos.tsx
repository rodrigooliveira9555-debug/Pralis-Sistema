import { Fragment, memo, useLayoutEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useLoja } from "../../site/loja.ts";
import type { VagasDoCargo } from "@cicluz/shared/dp/lotacao.ts";
import { NOMES_NIVEL_PROFISSIONAL, nivelProfissional } from "@cicluz/shared/dp/cargos.ts";

const nomeDoNivel = (v: unknown) => {
  const n = nivelProfissional(v);
  return n ? NOMES_NIVEL_PROFISSIONAL[n] : "";
};
import type { ControleCargos } from "./controle.ts";
import { FaixasPorCategoria, PassoAPasso, Resumo } from "./Painel.tsx";
import * as R from "./regras.ts";
import { janela, type CargoDaLista, type PecasDosCargos } from "./site.ts";

// Cadastros Geral Colaboradores › DES - Cargos C/Salários: a nota, a barra (busca, categoria e "+ Novo cargo"), a seção "Cargos" com a
// contagem e as colunas recolhíveis (CicluzComprasUI.cabecalhoColunas) e as linhas; a confirmação de desativar e reativar.
// O site leva a barra para o cabeçalho logo depois de abrir (e o "+ Novo cargo" vira um círculo): por isso ela não redesenha e ouve a
// digitação e o clique direto no nó (o React não recebe eventos de fora da tela).

const COLUNAS = [
  { chave: "nome", rotulo: "Cargo" },
  { chave: "categoria", rotulo: "Categoria", ocultavel: true },
  // P-96 (recomendação; o nível vem do Bloco E, cargos.nivel): o nível profissional da ficha de produção.
  { chave: "nivel", rotulo: "Nível", ocultavel: true },
  { chave: "cbo", rotulo: "CBO", ocultavel: true },
  { chave: "setor", rotulo: "Setor", ocultavel: true },
  { chave: "salario", rotulo: "Salário", ocultavel: true },
  { chave: "vagas", rotulo: "Pessoas", ocultavel: true },
  { chave: "estado", rotulo: "Ano" },
];

const Barra = memo(function Barra({ ctl }: { ctl: ControleCargos }) {
  return (
    <div className="jobs-toolbar">
      <input
        id="jobs-search"
        type="search"
        placeholder="Buscar cargo ou CBO"
        aria-label="Buscar cargo ou CBO"
        ref={(n) => void ((ctl.barra.busca = n), n && (n.oninput = ctl.desenhar))}
      />
      <select
        id="jobs-filter"
        aria-label="Filtrar por categoria"
        ref={(n) => void ((ctl.barra.filtro = n), n && (n.onchange = ctl.desenhar))}
      >
        <option value="">Todas as categorias</option>
      </select>
      <button type="button" className="btn" id="jobs-add" ref={(n) => void (n && (n.onclick = ctl.novo))}>
        + Novo cargo
      </button>
    </div>
  );
});

/** O cabeçalho da seção: o título é o botão "Novo Cargo" (abre o cadastro, como o "+ Novo cargo") e a ponta tem a contagem. */
function Cabecalho({ total, ponta }: { total: number; ponta: RefObject<HTMLSpanElement | null> }) {
  const descricao = R.descricaoDaContagem(total);
  return (
    <div className="compras-secao-cab">
      <h3>
        <button
          className="btn compras-titulo-botao"
          type="button"
          title="Cadastrar cargo"
          aria-label="Cadastrar cargo"
          onClick={() => document.getElementById("jobs-add")?.click()}
        >
          Novo Cargo
          <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </h3>
      <span className="compras-secao-ponta" ref={ponta}>
        <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
          {total}
        </span>
      </span>
    </div>
  );
}

// memo: abrir e avançar a confirmação redesenham a tela, mas as linhas (e o setor de cada uma) só mudam a cada geração.
const Linha = memo(function Linha({
  ctl,
  p,
  c,
  v,
  lendo,
  falha,
}: {
  ctl: ControleCargos;
  p: PecasDosCargos;
  c: CargoDaLista;
  /** Vagas e pessoas do cargo (undefined: sem posto ou ainda lendo). */
  v: VagasDoCargo | undefined;
  lendo: boolean;
  /** A leitura das vagas falhou (sem acesso ou sem rede): a coluna mostra "—" e o motivo na dica. */
  falha?: string | undefined;
}) {
  const { j, key, inativo } = c;
  const vagas = R.textoDasVagas(v);
  const nome = p.formatar(j.nomeReduzido || j.nome);
  const linha = useRef<HTMLDivElement>(null);
  const acoes = useRef<HTMLElement | null>(null);
  const seta = useRef<HTMLButtonElement | null>(null);
  let setor = "";
  try {
    const w = janela();
    setor = (w.CicluzJobCards?.forJobName(j.nome)?.card?.unitIds || [])
      .map((id) => w.CicluzOrg?.byId(id)?.name)
      .filter(Boolean)
      .join(", ");
  } catch {
    /* sem a ficha ou a árvore, o setor fica "—" */
  }
  const texto = j.identityMode === "text";
  // A seta e as ações da linha são do site (createFinancialActions). Excluir virou desativar (DP 03d): o cargo fica, com o histórico.
  useLayoutEffect(() => {
    const row = linha.current!;
    const { arrow, actions } = p.createFinancialActions({
      label: j.nome,
      container: row.closest("#jobs-list")!,
      onEdit: () => ctl.abrir(c),
      onDelete: () => ctl.pedirMudanca(c),
    });
    const b = actions.querySelector<HTMLButtonElement>('button[title="Excluir"]');
    if (b) {
      b.title = inativo ? "Reativar" : "Desativar";
      b.setAttribute("aria-label", b.title + " " + j.nome);
      if (inativo)
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>';
    }
    row.append(arrow, actions);
    acoes.current = actions;
    seta.current = arrow;
    // Só na montagem: cada desenho troca as linhas (geração).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={linha}
      className="job-item compras-linha em-colunas grade-cargo gp-linha com-acoes"
      data-menu-item-key={key}
      tabIndex={0}
      aria-label={"Abrir " + j.nome}
      onClick={(ev) => {
        if ((ev.target as Element).closest("button,.menu-item-move")) return;
        // Com as ações abertas, o toque na linha só as fecha.
        if (acoes.current && !acoes.current.hidden) {
          acoes.current.hidden = true;
          seta.current?.setAttribute("aria-expanded", "false");
          return;
        }
        ctl.abrir(c);
      }}
      onKeyDown={(ev) => {
        if (ev.target !== linha.current || ev.key !== "Enter") return;
        ev.preventDefault();
        ctl.abrir(c);
      }}
    >
      <span className="compras-linha-icones">
        <span
          className={"compras-linha-icone" + (texto ? " financial-text-badge" : "")}
          dangerouslySetInnerHTML={texto ? undefined : { __html: p.icone(j.icon) }}
        >
          {texto ? janela().CicluzIdentity?.compact(j.sigla) : undefined}
        </span>
      </span>
      <span className="compras-celula c-nome" title={nome}>
        <span className="c-nome-texto">{nome}</span>
      </span>
      <span className="compras-celula c-categoria">{j.categoria || ""}</span>
      <span className="compras-celula c-nivel">{nomeDoNivel((j as { nivel?: unknown }).nivel)}</span>
      <span className="compras-celula c-cbo">{j.cbo || "a conferir"}</span>
      <span className="compras-celula c-setor">{setor || "—"}</span>
      <span className="compras-celula c-salario">{j.valor ? "R$ " + j.valor : ""}</span>
      <span
        className={"compras-celula c-vagas" + (vagas.alerta && !inativo ? " compras-alerta-texto" : "")}
        title={lendo ? undefined : (falha ?? vagas.dica + (v?.pessoas.length ? ": " + v.pessoas.join(", ") : ""))}
      >
        {lendo || inativo ? "" : falha ? "—" : vagas.texto}
      </span>
      <span className="account-list-state">{R.estadoDaLinha(c)}</span>
    </div>
  );
});

/** A lista: o cabeçalho das colunas (do site, refeito a cada desenho com cargos) e as linhas; vazia, só o aviso. */
function Lista({
  ctl,
  p,
  ponta,
}: {
  ctl: ControleCargos;
  p: PecasDosCargos;
  ponta: RefObject<HTMLSpanElement | null>;
}) {
  const e = useLoja(ctl.loja);
  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (e.vazio) return;
    const UI = janela().CicluzComprasUI!;
    const cab = UI.cabecalhoColunas("grade-cargo", COLUNAS, {
      lista: lista.current!,
      preferencia: "cicluz-cargos-colunas",
    });
    lista.current!.prepend(cab);
    if (cab.botaoGeral) ponta.current?.append(cab.botaoGeral);
    return () => cab.remove();
  }, [e.geracao, e.vazio, ponta]);
  return (
    <div id="jobs-list" className="compras-lista compras-lista-grade" ref={lista}>
      {e.vazio ? (
        "Nenhum cargo encontrado."
      ) : (
        <Fragment key={e.geracao}>
          {e.linhas.map((c) => (
            <Linha
              key={c.key + (c.inativo ? ":inativo" : "")}
              ctl={ctl}
              p={p}
              c={c}
              v={e.vagas.tipo === "pronto" ? e.vagas.porCargo.get(R.idDoCargo(c)) : undefined}
              lendo={e.vagas.tipo === "lendo"}
              falha={e.vagas.tipo === "falha" ? e.vagas.erro : undefined}
            />
          ))}
        </Fragment>
      )}
    </div>
  );
}

function Confirmacao({ ctl }: { ctl: ControleCargos }) {
  const { confirmacao: c } = useLoja(ctl.loja);
  return (
    <div className="confirm-layer" id="job-confirm" hidden={!c.aberta}>
      <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="job-confirm-title">
        <h2 id="job-confirm-title">{c.titulo}</h2>
        <p id="job-confirm-message">{c.mensagem}</p>
        <div className="confirm-actions">
          <button className="btn ghost" id="job-confirm-cancel" type="button" onClick={ctl.cancelar}>
            Cancelar
          </button>
          <button className="btn danger" id="job-confirm-next" type="button" onClick={ctl.avancar}>
            {c.botao}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TelaCargos({ ctl, p, camada }: { ctl: ControleCargos; p: PecasDosCargos; camada: HTMLElement }) {
  const e = useLoja(ctl.loja);
  const ponta = useRef<HTMLSpanElement>(null);
  return (
    <>
      <div className="form-note">
        Prévia com dados do arquivo enviado. Códigos e valores históricos devem ser conferidos antes do uso. Novos
        cargos ficam apenas neste navegador.
      </div>
      <Barra ctl={ctl} />
      <PassoAPasso vazio={!e.ativos.length} />
      {e.ativos.length ? <Resumo ativos={e.ativos} inativos={e.inativos} vagas={e.vagas} /> : null}
      {e.comSecao ? (
        <section className="compras-secao">
          <Cabecalho key={e.geracaoDoCabecalho} total={e.total} ponta={ponta} />
          <Lista ctl={ctl} p={p} ponta={ponta} />
        </section>
      ) : (
        <div id="jobs-list">{e.vazio ? "Nenhum cargo encontrado." : null}</div>
      )}
      <FaixasPorCategoria ativos={e.ativos} />
      {createPortal(<Confirmacao ctl={ctl} />, camada)}
    </>
  );
}
