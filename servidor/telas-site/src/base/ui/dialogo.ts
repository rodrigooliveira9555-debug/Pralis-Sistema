// Janelas: o diálogo padrão, a confirmação, o aviso curto e a escolha de itens. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { sinalizarObrigatorios } from "./avisos-do-campo.ts";
import { type AoFazer, COR, COR_TEXTO, type Cores, type Relogio, botao, dobrar, el } from "./basico.ts";
import { entrada, interruptor } from "./campos.ts";
import { cabecalhoFolha, emFolha, focarNaFolha } from "./folha.ts";
import { iconarLinhas } from "./icones-do-campo.ts";
import { rotuloNoCampo, topoDoCartao } from "./padrao-cadastro.ts";

declare const rotuloMenu: undefined | ((caminho: string) => string);
export type Janela = HTMLElement & { close(): void };
/**
 * Janela de escolha (peça única: vínculos do fornecedor e objeto do contrato): busca, lista de caixas de marcar (com níveis) e
 * Confirmar. itens: [{ id, rotulo, busca, nivel, travado, dica }]. marcados: Set de ids. aoConfirmar(Set).
 */
export function seletorDeItens({
  titulo,
  rotuloBusca,
  itens,
  marcados,
  aoConfirmar,
  limite = 80,
  cor,
  corTexto,
}: {
  titulo: string;
  rotuloBusca: string;
  itens: { id: string; rotulo: string; busca?: string; nivel?: number | boolean; travado?: boolean; dica?: string }[];
  marcados: Iterable<string>;
  aoConfirmar(escolha: Set<string>): string | void;
  limite?: number;
} & Cores) {
  const escolha = new Set(marcados);
  dialogo({
    titulo,
    ...(cor ? { cor, ...(corTexto === undefined ? {} : { corTexto }) } : {}),
    rotuloSalvar: "Confirmar",
    montar: (fm) => {
      const campoBusca = entrada("text", "", { placeholder: rotuloBusca, maxLength: 80, autocomplete: "off" });
      campoBusca.setAttribute("aria-label", rotuloBusca);
      campoBusca.addEventListener("keydown", (e) => {
        if (e.key === "Enter") e.preventDefault();
      });
      const resumo = el("p", "profiles-note");
      resumo.setAttribute("role", "status");
      const lista = el("div", "compras-vinculos-lista");
      const contar = (achados: number) => {
        resumo.textContent =
          (escolha.size === 1 ? "1 marcado" : escolha.size + " marcados") +
          "." +
          (achados > limite ? " Mostrando " + limite + " de " + achados + ": use a busca." : "");
      };
      const desenhar = () => {
        const termo = dobrar(campoBusca.value.trim());
        const achados = itens.filter((i) => !termo || dobrar(i.busca || i.rotulo).includes(termo));
        lista.replaceChildren(
          ...achados.slice(0, limite).map((i) => {
            const l = interruptor(i.rotulo, Boolean(i.travado) || escolha.has(i.id), i.dica || "");
            if (i.nivel) l.classList.add("compras-vinculo-nivel");
            l.input.disabled = Boolean(i.travado);
            l.input.onchange = () => {
              if (l.input.checked) escolha.add(i.id);
              else escolha.delete(i.id);
              contar(achados.length);
            };
            return l;
          }),
        );
        if (!achados.length) lista.append(el("p", "profiles-note", termo ? "Nada encontrado." : "Nada cadastrado."));
        contar(achados.length);
      };
      campoBusca.addEventListener("input", desenhar);
      const box = el("div", "compras-campo compras-largo");
      box.append(campoBusca, resumo, lista);
      fm.append(box);
      desenhar();
    },
    salvar: () => {
      aoConfirmar(escolha);
    },
  });
}
/* ---------- Diálogos ---------- */

/**
 * Diálogo modal no padrão do S2. montar(form) devolve o contexto; salvar(ctx) devolve
 * mensagem de erro (string) ou nada para fechar. Sem `salvar`, mostra só "Fechar".
 */
/**
 * Padrão único de moldura (18/11/2026, Rodrigo): em toda janela, campo que ficaria solto direto no formulário entra num
 * quadro com nome. Junta cada sequência de campos soltos (e o que estiver entre eles: notas, avisos) num fieldset; o que
 * já está num quadro, numa etapa ou na barra de etapas não é tocado. O nome vem da opção "quadro" ou do título da janela
 * sem o verbo ("Editar unidade" → "Unidade"). Janela só de texto (confirmação, aviso) fica como está.
 */
const CAMPO_SOLTO =
  "label.compras-campo, .compras-campo, .account-status, label.compras-interruptor, .compras-interruptor, .compras-cartoes";
const FORA_DO_QUADRO =
  "fieldset, .stepper-wrap, .compras-etapa, .compras-etapas-nav, .compras-dialog-acoes, .profiles-error";
