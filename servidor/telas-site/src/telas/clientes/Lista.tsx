import { useLayoutEffect, useRef } from "react";
import { nomeCliente, TIPOS_PESSOA_CLIENTE } from "@cicluz/shared/clientes-regras.ts";
import { Caixa, Vazio } from "./pecas.tsx";
import { ICONE_PF, ICONE_PJ, MODELOS_LINK, listaDaTela, nomeDe, type Cliente, type Modelo } from "./regras.ts";
import { w } from "./site.ts";

// A lista de VND - Clientes no padrão de referência (Rodrigo, 13/12/2026): o cartão claro colado no cabeçalho (secao-faixa) com o "Novo
// Cliente" e o "Enviar" (link de cadastro), o Fixo / Solto e a quantidade na ponta e os títulos das colunas; embaixo, o quadro da lista com uma
// linha por cliente. Mesmo HTML da tela antiga (U.secao, U.linhaLista). Cada desenho é uma seção nova (key de quem usa), como a antiga, que
// refazia tudo: as peças do site (colunas, explicação, Fixo, gaveta das ações) entram uma vez, depois do desenho.

const GRADE = "grade-cliente";
const COLUNAS = [
  { chave: "nome", rotulo: "Cliente" },
  { chave: "tipo", rotulo: "Tipo de cliente", ocultavel: true },
  { chave: "whatsapp", rotulo: "WhatsApp", ocultavel: true },
  { chave: "email", rotulo: "E-mail", ocultavel: true },
  { chave: "estado", rotulo: "Situação" },
];
const DESATIVAR = "M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z";
const ATIVAR = "m5 12 4 4L19 6";
const svg = (d: string) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';

export type AcoesDaLista = {
  novo(): void;
  visualizar(c: Cliente): void;
  editar(c: Cliente): void;
  alternar(c: Cliente): void;
  previa(modelo: Modelo): void;
};

