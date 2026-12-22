/* EPI com CA (DP bloco 07d, migration 0048; Marco, 08/12/2026). A peça é EPI pela categoria "EPI" do cadastro DES - Tipos de Uniforme.
   O nº e a validade do CA ficam na peça, no servidor; as regras vêm de dist/dp/uniformes-epi-regras.js (window.CicluzUniformEpi, gerado
   de servidor/shared/src/dp/uniformes-epi.ts). CA vencido só AVISA: a entrega e a venda nunca são bloqueadas por ele.
   Arquivo do site: dist/dp/uniformes-epi-tela.js (window.CicluzUniformEpiTela), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs. */
import type { Ca } from "@cicluz/shared/dp/uniformes-epi.ts";
import type { JanelaPontes } from "./globais-pontes.ts";

/** A peça do cadastro de tipos (uniforms-data.js / DES - Tipos de Uniforme). */
type Peca = { id: string | number; name: string; category?: string };
/** Os dois campos do CA no "Configurar peça". */
type CamposCa = { numero: HTMLInputElement; validade: HTMLInputElement };

const root = (typeof window !== "undefined" ? window : globalThis) as unknown as JanelaPontes;
const R = () => root.CicluzUniformEpi as NonNullable<JanelaPontes["CicluzUniformEpi"]>;
const el = <T extends keyof HTMLElementTagNameMap>(
  tag: T,
  cls?: string | null,
  text?: string,
): HTMLElementTagNameMap[T] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const ehEpi = (u: Peca | null | undefined) => !!(u && R() && R().ehEpi(u.category));
const temCa = (ca: Ca | null | undefined) => !!(ca && ca.caNumero);

/* Campos do CA no "Configurar peça" do Controle de estoque: aparecem na peça EPI (ou na que já tem CA gravado, para poder apagar).
   f é o montador de campo do diálogo (rótulo + controle). Devolve null quando a peça não mostra os campos. */
function campos(
  f: <T extends HTMLElement>(nome: string, no: T) => T,
  u: Peca,
  ca: Ca | null | undefined,
): CamposCa | null {
  if (!R() || (!ehEpi(u) && !temCa(ca))) return null;
  const numero = f("Nº do CA (EPI)", el("input"));
  // Sem maxLength: colar "CA 52.123" cortaria antes de limpar; a limpeza abaixo tira o que não é número e limita a 6 dígitos.
  numero.type = "text";
  numero.inputMode = "numeric";
  numero.autocomplete = "off";
  numero.placeholder = "Ex.: 41987";
  numero.value = (ca && ca.caNumero) || "";
  numero.addEventListener("input", () => {
    numero.value = numero.value.replace(/\D/g, "").slice(0, 6);
  });
  const validade = f("Validade do CA", el("input"));
  validade.type = "date";
  validade.value = (ca && ca.caValidade) || "";
  // Avisa antes de salvar que os dois andam juntos (revisão de design, 07d).
  const nota = el("small", "uniforms-ref-note", "Preencha o nº e a validade do CA juntos, ou deixe os dois vazios.");
  nota.id = "uniformes-epi-nota-" + String(u.id).replace(/\W/g, "");
  for (const c of [numero, validade]) c.setAttribute("aria-describedby", nota.id);
  (validade.closest("label") || validade).after(nota);
  return { numero, validade };
}
// Lê os campos: { ca } para enviar, ou { erro } com a mesma mensagem do servidor.
function ler(c: CamposCa | null | undefined) {
  if (!c) return { ca: undefined };
  const ca: Ca = { caNumero: c.numero.value.trim() || null, caValidade: c.validade.value || null };
  const erros = R().errosDoCa(ca);
  return erros.length ? { erro: erros.join(" ") } : { ca };
}

// Célula "Categoria" do Controle de estoque: na peça EPI, a linha do CA logo abaixo (em destaque quando pede atenção).
function celula(u: Peca, ca: Ca | null | undefined, hoje: string) {
  const td = el("td", null, u.category);
  if (!ehEpi(u)) return td;
  const s = R().situacaoDoCa(ca, hoje);
  td.append(
    el("small", "uniforms-ref-note uniformes-epi-ca" + (s === "valido" ? "" : " tom-atencao"), R().textoDoCa(ca, hoje)),
  );
  return td;
}

// Avisos da entrega/venda: um por peça EPI sem CA, com CA vencido ou vencendo na data do lançamento. Nunca bloqueia.
function avisos(
  tipo: string,
  ids: string[],
  data: string,
  pecaDe: (id: string) => Peca | null | undefined,
  caDe: (id: string) => Ca | null | undefined,
) {
  if (!R() || (tipo !== "ENTREGUE" && tipo !== "VENDIDO") || !data) return [];
  return ids
    .map((id) => {
      const u = pecaDe(id);
      return ehEpi(u) ? R().avisoDaEntrega((u as Peca).name, caDe(id), data) : null;
    })
    .filter(Boolean);
}
function quadroDeAvisos(lista: string[]) {
  if (!lista.length) return null;
  // Sem role aqui: a região viva é o lugar fixo da tela (uniforms.js), para o leitor de tela anunciar a troca do texto.
  const box = el("div", "uniformes-epi-avisos tom-atencao");
  for (const t of lista) box.append(el("p", null, t));
  return box;
}

// Linha do comprovante (entrega e venda) logo abaixo da peça EPI: o registro de entrega de EPI leva o nº do CA.
const linhas = (u: Peca, ca: Ca | null | undefined) => (ehEpi(u) ? [R().linhaDoComprovante(ca)] : []);

const tela = { campos, ler, celula, avisos, quadroDeAvisos, linhas, ehEpi };
(root as JanelaPontes & { CicluzUniformEpiTela?: typeof tela }).CicluzUniformEpiTela = tela;
