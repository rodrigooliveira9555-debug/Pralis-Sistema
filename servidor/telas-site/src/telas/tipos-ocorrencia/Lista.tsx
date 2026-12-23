import { memo, useLayoutEffect, useRef } from "react";
import { Botao, Svg } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";
import { BotaoTitulo, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { site } from "../../site/globais.ts";
import { ICONE } from "../../site/icones.ts";
import { acoesDaLinha } from "../horario-funcionamento/site.ts";
import * as C from "./catalogo.ts";
import type { Controle } from "./controle.ts";
import { estaLendo } from "./transferencia.ts";

// A lista de DES - Tipos de Ocorrência: a seção com "Novo Cadastro" no título, a contagem dos ativos e as colunas recolhíveis na ponta e
// uma linha por cadastro. Tocar na linha mostra os detalhes; a seta revela o lápis (editar) e o botão de ativar ou desativar (não há
// exclusão: o histórico depende do cadastro). Cada desenho é uma lista nova (key de quem usa), para voltar o que a busca escondeu.

const GRADE = "grade-ocorrencia";
const COLUNAS = [
  { chave: "nome", rotulo: "Tipo de ocorrência" },
  { chave: "categoria", rotulo: "Categoria", ocultavel: true },
  { chave: "subcategoria", rotulo: "Subcategoria", ocultavel: true },
  { chave: "tipodoc", rotulo: "Tipo de documento", ocultavel: true },
  { chave: "regra", rotulo: "Grupo e nível", ocultavel: true },
  { chave: "estado", rotulo: "Status" },
];
const DOCUMENTO = "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6";
declare const formatSystemName: ((texto: string) => string) | undefined;

/** Pergunta antes de fazer; acao devolve o erro (a janela fica aberta) ou null. */
const perguntar = (titulo: string, texto: string, rotulo: string, acao: () => Promise<string | null>) =>
  abrirJanela((fechar) => (
    <Janela titulo={titulo} rotuloSalvar={rotulo} salvar={acao} aoFechar={fechar}>
      <p className="uniforms-confirm-text">{texto}</p>
    </Janela>
  ));

export const Termos = ({ linhas }: { linhas: [nome: string, valor: string][] }) => (
  <dl className="profiles-info">
    {linhas.flatMap(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + " valor"}>{v}</dd>])}
  </dl>
);

export function verCadastro(aberto: C.Linha) {
  const c = C.porId(aberto.id) ?? aberto;
  const modelo = C.documentoDaLinha(c)?.url;
  abrirJanela((fechar) => (
    <Janela titulo={"Tipo de ocorrência — " + C.nomeDaLinha(c)} aoFechar={fechar}>
      <Termos
        linhas={[
          ["Tipo de ocorrência", c.type],
          ["Grupo", C.textoDoGrupo(c)],
          ["Categoria", c.name],
          ["Subcategoria", c.subcategory || "—"],
          ["Tipo de documento", C.nomeDoDocumento(c)],
          ["Status", c.active ? "Ativo" : "Inativo"],
          ["Nível", C.textoDoNivel(c)],
          ["Revisão pelo DP", c.config.needsDP ? "Sim" : "Não"],
          ["Revisão jurídica", c.config.needsLegal ? "Sim" : "Não"],
          ["Orientação recomendada", c.config.guidance || "—"],
        ]}
      />
      {modelo ? (
        <Botao secundario onClick={() => window.open(modelo, "_blank", "noopener")}>
          Ver modelo do documento
        </Botao>
      ) : null}
    </Janela>
  ));
}

function alternar(ctl: Controle, c: C.Linha) {
  if (!ctl.podeEditar()) return;
  if (!c.active) return void ctl.alternar(c).then((erro) => erro && ctl.dizer(erro));
  perguntar(
    "Desativar cadastro?",
    C.nomeDaLinha(c) +
      " (" +
      c.type +
      ") deixa de aparecer em novos lançamentos. Ocorrências já registradas e o histórico continuam como estão.",
    "Desativar",
    () => ctl.alternar(c),
  );
}