function nomeDoQuadro(titulo: string) {
  const resto = String(titulo || "")
    .replace(/^Prévia\s*[—-]\s*/i, "")
    .replace(/^(Novo|Nova|Editar|Cadastro|Cadastrar|Registrar|Alterar|Lançar|Adicionar|Incluir)\s+/i, "")
    .trim();
  return resto ? resto.charAt(0).toLocaleUpperCase("pt-BR") + resto.slice(1) : "Dados";
}
function enquadrarSoltos(form: HTMLElement, nome: string) {
  const grupos: Element[][] = [];
  let atual: Element[] = [];
  [...form.children].forEach((n) => {
    if (n.matches(FORA_DO_QUADRO)) {
      grupos.push(atual);
      atual = [];
    } else atual.push(n);
  });
  grupos.push(atual);
  grupos.forEach((nos) => {
    const a = nos.findIndex((n) => n.matches(CAMPO_SOLTO));
    if (a < 0) return;
    let b = nos.length - 1;
    while (!nos[b]!.matches(CAMPO_SOLTO)) b -= 1;
    const quadro = el("fieldset", "compras-fieldset compras-quadro-auto compras-largo");
    quadro.append(el("legend", null, nome));
    nos[a]!.before(quadro);
    quadro.append(...nos.slice(a, b + 1));
  });
}
let ultimoToque: Element | null = null;
let ultimoToqueEm = 0;
document.addEventListener(
  "pointerdown",
  (e) => {
    ultimoToque = e.target as Element;
    ultimoToqueEm = Date.now();
  },
  true,
);
function origemDaFolha() {
  const a = document.activeElement;
  if (emFolha(a)) return a;
  return ultimoToque && ultimoToque.isConnected && Date.now() - ultimoToqueEm < 1500 && emFolha(ultimoToque)
    ? ultimoToque
    : null;
}
/** O que montar() devolve e salvar() recebe; com padrao, a janela põe pintarRotulos. */
type Contexto = Record<string, unknown>;
export type OpcoesDoDialogo = Cores & {
  titulo: string;
  subtitulo?: string;
  montar(form: HTMLFormElement, janela: Janela): unknown;
  salvar?(ctx: Contexto): unknown;
  rotuloSalvar?: string;
  largo?: boolean;
  aoFechar?(): void;
  classe?: string;
  quadro?: string;
  padrao?: boolean;
};
export function dialogo({
  titulo,
  subtitulo,
  montar,
  salvar,
  rotuloSalvar = "Salvar",
  largo = false,
  aoFechar,
  cor = COR,
  corTexto = COR_TEXTO,
  classe = "",
  quadro,
  padrao = false,
}: OpcoesDoDialogo): Janela {
  // Aberta a partir do cadastro piloto (Rodrigo, 10/12/2026: "estoura igual os outros"), a janela vira a FOLHA que sobe de baixo, dentro da
  // janela de onde veio: cabeçalho com X (= Cancelar/Fechar), o nome e o check (= Salvar). Fora do piloto, nada muda.
  const origem = origemDaFolha();
  // Só vira folha dentro de janela ABERTA: quem fecha a janela e abre outra em seguida (ex.: Pedido urgente com os pendentes) abre a nova solta.
  const casa = origem && origem.closest("dialog[open]");
  const comoFolha = Boolean(casa);
  const d = (
    comoFolha
      ? el("div", "compras-folha compras-dialogo-folha" + (classe ? " " + classe : ""))
      : el(
          "dialog",
          "location-dialog profiles-dialog compras-dialog" + (largo ? " largo" : "") + (classe ? " " + classe : ""),
        )
  ) as Janela;
  d.style.setProperty("--menu-accent", cor);
  d.style.setProperty("--dialog-accent", cor);
  d.style.setProperty("--panel-text", corTexto);
  const caixa = comoFolha ? el("div", "compras-folha-caixa") : d;
  if (comoFolha) {
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-modal", "true");
    caixa.setAttribute("aria-label", titulo);
    d.close = () => {
      if (d.isConnected) d.dispatchEvent(new Event("close"));
    };
    d.addEventListener("pointerdown", (e) => {
      if (e.target === d) {
        e.preventDefault();
        d.close();
      }
    });
    d.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        d.close();
      }
    });
    d.append(caixa);
  } else {
    const h = el("h2", null, titulo);
    d.append(h);
    // Padrão das telas de edição: o título sempre vem com o caminho de navegação logo abaixo (como no Cadastro da conta).
    const caminho = subtitulo || document.getElementById("crumb")?.textContent || "";
    if (caminho)
      d.append(el("p", "compras-dialog-sub", typeof rotuloMenu === "function" ? rotuloMenu(caminho) : caminho));
  }
  const form = el("form", "account-editor compras-form");
  const erro = el("p", "profiles-error");
  erro.setAttribute("role", "alert");
  const ctx = (montar(form, d) || {}) as Contexto;
  iconarLinhas(form);
  enquadrarSoltos(form, quadro || nomeDoQuadro(titulo));
  // padrao: a janela no padrão do Design System (cadastro do cliente): nome dentro do quadro e o cabeçalho de ponta a ponta.
  // Quem muda um valor por código chama ctx.pintarRotulos() (a própria janela já repinta ao digitar/escolher).
  if (padrao && !comoFolha) {
    const pintar = rotuloNoCampo(form);
    if (ctx && typeof ctx === "object") ctx["pintarRotulos"] = pintar;
    topoDoCartao(form);
  }
  const acoes = el("div", "actions compras-dialog-acoes");
  // Design System (Rodrigo, 19/11/2026 — supera, para as janelas simples, a decisão de 04/11 de esconder a linha): toda janela mostra
  // Cancelar · Salvar por extenso, à direita, fora do quadro (Fechar quando não há o que salvar). O ✓ e o ✕ da barra de baixo continuam
  // funcionando (a barra procura um botão "Salvar…"). Só a janela que já tem a sua própria navegação por etapas
  // (.compras-etapas-nav: Voltar · Avançar · Salvar) mantém esta linha fora da vista, para não haver dois botões de salvar.
  const temEtapas = Boolean(form.querySelector(".compras-etapas-nav"));
  if (temEtapas) acoes.classList.add("compras-dialog-acoes-rodape");
  acoes.append(botao(salvar ? "Cancelar" : "Fechar", () => d.close(), "btn ghost"));
  if (salvar) {
    const s = el(
      "button",
      "btn",
      temEtapas ? (/^Salvar(\s|$)/i.test(rotuloSalvar) ? rotuloSalvar : "Salvar · " + rotuloSalvar) : "Salvar",
    );
    s.type = "submit";
    if (!temEtapas && !/^Salvar(\s|$)/i.test(rotuloSalvar)) s.title = rotuloSalvar;
    acoes.append(s);
  }
  if (comoFolha) {
    acoes.hidden = true;
    caixa.append(cabecalhoFolha(titulo, { aoFechar: () => d.close(), aoConfirmar: () => form.requestSubmit() }));
  }
  form.append(erro, acoes);
  // salvar pode devolver uma promessa (ex.: guardar um áudio antes de gravar o cadastro);
  // enquanto ela não termina, um segundo toque no ✓ não salva de novo.
  let salvando = false;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!salvar) {
      d.close();
      return;
    }
    if (salvando) return;
    salvando = true;
    let msg: unknown;
    // Se salvar responde depois (servidor), mostra "Salvando…" e trava o botão até a resposta. Salvar na hora: nada muda.
    const enviar = form.querySelector<HTMLButtonElement>("button[type=submit]");
    const espera = setTimeout(() => {
      erro.textContent = "Salvando…";
      if (enviar) enviar.disabled = true;
      form.setAttribute("aria-busy", "true");
    }, 0);
    try {
      msg = await salvar(ctx);
    } catch (err) {
      console.warn(err);
      msg = "Não foi possível salvar. Tente de novo.";
    } finally {
      salvando = false;
      clearTimeout(espera);
      if (erro.textContent === "Salvando…") erro.textContent = "";
      if (enviar) enviar.disabled = false;
      form.removeAttribute("aria-busy");
    }
    if (msg) {
      erro.textContent = String(msg);
      sinalizarObrigatorios(form);
      return;
    }
    d.close();
  };
  caixa.append(form);
  (casa || document.body).append(d);
  d.addEventListener("close", () => {
    d.remove();
    if (aoFechar) aoFechar();
  });
  if (!comoFolha) (d as HTMLDialogElement).showModal();
  const foco = form.querySelector<HTMLElement>("input:not([type=checkbox]):not([readonly]),select,textarea");
  if (foco) focarNaFolha(foco);
  // O rodapé é montado pelo shell logo depois de abrir: o ✓ ganha o nome da ação como dica.
  if (salvar)
    setTimeout(() => {
      const ok = d.querySelector<HTMLElement>(".people-save-control");
      if (ok) {
        ok.title = rotuloSalvar;
        ok.setAttribute("aria-label", rotuloSalvar);
      }
    }, 120);
  return d;
}
/** Confirmação local (sem janela nativa), como pede o padrão do S2. */
export function confirmar(
  titulo: string,
  texto: string,
  rotulo: string,
  acao: AoFazer,
  { cor = COR, corTexto = COR_TEXTO, classe = "" } = {},
) {
  dialogo({
    titulo,
    cor,
    corTexto,
    classe,
    montar: (form) => {
      form.append(el("p", null, texto));
    },
    // A ação pode responder depois (gravar no servidor): a janela espera, e o erro aparece nela.
    salvar: async () => {
      const r = await acao();
      return typeof r === "string" ? r : undefined;
    },
    rotuloSalvar: rotulo,
  });
}
/** Mensagem curta de retorno (equivalente ao snackbar do S1). */
let relogioDoAviso: Relogio;
export function avisar(texto: string) {
  let a = document.getElementById("compras-aviso");
  if (!a) {
    a = el("div", "compras-aviso");
    a.id = "compras-aviso";
    a.setAttribute("role", "status");
    document.body.append(a);
  }
  a.textContent = texto;
  a.classList.add("show");
  const aviso = a;
  clearTimeout(relogioDoAviso);
  relogioDoAviso = setTimeout(() => aviso.classList.remove("show"), 3500);
}
