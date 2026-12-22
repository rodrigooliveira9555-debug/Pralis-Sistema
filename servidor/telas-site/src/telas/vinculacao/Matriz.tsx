import { memo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from "react";
import { NIVEIS } from "@cicluz/shared/dp/pgr.ts";
import { NOME_DO_TOTAL, totalDaLinha, type Aba, type Coluna, type Grade, type Linha, type Valores } from "./regras.ts";

// A "tabela naval" do Rodrigo, no quadro do Design System (.matriz-uniformes e .matriz-tabela, dist/ui-foundation.css), com os cargos nas
// linhas e os itens nas colunas. Só a tabela rola; o cabeçalho e o nome do cargo ficam presos. As setas do teclado andam pelas células. O
// motivo da célula em uso (travada, ou EPI que o PGR pede) aparece escrito embaixo: no celular e no teclado não há dica do mouse.

type Mudar = (linha: string, coluna: string, valor: string) => void;
type Itens = ReadonlyMap<string, string> | undefined;

export function Matriz({
  aba,
  g,
  linhas,
  colunas,
  mudancas,
  desligado,
  mudar,
  aoAbrirColuna,
}: {
  aba: Aba;
  g: Grade;
  linhas: Linha[];
  colunas: Coluna[];
  mudancas: Valores;
  desligado: boolean;
  mudar: Mudar;
  aoAbrirColuna: (c: Coluna) => void;
}) {
  const tabela = useRef<HTMLTableElement>(null);
  const [emUso, porEmUso] = useState<{ l: string; c: string } | null>(null);
  const daCelula = (m: Valores) => (emUso ? m.get(emUso.l)?.get(emUso.c) : undefined);
  const trava = daCelula(g.travas);
  const pedido = emUso && !(daCelula(mudancas) ?? daCelula(g.valores)) ? daCelula(g.pedidos) : undefined;
  const grupos: { nome: string; total: number }[] = [];
  for (const c of colunas) {
    const ultimo = grupos.at(-1);
    if (ultimo?.nome === c.grupo) ultimo.total++;
    else grupos.push({ nome: c.grupo, total: 1 });
  }
  // Realce da linha e da coluna da célula em uso: só cor de fundo, direto na tabela, para não redesenhar milhares de células.
  const realcar = (alvo: EventTarget | null) => {
    const t = tabela.current;
    if (!t) return;
    t.querySelectorAll(".matriz-cruz").forEach((x) => x.classList.remove("matriz-cruz"));
    const td = alvo instanceof Element ? alvo.closest<HTMLTableCellElement>("tbody td") : null;
    const l = td && linhas[(td.parentElement as HTMLTableRowElement).sectionRowIndex];
    const c = td && colunas[td.cellIndex - 1];
    if (l && c && (emUso?.l !== l.chave || emUso.c !== c.id)) porEmUso({ l: l.chave, c: c.id });
    if (!td) return;
    td.parentElement!.classList.add("matriz-cruz");
    t.querySelector(`th[data-col="${td.cellIndex}"]`)?.classList.add("matriz-cruz");
    for (const tr of t.tBodies[0]!.rows) tr.cells[td.cellIndex]?.classList.add("matriz-cruz");
  };
  const comFoco = () => !!tabela.current?.contains(document.activeElement);
  const teclas = (ev: KeyboardEvent<HTMLTableElement>) => {
    const passo = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key];
    const alvo = ev.target as HTMLElement;
    // Alt, Ctrl e Command com seta são do navegador (voltar, abrir a lista).
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    // Na lista de níveis, para cima e para baixo escolhem o nível.
    if (!passo || !alvo.closest("tbody td") || (alvo instanceof HTMLSelectElement && passo[0])) return;
    const td = alvo.closest("td")!;
    const tr = td.parentElement as HTMLTableRowElement;
    const linhasDoCorpo = tabela.current!.tBodies[0]!.rows;
    const destino = linhasDoCorpo[tr.sectionRowIndex + passo[0]!]?.cells[td.cellIndex + passo[1]!];
    const campo = destino?.querySelector<HTMLElement>("input,select");
    if (!campo) return;
    ev.preventDefault();
    campo.focus();
    if (campo instanceof HTMLInputElement && campo.type === "text") campo.select();
  };
  return (
    <div className="matriz-uniformes matriz-por-cargo">
      <div
        className="shell-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Tabela de vínculos; deslize para os lados"
      >
        <table
          ref={tabela}
          className={"matriz-tabela" + (aba === "risco" ? " matriz-larga" : "")}
          onKeyDown={teclas}
          onFocus={(ev: FocusEvent) => realcar(ev.target)}
          onBlur={() => realcar(null)}
          onMouseOver={(ev: MouseEvent) => (comFoco() ? undefined : realcar(ev.target))}
          onMouseLeave={() => (comFoco() ? undefined : realcar(null))}
        >
          <thead>
            <tr>
              <th className="matriz-canto" scope="col" rowSpan={2}>
                Cargo
              </th>
              {grupos.map((x) => (
                <th key={x.nome} className="matriz-faixa" scope="colgroup" colSpan={x.total}>
                  <span>{x.nome}</span>
                </th>
              ))}
            </tr>
            <tr>
              {colunas.map((c, i) => (
                <th key={c.id} className="matriz-cargo" scope="col" data-col={i + 1} title={c.completo}>
                  <button
                    className="matriz-coluna"
                    type="button"
                    aria-label={c.completo + ": aplicar a vários cargos"}
                    disabled={desligado}
                    onClick={() => aoAbrirColuna(c)}
                  >
                    <span>{c.nome}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <LinhaDaMatriz
                key={l.chave}
                aba={aba}
                linha={l}
                colunas={colunas}
                gravado={g.valores.get(l.chave)}
                mudou={mudancas.get(l.chave)}
                travas={g.travas.get(l.chave)}
                pedidos={g.pedidos.get(l.chave)}
                desligado={desligado}
                mudar={mudar}
              />
            ))}
          </tbody>
        </table>
      </div>
      {g.travas.size || g.pedidos.size ? (
        <p className="matriz-motivo">{trava ?? (pedido ? "O PGR pede este EPI: " + pedido + "." : "")}</p>
      ) : null}
    </div>
  );
}