function Linha({ c, acoes }: { c: Cliente; acoes: AcoesDaLista }) {
  const linha = useRef<HTMLDivElement>(null);
  const nomeC = nomeCliente(c) || "(sem nome)";
  const inativo = c.situacao === "inativo";
  const tipo = nomeDe(TIPOS_PESSOA_CLIENTE, c.tipoPessoa);
  // A seta e a gaveta das ações são do site (createFinancialActions); o Excluir vira Desativar/Ativar: cliente não é excluído.
  useLayoutEffect(() => {
    const row = linha.current!;
    const criar = w().createFinancialActions;
    if (!criar) return;
    const { arrow, actions } = criar({
      label: nomeC,
      container: row.parentElement!,
      onEdit: () => acoes.editar(c),
      onDelete: () => acoes.alternar(c),
    });
    row.append(arrow, actions);
    const off = [...actions.children].find((b) => /^Excluir/.test(b.getAttribute("aria-label") || "")) as
      HTMLElement | undefined;
    if (off) {
      const rotulo = (inativo ? "Ativar " : "Desativar ") + nomeC;
      off.innerHTML = svg(inativo ? ATIVAR : DESATIVAR);
      off.title = rotulo;
      off.setAttribute("aria-label", rotulo);
    }
    // Um toque na linha mostra os dados; dois toques abrem o cadastro para editar. Com a gaveta aberta, o toque só a fecha.
    const toque = w().CicluzComprasUI!.umOuDoisToques(
      () => acoes.visualizar(c),
      () => acoes.editar(c),
    );
    row.onclick = (e) => {
      if ((e.target as Element).closest("button")) return;
      if (!actions.hidden) {
        actions.hidden = true;
        arrow.setAttribute("aria-expanded", "false");
        return;
      }
      toque();
    };
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const celula = (chave: string, texto: unknown) => (
    <span className={"compras-celula c-" + chave}>{texto === "" || texto == null ? null : String(texto)}</span>
  );
  return (
    <div
      ref={linha}
      className={"compras-linha em-colunas " + GRADE + " com-acoes account-list-row" + (inativo ? " inativo" : "")}
      tabIndex={0}
      aria-label={"Visualizar " + nomeC}
      onKeyDown={(e) => {
        if (e.target === linha.current && e.key === "Enter") {
          e.preventDefault();
          acoes.visualizar(c);
        }
      }}
    >
      <span className="compras-linha-icones">
        <span
          className="compras-linha-icone"
          title={tipo}
          role="img"
          aria-label={tipo}
          dangerouslySetInnerHTML={{
            __html: w().CicluzComprasUI!.svg(c.tipoPessoa === "juridica" ? ICONE_PJ : ICONE_PF),
          }}
        />
      </span>
      <span className="compras-celula c-nome">
        <span className="c-nome-texto">{nomeC}</span>
      </span>
      {celula("tipo", tipo)}
      {celula("whatsapp", c.whatsapp)}
      {celula("email", c.email)}
      <span className="account-list-state">
        {c.statusCadastro === "recebido" ? "Recebido" : inativo ? "Inativo" : "Ativo"}
      </span>
    </div>
  );
}

export function Lista({
  todos,
  busca,
  avisoAparelho,
  acoes,
}: {
  todos: Cliente[];
  busca: string;
  avisoAparelho: string;
  acoes: AcoesDaLista;
}) {
  const secao = useRef<HTMLElement | null>(null);
  const linhas = useRef<HTMLDivElement>(null);
  const ponta = useRef<HTMLSpanElement>(null);
  const lista = listaDaTela(todos, busca);
  const ativos = todos.filter((c) => c.situacao !== "inativo").length;
  const descricao = ativos + (ativos === 1 ? " cliente ativo" : " clientes ativos");
  // O "Enviar" (link de cadastro) é do site: oferece só PF simples e PJ em etapas; "Visualizar formulário" abre a prévia.
  const enviar = useRef<HTMLElement | null>(null);
  const L = w().CicluzConviteLink;
  if (L && !enviar.current)
    enviar.current = L.botao({
      emFolhas: true,
      rotuloModelo: "Tipo de cliente",
      modelos: MODELOS_LINK.filter((m) => m.id === "pf-simples" || m.id === "pj-completo").map((m) => ({
        id: m.id,
        titulo: nomeDe(TIPOS_PESSOA_CLIENTE, m.modelo.tipoPessoa),
      })),
      visualizar: (id) => acoes.previa(MODELOS_LINK.find((m) => m.id === id)!.modelo),
    });
  // Peças do site, na ordem da antiga: arrastar para rolar, o cartão em faixa, os títulos das colunas no cartão (andam para o lado com a
  // lista; a bolinha geral vai para a ponta), o Fixo / Solto antes da contagem e a explicação dentro do cartão.
  useLayoutEffect(() => {
    const U = w().CicluzComprasUI!;
    const sec = secao.current!;
    const caixa = linhas.current!;
    U.arrastarParaRolar(caixa);
    U.secaoComFaixa(sec);
    if (lista.length) {
      const cab = U.cabecalhoColunas(GRADE, COLUNAS, { lista: sec, preferencia: "cicluz-clientes-colunas" });
      const noCartao = document.createElement("div");
      noCartao.className = "compras-colunas-no-cartao";
      noCartao.append(cab);
      sec.querySelector(":scope > .compras-secao-cab")!.append(noCartao);
      caixa.addEventListener("scroll", () => (noCartao.scrollLeft = caixa.scrollLeft), { passive: true });
      if (cab.botaoGeral) ponta.current!.append(cab.botaoGeral);
    }
    const S = w().CicluzStepper;
    if (S && S.botaoFixar) {
      const fixar = S.botaoFixar(sec);
      ponta.current!.prepend(fixar);
      requestAnimationFrame(fixar.pintar);
    }
    U.infoDaLista(
      sec,
      avisoAparelho +
        todos.length +
        " cliente(s). Um toque na linha mostra os dados; dois toques abrem o cadastro para editar. Cliente não é excluído: use a seta da linha para desativar.",
      "clientes",
    );
    // Só na montagem: cada desenho é uma seção nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <Caixa
          tag="h3"
          pecas={[
            <button
              key="novo"
              className="btn compras-titulo-botao"
              type="button"
              title="Cadastrar cliente"
              aria-label="Cadastrar cliente"
              onClick={acoes.novo}
            >
              Novo Cliente
              <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>,
            enviar.current,
          ]}
        />
        <span className="compras-secao-ponta" ref={ponta}>
          <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
            {String(ativos)}
          </span>
        </span>
      </div>
      <div className="compras-lista compras-lista-grade" ref={linhas}>
        {!lista.length ? (
          <Vazio
            titulo={busca ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado."}
            texto={busca ? undefined : 'Use "Novo Cliente" para cadastrar Pessoa Física ou Jurídica.'}
          />
        ) : (
          lista.map((c, i) => <Linha key={c.id || "sem-id-" + i} c={c} acoes={acoes} />)
        )}
      </div>
    </section>
  );
}