function Linha({ ctl, c }: { ctl: Controle; c: C.Linha }) {
  const linha = useRef<HTMLDivElement>(null);
  const gaveta = useRef<{ arrow: HTMLButtonElement; actions: HTMLElement } | null>(null);
  const nome = C.nomeDaLinha(c);
  // A seta e a gaveta são do site; o Excluir dela vira Desativar ou Ativar.
  useLayoutEffect(() => {
    const row = linha.current!;
    const g = acoesDaLinha()?.({
      label: nome,
      container: row.parentElement!,
      onEdit: () => ctl.editar(c),
      onDelete: () => alternar(ctl, c),
    });
    if (!g) return;
    const botao = [...g.actions.children].find((b) => /^Excluir/.test(b.getAttribute("aria-label") || ""));
    if (botao instanceof HTMLElement) {
      const desenho = c.active ? ICONE.proibido : ICONE.ok;
      botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + desenho + '"/></svg>';
      botao.title = (c.active ? "Desativar " : "Ativar ") + nome;
      botao.setAttribute("aria-label", botao.title);
    }
    row.append(g.arrow, g.actions);
    gaveta.current = g;
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={linha}
      className={"compras-linha em-colunas " + GRADE + " com-acoes account-list-row" + (c.active ? "" : " inativo")}
      tabIndex={0}
      aria-label={"Visualizar " + nome}
      onClick={(e) => {
        if ((e.target as Element).closest("button")) return;
        const g = gaveta.current;
        // Com as ações abertas, o toque na linha só as fecha.
        if (g && !g.actions.hidden) {
          g.actions.hidden = true;
          g.arrow.setAttribute("aria-expanded", "false");
        } else verCadastro(c);
      }}
      onKeyDown={(e) => {
        if (e.target !== linha.current || e.key !== "Enter") return;
        e.preventDefault();
        verCadastro(c);
      }}
    >
      <span className="compras-linha-icones">
        <span className="compras-linha-icone" title={c.type} role="img" aria-label={c.type}>
          <Svg d={DOCUMENTO} />
        </span>
      </span>
      <span className="compras-celula c-nome">
        <span className="c-nome-texto">
          {typeof formatSystemName === "function" ? formatSystemName(c.type) : c.type}
        </span>
      </span>
      <span className="compras-celula c-categoria">{c.name}</span>
      <span className="compras-celula c-subcategoria">{c.subcategory || "—"}</span>
      <span className="compras-celula c-tipodoc">{C.nomeDoDocumento(c)}</span>
      <span className="compras-celula c-regra">
        <span>{C.textoDoGrupo(c)}</span>
        <span>{C.textoDoNivel(c)}</span>
      </span>
      <span className="account-list-state">{c.active ? "Ativo" : "Inativo"}</span>
    </div>
  );
}

/** memo: só se refaz pela key (a lista muda junto com ela). */
export const Lista = memo(function Lista({ ctl }: { ctl: Controle }) {
  const caixa = useRef<HTMLDivElement>(null);
  const ponta = useRef<HTMLSpanElement>(null);
  const est = C.estado();
  const lista = C.emOrdem();
  const temLinhas = lista.length > 0;
  // Peças do site: arrastar para rolar e o cabeçalho das colunas (a bolinha geral vai para a ponta).
  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    if (!U || !caixa.current) return;
    U.arrastarParaRolar?.(caixa.current);
    if (!temLinhas) return;
    const cab = U.cabecalhoColunas?.(GRADE, COLUNAS, {
      lista: caixa.current,
      preferencia: "cicluz-ocorrencias-colunas",
    });
    if (!cab) return;
    caixa.current.prepend(cab);
    if (cab.botaoGeral) ponta.current?.append(cab.botaoGeral);
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!est)
    return (
      <p className="profiles-note">
        {estaLendo() ? "Carregando tipos de ocorrência…" : "Lista indisponível: o servidor não respondeu."}
      </p>
    );
  const ativos = lista.filter((c) => c.active).length;
  const descricao = ativos + (ativos === 1 ? " cadastro ativo" : " cadastros ativos");
  const carga = () =>
    perguntar(
      "Criar a carga inicial?",
      "Cria Advertência, Suspensão e Justa causa para cada subcategoria ativa da matriz, mais as duas faltas, sem nível e sem documento. Se o catálogo estava guardado em outro aparelho, abra esta tela nele primeiro com o administrador: a transferência leva o que está lá.",
      "Criar",
      ctl.cargaInicial,
    );
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>
          {est.podeEditar ? (
            <BotaoTitulo dica="Novo cadastro de tipo de ocorrência" aoClicar={() => ctl.editar()}>
              Novo Cadastro
            </BotaoTitulo>
          ) : (
            "Tipos de Ocorrência"
          )}
        </h3>
        <span className="compras-secao-ponta" ref={ponta}>
          <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
            {String(ativos)}
          </span>
        </span>
      </div>
      <div className="compras-lista compras-lista-grade" ref={caixa}>
        {temLinhas ? null : (
          <Vazio
            titulo="Nenhum cadastro ainda."
            texto='Use "Novo Cadastro" para ligar um tipo de ocorrência a um grupo, uma categoria, uma subcategoria e um documento.'
          />
        )}
        {!temLinhas && est.podeEditar ? (
          <Botao secundario onClick={carga}>
            Criar a carga inicial
          </Botao>
        ) : null}
        {lista.map((c) => (
          <Linha key={c.id} ctl={ctl} c={c} />
        ))}
      </div>
    </section>
  );
});
