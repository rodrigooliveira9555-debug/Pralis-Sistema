import { useLayoutEffect, useRef } from "react";
import { site } from "../../site/globais.ts";
import { htmlIdentidade } from "./icones.ts";
import { listaDaTela, textoDaFaixa, type Horario } from "./regras.ts";
import { acoesDaLinha } from "./site.ts";

// A lista de VND - Horário de Funcionamento: a seção "Horários de funcionamento" com o botão "Novo Horário" no título, a contagem dos
// ativos e as colunas recolhíveis (CicluzComprasUI.cabecalhoColunas) na ponta, a explicação dentro do quadro (infoDaLista) e uma linha
// por horário (identificador, nome, faixas numa linha só, situação e a seta com Desativar/Ativar e Editar, createFinancialActions).
// Mesmo HTML da tela antiga (linhaLista). Cada desenho é uma seção nova (key de quem usa), como a antiga, que refazia tudo.

const GRADE = "grade-horario-funcionamento";
const COLUNAS = [
  { chave: "nome", rotulo: "Horário" },
  { chave: "faixas", rotulo: "Dias e horas", ocultavel: true },
  { chave: "estado", rotulo: "Situação" },
];
const EXPLICACAO =
  " horário(s). Cada horário tem um nome, um identificador e uma ou mais faixas de dias com a hora de abrir e de fechar. Um toque" +
  " abre o cadastro para editar. Horário não é excluído: use a seta da linha para desativar.";
const DESATIVAR = "M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z";
const ATIVAR = "m5 12 4 4L19 6";

export type AcoesDaLista = { novo(): void; editar(h: Horario): void; alternar(h: Horario): void };

function Linha({ h, acoes }: { h: Horario; acoes: AcoesDaLista }) {
  const linha = useRef<HTMLDivElement>(null);
  const gaveta = useRef<{ arrow: HTMLButtonElement; actions: HTMLElement } | null>(null);
  const inativo = !h.ativo;
  const faixas = h.faixas.map(textoDaFaixa).join(" · ");
  // A seta e a gaveta (Excluir vira Desativar/Ativar: horário não é excluído) são do site.
  useLayoutEffect(() => {
    const row = linha.current!;
    const criar = acoesDaLinha();
    if (!criar) return;
    const g = criar({
      label: h.nome,
      container: row.parentElement!,
      onEdit: () => acoes.editar(h),
      onDelete: () => acoes.alternar(h),
    });
    const off = [...g.actions.children].find((b) => /^Excluir/.test(b.getAttribute("aria-label") || ""));
    if (off) {
      const rotulo = (inativo ? "Ativar " : "Desativar ") + h.nome;
      off.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (inativo ? ATIVAR : DESATIVAR) + '"/></svg>';
      (off as HTMLElement).title = rotulo;
      off.setAttribute("aria-label", rotulo);
    }
    row.append(g.arrow, g.actions);
    gaveta.current = g;
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={linha}
      className={"compras-linha em-colunas " + GRADE + " com-acoes account-list-row" + (inativo ? " inativo" : "")}
      tabIndex={0}
      aria-label={"Editar " + h.nome}
      onClick={(e) => {
        if ((e.target as Element).closest("button")) return;
        const g = gaveta.current;
        // Com as ações abertas, o toque na linha só as fecha.
        if (g && !g.actions.hidden) {
          g.actions.hidden = true;
          g.arrow.setAttribute("aria-expanded", "false");
          return;
        }
        acoes.editar(h);
      }}
      onKeyDown={(e) => {
        if (e.target === linha.current && e.key === "Enter") {
          e.preventDefault();
          acoes.editar(h);
        }
      }}
    >
      <span className="compras-linha-icones">
        <span
          className="compras-linha-icone"
          title={"Identificador de " + h.nome}
          role="img"
          aria-label={"Identificador de " + h.nome}
          dangerouslySetInnerHTML={{ __html: htmlIdentidade(h) }}
        />
      </span>
      <span className="compras-celula c-nome">{h.nome ? <span className="c-nome-texto">{h.nome}</span> : null}</span>
      <span className="compras-celula c-faixas">
        {/* Todas as faixas numa linha só (a linha tem 52 px como as outras); o texto inteiro aparece ao parar o mouse. */}
        <span className="compras-horario-faixas" title={faixas}>
          {faixas}
        </span>
      </span>
      <span className="account-list-state">{inativo ? "Inativo" : "Ativo"}</span>
    </div>
  );
}

const Vazio = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);

export function Lista({
  itens,
  busca,
  erroLeitura,
  acoes,
}: {
  itens: Horario[];
  busca: string;
  erroLeitura: boolean;
  acoes: AcoesDaLista;
}) {
  const secao = useRef<HTMLElement>(null);
  const linhas = useRef<HTMLDivElement>(null);
  const ponta = useRef<HTMLSpanElement>(null);
  const lista = listaDaTela(itens, busca);
  const ativos = itens.filter((h) => h.ativo).length;
  const comLinhas = !erroLeitura && lista.length > 0;
  const descricao = ativos + (ativos === 1 ? " horário ativo" : " horários ativos");
  // Peças do site, na ordem da antiga: arrastar para rolar, o cabeçalho das colunas (a bolinha geral vai para a ponta) e a explicação.
  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    U.arrastarParaRolar?.(linhas.current!);
    if (comLinhas && U.cabecalhoColunas) {
      const cab = U.cabecalhoColunas(GRADE, COLUNAS, {
        lista: linhas.current!,
        preferencia: "cicluz-horario-funcionamento-colunas-v2",
      });
      linhas.current!.prepend(cab);
      if (cab.botaoGeral) ponta.current!.append(cab.botaoGeral);
    }
    U.infoDaLista?.(secao.current!, itens.length + EXPLICACAO, "horario-funcionamento");
    // Só na montagem: cada desenho é uma seção nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>
          <button
            className="btn compras-titulo-botao"
            type="button"
            title="Cadastrar horário de funcionamento"
            aria-label="Cadastrar horário de funcionamento"
            onClick={acoes.novo}
          >
            Novo Horário
            <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </h3>
        <span className="compras-secao-ponta" ref={ponta}>
          <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
            {String(ativos)}
          </span>
        </span>
      </div>
      <div className="compras-lista compras-lista-grade" ref={linhas}>
        {erroLeitura ? (
          <Vazio
            titulo="Não foi possível ler os horários guardados neste aparelho."
            texto="Nada foi alterado. Recarregue a página; se continuar, avise o administrador."
          />
        ) : !lista.length ? (
          <Vazio
            titulo={busca ? "Nenhum horário encontrado." : "Nenhum horário cadastrado."}
            {...(busca
              ? {}
              : {
                  texto:
                    'Use "Novo Horário" para cadastrar, por exemplo, "Loja Centro" com Seg a Sex, Sábado e Feriado em faixas separadas.',
                })}
          />
        ) : (
          lista.map((h, i) => <Linha key={i} h={h} acoes={acoes} />)
        )}
      </div>
    </section>
  );
}