/** Só a linha mexida é redesenhada. */
const LinhaDaMatriz = memo(function LinhaDaMatriz({
  aba,
  linha,
  colunas,
  gravado,
  mudou,
  travas,
  pedidos,
  desligado,
  mudar,
}: {
  aba: Aba;
  linha: Linha;
  colunas: Coluna[];
  gravado: Itens;
  mudou: Itens;
  travas: Itens;
  pedidos: Itens;
  desligado: boolean;
  mudar: Mudar;
}) {
  const total = totalDaLinha(aba, gravado, mudou);
  return (
    <tr>
      <th className="matriz-peca" scope="row" title={linha.nome}>
        <div className="matriz-peca-miolo">
          <span>{linha.nome}</span>
          <small>{total ? total + " " + NOME_DO_TOTAL[aba][total === 1 ? 0 : 1] : "—"}</small>
        </div>
      </th>
      {colunas.map((c) => {
        const valor = mudou?.get(c.id) ?? gravado?.get(c.id) ?? "";
        const trava = travas?.get(c.id);
        const pedido = valor ? undefined : pedidos?.get(c.id);
        const rotulo = c.completo + " — " + linha.nome;
        return (
          <td
            key={c.id}
            className={(mudou?.has(c.id) ? "matriz-mudou " : "") + (pedido ? "matriz-pede" : "")}
            title={trava ?? (pedido ? "O PGR pede este EPI: " + pedido : undefined)}
          >
            <Celula
              aba={aba}
              valor={valor}
              desligado={desligado}
              travada={!!trava}
              rotulo={rotulo + (trava ? ". " + trava : pedido ? ". O PGR pede: " + pedido : "")}
              mudou={!!mudou?.has(c.id)}
              mudar={(v) => mudar(linha.chave, c.id, v)}
            />
          </td>
        );
      })}
    </tr>
  );
});

function Celula({
  aba,
  valor,
  desligado,
  travada,
  rotulo,
  mudou,
  mudar: aoMudar,
}: {
  aba: Aba;
  valor: string;
  desligado: boolean;
  travada: boolean;
  rotulo: string;
  mudou: boolean;
  mudar: (v: string) => void;
}) {
  const cheia = valor ? "preenchido" : "";
  const fim = mudou ? ", mudou, falta salvar" : "";
  // A travada recebe o foco, para dizer o motivo, mas não muda.
  const mudar = (v: string) => (travada ? undefined : aoMudar(v));
  if (aba === "exame")
    return (
      <input
        className={"matriz-marca " + cheia}
        type="checkbox"
        aria-label={rotulo + fim}
        checked={!!valor}
        disabled={desligado}
        aria-disabled={travada || undefined}
        onChange={(ev) => mudar(ev.currentTarget.checked ? "sim" : "")}
      />
    );
  if (aba === "risco")
    return (
      <select
        className={cheia}
        aria-label={rotulo + ": nível" + fim}
        value={valor}
        disabled={desligado}
        aria-disabled={travada || undefined}
        onChange={(ev) => mudar(ev.currentTarget.value)}
      >
        <option value="">—</option>
        {NIVEIS.map(([k, nome]) => (
          <option key={k} value={k}>
            {nome}
          </option>
        ))}
      </select>
    );
  return (
    <input
      className={cheia}
      type="text"
      inputMode="numeric"
      aria-label={rotulo + ": quantidade" + fim}
      value={valor}
      disabled={desligado}
      aria-disabled={travada || undefined}
      onFocus={(ev) => ev.currentTarget.select()}
      onChange={(ev) => mudar(ev.currentTarget.value.replace(/[^0-3]/g, "").slice(-1))}
    />
  );
}
